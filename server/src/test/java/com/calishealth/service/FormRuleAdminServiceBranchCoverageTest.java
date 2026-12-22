package com.calishealth.service;

import com.calishealth.dtos.FormRuleAdminDtos.FormRuleInput;
import com.calishealth.dtos.FormRuleAdminDtos.FormRulesRequest;
import com.calishealth.models.Exercise;
import com.calishealth.models.FormRule;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FormRuleRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Extra branch coverage for {@link FormRuleAdminService}. */
class FormRuleAdminServiceBranchCoverageTest {

    private ExerciseRepository exercises;
    private FormRuleRepository formRules;
    private FormRuleAdminService service;

    @BeforeEach
    void setUp() {
        exercises = mock(ExerciseRepository.class);
        formRules = mock(FormRuleRepository.class);
        service = new FormRuleAdminService(exercises, formRules);
    }

    private static Exercise exercise(long id, String code, String name) {
        Exercise exercise = new Exercise();
        exercise.setId(id);
        exercise.setCode(code);
        exercise.setName(name);
        return exercise;
    }

    private static void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable callable) {
        assertThatThrownBy(callable)
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("replaceFormRules: weight 0 và 1 là hợp lệ, weight 0 được giữ")
    void acceptsBoundaryWeights() {
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise(1L, "EX_1", "Push-up")));
        when(formRules.save(any(FormRule.class))).thenAnswer(inv -> inv.getArgument(0));

        var view = service.replaceFormRules("EX_1", new FormRulesRequest(List.of(
                        new FormRuleInput("ELBOW", new BigDecimal("165"), null, null, null, BigDecimal.ZERO, null),
                        new FormRuleInput("HIP", null, null, new BigDecimal("0"), new BigDecimal("180"),
                                BigDecimal.ONE, new BigDecimal("0")))),
                FormRuleAdminService.SOURCE_MEMBER);

        assertThat(view.rules()).hasSize(2);
        assertThat(view.rules().get(0).weight()).isEqualByComparingTo("0");
        assertThat(view.rules().get(1).weight()).isEqualByComparingTo("1");
        assertThat(view.rules().get(1).tolerance()).isEqualByComparingTo("0");
    }

    @Test
    @DisplayName("replaceFormRules: weight âm -> 400")
    void rejectsNegativeWeight() {
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise(1L, "EX_1", "Push-up")));

        assertBadRequest(() -> service.replaceFormRules("EX_1", new FormRulesRequest(List.of(
                new FormRuleInput("ELBOW", new BigDecimal("165"), null, null, null, new BigDecimal("-0.1"), null))),
                FormRuleAdminService.SOURCE_MEMBER));
    }

    @Test
    @DisplayName("replaceFormRules: minAngle > maxAngle khi chỉ có một đầu -> không lỗi")
    void acceptsSingleBoundRange() {
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise(1L, "EX_1", "Push-up")));
        when(formRules.save(any(FormRule.class))).thenAnswer(inv -> inv.getArgument(0));

        var view = service.replaceFormRules("EX_1", new FormRulesRequest(List.of(
                new FormRuleInput("HIP", null, null, new BigDecimal("170"), null, null, null))),
                FormRuleAdminService.SOURCE_MEMBER);

        assertThat(view.rules()).hasSize(1);
    }

    @Test
    @DisplayName("replaceFormRules: minAngle == maxAngle hợp lệ")
    void acceptsEqualRange() {
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise(1L, "EX_1", "Push-up")));
        when(formRules.save(any(FormRule.class))).thenAnswer(inv -> inv.getArgument(0));

        service.replaceFormRules("EX_1", new FormRulesRequest(List.of(
                new FormRuleInput("HIP", null, null, new BigDecimal("170"), new BigDecimal("170"), null, null))),
                FormRuleAdminService.SOURCE_MEMBER);

        verify(formRules).save(any(FormRule.class));
    }

    @Test
    @DisplayName("replaceFormRules: giá trị âm cho từng trường -> 400")
    void rejectsNegativeValuesForEveryField() {
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise(1L, "EX_1", "Push-up")));

        for (FormRuleInput input : List.of(
                new FormRuleInput("ELBOW", new BigDecimal("-1"), null, null, null, null, null),
                new FormRuleInput("ELBOW", null, new BigDecimal("-1"), null, null, null, null),
                new FormRuleInput("ELBOW", null, null, new BigDecimal("-1"), null, null, null),
                new FormRuleInput("ELBOW", null, null, null, new BigDecimal("-1"), null, null),
                new FormRuleInput("ELBOW", null, null, null, null, null, new BigDecimal("-1")))) {
            assertBadRequest(() -> service.replaceFormRules("EX_1",
                    new FormRulesRequest(List.of(input)), FormRuleAdminService.SOURCE_MEMBER));
        }
    }

    @Test
    @DisplayName("replaceFormRules: giá trị > 180 cho từng trường -> 400")
    void rejectsValuesAbove180ForEveryField() {
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise(1L, "EX_1", "Push-up")));

        for (FormRuleInput input : List.of(
                new FormRuleInput("ELBOW", new BigDecimal("181"), null, null, null, null, null),
                new FormRuleInput("ELBOW", null, new BigDecimal("181"), null, null, null, null),
                new FormRuleInput("ELBOW", null, null, new BigDecimal("181"), null, null, null),
                new FormRuleInput("ELBOW", null, null, null, new BigDecimal("181"), null, null),
                new FormRuleInput("ELBOW", null, null, null, null, null, new BigDecimal("181")))) {
            assertBadRequest(() -> service.replaceFormRules("EX_1",
                    new FormRulesRequest(List.of(input)), FormRuleAdminService.SOURCE_MEMBER));
        }
    }

    @Test
    @DisplayName("replaceFormRules: joint null -> 400 với tên khớp rỗng")
    void rejectsNullJoint() {
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise(1L, "EX_1", "Push-up")));

        assertBadRequest(() -> service.replaceFormRules("EX_1", new FormRulesRequest(List.of(
                new FormRuleInput(null, new BigDecimal("165"), null, null, null, null, null))),
                FormRuleAdminService.SOURCE_MEMBER));
    }

    @Test
    @DisplayName("replaceFormRules: rules null trong request -> danh sách rỗng -> 400")
    void rejectsNullRulesInsideRequest() {
        when(exercises.findByCode("EX_1")).thenReturn(Optional.of(exercise(1L, "EX_1", "Push-up")));

        assertBadRequest(() -> service.replaceFormRules("EX_1",
                new FormRulesRequest(null), FormRuleAdminService.SOURCE_MEMBER));
    }

    @Test
    @DisplayName("deleteRulesByExerciseId: id null -> không xoá")
    void deleteWithoutIdDoesNothing() {
        service.deleteRulesByExerciseId(null);

        verify(formRules, never()).deleteByExerciseId(any());
    }

    @Test
    @DisplayName("deleteRulesByExerciseId: id hợp lệ -> xoá rule của bài")
    void deletesRulesById() {
        service.deleteRulesByExerciseId(42L);

        verify(formRules).deleteByExerciseId(42L);
    }
}
