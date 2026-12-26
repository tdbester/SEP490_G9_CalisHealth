package com.calishealth.service;

import com.calishealth.dtos.ExerciseDtos.CreateExerciseRequest;
import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.User;
import com.calishealth.repository.ExerciseModerationHistoryRepository;
import com.calishealth.repository.ExerciseReferenceFrameRepository;
import com.calishealth.repository.ExerciseReferenceRepRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Coverage boost for {@link ExerciseService}: level gate, validation and cleanup failure paths. */
class ExerciseServiceCoverageBoostTest {
    private ExerciseRepository exercises;
    private UserRepository users;
    private FitnessLevelRepository fitnessLevels;
    private ProgressionRuleRepository progressionRules;
    private MediaRegistryService mediaRegistry;
    private ContentNameGuardService contentNameGuard;
    private ExerciseUnlockService unlockService;
    private JdbcTemplate jdbcTemplate;
    private ExerciseService service;

    @BeforeEach
    void setUp() {
        exercises = mock(ExerciseRepository.class);
        users = mock(UserRepository.class);
        fitnessLevels = mock(FitnessLevelRepository.class);
        progressionRules = mock(ProgressionRuleRepository.class);
        mediaRegistry = mock(MediaRegistryService.class);
        contentNameGuard = mock(ContentNameGuardService.class);
        unlockService = mock(ExerciseUnlockService.class);
        jdbcTemplate = mock(JdbcTemplate.class);
        service = newService(unlockService);
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of());
        lenient().when(fitnessLevels.findAll(any(org.springframework.data.domain.Sort.class))).thenReturn(List.of());
    }

    private ExerciseService newService(ExerciseUnlockService unlock) {
        return new ExerciseService(exercises, mock(ExerciseModerationHistoryRepository.class),
                users, jdbcTemplate, mediaRegistry, progressionRules, fitnessLevels,
                mock(ExerciseMuscleGroupCatalog.class), mock(SystemNotificationService.class),
                mock(ExercisePhysiologyService.class), contentNameGuard, unlock,
                mock(FormRuleAdminService.class));
    }

    private static Exercise exercise(Long id, String code, String name) {
        Exercise exercise = new Exercise();
        exercise.setId(id);
        exercise.setCode(code);
        exercise.setName(name);
        exercise.setType("HEALTH");
        exercise.setCategory("REPS");
        exercise.setDifficultyLevel("Beginner");
        exercise.setSource("SYSTEM");
        exercise.setActive(true);
        exercise.setModerationStatus("ACTIVE");
        exercise.setGuideSteps("Step 1");
        exercise.setMuscleGroup("Chest");
        exercise.setDefaultSets(3);
        exercise.setDefaultReps(10);
        return exercise;
    }

    @Test
    @DisplayName("create: invalid category is rejected before save")
    void createRejectsInvalidCategory() {
        CreateExerciseRequest request = new CreateExerciseRequest(
                "New Movement", "HEALTH", "desc", "CARDIO", "Chest", "Beginner",
                "Do the movement", 3, 12, null, null, null, "DUMBBELL", null, null, null);
        when(fitnessLevels.findByNameIgnoreCase("Beginner"))
                .thenReturn(Optional.of(level("Beginner", "ACTIVE")));

        assertThatThrownBy(() -> service.create(request, null, null, "cm@example.test"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("repetition-count or hold");
    }

    @Test
    @DisplayName("updateByCode: changed name triggers both name guards")
    void updateByCodeChecksNameGuards() {
        Exercise existing = exercise(1L, "EX-1", "Old Name");
        when(exercises.findByCode("EX-1")).thenReturn(Optional.of(existing));
        when(fitnessLevels.findByNameIgnoreCase("Beginner"))
                .thenReturn(Optional.of(level("Beginner", "ACTIVE")));
        when(exercises.save(any(Exercise.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateExerciseRequest request = new CreateExerciseRequest(
                "Fresh Name", "HEALTH", "desc", "REPS", "Chest", "Beginner",
                "Step 1", 3, 12, null, null, null, "BODYWEIGHT", null, null, null);
        var response = service.updateSystemExercise("EX-1", request, null, null);

        assertThat(response.name()).isEqualTo("Fresh Name");
        verify(contentNameGuard).assertExerciseNameNotUsedByExercise("Fresh Name", 1L);
        verify(contentNameGuard).assertExerciseNameNotUsedByWorkout("Fresh Name", null);
    }

    @Test
    @DisplayName("findByCode: member level gate makes an outside-tree system exercise locked")
    void findByCodeAppliesLevelGateToOutsideTreeExercise() {
        Exercise advanced = exercise(2L, "EX-ADV", "Advanced Move");
        advanced.setDifficultyLevel("Advanced");
        User member = new User();
        member.setId(31L);
        member.setEmail("member@example.test");
        when(exercises.findByCode("EX-ADV")).thenReturn(Optional.of(advanced));
        when(users.findByEmail("member@example.test")).thenReturn(Optional.of(member));
        when(unlockService.isLocked(2L, 31L)).thenReturn(true);

        assertThat(service.findByCode("EX-ADV", "member@example.test").locked()).isTrue();
    }

    @Test
    @DisplayName("deleteByCode: dependent cleanup failure does not block soft delete")
    void deleteByCodeToleratesCleanupFailure() {
        Exercise existing = exercise(3L, "EX-DEL", "To Delete");
        when(exercises.findByCode("EX-DEL")).thenReturn(Optional.of(existing));
        doThrow(new RuntimeException("cleanup failed")).when(jdbcTemplate)
                .update("DELETE FROM exercise_reference_reps WHERE exercise_id = ?", 3L);

        service.deleteByCode("EX-DEL");

        assertThat(existing.getModerationStatus()).isEqualTo("DELETED");
        assertThat(existing.isActive()).isFalse();
        verify(mediaRegistry, org.mockito.Mockito.atLeastOnce()).release(any(), anyString());
    }

    private static FitnessLevel level(String name, String status) {
        FitnessLevel level = new FitnessLevel();
        level.setName(name);
        level.setStatus(status);
        return level;
    }
}
