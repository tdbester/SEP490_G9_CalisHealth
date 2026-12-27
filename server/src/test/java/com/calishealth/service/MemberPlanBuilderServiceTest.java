package com.calishealth.service;

import com.calishealth.models.DailyPlanDay;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSchedule;
import com.calishealth.models.MemberScheduleEntry;
import com.calishealth.models.User;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberScheduleRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Dựng kế hoạch tập từ hồ sơ member (level + số buổi/tuần + mục tiêu).
 *
 * <p>Tiêu chí chọn template phải GIỐNG đường khảo sát: level + mục tiêu + số buổi/tuần.</p>
 */
class MemberPlanBuilderServiceTest {
    private static final String EMAIL = "member@example.com";
    /** Thứ Hai cố định để test không phụ thuộc ngày chạy thật (flaky cuối tuần). */
    private static final LocalDate MONDAY = LocalDate.of(2026, 12, 21);
    private static final Clock FIXED_CLOCK = Clock.fixed(
            MONDAY.atTime(12, 0).toInstant(ZoneOffset.UTC), WeeklyRhythm.ZONE);

    private DailyPlanTemplateRepository templates;
    private MemberScheduleRepository schedules;
    private MemberProfileRepository profiles;
    private UserRepository users;
    private WeeklySchedulePlanner planner;
    private MemberPlanSettingsService planSettings;
    private MemberPlanBuilderService service;

    @BeforeEach
    void setUp() {
        templates = mock(DailyPlanTemplateRepository.class);
        schedules = mock(MemberScheduleRepository.class);
        profiles = mock(MemberProfileRepository.class);
        users = mock(UserRepository.class);
        planner = new WeeklySchedulePlanner(templates, mock(com.calishealth.repository.WeeklyRhythmRuleRepository.class),
                mock(com.calishealth.repository.ExerciseRepository.class),
                mock(com.calishealth.service.EquipmentAdapterService.class),
                mock(WorkoutVariantResolver.class), lenientCompliance());
        planSettings = mock(MemberPlanSettingsService.class);
        when(planSettings.effectiveDaysPerWeek(anyLong())).thenAnswer(inv -> {
            MemberProfile profile = currentProfile;
            return profile == null ? 3 : profile.getDaysPerWeek();
        });
        service = new MemberPlanBuilderService(templates, schedules, profiles, users, planner, planSettings,
                mock(com.calishealth.service.EquipmentAdapterService.class),
                mock(WorkoutVariantResolver.class), lenientCompliance(), FIXED_CLOCK);

        User user = new User();
        user.setId(7L);
        user.setEmail(EMAIL);
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(user));
    }

    @Test
    @DisplayName("Chon template theo level + muc tieu + so buoi/tuan")
    void picksTemplateByLevelGoalAndDays() {
        givenProfile("Beginner", "HEALTH", 3);
        when(templates.findAll()).thenReturn(List.of(
                template("T-BEG-4", "Beginner", "HEALTH", 4),
                template("T-BEG-3", "Beginner", "HEALTH", 3),
                template("T-BEG-SK", "Beginner", "SKILLS", 3),
                template("T-INT-3", "Intermediate", "HEALTH", 3)));

        DailyPlanTemplate picked = service.pickTemplate(currentProfile);

        assertThat(picked.getCode()).isEqualTo("T-BEG-3");
    }

    @Test
    @DisplayName("Khong co template dung so buoi -> lay template gan nhat")
    void fallsBackToClosestDaysPerWeek() {
        givenProfile("Beginner", "HEALTH", 5);
        when(templates.findAll()).thenReturn(List.of(
                template("T-BEG-3", "Beginner", "HEALTH", 3),
                template("T-BEG-4", "Beginner", "HEALTH", 4)));

        DailyPlanTemplate picked = service.pickTemplate(currentProfile);

        assertThat(picked.getCode()).isEqualTo("T-BEG-4");
    }

    @Test
    @DisplayName("Muc tieu khac -> khong chon template nao")
    void goalMustMatch() {
        givenProfile("Beginner", "SKILLS", 3);
        when(templates.findAll()).thenReturn(List.of(
                template("T-BEG-3", "Beginner", "HEALTH", 3)));

        assertThat(service.pickTemplate(currentProfile)).isNull();
    }

    @Test
    @DisplayName("Chua co level -> khong co ke hoach")
    void noLevelNoPlan() {
        givenProfile(null, "HEALTH", 3);
        when(templates.findAll()).thenReturn(List.of(
                template("T-BEG-3", "Beginner", "HEALTH", 3)));

        assertThat(service.pickTemplate(currentProfile)).isNull();
    }

    @Test
    @DisplayName("Dung lich cho tuan hien tai theo template")
    void buildsScheduleForCurrentWeek() {
        givenProfile("Beginner", "HEALTH", 3);
        DailyPlanTemplate template = template("T-BEG-3", "Beginner", "HEALTH", 3);
        template.setDays(List.of(day(1, "W1"), day(2, "W2"), day(3, "W3")));
        when(templates.findAll()).thenReturn(List.of(template));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.empty());

        assertThat(service.buildFromProfile(EMAIL)).isTrue();

        ArgumentCaptor<MemberSchedule> captor = ArgumentCaptor.forClass(MemberSchedule.class);
        verify(schedules, org.mockito.Mockito.atLeastOnce()).save(captor.capture());
        MemberSchedule saved = captor.getValue();
        assertThat(saved.getUser().getId()).isEqualTo(7L);
        assertThat(saved.getEntries()).isNotEmpty();
        // 3 buoi trong tuan -> trai deu Mon/Wed/Fri (hoac ngay trong tuần hien tai).
        for (MemberScheduleEntry entry : saved.getEntries()) {
            assertThat(entry.getScheduleDate()).isAfterOrEqualTo(MONDAY);
            assertThat(entry.getWorkout()).isNotNull();
        }
    }

    @Test
    @DisplayName("Khong co template phu hop -> khong tao lich")
    void noTemplateNoSchedule() {
        givenProfile("Advanced", "HEALTH", 3);
        when(templates.findAll()).thenReturn(List.of(
                template("T-BEG-3", "Beginner", "HEALTH", 3)));

        assertThat(service.buildFromProfile(EMAIL)).isFalse();
        verify(schedules, never()).save(any());
    }

    @Test
    @DisplayName("Ngay da co buoi tap -> giu nguyen, khong ghi de")
    void keepsExistingEntry() {
        givenProfile("Beginner", "HEALTH", 3);
        DailyPlanTemplate template = template("T-BEG-3", "Beginner", "HEALTH", 3);
        template.setDays(List.of(day(1, "W1"), day(2, "W2"), day(3, "W3")));
        when(templates.findAll()).thenReturn(List.of(template));

        LocalDate monday = LocalDate.now().with(DayOfWeek.MONDAY);
        MemberSchedule existing = new MemberSchedule();
        existing.setId(5L);
        existing.setPlanMonth(monday.withDayOfMonth(1));
        MemberScheduleEntry entry = new MemberScheduleEntry();
        entry.setScheduleDate(monday);
        entry.setWorkout(workout("OLD"));
        existing.setEntries(new ArrayList<>(List.of(entry)));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.of(existing));

        assertThat(service.buildFromProfile(EMAIL)).isTrue();

        // Ngay da co buoi tap -> khong them buoi tap moi cho ngay do.
        long mondayCount = existing.getEntries().stream()
                .filter(item -> item.getScheduleDate().equals(monday))
                .count();
        assertThat(mondayCount).isEqualTo(1);
        assertThat(existing.getEntries().get(0).getWorkout().getCode()).isEqualTo("OLD");
    }

    // ---- helpers ----

    private MemberProfile currentProfile;

    @Test
    @DisplayName("buildForNextWeek: khong bao gio gan buoi tap vao tuan chua toi")
    void nextWeekBuildStaysInTheWeekThatJustStarted() {
        givenProfile("Beginner", "HEALTH", 3);
        DailyPlanTemplate template = template("T-BEG-3", "Beginner", "HEALTH", 3);
        template.setDays(List.of(day(1, "W1"), day(2, "W2"), day(3, "W3")));
        when(templates.findAll()).thenReturn(List.of(template));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.empty());
        when(schedules.findByUserIdOrderByPlanMonthDesc(anyLong())).thenReturn(List.of());

        LocalDate today = MONDAY;
        // Job chay thu 2 -> tuan can dung la tuan chua HOM NAY, khong phai tuan sau.
        LocalDate expectedStart = WeeklyRhythm.isMonday(today)
                ? WeeklyRhythm.weekStart(today)
                : WeeklyRhythm.nextMonday(today);
        LocalDate expectedEnd = expectedStart.plusDays(6);

        assertThat(service.buildForNextWeek(currentProfile)).isTrue();

        ArgumentCaptor<MemberSchedule> captor = ArgumentCaptor.forClass(MemberSchedule.class);
        verify(schedules, org.mockito.Mockito.atLeastOnce()).save(captor.capture());
        List<MemberScheduleEntry> entries = captor.getValue().getEntries();
        assertThat(entries).isNotEmpty();
        for (MemberScheduleEntry entry : entries) {
            assertThat(entry.getScheduleDate()).isBetween(expectedStart, expectedEnd);
        }
    }

    @Test
    @DisplayName("buildForNextWeek: don buoi SYSTEM chua tap bi gan sai vao tuan chua toi")
    void nextWeekBuildRemovesFutureSystemEntries() {
        givenProfile("Beginner", "HEALTH", 3);
        DailyPlanTemplate template = template("T-BEG-3", "Beginner", "HEALTH", 3);
        template.setDays(List.of(day(1, "W1"), day(2, "W2"), day(3, "W3")));
        when(templates.findAll()).thenReturn(List.of(template));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.empty());

        LocalDate today = MONDAY;
        LocalDate weekStart = WeeklyRhythm.isMonday(today)
                ? WeeklyRhythm.weekStart(today)
                : WeeklyRhythm.nextMonday(today);
        // Lần chạy lỗi trước đã gắn buổi vào tuần SAU.
        LocalDate staleDate = weekStart.plusWeeks(1);
        MemberSchedule stale = new MemberSchedule();
        stale.setId(9L);
        stale.setPlanMonth(staleDate.withDayOfMonth(1));
        MemberScheduleEntry staleEntry = new MemberScheduleEntry();
        staleEntry.setScheduleDate(staleDate);
        staleEntry.setWorkout(workout("STALE"));
        staleEntry.setSource("SYSTEM");
        staleEntry.setStatus("PENDING");
        stale.setEntries(new ArrayList<>(List.of(staleEntry)));
        when(schedules.findByUserIdOrderByPlanMonthDesc(anyLong())).thenReturn(List.of(stale));

        assertThat(service.buildForNextWeek(currentProfile)).isTrue();

        assertThat(stale.getEntries()).isEmpty();
    }

    @Test
    @DisplayName(" buildFromProfile(true): purges future pending system entries for EVERY profile criteria change")
    void rebuildOnProfileChangePurgesStaleFutureSystemWorkouts() {
        givenProfile("Intermediate", "HEALTH", 3);
        currentProfile.setMinutesPerSession(30);
        currentProfile.setAvailableEquipment("[\"BODYWEIGHT_ONLY\", \"RINGS\"]");
        DailyPlanTemplate template = template("T-INT-H-30", "Intermediate", "HEALTH", 3);
        template.setEstimatedMinutesPerSession(30);
        template.setDays(List.of(day(1, "W-INT"), day(2, "W-INT"), day(3, "W-INT")));
        when(templates.findAll()).thenReturn(List.of(template));

        LocalDate staleDate = MONDAY.plusDays(1);
        MemberSchedule schedule = new MemberSchedule();
        schedule.setId(11L);
        schedule.setPlanMonth(staleDate.withDayOfMonth(1));
        MemberScheduleEntry staleSystem = new MemberScheduleEntry();
        staleSystem.setScheduleDate(staleDate);
        staleSystem.setWorkout(workout("STALE-BAND"));
        staleSystem.setSource("SYSTEM");
        staleSystem.setStatus("PENDING");
        MemberScheduleEntry staleOptional = new MemberScheduleEntry();
        staleOptional.setScheduleDate(staleDate);
        staleOptional.setWorkout(workout("STALE-OPTIONAL"));
        staleOptional.setSource("SYSTEM_OPTIONAL");
        staleOptional.setStatus("PENDING");
        MemberScheduleEntry manual = new MemberScheduleEntry();
        manual.setScheduleDate(staleDate);
        manual.setWorkout(workout("MANUAL-KEEP"));
        manual.setSource("MANUAL");
        manual.setStatus("PENDING");
        MemberScheduleEntry completed = new MemberScheduleEntry();
        completed.setScheduleDate(MONDAY);
        completed.setWorkout(workout("DONE-KEEP"));
        completed.setSource("SYSTEM");
        completed.setStatus("COMPLETED");
        schedule.setEntries(new ArrayList<>(List.of(staleSystem, staleOptional, manual, completed)));
        when(schedules.findByUserIdOrderByPlanMonthDesc(anyLong())).thenReturn(List.of(schedule));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.of(schedule));

        assertThat(service.buildFromProfile("member@example.com", true)).isTrue();

        assertThat(schedule.getEntries())
                .extracting(MemberScheduleEntry::getWorkout)
                .extracting(WorkoutEntry::getCode)
                .as("Stale SYSTEM/SYSTEM_OPTIONAL purged; MANUAL and COMPLETED preserved; compliant W-INT scheduled")
                .contains("MANUAL-KEEP", "DONE-KEEP", "W-INT")
                .doesNotContain("STALE-BAND", "STALE-OPTIONAL");
    }
    @Test
    @DisplayName("buildForNextWeek: buoi MANUAL o tuan sau duoc giu nguyen")
    void nextWeekBuildKeepsManualEntries() {
        givenProfile("Beginner", "HEALTH", 3);
        DailyPlanTemplate template = template("T-BEG-3", "Beginner", "HEALTH", 3);
        template.setDays(List.of(day(1, "W1"), day(2, "W2"), day(3, "W3")));
        when(templates.findAll()).thenReturn(List.of(template));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.empty());

        LocalDate today = MONDAY;
        LocalDate weekStart = WeeklyRhythm.isMonday(today)
                ? WeeklyRhythm.weekStart(today)
                : WeeklyRhythm.nextMonday(today);
        MemberSchedule schedule = new MemberSchedule();
        schedule.setId(9L);
        schedule.setPlanMonth(weekStart.plusWeeks(1).withDayOfMonth(1));
        MemberScheduleEntry manual = new MemberScheduleEntry();
        manual.setScheduleDate(weekStart.plusWeeks(1));
        manual.setWorkout(workout("MANUAL"));
        manual.setSource("MANUAL");
        schedule.setEntries(new ArrayList<>(List.of(manual)));
        when(schedules.findByUserIdOrderByPlanMonthDesc(anyLong())).thenReturn(List.of(schedule));

        assertThat(service.buildForNextWeek(currentProfile)).isTrue();

        assertThat(schedule.getEntries()).hasSize(1);
        assertThat(schedule.getEntries().get(0).getWorkout().getCode()).isEqualTo("MANUAL");
    }
    private void givenProfile(String levelName, String goal, int daysPerWeek) {
        currentProfile = new MemberProfile();
        currentProfile.setId(11L);
        currentProfile.setGoals(goal);
        currentProfile.setDaysPerWeek(daysPerWeek);
        // Hồ sơ thật luôn thuộc một user (dùng khi dọn buổi của tuần chưa tới).
        User profileUser = new User();
        profileUser.setId(7L);
        profileUser.setEmail(EMAIL);
        currentProfile.setUser(profileUser);
        if (levelName != null) {
            FitnessLevel level = new FitnessLevel();
            level.setId(1L);
            level.setName(levelName);
            currentProfile.setFitnessLevel(level);
        }
        when(profiles.findByUser_Id(7L)).thenReturn(Optional.of(currentProfile));
    }

    private static DailyPlanTemplate template(String code, String level, String goal, int days) {
        DailyPlanTemplate template = new DailyPlanTemplate();
        template.setCode(code);
        template.setName(code);
        template.setLevel(level);
        template.setGoal(goal);
        template.setDaysPerWeek(days);
        template.setActive(true);
        template.setDays(List.of());
        return template;
    }

    private static DailyPlanDay day(int number, String workoutCode) {
        DailyPlanDay day = new DailyPlanDay();
        day.setDayNumber(number);
        day.setWorkout(workout(workoutCode));
        return day;
    }

    private static WorkoutEntry workout(String code) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setCode(code);
        workout.setName(code);
        return workout;
    }

    /** Compliance service giả lập: luôn coi workout/bài là hợp lệ để test các nhánh nghiệp vụ khác. */
    private static DailyPlanComplianceService lenientCompliance() {
        return new DailyPlanComplianceService(
                org.mockito.Mockito.mock(EquipmentAdapterService.class),
                org.mockito.Mockito.mock(WorkoutVariantResolver.class),
                org.mockito.Mockito.mock(com.calishealth.repository.ExerciseRepository.class)) {
            @Override public java.util.List<String> allowedEquipment(java.util.Collection<String> owned) {
                return java.util.List.of("BODYWEIGHT_ONLY");
            }
            @Override public boolean isAllowed(String ex, java.util.Collection<String> owned) { return true; }
            @Override public boolean exerciseAllowed(com.calishealth.models.Exercise ex, java.util.Collection<String> owned) { return true; }
            @Override public boolean allExercisesAllowed(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned) { return true; }
            @Override public boolean isSystemCompliant(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned, Long id) { return true; }
            @Override public com.calishealth.dtos.EquipmentDtos.AdaptationResult adaptStrict(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned, Long id) {
                return com.calishealth.dtos.EquipmentDtos.AdaptationResult.empty();
            }
            @Override public com.calishealth.models.WorkoutEntry resolveCompliantWorkout(
                    com.calishealth.models.WorkoutEntry base, com.calishealth.models.WorkoutEntry variant,
                    java.util.Collection<String> owned, Long id) { return variant != null ? variant : base; }
            @Override public java.util.Map<String, com.calishealth.models.WorkoutEntry> resolveCompliantVariants(
                    java.util.Collection<com.calishealth.models.WorkoutEntry> bases,
                    com.calishealth.models.DailyPlanTemplate template,
                    java.util.Collection<String> owned, Long id) {
                java.util.Map<String, com.calishealth.models.WorkoutEntry> map = new java.util.LinkedHashMap<>();
                if (bases != null) for (com.calishealth.models.WorkoutEntry b : bases) if (b != null && b.getCode() != null) map.put(b.getCode(), b);
                return map;
            }
        };
    }
}
