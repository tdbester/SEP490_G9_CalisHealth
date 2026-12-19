package com.calishealth.service;

import com.calishealth.dtos.EquipmentDtos.SubstitutionRequest;
import com.calishealth.dtos.EquipmentDtos.SubstitutionResponse;
import com.calishealth.models.EquipmentSubstitution;
import com.calishealth.models.Exercise;
import com.calishealth.repository.EquipmentSubstitutionRepository;
import com.calishealth.repository.ExerciseRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Test {@link EquipmentSubstitutionService}: luồng tốt và các lỗi validate. */
@ExtendWith(MockitoExtension.class)
class EquipmentSubstitutionServiceTest {

    @Mock private EquipmentSubstitutionRepository substitutions;
    @Mock private ExerciseRepository exercises;

    @InjectMocks private EquipmentSubstitutionService service;

    private static Exercise exercise(String code, String equipment) {
        Exercise exercise = new Exercise();
        exercise.setCode(code);
        exercise.setName(code + " name");
        exercise.setEquipment(equipment);
        return exercise;
    }

    private static SubstitutionRequest request(String original, String replacement) {
        return new SubstitutionRequest(original, replacement, null, null, null, null, null);
    }

    @Test
    @DisplayName("findAll: map từng bản ghi sang response")
    void findAllMapsRows() {
        EquipmentSubstitution row = new EquipmentSubstitution();
        row.setId(1L);
        row.setExerciseCode("SQ");
        row.setReplacementCode("BODY_SQUAT");
        row.setRequiredEquipment("BARBELL");
        row.setRelationType(EquipmentSubstitution.RELATION_EQUIPMENT_VARIANT);
        row.setPriority(10);
        row.setNote("note");
        row.setStatus("ACTIVE");
        when(substitutions.findAllByOrderByExerciseCodeAscPriorityAsc()).thenReturn(List.of(row));

        List<SubstitutionResponse> result = service.findAll();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).code()).isEqualTo("SQ");
        assertThat(result.get(0).priority()).isEqualTo(10);
    }

    @Test
    @DisplayName("save: body null -> 400")
    void saveRejectsNullBody() {
        assertThatThrownBy(() -> service.save(null, "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    @DisplayName("save: thiếu bài gốc hoặc bài thay thế -> 400")
    void saveRequiresBothCodes() {
        assertThatThrownBy(() -> service.save(request("  ", "B"), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Both the exercise and the replacement are required");
        assertThatThrownBy(() -> service.save(request("A", null), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Both the exercise and the replacement are required");
    }

    @Test
    @DisplayName("save: bài tự thay chính nó -> 400")
    void saveRejectsSelfReplacement() {
        assertThatThrownBy(() -> service.save(request("A", "A"), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("cannot replace itself");
    }

    @Test
    @DisplayName("save: bài gốc không tồn tại -> 404")
    void saveMissingOriginal() {
        when(exercises.findByCode("A")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.save(request("A", "B"), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    @DisplayName("save: bài thay thế không tồn tại -> 404")
    void saveMissingReplacement() {
        when(exercises.findByCode("A")).thenReturn(Optional.of(exercise("A", "DUMBBELLS")));
        when(exercises.findByCode("B")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.save(request("A", "B"), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    @DisplayName("save: relationType lạ -> 400")
    void saveRejectsUnknownRelationType() {
        when(exercises.findByCode("A")).thenReturn(Optional.of(exercise("A", "DUMBBELLS")));
        when(exercises.findByCode("B")).thenReturn(Optional.of(exercise("B", "BODYWEIGHT")));

        SubstitutionRequest bad = new SubstitutionRequest(
                "A", "B", null, "SOMETHING_ELSE", 5, null, "ACTIVE");

        assertThatThrownBy(() -> service.save(bad, "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("relationType must be");
    }

    @Test
    @DisplayName("save: tạo mới, dùng dụng cụ của bài gốc khi request không gửi")
    void saveCreatesNewRowWithDefaults() {
        when(exercises.findByCode("A")).thenReturn(Optional.of(exercise("A", "DUMBBELLS")));
        when(exercises.findByCode("B")).thenReturn(Optional.of(exercise("B", "BODYWEIGHT")));
        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc("A", "ACTIVE"))
                .thenReturn(List.of());
        when(substitutions.save(any(EquipmentSubstitution.class)))
                .thenAnswer(invocation -> {
                    EquipmentSubstitution saved = invocation.getArgument(0);
                    saved.setId(9L);
                    return saved;
                });

        SubstitutionResponse response = service.save(request("A", " B "), "cm@test");

        assertThat(response.id()).isEqualTo(9L);
        assertThat(response.code()).isEqualTo("A");
        assertThat(response.replacementCode()).isEqualTo("B");
        assertThat(response.requiredEquipment()).isEqualTo("DUMBBELLS");
        assertThat(response.relationType()).isEqualTo(EquipmentSubstitution.RELATION_EQUIPMENT_VARIANT);
        assertThat(response.priority()).isEqualTo(100);
        assertThat(response.status()).isEqualTo("ACTIVE");
    }

    @Test
    @DisplayName("save: cập nhật bản ghi đã có cùng cặp bài")
    void saveUpdatesExistingRow() {
        EquipmentSubstitution existing = new EquipmentSubstitution();
        existing.setId(3L);
        existing.setReplacementCode("B");
        when(exercises.findByCode("A")).thenReturn(Optional.of(exercise("A", "DUMBBELLS")));
        when(exercises.findByCode("B")).thenReturn(Optional.of(exercise("B", "BODYWEIGHT")));
        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc("A", "ACTIVE"))
                .thenReturn(List.of(existing));
        when(substitutions.save(existing)).thenReturn(existing);

        SubstitutionRequest request = new SubstitutionRequest(
                "A", "B", "RESISTANCE_BAND", " equipment_only ", 7, " ghi chú ", " inactive ");

        SubstitutionResponse response = service.save(request, "cm@test");

        assertThat(response.id()).isEqualTo(3L);
        assertThat(response.priority()).isEqualTo(7);
        assertThat(response.relationType()).isEqualTo(EquipmentSubstitution.RELATION_EQUIPMENT_ONLY);
        assertThat(response.status()).isEqualTo("INACTIVE");
        assertThat(response.note()).isEqualTo("ghi chú");
        assertThat(response.requiredEquipment()).isEqualTo("RESISTANCE_BAND");
    }

    @Test
    @DisplayName("save: bản ghi khác bài thay thế thì tạo mới")
    void saveCreatesNewRowWhenReplacementDiffers() {
        EquipmentSubstitution other = new EquipmentSubstitution();
        other.setId(4L);
        other.setReplacementCode("OTHER");
        when(exercises.findByCode("A")).thenReturn(Optional.of(exercise("A", "DUMBBELLS")));
        when(exercises.findByCode("B")).thenReturn(Optional.of(exercise("B", "BODYWEIGHT")));
        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc("A", "ACTIVE"))
                .thenReturn(List.of(other));
        when(substitutions.save(any(EquipmentSubstitution.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        SubstitutionResponse response = service.save(request("A", "B"), "cm@test");

        assertThat(response.id()).isNull();
        assertThat(response.replacementCode()).isEqualTo("B");
    }

    @Test
    @DisplayName("delete: xoá bản ghi tồn tại")
    void deleteRemovesRow() {
        EquipmentSubstitution row = new EquipmentSubstitution();
        row.setId(5L);
        when(substitutions.findById(5L)).thenReturn(Optional.of(row));

        service.delete(5L);

        verify(substitutions).delete(row);
    }

    @Test
    @DisplayName("delete: không tồn tại -> 404, không xoá")
    void deleteMissingRow() {
        when(substitutions.findById(6L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(6L))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        verify(substitutions, never()).delete(any(EquipmentSubstitution.class));
    }

    @Test
    @DisplayName("save: note rỗng được chuẩn hoá thành null")
    void saveTrimsEmptyNoteToNull() {
        when(exercises.findByCode("A")).thenReturn(Optional.of(exercise("A", "DUMBBELLS")));
        when(exercises.findByCode("B")).thenReturn(Optional.of(exercise("B", "BODYWEIGHT")));
        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc("A", "ACTIVE"))
                .thenReturn(List.of());
        ArgumentCaptor<EquipmentSubstitution> captor = ArgumentCaptor.forClass(EquipmentSubstitution.class);
        when(substitutions.save(captor.capture())).thenAnswer(invocation -> invocation.getArgument(0));

        SubstitutionRequest request = new SubstitutionRequest("A", "B", null, " equipment_variant ", null, "   ", null);
        service.save(request, "cm@test");

        assertThat(captor.getValue().getNote()).isNull();
        assertThat(captor.getValue().getRelationType())
                .isEqualTo(EquipmentSubstitution.RELATION_EQUIPMENT_VARIANT);
    }
}
