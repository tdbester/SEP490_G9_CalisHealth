package com.calishealth.service;

import com.calishealth.dtos.MemberScheduleDtos.AvailableWorkoutResponse;
import com.calishealth.dtos.MemberScheduleDtos.MemberScheduleResponse;
import com.calishealth.dtos.MemberScheduleDtos.PlanInfoResponse;
import com.calishealth.dtos.MemberScheduleDtos.SaveScheduleRequest;
import com.calishealth.dtos.MemberScheduleDtos.SaveWeekRequest;
import com.calishealth.dtos.MemberScheduleDtos.ScheduleEntryRequest;
import com.calishealth.dtos.MemberScheduleDtos.ScheduleEntryResponse;
import com.calishealth.dtos.MemberScheduleDtos.SuggestedDayResponse;
import com.calishealth.dtos.MemberScheduleDtos.SuggestedWeekResponse;
import com.calishealth.dtos.MemberScheduleDtos.TodayWorkoutResponse;
import com.calishealth.dtos.MemberScheduleDtos.WeekRuleResponse;
import com.calishealth.models.DailyPlanDay;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.Exercise;
import com.calishealth.models.ExerciseMuscleGroup;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSchedule;
import com.calishealth.models.MemberScheduleEntry;
import com.calishealth.models.MuscleGroup;
import com.calishealth.models.User;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberScheduleRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MemberScheduleServiceTest {
    @Mock private MemberScheduleRepository schedules;
    @Mock private WorkoutRepository workouts;
    @Mock private DailyPlanTemplateRepository templates;
    @Mock private MemberProfileRepository profiles;
    @Mock private UserRepository users;
    @Mock private MemberPlanSettingsService planSettings;
    @Mock private com.calishealth.service.EquipmentAdapterService equipmentAdapter;
    @Mock private WorkoutVariantResolver variantResolver;
    private WeeklySchedulePlanner planner;
    private MemberScheduleService service;

    private static final String EMAIL = "member@example.test";

    private static User member() {
        User user = new User();
        user.setId(7L);
        user.setEmail(EMAIL);
        return user;
    }

    private static LocalDate mondayOfThisWeek() {
        return LocalDate.now().with(DayOfWeek.MONDAY);
    }

    /**
     * Các tháng mà tuần hiện tại chạm tới — 1 hoặc 2 tháng.
     *
     * <p>Tuần luôn bắt đầu từ thứ 2 nên nếu hôm nay là cuối tháng thì tuần
     * tràn sang tháng sau. Test cần stub cả hai tháng, nếu không service sẽ tạo
     * lịch mới cho tháng không được stub và các assert sẽ nhìn vào lịch rỗng.</p>
     */
    private static List<LocalDate> monthsOfCurrentWeek() {
        LocalDate monday = mondayOfThisWeek();
        return List.of(monday.withDayOfMonth(1), monday.plusDays(6).withDayOfMonth(1))
                .stream().distinct().toList();
    }

    /**
     * Stub lịch cho mọi tháng của tuần hiện tại và trả về map tháng -> lịch.
     */
    private Map<LocalDate, MemberSchedule> stubWeekSchedules() {
        Map<LocalDate, MemberSchedule> byMonth = new LinkedHashMap<>();
        long id = 1L;
        for (LocalDate month : monthsOfCurrentWeek()) {
            MemberSchedule s = schedule(id++, month);
            lenient().when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(s));
            byMonth.put(month, s);
        }
        lenient().when(schedules.save(any(MemberSchedule.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        lenient().when(schedules.saveAndFlush(any(MemberSchedule.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        return byMonth;
    }

    /** Lịch đã stub tương ứng với tháng chứa {@code date}. */
    private MemberSchedule stubbedScheduleFor(Map<LocalDate, MemberSchedule> byMonth, LocalDate date) {
        return byMonth.get(date.withDayOfMonth(1));
    }

    /**
     * Ngày trong tuần này nhưng CHƯA trôi qua.
     *
     * <p>Service bỏ qua các entry của ngày đã qua (lịch sử không được sửa), nên
     * test phải chọn ngày tương lai. Nếu luôn dùng thứ 2 của tuần thì test chỉ
     * đúng khi chạy vào thứ 2 — kể từ thứ 3 trở đi entry bị lọc mất.
     */
    private static LocalDate upcomingDayOfThisWeek() {
        LocalDate today = LocalDate.now();
        LocalDate monday = today.with(DayOfWeek.MONDAY);
        for (int offset = 0; offset < 7; offset += 1) {
            LocalDate candidate = monday.plusDays(offset);
            if (candidate.isAfter(today)) {
                return candidate;
            }
        }
        return today;
    }

    private static Exercise exercise(String code, String name, String type, String category) {
        Exercise exercise = new Exercise();
        exercise.setCode(code);
        exercise.setName(name);
        exercise.setType(type);
        exercise.setCategory(category);
        exercise.setDefaultReps(10);
        exercise.setDuration(45);
        return exercise;
    }

    private static ExerciseMuscleGroup link(Exercise exercise, MuscleGroup group) {
        ExerciseMuscleGroup link = new ExerciseMuscleGroup();
        link.setExercise(exercise);
        link.setMuscleGroup(group);
        return link;
    }

    private static MuscleGroup muscleGroup(String name) {
        MuscleGroup group = new MuscleGroup();
        group.setName(name);
        return group;
    }

    private static WorkoutEntry workout(String code, String name, String level, boolean active,
                                         WorkoutExerciseItem... items) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setId((long) code.hashCode());
        workout.setCode(code);
        workout.setName(name);
        workout.setLevel(level);
        workout.setSystem(true);
        workout.setType("WORKOUT");
        workout.setTemplateStatus(active ? "PUBLISHED" : "DRAFT");
        workout.setExercises(List.of(items));
        return workout;
    }

    private static WorkoutExerciseItem item(Exercise exercise, int sets, Integer reps, Integer duration, int rest) {
        WorkoutExerciseItem item = new WorkoutExerciseItem();
        item.setExercise(exercise);
        item.setSets(sets);
        item.setReps(reps);
        item.setDurationSeconds(duration);
        item.setRestSeconds(rest);
        return item;
    }

    private static MemberSchedule schedule(long id, LocalDate month) {
        MemberSchedule schedule = new MemberSchedule();
        schedule.setId(id);
        schedule.setUser(member());
        schedule.setPlanMonth(month.withDayOfMonth(1));
        return schedule;
    }

    private static MemberScheduleEntry entry(long id, LocalDate date, WorkoutEntry workout, int order, String status) {
        MemberScheduleEntry entry = new MemberScheduleEntry();
        entry.setId(id);
        entry.setScheduleDate(date);
        entry.setWorkout(workout);
        entry.setOrderInDay(order);
        entry.setStatus(status);
        return entry;
    }

    private void stubUser() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member()));
    }

    private void stubProfile(String level, int daysPerWeek) {
        MemberProfile profile = new MemberProfile();
        profile.setUser(member());
        profile.setDaysPerWeek(daysPerWeek);
        if (level != null) {
            FitnessLevel fitnessLevel = new FitnessLevel();
            fitnessLevel.setName(level);
            profile.setFitnessLevel(fitnessLevel);
        }
        lenient().when(profiles.findByUserId(7L)).thenReturn(Optional.of(profile));
    }

    @BeforeEach
    void setUp() {
        planner = new WeeklySchedulePlanner(templates, mock(com.calishealth.repository.WeeklyRhythmRuleRepository.class),
                mock(ExerciseRepository.class), equipmentAdapter,
                variantResolver, complianceWithStrictAdapter());
        service = new MemberScheduleService(schedules, workouts, templates, profiles, users,
                mock(ExerciseRepository.class), mock(WorkoutRegressionService.class), planner, planSettings,
                equipmentAdapter,
                mock(com.calishealth.repository.SurveySessionRepository.class),
                variantResolver, complianceWithStrictAdapter(), mock(com.calishealth.repository.TodayTrainingRepository.class));
        // Chua co ban ghi cau hinh -> so buoi/tuan lay tu ho so.
        lenient().when(planSettings.effectiveDaysPerWeek(anyLong())).thenReturn(0);
        // Khong co variant phu hop -> dung workout goc cua template.
        lenient().when(variantResolver.resolveAll(any(), any(), any())).thenReturn(Map.of());
    }
    private void stubProfileEmpty() {
        lenient().when(profiles.findByUserId(7L)).thenReturn(Optional.empty());
    }

    private static DailyPlanTemplate template(long id, String code, String level, int daysPerWeek, boolean active) {
        DailyPlanTemplate template = new DailyPlanTemplate();
        template.setId(id);
        template.setCode(code);
        template.setName("Plan " + code);
        template.setLevel(level);
        template.setDaysPerWeek(daysPerWeek);
        template.setActive(active);
        template.setUpdatedAt(LocalDateTime.of(2026, 1, 1, 0, 0));
        return template;
    }

    // ------------------------------------------------------------ availableWorkouts

    @Test
    @DisplayName("Sidebar workout: không có template CM phù hợp -> không trả workout library")
    void availableWorkoutsFiltersNonSystemAndDraft() {
        stubUser();
        stubProfileEmpty();
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "HEALTH", "REPS");
        WorkoutEntry published = workout("W1", "Full Body", "Beginner", true,
                item(pushUp, 3, 10, null, 60));
        lenient().when(workouts.findAll()).thenReturn(List.of(published));
        lenient().when(templates.findAll()).thenReturn(List.of());

        assertTrue(service.availableWorkouts(EMAIL).isEmpty());
    }

    @Test
    @DisplayName("Sidebar workout: chỉ trả workout trong template, không lọc library theo level")
    void availableWorkoutsFiltersByMemberLevel() {
        stubUser();
        stubProfile("Advanced", 3);
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "HEALTH", "REPS");
        WorkoutEntry beginner = workout("W1", "Beginner Plan", "Beginner", true,
                item(pushUp, 3, 10, null, 60));
        WorkoutEntry advanced = workout("W2", "Advanced Plan", "Advanced", true,
                item(pushUp, 3, 10, null, 60));

        lenient().when(workouts.findAll()).thenReturn(List.of(beginner, advanced));
        lenient().when(templates.findAll()).thenReturn(List.of());

        List<AvailableWorkoutResponse> cards = service.availableWorkouts(EMAIL);

        assertEquals(0, cards.size(), "Không có template -> sidebar rỗng, không fallback library");
    }

    @Test
    @DisplayName("Sidebar workout: chỉ trả workout nằm trong template đã duyệt")
    void availableWorkoutsRestrictsToPlannedCodes() {
        stubUser();
        stubProfile("Beginner", 3);
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "HEALTH", "REPS");
        WorkoutEntry inPlan = workout("W1", "In Plan", "Beginner", true, item(pushUp, 3, 10, null, 60));
        WorkoutEntry notInPlan = workout("W2", "Not In Plan", "Beginner", true, item(pushUp, 3, 10, null, 60));

        DailyPlanTemplate plan = template(1L, "PLAN_BEG_3", "Beginner", 3, true);
        DailyPlanDay day = new DailyPlanDay();
        day.setDayNumber(1);
        day.setWorkout(inPlan);
        plan.setDays(List.of(day));

        when(workouts.findAll()).thenReturn(List.of(inPlan, notInPlan));
        lenient().when(templates.findAll()).thenReturn(List.of(plan));

        List<AvailableWorkoutResponse> cards = service.availableWorkouts(EMAIL);

        assertEquals(1, cards.size());
        assertEquals("W1", cards.get(0).code());
    }

    @Test
    @DisplayName("Sidebar workout: bỏ workout template không còn hợp dụng cụ member")
    void availableWorkoutsDropsWorkoutsMissingEquipment() {
        stubUser();
        MemberProfile profile = new MemberProfile();
        profile.setUser(member());
        profile.setDaysPerWeek(2);
        profile.setAvailableEquipment(com.calishealth.dtos.EquipmentCodes.toJson(
                List.of("PULL_UP_BAR")));
        FitnessLevel beginnerLevel = new FitnessLevel();
        beginnerLevel.setName("Beginner");
        profile.setFitnessLevel(beginnerLevel);
        lenient().when(profiles.findByUserId(7L)).thenReturn(Optional.of(profile));

        Exercise pushUp = exercise("PUSH_UP", "Push-up", "HEALTH", "REPS");
        Exercise dip = exercise("EX_DIP", "Parallel bar dip", "HEALTH", "REPS");
        WorkoutEntry usable = workout("W1", "Bodyweight Push", "Beginner", true,
                item(pushUp, 3, 10, null, 60));
        WorkoutEntry unusable = workout("W2", "Dip Session", "Beginner", true,
                item(dip, 3, 8, null, 60));

        DailyPlanTemplate plan = template(1L, "PLAN_BEG_2", "Beginner", 2, true);
        DailyPlanDay first = new DailyPlanDay();
        first.setDayNumber(1);
        first.setWorkout(usable);
        DailyPlanDay second = new DailyPlanDay();
        second.setDayNumber(2);
        second.setWorkout(unusable);
        plan.setDays(List.of(first, second));

        when(workouts.findAll()).thenReturn(List.of(usable, unusable));
        lenient().when(templates.findAll()).thenReturn(List.of(plan));
        lenient().when(equipmentAdapter.adapt(eq(usable), any(), eq(7L), eq(true)))
                .thenReturn(com.calishealth.dtos.EquipmentDtos.AdaptationResult.empty());
        lenient().when(equipmentAdapter.adapt(eq(unusable), any(), eq(7L), eq(true)))
                .thenReturn(new com.calishealth.dtos.EquipmentDtos.AdaptationResult(
                        java.util.Map.of(), java.util.Map.of(), java.util.Set.of("EX_DIP")));
        service = new MemberScheduleService(schedules, workouts, templates, profiles, users,
                mock(ExerciseRepository.class), mock(WorkoutRegressionService.class), planner, planSettings,
                equipmentAdapter,
                mock(com.calishealth.repository.SurveySessionRepository.class),
                variantResolver, complianceWithStrictAdapter(), mock(com.calishealth.repository.TodayTrainingRepository.class));

        List<AvailableWorkoutResponse> cards = service.availableWorkouts(EMAIL);

        assertEquals(1, cards.size());
        assertEquals("W1", cards.get(0).code());
    }

    @Test
    @DisplayName("Sidebar workout: member chưa có level và không có template -> rỗng")
    void availableWorkoutsReturnsAllWhenLevelUnknown() {
        stubUser();
        stubProfileEmpty();
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "HEALTH", "REPS");
        WorkoutEntry beginner = workout("W1", "Beginner Plan", "Beginner", true, item(pushUp, 3, 10, null, 60));
        WorkoutEntry advanced = workout("W2", "Advanced Plan", "Advanced", true, item(pushUp, 3, 10, null, 60));

        lenient().when(workouts.findAll()).thenReturn(List.of(beginner, advanced));
        lenient().when(templates.findAll()).thenReturn(List.of());

        assertEquals(0, service.availableWorkouts(EMAIL).size());
    }

    @Test
    @DisplayName("Sidebar workout: badge lấy mục tiêu của profile, không suy từ bài tập")
    void availableWorkoutsPrefersSkillCategory() {
        stubUser();
        MemberProfile profile = new MemberProfile();
        profile.setUser(member());
        profile.setDaysPerWeek(3);
        profile.setGoals("SKILLS");
        FitnessLevel level = new FitnessLevel();
        level.setName("Beginner");
        profile.setFitnessLevel(level);
        lenient().when(profiles.findByUserId(7L)).thenReturn(Optional.of(profile));

        Exercise pushUp = exercise("PUSH_UP", "Push-up", "HEALTH", "REPS");
        Exercise handstand = exercise("HANDSTAND", "Handstand", "SKILL", "REPS");
        WorkoutEntry mixed = workout("W1", "Mixed", "Beginner", true,
                item(pushUp, 3, 10, null, 60), item(handstand, 3, 5, null, 60));
        DailyPlanTemplate plan = template(1L, "PLAN_SKILL", "Beginner", 3, true);
        plan.setGoal("SKILLS");
        DailyPlanDay day = new DailyPlanDay();
        day.setDayNumber(1);
        day.setWorkout(mixed);
        plan.setDays(List.of(day));

        when(workouts.findAll()).thenReturn(List.of(mixed));
        lenient().when(templates.findAll()).thenReturn(List.of(plan));

        List<AvailableWorkoutResponse> cards = service.availableWorkouts(EMAIL);

        assertEquals(1, cards.size());
        assertEquals("SKILL", cards.get(0).category());
        assertEquals(List.of("HEALTH", "SKILL"), cards.get(0).categories());
    }

    @Test
    @DisplayName("Sidebar workout: member không tồn tại -> 401")
    void availableWorkoutsRejectsUnknownAccount() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.empty());

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class, () -> service.availableWorkouts(EMAIL));
        assertEquals(HttpStatus.UNAUTHORIZED, error.getStatusCode());
    }

    // ------------------------------------------------------------------ planInfo

    @Test
    @DisplayName("Plan info: chọn template khớp level và số buổi/tuần")
    void planInfoPicksExactTemplate() {
        stubUser();
        stubProfile("Beginner", 3);
        DailyPlanTemplate exact = template(1L, "PLAN_BEG_3", "Beginner", 3, true);
        DailyPlanTemplate other = template(2L, "PLAN_BEG_4", "Beginner", 4, true);
        DailyPlanTemplate wrongLevel = template(3L, "PLAN_ADV_3", "Advanced", 3, true);
        DailyPlanTemplate inactive = template(4L, "PLAN_BEG_2", "Beginner", 2, false);

        lenient().when(templates.findAll()).thenReturn(List.of(exact, other, wrongLevel, inactive));

        PlanInfoResponse info = service.planInfo(EMAIL).orElseThrow();

        assertEquals("PLAN_BEG_3", info.templateCode());
        assertEquals("Beginner", info.level());
        assertEquals(3, info.daysPerWeek());
        assertEquals(LocalDate.now().getYear(), info.year());
    }

    @Test
    @DisplayName("Plan info: không có template khớp chính xác -> lấy template gần nhất")
    void planInfoFallsBackToClosestDays() {
        stubUser();
        stubProfile("Beginner", 3);
        DailyPlanTemplate twoDays = template(1L, "PLAN_BEG_2", "Beginner", 2, true);
        DailyPlanTemplate fourDays = template(2L, "PLAN_BEG_4", "Beginner", 4, true);

        lenient().when(templates.findAll()).thenReturn(List.of(twoDays, fourDays));

        // |2-3| == |4-3| -> tie, chọn theo MOST_RECENT_TEMPLATE (updatedAt mới hơn).
        assertEquals("PLAN_BEG_4", service.planInfo(EMAIL).orElseThrow().templateCode());
    }

    @Test
    @DisplayName("Plan info: số buổi hiển thị theo template thật, không vượt quá survey")
    void planInfoKeepsSurveyDaysPerWeek() {
        stubUser();
        stubProfile("Beginner", 3);
        // Template chỉ có 2 buổi/tuần nhưng member chọn 3 ở survey.
        DailyPlanTemplate twoDays = template(1L, "PLAN_BEG_2", "Beginner", 2, true);
        DailyPlanDay first = new DailyPlanDay();
        first.setDayNumber(1);
        first.setWorkout(workout("W1", "First", "Beginner", true));
        DailyPlanDay second = new DailyPlanDay();
        second.setDayNumber(2);
        second.setWorkout(workout("W2", "Second", "Beginner", true));
        twoDays.setDays(List.of(first, second));
        lenient().when(templates.findAll()).thenReturn(List.of(twoDays));

        PlanInfoResponse info = service.planInfo(EMAIL).orElseThrow();

        // Số buổi/tuần hiển thị = 3 (member chọn ở survey), còn danh sách ngày là
        // các ngày thật của template (2) — không lặp workout để "đội" số buổi.
        assertEquals(3, info.daysPerWeek());
        assertEquals(2, info.days().size());
    }

    @Test
    @DisplayName("Plan info: cùng level + số buổi -> lấy template cập nhật mới nhất")
    void planInfoPrefersMostRecentlyUpdatedTemplate() {
        stubUser();
        stubProfile("Beginner", 3);
        DailyPlanTemplate older = template(1L, "PLAN_OLD", "Beginner", 3, true);
        older.setUpdatedAt(LocalDateTime.of(2026, 1, 1, 0, 0));
        DailyPlanTemplate newer = template(2L, "PLAN_NEW", "Beginner", 3, true);
        newer.setUpdatedAt(LocalDateTime.of(2026, 6, 1, 0, 0));

        lenient().when(templates.findAll()).thenReturn(List.of(older, newer));

        assertEquals("PLAN_NEW", service.planInfo(EMAIL).orElseThrow().templateCode());
    }

    @Test
    @DisplayName("Plan info: không có template active -> rỗng")
    void planInfoReturnsEmptyWhenNoActiveTemplate() {
        stubUser();
        stubProfile("Beginner", 3);
        lenient().when(templates.findAll()).thenReturn(List.of(template(1L, "PLAN", "Beginner", 3, false)));

        assertTrue(service.planInfo(EMAIL).isEmpty());
    }

    @Test
    @DisplayName("Plan info: danh sách ngày tập sắp theo Day 1..N, bỏ qua ngày chưa gắn workout")    void planInfoListsTemplateDaysInOrder() {
        stubUser();
        stubProfile("Beginner", 3);
        DailyPlanTemplate plan = template(1L, "PLAN", "Beginner", 3, true);

        DailyPlanDay second = new DailyPlanDay();
        second.setDayNumber(2);
        second.setWorkout(workout("W2", "Second", "Beginner", true));
        DailyPlanDay first = new DailyPlanDay();
        first.setDayNumber(1);
        first.setWorkout(workout("W1", "First", "Beginner", true));
        DailyPlanDay empty = new DailyPlanDay();
        empty.setDayNumber(3);
        plan.setDays(List.of(second, first, empty));

        lenient().when(templates.findAll()).thenReturn(List.of(plan));

        PlanInfoResponse info = service.planInfo(EMAIL).orElseThrow();

        assertEquals(2, info.days().size());
        assertEquals(1, info.days().get(0).dayNumber());
        assertEquals("W1", info.days().get(0).workoutCode());
        assertEquals(2, info.days().get(1).dayNumber());
    }

    // ------------------------------------------------------------------ weekRule

    @Test
    @DisplayName("Week rule: tuần chạy từ thứ 2 đến chủ nhật")
    void weekRuleUsesMondayToSunday() {
        stubUser();
        stubProfile("Beginner", 3);
        LocalDate monday = mondayOfThisWeek();
        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.empty());

        WeekRuleResponse rule = service.weekRule(EMAIL);

        assertEquals(monday, rule.weekStart());
        assertEquals(monday.plusDays(6), rule.weekEnd());
        assertEquals(3, rule.maxDaysPerWeek());
        assertEquals(0, rule.usedDays());
        assertEquals(0, rule.usedWorkouts());
        assertFalse(rule.daysLimitReached());
        assertTrue(rule.entries().isEmpty());
    }

    @Test
    @DisplayName("Week rule: đếm số ngày tập và số workout trong tuần")
    void weekRuleCountsUsedDaysAndWorkouts() {
        stubUser();
        stubProfile("Beginner", 3);
        LocalDate monday = mondayOfThisWeek();
        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true);

        MemberSchedule current = schedule(1L, monday);
        current.setEntries(List.of(
                entry(1L, monday, w, 0, "PENDING"),
                entry(2L, monday, w, 1, "PENDING"),
                entry(3L, monday.plusDays(1), w, 0, "PENDING")));

        when(schedules.findByUserIdAndPlanMonth(7L, monday.withDayOfMonth(1)))
                .thenReturn(Optional.of(current));

        WeekRuleResponse rule = service.weekRule(EMAIL);

        assertEquals(2, rule.usedDays());
        assertEquals(3, rule.usedWorkouts());
        assertEquals(3, rule.entries().size());
        assertFalse(rule.daysLimitReached());
    }

    @Test
    @DisplayName("Week rule: đã đủ số ngày cho phép -> daysLimitReached = true")
    void weekRuleFlagsLimitReached() {
        stubUser();
        stubProfile("Beginner", 2);
        LocalDate monday = mondayOfThisWeek();
        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true);

        MemberSchedule current = schedule(1L, monday);
        current.setEntries(List.of(
                entry(1L, monday, w, 0, "PENDING"),
                entry(2L, monday.plusDays(1), w, 0, "PENDING")));

        when(schedules.findByUserIdAndPlanMonth(7L, monday.withDayOfMonth(1)))
                .thenReturn(Optional.of(current));

        assertTrue(service.weekRule(EMAIL).daysLimitReached());
    }

    @Test
    @DisplayName("Week rule: template cũ nhiều buổi hơn không được ép hạn mức")
    void weekRuleUsesProfileLimitNotStaleTemplate() {
        stubUser();
        stubProfile("Beginner", 2);
        LocalDate monday = mondayOfThisWeek();
        MemberSchedule current = schedule(1L, monday);
        current.setTemplate(template(1L, "PLAN", "Beginner", 5, true));

        when(schedules.findByUserIdAndPlanMonth(7L, monday.withDayOfMonth(1)))
                .thenReturn(Optional.of(current));

        assertEquals(2, service.weekRule(EMAIL).maxDaysPerWeek());
    }

    @Test
    @DisplayName("Week rule: profile không khai báo số buổi -> chưa có hạn mức (0)")
    void weekRuleUsesDefaultMaxDays() {
        stubUser();
        stubProfileEmpty();
        LocalDate monday = mondayOfThisWeek();
        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.empty());

        assertEquals(0, service.weekRule(EMAIL).maxDaysPerWeek());
    }

    @Test
    @DisplayName("Week rule: account không tồn tại -> 401")
    void weekRuleRejectsUnknownAccount() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.empty());

        assertThrows(ResponseStatusException.class, () -> service.weekRule(EMAIL));
    }

    // ------------------------------------------------------------------ suggestedWeek

    /**
     * Template 3 ngày/tuần với 3 workout, dùng chung cho các test gợi ý.
     */
    /** Template 2 ngày/tuần (W1, W2) cho test hạn mức. */
    private DailyPlanTemplate twoDayPlan() {
        DailyPlanTemplate plan = template(2L, "PLAN2", "Beginner", 2, true);
        List<DailyPlanDay> days = new java.util.ArrayList<>();
        for (int i = 1; i <= 2; i++) {
            DailyPlanDay day = new DailyPlanDay();
            day.setDayNumber(i);
            day.setWorkout(workout("W" + i, "Workout " + i, "Beginner", true));
            days.add(day);
        }
        plan.setDays(days);
        return plan;
    }

    private DailyPlanTemplate threeDayPlan() {        DailyPlanTemplate plan = template(1L, "PLAN", "Beginner", 3, true);
        List<DailyPlanDay> days = new java.util.ArrayList<>();
        for (int i = 1; i <= 3; i++) {
            DailyPlanDay day = new DailyPlanDay();
            day.setDayNumber(i);
            day.setWorkout(workout("W" + i, "Workout " + i, "Beginner", true));
            days.add(day);
        }
        plan.setDays(days);
        return plan;
    }

    /**
     * Cố định "hôm nay" cho {@link WeeklyRhythm} để test gợi ý chạy đúng
     * bất kể hôm nay là thứ mấy.
     *
     * @param today ngày được coi là hôm nay (mốc giờ Việt Nam)
     * @return mock của {@link WeeklyRhythm} — caller phải đóng lại
     */
    private org.mockito.MockedStatic<WeeklyRhythm> pinToday(LocalDate today) {
        org.mockito.MockedStatic<WeeklyRhythm> rhythm =
                mockStatic(WeeklyRhythm.class, org.mockito.Mockito.CALLS_REAL_METHODS);
        rhythm.when(WeeklyRhythm::today).thenReturn(today);
        rhythm.when(() -> WeeklyRhythm.weekStart(today)).thenReturn(today.with(DayOfWeek.MONDAY));
        rhythm.when(() -> WeeklyRhythm.weekEnd(today))
                .thenReturn(today.with(DayOfWeek.MONDAY).plusDays(6));
        return rhythm;
    }

    @Test
    @DisplayName("Gợi ý tuần: các ngày gợi ý nằm đúng thứ trong tuần của kế hoạch")
    void suggestedWeekReturnsTemplateDays() {
        stubUser();
        stubProfile("Beginner", 3);
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));
        when(workouts.findAll()).thenReturn(List.of(
                workout("W1", "Workout 1", "Beginner", true),
                workout("W2", "Workout 2", "Beginner", true),
                workout("W3", "Workout 3", "Beginner", true)));
        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.empty());

        // Hôm nay là thứ 2 -> chưa ngày nào của kế hoạch đã trôi qua.
        LocalDate monday = LocalDate.of(2026, 12, 7);
        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(monday)) {
            SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL);

            assertTrue(suggestion.hasSuggestion());
            assertTrue(suggestion.mismatchedPastDays().isEmpty());
            assertEquals(3, suggestion.days().size());

            // 3 ngày trong tuần -> rải vào thứ 2, thứ 4, thứ 6.
            assertEquals(monday, suggestion.days().get(0).date());
            assertEquals("MON", suggestion.days().get(0).weekday());
            assertEquals("W1", suggestion.days().get(0).workoutCode());
            assertEquals(monday.plusDays(2), suggestion.days().get(1).date());
            assertEquals("WED", suggestion.days().get(1).weekday());
            assertEquals("W2", suggestion.days().get(1).workoutCode());
            assertEquals(monday.plusDays(4), suggestion.days().get(2).date());
            assertEquals("FRI", suggestion.days().get(2).weekday());
            assertEquals("W3", suggestion.days().get(2).workoutCode());
        }
    }

    @Test
    @DisplayName("Gợi ý tuần: ngày đã trôi qua dồn sang ngày trống gần nhất phía sau")
    void suggestedWeekRollsPastDaysForward() {
        stubUser();
        stubProfile("Beginner", 3);

        WorkoutEntry w1 = workout("W1", "Workout 1", "Beginner", true);
        MemberSchedule current = schedule(1L, LocalDate.of(2026, 12, 1));
        // Member đã tập buổi ở thứ hai (ngày đã trôi qua) -> gợi ý đầu tiên
        // phải dồn sang ngày trống gần nhất phía sau.
        current.setEntries(List.of(entry(1L, LocalDate.of(2026, 12, 7), w1, 0, "PENDING")));

        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.of(current));
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));
        when(workouts.findAll()).thenReturn(List.of(
                w1,
                workout("W2", "Workout 2", "Beginner", true),
                workout("W3", "Workout 3", "Beginner", true)));

        // Hôm nay là thứ 5 -> thứ 2 (ngày gợi ý đầu) đã trôi qua.
        LocalDate today = LocalDate.of(2026, 12, 10);
        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL);

            assertEquals(2, suggestion.days().size(),
                    "Buổi đã tập ở ngày đã trôi qua thì không gợi ý lại");
            for (SuggestedDayResponse day : suggestion.days()) {
                assertFalse(day.inPast(), "Ngày gợi ý sau khi dồn không được nằm trong quá khứ");
                assertFalse(day.date().isBefore(today));
            }
            // Buổi W2 (thứ 4) đã trôi qua -> dồn sang thứ 5 (hôm nay).
            assertEquals(today, suggestion.days().get(0).date());
            assertEquals("W2", suggestion.days().get(0).workoutCode());
            // Buổi W3 (thứ 6) chưa qua -> giữ nguyên thứ 6.
            assertEquals(LocalDate.of(2026, 12, 11), suggestion.days().get(1).date());
            assertEquals("W3", suggestion.days().get(1).workoutCode());
        }
    }

    @Test
    @DisplayName("Gợi ý tuần: ngày đã trôi qua chưa xếp gì -> dồn sang ngày trống phía sau")
    void suggestedWeekRollsUnscheduledPastDayForward() {
        stubUser();
        stubProfile("Beginner", 3);
        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.empty());
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));
        when(workouts.findAll()).thenReturn(List.of(
                workout("W1", "Workout 1", "Beginner", true),
                workout("W2", "Workout 2", "Beginner", true),
                workout("W3", "Workout 3", "Beginner", true)));

        // Hôm nay là thứ 5 -> thứ 2 và thứ 4 đã trôi qua.
        LocalDate today = LocalDate.of(2026, 12, 10);
        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL);

            // Tất cả các ngày gợi ý phải nằm trong tương lai và không trùng nhau.
            assertEquals(3, suggestion.days().size());
            for (SuggestedDayResponse day : suggestion.days()) {
                assertFalse(day.inPast(), "Ngày " + day.date() + " không được nằm trong quá khứ");
                assertFalse(day.date().isBefore(today));
            }
            assertEquals(3, suggestion.days().stream().map(SuggestedDayResponse::date).distinct().count());
            // Thứ 2 -> thứ 5 (hôm nay), thứ 4 -> thứ 6, thứ 6 -> thứ 7.
            assertEquals(today, suggestion.days().get(0).date());
            assertEquals(LocalDate.of(2026, 12, 11), suggestion.days().get(1).date());
            assertEquals(LocalDate.of(2026, 12, 12), suggestion.days().get(2).date());
        }
    }

    @Test
    @DisplayName("Gợi ý tuần: mọi ngày gợi ý đều nằm trong tương lai (đã dồn ngày quá khứ)")
    void suggestedWeekFlagsPastDays() {
        stubUser();
        stubProfile("Beginner", 3);
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));
        when(workouts.findAll()).thenReturn(List.of(
                workout("W1", "Workout 1", "Beginner", true),
                workout("W2", "Workout 2", "Beginner", true),
                workout("W3", "Workout 3", "Beginner", true)));
        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.empty());

        LocalDate today = LocalDate.of(2026, 12, 10);
        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL);

            for (SuggestedDayResponse day : suggestion.days()) {
                assertFalse(day.inPast(),
                        "Ngày " + day.date() + " phải được dồn khỏi quá khứ");
                assertFalse(day.date().isBefore(today));
            }
        }
    }

    @Test
    @DisplayName("Gợi ý tuần: ngày đã có buổi tập được đánh dấu alreadyPlanned")
    void suggestedWeekFlagsPlannedDays() {
        stubUser();
        stubProfile("Beginner", 3);
        WorkoutEntry w1 = workout("W1", "Workout 1", "Beginner", true);

        MemberSchedule current = schedule(1L, LocalDate.of(2026, 12, 1));
        // Member đã xếp W1 ở thứ 4 (9/12) — ngày chưa qua.
        current.setEntries(List.of(entry(1L, LocalDate.of(2026, 12, 9), w1, 0, "PENDING")));

        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.of(current));
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));
        when(workouts.findAll()).thenReturn(List.of(
                w1,
                workout("W2", "Workout 2", "Beginner", true),
                workout("W3", "Workout 3", "Beginner", true)));

        // Hôm nay là thứ 3 (8/12) -> thứ 2 (W1) đã trôi qua và được dồn.
        LocalDate today = LocalDate.of(2026, 12, 8);
        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL);

            assertEquals(3, suggestion.days().size());
            // Ngày gợi ý thứ 2 (thứ 2/12-07) đã trôi qua -> dồn sang thứ 3/12-08 (hôm nay).
            // Buổi W1 cũ ở 9/12 không còn được giữ: suggestion là bản kế hoạch cố định.
            assertEquals(LocalDate.of(2026, 12, 8), suggestion.days().get(0).date());
            assertEquals("W1", suggestion.days().get(0).workoutCode());
            // Thứ 4 (9/12) dù đang có W1 vẫn là ngày gợi ý của W2 — khi bấm
            // "Xây dựng theo gợi ý" backend sẽ thay W1 bằng W2 đúng kế hoạch.
            assertEquals(LocalDate.of(2026, 12, 9), suggestion.days().get(1).date());
            assertEquals("W2", suggestion.days().get(1).workoutCode());
            // Buổi W3 (thứ 6) chưa qua và còn trống -> giữ nguyên.
            assertEquals(LocalDate.of(2026, 12, 11), suggestion.days().get(2).date());
            assertEquals("W3", suggestion.days().get(2).workoutCode());
        }
    }

    @Test
    @DisplayName("Gợi ý tuần: ngày đã qua lệch gợi ý -> báo ngày lệch (cảnh báo, không khoá nút)")
    void suggestedWeekReportsPastMismatchWithoutBlocking() {
        stubUser();
        stubProfile("Beginner", 3);

        // Hôm nay là thứ 5 -> ngày gợi ý thứ 2 (W1) đã trôi qua.
        LocalDate today = LocalDate.of(2026, 12, 10);
        LocalDate pastSuggestedDay = LocalDate.of(2026, 12, 7);

        WorkoutEntry suggested = workout("W1", "Workout 1", "Beginner", true);
        // Buổi ở ngày đã qua THUỘC kế hoạch hiện tại nhưng khác buổi gợi ý của
        // ngày đó -> đây mới là "lệch gợi ý" thật sự.
        WorkoutEntry actual = workout("W2", "Workout 2", "Beginner", true);

        MemberSchedule current = schedule(1L, LocalDate.of(2026, 12, 1));
        current.setEntries(List.of(entry(1L, pastSuggestedDay, actual, 0, "PENDING")));

        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.of(current));
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));
        when(workouts.findAll()).thenReturn(List.of(
                suggested,
                actual,
                workout("W3", "Workout 3", "Beginner", true)));

        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL);

            // Vẫn có gợi ý, và báo ngày lệch để frontend hiện cảnh báo nhẹ.
            assertTrue(suggestion.hasSuggestion());
            assertEquals(1, suggestion.mismatchedPastDays().size());
            assertEquals(pastSuggestedDay, suggestion.mismatchedPastDays().get(0));
            // Các ngày còn lại vẫn được gợi ý (dồn sang ngày trống phía sau).
            assertFalse(suggestion.days().isEmpty());
        }
    }

    @Test
    @DisplayName("Gợi ý tuần: buổi cũ của kế hoạch trước ở ngày đã qua không bị coi là lệch")
    void suggestedWeekIgnoresLegacyPastEntryForMismatch() {
        stubUser();
        stubProfile("Beginner", 3);

        LocalDate today = LocalDate.of(2026, 12, 10);
        LocalDate monday = LocalDate.of(2026, 12, 7);
        WorkoutEntry legacy = workout("W9", "Old plan workout", "Beginner", true);

        MemberSchedule current = schedule(1L, LocalDate.of(2026, 12, 1));
        current.setEntries(List.of(entry(1L, monday, legacy, 0, "PENDING")));

        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.of(current));
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));
        when(workouts.findAll()).thenReturn(List.of(
                workout("W1", "Workout 1", "Beginner", true),
                workout("W2", "Workout 2", "Beginner", true),
                workout("W3", "Workout 3", "Beginner", true),
                legacy));

        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL);

            // Member đã cập nhật hồ sơ: buổi cũ không chiếm chỗ nên không có
            // cảnh báo lệch, và W1 vẫn được gợi ý lại.
            assertTrue(suggestion.mismatchedPastDays().isEmpty());
            assertTrue(suggestion.days().stream()
                    .anyMatch(day -> "W1".equals(day.workoutCode())));
        }
    }

    @Test
    @DisplayName("Week rule: buổi cũ của kế hoạch trước ở ngày đã qua không tính vào hạn mức")
    void weekRuleIgnoresLegacyPastEntry() {
        stubUser();
        stubProfile("Beginner", 3);
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));

        LocalDate today = LocalDate.of(2026, 12, 10); // Thứ 5
        LocalDate monday = today.with(DayOfWeek.MONDAY);
        WorkoutEntry legacy = workout("W9", "Old plan workout", "Beginner", true);
        WorkoutEntry current = workout("W1", "Workout 1", "Beginner", true);
        MemberSchedule schedule = schedule(1L, today);
        schedule.setEntries(new java.util.ArrayList<>(List.of(
                entry(1L, monday, legacy, 0, "PENDING"),
                entry(2L, today, current, 0, "PENDING"))));
        when(schedules.findByUserIdAndPlanMonth(eq(7L), eq(today.withDayOfMonth(1))))
                .thenReturn(Optional.of(schedule));

        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            WeekRuleResponse rule = service.weekRule(EMAIL);

            // Buổi cũ của kế hoạch trước không chiếm hạn mức của kế hoạch mới.
            assertEquals(1, rule.usedDays());
            assertEquals(1, rule.usedWorkouts());
            assertFalse(rule.daysLimitReached());
        }
    }

    @Test
    @DisplayName("Week rule: buổi quá khứ KHỚP kế hoạch hiện tại vẫn được tính")
    void weekRuleCountsPastEntryMatchingCurrentPlan() {
        stubUser();
        stubProfile("Beginner", 3);
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));

        LocalDate today = LocalDate.of(2026, 12, 10); // Thứ 5
        LocalDate monday = today.with(DayOfWeek.MONDAY);
        WorkoutEntry planned = workout("W1", "Workout 1", "Beginner", true);
        MemberSchedule schedule = schedule(1L, today);
        schedule.setEntries(new java.util.ArrayList<>(List.of(
                entry(1L, monday, planned, 0, "COMPLETED"))));
        when(schedules.findByUserIdAndPlanMonth(eq(7L), eq(today.withDayOfMonth(1))))
                .thenReturn(Optional.of(schedule));

        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            // Đã tập buổi của kế hoạch mới -> vẫn tính để không xếp trùng.
            assertEquals(1, service.weekRule(EMAIL).usedDays());
        }
    }

    @Test
    @DisplayName("Save week: buổi cũ ở ngày đã qua không chặn kế hoạch mới đủ ngày")
    void saveWeekIgnoresLegacyPastEntryWhenValidating() {
        stubUser();
        stubProfile("Beginner", 2);
        lenient().when(templates.findAll()).thenReturn(List.of(twoDayPlan()));

        LocalDate today = LocalDate.of(2026, 12, 10); // Thứ 5
        LocalDate past = today.with(DayOfWeek.MONDAY);
        WorkoutEntry legacy = workout("W9", "Old plan workout", "Beginner", true);
        WorkoutEntry w1 = workout("W1", "Workout 1", "Beginner", true);
        WorkoutEntry w2 = workout("W2", "Workout 2", "Beginner", true);
        when(workouts.findByCode("W1")).thenReturn(Optional.of(w1));
        when(workouts.findByCode("W2")).thenReturn(Optional.of(w2));
        lenient().when(workouts.findAll()).thenReturn(List.of(legacy, w1, w2));

        MemberSchedule schedule = schedule(1L, today);
        schedule.setEntries(new java.util.ArrayList<>(List.of(entry(1L, past, legacy, 0, "PENDING"))));
        lenient().when(schedules.findByUserIdAndPlanMonth(eq(7L), eq(today.withDayOfMonth(1))))
                .thenReturn(Optional.of(schedule));
        lenient().when(schedules.saveAndFlush(any(MemberSchedule.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            // Payload gồm buổi cũ của ngày quá khứ (client gửi lại) + 2 buổi mới.
            service.saveWeek(EMAIL, new SaveWeekRequest(null, List.of(
                    new ScheduleEntryRequest(past, "W9", 0),
                    new ScheduleEntryRequest(today, "W1", 0),
                    new ScheduleEntryRequest(today.plusDays(1), "W2", 0))));
        }

        assertEquals(1, schedule.getEntries().stream()
                .filter(item -> item.getScheduleDate().isBefore(today)).count());
        assertEquals(2, schedule.getEntries().stream()
                .filter(item -> !item.getScheduleDate().isBefore(today)).count());
    }

    // ------------------------------------------------------- applySuggestedWeek

    /**
     * "Hôm nay" là thứ 5 (2026-12-10) để tuần hiện tại có ngày đã trôi qua.
     * Lịch tuần có sẵn trong tháng 12 và được stub cho đúng tháng đó.
     */
    private MemberSchedule stubDecemberScheduleWithPastEntries(
            LocalDate today, List<MemberScheduleEntry> pastEntries) {
        MemberSchedule schedule = schedule(1L, today);
        schedule.setEntries(new java.util.ArrayList<>(pastEntries));
        lenient().when(schedules.findByUserIdAndPlanMonth(eq(7L), eq(today.withDayOfMonth(1))))
                .thenReturn(Optional.of(schedule));
        lenient().when(schedules.saveAndFlush(any(MemberSchedule.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        return schedule;
    }

    @Test
    @DisplayName("Xây dựng theo gợi ý: ngày đã qua lệch gợi ý vẫn không vượt hạn mức ngày/tuần")
    void applySuggestedWeekKeepsDaysWithinLimitWhenPastDayMismatched() {
        stubUser();
        stubProfile("Beginner", 3);
        DailyPlanTemplate plan = threeDayPlan();
        lenient().when(templates.findAll()).thenReturn(List.of(plan));
        lenient().when(templates.findByCode("PLAN")).thenReturn(Optional.of(plan));
        WorkoutEntry w1 = workout("W1", "Workout 1", "Beginner", true);
        WorkoutEntry w2 = workout("W2", "Workout 2", "Beginner", true);
        WorkoutEntry w3 = workout("W3", "Workout 3", "Beginner", true);
        WorkoutEntry other = workout("W9", "Workout 9", "Beginner", true);
        when(workouts.findAll()).thenReturn(List.of(w1, w2, w3, other));
        lenient().when(workouts.findByCode(anyString()))
                .thenAnswer(invocation -> List.of(w1, w2, w3, other).stream()
                        .filter(item -> item.getCode().equals(invocation.getArgument(0)))
                        .findFirst());

        LocalDate today = LocalDate.of(2026, 12, 10); // Thứ 5
        LocalDate pastDay = today.with(DayOfWeek.MONDAY);
        MemberScheduleEntry pastEntry = entry(1L, pastDay, other, 0, "PENDING");
        MemberSchedule schedule = stubDecemberScheduleWithPastEntries(today, List.of(pastEntry));

        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            // Trước đây lỗi ở đây: 1 ngày quá khứ + 3 buổi gợi ý = 4 ngày > 3.
            service.applySuggestedWeek(EMAIL);
        }

        // Ngày quá khứ của kế hoạch trước được giữ nhưng không chiếm hạn mức,
        // nên kế hoạch mới vẫn nhận đủ 3 buổi.
        assertTrue(schedule.getEntries().contains(pastEntry));
        assertEquals(3, schedule.getEntries().stream()
                .filter(item -> !item.getScheduleDate().isBefore(today))
                .map(MemberScheduleEntry::getScheduleDate).distinct().count());
    }

    @Test
    @DisplayName("Xây dựng theo gợi ý: đã đủ hạn mức ở ngày đã qua -> không thêm, không lỗi")
    void applySuggestedWeekReturnsWeekWhenNoBudgetLeft() {
        stubUser();
        stubProfile("Beginner", 2);
        DailyPlanTemplate plan = threeDayPlan();
        lenient().when(templates.findAll()).thenReturn(List.of(plan));
        WorkoutEntry w1 = workout("W1", "Workout 1", "Beginner", true);
        WorkoutEntry w2 = workout("W2", "Workout 2", "Beginner", true);
        WorkoutEntry w3 = workout("W3", "Workout 3", "Beginner", true);
        when(workouts.findAll()).thenReturn(List.of(w1, w2, w3));

        LocalDate today = LocalDate.of(2026, 12, 10); // Thứ 5
        LocalDate monday = today.with(DayOfWeek.MONDAY);
        MemberSchedule schedule = stubDecemberScheduleWithPastEntries(today, List.of(
                entry(1L, monday, w1, 0, "PENDING"),
                entry(2L, monday.plusDays(1), w2, 0, "PENDING")));

        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            assertNotNull(service.applySuggestedWeek(EMAIL));
        }

        assertEquals(2, schedule.getEntries().size());
    }

    @Test
    @DisplayName("Xây dựng theo gợi ý: buổi optional của kế hoạch cũ không chiếm hạn mức")
    void applySuggestedWeekIgnoresOptionalSystemEntries() {
        stubUser();
        stubProfile("Beginner", 2);
        DailyPlanTemplate plan = threeDayPlan();
        lenient().when(templates.findAll()).thenReturn(List.of(plan));
        lenient().when(templates.findByCode("PLAN")).thenReturn(Optional.of(plan));
        WorkoutEntry w1 = workout("W1", "Workout 1", "Beginner", true);
        WorkoutEntry w2 = workout("W2", "Workout 2", "Beginner", true);
        WorkoutEntry w3 = workout("W3", "Workout 3", "Beginner", true);
        WorkoutEntry old = workout("W8", "Old plan workout", "Beginner", true);
        when(workouts.findAll()).thenReturn(List.of(w1, w2, w3, old));
        lenient().when(workouts.findByCode(anyString()))
                .thenAnswer(invocation -> List.of(w1, w2, w3, old).stream()
                        .filter(item -> item.getCode().equals(invocation.getArgument(0)))
                        .findFirst());

        LocalDate today = LocalDate.of(2026, 12, 10); // Thứ 5
        MemberScheduleEntry optional = entry(1L, today.with(DayOfWeek.MONDAY), old, 0, "PENDING");
        optional.setSource("SYSTEM_OPTIONAL");
        MemberSchedule schedule = stubDecemberScheduleWithPastEntries(today, List.of(optional));

        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            service.applySuggestedWeek(EMAIL);
        }

        // Optional không bị tính là ngày đã dùng -> vẫn xếp được 2 ngày gợi ý.
        assertEquals(2, schedule.getEntries().stream()
                .filter(item -> !"SYSTEM_OPTIONAL".equals(item.getSource()))
                .map(MemberScheduleEntry::getScheduleDate).distinct().count());
    }

    @Test
    @DisplayName("Gợi ý tuần: ngày đã qua chưa xếp gì -> không có ngày lệch")
    void suggestedWeekAllowsPastDayWithoutEntry() {
        stubUser();
        stubProfile("Beginner", 3);
        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.empty());
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));
        when(workouts.findAll()).thenReturn(List.of(
                workout("W1", "Workout 1", "Beginner", true),
                workout("W2", "Workout 2", "Beginner", true),
                workout("W3", "Workout 3", "Beginner", true)));

        LocalDate today = LocalDate.of(2026, 12, 10);
        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL);

            // Ngày đã qua chưa có buổi tập nào -> không lệch gợi ý.
            assertTrue(suggestion.hasSuggestion());
            assertTrue(suggestion.mismatchedPastDays().isEmpty());
        }
    }

    @Test
    @DisplayName("Gợi ý tuần: ngày đã qua đã xếp đúng workout gợi ý -> không có ngày lệch")
    void suggestedWeekAllowsPastDayMatchingSuggestion() {
        stubUser();
        stubProfile("Beginner", 3);

        // Workout của ngày đã qua phải là workout đầu tiên trong gợi ý (W1).
        WorkoutEntry w1 = workout("W1", "Workout 1", "Beginner", true);

        MemberSchedule current = schedule(1L, LocalDate.of(2026, 12, 1));
        current.setEntries(List.of(entry(1L, LocalDate.of(2026, 12, 7), w1, 0, "PENDING")));
        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.of(current));
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));
        when(workouts.findAll()).thenReturn(List.of(
                w1,
                workout("W2", "Workout 2", "Beginner", true),
                workout("W3", "Workout 3", "Beginner", true)));

        LocalDate today = LocalDate.of(2026, 12, 10);
        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(today)) {
            SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL);

            assertTrue(suggestion.mismatchedPastDays().isEmpty(),
                    "Ngày đã qua khớp gợi ý thì không được báo lệch");
        }
    }

    @Test
    @DisplayName("Gợi ý tuần: chưa có template active -> không có gợi ý")
    void suggestedWeekBlocksWithoutPlan() {
        stubUser();
        stubProfile("Beginner", 3);
        lenient().when(templates.findAll()).thenReturn(List.of());
        // Chưa có gợi ý thì service trả về ngay, không cần đọc lịch tuần.
        lenient().when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.empty());

        SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL);

        assertFalse(suggestion.hasSuggestion());
        assertTrue(suggestion.days().isEmpty());
    }

    @Test
    @DisplayName("Gợi ý tuần: tính trên lịch ĐANG HIỂN THỊ -> buổi vừa xoá không còn chiếm ngày")
    void suggestedWeekUsesLiveEntriesSoDeletedSessionFreesItsDay() {
        stubUser();
        stubProfile("Beginner", 3);
        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));
        when(workouts.findAll()).thenReturn(List.of(
                workout("W1", "Workout 1", "Beginner", true),
                workout("W2", "Workout 2", "Beginner", true),
                workout("W3", "Workout 3", "Beginner", true)));
        // Lịch ĐÃ LƯU trong DB: buổi W3 nằm ở thứ 6.
        lenient().when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.empty());

        // Hôm nay là thứ 2 -> 3 ngày gợi ý rơi vào thứ 2, thứ 4, thứ 6.
        LocalDate monday = LocalDate.of(2026, 12, 7);
        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(monday)) {
            // Lịch đang hiển thị: W1 ở thứ 2, W2 ở thứ 4, W3 ở thứ 6.
            List<ScheduleEntryRequest> live = List.of(
                    new ScheduleEntryRequest(monday, "W1", 0),
                    new ScheduleEntryRequest(monday.plusDays(2), "W2", 0),
                    new ScheduleEntryRequest(monday.plusDays(4), "W3", 0));

            SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL, live);

            assertEquals(3, suggestion.days().size());
            assertEquals(monday.plusDays(4), suggestion.days().get(2).date());
            assertEquals("W3", suggestion.days().get(2).workoutCode());
        }
    }

    @Test
    @DisplayName("Gợi ý tuần: lịch hiển thị khác lịch đã lưu -> ưu tiên lịch hiển thị")
    void suggestedWeekPrefersLiveEntriesOverStoredSchedule() {
        stubUser();
        stubProfile("Beginner", 3);
        WorkoutEntry w1 = workout("W1", "Workout 1", "Beginner", true);
        WorkoutEntry w3 = workout("W3", "Workout 3", "Beginner", true);

        // Lịch đã lưu: W1 ở thứ 2, W3 ở thứ 6.
        MemberSchedule current = schedule(1L, LocalDate.of(2026, 12, 1));
        current.setEntries(List.of(
                entry(1L, LocalDate.of(2026, 12, 7), w1, 0, "PENDING"),
                entry(2L, LocalDate.of(2026, 12, 11), w3, 0, "PENDING")));
        lenient().when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.of(current));

        lenient().when(templates.findAll()).thenReturn(List.of(threeDayPlan()));
        when(workouts.findAll()).thenReturn(List.of(
                w1,
                workout("W2", "Workout 2", "Beginner", true),
                w3));

        LocalDate monday = LocalDate.of(2026, 12, 7);
        try (org.mockito.MockedStatic<WeeklyRhythm> rhythm = pinToday(monday)) {
            // Member vừa XOÁ buổi W3 ở thứ 6 (chưa lưu) -> lịch hiển thị chỉ
            // còn W1 ở thứ 2. BE phải coi thứ 6 là trống.
            List<ScheduleEntryRequest> live = List.of(
                    new ScheduleEntryRequest(monday, "W1", 0));

            SuggestedWeekResponse suggestion = service.suggestedWeek(EMAIL, live);

            assertEquals(3, suggestion.days().size());
            // W3 gợi ý ở thứ 6 -> vẫn thứ 6 vì thứ 6 đã trống.
            assertEquals(monday.plusDays(4), suggestion.days().get(2).date());
            assertEquals("W3", suggestion.days().get(2).workoutCode());
        }
    }

    // ------------------------------------------------------------------ saveWeek

    @Test
    @DisplayName("Save week: lưu entry cho tuần hiện tại")
    void saveWeekPersistsEntries() {
        stubUser();
        stubProfile("Beginner", 3);
        LocalDate monday = mondayOfThisWeek();
        LocalDate target = upcomingDayOfThisWeek();
        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true);

        Map<LocalDate, MemberSchedule> byMonth = stubWeekSchedules();
        MemberSchedule current = stubbedScheduleFor(byMonth, target);
        when(workouts.findByCode("W1")).thenReturn(Optional.of(w));

        service.saveWeek(EMAIL, new SaveWeekRequest(null,
                List.of(new ScheduleEntryRequest(target, "W1", null))));

        assertEquals(1, current.getEntries().size());
        MemberScheduleEntry saved = current.getEntries().get(0);
        assertEquals(target, saved.getScheduleDate());
        assertEquals("PENDING", saved.getStatus());
        assertEquals(0, saved.getOrderInDay());
    }

    @Test
    @DisplayName("Save week: danh sách rỗng -> 400")
    void saveWeekRejectsEmptyEntries() {
        stubUser();
        stubProfile("Beginner", 3);

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.saveWeek(EMAIL, new SaveWeekRequest(null, List.of())));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @Test
    @DisplayName("Save week: request null -> 400")
    void saveWeekRejectsNullRequest() {
        stubUser();
        stubProfile("Beginner", 3);

        assertThrows(ResponseStatusException.class, () -> service.saveWeek(EMAIL, null));
    }

    @Test
    @DisplayName("Save week: ngày ngoài tuần hiện tại -> 400")
    void saveWeekRejectsDateOutsideWeek() {
        stubUser();
        stubProfile("Beginner", 3);
        LocalDate outside = mondayOfThisWeek().plusDays(10);

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.saveWeek(EMAIL, new SaveWeekRequest(null,
                        List.of(new ScheduleEntryRequest(outside, "W1", null)))));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @Test
    @DisplayName("Save week: cùng một workout hai lần trong tuần -> 400")
    void saveWeekRejectsDuplicateWorkoutCode() {
        stubUser();
        stubProfile("Beginner", 3);
        LocalDate monday = mondayOfThisWeek();

        assertThrows(ResponseStatusException.class,
                () -> service.saveWeek(EMAIL, new SaveWeekRequest(null, List.of(
                        new ScheduleEntryRequest(monday, "W1", null),
                        new ScheduleEntryRequest(monday.plusDays(1), "W1", null)))));
    }

    @Test
    @DisplayName("Save week: vượt quá số ngày tập cho phép -> 400")
    void saveWeekRejectsTooManyDays() {
        stubUser();
        stubProfile("Beginner", 1);
        LocalDate monday = mondayOfThisWeek();

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.saveWeek(EMAIL, new SaveWeekRequest(null, List.of(
                        new ScheduleEntryRequest(monday, "W1", null),
                        new ScheduleEntryRequest(monday.plusDays(1), "W2", null)))));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @Test
    @DisplayName("Save week: workout code rỗng -> 400")
    void saveWeekRejectsBlankWorkoutCode() {
        stubUser();
        stubProfile("Beginner", 3);
        LocalDate monday = mondayOfThisWeek();

        assertThrows(ResponseStatusException.class,
                () -> service.saveWeek(EMAIL, new SaveWeekRequest(null, List.of(
                        new ScheduleEntryRequest(monday, "  ", null)))));
    }

    @Test
    @DisplayName("Save week: workout không còn tồn tại -> 400")
    void saveWeekRejectsMissingWorkout() {
        stubUser();
        stubProfile("Beginner", 3);
        LocalDate target = LocalDate.now();
        stubWeekSchedules();
        when(workouts.findByCode("GONE")).thenReturn(Optional.empty());

        assertThrows(ResponseStatusException.class,
                () -> service.saveWeek(EMAIL, new SaveWeekRequest(null, List.of(
                        new ScheduleEntryRequest(target, "GONE", null)))));
    }

    @Test
    @DisplayName("Save week: workout không còn publish -> 400")
    void saveWeekRejectsInactiveWorkout() {
        stubUser();
        stubProfile("Beginner", 3);
        LocalDate target = LocalDate.now();
        stubWeekSchedules();
        when(workouts.findByCode("W1")).thenReturn(Optional.of(
                workout("W1", "Old", "Beginner", false)));

        assertThrows(ResponseStatusException.class,
                () -> service.saveWeek(EMAIL, new SaveWeekRequest(null, List.of(
                        new ScheduleEntryRequest(target, "W1", null)))));
    }

    @Test
    @DisplayName("Save week: gắn template vào lịch")
    void saveWeekAttachesTemplate() {
        stubUser();
        stubProfile("Beginner", 3);
        DailyPlanTemplate plan = template(1L, "PLAN_BEG_3", "Beginner", 3, true);

        Map<LocalDate, MemberSchedule> byMonth = stubWeekSchedules();
        MemberSchedule current = stubbedScheduleFor(byMonth, upcomingDayOfThisWeek());
        when(templates.findByCode("PLAN_BEG_3")).thenReturn(Optional.of(plan));
        when(workouts.findByCode("W1"))
                .thenReturn(Optional.of(workout("W1", "Full Body", "Beginner", true)));

        service.saveWeek(EMAIL, new SaveWeekRequest("PLAN_BEG_3",
                List.of(new ScheduleEntryRequest(upcomingDayOfThisWeek(), "W1", null))));

        assertEquals(plan, current.getTemplate());
    }

    @Test
    @DisplayName("Save week: template code không tồn tại -> 400")
    void saveWeekRejectsUnknownTemplate() {
        stubUser();
        stubProfile("Beginner", 3);
        stubWeekSchedules();
        when(templates.findByCode("NOPE")).thenReturn(Optional.empty());

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.saveWeek(EMAIL, new SaveWeekRequest("NOPE", List.of(
                        new ScheduleEntryRequest(upcomingDayOfThisWeek(), "W1", null)))));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @Test
    @DisplayName("Save week: giữ nguyên entry của ngày đã trôi qua")
    void saveWeekKeepsPastEntries() {
        stubUser();
        stubProfile("Beginner", 3);
        LocalDate monday = mondayOfThisWeek();
        LocalDate past = LocalDate.now().minusDays(1);
        org.junit.jupiter.api.Assumptions.assumeTrue(!past.isBefore(monday),
                "Cần ít nhất một ngày đã trôi qua trong tuần hiện tại");

        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true);
        Map<LocalDate, MemberSchedule> byMonth = stubWeekSchedules();
        MemberSchedule current = stubbedScheduleFor(byMonth, past);
        MemberScheduleEntry pastEntry = entry(1L, past, w, 0, "COMPLETED");
        current.setEntries(List.of(pastEntry));

        service.saveWeek(EMAIL, new SaveWeekRequest(null,
                List.of(new ScheduleEntryRequest(past, "W1", null))));

        assertTrue(current.getEntries().contains(pastEntry));
    }

    // ---------------------------------------------------------------------- save

    @Test
    @DisplayName("Save tháng: tạo lịch mới khi chưa có")
    void saveCreatesScheduleWhenMissing() {
        stubUser();
        stubProfile("Beginner", 3);
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true);

        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.empty());
        when(schedules.save(any(MemberSchedule.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(schedules.saveAndFlush(any(MemberSchedule.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(workouts.findByCode("W1")).thenReturn(Optional.of(w));

        MemberScheduleResponse response = service.save(EMAIL, new SaveScheduleRequest(
                LocalDate.now(), null,
                List.of(new ScheduleEntryRequest(LocalDate.now(), "W1", null))));

        assertEquals(month, response.month());
        assertEquals(1, response.totalWorkouts());
        assertEquals(1, response.plannedDays());
    }

    @Test
    @DisplayName("Save tháng: month null -> 400")
    void saveRejectsNullMonth() {
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.save(EMAIL, new SaveScheduleRequest(null, null, List.of())));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @Test
    @DisplayName("Save tháng: request null -> 400")
    void saveRejectsNullRequest() {
        assertThrows(ResponseStatusException.class, () -> service.save(EMAIL, null));
    }

    @Test
    @DisplayName("Save tháng: template code không tồn tại -> 400")
    void saveRejectsUnknownTemplate() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        MemberSchedule current = schedule(1L, month);
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));
        when(templates.findByCode("NOPE")).thenReturn(Optional.empty());

        assertThrows(ResponseStatusException.class,
                () -> service.save(EMAIL, new SaveScheduleRequest(LocalDate.now(), "NOPE", List.of())));
    }

    @Test
    @DisplayName("Save tháng: ngày nằm ngoài tháng đang lưu -> 400")
    void saveRejectsDateOutsideMonth() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        MemberSchedule current = schedule(1L, month);
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));
        when(schedules.saveAndFlush(any(MemberSchedule.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        LocalDate outside = month.plusMonths(2).plusDays(3);
        assertThrows(ResponseStatusException.class,
                () -> service.save(EMAIL, new SaveScheduleRequest(month, null, List.of(
                        new ScheduleEntryRequest(outside, "W1", null)))));
    }

    // ------------------------------------------------------------- monthSchedule

    @Test
    @DisplayName("Month schedule: trả lịch của tháng chứa ngày yêu cầu")
    void monthScheduleReturnsScheduleForMonth() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        MemberSchedule current = schedule(1L, month);
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));

        MemberScheduleResponse response = service.monthSchedule(EMAIL, LocalDate.now()).orElseThrow();

        assertEquals(month, response.month());
        assertTrue(response.entries().isEmpty());
        assertNull(response.templateCode());
        assertNull(response.templateName());
    }

    @Test
    @DisplayName("Month schedule: chưa có lịch -> rỗng")
    void monthScheduleReturnsEmptyWhenMissing() {
        stubUser();
        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.empty());

        assertTrue(service.monthSchedule(EMAIL, LocalDate.now()).isEmpty());
    }

    @Test
    @DisplayName("Month schedule: monthDate null -> dùng tháng hiện tại")
    void monthScheduleDefaultsToCurrentMonth() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.empty());

        assertTrue(service.monthSchedule(EMAIL, null).isEmpty());
        verify(schedules).findByUserIdAndPlanMonth(7L, month);
    }

    @Test
    @DisplayName("Current schedule: lấy lịch tháng hiện tại")
    void currentScheduleReturnsCurrentMonth() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        MemberSchedule current = schedule(1L, month);
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));

        assertTrue(service.currentSchedule(EMAIL).isPresent());
    }

    @Test
    @DisplayName("All schedules: trả về toàn bộ lịch của member")
    void allSchedulesReturnsEverySchedule() {
        stubUser();
        MemberSchedule current = schedule(1L, LocalDate.now().withDayOfMonth(1));
        when(schedules.findByUserIdOrderByPlanMonthDesc(7L)).thenReturn(List.of(current));

        assertEquals(1, service.allSchedules(EMAIL).size());
    }

    // -------------------------------------------------------------- updateStatus

    @Test
    @DisplayName("Update status: đổi trạng thái các entry của ngày đó")
    void updateStatusChangesEntries() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        LocalDate target = LocalDate.now();
        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true);

        MemberSchedule current = schedule(1L, month);
        MemberScheduleEntry e1 = entry(1L, target, w, 0, "PENDING");
        current.setEntries(List.of(e1));

        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));
        when(schedules.save(any(MemberSchedule.class))).thenAnswer(invocation -> invocation.getArgument(0));

        MemberScheduleResponse response = service.updateStatus(EMAIL, target, "completed");

        assertEquals("COMPLETED", e1.getStatus());
        assertEquals("COMPLETED", response.entries().get(0).status());
    }

    @Test
    @DisplayName("Update status: date null -> 400")
    void updateStatusRejectsNullDate() {
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.updateStatus(EMAIL, null, "COMPLETED"));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @Test
    @DisplayName("Update status: trạng thái không hợp lệ -> 400")
    void updateStatusRejectsInvalidStatus() {
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.updateStatus(EMAIL, LocalDate.now(), "DONE"));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @Test
    @DisplayName("Update status: status null -> 400")
    void updateStatusRejectsNullStatus() {
        assertThrows(ResponseStatusException.class,
                () -> service.updateStatus(EMAIL, LocalDate.now(), null));
    }

    @Test
    @DisplayName("Update status: chưa có lịch cho tháng -> 404")
    void updateStatusRejectsMissingSchedule() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.empty());

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.updateStatus(EMAIL, LocalDate.now(), "COMPLETED"));
        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
    }

    @Test
    @DisplayName("Update status: ngày không có workout -> 404")
    void updateStatusRejectsDayWithoutWorkout() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        MemberSchedule current = schedule(1L, month);
        current.setEntries(List.of());
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));

        assertThrows(ResponseStatusException.class,
                () -> service.updateStatus(EMAIL, LocalDate.now(), "SKIPPED"));
    }

    // -------------------------------------------------------------- todayWorkouts

    @Test
    @DisplayName("Today workouts: trả buổi tập của ngày, sắp theo thứ tự trong ngày")
    void todayWorkoutsReturnsOrderedEntries() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        LocalDate target = LocalDate.now();
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "HEALTH", "REPS");
        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true, item(pushUp, 3, 10, null, 60));

        MemberSchedule current = schedule(1L, month);
        current.setEntries(List.of(
                entry(2L, target, w, 1, "PENDING"),
                entry(1L, target, w, 0, "PENDING"),
                entry(3L, target.plusDays(1), w, 0, "PENDING")));

        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));

        List<TodayWorkoutResponse> today = service.todayWorkouts(EMAIL, target);

        assertEquals(2, today.size());
        assertEquals("W1", today.get(0).workoutCode());
        assertEquals("HEALTH", today.get(0).category());
        assertEquals(1, today.get(0).exerciseCount());
        assertEquals("PENDING", today.get(0).status());
    }

    @Test
    @DisplayName("Today workouts: ngày không có lịch -> rỗng")
    void todayWorkoutsReturnsEmptyWhenNoSchedule() {
        stubUser();
        when(schedules.findByUserIdAndPlanMonth(eq(7L), any())).thenReturn(Optional.empty());

        assertTrue(service.todayWorkouts(EMAIL, LocalDate.now()).isEmpty());
    }

    @Test
    @DisplayName("Today workouts: bài HOLD hiển thị duration, bài REPS hiển thị reps")
    void todayWorkoutsMapsHoldAndReps() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        LocalDate target = LocalDate.now();
        Exercise plank = exercise("PLANK", "Plank", "HEALTH", "HOLD");
        plank.setDuration(45);
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "HEALTH", "REPS");

        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true,
                item(plank, 3, null, 60, 45),
                item(pushUp, 3, null, null, 60));

        MemberSchedule current = schedule(1L, month);
        current.setEntries(List.of(entry(1L, target, w, 0, "PENDING")));
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));

        List<TodayWorkoutResponse> today = service.todayWorkouts(EMAIL, target);
        var exercises = today.get(0).exercises();

        assertEquals("HOLD", exercises.get(0).category());
        assertNull(exercises.get(0).reps());
        assertEquals(60, exercises.get(0).durationSeconds());
        assertEquals("REPS", exercises.get(1).category());
        assertEquals(10, exercises.get(1).reps());
        assertNull(exercises.get(1).durationSeconds());
    }

    @Test
    @DisplayName("Today workouts: tự tăng sets tối thiểu lên 1")
    void todayWorkoutsClampsSetsToAtLeastOne() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        LocalDate target = LocalDate.now();
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "HEALTH", "REPS");

        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true, item(pushUp, 0, 10, null, 60));
        MemberSchedule current = schedule(1L, month);
        current.setEntries(List.of(entry(1L, target, w, 0, "PENDING")));
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));

        assertEquals(1, service.todayWorkouts(EMAIL, target).get(0).exercises().get(0).sets());
    }

    @Test
    @DisplayName("Today workouts: gom nhãn nhóm cơ của bài tập")
    void todayWorkoutsJoinsMuscleGroupNames() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        LocalDate target = LocalDate.now();
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "HEALTH", "REPS");
        pushUp.setMuscleGroups(List.of(
                link(pushUp, muscleGroup("Chest")),
                link(pushUp, muscleGroup("Arms"))));

        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true, item(pushUp, 3, 10, null, 60));
        MemberSchedule current = schedule(1L, month);
        current.setEntries(List.of(entry(1L, target, w, 0, "PENDING")));
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));

        assertEquals("Chest · Arms",
                service.todayWorkouts(EMAIL, target).get(0).exercises().get(0).muscleGroup());
    }

    @Test
    @DisplayName("Today workouts: bài chưa gắn nhóm cơ -> nhãn rỗng")
    void todayWorkoutsHandlesMissingMuscleGroup() {
        stubUser();
        LocalDate month = LocalDate.now().withDayOfMonth(1);
        LocalDate target = LocalDate.now();
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "HEALTH", "REPS");

        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true, item(pushUp, 3, 10, null, 60));
        MemberSchedule current = schedule(1L, month);
        current.setEntries(List.of(entry(1L, target, w, 0, "PENDING")));
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));

        assertEquals("", service.todayWorkouts(EMAIL, target).get(0).exercises().get(0).muscleGroup());
    }

    // ---------------------------------------------------------- ước lượng thời lượng

    @Test
    @DisplayName("Thời lượng sidebar với workout rỗng vẫn lấy số phút member chọn")
    void estimatedMinutesIsZeroForEmptyWorkout() {
        stubUser();
        WorkoutEntry empty = workout("W1", "Empty", "Beginner", true);
        stubTemplateWithMemberMinutes(empty, 30);

        assertEquals(30, service.availableWorkouts(EMAIL).get(0).durationMinutes());
    }

    @Test
    @DisplayName("Thời lượng sidebar lấy số phút member chọn, không tính từ reps/hiệp")
    void estimatedMinutesCountsRepsAndRest() {
        stubUser();
        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true,
                item(exercise("PUSH_UP", "Push-up", "HEALTH", "REPS"), 3, 10, null, 60));
        stubTemplateWithMemberMinutes(w, 30);

        assertEquals(30, service.availableWorkouts(EMAIL).get(0).durationMinutes());
    }

    @Test
    @DisplayName("Thời lượng sidebar với bài HOLD vẫn lấy số phút member chọn")
    void estimatedMinutesUsesDurationForHoldExercises() {
        stubUser();
        WorkoutEntry w = workout("W1", "Full Body", "Beginner", true,
                item(exercise("PLANK", "Plank", "HEALTH", "HOLD"), 3, null, 60, 30));
        stubTemplateWithMemberMinutes(w, 45);

        assertEquals(45, service.availableWorkouts(EMAIL).get(0).durationMinutes());
    }

    private void stubTemplateWithMemberMinutes(WorkoutEntry workout, int minutes) {
        MemberProfile profile = new MemberProfile();
        profile.setUser(member());
        profile.setDaysPerWeek(3);
        profile.setMinutesPerSession(minutes);
        FitnessLevel level = new FitnessLevel();
        level.setName("Beginner");
        profile.setFitnessLevel(level);
        lenient().when(profiles.findByUserId(7L)).thenReturn(Optional.of(profile));
        DailyPlanTemplate plan = template(1L, "PLAN_BEG_3", "Beginner", 3, true);
        DailyPlanDay day = new DailyPlanDay();
        day.setDayNumber(1);
        day.setWorkout(workout);
        plan.setDays(List.of(day));
        when(workouts.findAll()).thenReturn(List.of(workout));
        lenient().when(templates.findAll()).thenReturn(List.of(plan));
    }





    /** Compliance service giả lập cho unit test: adapter thật nhưng bỏ qua kiểm tra dropped. */
    private DailyPlanComplianceService complianceWithStrictAdapter() {
        return new DailyPlanComplianceService(
                equipmentAdapter, variantResolver, mock(ExerciseRepository.class)) {
            @Override public java.util.List<String> allowedEquipment(java.util.Collection<String> owned) {
                return com.calishealth.dtos.EquipmentCodes.ALL;
            }
            @Override public boolean isAllowed(String ex, java.util.Collection<String> owned) { return true; }
            @Override public boolean exerciseAllowed(com.calishealth.models.Exercise ex, java.util.Collection<String> owned) { return true; }
            @Override public boolean allExercisesAllowed(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned) { return true; }
            @Override public boolean isSystemCompliant(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned, Long id) {
                com.calishealth.dtos.EquipmentDtos.AdaptationResult r = adaptStrict(w, owned, id);
                return r == null || r.dropped().isEmpty();
            }
            @Override public com.calishealth.dtos.EquipmentDtos.AdaptationResult adaptStrict(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned, Long id) {
                com.calishealth.dtos.EquipmentDtos.AdaptationResult r = equipmentAdapter.adapt(w, allowedEquipment(owned), id, true);
                return r == null ? com.calishealth.dtos.EquipmentDtos.AdaptationResult.empty() : r;
            }
            @Override public com.calishealth.models.WorkoutEntry resolveCompliantWorkout(
                    com.calishealth.models.WorkoutEntry base, com.calishealth.models.WorkoutEntry variant,
                    java.util.Collection<String> owned, Long id) { return variant != null ? variant : base; }
            @Override public java.util.Map<String, com.calishealth.models.WorkoutEntry> resolveCompliantVariants(
                    java.util.Collection<com.calishealth.models.WorkoutEntry> bases,
                    com.calishealth.models.DailyPlanTemplate template,
                    java.util.Collection<String> owned, Long id) {
                java.util.Map<String, com.calishealth.models.WorkoutEntry> map = new java.util.LinkedHashMap<>();
                java.util.Map<String, com.calishealth.models.WorkoutEntry> candidates = variantResolver.resolveAll(bases, template, allowedEquipment(owned));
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
}
