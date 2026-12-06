package com.calishealth.controllers;

import com.calishealth.dtos.DemoReferenceDtos.ApplyDemoResponse;
import com.calishealth.dtos.DemoReferenceDtos.DemoAnalysisRequest;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceTrajectoryView;
import com.calishealth.service.DemoReferenceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Cung cap quy dao tham chieu cua video demo cho member (man AI Pose Tracking).
 *
 * <p>Client goi endpoint nay de biet bai tap co duoc cham theo demo hay khong
 * ({@code hasReference}) va tai quy dao de so sanh.
 *
 * <p>Endpoint {@code POST /analysis} cho phep MEMBER tu phan tich video demo
 * CUA BAI DO MINH tao (source = CUSTOM). Video la cua chinh member nen he thong
 * kich hoat cham diem theo demo ngay — khong can Content Manager duyet lai.
 * Neu thieu buoc nay, bai cua member se khong co {@code hasReference} -> khong
 * dem rep duoc -> member tao bai xong khong tap duoc.
 */
@RestController
@RequestMapping("/api/member/demo-reference")
@RequiredArgsConstructor
@Tag(name = "Member Demo Reference",
        description = "Quy dao tham chieu cua video demo de cham diem theo demo-based scoring")
public class MemberDemoReferenceController {

    private final DemoReferenceService demoReferenceService;

    @Operation(summary = "Lay quy dao tham chieu cua mot bai tap",
            description = "Tra ve hasReference, demoScore va quy dao goc cua tung rep")
    @GetMapping
    public ReferenceTrajectoryView getReference(@RequestParam String exerciseCode) {
        return demoReferenceService.getReference(exerciseCode);
    }

    @Operation(summary = "Phan tich video demo cua bai member tu tao",
            description = "Luu quy dao va kich hoat cham diem theo demo cho bai CUSTOM cua chinh member")
    @PostMapping("/analysis")
    public ApplyDemoResponse saveMemberAnalysis(
            @RequestParam String exerciseCode,
            @Valid @RequestBody DemoAnalysisRequest request,
            Authentication authentication) {
        return demoReferenceService.saveMemberAnalysis(
                exerciseCode, authentication.getName(), request);
    }
}
