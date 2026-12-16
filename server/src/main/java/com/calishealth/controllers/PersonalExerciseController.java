package com.calishealth.controllers;

import com.calishealth.dtos.CreatePersonalExerciseRequestDTO;
import com.calishealth.dtos.ContentTextCheckRequestDTO;
import com.calishealth.dtos.ContentTextCheckResponseDTO;
import com.calishealth.dtos.PageResponseDTO;
import com.calishealth.dtos.PersonalExerciseResponseDTO;
import com.calishealth.dtos.SubmissionCountsDTO;
import com.calishealth.models.Exercise;
import com.calishealth.service.PersonalExerciseService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/library/personal-exercises")
@RequiredArgsConstructor
@PreAuthorize("hasRole('MEMBER')")
public class PersonalExerciseController {
    private final PersonalExerciseService personalExercises;

    @PostMapping("/text-check")
    public ResponseEntity<ContentTextCheckResponseDTO> checkText(
            @Valid @RequestBody ContentTextCheckRequestDTO request
    ) {
        return ResponseEntity.ok(personalExercises.checkText(request));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<PersonalExerciseResponseDTO> create(
            @Valid @RequestPart("data") CreatePersonalExerciseRequestDTO request,
            @RequestPart(value = "videoFile", required = false) MultipartFile videoFile,
            @RequestPart(value = "anatomyImageFile", required = false) MultipartFile anatomyImageFile,
            Authentication authentication
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(personalExercises.createPersonalExercise(
                        authentication.getName(), request, videoFile, anatomyImageFile));
    }

    @GetMapping
    public ResponseEntity<PageResponseDTO<PersonalExerciseResponseDTO>> list(
            @RequestParam(defaultValue = "PENDING") Exercise.EntryStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String level,
            @RequestParam(required = false, defaultValue = "ALL") String equipment,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String muscleGroup,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "6") int size,
            Authentication authentication
    ) {
        return ResponseEntity.ok(personalExercises.getMemberSubmissions(
                authentication.getName(), status, search, level, equipment, type,
                category, muscleGroup, page, size));
    }

    @GetMapping("/counts")
    public ResponseEntity<SubmissionCountsDTO> counts(Authentication authentication) {
        return ResponseEntity.ok(personalExercises.getSubmissionCounts(authentication.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PersonalExerciseResponseDTO> detail(
            @PathVariable Long id,
            Authentication authentication
    ) {
        return ResponseEntity.ok(personalExercises.getPersonalExercise(authentication.getName(), id));
    }

    @PutMapping(path = {"/{id}", "/{id}/resubmit"}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<PersonalExerciseResponseDTO> resubmit(
            @PathVariable Long id,
            @Valid @RequestPart("data") CreatePersonalExerciseRequestDTO request,
            @RequestPart(value = "videoFile", required = false) MultipartFile videoFile,
            @RequestPart(value = "anatomyImageFile", required = false) MultipartFile anatomyImageFile,
            Authentication authentication
    ) {
        return ResponseEntity.ok(personalExercises.resubmitPersonalExercise(
                authentication.getName(), id, request, videoFile, anatomyImageFile));
    }

    @PutMapping(path = "/{id}/edit", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<PersonalExerciseResponseDTO> editAccepted(
            @PathVariable Long id,
            @Valid @RequestPart("data") CreatePersonalExerciseRequestDTO request,
            @RequestPart(value = "videoFile", required = false) MultipartFile videoFile,
            @RequestPart(value = "anatomyImageFile", required = false) MultipartFile anatomyImageFile,
            Authentication authentication
    ) {
        return ResponseEntity.ok(personalExercises.updateAcceptedPersonalExercise(
                authentication.getName(), id, request, videoFile, anatomyImageFile));
    }

    /**
     * Gửi duyệt một bản nháp (DRAFT -> PENDING).
     *
     * <p>Server từ chối nếu video demo chưa được MediaPipe trích được góc khớp,
     * nên member không thể đẩy bài lên hàng chờ bằng một video không dùng được.</p>
     */
    @PostMapping("/{id}/submit")
    public ResponseEntity<PersonalExerciseResponseDTO> submit(
            @PathVariable Long id,
            Authentication authentication
    ) {
        return ResponseEntity.ok(personalExercises.submitPersonalExercise(authentication.getName(), id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, Authentication authentication) {
        personalExercises.deletePersonalExercise(authentication.getName(), id);
        return ResponseEntity.noContent().build();
    }
}
