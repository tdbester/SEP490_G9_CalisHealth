package com.calishealth.service;

import com.calishealth.dtos.DemoReferenceDtos.ApplyDemoRequest;
import com.calishealth.dtos.DemoReferenceDtos.DemoAnalysisRequest;
import com.calishealth.dtos.DemoReferenceDtos.DemoAnalysisView;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceFrameInput;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceRepInput;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceTrajectoryView;
import com.calishealth.models.Exercise;
import com.calishealth.models.ExerciseReferenceRep;
import com.calishealth.models.User;
import com.calishealth.repository.ExerciseReferenceFrameRepository;
import com.calishealth.repository.ExerciseReferenceRepRepository;
import com.calishealth.repository.ExerciseRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Extra branch coverage for {@link DemoReferenceService}. */
class DemoReferenceServiceBranchCoverageTest {

    private ExerciseRepository exercises;
    private ExerciseReferenceRepRepository referenceReps;
    private ExerciseReferenceFrameRepository referenceFrames;
    private DemoReferenceService service;

    @BeforeEach
    void setUp() {
        exercises = mock(ExerciseRepository.class);
        referenceReps = mock(ExerciseReferenceRepRepository.class);
        referenceFrames = mock(ExerciseReferenceFrameRepository.class);
        service = new DemoReferenceService(exercises, referenceReps, referenceFrames);
    }

    private static Exercise exercise(long id, String code, String name) {
        Exercise exercise = new Exercise();
        exercise.setId(id);
        exercise.setCode(code);
        exercise.setName(name);
        return exercise;
    }

    private static ReferenceRepInput rep(int repIndex, String joint) {
        return new ReferenceRepInput(repIndex, joint,
                new BigDecimal("165.000"), new BigDecimal("97.000"), new BigDecimal("120.000"),
                0, 1000);
    }

    private static void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable callable) {
        assertThatThrownBy(callable)
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    // ------------------------------------------------------------- saveAnalysis

    @Test
    @DisplayName("saveAnalysis: request null -> 400")
    void saveAnalysisRejectsNullRequest() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));

        assertBadRequest(() -> service.saveAnalysis("EX_1", null));
    }

    @Test
    @DisplayName("saveAnalysis: reps null -> 400")
    void saveAnalysisRejectsNullReps() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));

        assertBadRequest(() -> service.saveAnalysis("EX_1",
                new DemoAnalysisRequest(new BigDecimal("90"), null, List.of())));
    }

    @Test
    @DisplayName("saveAnalysis: mã bài rỗng -> 400")
    void saveAnalysisRejectsBlankCode() {
        assertBadRequest(() -> service.saveAnalysis("  ", new DemoAnalysisRequest(
                new BigDecimal("90"), List.of(rep(0, "ELBOW")), List.of())));
    }

    @Test
    @DisplayName("saveAnalysis: frames null -> chỉ lưu rep")
    void saveAnalysisHandlesNullFrames() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.save(any(ExerciseReferenceRep.class))).thenAnswer(inv -> inv.getArgument(0));

        service.saveAnalysis("EX_1", new DemoAnalysisRequest(
                new BigDecimal("90"), List.of(rep(0, "ELBOW")), null));

        verify(referenceFrames, never()).save(any());
    }

    @Test
    @DisplayName("saveAnalysis: frame vượt giới hạn bị bỏ qua, frame hợp lệ được lưu")
    void saveAnalysisSkipsTooManyFrames() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.save(any(ExerciseReferenceRep.class))).thenAnswer(inv -> inv.getArgument(0));

        service.saveAnalysis("EX_1", new DemoAnalysisRequest(
                new BigDecimal("90"), List.of(rep(0, "ELBOW")),
                List.of(new ReferenceFrameInput(0, 400, "[]"),
                        new ReferenceFrameInput(0, 401, "[]"))));

        verify(referenceFrames, times(1)).save(any());
    }

    @Test
    @DisplayName("saveAnalysis: rep được lưu có repIndex null vẫn tính là 1 rep")
    void saveAnalysisWithEmptySavedReps() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        ExerciseReferenceRep saved = new ExerciseReferenceRep();
        saved.setRepIndex(null);
        saved.setJoint("ELBOW");
        when(referenceReps.save(any(ExerciseReferenceRep.class))).thenReturn(saved);

        DemoAnalysisView view = service.saveAnalysis("EX_1", new DemoAnalysisRequest(
                new BigDecimal("90"), List.of(rep(0, "ELBOW")), List.of()));

        assertThat(view.repCount()).isEqualTo(1);
    }

    @Test
    @DisplayName("saveAnalysis: endMs nhỏ hơn startMs -> 400")
    void saveAnalysisRejectsInvertedRange() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        ReferenceRepInput inverted = new ReferenceRepInput(0, "ELBOW", BigDecimal.ONE, BigDecimal.ONE,
                BigDecimal.ONE, 1000, 0);

        assertBadRequest(() -> service.saveAnalysis("EX_1",
                new DemoAnalysisRequest(new BigDecimal("90"), List.of(inverted), List.of())));
    }

    @Test
    @DisplayName("saveAnalysis: joint null -> 400 với tên khớp rỗng")
    void saveAnalysisRejectsNullJoint() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));

        assertBadRequest(() -> service.saveAnalysis("EX_1",
                new DemoAnalysisRequest(new BigDecimal("90"), List.of(rep(0, null)), List.of())));
    }

    // ------------------------------------------------------------- apply / revoke

    @Test
    @DisplayName("applyDemo: request null -> giữ điểm demo sẵn có")
    void applyDemoWithoutRequestKeepsScore() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        exercise.setDemoScore(new BigDecimal("77"));
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.countByExerciseId(1L)).thenReturn(2L);
        when(referenceReps.findByExerciseIdOrderByRepIndexAscJointAsc(1L)).thenReturn(List.of());

        var response = service.applyDemo("EX_1", null);

        assertThat(response.demoScore()).isEqualByComparingTo("77");
    }

    @Test
    @DisplayName("applyDemo: request không có điểm -> giữ điểm demo sẵn có")
    void applyDemoWithNullScoreKeepsScore() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        exercise.setDemoScore(new BigDecimal("66"));
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.countByExerciseId(1L)).thenReturn(2L);
        when(referenceReps.findByExerciseIdOrderByRepIndexAscJointAsc(1L)).thenReturn(List.of());

        var response = service.applyDemo("EX_1", new ApplyDemoRequest(null));

        assertThat(response.demoScore()).isEqualByComparingTo("66");
    }

    @Test
    @DisplayName("applyDemo: đếm joint duy nhất")
    void applyDemoCountsDistinctJoints() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.countByExerciseId(1L)).thenReturn(2L);
        ExerciseReferenceRep elbow = new ExerciseReferenceRep();
        elbow.setJoint("ELBOW");
        ExerciseReferenceRep hip = new ExerciseReferenceRep();
        hip.setJoint("HIP");
        ExerciseReferenceRep elbowAgain = new ExerciseReferenceRep();
        elbowAgain.setJoint("ELBOW");
        when(referenceReps.findByExerciseIdOrderByRepIndexAscJointAsc(1L))
                .thenReturn(List.of(elbow, hip, elbowAgain));

        var response = service.applyDemo("EX_1", new ApplyDemoRequest(BigDecimal.TEN));

        assertThat(response.jointCount()).isEqualTo(2);
    }

    @Test
    @DisplayName("revokeDemo: báo số rep tham chiếu còn giữ")
    void revokeDemoReportsRepCount() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.countByExerciseId(1L)).thenReturn(4L);

        var response = service.revokeDemo("EX_1");

        assertThat(response.repCount()).isEqualTo(4);
        assertThat(response.jointCount()).isZero();
    }

    // ------------------------------------------------------------- getReference

    @Test
    @DisplayName("getReference: không có rep -> repCount = 0")
    void getReferenceWithoutReps() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.findByExerciseIdOrderByRepIndexAscJointAsc(1L)).thenReturn(List.of());
        when(referenceFrames.findByExerciseIdOrderByRepIndexAscFrameIndexAsc(1L)).thenReturn(List.of());

        ReferenceTrajectoryView view = service.getReference("EX_1");

        assertThat(view.repCount()).isZero();
        assertThat(view.reps()).isEmpty();
        assertThat(view.frames()).isEmpty();
    }

    // ------------------------------------------------------------- member analysis

    @Test
    @DisplayName("saveMemberAnalysis: mã bài rỗng -> 400")
    void saveMemberAnalysisRejectsBlankCode() {
        assertBadRequest(() -> service.saveMemberAnalysis(" ",
                "member@calishealth.com", new DemoAnalysisRequest(
                        new BigDecimal("95"), List.of(rep(0, "KNEE")), List.of())));
    }

    @Test
    @DisplayName("saveMemberAnalysis: chưa đăng nhập -> 401")
    void saveMemberAnalysisRejectsBlankEmail() {
        assertThatThrownBy(() -> service.saveMemberAnalysis("CU_7", null,
                new DemoAnalysisRequest(new BigDecimal("95"), List.of(rep(0, "KNEE")), List.of())))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    @DisplayName("saveMemberAnalysis: bài không tồn tại -> 404")
    void saveMemberAnalysisRejectsUnknownExercise() {
        when(exercises.findByCode("CU_X")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.saveMemberAnalysis("CU_X", "member@calishealth.com",
                new DemoAnalysisRequest(new BigDecimal("95"), List.of(rep(0, "KNEE")), List.of())))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    @DisplayName("saveMemberAnalysis: bài không có người tạo -> 403")
    void saveMemberAnalysisRejectsCreatorlessExercise() {
        Exercise exercise = exercise(7L, "CU_7", "Member squat");
        exercise.setSource("CUSTOM");
        exercise.setCreatedBy(null);
        when(exercises.findByCode("CU_7")).thenReturn(Optional.of(exercise));

        assertThatThrownBy(() -> service.saveMemberAnalysis("CU_7", "member@calishealth.com",
                new DemoAnalysisRequest(new BigDecimal("95"), List.of(rep(0, "KNEE")), List.of())))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    @DisplayName("saveMemberAnalysis: người tạo không có email -> 403")
    void saveMemberAnalysisRejectsOwnerWithoutEmail() {
        Exercise exercise = exercise(7L, "CU_7", "Member squat");
        exercise.setSource("CUSTOM");
        exercise.setCreatedBy(new User());
        when(exercises.findByCode("CU_7")).thenReturn(Optional.of(exercise));

        assertThatThrownBy(() -> service.saveMemberAnalysis("CU_7", "member@calishealth.com",
                new DemoAnalysisRequest(new BigDecimal("95"), List.of(rep(0, "KNEE")), List.of())))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    @DisplayName("saveMemberAnalysis: trả về số joint duy nhất đã lưu")
    void saveMemberAnalysisCountsJoints() {
        Exercise exercise = exercise(7L, "CU_7", "Member squat");
        exercise.setSource("custom");
        User owner = new User();
        owner.setEmail("member@calishealth.com");
        exercise.setCreatedBy(owner);
        when(exercises.findByCode("CU_7")).thenReturn(Optional.of(exercise));
        when(referenceReps.save(any(ExerciseReferenceRep.class))).thenAnswer(inv -> inv.getArgument(0));
        List<ExerciseReferenceRep> stored = new ArrayList<>();
        ExerciseReferenceRep knee = new ExerciseReferenceRep();
        knee.setJoint("KNEE");
        ExerciseReferenceRep hip = new ExerciseReferenceRep();
        hip.setJoint("HIP");
        stored.add(knee);
        stored.add(hip);
        stored.add(knee);
        when(referenceReps.findByExerciseIdOrderByRepIndexAscJointAsc(7L)).thenReturn(stored);

        var response = service.saveMemberAnalysis("CU_7", "MEMBER@calishealth.com",
                new DemoAnalysisRequest(
                        new BigDecimal("95"), List.of(rep(0, "KNEE")), List.of()));

        assertThat(response.jointCount()).isEqualTo(2);
        assertThat(response.hasReference()).isTrue();
    }
}
