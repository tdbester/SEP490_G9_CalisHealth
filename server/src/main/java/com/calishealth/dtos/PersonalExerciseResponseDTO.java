package com.calishealth.dtos;

import java.time.LocalDateTime;
import java.util.List;

public record PersonalExerciseResponseDTO(
        Long id,
        String title,
        String description,
        String level,
        List<String> guideSteps,
        String videoUrl,
        String anatomyImageUrl,
        String status,
        String rejectionReason,
        String targetMuscle,
        Integer defaultSets,
        Integer defaultReps,
        Integer defaultDuration,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        /** Nhóm chuyển động: PUSH | PULL | LEGS | CORE — dùng để gợi ý ngưỡng chấm form. */
        String movementGroup,
        /** Mã dụng cụ bài cần (chuẩn trong {@link EquipmentCodes}); rỗng = không cần dụng cụ. */
        String equipment,
        /** Video demo đã có dữ liệu tham chiếu (MediaPipe trích được góc khớp) hay chưa. */
        Boolean hasReference,
        /** Điểm demo đã tính từ video demo (null khi chưa phân tích). */
        java.math.BigDecimal demoScore,
        /** Mã bài tập (dùng cho API phân tích demo của member). */
        String code
) {

    /** Constructor tương thích ngược — bài tạo trước khi có trường nhóm chuyển động. */
    public PersonalExerciseResponseDTO(
            Long id,
            String title,
            String description,
            String level,
            List<String> guideSteps,
            String videoUrl,
            String anatomyImageUrl,
            String status,
            String rejectionReason,
            String targetMuscle,
            Integer defaultSets,
            Integer defaultReps,
            Integer defaultDuration,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        this(id, title, description, level, guideSteps, videoUrl, anatomyImageUrl, status,
                rejectionReason, targetMuscle, defaultSets, defaultReps, defaultDuration,
                createdAt, updatedAt, null, null, null, null, null);
    }

    /** Constructor tương thích ngược — bài tạo trước khi có trường equipment. */
    public PersonalExerciseResponseDTO(
            Long id,
            String title,
            String description,
            String level,
            List<String> guideSteps,
            String videoUrl,
            String anatomyImageUrl,
            String status,
            String rejectionReason,
            String targetMuscle,
            Integer defaultSets,
            Integer defaultReps,
            Integer defaultDuration,
            LocalDateTime createdAt,
            LocalDateTime updatedAt,
            String movementGroup
    ) {
        this(id, title, description, level, guideSteps, videoUrl, anatomyImageUrl, status,
                rejectionReason, targetMuscle, defaultSets, defaultReps, defaultDuration,
                createdAt, updatedAt, movementGroup, null, null, null, null);
    }
}
