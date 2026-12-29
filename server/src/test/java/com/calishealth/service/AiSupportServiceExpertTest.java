package com.calishealth.service;

import com.calishealth.dtos.AiSupportDtos.AnswerResponse;
import com.calishealth.dtos.AiSupportDtos.AskQuestionRequest;
import com.calishealth.dtos.AiSupportDtos.AskQuestionResponse;
import com.calishealth.dtos.AiSupportDtos.LikelyCause;
import com.calishealth.models.AiSupportSession;
import com.calishealth.models.AiSupportUsage;
import com.calishealth.models.Exercise;
import com.calishealth.models.FormRule;
import com.calishealth.models.User;
import com.calishealth.repository.AiSupportMessageRepository;
import com.calishealth.repository.AiSupportSessionRepository;
import com.calishealth.repository.AiSupportUsageRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FormRuleRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Test chuyên sâu cho AI Support với tư cách chuyên gia tư vấn động tác:
 * mỗi loại câu hỏi nhận câu trả lời đúng chủ đề (luồng tốt) và các câu hỏi
 * ngoài chủ đề / y tế / thiếu dữ liệu được xử lý an toàn (luồng lỗi).
 */
class AiSupportServiceExpertTest {

    private AiSupportUsageRepository usageRepository;
    private AiSupportMessageRepository messageRepository;
    private AiSupportSessionRepository sessionRepository;
    private UserRepository users;
    private ExerciseRepository exercises;
    private FormRuleRepository formRules;
    private OpenAiChatService openAi;
    private GeminiChatService gemini;
    private ContentModerationService moderation;
    private ExercisePhysiologyService physiologyService;
    private PhysiologyAlertService physiologyAlerts;
    private ExerciseSafetyService safetyService;

    private final User member = new User();
    private final Exercise exercise = new Exercise();

    private static final String EMAIL = "member@calishealth.vn";

    @BeforeEach
    void setUp() {
        usageRepository = mock(AiSupportUsageRepository.class);
        messageRepository = mock(AiSupportMessageRepository.class);
        sessionRepository = mock(AiSupportSessionRepository.class);
        users = mock(UserRepository.class);
        exercises = mock(ExerciseRepository.class);
        formRules = mock(FormRuleRepository.class);
        openAi = mock(OpenAiChatService.class);
        gemini = mock(GeminiChatService.class);
        moderation = mock(ContentModerationService.class);
        physiologyService = mock(ExercisePhysiologyService.class);
        physiologyAlerts = mock(PhysiologyAlertService.class);
        safetyService = new ExerciseSafetyService();

        member.setId(7L);
        member.setEmail(EMAIL);
        exercise.setId(3L);
        exercise.setCode("SQUAT");
        exercise.setName("Squat");

        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        lenient().when(exercises.findByCode("SQUAT")).thenReturn(Optional.of(exercise));
        lenient().when(formRules.findByExerciseCode("SQUAT")).thenReturn(List.of());
        lenient().when(moderation.findFlaggedWords(anyString(), any(), any(), any())).thenReturn(List.of());
        lenient().when(physiologyService.loadProfile(anyLong())).thenReturn(null);
        lenient().when(physiologyAlerts.evaluate(any(), anyInt(), any())).thenReturn(List.of());
        lenient().when(physiologyAlerts.countStaticExercisesInLatestSession(anyLong())).thenReturn(0);
        lenient().when(messageRepository.findByUser_IdAndSessionIdOrderByCreatedAtAsc(anyLong(), anyString()))
                .thenReturn(List.of());
        lenient().when(sessionRepository.findForUpdate(anyLong(), anyString())).thenAnswer(inv -> {
            AiSupportSession session = new AiSupportSession();
            session.setUser(member);
            session.setSessionId(inv.getArgument(1));
            session.setQuestionCount(0);
            return Optional.of(session);
        });
    }

    private AiSupportService service(String provider) {
        return new AiSupportService(
                usageRepository, messageRepository, sessionRepository,
                users, exercises, formRules, openAi, gemini, moderation,
                physiologyService, physiologyAlerts, safetyService, provider, false);
    }

    private AiSupportUsage usage(int used) {
        AiSupportUsage usage = new AiSupportUsage();
        usage.setUser(member);
        usage.setUsageDate(LocalDate.now());
        usage.setQuestionCount(used);
        usage.setTotalTokens(0);
        return usage;
    }

    /** Gọi ask() với quota đã mở sẵn (không cần AI provider). */
    private AskQuestionResponse ask(String question, List<String> formIssues) {
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        return service("auto").ask(EMAIL,
                new AskQuestionRequest("SQUAT", question, "s", formIssues, null));
    }

    // ------------------------------------------------------------ luồng tốt

    @Test
    @DisplayName("happy: moi chu de cau hoi deu co nguyen nhan, tip va cau hoi goi y")
    void everyTopicGetsACompleteAnswer() {
        for (String question : List.of(
                "how long should I rest between sets?",
                "how do I warm up?",
                "my depth is too shallow",
                "my tempo is too fast",
                "the load is too heavy",
                "how many days a week should I train to progress?",
                "should I breathe in or out?",
                "why do my knees cave in?",
                "how do I fix my form?",
                "my shoulder hurts")) {
            AskQuestionResponse response = ask(question, List.of());
            assertThat(response.answer().causes())
                    .as("causes for: " + question).isNotEmpty().hasSizeLessThanOrEqualTo(3);
            assertThat(response.answer().tip()).as("tip for: " + question).isNotBlank();
            assertThat(response.answer().followUps())
                    .as("follow-ups for: " + question).isNotEmpty();
        }
    }

    @Test
    @DisplayName("happy: moi chu de co nguyen nhan / tip / goi y RIENG, khong dung chung")
    void eachTopicGetsItsOwnAnswer() {
        record Case(String question, String cause, String followUp) {}
        List<Case> cases = List.of(
                new Case("how long should I rest between sets?", "Recovery", "rest"),
                new Case("how do I warm up?", "Warm-up", "warm up"),
                new Case("my depth is too shallow", "Range of motion", "depth"),
                new Case("my tempo is too fast", "Tempo", "tempo"),
                new Case("the load is too heavy", "Load", "variation"),
                new Case("how many days a week should I train to progress?", "Frequency", "progress"),
                new Case("should I breathe in or out?", "Breathing", "exhale"),
                new Case("why do my knees cave in?", "Stabilisers", "form errors"),
                new Case("how do I fix my form?", "fix is not isolated", "fix"));

        for (Case item : cases) {
            AskQuestionResponse response = ask(item.question(), List.of());

            assertThat(response.answer().causes().get(0).title())
                    .as("first cause for: " + item.question()).contains(item.cause());
            assertThat(response.answer().followUps().get(0))
                    .as("first follow-up for: " + item.question()).contains(item.followUp());
        }
    }

    @Test
    @DisplayName("happy: cau hoi ve nghi -> tip va goi y dung chu de nghi")
    void restAnswerIsAboutRest() {
        AskQuestionResponse response = ask("how long should I rest?", List.of());

        assertThat(response.answer().causes().get(0).title()).contains("Recovery");
        assertThat(response.answer().tip()).contains("rest 60-90 seconds");
        assertThat(response.answer().followUps().get(0)).contains("rest");
    }

    @Test
    @DisplayName("happy: cau hoi tieng Viet ve khoi dong -> tra loi tieng Viet")
    void vietnameseWarmUpAnswer() {
        AskQuestionResponse response = ask("làm sao khởi động cho bài này?", List.of());

        assertThat(response.answer().causes().get(0).title()).contains("Khởi động");
        assertThat(response.answer().tip()).contains("làm nóng");
    }

    @Test
    @DisplayName("happy: cau hoi ve do sau nhac goc romDepth cua form rule")
    void depthAnswerMentionsRomDepth() {
        FormRule rule = new FormRule();
        rule.setJoint("KNEE");
        rule.setRomDepth(new BigDecimal("95.000"));
        when(formRules.findByExerciseCode("SQUAT")).thenReturn(List.of(rule));

        AskQuestionResponse response = ask("my depth is too shallow", List.of());

        assertThat(response.answer().causes())
                .anyMatch(cause -> cause.detail().contains("95°"));
    }

    @Test
    @DisplayName("happy: cau hoi mo ho + co loi form -> uu tien loi form")
    void vagueQuestionWithFormIssueLeadsWithIssue() {
        AskQuestionResponse response = ask("hmm", List.of("Knee valgus"));

        assertThat(response.answer().causes().get(0).title()).isEqualTo("Knee valgus");
    }

    @Test
    @DisplayName("happy: chao hoi tieng Viet -> moi hoi tiep ve dong tac")
    void vietnameseGreeting() {
        AskQuestionResponse response = ask("xin chào", List.of());

        assertThat(response.answer().causes()).isNotEmpty();
        assertThat(response.answer().tip()).contains("hỏi cụ thể");
        assertThat(response.answer().followUps()).hasSize(2);
    }

    @Test
    @DisplayName("happy: moi khop deu dich duoc sang tieng Viet")
    void jointNamesAreTranslated() throws Exception {
        Method method = AiSupportService.class.getDeclaredMethod("jointInVietnamese", String.class);
        method.setAccessible(true);
        AiSupportService service = service("auto");

        assertThat((String) method.invoke(service, "KNEE")).isEqualTo("đầu gối");
        assertThat((String) method.invoke(service, "HIP")).isEqualTo("hông");
        assertThat((String) method.invoke(service, "ELBOW")).isEqualTo("khuỷu tay");
        assertThat((String) method.invoke(service, "SHOULDER")).isEqualTo("vai");
        assertThat((String) method.invoke(service, "WRIST")).isEqualTo("cổ tay");
        assertThat((String) method.invoke(service, "ANKLE")).isEqualTo("cổ chân");
        assertThat((String) method.invoke(service, "SPINE")).isEqualTo("cột sống");
        assertThat((String) method.invoke(service, "BODY")).isEqualTo("cơ thể");
        assertThat((String) method.invoke(service, "SOMETHING_ELSE")).isEqualTo("something_else");
        assertThat((String) method.invoke(service, (Object) null)).isEmpty();
    }

    // ------------------------------------------------------------ luồng lỗi

    @Test
    @DisplayName("error: cau hoi ngoai chu de tieng Viet -> tu choi lich su")
    void vietnameseOffTopicIsRefused() {
        AskQuestionResponse response = ask("thủ đô của Pháp là gì?", List.of());

        assertThat(response.answer().causes()).isEmpty();
        assertThat(response.answer().tip()).contains("chỉ tư vấn về động tác");
    }

    @Test
    @DisplayName("error: cau hoi vo nghia -> tu choi thay vi bia nguyen nhan")
    void gibberishIsRefused() {
        AskQuestionResponse response = ask("xyzzy plugh", List.of());

        assertThat(response.answer().causes()).isEmpty();
    }

    @Test
    @DisplayName("error: red flag y te tieng Anh -> khong goi AI, huong toi bac si")
    void englishMedicalRedFlagIsGuarded() {
        when(openAi.isConfigured()).thenReturn(true);
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));

        AskQuestionResponse response = service("openai").ask(EMAIL,
                new AskQuestionRequest("SQUAT", "I have chest pain during my set", "s", List.of(), null));

        assertThat(response.provider()).isEqualTo("safety-guard");
        assertThat(response.answer().causes()).hasSize(1);
        assertThat(response.answer().tip()).contains("see a doctor");
        assertThat(response.answer().followUps()).hasSize(1);
    }

    @Test
    @DisplayName("error: moi nhom trieu chung y te deu co huong dan rieng")
    void everyRedFlagGroupHasGuidance() throws Exception {
        Method method = AiSupportService.class.getDeclaredMethod("englishRedFlagGuidance", String.class);
        method.setAccessible(true);
        AiSupportService service = service("auto");

        for (String group : List.of("cardiac", "neuro", "breathing", "joint_injury", "systemic", "other")) {
            assertThat((String) method.invoke(service, group))
                    .as("guidance for " + group)
                    .contains("see a clinician");
        }
        assertThat((String) method.invoke(service, (Object) null)).contains("see a clinician");
    }

    @Test
    @DisplayName("error: hoi hanh dong ngoai chu de khi AI bat -> prompt co chi dan tu choi")
    void offTopicStillRefusedWithAiEnabled() {
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.model()).thenReturn("gpt-4o-mini");
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));

        AskQuestionResponse response = service("openai").ask(EMAIL,
                new AskQuestionRequest("SQUAT", "who won the world cup?", "s", List.of(), null));

        // Câu hỏi ngoài chủ đề trả lời bằng rule -> không gọi AI, không tốn token.
        assertThat(response.provider()).isEqualTo("local-rules");
        assertThat(response.answer().causes()).isEmpty();
    }

    @Test
    @DisplayName("error: API AI loi va demo tat -> nem loi, khong luu lich su")
    void aiFailureIsPropagatedWhenDemoOff() {
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.isDemoFallbackEnabled()).thenReturn(false);
        when(openAi.chat(anyString(), org.mockito.ArgumentMatchers.<List<AiChatProvider.ChatMessage>>any()))
                .thenThrow(new com.calishealth.exception.OpenAiException("AI_RATE_LIMITED", "busy", null));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service("openai").ask(EMAIL,
                        new AskQuestionRequest("SQUAT", "why do my knees cave in?", "s", List.of(), null)))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class)
                .satisfies(ex -> org.assertj.core.api.Assertions.assertThat(
                        ((org.springframework.web.server.ResponseStatusException) ex).getStatusCode().value())
                        .isEqualTo(503));
    }

    @Test
    @DisplayName("escapeJson: xu ly xuong dong, tab, ky tu dieu khien")
    void escapeJsonHandlesControlCharacters() throws Exception {
        Method method = AiSupportService.class.getDeclaredMethod("escapeJson", String.class);
        method.setAccessible(true);
        AiSupportService service = service("auto");

        assertThat((String) method.invoke(service, "a\r\nb\tc\u0001"))
                .isEqualTo("a\\r\\nb\\tc\\u0001");
        assertThat((String) method.invoke(service, (Object) null)).isEmpty();
    }

    @Test
    @DisplayName("renderAnswerJson: cau tu choi (khong co cause) van la JSON hop le")
    void refusalRendersValidJson() throws Exception {
        Method method = AiSupportService.class.getDeclaredMethod("renderAnswerJson", AnswerResponse.class);
        method.setAccessible(true);
        AiSupportService service = service("auto");

        String json = (String) method.invoke(service,
                new AnswerResponse(List.of(), "Sorry, form only.", List.of("How do I warm up?")));

        assertThat(json).startsWith("{\"causes\":[]");
        assertThat(json).contains("\"tip\":\"Sorry, form only.\"");
        assertThat(json).contains("\"How do I warm up?\"");
    }

    @Test
    @DisplayName("renderAnswerJson: escape dung trong tieu de nguyen nhan")
    void answerWithQuotesRendersEscapedJson() throws Exception {
        Method method = AiSupportService.class.getDeclaredMethod("renderAnswerJson", AnswerResponse.class);
        method.setAccessible(true);
        AiSupportService service = service("auto");

        String json = (String) method.invoke(service,
                new AnswerResponse(List.of(new LikelyCause("Say \"hi\"", "line1\nline2")), "tip", List.of()));

        assertThat(json).contains("\"title\":\"Say \\\"hi\\\"\"");
        assertThat(json).contains("line1\\nline2");
    }
}
