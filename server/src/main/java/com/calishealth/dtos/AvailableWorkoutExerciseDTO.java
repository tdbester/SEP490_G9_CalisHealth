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
        String source,
        /**
         * {@code REPS} hoặc {@code HOLD} — quyết định bài đếm theo số lần hay theo giây.
         *
         * <p>Client dùng cờ này để chọn đúng ô nhập: HOLD hiện "thời lượng (giây)",
         * REPS hiện "số lần", thay vì đoán qua việc field nào đang có giá trị.</p>
         */
        String category
) {
    /** Constructor tương thích ngược — chưa có thông tin cách đếm. */
    public AvailableWorkoutExerciseDTO(
            Long id,
            String title,
            String level,
            String targetMuscle,
            Integer defaultSets,
            Integer defaultReps,
            Integer defaultDuration,
            String source
    ) {
        this(id, title, level, targetMuscle, defaultSets, defaultReps, defaultDuration, source, null);
    }
}
