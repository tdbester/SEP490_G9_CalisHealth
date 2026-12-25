package com.calishealth.service;

import com.calishealth.dtos.DemoReferenceDtos.ApplyDemoRequest;
import com.calishealth.dtos.DemoReferenceDtos.ApplyDemoResponse;
import com.calishealth.dtos.DemoReferenceDtos.DemoAnalysisRequest;
import com.calishealth.dtos.DemoReferenceDtos.DemoAnalysisView;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceFrameInput;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceFrameView;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceRepInput;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceRepView;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceTrajectoryView;
import com.calishealth.models.Exercise;
import com.calishealth.models.ExerciseReferenceFrame;
import com.calishealth.models.ExerciseReferenceRep;
import com.calishealth.repository.ExerciseReferenceFrameRepository;
import com.calishealth.repository.ExerciseReferenceRepRepository;
import com.calishealth.repository.ExerciseRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Luu va phan phoi du lieu tham chieu quy dao cua video demo.
 *
 * <p>Luong xu ly:
 * <ol>
 *   <li>Content Manager upload video demo.</li>
 *   <li>Client (trinh duyet) chay MediaPipe trich xuat quy dao 3D, tach rep,
 *       tinh goc dai dien.</li>
 *   <li>Client gui payload len {@link #saveAnalysis}.</li>
 *   <li>Content Manager xem ket qua va bam "Ap dung" -> {@link #applyDemo}
 *       bat co {@code hasReference} cho bai tap.</li>
 * </ol>
 *
 * <p>Vi sao tach rieng "luu" va "ap dung"? De an toan: du lieu da luu nhung
 * he thong van cham diem theo rule cho den khi CM chu dong bat co. Moi lan trien
 * khai deu co the rollback bang cach tat co.
 */
@Service
@RequiredArgsConstructor
public class DemoReferenceService {

    /** Khớp được phép theo dõi. */
    private static final Set<String> ALLOWED_JOINTS =
            new LinkedHashSet<>(List.of("KNEE", "HIP", "ELBOW", "SHOULDER", "WRIST", "ANKLE"));

    /** So frame toi da cho mot rep (tranh ghi qua lon khi demo rat dai). */
    private static final int MAX_FRAMES_PER_REP = 400;

    private final ExerciseRepository exercises;
    private final ExerciseReferenceRepRepository referenceReps;
    private final ExerciseReferenceFrameRepository referenceFrames;

    /**
     * Luu ket qua phan tich demo. Thay the toan bo du lieu cu cua bai tap.
     *
     * <p>Chua bat {@code hasReference} — viec kich hoat la quyet dinh cua CM.
     */
    @Transactional
    public DemoAnalysisView saveAnalysis(String exerciseCode, DemoAnalysisRequest request) {
        Exercise exercise = requireExercise(exerciseCode);
        return saveAnalysis(exercise, request);
    }

    /**
     * Luu ket qua phan tich demo cho bai do MEMBER tu tao (source = CUSTOM).
     *
     * <p>Khac voi {@link #saveAnalysis(String, DemoAnalysisRequest)} (chi Content
     * Manager duoc goi): ban nay tu kich hoat cham diem theo demo ngay
     * ({@code hasReference = true}) vi day la video demo CUA CHINH member, khong
     * can Content Manager duyet lai.
     *
     * <p>Neu khong kich hoat ngay, bai cua member se khong the dem rep duoc
     * (khong co nguon so sanh -> tracker bao "can video demo"), tuc la member
     * tao bai xong khong tap duoc bai do.
     */
    @Transactional
    public ApplyDemoResponse saveMemberAnalysis(String exerciseCode, String memberEmail,
                                                 DemoAnalysisRequest request) {
        Exercise exercise = requireOwnedMemberExercise(exerciseCode, memberEmail);
        DemoAnalysisView view = saveAnalysis(exercise, request);
        exercise.setHasReference(true);
        exercises.save(exercise);
        long jointCount = referenceReps
                .findByExerciseIdOrderByRepIndexAscJointAsc(exercise.getId()).stream()
                .map(ExerciseReferenceRep::getJoint)
                .distinct()
                .count();
        return new ApplyDemoResponse(
                exercise.getCode(), true, exercise.getDemoScore(),
                view.repCount(), (int) jointCount);
    }

    @Transactional
    protected DemoAnalysisView saveAnalysis(Exercise exercise, DemoAnalysisRequest request) {
        if (request == null || request.reps() == null || request.reps().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Demo analysis must contain at least one rep");
        }
        validateReps(request.reps());

        referenceReps.deleteByExerciseId(exercise.getId());
        referenceFrames.deleteByExerciseId(exercise.getId());

        List<ExerciseReferenceRep> savedReps = new ArrayList<>();
        for (ReferenceRepInput input : request.reps()) {
            ExerciseReferenceRep rep = new ExerciseReferenceRep();
            rep.setExercise(exercise);
            rep.setRepIndex(input.repIndex());
            rep.setJoint(input.joint().trim().toUpperCase(Locale.ROOT));
            rep.setTopAngle(input.topAngle());
            rep.setBottomAngle(input.bottomAngle());
            rep.setAvgAngle(input.avgAngle());
            rep.setStartMs(input.startMs());
            rep.setEndMs(input.endMs());
            savedReps.add(referenceReps.save(rep));
        }

        if (request.frames() != null) {
            for (ReferenceFrameInput input : request.frames()) {
                if (input.frameIndex() > MAX_FRAMES_PER_REP) {
                    continue;
                }
                ExerciseReferenceFrame frame = new ExerciseReferenceFrame();
                frame.setExercise(exercise);
                frame.setRepIndex(input.repIndex());
                frame.setFrameIndex(input.frameIndex());
                frame.setLandmarksJson(input.landmarksJson());
                referenceFrames.save(frame);
            }
        }

        exercise.setDemoScore(request.demoScore());
        exercise.setDemoAnalyzedAt(LocalDateTime.now());
        exercises.save(exercise);

        return new DemoAnalysisView(
                exercise.getCode(),
                exercise.isHasReference(),
                exercise.getDemoScore(),
                savedReps.stream().map(ExerciseReferenceRep::getRepIndex).distinct().count() > 0
                        ? (int) savedReps.stream().map(ExerciseReferenceRep::getRepIndex).distinct().count()
                        : 0,
                savedReps.stream().map(ExerciseReferenceRep::getJoint).distinct().toList(),
                savedReps.stream().map(this::toRepView).toList());
    }

    /**
     * Kich hoat cham diem theo demo cho bai tap (quyet dinh D2).
     *
     * <p>Chi kich hoat duoc neu da co du lieu tham chieu — tranh truong hop bat
     * co nhung khong co quy dao de so sanh.
     */
    @Transactional
    public ApplyDemoResponse applyDemo(String exerciseCode, ApplyDemoRequest request) {
        Exercise exercise = requireExercise(exerciseCode);
        long repCount = referenceReps.countByExerciseId(exercise.getId());
        if (repCount == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Cannot apply demo scoring before analyzing the demo video");
        }
        BigDecimal score = request == null || request.demoScore() == null
                ? exercise.getDemoScore()
                : request.demoScore();
        exercise.setDemoScore(score);
        exercise.setHasReference(true);
        exercises.save(exercise);

        long jointCount = referenceReps.findByExerciseIdOrderByRepIndexAscJointAsc(exercise.getId()).stream()
                .map(ExerciseReferenceRep::getJoint)
                .distinct()
                .count();
        return new ApplyDemoResponse(
                exercise.getCode(), true, exercise.getDemoScore(),
                (int) repCount, (int) jointCount);
    }

    /** Tat cham diem theo demo, quay lai cham theo rule. */
    @Transactional
    public ApplyDemoResponse revokeDemo(String exerciseCode) {
        Exercise exercise = requireExercise(exerciseCode);
        exercise.setHasReference(false);
        exercises.save(exercise);
        return new ApplyDemoResponse(
                exercise.getCode(), false, exercise.getDemoScore(),
                (int) referenceReps.countByExerciseId(exercise.getId()),
                0);
    }

    /** Doc toan bo quy dao tham chieu cua mot bai tap (dung cho client so sanh). */
    @Transactional(readOnly = true)
    public ReferenceTrajectoryView getReference(String exerciseCode) {
        Exercise exercise = requireExercise(exerciseCode);
        List<ReferenceRepView> reps = referenceReps
                .findByExerciseIdOrderByRepIndexAscJointAsc(exercise.getId())
                .stream().map(this::toRepView).toList();
        List<ReferenceFrameView> frames = referenceFrames
                .findByExerciseIdOrderByRepIndexAscFrameIndexAsc(exercise.getId())
                .stream()
                .map(f -> new ReferenceFrameView(
                        f.getRepIndex(), f.getFrameIndex(), f.getLandmarksJson()))
                .toList();
        int repCount = reps.stream().map(ReferenceRepView::repIndex).distinct().count() > 0
                ? (int) reps.stream().map(ReferenceRepView::repIndex).distinct().count()
                : 0;
        return new ReferenceTrajectoryView(
                exercise.getCode(),
                exercise.getName(),
                exercise.isHasReference(),
                exercise.getDemoScore(),
                repCount,
                reps,
                frames,
                exercise.getDemoAnalyzedAt());
    }

    private ReferenceRepView toRepView(ExerciseReferenceRep rep) {
        return new ReferenceRepView(
                rep.getRepIndex(),
                rep.getJoint(),
                rep.getTopAngle(),
                rep.getBottomAngle(),
                rep.getAvgAngle(),
                rep.getStartMs(),
                rep.getEndMs());
    }

    private Exercise requireExercise(String exerciseCode) {
        if (exerciseCode == null || exerciseCode.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Exercise code is required");
        }
        return exercises.findByCode(exerciseCode)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Exercise not found"));
    }

    /**
     * Bai tap CUA CHINH member hien tai (source = CUSTOM).
     *
     * <p>Chuyen so sanh cheo so voi {@link #requireExercise(String)}: member chi
     * duoc tao/cham diem cho bai cua minh, khong duoc cham cho bai he thong hay
     * bai cua member khai.
     */
    private Exercise requireOwnedMemberExercise(String exerciseCode, String memberEmail) {
        if (exerciseCode == null || exerciseCode.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Exercise code is required");
        }
        if (memberEmail == null || memberEmail.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to analyze your exercise");
        }
        Exercise exercise = exercises.findByCode(exerciseCode)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Exercise not found"));
        if (!"CUSTOM".equalsIgnoreCase(exercise.getSource())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Only member-provided exercises can be analyzed by the owner");
        }
        String ownerEmail = exercise.getCreatedBy() == null ? null : exercise.getCreatedBy().getEmail();
        if (ownerEmail == null || !ownerEmail.equalsIgnoreCase(memberEmail)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You can only analyze your own exercises");
        }
        return exercise;
    }

    private void validateReps(List<ReferenceRepInput> reps) {
        Set<String> seen = new LinkedHashSet<>();
        for (ReferenceRepInput rep : reps) {
            String joint = rep.joint() == null ? "" : rep.joint().trim().toUpperCase(Locale.ROOT);
            if (!ALLOWED_JOINTS.contains(joint)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Unknown joint: " + rep.joint());
            }
            // DB co UNIQUE (exercise_id, rep_index, joint) -> chan trung lap
            // o day de trai loi 500 khoi DB.
            String key = rep.repIndex() + "|" + joint;
            if (!seen.add(key)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Duplicate rep/joint: " + key);
            }
            if (rep.endMs() < rep.startMs()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "endMs must not be smaller than startMs");
            }
        }
    }
}
