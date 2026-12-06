package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentDtos.SubstitutionRequest;
import com.calishealth.dtos.EquipmentDtos.SubstitutionResponse;
import com.calishealth.models.EquipmentSubstitution;
import com.calishealth.models.Exercise;
import com.calishealth.models.User;
import com.calishealth.repository.EquipmentSubstitutionRepository;
import com.calishealth.repository.ExerciseRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;

/**
 * Quản lý ánh xạ "bài tập cần dụng cụ" → "bài tập thay thế" cho Content Manager.
 *
 * <p>Hệ thống TỰ suy ra bài thay thế từ cây progression (cùng nhóm cơ, cùng độ khó,
 * không cần dụng cụ). Bảng này là lớp TINH CHỈNH: khi hai bài khác nhau về cơ chế
 * nhưng cùng vai trò trong buổi tập, người quản lý khai báo cặp đó để hệ thống
 * dùng đúng ý mình.</p>
 *
 * <p>Hai kiểu quan hệ:</p>
 * <ul>
 *   <li>{@code EQUIPMENT_VARIANT} — bài thay thế cùng vai trò, khác dụng cụ. Kế hoạch
 *       tự động thay bài gốc.</li>
 *   <li>{@code EQUIPMENT_ONLY} — không có bài thay thế nào tốt hơn; bài gốc được giữ
 *       nguyên kèm cờ "cần dụng cụ".</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class EquipmentSubstitutionService {

    private final EquipmentSubstitutionRepository substitutions;
    private final ExerciseRepository exercises;

    /** Toàn bộ ánh xạ, dùng cho màn quản lý của Content Manager. */
    @Transactional(readOnly = true)
    public List<SubstitutionResponse> findAll() {
        return substitutions.findAllByOrderByExerciseCodeAscPriorityAsc().stream()
                .map(this::toResponse)
                .toList();
    }

    /** Tạo hoặc cập nhật một ánh xạ. */
    @Transactional
    public SubstitutionResponse save(SubstitutionRequest request, String actorEmail) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Body is required");
        }
        String exerciseCode = trim(request.exerciseCode());
        String replacementCode = trim(request.replacementCode());
        if (exerciseCode == null || replacementCode == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Both the exercise and the replacement are required");
        }
        if (exerciseCode.equals(replacementCode)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "An exercise cannot replace itself");
        }
        Exercise original = exercises.findByCode(exerciseCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No exercise \"" + exerciseCode + "\""));
        Exercise replacement = exercises.findByCode(replacementCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No exercise \"" + replacementCode + "\""));

        String relationType = request.relationType() == null || request.relationType().isBlank()
                ? EquipmentSubstitution.RELATION_EQUIPMENT_VARIANT
                : request.relationType().trim().toUpperCase(java.util.Locale.ROOT);
        if (!EquipmentSubstitution.RELATION_EQUIPMENT_VARIANT.equals(relationType)
                && !EquipmentSubstitution.RELATION_EQUIPMENT_ONLY.equals(relationType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "relationType must be EQUIPMENT_ONLY or EQUIPMENT_VARIANT");
        }

        EquipmentSubstitution row = substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc(
                        exerciseCode, "ACTIVE").stream()
                .filter(item -> item.getReplacementCode().equals(replacementCode))
                .findFirst()
                .orElseGet(EquipmentSubstitution::new);
        row.setExerciseCode(exerciseCode);
        row.setReplacementCode(replacementCode);
        row.setRequiredEquipment(EquipmentCodes.normalise(
                request.requiredEquipment() == null
                        ? original.getEquipment() : request.requiredEquipment()));
        row.setRelationType(relationType);
        row.setPriority(request.priority() == null ? 100 : request.priority());
        row.setNote(trim(request.note()));
        row.setStatus(request.status() == null || request.status().isBlank()
                ? "ACTIVE" : request.status().trim().toUpperCase(java.util.Locale.ROOT));
        return toResponse(substitutions.save(row));
    }

    /** Xoá một ánh xạ. */
    @Transactional
    public void delete(Long id) {
        EquipmentSubstitution row = substitutions.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No equipment substitution with id " + id));
        substitutions.delete(row);
    }

    private SubstitutionResponse toResponse(EquipmentSubstitution row) {
        return new SubstitutionResponse(
                row.getId(),
                row.getExerciseCode(),
                row.getReplacementCode(),
                row.getRequiredEquipment(),
                row.getRelationType(),
                row.getPriority(),
                row.getNote(),
                row.getStatus());
    }

    private static String trim(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
