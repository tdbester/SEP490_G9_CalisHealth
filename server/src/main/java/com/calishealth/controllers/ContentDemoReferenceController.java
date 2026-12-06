package com.calishealth.controllers;

import com.calishealth.dtos.DemoReferenceDtos.ApplyDemoRequest;
import com.calishealth.dtos.DemoReferenceDtos.ApplyDemoResponse;
import com.calishealth.dtos.DemoReferenceDtos.DemoAnalysisRequest;
import com.calishealth.dtos.DemoReferenceDtos.DemoAnalysisView;
import com.calishealth.dtos.DemoReferenceDtos.ReferenceTrajectoryView;
import com.calishealth.service.DemoReferenceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Quản lý dữ liệu tham chiếu quỹ đạo của video demo (Content Manager).
 *
 * <p>Luồng:
 * <pre>
 *   POST   /{code}/demo-analysis   -> luu ket qua phan tich demo (client gui len)
 *   POST   /{code}/demo-reference   -> kich hoat cham diem theo demo (nut "Ap dung")
 *   DELETE /{code}/demo-reference   -> tat cham diem theo demo
 *   GET    /{code}/demo-reference   -> doc quy dao tham chieu
 * </pre>
 */
@RestController
@RequestMapping("/api/content/exercises")
@RequiredArgsConstructor
@Tag(name = "Content Demo Reference",
        description = "Phan tich video demo va kich hoat cham diem theo quy dao (demo-based scoring)")
public class ContentDemoReferenceController {

    private final DemoReferenceService demoReferenceService;

    @Operation(summary = "Luu ket qua phan tich video demo",
            description = "Client chay MediaPipe trich xuat quy dao roi gui payload len day")
    @PostMapping("/{exerciseCode}/demo-analysis")
    public DemoAnalysisView saveAnalysis(
            @PathVariable String exerciseCode,
            @Valid @RequestBody DemoAnalysisRequest request) {
        return demoReferenceService.saveAnalysis(exerciseCode, request);
    }

    @Operation(summary = "Kich hoat cham diem theo demo",
            description = "Content Manager bam 'Ap dung' -> he thong chuyen bai nay sang cham theo quy dao demo")
    @PostMapping("/{exerciseCode}/demo-reference")
    public ApplyDemoResponse applyDemo(
            @PathVariable String exerciseCode,
            @Valid @RequestBody ApplyDemoRequest request) {
        return demoReferenceService.applyDemo(exerciseCode, request);
    }

    @Operation(summary = "Tat cham diem theo demo", description = "Quay lai cham diem theo rule")
    @DeleteMapping("/{exerciseCode}/demo-reference")
    public ApplyDemoResponse revokeDemo(@PathVariable String exerciseCode) {
        return demoReferenceService.revokeDemo(exerciseCode);
    }

    @Operation(summary = "Doc quy dao tham chieu cua bai tap")
    @GetMapping("/{exerciseCode}/demo-reference")
    public ReferenceTrajectoryView getReference(@PathVariable String exerciseCode) {
        return demoReferenceService.getReference(exerciseCode);
    }
}
