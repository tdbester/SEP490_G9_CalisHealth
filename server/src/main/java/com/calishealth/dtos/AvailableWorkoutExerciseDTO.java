package com.calishealth.dtos;

/**
 * Bài tập có thể đưa vào buổi tập cá nhân.
 *
 * <p>{@code source} cho client phân biệt bài của hệ thống ({@code SYSTEM}) với bài
 * do chính member tạo và đã được duyệt ({@code CUSTOM}).</p>
 */
public record AvailableWorkoutExerciseDTO(
        Long id,
        String title,
        String level,
        String targetMuscle,
        Integer defaultSets,
        Integer defaultReps,
        Integer defaultDuration,
        String source
) {}
