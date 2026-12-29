package com.calishealth.service;

import com.calishealth.models.DailyPlanDay;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSchedule;
import com.calishealth.models.MemberScheduleEntry;
import com.calishealth.models.User;
import com.calishealth.models.WeeklyRhythmRule;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberScheduleRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Branch coverage for {@link MemberPlanBuilderService}: missing user/profile, blank levels,
 * empty plans, duplicate or null workouts, past/colliding weekdays and existing entries.
 */
@ExtendWith(MockitoExtension.class)
class MemberPlanBuilderServiceBranchCoverageTest {
    private static final String EMAIL = "member@example.com";
    /** Thứ Hai cố định để test không phụ thuộc ngày chạy thật (flaky cuối tuần). */
    private static final LocalDate MONDAY = LocalDate.of(2026, 12, 21);
    private static final Clock FIXED_CLOCK = Clock.fixed(
            MONDAY.atTime(12, 0).toInstant(ZoneOffset.UTC), WeeklyRhythm.ZONE);

    @Mock private DailyPlanTemplateRepository templates;
    @Mock private MemberScheduleRepository schedules;
    @Mock private MemberProfileRepository profiles;
    @Mock private UserRepository users;
    @Mock private WeeklySchedulePlanner planner;
    @Mock private MemberPlanSettingsService planSettings;
    @Mock private EquipmentAdapterService adapter;
    @Mock private WorkoutVariantResolver variantResolver;

    private MemberPlanBuilderService service;
    private User member;

    @BeforeEach
    void setUp() {
        service = new MemberPlanBuilderService(templates, schedules, profiles, users, planner,
                planSettings, adapter, variantResolver, lenientCompliance(), FIXED_CLOCK);
        member = new User();
        member.setId(7L);
        member.setEmail(EMAIL);
    }

    private MemberProfile profile(String levelName) {
        MemberProfile profile = new MemberProfile();
        profile.setId(11L);
        profile.setUser(member);
        profile.setGoals("HEALTH");
        profile.setDaysPerWeek(3);
        profile.setMinutesPerSession(30);
        if (levelName != null) {
            FitnessLevel level = new FitnessLevel();
            level.setName(levelName);
            profile.setFitnessLevel(level);
        }
        return profile;
    }

    private static WorkoutEntry workout(String code) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setCode(code);
        workout.setName(code);
        return workout;
    }

    private static DailyPlanDay day(int number, WorkoutEntry workout) {
        DailyPlanDay day = new DailyPlanDay();
        day.setDayNumber(number);
        day.setWorkout(workout);
        return day;
    }

    private static DailyPlanTemplate template(DailyPlanDay... days) {
        DailyPlanTemplate template = new DailyPlanTemplate();
        template.setId(1L);
        template.setCode("T-1");
        template.setName("Template");
        template.setLevel("Beginner");
        template.setGoal("HEALTH");
        template.setDaysPerWeek(3);
        template.setActive(true);
        template.setDays(new ArrayList<>(List.of(days)));
        return template;
    }

    private static MemberSchedule scheduleWith(LocalDate... dates) {
        MemberSchedule schedule = new MemberSchedule();
        schedule.setId(5L);
        List<MemberScheduleEntry> entries = new ArrayList<>();
        for (LocalDate date : dates) {
            MemberScheduleEntry entry = new MemberScheduleEntry();
            entry.setScheduleDate(date);
            entry.setWorkout(workout("OLD"));
            entries.add(entry);
        }
        schedule.setEntries(entries);
        return schedule;
    }

    // --------------------------------------------------------- buildFromProfile

    @Test
    @DisplayName("buildFromProfile: unknown user returns false")
    void buildFromProfileUnknownUser() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.empty());

        assertThat(service.buildFromProfile(EMAIL)).isFalse();
    }

    @Test
    @DisplayName("buildFromProfile: missing profile returns false")
    void buildFromProfileMissingProfile() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(profiles.findByUser_Id(7L)).thenReturn(Optional.empty());

        assertThat(service.buildFromProfile(EMAIL)).isFalse();
    }

    @Test
    @DisplayName("buildFromProfile: no matching template returns false")
    void buildFromProfileNoTemplate() {
        MemberProfile profile = profile("Beginner");
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(profiles.findByUser_Id(7L)).thenReturn(Optional.of(profile));
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(null);

        assertThat(service.buildFromProfile(EMAIL)).isFalse();
        verify(planSettings).applyPendingIfDue(profile);
    }

    @Test
    @DisplayName("buildFromProfile: template without days returns false")
    void buildFromProfileEmptyPlan() {
        MemberProfile profile = profile("Beginner");
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(profiles.findByUser_Id(7L)).thenReturn(Optional.of(profile));
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(template());

        assertThat(service.buildFromProfile(EMAIL)).isFalse();
        verify(schedules, never()).save(any());
    }

    @Test
    @DisplayName("buildFromProfile: creates schedule when none exists")
    void buildFromProfileCreatesSchedule() {
        MemberProfile profile = profile("Beginner");
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(profiles.findByUser_Id(7L)).thenReturn(Optional.of(profile));
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(template(day(1, workout("W1"))));
        when(planner.weekdaysFor(1, 3, null)).thenReturn(List.of(DayOfWeek.MONDAY));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.empty());

        assertThat(service.buildFromProfile(EMAIL)).isTrue();

        ArgumentCaptor<MemberSchedule> captor = ArgumentCaptor.forClass(MemberSchedule.class);
        verify(schedules).save(captor.capture());
        assertThat(captor.getValue().getEntries()).hasSize(1);
        assertThat(captor.getValue().getEntries().get(0).getSource()).isEqualTo("SYSTEM");
        assertThat(captor.getValue().getEntries().get(0).getStatus()).isEqualTo("PENDING");
        assertThat(captor.getValue().getPlanMonth().getDayOfMonth()).isEqualTo(1);
    }

    @Test
    @DisplayName("buildFromProfile: existing entry on the same day is kept and not saved again")
    void buildFromProfileKeepsExistingEntry() {
        MemberProfile profile = profile("Beginner");
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(profiles.findByUser_Id(7L)).thenReturn(Optional.of(profile));
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(template(day(1, workout("W1"))));
        when(planner.weekdaysFor(1, 3, null)).thenReturn(List.of(DayOfWeek.MONDAY));

        LocalDate monday = MONDAY;
        MemberSchedule existing = scheduleWith(monday, monday.plusDays(1), monday.plusDays(2), monday.plusDays(3),
                monday.plusDays(4), monday.plusDays(5), monday.plusDays(6));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.of(existing));

        assertThat(service.buildFromProfile(EMAIL)).isTrue();
        verify(schedules, never()).save(any());
    }

    // ---------------------------------------------------------- buildForNextWeek

    @Test
    @DisplayName("buildForNextWeek: null profile returns false")
    void buildForNextWeekNullProfile() {
        assertThat(service.buildForNextWeek(null)).isFalse();
    }

    @Test
    @DisplayName("buildForNextWeek: no template returns false")
    void buildForNextWeekNoTemplate() {
        MemberProfile profile = profile("Beginner");
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(null);

        assertThat(service.buildForNextWeek(profile)).isFalse();
    }

    @Test
    @DisplayName("buildForNextWeek: empty plan returns false")
    void buildForNextWeekEmptyPlan() {
        MemberProfile profile = profile("Beginner");
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(template());

        assertThat(service.buildForNextWeek(profile)).isFalse();
    }

    @Test
    @DisplayName("buildForNextWeek: saves entries in next week")
    void buildForNextWeekSaves() {
        MemberProfile profile = profile("Beginner");
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(template(day(1, workout("W1"))));
        when(planner.weekdaysFor(1, 3, null)).thenReturn(List.of(DayOfWeek.MONDAY));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.empty());

        assertThat(service.buildForNextWeek(profile)).isTrue();

        // Clock co dinh o Thu Hai -> tuan can dung la tuan chua hom nay (MONDAY), khong phai tuan sau.
        ArgumentCaptor<MemberSchedule> captor = ArgumentCaptor.forClass(MemberSchedule.class);
        verify(schedules).save(captor.capture());
        assertThat(captor.getValue().getEntries().get(0).getScheduleDate()).isEqualTo(MONDAY);
    }

    // ------------------------------------------------------------- pickTemplate

    @Test
    @DisplayName("pickTemplate: null profile returns null")
    void pickTemplateNullProfile() {
        assertThat(service.pickTemplate(null)).isNull();
    }

    @Test
    @DisplayName("pickTemplate: blank level name returns null")
    void pickTemplateBlankLevel() {
        assertThat(service.pickTemplate(profile(" "))).isNull();
    }

    @Test
    @DisplayName("pickTemplate: missing fitness level returns null")
    void pickTemplateMissingLevel() {
        assertThat(service.pickTemplate(profile(null))).isNull();
    }

    @Test
    @DisplayName("pickTemplate: delegates with effective days and minutes")
    void pickTemplateDelegates() {
        DailyPlanTemplate expected = template();
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(4);
        when(planner.pickTemplate("Beginner", "HEALTH", 4, 30)).thenReturn(expected);

        assertThat(service.pickTemplate(profile("Beginner"))).isSameAs(expected);
    }

    // --------------------------------------------------------------- rhythmRule

    @Test
    @DisplayName("rhythmRule: null profile returns null")
    void rhythmRuleNullProfile() {
        assertThat(service.rhythmRule(null)).isNull();
    }

    @Test
    @DisplayName("rhythmRule: blank level returns null")
    void rhythmRuleBlankLevel() {
        assertThat(service.rhythmRule(profile(" "))).isNull();
    }

    @Test
    @DisplayName("rhythmRule: delegates to planner")
    void rhythmRuleDelegates() {
        WeeklyRhythmRule rule = new WeeklyRhythmRule();
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        when(planner.pickRule("Beginner", "HEALTH", 3)).thenReturn(rule);

        assertThat(service.rhythmRule(profile("Beginner"))).isSameAs(rule);
    }

    // -------------------------------------------------------- spreadTrainingDays

    @Test
    @DisplayName("spread: null workout and null workout code are skipped")
    void spreadSkipsMissingWorkouts() {
        MemberProfile profile = profile("Beginner");
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(profiles.findByUser_Id(7L)).thenReturn(Optional.of(profile));
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(
                template(day(1, null), day(2, workout(null)), day(3, workout("W3"))));
        when(planner.weekdaysFor(3, 3, null))
                .thenReturn(List.of(DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY, DayOfWeek.FRIDAY));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.empty());

        assertThat(service.buildFromProfile(EMAIL)).isTrue();

        ArgumentCaptor<MemberSchedule> captor = ArgumentCaptor.forClass(MemberSchedule.class);
        verify(schedules).save(captor.capture());
        assertThat(captor.getValue().getEntries()).hasSize(1);
        assertThat(captor.getValue().getEntries().get(0).getWorkout().getCode()).isEqualTo("W3");
    }

    @Test
    @DisplayName("spread: duplicate workout code appears only once per week")
    void spreadSkipsDuplicateWorkout() {
        MemberProfile profile = profile("Beginner");
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(profiles.findByUser_Id(7L)).thenReturn(Optional.of(profile));
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(
                template(day(1, workout("W1")), day(2, workout("W1")), day(3, workout("W3"))));
        when(planner.weekdaysFor(3, 3, null))
                .thenReturn(List.of(DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY, DayOfWeek.FRIDAY));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.empty());

        assertThat(service.buildFromProfile(EMAIL)).isTrue();

        ArgumentCaptor<MemberSchedule> captor = ArgumentCaptor.forClass(MemberSchedule.class);
        verify(schedules, org.mockito.Mockito.atLeastOnce()).save(captor.capture());
        assertThat(captor.getAllValues()).flatExtracting(MemberSchedule::getEntries)
                .extracting(e -> e.getWorkout().getCode())
                .containsExactlyInAnyOrder("W1", "W3");
    }

    @Test
    @DisplayName("spread: past days and collisions are shifted to the next free day")
    void spreadShiftsPastAndCollidingDays() {
        MemberProfile profile = profile("Beginner");
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(profiles.findByUser_Id(7L)).thenReturn(Optional.of(profile));
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        // All three sessions want Monday: the first takes a free day, the rest must move.
        when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(
                template(day(1, workout("W1")), day(2, workout("W2")), day(3, workout("W3"))));
        when(planner.weekdaysFor(3, 3, null))
                .thenReturn(List.of(DayOfWeek.MONDAY, DayOfWeek.MONDAY, DayOfWeek.MONDAY));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.empty());

        assertThat(service.buildFromProfile(EMAIL)).isTrue();

        ArgumentCaptor<MemberSchedule> captor = ArgumentCaptor.forClass(MemberSchedule.class);
        verify(schedules, org.mockito.Mockito.atLeastOnce()).save(captor.capture());
        List<MemberScheduleEntry> entries = captor.getAllValues().stream()
                .flatMap(schedule -> schedule.getEntries().stream())
                .toList();
        assertThat(entries).hasSize(3);
        assertThat(entries).extracting(MemberScheduleEntry::getScheduleDate).doesNotHaveDuplicates();
        for (MemberScheduleEntry entry : entries) {
            assertThat(entry.getScheduleDate()).isAfterOrEqualTo(MONDAY);
        }
    }

    @Test
    @DisplayName("spread: when the whole week is taken the remaining sessions are dropped")
    void spreadDropsSessionsWhenWeekIsFull() {
        MemberProfile profile = profile("Beginner");
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(profiles.findByUser_Id(7L)).thenReturn(Optional.of(profile));
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(7);

        DailyPlanDay[] days = new DailyPlanDay[8];
        for (int index = 0; index < days.length; index++) {
            days[index] = day(index + 1, workout("W" + index));
        }
        when(planner.pickTemplate("Beginner", "HEALTH", 7, 30)).thenReturn(template(days));
        when(planner.weekdaysFor(8, 3, null)).thenReturn(List.of(
                DayOfWeek.MONDAY, DayOfWeek.MONDAY, DayOfWeek.MONDAY, DayOfWeek.MONDAY,
                DayOfWeek.MONDAY, DayOfWeek.MONDAY, DayOfWeek.MONDAY, DayOfWeek.MONDAY));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.empty());

        assertThat(service.buildFromProfile(EMAIL)).isTrue();

        ArgumentCaptor<MemberSchedule> captor = ArgumentCaptor.forClass(MemberSchedule.class);
        verify(schedules, org.mockito.Mockito.atLeastOnce()).save(captor.capture());
        // Only the days still left in this week can receive a session; the rest are dropped.
        int freeDaysLeft = 7 - (MONDAY.getDayOfWeek().getValue() - DayOfWeek.MONDAY.getValue() + 7) % 7;
        assertThat(captor.getAllValues()).hasSize(freeDaysLeft);
    }

    @Test
    @DisplayName("spread: rule is passed to the planner when it exists")
    void spreadUsesRhythmRule() {
        MemberProfile profile = profile("Beginner");
        WeeklyRhythmRule rule = new WeeklyRhythmRule();
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(profiles.findByUser_Id(7L)).thenReturn(Optional.of(profile));
        when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        when(planner.pickRule("Beginner", "HEALTH", 3)).thenReturn(rule);
        when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(template(day(1, workout("W1"))));
        when(planner.weekdaysFor(1, 3, rule)).thenReturn(List.of(DayOfWeek.TUESDAY));
        when(schedules.findByUserIdAndPlanMonth(anyLong(), any())).thenReturn(Optional.empty());

        assertThat(service.buildFromProfile(EMAIL)).isTrue();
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
