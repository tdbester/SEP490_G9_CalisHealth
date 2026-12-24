package com.calishealth.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/** Kết quả của một set trong một bài tập của buổi tập; dùng để tính % clean theo từng set. */
@Entity
@Table(name = "session_set_results")
@Getter
@Setter
@NoArgsConstructor
public class SessionSetResult {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "set_number", nullable = false)
    private Integer setNumber;

    @Column(name = "total_reps", nullable = false)
    private Integer totalReps = 0;

    @Column(name = "clean_reps", nullable = false)
    private Integer cleanReps = 0;

    @Column(name = "total_seconds", nullable = false)
    private Integer totalSeconds = 0;

    @Column(name = "clean_seconds", nullable = false)
    private Integer cleanSeconds = 0;

    /**
     * Điểm tư thế của set (0-100).
     *
     * <p>Null khi client không gửi (client cũ). Dùng để hiển thị điểm form
     * theo từng set ở màn kết quả và để tính điểm tư thế chung của bài.
     */
    @Column(name = "form_score", precision = 5, scale = 2)
    private BigDecimal formScore;

    @Column(name = "elapsed_seconds") private Integer elapsedSeconds;
    @Column(name = "rest_seconds_before") private Integer restSecondsBefore;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "session_exercise_result_id", nullable = false)
    private SessionExerciseResult sessionExerciseResult;
}
