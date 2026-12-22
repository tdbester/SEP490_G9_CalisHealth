package com.calishealth.service;

import com.calishealth.models.MemberPlanSettings;
import com.calishealth.models.MemberProfile;
import com.calishealth.repository.MemberPlanSettingsRepository;
import com.calishealth.repository.MemberProfileRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockedStatic;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Test {@link MemberPlanSettingsJob}: áp dụng thay đổi đã tới hạn và bỏ qua phần còn lại. */
@ExtendWith(MockitoExtension.class)
class MemberPlanSettingsJobTest {

    @Mock private MemberPlanSettingsRepository settings;
    @Mock private MemberProfileRepository profiles;
    @Mock private MemberPlanSettingsService planSettings;
    @Mock private MemberPlanBuilderService planBuilder;

    @InjectMocks private MemberPlanSettingsJob job;

    private MockedStatic<WeeklyRhythm> rhythm;

    private static final LocalDate MONDAY = LocalDate.of(2026, 12, 21);

    @BeforeEach
    void setUp() {
        rhythm = mockStatic(WeeklyRhythm.class, org.mockito.Mockito.CALLS_REAL_METHODS);
        rhythm.when(WeeklyRhythm::today).thenReturn(MONDAY);
    }

    @AfterEach
    void tearDown() {
        rhythm.close();
    }

    private static MemberPlanSettings pending(MemberProfile profile, LocalDate from) {
        MemberPlanSettings current = new MemberPlanSettings();
        current.setProfile(profile);
        current.setPendingChange(true);
        current.setEffectiveFrom(from);
        return current;
    }

    private static MemberProfile profile(long id) {
        MemberProfile profile = new MemberProfile();
        profile.setId(id);
        return profile;
    }

    @Test
    @DisplayName("không có thay đổi nào đang chờ -> dừng sớm")
    void noPendingChanges() {
        when(settings.findByPendingChangeTrue()).thenReturn(List.of());

        job.applyPendingChanges();

        verify(planSettings, never()).applyPendingIfDue(any());
        verify(planBuilder, never()).buildForNextWeek(any());
    }

    @Test
    @DisplayName("áp dụng thay đổi đã tới hạn và dựng lịch tuần mới")
    void appliesDueChanges() {
        MemberProfile target = profile(1L);
        when(settings.findByPendingChangeTrue()).thenReturn(List.of(pending(target, MONDAY)));

        job.applyPendingChanges();

        verify(planSettings).applyPendingIfDue(target);
        verify(planBuilder).buildForNextWeek(target);
    }

    @Test
    @DisplayName("bỏ qua bản ghi chưa tới hạn, thiếu effectiveFrom hoặc thiếu profile")
    void skipsInvalidRows() {
        MemberProfile notDue = profile(2L);
        MemberProfile noDate = profile(3L);
        when(settings.findByPendingChangeTrue()).thenReturn(List.of(
                pending(notDue, MONDAY.plusWeeks(1)),
                pending(noDate, null),
                pending(null, MONDAY)));

        job.applyPendingChanges();

        verify(planSettings, never()).applyPendingIfDue(any());
        verify(planBuilder, never()).buildForNextWeek(any());
    }

    @Test
    @DisplayName("lỗi khi dựng lịch cho một member không làm hỏng cả job")
    void continuesAfterFailure() {
        MemberProfile failing = profile(4L);
        MemberProfile healthy = profile(5L);
        when(settings.findByPendingChangeTrue()).thenReturn(List.of(
                pending(failing, MONDAY), pending(healthy, MONDAY)));
        when(planBuilder.buildForNextWeek(failing)).thenThrow(new IllegalStateException("boom"));

        job.applyPendingChanges();

        verify(planBuilder).buildForNextWeek(healthy);
        verify(planSettings).applyPendingIfDue(healthy);
    }
}
