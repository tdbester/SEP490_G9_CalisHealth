package com.calishealth.controllers;

import com.calishealth.dtos.WeeklyRhythmDtos.WeeklyRhythmRuleRequest;
import com.calishealth.dtos.WeeklyRhythmDtos.WeeklyRhythmRuleResponse;
import com.calishealth.dtos.WeeklyRhythmDtos.WeeklyRhythmStatusRequest;
import com.calishealth.service.WeeklyRhythmRuleService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Nhip tuan cho ke hoach tap — Content Manager quan ly.
 *
 * <p>Nam duoi {@code /api/content/**} nen SecurityConfig da gioi han ROLE_CONTENT_MANAGER
 * cho toan bo cac endpoint o day (Admin cung co the truy cap vi SecurityConfig cho
 * phep).</p>
 */
@RestController
@RequestMapping("/api/content/weekly-rhythm-rules")
@RequiredArgsConstructor
public class WeeklyRhythmRuleController {
    private final WeeklyRhythmRuleService rules;

    @GetMapping
    public List<WeeklyRhythmRuleResponse> list() {
        return rules.findAll();
    }

    @GetMapping("/{code}")
    public WeeklyRhythmRuleResponse get(@PathVariable String code) {
        return rules.findByCode(code);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WeeklyRhythmRuleResponse create(@Valid @RequestBody WeeklyRhythmRuleRequest request,
                                           Authentication authentication) {
        return rules.create(request, authentication.getName());
    }

    @PutMapping("/{code}")
    public WeeklyRhythmRuleResponse update(@PathVariable String code,
                                           @Valid @RequestBody WeeklyRhythmRuleRequest request) {
        return rules.update(code, request);
    }

    @PatchMapping("/{code}/status")
    public WeeklyRhythmRuleResponse updateStatus(@PathVariable String code,
                                                 @RequestBody WeeklyRhythmStatusRequest request) {
        return rules.updateStatus(code, request);
    }

    @DeleteMapping("/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String code) {
        rules.delete(code);
    }
}
