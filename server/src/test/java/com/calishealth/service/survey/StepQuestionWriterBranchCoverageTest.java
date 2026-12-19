package com.calishealth.service.survey;

import com.calishealth.dtos.SurveyStepManagementDtos.OptionInput;
import com.calishealth.dtos.SurveyStepManagementDtos.QuestionContentInput;
import com.calishealth.exception.SurveyException.ErrorItem;
import com.calishealth.models.AssessmentOption;
import com.calishealth.models.AssessmentQuestion;
import com.calishealth.models.ConfigStatus;
import com.calishealth.repository.AssessmentAnswerRepository;
import com.calishealth.repository.AssessmentOptionRepository;
import com.calishealth.repository.AssessmentQuestionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static com.calishealth.service.survey.SurveyFixtures.json;
import static com.calishealth.service.survey.SurveyFixtures.registry;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Bo sung coverage cho cac nhanh bien con thieu cua {@link StepQuestionWriter}. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class StepQuestionWriterBranchCoverageTest {

    @Mock private AssessmentQuestionRepository questions;
    @Mock private AssessmentOptionRepository options;
    @Mock private AssessmentAnswerRepository answers;

    private StepQuestionWriter writer;

    @BeforeEach
    void setUp() {
        writer = new StepQuestionWriter(questions, options, answers, registry());
    }

    private static AssessmentQuestion question(Long id, String code, String type, String text) {
        AssessmentQuestion question = new AssessmentQuestion();
        question.setId(id);
        question.setQuestionCode(code);
        question.setQuestionText(text);
        question.setQuestionType(type);
        question.setStatus(ConfigStatus.ACTIVE);
        return question;
    }

    private static AssessmentOption option(String code, String label, int order, ConfigStatus status) {
        AssessmentOption option = new AssessmentOption();
        option.setId((long) order);
        option.setOptionCode(code);
        option.setOptionLabel(label);
        option.setSortOrder(order);
        option.setStatus(status);
        return option;
    }

    // ---------- Locks ----------

    @Test
    @DisplayName("Locks.answered: cau chua co id -> false")
    void answeredIsFalseWhenIdIsNull() {
        StepQuestionWriter.Locks locks = new StepQuestionWriter.Locks(Set.of(1L), Set.of());

        assertThat(locks.answered(question(null, "AGE", "NUMBER", "Age?"))).isFalse();
    }

    @Test
    @DisplayName("Locks.typeLocked: cau chua tra loi nhung bi level rule dung -> true")
    void typeLockedWhenLevelRuleUsesQuestion() {
        StepQuestionWriter.Locks locks = new StepQuestionWriter.Locks(Set.of(), Set.of("AGE"));

        assertThat(locks.typeLocked(question(5L, "AGE", "NUMBER", "Age?"))).isTrue();
    }

    // ---------- check ----------

    @Test
    @DisplayName("check: doi loai cau hoi dang bi level rule dung -> QUESTION_TYPE_LOCKED voi thong bao level rule")
    void changingTypeUsedByLevelRuleIsLockedWithLevelMessage() {
        AssessmentQuestion existing = question(11L, "AGE", "NUMBER", "How old?");
        StepQuestionWriter.Locks locks = new StepQuestionWriter.Locks(Set.of(), Set.of("AGE"));
        QuestionContentInput content = new QuestionContentInput("How old?", null, "TEXT", null, null, null);

        List<ErrorItem> errors = writer.check("STEP1", 2, existing, content, locks);

        assertThat(errors).anyMatch(e -> e.code().equals("QUESTION_TYPE_LOCKED")
                && e.message().contains("level rules use this question"));
    }

    @Test
    @DisplayName("check: giu nguyen loai cau hoi du da tra loi -> khong bao loi khoa")
    void sameTypeIsNotLockedEvenWhenAnswered() {
        AssessmentQuestion existing = question(11L, "AGE", "NUMBER", "How old?");
        StepQuestionWriter.Locks locks = new StepQuestionWriter.Locks(Set.of(11L), Set.of());
        QuestionContentInput content = new QuestionContentInput("How old?", null, "NUMBER", null, null, null);

        List<ErrorItem> errors = writer.check("STEP1", 1, existing, content, locks);

        assertThat(errors).noneMatch(e -> e.code().equals("QUESTION_TYPE_LOCKED"));
    }

    @Test
    @DisplayName("check: cau moi voi lua chon null -> khong loi NPE, van validate bang handler")
    void newChoiceQuestionWithNullOptions() {
        QuestionContentInput content = new QuestionContentInput("Pick one", null, "SINGLE_SELECT", null, null, null);

        List<ErrorItem> errors = writer.check("STEP1", 1, null, content, new StepQuestionWriter.Locks(Set.of(), Set.of()));

        assertThat(errors).noneMatch(e -> e.code().equals("DUPLICATE_OPTION") || e.code().equals("OPTION_NOT_FOUND"));
    }

    @Test
    @DisplayName("check: cau moi co optionCode nhung ownCodes rong (existing null) -> OPTION_NOT_FOUND")
    void newQuestionOptionCodeMustBeNew() {
        QuestionContentInput content = new QuestionContentInput("Pick one", null, "SINGLE_SELECT", null, null,
                List.of(new OptionInput("OLD", "Yes")));

        List<ErrorItem> errors = writer.check("STEP1", 1, null, content, new StepQuestionWriter.Locks(Set.of(), Set.of()));

        assertThat(errors).anyMatch(e -> e.code().equals("OPTION_NOT_FOUND"));
    }

    @Test
    @DisplayName("check: optionCode da thuoc cau hoi -> khong bao OPTION_NOT_FOUND")
    void existingOptionCodeIsAccepted() {
        AssessmentQuestion existing = question(11L, "GENDER", "SINGLE_SELECT", "Gender?");
        when(options.findByQuestionIdInOrderBySortOrderAsc(anyCollection()))
                .thenReturn(List.of(option("MALE", "Male", 1, ConfigStatus.ACTIVE)));
        QuestionContentInput content = new QuestionContentInput("Gender?", null, "SINGLE_SELECT", null, null,
                List.of(new OptionInput("MALE", "Male")));

        List<ErrorItem> errors = writer.check("STEP1", 1, existing, content,
                new StepQuestionWriter.Locks(Set.of(), Set.of()));

        assertThat(errors).noneMatch(e -> e.code().equals("OPTION_NOT_FOUND"));
    }

    @Test
    @DisplayName("check: loai cau hoi khong ton tai -> UNSUPPORTED_QUESTION_TYPE va dung ngay")
    void unsupportedTypeStopsEarly() {
        QuestionContentInput content = new QuestionContentInput("Q", null, "NOPE", null, null, null);

        List<ErrorItem> errors = writer.check("STEP1", 1, null, content, new StepQuestionWriter.Locks(Set.of(), Set.of()));

        assertThat(errors).singleElement().extracting(ErrorItem::code).isEqualTo("UNSUPPORTED_QUESTION_TYPE");
    }

    // ---------- write ----------

    @Test
    @DisplayName("write: ma sinh ra trung reservedCodes -> them hau to")
    void reservedCodeGetsSuffix() {
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        Set<String> reserved = new HashSet<>(Set.of("TAKE"));
        QuestionContentInput content = new QuestionContentInput("Take", null, "TEXT", null, null, null);

        AssessmentQuestion written = writer.write(null, content, false, new StepQuestionWriter.Locks(Set.of(), Set.of()),
                reserved);

        assertThat(written.getQuestionCode()).isEqualTo("TAKE_2");
        assertThat(reserved).contains("TAKE_2");
        assertThat(written.isRequired()).isFalse();
    }

    @Test
    @DisplayName("write: ma sinh ra da ton tai trong DB -> them hau to")
    void existingCodeGetsSuffix() {
        when(questions.existsByQuestionCode("TAKE")).thenReturn(true);
        when(questions.existsByQuestionCode("TAKE_2")).thenReturn(false);
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        QuestionContentInput content = new QuestionContentInput("Take", null, "TEXT", null, null, null);

        AssessmentQuestion written = writer.write(null, content, true, new StepQuestionWriter.Locks(Set.of(), Set.of()),
                new HashSet<>());

        assertThat(written.getQuestionCode()).isEqualTo("TAKE_2");
    }

    @Test
    @DisplayName("write: sua cau hoi nhung noi dung khong doi -> khong dong vao display_config")
    void unchangedTextKeepsDisplayConfig() {
        AssessmentQuestion existing = question(11L, "AGE", "NUMBER", "How old?");
        existing.setDisplayConfig("{\"label\":\"How old?\"}");
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        QuestionContentInput content = new QuestionContentInput("How old?", null, "NUMBER", null, null, null);

        writer.write(existing, content, true, new StepQuestionWriter.Locks(Set.of(), Set.of()), new HashSet<>());

        assertThat(existing.getDisplayConfig()).isEqualTo("{\"label\":\"How old?\"}");
    }

    @Test
    @DisplayName("write: validation rules rong -> luu null")
    void emptyValidationRulesAreStoredAsNull() {
        AssessmentQuestion existing = question(11L, "AGE", "NUMBER", "How old?");
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        QuestionContentInput content = new QuestionContentInput("How old?", null, null, null, "NUMBER", null,
                json("{}"), null);

        writer.write(existing, content, true, new StepQuestionWriter.Locks(Set.of(), Set.of()), new HashSet<>());

        assertThat(existing.getValidationRules()).isNull();
    }

    @Test
    @DisplayName("write: validation rules co du lieu -> luu chuoi JSON")
    void nonEmptyValidationRulesAreStored() {
        AssessmentQuestion existing = question(11L, "AGE", "NUMBER", "How old?");
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        QuestionContentInput content = new QuestionContentInput("How old?", null, "NUMBER", "years",
                json("{\"min\":1}"), null);

        writer.write(existing, content, true, new StepQuestionWriter.Locks(Set.of(), Set.of()), new HashSet<>());

        assertThat(existing.getValidationRules()).contains("\"min\"");
        assertThat(existing.getUnit()).isEqualTo("years");
    }

    @Test
    @DisplayName("write: loai khong phai NUMBER -> unit bi xoa")
    void unitIsClearedForNonNumberType() {
        AssessmentQuestion existing = question(11L, "NAME", "NUMBER", "Name?");
        existing.setUnit("kg");
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        QuestionContentInput content = new QuestionContentInput("Name?", null, "TEXT", "kg", null, null);

        writer.write(existing, content, true, new StepQuestionWriter.Locks(Set.of(), Set.of()), new HashSet<>());

        assertThat(existing.getUnit()).isNull();
    }

    @Test
    @DisplayName("write: labelVi null va blank -> luu null, labelVi co chu -> strip")
    void optionVietnamLabelsAreNormalised() {
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        QuestionContentInput content = new QuestionContentInput("Pick", null, "SINGLE_SELECT", null, null,
                List.of(new OptionInput(null, "Yes", null), new OptionInput(null, "No", "   "),
                        new OptionInput(null, "Maybe", "  Co the  ")));

        writer.write(null, content, true, new StepQuestionWriter.Locks(Set.of(), Set.of()), new HashSet<>());

        ArgumentCaptor<AssessmentOption> captor = ArgumentCaptor.forClass(AssessmentOption.class);
        verify(options, org.mockito.Mockito.times(3)).save(captor.capture());
        assertThat(captor.getAllValues()).extracting(AssessmentOption::getOptionLabelVi)
                .containsExactly(null, null, "Co the");
    }

    @Test
    @DisplayName("write: display_config la JSON object nhung khong co label -> giu nguyen")
    void displayConfigWithoutLabelIsKept() {
        AssessmentQuestion existing = question(11L, "AGE", "NUMBER", "How old?");
        existing.setDisplayConfig("{\"hint\":\"x\"}");
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        QuestionContentInput content = new QuestionContentInput("New text", null, "NUMBER", null, null, null);

        writer.write(existing, content, true, new StepQuestionWriter.Locks(Set.of(), Set.of()), new HashSet<>());

        assertThat(existing.getDisplayConfig()).isEqualTo("{\"hint\":\"x\"}");
    }

    @Test
    @DisplayName("write: display_config la JSON khong phai object -> giu nguyen")
    void displayConfigArrayIsKept() {
        AssessmentQuestion existing = question(11L, "AGE", "NUMBER", "How old?");
        existing.setDisplayConfig("[1,2]");
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        QuestionContentInput content = new QuestionContentInput("New text", null, "NUMBER", null, null, null);

        writer.write(existing, content, true, new StepQuestionWriter.Locks(Set.of(), Set.of()), new HashSet<>());

        assertThat(existing.getDisplayConfig()).isEqualTo("[1,2]");
    }

    @Test
    @DisplayName("write: cac truong mo ta null -> luu null, chu co khoang trang -> strip")
    void descriptionFieldsAreNormalised() {
        AssessmentQuestion existing = question(11L, "AGE", "NUMBER", "How old?");
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        QuestionContentInput content = new QuestionContentInput(" How old? ", "  Tuoi  ", null, "  ", "NUMBER", null,
                null, null);

        writer.write(existing, content, true, new StepQuestionWriter.Locks(Set.of(), Set.of()), new HashSet<>());

        assertThat(existing.getQuestionText()).isEqualTo("How old?");
        assertThat(existing.getQuestionTextVi()).isEqualTo("Tuoi");
        assertThat(existing.getDescription()).isNull();
        assertThat(existing.getDescriptionVi()).isNull();
    }

    @Test
    @DisplayName("write: cau da co cau tra loi va option bi go -> khong xoa, chi an")
    void answeredQuestionNeverDeletesOptions() {
        AssessmentQuestion existing = question(11L, "GENDER", "SINGLE_SELECT", "Gender?");
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        when(options.findByQuestionIdInOrderBySortOrderAsc(anyCollection()))
                .thenReturn(List.of(option("A", "A", 1, ConfigStatus.ACTIVE), option("B", "B", 2, ConfigStatus.ACTIVE)));
        when(answers.findQuestionIdsWithAnswers(anyCollection())).thenReturn(List.of(11L));
        QuestionContentInput content = new QuestionContentInput("Gender?", null, "SINGLE_SELECT", null, null,
                List.of(new OptionInput("A", "A")));

        writer.write(existing, content, true, new StepQuestionWriter.Locks(Set.of(11L), Set.of()), new HashSet<>());

        verify(options, never()).delete(any());
        verify(options).save(org.mockito.Mockito.argThat(saved ->
                "B".equals(saved.getOptionCode()) && saved.getSortOrder() == 2
                        && saved.getStatus() == ConfigStatus.INACTIVE));
    }

    @Test
    @DisplayName("write: cau khong phai choice nhung gui options -> khong tao option nao")
    void nonChoiceTypeIgnoresOptions() {
        AssessmentQuestion existing = question(11L, "AGE", "NUMBER", "How old?");
        when(questions.save(any(AssessmentQuestion.class))).thenAnswer(inv -> inv.getArgument(0));
        QuestionContentInput content = new QuestionContentInput("How old?", null, "NUMBER", null, null,
                List.of(new OptionInput(null, "Yes")));

        writer.write(existing, content, true, new StepQuestionWriter.Locks(Set.of(), Set.of()), new HashSet<>());

        verify(options, never()).save(any());
    }

    @Test
    @DisplayName("activeOptions: chi giu option ACTIVE va nhom theo cau hoi")
    void activeOptionsFiltersInactive() {
        AssessmentQuestion existing = question(11L, "GENDER", "SINGLE_SELECT", "Gender?");
        AssessmentOption male = option("MALE", "Male", 1, ConfigStatus.ACTIVE);
        male.setQuestion(existing);
        AssessmentOption female = option("FEMALE", "Female", 2, ConfigStatus.INACTIVE);
        female.setQuestion(existing);
        when(options.findByQuestionIdInOrderBySortOrderAsc(anyCollection())).thenReturn(List.of(male, female));

        var result = writer.activeOptions(List.of(existing));

        assertThat(result).containsOnlyKeys(11L);
        assertThat(result.get(11L)).singleElement().extracting(o -> o.optionCode()).isEqualTo("MALE");
    }
}
