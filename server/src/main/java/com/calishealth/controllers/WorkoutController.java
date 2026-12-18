package com.calishealth.controllers;

import com.calishealth.dtos.ExerciseDtos.CloneWorkoutRequest;
import com.calishealth.dtos.ExerciseDtos.CreateWorkoutRequest;
import com.calishealth.dtos.ExerciseDtos.QuickUpdateWorkoutRequest;
import com.calishealth.dtos.ExerciseDtos.ExerciseStatusRequest;
import com.calishealth.dtos.ExerciseDtos.WorkoutResponse;
import com.calishealth.service.WorkoutService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/content/workouts")
@RequiredArgsConstructor
public class WorkoutController {
    private final WorkoutService workouts;

    @GetMapping
    public List<WorkoutResponse> list(
            @RequestParam(required = false, defaultValue = "ALL") String equipment,
            // CM tim kiem thi can thay ca workout da luu tru (VD SYS_BEGINNER_FULL_BODY)
            // de tra cứu lịch sử; mặc định vẫn ẩn.
            @RequestParam(required = false, defaultValue = "false") boolean includeArchived
    ) {
        return workouts.findAll(equipment, includeArchived);
    }

    @GetMapping("/{code}")
    public WorkoutResponse get(@PathVariable String code) {
        return workouts.findByCode(code);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WorkoutResponse create(@RequestBody CreateWorkoutRequest request, Authentication authentication) {
        return workouts.create(request, authentication.getName());
    }

    @PutMapping("/{code}")
    public WorkoutResponse update(@PathVariable String code, @RequestBody CreateWorkoutRequest request) {
        return workouts.update(code, request);
    }

    /** Clone Template: copies a template into a new DRAFT copy. */
    @PostMapping("/{code}/clone")
    @ResponseStatus(HttpStatus.CREATED)
    public WorkoutResponse cloneTemplate(
            @PathVariable String code,
            @RequestBody(required = false) CloneWorkoutRequest request,
            Authentication authentication
    ) {
        return workouts.cloneTemplate(code, request, authentication.getName());
    }

    /** Quick Update Sets/Reps for every exercise of the template. */
    @PatchMapping("/{code}/quick-update")
    public WorkoutResponse quickUpdate(@PathVariable String code, @RequestBody QuickUpdateWorkoutRequest request) {
        return workouts.quickUpdate(code, request);
    }

    @DeleteMapping("/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String code) {
        workouts.deleteByCode(code);
    }

    @PatchMapping("/{code}/status")
    public WorkoutResponse updateStatus(
            @PathVariable String code,
            @RequestBody ExerciseStatusRequest request
    ) {
        return workouts.updateStatus(code, request.active());
    }
}
