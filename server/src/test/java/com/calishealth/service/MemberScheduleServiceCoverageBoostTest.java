package com.calishealth.service;

import com.calishealth.dtos.EquipmentDtos.AdaptedExercise;
import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.dtos.MemberScheduleDtos.AvailableWorkoutResponse;
import com.calishealth.dtos.MemberScheduleDtos.MemberScheduleResponse;
import com.calishealth.dtos.MemberScheduleDtos.ExerciseOptionResponse;
import com.calishealth.dtos.MemberScheduleDtos.PlanDayResponse;
import com.calishealth.dtos.MemberScheduleDtos.PlanInfoResponse;
import com.calishealth.dtos.MemberScheduleDtos.SaveScheduleRequest;
import com.calishealth.dtos.MemberScheduleDtos.SaveWeekRequest;
import com.calishealth.dtos.MemberScheduleDtos.ScheduleEntryRequest;
import com.calishealth.dtos.MemberScheduleDtos.ScheduleEntryResponse;
import com.calishealth.dtos.MemberScheduleDtos.SuggestedWeekResponse;
import com.calishealth.dtos.MemberScheduleDtos.SwapExerciseRequest;
import com.calishealth.dtos.MemberScheduleDtos.TodayExerciseResponse;
import com.calishealth.dtos.MemberScheduleDtos.TodayWorkoutResponse;
import com.calishealth.dtos.MemberScheduleDtos.WeekRuleResponse;
import com.calishealth.dtos.MemberScheduleDtos.WorkoutExerciseDetailResponse;
import com.calishealth.dtos.SurveyDtos;
import com.calishealth.models.DailyPlanDay;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.Exercise;
import com.calishealth.models.ExerciseMuscleGroup;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSchedule;
import com.calishealth.models.MemberScheduleEntry;
import com.calishealth.models.MuscleGroup;
import com.calishealth.models.SurveySession;
import com.calishealth.models.User;
import com.calishealth.models.WeeklyRhythmRule;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberScheduleRepository;
import com.calishealth.repository.SurveySessionRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WeeklyRhythmRuleRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.MockedStatic;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.CALLS_REAL_METHODS;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Additional deterministic Mockito coverage for {@link MemberScheduleService}.
 *
 * <p>All dates are pinned to Monday 2026-12-21 (Asia/Ho_Chi_Minh), so tests never
 * depend on the wall clock. No Spring context or database is used.</p>
 */
@ExtendWith(MockitoExtension.class)
class MemberScheduleServiceCoverageBoostTest {

    private static final String EMAIL = "boost@example.test";
    private static final Long MEMBER_ID = 7L;
    private static final Long PROFILE_ID = 11L;
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 21);
    private static final LocalDate WEEK_START = TODAY;
    private static final LocalDate WEEK_END = TODAY.plusDays(6);
    private static final LocalDate MONTH = TODAY.withDayOfMonth(1);

    @Mock private MemberScheduleRepository schedules;
    @Mock private WorkoutRepository workouts;
    @Mock private DailyPlanTemplateRepository templates;
    @Mock private MemberProfileRepository profiles;
    @Mock private UserRepository users;
    @Mock private ExerciseRepository exercises;
    @Mock private WorkoutRegressionService regressions;
    @Mock private MemberPlanSettingsService planSettings;
    @Mock private EquipmentAdapterService equipmentAdapter;
    @Mock private SurveySessionRepository surveySessions;
    @Mock private WorkoutVariantResolver variantResolver;
    @Mock private WeeklyRhythmRuleRepository rhythmRules;
    private EquipmentAdapterService realAdapter;

    private WeeklySchedulePlanner planner;
    private MemberScheduleService service;
    private MockedStatic<WeeklyRhythm> pinnedClock;
    private User member;
    private MemberProfile profile;

    @BeforeEach
    void setUp() {
        realAdapter = new EquipmentAdapterService(
                mock(com.calishealth.repository.EquipmentSubstitutionRepository.class),
                exercises,
                mock(com.calishealth.repository.ProgressionRuleRepository.class),
                mock(ExerciseUnlockService.class));
        pinnedClock = mockStatic(WeeklyRhythm.class, CALLS_REAL_METHODS);
        pinnedClock.when(WeeklyRhythm::today).thenReturn(TODAY);
        pinnedClock.when(() -> WeeklyRhythm.weekStart(TODAY)).thenReturn(WEEK_START);
        pinnedClock.when(() -> WeeklyRhythm.weekEnd(TODAY)).thenReturn(WEEK_END);
        pinnedClock.when(() -> WeeklyRhythm.weekEnd(WEEK_START)).thenReturn(WEEK_END);

        planner = new WeeklySchedulePlanner(templates, rhythmRules, exercises,
                equipmentAdapter, variantResolver, lenientCompliance());
        service = new MemberScheduleService(schedules, workouts, templates, profiles, users,
                exercises, regressions, planner, planSettings, equipmentAdapter,
                surveySessions, variantResolver, lenientCompliance(), mock(com.calishealth.repository.TodayTrainingRepository.class));

        member = new User();
        member.setId(MEMBER_ID);
        member.setEmail(EMAIL);

        profile = new MemberProfile();
        profile.setId(PROFILE_ID);
        profile.setUser(member);
        profile.setDaysPerWeek(3);
        profile.setMinutesPerSession(45);
        profile.setGoals("HEALTH");
        FitnessLevel level = new FitnessLevel();
        level.setId(1L);
        level.setName("Beginner");
        profile.setFitnessLevel(level);

        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        lenient().when(users.findById(MEMBER_ID)).thenReturn(Optional.of(member));
        lenient().when(profiles.findByUserId(MEMBER_ID)).thenReturn(Optional.of(profile));
        lenient().when(planSettings.effectiveDaysPerWeek(PROFILE_ID)).thenReturn(0);
        lenient().when(planSettings.declaredDaysPerWeek(PROFILE_ID)).thenReturn(0);
        lenient().when(surveySessions.findByUserAndSurveyCode(MEMBER_ID, "CALISHEALTH_ONBOARDING"))
                .thenReturn(List.of());
        lenient().when(equipmentAdapter.adapt(any(WorkoutEntry.class), any(), any()))
                .thenAnswer(inv -> realAdapter.adapt(
                        inv.getArgument(0), inv.getArgument(1), inv.getArgument(2)));
        lenient().when(equipmentAdapter.adapt(any(WorkoutEntry.class), any(), any(), eq(true)))
                .thenAnswer(inv -> realAdapter.adapt(
                        inv.getArgument(0), inv.getArgument(1), inv.getArgument(2), true));
        lenient().when(variantResolver.resolveAll(any(), any(), any())).thenReturn(Map.of());
        lenient().when(schedules.save(any(MemberSchedule.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        lenient().when(schedules.saveAndFlush(any(MemberSchedule.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        lenient().when(equipmentAdapter.adapt(any(WorkoutEntry.class), any(), any(), eq(false)))
                .thenReturn(AdaptationResult.empty());
    }

    @AfterEach
    void tearDown() {
        pinnedClock.close();
    }

    // ------------------------------------------------------------------ fixtures

    private static Exercise exercise(String code, String name, String type, String category) {
        Exercise ex = new Exercise();
        ex.setCode(code);
        ex.setName(name);
        ex.setNameVi(name + " VI");
        ex.setType(type);
        ex.setCategory(category);
        ex.setDefaultReps(12);
        ex.setDuration(40);
        ex.setEquipment("BODYWEIGHT_ONLY");
        return ex;
    }

    private static WorkoutExerciseItem item(Exercise ex, int sets, Integer reps,
                                            Integer durationSeconds, int restSeconds) {
        WorkoutExerciseItem item = new WorkoutExerciseItem();
        item.setExercise(ex);
        item.setSets(sets);
        item.setReps(reps);
        item.setDurationSeconds(durationSeconds);
        item.setRestSeconds(restSeconds);
        return item;
    }

    private static WorkoutEntry workout(String code, String name, WorkoutExerciseItem... items) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setId((long) code.hashCode());
        workout.setCode(code);
        workout.setName(name);
        workout.setNameVi(name + " VI");
        workout.setLevel("Beginner");
        workout.setSystem(true);
        workout.setType("WORKOUT");
        workout.setTemplateStatus("PUBLISHED");
        workout.setExercises(List.of(items));
        return workout;
    }

    private static DailyPlanTemplate template(String code, int days, WorkoutEntry... planWorkouts) {
        DailyPlanTemplate template = new DailyPlanTemplate();
        template.setId((long) code.hashCode());
        template.setCode(code);
        template.setName("Plan " + code);
        template.setNameVi("Ke hoach " + code);
        template.setLevel("Beginner");
        template.setGoal("HEALTH");
        template.setDaysPerWeek(days);
        template.setEstimatedMinutesPerSession(45);
        template.setActive(true);
        template.setUpdatedAt(LocalDateTime.of(2026, 12, 1, 0, 0));
        List<DailyPlanDay> daysList = new ArrayList<>();
        for (int i = 0; i < planWorkouts.length; i++) {
            DailyPlanDay day = new DailyPlanDay();
            day.setDayNumber(i + 1);
            day.setWorkout(planWorkouts[i]);
            daysList.add(day);
        }
        template.setDays(daysList);
        return template;
    }

    private static MemberScheduleEntry entry(LocalDate date, WorkoutEntry workout, String source) {
        MemberScheduleEntry entry = new MemberScheduleEntry();
        entry.setId(100L);
        entry.setScheduleDate(date);
        entry.setWorkout(workout);
        entry.setOrderInDay(0);
        entry.setStatus("PENDING");
        entry.setSource(source);
        return entry;
    }

    private static MemberSchedule schedule(LocalDate month, MemberScheduleEntry... entries) {
        MemberSchedule schedule = new MemberSchedule();
        schedule.setId(1L);
        schedule.setPlanMonth(month);
        schedule.setEntries(new ArrayList<>(List.of(entries)));
        return schedule;
    }

    private static SurveySession survey(SurveySession.Status status, LocalDateTime completedAt) {
        SurveySession session = new SurveySession();
        session.setStatus(status);
        session.setCompletedAt(completedAt);
        return session;
    }

    private static AdaptedExercise adapted(String originalCode, String replacementCode,
                                           boolean adapted, boolean missing) {
        return new AdaptedExercise(replacementCode, "Adapted", originalCode, "Original",
                "BODYWEIGHT_ONLY", missing ? "DUMBBELL" : null, adapted, missing,
                adapted ? "adapted by equipment" : null);
    }

    private static WeeklyRhythmRule rule(int days, int durationWeeks) {
        WeeklyRhythmRule rule = new WeeklyRhythmRule();
        rule.setCode("RULE_" + days);
        rule.setLevel("Beginner");
        rule.setGoal("HEALTH");
        rule.setDaysPerWeek(days);
        rule.setWeekdayMask(WeeklyRhythmRule.MON | WeeklyRhythmRule.WED | WeeklyRhythmRule.FRI);
        rule.setPlanDurationWeeks(durationWeeks);
        rule.setActive(true);
        return rule;
    }

    private void stubRhythmRule(WeeklyRhythmRule rule) {
        when(rhythmRules.findFirstByLevelIgnoreCaseAndGoalAndDaysPerWeekAndActiveTrue(
                "Beginner", "HEALTH", 3)).thenReturn(Optional.ofNullable(rule));
    }

    // ----------------------------------------------------------- planInfo / survey

    @Test
    void planInfoUsesLatestCompletedSurveyAndMarksExpiredPlan() {
        WorkoutEntry w1 = workout("W1", "Workout 1");
        WorkoutEntry w2 = workout("W2", "Workout 2");
        WorkoutEntry w3 = workout("W3", "Workout 3");
        DailyPlanTemplate plan = template("PLAN_3", 3, w1, w2, w3);
        when(templates.findAll()).thenReturn(List.of(plan));
        stubRhythmRule(rule(3, 4));
        when(surveySessions.findByUserAndSurveyCode(MEMBER_ID, "CALISHEALTH_ONBOARDING"))
                .thenReturn(List.of(
                        survey(SurveySession.Status.COMPLETED,
                                LocalDateTime.of(2026, 10, 1, 9, 0)),
                        survey(SurveySession.Status.SKIPPED,
                                LocalDateTime.of(2026, 12, 20, 9, 0)),
                        survey(SurveySession.Status.COMPLETED,
                                LocalDateTime.of(2026, 11, 20, 9, 0)),
                        survey(SurveySession.Status.COMPLETED, null)));
        lenient().when(equipmentAdapter.adapt(eq(w1), any(), any(), eq(true)))
                .thenReturn(new AdaptationResult(Map.of(), Map.of("E1",
                        adapted("E1", "E1", false, true)), Set.of()));
        when(equipmentAdapter.adapt(eq(w1), any(), any()))
                .thenReturn(new AdaptationResult(Map.of(), Map.of("E1",
                        adapted("E1", "E1", false, true)), Set.of()));


        PlanInfoResponse info = service.planInfo(EMAIL).orElseThrow();

        assertThat(info.templateCode()).isEqualTo("PLAN_3");
        assertThat(info.daysPerWeek()).isEqualTo(3);
        assertThat(info.year()).isEqualTo(2026);
        assertThat(info.planStartedOn()).isEqualTo(LocalDate.of(2026, 11, 20));
        assertThat(info.planDurationWeeks()).isEqualTo(4);
        assertThat(info.planExpired()).isTrue();
        assertThat(info.days()).hasSize(3);
        assertThat(info.days().get(0).equipmentMissingCount()).isEqualTo(1);
        assertThat(info.days().get(1).equipmentMissingCount()).isZero();
    }

    @Test
    void planInfoWithoutExpiredSurveyAndWithDeclaredDays() {
        WorkoutEntry w1 = workout("W1", "Workout 1");
        WorkoutEntry w2 = workout("W2", "Workout 2");
        DailyPlanTemplate plan = template("PLAN_2", 2, w1, w2);
        when(templates.findAll()).thenReturn(List.of(plan));
        when(planSettings.declaredDaysPerWeek(PROFILE_ID)).thenReturn(2);
        when(rhythmRules.findFirstByLevelIgnoreCaseAndGoalAndDaysPerWeekAndActiveTrue(
                "Beginner", "HEALTH", 2)).thenReturn(Optional.of(rule(2, 0)));
        when(surveySessions.findByUserAndSurveyCode(MEMBER_ID, "CALISHEALTH_ONBOARDING"))
                .thenReturn(List.of(survey(SurveySession.Status.COMPLETED,
                        LocalDateTime.of(2026, 12, 20, 9, 0))));

        PlanInfoResponse info = service.planInfo(EMAIL).orElseThrow();

        assertThat(info.daysPerWeek()).isEqualTo(2);
        assertThat(info.planStartedOn()).isEqualTo(LocalDate.of(2026, 12, 20));
        assertThat(info.planDurationWeeks()).isZero();
        assertThat(info.planExpired()).isFalse();
    }

    @Test
    void planInfoReturnsEmptyWhenNoTemplateMatches() {
        when(templates.findAll()).thenReturn(List.of());

        assertThat(service.planInfo(EMAIL)).isEmpty();
    }

    @Test
    void planPreviewReturnsNullWhenPlannerFindsNoPlan() {
        assertThat(service.planPreview(EMAIL)).isEmpty();
    }

    @Test
    void planPreviewBuildsPlanForMember() {
        WorkoutEntry w1 = workout("W1", "Workout 1");
        DailyPlanTemplate plan = template("PLAN_3", 3, w1, w1, w1);
        when(templates.findAll()).thenReturn(List.of(plan));

        Optional<SurveyDtos.PlanResponse> preview = service.planPreview(EMAIL);

        assertThat(preview).isPresent();
    }

    @Test
    void normaliseMemberGoalCoversLegacyAndBlankValues() {
        assertThat(MemberScheduleService.normaliseMemberGoal(null)).isNull();
        assertThat(MemberScheduleService.normaliseMemberGoal("   ")).isNull();
        assertThat(MemberScheduleService.normaliseMemberGoal("  Build strength and learn the SKILL-UP "))
                .isEqualTo("SKILLS");
        assertThat(MemberScheduleService.normaliseMemberGoal("Improve health")).isEqualTo("HEALTH");
        assertThat(MemberScheduleService.normaliseMemberGoal("lose_weight")).isEqualTo("LOSE_WEIGHT");
    }

    // ------------------------------------------------------- template / equipment

    @Test
    void templateDaysSortsByDayNumberAndSkipsDaysWithoutWorkout() {
        WorkoutEntry w1 = workout("W1", "First");
        WorkoutEntry w2 = workout("W2", "Second");
        WorkoutEntry w3 = workout("W3", "Third");
        DailyPlanTemplate plan = template("PLAN", 3, w1, w2, w3);
        // Day 2 has no workout and must be skipped; the remaining days are sorted by dayNumber.
        plan.getDays().get(1).setWorkout(null);
        DailyPlanDay reordered = plan.getDays().remove(2);
        reordered.setDayNumber(9);
        plan.getDays().add(0, reordered);
        when(templates.findAll()).thenReturn(List.of(plan));

        PlanInfoResponse info = service.planInfo(EMAIL).orElseThrow();

        assertThat(info.days()).extracting(PlanDayResponse::dayNumber).containsExactly(1, 9);
        assertThat(info.days()).extracting(PlanDayResponse::workoutCode).containsExactly("W1", "W3");
    }

    @Test
    void templateDaysUserOverloadResolvesVariantsAndFiltersEquipment() throws Exception {
        Exercise e1 = exercise("E1", "Push", "HEALTH", "REPS");
        Exercise e2 = exercise("E2", "Row", "HEALTH", "REPS");
        Exercise e3 = exercise("E3", "Squat", "HEALTH", "REPS");
        WorkoutEntry w1 = workout("W1", "Original 1", item(e1, 3, 10, null, 45));
        WorkoutEntry w2 = workout("W2", "Original 2", item(e2, 3, 10, null, 45));
        WorkoutEntry w3 = workout("W3", "Original 3", item(e3, 3, 10, null, 45));
        WorkoutEntry variant = workout("W1-DB", "Dumbbell 1", item(e1, 3, 10, null, 45));
        DailyPlanTemplate plan = template("PLAN_3", 3, w1, w2, w3);
        DailyPlanDay ghostDay = new DailyPlanDay();
        ghostDay.setDayNumber(4);
        WorkoutEntry ghostWorkout = workout("WGHOST", "Ghost");
        ghostDay.setWorkout(ghostWorkout);
        plan.getDays().add(ghostDay);
        profile.setAvailableEquipment("[\"DUMBBELLS\"]");

        when(templates.findAll()).thenReturn(List.of(plan));
        when(workouts.findAll()).thenReturn(List.of(w1, w2, w3, variant));
        when(variantResolver.resolveAll(any(), any(), any())).thenReturn(Map.of("W1", variant));
        when(equipmentAdapter.adapt(eq(w2), any(), any(), eq(true)))
                .thenReturn(new AdaptationResult(Map.of(), Map.of(), Set.of("E2")));
        when(equipmentAdapter.adapt(eq(variant), any(), any(), eq(true)))
                .thenReturn(AdaptationResult.empty());
        when(equipmentAdapter.adapt(eq(w3), any(), any(), eq(true)))
                .thenReturn(AdaptationResult.empty());
        when(planSettings.declaredDaysPerWeek(PROFILE_ID)).thenReturn(3);

        // availableWorkouts filters out W2 because strict adaptation drops its only exercise.
        MemberScheduleService strictService = new MemberScheduleService(schedules, workouts, templates, profiles, users,
                exercises, regressions, planner, planSettings, equipmentAdapter,
                surveySessions, variantResolver, strictCompliance(), mock(com.calishealth.repository.TodayTrainingRepository.class));
        List<AvailableWorkoutResponse> cards = strictService.availableWorkouts(EMAIL);

        assertThat(cards).extracting(AvailableWorkoutResponse::code)
                .containsExactly("W1-DB", "W3");
        assertThat(service.planInfo(EMAIL).orElseThrow().days())
                .extracting(PlanDayResponse::workoutCode)
                .containsExactly("W1-DB", "W2", "W3", "WGHOST");

        // Exercise null/duplicate code guards and variant resolution in the (User, template) overload.
        when(equipmentAdapter.adapt(eq(w2), any(), any(), eq(true)))
                .thenReturn(AdaptationResult.empty());
        List<WorkoutEntry> raw = Arrays.asList(null, new WorkoutEntry(), w1, w2, w3, variant);
        when(workouts.findAll()).thenReturn(raw);
        java.lang.reflect.Method userTemplateDays = MemberScheduleService.class
                .getDeclaredMethod("templateDays", User.class, DailyPlanTemplate.class);
        userTemplateDays.setAccessible(true);
        @SuppressWarnings("unchecked")
        List<PlanDayResponse> resolved = (List<PlanDayResponse>) userTemplateDays.invoke(
                strictService, member, template("PLAN_RAW", 2, w1, w2));
        assertThat(resolved).extracting(PlanDayResponse::workoutCode)
                .containsExactly("W1-DB", "W2");
        assertThat(resolved).extracting(PlanDayResponse::workoutName)
                .containsExactly("Dumbbell 1", "Original 2");
    }

    @Test
    void workoutUsableWithEquipmentHandlesNullAdaptation() {
        Exercise ex = exercise("E1", "Push", "HEALTH", "REPS");
        WorkoutEntry w1 = workout("W1", "Workout 1", item(ex, 3, 10, null, 60));
        DailyPlanTemplate plan = template("PLAN_1", 1, w1);
        when(templates.findAll()).thenReturn(List.of(plan));
        when(workouts.findAll()).thenReturn(List.of(w1));
        when(equipmentAdapter.adapt(eq(w1), any(), any(), eq(true))).thenReturn(null);

        MemberScheduleService strictService = new MemberScheduleService(schedules, workouts, templates, profiles, users,
                exercises, regressions, planner, planSettings, equipmentAdapter,
                surveySessions, variantResolver, strictCompliance(), mock(com.calishealth.repository.TodayTrainingRepository.class));
        assertThat(strictService.availableWorkouts(EMAIL))
                .extracting(AvailableWorkoutResponse::code).containsExactly("W1");
    }

    // --------------------------------------------------- weekRule / stale cleanup

    @Test
    void weekRuleMarksFutureSystemEntriesAndStaleCurrentWeekEntriesAsOptional() {
        WorkoutEntry current = workout("CURRENT", "Current");
        WorkoutEntry old = workout("OLD", "Old Plan");
        DailyPlanTemplate plan = template("PLAN_3", 3, current, current, current);
        when(templates.findAll()).thenReturn(List.of(plan));

        MemberScheduleEntry futureSystem = entry(TODAY.plusDays(7), old, "SYSTEM");
        MemberScheduleEntry futureCompleted = entry(TODAY.plusDays(8), old, "SYSTEM");
        futureCompleted.setStatus("COMPLETED");
        MemberScheduleEntry futureManual = entry(TODAY.plusDays(9), old, "MANUAL");
        MemberScheduleEntry staleSystem = entry(TODAY.plusDays(1), old, "SYSTEM");
        MemberScheduleEntry staleOptional = entry(TODAY.plusDays(2), old, "SYSTEM_OPTIONAL");
        MemberScheduleEntry keepCurrent = entry(TODAY.plusDays(3), current, "SYSTEM");
        MemberScheduleEntry keepManual = entry(TODAY.plusDays(4), old, "MANUAL");
        MemberScheduleEntry keepCompleted = entry(TODAY.plusDays(5), old, "SYSTEM");
        keepCompleted.setStatus("COMPLETED");
        MemberSchedule monthSchedule = schedule(MONTH, futureSystem, futureCompleted,
                futureManual, staleSystem, staleOptional, keepCurrent, keepManual, keepCompleted);

        when(schedules.findByUserIdOrderByPlanMonthDesc(MEMBER_ID)).thenReturn(List.of(monthSchedule));
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(monthSchedule));

        WeekRuleResponse rule = service.weekRule(EMAIL);

        assertThat(futureSystem.getSource()).isEqualTo("SYSTEM_OPTIONAL");
        assertThat(futureCompleted.getSource()).isEqualTo("SYSTEM");
        assertThat(futureManual.getSource()).isEqualTo("MANUAL");
        assertThat(staleSystem.getSource()).isEqualTo("SYSTEM_OPTIONAL");
        assertThat(staleOptional.getSource()).isEqualTo("SYSTEM_OPTIONAL");
        assertThat(keepCurrent.getSource()).isEqualTo("SYSTEM");
        assertThat(keepManual.getSource()).isEqualTo("MANUAL");
        assertThat(keepCompleted.getSource()).isEqualTo("SYSTEM");
        assertThat(rule.maxDaysPerWeek()).isEqualTo(3);
        assertThat(rule.usedDays()).isEqualTo(3);
        assertThat(rule.entries()).hasSize(5);
        verify(schedules, org.mockito.Mockito.atLeastOnce()).save(monthSchedule);
    }

    @Test
    void weekRuleSkipsCleanupWhenNoPlanAndNoStaleEntries() {
        MemberScheduleEntry currentSystem = entry(TODAY, workout("W1", "W1"), "SYSTEM");
        MemberSchedule monthSchedule = schedule(MONTH, currentSystem);
        when(templates.findAll()).thenReturn(List.of());
        when(schedules.findByUserIdOrderByPlanMonthDesc(MEMBER_ID)).thenReturn(List.of(monthSchedule));
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(monthSchedule));

        WeekRuleResponse rule = service.weekRule(EMAIL);

        assertThat(rule.maxDaysPerWeek()).isEqualTo(3);
        assertThat(currentSystem.getSource()).isEqualTo("SYSTEM");
        verify(schedules, org.mockito.Mockito.never()).save(any());
    }

    @Test
    void weekRuleReportsPendingChangeAndEffectiveDate() {
        when(profiles.findByUserId(MEMBER_ID)).thenReturn(Optional.of(profile));
        when(planSettings.hasPendingChange(PROFILE_ID)).thenReturn(true);
        when(planSettings.effectiveFrom(PROFILE_ID)).thenReturn(TODAY.plusWeeks(1));

        WeekRuleResponse rule = service.weekRule(EMAIL);

        assertThat(rule.pendingChange()).isTrue();
        assertThat(rule.effectiveFrom()).isEqualTo(TODAY.plusWeeks(1));
    }

    // --------------------------------------------------- suggestedWeek / build / save

    @Test
    void suggestedWeekSkipsUnknownWorkoutAndUsesLiveEntries() {
        WorkoutEntry w1 = workout("W1", "Workout 1");
        WorkoutEntry w2 = workout("W2", "Workout 2");
        DailyPlanTemplate plan = template("PLAN_3", 3, w1, w2, workout("MISSING", "Missing"));
        when(templates.findAll()).thenReturn(List.of(plan));
        when(workouts.findAll()).thenReturn(List.of(w1, w2));

        SuggestedWeekResponse response = service.suggestedWeek(EMAIL,
                List.of(new ScheduleEntryRequest(TODAY.plusDays(2), "W2", 0),
                        new ScheduleEntryRequest(null, "W1", 0),
                        new ScheduleEntryRequest(TODAY.minusDays(1), "W1", 0),
                        new ScheduleEntryRequest(TODAY.plusDays(1), "  ", 0),
                        new ScheduleEntryRequest(TODAY.plusDays(3), "W1", 0)));

        assertThat(response.hasSuggestion()).isTrue();
        assertThat(response.mismatchedPastDays()).isEmpty();
        assertThat(response.days()).extracting(
                com.calishealth.dtos.MemberScheduleDtos.SuggestedDayResponse::workoutCode)
                .contains("W1", "W2");
    }

    @Test
    void applySuggestedWeekUsesPickActiveTemplateAndEmptyBranch() {
        WorkoutEntry w1 = workout("W1", "Workout 1");
        WorkoutEntry w2 = workout("W2", "Workout 2");
        WorkoutEntry w3 = workout("W3", "Workout 3");
        DailyPlanTemplate plan = template("PLAN_3", 3, w1, w2, w3);
        when(templates.findAll()).thenReturn(List.of(plan));
        when(workouts.findAll()).thenReturn(List.of(w1, w2, w3));
        when(workouts.findByCode("W1")).thenReturn(Optional.of(w1));
        when(workouts.findByCode("W2")).thenReturn(Optional.of(w2));
        when(workouts.findByCode("W3")).thenReturn(Optional.of(w3));
        when(templates.findByCode("PLAN_3")).thenReturn(Optional.of(plan));
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(schedule(MONTH)));

        // No budget left -> returns current month schedule without saving.
        when(planSettings.effectiveDaysPerWeek(PROFILE_ID)).thenReturn(0);
        profile.setDaysPerWeek(0);
        assertThat(service.applySuggestedWeek(EMAIL)).isNotNull();

        // Budget available -> saveWeek attaches template picked via pickActiveTemplate.
        profile.setDaysPerWeek(3);
        MemberScheduleResponse saved = service.applySuggestedWeek(EMAIL);
        assertThat(saved).isNotNull();
        assertThat(saved.templateCode()).isEqualTo("PLAN_3");
        assertThat(saved.entries()).isNotEmpty();
    }

    @Test
    void applySuggestedPlanReportsZeroWhenWorkoutIsMissingOrBudgetExhausted() {
        WorkoutEntry w1 = workout("W1", "Workout 1");
        WorkoutEntry w2 = workout("W2", "Workout 2");
        WorkoutEntry w3 = workout("W3", "Workout 3");
        DailyPlanTemplate plan = template("PLAN_3", 3, w1, w2, w3);
        when(templates.findAll()).thenReturn(List.of(plan));
        when(workouts.findAll()).thenReturn(List.of(w1, w2, w3));
        when(workouts.findByCode("W1")).thenReturn(Optional.empty());
        when(workouts.findByCode("W2")).thenReturn(Optional.empty());
        when(workouts.findByCode("W3")).thenReturn(Optional.empty());
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(schedule(MONTH)));

        assertThat(service.applySuggestedPlan(EMAIL)).isZero();
    }

    @Test
    void saveWeekRejectsAlreadyPlannedWorkoutCode() {
        MemberSchedule monthSchedule = schedule(MONTH);
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(monthSchedule));

        assertThatThrownBy(() -> service.saveWeek(EMAIL, new SaveWeekRequest(null, List.of(
                new ScheduleEntryRequest(TODAY, "W1", 0),
                new ScheduleEntryRequest(TODAY.plusDays(1), "W1", 0)))))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("already planned this week");
    }

    @Test
    void savePreservesStatusAndSourceForExactKey() {
        WorkoutEntry w1 = workout("W1", "Workout 1");
        when(workouts.findByCode("W1")).thenReturn(Optional.of(w1));

        MemberScheduleEntry previous = entry(TODAY, w1, "SYSTEM_OPTIONAL");
        previous.setStatus("COMPLETED");
        previous.setExerciseOverrides("{\"E1\":\"E2\"}");
        MemberSchedule monthSchedule = schedule(MONTH, previous);
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(monthSchedule));

        MemberScheduleResponse response = service.save(EMAIL, new SaveScheduleRequest(
                MONTH, null, List.of(new ScheduleEntryRequest(TODAY, "W1", 2))));

        assertThat(response.entries()).hasSize(1);
        assertThat(response.entries().get(0).status()).isEqualTo("COMPLETED");
        assertThat(response.entries().get(0).source()).isEqualTo("SYSTEM_OPTIONAL");
        assertThat(response.entries().get(0).orderInDay()).isEqualTo(2);
    }

    @Test
    void savePreservesMovedEntryStateAndBuildsSortedEntries() {
        WorkoutEntry w1 = workout("W1", "Workout 1");
        WorkoutEntry w2 = workout("W2", "Workout 2");
        when(workouts.findByCode("W1")).thenReturn(Optional.of(w1));
        when(workouts.findByCode("W2")).thenReturn(Optional.of(w2));
        when(templates.findByCode("PLAN_X")).thenReturn(Optional.of(template("PLAN_X", 3, w1, w2)));

        MemberScheduleEntry previous = entry(TODAY, w1, "SYSTEM");
        previous.setStatus("COMPLETED");
        previous.setExerciseOverrides("{\"E1\":\"E2\"}");
        MemberSchedule monthSchedule = schedule(MONTH, previous);
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(monthSchedule));

        MemberScheduleResponse response = service.save(EMAIL, new SaveScheduleRequest(
                MONTH, "PLAN_X", List.of(
                        new ScheduleEntryRequest(TODAY.plusDays(2), "W2", 5),
                        // Same workout moved to a different day: falls back to code-only lookup.
                        new ScheduleEntryRequest(TODAY.plusDays(1), "W1", null))));

        assertThat(response.entries()).hasSize(2);
        assertThat(response.entries()).extracting(ScheduleEntryResponse::date)
                .containsExactly(TODAY.plusDays(1), TODAY.plusDays(2));
        ScheduleEntryResponse moved = response.entries().get(0);
        assertThat(moved.status()).isEqualTo("COMPLETED");
        assertThat(moved.source()).isEqualTo("SYSTEM");
        assertThat(moved.orderInDay()).isZero();
        assertThat(moved.exercises()).isEmpty();
        assertThat(response.entries().get(1).orderInDay()).isEqualTo(5);
    }

    // ------------------------------------------------------- detail / today / swap

    @Test
    void workoutDetailForUnsavedChipReturnsOriginalWorkoutWithAlternatives() {
        Exercise ex = exercise("E1", "Push", "SKILL", "REPS");
        WorkoutEntry unsaved = workout("UNSAVED", "Unsaved", item(ex, 3, 10, null, 45));
        when(workouts.findByCode("UNSAVED")).thenReturn(Optional.of(unsaved));
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH)).thenReturn(Optional.empty());
        lenient().when(regressions.regressionsOf("E1", MEMBER_ID, List.of()))
                .thenReturn(List.of(new ExerciseOptionResponse("E0", "Easier", "Beginner", 1,
                        "SKILL", "EASIER", false, null)));
        when(regressions.progressionsOf("E1", MEMBER_ID, List.of()))
                .thenReturn(List.of(new ExerciseOptionResponse("E2", "Harder", "Advanced", 1,
                        "SKILL", "HARDER", true, null)));

        WorkoutExerciseDetailResponse detail = service.workoutDetail(EMAIL, TODAY, "UNSAVED");

        assertThat(detail.date()).isEqualTo(TODAY);
        assertThat(detail.category()).isEqualTo("SKILL");
        assertThat(detail.durationMinutes()).isEqualTo(45);
        assertThat(detail.exercises()).extracting(TodayExerciseResponse::exerciseCode)
                .containsExactly("E1");
        assertThat(detail.alternatives().get("E1")).hasSize(2);
    }

    @Test
    void workoutDetailForUnsavedChipOnPastDayIsReadOnly() {
        Exercise ex = exercise("E1", "Push", "HEALTH", "REPS");
        WorkoutEntry unsaved = workout("UNSAVED", "Unsaved", item(ex, 3, 10, null, 45));
        when(workouts.findByCode("UNSAVED")).thenReturn(Optional.of(unsaved));
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH)).thenReturn(Optional.empty());

        WorkoutExerciseDetailResponse detail = service.workoutDetail(EMAIL, TODAY.minusDays(1), "UNSAVED");

        assertThat(detail.alternatives()).isEmpty();
    }

    @Test
    void workoutDetailDropsMissingEquipmentAndAddsOriginalToReplacementTree() throws Exception {
        Exercise e1 = exercise("E1", "Push", "HEALTH", "REPS");
        Exercise e2 = exercise("E2", "Dumbbell Press", "HEALTH", "REPS");
        WorkoutExerciseItem nullItem = new WorkoutExerciseItem();
        WorkoutExerciseItem nullExerciseItem = new WorkoutExerciseItem();
        WorkoutEntry workout = new WorkoutEntry();
        workout.setCode("W1");
        workout.setName("Full Body");
        workout.setLevel("Beginner");
        workout.setTemplateStatus("PUBLISHED");
        workout.setExercises(new ArrayList<>(List.of(nullItem, nullExerciseItem,
                item(e1, 3, 10, null, 60))));
        MemberScheduleEntry entry = entry(TODAY, workout, "SYSTEM");
        entry.setExerciseOverrides("{\"E1\":\"E2\"}");
        lenient().when(regressions.regressionsOf("E1", MEMBER_ID, List.of()))
                .thenReturn(List.of(new ExerciseOptionResponse("E0", "Easier", "Beginner", 1,
                        "HEALTH", "EASIER", false, null)));
        lenient().when(regressions.progressionsOf("E1", MEMBER_ID, List.of())).thenReturn(List.of());

        MemberScheduleService detailService = new MemberScheduleService(schedules, workouts, templates, profiles, users,
                exercises, regressions, planner, planSettings, equipmentAdapter,
                surveySessions, variantResolver, detailDropCompliance(), mock(com.calishealth.repository.TodayTrainingRepository.class));
        java.lang.reflect.Method detailMethod = MemberScheduleService.class.getDeclaredMethod(
                "buildWorkoutDetail", LocalDate.class, WorkoutEntry.class, Long.class,
                Map.class, boolean.class, boolean.class);
        detailMethod.setAccessible(true);
        WorkoutExerciseDetailResponse detail = (WorkoutExerciseDetailResponse) detailMethod.invoke(
                detailService, TODAY, workout, MEMBER_ID, Map.of("E1", "E2"), false, false);

        assertThat(detail.exercises()).hasSize(1);
        assertThat(detail.exercises().get(0).exerciseCode()).isEqualTo("E1");
        assertThat(detail.alternatives().get("E1"))
                .extracting(ExerciseOptionResponse::code).containsExactly("E0");

    }

    @Test
    @DisplayName("Profile criteria change (level/goal/minutes/equipment) -> planInfo and workoutDetail follow immediately")
    void criteriaChangesImmediatelyUpdatePlanInfoAndSuggestedWeek() {
        // 4 templates distinct by level / goal / minutes; real EquipmentAdapterService
        // enforces that only owned equipment can ever appear in the resolved workout.
        Exercise bw = exercise("E-BW", "Bodyweight Squat", "HEALTH", "REPS");
        Exercise band = exercise("E-BAND", "Band Pull-up", "HEALTH", "REPS");
        band.setEquipment("RESISTANCE_BAND");
        Exercise ring = exercise("E-RING", "Ring Dip", "HEALTH", "REPS");
        ring.setEquipment("RINGS");
        Exercise db = exercise("E-DB", "Dumbbell Curl", "HEALTH", "REPS");
        db.setEquipment("DUMBBELLS");

        WorkoutEntry begHealth15Band = workout("W-BEG-H-15", "Beginner Health 15",
                item(bw, 2, 10, null, 45), item(band, 2, 8, null, 45));
        WorkoutEntry begHealth30Ring = workout("W-BEG-H-30", "Beginner Health 30",
                item(bw, 3, 12, null, 45), item(ring, 3, 6, null, 45));
        WorkoutEntry begSkills30Db = workout("W-BEG-S-30", "Beginner Skills 30",
                item(bw, 3, 12, null, 45), item(db, 3, 10, null, 45));
        WorkoutEntry intHealth30Db = workout("W-INT-H-30", "Intermediate Health 30",
                item(bw, 3, 15, null, 45), item(db, 3, 12, null, 45));

        DailyPlanTemplate tBegH15 = template("PLAN-BEG-H-15", 3, begHealth15Band);
        tBegH15.setGoal("HEALTH");
        tBegH15.setEstimatedMinutesPerSession(15);
        tBegH15.setUpdatedAt(LocalDateTime.of(2026, 12, 4, 0, 0));
        DailyPlanTemplate tBegH30 = template("PLAN-BEG-H-30", 3, begHealth30Ring);
        tBegH30.setGoal("HEALTH");
        tBegH30.setEstimatedMinutesPerSession(30);
        tBegH30.setUpdatedAt(LocalDateTime.of(2026, 12, 2, 0, 0));
        DailyPlanTemplate tBegS30 = template("PLAN-BEG-S-30", 3, begSkills30Db);
        tBegS30.setGoal("SKILLS");
        tBegS30.setEstimatedMinutesPerSession(30);
        tBegS30.setUpdatedAt(LocalDateTime.of(2026, 12, 3, 0, 0));
        DailyPlanTemplate tIntH30 = template("PLAN-INT-H-30", 3, intHealth30Db);
        tIntH30.setGoal("HEALTH");
        tIntH30.setLevel("Intermediate");
        tIntH30.setEstimatedMinutesPerSession(30);
        tIntH30.setUpdatedAt(LocalDateTime.of(2026, 12, 5, 0, 0));

        lenient().when(templates.findAll()).thenReturn(List.of(tBegH15, tBegH30, tBegS30, tIntH30));
        lenient().when(workouts.findAll()).thenReturn(
                List.of(begHealth15Band, begHealth30Ring, begSkills30Db, intHealth30Db));
        lenient().when(workouts.findByCode(anyString())).thenAnswer(inv -> {
            String code = inv.getArgument(0);
            return List.of(begHealth15Band, begHealth30Ring, begSkills30Db, intHealth30Db).stream()
                    .filter(w -> code.equals(w.getCode())).findFirst();
        });
        lenient().when(planSettings.declaredDaysPerWeek(PROFILE_ID)).thenReturn(3);
        lenient().when(planSettings.effectiveDaysPerWeek(PROFILE_ID)).thenReturn(3);
        lenient().when(equipmentAdapter.adapt(any(WorkoutEntry.class), any(), any()))
                .thenAnswer(inv -> realAdapter.adapt(
                        inv.getArgument(0), inv.getArgument(1), inv.getArgument(2)));
        lenient().when(equipmentAdapter.adapt(any(WorkoutEntry.class), any(), any(), eq(true)))
                .thenAnswer(inv -> realAdapter.adapt(
                        inv.getArgument(0), inv.getArgument(1), inv.getArgument(2), true));
        lenient().when(equipmentAdapter.adapt(any(WorkoutEntry.class), any(), any(), eq(false)))
                .thenReturn(AdaptationResult.empty());

        DailyPlanComplianceService compliance = strictCompliance();
        WeeklySchedulePlanner adapterPlanner = new WeeklySchedulePlanner(templates, rhythmRules, exercises,
                realAdapter, variantResolver, compliance);
        MemberScheduleService adapterService = new MemberScheduleService(schedules, workouts, templates, profiles, users,
                exercises, regressions, adapterPlanner, planSettings, realAdapter,
                surveySessions, variantResolver, compliance, mock(com.calishealth.repository.TodayTrainingRepository.class));

        // 1) Baseline: Beginner / HEALTH / 30 min / RINGS (no band, no dumbbells).
        profile.getFitnessLevel().setName("Beginner");
        profile.setGoals("HEALTH");
        profile.setMinutesPerSession(30);
        profile.setAvailableEquipment("[\"BODYWEIGHT_ONLY\", \"RINGS\"]");
        assertThat(adapterService.planInfo(EMAIL).orElseThrow().days())
                .as("Khong duoc co bai resistance band khi khong khai co day khang luc")
                .extracting(PlanDayResponse::workoutCode)
                .containsExactly("W-BEG-H-30");
        assertThat(adapterService.workoutDetail(EMAIL, TODAY, "W-BEG-H-30").exercises())
                .extracting(TodayExerciseResponse::exerciseCode)
                .containsExactly("E-BW", "E-RING");

        // 2) Level change: Beginner -> Intermediate (HEALTH / 30 / DUMBBELLS).
        profile.getFitnessLevel().setName("Intermediate");
        profile.setAvailableEquipment("[\"BODYWEIGHT_ONLY\", \"DUMBBELLS\"]");
        assertThat(adapterService.planInfo(EMAIL).orElseThrow().days())
                .extracting(PlanDayResponse::workoutCode)
                .containsExactly("W-INT-H-30");
        assertThat(adapterService.workoutDetail(EMAIL, TODAY, "W-INT-H-30").exercises())
                .extracting(TodayExerciseResponse::exerciseCode)
                .containsExactly("E-BW", "E-DB");

        // 3) Goal change: HEALTH -> SKILLS (Beginner / 30 / DUMBBELLS).
        profile.getFitnessLevel().setName("Beginner");
        profile.setGoals("SKILLS");
        assertThat(adapterService.planInfo(EMAIL).orElseThrow().days())
                .extracting(PlanDayResponse::workoutCode)
                .containsExactly("W-BEG-S-30");
        assertThat(adapterService.workoutDetail(EMAIL, TODAY, "W-BEG-S-30").exercises())
                .extracting(TodayExerciseResponse::exerciseCode)
                .containsExactly("E-BW", "E-DB");

        // 4) Minutes change: 30 -> 15 (Beginner / HEALTH / BAND -> band-safe BW only).
        profile.setGoals("HEALTH");
        profile.setMinutesPerSession(15);
        profile.setAvailableEquipment("[\"BODYWEIGHT_ONLY\", \"RESISTANCE_BAND\"]");
        assertThat(adapterService.planInfo(EMAIL).orElseThrow().days())
                .extracting(PlanDayResponse::workoutCode)
                .containsExactly("W-BEG-H-15");
        assertThat(adapterService.workoutDetail(EMAIL, TODAY, "W-BEG-H-15").exercises())
                .extracting(TodayExerciseResponse::exerciseCode)
                .containsExactly("E-BW", "E-BAND");

        // 5) Equipment change: 30 min, owns RINGS + BAND -> E-RING allowed, E-BAND absent.
        profile.setMinutesPerSession(30);
        profile.setAvailableEquipment("[\"BODYWEIGHT_ONLY\", \"RINGS\", \"RESISTANCE_BAND\"]");
        assertThat(adapterService.planInfo(EMAIL).orElseThrow().days())
                .extracting(PlanDayResponse::workoutCode)
                .containsExactly("W-BEG-H-30");
        assertThat(adapterService.workoutDetail(EMAIL, TODAY, "W-BEG-H-30").exercises())
                .extracting(TodayExerciseResponse::exerciseCode)
                .containsExactly("E-BW", "E-RING");

        // 6) Remove RINGS -> E-RING must disappear immediately; BAND never leaks in.
        profile.setAvailableEquipment("[\"BODYWEIGHT_ONLY\", \"RESISTANCE_BAND\"]");
        assertThat(adapterService.workoutDetail(EMAIL, TODAY, "W-BEG-H-30").exercises())
                .extracting(TodayExerciseResponse::exerciseCode)
                .containsExactly("E-BW");

        // 7) Drop all equipment: BODYWEIGHT_ONLY only -> no exercise may require gear.
        profile.setAvailableEquipment("[\"BODYWEIGHT_ONLY\"]");
        assertThat(adapterService.workoutDetail(EMAIL, TODAY, "W-BEG-H-30").exercises())
                .extracting(TodayExerciseResponse::exerciseCode)
                .containsExactly("E-BW");    }

    @Test
    void todayWorkoutsAppliesEquipmentAdaptationAndMemberOverride() {
        Exercise e1 = exercise("E1", "Push", "HEALTH", "REPS");
        Exercise e2 = exercise("E2", "Knee Push", "HEALTH", "REPS");
        Exercise e3 = exercise("E3", "Dumbbell Curl", "HEALTH", "HOLD");
        e3.setEquipment("DUMBBELL");
        WorkoutEntry workout = workout("W1", "Full Body",
                item(e1, 3, 10, null, 45), item(e3, 2, null, 30, 30));
        MemberScheduleEntry entry = entry(TODAY, workout, "SYSTEM");
        entry.setExerciseOverrides("{\"E1\":\"E2\"}");
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(schedule(MONTH, entry)));

        when(exercises.findByCode("E2")).thenReturn(Optional.of(e2));
        when(equipmentAdapter.adapt(eq(workout), any(), any(), eq(true)))
                .thenReturn(new AdaptationResult(Map.of("E3", "E3-BW"),
                        Map.of("E3", adapted("E3", "E3-BW", true, true)), Set.of()));
        Exercise e3Bw = exercise("E3-BW", "Bodyweight Curl", "HEALTH", "HOLD");
        when(exercises.findByCode("E3-BW")).thenReturn(Optional.of(e3Bw));

        List<TodayWorkoutResponse> today = service.todayWorkouts(EMAIL, TODAY);

        assertThat(today).hasSize(1);
        TodayWorkoutResponse response = today.get(0);
        assertThat(response.category()).isEqualTo("HEALTH");
        assertThat(response.durationMinutes()).isEqualTo(45);
        assertThat(response.exercises()).extracting(TodayExerciseResponse::exerciseCode)
                .containsExactly("E2", "E3-BW");
        assertThat(response.exercises().get(0).originalCode()).isEqualTo("E1");
        assertThat(response.exercises().get(0).reps()).isEqualTo(10);
        assertThat(response.exercises().get(1).category()).isEqualTo("HOLD");
        assertThat(response.exercises().get(1).durationSeconds()).isEqualTo(30);
        assertThat(response.exercises().get(1).requiredEquipment()).isEqualTo("DUMBBELL");
    }

    @Test
    void toTodayExerciseFallsBackToDefaultsAndMuscleGroupLabel() {
        Exercise ex = exercise("E1", "Push", "HEALTH", "REPS");
        ex.setDefaultReps(null);
        ex.setDuration(50);
        MuscleGroup chest = new MuscleGroup();
        chest.setName("Chest");
        MuscleGroup arms = new MuscleGroup();
        arms.setName("Arms");
        MuscleGroup blank = new MuscleGroup();
        blank.setName("  ");
        ExerciseMuscleGroup l1 = new ExerciseMuscleGroup();
        l1.setExercise(ex);
        l1.setMuscleGroup(chest);
        ExerciseMuscleGroup l2 = new ExerciseMuscleGroup();
        l2.setExercise(ex);
        l2.setMuscleGroup(arms);
        ExerciseMuscleGroup l3 = new ExerciseMuscleGroup();
        l3.setExercise(ex);
        l3.setMuscleGroup(blank);
        ex.setMuscleGroups(List.of(l1, l2, l3, l2));

        WorkoutExerciseItem item = item(ex, 0, null, null, 60);
        WorkoutEntry workout = workout("W1", "Full Body", item);
        MemberScheduleEntry entry = entry(TODAY, workout, "MANUAL");
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(schedule(MONTH, entry)));


        List<TodayWorkoutResponse> today = service.todayWorkouts(EMAIL, TODAY);

        TodayExerciseResponse exerciseResponse = today.get(0).exercises().get(0);
        assertThat(exerciseResponse.sets()).isEqualTo(1);
        assertThat(exerciseResponse.reps()).isNull();
        assertThat(exerciseResponse.muscleGroup()).isEqualTo("Chest \u00b7 Arms");
        assertThat(today.get(0).category()).isEqualTo("HEALTH");
    }

    @Test
    void toTodayExerciseUsesItemRepsAndDurationWhenDeclared() {
        Exercise ex = exercise("E1", "Plank", "HEALTH", "HOLD");
        WorkoutEntry workout = workout("W1", "Core", item(ex, 4, 8, 25, 30));
        MemberScheduleEntry entry = entry(TODAY, workout, "MANUAL");
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(schedule(MONTH, entry)));


        TodayExerciseResponse response = service.todayWorkouts(EMAIL, TODAY)
                .get(0).exercises().get(0);

        assertThat(response.category()).isEqualTo("HOLD");
        assertThat(response.durationSeconds()).isEqualTo(25);
        assertThat(response.reps()).isNull();
    }

    @Test
    void swapExerciseRejectsMissingSavedScheduleOnRestore() {
        Exercise ex = exercise("E1", "Push", "HEALTH", "REPS");
        WorkoutEntry workout = workout("W1", "Full Body", item(ex, 3, 10, null, 60));
        MemberScheduleEntry entry = entry(TODAY, workout, "SYSTEM");
        entry.setExerciseOverrides("{\"E1\":\"E2\"}");
        MemberSchedule monthSchedule = schedule(MONTH, entry);
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(monthSchedule), Optional.empty());

        assertThatThrownBy(() -> service.swapExercise(EMAIL, TODAY, "W1",
                SwapExerciseRequest.restoreOriginal("E1")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND))
                .hasMessageContaining("Schedule not found");
    }

    @Test
    void swapExerciseRejectsCompletedWorkout() {
        Exercise ex = exercise("E1", "Push", "HEALTH", "REPS");
        WorkoutEntry workout = workout("W1", "Full Body", item(ex, 3, 10, null, 60));
        MemberScheduleEntry entry = entry(TODAY, workout, "SYSTEM");
        entry.setStatus("COMPLETED");
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(schedule(MONTH, entry)));


        assertThatThrownBy(() -> service.swapExercise(EMAIL, TODAY, "W1",
                new SwapExerciseRequest("E1", "E2", null)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Completed workouts are read-only");
    }

    @Test
    void swapExerciseRejectsBlankWorkoutCodeAndMissingEntry() {
        assertThatThrownBy(() -> service.swapExercise(EMAIL, TODAY, "  ",
                new SwapExerciseRequest("E1", "E2", null)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void swapExerciseSavesReplacementAndRestoresOriginal() {
        Exercise e1 = exercise("E1", "Push", "HEALTH", "REPS");
        WorkoutEntry workout = workout("W1", "Full Body", item(e1, 3, 10, null, 60));
        MemberScheduleEntry entry = entry(TODAY, workout, "SYSTEM");
        MemberSchedule monthSchedule = schedule(MONTH, entry);
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(monthSchedule));
        when(regressions.isValidReplacement("E1", "E0")).thenReturn(true);
        when(regressions.isUnlocked("E0", MEMBER_ID)).thenReturn(true);

        service.swapExercise(EMAIL, TODAY, "W1", new SwapExerciseRequest("E1", "E0", null));
        assertThat(entry.getExerciseOverrides()).contains("E0");

        service.swapExercise(EMAIL, TODAY, "W1", SwapExerciseRequest.restoreOriginal("E1"));
        assertThat(entry.getExerciseOverrides()).isNull();
    }

    @Test
    void readOverridesIgnoresNonObjectAndNonTextualValues() {
        Exercise e1 = exercise("E1", "Push", "HEALTH", "REPS");
        WorkoutEntry workout = workout("W1", "Full Body", item(e1, 3, 10, null, 60));
        MemberScheduleEntry entry = entry(TODAY, workout, "MANUAL");
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(schedule(MONTH, entry)));


        List<String> rawValues = Arrays.asList(null, "   ", "[]", "123",
                "{\"A\":123,\"B\":\"E2\"}", "{bad json");
        for (String raw : rawValues) {
            entry.setExerciseOverrides(raw);
            List<TodayWorkoutResponse> today = service.todayWorkouts(EMAIL, TODAY);
            assertThat(today.get(0).exercises().get(0).exerciseCode()).isEqualTo("E1");
        }
    }

    // ------------------------------------------------------------- helper methods

    @Test
    void helperMethodsCoverRemainingBranches() throws Exception {
        // userById(null) and missing user.
        java.lang.reflect.Method userById = MemberScheduleService.class
                .getDeclaredMethod("userById", Long.class);
        userById.setAccessible(true);
        assertThat(userById.invoke(service, (Object) null)).isNull();
        assertThat(userById.invoke(service, 999L)).isNull();
        assertThat(userById.invoke(service, MEMBER_ID)).isSameAs(member);

        // findEntry with null/blank code.
        java.lang.reflect.Method findEntry = MemberScheduleService.class
                .getDeclaredMethod("findEntry", User.class, LocalDate.class, String.class);
        findEntry.setAccessible(true);
        assertThat(findEntry.invoke(service, member, TODAY, null)).isNull();
        assertThat(findEntry.invoke(service, (Object) null, TODAY, "  ")).isNull();

        // memberEquipment(null) and displayMinutes(null).
        java.lang.reflect.Method memberEquipment = MemberScheduleService.class
                .getDeclaredMethod("memberEquipment", User.class);
        memberEquipment.setAccessible(true);
        assertThat((List<?>) memberEquipment.invoke(service, (Object) null)).isEmpty();
        java.lang.reflect.Method displayMinutes = MemberScheduleService.class
                .getDeclaredMethod("displayMinutes", User.class);
        displayMinutes.setAccessible(true);
        assertThat(displayMinutes.invoke(service, (Object) null)).isEqualTo(30);

        // maxDaysPerWeek and weekSchedules via reflection.
        java.lang.reflect.Method maxDaysPerWeek = MemberScheduleService.class
                .getDeclaredMethod("maxDaysPerWeek", User.class);
        maxDaysPerWeek.setAccessible(true);
        assertThat(maxDaysPerWeek.invoke(service, member)).isEqualTo(3);
        java.lang.reflect.Method weekSchedules = MemberScheduleService.class
                .getDeclaredMethod("weekSchedules", User.class);
        weekSchedules.setAccessible(true);
        when(schedules.findByUserIdAndPlanMonth(MEMBER_ID, MONTH))
                .thenReturn(Optional.of(schedule(MONTH)));
        assertThat((List<?>) weekSchedules.invoke(service, member)).hasSize(1);

        // rhythmRule: null profile, no configured rule, and configured rule.
        java.lang.reflect.Method rhythmRule = MemberScheduleService.class
                .getDeclaredMethod("rhythmRule", User.class);
        rhythmRule.setAccessible(true);
        User noLevelUser = new User();
        noLevelUser.setId(99L);
        lenient().when(profiles.findByUserId(99L)).thenReturn(Optional.empty());
        assertThat(rhythmRule.invoke(service, noLevelUser)).isNull();
        assertThat(rhythmRule.invoke(service, member)).isNull();
        stubRhythmRule(rule(3, 4));
        assertThat((WeeklyRhythmRule) rhythmRule.invoke(service, member)).isNotNull();

        // templateComparator: distance to desired days and most recent tie-break.
        java.lang.reflect.Method comparator = MemberScheduleService.class
                .getDeclaredMethod("templateComparator", int.class);
        comparator.setAccessible(true);
        @SuppressWarnings("unchecked")
        Comparator<DailyPlanTemplate> cmp = (Comparator<DailyPlanTemplate>) comparator.invoke(service, 3);
        DailyPlanTemplate newer = template("NEW", 4);
        newer.setUpdatedAt(LocalDateTime.of(2026, 12, 10, 0, 0));
        DailyPlanTemplate older = template("OLD", 4);
        older.setUpdatedAt(LocalDateTime.of(2026, 11, 10, 0, 0));
        DailyPlanTemplate exact = template("EXACT", 3);
        exact.setUpdatedAt(LocalDateTime.of(2026, 1, 1, 0, 0));
        List<DailyPlanTemplate> sorted = List.of(older, newer, exact).stream().sorted(cmp).toList();
        assertThat(sorted).extracting(DailyPlanTemplate::getCode)
                .containsExactly("EXACT", "NEW", "OLD");

        // normaliseGoal via reflection.
        java.lang.reflect.Method normaliseGoal = MemberScheduleService.class
                .getDeclaredMethod("normaliseGoal", String.class);
        normaliseGoal.setAccessible(true);
        assertThat(normaliseGoal.invoke(service, (Object) null)).isEqualTo("HEALTH");
        assertThat(normaliseGoal.invoke(service, "  ")).isEqualTo("HEALTH");
        assertThat(normaliseGoal.invoke(service, " sKillS ")).isEqualTo("SKILLS");

        // primaryCategory, estimatedMinutes and secondsPerSet.
        java.lang.reflect.Method primaryCategory = MemberScheduleService.class
                .getDeclaredMethod("primaryCategory", WorkoutEntry.class);
        primaryCategory.setAccessible(true);
        Exercise health = exercise("H", "Health", "HEALTH", "REPS");
        Exercise skill = exercise("S", "Skill", "SKILL", "REPS");
        WorkoutEntry mixed = workout("MIX", "Mixed", item(health, 3, 10, null, 60));
        assertThat(primaryCategory.invoke(service, mixed)).isEqualTo("HEALTH");
        mixed.setExercises(List.of(item(skill, 3, 10, null, 60), item(health, 3, 10, null, 60)));
        assertThat(primaryCategory.invoke(service, mixed)).isEqualTo("SKILL");
        mixed.setExercises(List.of(new WorkoutExerciseItem(), item(health, 3, 10, null, 60)));
        assertThat(primaryCategory.invoke(service, mixed)).isEqualTo("HEALTH");

        java.lang.reflect.Method estimatedMinutes = MemberScheduleService.class
                .getDeclaredMethod("estimatedMinutes", WorkoutEntry.class);
        estimatedMinutes.setAccessible(true);
        assertThat(estimatedMinutes.invoke(service, workout("EMPTY", "Empty"))).isEqualTo(0);
        WorkoutExerciseItem repsItem = item(health, 3, 10, null, 60); // 3*30 + 2*60 = 210s
        WorkoutExerciseItem durationItem = item(health, 2, null, 45, 30); // 2*45 + 30 = 120s
        WorkoutExerciseItem fallbackItem = item(health, 1, 0, 0, 0); // exercise duration=40s
        WorkoutExerciseItem defaultItem = item(new Exercise(), 1, null, null, 0); // 30s
        WorkoutExerciseItem exerciseNull = new WorkoutExerciseItem();
        exerciseNull.setSets(2);
        exerciseNull.setRestSeconds(0); // 2*30 = 60s
        WorkoutEntry timed = new WorkoutEntry();
        timed.setCode("TIMED");
        timed.setExercises(Arrays.asList(null, repsItem, durationItem, fallbackItem,
                defaultItem, exerciseNull)); // total 210+120+40+30+60 = 460s -> 8 min
        assertThat(estimatedMinutes.invoke(service, timed)).isEqualTo(8);

        java.lang.reflect.Method secondsPerSet = MemberScheduleService.class
                .getDeclaredMethod("secondsPerSet", WorkoutExerciseItem.class);
        secondsPerSet.setAccessible(true);
        assertThat(secondsPerSet.invoke(service, repsItem)).isEqualTo(30);
        assertThat(secondsPerSet.invoke(service, durationItem)).isEqualTo(45);
        assertThat(secondsPerSet.invoke(service, fallbackItem)).isEqualTo(40);
        assertThat(secondsPerSet.invoke(service, defaultItem)).isEqualTo(30);

        // toJson(null/empty) via reflection.
        java.lang.reflect.Method toJson = MemberScheduleService.class
                .getDeclaredMethod("toJson", Map.class);
        toJson.setAccessible(true);
        assertThat(toJson.invoke(service, (Object) null)).isNull();
        assertThat(toJson.invoke(service, Map.of())).isNull();
        assertThat((String) toJson.invoke(service, Map.of("E1", "E2"))).contains("E2");

        // memberLevel / memberGoal / memberDaysPerWeek / declaredDaysPerWeek / minutes / goal.
        java.lang.reflect.Method memberLevel = MemberScheduleService.class
                .getDeclaredMethod("memberLevel", User.class);
        memberLevel.setAccessible(true);
        assertThat((Optional<String>) memberLevel.invoke(service, member)).contains("Beginner");
        java.lang.reflect.Method memberGoal = MemberScheduleService.class
                .getDeclaredMethod("memberGoal", User.class);
        memberGoal.setAccessible(true);
        assertThat((Optional<String>) memberGoal.invoke(service, member)).contains("HEALTH");
        profile.setGoals("  Build skill and learn the muscle-up ");
        assertThat((Optional<String>) memberGoal.invoke(service, member)).contains("SKILLS");
        profile.setGoals("   ");
        assertThat((Optional<String>) memberGoal.invoke(service, member)).isEmpty();
        profile.setGoals(null);
        assertThat((Optional<String>) memberGoal.invoke(service, member)).isEmpty();

        java.lang.reflect.Method memberDaysPerWeek = MemberScheduleService.class
                .getDeclaredMethod("memberDaysPerWeek", User.class);
        memberDaysPerWeek.setAccessible(true);
        assertThat(memberDaysPerWeek.invoke(service, member)).isEqualTo(3);
        when(planSettings.effectiveDaysPerWeek(PROFILE_ID)).thenReturn(4);
        assertThat(memberDaysPerWeek.invoke(service, member)).isEqualTo(4);
        when(planSettings.effectiveDaysPerWeek(PROFILE_ID)).thenReturn(0);
        profile.setDaysPerWeek(0);
        assertThat(memberDaysPerWeek.invoke(service, member)).isEqualTo(0);
        profile.setDaysPerWeek(3);

        java.lang.reflect.Method declaredDaysPerWeek = MemberScheduleService.class
                .getDeclaredMethod("declaredDaysPerWeek", User.class);
        declaredDaysPerWeek.setAccessible(true);
        when(planSettings.declaredDaysPerWeek(PROFILE_ID)).thenReturn(5);
        assertThat(declaredDaysPerWeek.invoke(service, member)).isEqualTo(5);
        when(planSettings.declaredDaysPerWeek(PROFILE_ID)).thenReturn(0);
        assertThat(declaredDaysPerWeek.invoke(service, member)).isEqualTo(3);

        java.lang.reflect.Method memberMinutes = MemberScheduleService.class
                .getDeclaredMethod("memberMinutesPerSession", User.class);
        memberMinutes.setAccessible(true);
        assertThat(memberMinutes.invoke(service, member)).isEqualTo(45);
        profile.setMinutesPerSession(0);
        assertThat(memberMinutes.invoke(service, member)).isEqualTo(0);

        java.lang.reflect.Method displayGoal = MemberScheduleService.class
                .getDeclaredMethod("displayGoal", User.class);
        displayGoal.setAccessible(true);
        profile.setGoals("SKILLS");
        assertThat(displayGoal.invoke(service, member)).isEqualTo("SKILL");
        profile.setGoals("HEALTH");
        assertThat(displayGoal.invoke(service, member)).isEqualTo("HEALTH");

        // currentTemplate and displayMinutes fallback to template minutes.
        java.lang.reflect.Method currentTemplate = MemberScheduleService.class
                .getDeclaredMethod("currentTemplate", User.class);
        currentTemplate.setAccessible(true);
        assertThat(currentTemplate.invoke(service, member)).isNull();
        DailyPlanTemplate minutePlan = template("PLAN_MIN", 3);
        minutePlan.setEstimatedMinutesPerSession(60);
        when(templates.findAll()).thenReturn(List.of(minutePlan));
        assertThat(((DailyPlanTemplate) currentTemplate.invoke(service, member)).getCode())
                .isEqualTo("PLAN_MIN");
        assertThat(displayMinutes.invoke(service, member)).isEqualTo(60);
    }



    /** Compliance service dùng adapter thật cho adaptStrict nhưng nới write gate cho fixture cũ. */
    private DailyPlanComplianceService lenientCompliance() {
        return new DailyPlanComplianceService(equipmentAdapter, variantResolver, exercises) {
            @Override public java.util.List<String> allowedEquipment(java.util.Collection<String> owned) {
                return com.calishealth.dtos.EquipmentCodes.ALL;
            }
            @Override public boolean isAllowed(String ex, java.util.Collection<String> owned) { return true; }
            @Override public boolean exerciseAllowed(com.calishealth.models.Exercise ex, java.util.Collection<String> owned) { return true; }
            @Override public boolean allExercisesAllowed(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned) { return true; }
            @Override public boolean isSystemCompliant(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned, Long id) { return true; }
            @Override public com.calishealth.models.WorkoutEntry resolveCompliantWorkout(
                    com.calishealth.models.WorkoutEntry base, com.calishealth.models.WorkoutEntry variant,
                    java.util.Collection<String> owned, Long id) { return variant != null ? variant : base; }
            @Override public java.util.Map<String, com.calishealth.models.WorkoutEntry> resolveCompliantVariants(
                    java.util.Collection<com.calishealth.models.WorkoutEntry> bases,
                    com.calishealth.models.DailyPlanTemplate template,
                    java.util.Collection<String> owned, Long id) {
                java.util.Map<String, com.calishealth.models.WorkoutEntry> candidates = variantResolver.resolveAll(bases, template, allowedEquipment(owned));
                java.util.Map<String, com.calishealth.models.WorkoutEntry> map = new java.util.LinkedHashMap<>();
                if (bases == null) return map;
                for (com.calishealth.models.WorkoutEntry base : bases) {
                    if (base == null || base.getCode() == null) continue;
                    com.calishealth.models.WorkoutEntry chosen = candidates == null ? null : candidates.get(base.getCode());
                    if (chosen == null) chosen = base;
                    if (chosen != null) map.put(base.getCode(), chosen);
                }
                return map;
            }
        };
    }
    /** Compliance service nghiêm ngặt cho các test kiểm tra lọc dụng cụ. */
    private DailyPlanComplianceService strictCompliance() {
        return new DailyPlanComplianceService(equipmentAdapter, variantResolver, exercises);
    }
    private DailyPlanComplianceService detailDropCompliance() {
        return new DailyPlanComplianceService(equipmentAdapter, variantResolver, exercises) {
            @Override public AdaptationResult adaptStrict(WorkoutEntry w, java.util.Collection<String> owned, Long id) {
                return new AdaptationResult(Map.of(), Map.of(), Set.of("E1"));
            }
        };
    }
}
