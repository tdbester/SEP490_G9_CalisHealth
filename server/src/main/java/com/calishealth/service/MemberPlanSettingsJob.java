package com.calishealth.service;

import com.calishealth.models.MemberPlanSettings;
import com.calishealth.models.MemberProfile;
import com.calishealth.repository.MemberPlanSettingsRepository;
import com.calishealth.repository.MemberProfileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

/**
 * Job thu Hai 00:00 — ap dung thay doi so buoi/tuan cho tuan moi.
 *
 * <p>Yeu cau nghiep vu: khi member doi so buoi/tuan giua tuan, thay doi do chi
 * ap dung tu tuan sau. Job nay chay luc 00:00 thu Hai (theo gio Viet Nam) de
 * ap dung gia tri moi va dung san lich tuan moi cho cac member do.</p>
 *
 * <p>Job KHONG phai la noi quyet dinh gia tri — do "lazy apply" lo (moi lan doc
 * lich deu kiem tra). Job o day chu yeu don dep du lieu va dung san lich, de
 * tuan moi bat dau voi lich dung chu khong phai lich rong.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class MemberPlanSettingsJob {
    private final MemberPlanSettingsRepository settings;
    private final MemberProfileRepository profiles;
    private final MemberPlanSettingsService planSettings;
    private final MemberPlanBuilderService planBuilder;

    /** 00:00 thu Hai theo gio Viet Nam. */
    @Scheduled(cron = "0 0 0 ? * MON", zone = "Asia/Ho_Chi_Minh")
    @Transactional
    public void applyPendingChanges() {
        List<MemberPlanSettings> pending = settings.findByPendingChangeTrue();
        if (pending.isEmpty()) {
            return;
        }
        LocalDate today = WeeklyRhythm.today();
        int applied = 0;
        for (MemberPlanSettings current : pending) {
            if (current.getEffectiveFrom() == null || today.isBefore(current.getEffectiveFrom())) {
                continue;
            }
            MemberProfile profile = current.getProfile();
            if (profile == null) {
                continue;
            }
            try {
                // Gia tri moi da den han -> ap dung truoc, roi dung san lich tuan moi.
                planSettings.applyPendingIfDue(profile);
                planBuilder.buildForNextWeek(profile);
                applied++;
            } catch (RuntimeException exception) {
                log.warn("Could not build next week's plan for profile {}: {}",
                        profile.getId(), exception.getMessage());
            }
        }
        if (applied > 0) {
            log.info("Applied the weekly training frequency change for {} member(s)", applied);
        }
    }
}
