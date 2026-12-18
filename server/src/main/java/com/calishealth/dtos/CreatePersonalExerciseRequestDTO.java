package com.calishealth.dtos;

import com.calishealth.models.Exercise;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CreatePersonalExerciseRequestDTO(
        @NotBlank(message = "Exercise title is required")
        @Size(max = 50, message = "Exercise title must not exceed 50 characters")
        String title,
        @Size(max = 300, message = "Description must not exceed 300 characters")
        String description,
        @NotBlank(message = "Please select an exercise level")
        String level,
        @NotEmpty(message = "Add at least one instruction step")
        List<@NotBlank(message = "Instruction steps cannot be blank") @Size(max = 250) String> guideSteps,
        @NotBlank @Size(max = 120) String targetMuscle,
        @Min(1) @Max(20) Integer defaultSets,
        @Min(1) @Max(1000) Integer defaultReps,
        @Min(1) @Max(3600) Integer defaultDuration,
        Boolean shareWithCommunity,
        Boolean keepCurrentVideo,
        @Pattern(regexp = "reps_sets|duration", message = "Count type is invalid")
        String countType,
        @Min(1) @Max(20) Integer sets,
        @Min(1) @Max(1000) Integer reps,
        @Min(1) @Max(3600) Integer duration,
        /** Nhóm chuyển động: PUSH | PULL | LEGS | CORE — dùng để phân loại bài tập. */
        @Pattern(regexp = "^$|PUSH|PULL|LEGS|CORE", message = "Movement group is invalid")
        String movementGroup,
        /**
         * Mã dụng cụ bài tập cần (mã chuẩn trong {@link EquipmentCodes}).
         * Null/rỗng = không cần dụng cụ nào.
         *
         * <p>Không ràng buộc đúng danh sách mã: bài cũ có thể lưu text tự do
         * ("Wall", "Pull-up bar"...) và service chuẩn hoá về mã hợp lệ bằng
         * {@link EquipmentCodes#normalise(String)}. Ràng buộc cứng ở đây sẽ
         * chặn member gửi lại bài đã bị từ chối.</p>
         */
        @Size(max = 60, message = "Equipment is invalid")
        String equipment,
        /**
         * Lưu thành bản NHÁP: cho phép chưa có video demo và không chạy kiểm tra video.
         *
         * <p>Member có thể lưu thông tin đã nhập, quay lại bổ sung video và phân tích
         * demo sau. Null/false = luồng tạo bài bình thường (bắt buộc video).</p>
         */
        Boolean asDraft,
        /**
         * Loại bài: HEALTH | SKILL.
         *
         * <p>Member tự chọn khi tạo bài (mặc định HEALTH khi null) để bài của họ
         * được xếp đúng nhóm như bài hệ thống. Không kèm nhóm kỹ năng chi tiết.</p>
         */
        @Pattern(regexp = "HEALTH|SKILL", message = "Exercise type is invalid")
        String type
) {

    /**
     * Constructor tương thích ngược — bài tạo trước khi có nhóm chuyển động
     * thì không cần khai báo trường mới.
     */
    public CreatePersonalExerciseRequestDTO(
            String title,
            String description,
            String level,
            List<String> guideSteps,
            String targetMuscle,
            Integer defaultSets,
            Integer defaultReps,
            Integer defaultDuration,
            Boolean shareWithCommunity,
            Boolean keepCurrentVideo,
            String countType,
            Integer sets,
            Integer reps,
            Integer duration
    ) {
        this(title, description, level, guideSteps, targetMuscle, defaultSets, defaultReps,
                defaultDuration, shareWithCommunity, keepCurrentVideo, countType, sets, reps,
                duration, null, null, null, null);
    }

    /** Constructor tương thích ngược — bài tạo trước khi có trường equipment. */
    public CreatePersonalExerciseRequestDTO(
            String title,
            String description,
            String level,
            List<String> guideSteps,
            String targetMuscle,
            Integer defaultSets,
            Integer defaultReps,
            Integer defaultDuration,
            Boolean shareWithCommunity,
            Boolean keepCurrentVideo,
            String countType,
            Integer sets,
            Integer reps,
            Integer duration,
            String movementGroup
    ) {
        this(title, description, level, guideSteps, targetMuscle, defaultSets, defaultReps,
                defaultDuration, shareWithCommunity, keepCurrentVideo, countType, sets, reps,
                duration, movementGroup, null, null, null);
    }
}
