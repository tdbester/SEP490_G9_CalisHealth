package com.calishealth.service;

import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.models.DailyPlanDay;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSchedule;
import com.calishealth.models.MemberScheduleEntry;
import com.calishealth.models.User;
import com.calishealth.models.WeeklyRhythmRule;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberScheduleRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Coverage boost for equipment purge, Monday build and superseded-entry branches of MemberPlanBuilderService. */
@ExtendWith(MockitoExtension.class)
class MemberPlanBuilderServiceCoverageBoostTest {
    private static final String EMAIL = "boost.member@example.test";
    /** Wednesday fixed date; Monday is used in a separate test for the next-week branch. */
    private static final LocalDate WEDNESDAY = LocalDate.of(2026, 12, 23);
    private static final LocalDate MONDAY = LocalDate.of(2026, 12, 21);
    private static final Clock WED_CLOCK = Clock.fixed(
            WEDNESDAY.atTime(9, 0).toInstant(ZoneOffset.UTC), WeeklyRhythm.ZONE);
    private static final Clock MON_CLOCK = Clock.fixed(
            MONDAY.atTime(9, 0).toInstant(ZoneOffset.UTC), WeeklyRhythm.ZONE);

    @Mock private DailyPlanTemplateRepository templates;
    @Mock private MemberScheduleRepository schedules;
    @Mock private MemberProfileRepository profiles;
    @Mock private UserRepository users;
    @Mock private WeeklySchedulePlanner planner;
    @Mock private MemberPlanSettingsService planSettings;
    @Mock private EquipmentAdapterService equipmentAdapter;
    @Mock private WorkoutVariantResolver variantResolver;

    private MemberPlanBuilderService service;
    private User member;
    private MemberProfile profile;

    @BeforeEach
    void setUp() {
        service = new MemberPlanBuilderService(templates, schedules, profiles, users, planner,
                planSettings, equipmentAdapter, variantResolver, lenientCompliance(), WED_CLOCK);
        member = new User();
        member.setId(7L);
        member.setEmail(EMAIL);
        profile = new MemberProfile();
        profile.setId(11L);
        profile.setUser(member);
        profile.setGoals("HEALTH");
        profile.setDaysPerWeek(3);
        profile.setMinutesPerSession(30);
        FitnessLevel level = new FitnessLevel();
        level.setName("Beginner");
        profile.setFitnessLevel(level);
    }

    private static WorkoutEntry workout(String code) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setCode(code);
        workout.setName(code);
        WorkoutExerciseItem item = new WorkoutExerciseItem();
        item.setSets(3);
        item.setReps(10);
        workout.setExercises(new ArrayList<>(List.of(item)));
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
        template.setLevel("Beginner");
        template.setGoal("HEALTH");
        template.setDaysPerWeek(days.length);
        template.setDays(new ArrayList<>(List.of(days)));
        return template;
    }

    private static MemberScheduleEntry entry(LocalDate date, String code, String source, String status) {
        MemberScheduleEntry entry = new MemberScheduleEntry();
        entry.setScheduleDate(date);
        entry.setWorkout(code == null ? null : workout(code));
        entry.setSource(source);
        entry.setStatus(status);
        return entry;
    }

    private void stubCommon(DailyPlanTemplate template) {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        lenient().when(profiles.findByUser_Id(7L)).thenReturn(Optional.of(profile));
        lenient().when(planSettings.effectiveDaysPerWeek(11L)).thenReturn(3);
        lenient().when(planner.pickTemplate("Beginner", "HEALTH", 3, 30)).thenReturn(template);
        lenient().when(variantResolver.resolveAll(anyList(), any(), anyList())).thenReturn(Map.of());
        lenient().when(equipmentAdapter.adapt(any(), anyList(), anyLong(), eq(true)))
                .thenReturn(new AdaptationResult(Map.of(), Map.of(), Set.of()));
    }

    private void stubSchedule(MemberSchedule schedule, LocalDate month) {
        when(schedules.findByUserIdAndPlanMonth(eq(7L), eq(month))).thenReturn(Optional.of(schedule));
    }

    @Test
    @DisplayName("buildFromProfile(equipmentChanged): purges pending system entries before rebuilding")
    void equipmentChangePurgesPendingSystemEntries() {
        DailyPlanTemplate template = template(day(1, workout("NEW")));
        stubCommon(template);
        when(planner.weekdaysFor(anyInt(), anyInt(), any())).thenReturn(List.of(DayOfWeek.WEDNESDAY));
        MemberSchedule schedule = new MemberSchedule();
        schedule.setEntries(new ArrayList<>(List.of(
                entry(WEDNESDAY, "OLD_SYSTEM", "SYSTEM", "PENDING"),
                entry(WEDNESDAY, "OLD_OPTIONAL", "SYSTEM_OPTIONAL", "PENDING"),
                entry(WEDNESDAY, "DONE", "SYSTEM", "COMPLETED"),
                entry(WEDNESDAY, "MAN", "MANUAL", "PENDING"),
                entry(LocalDate.of(2026, 12, 22), "PAST", "SYSTEM", "PENDING"))));
        when(schedules.findByUserIdOrderByPlanMonthDesc(7L)).thenReturn(List.of(schedule));
        stubSchedule(schedule, WEDNESDAY.withDayOfMonth(1));

        boolean built = service.buildFromProfile(EMAIL, true);

        assertThat(built).isTrue();
        assertThat(schedule.getEntries()).extracting(e -> e.getWorkout() == null ? null : e.getWorkout().getCode())
                .contains("DONE", "MAN", "PAST")
                .doesNotContain("OLD_SYSTEM", "OLD_OPTIONAL");
        verify(schedules, atLeastOnce()).save(schedule);
    }

    @Test
    @DisplayName("buildForNextWeek on Monday uses current week and removes wrongly scheduled future entries")
    void buildForNextWeekOnMondayUsesCurrentWeek() {
        MemberPlanBuilderService mondayService = new MemberPlanBuilderService(templates, schedules,
                profiles, users, planner, planSettings, equipmentAdapter, variantResolver, lenientCompliance(), MON_CLOCK);
        DailyPlanTemplate template = template(day(1, workout("MONDAY_WORKOUT")));
        stubCommon(template);
        when(planner.weekdaysFor(anyInt(), anyInt(), any())).thenReturn(List.of(DayOfWeek.MONDAY));
        MemberSchedule schedule = new MemberSchedule();
        schedule.setEntries(new ArrayList<>(List.of(
                entry(LocalDate.of(2026, 12, 28), "FUTURE", "SYSTEM", "PENDING"))));
        when(schedules.findByUserIdOrderByPlanMonthDesc(7L)).thenReturn(List.of(schedule));
        stubSchedule(schedule, MONDAY.withDayOfMonth(1));

        boolean built = mondayService.buildForNextWeek(profile);

        assertThat(built).isTrue();
        assertThat(schedule.getEntries()).extracting(e -> e.getWorkout().getCode())
                .contains("MONDAY_WORKOUT").doesNotContain("FUTURE");
        assertThat(schedule.getEntries()).filteredOn(e -> "MONDAY_WORKOUT".equals(e.getWorkout().getCode()))
                .singleElement().satisfies(e -> {
                    assertThat(e.getScheduleDate()).isEqualTo(MONDAY);
                    assertThat(e.getSource()).isEqualTo("SYSTEM");
                });
    }

    @Test
    @DisplayName("applyToSchedule: superseded SYSTEM workout becomes SYSTEM_OPTIONAL and new one is added")
    void supersededSystemWorkoutIsKeptAsOptional() {
        DailyPlanTemplate template = template(day(1, workout("REPLACEMENT")));
        stubCommon(template);
        when(planner.weekdaysFor(anyInt(), anyInt(), any())).thenReturn(List.of(DayOfWeek.WEDNESDAY));
        MemberSchedule schedule = new MemberSchedule();
        schedule.setEntries(new ArrayList<>(List.of(
                entry(WEDNESDAY, "SUPERSEDED", "SYSTEM", "PENDING"))));
        stubSchedule(schedule, WEDNESDAY.withDayOfMonth(1));

        assertThat(service.buildFromProfile(EMAIL, false)).isTrue();
        assertThat(schedule.getEntries()).extracting(e -> e.getWorkout().getCode())
                .containsExactly("SUPERSEDED", "REPLACEMENT");
        assertThat(schedule.getEntries()).filteredOn(e -> "SUPERSEDED".equals(e.getWorkout().getCode()))
                .singleElement().satisfies(e -> assertThat(e.getSource()).isEqualTo("SYSTEM_OPTIONAL"));
    }

    @Test
    @DisplayName("spreadTrainingDays: skips null base, null variant, unusable equipment and duplicate codes")
    void spreadTrainingDaysSkipsInvalidCandidates() {
        WorkoutEntry unusable = workout("UNUSABLE");
        DailyPlanTemplate template = template(
                day(1, null),
                day(2, workout("DUP")),
                day(3, unusable),
                day(4, workout("DUP")));
        stubCommon(template);
        when(planner.weekdaysFor(anyInt(), anyInt(), any())).thenReturn(
                List.of(DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY, DayOfWeek.SATURDAY));
        Map<String, WorkoutEntry> variants = new java.util.HashMap<>();
        variants.put("DUP", workout("DUP"));
        variants.put("UNUSABLE", null);
        lenient().when(variantResolver.resolveAll(anyList(), any(), anyList())).thenReturn(variants);
        lenient().when(equipmentAdapter.adapt(eq(unusable), anyList(), anyLong(), eq(true)))
                .thenReturn(new AdaptationResult(Map.of(), Map.of(), Set.of("DUMBBELLS")));
        MemberSchedule schedule = new MemberSchedule();
        stubSchedule(schedule, WEDNESDAY.withDayOfMonth(1));

        assertThat(service.buildFromProfile(EMAIL, false)).isTrue();
        assertThat(schedule.getEntries()).extracting(e -> e.getWorkout().getCode()).containsExactly("DUP");
        assertThat(schedule.getEntries().get(0).getScheduleDate()).isEqualTo(WEDNESDAY.plusDays(1));
    }

    /** Compliance service giả lập theo adapter/variantResolver đã inject vào test này. */
    private DailyPlanComplianceService lenientCompliance() {
        return new DailyPlanComplianceService(
                equipmentAdapter,
                variantResolver,
                org.mockito.Mockito.mock(com.calishealth.repository.ExerciseRepository.class)) {
            @Override public java.util.List<String> allowedEquipment(java.util.Collection<String> owned) {
                return java.util.List.of("BODYWEIGHT_ONLY");
            }
            @Override public boolean isAllowed(String ex, java.util.Collection<String> owned) { return true; }
            @Override public boolean exerciseAllowed(com.calishealth.models.Exercise ex, java.util.Collection<String> owned) { return true; }
            @Override public boolean allExercisesAllowed(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned) { return true; }
            @Override public boolean isSystemCompliant(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned, Long id) {
                if (w == null) return false;
                com.calishealth.dtos.EquipmentDtos.AdaptationResult r = adaptStrict(w, owned, id);
                if (r == null) return false;
                return r.dropped().isEmpty() && r.details().values().stream().noneMatch(d -> d.equipmentMissing());
            }
            @Override public com.calishealth.dtos.EquipmentDtos.AdaptationResult adaptStrict(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned, Long id) {
                return equipmentAdapter.adapt(w, allowedEquipment(owned), id, true);
            }
            @Override public com.calishealth.models.WorkoutEntry resolveCompliantWorkout(
                    com.calishealth.models.WorkoutEntry base, com.calishealth.models.WorkoutEntry variant,
                    java.util.Collection<String> owned, Long id) {
                boolean baseOk = base != null && isSystemCompliant(base, owned, id);
                boolean variantOk = variant != null && isSystemCompliant(variant, owned, id);
                return variantOk ? variant : (baseOk ? base : null);
            }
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
