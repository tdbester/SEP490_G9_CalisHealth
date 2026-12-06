package com.calishealth.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

/**
 * Một workout (hoặc nhiều, khác orderInDay) được member thả vào một NGÀY cụ thể
 * trên lịch tháng.
 */
@Entity
@Table(name = "member_schedule_entries")
@Getter
@Setter
@NoArgsConstructor
public class MemberScheduleEntry {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "schedule_id", nullable = false)
    private MemberSchedule schedule;

    @Column(name = "schedule_date", nullable = false)
    private LocalDate scheduleDate;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workout_id", nullable = false)
    private WorkoutEntry workout;

    /** Thứ tự trong ngày khi member xếp nhiều workout cho cùng một ngày. */
    @Column(name = "order_in_day", nullable = false)
    private int orderInDay = 0;

    /** PENDING | COMPLETED | SKIPPED */
    @Column(name = "status", nullable = false, length = 20)
    private String status = "PENDING";

    /**
     * Buổi tập này do ai đặt: {@code SYSTEM} (hệ thống sinh từ kế hoạch) hay
     * {@code MANUAL} (member tự kéo-thả).
     *
     * <p>Khi member đổi số buổi/tuần, chỉ buổi {@code SYSTEM} mới được thay bằng
     * buổi mới — buổi {@code MANUAL} là công sức của member nên giữ nguyên.</p>
     */
    @Column(name = "source", nullable = false, length = 20)
    private String source = "MANUAL";

    /**
     * Các bài member đã hạ xuống độ khó thấp hơn trong buổi tập này, dạng JSON
     * object {@code {"EX_240":"EX_239"}} (mã bài gốc -> mã bài thay thế).
     *
     * <p>Bản gốc của {@code workout_exercises} không bị sửa — đó là dữ liệu dùng
     * chung do Content Manager quản lý. Lịch của từng member giữ phần riêng nên
     * mỗi người có thể hạ bài khác nhau trong cùng một buổi tập.</p>
     */
    @Column(name = "exercise_overrides", columnDefinition = "TEXT")
    private String exerciseOverrides;
}
