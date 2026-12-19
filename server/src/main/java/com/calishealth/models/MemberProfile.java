package com.calishealth.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * The profile row of an account: one row per user ({@code users.id}), whatever the role is.
 * <p>
 * Since V81 this table is the single owner of the personal details — {@code gender},
 * {@code date_of_birth} and {@code bio} used to be duplicated on {@code users}. The fitness
 * columns (weight, height, goals, level, streak, days per week) only carry data for a MEMBER;
 * a staff account keeps them empty but still owns a row, because the Profile Information screen
 * is shared by every role.
 */
@Entity
@Table(name = "member_profiles")
@Getter
@Setter
@NoArgsConstructor
public class MemberProfile {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Male | Female | Other | Prefer not to say; free text from the survey becomes the last one. */
    @Column(length = 20)
    private String gender;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Column(precision = 6, scale = 2)
    private BigDecimal weight;

    @Column(precision = 6, scale = 2)
    private BigDecimal height;

    @Column(columnDefinition = "TEXT")
    private String goals;

    @Column(name = "streak_count", nullable = false, columnDefinition = "int not null default 0")
    private int streakCount;

    @Column(name = "longest_streak", nullable = false, columnDefinition = "int not null default 0")
    private int longestStreak;

    /** Short self introduction shown on the profile screen. */
    @Column(columnDefinition = "TEXT")
    private String bio;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "fitness_level_id")
    private FitnessLevel fitnessLevel;

    /** Số buổi/tuần do câu hỏi survey "How many days per week..." xác định. 0 = chưa khai báo. */
    @Column(name = "days_per_week", nullable = false, columnDefinition = "int not null default 0")
    private int daysPerWeek = 0;

    /**
     * So phut uoc tinh cho mot buoi tap — lay tu cau tra loi khao sat
     * {@code TRAINING_MINUTES_PER_SESSION} ("How long is each training session?").
     *
     * <p>Cac muc co dinh: 15 / 30 / 45 / 60 phut (60 = "60 minutes or more").
     * Gia tri 0 = chua chon (lich se chon template gan nhat, khong ep 30 phut).</p>
     */
    @Column(name = "minutes_per_session", nullable = false, columnDefinition = "int not null default 0")
    private int minutesPerSession = 0;

    /**
     * Dụng cụ member đang sẵn có, lưu dạng JSON array các mã lựa chọn của câu hỏi
     * {@code AVAILABLE_EQUIPMENT} trong khảo sát onboarding (vd {@code ["PULL_UP_BAR","RINGS"]}).
     *
     * <p>Khảo sát ghi vào đây ({@code SurveyProfileSync}) và màn Profile đọc lại để
     * member điều chỉnh. Lưu JSON array thay vì cột nhiều giá trị để không phụ thuộc
     * dialect MySQL và để thêm lựa chọn mới không cần đổi schema.</p>
     */
    @Column(name = "available_equipment", columnDefinition = "TEXT")
    private String availableEquipment;
}
