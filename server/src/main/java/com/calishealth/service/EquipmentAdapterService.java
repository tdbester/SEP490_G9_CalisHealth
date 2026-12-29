package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentDtos.AdaptedExercise;
import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.models.EquipmentSubstitution;
import com.calishealth.models.Exercise;
import com.calishealth.models.ProgressionRule;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.EquipmentSubstitutionRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Điều chỉnh kế hoạch tập theo dụng cụ member đang có.
 *
 * <p>Trước đây {@code member_profiles.available_equipment} chỉ được lưu và hiển thị
 * ở màn Profile — nó không ảnh hưởng gì tới kế hoạch. Member khai "chỉ có trọng
 * lượng cơ thể" vẫn nhận kế hoạch chứa bài cần xà kéo.</p>
 *
 * <p>Lớp này giải quyết đúng chỗ đó, theo 3 tầng xử lý cho MỖI bài tập:</p>
 * <ol>
 *   <li><b>T1</b> — bài không cần dụng cụ → giữ nguyên.</li>
 *   <li><b>T2</b> — bài cần dụng cụ, member có → giữ nguyên.</li>
 *   <li><b>T3</b> — bài cần dụng cụ, member KHÔNG có:
 *     <ul>
 *       <li><b>Lớp 3</b> — bảng ánh xạ do Content Manager khai (ưu tiên cao nhất).</li>
 *       <li><b>Lớp 2</b> — tự suy ra từ cây progression: bài cùng nhóm cơ, cùng độ
 *           khó hoặc dễ hơn, đã mở khoá, và <b>không cần dụng cụ nào</b>.</li>
 *       <li><b>Lớp 1</b> — không tìm được gì → giữ bài gốc và gắn cờ "cần dụng cụ",
 *           để member tự chọn bài khác trong cây progression.</li>
 *     </ul>
 *   </li>
 * </ol>
 *
 * <p>Thứ tự này bảo đảm member luôn có đường ra: hoặc tập được ngay, hoặc được
 * gọi tên bài thay thế tốt nhất, hoặc tối thiểu biết chính xác mình thiếu gì.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class EquipmentAdapterService {

    private final EquipmentSubstitutionRepository substitutions;
    private final ExerciseRepository exercises;
    private final ProgressionRuleRepository progressionRules;
    private final ExerciseUnlockService unlockService;

    /**
     * Điều chỉnh một buổi tập theo dụng cụ member có.
     *
     * @param workout       buổi tập gốc
     * @param memberCodes   mã dụng cụ member đang có
     * @param memberId      id user (để biết bài nào đã mở khoá); null = không lọc mở khoá
     * @return kết quả điều chỉnh, không có gì thay đổi thì trả về {@link AdaptationResult#empty()}
     */
    @Transactional(readOnly = true)
    public AdaptationResult adapt(WorkoutEntry workout, List<String> memberCodes, Long memberId) {
        return adapt(workout, memberCodes, memberId, false);
    }

    /**
     * Như {@link #adapt(WorkoutEntry, List, Long)} nhưng có thể BẮT BUỘC phù hợp dụng cụ.
     *
     * @param strictEquipment true = bài nào cần dụng cụ member không có mà không
     *                        thay thế được thì bị LOẠI khỏi buổi tập (không gợi ý
     *                        bài member không thể tập); false = giữ bài kèm cờ cảnh báo
     */
    @Transactional(readOnly = true)
    public AdaptationResult adapt(WorkoutEntry workout, List<String> memberCodes, Long memberId,
                                  boolean strictEquipment) {
        if (workout == null || workout.getExercises() == null || workout.getExercises().isEmpty()) {
            return AdaptationResult.empty();
        }
        List<String> owned = EquipmentCodes.sanitise(memberCodes);
        Map<String, String> codes = new LinkedHashMap<>();
        Map<String, AdaptedExercise> details = new LinkedHashMap<>();
        Set<String> dropped = new LinkedHashSet<>();
        boolean changed = false;
        // Bài thay thế đã dùng trong buổi tập này — mỗi bài chỉ xuất hiện một
        // lần, tránh việc 2 bài gốc bị thay bằng cùng một bài.
        Set<String> usedReplacements = new HashSet<>();
        // Các bài ĐANG GIỮ trong buổi tập cũng là "đã dùng": bài thay thế không
        // được trùng với bài đã có, nếu không buổi tập sẽ lặp bài.
        for (WorkoutExerciseItem item : workout.getExercises()) {
            if (item.getExercise() == null) {
                continue;
            }
            String required = EquipmentCodes.normalise(item.getExercise().getEquipment());
            if (EquipmentCodes.isSatisfied(required, owned)) {
                usedReplacements.add(item.getExercise().getCode());
            }
        }

        for (WorkoutExerciseItem item : workout.getExercises()) {
            Exercise original = item.getExercise();
            if (original == null) {
                continue;
            }
            String originalCode = original.getCode();
            String required = EquipmentCodes.normalise(original.getEquipment());

            if (EquipmentCodes.isSatisfied(required, owned)) {
                // T1 / T2 — giữ nguyên bài gốc.
                codes.put(originalCode, originalCode);
                continue;
            }

            // T3 — member thiếu dụng cụ.
            Exercise replacement = findReplacement(original, owned, memberId, usedReplacements);
            if (replacement != null) {
                usedReplacements.add(replacement.getCode());
                codes.put(originalCode, replacement.getCode());
                details.put(originalCode, new AdaptedExercise(
                        replacement.getCode(),
                        replacement.getName(),
                        originalCode,
                        original.getName(),
                        EquipmentCodes.normalise(replacement.getEquipment()),
                        required,
                        true,
                        false,
                        reason(replacement, required)));
                changed = true;
            } else if (strictEquipment) {
                // Lớp 1 + bắt buộc phù hợp dụng cụ -> loại khỏi buổi tập thay vì
                // gợi ý một bài member không thể thực hiện.
                dropped.add(originalCode);
                changed = true;
            } else {
                // Lớp 1 — không có bài thay thế: giữ bài gốc + gắn cờ.
                codes.put(originalCode, originalCode);
                details.put(originalCode, new AdaptedExercise(
                        originalCode,
                        original.getName(),
                        originalCode,
                        original.getName(),
                        required,
                        required,
                        false,
                        true,
                        "Missing " + required));
            }
            changed = true;
        }
        if (!changed) {
            return AdaptationResult.empty();
        }
        return new AdaptationResult(codes, details, dropped);
    }

    /**
     * Bài thay thế tốt nhất cho một bài gốc.
     *
     * <p>Thử bảng của Content Manager trước (Lớp 3), sau đó tự suy ra từ cây
     * progression (Lớp 2).</p>
     *
     * @param usedReplacements các bài đã dùng làm bài thay thế trong buổi tập này
     * @return bài thay thế, null khi không tìm được
     */
    private Exercise findReplacement(Exercise original, List<String> owned, Long memberId,
                                    Set<String> usedReplacements) {
        Exercise fromTable = fromSubstitutionTable(original, owned, usedReplacements);
        if (fromTable != null) {
            return fromTable;
        }
        return fromProgressionTree(original, owned, memberId, usedReplacements);
    }

    /**
     * Lớp 3 — ánh xạ do Content Manager khai báo.
     *
     * <p>Ưu tiên cao nhất vì người quản lý đã suy nghĩ kỹ về vai trò của hai bài.
     * Chỉ dùng bản ghi {@code EQUIPMENT_VARIANT} — bản ghi {@code EQUIPMENT_ONLY}
     * nghĩa là "giữ bài gốc", không phải "thay".</p>
     */
    private Exercise fromSubstitutionTable(Exercise original, List<String> owned, Set<String> usedReplacements) {
        List<EquipmentSubstitution> rows =
                substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc(
                        original.getCode(), "ACTIVE");
        // Ưu tiên bài KHÔNG DỤNG CỤ trước, sau mới đến bài cần đúng dụng cụ member có.
        return rows.stream()
                .filter(row -> EquipmentSubstitution.RELATION_EQUIPMENT_VARIANT.equals(row.getRelationType()))
                .map(row -> exercises.findByCode(row.getReplacementCode()).orElse(null))
                .filter(java.util.Objects::nonNull)
                .filter(Exercise::isActive)
                .filter(candidate -> !usedReplacements.contains(candidate.getCode()))
                .filter(candidate -> EquipmentCodes.isSatisfied(candidate.getEquipment(), owned))
                .min(Comparator
                        .comparingInt((Exercise candidate) ->
                                EquipmentCodes.BODYWEIGHT.equals(EquipmentCodes.normalise(candidate.getEquipment())) ? 0 : 1)
                        .thenComparingInt(row -> rows.indexOf(row)))
                .orElse(null);
    }

    /**
     * Lớp 2 — tự suy ra từ cây progression.
     *
     * <p>Ứng viên phải thỏa đồng thời:</p>
     * <ul>
     *   <li>cùng {@code movementGroup} — cùng vùng cơ, đóng vai trò tương đương;</li>
     *   <li>độ khó KHÔNG KHÓ HƠN bài gốc — không biến bài dễ thành bài khó hơn;</li>
     *   <li>đã mở khoá với member (nếu biết member);</li>
     *   <li>không cần dụng cụ nào — đây là ứng viên TỐT NHẤT.</li>
     * </ul>
     *
     * <p>Ưu tiên bài không cần dụng cụ trước; cùng điểm thì ưu tiên bài gần bài gốc
     * nhất trong cây (tiền kiện trực tiếp) và độ khó gần nhất.</p>
     */
    private Exercise fromProgressionTree(Exercise original, List<String> owned, Long memberId,
                                          Set<String> usedReplacements) {
        List<ProgressionRule> rules = progressionRules.findAllByOrderByIdAsc();
        Map<Long, Exercise> byId = new HashMap<>();
        Map<Long, List<Long>> prerequisites = new HashMap<>();
        for (ProgressionRule rule : rules) {
            Exercise exercise = rule.getExercise();
            Exercise prerequisite = rule.getPrerequisiteExercise();
            byId.putIfAbsent(exercise.getId(), exercise);
            byId.putIfAbsent(prerequisite.getId(), prerequisite);
            prerequisites.computeIfAbsent(exercise.getId(), ignored -> new ArrayList<>())
                    .add(prerequisite.getId());
        }
        if (byId.isEmpty()) {
            return null;
        }

        // Khoảng cách tới bài gốc trong cây (BFS ngược cạnh "prerequisite -> exercise").
        Map<Long, Integer> distance = new HashMap<>();
        java.util.Deque<Long> queue = new java.util.ArrayDeque<>();
        distance.put(original.getId(), 0);
        queue.add(original.getId());
        while (!queue.isEmpty()) {
            Long current = queue.poll();
            for (Long child : prerequisites.getOrDefault(current, List.of())) {
                if (!distance.containsKey(child)) {
                    distance.put(child, distance.get(current) + 1);
                    queue.add(child);
                }
            }
        }
        distance.remove(original.getId());

        Set<Long> locked = memberId == null
                ? Set.of()
                : unlockService.lockedExerciseIds(distance.keySet(), memberId);

        List<Exercise> candidates = new ArrayList<>();
        for (Map.Entry<Long, Integer> entry : distance.entrySet()) {
            Exercise candidate = byId.get(entry.getKey());
            if (candidate == null || !candidate.isActive() || candidate.getId() == original.getId()) {
                continue;
            }
            if (usedReplacements.contains(candidate.getCode())) {
                continue;
            }
            if (locked.contains(entry.getKey())) {
                continue;
            }
            if (!sameMovementGroup(original, candidate)) {
                continue;
            }
            if (levelRank(candidate.getDifficultyLevel()) > levelRank(original.getDifficultyLevel())) {
                continue;
            }
            if (!EquipmentCodes.isSatisfied(candidate.getEquipment(), owned)) {
                continue;
            }
            candidates.add(candidate);
        }
        if (candidates.isEmpty()) {
            return null;
        }
        candidates.sort(Comparator
                // Bài không cần dụng cụ nào luôn tốt nhất.
                .comparingInt((Exercise candidate) ->
                        EquipmentCodes.BODYWEIGHT.equals(EquipmentCodes.normalise(candidate.getEquipment())) ? 0 : 1)
                // Rồi tới bài gần bài gốc nhất trong cây.
                .thenComparingInt(candidate -> distance.getOrDefault(candidate.getId(), Integer.MAX_VALUE))
                // Rồi tới độ khó gần nhất.
                .thenComparingInt(candidate -> levelRank(candidate.getDifficultyLevel()))
                .thenComparing(Exercise::getCode));
        return candidates.get(0);
    }

    /** Cùng nhóm vùng cơ — hai bài đóng vai trò tương đương trong buổi tập. */
    private static boolean sameMovementGroup(Exercise original, Exercise candidate) {
        if (original.getMovementGroup() == null || candidate.getMovementGroup() == null) {
            return false;
        }
        return original.getMovementGroup() == candidate.getMovementGroup();
    }

    /** Thứ hạng độ khó: Beginner < Intermediate < Advanced; bài không xếp thì 99. */
    static int levelRank(String level) {
        if (level == null || level.isBlank()) {
            return 99;
        }
        String value = level.trim().toLowerCase(Locale.ROOT);
        return switch (value) {
            case "beginner" -> 0;
            case "intermediate" -> 1;
            case "advanced" -> 2;
            default -> 99;
        };
    }

    /** Lý do điều chỉnh, hiển thị cho member. */
    private static String reason(Exercise replacement, String required) {
        return "Replaced with " + replacement.getName() + " — " + required + " is not available";
    }
}
