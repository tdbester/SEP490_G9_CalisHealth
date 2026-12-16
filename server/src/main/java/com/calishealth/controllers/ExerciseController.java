package com.calishealth.controllers;

import com.calishealth.dtos.ExerciseDtos.CreateExerciseRequest;
import com.calishealth.dtos.ExerciseDtos.ExerciseResponse;
import com.calishealth.dtos.ExerciseDtos.ExerciseModerationHistoryResponse;
import com.calishealth.dtos.ExerciseDtos.ExerciseStatusRequest;
import com.calishealth.service.ExerciseVideoStorageService;
import com.calishealth.service.ExerciseService;
import com.calishealth.service.MediaRegistryService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/content/exercises")
@RequiredArgsConstructor
public class ExerciseController {
    private final ExerciseService exercises;
    private final ExerciseVideoStorageService videoStorage;
    private final MediaRegistryService mediaRegistry;

    @GetMapping
    public List<ExerciseResponse> list(
            @RequestParam(required = false, defaultValue = "ALL") String equipment
    ) {
        return exercises.findAll(equipment);
    }

    @GetMapping("/approval-history")
    public List<ExerciseModerationHistoryResponse> approvalHistory(
            @RequestParam(required = false) String decision,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String level,
            @RequestParam(required = false) String muscleGroup,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate
    ) {
        return exercises.findApprovalHistory(decision, type, level, muscleGroup, search, fromDate, toDate);
    }

    @GetMapping("/pending-moderation")
    public List<ExerciseResponse> pendingModeration(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String level,
            @RequestParam(required = false) String movementGroup,
            @RequestParam(required = false, defaultValue = "ALL") String equipment,
            @RequestParam(required = false) Boolean hasReference,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate
    ) {
        return exercises.findPendingModeration(type, level, movementGroup, equipment, hasReference,
                category, search, fromDate, toDate);
    }

    @GetMapping("/{code}")
    public ExerciseResponse get(@PathVariable String code) {
        return exercises.findByCode(code);
    }

    @PostMapping(consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.CREATED)
    public ExerciseResponse create(
            @RequestPart("data") CreateExerciseRequest request,
            @RequestPart(value = "demoVideo", required = false) MultipartFile demoVideo,
            @RequestPart(value = "anatomyImage", required = false) MultipartFile anatomyImage,
            Authentication authentication
    ) {
        String videoUrl = null;
        String anatomyImageUrl = null;
        try {
            videoUrl = demoVideo == null || demoVideo.isEmpty() ? null : videoStorage.store(demoVideo, authentication.getName());
            anatomyImageUrl = anatomyImage == null || anatomyImage.isEmpty() ? null : videoStorage.storeAnatomyImage(anatomyImage, authentication.getName());
            return exercises.create(request, videoUrl, anatomyImageUrl, authentication.getName());
        } catch (RuntimeException exception) {
            releaseUnsaved(videoUrl, anatomyImageUrl);
            throw exception;
        }
    }

    /** The exercise was not saved: its new files become orphaned (unless another exercise uses the same content). */
    private void releaseUnsaved(String videoUrl, String anatomyImageUrl) {
        mediaRegistry.release(videoUrl, "Upload not saved");
        mediaRegistry.release(anatomyImageUrl, "Upload not saved");
    }

    @PutMapping(value = "/{code}", consumes = "multipart/form-data")
    public ExerciseResponse update(
            @PathVariable String code,
            @RequestPart("data") CreateExerciseRequest request,
            @RequestPart(value = "demoVideo", required = false) MultipartFile demoVideo,
            @RequestPart(value = "anatomyImage", required = false) MultipartFile anatomyImage,
            Authentication authentication
    ) {
        String videoUrl = null;
        String anatomyImageUrl = null;
        try {
            videoUrl = demoVideo == null || demoVideo.isEmpty() ? null : videoStorage.store(demoVideo, authentication.getName());
            anatomyImageUrl = anatomyImage == null || anatomyImage.isEmpty() ? null : videoStorage.storeAnatomyImage(anatomyImage, authentication.getName());
            return exercises.updateSystemExercise(code, request, videoUrl, anatomyImageUrl);
        } catch (RuntimeException exception) {
            releaseUnsaved(videoUrl, anatomyImageUrl);
            throw exception;
        }
    }

    @DeleteMapping("/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String code) {
        exercises.deleteByCode(code);
    }

    @PatchMapping("/{code}/status")
    public ExerciseResponse updateStatus(
            @PathVariable String code,
            @RequestBody ExerciseStatusRequest request
    ) {
        return exercises.updateStatus(code, request.active(), request.rejectionReason());
    }
}
