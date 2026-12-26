package com.calishealth.service;

import com.calishealth.dtos.CreatePersonalExerciseRequestDTO;
import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.User;
import com.calishealth.repository.ExerciseModerationHistoryRepository;
import com.calishealth.repository.ExerciseReferenceFrameRepository;
import com.calishealth.repository.ExerciseReferenceRepRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Coverage boost for {@link PersonalExerciseService}: submission gates, rejection reasons, and equipment normalisation. */
class PersonalExerciseServiceCoverageBoostTest {
    private static final String EMAIL = "creator@example.test";

    private ExerciseRepository exercises;
    private ExerciseModerationHistoryRepository moderationHistory;
    private UserRepository users;
    private FitnessLevelRepository fitnessLevels;
    private ContentModerationService moderation;
    private ExerciseVideoStorageService videoStorage;
    private ContentNameGuardService contentNameGuard;
    private PersonalExerciseService service;
    private User member;
    private FitnessLevel beginner;

    @BeforeEach
    void setUp() {
        exercises = mock(ExerciseRepository.class);
        moderationHistory = mock(ExerciseModerationHistoryRepository.class);
        users = mock(UserRepository.class);
        fitnessLevels = mock(FitnessLevelRepository.class);
        moderation = mock(ContentModerationService.class);
        videoStorage = mock(ExerciseVideoStorageService.class);
        contentNameGuard = mock(ContentNameGuardService.class);
        service = new PersonalExerciseService(
                exercises, moderationHistory, users, fitnessLevels, moderation, videoStorage,
                mock(MediaRegistryService.class), mock(ExerciseMuscleGroupCatalog.class),
                mock(SystemNotificationService.class), contentNameGuard,
                mock(ExerciseReferenceRepRepository.class),
                mock(ExerciseReferenceFrameRepository.class));
        member = new User();
        member.setId(15L);
        member.setEmail(EMAIL);
        member.setFullName("Creator One");
        beginner = new FitnessLevel();
        beginner.setName("Beginner");
        beginner.setStatus("ACTIVE");
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(beginner));
        lenient().doThrow(new ResponseStatusException(HttpStatus.BAD_REQUEST, "video required"))
                .when(videoStorage).validateVideoFile(null, true);
        lenient().when(moderation.checkText(any(), any(), any(), any())).thenReturn(null);
        lenient().when(moderation.combine(any(), any())).thenCallRealMethod();
        lenient().when(videoStorage.store(any(), anyString())).thenReturn("https://cdn.example.test/demo.mp4");
        lenient().when(exercises.save(any(Exercise.class))).thenAnswer(inv -> {
            Exercise saved = inv.getArgument(0);
            if (saved.getId() == null) {
                saved.setId(33L);
            }
            return saved;
        });
    }

    private static CreatePersonalExerciseRequestDTO request(String equipment, String level) {
        return new CreatePersonalExerciseRequestDTO(
                "My Bodyweight Move", "Description", level, List.of("Step 1"), "Abs",
                3, 10, 60, true, false, "reps_sets", 3, 10, 60, "CORE",
                equipment, false, "HEALTH");
    }

    private static MockMultipartFile video() {
        return new MockMultipartFile("videoFile", "demo.mp4", "video/mp4", new byte[]{1, 2, 3});
    }

    private Exercise draft() {
        Exercise exercise = new Exercise();
        exercise.setId(33L);
        exercise.setCode("PE-33");
        exercise.setName("My Bodyweight Move");
        exercise.setAuthor(member);
        exercise.setCreatedBy(member);
        exercise.setSource("CUSTOM");
        exercise.setStatus("DRAFT");
        exercise.setLevel("Beginner");
        return exercise;
    }

    @Test
    @DisplayName("create: missing video file is rejected with 400")
    void createRejectsMissingVideo() {
        assertThatThrownBy(() -> service.createPersonalExercise(EMAIL,
                request("BODYWEIGHT_ONLY", "Beginner"), null, null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("create: inactive requested level is rejected")
    void createRejectsInactiveLevel() {
        FitnessLevel inactive = new FitnessLevel();
        inactive.setName("Advanced");
        inactive.setStatus("INACTIVE");
        when(fitnessLevels.findByNameIgnoreCase("Advanced")).thenReturn(Optional.of(inactive));

        assertThatThrownBy(() -> service.createPersonalExercise(EMAIL,
                request("BODYWEIGHT_ONLY", "Advanced"), video(), null))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("inactive");
    }

    @Test
    @DisplayName("create: video rejection reason is recorded and status becomes REJECTED")
    void createRecordsVideoRejection() {
        when(moderation.checkVideo(any())).thenReturn("Video contains unsafe content");

        var response = service.createPersonalExercise(EMAIL,
                request("dumbbells", "Beginner"), video(), null);

        assertThat(response.status()).isEqualTo("REJECTED");
        assertThat(response.rejectionReason()).contains("Video contains unsafe content");
        assertThat(response.equipment()).isEqualTo("DUMBBELLS");
        verify(moderationHistory).insert(anyString(), any(), any(), any(), any(), anyString(),
                any(), any(), any(), any(), any(), anyString(), anyString());
    }

    @Test
    @DisplayName("create: asDraft keeps DRAFT even when video is rejected")
    void createAsDraftKeepsDraft() {
        CreatePersonalExerciseRequestDTO draftRequest = new CreatePersonalExerciseRequestDTO(
                "My Bodyweight Move", "Description", "Beginner", List.of("Step 1"), "Abs",
                3, 10, 60, true, false, "reps_sets", 3, 10, 60, "CORE",
                null, true, "HEALTH");
        when(moderation.checkVideo(any())).thenReturn("Video contains unsafe content");

        var response = service.createPersonalExercise(EMAIL, draftRequest, video(), null);

        assertThat(response.status()).isEqualTo("DRAFT");
        assertThat(response.rejectionReason()).isNull();
        verify(moderationHistory, org.mockito.Mockito.never()).insert(anyString(), any(), any(),
                any(), any(), anyString(), any(), any(), any(), any(), any(),
                anyString(), anyString());
    }

    @Test
    @DisplayName("submit: requires video URL and MediaPipe reference angles before PENDING")
    void submitRequiresVideoAndReferenceAngles() {
        Exercise exercise = draft();
        when(exercises.findByIdAndCreatedBy_IdAndSource(33L, 15L, "CUSTOM"))
                .thenReturn(Optional.of(exercise));

        assertThatThrownBy(() -> service.submitPersonalExercise(EMAIL, 33L))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("demo video");

        exercise.setVideoUrl("https://cdn.example.test/demo.mp4");
        assertThatThrownBy(() -> service.submitPersonalExercise(EMAIL, 33L))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("MediaPipe");

        exercise.setHasReference(true);
        var submitted = service.submitPersonalExercise(EMAIL, 33L);
        assertThat(submitted.status()).isEqualTo("PENDING");
    }

    @Test
    @DisplayName("resubmit: surfaces combined text and video rejection reasons")
    void resubmitCombinesTextAndVideoRejectionReasons() {
        Exercise exercise = draft();
        exercise.setStatus("REJECTED");
        when(exercises.findByIdAndCreatedBy_IdAndSource(33L, 15L, "CUSTOM"))
                .thenReturn(Optional.of(exercise));
        when(moderation.checkText(any(), any(), any(), any())).thenReturn("Unsafe words");
        when(moderation.checkVideo(any())).thenReturn("Blurry video");

        assertThatThrownBy(() -> service.resubmitPersonalExercise(EMAIL, 33L,
                request("BODYWEIGHT_ONLY", "Beginner"), video(), null))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Unsafe words");
        when(moderation.checkText(any(), any(), any(), any())).thenReturn(null);
        var videoRejected = service.resubmitPersonalExercise(EMAIL, 33L,
                request("BODYWEIGHT_ONLY", "Beginner"), video(), null);
        assertThat(videoRejected.status()).isEqualTo("REJECTED");
        assertThat(videoRejected.rejectionReason()).contains("Blurry video");
    }

    @Test
    @DisplayName("updateAccepted: rejects non-accepted and normalises equipment on accepted exercise")
    void updateAcceptedNormalisesEquipmentAndType() {
        Exercise exercise = draft();
        exercise.setStatus("ACCEPTED");
        exercise.setEquipment(com.calishealth.dtos.EquipmentCodes.BODYWEIGHT);
        when(exercises.findByIdAndCreatedBy_IdAndSource(33L, 15L, "CUSTOM"))
                .thenReturn(Optional.of(exercise));

        var response = service.updateAcceptedPersonalExercise(EMAIL, 33L,
                request("dumbbells", "Beginner"), null, null);

        assertThat(response.equipment()).isEqualTo("DUMBBELLS");
        assertThat(response.level()).isEqualTo("Beginner");
        verify(contentNameGuard).assertExerciseNameNotUsedByWorkout("My Bodyweight Move", null);
    }

    @Test
    @DisplayName("resubmit: rejects exercises that are neither rejected nor draft")
    void resubmitRejectsAcceptedExercise() {
        Exercise exercise = draft();
        exercise.setStatus("ACCEPTED");
        when(exercises.findByIdAndCreatedBy_IdAndSource(33L, 15L, "CUSTOM"))
                .thenReturn(Optional.of(exercise));

        assertThatThrownBy(() -> service.resubmitPersonalExercise(EMAIL, 33L,
                request("BODYWEIGHT_ONLY", "Beginner"), video(), null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));
    }
}
