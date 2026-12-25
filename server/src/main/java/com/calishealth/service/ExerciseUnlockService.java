package com.calishealth.service;

import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSkillProgress;
import com.calishealth.models.ProgressionRule;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberSkillProgressRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import com.calishealth.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Set;

/**
 * Trạng thái mở khoá của bài tập trong Exercise Tree, theo góc nhìn của từng member.
 *
 * <p>Nguồn sự thật là đồ thị {@code progression_rules} (cạnh "bài A là tiền kiện của bài B")
 * kết hợp với tiến độ thực tế của member trong {@code member_skill_progress}.
 * Trạng thái mỗi bài gồm 3 giá trị:
 * <ul>
 *   <li>{@code MASTERED} — member đã chinh phục bài này (dòng tiến độ {@code UNLOCKED}).</li>
 *   <li>{@code CURRENT} — bài đang mở: mọi bài tiền kiện đều đã MASTERED, hoặc bài gốc
 *       của cây (không có tiền kiện nào) nên luôn mở.</li>
 *   <li>{@code LOCKED} — còn bài tiền kiện chưa chinh phục.</li>
 * </ul>
 *
 * <p><b>Ngoài ra</b>, sau khi member xác định trình độ (qua khảo sát hoặc tự chọn ở hồ sơ),
 * mọi bài tập có độ khó <b>thấp hơn hoặc bằng</b> trình độ đó sẽ được mở khoá luôn — không
 * cần chinh phục bài tiền kiện. Thang độ khó của bài tập chính là thang level của hệ thống
 * (Beginner &lt; Intermediate &lt; Advanced), lấy từ {@code exercises.difficulty_level}.
 * Nhờ vậy member mới tập được ngay các bài ở tầm với sức mình, còn các bài khó hơn vẫn phải
 * đi qua cây progression như cũ.
 *
 * <p>Lớp này là nguồn duy nhất cho quy tắc "member chỉ được tập bài đã mở khoá":
 * {@link ExerciseTreeService} dùng nó để dựng cây, còn luồng tập
 * ({@link ProgressionRuleService#submitResult}) dùng nó để chặn bài đang khoá.
 * Tách riêng để hai nơi luôn dùng cùng một định nghĩa — trước đây trạng thái chỉ
 * nằm rải rác trong {@code ExerciseTreeService} nên không nơi nào khác tra cứu được.</p>
 */
@Service
public class ExerciseUnlockService {
    public static final String STATE_MASTERED = "MASTERED";
    public static final String STATE_CURRENT = "CURRENT";
    public static final String STATE_LOCKED = "LOCKED";

    /** Thang độ khó chuẩn của hệ thống, từ thấp đến cao. */
    private static final List<String> LEVEL_LADDER = List.of("Beginner", "Intermediate", "Advanced");

    private final ProgressionRuleRepository progressionRules;
    private final MemberSkillProgressRepository skillProgress;
    private final MemberProfileRepository memberProfiles;
    private final UserRepository users;
    private final FitnessLevelRepository fitnessLevels;
    /** Trạng thái onboarding: member bỏ qua khảo sát thì mở hết thư viện. */
    private final MemberOnboardingService onboarding;
    /** Tra cứu bài ngoài cây progression để áp cổng level (xem isLocked). */
    private final ExerciseRepository exercises;

    @Autowired
    public ExerciseUnlockService(ProgressionRuleRepository progressionRules,
                                 MemberSkillProgressRepository skillProgress,
                                 MemberProfileRepository memberProfiles,
                                 UserRepository users,
                                 FitnessLevelRepository fitnessLevels,
                                 MemberOnboardingService onboarding,
                                 ExerciseRepository exercises) {
        this.progressionRules = progressionRules;
        this.skillProgress = skillProgress;
        this.memberProfiles = memberProfiles;
        this.users = users;
        this.fitnessLevels = fitnessLevels;
        this.onboarding = onboarding;
        this.exercises = exercises;
    }

    /** Constructor tương thích ngược cho test cũ (chưa có ExerciseRepository). */
    public ExerciseUnlockService(ProgressionRuleRepository progressionRules,
                                 MemberSkillProgressRepository skillProgress,
                                 MemberProfileRepository memberProfiles,
                                 UserRepository users,
                                 FitnessLevelRepository fitnessLevels,
                                 MemberOnboardingService onboarding) {
        this(progressionRules, skillProgress, memberProfiles, users, fitnessLevels, onboarding, null);
    }

    /**
     * Trạng thái mở khoá của mọi bài trong cây, theo member.
     *
     * @param memberId id user của member
     * @return map exerciseId -> trạng thái (MASTERED / CURRENT / LOCKED)
     */
    @Transactional(readOnly = true)
    public Map<Long, String> statesByExercise(Long memberId) {
        List<ProgressionRule> allRules = progressionRules.findAllByOrderByIdAsc();
        Map<Long, Exercise> exercises = new LinkedHashMap<>();
        Map<Long, Set<Long>> prerequisites = new HashMap<>();
        Map<Long, Set<Long>> activePrerequisites = new HashMap<>();
        for (ProgressionRule rule : allRules) {
            Exercise exercise = rule.getExercise();
            Exercise prerequisite = rule.getPrerequisiteExercise();
            exercises.putIfAbsent(prerequisite.getId(), prerequisite);
            exercises.putIfAbsent(exercise.getId(), exercise);
            prerequisites.computeIfAbsent(exercise.getId(), ignored -> new HashSet<>()).add(prerequisite.getId());
            if (ProgressionRuleService.STATUS_ACTIVE.equals(rule.getStatus())) {
                activePrerequisites.computeIfAbsent(exercise.getId(), ignored -> new HashSet<>()).add(prerequisite.getId());
            }
        }
        if (exercises.isEmpty()) {
            return Map.of();
        }
        Set<Long> exerciseIds = exercises.keySet();
        Map<Long, String> storedStates = loadSkillStates(memberId, exerciseIds);
        Map<Long, String> states = resolveStates(exercises, prerequisites, activePrerequisites, storedStates);
        applyLevelUnlocks(exercises, states, memberId);
        applyLevelGate(exercises, states, memberId);
        return states;
    }

    /**
     * Mở khoá mọi bài tập có độ khó không vượt quá trình độ của member.
     *
     * <p>Member đã xác định trình độ (qua khảo sát hoặc tự chọn ở hồ sơ) thì được
     * tập ngay các bài ở tầm với sức mình: Beginner mở hết bài Beginner,
     * Intermediate mở Beginner + Intermediate, Advanced mở tất cả. Các bài khó
     * hơn trình độ vẫn phải đi qua cây progression như cũ.
     *
     * <p>Bài đã MASTERED giữ nguyên trạng thái — mở khoá theo level không xoá
     * tiến độ đã chinh phục.</p>
     *
     * @param exercises các bài trong cây (id -> bài)
     * @param states     trạng thái hiện tại (sẽ được cập nhật tại chỗ)
     * @param memberId   id user của member
     */
    private void applyLevelUnlocks(Map<Long, Exercise> exercises, Map<Long, String> states, Long memberId) {
        int memberLevelRank = memberLevelRank(memberId);
        if (memberLevelRank < 0) {
            // Chưa có trình độ: member bỏ qua khảo sát thì mở hết thư viện (không có
            // trình độ để so), còn lại giữ luật progression.
            if (onboarding.hasSkippedSurvey(memberId)) {
                exercises.keySet().forEach(id -> {
                    if (!STATE_MASTERED.equals(states.get(id))) {
                        states.put(id, STATE_CURRENT);
                    }
                });
            }
            return;
        }
        // Đọc thang level MỘT LẦN cho cả lần lượt bài (không query lặp).
        List<String> ladder = levelLadder();
        for (Map.Entry<Long, Exercise> entry : exercises.entrySet()) {
            Long exerciseId = entry.getKey();
            if (STATE_MASTERED.equals(states.get(exerciseId))) {
                continue;
            }
            int exerciseLevelRank = levelRank(entry.getValue().getDifficultyLevel(), ladder);
            if (exerciseLevelRank >= 0 && exerciseLevelRank <= memberLevelRank) {
                states.put(exerciseId, STATE_CURRENT);
            }
        }
    }

    /**
     * Cổng level: bài hệ thống có độ khó VƯỢT quá trình độ member thì LOCKED,
     * kể cả khi bài là gốc cây hoặc đã đủ tiền kiện. Bài đã MASTERED giữ nguyên.
     * Member chưa có trình độ (rank < 0) không áp cổng này — giữ luật progression
     * và trường hợp bỏ qua khảo sát mở hết như applyLevelUnlocks.
     */
    private void applyLevelGate(Map<Long, Exercise> exercises, Map<Long, String> states, Long memberId) {
        int memberLevelRank = memberLevelRank(memberId);
        if (memberLevelRank < 0) {
            return;
        }
        List<String> ladder = levelLadder();
        for (Map.Entry<Long, Exercise> entry : exercises.entrySet()) {
            Long exerciseId = entry.getKey();
            if (STATE_MASTERED.equals(states.get(exerciseId))) {
                continue;
            }
            int exerciseLevelRank = levelRank(entry.getValue().getDifficultyLevel(), ladder);
            if (exerciseLevelRank > memberLevelRank) {
                states.put(exerciseId, STATE_LOCKED);
            }
        }
    }

    /** Tên level hiện tại của member (rỗng khi chưa xác định trình độ). */
    public java.util.Optional<String> memberLevelName(Long memberId) {
        if (memberId == null) {
            return java.util.Optional.empty();
        }
        MemberProfile profile = memberProfiles.findByUserId(memberId).orElse(null);
        if (profile == null || profile.getFitnessLevel() == null) {
            return java.util.Optional.empty();
        }
        String name = profile.getFitnessLevel().getName();
        return name == null || name.isBlank() ? java.util.Optional.empty() : java.util.Optional.of(name);
    }

    /**
     * Level cho trước có vượt quá trình độ của member không.
     * Chưa có trình độ hoặc level ngoài thang thì không khóa theo cổng này.
     */
    public boolean isLevelLockedFor(Long memberId, String levelName) {
        if (memberId == null || levelName == null || levelName.isBlank()) {
            return false;
        }
        int memberRank = memberLevelRank(memberId);
        if (memberRank < 0) {
            return false;
        }
        int rank = levelRank(levelName, levelLadder());
        return rank >= 0 && rank > memberRank;
    }

    private boolean isMastered(Long exerciseId, Long memberId) {
        if (exerciseId == null || memberId == null) {
            return false;
        }
        MemberProfile profile = memberProfiles.findByUserId(memberId).orElse(null);
        if (profile == null) {
            return false;
        }
        return skillProgress.findByMemberProfile_IdAndExercise_Id(profile.getId(), exerciseId)
                .map(row -> ProgressionRuleService.PROGRESS_UNLOCKED.equals(row.getStatus()))
                .orElse(false);
    }

    /**
     * Thứ hạng trình độ của member trong thang level (0 = Beginner, 1 = Intermediate, 2 = Advanced).
     *
     * <p>Đọc từ {@code member_profiles.fitness_level_id}; member chưa xác định trình độ
     * thì trả -1 (không mở khoá gì theo level).</p>
     */
    private int memberLevelRank(Long memberId) {
        if (memberId == null) {
            return -1;
        }
        MemberProfile profile = memberProfiles.findByUserId(memberId).orElse(null);
        if (profile == null || profile.getFitnessLevel() == null) {
            return -1;
        }
        return levelRank(profile.getFitnessLevel().getName(), levelLadder());
    }

    /**
     * Thứ hạng của một tên level trong thang level.
     *
     * <p>So sánh không phân biệt hoa thường. Level không nằm trong thang (ví dụ level
     * do Content Manager tự đặt) thì trả -1 để không mở khoá nhầm.</p>
     *
     * @param levelName tên level
     * @param ladder    thang level đã đọc
     * @return thứ hạng (0..n-1) hoặc -1 nếu không xác định được
     */
    private static int levelRank(String levelName, List<String> ladder) {
        if (levelName == null || levelName.isBlank()) {
            return -1;
        }
        String value = levelName.trim();
        for (int index = 0; index < ladder.size(); index += 1) {
            if (ladder.get(index).equalsIgnoreCase(value)) {
                return index;
            }
        }
        return -1;
    }

    /**
     * Thang level của hệ thống, từ thấp đến cao.
     *
     * <p>Đọc từ bảng {@code fitness_levels} (sắp xếp theo {@code score_min}) để các
     * level do Content Manager thêm vào cũng được tính đúng. Khi đọc lỗi thì rơi về
     * thang mặc định.</p>
     */
    private List<String> levelLadder() {
        try {
            List<String> names = fitnessLevels.findAll(
                            Sort.by(Sort.Order.asc("scoreMin"), Sort.Order.asc("id")))
                    .stream()
                    .map(FitnessLevel::getName)
                    .filter(name -> name != null && !name.isBlank())
                    .toList();
            return names.isEmpty() ? LEVEL_LADDER : names;
        } catch (RuntimeException exception) {
            return LEVEL_LADDER;
        }
    }

    /**
     * Bài này có đang bị khoá với member này không.
     *
     * <p>Bài KHÔNG nằm trong cây progression (không có rule nào liên quan) thì coi như
     * luôn tập được — không có gì để mở khoá. Cùng bạn custom của member cũng vậy:
     * member tự tạo thì tự tập được.</p>
     *
     * @param exerciseId id bài tập
     * @param memberId   id user của member
     * @return true khi bài đang LOCKED
     */
    @Transactional(readOnly = true)
    public boolean isLocked(Long exerciseId, Long memberId) {
        if (exerciseId == null || memberId == null) {
            return false;
        }
        Map<Long, String> states = statesByExercise(memberId);
        String state = states.get(exerciseId);
        if (STATE_LOCKED.equals(state)) {
            return true;
        }
        // Bài ngoài cây progression: trước đây coi như luôn tập được. Nay vẫn áp
        // cổng level — bài hệ thống khó hơn trình độ member thì khóa, trừ khi đã
        // MASTERED (không có trong cây thì không có dòng tiến độ để mastered).
        if (exercises != null && !states.containsKey(exerciseId)) {
            return exercises.findById(exerciseId)
                    .filter(Exercise::isSystem)
                    .map(exercise -> isLevelLockedFor(memberId, exercise.getDifficultyLevel()))
                    .orElse(false);
        }
        return false;
    }

    /**
     * Bài nào trong danh sách đang bị khoá với member này.
     *
     * @param exerciseIds các id bài cần kiểm tra
     * @param memberId    id user của member
     * @return tập id của các bài đang LOCKED (không theo thứ tự đầu vào)
     */
    @Transactional(readOnly = true)
    public Set<Long> lockedExerciseIds(Collection<Long> exerciseIds, Long memberId) {
        if (exerciseIds == null || exerciseIds.isEmpty() || memberId == null) {
            return Set.of();
        }
        Map<Long, String> states = statesByExercise(memberId);
        Set<Long> locked = new HashSet<>();
        for (Long id : exerciseIds) {
            if (STATE_LOCKED.equals(states.get(id))) {
                locked.add(id);
            }
        }
        // Bài hệ thống ngoài cây progression: áp cổng level tại đây để danh sách
        // (list/favorites) dùng lockedExerciseIds cũng khóa đúng như isLocked.
        if (exercises != null) {
            List<Long> outsideTree = exerciseIds.stream()
                    .filter(id -> !states.containsKey(id))
                    .distinct()
                    .toList();
            if (!outsideTree.isEmpty()) {
                for (Exercise exercise : exercises.findAllById(outsideTree)) {
                    if (exercise.isSystem()
                            && !isMastered(exercise.getId(), memberId)
                            && isLevelLockedFor(memberId, exercise.getDifficultyLevel())) {
                        locked.add(exercise.getId());
                    }
                }
            }
        }
        return java.util.Collections.unmodifiableSet(locked);
    }

    /**
     * Chặn buổi tập bài đang khoá.
     *
     * @throws ResponseStatusException 403 khi bài đang LOCKED
     */
    @Transactional(readOnly = true)
    public void requireUnlocked(Long exerciseId, Long memberId) {
        if (!isLocked(exerciseId, memberId)) {
            return;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "This exercise is still locked. Complete its prerequisites in the Exercise Tree first.");
    }

    /**
     * Đọc trạng thái tiến độ của member trên các bài trong cây.
     *
     * <p>Nguồn sự thật là {@code member_skill_progress}: {@code UNLOCKED} = đã chinh phục,
     * còn lại ({@code IN_PROGRESS} / chưa có dòng) = đang tập.</p>
     */
    private Map<Long, String> loadSkillStates(Long memberId, Set<Long> exerciseIds) {
        if (memberId == null) {
            return Map.of();
        }
        MemberProfile profile = memberProfiles.findByUserId(memberId).orElse(null);
        if (profile == null) {
            return Map.of();
        }
        Map<Long, String> states = new HashMap<>();
        for (MemberSkillProgress row : skillProgress.findAllByMemberProfile_IdAndExercise_IdIn(
                profile.getId(), exerciseIds)) {
            Long exerciseId = row.getExercise() == null ? null : row.getExercise().getId();
            if (exerciseId == null) {
                continue;
            }
            String status = row.getStatus();
            states.put(exerciseId, ProgressionRuleService.PROGRESS_UNLOCKED.equals(status)
                    ? STATE_MASTERED
                    : STATE_CURRENT);
        }
        return states;
    }

    /**
     * Lan trạng thái từ các bài gốc xuống (duyệt theo thứ tự ưu tiên độ khó).
     *
     * <p>Một bài là CURRENT khi mọi bài tiền kiện ACTIVE của nó đã MASTERED; bài gốc
     * (không có tiền kiện) luôn là CURRENT nên member mới không bị chặn ở bước đầu.</p>
     */
    private Map<Long, String> resolveStates(
            Map<Long, Exercise> exercises,
            Map<Long, Set<Long>> prerequisites,
            Map<Long, Set<Long>> activePrerequisites,
            Map<Long, String> storedStates
    ) {
        Comparator<Long> byDifficulty = Comparator.comparingLong(Long::longValue);
        Map<Long, Integer> remainingPrerequisites = new HashMap<>();
        Map<Long, List<Long>> nextExercises = new HashMap<>();
        exercises.keySet().forEach(id -> remainingPrerequisites.put(id, 0));
        activePrerequisites.forEach((exerciseId, prerequisiteIds) -> {
            remainingPrerequisites.put(exerciseId, prerequisiteIds.size());
            prerequisiteIds.forEach(prerequisiteId ->
                    nextExercises.computeIfAbsent(prerequisiteId, ignored -> new ArrayList<>()).add(exerciseId));
        });

        PriorityQueue<Long> ready = new PriorityQueue<>(byDifficulty);
        remainingPrerequisites.forEach((id, count) -> {
            if (count == 0) ready.add(id);
        });

        Map<Long, String> states = new HashMap<>();
        while (!ready.isEmpty()) {
            Long id = ready.remove();
            String savedState = storedStates.get(id);
            if (STATE_MASTERED.equals(savedState)) {
                // Da chinh phuc -> luon tap duoc, ke ca khi prerequisite con bi xoa.
                states.put(id, STATE_MASTERED);
            } else if (activePrerequisites.containsKey(id)) {
                // Chi mo khoa khi MOI tien kien ACTIVE deu da MASTERED.
                boolean unlocked = activePrerequisites.get(id).stream()
                        .allMatch(prerequisiteId -> STATE_MASTERED.equals(states.get(prerequisiteId)));
                states.put(id, unlocked ? STATE_CURRENT : STATE_LOCKED);
            } else {
                states.put(id, STATE_CURRENT);
            }

            for (Long nextId : nextExercises.getOrDefault(id, List.of())) {
                int remaining = remainingPrerequisites.compute(nextId, (ignored, count) -> count - 1);
                if (remaining == 0) ready.add(nextId);
            }
        }

        exercises.keySet().forEach(id -> states.putIfAbsent(id, STATE_LOCKED));
        return states;
    }
}
