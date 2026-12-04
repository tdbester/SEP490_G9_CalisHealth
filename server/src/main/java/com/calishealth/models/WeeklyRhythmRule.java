package com.calishealth.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Weekly Rhythm Rule: the training days of the week for one
 * (level, goal, days per week) combination.
 *
 * <p>A Daily Training Plan Template answers WHAT to train (one workout per training
 * day). This rule answers WHEN to train it: which weekdays of the week the sessions
 * land on. The Content Manager picks the weekdays freely; the rule only has to hold
 * exactly {@code daysPerWeek} weekdays.</p>
 *
 * <p>The weekdays are stored as a bitmask (MON = bit 0 ... SUN = bit 6) so the rule
 * can be looked up and validated with plain integer maths: the number of training
 * days is {@link Integer#bitCount(int)}. The order inside a week is always the
 * natural one (Monday before Tuesday), so no extra column is needed.</p>
 */
@Entity
@Table(name = "weekly_rhythm_rules")
@Getter
@Setter
@NoArgsConstructor
public class WeeklyRhythmRule {
    /** Bit of Monday. */
    public static final int MON = 1;
    /** Bit of Tuesday. */
    public static final int TUE = 1 << 1;
    /** Bit of Wednesday. */
    public static final int WED = 1 << 2;
    /** Bit of Thursday. */
    public static final int THU = 1 << 3;
    /** Bit of Friday. */
    public static final int FRI = 1 << 4;
    /** Bit of Saturday. */
    public static final int SAT = 1 << 5;
    /** Bit of Sunday. */
    public static final int SUN = 1 << 6;
    /** Every weekday bit set. */
    public static final int ALL_DAYS = MON | TUE | WED | THU | FRI | SAT | SUN;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String code;

    @Column(nullable = false, length = 30)
    private String level;

    /**
     * Muc tieu cua ke hoach: {@code HEALTH} hoac {@code SKILLS}. Khop voi cau tra loi
     * khao sat {@code GOAL_TYPE}.
     */
    @Column(name = "goal", length = 20)
    private String goal;

    @Column(name = "days_per_week", nullable = false)
    private int daysPerWeek = 3;

    /** Bitmask cac thu trong tuan co buoi tap (MON = bit 0 ... SUN = bit 6). */
    @Column(name = "weekday_mask", nullable = false)
    private int weekdayMask = ALL_DAYS;

    /** So tuan cua ke hoach goi y. */
    @Column(name = "plan_duration_weeks", nullable = false)
    private int planDurationWeeks = 4;

    /** So phut uoc tinh cho mot buoi tap. */
    @Column(name = "minutes_per_session", nullable = false)
    private int minutesPerSession = 30;

    @Column(nullable = false)
    private boolean active = true;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    void updateTimestamp() {
        updatedAt = LocalDateTime.now();
    }
}
