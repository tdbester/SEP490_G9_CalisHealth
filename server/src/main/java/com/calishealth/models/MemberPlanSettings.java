package com.calishealth.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

/**
 * Ke hoach tập dang hieu luc cua member.
 *
 * <p>Member khai "toi muon tap bao nhieu buoi moi tuan" o man Profile. Yeu cau
 * nghiep vu: thay doi do chi duoc ap dung ngay lap tuc khi hom nay la thu Hai
 * (tuan moi bat dau). Neu khong, thay doi duoc ghi nhung cho tuần sau, và tuan
 * hien tai giu nguyen theo ke hoach cu.</p>
 *
 * <p>Vi vay ta tach hai gia tri:</p>
 * <ul>
 *   <li>{@code declaredDaysPerWeek} — so buoi member da khai, hien thi tren UI.</li>
 *   <li>{@code effectiveDaysPerWeek} — so buoi DANG ap dung cho lich (han muc
 *       tay va muc tieu thuong). Chi doi khi bat dau tuan moi.</li>
 * </ul>
 *
 * <p>{@code pendingChange} = true nghia la dang co thay doi cho tuan sau. Khi
 * {@code effectiveFrom} da den, gia tri moi duoc ap dung (lazy apply khi doc
 * lich, va job thu Hai 00:00 de don dep).</p>
 */
@Entity
@Table(name = "member_profile_plan_settings")
@Getter
@Setter
@NoArgsConstructor
public class MemberPlanSettings {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "member_profile_id", nullable = false, unique = true)
    private MemberProfile profile;

    /** So buoi/tuan member da khai (gia tri dang chay tren man Profile). */
    @Column(name = "declared_days_per_week", nullable = false)
    private int declaredDaysPerWeek = 3;

    /** So buoi/tuan DANG ap dung cho lich hien tai. */
    @Column(name = "effective_days_per_week", nullable = false)
    private int effectiveDaysPerWeek = 3;

    /** Ngay bat dau ap dung {@code effectiveDaysPerWeek} — luon la thu Hai. */
    @Column(name = "effective_from")
    private LocalDate effectiveFrom;

    /** Dang co thay doi cho tuan sau chua? */
    @Column(name = "pending_change", nullable = false)
    private boolean pendingChange = false;
}
