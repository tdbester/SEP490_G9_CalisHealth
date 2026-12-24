package com.calishealth.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "session_exercise_results")
@Getter
@Setter
@NoArgsConstructor
public class SessionExerciseResult {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "sets_completed", nullable = false)
    private Integer setsCompleted;

    @Column(name = "valid_reps", nullable = false)
    private Integer validReps;

    @Column(name = "invalid_reps", nullable = false)
    private Integer invalidReps;

    @Column(precision = 6, scale = 3)
    private BigDecimal accuracy;

    @Column(name = "active_seconds", nullable = false)
    private Integer activeSeconds;

    @Column(name = "clean_seconds", nullable = false)
    private Integer cleanSeconds = 0;

    /**
     * Điểm tư thế trung bình của cả bài (0-100).
     *
     * <p>Null khi client không gửi điểm form cho các set. Giá trị này là
     * trung bình của {@code session_set_results.form_score} — mỗi set đã lưu
     * điểm của LẦN TẬP CUỐI CÙNG nên điểm bài luôn phản ánh lần tập mới nhất.
     */
    @Column(name = "form_score", precision = 5, scale = 2)
    private BigDecimal formScore;

    @Column(name = "planned_sets") private Integer plannedSets;
    @Column(name = "planned_reps_per_set") private Integer plannedRepsPerSet;
    @Column(name = "planned_seconds_per_set") private Integer plannedSecondsPerSet;
    @Column(name = "planned_rest_seconds") private Integer plannedRestSeconds;
    @Column(name = "rest_seconds_actual") private Integer restSecondsActual = 0;
    @Column(name = "planned_accuracy", precision = 6, scale = 3) private BigDecimal plannedAccuracy;
    @Column(name = "final_accuracy", precision = 6, scale = 3) private BigDecimal finalAccuracy;

    @Column(name = "workout_session_id", nullable = false)
    private Long workoutSessionId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exercise_id", nullable = false)
    private Exercise exercise;
}
