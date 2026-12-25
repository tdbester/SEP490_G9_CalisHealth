package com.calishealth.dtos;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class MemberTrackingDtos {
    private MemberTrackingDtos() {
    }

    // ============================================================
    // 1. UPDATE STATS MODAL (Màn 5.2)
    // ============================================================
    public record UpdateMeasurementsRequest(
            @NotNull(message = "Cân nặng không được để trống")
            @DecimalMin(value = "20.0", message = "Cân nặng tối thiểu là 20.0 kg")
            @DecimalMax(value = "300.0", message = "Cân nặng tối đa là 300.0 kg")
            @Digits(integer = 3, fraction = 1, message = "Cân nặng chỉ được chứa tối đa 1 chữ số thập phân")
            BigDecimal weightKg,

            @NotNull(message = "Chiều cao không được để trống")
            @DecimalMin(value = "100.0", message = "Chiều cao tối thiểu là 100.0 cm")
            @DecimalMax(value = "250.0", message = "Chiều cao tối đa là 250.0 cm")
            @Digits(integer = 3, fraction = 1, message = "Chiều cao chỉ được chứa tối đa 1 chữ số thập phân")
            BigDecimal heightCm,

            @Size(max = 255, message = "Ghi chú không được vượt quá 255 ký tự")
            String note
    ) {
    }

    // ============================================================
    // 2. HEALTH TRACKING OVERVIEW (Màn 5.1)
    // ============================================================
    public record HealthTrackingOverviewResponse(
            HealthScoreDto healthScore,
            BodyMetricsDto bodyMetrics,
            BmiOverviewDto bmiOverview
    ) {
    }

    public record HealthScoreDto(
            int score,
            Integer changePercent,
            int peerPercentile,
            String statusHeadline,
            String statusDescription
    ) {
    }

    public record BodyMetricsDto(
            BigDecimal weightKg,
            BigDecimal heightCm,
            BigDecimal weightChangeKg,
            String weightNote,
            String heightNote,
            LocalDateTime updatedAt
    ) {
    }

    public record BmiOverviewDto(
            BigDecimal currentBmi,
            String classification,
            String tone,
            List<BmiMonthRecordDto> records,
            LocalDateTime latestReadingTimestamp
    ) {
    }

    public record BmiMonthRecordDto(
            String month, // Format: "YYYY-MM"
            BigDecimal bmi
    ) {
    }

    // ============================================================
    // 3. WORKOUT HISTORY (Màn 5.3)
    // ============================================================
    public record WorkoutHistoryResponse(
            WorkoutHistorySummaryDto summary,
            List<WorkoutSessionSummaryDto> workouts
    ) {
    }

    public record WorkoutHistorySummaryDto(
            int totalWorkouts,
            int totalMinutes,
            double totalHours,
            Integer cleanRepRatio, // valid ÷ tổng rep bài REPS; null khi chưa có rep nào (giữ tương thích)
            int totalHoldSeconds, // tổng thời gian giữ của bài HOLD
            int totalSets, // tổng số hiệp toàn thời gian (SUM sets_completed) — giữ tương thích
            Integer averageAccuracy, // trung bình accuracy của mọi buổi COMPLETED có số đo form
            int totalReps // tổng rep của bài REPS toàn thời gian
    ) {
        public WorkoutHistorySummaryDto(int totalWorkouts, int totalMinutes, double totalHours,
                                        Integer cleanRepRatio, int totalHoldSeconds) {
            this(totalWorkouts, totalMinutes, totalHours, cleanRepRatio, totalHoldSeconds, 0, null, 0);
        }
    }

    public record WorkoutSessionSummaryDto(
            Long id,
            String name,
            String category,
            LocalDateTime completedAt,
            int durationMin,
            Integer accuracy, // null: buổi không có số đo form nào
            int exerciseCount,
            int sessionSets, // tổng hiệp thật của buổi (đếm dòng session_set_results; buổi cũ = SUM sets_completed)
            boolean isLatest
    ) {
        public WorkoutSessionSummaryDto(Long id, String name, String category, LocalDateTime completedAt,
                                        int durationMin, Integer accuracy, int exerciseCount, boolean isLatest) {
            this(id, name, category, completedAt, durationMin, accuracy, exerciseCount, 0, isLatest);
        }
    }

    // ============================================================
    // 4. WORKOUT LOG DETAIL (Màn 5.4 Modal)
    // ============================================================
    public record WorkoutSessionDetailResponse(
            Long id,
            String name,
            String category,
            LocalDateTime completedAt,
            int durationMin,
            Integer accuracy, // null: buổi không có số đo form nào
            List<ExerciseDetailDto> exercises
    ) {
    }

    public record ExerciseDetailDto(
            Long exerciseId,
            String name,
            String type,
            boolean hold, // bài giữ tư thế: đo bằng durationSec, reps = 0
            int sets,
            int reps,
            int durationSec,
            Double formAccuracy,
            int cleanReps,
            int cleanSeconds,
            List<SetDetailDto> setResults,
            Integer plannedSets,
            Double plannedAccuracy,
            Double finalAccuracy,
            Double formScore,
            @com.fasterxml.jackson.annotation.JsonIgnore Long resultId
    ) {
        public ExerciseDetailDto(Long exerciseId, String name, String type, boolean hold, int sets,
                                 int reps, int durationSec, Double formAccuracy) {
            this(exerciseId, name, type, hold, sets, reps, durationSec, formAccuracy, 0, 0, List.of(), null, null, null, null, null);
        }
        public ExerciseDetailDto(Long exerciseId, String name, String type, boolean hold, int sets,
                                 int reps, int durationSec, Double formAccuracy, int cleanReps, int cleanSeconds,
                                 List<SetDetailDto> setResults, Integer plannedSets, Double plannedAccuracy,
                                 Double finalAccuracy, Double formScore) {
            this(exerciseId, name, type, hold, sets, reps, durationSec, formAccuracy, cleanReps, cleanSeconds,
                    setResults, plannedSets, plannedAccuracy, finalAccuracy, formScore, null);
        }
    }

    public record SetDetailDto(
            int setNumber, int totalReps, int cleanReps, int totalSeconds, int cleanSeconds,
            Integer elapsedSeconds, Integer restSecondsBefore, Double formScore
    ) {
    }

    // ============================================================
    // 5. PERFORMANCE ANALYTICS (Màn 5.5)
    // ============================================================
    /** Mọi số liệu lấy từ buổi tập của chính member; sessions = 0 nghĩa là chưa có dữ liệu trong khoảng này. */
    public record PerformanceAnalyticsResponse(
            String range,
            int sessions,
            RepsSummaryDto reps,
            HoldSummaryDto hold,
            List<VolumeProgressionDto> volume,
            DurationBreakdownDto duration,
            AiInsightDto insight
    ) {
    }

    public record RepsSummaryDto(
            int valid,
            int total,
            int cleanRatio,
            /** Điểm form trung bình theo từng set của bài REPS; null khi chưa set nào có điểm form. */
            Integer formScore
    ) {
        public RepsSummaryDto(int valid, int total, int cleanRatio) {
            this(valid, total, cleanRatio, null);
        }
    }

    /** Bài HOLD đo bằng thời gian giữ; entries = 0 nghĩa là không có bài hold nào trong khoảng này. */
    public record HoldSummaryDto(
            int entries,
            int totalSeconds,
            int bestSetSeconds, // trung bình mỗi set của lượt bài hold tốt nhất (không có số liệu từng set)
            Integer formScore, // trung bình điểm form AI các bài hold; null khi chưa đo
            int cleanSeconds
    ) {
        public HoldSummaryDto(int entries, int totalSeconds, int bestSetSeconds, Integer formScore) {
            this(entries, totalSeconds, bestSetSeconds, formScore, 0);
        }
    }

    /**
     * Một cột của biểu đồ volume.
     *
     * <p>`label` là nhãn tiếng Anh dựng sẵn ở server (giữ để tương thích bản cũ).
     * Giao diện nên dựng nhãn từ `bucketType` + `bucketIndex` (+ `bucketYear`
     * với cột theo quý) để hiển thị đúng ngôn ngữ đang chọn.</p>
     */
    public record VolumeProgressionDto(
            String label,
            int reps,
            int holdSeconds,
            /** WEEK | MONTH | QUARTER */
            String bucketType,
            /** Số thứ tự trong khoảng: tuần 1..4, tháng 1..12, quý 1..4. */
            int bucketIndex,
            /** Năm của cột (dùng cho cột theo quý). */
            int bucketYear
    ) {
    }

    public record DurationBreakdownDto(
            int totalMin,
            int activeMin,
            int restMin,
            int activePercent,
            int restPercent
    ) {
    }

    /**
     * Nhận xét sinh từ số liệu của member; null khi chưa có buổi tập.
     *
     * <p>Trả cả chuỗi tiếng Anh dựng sẵn (`title`/`text`, tương thích bản cũ) lẫn
     * các con số rời để giao diện tự dịch theo ngôn ngữ đang chọn.</p>
     */
    public record AiInsightDto(
            String title,
            String text,
            int sessionCount,
            long totalReps,
            int totalHoldSeconds,
            /** Số rep sạch trong tổng số rep. */
            int validReps,
            int cleanRatio,
            /** MONTH | QUARTER | YEAR */
            String periodKey,
            Integer holdCleanRatio,
            Integer holdFormScore,
            int totalSets,
            long restSecondsActual,
            /** Điểm form trung bình theo từng set (mọi bài); null khi chưa có set nào được chấm form. */
            Integer formAccuracy
    ) {
        public AiInsightDto(String title, String text, int sessionCount, long totalReps, int totalHoldSeconds,
                            int validReps, int cleanRatio, String periodKey) {
            this(title, text, sessionCount, totalReps, totalHoldSeconds, validReps, cleanRatio, periodKey, null, null, 0, 0L, null);
        }
    }
}
