package com.calishealth.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class ProgressionRuleDtos {
    private ProgressionRuleDtos() {}

    public record ExerciseRef(String code, String name, String type, String category) {}

    /** Một cạnh "làm {@code prerequisite} đạt ngưỡng thì mở khóa {@code exercise}". */
    public record RuleSummary(
            Long id,
            String ruleName,
            String status,
            /** REPS hoặc HOLD, suy ra từ cách đo của bài prerequisite. */
            String measureType,
            int requiredSets,
            Integer requiredReps,
            Integer requiredSeconds,
            BigDecimal minAccuracy,
            ExerciseRef exercise,
            ExerciseRef prerequisite,
            LocalDateTime updatedAt
    ) {}

    public record RuleList(
            List<RuleSummary> rules,
            long activeCount,
            long inactiveCount,
            List<ExerciseRef> availableExercises
    ) {}

    public record RuleDetail(
            RuleSummary rule,
            /** Số member đã mở khóa bài đích. */
            long unlockedMembers,
            /** Các rule khác mở khóa cùng bài đích. */
            List<RuleSummary> sameTargetRules,
            /** Các rule mà bài đích là prerequisite (bước tiếp theo của chuỗi). */
            List<RuleSummary> nextRules
    ) {}

    /** Một bài tập xuất hiện trong ít nhất một rule; là node của Exercise Tree. */
    public record TreeNode(String code, String name, String type, String category, String difficultyLevel,
                           List<String> muscleGroups, String equipment) {}

    /** Một rule dưới dạng cạnh có hướng prerequisite -> exercise (bài được mở khóa). */
    public record TreeEdge(
            Long ruleId,
            String status,
            String measureType,
            int requiredSets,
            Integer requiredReps,
            Integer requiredSeconds,
            BigDecimal minAccuracy,
            String prerequisiteCode,
            String exerciseCode
    ) {}

    /** Toàn bộ đồ thị thăng tiến (cả rule ACTIVE và INACTIVE); client tự chia nhóm và xếp bố cục. */
    public record RuleTree(List<TreeNode> nodes, List<TreeEdge> edges) {}

    public record SaveRuleRequest(
            @NotBlank String exerciseCode,
            @NotBlank String prerequisiteCode,
            @Min(1) int requiredSets,
            Integer requiredReps,
            Integer requiredSeconds,
            @NotNull @DecimalMin("1") @DecimalMax("100") BigDecimal minAccuracy,
            @NotBlank String status
    ) {}

    /** Sửa ngưỡng của rule có sẵn. Cặp bài không đổi được, muốn đổi thì tạo rule mới. */
    public record UpdateRuleRequest(
            @Min(1) int requiredSets,
            Integer requiredReps,
            Integer requiredSeconds,
            @NotNull @DecimalMin("1") @DecimalMax("100") BigDecimal minAccuracy,
            @NotBlank String status
    ) {}

    /**
     * Kết quả một set do client (MediaPipe) đếm; backend tự tính lại % từ các số này.
     *
     * @param setNumber số thứ tự set trong bài (1-based). Client gửi kèm để
     *                 backend biết set nào thuộc lần tập nào — khi member tập
     *                 lại một set ("làm lại set") thì set cùng số thứ tự được
     *                 ghi đè, điểm tổng kết lấy lần tập cuối cùng.
     * @param formScore điểm tư thế của set (0-100). Optional: client cũ không
     *                 gửi thì backend để null và tự suy ra nếu có thể.
     */
    public record SetResultInput(
            @Min(1) Integer setNumber,
            @Min(0) int totalReps,
            @Min(0) int cleanReps,
            @Min(0) int totalSeconds,
            @Min(0) int cleanSeconds,
            @DecimalMin("0") @DecimalMax("100") BigDecimal formScore,
            @Min(0) Integer elapsedSeconds,
            @Min(0) Integer restSecondsBefore
    ) {
        /**
         * Constructor rút gọn cho client cũ / test: không gửi số thứ tự set và
         * điểm tư thế.
         */
        public SetResultInput(int totalReps, int cleanReps, int totalSeconds, int cleanSeconds) {
            this(null, totalReps, cleanReps, totalSeconds, cleanSeconds, null, totalSeconds, null);
        }

        /**
         * Constructor rút gọn có số thứ tự set (dùng khi kiểm thử "làm lại set").
         */
        public SetResultInput(Integer setNumber, int totalReps, int cleanReps, int totalSeconds, int cleanSeconds) {
            this(setNumber, totalReps, cleanReps, totalSeconds, cleanSeconds, null, totalSeconds, null);
        }

        /** Constructor tương thích ngược (test/client cũ): có điểm tư thế nhưng chưa có elapsed/rest-before. */
        public SetResultInput(Integer setNumber, int totalReps, int cleanReps, int totalSeconds, int cleanSeconds,
                              BigDecimal formScore) {
            this(setNumber, totalReps, cleanReps, totalSeconds, cleanSeconds, formScore, totalSeconds, null);
        }
    }

    public record SubmitExerciseResultRequest(
            @NotBlank String exerciseCode,
            @NotEmpty @Size(max = 30) List<@Valid SetResultInput> sets,
            /**
             * Nguồn buổi tập: {@code DAILY_PLAN} khi member tập theo kế hoạch ngày,
             * {@code LIBRARY} (hoặc bỏ trống) khi tập bài lẻ / workout trong thư viện.
             * V83 thêm cột `workout_sessions.source` để phân biệt 2 luồng tập.
             */
            @Size(max = 20) String source,
            @Min(1) Integer plannedSets,
            @Min(0) Integer plannedRepsPerSet,
            @Min(0) Integer plannedSecondsPerSet,
            @Min(0) Integer plannedRestSeconds,
            @DecimalMin("0") @DecimalMax("100") BigDecimal finalAccuracy
    ) {
        public SubmitExerciseResultRequest(String exerciseCode, List<@Valid SetResultInput> sets, String source) {
            this(exerciseCode, sets, source, null, null, null, null, null);
        }
    }

    public record RuleEvaluation(
            Long ruleId,
            ExerciseRef unlocks,
            boolean passed,
            int qualifyingSets,
            int requiredSets,
            /** % clean (0-100) tính từ số đếm; null khi không có mẫu để đánh giá. */
            BigDecimal cleanRate,
            BigDecimal minAccuracy,
            String message
    ) {}

    public record ExerciseResultResponse(
            Long sessionId,
            ExerciseRef exercise,
            BigDecimal cleanRate,
            List<RuleEvaluation> evaluations,
            List<ExerciseRef> newlyUnlocked,
            BigDecimal plannedAccuracy,
            BigDecimal finalAccuracy
    ) {
        public ExerciseResultResponse(Long sessionId, ExerciseRef exercise, BigDecimal cleanRate,
                                      List<RuleEvaluation> evaluations, List<ExerciseRef> newlyUnlocked) {
            this(sessionId, exercise, cleanRate, evaluations, newlyUnlocked, null, null);
        }
    }
}
