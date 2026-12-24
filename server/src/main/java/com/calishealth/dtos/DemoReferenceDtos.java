package com.calishealth.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.List;

/** DTO cho du lieu tham chieu quy dao (trajectory) cua video demo. */
public class DemoReferenceDtos {

    /** Mot goc dai dien cua mot rep trong demo. */
    public record ReferenceRepView(
            Integer repIndex,
            String joint,
            BigDecimal topAngle,
            BigDecimal bottomAngle,
            BigDecimal avgAngle,
            Integer startMs,
            Integer endMs
    ) {}

    /** Mot frame tho cua mot rep trong demo (dung cho DTW). */
    public record ReferenceFrameView(
            Integer repIndex,
            Integer frameIndex,
            String landmarksJson
    ) {}

    /** Toan bo du lieu tham chieu cua mot bai tap. */
    public record ReferenceTrajectoryView(
            String exerciseCode,
            String exerciseName,
            boolean hasReference,
            BigDecimal demoScore,
            Integer repCount,
            List<ReferenceRepView> reps,
            List<ReferenceFrameView> frames,
            java.time.LocalDateTime demoAnalyzedAt
    ) {
        public ReferenceTrajectoryView(String exerciseCode, String exerciseName, boolean hasReference,
                                       BigDecimal demoScore, Integer repCount,
                                       List<ReferenceRepView> reps, List<ReferenceFrameView> frames) {
            this(exerciseCode, exerciseName, hasReference, demoScore, repCount, reps, frames, null);
        }
    }

    /** Ket qua phan tich demo (chua apply). */
    public record DemoAnalysisView(
            String exerciseCode,
            boolean hasReference,
            BigDecimal demoScore,
            Integer repCount,
            List<String> joints,
            List<ReferenceRepView> reps
    ) {}

    // ------------------------------------------------------------------
    // INPUT — payload gui tu client (MediaPipe chay trong browser)
    // ------------------------------------------------------------------

    /**
     * Mot goc dai dien do client gui len.
     *
     * <p>MediaPipe chay tren trinh duyet nen viec trich xuat quy dao demo do
     * client thuc hien, server chi luu va phan phoi lai. Server van kiem tra
     * du lieu dau vao de khong ghi rac thoi.
     */
    public record ReferenceRepInput(
            @NotNull @Min(0) Integer repIndex,
            @NotBlank String joint,
            @DecimalMin("0") @DecimalMax("180") BigDecimal topAngle,
            @DecimalMin("0") @DecimalMax("180") BigDecimal bottomAngle,
            @DecimalMin("0") @DecimalMax("180") BigDecimal avgAngle,
            @NotNull @Min(0) Integer startMs,
            @NotNull @Min(0) Integer endMs
    ) {}

    /** Mot frame tho do client gui len. */
    public record ReferenceFrameInput(
            @NotNull @Min(0) Integer repIndex,
            @NotNull @Min(0) Integer frameIndex,
            @NotBlank String landmarksJson
    ) {}

    /** Payload phan tich demo day du. */
    public record DemoAnalysisRequest(
            @NotNull @DecimalMin("0") @DecimalMax("100") BigDecimal demoScore,
            @NotEmpty List<@Valid ReferenceRepInput> reps,
            List<@Valid ReferenceFrameInput> frames
    ) {}

    /**
     * Payload kich hoat cham diem theo demo (quyet dinh D2).
     *
     * <p>Client goi endpoint nay sau khi Content Manager bam "Ap dung".
     */
    public record ApplyDemoRequest(
            @NotNull @DecimalMin("0") @DecimalMax("100") BigDecimal demoScore
    ) {}

    /** Ket qua kich hoat. */
    public record ApplyDemoResponse(
            String exerciseCode,
            boolean hasReference,
            BigDecimal demoScore,
            Integer repCount,
            Integer jointCount
    ) {}
}
