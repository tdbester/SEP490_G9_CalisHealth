package com.calishealth.service;

import com.calishealth.models.MemberPlanSettings;
import com.calishealth.models.MemberProfile;
import com.calishealth.repository.MemberPlanSettingsRepository;
import com.calishealth.repository.MemberProfileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/**
 * Ke hoach tap DANG HIEU LUC cua member — so buoi/tuan duoc ap dung cho lich.
 *
 * <p>Yeu cau nghiep vu: member doi "toi muon tap bao nhieu buoi" o man Profile.
 * Thay doi do chi ap dung ngay lap tuc khi hom nay la THU HAI (tuan moi bat dau).
 * Neu khong, thay doi duoc ghi nhung cho tuần sau; tuan hien tai giu nguyen theo
 * ke hoach cu. Member can tap them thi tu them tu Library trong tuan.</p>
 *
 * <p>Vì vay ta tach hai gia tri:</p>
 * <ul>
 *   <li>{@code declared} — so buoi member da khai (hien thi tren UI).</li>
 *   <li>{@code effective} — so buoi DANG ap dung (han muc lich + muc tieu thuong).</li>
 * </ul>
 *
 * <p>Gia tri moi duoc ap dung theo hai duong: <b>lazy</b> (moi lan doc lich deu
 * kiem tra) va <b>job thu Hai 00:00</b> (don dep + dung san lich tuan moi).</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class MemberPlanSettingsService {
    /** So buoi/tuan mac dinh khi member chua khai bao gi. */
    public static final int DEFAULT_DAYS_PER_WEEK = 3;

    private final MemberPlanSettingsRepository settings;
    private final MemberProfileRepository profiles;

    /**
     * Ban ghi cau hinh cua member; tao moi neu chua co (dong bo voi
     * {@code member_profiles.days_per_week} hien tai).
     */
    @Transactional
    public MemberPlanSettings getOrCreate(MemberProfile profile) {
        return settings.findByProfile_Id(profile.getId()).orElseGet(() -> {
            MemberPlanSettings created = new MemberPlanSettings();
            created.setProfile(profile);
            int days = profile.getDaysPerWeek() > 0 ? profile.getDaysPerWeek() : DEFAULT_DAYS_PER_WEEK;
            created.setDeclaredDaysPerWeek(days);
            created.setEffectiveDaysPerWeek(days);
            created.setPendingChange(false);
            return settings.save(created);
        });
    }

    /** So buoi/tuan DANG ap dung cho lich cua member. */
    @Transactional(readOnly = true)
    public int effectiveDaysPerWeek(Long profileId) {
        return settings.findByProfile_Id(profileId)
                .map(MemberPlanSettings::getEffectiveDaysPerWeek)
                .filter(days -> days > 0)
                .orElse(DEFAULT_DAYS_PER_WEEK);
    }

    /**
     * So buoi/tuan member da khai (gia tri hien thi tren man Profile).
     */
    @Transactional(readOnly = true)
    public int declaredDaysPerWeek(Long profileId) {
        return settings.findByProfile_Id(profileId)
                .map(MemberPlanSettings::getDeclaredDaysPerWeek)
                .filter(days -> days > 0)
                .orElse(DEFAULT_DAYS_PER_WEEK);
    }

    /**
     * Member doi so buoi/tuan o man Profile.
     *
     * <p>Hôm nay la thu Hai -> ap dung ngay lap tuc. Khong phai thu Hai -> ghi
     * cho tuần sau, tuan hien tai giu nguyen theo ke hoach cu.</p>
     *
     * @return {@code true} neu ap dung ngay, {@code false} neu cho tuần sau
     */
    @Transactional
    public boolean changeDaysPerWeek(MemberProfile profile, int daysPerWeek) {
        MemberPlanSettings current = getOrCreate(profile);
        if (daysPerWeek <= 0 || daysPerWeek == current.getEffectiveDaysPerWeek()) {
            // Gia tri moi bang gia tri dang ap dung -> khong co thay doi nao cho tuan sau.
            // Neu dang co mot thay doi dang cho, thay do bi huy (member da doi y tra lai).
            current.setDeclaredDaysPerWeek(Math.max(daysPerWeek, current.getEffectiveDaysPerWeek()));
            if (current.isPendingChange()) {
                current.setPendingChange(false);
                current.setEffectiveFrom(null);
            }
            settings.save(current);
            return true;
        }

        LocalDate today = WeeklyRhythm.today();
        current.setDeclaredDaysPerWeek(daysPerWeek);
        if (WeeklyRhythm.isMonday(today)) {
            // Bat dau tuan moi -> ap dung ngay lap tuc.
            current.setEffectiveDaysPerWeek(daysPerWeek);
            current.setEffectiveFrom(today);
            current.setPendingChange(false);
            settings.save(current);
            return true;
        }
        // Giua tuan -> cho tuần sau. Tuan hien tai giu theo ke hoach cu.
        current.setPendingChange(true);
        current.setEffectiveFrom(WeeklyRhythm.nextMonday(today));
        settings.save(current);
        return false;
    }

    /**
     * Ap dung thay doi da cho neu den han.
     *
     * <p>Duoc goi moi lan doc lich (lazy) nen du chung co job thi du lieu van
     * dung ngay khi member mo app.</p>
     *
     * @return {@code true} neu vua ap dung mot thay doi
     */
    @Transactional
    public boolean applyPendingIfDue(MemberProfile profile) {
        MemberPlanSettings current = settings.findByProfile_Id(profile.getId()).orElse(null);
        if (current == null || !current.isPendingChange()) {
            return false;
        }
        LocalDate today = WeeklyRhythm.today();
        if (current.getEffectiveFrom() == null || today.isBefore(current.getEffectiveFrom())) {
            return false;
        }
        current.setEffectiveDaysPerWeek(current.getDeclaredDaysPerWeek());
        current.setPendingChange(false);
        settings.save(current);
        log.info("Applied pending training frequency for profile {} -> {} days/week",
                profile.getId(), current.getEffectiveDaysPerWeek());
        return true;
    }

    /** Member co dang cho thay doi cho tuan sau khong? */
    @Transactional(readOnly = true)
    public boolean hasPendingChange(Long profileId) {
        return settings.findByProfile_Id(profileId)
                .map(MemberPlanSettings::isPendingChange)
                .orElse(false);
    }

    /** Han ap dung cua gia tri dang hieu luc. */
    @Transactional(readOnly = true)
    public LocalDate effectiveFrom(Long profileId) {
        return settings.findByProfile_Id(profileId)
                .map(MemberPlanSettings::getEffectiveFrom)
                .orElse(null);
    }
}
