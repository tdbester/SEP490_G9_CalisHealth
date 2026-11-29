package com.calishealth.controllers;

import com.calishealth.dtos.DemoReferenceDtos.ReferenceTrajectoryView;
import com.calishealth.service.DemoReferenceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Cung cap quy dao tham chieu cua video demo cho member (man AI Pose Tracking).
 *
 * <p>Client goi endpoint nay de biet bai tap co duoc cham theo demo hay khong
 * ({@code hasReference}) va tai quy dao de so sanh.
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
}
