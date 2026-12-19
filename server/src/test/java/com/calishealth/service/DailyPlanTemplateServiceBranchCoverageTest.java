package com.calishealth.service;

import com.calishealth.dtos.DailyPlanDtos.DailyPlanDayRequest;
import com.calishealth.dtos.DailyPlanDtos.DailyPlanTemplateRequest;
import com.calishealth.dtos.DailyPlanDtos.DailyPlanTemplateResponse;
import com.calishealth.models.DailyPlanDay;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.Exercise;
import com.calishealth.models.ExerciseMuscleGroup;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MuscleGroup;
import com.calishealth.models.User;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;

/**
 * Extra branch coverage for {@link DailyPlanTemplateService}: nulls, defaults, validation
 * boundaries and every enum/switch side that the main test class does not hit.
 */
@ExtendWith(MockitoExtension.class)
class DailyPlanTemplateServiceBranchCoverageTest {
    @Mock private DailyPlanTemplateRepository templates;
    @Mock private WorkoutRepository workouts;
    @Mock private FitnessLevelRepository fitnessLevels;
    @Mock private UserRepository users;
    @InjectMocks private DailyPlanTemplateService service;

    private static final String EMAIL = "cm@example.test";

    private static User creator() {
        User user = new User();
        user.setId(1L);
        user.setEmail(EMAIL);
        user.setFullName("Content Manager");
        return user;
    }

    private static FitnessLevel level(String name, String status) {
        FitnessLevel level = new FitnessLevel();
        level.setName(name);
        level.setStatus(status);
        return level;
    }

    private static Exercise exercise(String type) {
        Exercise exercise = new Exercise();
        exercise.setCode("EX-1");
        exercise.setName("Exercise");
        exercise.setType(type);
        exercise.setMuscleGroups(new ArrayList<>());
        return exercise;
    }

    private static WorkoutEntry workout(String code, String level, String status) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setId(1L);
        workout.setCode(code);
        workout.setName("Workout " + code);
        workout.setType("WORKOUT");
        workout.setSource("SYSTEM");
        workout.setLevel(level);
        workout.setTemplateStatus(status);
        WorkoutExerciseItem item = new WorkoutExerciseItem();
        item.setExercise(exercise("HEALTH"));
        workout.setExercises(new ArrayList<>(List.of(item)));
        return workout;
    }

    private static DailyPlanTemplate template(String code, String level, String goal, int days, int minutes,
                                              boolean active) {
        DailyPlanTemplate template = new DailyPlanTemplate();
        template.setId(1L);
        template.setCode(code);
        template.setName("Plan " + code);
        template.setLevel(level);
        template.setGoal(goal);
        template.setDaysPerWeek(days);
        template.setEstimatedMinutesPerSession(minutes);
        template.setActive(active);
        template.setCreatedBy(creator());
        template.setUpdatedAt(LocalDateTime.of(2026, 1, 1, 0, 0));
        return template;
    }

    private static DailyPlanTemplateRequest request(String name, String goal, Integer days, Integer minutes,
                                                    Boolean active, List<DailyPlanDayRequest> dayRequests) {
        return new DailyPlanTemplateRequest(name, "desc", null, null, "Beginner", goal, days, minutes, active,
                dayRequests);
    }

    private static DailyPlanDayRequest day(Integer number, String code) {
        return new DailyPlanDayRequest(number, code);
    }

    // ---------------------------------------------------------------- defaults

    @Test
    @DisplayName("create: null goal/days/minutes/active default to HEALTH, 3 days, 30 minutes, active")
    void createUsesDefaults() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        for (int dayNumber = 1; dayNumber <= 3; dayNumber++) {
            lenient().when(workouts.findByCode("WO-" + dayNumber))
                    .thenReturn(Optional.of(workout("WO-" + dayNumber, "Beginner", "PUBLISHED")));
        }
        lenient().when(templates.save(any(DailyPlanTemplate.class))).thenAnswer(i -> i.getArgument(0));

        DailyPlanTemplateResponse response = service.create(request("Name", null, null, null, null,
                List.of(day(1, "WO-1"), day(2, "WO-2"), day(3, "WO-3"))), EMAIL);

        assertThat(response.goal()).isEqualTo(DailyPlanTemplateService.DEFAULT_GOAL);
        assertThat(response.daysPerWeek()).isEqualTo(3);
        assertThat(response.estimatedMinutesPerSession()).isEqualTo(DailyPlanTemplateService.DEFAULT_ESTIMATED_MINUTES);
        assertThat(response.active()).isTrue();
    }

    @Test
    @DisplayName("create: explicit goal is upper-cased and trimmed")
    void createNormalisesGoal() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        lenient().when(workouts.findByCode("WO-1")).thenReturn(Optional.of(workout("WO-1", "Beginner", "PUBLISHED")));
        lenient().when(templates.save(any(DailyPlanTemplate.class))).thenAnswer(i -> i.getArgument(0));

        DailyPlanTemplateResponse response = service.create(request("Name", " skills ", 1, 45, true,
                List.of(day(1, "WO-1"))), EMAIL);

        assertThat(response.goal()).isEqualTo("SKILLS");
        assertThat(response.estimatedMinutesPerSession()).isEqualTo(45);
    }

    @Test
    @DisplayName("create: unknown goal -> 400")
    void createRejectsUnknownGoal() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));

        assertThatThrownBy(() -> service.create(request("Name", "STRENGTH", 1, 30, true, List.of(day(1, "WO-1"))), EMAIL))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("create: unsupported minutes -> 400")
    void createRejectsUnsupportedMinutes() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));

        assertThatThrownBy(() -> service.create(request("Name", null, 1, 20, true, List.of(day(1, "WO-1"))), EMAIL))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("create: null description and translations are stored as blank/null")
    void createHandlesNullDescription() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        lenient().when(workouts.findByCode("WO-1")).thenReturn(Optional.of(workout("WO-1", "Beginner", "PUBLISHED")));
        lenient().when(templates.save(any(DailyPlanTemplate.class))).thenAnswer(i -> i.getArgument(0));

        DailyPlanTemplateResponse response = service.create(new DailyPlanTemplateRequest(
                " Name ", null, "  ", "", "Beginner", null, 1, null, false, List.of(day(1, "WO-1"))), EMAIL);

        assertThat(response.name()).isEqualTo("Name");
        assertThat(response.description()).isEmpty();
        assertThat(response.nameVi()).isNull();
        assertThat(response.descriptionVi()).isNull();
    }

    // ------------------------------------------------------------ day validation

    @Test
    @DisplayName("create: null day request -> 400")
    void createRejectsNullDay() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));
        List<DailyPlanDayRequest> days = new ArrayList<>();
        days.add(null);

        assertThatThrownBy(() -> service.create(request("Name", null, 1, 30, true, days), EMAIL))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("create: null day number -> 400")
    void createRejectsNullDayNumber() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));

        assertThatThrownBy(() -> service.create(request("Name", null, 1, 30, true, List.of(day(null, "WO-1"))), EMAIL))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("create: blank workout code -> 400")
    void createRejectsBlankWorkoutCode() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));

        assertThatThrownBy(() -> service.create(request("Name", null, 1, 30, true, List.of(day(1, "  "))), EMAIL))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("create: workout code is trimmed before lookup")
    void createTrimsWorkoutCode() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        lenient().when(workouts.findByCode("WO-1")).thenReturn(Optional.of(workout("WO-1", "Beginner", "PUBLISHED")));
        lenient().when(templates.save(any(DailyPlanTemplate.class))).thenAnswer(i -> i.getArgument(0));

        assertThat(service.create(request("Name", null, 1, 30, true, List.of(day(1, " WO-1 "))), EMAIL).days())
                .hasSize(1);
    }

    @Test
    @DisplayName("create: workout type DAILY_TRAINING_PLAN -> 400")
    void createRejectsPlanWorkout() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        WorkoutEntry plan = workout("WO-1", "Beginner", "PUBLISHED");
        plan.setType("DAILY_TRAINING_PLAN");
        lenient().when(workouts.findByCode("WO-1")).thenReturn(Optional.of(plan));

        assertThatThrownBy(() -> service.create(request("Name", null, 1, 30, true, List.of(day(1, "WO-1"))), EMAIL))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("create: source is case insensitive when checking SYSTEM")
    void createAcceptsLowerCaseSystemSource() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        WorkoutEntry workout = workout("WO-1", "Beginner", "PUBLISHED");
        workout.setSource("system");
        lenient().when(workouts.findByCode("WO-1")).thenReturn(Optional.of(workout));
        lenient().when(templates.save(any(DailyPlanTemplate.class))).thenAnswer(i -> i.getArgument(0));

        assertThat(service.create(request("Name", null, 1, 30, true, List.of(day(1, "WO-1"))), EMAIL).days())
                .hasSize(1);
    }

    // ----------------------------------------------------------------- update

    @Test
    @DisplayName("update: null request -> 400")
    void updateRejectsNullRequest() {
        lenient().when(templates.findByCode("DP-1")).thenReturn(Optional.of(template("DP-1", "Beginner", "HEALTH", 1, 30, true)));

        assertThatThrownBy(() -> service.update("DP-1", null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("update: unchanged level and goal keeps the existing level active check")
    void updateUnchangedLevelSkipsActiveLevelCheck() {
        DailyPlanTemplate template = template("DP-1", "Beginner", "HEALTH", 1, 30, true);
        DailyPlanDay planDay = new DailyPlanDay();
        planDay.setDayNumber(1);
        planDay.setWorkout(workout("WO-1", "Beginner", "PUBLISHED"));
        template.setDays(new ArrayList<>(List.of(planDay)));
        lenient().when(templates.findByCode("DP-1")).thenReturn(Optional.of(template));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        lenient().when(workouts.findByCode("WO-1")).thenReturn(Optional.of(workout("WO-1", "Beginner", "PUBLISHED")));
        lenient().when(templates.findAll()).thenReturn(List.of(template));
        lenient().when(templates.saveAndFlush(any(DailyPlanTemplate.class))).thenAnswer(i -> i.getArgument(0));

        DailyPlanTemplateResponse response = service.update("DP-1",
                request("Renamed", "HEALTH", 1, 30, true, List.of(day(1, "WO-1"))));

        assertThat(response.name()).isEqualTo("Renamed");
    }

    @Test
    @DisplayName("update: changing only the goal re-validates the level and conflict")
    void updateGoalChangeRevalidates() {
        DailyPlanTemplate template = template("DP-1", "Beginner", "HEALTH", 1, 30, true);
        DailyPlanDay planDay = new DailyPlanDay();
        planDay.setDayNumber(1);
        planDay.setWorkout(workout("WO-1", "Beginner", "PUBLISHED"));
        template.setDays(new ArrayList<>(List.of(planDay)));
        lenient().when(templates.findByCode("DP-1")).thenReturn(Optional.of(template));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        lenient().when(workouts.findByCode("WO-1")).thenReturn(Optional.of(workout("WO-1", "Beginner", "PUBLISHED")));
        lenient().when(templates.findAll()).thenReturn(List.of(template("DP-OTHER", "Beginner", "SKILLS", 1, 30, true)));
        lenient().when(templates.saveAndFlush(any(DailyPlanTemplate.class))).thenAnswer(i -> i.getArgument(0));

        assertThatThrownBy(() -> service.update("DP-1",
                request("Renamed", "SKILLS", 1, 30, true, List.of(day(1, "WO-1")))))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    @DisplayName("update: null template goal compared as default")
    void updateNullTemplateGoalUsesDefault() {
        DailyPlanTemplate template = template("DP-1", "Beginner", null, 1, 30, true);
        DailyPlanDay planDay = new DailyPlanDay();
        planDay.setDayNumber(1);
        planDay.setWorkout(workout("WO-1", "Beginner", "PUBLISHED"));
        template.setDays(new ArrayList<>(List.of(planDay)));
        lenient().when(templates.findByCode("DP-1")).thenReturn(Optional.of(template));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        lenient().when(workouts.findByCode("WO-1")).thenReturn(Optional.of(workout("WO-1", "Beginner", "PUBLISHED")));
        lenient().when(templates.findAll()).thenReturn(List.of(template));
        lenient().when(templates.saveAndFlush(any(DailyPlanTemplate.class))).thenAnswer(i -> i.getArgument(0));

        assertThat(service.update("DP-1", request("Name", "HEALTH", 1, 30, true, List.of(day(1, "WO-1")))).goal())
                .isEqualTo("HEALTH");
    }

    // ------------------------------------------------------------- updateStatus

    @Test
    @DisplayName("updateStatus: level missing from repository is treated as active")
    void updateStatusMissingLevelIsTreatedAsActive() {
        DailyPlanTemplate template = template("DP-1", "Beginner", "HEALTH", 1, 30, false);
        DailyPlanDay planDay = new DailyPlanDay();
        planDay.setDayNumber(1);
        planDay.setWorkout(workout("WO-1", "Beginner", "PUBLISHED"));
        template.setDays(new ArrayList<>(List.of(planDay)));
        lenient().when(templates.findByCode("DP-1")).thenReturn(Optional.of(template));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.empty());
        lenient().when(templates.findAll()).thenReturn(List.of(template));
        lenient().when(templates.saveAndFlush(any(DailyPlanTemplate.class))).thenAnswer(i -> i.getArgument(0));

        assertThat(service.updateStatus("DP-1", true).active()).isTrue();
    }

    // ------------------------------------------------------- assertNoOtherActive

    @Test
    @DisplayName("create: other plan differs by code/active/level/goal/days/minutes so no conflict")
    void createAllowsPlanWhenEveryConflictConditionDiffers() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator()));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        lenient().when(workouts.findByCode("WO-1")).thenReturn(Optional.of(workout("WO-1", "Beginner", "PUBLISHED")));
        DailyPlanTemplate inactive = template("DP-A", "Beginner", "HEALTH", 1, 30, false);
        DailyPlanTemplate otherLevel = template("DP-B", "Advanced", "HEALTH", 1, 30, true);
        DailyPlanTemplate otherGoal = template("DP-C", "Beginner", "SKILLS", 1, 30, true);
        DailyPlanTemplate otherDays = template("DP-D", "Beginner", "HEALTH", 2, 30, true);
        DailyPlanTemplate otherMinutes = template("DP-E", "Beginner", "HEALTH", 1, 45, true);
        lenient().when(templates.findAll()).thenReturn(List.of(inactive, otherLevel, otherGoal, otherDays, otherMinutes));
        lenient().when(templates.save(any(DailyPlanTemplate.class))).thenAnswer(i -> i.getArgument(0));

        assertThat(service.create(request("Name", "HEALTH", 1, 30, true, List.of(day(1, "WO-1"))), EMAIL).code())
                .startsWith("DP-");
    }

    @Test
    @DisplayName("update: the template itself is excluded from the active conflict check")
    void updateExcludesItselfFromConflictCheck() {
        DailyPlanTemplate template = template("DP-1", "Beginner", "HEALTH", 1, 30, true);
        DailyPlanDay planDay = new DailyPlanDay();
        planDay.setDayNumber(1);
        planDay.setWorkout(workout("WO-1", "Beginner", "PUBLISHED"));
        template.setDays(new ArrayList<>(List.of(planDay)));
        lenient().when(templates.findByCode("DP-1")).thenReturn(Optional.of(template));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        lenient().when(workouts.findByCode("WO-1")).thenReturn(Optional.of(workout("WO-1", "Beginner", "PUBLISHED")));
        lenient().when(templates.findAll()).thenReturn(List.of(template));
        lenient().when(templates.saveAndFlush(any(DailyPlanTemplate.class))).thenAnswer(i -> i.getArgument(0));

        assertThat(service.update("DP-1", request("Name", "HEALTH", 1, 30, true, List.of(day(1, "WO-1")))).code())
                .isEqualTo("DP-1");
    }

    // --------------------------------------------------------- response mapping

    @Test
    @DisplayName("toResponse: null, blank and duplicate exercise types are filtered and sorted")
    void toResponseFiltersWorkoutTypes() {
        DailyPlanTemplate template = template("DP-1", "Beginner", "HEALTH", 1, 30, true);
        WorkoutEntry workout = workout("WO-1", "Beginner", "PUBLISHED");
        WorkoutExerciseItem health = new WorkoutExerciseItem();
        health.setExercise(exercise("health"));
        WorkoutExerciseItem skill = new WorkoutExerciseItem();
        skill.setExercise(exercise("SKILL"));
        WorkoutExerciseItem blank = new WorkoutExerciseItem();
        blank.setExercise(exercise(" "));
        WorkoutExerciseItem noType = new WorkoutExerciseItem();
        noType.setExercise(exercise(null));
        WorkoutExerciseItem nullExercise = new WorkoutExerciseItem();
        nullExercise.setExercise(null);
        workout.setExercises(new ArrayList<>(List.of(health, skill, blank, noType, nullExercise, health)));
        DailyPlanDay planDay = new DailyPlanDay();
        planDay.setDayNumber(1);
        planDay.setWorkout(workout);
        template.setDays(new ArrayList<>(List.of(planDay)));
        lenient().when(templates.findAll()).thenReturn(List.of(template));

        assertThat(service.findAll().get(0).days().get(0).workoutTypes()).containsExactly("HEALTH", "SKILL");
    }

    @Test
    @DisplayName("toResponse: target muscles skip null and blank names and are distinct and sorted")
    void toResponseFiltersTargetMuscles() {
        DailyPlanTemplate template = template("DP-1", "Beginner", "HEALTH", 1, 30, true);
        WorkoutEntry workout = workout("WO-1", "Beginner", "PUBLISHED");
        Exercise exercise = exercise("HEALTH");
        exercise.setMuscleGroups(new ArrayList<>(List.of(
                muscleLink("Chest"),
                muscleLink(null),
                muscleLink(" "),
                muscleLink("Back"),
                muscleLink("Chest"))));
        WorkoutExerciseItem item = new WorkoutExerciseItem();
        item.setExercise(exercise);
        workout.setExercises(new ArrayList<>(List.of(item)));
        DailyPlanDay planDay = new DailyPlanDay();
        planDay.setDayNumber(1);
        planDay.setWorkout(workout);
        template.setDays(new ArrayList<>(List.of(planDay)));
        lenient().when(templates.findAll()).thenReturn(List.of(template));

        assertThat(service.findAll().get(0).days().get(0).targetMuscles()).containsExactly("Back", "Chest");
    }

    @Test
    @DisplayName("toResponse: plan workout with null exercises keeps only distinct non-null exercises")
    void toResponsePlanItemsDistinct() {
        DailyPlanTemplate template = template("DP-1", "Beginner", "HEALTH", 1, 30, true);
        WorkoutEntry plan = workout("WO-1", "Beginner", "PUBLISHED");
        plan.setType("DAILY_TRAINING_PLAN");
        Exercise first = exercise("HEALTH");
        Exercise second = exercise("SKILL");
        com.calishealth.models.WorkoutPlanItem firstItem = new com.calishealth.models.WorkoutPlanItem();
        firstItem.setExercise(first);
        com.calishealth.models.WorkoutPlanItem duplicate = new com.calishealth.models.WorkoutPlanItem();
        duplicate.setExercise(first);
        com.calishealth.models.WorkoutPlanItem secondItem = new com.calishealth.models.WorkoutPlanItem();
        secondItem.setExercise(second);
        plan.setPlanItems(new ArrayList<>(List.of(firstItem, duplicate, secondItem)));
        DailyPlanDay planDay = new DailyPlanDay();
        planDay.setDayNumber(1);
        planDay.setWorkout(plan);
        template.setDays(new ArrayList<>(List.of(planDay)));
        lenient().when(templates.findAll()).thenReturn(List.of(template));

        assertThat(service.findAll().get(0).days().get(0).workoutTypes()).containsExactly("HEALTH", "SKILL");
    }

    private static ExerciseMuscleGroup muscleLink(String name) {
        MuscleGroup group = new MuscleGroup();
        group.setName(name);
        ExerciseMuscleGroup link = new ExerciseMuscleGroup();
        link.setMuscleGroup(group);
        return link;
    }
}
