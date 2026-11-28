package com.calishealth.service;

import com.calishealth.dtos.FormRuleAdminDtos.FormRuleInput;
import com.calishealth.dtos.FormRuleAdminDtos.FormRulesRequest;
import com.calishealth.models.Exercise;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FormRuleRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Integration test cho {@link FormRuleAdminService} tren DB that.
 *
 * <p>Muc dich: chung minh rang viec KHAI BAO LAI toan bo rule cua mot bai tap
 * van chay duoc khi DB da co rang buoc UNIQUE (exercise_id, joint) (V92).
 * Hibernate co the flush INSERT truoc DELETE -> lan insert dau tien se dam
 * vao rang buoc unique cua dong cu -> can xac nhan thu tu flush dung.
 */
@SpringBootTest
class FormRuleAdminServiceIntegrationTest {

    @Autowired
    private FormRuleAdminService service;

    @Autowired
    private ExerciseRepository exercises;

    @Autowired
    private FormRuleRepository formRules;

    private Exercise anyExercise() {
        return exercises.findAll().stream()
                .filter(exercise -> "SYSTEM".equals(exercise.getSource()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Khong co bai tap trong DB"));
    }

    @Test
    @DisplayName("replaceFormRules: khai bao lai tren DB co UNIQUE -> OK")
    void replacesRulesOnRealDatabase() {
        Exercise exercise = anyExercise();
        String code = exercise.getCode();

        // Khai bao rule cho cung mot khớp 2 lan -> server tu choi truoc khi ghi DB.
        var elbow = new FormRuleInput("ELBOW", new BigDecimal("165"), new BigDecimal("97"),
                null, null, null, null);
        var hip = new FormRuleInput("HIP", null, null,
                new BigDecimal("165"), new BigDecimal("180"), null, null);

        assertThatThrownBy(() -> service.replaceFormRules(code,
                new FormRulesRequest(List.of(elbow, hip, elbow)),
                FormRuleAdminService.SOURCE_CONTENT_MANAGER))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class);

        // Khai bao lai (xoa het roi insert) cho cung khớp -> phai chay duoc
        // du DB co UNIQUE (exercise_id, joint).
        var view = service.replaceFormRules(code, new FormRulesRequest(List.of(elbow)),
                FormRuleAdminService.SOURCE_CONTENT_MANAGER);
        assertThat(view.rules()).hasSize(1);
        assertThat(view.rules().get(0).joint()).isEqualTo("ELBOW");

        // Khai bao lai voi 2 khớp khac nhau -> van OK.
        var view2 = service.replaceFormRules(code, new FormRulesRequest(List.of(elbow, hip)),
                FormRuleAdminService.SOURCE_CONTENT_MANAGER);
        assertThat(view2.rules()).hasSize(2);

        // Khai bao lai LAI chinh bai do voi cung 2 khớp -> xoa het roi insert
        // trong cung 1 transaction, day la truong hop gian nhat de lenh vi pham
        // rang buoc unique.
        var view3 = service.replaceFormRules(code, new FormRulesRequest(List.of(elbow, hip)),
                FormRuleAdminService.SOURCE_CONTENT_MANAGER);
        assertThat(view3.rules()).hasSize(2);

        // DB chi con 1 dong cho moi (exercise_id, joint).
        var rows = formRules.findByExerciseCode(code);
        assertThat(rows).hasSize(2);
        assertThat(rows.stream().map(rule -> rule.getJoint()).distinct()).hasSize(2);
    }
}
