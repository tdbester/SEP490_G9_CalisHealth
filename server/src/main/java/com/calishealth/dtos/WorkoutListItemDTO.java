package com.calishealth.dtos;

import java.time.LocalDateTime;

public record WorkoutListItemDTO(
        Long id,
        String title,
        String description,
        String level,
        /** HEALTH / SKILL / FLEX — FLEX hiển thị ở cả tab Health và tab Skill. */
        String type,
        String authorName,
        LocalDateTime createdAt,
        int saveCount,
        int totalExercises,
        int totalSets,
        int estimatedDuration,
        String muscleGroup,
        boolean isSharedWithCommunity,
        /**
         * Workout hệ thống đang bị khoá vì có bài chưa mở khoá trong Exercise Tree.
         * Member chỉ tập được workout khi MỌI bài trong nó đã mở khoá.
         */
        boolean locked,
        /**
         * Mã dụng cụ của workout — suy ra từ các bài tập bên trong.
         *
         * <p>Rỗng = workout không cần dụng cụ nào (chỉ trọng lượng cơ thể). Còn lại là
         * mã dụng cụ đầu tiên tìm được (chuẩn trong {@link EquipmentCodes}).</p>
         */
        String equipment,
        /** True khi level của workout (hoặc bài trong workout) vượt quá trình độ member. */
        boolean levelLocked
) {
    /** Constructor tương thích ngược — trước khi có trường equipment. */
    public WorkoutListItemDTO(
            Long id,
            String title,
            String description,
            String level,
            String type,
            String authorName,
            LocalDateTime createdAt,
            int saveCount,
            int totalExercises,
            int totalSets,
            int estimatedDuration,
            String muscleGroup,
            boolean isSharedWithCommunity,
            boolean locked
    ) {
        this(id, title, description, level, type, authorName, createdAt, saveCount, totalExercises,
                totalSets, estimatedDuration, muscleGroup, isSharedWithCommunity, locked, null, false);
    }

    /** Constructor tương thích ngược — trước khi có trường levelLocked. */
    public WorkoutListItemDTO(
            Long id, String title, String description, String level, String type,
            String authorName, LocalDateTime createdAt, int saveCount, int totalExercises,
            int totalSets, int estimatedDuration, String muscleGroup,
            boolean isSharedWithCommunity, boolean locked, String equipment
    ) {
        this(id, title, description, level, type, authorName, createdAt, saveCount, totalExercises,
                totalSets, estimatedDuration, muscleGroup, isSharedWithCommunity, locked, equipment, false);
    }
}
