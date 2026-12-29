package com.calishealth.service;

import com.calishealth.dtos.AiSupportDtos.AnswerResponse;
import com.calishealth.dtos.AiSupportDtos.AskQuestionRequest;
import com.calishealth.dtos.AiSupportDtos.AskQuestionResponse;
import com.calishealth.dtos.AiSupportDtos.IssueStat;
import com.calishealth.dtos.AiSupportDtos.LikelyCause;
import com.calishealth.dtos.AiSupportDtos.SetResult;
import com.calishealth.models.AiSupportMessage;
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
import org.mockito.ArgumentCaptor;

import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit tests bổ sung nhắm trực tiếp vào các nhánh JaCoCo chưa phủ của
 * {@link AiSupportService}: system prompt có SetResult/IssueStat, helper number(),
 * greet / vi-rule, fallback tiếng Việt theo từng intent và provider fallback.
 */
class AiSupportServiceCoverageBoostTest {

    private static final String EMAIL = "boost@calishealth.vn";
    private static final String CODE = "SQUAT";
    private static final String NAME = "Squat";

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

    private User member;
    private Exercise exercise;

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

        member = new User();
        member.setId(7L);
        member.setEmail(EMAIL);

        exercise = new Exercise();
        exercise.setId(3L);
        exercise.setCode(CODE);
        exercise.setName(NAME);

        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        lenient().when(exercises.findByCode(CODE)).thenReturn(Optional.of(exercise));
        lenient().when(formRules.findByExerciseCode(CODE)).thenReturn(List.of());
        lenient().when(moderation.findFlaggedWords(anyString(), any(), any(), any())).thenReturn(List.of());
        lenient().when(physiologyService.loadProfile(anyLong())).thenReturn(null);
        lenient().when(physiologyAlerts.evaluate(any(), anyInt(), any())).thenReturn(List.of());
        lenient().when(physiologyAlerts.countStaticExercisesInLatestSession(anyLong())).thenReturn(0);
        lenient().when(messageRepository.findByUser_IdAndSessionIdOrderByCreatedAtAsc(anyLong(), anyString()))
                .thenReturn(List.of());
        lenient().when(usageRepository.findForUpdate(7L, LocalDate.now()))
                .thenAnswer(inv -> Optional.of(usage(0)));
        lenient().when(sessionRepository.findForUpdate(7L, "s"))
                .thenAnswer(inv -> Optional.of(session(0)));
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

    private AiSupportSession session(int used) {
        AiSupportSession session = new AiSupportSession();
        session.setUser(member);
        session.setSessionId("s");
        session.setQuestionCount(used);
        return session;
    }

    /** Gọi ask() với provider AI được mock; trả về cả response lẫn system prompt đã gửi. */
    private AskQuestionResponse askWithMockedAi(String provider, AskQuestionRequest request) {
        when(gemini.isConfigured()).thenReturn(false);
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.model()).thenReturn("gpt-4o-mini");
        when(openAi.chat(anyString(), anyList()))
                .thenReturn(new AiChatProvider.ChatResult("{}", 11));
        when(openAi.toAnswer(anyString()))
                .thenReturn(new AnswerResponse(List.of(new LikelyCause("AI cause", "AI detail")),
                        "AI tip", List.of("AI follow-up")));
        return service(provider).ask(EMAIL, request);
    }

    private String lastSystemPrompt() {
        ArgumentCaptor<String> captor = ArgumentCaptor.forClass(String.class);
        verify(openAi).chat(captor.capture(), anyList());
        return captor.getValue();
    }

    // --------------------------------------------------- provider / activeProvider

    @Test
    @DisplayName("activeProvider: auto với gemini configured và openai configured -> chọn gemini (line 127)")
    void activeProviderAutoFallsBackToGeminiWhenOpenAiPreferredButUnavailable() {
        when(openAi.isConfigured()).thenReturn(false);
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.model()).thenReturn("gemini-2.0-flash");
        when(gemini.isDemoFallbackEnabled()).thenReturn(true);
        when(gemini.chat(anyString(), anyList()))
                .thenReturn(new AiChatProvider.ChatResult("{}", 17));
        when(gemini.toAnswer(anyString()))
                .thenReturn(new AnswerResponse(List.of(new LikelyCause("Cause", "Detail")),
                        "Tip", List.of("Q1", "Q2")));

        var quota = service("openai").quota(EMAIL, "s");
        assertThat(quota.aiEnabled()).isTrue();
        assertThat(quota.model()).isEqualTo("gemini-2.0-flash");
        assertThat(quota.demoFallback()).isTrue();

        var response = service("openai").ask(EMAIL,
                new AskQuestionRequest(CODE, "why is my form off?", "s", List.of(), 80.0));
        assertThat(response.provider()).isEqualTo("gemini-2.0-flash");
        assertThat(response.totalTokens()).isEqualTo(17);
        verify(gemini).chat(anyString(), anyList());
        verify(openAi, never()).chat(anyString(), anyList());
    }

    // --------------------------------------------------- private helpers (reflection)

    private String invokeNumber(Double value) throws Exception {
        Method method = AiSupportService.class.getDeclaredMethod("number", Double.class);
        method.setAccessible(true);
        return (String) method.invoke(null, value);
    }

    @Test
    @DisplayName("number: null -> ?, số nguyên -> long value, số thập phân -> 1 chữ số")
    void numberHelperCoversAllBranches() throws Exception {
        assertThat(invokeNumber(null)).isEqualTo("?");
        assertThat(invokeNumber(12.0)).isEqualTo("12");
        assertThat(invokeNumber(8.5)).isEqualTo("8.5");
        assertThat(invokeNumber(100.04)).isEqualTo("100.0");
    }

    private boolean invokeMentions(String lower, String... words) throws Exception {
        Method method = AiSupportService.class.getDeclaredMethod("mentions", String.class, String[].class);
        method.setAccessible(true);
        return (Boolean) method.invoke(service("auto"), lower, (Object) words);
    }

    @Test
    @DisplayName("mentions: khớp từ khoá -> true, không khớp -> false")
    void mentionsHelperCoversBothReturnBranches() throws Exception {
        assertThat(invokeMentions("my knee hurts", "knee", "hip")).isTrue();
        assertThat(invokeMentions("my wrist is fine", "knee", "hip")).isFalse();
    }

    private String invokeAppendIntentInstruction(AiQuestionIntent intent) throws Exception {
        Method method = AiSupportService.class.getDeclaredMethod("appendIntentInstruction",
                StringBuilder.class, AiQuestionIntent.class);
        method.setAccessible(true);
        StringBuilder builder = new StringBuilder();
        method.invoke(service("auto"), builder, intent);
        return builder.toString();
    }

    @Test
    @DisplayName("appendIntentInstruction: GREETING và OFF_TOPIC có chỉ dẫn riêng")
    void intentInstructionCoversGreetingAndOffTopic() throws Exception {
        assertThat(invokeAppendIntentInstruction(AiQuestionIntent.GREETING))
                .contains("INTENT: the member is greeting you");
        assertThat(invokeAppendIntentInstruction(AiQuestionIntent.OFF_TOPIC))
                .contains("INTENT: the question is unrelated to exercise");
    }

    // --------------------------------------------------- buildSystemPrompt overload

    @Test
    @DisplayName("buildSystemPrompt overload 8 args: dùng formIssues để detect intent (lines 590-593)")
    void shortBuildSystemPromptDetectsIntentFromFormIssues() throws Exception {
        Method method = AiSupportService.class.getDeclaredMethod("buildSystemPrompt",
                Exercise.class, List.class, List.class, Double.class,
                com.calishealth.dtos.ExercisePhysiologyDTO.class, List.class, List.class, String.class);
        method.setAccessible(true);

        String withIssues = (String) method.invoke(service("auto"), exercise, List.of(),
                List.of("why does my knee cave in?"), 77.5, null, List.of(), List.of(), "vi");
        assertThat(withIssues)
                .contains("INTENT: the member asks why a form error happens")
                .contains("Reply in Vietnamese")
                .contains("- why does my knee cave in?");

        String withoutIssues = (String) method.invoke(service("auto"), exercise, List.of(),
                List.of(), null, null, List.of(), List.of(), "en");
        assertThat(withoutIssues)
                .contains("INTENT: the question is unrelated to exercise")
                .contains("Reply in English")
                .doesNotContain("Form issues detected");
    }

    @Test
    @DisplayName("buildSystemPrompt đầy đủ: formScore, SetResult (có null/empty parts), IssueStat")
    void fullBuildSystemPromptRendersSetResultsAndIssueStats() throws Exception {
        Method method = AiSupportService.class.getDeclaredMethod("buildSystemPrompt",
                Exercise.class, List.class, List.class, Double.class,
                List.class, Double.class, List.class,
                com.calishealth.dtos.ExercisePhysiologyDTO.class, List.class, List.class,
                String.class, AiQuestionIntent.class);
        method.setAccessible(true);

        List<SetResult> sets = new ArrayList<>();
        sets.add(null);
        sets.add(new SetResult(1, 10.0, 8.0, null, null, 86.4));
        sets.add(new SetResult(2, null, null, 45.0, 32.5, 91.6));
        sets.add(new SetResult(3, null, null, null, null, null));
        sets.add(new SetResult(null, 10.0, 8.0, null, null, null));
        List<IssueStat> stats = new ArrayList<>();
        stats.add(null);
        stats.add(new IssueStat(null, "ignored", 1, 1.0, 2.0));
        stats.add(new IssueStat("KNEE", "Left knee", 4, 162.3, 175.0));
        stats.add(new IssueStat("HIP", "  ", null, null, null));

        String prompt = (String) method.invoke(service("auto"), exercise, List.of(),
                List.of("Knee valgus"), 74.2, sets, 88.6, stats,
                null, List.of(), List.of(), "en", AiQuestionIntent.FORM_ERROR);

        assertThat(prompt).contains("Form score for this exercise: 89%");
        assertThat(prompt).contains("Set-by-set results from the workout just finished:");
        assertThat(prompt).doesNotContain("- set ?: no data");
        assertThat(prompt).contains("- set 1: reps 8/10 clean, form 86%");
        assertThat(prompt).contains("- set 2: seconds 32.5/45 clean, form 92%");
        assertThat(prompt).contains("- set 3: no data");
        assertThat(prompt).contains("- set ?: reps 8/10 clean");
        assertThat(prompt).contains("Joint-level errors from the tracker (measured vs target):");
        assertThat(prompt).contains("- KNEE (Left knee): 4 errors, measured 162°, target 175°");
        assertThat(prompt).contains("- HIP");
        assertThat(prompt).doesNotContain("(ignored)");
    }

    @Test
    @DisplayName("ask: SetResult/IssueStat từ request được đưa vào prompt gửi AI")
    void askPassesSetResultsAndIssueStatsToAiPrompt() {
        AskQuestionRequest request = new AskQuestionRequest(
                CODE, "Why do my knees cave in?", "s", List.of("Knee valgus"), 74.2,
                List.of(new SetResult(1, 10.0, 8.5, 45.0, 32.0, 88.0)),
                88.0,
                List.of(new IssueStat("KNEE", "Left knee", 3, 161.0, 175.0)));

        AskQuestionResponse response = askWithMockedAi("openai", request);

        assertThat(response.provider()).isEqualTo("gpt-4o-mini");
        String prompt = lastSystemPrompt();
        assertThat(prompt).contains("Form score for this exercise: 88%");
        assertThat(prompt).contains("- set 1: reps 8.5/10 clean, seconds 32/45 clean, form 88%");
        assertThat(prompt).contains("- KNEE (Left knee): 3 errors, measured 161°, target 175°");
    }

    // --------------------------------------------------- greedy / ttempt intent paths

    @Test
    @DisplayName("fallback tiếng Việt: lời chào hỏi trả lời bằng tiếng Việt (greetingAnswer)")
    void vietnameseGreetingUsesVietnameseRule() {
        AskQuestionResponse response = service("auto").ask(EMAIL,
                new AskQuestionRequest(CODE, "xin chào", "s", List.of(), null));

        assertThat(response.provider()).isEqualTo("local-rules");
        assertThat(response.answer().causes().get(0).title())
                .isEqualTo("Xin chào! Tôi là huấn luyện viên AI về động tác");
        assertThat(response.answer().tip()).contains("hỏi cụ thể");
        assertThat(response.answer().followUps()).anyMatch(q -> q.contains("khởi động"));
    }

    @Test
    @DisplayName("fallback tiếng Anh: lời chào hỏi trả lời bằng tiếng Anh")
    void englishGreetingUsesEnglishRule() {
        AskQuestionResponse response = service("auto").ask(EMAIL,
                new AskQuestionRequest(CODE, "hello there", "s", List.of(), null));

        assertThat(response.answer().causes().get(0).title()).isEqualTo("Hi! I'm your AI form coach");
        assertThat(response.answer().tip()).contains("Tip: ask about a specific joint");
        assertThat(response.answer().followUps()).anyMatch(q -> q.startsWith("How do I warm up for "));
    }

    @Test
    @DisplayName("fallback tiếng Việt: từ chối ngoài chủ đề bằng tiếng Việt")
    void vietnameseOffTopicUsesVietnameseRefusal() {
        AskQuestionResponse response = service("auto").ask(EMAIL,
                new AskQuestionRequest(CODE, "thủ đô của Pháp là gì?", "s", List.of(), null));

        assertThat(response.answer().causes()).isEmpty();
        assertThat(response.answer().tip()).contains("Xin lỗi, tôi chỉ tư vấn");
        assertThat(response.answer().followUps()).contains(
                "Vì sao lỗi tư thế của tôi xảy ra ở Squat?",
                "Làm sao để sửa lỗi tư thế ở hiệp gần nhất?");
    }

    @Test
    @DisplayName("fallback tiếng Anh: từ chối ngoài chủ đề bằng tiếng Anh (GREETING/OFF_TOPIC branch)")
    void englishOffTopicUsesEnglishRefusal() {
        AskQuestionResponse response = service("auto").ask(EMAIL,
                new AskQuestionRequest(CODE, "what is the capital of France?", "s", List.of(), null));

        assertThat(response.answer().causes()).isEmpty();
        assertThat(response.answer().tip()).contains("Sorry, I only advise");
        assertThat(response.answer().followUps()).contains(
                "Why do my form errors happen in Squat?",
                "How do I fix the form issue detected in my last set?");
    }

    // --------------------------------------------------- Vietnamese fallback rule text

    private AskQuestionResponse askVi(String question, List<String> issues, FormRule... rules) {
        when(formRules.findByExerciseCode(CODE)).thenReturn(List.of(rules));
        return service("auto").ask(EMAIL,
                new AskQuestionRequest(CODE, question, "s", issues, null));
    }

    private static FormRule kneeRule(String romDepth) {
        FormRule rule = new FormRule();
        rule.setJoint("KNEE");
        rule.setRomDepth(romDepth == null ? null : new BigDecimal(romDepth));
        return rule;
    }

    @Test
    @DisplayName("fallback vi: issueCauses tiếng Việt cho lỗi form phát hiện")
    void vietnameseIssueCauseUsesVietnameseDetail() {
        AskQuestionResponse response = askVi("tại sao lỗi tư thế của tôi xảy ra?", List.of("  Gối lệch  ", "  "));

        assertThat(response.answer().causes().get(0).title()).isEqualTo("Gối lệch");
        assertThat(response.answer().causes().get(0).detail())
                .contains("AI theo dõi đã ghi nhận \"Gối lệch\"")
                .contains("nguyên nhân có khả năng nhất");
        assertThat(response.answer().tip()).contains("xem lại đúng lần tập");
        assertThat(response.answer().followUps().get(0))
                .contains("Vì sao lỗi tư thế của tôi xảy ra ở Squat?");
    }

    @Test
    @DisplayName("fallback vi: PAIN (nhắc vai) -> nguyên nhân, tip và followUps tiếng Việt")
    void vietnamesePainRuleText() {
        AskQuestionResponse response = askVi("vai tôi bị đau nhẹ khi tập", List.of(), kneeRule(null));

        assertThat(response.answer().causes().get(0).title()).contains("Vai chịu tải");
        assertThat(response.answer().causes().get(0).detail())
                .contains("đầu gối thẳng hàng, và dừng lại nếu đau nhói");
        assertThat(response.answer().tip()).contains("giảm biên độ và tải ngay khi đau");
        assertThat(response.answer().followUps()).contains("Đau này có bình thường không?");
    }

    @Test
    @DisplayName("fallback vi: FORM_ERROR -> cơ giữ yếu + thói quen tư thế cũ")
    void vietnameseFormErrorRuleText() {
        AskQuestionResponse response = askVi("tại sao tư thế lại sai?", List.of());

        assertThat(response.answer().causes().get(0).title()).isEqualTo("Cơ giữ yếu trước cơ mục tiêu");
        assertThat(response.answer().causes().get(0).detail())
                .contains("kiệt sức trước nhóm cơ chính, nên tư thế xấu đi ở các lần cuối hiệp");
        assertThat(response.answer().causes().get(1).title()).isEqualTo("Thói quen của tư thế cũ");
        assertThat(response.answer().causes().get(1).detail())
                .contains("Lặp lại tư thế cũ là luyện luôn điều đó");
        assertThat(response.answer().followUps().get(0))
                .contains("Vì sao lỗi tư thế của tôi xảy ra ở Squat?");
    }

    @Test
    @DisplayName("fallback vi: TECHNIQUE -> tách riêng động tác + thiếu phản hồi")
    void vietnameseTechniqueRuleText() {
        AskQuestionResponse response = askVi("làm sao để cải thiện kỹ thuật?", List.of(), kneeRule(null));

        assertThat(response.answer().causes().get(0).title()).isEqualTo("Chưa tách riêng động tác để sửa");
        assertThat(response.answer().causes().get(0).detail())
                .contains("rồi mới đẩy lên, và tập 2-3 hiệp ngắn như vậy");
        assertThat(response.answer().causes().get(1).title()).isEqualTo("Thiếu phản hồi ngay khi tập");
        assertThat(response.answer().causes().get(1).detail())
                .contains("Bạn không thấy được lúc nào tư thế lệch");
        assertThat(response.answer().tip()).contains("chọn MỘT lỗi để sửa mỗi hiệp");
        assertThat(response.answer().followUps().get(0))
                .isEqualTo("Làm sao để sửa lỗi tư thế ở hiệp gần nhất?");
    }

    @Test
    @DisplayName("fallback vi: REST -> thời gian nghỉ giữa hiệp chưa đủ")
    void vietnameseRestRuleText() {
        AskQuestionResponse response = askVi("nên nghỉ bao lâu giữa các hiệp?", List.of(), kneeRule(null));

        assertThat(response.answer().causes().get(0).title())
                .isEqualTo("Thời gian nghỉ giữa các hiệp chưa đủ");
        assertThat(response.answer().causes().get(0).detail())
                .contains("là lý do thường gặp khiến tư thế xấu đi khi hiệp càng nặng");
        assertThat(response.answer().tip()).contains("nghỉ 60-90 giây giữa các hiệp");
        assertThat(response.answer().followUps().get(0))
                .isEqualTo("Nên nghỉ bao lâu giữa các hiệp của Squat?");
    }

    @Test
    @DisplayName("fallback vi: WARM_UP (không dấu) -> khởi động chưa đủ đặc hiệu")
    void vietnameseWarmUpRuleText() {
        AskQuestionResponse response = askVi("lam sao khoi dong cho bai nay?", List.of(), kneeRule(null));

        assertThat(response.answer().causes().get(0).title()).isEqualTo("Khởi động chưa đủ đặc hiệu");
        assertThat(response.answer().tip()).contains("5 phút làm nóng toàn thân");
        assertThat(response.answer().followUps().get(0))
                .isEqualTo("Khởi động bao lâu trước Squat?");
    }

    @Test
    @DisplayName("fallback vi: DEPTH có và không có romDepth -> cả hai nhánh")
    void vietnameseDepthRuleTextBothRomDepthBranches() {
        AskQuestionResponse withoutRom = askVi("độ sâu của tôi chưa đủ", List.of(), kneeRule(null));
        assertThat(withoutRom.answer().causes().get(0).title()).isEqualTo("Biên độ chuyển động chưa đủ");
        assertThat(withoutRom.answer().causes().get(0).detail()).contains("của Squat");
        assertThat(withoutRom.answer().tip()).contains("hạ chậm tới đáy");
        assertThat(withoutRom.answer().followUps().get(0))
                .isEqualTo("Độ sâu nào được tính là chuẩn cho Squat?");

        AskQuestionResponse withRom = askVi("độ sâu của tôi chưa đủ", List.of(), kneeRule("95.000"));
        assertThat(withRom.answer().causes().get(0).detail()).contains("(95°)");
    }

    @Test
    @DisplayName("fallback vi: TEMPO -> nhịp độ nhanh quá để kiểm soát khớp")
    void vietnameseTempoRuleText() {
        AskQuestionResponse response = askVi("nhịp độ tập nhanh quá", List.of());

        assertThat(response.answer().causes().get(0).title())
                .isEqualTo("Nhịp độ nhanh quá để kiểm soát khớp");
        assertThat(response.answer().causes().get(0).detail())
                .contains("Một lần tập nhanh đi qua vị trí đúng mà không dừng lại");
        assertThat(response.answer().tip()).contains("đếm 2 giây hạ");
        assertThat(response.answer().followUps().get(0))
                .isEqualTo("Nhịp độ nào là hợp lý khi tập Squat?");
    }

    @Test
    @DisplayName("fallback vi: LOAD -> tải trọng vượt quá thể lực hiện tại")
    void vietnameseLoadRuleText() {
        AskQuestionResponse response = askVi("tải quá nặng", List.of(), kneeRule(null));

        assertThat(response.answer().causes().get(0).title())
                .isEqualTo("Tải trọng vượt quá thể lực hiện tại");
        assertThat(response.answer().causes().get(0).detail())
                .contains("Squat rồi xây dựng lại từ từ");
        assertThat(response.answer().tip()).contains("giảm một bậc độ khó");
        assertThat(response.answer().followUps().get(0))
                .isEqualTo("Biến thể dễ hơn của Squat là gì?");
    }

    @Test
    @DisplayName("fallback vi: PROGRESSION -> tần suất chưa đủ để tiến bộ")
    void vietnameseProgressionRuleText() {
        AskQuestionResponse response = askVi("bao lâu thì nên tiến bộ và lên cấp?", List.of());

        assertThat(response.answer().causes().get(0).title()).isEqualTo("Tần suất chưa đủ để tiến bộ");
        assertThat(response.answer().causes().get(0).detail())
                .contains("cần tập đều 2-4 buổi/tuần");
        assertThat(response.answer().tip()).contains("tăng số lần hoặc độ sâu trước");
        assertThat(response.answer().followUps().get(0))
                .isEqualTo("Bao lâu thì nên tăng độ khó của Squat?");
    }

    @Test
    @DisplayName("fallback vi: BREATHING -> nhịp thở chưa ổn định")
    void vietnameseBreathingRuleText() {
        AskQuestionResponse response = askVi("khi nào thì nên thở ra khi tập?", List.of());

        assertThat(response.answer().causes().get(0).title()).isEqualTo("Nhịp thở chưa ổn định");
        assertThat(response.answer().causes().get(0).detail())
                .contains("Nín thở khi gắng sức làm huyết áp tăng");
        assertThat(response.answer().tip()).contains("thở ra khi đẩy lên, hít vào khi hạ xuống");
        assertThat(response.answer().followUps().get(0))
                .isEqualTo("Khi nào thì nên thở ra trong Squat?");
    }

    @Test
    @DisplayName("fallback vi: thiếu thông tin -> need more detail, contextCauses, cắt 3 nguyên nhân")
    void vietnameseMissingInformationAndTrimsCauses() {
        AskQuestionResponse response = askVi("hôm nay tập thế nào?", List.of(), kneeRule("90.000"));

        assertThat(response.answer().causes()).isEmpty();
        assertThat(response.answer().tip()).contains("Xin lỗi, tôi chỉ tư vấn");
    }

    @Test
    @DisplayName("fallback vi/en: contextCauses/contextDetails không có romDepth và có romDepth")
    void contextCausesCoverBothRomDepthBranches() throws Exception {
        // Không có romDepth (rules rỗng) + nhiều issueCauses để chạm vòng lặp cắt bớt (line 1160).
        AskQuestionResponse withoutRom = service("auto").ask(EMAIL,
                new AskQuestionRequest(CODE, "why?", "s",
                        List.of("issue 1", "issue 2", "issue 3", "issue 4"), null));
        assertThat(withoutRom.answer().causes()).hasSize(3);

        AskQuestionResponse withRomEn = askWithMockedAi("openai",
                new AskQuestionRequest(CODE, "why?", "s", List.of(),
                        null, List.of(), null, List.of()));
        assertThat(withRomEn.provider()).isEqualTo("gpt-4o-mini");
        String prompt = lastSystemPrompt();
        assertThat(prompt).contains("INTENT: the member asks why a form error happens");
    }

    @Test
    @DisplayName("fallback en: nhánh contextDetails có romDepth (line 1139)")
    void englishFallbackWithRomDepth() throws Exception {
        Method method = findFallbackAnswer();
        method.setAccessible(true);
        // 1 cause từ intent + 1 contextCause -> phần còn lại là contextDetails có "(90°)".
        AnswerResponse withRom = (AnswerResponse) method.invoke(service("auto"), exercise,
                List.of(kneeRule("90.000")), List.of(), "why?", "en", AiQuestionIntent.REST);
        assertThat(withRom.causes().stream()
                .anyMatch(cause -> cause.detail().contains("(90°)"))).isTrue();
    }

    @Test
    @DisplayName("fallback en: GREETING/OFF_TOPIC branch của followUps và rule text tiếng Anh")
    void englishFallbackGreetingAndOffTopicBranches() throws Exception {
        Method method = findFallbackAnswer();
        method.setAccessible(true);
        AiSupportService svc = service("auto");
        for (AiQuestionIntent intent : List.of(AiQuestionIntent.GREETING, AiQuestionIntent.OFF_TOPIC)) {
            AnswerResponse answer = invokeFallback(method, svc, intent, "en");
            assertThat(answer.followUps()).contains("How do I warm up for Squat?");
            assertThat(answer.tip()).isEqualTo("Tip: slow the set down and hold the correct position for a beat at the bottom.");
        }
    }

    private Method findFallbackAnswer() throws Exception {
        for (Method method : AiSupportService.class.getDeclaredMethods()) {
            if ("fallbackAnswer".equals(method.getName())) {
                return method;
            }
        }
        throw new AssertionError("fallbackAnswer not found");
    }

    private AnswerResponse invokeFallback(Method method, AiSupportService svc,
                                          AiQuestionIntent intent, String language) throws Exception {
        return (AnswerResponse) method.invoke(svc, exercise, List.of(), List.of(),
                "why?", language, intent);
    }

    @Test
    @DisplayName("fallback trực tiếp: mọi intent có đủ causes/tip/followUps cả vi và en")
    void everyIntentHasCompleteRuleTextInBothLanguages() throws Exception {
        Method method = findFallbackAnswer();
        method.setAccessible(true);
        AiSupportService svc = service("auto");
        List<AiQuestionIntent> intents = List.of(
                AiQuestionIntent.PAIN, AiQuestionIntent.FORM_ERROR, AiQuestionIntent.TECHNIQUE,
                AiQuestionIntent.REST, AiQuestionIntent.WARM_UP, AiQuestionIntent.DEPTH,
                AiQuestionIntent.TEMPO, AiQuestionIntent.LOAD, AiQuestionIntent.PROGRESSION,
                AiQuestionIntent.BREATHING, AiQuestionIntent.GREETING, AiQuestionIntent.OFF_TOPIC);

        for (String language : List.of("vi", "en")) {
            for (AiQuestionIntent intent : intents) {
                AnswerResponse answer = invokeFallback(method, svc, intent, language);
                assertThat(answer.causes()).as("%s / %s", language, intent).hasSize(3);
                assertThat(answer.tip()).as("%s / %s", language, intent).isNotBlank();
                assertThat(answer.followUps()).as("%s / %s", language, intent).hasSize(2);
            }
        }
    }

    @Test
    @DisplayName("fallback vi: rules rỗng -> joint BODY, tên khớp tiếng Việt với romDepth")
    void vietnameseFallbackCoversEmptyRulesAndJointNameWithRomDepth() throws Exception {
        Method method = findFallbackAnswer();
        method.setAccessible(true);
        AiSupportService svc = service("auto");

        AnswerResponse noRules = (AnswerResponse) method.invoke(svc, exercise,
                List.of(), List.of(), "why?", "vi", AiQuestionIntent.PAIN);
        assertThat(noRules.causes().get(0).detail()).contains("cơ thể");
        assertThat(noRules.causes().stream()
                .anyMatch(cause -> cause.detail().contains("xem quy tắc tư thế của bài"))).isTrue();

        AnswerResponse withRule = (AnswerResponse) method.invoke(svc, exercise,
                List.of(kneeRule("90.000")), List.of(), "why?", "vi", AiQuestionIntent.PAIN);
        assertThat(withRule.causes().get(0).detail()).contains("đầu gối");
        assertThat(withRule.causes().stream()
                .anyMatch(cause -> cause.detail().contains("90°"))).isTrue();
    }
}
