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
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Test {@link MemberPlanSettingsService}: khai báo số buổi/tuần, áp dụng ngay khi
 * là thứ Hai, chờ tuần sau khi giữa tuần, lazy apply và các fallback đọc giá trị.
 */
@ExtendWith(MockitoExtension.class)
class MemberPlanSettingsServiceTest {

    @Mock private MemberPlanSettingsRepository settings;
    @Mock private MemberProfileRepository profiles;

    @InjectMocks private MemberPlanSettingsService service;

    private MockedStatic<WeeklyRhythm> rhythm;
    private MemberProfile profile;

    /** Thứ Tư 16/12/2026. */
    private static final LocalDate WEDNESDAY = LocalDate.of(2026, 12, 16);
    /** Thứ Hai 21/12/2026. */
    private static final LocalDate MONDAY = LocalDate.of(2026, 12, 21);

    @BeforeEach
    void setUp() {
        profile = new MemberProfile();
        profile.setId(7L);
        profile.setDaysPerWeek(4);
        rhythm = mockStatic(WeeklyRhythm.class, org.mockito.Mockito.CALLS_REAL_METHODS);
    }

    @AfterEach
    void tearDown() {
        rhythm.close();
    }

    private static MemberPlanSettings record(int declared, int effective, boolean pending, LocalDate from) {
        MemberPlanSettings settings = new MemberPlanSettings();
        settings.setId(1L);
        settings.setDeclaredDaysPerWeek(declared);
        settings.setEffectiveDaysPerWeek(effective);
        settings.setPendingChange(pending);
        settings.setEffectiveFrom(from);
        return settings;
    }

    @Test
    @DisplayName("getOrCreate: đã có bản ghi -> trả nguyên")
    void getOrCreateReturnsExisting() {
        MemberPlanSettings existing = record(5, 5, false, null);
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(existing));

        assertThat(service.getOrCreate(profile)).isSameAs(existing);
        verify(settings, never()).save(any(MemberPlanSettings.class));
    }

    @Test
    @DisplayName("getOrCreate: chưa có -> tạo từ member_profiles.days_per_week")
    void getOrCreateCreatesFromProfile() {
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.empty());
        when(settings.save(any(MemberPlanSettings.class))).thenAnswer(invocation -> invocation.getArgument(0));

        MemberPlanSettings created = service.getOrCreate(profile);

        assertThat(created.getDeclaredDaysPerWeek()).isEqualTo(4);
        assertThat(created.getEffectiveDaysPerWeek()).isEqualTo(4);
        assertThat(created.isPendingChange()).isFalse();
        assertThat(created.getProfile()).isSameAs(profile);
    }

    @Test
    @DisplayName("effectiveDaysPerWeek: ưu tiên bản ghi cấu hình")
    void effectivePrefersRecord() {
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(record(5, 5, false, null)));

        assertThat(service.effectiveDaysPerWeek(7L)).isEqualTo(5);
        verify(profiles, never()).findById(any());
    }

    @Test
    @DisplayName("effectiveDaysPerWeek: bản ghi có giá trị 0 -> dùng profile")
    void effectiveFallsBackWhenZero() {
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(record(0, 0, false, null)));
        when(profiles.findById(7L)).thenReturn(Optional.of(profile));

        assertThat(service.effectiveDaysPerWeek(7L)).isEqualTo(4);
    }

    @Test
    @DisplayName("effectiveDaysPerWeek: không có bản ghi, profile 0 -> mặc định 3")
    void effectiveDefaults() {
        MemberProfile blank = new MemberProfile();
        blank.setId(7L);
        blank.setDaysPerWeek(0);
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.empty());
        when(profiles.findById(7L)).thenReturn(Optional.of(blank));

        assertThat(service.effectiveDaysPerWeek(7L)).isEqualTo(MemberPlanSettingsService.DEFAULT_DAYS_PER_WEEK);
    }

    @Test
    @DisplayName("effectiveDaysPerWeek: không có bản ghi và không có profile -> mặc định 3")
    void effectiveDefaultsWhenProfileMissing() {
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.empty());
        when(profiles.findById(7L)).thenReturn(Optional.empty());

        assertThat(service.effectiveDaysPerWeek(7L)).isEqualTo(MemberPlanSettingsService.DEFAULT_DAYS_PER_WEEK);
    }

    @Test
    @DisplayName("declaredDaysPerWeek: bản ghi, fallback profile, mặc định")
    void declaredVariants() {
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(record(6, 3, false, null)));
        assertThat(service.declaredDaysPerWeek(7L)).isEqualTo(6);

        when(settings.findByProfile_Id(8L)).thenReturn(Optional.of(record(0, 3, false, null)));
        MemberProfile profile8 = new MemberProfile();
        profile8.setId(8L);
        profile8.setDaysPerWeek(2);
        when(profiles.findById(8L)).thenReturn(Optional.of(profile8));
        assertThat(service.declaredDaysPerWeek(8L)).isEqualTo(2);

        when(settings.findByProfile_Id(9L)).thenReturn(Optional.empty());
        when(profiles.findById(9L)).thenReturn(Optional.empty());
        assertThat(service.declaredDaysPerWeek(9L)).isEqualTo(MemberPlanSettingsService.DEFAULT_DAYS_PER_WEEK);
    }

    @Test
    @DisplayName("applySurveyDaysPerWeek: bỏ qua khi profile null hoặc số ngày <= 0")
    void applySurveySkipsInvalidInput() {
        service.applySurveyDaysPerWeek(null, 4);
        service.applySurveyDaysPerWeek(profile, 0);

        verify(settings, never()).save(any(MemberPlanSettings.class));
    }

    @Test
    @DisplayName("applySurveyDaysPerWeek: đã có cấu hình -> không ghi đè")
    void applySurveyKeepsExisting() {
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(record(5, 5, false, null)));

        service.applySurveyDaysPerWeek(profile, 3);

        verify(settings, never()).save(any(MemberPlanSettings.class));
    }

    @Test
    @DisplayName("applySurveyDaysPerWeek: lần đầu -> áp dụng ngay với effectiveFrom hôm nay")
    void applySurveyCreatesRecord() {
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.empty());
        when(settings.save(any(MemberPlanSettings.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.applySurveyDaysPerWeek(profile, 5);

        verify(settings).save(org.mockito.ArgumentMatchers.argThat(row ->
                row.getDeclaredDaysPerWeek() == 5
                        && row.getEffectiveDaysPerWeek() == 5
                        && !row.isPendingChange()
                        && WeeklyRhythm.today().equals(row.getEffectiveFrom())));
    }

    @Test
    @DisplayName("changeDaysPerWeek: thứ Hai -> áp dụng ngay")
    void changeOnMondayAppliesImmediately() {
        rhythm.when(WeeklyRhythm::today).thenReturn(MONDAY);
        MemberPlanSettings current = record(3, 3, false, null);
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(current));

        assertThat(service.changeDaysPerWeek(profile, 5)).isTrue();
        assertThat(current.getEffectiveDaysPerWeek()).isEqualTo(5);
        assertThat(current.getDeclaredDaysPerWeek()).isEqualTo(5);
        assertThat(current.isPendingChange()).isFalse();
        assertThat(current.getEffectiveFrom()).isEqualTo(MONDAY);
    }

    @Test
    @DisplayName("changeDaysPerWeek: giữa tuần -> chờ thứ Hai tới")
    void changeMidWeekDefers() {
        rhythm.when(WeeklyRhythm::today).thenReturn(WEDNESDAY);
        MemberPlanSettings current = record(3, 3, false, null);
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(current));

        assertThat(service.changeDaysPerWeek(profile, 5)).isFalse();
        assertThat(current.getDeclaredDaysPerWeek()).isEqualTo(5);
        assertThat(current.getEffectiveDaysPerWeek()).isEqualTo(3);
        assertThat(current.isPendingChange()).isTrue();
        assertThat(current.getEffectiveFrom()).isEqualTo(MONDAY);
    }

    @Test
    @DisplayName("changeDaysPerWeek: giá trị không đổi -> huỷ thay đổi đang chờ")
    void changeToSameValueCancelsPending() {
        MemberPlanSettings current = record(5, 3, true, MONDAY);
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(current));

        assertThat(service.changeDaysPerWeek(profile, 3)).isTrue();
        assertThat(current.isPendingChange()).isFalse();
        assertThat(current.getEffectiveFrom()).isNull();
        assertThat(current.getDeclaredDaysPerWeek()).isEqualTo(3);
        verify(settings).save(current);
    }

    @Test
    @DisplayName("changeDaysPerWeek: số ngày <= 0 -> không đổi hiệu lực")
    void changeWithInvalidValueKeepsEffective() {
        MemberPlanSettings current = record(5, 5, false, null);
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(current));

        assertThat(service.changeDaysPerWeek(profile, 0)).isTrue();
        assertThat(current.getEffectiveDaysPerWeek()).isEqualTo(5);
        assertThat(current.getDeclaredDaysPerWeek()).isEqualTo(5);
    }

    @Test
    @DisplayName("applyPendingIfDue: chưa có bản ghi / không pending -> false")
    void applyPendingNoop() {
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.empty());
        assertThat(service.applyPendingIfDue(profile)).isFalse();

        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(record(5, 3, false, MONDAY)));
        assertThat(service.applyPendingIfDue(profile)).isFalse();
    }

    @Test
    @DisplayName("applyPendingIfDue: chưa tới hạn hoặc thiếu effectiveFrom -> false")
    void applyPendingNotYetDue() {
        rhythm.when(WeeklyRhythm::today).thenReturn(WEDNESDAY);
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(record(5, 3, true, MONDAY)));
        assertThat(service.applyPendingIfDue(profile)).isFalse();

        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(record(5, 3, true, null)));
        assertThat(service.applyPendingIfDue(profile)).isFalse();
    }

    @Test
    @DisplayName("applyPendingIfDue: tới hạn -> áp dụng và xoá cờ chờ")
    void applyPendingDue() {
        rhythm.when(WeeklyRhythm::today).thenReturn(MONDAY);
        MemberPlanSettings current = record(5, 3, true, MONDAY);
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(current));

        assertThat(service.applyPendingIfDue(profile)).isTrue();
        assertThat(current.getEffectiveDaysPerWeek()).isEqualTo(5);
        assertThat(current.isPendingChange()).isFalse();
        verify(settings).save(current);
    }

    @Test
    @DisplayName("hasPendingChange / effectiveFrom: có và không có bản ghi")
    void pendingAndEffectiveFromReaders() {
        when(settings.findByProfile_Id(7L)).thenReturn(Optional.of(record(5, 3, true, MONDAY)));
        when(settings.findByProfile_Id(8L)).thenReturn(Optional.empty());

        assertThat(service.hasPendingChange(7L)).isTrue();
        assertThat(service.effectiveFrom(7L)).isEqualTo(MONDAY);
        assertThat(service.hasPendingChange(8L)).isFalse();
        assertThat(service.effectiveFrom(8L)).isNull();
    }
}
