package com.calishealth.dtos;

import java.util.List;

public record ExerciseTreeNodeDTO(
        Long id,
        String code,
        String name,
        String type,
        String category,
        Integer level,
        String difficulty,
        String movementGroup,
        String state,
        List<Long> prerequisiteIds,
        List<Long> nextExerciseIds,
        String targetMuscle,
        /** Mã dụng cụ của bài (null = không cần dụng cụ). */
        String equipment,
        /** Member có dụng cụ này không — null khi không xác định được (không đăng nhập). */
        Boolean equipmentAvailable,
        /** Bài bị chặn vì member chưa có dụng cụ cần thiết. */
        boolean equipmentBlocked
) {
    /** Ctor cũ — node không kèm thông tin dụng cụ. */
    public ExerciseTreeNodeDTO(
            Long id, String code, String name, String type, String category, Integer level,
            String difficulty, String movementGroup, String state,
            List<Long> prerequisiteIds, List<Long> nextExerciseIds, String targetMuscle) {
        this(id, code, name, type, category, level, difficulty, movementGroup, state,
                prerequisiteIds, nextExerciseIds, targetMuscle, null, null, false);
    }
}
