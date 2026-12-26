package com.calishealth.service;

import com.calishealth.dtos.SurveyDtos.AnswerItem;
import com.calishealth.dtos.SurveyDtos.LevelAssessment;
import com.calishealth.dtos.SurveyDtos.LevelItem;
import com.calishealth.dtos.SurveyDtos.PlanDayItem;
import com.calishealth.dtos.SurveyDtos.PlanResponse;
import com.calishealth.dtos.SurveyDtos.SaveAnswersRequest;
import com.calishealth.dtos.SurveyDtos.SessionSummaryResponse;
import com.calishealth.exception.SurveyException;
import com.calishealth.models.AssessmentAnswer;
import com.calishealth.models.AssessmentQuestion;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.Survey;
import com.calishealth.models.SurveySession;
import com.calishealth.models.User;
import com.calishealth.repository.AssessmentAnswerRepository;
import com.calishealth.repository.AssessmentQuestionRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.SurveySessionRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.service.survey.SurveyDefinitionLoader;
import com.calishealth.service.survey.SurveyFixtures;
import com.calishealth.service.survey.definition.StepQuestion;
import com.calishealth.service.survey.definition.SurveyDefinition;
import com.calishealth.service.survey.level.LevelAssessmentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static com.calishealth.service.survey.SurveyFixtures.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Coverage boost for remaining validation, error and dynamic-plan branches of {@link SurveySessionService}. */
class SurveySessionServiceCoverageBoostTest {
    private static final String EMAIL = "boost.member@example.test";
    private static final String CODE = "ONBOARDING_BOOST";
    private static final LocalDateTime FIXED_START = LocalDateTime.of(2026, 12, 20, 9, 0);

    private SurveySessionRepository sessions;
    private AssessmentAnswerRepository answers;
    private AssessmentQuestionRepository questions;
    private UserRepository users;
    private SurveyService surveys;
    private SurveyDefinitionLoader loader;
    private LevelAssessmentService levels;
    private MemberScheduleService memberSchedules;
    private MemberProfileRepository profiles;
    private MemberFitnessLevelService fitnessLevels;

    private SurveyDefinition definition;
    private User user;
    private Survey survey;
    private SurveySession session;
    private List<AssessmentAnswer> store;
    private SurveySessionService service;

    @BeforeEach
    void setUp() {
        sessions = mock(SurveySessionRepository.class);
        answers = mock(AssessmentAnswerRepository.class);
        questions = mock(AssessmentQuestionRepository.class);
        users = mock(UserRepository.class);
        surveys = mock(SurveyService.class);
        loader = mock(SurveyDefinitionLoader.class);
        levels = mock(LevelAssessmentService.class);
        memberSchedules = mock(MemberScheduleService.class);
        profiles = mock(MemberProfileRepository.class);
        fitnessLevels = mock(MemberFitnessLevelService.class);
        service = new SurveySessionService(sessions, answers, questions, users, surveys, loader,
                SurveyFixtures.registry(), mock(LevelBenchmarkService.class), levels,
                memberSchedules, profiles, fitnessLevels);

        definition = SurveyFixtures.onboarding();
        store = new ArrayList<>();
        user = new User();
        user.setId(1L);
        user.setEmail(EMAIL);
        survey = new Survey();
        survey.setId(2L);
        survey.setSurveyCode(CODE);
        survey.setVersion(3);
        session = new SurveySession();
        session.setId(10L);
        session.setUser(user);
        session.setSurvey(survey);
        session.setSurveyVersion(3);
        session.setStatus(SurveySession.Status.IN_PROGRESS);
        session.setStartedAt(FIXED_START);
        session.setUpdatedAt(FIXED_START);

        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        lenient().when(sessions.findByIdForUpdate(10L)).thenReturn(Optional.of(session));
        lenient().when(sessions.findWithSurveyById(10L)).thenReturn(Optional.of(session));
        lenient().when(loader.load(any())).thenReturn(definition);
        lenient().when(answers.findBySessionId(anyLong())).thenAnswer(i -> new ArrayList<>(store));
        lenient().when(answers.save(any())).thenAnswer(i -> {
            store.add(i.getArgument(0));
            return i.getArgument(0);
        });
        lenient().when(questions.getReferenceById(anyLong())).thenAnswer(i -> questionEntity(i.getArgument(0)));
        lenient().doAnswer(i -> store.remove((AssessmentAnswer) i.getArgument(0)))
                .when(answers).delete(any());
        lenient().when(sessions.findByUserAndSurveyCode(1L, CODE)).thenReturn(List.of());
    }

    private AssessmentQuestion questionEntity(Long id) {
        StepQuestion stepQuestion = definition.allQuestions()
                .filter(q -> q.question().id().equals(id)).findFirst().orElseThrow();
        AssessmentQuestion entity = new AssessmentQuestion();
        entity.setId(id);
        entity.setQuestionCode(stepQuestion.question().code());
        return entity;
    }

    private static AnswerItem item(String code, String rawJson) {
        return AnswerItem.of(code, json(rawJson));
    }

    private static SaveAnswersRequest request(AnswerItem... items) {
        return new SaveAnswersRequest(null, List.of(items));
    }

    private static SurveyException surveyError(Runnable call) {
        try {
            call.run();
        } catch (SurveyException exception) {
            return exception;
        }
        throw new AssertionError("Expected SurveyException");
    }

    @Test
    @DisplayName("start: resumes existing in-progress session")
    void startResumesExistingSession() {
        when(sessions.findByUserAndSurveyCode(1L, CODE)).thenReturn(List.of(session));

        var resumed = service.start(EMAIL, CODE);
        assertThat(resumed.created()).isFalse();
        assertThat(resumed.session().sessionId()).isEqualTo(10L);
        assertThat(resumed.session().status()).isEqualTo("IN_PROGRESS");
        verify(surveys, never()).findActiveSurvey(anyString());
    }

    @Test
    @DisplayName("saveStepAnswers: version mismatch, unknown fields, duplicate and missing value")
    void saveStepAnswersRejectsMalformedRequests() {
        var mismatch = surveyError(() -> service.saveStepAnswers(EMAIL, 10L, "BODY_INFORMATION",
                new SaveAnswersRequest(99, List.of())));
        assertThat(mismatch.getCode()).isEqualTo("SURVEY_VERSION_MISMATCH");

        AnswerItem unknownField = item("AGE", "22");
        unknownField.getUnknownFields().put("questionType", "NUMBER");
        var withUnknown = surveyError(() -> service.saveStepAnswers(EMAIL, 10L, "BODY_INFORMATION",
                request(unknownField)));
        assertThat(withUnknown.getErrors()).extracting(SurveyException.ErrorItem::code)
                .containsExactly("UNKNOWN_FIELD");

        var duplicate = surveyError(() -> service.saveStepAnswers(EMAIL, 10L, "BODY_INFORMATION",
                request(item("AGE", "22"), item("AGE", "23"))));
        assertThat(duplicate.getErrors()).extracting(SurveyException.ErrorItem::code)
                .containsExactly("DUPLICATE_QUESTION");

        AnswerItem noValue = new AnswerItem();
        noValue.setQuestionCode("AGE");
        var missingValue = surveyError(() -> service.saveStepAnswers(EMAIL, 10L, "BODY_INFORMATION",
                request(noValue)));
        assertThat(missingValue.getErrors()).extracting(SurveyException.ErrorItem::code)
                .containsExactly("VALUE_MISSING");
    }

    @Test
    @DisplayName("saveStepAnswers: unknown question codes report all three classification branches")
    void saveStepAnswersClassifiesUnknownQuestions() {
        when(questions.existsByQuestionCode("WEIGHT")).thenReturn(true);

        var errors = surveyError(() -> service.saveStepAnswers(EMAIL, 10L, "BODY_INFORMATION",
                request(item("GOAL_TYPE", "\"HEALTH\""), item("GHOST", "1"), item("WEIGHT", "70")))).getErrors();

        assertThat(errors).extracting(SurveyException.ErrorItem::code)
                .containsExactlyInAnyOrder("QUESTION_NOT_IN_STEP", "QUESTION_NOT_FOUND", "QUESTION_NOT_IN_SURVEY");
    }

    @Test
    @DisplayName("saveStepAnswers: invalid value and non-applicable conditional question are rejected")
    void saveStepAnswersRejectsInvalidAndNonApplicableAnswers() {
        var invalid = surveyError(() -> service.saveStepAnswers(EMAIL, 10L, "BODY_INFORMATION",
                request(item("AGE", "5"))));
        assertThat(invalid.getErrors()).extracting(SurveyException.ErrorItem::code)
                .containsExactly("VALUE_OUT_OF_RANGE");

        var notApplicable = surveyError(() -> service.saveStepAnswers(EMAIL, 10L, "GOALS_AND_MOTIVATION",
                request(item("GOAL_TYPE", "\"HEALTH\""), item("HEALTH_GOAL", "\"STAY_FIT\""),
                        item("TRAINING_SKILLS", "[\"MUSCLE_UP\"]"))));
        assertThat(notApplicable.getErrors()).extracting(SurveyException.ErrorItem::code)
                .contains("QUESTION_NOT_APPLICABLE");
    }

    @Test
    @DisplayName("complete: rejects missing required answers and answers that no longer apply")
    void completeRejectsIncompleteAndNotApplicableAnswers() {
        var incomplete = surveyError(() -> service.complete(EMAIL, 10L));
        assertThat(incomplete.getCode()).isEqualTo("SURVEY_INCOMPLETE");
        assertThat(incomplete.getErrors()).extracting(SurveyException.ErrorItem::code)
                .contains("MISSING_REQUIRED_ANSWER");

        addStoredAnswer("GENDER", "\"MALE\"");
        addStoredAnswer("AGE", "22");
        addStoredAnswer("HEIGHT", "172");
        addStoredAnswer("GOAL_TYPE", "\"HEALTH\"");
        addStoredAnswer("HEALTH_GOAL", "\"STAY_FIT\"");
        addStoredAnswer("TRAINING_SKILLS", "[\"MUSCLE_UP\"]");
        var stale = surveyError(() -> service.complete(EMAIL, 10L));
        assertThat(stale.getErrors()).extracting(SurveyException.ErrorItem::code)
                .contains("ANSWER_NOT_APPLICABLE");
    }

    @Test
    @DisplayName("result: attaches dynamic plan when assessment has no snapshot and returns null safely")
    void resultAttachesDynamicPlan() {
        session.setCompletedAt(FIXED_START);
        session.setStatus(SurveySession.Status.COMPLETED);
        LevelAssessment assessed = new LevelAssessment("RULES", null,
                new LevelItem(1L, "Beginner", 1), List.of(), null, "summary",
                true, true, List.of(), null, FIXED_START);
        when(levels.find(session)).thenReturn(Optional.of(assessed));
        PlanResponse plan = new PlanResponse("BASE", "desc", null, null, null, 4, 3, 45,
                List.of(new PlanDayItem("MON", "Full body", null, List.of())));
        when(levels.dynamicPlan(eq(1L), any(), any())).thenReturn(plan);

        var withPlan = service.result(EMAIL, 10L);
        assertThat(withPlan.assessment().plan()).isEqualTo(plan);
        assertThat(withPlan.assessment().level().name()).isEqualTo("Beginner");

        when(levels.dynamicPlan(eq(1L), any(), any())).thenReturn(null);
        assertThat(service.result(EMAIL, 10L).assessment().plan()).isNull();
    }

    @Test
    @DisplayName("startPlan: calls saveSuggestedSchedule and handles null level name")
    void startPlanActivatesAndSavesSuggestedSchedule() {
        session.setStatus(SurveySession.Status.COMPLETED);
        LevelAssessment assessed = new LevelAssessment("RULES", null, null, List.of(), null, null,
                true, true, List.of(), null, FIXED_START);
        PlanResponse plan = new PlanResponse("BASE", "desc", null, null, null, 4, 3, 45,
                List.of(new PlanDayItem("MON", "Full body", null, List.of())));
        when(levels.find(session)).thenReturn(Optional.of(assessed));
        when(levels.dynamicPlan(eq(1L), any(), any())).thenReturn(plan);

        var response = service.startPlan(EMAIL, 10L);

        assertThat(response.planName()).isEqualTo("BASE");
        assertThat(response.levelName()).isNull();
        verify(levels).activatePlan(eq(session), eq(assessed), any());
        verify(memberSchedules).applySuggestedPlan(EMAIL);
    }

    @Test
    @DisplayName("skip: clears level only when the member never completed a session")
    void skipClearsLevelWhenNeverCompleted() {
        MemberProfile profile = new MemberProfile();
        profile.setId(5L);
        when(profiles.findByUser_Id(1L)).thenReturn(Optional.of(profile));

        var skipped = service.skip(EMAIL, 10L);

        assertThat(skipped.status()).isEqualTo("SKIPPED");
        verify(fitnessLevels).clearLevel(profile);
    }

    @Test
    @DisplayName("skip: keeps level when the member has previously completed a session")
    void skipKeepsLevelWhenEverCompleted() {
        SurveySession older = new SurveySession();
        older.setId(9L);
        older.setStatus(SurveySession.Status.COMPLETED);
        when(sessions.findByUserAndSurveyCode(1L, CODE)).thenReturn(List.of(older, session));

        assertThat(service.skip(EMAIL, 10L).status()).isEqualTo("SKIPPED");
        verify(fitnessLevels, never()).clearLevel(any());
    }

    @Test
    @DisplayName("resume: rejects completed session and non-editable state errors")
    void resumeRejectsCompletedSession() {
        session.setStatus(SurveySession.Status.COMPLETED);
        assertThat(surveyError(() -> service.resume(EMAIL, 10L)).getCode())
                .isEqualTo("INVALID_SESSION_STATE");
        session.setStatus(SurveySession.Status.IN_PROGRESS);
        assertThat(service.resume(EMAIL, 10L).status()).isEqualTo("IN_PROGRESS");
        assertThat(surveyError(() -> service.reopen(EMAIL, 10L)).getCode())
                .isEqualTo("INVALID_SESSION_STATE");
        session.setStatus(SurveySession.Status.SKIPPED);
        assertThat(surveyError(() -> service.saveStepAnswers(EMAIL, 10L, "BODY_INFORMATION", request()))
                .getCode()).isEqualTo("SESSION_SKIPPED");
    }

    @Test
    @DisplayName("owned and view: hides other users' sessions and renders step applicability")
    void ownedHidesOtherUsersAndViewRendersSteps() {
        User stranger = new User();
        stranger.setId(999L);
        when(users.findByEmail("stranger@example.test")).thenReturn(Optional.of(stranger));

        assertThat(surveyError(() -> service.get("stranger@example.test", 10L)).getCode())
                .isEqualTo("SESSION_NOT_FOUND");
        assertThatThrownBy(() -> service.get("ghost@example.test", 10L))
                .isInstanceOf(SurveyException.class)
                .satisfies(ex -> assertThat(((SurveyException) ex).getStatus().value()).isEqualTo(401));

        var view = service.get(EMAIL, 10L);
        assertThat(view.status()).isEqualTo("IN_PROGRESS");
        assertThat(view.currentStepCode()).isEqualTo("BODY_INFORMATION");
        assertThat(view.steps()).hasSize(2);
        when(sessions.findByUserAndSurveyCode(1L, CODE)).thenReturn(List.of(session));
        List<SessionSummaryResponse> summaries = service.list(EMAIL, CODE);
        assertThat(summaries).hasSize(1);
        assertThat(summaries.get(0).surveyCode()).isEqualTo(CODE);
    }

    @Test
    @DisplayName("complete: applies valid stored answers and scores level assessment")
    void completeAssessesWithValidStoredAnswers() {
        addStoredAnswer("GENDER", "\"MALE\"");
        addStoredAnswer("AGE", "22");
        addStoredAnswer("HEIGHT", "172");
        addStoredAnswer("GOAL_TYPE", "\"HEALTH\"");
        addStoredAnswer("HEALTH_GOAL", "\"STAY_FIT\"");
        LevelAssessment assessed = new LevelAssessment("RULES", null,
                new LevelItem(1L, "Beginner", 1), List.of(), null, "summary",
                true, true, List.of(), null, FIXED_START);
        when(levels.assess(eq(session), eq(definition), any())).thenReturn(assessed);

        var completed = service.complete(EMAIL, 10L);

        assertThat(completed.status()).isEqualTo("COMPLETED");
        assertThat(session.getCompletedAt()).isNotNull();
        verify(levels).assess(eq(session), eq(definition), any());
    }

    @Test
    @DisplayName("saveStepAnswers: conditional question cleared and definition stepOf path")
    void saveStepAnswersClearsConditionalAnswer() {
        addStoredAnswer("GENDER", "\"MALE\"");
        addStoredAnswer("AGE", "22");
        addStoredAnswer("HEIGHT", "172");
        addStoredAnswer("GOAL_TYPE", "\"HEALTH\"");
        addStoredAnswer("HEALTH_GOAL", "\"STAY_FIT\"");

        var response = service.saveStepAnswers(EMAIL, 10L, "GOALS_AND_MOTIVATION",
                request(item("NOTE", "null")));

        assertThat(response.status()).isEqualTo("IN_PROGRESS");
        assertThat(store).hasSize(5);
    }

    private void addStoredAnswer(String code, String value) {
        StepQuestion stepQuestion = definition.allQuestions()
                .filter(q -> q.question().code().equals(code)).findFirst().orElseThrow();
        AssessmentQuestion question = questionEntity(stepQuestion.question().id());
        AssessmentAnswer answer = new AssessmentAnswer();
        answer.setSession(session);
        answer.setQuestion(question);
        answer.setAnswerValue(value);
        answer.setCreatedAt(FIXED_START);
        answer.setUpdatedAt(FIXED_START);
        store.add(answer);
    }
}
