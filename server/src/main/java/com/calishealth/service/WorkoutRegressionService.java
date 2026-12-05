package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.MemberScheduleDtos.ExerciseOptionResponse;
import com.calishealth.models.Exercise;
import com.calishealth.models.ProgressionRule;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Tìm các bài tập THAY THẾ cho 1 bài trong buổi tập, dựa trên cây
 * progression ({@code progression_rules}).
 *
 * <p>Quy tắc: mỗi cạnh là "bài A là tiền kiện của bài B", nghĩa là A <b>dễ hơn</b> B.
 * Member có hai chiều điều chỉnh trong buổi tập:</p>
 * <ul>
 *   <li><b>Hạ bài</b> — chọn một bài tiền kiện (trực tiếp hoặc đi xa hơn trong cây).</li>
 *   <li><b>Pick up bài khó hơn</b> — chọn một bài hậu kiện (bài có bài gốc làm tiền kiện).
 *       Bài này mặc định bị KHOÁ nếu member chưa mở khoá được; member phải xác nhận
 *       cảnh báo "quá sức / chấn thương" trước khi hệ thống cho dùng.</li>
 * </ul>
 *
 * <p>Trạng thái mở khóa do {@link ExerciseUnlockService} quyết định, cùng nguồn với
 * luồng chặn tập — nên bài nào hiện "khoá" ở đây thì cũng khoá ở cây bài tập.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WorkoutRegressionService {

    /** Hướng thay bài: bài dễ hơn bài gốc. */
    public static final String DIRECTION_EASIER = "EASIER";
    /** Hướng thay bài: bài khó hơn bài gốc. */
    public static final String DIRECTION_HARDER = "HARDER";

    private final ProgressionRuleRepository rules;
    private final ExerciseRepository exercises;
    private final ExerciseUnlockService unlockService;

    /**
     * Các bài có thể thay cho {@code exerciseCode}: bài tiền kiện trực tiếp và
     * các bài tiền kiện của chúng (đi xa hơn trong cây).
     *
     * <p>Kết quả sắp theo độ gần với bài gốc (bài tiền kiện trực tiếp lên đầu),
     * rồi theo độ khó tăng dần — nên bài gần nhất (dễ nhất về mặt cấu trúc cây)
     * luôn nằm trên cùng.</p>
     *
     * @param exerciseCode mã bài gốc
     * @param memberId     id user của member (để lọc bài đã mở khóa); null = không lọc
     * @return danh sách bài thay thế, rỗng khi bài gốc không có tiền kiện nào
     */
    @Transactional(readOnly = true)
    public List<ExerciseOptionResponse> regressionsOf(String exerciseCode, Long memberId) {
        return regressionsOf(exerciseCode, memberId, null);
    }

    /**
     * Các bài có thể thay cho {@code exerciseCode}, kèm trạng thái dụng cụ.
     *
     * @param owned dụng cụ member đang có — bài cần dụng cụ khác được gắn cờ
     *             {@code equipmentAvailable = false} để member biết ngay bài nào
     *             mình làm được; null = không đánh dấu
     */
    @Transactional(readOnly = true)
    public List<ExerciseOptionResponse> regressionsOf(String exerciseCode, Long memberId, List<String> owned) {
        Exercise target = exercises.findByCode(exerciseCode).orElse(null);
        if (target == null) {
            return List.of();
        }

        // BFS trên cây tiền kiện: đi ngược cạnh "prerequisite -> exercise".
        // distance = số cạnh từ bài gốc (1 = tiền kiện trực tiếp).
        Map<Long, TreeNode> tree = bfs(target.getId(), prerequisites());
        if (tree.isEmpty()) {
            return List.of();
        }

        Map<Long, Exercise> byId = exercises.findAllById(tree.keySet()).stream()
                .collect(Collectors.toMap(Exercise::getId, item -> item));
        // Bài gốc không có trong `tree` (BFS đã bỏ node gốc) nhưng vẫn cần để
        // tra mã cho `parentCode` của bài con — bài con nằm trực tiếp dưới gốc.
        byId.putIfAbsent(target.getId(), target);

        // Chỉ bài member đã mở khóa mới dùng được.
        Set<Long> locked = memberId == null
                ? Set.of()
                : unlockService.lockedExerciseIds(tree.keySet(), memberId);

        List<ExerciseOptionResponse> options = new ArrayList<>();
        for (Map.Entry<Long, TreeNode> entry : tree.entrySet()) {
            Exercise candidate = byId.get(entry.getKey());
            if (candidate == null || !candidate.isActive()) {
                continue;
            }
            options.add(new ExerciseOptionResponse(
                    candidate.getCode(),
                    candidate.getName(),
                    candidate.getDifficultyLevel(),
                    entry.getValue().distance(),
                    candidate.getType(),
                    DIRECTION_EASIER,
                    locked.contains(entry.getKey()),
                    codeOf(byId.get(entry.getValue().parentId())),
                    EquipmentCodes.normalise(candidate.getEquipment()),
                    equipmentAvailable(candidate, owned)));
        }

        options.sort(Comparator
                .comparingInt(ExerciseOptionResponse::distance)
                .thenComparingInt(option -> levelRank(option.level()))
                .thenComparing(ExerciseOptionResponse::name, String.CASE_INSENSITIVE_ORDER));
        return options;
    }

    /**
     * Member có làm được bài này với dụng cụ đang có không.
     *
     * @return null khi chưa biết dụng cụ của member (không đánh dấu), true/false khi đã biết
     */
    private static Boolean equipmentAvailable(Exercise candidate, List<String> owned) {
        if (owned == null) {
            return null;
        }
        return EquipmentCodes.isSatisfied(candidate.getEquipment(), owned);
    }

    /**
     * Các bài KHÓ hơn {@code exerciseCode}: bài mà bài gốc là tiền kiện
     * (trực tiếp hoặc đi xa hơn trong cây).
     *
     * <p>Bài khó hơn mà member chưa mở khoá vẫn được trả về kèm cờ
     * {@code locked = true} — frontend hiển thị nút khoá và cảnh báo
     * "tập khó hơn có thể quá sức / gây chấn thương".</p>
     *
     * @param exerciseCode mã bài gốc
     * @param memberId     id user của member (để biết bài nào đang khoá); null = không lọc
     */
    @Transactional(readOnly = true)
    public List<ExerciseOptionResponse> progressionsOf(String exerciseCode, Long memberId) {
        return progressionsOf(exerciseCode, memberId, null);
    }

    /**
     * Các bài KHÓ hơn {@code exerciseCode}, kèm trạng thái dụng cụ.
     *
     * @param owned dụng cụ member đang có — bài cần dụng cụ khác được gắn cờ
     *             {@code equipmentAvailable = false}; null = không đánh dấu
     */
    @Transactional(readOnly = true)
    public List<ExerciseOptionResponse> progressionsOf(String exerciseCode, Long memberId, List<String> owned) {
        Exercise target = exercises.findByCode(exerciseCode).orElse(null);
        if (target == null) {
            return List.of();
        }

        Map<Long, TreeNode> tree = bfs(target.getId(), successors());
        if (tree.isEmpty()) {
            return List.of();
        }

        Map<Long, Exercise> byId = exercises.findAllById(tree.keySet()).stream()
                .collect(Collectors.toMap(Exercise::getId, item -> item));
        // Bài gốc không có trong `tree` nhưng vẫn cần để tra mã cho
        // `parentCode` của bài con — bài con nằm trực tiếp dưới gốc.
        byId.putIfAbsent(target.getId(), target);

        Set<Long> locked = memberId == null
                ? Set.of()
                : unlockService.lockedExerciseIds(tree.keySet(), memberId);

        List<ExerciseOptionResponse> options = new ArrayList<>();
        for (Map.Entry<Long, TreeNode> entry : tree.entrySet()) {
            Exercise candidate = byId.get(entry.getKey());
            if (candidate == null || !candidate.isActive()) {
                continue;
            }
            options.add(new ExerciseOptionResponse(
                    candidate.getCode(),
                    candidate.getName(),
                    candidate.getDifficultyLevel(),
                    entry.getValue().distance(),
                    candidate.getType(),
                    DIRECTION_HARDER,
                    locked.contains(entry.getKey()),
                    codeOf(byId.get(entry.getValue().parentId())),
                    EquipmentCodes.normalise(candidate.getEquipment()),
                    equipmentAvailable(candidate, owned)));
        }

        options.sort(Comparator
                .comparingInt(ExerciseOptionResponse::distance)
                .thenComparingInt(option -> levelRank(option.level()))
                .thenComparing(ExerciseOptionResponse::name, String.CASE_INSENSITIVE_ORDER));
        return options;
    }

    /**
     * Cạnh đi ngược trên cây tiền kiện: exercise -> prerequisite.
     * Bản đồ này dùng để BFS từ bài gốc về phía các bài DỄ HƠN.
     */
    private Map<Long, List<Long>> prerequisites() {
        return rules.findAllByOrderByIdAsc().stream()
                .collect(Collectors.groupingBy(
                        rule -> rule.getExercise().getId(),
                        Collectors.mapping(rule -> rule.getPrerequisiteExercise().getId(), Collectors.toList())));
    }

    /**
     * Cạnh đi thuận trên cây hậu kiện: prerequisite -> exercise.
     * Bản đồ này dùng để BFS từ bài gốc về phía các bài KHÓ HƠN.
     */
    private Map<Long, List<Long>> successors() {
        return rules.findAllByOrderByIdAsc().stream()
                .collect(Collectors.groupingBy(
                        rule -> rule.getPrerequisiteExercise().getId(),
                        Collectors.mapping(rule -> rule.getExercise().getId(), Collectors.toList())));
    }

    /**
     * BFS từ bài gốc theo cạnh đã định hướng.
     *
     * <p>Kết quả là map exerciseId -> {@link TreeNode}, trong đó node giữ cả
     * khoảng cách tới bài gốc lẫn mã bài CHA (bài đã đi qua để tới được node
     * này). Nhờ vậy frontend dựng được cây: các bài cùng cha nằm cùng nhánh,
     * sắp theo đúng thứ tự trong cây progression.</p>
     */
    private Map<Long, TreeNode> bfs(Long startId, Map<Long, List<Long>> edges) {
        Map<Long, TreeNode> visited = new HashMap<>();
        Deque<Long> queue = new ArrayDeque<>();
        queue.add(startId);
        visited.put(startId, new TreeNode(0, null));
        while (!queue.isEmpty()) {
            Long current = queue.poll();
            TreeNode currentNode = visited.get(current);
            for (Long neighbour : edges.getOrDefault(current, List.of())) {
                if (visited.containsKey(neighbour)) {
                    continue;
                }
                visited.put(neighbour, new TreeNode(currentNode.distance() + 1, current));
                queue.add(neighbour);
            }
        }
        visited.remove(startId);
        return visited;
    }

    /**
     * Một nút trong cây progression: khoảng cách tới bài gốc + bài cha.
     *
     * @param distance số cạnh từ bài gốc
     * @param parentId id bài cha (null = bài gốc, tức tiền kiện trực tiếp)
     */
    private record TreeNode(int distance, Long parentId) {}

    /** Mã bài tập từ entity; null khi entity thiếu. */
    private static String codeOf(Exercise exercise) {
        return exercise == null ? null : exercise.getCode();
    }

    /**
     * Bài thay thế có hợp lệ không: phải là tiền kiện (trực tiếp hoặc xa hơn)
     * của bài gốc trong cây progression.
     *
     * @param originalCode    mã bài gốc trong workout
     * @param replacementCode mã bài member muốn thay vào
     * @return true khi hợp lệ
     */
    @Transactional(readOnly = true)
    public boolean isValidReplacement(String originalCode, String replacementCode) {
        if (originalCode == null || replacementCode == null) {
            return false;
        }
        if (originalCode.equals(replacementCode)) {
            return false;
        }
        return regressionsOf(originalCode, null).stream()
                .anyMatch(option -> option.code().equals(replacementCode));
    }

    /**
     * Bài thay thế có hợp lệ theo CHIỀU KHÓ HƠN không: bài mới phải là hậu kiện
     * của bài gốc trong cây progression.
     *
     * @param originalCode    mã bài gốc trong workout
     * @param replacementCode mã bài member muốn thay vào
     * @return true khi hợp lệ
     */
    @Transactional(readOnly = true)
    public boolean isValidHarderReplacement(String originalCode, String replacementCode) {
        if (originalCode == null || replacementCode == null) {
            return false;
        }
        if (originalCode.equals(replacementCode)) {
            return false;
        }
        return progressionsOf(originalCode, null).stream()
                .anyMatch(option -> option.code().equals(replacementCode));
    }

    /** Bài đã mở khóa hay chưa — chặn member thay bằng bài chưa mở khoá. */
    @Transactional(readOnly = true)
    public boolean isUnlocked(String exerciseCode, Long memberId) {
        Exercise exercise = exercises.findByCode(exerciseCode).orElse(null);
        if (exercise == null) {
            return false;
        }
        return !unlockService.isLocked(exercise.getId(), memberId);
    }

    /** Mã bài có tồn tại và đang hoạt động không. */
    @Transactional(readOnly = true)
    public boolean exists(String exerciseCode) {
        if (exerciseCode == null || exerciseCode.isBlank()) {
            return false;
        }
        return exercises.findByCode(exerciseCode.trim())
                .map(Exercise::isActive)
                .orElse(false);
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
}
