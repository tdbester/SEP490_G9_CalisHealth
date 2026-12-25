package com.calishealth.dtos;

import java.time.LocalDateTime;
import java.util.List;

public final class ExerciseDtos {
    private ExerciseDtos() {}

    public record ExerciseResponse(
            String code,
            String movementGroup,
            String name,
            String type,
            String description,
            String category,
            String muscleGroup,
            String level,
            String guide,
            String demoVideoUrl,
            String anatomyImageUrl,
            /** SYSTEM = thư viện do Content Manager tạo, CUSTOM = bài tập của người dùng/community. */
            String source,
            String createdByName,
            Integer defaultReps,
            Integer duration,
            boolean active,
            LocalDateTime updatedAt,
            LocalDateTime submittedAt,
            String autoCheckStatus,
            Integer defaultSets,
            /** The exercise's own flag, ignoring its level. {@code active} = selfActive && levelActive. */
            boolean selfActive,
            /** False when the exercise's level is inactive in Level &amp; Benchmark Criteria. */
            boolean levelActive,
            /** Hồ sơ sinh lý V76 (null khi chưa có) — CM xem hồ sơ vận động học. */
            ExercisePhysiologyDTO physiology,
            /**
             * True khi bài tập đã duyệt dùng demo để chấm điểm (demo-based scoring).
             * Client chỉ chuyển sang so sánh quỹ đạo khi cờ này bật.
             */
            boolean hasReference,
            /** Điểm chất lượng demo (0-100), null khi chưa phân tích. */
            java.math.BigDecimal demoScore,
            /**
             * Mã dụng cụ bài tập cần (vd {@code PULL_UP_BAR}). Null/rỗng = không cần
             * dụng cụ nào. Mã lấy từ {@link com.calishealth.dtos.EquipmentCodes}.
             */
            String equipment,
            /**
             * Bài đang KHOÁ trong Exercise Tree với member đang xem hay không.
             *
             * <p>Null khi khách (guest) xem — guest không tập được nên không cần biết.
             * Member chỉ tập được bài không LOCKED.</p>
             */
            Boolean locked,
            /** Bản tiếng Việt do content manager nhập; null = chưa dịch (client rơi về tiếng Anh). */
            String nameVi,
            String descriptionVi,
            String guideVi,
            /**
             * Trạng thái duyệt hiện tại: ACTIVE (đã duyệt) | PENDING | REJECTED | DRAFT.
             *
             * <p>Màn duyệt của Content Manager cần biết bài đang ở trạng thái nào,
             * đặc biệt là DRAFT: bài nháp của member chưa được gửi duyệt nên không
             * thể duyệt/từ chối.</p>
             */
            String moderationStatus,
            /** Thời điểm video demo được phân tích MediaPipe gần nhất; null = chưa scan. */
            LocalDateTime demoAnalyzedAt
    ) {
        /** Constructor tương thích ngược — trước khi có cờ demo-based scoring. */
        public ExerciseResponse(
                String code,
                String movementGroup,
                String name,
                String type,
                String description,
                String category,
                String muscleGroup,
                String level,
                String guide,
                String demoVideoUrl,
                String anatomyImageUrl,
                String source,
                String createdByName,
                Integer defaultReps,
                Integer duration,
                boolean active,
                LocalDateTime updatedAt,
                LocalDateTime submittedAt,
                String autoCheckStatus,
                Integer defaultSets,
                boolean selfActive,
                boolean levelActive,
                ExercisePhysiologyDTO physiology
        ) {
            this(code, movementGroup, name, type, description, category, muscleGroup, level,
                    guide, demoVideoUrl, anatomyImageUrl, source, createdByName, defaultReps,
                    duration, active, updatedAt, submittedAt, autoCheckStatus, defaultSets,
                    selfActive, levelActive, physiology, false, null, null, null, null, null, null, null, null);
        }

        /** Constructor tương thích ngược — trước khi có trường equipment. */
        public ExerciseResponse(
                String code,
                String movementGroup,
                String name,
                String type,
                String description,
                String category,
                String muscleGroup,
                String level,
                String guide,
                String demoVideoUrl,
                String anatomyImageUrl,
                String source,
                String createdByName,
                Integer defaultReps,
                Integer duration,
                boolean active,
                LocalDateTime updatedAt,
                LocalDateTime submittedAt,
                String autoCheckStatus,
                Integer defaultSets,
                boolean selfActive,
                boolean levelActive,
                ExercisePhysiologyDTO physiology,
                boolean hasReference,
                java.math.BigDecimal demoScore
        ) {
            this(code, movementGroup, name, type, description, category, muscleGroup, level,
                    guide, demoVideoUrl, anatomyImageUrl, source, createdByName, defaultReps,
                    duration, active, updatedAt, submittedAt, autoCheckStatus, defaultSets,
                    selfActive, levelActive, physiology, hasReference, demoScore, null, null, null, null, null, null, null);
        }
    }

    public record CreateExerciseRequest(
            String name,
            String type,
            String description,
            String category,
            String muscleGroup,
            String level,
            String guide,
            Integer defaultSets,
            Integer defaultReps,
            Integer duration,
            /** Hồ sơ sinh lý (chỉ dùng cho bài SYSTEM). Null = không tạo/cập nhật hồ sơ. */
            ExercisePhysiologyInputDTO physiology,
            /** Nhóm chuyển động: PUSH | PULL | LEGS | CORE (null = suy ra từ tên/nhóm cơ). */
            String movementGroup,
            /**
             * Mã dụng cụ bài tập cần (mã chuẩn trong {@link EquipmentCodes}).
             * Null/rỗng = không cần dụng cụ nào.
             */
            String equipment,
            /**
             * Bản tiếng Việt của {@code name} / {@code description} / {@code guide}, do content
             * manager nhập cùng bản tiếng Anh. Null hoặc rỗng = chưa dịch: member dùng tiếng Việt
             * sẽ thấy bản tiếng Anh, hệ thống không tự sinh bản dịch.
             */
            String nameVi,
            String descriptionVi,
            String guideVi
    ) {
        /**
         * Constructor tương thích ngược — bài tạo trước khi có nhóm chuyển động.
         */
        public CreateExerciseRequest(
                String name,
                String type,
                String description,
                String category,
                String muscleGroup,
                String level,
                String guide,
                Integer defaultSets,
                Integer defaultReps,
                Integer duration,
                ExercisePhysiologyInputDTO physiology
        ) {
            this(name, type, description, category, muscleGroup, level, guide, defaultSets,
                    defaultReps, duration, physiology, null, null, null, null, null);
        }

        /** Constructor tương thích ngược — bài tạo trước khi có trường equipment. */
        public CreateExerciseRequest(
                String name,
                String type,
                String description,
                String category,
                String muscleGroup,
                String level,
                String guide,
                Integer defaultSets,
                Integer defaultReps,
                Integer duration,
                ExercisePhysiologyInputDTO physiology,
                String movementGroup
        ) {
            this(name, type, description, category, muscleGroup, level, guide, defaultSets,
                    defaultReps, duration, physiology, movementGroup, null, null, null, null);
        }
    }

    public record ExerciseStatusRequest(boolean active, String rejectionReason) {}

    public record ExerciseModerationHistoryResponse(
            Long id,
            String code,
            String name,
            String type,
            String muscleGroup,
            String level,
            String description,
            String category,
            String guide,
            String demoVideoUrl,
            String anatomyImageUrl,
            String createdByName,
            String decision,
            String rejectionReason,
            LocalDateTime reviewedAt
    ) {}

    public record WorkoutResponse(
            String code,
            String name,
            String description,
            String type,
            String level,
            int daysPerWeek,
            int daySequence,
            String templateStatus,
            boolean active,
            LocalDateTime updatedAt,
            String source,
            String createdByName,
            List<WorkoutExerciseResponse> exercises,
            List<WorkoutPlanItemResponse> planItems,
            /**
             * Trạng thái publish CỦA RIÊNG workout (bỏ qua level).
             *
             * <p>{@code active} = {@code selfActive && levelActive} — nếu level đang
             * inactive thì {@code active} luôn false và client không phân biệt được
             * "workout đang DRAFT" với "level đã tắt". Cờ này cho client toggle đúng.
             */
            boolean selfActive,
            /** False khi level của workout đang inactive trong Level & Benchmark Criteria. */
            boolean levelActive,
            /**
             * Mã dụng cụ của workout — suy ra từ các bài tập bên trong.
             *
             * <p>Rỗng = workout không cần dụng cụ nào. Còn lại là mã dụng cụ đầu
             * tiên tìm được (chuẩn trong {@link EquipmentCodes}).</p>
             */
            String equipment,
            /** Bản tiếng Việt do content manager nhập; null = chưa dịch (client rơi về tiếng Anh). */
            String nameVi,
            String descriptionVi,
            /** Workout đang nằm trong Daily Training Plan đang bật (derived, không có cột riêng). */
            boolean usedInDailyPlan,
            int dailyPlanCount,
            List<String> dailyPlanCodes
    ) {
        /** Constructor tương thích ngược — trước khi tách selfActive khỏi active. */
        public WorkoutResponse(
                String code,
                String name,
                String description,
                String type,
                String level,
                int daysPerWeek,
                int daySequence,
                String templateStatus,
                boolean active,
                LocalDateTime updatedAt,
                String source,
                String createdByName,
                List<WorkoutExerciseResponse> exercises,
                List<WorkoutPlanItemResponse> planItems
        ) {
            this(code, name, description, type, level, daysPerWeek, daySequence, templateStatus,
                    active, updatedAt, source, createdByName, exercises, planItems, active, true, null, null, null, false, 0, List.of());
        }

        /** Constructor tương thích ngược — trước khi có trường equipment. */
        public WorkoutResponse(
                String code,
                String name,
                String description,
                String type,
                String level,
                int daysPerWeek,
                int daySequence,
                String templateStatus,
                boolean active,
                LocalDateTime updatedAt,
                String source,
                String createdByName,
                List<WorkoutExerciseResponse> exercises,
                List<WorkoutPlanItemResponse> planItems,
                boolean selfActive,
                boolean levelActive
        ) {
            this(code, name, description, type, level, daysPerWeek, daySequence, templateStatus,
                    active, updatedAt, source, createdByName, exercises, planItems, selfActive, levelActive, null, null, null, false, 0, List.of());
        }
    }

    public record CreateWorkoutRequest(
            String name,
            String description,
            String type,
            String level,
            Integer daysPerWeek,
            Integer daySequence,
            String templateStatus,
            /** Cách cũ: chỉ danh sách mã bài, cấu hình lấy theo mặc định của bài. Dùng khi {@code items} rỗng. */
            List<String> exerciseCodes,
            List<WorkoutPlanItemRequest> planItems,
            /** Bài tập kèm cấu hình riêng, theo thứ tự hiển thị. */
            List<WorkoutExerciseItemRequest> items,
            /** Bản tiếng Việt (có thể để trống — member sẽ thấy bản tiếng Anh). */
            String nameVi,
            String descriptionVi
    ) {
        /** Constructor tương thích ngược — trước khi có bản dịch tiếng Việt. */
        public CreateWorkoutRequest(
                String name,
                String description,
                String type,
                String level,
                Integer daysPerWeek,
                Integer daySequence,
                String templateStatus,
                List<String> exerciseCodes,
                List<WorkoutPlanItemRequest> planItems,
                List<WorkoutExerciseItemRequest> items
        ) {
            this(name, description, type, level, daysPerWeek, daySequence, templateStatus,
                    exerciseCodes, planItems, items, null, null);
        }
    }

    /** Clone Workout Template: copies every exercise setting into a new DRAFT template. */
    public record CloneWorkoutRequest(String name) {}

    /**
     * Quick Update Sets/Reps: adds the deltas to every exercise of the template (progressive overload).
     * repsDelta applies to REPS exercises, durationDelta (seconds) to HOLD exercises.
     */
    public record QuickUpdateWorkoutRequest(Integer setsDelta, Integer repsDelta, Integer durationDelta) {}

    /** Cách đếm không gửi lên: bài HOLD dùng durationSeconds, các bài còn lại dùng reps. */
    public record WorkoutExerciseItemRequest(
            String exerciseCode,
            Integer sets,
            Integer reps,
            Integer durationSeconds,
            Integer restSeconds
    ) {}

    public record WorkoutExerciseResponse(
            String code,
            String name,
            String level,
            String muscleGroup,
            String category,
            Integer defaultSets,
            Integer defaultReps,
            Integer duration,
            String countBy,
            Integer sets,
            Integer reps,
            Integer durationSeconds,
            Integer restSeconds
    ) {}

    public record WorkoutPlanItemRequest(
            int dayOfWeek,
            String exerciseCode,
            int beginnerSets,
            int beginnerReps,
            int intermediateSets,
            int intermediateReps,
            int advancedSets,
            int advancedReps
    ) {}

    public record WorkoutPlanItemResponse(
            int dayOfWeek,
            String exerciseCode,
            String exerciseName,
            String muscleGroup,
            int beginnerSets,
            int beginnerReps,
            int intermediateSets,
            int intermediateReps,
            int advancedSets,
            int advancedReps
    ) {}
}
