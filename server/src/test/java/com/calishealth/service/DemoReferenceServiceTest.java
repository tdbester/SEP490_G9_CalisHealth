package com.calishealth.service;

import com.calishealth.dtos.DemoReferenceDtos.ApplyDemoRequest;
import com.calishealth.dtos.DemoReferenceDtos.DemoAnalysisRequest;
import com.calishealth.dtos.DemoReferenceDtos.DemoAnalysisView;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceFrameInput;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceRepInput;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceRepView;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceTrajectoryView;
import com.calishealth.models.Exercise;
import com.calishealth.models.ExerciseReferenceFrame;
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
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Test {@link DemoReferenceService}: lưu quỹ đạo demo, kích hoạt / thu hồi
 * cờ {@code hasReference} và các nhánh validate.
 */
class DemoReferenceServiceTest {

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

    @Test
    @DisplayName("saveAnalysis: luu quy dao va ghi demoScore nhung CHUA bat co hasReference")
    void savingAnalysisDoesNotActivateDemoScoring() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.save(any(ExerciseReferenceRep.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DemoAnalysisRequest request = new DemoAnalysisRequest(
                new BigDecimal("88.5"),
                List.of(rep(0, "ELBOW"), rep(0, "HIP")),
                List.of(new ReferenceFrameInput(0, 0, "[[0,0,0]]")));

        DemoAnalysisView view = service.saveAnalysis("EX_1", request);

        assertThat(view.hasReference()).isFalse();
        assertThat(view.demoScore()).isEqualByComparingTo("88.5");
        assertThat(view.repCount()).isEqualTo(1);
        assertThat(view.joints()).containsExactly("ELBOW", "HIP");
        assertThat(exercise.getDemoAnalyzedAt()).isNotNull();
        verify(exercises).save(exercise);
    }

    @Test
    @DisplayName("saveAnalysis: xoa du lieu cu truoc khi luu lai")
    void savingAnalysisReplacesPreviousReferenceData() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.save(any(ExerciseReferenceRep.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service.saveAnalysis("EX_1", new DemoAnalysisRequest(
                new BigDecimal("90"), List.of(rep(0, "ELBOW")), List.of()));

        verify(referenceReps).deleteByExerciseId(1L);
        verify(referenceFrames).deleteByExerciseId(1L);
    }

    @Test
    @DisplayName("applyDemo: bat co hasReference khi da co du lieu tham chieu")
    void applyingDemoActivatesTheFlag() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.countByExerciseId(1L)).thenReturn(2L);
        when(referenceReps.findByExerciseIdOrderByRepIndexAscJointAsc(1L)).thenReturn(List.of());

        var response = service.applyDemo("EX_1", new ApplyDemoRequest(new BigDecimal("91")));

        assertThat(response.hasReference()).isTrue();
        assertThat(response.demoScore()).isEqualByComparingTo("91");
        assertThat(response.repCount()).isEqualTo(2);
        assertThat(exercise.isHasReference()).isTrue();
    }

    @Test
    @DisplayName("applyDemo: khong bat co khi chua phan tich demo")
    void applyingDemoWithoutReferenceDataFails() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.countByExerciseId(1L)).thenReturn(0L);

        assertThatThrownBy(() -> service.applyDemo("EX_1", new ApplyDemoRequest(new BigDecimal("90"))))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
        assertThat(exercise.isHasReference()).isFalse();
    }

    @Test
    @DisplayName("revokeDemo: tat co quay lai cham theo rule")
    void revokingDemoClearsTheFlag() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        exercise.setHasReference(true);
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));
        when(referenceReps.countByExerciseId(1L)).thenReturn(3L);

        var response = service.revokeDemo("EX_1");

        assertThat(response.hasReference()).isFalse();
        assertThat(exercise.isHasReference()).isFalse();
        // Dữ liệu tham chiếu được giữ lại để bật lại được ngay.
        verify(referenceReps, never()).deleteByExerciseId(anyLong());
    }

    @Test
    @DisplayName("getReference: tra ve quy dao cho client so sanh")
    void readingReferenceReturnsRepsAndFrames() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        exercise.setHasReference(true);
        exercise.setDemoScore(new BigDecimal("90"));
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));

        ExerciseReferenceRep stored = new ExerciseReferenceRep();
        stored.setRepIndex(0);
        stored.setJoint("ELBOW");
        stored.setTopAngle(new BigDecimal("165.000"));
        stored.setBottomAngle(new BigDecimal("97.000"));
        stored.setAvgAngle(new BigDecimal("120.000"));
        stored.setStartMs(0);
        stored.setEndMs(1000);
        when(referenceReps.findByExerciseIdOrderByRepIndexAscJointAsc(1L)).thenReturn(List.of(stored));

        ExerciseReferenceFrame frame = new ExerciseReferenceFrame();
        frame.setRepIndex(0);
        frame.setFrameIndex(0);
        frame.setLandmarksJson("[[0,0,0]]");
        when(referenceFrames.findByExerciseIdOrderByRepIndexAscFrameIndexAsc(1L)).thenReturn(List.of(frame));

        ReferenceTrajectoryView view = service.getReference("EX_1");

        assertThat(view.hasReference()).isTrue();
        assertThat(view.repCount()).isEqualTo(1);
        assertThat(view.reps()).hasSize(1);
        assertThat(view.reps().get(0).joint()).isEqualTo("ELBOW");
        assertThat(view.frames()).hasSize(1);
    }

    @Test
    @DisplayName("saveAnalysis: tu choi khớp lạ")
    void rejectsUnknownJoint() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));

        assertThatThrownBy(() -> service.saveAnalysis("EX_1", new DemoAnalysisRequest(
                new BigDecimal("90"), List.of(rep(0, "SPINE")), List.of())))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("saveAnalysis: tu choi trung lap rep/joint (trung voi UNIQUE constraint)")
    void rejectsDuplicateRepJoint() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));

        assertThatThrownBy(() -> service.saveAnalysis("EX_1", new DemoAnalysisRequest(
                new BigDecimal("90"), List.of(rep(0, "ELBOW"), rep(0, "ELBOW")), List.of())))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("saveAnalysis: tu choi rep khong co du lieu nao")
    void rejectsEmptyRepList() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));

        assertThatThrownBy(() -> service.saveAnalysis("EX_1",
                new DemoAnalysisRequest(new BigDecimal("90"), List.of(), List.of())))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    @DisplayName("getReference: bai tap khong ton tai -> 404")
    void readingReferenceForMissingExerciseFails() {
        when(exercises.findByCode("EX_X")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getReference("EX_X"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    @DisplayName("ReferenceRepView: goc dai dien giu nguyen gia tri")
    void referenceRepViewKeepsAngles() {
        ReferenceRepInput input = rep(2, "KNEE");
        assertThat(input.topAngle()).isEqualByComparingTo("165.000");
        assertThat(input.bottomAngle()).isEqualByComparingTo("97.000");
        assertThat(input.startMs()).isZero();
        assertThat(input.endMs()).isEqualTo(1000);
        // Kiểm tra record view tương thích.
        ReferenceRepView view = new ReferenceRepView(
                input.repIndex(), input.joint(), input.topAngle(), input.bottomAngle(),
                input.avgAngle(), input.startMs(), input.endMs());
        assertThat(view.repIndex()).isEqualTo(2);
    }

    // ------------------------------------------------------------------
    // Bài do MEMBER tự tạo — member tự phân tích video demo của mình
    // ------------------------------------------------------------------

    /** Bài CUSTOM của member, sẵn sàng cho member tự phân tích. */
    private static Exercise memberExercise(long id, String code, String memberEmail) {
        Exercise exercise = exercise(id, code, "Member squat");
        exercise.setSource("CUSTOM");
        User owner = new User();
        owner.setEmail(memberEmail);
        exercise.setCreatedBy(owner);
        return exercise;
    }

    @Test
    @DisplayName("saveMemberAnalysis: bai cua member duoc kich hoat cham theo demo ngay")
    void memberAnalysisActivatesDemoScoringImmediately() {
        Exercise exercise = memberExercise(7L, "CU_7", "member@calishealth.com");
        when(exercises.findByCode("CU_7")).thenReturn(Optional.of(exercise));
        when(referenceReps.save(any(ExerciseReferenceRep.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(referenceReps.findByExerciseIdOrderByRepIndexAscJointAsc(7L)).thenReturn(List.of());

        var response = service.saveMemberAnalysis("CU_7", "member@calishealth.com",
                new DemoAnalysisRequest(
                        new BigDecimal("95"), List.of(rep(0, "KNEE")), List.of()));

        assertThat(response.hasReference()).isTrue();
        assertThat(response.repCount()).isEqualTo(1);
        // Quan trọng: bài của member phải có `hasReference` ngay, nếu không thì
        // màn đếm rep sẽ báo "cần video demo" và member không tập được bài mình tạo.
        assertThat(exercise.isHasReference()).isTrue();
        assertThat(exercise.getDemoScore()).isEqualByComparingTo("95");
    }

    @Test
    @DisplayName("saveMemberAnalysis: member khong phan tich duoc bai cua nguoi khac")
    void memberCannotAnalyzeSomeoneElsesExercise() {
        Exercise exercise = memberExercise(7L, "CU_7", "other@calishealth.com");
        when(exercises.findByCode("CU_7")).thenReturn(Optional.of(exercise));

        assertThatThrownBy(() -> service.saveMemberAnalysis(
                "CU_7", "member@calishealth.com",
                new DemoAnalysisRequest(new BigDecimal("95"), List.of(rep(0, "KNEE")), List.of())))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    @DisplayName("saveMemberAnalysis: khong phan tich duoc bai cua he thong")
    void memberCannotAnalyzeSystemExercise() {
        Exercise exercise = exercise(1L, "EX_1", "Push-up");
        exercise.setSource("SYSTEM");
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise));

        assertThatThrownBy(() -> service.saveMemberAnalysis(
                "EX_1", "member@calishealth.com",
                new DemoAnalysisRequest(new BigDecimal("95"), List.of(rep(0, "KNEE")), List.of())))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }
}
