package com.calishealth.service;

import com.calishealth.dtos.ExerciseDtos.CreateWorkoutRequest;
import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.ExerciseDtos.QuickUpdateWorkoutRequest;
import com.calishealth.dtos.ExerciseDtos.WorkoutResponse;
import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.User;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Coverage boost for {@link WorkoutService}: usage derivation, equipment filter, soft-delete and quick update. */
class WorkoutServiceCoverageBoostTest {
    private WorkoutRepository workouts;
    private ExerciseRepository exercises;
    private UserRepository users;
    private FitnessLevelRepository fitnessLevels;
    private DailyPlanTemplateRepository dailyPlanTemplates;
    private WorkoutService service;
    private User member;

    @BeforeEach
    void setUp() {
        workouts = mock(WorkoutRepository.class);
        exercises = mock(ExerciseRepository.class);
        users = mock(UserRepository.class);
        fitnessLevels = mock(FitnessLevelRepository.class);
        dailyPlanTemplates = mock(DailyPlanTemplateRepository.class);
        service = new WorkoutService(workouts, exercises, users, fitnessLevels,
                mock(ContentNameGuardService.class), dailyPlanTemplates);
        member = new User();
        member.setId(3L);
        member.setEmail("member@example.test");
        member.setFullName("Test Member");
        lenient().when(users.findByEmail("member@example.test")).thenReturn(Optional.of(member));
        lenient().when(dailyPlanTemplates.findActiveDailyPlanUsage()).thenReturn(List.of());
        FitnessLevel active = new FitnessLevel();
        active.setName("Beginner");
        active.setStatus("ACTIVE");
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(active));
    }

    private static Exercise exercise(Long id, String code, String name, String equipment, String muscle) {
        Exercise exercise = new Exercise();
        exercise.setId(id);
        exercise.setCode(code);
        exercise.setName(name);
        exercise.setEquipment(equipment);
        exercise.setMuscleGroup(muscle);
        return exercise;
    }

    private static Exercise exercise(Long id, String equipment) {
        return exercise(id, "EX-" + id, "Exercise " + id, equipment, "Chest");
    }

    private static WorkoutEntry workout(Long id, String name, String status, Exercise... items) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setId(id);
        workout.setCode("W-" + id);
        workout.setName(name);
        workout.setLevel("Beginner");
        workout.setType("WORKOUT");
        workout.setSystem(true);
        workout.setTemplateStatus("PUBLISHED");
        workout.setModerationStatus(status);
        workout.setUpdatedAt(LocalDateTime.of(2026, 12, 1, 9, 0));
        workout.setExercises(new ArrayList<>());
        for (Exercise item : items) {
            WorkoutExerciseItem entry = new WorkoutExerciseItem();
            entry.setExercise(item);
            entry.setSets(3);
            entry.setReps(10);
            workout.getExercises().add(entry);
        }
        return workout;
    }

    @Test
    @DisplayName("findAll: derives daily plan usage from active template rows, skipping malformed rows")
    void findAllIncludesDailyPlanUsage() {
        WorkoutEntry first = workout(1L, "Alpha", "ACTIVE");
        WorkoutEntry second = workout(2L, "Beta", "ACTIVE");
        when(workouts.findAll()).thenReturn(List.of(first, second));
        when(dailyPlanTemplates.findActiveDailyPlanUsage()).thenReturn(Arrays.asList(
                new Object[]{1L, "PLAN_A"},
                new Object[]{1L, "PLAN_B"},
                new Object[]{null, "PLAN_C"},
                new Object[]{2L}));

        List<WorkoutResponse> all = service.findAll();

        assertThat(all).hasSize(2);
        assertThat(all.get(0).usedInDailyPlan()).isTrue();
        assertThat(all.get(0).dailyPlanCount()).isEqualTo(2);
        assertThat(all.get(0).dailyPlanCodes()).containsExactly("PLAN_A", "PLAN_B");
        assertThat(all.get(1).usedInDailyPlan()).isFalse();
    }

    @Test
    @DisplayName("findAll: filters by NONE and DUMBBELLS equipment codes, skips deleted")
    void findAllFiltersByEquipment() {
        WorkoutEntry bodyweight = workout(1L, "Alpha", "ACTIVE", exercise(1L, "BODYWEIGHT_ONLY"));
        WorkoutEntry dumbbells = workout(2L, "Beta", "ACTIVE", exercise(2L, "DUMBBELLS"));
        WorkoutEntry deleted = workout(3L, "Deleted", "DELETED", exercise(1L, "BODYWEIGHT_ONLY"));
        when(workouts.findAll()).thenReturn(List.of(bodyweight, dumbbells, deleted));

        List<WorkoutResponse> none = service.findAll("NONE");
        assertThat(none).extracting(WorkoutResponse::name).containsExactly("Alpha");
        assertThat(none.get(0).equipment()).isNull();

        List<WorkoutResponse> withWeights = service.findAll("DUMBBELLS");
        assertThat(withWeights).extracting(WorkoutResponse::name).containsExactly("Beta");
        assertThat(withWeights.get(0).equipment()).isEqualTo("DUMBBELLS");

        assertThat(service.findAll("ALL", true)).extracting(WorkoutResponse::name)
                .contains("Alpha", "Beta", "Deleted");
    }

    @Test
    @DisplayName("findByCode: unknown code throws 404")
    void findByCodeMissingThrows() {
        when(workouts.findByCode("NOPE")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.findByCode("NOPE"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    @DisplayName("create: blank Vietnamese translations are normalized to null")
    void createNormalisesBlankTranslations() {
        Exercise known = exercise(1L, "EX-1", "Squat", "BODYWEIGHT_ONLY", "Legs");
        when(exercises.findAllByCodeIn(List.of("EX-1"))).thenReturn(List.of(known));
        when(workouts.save(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        var created = service.create(new CreateWorkoutRequest(
                "Tên", "Mô tả", "WORKOUT", "Beginner", 3, 1, "DRAFT",
                List.of("EX-1"), List.of(), List.of(), "  ", "  "), "member@example.test");

        assertThat(created.nameVi()).isNull();
        assertThat(created.descriptionVi()).isNull();
        assertThat(created.name()).isEqualTo("Tên");
        assertThat(created.level()).isEqualTo("Beginner");
    }

    @Test
    @DisplayName("quickUpdate: clamps sets/reps and rejects invalid deltas")
    void quickUpdateClampsAndValidates() {
        WorkoutEntry entry = workout(1L, "Alpha", "ACTIVE", exercise(1L, "BODYWEIGHT_ONLY"));
        when(workouts.findByCode("W-1")).thenReturn(Optional.of(entry));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        var updated = service.quickUpdate("W-1", new QuickUpdateWorkoutRequest(18, 95, null));

        assertThat(updated.exercises().get(0).sets()).isEqualTo(20);
        assertThat(updated.exercises().get(0).reps()).isEqualTo(100);

        assertThatThrownBy(() -> service.quickUpdate("W-1", new QuickUpdateWorkoutRequest(0, 0, null)))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("at least one change");
        assertThatThrownBy(() -> service.quickUpdate("W-1", new QuickUpdateWorkoutRequest(99, 0, null)))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("outside the allowed range");
    }

    @Test
    @DisplayName("deleteByCode: marks DELETED and updateStatus refuses deleted workouts")
    void softDeleteAndUpdateStatus() {
        WorkoutEntry entry = workout(1L, "Alpha", "ACTIVE", exercise(1L, "BODYWEIGHT_ONLY"));
        when(workouts.findByCode("W-1")).thenReturn(Optional.of(entry));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        service.deleteByCode("W-1");
        assertThat(entry.getModerationStatus()).isEqualTo("DELETED");

        assertThatThrownBy(() -> service.updateStatus("W-1", true))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }
}
