package com.calishealth.dtos;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/** DTOs cho chức năng member tự xếp lịch tập theo tháng (màn "Workout schedule"). */
public final class MemberScheduleDtos {
    private MemberScheduleDtos() {}

    /** Một workout được thả vào một ngày cụ thể trên lịch tháng. */
    public record ScheduleEntryRequest(
            LocalDate date,
            String workoutCode,
            Integer orderInDay
    ) {}

    public record SaveScheduleRequest(
            /** Ngày bất kỳ trong tháng cần lưu; backend tự chuẩn hoá về ngày 1. */
            LocalDate month,
            String templateCode,
            List<ScheduleEntryRequest> entries
    ) {}

    /** Event chip trong ô ngày của lịch tháng. */
    public record ScheduleEntryResponse(
            Long id,
            LocalDate date,
            String workoutCode,
            String workoutName,
            String workoutLevel,
            /** HEALTH | SKILL — quyết định màu chip và chấm legend. */
            String category,
            int durationMinutes,
            int exerciseCount,
            int orderInDay,
            String status,
            /**
             * Nguồn của buổi: {@code SYSTEM} (kế hoạch hiện tại), {@code MANUAL}
             * (member tự xếp), hoặc {@code SYSTEM_OPTIONAL} (bài của kế hoạch cũ,
             * giữ lại để member chọn tập thêm).
             */
            String source,
            /** Danh sách bài tập trong workout (rỗng nếu không lấy được chi tiết). */
            List<TodayExerciseResponse> exercises
    ) {
        /** Ctor cũ — buổi chưa khai nguồn được coi như hệ thống sinh. */
        public ScheduleEntryResponse(Long id, LocalDate date, String workoutCode, String workoutName,
                                     String workoutLevel, String category, int durationMinutes,
                                     int exerciseCount, int orderInDay, String status,
                                     List<TodayExerciseResponse> exercises) {
            this(id, date, workoutCode, workoutName, workoutLevel, category, durationMinutes,
                    exerciseCount, orderInDay, status, "SYSTEM", exercises);
        }
    }

    public record MemberScheduleResponse(
            Long id,
            /** Ngày 1 của tháng, dạng YYYY-MM-01. */
            LocalDate month,
            String templateCode,
            String templateName,
            List<ScheduleEntryResponse> entries,
            /** Số ngày trong tháng có ít nhất một workout. */
            int plannedDays,
            int totalWorkouts,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {}

    /** Card workout ở sidebar trái của màn "Workout schedule". */
    public record AvailableWorkoutResponse(
            String code,
            String name,
            String level,
            /** HEALTH | SKILL — badge trên card và filter pill. */
            String category,
            int durationMinutes,
            int exerciseCount,
            List<String> categories,
            List<String> targetMuscles
    ) {}

    /** Thẻ "Plan info" ở màn Review training plan. */
    public record PlanInfoResponse(
            String templateCode,
            String templateName,
            /** Bản tiếng Việt của {@code templateName}; null khi chưa có bản dịch. */
            String templateNameVi,
            String level,
            int daysPerWeek,
            int year,
            /**
             * Các ngày tập của template do Content Manager dựng: Day 1..N và
             * workout tương ứng. Màn "Workout schedule" dùng để xếp sẵn lịch
             * tuần cho member theo đúng kế hoạch đã được duyệt.
             */
            List<PlanDayResponse> days,
            /**
             * Ngày bắt đầu kế hoạch (ngày hoàn thành khảo sát gần nhất); null khi
             * chưa xác định được thì client không nhắc hết hạn.
             */
            LocalDate planStartedOn,
            /** Số tuần áp dụng của nhịp tuần đang dùng (0 = chưa cấu hình). */
            int planDurationWeeks,
            /**
             * true khi đã qua đủ {@code planDurationWeeks} kể từ {@code planStartedOn}:
             * nhịp tuần không còn áp dụng và member nên làm lại khảo sát.
             */
            boolean planExpired
    ) {
        /** Ctor cũ — plan chưa có mốc thời gian nên không bao giờ bị coi là hết hạn. */
        public PlanInfoResponse(
                String templateCode,
                String templateName,
                String templateNameVi,
                String level,
                int daysPerWeek,
                int year,
                List<PlanDayResponse> days
        ) {
            this(templateCode, templateName, templateNameVi, level, daysPerWeek, year, days, null, 0, false);
        }
    }

    /** Một ngày tập trong Daily Training Plan Template. */
    public record PlanDayResponse(
            /** Số thứ tự ngày tập trong tuần (1..daysPerWeek). */
            int dayNumber,
            String workoutCode,
            String workoutName,
            /** Bản tiếng Việt của {@code workoutName}; null khi chưa có bản dịch. */
            String workoutNameVi,
            /**
             * Số bài trong buổi mà member chưa có dụng cụ và hệ thống cũng không
             * tìm được bài thay thế (0 = buổi tập chạy được với dụng cụ hiện có).
             *
             * <p>Màn lịch dùng số này để báo trước cho member, thay vì để họ vào
             * tập mới thấy bài bị gắn cờ "cần dụng cụ".</p>
             */
            int equipmentMissingCount
    ) {
        /** Constructor tương thích ngược — trước khi có {@code equipmentMissingCount}. */
        public PlanDayResponse(int dayNumber, String workoutCode, String workoutName, String workoutNameVi) {
            this(dayNumber, workoutCode, workoutName, workoutNameVi, 0);
        }
    }

    /**
     * Ràng buộc tuần hiện tại mà màn "Workout schedule" áp dụng:
     * member chỉ được xếp trong tuần này, tối đa {@code maxDaysPerWeek} ngày
     * tập, và mỗi workout chỉ được xuất hiện đúng một lần trong tuần.
     */
    public record WeekRuleResponse(
            /** Ngày Thứ 2 của tuần hiện tại. */
            LocalDate weekStart,
            /** Ngày Chủ nhật của tuần hiện tại. */
            LocalDate weekEnd,
            /** Số ngày tập tối đa trong tuần (theo template đang active). */
            int maxDaysPerWeek,
            /** Số ngày đã có workout trong tuần hiện tại. */
            int usedDays,
            /** Số workout đã xếp trong tuần hiện tại. */
            int usedWorkouts,
            /** true khi tuần này đã đủ số ngày tập cho phép. */
            boolean daysLimitReached,
            /**
             * Các buổi tập đã xếp trong tuần hiện tại. Tuần có thể trải qua hai
             * tháng nên dữ liệu được gộp từ lịch của cả hai tháng.
             */
            List<ScheduleEntryResponse> entries,
            /**
             * true khi member đã đổi số buổi/tuần nhưng thay đổi chỉ áp dụng từ
             * tuần sau — tuần hiện tại vẫn giữ theo kế hoạch cũ.
             */
            boolean pendingChange,
            /** Ngày áp dụng giá trị đang chờ (thứ 2 của tuần tới); null khi không chờ. */
            LocalDate effectiveFrom,
            /** true khi member đã hoàn thành ít nhất một buổi tập hôm nay -> khoá ô hôm nay. */
            boolean todayTrainingCompleted
    ) {
        /** Ctor cũ — tuần không có thay đổi đang chờ. */
        public WeekRuleResponse(LocalDate weekStart, LocalDate weekEnd, int maxDaysPerWeek, int usedDays,
                                int usedWorkouts, boolean daysLimitReached,
                                List<ScheduleEntryResponse> entries) {
            this(weekStart, weekEnd, maxDaysPerWeek, usedDays, usedWorkouts, daysLimitReached,
                    entries, false, null, false);
        }

        /** Ctor trung gian — giữ tương thích các test/caller cũ có pendingChange. */
        public WeekRuleResponse(LocalDate weekStart, LocalDate weekEnd, int maxDaysPerWeek, int usedDays,
                                int usedWorkouts, boolean daysLimitReached,
                                List<ScheduleEntryResponse> entries,
                                boolean pendingChange, LocalDate effectiveFrom) {
            this(weekStart, weekEnd, maxDaysPerWeek, usedDays, usedWorkouts, daysLimitReached,
                    entries, pendingChange, effectiveFrom, false);
        }
    }

    /**
     * Gợi ý xếp lịch cho tuần hiện tại — nguồn dữ liệu cho nút "Xây dựng tự động
     * theo gợi ý".
     *
     * <p>Các ngày tập đến từ kế hoạch gợi ý (Daily Training Plan Template đang
     * active) và được trải đều theo nhịp tuần, đúng như màn "Gợi ý xây dựng
     * lịch tập" hiển thị. Mỗi ngày có cờ {@code inPast} để biết ngày nào đã
     * trôi qua (không thể chỉnh sửa) và {@code alreadyPlanned} để biết ngày
     * nào member đã có buổi tập — nhờ vậy frontend chỉ điền vào những ngày
     * còn trống với những bài chưa được đưa vào lịch.</p>
     *
     * @param days             các ngày tập gợi ý trong tuần, đã sắp theo thứ tự
     * @param hasSuggestion    false khi member chưa có kế hoạch gợi ý nào
     * @param mismatchedPastDays các ngày đã trôi qua mà lịch hiện tại KHÔNG
     *                          khớp gợi ý. Không chặn nút — chỉ để frontend
     *                          hiện cảnh báo nhẹ rằng phần đó không thể tự
     *                          động hoá được.
     */
    public record SuggestedWeekResponse(
            List<SuggestedDayResponse> days,
            boolean hasSuggestion,
            List<LocalDate> mismatchedPastDays
    ) {}

    /** Một ngày tập trong gợi ý của tuần hiện tại. */
    public record SuggestedDayResponse(
            LocalDate date,
            /** Thứ trong tuần: MON..SUN. */
            String weekday,
            String workoutCode,
            String workoutName,
            int durationMinutes,
            int exerciseCount,
            /** true khi ngày này đã trôi qua — không thể tự động xếp. */
            boolean inPast,
            /** true khi member đã có buổi tập ở ngày này — giữ nguyên. */
            boolean alreadyPlanned
    ) {}

    /**
     * Body khi member hỏi gợi ý xếp lịch theo lịch ĐANG HIỂN THỊ.
     *
     * <p>Frontend gửi kèm lịch sống của tuần (kể cả những buổi chưa lưu) để
     * backend tính ngày gợi ý trên đúng trạng thái member đang thấy. Nếu
     * không gửi, backend dùng lịch đã lưu trong DB — khi đó việc member vừa
     * xoá một buổi ở màn hình chưa được phản ánh, và gợi ý sẽ dồn sang ngày
     * khác so với lịch đang hiển thị.</p>
     *
     * @param entries lịch tuần đang hiển thị; null/rỗng -> dùng lịch đã lưu
     */
    public record SuggestWeekRequest(
            List<ScheduleEntryRequest> entries
    ) {}
    /** Body khi lưu lịch của tuần hiện tại. */
    public record SaveWeekRequest(
            String templateCode,
            List<ScheduleEntryRequest> entries
    ) {}

    /**
     * Một bài tập nằm trong buổi tập hôm nay (màn "Daily workout plan").
     * Cấu hình lấy từ workout_exercises để màn chi tiết hiển thị đúng số hiệp/số lần.
     *
     * @param originalCode mã bài GỐC trong workout (không đổi kể cả khi đã thay bài)
     * @param originalName tên bài GỐC trong workout
     * @param equipment         mã dụng cụ của bài đang hiển thị
     * @param requiredEquipment mã dụng cụ bắt buộc của bài gốc (null khi bài gốc không cần dụng cụ)
     * @param adapted           true khi bài này đã bị điều chỉnh theo dụng cụ member có
     * @param equipmentMissing  true khi member thiếu dụng cụ để làm bài này
     * @param adaptReason       lý do điều chỉnh (null khi không điều chỉnh)
     */
    public record TodayExerciseResponse(
            String exerciseCode,
            String exerciseName,
            /** HOLD | REPS — quyết định hiển thị "45s" hay "12 reps". */
            String category,
            String muscleGroup,
            int sets,
            Integer reps,
            Integer durationSeconds,
            int restSeconds,
            /** Mã bài gốc trong workout — dùng để tra nhánh cây progression. */
            String originalCode,
            /** Tên bài gốc trong workout — dùng làm gốc của cây progression. */
            String originalName,
            String equipment,
            String requiredEquipment,
            boolean adapted,
            boolean equipmentMissing,
            String adaptReason,
            /** Bản tiếng Việt của {@code exerciseName}; null khi content manager chưa nhập. */
            String exerciseNameVi,
            /** Bản tiếng Việt của {@code originalName}; null khi chưa có bản dịch. */
            String originalNameVi
    ) {
        /** Bài gốc trong workout (fallback về chính nó khi không có override). */
        public String originalCodeOrSelf() {
            return originalCode == null || originalCode.isBlank() ? exerciseCode : originalCode;
        }

        /** Ctor cũ — bài không bị điều chỉnh theo dụng cụ. */
        public TodayExerciseResponse(
                String exerciseCode, String exerciseName, String category, String muscleGroup,
                int sets, Integer reps, Integer durationSeconds, int restSeconds,
                String originalCode, String originalName) {
            this(exerciseCode, exerciseName, category, muscleGroup, sets, reps, durationSeconds,
                    restSeconds, originalCode, originalName, null, null, false, false, null, null, null);
        }
    }
    /** Buổi tập đã xếp cho hôm nay; một ngày có thể có nhiều workout. */
    public record TodayWorkoutResponse(
            LocalDate date,
            String workoutCode,
            String workoutName,
            /** Bản tiếng Việt của {@code workoutName}; null khi chưa có bản dịch. */
            String workoutNameVi,
            String workoutLevel,
            /** HEALTH | SKILL — tô màu badge giống lịch tháng. */
            String category,
            int durationMinutes,
            int exerciseCount,
            String status,
            List<TodayExerciseResponse> exercises
    ) {}

    /**
     * Một bài tập có thể thay cho bài gốc trong buổi tập — nằm trong cây
     * progression, có thể dễ hơn (hạ bài) hoặc khó hơn (pick up bài).
     *
     * @param code      mã bài tập
     * @param name      tên bài tập
     * @param level     độ khó (Beginner / Intermediate / Advanced)
     * @param distance  số cạnh từ bài gốc trong cây (1 = tiền kiện trực tiếp)
     * @param type      HEALTH | SKILL
     * @param direction EASIER (bài dễ hơn) | HARDER (bài khó hơn)
     * @param locked    true khi bài đang khoá với member (chưa mở khoá được)
     * @param parentCode mã bài cha trong cây (bài tiền kiện gần nhất về phía gốc);
     *                 null khi bài này là tiền kiện trực tiếp của bài gốc.
     * @param equipment mã dụng cụ của bài — member chỉ dùng được bài không cần dụng cụ
     *                 hoặc bài cần đúng dụng cụ này.
     * @param equipmentAvailable member có dụng cụ để làm bài này không; null khi
     *                           không xác định (chưa biết dụng cụ của member).
     */
    public record ExerciseOptionResponse(
            String code,
            String name,
            String level,
            int distance,
            String type,
            String direction,
            boolean locked,
            String parentCode,
            String equipment,
            Boolean equipmentAvailable
    ) {
        /** Bài dễ hơn bài gốc (hạ độ khó). */
        public boolean isEasier() {
            return "EASIER".equals(direction);
        }

        /** Bài khó hơn bài gốc (pick up độ khó). */
        public boolean isHarder() {
            return "HARDER".equals(direction);
        }

        /** Bài này nằm ngay dưới bài gốc trong cây (tiền kiện trực tiếp). */
        public boolean isRoot() {
            return parentCode == null || parentCode.isBlank();
        }

        /** Member thiếu dụng cụ nên không làm được bài này. */
        public boolean isEquipmentBlocked() {
            return Boolean.FALSE.equals(equipmentAvailable);
        }

        /** Ctor cũ — bài không khai báo dụng cụ. */
        public ExerciseOptionResponse(
                String code, String name, String level, int distance, String type,
                String direction, boolean locked, String parentCode) {
            this(code, name, level, distance, type, direction, locked, parentCode, null, null);
        }
    }

    /**
     * Danh sách bài tập của một buổi tập đã xếp, kèm các lựa chọn thay thế
     * trong cây progression cho từng bài. Dùng cho pop-up "Bài tập hôm đó"
     * ở màn lịch.
     *
     * @param date          ngày của buổi tập
     * @param workoutCode   mã workout
     * @param workoutName   tên workout
     * @param workoutLevel  level của workout
     * @param category      HEALTH | SKILL
     * @param durationMinutes thời lượng ước lượng
     * @param exercises     bài tập trong buổi tập (đã áp dụng bài đã thay)
     * @param alternatives  mã bài gốc -> các bài có thể thay (dễ hơn / khó hơn)
     */
    public record WorkoutExerciseDetailResponse(
            LocalDate date,
            String workoutCode,
            String workoutName,
            String workoutLevel,
            String category,
            int durationMinutes,
            List<TodayExerciseResponse> exercises,
            Map<String, List<ExerciseOptionResponse>> alternatives
    ) {}

    /**
     * Thay một bài trong buổi tập bằng bài khác trong cây progression.
     *
     * @param exerciseCode      mã bài gốc
     * @param replacementCode   mã bài thay thế (null/rỗng = khôi phục bài gốc)
     * @param confirmHarder     member đã xác nhận cảnh báo khi chọn bài KHÓ hơn
     */
    public record SwapExerciseRequest(
            String exerciseCode,
            String replacementCode,
            Boolean confirmHarder
    ) {
        public SwapExerciseRequest(String exerciseCode, String replacementCode) {
            this(exerciseCode, replacementCode, Boolean.FALSE);
        }

        /** Khôi phục bài gốc trong workout (bỏ bài member đã tự thay). */
        public static SwapExerciseRequest restoreOriginal(String exerciseCode) {
            return new SwapExerciseRequest(exerciseCode, null, Boolean.FALSE);
        }
    }
}
