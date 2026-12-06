package com.calishealth.controllers;

import com.calishealth.dtos.EquipmentDtos.SubstitutionRequest;
import com.calishealth.dtos.EquipmentDtos.SubstitutionResponse;
import com.calishealth.service.EquipmentSubstitutionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Quan ly anh xa dung cu cho ke hoach tap — Content Manager.
 *
 * <p>Nam duoi {@code /api/content/**} nen SecurityConfig da gioi han ROLE_CONTENT_MANAGER
 * cho toan bo cac endpoint o day (Admin cung co the truy cap vi SecurityConfig cho
 * phep).</p>
 */
@RestController
@RequestMapping("/api/content/equipment-substitutions")
@RequiredArgsConstructor
public class EquipmentSubstitutionController {
    private final EquipmentSubstitutionService substitutions;

    @GetMapping
    public List<SubstitutionResponse> list() {
        return substitutions.findAll();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SubstitutionResponse create(@Valid @RequestBody SubstitutionRequest request,
                                      Authentication authentication) {
        return substitutions.save(request, authentication.getName());
    }

    @PutMapping("/{id}")
    public SubstitutionResponse update(@PathVariable Long id,
                                       @Valid @RequestBody SubstitutionRequest request,
                                       Authentication authentication) {
        return substitutions.save(request, authentication.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        substitutions.delete(id);
    }
}
