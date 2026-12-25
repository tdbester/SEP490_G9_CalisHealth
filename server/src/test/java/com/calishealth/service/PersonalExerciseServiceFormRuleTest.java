package com.calishealth.service;

import com.calishealth.dtos.CreatePersonalExerciseRequestDTO;
import com.calishealth.models.Exercise;
import com.calishealth.models.User;
import com.calishealth.repository.ExerciseModerationHistoryRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Test phần nhóm chuyển động của {@link PersonalExerciseService}.
 *
 * <p>Ngưỡng chấm form đã bị gỡ khỏi hệ thống (chấm điểm theo video demo)
 * nên test này chỉ còn kiểm tra việc suy ra / lưu nhóm chuyển động.
 */
class PersonalExerciseServiceFormRuleTest {

    private static final String EMAIL = "member@calishealth.vn";

    private ExerciseRepository exercises;
    private ContentModerationService moderation;
    private ExerciseVideoStorageService videoStorage;
    private PersonalExerciseService service;

    @BeforeEach
    void setUp() {
        exercises = mock(ExerciseRepository.class);
        UserRepository users = mock(UserRepository.class);
        FitnessLevelRepository fitnessLevels = mock(FitnessLevelRepository.class);
        moderation = mock(ContentModerationService.class);
        videoStorage = mock(ExerciseVideoStorageService.class);

        service = new PersonalExerciseService(
                exercises,
                mock(ExerciseModerationHistoryRepository.class),
                users,
                fitnessLevels,
                moderation,
                videoStorage,
                mock(MediaRegistryService.class),
                mock(ExerciseMuscleGroupCatalog.class),
                mock(SystemNotificationService.class),
                mock(ContentNameGuardService.class),
                mock(com.calishealth.repository.ExerciseReferenceRepRepository.class),
                mock(com.calishealth.repository.ExerciseReferenceFrameRepository.class));

        User member = new User();
        member.setId(7L);
        member.setEmail(EMAIL);
        member.setFullName("Member One");
        lenientUsers(users);

        var level = new com.calishealth.models.FitnessLevel();
        level.setId(1L);
        level.setName("Beginner");
        level.setStatus("ACTIVE");
        org.mockito.Mockito.lenient()
                .when(fitnessLevels.findByNameIgnoreCase(anyString()))
                .thenReturn(Optional.of(level));
        org.mockito.Mockito.lenient()
                .when(moderation.checkText(anyString(), any(), any(), any())).thenReturn(null);
        org.mockito.Mockito.lenient()
                .when(moderation.checkVideo(any())).thenReturn(null);
        org.mockito.Mockito.lenient()
                .when(moderation.combine(any(), any()))
                .thenReturn(new ContentModerationService.ModerationResult(true, null));
        org.mockito.Mockito.lenient()
                .when(videoStorage.store(any(), anyString())).thenReturn(null);
        org.mockito.Mockito.lenient()
                .when(videoStorage.storeAnatomyImage(any(), anyString())).thenReturn(null);
        org.mockito.Mockito.lenient()
                .when(exercises.save(any(Exercise.class))).thenAnswer(inv -> {
                    Exercise saved = inv.getArgument(0);
                    if (saved.getId() == null) {
                        saved.setId(55L);
                    }
                    return saved;
                });
    }

    private void lenientUsers(UserRepository users) {
        org.mockito.Mockito.lenient()
                .when(users.findByEmail(EMAIL)).thenReturn(Optional.of(user()));
    }

    private User user() {
        User user = new User();
        user.setId(7L);
        user.setEmail(EMAIL);
        user.setFullName("Member One");
        return user;
    }

    /** Request có thêm nhóm chuyển động. */
    private CreatePersonalExerciseRequestDTO request(String title,
                                                    String movementGroup) {
        return new CreatePersonalExerciseRequestDTO(
                title, "desc", "Beginner", List.of("step one"), "Chest",
                3, 10, null, true, false, "reps_sets", null, null, null,
                movementGroup);
    }

    @Test
    @DisplayName("create: client gui nhom chuyen dong -> server van bo qua (khong co field nay trong form member)")
    void createIgnoresMovementGroup() {
        var response = service.createPersonalExercise(
                EMAIL, request("Bench Press", "PULL"), null);

        assertThat(response.movementGroup()).isNull();
    }

    @Test
    @DisplayName("create: khong suy ra nhom chuyen dong tu ten bai")
    void createDoesNotInferMovementGroupFromName() {
        var response = service.createPersonalExercise(
                EMAIL, request("Barbell Row", null), null);

        assertThat(response.movementGroup()).isNull();
    }

    @Test
    @DisplayName("create: ten kieu squat/push-up/plank cung khong duoc gan nhom")
    void createLeavesMovementGroupNullForAnyName() {
        for (String title : List.of("Bodyweight Squats", "Push-ups", "Leg Raise", "Knee Tuck", "Side Plank")) {
            var response = service.createPersonalExercise(
                    EMAIL, request(title, null), null);

            assertThat(response.movementGroup()).as(title).isNull();
        }
    }

    @Test
    @DisplayName("resubmit: nhom chuyen dong luon null du client gui gi")
    void resubmitIgnoresMovementGroup() {
        Exercise existing = rejectedExercise();
        when(exercises.findByIdAndCreatedBy_IdAndSource(9L, 7L, "CUSTOM"))
                .thenReturn(Optional.of(existing));

        MultipartFile video = new MockMultipartFile("v", "a.mp4", "video/mp4", new byte[]{1});
        var response = service.resubmitPersonalExercise(EMAIL, 9L,
                request("Pull-up", "CORE"), video);

        assertThat(response.movementGroup()).isNull();
    }

    @Test
    @DisplayName("edit bai da duyet: nhom chuyen dong luon null du client gui gi")
    void editIgnoresMovementGroup() {
        Exercise existing = acceptedExercise();
        when(exercises.findByIdAndCreatedBy_IdAndSource(9L, 7L, "CUSTOM"))
                .thenReturn(Optional.of(existing));

        var response = service.updateAcceptedPersonalExercise(EMAIL, 9L,
                request("Side Plank", "LEGS"), null);

        assertThat(response.movementGroup()).isNull();
    }

    private Exercise acceptedExercise() {
        Exercise exercise = baseExercise();
        exercise.setStatus(Exercise.EntryStatus.ACCEPTED);
        exercise.setActive(true);
        return exercise;
    }

    /** Bài bị từ chối -> member được sửa và gửi lại. */
    private Exercise rejectedExercise() {
        Exercise exercise = baseExercise();
        exercise.setStatus(Exercise.EntryStatus.REJECTED);
        exercise.setActive(false);
        return exercise;
    }

    private Exercise baseExercise() {
        Exercise exercise = new Exercise();
        exercise.setId(9L);
        exercise.setCode("CU_9");
        exercise.setName("Push Up");
        exercise.setDescription("desc");
        exercise.setLevel("Beginner");
        exercise.setGuideSteps("step one");
        exercise.setType(Exercise.EntryType.HEALTH);
        exercise.setMuscleGroup("Chest");
        exercise.setDefaultSets(3);
        exercise.setDefaultReps(10);
        exercise.setCreatedBy(user());
        exercise.setSource("CUSTOM");
        return exercise;
    }
}
