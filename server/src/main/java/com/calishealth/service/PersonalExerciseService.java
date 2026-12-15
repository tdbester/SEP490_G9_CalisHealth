package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.CreatePersonalExerciseRequestDTO;
import com.calishealth.dtos.ContentTextCheckRequestDTO;
import com.calishealth.dtos.ContentTextCheckResponseDTO;
import com.calishealth.dtos.PageResponseDTO;
import com.calishealth.dtos.PersonalExerciseResponseDTO;
import com.calishealth.dtos.SubmissionCountsDTO;
import com.calishealth.exception.ResourceNotFoundException;
import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.User;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.ExerciseModerationHistoryRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.specification.PersonalExerciseSpecification;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@Slf4j
public class PersonalExerciseService {
    private final ExerciseRepository exercises;
    private final ExerciseModerationHistoryRepository moderationHistory;
    private final UserRepository users;
    private final FitnessLevelRepository fitnessLevels;
    private final ContentModerationService moderation;
    private final ExerciseVideoStorageService videoStorage;
    private final MediaRegistryService mediaRegistry;
    private final ExerciseMuscleGroupCatalog muscleGroupCatalog;
    private final SystemNotificationService systemNotifications;
    private final ContentNameGuardService contentNameGuard;

    /**
     * Level do Content Manager quản lý trong Level & Benchmark Criteria nên tên level lấy động
     * từ bảng fitness_levels; bài của member không được dùng level ngoài danh sách đó.
     *
     * <p>Giống Content Manager: bài MỚI không được tạo ở level đang bị ẩn (INACTIVE).</p>
     */
    private String resolveLevelName(String level) {
        if (level == null || level.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please select an exercise level");
        }
        return fitnessLevels.findByNameIgnoreCase(level.trim())
                .map(FitnessLevel::getName)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Choose a valid exercise level"));
    }

    /**
     * Level mới phải đang ACTIVE. Bài đã tồn tại vẫn sửa được ở level cũ (kể cả khi level đó
     * sau này bị ẩn) — chỉ chặn khi MEMBER đổi sang level đang không active.
     */
    private void assertLevelUsable(String requestedLevel, String currentLevel) {
        String name = resolveLevelName(requestedLevel);
        if (currentLevel != null && name.equalsIgnoreCase(currentLevel.trim())) {
            return;
        }
        boolean active = fitnessLevels.findByNameIgnoreCase(name)
                .map(item -> "ACTIVE".equalsIgnoreCase(item.getStatus()))
                .orElse(true);
        if (!active) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Level " + name + " is inactive. Choose an active level or activate it in Level & Benchmark Criteria");
        }
    }

    @Transactional(readOnly = true)
    public ContentTextCheckResponseDTO checkText(ContentTextCheckRequestDTO request) {
        return new ContentTextCheckResponseDTO(moderation.findFlaggedWords(
                request.title(), request.description(), request.guideSteps(), request.targetMuscle()));
    }

    public PersonalExerciseResponseDTO createPersonalExercise(
            String memberEmail,
            CreatePersonalExerciseRequestDTO request,
            MultipartFile videoFile
    ) {
        return createPersonalExercise(memberEmail, request, videoFile, null);
    }

    @Transactional
    public PersonalExerciseResponseDTO createPersonalExercise(
            String memberEmail,
            CreatePersonalExerciseRequestDTO request,
            MultipartFile videoFile,
            MultipartFile anatomyImageFile
    ) {
        User member = requireMember(memberEmail);
        String textReason = moderation.checkText(
                request.title(), request.description(), request.guideSteps(), request.targetMuscle());
        if (textReason != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, textReason);
        }
        // Tên bài tập cá nhân không được trùng tuyệt đối với tên của một workout nào.
        contentNameGuard.assertExerciseNameNotUsedByWorkout(request.title(), null);
        // ... và cũng không được trùng với tên một bài tập khác trong thư viện.
        contentNameGuard.assertExerciseNameNotUsedByExercise(request.title(), null);
        // Level phải đang ACTIVE (giống quy tắc Content Manager áp cho bài hệ thống).
        assertLevelUsable(request.level(), null);
        // Nháp được phép chưa có video: member lưu thông tin trước, bổ sung video sau.
        boolean asDraft = Boolean.TRUE.equals(request.asDraft());
        boolean hasVideo = videoFile != null && !videoFile.isEmpty();
        videoStorage.validateVideoFile(videoFile, !asDraft);
        String videoReason = hasVideo ? moderation.checkVideo(videoFile) : null;
        ContentModerationService.ModerationResult result = moderation.combine(textReason, videoReason);
        String videoUrl = hasVideo && videoReason == null ? videoStorage.store(videoFile, memberEmail) : null;
        String anatomyImageUrl = null;
        try {
            anatomyImageUrl = storeAnatomyImage(anatomyImageFile, memberEmail);
            Exercise exercise = new Exercise();
            exercise.setCode(temporaryExerciseCode());
            exercise.setName(request.title().trim());
            exercise.setDescription(request.description() == null ? "" : request.description().trim());
            exercise.setType(resolveExerciseType(request.type()));
            exercise.setSystem(false);
            exercise.setAuthor(member);
            exercise.setCreatedBy(member);
            exercise.setSource(ExerciseService.SOURCE_CUSTOM);
            // Bài mới luôn được lưu ở trạng thái DRAFT: chưa có video demo nào được
            // MediaPipe phân tích nên chưa đủ điều kiện vào hàng chờ. Member quét
            // demo rồi gọi `submit` để chuyển sang PENDING.
            // Lưu nháp có video bị đánh giá xấu thì vẫn giữ DRAFT (không đẩy sang
            // REJECTED) vì nháp chưa phải là lần gửi chính thức.
            exercise.setStatus(asDraft || result.isPassed()
                    ? Exercise.EntryStatus.DRAFT
                    : Exercise.EntryStatus.REJECTED);
            exercise.setActive(false);
            exercise.setLevel(resolveLevelName(request.level()));
            applyCountConfiguration(exercise, request);
            exercise.setGuideSteps(String.join("\n", request.guideSteps()));
            exercise.setGuide(exercise.getGuideSteps());
            exercise.setVideoUrl(videoUrl);
            exercise.setDemoVideoUrl(videoUrl);
            exercise.setAnatomyImageUrl(anatomyImageUrl);
            exercise.setShareWithCommunity(Boolean.TRUE.equals(request.shareWithCommunity()));
            applyMovementGroup(exercise, request);
            applyEquipment(exercise, request);
            Exercise saved = exercises.save(exercise);
            saved.setCode(customExerciseCode(saved.getId()));
            muscleGroupCatalog.assign(saved, request.targetMuscle());
            saved = exercises.save(saved);
            if (asDraft) {
                // Nháp: giữ nguyên DRAFT, không ghi lý do từ chối và không thông báo CM.
                return toResponse(saved, null);
            }
            if (!result.isPassed()) {
                recordRejection(saved, result.rejectionReason());
                return toResponse(saved, result.rejectionReason());
            }
            // Chưa có dữ liệu góc khớp từ demo nên chưa vào hàng chờ duyệt.
            return toResponse(saved, null);
        } catch (RuntimeException exception) {
            mediaRegistry.release(videoUrl, "Upload not saved");
            mediaRegistry.release(anatomyImageUrl, "Upload not saved");
            throw exception;
        }
    }

    /**
     * Overload cũ (không có filter dụng cụ) — giữ lại để không phá vỡ call-site cũ.
     */
    @Transactional(readOnly = true)
    public PageResponseDTO<PersonalExerciseResponseDTO> getMemberSubmissions(
            String memberEmail,
            Exercise.EntryStatus status,
            String search,
            String level,
            int page,
            int size
    ) {
        return getMemberSubmissions(memberEmail, status, search, level, null, null, page, size);
    }

    @Transactional(readOnly = true)
    public PageResponseDTO<PersonalExerciseResponseDTO> getMemberSubmissions(
            String memberEmail,
            Exercise.EntryStatus status,
            String search,
            String level,
            String equipment,
            String type,
            int page,
            int size
    ) {
        User member = requireMember(memberEmail);
        validatePage(page, size);
        if (status == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Submission status is required");
        }
        Page<Exercise> result = exercises.findAll(
                PersonalExerciseSpecification.withFilters(member.getId(), status, search, level, equipment, type),
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
        List<Exercise> content = result.getContent();
        Map<String, String> rejectionReasons = moderationHistory.findLatestRejectionReasons(
                content.stream()
                        .filter(exercise -> Exercise.EntryStatus.REJECTED.name().equals(exercise.getStatus()))
                        .map(Exercise::getCode)
                        .toList());
        return new PageResponseDTO<>(
                content.stream().map(exercise -> toResponse(exercise,
                        rejectionReasons.get(exercise.getCode()))).toList(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                result.hasNext(),
                result.hasPrevious());
    }

    @Transactional(readOnly = true)
    public SubmissionCountsDTO getSubmissionCounts(String memberEmail) {
        Long memberId = requireMember(memberEmail).getId();
        return new SubmissionCountsDTO(
                exercises.countByAuthorAndSourceAndModerationStatuses(
                        memberId, "CUSTOM", List.of("PENDING")),
                exercises.countByAuthorAndSourceAndModerationStatuses(
                        memberId, "CUSTOM", List.of("REJECTED")),
                exercises.countByAuthorAndSourceAndModerationStatuses(
                        memberId, "CUSTOM", List.of("ACTIVE", "ACCEPTED")),
                exercises.countByAuthorAndSourceAndModerationStatuses(
                        memberId, "CUSTOM", List.of("DRAFT")));
    }

    @Transactional(readOnly = true)
    public PersonalExerciseResponseDTO getPersonalExercise(String memberEmail, Long exerciseId) {
        User member = requireMember(memberEmail);
        Exercise exercise = exercises.findByIdAndCreatedBy_IdAndSource(exerciseId, member.getId(), "CUSTOM")
                .orElseThrow(() -> new ResourceNotFoundException("Personal exercise not found"));
        return toResponse(exercise, latestRejectionReason(exercise));
    }

    public PersonalExerciseResponseDTO resubmitPersonalExercise(
            String memberEmail,
            Long exerciseId,
            CreatePersonalExerciseRequestDTO request,
            MultipartFile videoFile
    ) {
        return resubmitPersonalExercise(memberEmail, exerciseId, request, videoFile, null);
    }

    @Transactional
    public PersonalExerciseResponseDTO resubmitPersonalExercise(
            String memberEmail,
            Long exerciseId,
            CreatePersonalExerciseRequestDTO request,
            MultipartFile videoFile,
            MultipartFile anatomyImageFile
    ) {
        User member = requireMember(memberEmail);
        Exercise exercise = exercises.findByIdAndCreatedBy_IdAndSource(exerciseId, member.getId(), "CUSTOM")
                .orElseThrow(() -> new ResourceNotFoundException("Personal exercise not found"));
        if (!Exercise.EntryStatus.REJECTED.name().equals(exercise.getStatus())
                && !Exercise.EntryStatus.DRAFT.name().equals(exercise.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only rejected or draft exercises can be resubmitted");
        }

        String textReason = moderation.checkText(
                request.title(), request.description(), request.guideSteps(), request.targetMuscle());
        if (textReason != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, textReason);
        }
        contentNameGuard.assertExerciseNameNotUsedByWorkout(request.title(), null);
        contentNameGuard.assertExerciseNameNotUsedByExercise(request.title(), exercise.getId());
        // Giữ nguyên level cũ vẫn sửa được; chỉ chặn khi đổi sang level đang không active.
        assertLevelUsable(request.level(), exercise.getLevel());
        boolean wasDraft = Exercise.EntryStatus.DRAFT.name().equals(exercise.getStatus());
        boolean hasNewVideo = videoFile != null && !videoFile.isEmpty();
        if (hasNewVideo) {
            videoStorage.validateVideoFile(videoFile, true);
        }
        boolean keepCurrentVideo = Boolean.TRUE.equals(request.keepCurrentVideo()) && !hasNewVideo;
        // Bản nháp được lưu mà chưa cần video: chưa có video nào và cũng không tải mới
        // thì đây là nháp chưa hoàn chỉnh, không phải lần gửi bị từ chối.
        boolean draftWithoutVideo = wasDraft && !hasNewVideo
                && exercise.getVideoUrl() == null;
        String videoReason = hasNewVideo
                ? moderation.checkVideo(videoFile)
                : keepCurrentVideo && exercise.getVideoUrl() != null
                    ? null
                    : draftWithoutVideo
                        ? null
                        : "Video check: we could not detect a full body in most frames. Re-record in better light with your whole body in frame.";
        String rejectionReason = Stream.of(textReason, videoReason)
                .filter(value -> value != null && !value.isBlank())
                .reduce((left, right) -> left + " " + right)
                .orElse(null);
        String replacementVideoUrl = null;
        if (hasNewVideo && videoReason == null) {
            replacementVideoUrl = videoStorage.store(videoFile, memberEmail);
        }

        String previousVideoUrl = exercise.getVideoUrl();
        String replacementAnatomyUrl = storeAnatomyImage(anatomyImageFile, memberEmail);
        String previousAnatomyUrl = exercise.getAnatomyImageUrl();
        try {
            exercise.setName(request.title().trim());
            exercise.setDescription(request.description() == null ? "" : request.description().trim());
            exercise.setLevel(resolveLevelName(request.level()));
            muscleGroupCatalog.assign(exercise, request.targetMuscle());
            applyCountConfiguration(exercise, request);
            exercise.setGuideSteps(String.join("\n", request.guideSteps()));
            exercise.setGuide(exercise.getGuideSteps());
            if (replacementVideoUrl != null) {
                exercise.setVideoUrl(replacementVideoUrl);
                exercise.setDemoVideoUrl(replacementVideoUrl);
            }
            if (replacementAnatomyUrl != null) {
                exercise.setAnatomyImageUrl(replacementAnatomyUrl);
            }
            if (request.shareWithCommunity() != null) {
                exercise.setShareWithCommunity(request.shareWithCommunity());
            }
            if (replacementVideoUrl != null) {
                // Video mới -> dữ liệu tham chiếu của video cũ không còn đúng:
                // phải quét lại MediaPipe trước khi được gửi duyệt.
                exercise.setHasReference(false);
                exercise.setDemoScore(null);
                exercise.setDemoAnalyzedAt(null);
            }
            // Bản nháp sửa nhiều lần vẫn ở DRAFT cho tới khi member bấm "Gửi duyệt".
            boolean demoReady = exercise.isHasReference();
            exercise.setStatus(rejectionReason != null
                    ? Exercise.EntryStatus.REJECTED
                    : wasDraft
                        ? Exercise.EntryStatus.DRAFT
                        : demoReady
                            ? Exercise.EntryStatus.PENDING
                            : Exercise.EntryStatus.DRAFT);
            exercise.setActive(false);
            applyMovementGroup(exercise, request);
            applyEquipment(exercise, request);
            Exercise saved = exercises.save(exercise);
            if (rejectionReason != null) {
                recordRejection(saved, rejectionReason);
            } else if (!wasDraft && demoReady) {
                systemNotifications.notifyContentManagersPendingApproval(saved.getName());
            }
            if (replacementVideoUrl != null && previousVideoUrl != null) {
                mediaRegistry.release(previousVideoUrl, "Replaced by a newer video");
            }
            if (replacementAnatomyUrl != null && previousAnatomyUrl != null) {
                mediaRegistry.release(previousAnatomyUrl, "Replaced by a newer image");
            }
            return toResponse(saved, rejectionReason);
        } catch (RuntimeException exception) {
            mediaRegistry.release(replacementVideoUrl, "Upload not saved");
            mediaRegistry.release(replacementAnatomyUrl, "Upload not saved");
            throw exception;
        }
    }

    public PersonalExerciseResponseDTO updateAcceptedPersonalExercise(
            String memberEmail,
            Long exerciseId,
            CreatePersonalExerciseRequestDTO request,
            MultipartFile videoFile
    ) {
        return updateAcceptedPersonalExercise(memberEmail, exerciseId, request, videoFile, null);
    }

    /**
     * Gửi duyệt một bản nháp: DRAFT -> PENDING.
     *
     * <p>Đây là cổng chặn thật sự của luồng "chỉ nhận bài có video demo đã được
     * MediaPipe trích được góc khớp": bài chỉ vào hàng chờ duyệt khi đã có dữ
     * liệu tham chiếu ({@code hasReference}) từ video demo của chính member.
     * Thiếu dữ liệu đó thì bài ở lại DRAFT và member nhận lỗi rõ ràng để sửa
     * video rồi quét lại.</p>
     */
    @Transactional
    public PersonalExerciseResponseDTO submitPersonalExercise(String memberEmail, Long exerciseId) {
        User member = requireMember(memberEmail);
        Exercise exercise = exercises.findByIdAndCreatedBy_IdAndSource(exerciseId, member.getId(), "CUSTOM")
                .orElseThrow(() -> new ResourceNotFoundException("Personal exercise not found"));
        if (!Exercise.EntryStatus.DRAFT.name().equals(exercise.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only draft exercises can be submitted for review");
        }
        if (exercise.getVideoUrl() == null || exercise.getVideoUrl().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Upload a demo video before submitting");
        }
        if (!exercise.isHasReference()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Analyze the demo video first: MediaPipe could not read joint angles from it");
        }
        exercise.setStatus(Exercise.EntryStatus.PENDING);
        exercise.setActive(false);
        Exercise saved = exercises.save(exercise);
        systemNotifications.notifyContentManagersPendingApproval(saved.getName());
        return toResponse(saved, null);
    }

    @Transactional
    public PersonalExerciseResponseDTO updateAcceptedPersonalExercise(
            String memberEmail,
            Long exerciseId,
            CreatePersonalExerciseRequestDTO request,
            MultipartFile videoFile,
            MultipartFile anatomyImageFile
    ) {
        User member = requireMember(memberEmail);
        Exercise exercise = exercises.findByIdAndCreatedBy_IdAndSource(exerciseId, member.getId(), "CUSTOM")
                .orElseThrow(() -> new ResourceNotFoundException("Personal exercise not found"));
        if (!"ACCEPTED".equals(exercise.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only accepted exercises can be edited here");
        }

        String textReason = moderation.checkText(
                request.title(), request.description(), request.guideSteps(), request.targetMuscle());
        if (textReason != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, textReason);
        }
        contentNameGuard.assertExerciseNameNotUsedByWorkout(request.title(), null);
        contentNameGuard.assertExerciseNameNotUsedByExercise(request.title(), exercise.getId());
        // Giữ nguyên level cũ vẫn sửa được; chỉ chặn khi đổi sang level đang không active.
        assertLevelUsable(request.level(), exercise.getLevel());
        boolean hasNewVideo = videoFile != null && !videoFile.isEmpty();
        if (hasNewVideo) {
            videoStorage.validateVideoFile(videoFile, true);
        }
        String videoReason = hasNewVideo ? moderation.checkVideo(videoFile) : null;
        String rejectionReason = Stream.of(textReason, videoReason)
                .filter(value -> value != null && !value.isBlank())
                .reduce((left, right) -> left + " " + right)
                .orElse(null);
        String replacementVideoUrl = null;
        if (hasNewVideo && videoReason == null) {
            replacementVideoUrl = videoStorage.store(videoFile, memberEmail);
        }

        String previousVideoUrl = exercise.getVideoUrl();
        String replacementAnatomyUrl = storeAnatomyImage(anatomyImageFile, memberEmail);
        String previousAnatomyUrl = exercise.getAnatomyImageUrl();
        try {
            exercise.setName(request.title().trim());
            exercise.setDescription(request.description() == null ? "" : request.description().trim());
            exercise.setLevel(resolveLevelName(request.level()));
            muscleGroupCatalog.assign(exercise, request.targetMuscle());
            applyCountConfiguration(exercise, request);
            exercise.setGuideSteps(String.join("\n", request.guideSteps()));
            exercise.setGuide(exercise.getGuideSteps());
            if (replacementVideoUrl != null) {
                exercise.setVideoUrl(replacementVideoUrl);
                exercise.setDemoVideoUrl(replacementVideoUrl);
            }
            if (replacementAnatomyUrl != null) {
                exercise.setAnatomyImageUrl(replacementAnatomyUrl);
            }
            if (request.shareWithCommunity() != null) {
                exercise.setShareWithCommunity(request.shareWithCommunity());
            }
            exercise.setStatus(rejectionReason == null
                    ? Exercise.EntryStatus.ACCEPTED
                    : Exercise.EntryStatus.REJECTED);
            exercise.setActive(rejectionReason == null);
            applyMovementGroup(exercise, request);
            applyEquipment(exercise, request);
            Exercise saved = exercises.save(exercise);
            if (rejectionReason != null) {
                recordRejection(saved, rejectionReason);
            }
            if (replacementVideoUrl != null && previousVideoUrl != null) {
                mediaRegistry.release(previousVideoUrl, "Replaced by a newer video");
            }
            if (replacementAnatomyUrl != null && previousAnatomyUrl != null) {
                mediaRegistry.release(previousAnatomyUrl, "Replaced by a newer image");
            }
            return toResponse(saved, rejectionReason);
        } catch (RuntimeException exception) {
            mediaRegistry.release(replacementVideoUrl, "Upload not saved");
            mediaRegistry.release(replacementAnatomyUrl, "Upload not saved");
            throw exception;
        }
    }

    @Transactional
    public void deletePersonalExercise(String memberEmail, Long exerciseId) {
        User member = requireMember(memberEmail);
        Exercise exercise = exercises.findByIdAndCreatedBy_IdAndSource(exerciseId, member.getId(), "CUSTOM")
                .orElseThrow(() -> new ResourceNotFoundException("Personal exercise not found"));
        exercises.delete(exercise);
        if (exercise.getVideoUrl() != null) {
            mediaRegistry.release(exercise.getVideoUrl(), "Exercise was deleted");
        }
        if (exercise.getAnatomyImageUrl() != null) {
            mediaRegistry.release(exercise.getAnatomyImageUrl(), "Exercise was deleted");
        }
    }

    private void applyCountConfiguration(
            Exercise exercise,
            CreatePersonalExerciseRequestDTO request
    ) {
        String countType = request.countType();
        if (countType == null) {
            countType = request.defaultDuration() != null && request.defaultReps() == null
                    ? "duration"
                    : "reps_sets";
        }
        if ("reps_sets".equals(countType)) {
            Integer sets = request.sets() != null ? request.sets() : request.defaultSets();
            Integer reps = request.reps() != null ? request.reps() : request.defaultReps();
            if (sets == null || reps == null || sets < 1 || sets > 20 || reps < 1 || reps > 1000) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sets and reps must be valid");
            }
            exercise.setCategory("REPS");
            exercise.setDefaultSets(sets);
            exercise.setDefaultReps(reps);
            exercise.setDefaultDuration(null);
            return;
        }

        Integer duration = request.duration() != null ? request.duration() : request.defaultDuration();
        if (duration == null || duration < 1 || duration > 3600) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duration must be between 1 and 3600 seconds");
        }
        // Bài HOLD cũng có số hiệp như bài REPS: một plank 3 hiệp × 30 giây là
        // cấu hình hợp lệ. Trước đây nhánh này luôn ép 1 hiệp nên member không
        // thể khai nhiều hiệp cho bài giữ tư thế.
        Integer sets = request.sets() != null ? request.sets() : request.defaultSets();
        if (sets == null) {
            sets = 1;
        }
        if (sets < 1 || sets > 20) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sets must be between 1 and 20");
        }
        exercise.setCategory("HOLD");
        exercise.setDefaultSets(sets);
        exercise.setDefaultReps(null);
        exercise.setDefaultDuration(duration);
    }

    /**
     * Gán nhóm chuyển động cho bài của member.
     *
     * <p>Member khai báo nhóm khi tạo bài; nếu không khai báo thì suy ra từ tên
     * bài và nhóm cơ đã chọn — dùng cùng quy tắc với client
     * ({@code utils/exerciseMedia.js}) để gợi ý ngưỡng khớp với nhóm mà
     * màn Exercise Tree đang hiển thị.
     */
    private void applyMovementGroup(Exercise exercise, CreatePersonalExerciseRequestDTO request) {
        String group = request.movementGroup();
        if (group == null || group.isBlank()) {
            group = inferMovementGroup(exercise.getName(), request.targetMuscle());
        }
        exercise.setMovementGroup(Exercise.MovementGroup.valueOf(group));
    }

    /**
     * Lưu dụng cụ của bài tập theo mã chuẩn.
     *
     * <p>Rỗng = không cần dụng cụ nào. Giá trị lạ được chuẩn hoá về mã hợp lệ.</p>
     */
    private void applyEquipment(Exercise exercise, CreatePersonalExerciseRequestDTO request) {
        String equipment = request.equipment();
        if (equipment == null || equipment.isBlank()) {
            exercise.setEquipment(EquipmentCodes.BODYWEIGHT);
            return;
        }
        exercise.setEquipment(EquipmentCodes.normalise(equipment));
    }

    /**
     * Suy ra nhóm chuyển động từ tên bài và nhóm cơ — dùng khi member không
     * chọn nhóm.
     *
     * <p>Dùng cùng quy tắc với {@link ExerciseService#inferMovementGroup} để
     * gợi ý ngưỡng khớp với nhóm mà màn Exercise Tree đang hiển thị.
     */
    private String inferMovementGroup(String name, String targetMuscle) {
        String text = ((name == null ? "" : name) + " " + (targetMuscle == null ? "" : targetMuscle))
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

    /**
     * Loại bài member chọn khi tạo ({@code HEALTH} hoặc {@code SKILL}).
     *
     * <p>Null/rỗng = {@code HEALTH} để client cũ không gửi trường này vẫn chạy
     * như trước. Không suy ra nhóm kỹ năng chi tiết (handstand, muscle-up...) —
     * đúng phạm vi đã chốt.</p>
     */
    private static Exercise.EntryType resolveExerciseType(String type) {
        if (type == null || type.isBlank()) {
            return Exercise.EntryType.HEALTH;
        }
        String normalized = type.trim().toUpperCase(Locale.ROOT);
        return switch (normalized) {
            case "HEALTH" -> Exercise.EntryType.HEALTH;
            case "SKILL" -> Exercise.EntryType.SKILL;
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Exercise type must be HEALTH or SKILL");
        };
    }

    private User requireMember(String email) {
        return users.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authenticated member not found"));
    }

    private static String customExerciseCode(Long id) {
        return "CU_" + id;
    }

    private static String temporaryExerciseCode() {
        return "TMP-" + UUID.randomUUID().toString().replace("-", "").substring(0, 24);
    }

    private void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Page must be non-negative and size must be between 1 and 100");
        }
    }

    private PersonalExerciseResponseDTO toResponse(Exercise exercise, String rejectionReason) {
        List<String> steps = exercise.getGuideSteps() == null || exercise.getGuideSteps().isBlank()
                ? List.of()
                : exercise.getGuideSteps().lines().map(String::trim).filter(step -> !step.isBlank()).toList();
        return new PersonalExerciseResponseDTO(
                exercise.getId(),
                exercise.getName(),
                exercise.getDescription(),
                exercise.getLevel() == null ? null : levelLabel(exercise.getLevel()),
                steps,
                exercise.getVideoUrl(),
                exercise.getAnatomyImageUrl(),
                exercise.getStatus(),
                rejectionReason,
                exercise.getMuscleGroup(),
                exercise.getDefaultSets(),
                exercise.getDefaultReps(),
                exercise.getDefaultDuration(),
                exercise.getCreatedAt(),
                exercise.getUpdatedAt(),
                exercise.getMovementGroup() == null ? null : exercise.getMovementGroup().name(),
                exercise.getEquipment(),
                exercise.isHasReference(),
                exercise.getDemoScore(),
                exercise.getCode());
    }

    private String latestRejectionReason(Exercise exercise) {
        if (!Exercise.EntryStatus.REJECTED.name().equals(exercise.getStatus())) {
            return null;
        }
        return moderationHistory.findLatestRejectionReasons(List.of(exercise.getCode()))
                .get(exercise.getCode());
    }

    private void recordRejection(Exercise exercise, String reason) {
        moderationHistory.insert(
                exercise.getCode(),
                exercise.getName(),
                exercise.getType(),
                exercise.getMuscleGroup(),
                exercise.getDifficultyLevel(),
                exercise.getDescription() == null ? exercise.getInstructions() : exercise.getDescription(),
                exercise.getCategory(),
                exercise.getGuideSteps() == null ? exercise.getExecutionSteps() : exercise.getGuideSteps(),
                exercise.getVideoUrl(),
                exercise.getAnatomyImageUrl(),
                exercise.getCreatedBy() == null ? null : exercise.getCreatedBy().getFullName(),
                "REJECTED",
                reason);
    }

    private String levelLabel(String level) {
        String value = level.toLowerCase(Locale.ROOT);
        return Character.toUpperCase(value.charAt(0)) + value.substring(1);
    }

    private String storeAnatomyImage(MultipartFile imageFile, String memberEmail) {
        return imageFile == null || imageFile.isEmpty()
                ? null
                : videoStorage.storeAnatomyImage(imageFile, memberEmail);
    }
}
