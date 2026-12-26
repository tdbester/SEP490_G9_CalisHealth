package com.calishealth.service;

import com.calishealth.models.Exercise;
import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.WorkoutFilterRequestDTO;
import com.calishealth.models.ExerciseMuscleGroup;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MuscleGroup;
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
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Coverage boost for {@link LibraryWorkoutService}: in-Java filters, pagination and lock states. */
class LibraryWorkoutServiceCoverageBoostTest {
    private static final String EMAIL = "member@example.test";

    private WorkoutRepository workouts;
    private ExerciseRepository exercises;
    private UserRepository users;
    private FitnessLevelRepository fitnessLevels;
    private ContentNameGuardService contentNameGuard;
    private ExerciseUnlockService unlockService;
    private DailyPlanTemplateRepository dailyPlanTemplates;
    private LibraryWorkoutService service;
    private User member;

    @BeforeEach
    void setUp() {
        workouts = mock(WorkoutRepository.class);
        exercises = mock(ExerciseRepository.class);
        users = mock(UserRepository.class);
        fitnessLevels = mock(FitnessLevelRepository.class);
        contentNameGuard = mock(ContentNameGuardService.class);
        unlockService = mock(ExerciseUnlockService.class);
        dailyPlanTemplates = mock(DailyPlanTemplateRepository.class);
        service = new LibraryWorkoutService(workouts, exercises, users, fitnessLevels,
                contentNameGuard, unlockService, dailyPlanTemplates);
        member = new User();
        member.setId(9L);
        member.setEmail(EMAIL);
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        lenient().when(fitnessLevels.findByNameIgnoreCase(anyString())).thenReturn(Optional.empty());
        lenient().when(dailyPlanTemplates.findScheduledWorkoutIds()).thenReturn(List.of());
        lenient().when(unlockService.statesByExercise(anyLong())).thenReturn(Map.of());
        lenient().when(unlockService.isLevelLockedFor(any(), any())).thenReturn(false);
        lenient().when(unlockService.lockedExerciseIds(any(), anyLong())).thenReturn(Set.of());
    }

    private static Exercise exercise(Long id, String name, String equipment, String muscle) {
        Exercise exercise = new Exercise();
        exercise.setId(id);
        exercise.setCode("EX-" + id);
        exercise.setName(name);
        exercise.setLevel("Beginner");
        exercise.setSource("SYSTEM");
        exercise.setActive(true);
        exercise.setModerationStatus("ACTIVE");
        exercise.setEquipment(equipment);
        exercise.setMuscleGroup(muscle);
        MuscleGroup group = new MuscleGroup();
        group.setName(muscle);
        ExerciseMuscleGroup link = new ExerciseMuscleGroup();
        link.setExercise(exercise);
        link.setMuscleGroup(group);
        exercise.setMuscleGroups(new ArrayList<>(List.of(link)));
        return exercise;
    }

    private static WorkoutEntry workout(Long id, String name, boolean system, Exercise... items) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setId(id);
        workout.setCode("WO-" + id);
        workout.setName(name);
        workout.setLevel("Beginner");
        workout.setType("HEALTH");
        workout.setSystem(system);
        workout.setModerationStatus("ACTIVE");
        workout.setTemplateStatus("PUBLISHED");
        workout.setSharedWithCommunity(true);
        workout.setCreatedAt(LocalDateTime.of(2026, 12, 1, 9, 0));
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

    private static WorkoutFilterRequestDTO filter(int page, int size, String equipment, String muscle, String lockStatus) {
        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setPage(page);
        filter.setSize(size);
        filter.setLevel("ALL");
        filter.setEquipment(equipment);
        filter.setMuscleGroup(muscle);
        filter.setLockStatus(lockStatus);
        filter.setSortBy("NEWEST");
        return filter;
    }

    @Test
    @DisplayName("getSystemWorkouts: muscle filter uses the in-Java paginate path")
    void systemWorkoutsUseInJavaPaginationPath() {
        Exercise dumbbell = exercise(1L, "Dumbbell Press", "DUMBBELLS", "Chest");
        Exercise bodyweight = exercise(2L, "Push Up", "BODYWEIGHT_ONLY", "Chest");
        WorkoutEntry first = workout(1L, "Alpha", true, dumbbell);
        WorkoutEntry second = workout(2L, "Beta", true, bodyweight);
        when(workouts.findAll(any(Specification.class), any(Sort.class)))
                .thenReturn(List.of(first, second));
        when(workouts.findAll(any(Specification.class), any(PageRequest.class)))
                .thenReturn(new PageImpl<>(List.of(first, second)));

        var response = service.getSystemWorkouts(EMAIL, "HEALTH", filter(1, 1, "ALL", "Chest", "ALL"));

        assertThat(response.totalElements()).isEqualTo(2);
        assertThat(response.totalPages()).isEqualTo(2);
        assertThat(response.currentPage()).isEqualTo(1);
        assertThat(response.content()).hasSize(1);
        assertThat(response.muscleGroupCounts()).containsEntry("All", 2L).containsEntry("Chest", 2L);
    }

    @Test
    @DisplayName("getSystemWorkouts: equipment NONE filter uses Java-side equipment matching")
    void systemWorkoutsFilterByEquipmentNone() {
        WorkoutEntry bodyweight = workout(1L, "Alpha", true, exercise(1L, "Squat", "BODYWEIGHT_ONLY", "Legs"));
        WorkoutEntry weighted = workout(2L, "Beta", true, exercise(2L, "Press", "DUMBBELLS", "Chest"));
        when(workouts.findAll(any(Specification.class), any(Sort.class)))
                .thenReturn(List.of(bodyweight, weighted));

        var response = service.getSystemWorkouts(EMAIL, "SKILL", filter(0, 5, "NONE", null, "ALL"));

        assertThat(response.content()).extracting("title").containsExactly("Alpha");
    }

    @Test
    @DisplayName("getSystemWorkoutDetail: unknown member throws ResourceNotFoundException")
    void systemWorkoutDetailForUnknownMember() {
        assertThatThrownBy(() -> service.getSystemWorkoutDetail("nobody@example.test", 1L))
                .isInstanceOf(com.calishealth.exception.ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("getSystemWorkoutDetail: level-locked workout prefixes the locked names")
    void systemWorkoutDetailLevelLockedAddsLevelMessage() {
        WorkoutEntry system = workout(1L, "Alpha", true, exercise(1L, "Squat", "BODYWEIGHT_ONLY", "Legs"));
        when(workouts.findById(1L)).thenReturn(Optional.of(system));
        when(unlockService.isLevelLockedFor(9L, "Beginner")).thenReturn(true);
        when(unlockService.lockedExerciseIds(any(), eq(9L))).thenReturn(Set.of(1L));

        var detail = service.getSystemWorkoutDetail(EMAIL, 1L);

        assertThat(detail.locked()).isTrue();
        assertThat(detail.levelLocked()).isTrue();
        assertThat(detail.lockedExerciseNames()).contains("Squat");
    }

    @Test
    @DisplayName("createWorkout: unknown level rank falls back to lowest configured level")
    void createWorkoutUsesLowestLevelWhenRequestedLevelBlank() {
        Exercise known = exercise(1L, "Squat", "BODYWEIGHT_ONLY", "Legs");
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(exercises.findAll(any(Specification.class))).thenReturn(List.of(known));
        when(fitnessLevels.findByNameIgnoreCase("")).thenReturn(Optional.empty());
        FitnessLevel lowest = new FitnessLevel();
        lowest.setName("Beginner");
        lowest.setScoreMin(0);
        lowest.setStatus("ACTIVE");
        when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(lowest));
        when(fitnessLevels.findAll()).thenReturn(List.of(lowest));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        var created = service.createWorkout(EMAIL,
                new com.calishealth.dtos.CreateUpdateWorkoutRequestDTO(
                        "Custom A", "desc", "", "CUSTOM", false,
                        List.of(new com.calishealth.dtos.WorkoutItemDTO(1L, 0, 3, 10, null, "REPS", 60))));

        assertThat(created.level()).isEqualTo("Beginner");
    }

    @Test
    @DisplayName("createWorkout: inactive level is rejected")
    void createWorkoutRejectsInactiveLevel() {
        Exercise known = exercise(1L, "Squat", "BODYWEIGHT_ONLY", "Legs");
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(exercises.findAll(any(Specification.class))).thenReturn(List.of(known));
        FitnessLevel inactive = new FitnessLevel();
        inactive.setName("Beginner");
        inactive.setScoreMin(0);
        inactive.setStatus("INACTIVE");
        when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(inactive));

        assertThatThrownBy(() -> service.createWorkout(EMAIL,
                new com.calishealth.dtos.CreateUpdateWorkoutRequestDTO(
                        "Custom A", "desc", "Beginner", "CUSTOM", false,
                        List.of(new com.calishealth.dtos.WorkoutItemDTO(1L, 0, 3, 10, null, "REPS", 60)))))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class)
                .hasMessageContaining("inactive");
    }
}
