package com.calishealth.service;

import com.calishealth.dtos.SurveyDtos.AnswerItem;
import com.calishealth.dtos.SurveyDtos.ResultConfig;
import com.calishealth.dtos.SurveyStepManagementDtos.ChangeStepStatusRequest;
import com.calishealth.dtos.SurveyStepManagementDtos.CreateStepRequest;
import com.calishealth.dtos.SurveyStepManagementDtos.PreviewCheckRequest;
import com.calishealth.dtos.SurveyStepManagementDtos.StepQuestionInput;
import com.calishealth.dtos.SurveyStepManagementDtos.UpdateResultConfigRequest;
import com.calishealth.dtos.SurveyStepManagementDtos.UpdateStepRequest;
import com.calishealth.exception.SurveyException;
import com.calishealth.exception.SurveyException.ErrorItem;
import com.calishealth.models.AssessmentOption;
import com.calishealth.models.AssessmentQuestion;
import com.calishealth.models.ConfigStatus;
import com.calishealth.models.Survey;
import com.calishealth.models.SurveyStep;
import com.calishealth.models.SurveyStepQuestion;
import com.calishealth.models.User;
import com.calishealth.repository.AssessmentAnswerRepository;
import com.calishealth.repository.AssessmentOptionRepository;
import com.calishealth.repository.AssessmentQuestionRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.SurveyRepository;
import com.calishealth.repository.SurveyStepQuestionRepository;
import com.calishealth.repository.SurveyStepRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.service.survey.StepQuestionWriter;
import com.calishealth.service.survey.SurveyDefinitionLoader;
import com.calishealth.service.survey.SurveyFixtures;
import com.calishealth.service.survey.SurveyJson;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Bo sung coverage cho cac nhanh con thieu cua {@link SurveyStepManagementService}. */
class SurveyStepManagementServiceBranchCoverageTest {

    private static final String EMAIL = "content@example.com";
    private static final String CODE = "TEST_SURVEY";

    private final SurveyRepository surveys = mock(SurveyRepository.class);
    private final SurveyStepRepository steps = mock(SurveyStepRepository.class);
    private final SurveyStepQuestionRepository stepQuestions = mock(SurveyStepQuestionRepository.class);
    private final AssessmentOptionRepository options = mock(AssessmentOptionRepository.class);
    private final AssessmentAnswerRepository answers = mock(AssessmentAnswerRepository.class);
    private final FitnessLevelRepository fitnessLevels = mock(FitnessLevelRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final SurveyDefinitionLoader loader = mock(SurveyDefinitionLoader.class);
    private final AssessmentQuestionRepository questions = mock(AssessmentQuestionRepository.class);

    private final List<SurveyStep> stepStore = new ArrayList<>();
    private final List<SurveyStepQuestion> linkStore = new ArrayList<>();
    private final Map<String, AssessmentQuestion> bank = new LinkedHashMap<>();
    private final List<AssessmentOption> optionStore = new ArrayList<>();

    private SurveyStepManagementService service;
    private Survey survey;
    private SurveyStep body;
    private SurveyStep draft;
    private SurveyStep result;

    @BeforeEach
    void setUp() {
        service = new SurveyStepManagementService(surveys, steps, stepQuestions, questions, options, answers,
                fitnessLevels, users, loader, SurveyFixtures.registry(),
                new StepQuestionWriter(questions, options, answers, SurveyFixtures.registry()));

        survey = new Survey();
        survey.setId(1L);
        survey.setSurveyCode(CODE);
        survey.setSurveyName("Test");
        survey.setVersion(1);
        survey.setStatus(Survey.Status.ACTIVE);

        body = step(11L, "BODY_INFORMATION", "Body information", SurveyStep.Type.QUESTIONS,
                SurveyStep.Status.ACTIVE, 1);
        draft = step(12L, "GOALS", "Goals and motivation", SurveyStep.Type.QUESTIONS,
                SurveyStep.Status.DRAFT, 2);
        result = step(13L, "RESULT", "Result and recommended plan", SurveyStep.Type.RESULT,
                SurveyStep.Status.ACTIVE, 3);

        User user = new User();
        user.setId(5L);
        user.setEmail(EMAIL);
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        lenient().when(surveys.findBySurveyCodeAndStatus(CODE, Survey.Status.ACTIVE))
                .thenReturn(Optional.of(survey));
        lenient().when(surveys.findByIdForUpdate(1L)).thenReturn(Optional.of(survey));
        lenient().when(steps.findBySurveyIdOrderBySortOrderAsc(1L)).thenAnswer(i -> stepStore.stream()
                .sorted(Comparator.comparingInt(SurveyStep::getSortOrder)).toList());
        lenient().when(steps.findById(anyLong())).thenAnswer(i -> stepStore.stream()
                .filter(s -> s.getId().equals(i.getArgument(0))).findFirst());
        lenient().when(steps.save(any())).thenAnswer(i -> {
            SurveyStep saved = i.getArgument(0);
            if (saved.getId() == null) {
                saved.setId(100L + stepStore.size());
            }
            stepStore.add(saved);
            return saved;
        });
        lenient().when(stepQuestions.findAllBySurveyId(1L)).thenAnswer(i -> new ArrayList<>(linkStore));
        lenient().when(stepQuestions.findAllByStepId(anyLong())).thenAnswer(i -> linkStore.stream()
                .filter(l -> l.getStep().getId().equals(i.getArgument(0))).toList());
        lenient().when(loader.findProblems(any())).thenReturn(List.of());
        lenient().when(stepQuestions.save(any())).thenAnswer(i -> {
            SurveyStepQuestion saved = i.getArgument(0);
            if (!linkStore.contains(saved)) {
                linkStore.add(saved);
            }
            return saved;
        });
        lenient().when(questions.findByQuestionCodeIn(anyCollection())).thenAnswer(i -> {
            Collection<String> codes = i.getArgument(0);
            return bank.values().stream().filter(q -> codes.contains(q.getQuestionCode())).toList();
        });
        lenient().when(questions.findByStatusOrderByQuestionCodeAsc(ConfigStatus.ACTIVE))
                .thenAnswer(i -> bank.values().stream().filter(q -> q.getStatus() == ConfigStatus.ACTIVE).toList());
        lenient().when(questions.existsByQuestionCode(any())).thenAnswer(i -> bank.containsKey(i.<String>getArgument(0)));
        lenient().when(questions.save(any())).thenAnswer(i -> {
            AssessmentQuestion saved = i.getArgument(0);
            if (saved.getId() == null) {
                saved.setId(500L + bank.size());
            }
            bank.put(saved.getQuestionCode(), saved);
            return saved;
        });
        lenient().when(options.findByQuestionIdInOrderBySortOrderAsc(anyCollection())).thenAnswer(i -> {
            Collection<Long> ids = i.getArgument(0);
            return optionStore.stream().filter(o -> ids.contains(o.getQuestion().getId()))
                    .sorted(Comparator.comparingInt(AssessmentOption::getSortOrder)).toList();
        });
        lenient().when(options.save(any())).thenAnswer(i -> {
            AssessmentOption saved = i.getArgument(0);
            if (!optionStore.contains(saved)) {
                optionStore.add(saved);
            }
            return saved;
        });
        lenient().when(fitnessLevels.findAll(any(Sort.class))).thenReturn(List.of());
    }

    private SurveyStep step(Long id, String code, String name, SurveyStep.Type type, SurveyStep.Status status,
            int order) {
        SurveyStep step = new SurveyStep();
        step.setId(id);
        step.setSurvey(survey);
        step.setStepCode(code);
        step.setStepName(name);
        step.setStepType(type);
        step.setStatus(status);
        step.setSortOrder(order);
        step.setUpdatedAt(LocalDateTime.of(2026, 1, 1, 0, 0));
        stepStore.add(step);
        return step;
    }

    private AssessmentQuestion question(Long id, String code, String type) {
        AssessmentQuestion question = new AssessmentQuestion();
        question.setId(id);
        question.setQuestionCode(code);
        question.setQuestionText(code);
        question.setQuestionType(type);
        question.setStatus(ConfigStatus.ACTIVE);
        bank.put(code, question);
        return question;
    }

    private SurveyStepQuestion link(SurveyStep step, AssessmentQuestion question) {
        SurveyStepQuestion link = new SurveyStepQuestion();
        link.setStep(step);
        link.setQuestion(question);
        link.setSortOrder(1);
        linkStore.add(link);
        return link;
    }

    private static void assertError(Runnable call, HttpStatus status, String code) {
        assertThatThrownBy(call::run)
                .isInstanceOfSatisfying(SurveyException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(status);
                    assertThat(e.getCode()).isEqualTo(code);
                });
    }

    // ---------- preview ----------

    @Test
    @DisplayName("preview: bo qua lua chon INACTIVE")
    void previewSkipsInactiveOptions() {
        AssessmentQuestion age = question(101L, "AGE", "NUMBER");
        link(body, age);
        AssessmentOption active = new AssessmentOption();
        active.setQuestion(age);
        active.setOptionCode("A");
        active.setOptionLabel("A");
        active.setSortOrder(1);
        AssessmentOption hidden = new AssessmentOption();
        hidden.setQuestion(age);
        hidden.setOptionCode("B");
        hidden.setOptionLabel("B");
        hidden.setSortOrder(2);
        hidden.setStatus(ConfigStatus.INACTIVE);
        optionStore.add(active);
        optionStore.add(hidden);

        var preview = service.preview(CODE, null, 11L);

        assertThat(preview.questions()).singleElement()
                .satisfies(q -> assertThat(q.options()).extracting(o -> o.optionCode()).containsExactly("A"));
    }

    // ---------- preview check ----------

    @Test
    @DisplayName("preview check: value la null JSON -> bo qua validate, van bao thieu cau bat buoc")
    void previewCheckNullValueSkipsValidation() {
        when(loader.loadUnvalidated(any())).thenReturn(SurveyFixtures.onboarding());
        AnswerItem item = AnswerItem.of("AGE", null);
        item.setValue(SurveyJson.nodes().nullNode());

        var response = service.previewCheck(CODE, null, 11L, new PreviewCheckRequest(List.of(item)));

        assertThat(response.errors()).extracting(ErrorItem::code)
                .contains("MISSING_REQUIRED_ANSWER")
                .doesNotContain("VALUE_OUT_OF_RANGE");
    }

    @Test
    @DisplayName("preview check: dieu kien tham chieu cau ngoai buoc -> coi nhu hien thi")
    void previewCheckConditionReferencingOutsideQuestionIsApplicable() {
        when(loader.loadUnvalidated(any())).thenReturn(SurveyFixtures.survey(
                SurveyFixtures.step("BODY_INFORMATION",
                        SurveyFixtures.link(SurveyFixtures.question("AGE", "NUMBER", true, null),
                                "{\"operator\":\"EQ\",\"questionCode\":\"OUTSIDE\",\"value\":\"X\"}"))));

        var response = service.previewCheck(CODE, null, 11L, new PreviewCheckRequest(List.of()));

        assertThat(response.errors()).extracting(ErrorItem::code).containsExactly("MISSING_REQUIRED_ANSWER");
    }

    @Test
    @DisplayName("preview check: step khong co trong cau hinh -> NoSuchElementException")
    void previewCheckMissingStepDefinition() {
        when(loader.loadUnvalidated(any())).thenReturn(SurveyFixtures.onboarding());
        body.setStepCode("MISSING_STEP");

        assertThatThrownBy(() -> service.previewCheck(CODE, null, 11L, new PreviewCheckRequest(List.of())))
                .isInstanceOf(NoSuchElementException.class);
    }

    // ---------- available questions ----------

    @Test
    @DisplayName("available questions: search khop noi dung cau hoi, blank thi lay het")
    void availableQuestionsSearchesTextAndBlank() {
        AssessmentQuestion age = question(101L, "AGE", "NUMBER");
        age.setQuestionText("Male height");

        assertThat(service.availableQuestions(CODE, null, null, "male"))
                .extracting(q -> q.questionCode()).containsExactly("AGE");
        assertThat(service.availableQuestions(CODE, null, null, "  "))
                .extracting(q -> q.questionCode()).containsExactly("AGE");
    }

    // ---------- resolve ----------

    @Test
    @DisplayName("resolve: version khong ton tai -> 404")
    void resolveMissingVersion() {
        assertError(() -> service.list(CODE, 99, null, null), HttpStatus.NOT_FOUND, "SURVEY_NOT_FOUND");
    }

    // ---------- summary ----------

    @Test
    @DisplayName("summary: step khong co updatedAt -> lay cua cau hoi; cau hoi cu hon -> giu step")
    void summaryHandlesNullAndOlderQuestionTimestamps() {
        AssessmentQuestion age = question(101L, "AGE", "NUMBER");
        age.setUpdatedAt(LocalDateTime.of(2026, 5, 5, 0, 0));
        link(body, age);
        body.setUpdatedAt(null);

        assertThat(service.list(CODE, null, null, null).steps().get(0).updatedAt())
                .isEqualTo(LocalDateTime.of(2026, 5, 5, 0, 0));

        body.setUpdatedAt(LocalDateTime.of(2026, 6, 6, 0, 0));
        assertThat(service.list(CODE, null, null, null).steps().get(0).updatedAt())
                .isEqualTo(LocalDateTime.of(2026, 6, 6, 0, 0));
    }

    // ---------- create ----------

    @Test
    @DisplayName("create: stepCode da ton tai -> 409")
    void createRejectsTakenCode() {
        assertError(() -> service.create(EMAIL, CODE, null,
                        new CreateStepRequest("Another body", null, null, null, "BODY_INFORMATION",
                                SurveyStep.Type.QUESTIONS, null)),
                HttpStatus.CONFLICT, "STEP_CODE_EXISTS");
    }

    @Test
    @DisplayName("create: khong co buoc RESULT -> chen cuoi danh sach")
    void createWithoutResultStepAppendsAtEnd() {
        stepStore.removeIf(s -> s.getId().equals(13L));

        var created = service.create(EMAIL, CODE, null, new CreateStepRequest("Extra", null, null, null));

        assertThat(created.step().position()).isEqualTo(3);
    }

    @Test
    @DisplayName("create: mo ta va ten tieng Viet blank -> luu null")
    void createNormalisesBlankFields() {
        var created = service.create(EMAIL, CODE, null,
                new CreateStepRequest("New step", "  ", "   ", null, null, null, null));

        assertThat(created.step().stepNameVi()).isNull();
        assertThat(created.step().description()).isNull();
    }

    // ---------- update ----------

    private UpdateStepRequest edit(SurveyStep.Status status, StepQuestionInput... inputs) {
        return new UpdateStepRequest(body.getRevision(), "Body information", null, status, List.of(inputs));
    }

    @Test
    @DisplayName("update: chi con cau INACTIVE -> khong the ACTIVE")
    void updateCannotActivateStepWithoutVisibleQuestions() {
        AssessmentQuestion hidden = question(101L, "HIDDEN", "NUMBER");
        hidden.setStatus(ConfigStatus.INACTIVE);
        link(body, hidden);

        assertError(() -> service.update(EMAIL, CODE, null, 11L, edit(SurveyStep.Status.ACTIVE,
                new StepQuestionInput("HIDDEN", true))), HttpStatus.CONFLICT, "STEP_HAS_NO_QUESTIONS");
    }

    @Test
    @DisplayName("update: cau INACTIVE da co trong buoc van duoc giu")
    void updateKeepsInactiveQuestionAlreadyInStep() {
        AssessmentQuestion hidden = question(101L, "HIDDEN", "NUMBER");
        hidden.setStatus(ConfigStatus.INACTIVE);
        link(body, hidden);
        question(102L, "AGE", "NUMBER");

        var response = service.update(EMAIL, CODE, null, 11L, edit(SurveyStep.Status.ACTIVE,
                new StepQuestionInput("HIDDEN", true), new StepQuestionInput("AGE", true)));

        assertThat(response.questions()).extracting(q -> q.questionCode()).contains("HIDDEN", "AGE");
    }

    @Test
    @DisplayName("update: lien ket INACTIVE o buoc khac khong chan them cau hoi")
    void updateIgnoresInactiveLinksOfOtherSteps() {
        AssessmentQuestion height = question(101L, "HEIGHT", "NUMBER");
        SurveyStepQuestion other = link(draft, height);
        other.setActive(false);

        var response = service.update(EMAIL, CODE, null, 11L, edit(SurveyStep.Status.ACTIVE,
                new StepQuestionInput("HEIGHT", true)));

        assertThat(response.questions()).extracting(q -> q.questionCode()).containsExactly("HEIGHT");
    }

    @Test
    @DisplayName("update: buoc DRAFT giu nguyen DRAFT")
    void updateDraftStepStaysDraft() {
        question(101L, "HEIGHT", "NUMBER");
        UpdateStepRequest request = new UpdateStepRequest(draft.getRevision(), "Goals and motivation", null,
                SurveyStep.Status.DRAFT, List.of(new StepQuestionInput("HEIGHT", true)));

        var response = service.update(EMAIL, CODE, null, 12L, request);

        assertThat(response.step().status()).isEqualTo("DRAFT");
    }

    // ---------- change status ----------

    @Test
    @DisplayName("change status: buoc RESULT khong can cau hoi van ACTIVE duoc")
    void changeStatusResultStepNeedsNoQuestions() {
        result.setStatus(SurveyStep.Status.INACTIVE);

        var response = service.changeStatus(EMAIL, CODE, null, 13L,
                new ChangeStepStatusRequest(SurveyStep.Status.ACTIVE));

        assertThat(response.step().status()).isEqualTo("ACTIVE");
    }

    // ---------- reorder ----------

    @Test
    @DisplayName("reorder: cung so luong nhung sai id -> STEP_ORDER_STALE")
    void reorderStaleWhenIdsDiffer() {
        assertError(() -> service.reorder(CODE, null,
                        new com.calishealth.dtos.SurveyStepManagementDtos.ReorderStepsRequest(List.of(11L, 12L, 99L))),
                HttpStatus.CONFLICT, "STEP_ORDER_STALE");
    }

    // ---------- delete ----------

    @Test
    @DisplayName("delete: co lien ket nhung chua ai tra loi -> xoa duoc")
    void deleteStepWithUnansweredLinks() {
        body.setStatus(SurveyStep.Status.INACTIVE);
        AssessmentQuestion age = question(101L, "AGE", "NUMBER");
        link(body, age);

        service.delete(CODE, null, 11L);

        verify(steps).delete(body);
    }

    // ---------- result config ----------

    @Test
    @DisplayName("result config: khong co fallback level -> khong kiem tra ton tai")
    void updateResultConfigWithoutFallbackLevel() {
        ResultConfig config = new ResultConfig(Map.of("showLevelBreakdown", true));

        var response = service.updateResultConfig(EMAIL, CODE, null, 13L,
                new UpdateResultConfigRequest("  Result  ", null, config));

        assertThat(response.config()).isEqualTo(config);
        assertThat(result.getStepName()).isEqualTo("Result");
    }

}
