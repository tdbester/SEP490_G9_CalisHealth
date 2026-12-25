package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentFilter;
import com.calishealth.dtos.ExerciseDtos.CreateExerciseRequest;
import com.calishealth.dtos.ExerciseDtos.ExerciseResponse;
import com.calishealth.dtos.ExerciseDtos.ExerciseModerationHistoryResponse;
import com.calishealth.dtos.ExerciseFilterRequestDTO;
import com.calishealth.dtos.ExerciseItemResponseDTO;
import com.calishealth.dtos.ExercisePhysiologyDTO;
import com.calishealth.dtos.PageResponseDTO;
import com.calishealth.dtos.SystemExerciseDetailResponseDTO;
import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.ProgressionRule;
import com.calishealth.models.User;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.ExerciseModerationHistoryRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.specification.ExerciseSpecification;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Thư viện exercise/skill. Bảng canonical là `exercises` (ERD) — mọi module
 * workout, tiến trình, form rule đều FK tới nó, nên khu Content Manager đọc và
 * ghi trực tiếp trên bảng này thay vì một bảng projection riêng.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ExerciseService {
    /** Bài do người dùng tạo/nằm trong workout cộng đồng -> hiện ở bộ lọc Custom. */
    public static final String SOURCE_CUSTOM = "CUSTOM";
    public static final String SOURCE_SYSTEM = "SYSTEM";

    /** Không lọc theo trạng thái khoá. */
    public static final String LOCK_STATUS_ALL = "ALL";
    /** Chỉ hiện bài đã mở khoá. */
    public static final String LOCK_STATUS_UNLOCKED = "UNLOCKED";
    /** Chỉ hiện bài còn khoá. */
    public static final String LOCK_STATUS_LOCKED = "LOCKED";

    private static final String STATUS_ACTIVE = "ACTIVE";
    private static final String STATUS_INACTIVE = "INACTIVE";
    private static final String STATUS_DELETED = "DELETED";
    private static final String STATUS_REJECTED = "REJECTED";

    private final ExerciseRepository exercises;
    private final ExerciseModerationHistoryRepository moderationHistory;
    private final UserRepository users;
    private final JdbcTemplate jdbcTemplate;
    private final MediaRegistryService mediaRegistry;
    private final ProgressionRuleRepository progressionRules;
    private final FitnessLevelRepository fitnessLevels;
    private final ExerciseMuscleGroupCatalog muscleGroupCatalog;
    private final SystemNotificationService systemNotifications;
    private final ExercisePhysiologyService physiologyService;
    private final ContentNameGuardService contentNameGuard;
    private final ExerciseUnlockService unlockService;
    private final FormRuleAdminService formRuleAdminService;

    @Transactional(readOnly = true)
    public PageResponseDTO<ExerciseItemResponseDTO> getSystemExercises(ExerciseFilterRequestDTO filter) {
        return getSystemExercises(filter, null);
    }

    /**
     * Danh sách bài hệ thống, kèm trạng thái mở khoá của member đang xem.
     *
     * @param filter      bộ lọc danh sách
     * @param memberEmail email member (null khi khách) — dùng để tính cờ {@code locked}
     */
    @Transactional(readOnly = true)
    public PageResponseDTO<ExerciseItemResponseDTO> getSystemExercises(
            ExerciseFilterRequestDTO filter,
            String memberEmail
    ) {
        if (filter == null || filter.getType() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Exercise type is required");
        }
        String lockStatus = normalizeLockStatus(filter.getLockStatus());
        boolean filterByLock = !LOCK_STATUS_ALL.equals(lockStatus);

        if (filterByLock) {
            return getSystemExercisesFilteredByLock(filter, memberEmail, lockStatus);
        }

        Page<Exercise> result = exercises.findAll(
                ExerciseSpecification.withFilters(filter),
                PageRequest.of(filter.getPage(), filter.getSize()));

        // Tập bài đang khoá của member — tính MỘT LẦN cho cả trang để tránh N+1 query.
        Set<Long> lockedExerciseIds = lockedExerciseIdsOf(memberEmail, result.getContent());

        List<ExerciseItemResponseDTO> content = result.getContent().stream()
                .map(exercise -> toListItem(exercise, lockedExerciseIds))
                .toList();
        return new PageResponseDTO<>(
                content,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                result.hasNext(),
                result.hasPrevious());
    }

    /**
     * Danh sách bài hệ thống LỌC THEO TRẠNG THÁI KHOÁ của member.
     *
     * <p>Trạng thái khoá KHÔNG lưu trong cột của bài tập mà được suy ra từ đồ thị
     * {@code progression_rules} + tiến độ thực tế của member (xem
     * {@link ExerciseUnlockService}). Vì vậy không thể lọc bằng SQL thuần — phải
     * nạp danh sách bài khớp bộ lọc khác, tính trạng thái rồi mới phân trang.
     *
     * <p>Số bài trong thư viện hệ thống nhỏ (vài chục) nên cách này không tốn kém.
     *
     * @param filter      bộ lọc danh sách
     * @param memberEmail email member (null khi khách)
     * @param lockStatus  UNLOCKED hoặc LOCKED
     */
    @Transactional(readOnly = true)
    private PageResponseDTO<ExerciseItemResponseDTO> getSystemExercisesFilteredByLock(
            ExerciseFilterRequestDTO filter,
            String memberEmail,
            String lockStatus
    ) {
        // Nạp toàn bộ bài khớp bộ lọc (bỏ phân trang) để tính trạng thái khoá.
        List<Exercise> candidates = exercises.findAll(ExerciseSpecification.withFilters(filter));
        Set<Long> lockedExerciseIds = lockedExerciseIdsOf(memberEmail, candidates);

        List<ExerciseItemResponseDTO> filtered = candidates.stream()
                .filter(exercise -> matchesLockStatus(exercise, lockedExerciseIds, lockStatus))
                .map(exercise -> toListItem(exercise, lockedExerciseIds))
                .toList();

        int size = Math.max(1, filter.getSize());
        int totalElements = filtered.size();
        int totalPages = (int) Math.ceil((double) totalElements / size);
        int page = Math.min(Math.max(0, filter.getPage()), Math.max(0, totalPages - 1));
        int from = page * size;
        int to = Math.min(totalElements, from + size);
        List<ExerciseItemResponseDTO> content = from >= to
                ? List.of()
                : filtered.subList(from, to);
        return new PageResponseDTO<>(
                content,
                page,
                size,
                totalElements,
                totalPages,
                page < totalPages - 1,
                page > 0);
    }

    /**
     * Bài có khớp trạng thái khoá đang lọc không.
     *
     * @param exercise         bài tập
     * @param lockedExerciseIds các bài đang khoá (null khi khách — không khoá gì)
     * @param lockStatus       UNLOCKED hoặc LOCKED
     */
    private boolean matchesLockStatus(Exercise exercise, Set<Long> lockedExerciseIds, String lockStatus) {
        boolean locked = lockedExerciseIds != null && lockedExerciseIds.contains(exercise.getId());
        return LOCK_STATUS_LOCKED.equals(lockStatus) == locked;
    }

    /**
     * Chuan hoa gia tri loc trang thai khoa (khong phan biet hoa thuong).
     *
     * @param raw gia tri tho
     * @return ALL | UNLOCKED | LOCKED
     */
    static String normalizeLockStatus(String raw) {
        if (raw == null || raw.isBlank()) {
            return LOCK_STATUS_ALL;
        }
        String value = raw.trim().toUpperCase(Locale.ROOT);
        return switch (value) {
            case LOCK_STATUS_UNLOCKED -> LOCK_STATUS_UNLOCKED;
            case LOCK_STATUS_LOCKED -> LOCK_STATUS_LOCKED;
            default -> LOCK_STATUS_ALL;
        };
    }

    /**
     * Chuyen bai tap sang item cua danh sach kem co khoa.
     *
     * @param exercise         bai tap
     * @param lockedExerciseIds cac bai dang khoa cua member
     */
    private ExerciseItemResponseDTO toListItem(Exercise exercise, Set<Long> lockedExerciseIds) {
        return new ExerciseItemResponseDTO(
                exercise.getId(),
                exercise.getName(),
                ExerciseFilterRequestDTO.ExerciseType.valueOf(exercise.getType().toUpperCase(Locale.ROOT)),
                exercise.getLevel(),
                exercise.getMuscleGroup(),
                exercise.getDefaultSets(),
                exercise.getDefaultReps(),
                exercise.getDefaultDuration(),
                exercise.getEquipment(),
                exercise.getGoal() == null ? null
                        : ExerciseFilterRequestDTO.ExerciseGoal.valueOf(exercise.getGoal().name()),
                exercise.getTargetSkill() == null ? null
                        : ExerciseFilterRequestDTO.TargetSkill.valueOf(exercise.getTargetSkill().name()),
                exercise.getIcon(),
                lockedExerciseIds == null ? null : lockedExerciseIds.contains(exercise.getId()),
                // Bản VI phải đi cùng danh sách, nếu không client rơi về từ điển
                // i18n và tên ở danh sách lệch với tên ở màn chi tiết.
                exercise.getNameVi());
    }

    /**
     * Gom các bài đang khoá của member trong danh sách bài tập.
     *
     * <p>Gọi {@code statesByExercise} đúng một lần cho cả trang thay vì gọi
     * {@code isLocked} cho từng bài (mỗi lần đó lại quét cả cây progression).</p>
     */
    private Set<Long> lockedExerciseIdsOf(String memberEmail, List<Exercise> exercises) {
        if (memberEmail == null || memberEmail.isBlank() || exercises.isEmpty()) {
            return null;
        }
        User member = users.findByEmail(memberEmail).orElse(null);
        if (member == null) {
            return null;
        }
        Map<Long, String> states = unlockService.statesByExercise(member.getId());
        Set<Long> locked = new java.util.HashSet<>(exercises.stream()
                .map(Exercise::getId)
                .filter(id -> ExerciseUnlockService.STATE_LOCKED.equals(states.get(id)))
                .collect(java.util.stream.Collectors.toUnmodifiableSet()));
        // Bài ngoài cây progression không có trong states: vẫn áp cổng level như isLocked().
        for (Exercise exercise : exercises) {
            if (exercise != null && exercise.getId() != null && exercise.isSystem()
                    && !states.containsKey(exercise.getId())
                    && unlockService.isLevelLockedFor(member.getId(), exercise.getLevel())) {
                locked.add(exercise.getId());
            }
        }
        return java.util.Collections.unmodifiableSet(locked);
    }

    @Transactional(readOnly = true)
    public SystemExerciseDetailResponseDTO getSystemExerciseDetail(Long exerciseId) {
        return getSystemExerciseDetail(exerciseId, null);
    }

    /**
     * Chi tiết bài hệ thống, kèm trạng thái mở khoá của member đang xem.
     *
     * @param exerciseId id bài tập
     * @param memberEmail email member (null khi khách) — dùng để tính cờ {@code locked}
     */
    @Transactional(readOnly = true)
    public SystemExerciseDetailResponseDTO getSystemExerciseDetail(Long exerciseId, String memberEmail) {
        Exercise exercise = exercises.findAcceptedByIdAndSource(exerciseId, "SYSTEM")
                .filter(Exercise::isActive)
                .orElseThrow(() -> new com.calishealth.exception.ResourceNotFoundException("System exercise not found"));

        String guide = exercise.getGuideSteps();
        if (guide == null || guide.isBlank()) {
            guide = exercise.getGuide();
        }
        if (guide == null || guide.isBlank()) {
            guide = exercise.getExecutionSteps();
        }
        List<String> steps = GuideText.split(guide);

        List<ProgressionRule> connected = exercise.getId() == null
                ? List.of()
                : progressionRules.findAllByExercise_IdOrPrerequisiteExercise_Id(exercise.getId(), exercise.getId());
        // "Bài trước" = bài tập là tiền kiện của bài này.
        // "Bài sau"   = bài tập mà bài này là tiền kiện.
        // Nguồn duy nhất là `progression_rules` (V83 đã bỏ bảng `exercise_tree_edges`).
        var relatedIds = connected.stream()
                .flatMap(rule -> java.util.stream.Stream.of(
                        rule.getPrerequisiteExercise().getId(),
                        rule.getExercise().getId()))
                .filter(id -> !id.equals(exercise.getId()))
                .distinct()
                .toList();
        var relatedNames = exercises.findAllById(relatedIds).stream()
                .collect(Collectors.toMap(Exercise::getId, Exercise::getName));
        List<String> previous = connected.stream()
                .filter(rule -> exercise.getId().equals(rule.getExercise().getId()))
                .map(rule -> rule.getPrerequisiteExercise().getId())
                .map(relatedNames::get)
                .filter(java.util.Objects::nonNull)
                .distinct()
                .toList();
        List<String> next = connected.stream()
                .filter(rule -> exercise.getId().equals(rule.getPrerequisiteExercise().getId()))
                .map(rule -> rule.getExercise().getId())
                .map(relatedNames::get)
                .filter(java.util.Objects::nonNull)
                .distinct()
                .toList();
        boolean hasTree = !connected.isEmpty();

        // Bản tiếng Việt của từng bước; rỗng khi content manager chưa nhập, front-end sẽ
        // rơi về guideSteps tiếng Anh.
        List<String> stepsVi = GuideText.split(exercise.getExecutionStepsVi());

        ExercisePhysiologyDTO physiology = loadPhysiology(exercise.getId());

        Boolean locked = null;
        if (memberEmail != null && !memberEmail.isBlank()) {
            Long memberId = users.findByEmail(memberEmail).map(com.calishealth.models.User::getId).orElse(null);
            locked = memberId != null && unlockService.isLocked(exercise.getId(), memberId);
        }

        return new SystemExerciseDetailResponseDTO(
                exercise.getId(),
                exercise.getCode(),
                // Thứ tự tham số phải khớp khai báo record: title, description, titleVi, descriptionVi.
                // (Trước đây nameVi và description bị đảo chỗ nên bấm VI thì title hiện mô tả.)
                exercise.getName(),
                exercise.getDescription() == null ? exercise.getInstructions() : exercise.getDescription(),
                exercise.getNameVi(),
                exercise.getDescription() == null ? exercise.getInstructionsVi() : exercise.getDescriptionVi(),
                exercise.getVideoUrl(),
                exercise.getAnatomyImageUrl(),
                steps,
                stepsVi,
                exercise.getMuscleGroup(),
                label(exercise.getLevel()),
                exercise.getDefaultSets(),
                exercise.getDefaultReps(),
                exercise.getDefaultDuration(),
                "HOLD".equalsIgnoreCase(exercise.getCategory()) ? "HOLD" : "REPS",
                exercise.getEquipment(),
                exercise.getType(),
                exercise.getGoal() == null ? null : exercise.getGoal().name(),
                exercise.getTargetSkill() == null ? null : exercise.getTargetSkill().name(),
                hasTree,
                exercise.getMovementGroup() == null ? null : exercise.getMovementGroup().name(),
                previous,
                next,
                physiology,
                locked);
    }

    /**
     * Đọc hồ sơ sinh lý của bài tập (V76).
     * Không có hồ sơ -> trả null để FE ẩn panel, không vỡ trang cũ.
     *
     * CHỈ bài của hệ thống (source = SYSTEM) mới có hồ sơ sinh lý.
     * Bài do Member tải lên không có hồ sơ được đối chiếu với nguồn học thuật
     * nên tuyệt đối không được gán sẵn.
     *
     * Logic đọc nằm trong {@link ExercisePhysiologyService} để dùng chung với
     * AI Support (ground câu trả lời bằng hồ sơ sinh lý).
     */
    private ExercisePhysiologyDTO loadPhysiology(Long exerciseId) {
        return physiologyService.loadProfile(exerciseId);
    }

    private static String label(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String normalized = value.toLowerCase(Locale.ROOT);
        return Character.toUpperCase(normalized.charAt(0)) + normalized.substring(1);
    }

    /**
     * Ô bản dịch để trống được lưu là null, không phải chuỗi rỗng.
     *
     * <p>Front-end dựa vào null để biết "chưa có bản dịch" và rơi về tiếng Anh; một chuỗi rỗng
     * sẽ được coi là đã dịch và hiển thị khoảng trắng.</p>
     */
    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /** Levels are managed by content (fitness_levels), so any level that exists there is valid. */
    private String resolveLevelName(String level) {
        if (level == null || level.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid exercise level");
        }
        return fitnessLevels.findByNameIgnoreCase(level.trim())
                .map(FitnessLevel::getName)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid exercise level"));
    }

    /** Resolves the level and refuses it when it is inactive (exercises cannot be created at an inactive level). */
    private String resolveActiveLevelName(String level) {
        String name = resolveLevelName(level);
        if (!isLevelActive(name, levelActivity())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Level " + name + " is inactive. Choose an active level or activate it in Level & Benchmark Criteria");
        }
        return name;
    }

    /** Lower-cased level name -> is the level active. */
    private Map<String, Boolean> levelActivity() {
        Map<String, Boolean> activity = new HashMap<>();
        for (FitnessLevel level : fitnessLevels.findAll()) {
            activity.put(level.getName().toLowerCase(Locale.ROOT), "ACTIVE".equalsIgnoreCase(level.getStatus()));
        }
        return activity;
    }

    /** A level that is not configured at all is not treated as inactive. */
    private static boolean isLevelActive(String levelName, Map<String, Boolean> activity) {
        return levelName == null || activity.getOrDefault(levelName.trim().toLowerCase(Locale.ROOT), true);
    }

    @Transactional(readOnly = true)
    public List<ExerciseResponse> findAll() {
        return findAll(EquipmentFilter.ALL);
    }

    /**
     * Danh sách bài tập của Content Manager, lọc theo dụng cụ.
     *
     * @param equipmentFilter ALL = không lọc, NONE = chỉ bài không cần dụng cụ,
     *                        còn lại là mã dụng cụ cụ thể
     */
    @Transactional(readOnly = true)
    public List<ExerciseResponse> findAll(String equipmentFilter) {
        Map<String, Boolean> activity = levelActivity();
        String filter = EquipmentFilter.normalise(equipmentFilter);
        return exercises.findAll().stream()
                .filter(exercise -> !STATUS_DELETED.equalsIgnoreCase(exercise.getModerationStatus()))
                .filter(exercise -> EquipmentFilter.matches(filter, exercise.getEquipment()))
                // Bài SYSTEM đứng trước, bài CUSTOM (kể cả member-provided) xuống
                // cuối; trong cùng nhóm vẫn mới cập nhật trước.
                .sorted(Comparator
                        .comparingInt((Exercise exercise) -> isSystemSource(exercise) ? 0 : 1)
                        .thenComparing(Exercise::getUpdatedAt, Comparator.reverseOrder()))
                .map(exercise -> toResponse(exercise, activity))
                .toList();
    }

    /**
     * Bản rút gọn dành cho GUEST (chưa đăng nhập).
     *
     * <p>GUEST chỉ được xem danh sách bài tập/workout, không được mở trang chi tiết.
     * Vì vậy 3 nội dung "nâng cao" phải bị gỡ khỏi payload:
     * <ul>
     *   <li>{@code guide} — các bước thực hiện ("Execution Theory")</li>
     *   <li>{@code demoVideoUrl} — video minh hoạ ("Watch Exercise Demo")</li>
     *   <li>{@code anatomyImageUrl} — ảnh giải phẫu ("View Anatomy")</li>
     * </ul>
     *
     * <p>Nếu không gỡ, GUEST có thể tự gọi API công khai và lấy được nội dung mà
     * giao diện đang cố che bằng {@code GuestBlockedRoute}.
     */
    public ExerciseResponse toGuestSafe(ExerciseResponse response) {
        if (response == null) {
            return null;
        }
        return new ExerciseResponse(
                response.code(),
                response.movementGroup(),
                response.name(),
                response.type(),
                response.description(),
                response.category(),
                response.muscleGroup(),
                response.level(),
                null,
                null,
                null,
                response.source(),
                response.createdByName(),
                response.defaultReps(),
                response.duration(),
                response.active(),
                response.updatedAt(),
                response.submittedAt(),
                response.autoCheckStatus(),
                response.defaultSets(),
                response.selfActive(),
                response.levelActive(),
                null,
                response.hasReference(),
                response.demoScore(),
                response.equipment(),
                response.locked(),
                // Bản dịch tên/mô tả không phải nội dung bị ẩn: guest vẫn thấy
                // chúng ở màn chi tiết công khai. Riêng `guideVi` đi kèm với
                // `guide` (đã bị gỡ ở trên) nên cũng phải gỡ để không lộ hướng dẫn.
                response.nameVi(), response.descriptionVi(), null, response.moderationStatus(), response.demoAnalyzedAt());
    }

    @Transactional(readOnly = true)
    public ExerciseResponse findByCode(String code) {
        return exercises.findByCode(code)
                .map(exercise -> toResponse(visibleOrThrow(exercise), levelActivity(), true))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exercise or skill not found"));
    }

    /**
     * Bài đã xoá mềm (DELETED) coi như không tồn tại khi truy vấn theo mã: danh
     * sách đã ẩn chúng rồi, nếu chi tiết vẫn trả về thì member / Content Manager
     * vẫn mở được bằng deep-link (ví dụ EX_4) và thấy bài trống ảnh, trống mô tả.
     */
    private Exercise visibleOrThrow(Exercise exercise) {
        if (STATUS_DELETED.equalsIgnoreCase(exercise.getModerationStatus())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Exercise or skill not found");
        }
        return exercise;
    }

    /**
     * Chi tiết bài tập theo mã, kèm trạng thái khoá của member đang xem.
     *
     * <p>Member chỉ tập được bài đã mở khoá trong Exercise Tree, nên client cần biết
     * cờ này NGAY khi mở màn chi tiết — nếu không, member bấm "Bắt đầu tập" rồi mới
     * bị server chặn với lỗi khó hiểu.</p>
     *
     * @param code        mã bài tập
     * @param memberEmail email member (null khi khách) — dùng để tính cờ {@code locked}
     */
    @Transactional(readOnly = true)
    public ExerciseResponse findByCode(String code, String memberEmail) {
        Exercise exercise = visibleOrThrow(exercises.findByCode(code)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exercise or skill not found")));
        ExerciseResponse response = toResponse(exercise, levelActivity(), true);
        if (memberEmail == null || memberEmail.isBlank()) {
            return response;
        }
        Long memberId = users.findByEmail(memberEmail)
                .map(com.calishealth.models.User::getId)
                .orElse(null);
        if (memberId == null || exercise.getId() == null) {
            return response;
        }
        boolean locked = unlockService.isLocked(exercise.getId(), memberId);
        return new ExerciseResponse(
                response.code(),
                response.movementGroup(),
                response.name(),
                response.type(),
                response.description(),
                response.category(),
                response.muscleGroup(),
                response.level(),
                response.guide(),
                response.demoVideoUrl(),
                response.anatomyImageUrl(),
                response.source(),
                response.createdByName(),
                response.defaultReps(),
                response.duration(),
                response.active(),
                response.updatedAt(),
                response.submittedAt(),
                response.autoCheckStatus(),
                response.defaultSets(),
                response.selfActive(),
                response.levelActive(),
                response.physiology(),
                response.hasReference(),
                response.demoScore(),
                response.equipment(),
                locked,
                response.nameVi(), response.descriptionVi(), response.guideVi(), response.moderationStatus(), response.demoAnalyzedAt());
    }

    /** Bài do hệ thống tạo (không phải member tự tạo) hay không. */
    private static boolean isSystemSource(Exercise exercise) {
        return SOURCE_SYSTEM.equalsIgnoreCase(responseSource(exercise));
    }

    private static String responseSource(Exercise exercise) {
        if (exercise.getSource() != null && !exercise.getSource().isBlank()) {
            return exercise.getSource().trim().toUpperCase(Locale.ROOT);
        }
        return exercise.getCreatedBy() == null ? SOURCE_SYSTEM : SOURCE_CUSTOM;
    }

    private void validateExerciseValue(CreateExerciseRequest request) {
        if (request.guide() == null || request.guide().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Execution steps are required");
        }
        if (!"REPS".equals(request.category()) && !"HOLD".equals(request.category())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a repetition-count or hold exercise category");
        }
        Integer value = "REPS".equals(request.category()) ? request.defaultReps() : request.duration();
        if (request.defaultSets() == null || request.defaultSets() < 1 || request.defaultSets() > 20) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Default sets must be between 1 and 20");
        }
        if (value == null || value < 1 || value > 3600) {
            String field = "REPS".equals(request.category()) ? "Number of reps" : "Hold duration";
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " must be between 1 and 3600");
        }
        if ("REPS".equals(request.category()) && request.duration() != null
                || "HOLD".equals(request.category()) && request.defaultReps() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide a value only for the selected exercise category");
        }
    }

    @Transactional
    public ExerciseResponse create(
            CreateExerciseRequest request,
            String demoVideoUrl,
            String anatomyImageUrl,
            String createdByEmail
    ) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Exercise data is required");
        }
        if (request.name() == null || request.name().isBlank() || request.name().length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Exercise title is required and must be at most 120 characters");
        }
        // Tên bài tập phải là duy nhất trong DB (không phân biệt hoa thường, bỏ khoảng trắng thừa).
        // Dùng chung `ContentNameGuardService` để Content Manager / Member / Admin có
        // cùng một quy tắc trùng tên và cùng một thông báo lỗi (HTTP 409).
        contentNameGuard.assertExerciseNameNotUsedByExercise(request.name(), null);
        // Tên bài tập cũng không được trùng tuyệt đối với tên của một workout nào.
        contentNameGuard.assertExerciseNameNotUsedByWorkout(request.name(), null);
        if (request.muscleGroup() == null || request.muscleGroup().isBlank() || request.muscleGroup().length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select one or more muscle groups");
        }
        resolveActiveLevelName(request.level());
        if (!Set.of("REPS", "HOLD").contains(request.category())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a repetition-count or hold exercise category");
        }
        validateExerciseValue(request);

        String type;
        if (request.type() == null || request.type().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Type must be Health or Skill");
        }
        String requestedType = request.type().trim().toUpperCase(Locale.ROOT);
        if (!Set.of("HEALTH", "SKILL").contains(requestedType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Type must be Health or Skill");
        }
        type = requestedType;

        Exercise exercise = new Exercise();
        exercise.setCode(temporaryExerciseCode());
        exercise.setName(request.name().trim());
        exercise.setType(type);
        exercise.setCategory(request.category());
        exercise.setDefaultSets(request.defaultSets());
        exercise.setDefaultReps(request.defaultReps());
        exercise.setDuration(request.duration());
        exercise.setDifficultyLevel(resolveActiveLevelName(request.level()));
        exercise.setInstructions(request.description());
        exercise.setExecutionSteps(request.guide());
        exercise.setNameVi(blankToNull(request.nameVi()));
        exercise.setDescriptionVi(blankToNull(request.descriptionVi()));
        exercise.setExecutionStepsVi(blankToNull(request.guideVi()));
        exercise.setVideoUrl(demoVideoUrl);
        exercise.setAnatomyImageUrl(anatomyImageUrl);
        exercise.setSource(SOURCE_SYSTEM);
        exercise.setModerationStatus(STATUS_ACTIVE);
        exercise.setActive(true);
        exercise.setEquipment(resolveEquipment(request.equipment()));
        applyMovementGroup(exercise, request, false);
        exercise.setCreatedBy(users.findByEmail(createdByEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "The signed-in user no longer exists")));
        Exercise saved = exercises.save(exercise);

        saved.setCode(systemExerciseCode(saved.getId()));
        muscleGroupCatalog.assign(saved, request.muscleGroup());
        Exercise result = exercises.save(saved);
        physiologyService.upsert(result.getId(), result.getSource(), request.physiology());
        return toResponse(result, levelActivity(), true);
    }

    @Transactional
    public ExerciseResponse updateSystemExercise(
            String code,
            CreateExerciseRequest request,
            String demoVideoUrl,
            String anatomyImageUrl
    ) {
        Exercise exercise = exercises.findByCode(code)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exercise or skill not found"));
        if (!SOURCE_SYSTEM.equalsIgnoreCase(exercise.getSource())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only system exercises can be edited here");
        }
        if (request == null || request.name() == null || request.name().isBlank() || request.name().length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Exercise title is required and must be at most 120 characters");
        }
        // Đổi tên sang tên đã có bài khác trong DB thì bị chặn. Giữ nguyên tên cũ thì vẫn sửa được
        // (đồng bộ dữ liệu cũ đã có bài trùng tên từ trước).
        String requestedName = request.name().trim();
        boolean nameChanged = !requestedName.equalsIgnoreCase(exercise.getName() == null ? "" : exercise.getName().trim());
        if (nameChanged) {
            // Cùng quy tắc trùng tên như lúc tạo (dùng chung ContentNameGuardService).
            contentNameGuard.assertExerciseNameNotUsedByExercise(requestedName, exercise.getId());
            // Đổi tên sang tên một workout đang dùng thì bị chặn (trùng tuyệt đối).
            contentNameGuard.assertExerciseNameNotUsedByWorkout(requestedName, null);
        }
        if (request.muscleGroup() == null || request.muscleGroup().isBlank() || request.muscleGroup().length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select one or more muscle groups");
        }
        // Keeping the current level is always allowed; moving an exercise to an inactive level is not.
        String requestedLevel = resolveLevelName(request.level());
        if (!requestedLevel.equalsIgnoreCase(exercise.getDifficultyLevel())) {
            resolveActiveLevelName(requestedLevel);
        }
        String type = request.type() == null ? "" : request.type().trim().toUpperCase(Locale.ROOT);
        if (!Set.of("HEALTH", "SKILL").contains(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Type must be Health or Skill");
        }
        if (!Set.of("REPS", "HOLD").contains(request.category())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a repetition-count or hold exercise category");
        }
        validateExerciseValue(request);

        String previousVideoUrl = exercise.getVideoUrl();
        String previousAnatomyImageUrl = exercise.getAnatomyImageUrl();
        exercise.setName(request.name().trim());
        exercise.setType(type);
        exercise.setCategory(request.category());
        exercise.setDefaultSets(request.defaultSets());
        exercise.setDefaultReps(request.defaultReps());
        exercise.setDuration(request.duration());
        exercise.setDifficultyLevel(requestedLevel);
        exercise.setInstructions(request.description());
        exercise.setExecutionSteps(request.guide());
        exercise.setNameVi(blankToNull(request.nameVi()));
        exercise.setDescriptionVi(blankToNull(request.descriptionVi()));
        exercise.setExecutionStepsVi(blankToNull(request.guideVi()));
        if (demoVideoUrl != null) exercise.setVideoUrl(demoVideoUrl);
        if (anatomyImageUrl != null) exercise.setAnatomyImageUrl(anatomyImageUrl);
        exercise.setEquipment(resolveEquipment(request.equipment()));
        muscleGroupCatalog.assign(exercise, request.muscleGroup());
        applyMovementGroup(exercise, request, true);
        Exercise saved = exercises.save(exercise);
        physiologyService.upsert(saved.getId(), saved.getSource(), request.physiology());
        if (demoVideoUrl != null && !demoVideoUrl.equals(previousVideoUrl)) mediaRegistry.release(previousVideoUrl, "Replaced by a newer video");
        if (anatomyImageUrl != null && !anatomyImageUrl.equals(previousAnatomyImageUrl)) mediaRegistry.release(previousAnatomyImageUrl, "Replaced by a newer image");
        return toResponse(saved, levelActivity(), true);
    }

    /**
     * Xoá bài tập theo kiểu SOFT DELETE.
     *
     * <p>Trước đây dùng xoá vật lý ({@code exercises.delete(exercise)}) nên bài đã
     * được member tập sẽ bị chặn bởi ràng buộc FK của {@code session_exercise_results}
     * (RESTRICT, không CASCADE) -> Content Manager không xoá được bài nào có lịch sử.
     *
     * <p>Giờ bài bị đánh dấu {@code moderationStatus = 'DELETED'} + {@code active = false}:
     * <ul>
     *   <li>CM vẫn xoá được bài bất kể đã có member tập hay chưa.</li>
     *   <li>Lịch sử tập của member ({@code session_exercise_results}) giữ nguyên vì
     *       bản ghi bài tập vẫn còn trong DB -&gt; member vẫn xem lại được
     *       "đã tập chưa, kết quả ra sao".</li>
     *   <li>Bài bị ẩn khỏi mọi danh sách vì các query đọc đều lọc
     *       {@code moderationStatus IN ('ACTIVE','ACCEPTED')}.</li>
     * </ul>
     *
     * <p>Dữ liệu tham chiếu demo (frame/rep) bị xoá vật lý vì là payload rất nặng và
     * không còn ý nghĩa khi bài đã bị xoá; các bảng khác (form rule, progression rule)
     * cũng được dọn để tránh rác.
     */
    @Transactional
    public void deleteByCode(String code) {
        Exercise exercise = exercises.findByCode(code)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exercise or skill not found"));
        String videoUrl = exercise.getVideoUrl();
        String anatomyImageUrl = exercise.getAnatomyImageUrl();

        // 1) Soft delete: GIỮ dòng `exercises` để lịch sử tập của member còn join được.
        exercise.setModerationStatus(STATUS_DELETED);
        exercise.setActive(false);
        exercise.setHasReference(false);
        exercises.saveAndFlush(exercise);

        // 2) Dọn dữ liệu phụ thuộc (không đụng tới lịch sử tập của member).
        try {
            jdbcTemplate.update("DELETE FROM exercise_reference_reps WHERE exercise_id = ?", exercise.getId());
            jdbcTemplate.update("DELETE FROM exercise_reference_frames WHERE exercise_id = ?", exercise.getId());
            formRuleAdminService.deleteRulesByExerciseId(exercise.getId());
            progressionRules.deleteByExerciseIdOrPrerequisiteExerciseId(exercise.getId());
            physiologyService.delete(exercise.getId());
        } catch (Exception ex) {
            // Dọn dữ liệu phụ thất bại không được chặn việc xoá bài cho CM.
            log.warn("Could not fully clean up dependent data for exercise {}: {}", code, ex.getMessage());
        }

        mediaRegistry.release(videoUrl, "Exercise was deleted");
        mediaRegistry.release(anatomyImageUrl, "Exercise was deleted");
    }

    /**
     * Bật/tắt một bài tập trong khu Content Manager.
     *
     * <p>HAI TRUONG HOP KHAC NHAU:
     * <ul>
     *   <li><b>Bài HỆ THỐNG</b> (CM tự quản lý): CM chỉ muốn ẩn/bật bài khỏi
     *       thư viện -> KHÔNG cần lý do. Server chỉ đổi cờ publish
     *       ({@code active} + {@code moderation_status}).</li>
     *   <li><b>Bài CỘNG ĐỒNG</b> (member tải lên, CM duyệt): CM từ chối thì BẮT
     *       BUỘC có lý do — member cần biết vì sao để sửa và gửi lại.</li>
     * </ul>
     *
     * <p>Trước đây lý do bắt buộc cho MỌI bài -> CM không ẩn được bài hệ thống
     * (lỗi "A rejection reason is required" khi bấm "Deactivate").
     */
    @Transactional
    public ExerciseResponse updateStatus(String code, boolean active, String rejectionReason) {
        Exercise exercise = exercises.findByCode(code)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exercise or skill not found"));
        // Bài đã xoá mềm không được bật/tắt lại (đã ẩn khỏi thư viện).
        if (STATUS_DELETED.equalsIgnoreCase(exercise.getModerationStatus())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Exercise or skill not found");
        }
        boolean custom = SOURCE_CUSTOM.equalsIgnoreCase(exercise.getSource());
        // Bản nháp (DRAFT) chưa được member gửi duyệt nên Content Manager không được
        // quyết định duyệt/từ chối nó.
        if (custom && Exercise.EntryStatus.DRAFT.name().equalsIgnoreCase(exercise.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This exercise is still a draft and has not been submitted for review");
        }
        // Chỉ bài cộng đồng mới cần lý do từ chối.
        if (custom && !active && (rejectionReason == null || rejectionReason.isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A rejection reason is required");
        }
        String previousStatus = exercise.getStatus();
        if (active && !isLevelActive(exercise.getDifficultyLevel(), levelActivity())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Level " + exercise.getDifficultyLevel() + " is inactive, so its exercises stay inactive. Activate the level first");
        }
        exercise.setActive(active);
        if (custom) {
            exercise.setStatus(active ? Exercise.EntryStatus.ACCEPTED : Exercise.EntryStatus.REJECTED);
        } else {
            exercise.setModerationStatus(active ? STATUS_ACTIVE : STATUS_INACTIVE);
        }
        ExerciseResponse response = toResponse(exercises.saveAndFlush(exercise));
        if (custom) {
            moderationHistory.insert(exercise.getCode(), exercise.getName(), exercise.getType(),
                    muscleGroupLabel(exercise), exercise.getDifficultyLevel(), exercise.getInstructions(),
                    exercise.getCategory(), exercise.getExecutionSteps(), exercise.getVideoUrl(),
                    exercise.getAnatomyImageUrl(),
                    exercise.getCreatedBy() == null ? null : exercise.getCreatedBy().getFullName(),
                    active ? "APPROVED" : "REJECTED", active ? null : rejectionReason.trim());
            // Rejected media is kept for the retention period so the member can read the reason and resubmit.
            List<String> mediaUrls = java.util.Arrays.asList(exercise.getVideoUrl(), exercise.getAnatomyImageUrl());
            if (active) {
                mediaRegistry.markActive(mediaUrls);
            } else {
                mediaRegistry.markRejected(mediaUrls, rejectionReason.trim());
            }
            if ("PENDING".equalsIgnoreCase(previousStatus)) {
                systemNotifications.notifyExerciseModeration(
                        exercise.getAuthorId(),
                        exercise.getName(),
                        active,
                        active ? null : rejectionReason.trim()
                );
            }
        }
        return response;
    }

    private static String systemExerciseCode(Long id) {
        return "EX_" + id;
    }

    private static String temporaryExerciseCode() {
        return "TMP-" + java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 24);
    }

    @Transactional(readOnly = true)
    public List<ExerciseModerationHistoryResponse> findApprovalHistory() {
        return moderationHistory.findAll();
    }

    /**
     * Lịch sử duyệt có lọc.
     *
     * <p>Mọi tiêu chí đều được AND với nhau (không loại trừ nhau). Truyền
     * {@code null} = không lọc tiêu chí đó.</p>
     */
    @Transactional(readOnly = true)
    public List<ExerciseModerationHistoryResponse> findApprovalHistory(
            String decision,
            String type,
            String level,
            String muscleGroup,
            String search,
            LocalDate fromDate,
            LocalDate toDate
    ) {
        String normalizedDecision = normalizeFilter(decision);
        String normalizedType = normalizeFilter(type);
        String normalizedLevel = normalizeFilter(level);
        String normalizedMuscle = normalizeFilter(muscleGroup);
        String term = normalizeFilter(search);
        return moderationHistory.findAll().stream()
                .filter(row -> normalizedDecision == null
                        || normalizedDecision.equalsIgnoreCase(String.valueOf(row.decision())))
                .filter(row -> normalizedType == null
                        || normalizedType.equalsIgnoreCase(String.valueOf(row.type())))
                .filter(row -> normalizedLevel == null
                        || normalizedLevel.equalsIgnoreCase(String.valueOf(row.level())))
                .filter(row -> normalizedMuscle == null || containsIgnoreCase(row.muscleGroup(), normalizedMuscle))
                .filter(row -> term == null
                        || containsIgnoreCase(row.name(), term)
                        || containsIgnoreCase(row.code(), term)
                        || containsIgnoreCase(row.createdByName(), term))
                .filter(row -> withinRange(row.reviewedAt(), fromDate, toDate))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ExerciseResponse> findPendingModeration() {
        return findPendingModeration(null, null, null, "ALL", null, null, null, null, null);
    }

    /**
     * Hàng chờ duyệt có lọc.
     *
     * <p>Chỉ trả về bài CUSTOM đang PENDING và chưa được duyệt; các tiêu chí còn
     * lại AND với nhau. {@code equipment} dùng cùng quy ước với danh sách CM
     * ({@code ALL} = không lọc, {@code NONE} = bài không cần dụng cụ).</p>
     */
    @Transactional(readOnly = true)
    public List<ExerciseResponse> findPendingModeration(
            String type,
            String level,
            String movementGroup,
            String equipment,
            Boolean hasReference,
            String category,
            String search,
            LocalDate fromDate,
            LocalDate toDate
    ) {
        Map<String, Boolean> activity = levelActivity();
        String normalizedType = normalizeFilter(type);
        String normalizedLevel = normalizeFilter(level);
        String normalizedMovement = normalizeFilter(movementGroup);
        String normalizedCategory = normalizeFilter(category);
        String term = normalizeFilter(search);
        return exercises.findAll().stream()
                .filter(exercise -> SOURCE_CUSTOM.equalsIgnoreCase(exercise.getSource())
                        && Exercise.EntryStatus.PENDING.name().equalsIgnoreCase(exercise.getStatus())
                        && !exercise.isActive()
                        && !STATUS_REJECTED.equalsIgnoreCase(exercise.getModerationStatus()))
                .filter(exercise -> normalizedType == null
                        || normalizedType.equalsIgnoreCase(exercise.getType()))
                .filter(exercise -> normalizedLevel == null
                        || normalizedLevel.equalsIgnoreCase(exercise.getDifficultyLevel()))
                .filter(exercise -> normalizedMovement == null
                        || normalizedMovement.equalsIgnoreCase(
                                exercise.getMovementGroup() == null ? null : exercise.getMovementGroup().name()))
                .filter(exercise -> normalizedCategory == null
                        || normalizedCategory.equalsIgnoreCase(exercise.getCategory()))
                .filter(exercise -> hasReference == null || hasReference == exercise.isHasReference())
                .filter(exercise -> EquipmentFilter.isActive(equipment)
                        ? EquipmentFilter.matches(equipment, exercise.getEquipment())
                        : true)
                .filter(exercise -> term == null
                        || containsIgnoreCase(exercise.getName(), term)
                        || containsIgnoreCase(exercise.getCode(), term)
                        || containsIgnoreCase(exercise.getCreatedBy() == null ? null : exercise.getCreatedBy().getFullName(), term))
                .filter(exercise -> withinRange(exercise.getUpdatedAt(), fromDate, toDate))
                .sorted((first, second) -> second.getUpdatedAt().compareTo(first.getUpdatedAt()))
                .map(exercise -> toResponse(exercise, activity))
                .toList();
    }

    /** Giá trị lọc rỗng / "all" = không lọc. */
    private static String normalizeFilter(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() || "all".equalsIgnoreCase(trimmed) ? null : trimmed;
    }

    private static boolean containsIgnoreCase(String value, String term) {
        return value != null && value.toLowerCase(java.util.Locale.ROOT)
                .contains(term.toLowerCase(java.util.Locale.ROOT));
    }

    /** Khoảng ngày (bao gồm cả hai đầu); {@code null} = không giới hạn phía đó. */
    private static boolean withinRange(java.time.LocalDateTime timestamp, LocalDate from, LocalDate to) {
        if (from == null && to == null) {
            return true;
        }
        if (timestamp == null) {
            return false;
        }
        LocalDate day = timestamp.toLocalDate();
        return (from == null || !day.isBefore(from)) && (to == null || !day.isAfter(to));
    }

    private String autoCheckStatus(Exercise exercise) {
        boolean complete = exercise.getName() != null && !exercise.getName().isBlank()
                && exercise.getType() != null && !exercise.getType().isBlank()
                && exercise.getDifficultyLevel() != null && !exercise.getDifficultyLevel().isBlank()
                && exercise.getExecutionSteps() != null && !exercise.getExecutionSteps().isBlank();
        return complete ? "PASSED" : "NEEDS_REVIEW";
    }

    private String muscleGroupLabel(Exercise exercise) {
        String joined = exercise.getMuscleGroups().stream()
                .map(link -> link.getMuscleGroup().getName())
                .filter(name -> name != null && !name.isBlank())
                .distinct()
                .reduce((first, second) -> first + " · " + second)
                .orElse(null);
        // Không có dữ liệu muscle thì để trống, không lấy category thay thế.
        return joined;
    }

    private ExerciseResponse toResponse(Exercise exercise) {
        return toResponse(exercise, levelActivity(), false);
    }

    /**
     * Chuan hoa gia tri equipment cua bai tap ve MA CHUAN.
     *
     * <p>Gia tri rong = bai khong can dung cu nao. Gia tri la text tu do (du lieu
     * cu) duoc chuan hoa ve ma bang {@link EquipmentCodes#normalise(String)}.</p>
     */
    static String resolveEquipment(String value) {
        if (value == null || value.isBlank()) {
            return EquipmentCodes.BODYWEIGHT;
        }
        return EquipmentCodes.normalise(value);
    }

    /**
     * Gán nhóm chuyển động cho bài hệ thống.
     *
     * <p>CM khai báo nhóm khi tạo/sửa bài; nếu không khai báo thì suy ra từ tên
     * bài và nhóm cơ — dùng cùng quy tắc với client
     * ({@code utils/exerciseMedia.js}) để gợi ý ngưỡng khớp với nhóm mà
     * màn Exercise Tree đang hiển thị.
     */
    private void applyMovementGroup(Exercise exercise, CreateExerciseRequest request,
            boolean keepExisting) {
        String group = request.movementGroup();
        if (group == null || group.isBlank()) {
            if (keepExisting && exercise.getMovementGroup() != null) {
                return;
            }
            group = inferMovementGroup(exercise.getName(), request.muscleGroup());
        }
        try {
            exercise.setMovementGroup(Exercise.MovementGroup.valueOf(group.trim().toUpperCase(Locale.ROOT)));
        } catch (IllegalArgumentException invalidGroup) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Movement group must be PUSH, PULL, LEGS or CORE");
        }
    }

    /**
     * Suy ra nhóm chuyển động từ tên bài và nhóm cơ — dùng khi CM không chọn nhóm.
     *
     * <p>Thứ tự kiểm tra từ cụ thể nhất tới rộng nhất. Dạng số nhiều ("squats",
     * "push-ups") cũng được chấp nhận.
     */
    private String inferMovementGroup(String name, String muscleGroup) {
        String text = ((name == null ? "" : name) + " " + (muscleGroup == null ? "" : muscleGroup))
                .toLowerCase(Locale.ROOT);
        if (matchesKeyword(text, "pull", "row", "lever", "muscle up", "chin up", "ring row", "hang")) {
            return "PULL";
        }
        if (matchesKeyword(text, "plank", "hollow", "sit", "flag", "abs", "core",
                "leg raise", "knee tuck", "knee raise")) {
            return "CORE";
        }
        if (matchesKeyword(text, "squat", "lunge", "calf", "leg", "nordic", "pistol")) {
            return "LEGS";
        }
        if (matchesKeyword(text, "push", "dip", "press", "planche", "handstand")) {
            return "PUSH";
        }
        return "PUSH";
    }

    /**
     * Kiểm tra văn bản có chứa một trong các từ khoá hay không.
     *
     * <p>Từ khoá được so khớp theo ranh giới từ và cho phép hậu tố số nhiều
     * ("s" hoặc "es") để "squats"/"push-ups" vẫn khớp với "squat"/"push".
     */
    private static boolean matchesKeyword(String text, String... keywords) {
        for (String keyword : keywords) {
            if (text.matches(".*\\b" + Pattern.quote(keyword) + "(s|es)?\\b.*")) {
                return true;
            }
        }
        return false;
    }

    /** {@code active} is the effective status: the exercise is active AND its level is active. */
    private ExerciseResponse toResponse(Exercise exercise, Map<String, Boolean> activity) {
        return toResponse(exercise, activity, false);
    }

    /**
     * Danh sách (findAll / pending) không kèm physiology để tránh N+1 query.
     * Chỉ trang chi tiết (findByCode) mới nạp hồ sơ sinh lý V76.
     */
    private ExerciseResponse toResponse(Exercise exercise, Map<String, Boolean> activity, boolean includePhysiology) {
        boolean levelActive = isLevelActive(exercise.getDifficultyLevel(), activity);
        String type = "SKILL".equalsIgnoreCase(exercise.getType()) ? "Skill" : "Health";
        String source = responseSource(exercise);
        return new ExerciseResponse(
                exercise.getCode(),
                exercise.getMovementGroup() == null ? null : exercise.getMovementGroup().name(),
                exercise.getName(),
                type,
                exercise.getInstructions(),
                exercise.getCategory(),
                muscleGroupLabel(exercise),
                exercise.getDifficultyLevel(),
                exercise.getExecutionSteps(),
                exercise.getVideoUrl(),
                exercise.getAnatomyImageUrl(),
                source,
                exercise.getCreatedBy() == null ? null : exercise.getCreatedBy().getFullName(),
                exercise.getDefaultReps(),
                exercise.getDuration(),
                exercise.isActive() && levelActive,
                exercise.getUpdatedAt(),
                exercise.getUpdatedAt(),
                autoCheckStatus(exercise),
                exercise.getDefaultSets(),
                exercise.isActive(),
                levelActive,
                (includePhysiology && exercise.getId() != null) ? loadPhysiology(exercise.getId()) : null,
                exercise.isHasReference(),
                exercise.getDemoScore(),
                // Mã dụng cụ chuẩn — client dùng để lọc và hiển thị nhãn.
                exercise.getEquipment(),
                // Trạng thái khoá chỉ tính ở endpoint chi tiết (có biết member).
                null,
                exercise.getNameVi(),
                exercise.getInstructionsVi(),
                exercise.getExecutionStepsVi(),
                exercise.getStatus(),
                exercise.getDemoAnalyzedAt()
        );
    }
}
