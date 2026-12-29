package com.calishealth.service;

import com.calishealth.dtos.EquipmentDtos.AdaptedExercise;
import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.dtos.SurveyDtos.PlanDayItem;
import com.calishealth.dtos.SurveyDtos.PlanExerciseItem;
import com.calishealth.dtos.SurveyDtos.PlanResponse;
import com.calishealth.models.DailyPlanDay;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.Exercise;
import com.calishealth.models.WeeklyRhythmRule;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.WeeklyRhythmRuleRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;

/**
 * Test {@link WeeklySchedulePlanner}: chọn template/rule, dựng nhịp tuần, số phút thật,
 * và điều chỉnh bài tập theo dụng cụ member.
 */
@ExtendWith(MockitoExtension.class)
class WeeklySchedulePlannerTest {

    @Mock private DailyPlanTemplateRepository templates;
    @Mock private WeeklyRhythmRuleRepository rules;
    @Mock private ExerciseRepository exercises;
    @Mock private EquipmentAdapterService adapter;

    @Mock private WorkoutVariantResolver variantResolver;
    private DailyPlanComplianceService compliance;
    @InjectMocks private WeeklySchedulePlanner planner;

    @BeforeEach
    void wireCompliance() {
        compliance = org.mockito.Mockito.spy(new DailyPlanComplianceService(
                adapter, variantResolver, exercises));
        org.mockito.Mockito.lenient().when(compliance.resolveCompliantVariants(any(), any(), any(), any()))
                .thenAnswer(inv -> {
                    java.util.Collection<com.calishealth.models.WorkoutEntry> bases = inv.getArgument(0);
                    java.util.Map<String, com.calishealth.models.WorkoutEntry> result = new java.util.LinkedHashMap<>();
                    if (bases != null) {
                        for (com.calishealth.models.WorkoutEntry base : bases) {
                            if (base != null && base.getCode() != null) result.put(base.getCode(), base);
                        }
                    }
                    return result;
                });
        org.mockito.Mockito.lenient().when(compliance.exerciseAllowed(any(), any())).thenReturn(true);
        planner = new WeeklySchedulePlanner(templates, rules, exercises, adapter, variantResolver, compliance);
    }

    private static DailyPlanTemplate template(long id, String level, String goal, int days,
                                              int minutes, boolean active, LocalDateTime updatedAt) {
        DailyPlanTemplate template = new DailyPlanTemplate();
        template.setId(id);
        template.setCode("DP-" + id);
        template.setName("Plan " + id);
        template.setNameVi("Kế hoạch " + id);
        template.setDescription("desc " + id);
        template.setDescriptionVi("mô tả " + id);
        template.setLevel(level);
        template.setGoal(goal);
        template.setDaysPerWeek(days);
        template.setEstimatedMinutesPerSession(minutes);
        template.setActive(active);
        template.setUpdatedAt(updatedAt);
        return template;
    }

    private static Exercise exercise(long id, String code, String name, String equipment) {
        Exercise exercise = new Exercise();
        exercise.setId(id);
        exercise.setCode(code);
        exercise.setName(name);
        exercise.setNameVi(name + " VI");
        exercise.setEquipment(equipment);
        return exercise;
    }

    private static WorkoutEntry workout(String code, String name, Integer estimated,
                                        WorkoutExerciseItem... items) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setCode(code);
        workout.setName(name);
        workout.setNameVi(name + " VI");
        workout.setEstimatedDuration(estimated);
        workout.setDaysPerWeek(2);
        workout.getExercises().addAll(List.of(items));
        return workout;
    }

    private static WorkoutExerciseItem item(Exercise exercise, int sets, Integer reps,
                                            Integer seconds, int rest) {
        WorkoutExerciseItem item = new WorkoutExerciseItem();
        item.setExercise(exercise);
        item.setSets(sets);
        item.setReps(reps);
        item.setDurationSeconds(seconds);
        item.setRestSeconds(rest);
        return item;
    }

    private static void addDay(DailyPlanTemplate template, int dayNumber, WorkoutEntry workout) {
        DailyPlanDay day = new DailyPlanDay();
        day.setDayNumber(dayNumber);
        day.setWorkout(workout);
        template.getDays().add(day);
    }

    private static WeeklyRhythmRule rule(int mask, int weeks, int minutes) {
        WeeklyRhythmRule rule = new WeeklyRhythmRule();
        rule.setWeekdayMask(mask);
        rule.setPlanDurationWeeks(weeks);
        rule.setMinutesPerSession(minutes);
        return rule;
    }

    @Test
    @DisplayName("pickTemplate: level rỗng -> null")
    void pickTemplateRejectsBlankLevel() {
        assertThat(planner.pickTemplate(null, "HEALTH", 3)).isNull();
        assertThat(planner.pickTemplate("  ", "HEALTH", 3)).isNull();
    }

    @Test
    @DisplayName("pickTemplate: lọc theo level, mục tiêu, active")
    void pickTemplateFilters() {
        DailyPlanTemplate matching = template(1, "Beginner", "SKILLS", 3, 30, true, LocalDateTime.now());
        when(templates.findAll()).thenReturn(List.of(
                template(2, "Advanced", "SKILLS", 3, 30, true, LocalDateTime.now()),
                template(3, "Beginner", "HEALTH", 3, 30, true, LocalDateTime.now()),
                template(4, "Beginner", "SKILLS", 3, 30, false, LocalDateTime.now()),
                matching));

        assertThat(planner.pickTemplate(" beginner ", "skills", 3)).isSameAs(matching);
    }

    @Test
    @DisplayName("pickTemplate: goal null/rỗng coi như HEALTH")
    void pickTemplateDefaultsGoal() {
        DailyPlanTemplate health = template(1, "Beginner", null, 3, 30, true, LocalDateTime.now());
        when(templates.findAll()).thenReturn(List.of(health));

        assertThat(planner.pickTemplate("Beginner", null, 3)).isSameAs(health);
        assertThat(planner.pickTemplate("Beginner", "  ", 3)).isSameAs(health);
    }

    @Test
    @DisplayName("pickTemplate: không có template cùng level/mục tiêu -> null")
    void pickTemplateEmpty() {
        when(templates.findAll()).thenReturn(List.of(
                template(1, "Advanced", "HEALTH", 3, 30, true, LocalDateTime.now())));

        assertThat(planner.pickTemplate("Beginner", "HEALTH", 3)).isNull();
    }

    @Test
    @DisplayName("pickTemplate: không đúng số buổi -> chọn template gần nhất")
    void pickTemplateClosestDays() {
        DailyPlanTemplate four = template(1, "Beginner", "HEALTH", 4, 30, true,
                LocalDateTime.of(2026, 1, 1, 0, 0));
        DailyPlanTemplate two = template(2, "Beginner", "HEALTH", 2, 30, true,
                LocalDateTime.of(2026, 1, 1, 0, 0));
        when(templates.findAll()).thenReturn(List.of(four, two));

        // Cùng khoảng cách 1 -> hoà, rồi so id mới nhất (id 2 lớn hơn).
        assertThat(planner.pickTemplate("Beginner", "HEALTH", 3)).isSameAs(two);
    }

    @Test
    @DisplayName("pickTemplate: daysPerWeek <= 0 -> chọn template mới nhất")
    void pickTemplateNoDaysPreference() {
        DailyPlanTemplate older = template(1, "Beginner", "HEALTH", 2, 30, true,
                LocalDateTime.of(2026, 1, 1, 0, 0));
        DailyPlanTemplate newer = template(2, "Beginner", "HEALTH", 5, 45, true,
                LocalDateTime.of(2026, 6, 1, 0, 0));
        when(templates.findAll()).thenReturn(List.of(older, newer));

        assertThat(planner.pickTemplate("Beginner", "HEALTH", 0)).isSameAs(newer);
    }

    @Test
    @DisplayName("pickTemplate: có số phút -> ưu tiên đúng số phút, rồi gần nhất")
    void pickTemplateByMinutes() {
        DailyPlanTemplate thirty = template(1, "Beginner", "HEALTH", 3, 30, true,
                LocalDateTime.of(2026, 1, 1, 0, 0));
        DailyPlanTemplate sixty = template(2, "Beginner", "HEALTH", 3, 60, true,
                LocalDateTime.of(2026, 2, 1, 0, 0));
        when(templates.findAll()).thenReturn(List.of(thirty, sixty));

        assertThat(planner.pickTemplate("Beginner", "HEALTH", 3, 60)).isSameAs(sixty);
        assertThat(planner.pickTemplate("Beginner", "HEALTH", 3, 35)).isSameAs(thirty);
        assertThat(planner.pickTemplate("Beginner", "HEALTH", 3, 0)).isSameAs(sixty);
    }

    @Test
    @DisplayName("pickTemplate: updatedAt null vẫn so sánh được")
    void pickTemplateHandlesNullUpdatedAt() {
        DailyPlanTemplate noDate = template(1, "Beginner", "HEALTH", 3, 30, true, null);
        when(templates.findAll()).thenReturn(List.of(noDate));

        assertThat(planner.pickTemplate("Beginner", "HEALTH", 3)).isSameAs(noDate);
    }

    @Test
    @DisplayName("pickRule: level rỗng -> null; có thì tra repository")
    void pickRule() {
        assertThat(planner.pickRule(null, "HEALTH", 3)).isNull();
        assertThat(planner.pickRule(" ", "HEALTH", 3)).isNull();

        WeeklyRhythmRule rule = rule(7, 4, 30);
        when(rules.findFirstByLevelIgnoreCaseAndGoalAndDaysPerWeekAndActiveTrue("Beginner", "HEALTH", 3))
                .thenReturn(Optional.of(rule));
        assertThat(planner.pickRule(" Beginner ", null, 3)).isSameAs(rule);

        when(rules.findFirstByLevelIgnoreCaseAndGoalAndDaysPerWeekAndActiveTrue("Beginner", "SKILLS", 3))
                .thenReturn(Optional.empty());
        assertThat(planner.pickRule("Beginner", "SKILLS", 3)).isNull();
    }

    @Test
    @DisplayName("plan: không có template -> null")
    void planWithoutTemplate() {
        when(templates.findAll()).thenReturn(List.of());

        assertThat(planner.plan("Beginner", "HEALTH", 3)).isNull();
        assertThat(planner.plan("Beginner", "HEALTH", 3, List.of())).isNull();
        assertThat(planner.plan("Beginner", "HEALTH", 3, 30, List.of())).isNull();
    }

    @Test
    @DisplayName("plan: dựng kế hoạch từ template + rule")
    void planBuildsFromTemplateAndRule() {
        Exercise squat = exercise(1, "SQ", "Squat", "BODYWEIGHT_ONLY");
        DailyPlanTemplate plan = template(1, "Beginner", "HEALTH", 2, 30, true, LocalDateTime.now());
        addDay(plan, 1, workout("W1", "Push", 20, item(squat, 3, 10, null, 60)));
        addDay(plan, 2, workout("W2", "Pull", 40, item(squat, 2, null, 30, 0)));
        when(templates.findAll()).thenReturn(List.of(plan));
        when(rules.findFirstByLevelIgnoreCaseAndGoalAndDaysPerWeekAndActiveTrue("Beginner", "HEALTH", 2))
                .thenReturn(Optional.of(rule(WeeklyRhythm.maskOf(DayOfWeek.TUESDAY, DayOfWeek.THURSDAY), 6, 45)));
        when(adapter.adapt(any(), anyList(), any(), anyBoolean())).thenReturn(AdaptationResult.empty());

        PlanResponse response = planner.plan("Beginner", "HEALTH", 2, List.of());

        assertThat(response).isNotNull();
        assertThat(response.name()).isEqualTo("Plan 1");
        assertThat(response.nameVi()).isEqualTo("Kế hoạch 1");
        assertThat(response.note()).isNull();
        assertThat(response.weeks()).isEqualTo(6);
        assertThat(response.sessionsPerWeek()).isEqualTo(2);
        assertThat(response.minutesPerSession()).isEqualTo(30);
        assertThat(response.rhythm()).extracting(PlanDayItem::day).containsExactly("TUE", "THU");
        assertThat(response.rhythm().get(0).name()).isEqualTo("Push");
        assertThat(response.rhythm().get(0).exercises().get(0).detail()).isEqualTo("3 × 10 reps · rest 60s");
        assertThat(response.rhythm().get(1).exercises().get(0).detail()).isEqualTo("2 × 30s");
    }

    @Test
    @DisplayName("build: template null hoặc không có ngày -> null")
    void buildNullCases() {
        assertThat(planner.build(null, null)).isNull();

        DailyPlanTemplate empty = template(1, "Beginner", "HEALTH", 3, 30, true, LocalDateTime.now());
        assertThat(planner.build(empty, null)).isNull();
    }

    @Test
    @DisplayName("build: bỏ ngày thiếu workout, sắp theo dayNumber")
    void buildSkipsNullWorkoutsAndSorts() {
        Exercise squat = exercise(1, "SQ", "Squat", null);
        DailyPlanTemplate plan = template(1, "Beginner", "HEALTH", 2, 30, true, LocalDateTime.now());
        addDay(plan, 2, workout("W2", "Second", null, item(exercise(2, "PU", "Push-up", null), 2, 10, null, 0)));
        addDay(plan, 1, workout("W1", "First", null, item(squat, 1, 5, null, 0)));
        addDay(plan, 3, null);
        when(adapter.adapt(any(), anyList(), any(), anyBoolean())).thenReturn(AdaptationResult.empty());

        PlanResponse response = planner.build(plan, null, 0, List.of());

        assertThat(response.rhythm()).extracting(PlanDayItem::name).containsExactly("First", "Second");
        assertThat(response.weeks()).isEqualTo(4);
        assertThat(response.sessionsPerWeek()).isEqualTo(2);
    }

    @Test
    @DisplayName("build: số buổi/tuần lấy từ survey khi > 0")
    void buildUsesSurveyDaysPerWeek() {
        DailyPlanTemplate plan = template(1, "Beginner", "HEALTH", 2, 30, true, LocalDateTime.now());
        addDay(plan, 1, workout("W1", "First", null, item(exercise(1, "SQ", "Squat", null), 2, 5, null, 0)));
        when(adapter.adapt(any(), anyList(), any(), anyBoolean())).thenReturn(AdaptationResult.empty());

        PlanResponse response = planner.build(plan, null, 3, List.of());

        assertThat(response.sessionsPerWeek()).isEqualTo(3);
        assertThat(response.rhythm()).extracting(PlanDayItem::day).containsExactly("MON");
    }

    @Test
    @DisplayName("build: phút ưu tiên ước tính thật của workout, rồi template, rồi rule")
    void buildMinutesFallbackChain() {
        DailyPlanTemplate plan = template(1, "Beginner", "HEALTH", 1, 45, true, LocalDateTime.now());
        addDay(plan, 1, workout("W1", "First", 25));
        when(adapter.adapt(any(), anyList(), any(), anyBoolean())).thenReturn(AdaptationResult.empty());
        assertThat(planner.build(plan, rule(1, 4, 60), 0, List.of()).minutesPerSession()).isEqualTo(45);

        DailyPlanTemplate noEstimate = template(2, "Beginner", "HEALTH", 1, 45, true, LocalDateTime.now());
        addDay(noEstimate, 1, workout("W1", "First", 0));
        assertThat(planner.build(noEstimate, rule(1, 4, 60), 0, List.of()).minutesPerSession()).isEqualTo(45);

        DailyPlanTemplate noTemplateMinutes = template(3, "Beginner", "HEALTH", 1, 0, true, LocalDateTime.now());
        addDay(noTemplateMinutes, 1, workout("W1", "First", null, item(exercise(1, "SQ", "Squat", null), 2, 5, null, 0)));
        assertThat(planner.build(noTemplateMinutes, rule(1, 4, 60), 0, List.of()).minutesPerSession())
                .isEqualTo(60);

        assertThat(planner.build(noTemplateMinutes, null, 0, List.of()).minutesPerSession()).isEqualTo(30);
        assertThat(planner.build(noTemplateMinutes, rule(1, 0, 0), 0, List.of()).minutesPerSession())
                .isEqualTo(30);
    }

    @Test
    @DisplayName("weekdaysFor: có rule thì theo mask, không thì chia đều")
    void weekdaysForVariants() {
        assertThat(planner.weekdaysFor(3, 3, rule(WeeklyRhythm.maskOf(DayOfWeek.MONDAY, DayOfWeek.FRIDAY), 4, 30)))
                .containsExactly(DayOfWeek.MONDAY, DayOfWeek.FRIDAY);

        // Rule có mask 0 -> chia đều theo daysPerWeek.
        assertThat(planner.weekdaysFor(4, 2, rule(0, 4, 30)))
                .containsExactly(DayOfWeek.MONDAY, DayOfWeek.THURSDAY);

        // daysPerWeek 0 -> chia theo số buổi; 7 buổi trải hết tuần.
        assertThat(planner.weekdaysFor(7, 0, null)).hasSize(7);

        // Không có buổi nào -> ít nhất một thứ, không lỗi.
        assertThat(planner.weekdaysFor(0, 0, null)).containsExactly(DayOfWeek.MONDAY);

        // Nhiều buổi hơn số slot -> không vượt quá Chủ nhật.
        assertThat(planner.weekdaysFor(20, 20, null)).allMatch(day -> day.getValue() <= 7);
    }

    @Test
    @DisplayName("build: adapter trả null -> dùng bài gốc")
    void buildWithNullAdaptation() {
        Exercise squat = exercise(1, "SQ", "Squat", "BODYWEIGHT_ONLY");
        DailyPlanTemplate plan = template(1, "Beginner", "HEALTH", 1, 30, true, LocalDateTime.now());
        addDay(plan, 1, workout("W1", "First", null, item(squat, 2, 8, null, 0)));
        when(adapter.adapt(any(), anyList(), any(), anyBoolean())).thenReturn(null);

        PlanExerciseItem result = planner.build(plan, null).rhythm().get(0).exercises().get(0);

        assertThat(result.name()).isEqualTo("Squat");
        assertThat(result.requiredEquipment()).isNull();
        assertThat(result.adapted()).isFalse();
        assertThat(result.equipmentMissing()).isFalse();
    }

    @Test
    @DisplayName("build: bài bị điều chỉnh -> hiển thị bài thay thế khi tìm thấy")
    void buildShowsAdaptedExercise() {
        Exercise pullUp = exercise(1, "PULL_UP", "Pull up", "PULL_UP_BAR");
        Exercise bandPullUp = exercise(2, "BAND_PULL_UP", "Band pull up", "RESISTANCE_BAND");
        DailyPlanTemplate plan = template(1, "Beginner", "HEALTH", 1, 30, true, LocalDateTime.now());
        addDay(plan, 1, workout("W1", "First", null, item(pullUp, 3, 10, null, 60)));
        when(adapter.adapt(any(), anyList(), any(), anyBoolean())).thenReturn(new AdaptationResult(
                Map.of("PULL_UP", "BAND_PULL_UP"),
                Map.of("PULL_UP", new AdaptedExercise("BAND_PULL_UP", "Band pull up", "PULL_UP",
                        "Pull up", "RESISTANCE_BAND", "PULL_UP_BAR", true, false, "reason"))));
        when(exercises.findByCode("BAND_PULL_UP")).thenReturn(Optional.of(bandPullUp));

        PlanExerciseItem result = planner.build(plan, null).rhythm().get(0).exercises().get(0);

        assertThat(result.name()).isEqualTo("Band pull up");
        assertThat(result.equipment()).isEqualTo("RESISTANCE_BAND");
        assertThat(result.requiredEquipment()).isEqualTo("PULL_UP_BAR");
        assertThat(result.adapted()).isTrue();
        assertThat(result.equipmentMissing()).isFalse();
    }

    @Test
    @DisplayName("build: bài thay thế không tìm thấy -> giữ bài gốc nhưng vẫn gắn cờ")
    void buildKeepsOriginalWhenReplacementMissing() {
        Exercise pullUp = exercise(1, "PULL_UP", "Pull up", "PULL_UP_BAR");
        DailyPlanTemplate plan = template(1, "Beginner", "HEALTH", 1, 30, true, LocalDateTime.now());
        addDay(plan, 1, workout("W1", "First", null, item(pullUp, 3, 10, null, 60)));
        when(adapter.adapt(any(), anyList(), any(), anyBoolean())).thenReturn(new AdaptationResult(
                Map.of("PULL_UP", "GONE"),
                Map.of("PULL_UP", new AdaptedExercise("GONE", "Gone", "PULL_UP", "Pull up",
                        "BODYWEIGHT_ONLY", "PULL_UP_BAR", true, true, "reason"))));
        when(exercises.findByCode("GONE")).thenReturn(Optional.empty());

        PlanExerciseItem result = planner.build(plan, null).rhythm().get(0).exercises().get(0);

        assertThat(result.name()).isEqualTo("Pull up");
        assertThat(result.adapted()).isTrue();
        assertThat(result.equipmentMissing()).isTrue();
    }

    @Test
    @DisplayName("build: bỏ bài tập null trong buổi tập")
    void buildSkipsNullExerciseItems() {
        Exercise squat = exercise(1, "SQ", "Squat", null);
        WorkoutEntry workout = workout("W1", "First", null, item(null, 3, 10, null, 0), item(squat, 1, 1, null, 0));
        DailyPlanTemplate plan = template(1, "Beginner", "HEALTH", 1, 30, true, LocalDateTime.now());
        addDay(plan, 1, workout);
        when(adapter.adapt(any(), anyList(), any(), anyBoolean())).thenReturn(AdaptationResult.empty());

        assertThat(planner.build(plan, null).rhythm().get(0).exercises()).hasSize(1);
    }

    @Test
    @DisplayName("detail: 1 set không reps/giây -> '1 set', nhiều set -> 'N sets'")
    void detailVariants() {
        Exercise squat = exercise(1, "SQ", "Squat", null);
        WorkoutEntry workout = workout("W1", "First", null,
                item(squat, 1, null, null, 0),
                item(squat, 3, null, null, 0),
                item(squat, 0, null, null, 0),
                item(squat, 2, 0, 0, 15));
        DailyPlanTemplate plan = template(1, "Beginner", "HEALTH", 1, 30, true, LocalDateTime.now());
        addDay(plan, 1, workout);
        when(adapter.adapt(any(), anyList(), any(), anyBoolean())).thenReturn(AdaptationResult.empty());

        List<PlanExerciseItem> items = planner.build(plan, null).rhythm().get(0).exercises();

        assertThat(items).extracting(PlanExerciseItem::detail)
                .containsExactly("1 set", "3 sets", "1 set", "2 sets · rest 15s");
    }

    @Test
    @DisplayName("normaliseGoal: mặc định HEALTH, chỉ nhận SKILLS")
    void normaliseGoalValues() {
        assertThat(WeeklySchedulePlanner.normaliseGoal(null)).isEqualTo("HEALTH");
        assertThat(WeeklySchedulePlanner.normaliseGoal("  ")).isEqualTo("HEALTH");
        assertThat(WeeklySchedulePlanner.normaliseGoal(" skills ")).isEqualTo("SKILLS");
        assertThat(WeeklySchedulePlanner.normaliseGoal("OTHER")).isEqualTo("HEALTH");
    }
}
