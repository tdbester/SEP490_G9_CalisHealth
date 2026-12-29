package com.calishealth.service;

import com.calishealth.dtos.AiSupportDtos.AskQuestionRequest;
import com.calishealth.dtos.AiSupportDtos.QuotaResponse;
import com.calishealth.dtos.ExercisePhysiologyDTO;
import com.calishealth.dtos.PhysiologyAlertDTO;
import com.calishealth.exception.OpenAiException;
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
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * KiÃ¡Â»Æ’m tra luÃ¡Â»â€œng AI Support: quota, gÃ¡Â»Âi API thÃ¡ÂºÂ­t vÃƒÂ  xÃ¡Â»Â­ lÃƒÂ½ lÃ¡Â»â€”i.
 */
class AiSupportServiceTest {

    private final AiSupportUsageRepository usageRepository = mock(AiSupportUsageRepository.class);
    private final AiSupportMessageRepository messageRepository = mock(AiSupportMessageRepository.class);
    private final AiSupportSessionRepository sessionRepository = mock(AiSupportSessionRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final ExerciseRepository exercises = mock(ExerciseRepository.class);
    private final FormRuleRepository formRules = mock(FormRuleRepository.class);
    private final ContentModerationService moderation = mock(ContentModerationService.class);
    private final OpenAiChatService openAi = mock(OpenAiChatService.class);
    private final GeminiChatService gemini = mock(GeminiChatService.class);
    private final ExercisePhysiologyService physiologyService = mock(ExercisePhysiologyService.class);
    private final PhysiologyAlertService physiologyAlerts = mock(PhysiologyAlertService.class);
    private final ExerciseSafetyService safetyService = new ExerciseSafetyService();

    private final AiSupportService service = new AiSupportService(
            usageRepository, messageRepository, sessionRepository,
            users, exercises, formRules, openAi, gemini, moderation,
            physiologyService, physiologyAlerts, safetyService, "openai", false);

    private User member;
    private Exercise exercise;

    @BeforeEach
    void setUp() {
        member = new User();
        member.setId(7L);
        member.setEmail("member@example.com");

        exercise = new Exercise();
        exercise.setId(3L);
        exercise.setCode("SQUAT");
        exercise.setName("Squat");

        when(users.findByEmail("member@example.com")).thenReturn(Optional.of(member));
        when(exercises.findByCode("SQUAT")).thenReturn(Optional.of(exercise));
        when(formRules.findByExerciseCode("SQUAT")).thenReturn(List.of());
        when(moderation.findFlaggedWords(anyString(), any(), any(), any())).thenReturn(List.of());
        when(physiologyService.loadProfile(anyLong())).thenReturn(null);
        when(physiologyAlerts.evaluate(any(), anyInt(), any())).thenReturn(List.of());
        when(messageRepository.findByUser_IdAndSessionIdOrderByCreatedAtAsc(anyLong(), anyString()))
                .thenReturn(List.of());
    }

    /** TÃ¡ÂºÂ¡o bÃ¡ÂºÂ£n ghi quota hÃƒÂ´m nay vÃ¡Â»â€ºi sÃ¡Â»â€˜ cÃƒÂ¢u Ã„â€˜ÃƒÂ£ dÃƒÂ¹ng cho trÃ†Â°Ã¡Â»â€ºc. */
    private AiSupportUsage usage(int used) {
        AiSupportUsage usage = new AiSupportUsage();
        usage.setUser(member);
        usage.setUsageDate(LocalDate.now());
        usage.setQuestionCount(used);
        usage.setTotalTokens(0);
        return usage;
    }

    /** TÃ¡ÂºÂ¡o bÃ¡ÂºÂ£n ghi phiÃƒÂªn chat. */
    private AiSupportSession session(int used) {
        AiSupportSession session = new AiSupportSession();
        session.setUser(member);
        session.setSessionId("session-1");
        session.setQuestionCount(used);
        return session;
    }

    @Test
    void quotaReportsAiEnabledWhenApiKeyConfigured() {
        when(usageRepository.findByUser_IdAndUsageDate(7L, LocalDate.now()))
                .thenReturn(Optional.of(usage(2)));
        when(sessionRepository.countQuestions(7L, "session-1")).thenReturn(1);
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.model()).thenReturn("gpt-4o-mini");

        QuotaResponse response = service.quota("member@example.com", "session-1");

        assertEquals(2, response.questionCount());
        assertEquals(13, response.remaining());
        assertEquals(1, response.sessionUsed());
        assertTrue(response.aiEnabled());
        assertEquals("gpt-4o-mini", response.model());
    }

    @Test
    void quotaReportsAiDisabledWhenApiKeyMissing() {
        when(usageRepository.findByUser_IdAndUsageDate(7L, LocalDate.now()))
                .thenReturn(Optional.empty());
        when(sessionRepository.countQuestions(7L, "session-1")).thenReturn(0);
        when(openAi.isConfigured()).thenReturn(false);

        QuotaResponse response = service.quota("member@example.com", "session-1");

        assertFalse(response.aiEnabled());
        assertEquals(0, response.remaining() > 0 ? 0 : 1);
        assertEquals(AiSupportUsage.DAILY_QUESTION_LIMIT, response.remaining());
    }

    @Test
    void asksRealAiAndStoresAnswerAndTokens() {
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.model()).thenReturn("gpt-4o-mini");
        when(openAi.chat(anyString(), anyList())).thenReturn(new AiChatProvider.ChatResult("""
                {"causes":[{"title":"Core fatigue","detail":"Hips drop."}],
                 "tip":"Slow the set down.","followUps":["How do I warm up?"]}
                """, 120));
        when(openAi.toAnswer(anyString())).thenReturn(new com.calishealth.dtos.AiSupportDtos.AnswerResponse(
                List.of(new com.calishealth.dtos.AiSupportDtos.LikelyCause("Core fatigue", "Hips drop.")),
                "Slow the set down.",
                List.of("How do I warm up?")));

        var response = service.ask("member@example.com", new AskQuestionRequest(
                "SQUAT", "Why do my hips drop?", "session-1", List.of("Hips drop"), 72.0));

        assertEquals("gpt-4o-mini", response.provider());
        assertEquals(120, response.totalTokens());
        assertEquals(1, response.questionCount());
        assertEquals(1, response.sessionIndex());
        assertEquals("Core fatigue", response.answer().causes().get(0).title());

        verify(messageRepository).save(any(AiSupportMessage.class));
        verify(usageRepository).save(any(AiSupportUsage.class));
    }

    @Test
    void sendsConversationHistoryToAiWithinSameSession() {
        AiSupportMessage previous = new AiSupportMessage();
        previous.setUser(member);
        previous.setExercise(exercise);
        previous.setSessionId("session-1");
        previous.setQuestion("Why do my knees cave in?");
        previous.setAnswer("{\"causes\":[{\"title\":\"Knee valgus\",\"detail\":\"Feet pull inward.\"}],"
                + "\"tip\":\"Push the floor away.\",\"followUps\":[]}");

        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));
        when(messageRepository.findByUser_IdAndSessionIdOrderByCreatedAtAsc(7L, "session-1"))
                .thenReturn(List.of(previous));
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.model()).thenReturn("gpt-4o-mini");
        when(openAi.chat(anyString(), anyList()))
                .thenReturn(new AiChatProvider.ChatResult("{}", 10));
        when(openAi.toAnswer(anyString())).thenReturn(new com.calishealth.dtos.AiSupportDtos.AnswerResponse(
                List.of(), "", List.of()));

        service.ask("member@example.com", new AskQuestionRequest(
                "SQUAT", "Why do my knees cave in on squats?", "session-1", List.of(), 70.0));
        var captor = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(openAi).chat(anyString(), captor.capture());
        List<?> sent = captor.getValue();
        // 1 lÃ†Â°Ã¡Â»Â£t cÃ…Â© -> 2 message (hÃ¡Â»Âi + Ã„â€˜ÃƒÂ¡p) + 1 cÃƒÂ¢u hÃ¡Â»Âi mÃ¡Â»â€ºi.
        assertEquals(3, sent.size());
    }

    @Test
    void propagatesAiFailureInsteadOfReturningFakeAnswer() {
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.isDemoFallbackEnabled()).thenReturn(false);
        when(openAi.chat(anyString(), anyList()))
                .thenThrow(new OpenAiException("AI_RATE_LIMITED", "AI Support is busy right now.", null));

        assertThrows(ResponseStatusException.class, () -> service.ask("member@example.com",
                new AskQuestionRequest("SQUAT", "Why?", "session-1", List.of(), null)));

        // KhÃƒÂ´ng lÃ†Â°u lÃ¡Â»â€¹ch sÃ¡Â»Â­ khi AI lÃ¡Â»â€”i -> khÃƒÂ´ng mÃ¡ÂºÂ¥t lÃ†Â°Ã¡Â»Â£t Ã„â€˜ÃƒÂ£ hÃ¡Â»Âi.
        verify(messageRepository, never()).save(any(AiSupportMessage.class));
    }

    @Test
    void servesFlaggedDemoAnswerWhenApiFailsAndDemoIsOn() {
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.isDemoFallbackEnabled()).thenReturn(true);
        when(openAi.chat(anyString(), anyList()))
                .thenThrow(new OpenAiException("AI_OUT_OF_CREDITS", "Out of credits.", null));

        var response = service.ask("member@example.com",
                new AskQuestionRequest("SQUAT", "Why?", "session-1", List.of(), null,
                        List.of(), null, List.of(), Boolean.TRUE));

        assertEquals("local-rules", response.provider());
        assertEquals("AI_OUT_OF_CREDITS", response.notice());
        assertEquals(0, response.totalTokens());
        assertEquals(3, response.answer().causes().size());
        // LÃ†Â°Ã¡Â»Â£t vÃ¡ÂºÂ«n Ã„â€˜Ã†Â°Ã¡Â»Â£c tÃƒÂ­nh.
        assertEquals(1, response.questionCount());
    }

    @Test
    void flagsDemoAnswerWhenApiKeyIsMissing() {
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));
        when(openAi.isConfigured()).thenReturn(false);

        var response = service.ask("member@example.com",
                new AskQuestionRequest("SQUAT", "Why?", "session-1", List.of(), null));

        assertEquals("local-rules", response.provider());
        assertEquals("AI_NOT_CONFIGURED", response.notice());
        assertEquals(3, response.answer().causes().size());
    }

    @Test
    void demoAnswerFollowsTheQuestionInsteadOfBeingStatic() {
        when(openAi.isConfigured()).thenReturn(false);
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));

        var warmUp = service.ask("member@example.com",
                new AskQuestionRequest("SQUAT", "How do I warm up for squat?", "session-1", List.of(), null));
        var depth = service.ask("member@example.com",
                new AskQuestionRequest("SQUAT", "Why is my depth too low?", "session-1", List.of(), null));

        assertEquals("local-rules", warmUp.provider());
        assertEquals("local-rules", depth.provider());
        assertNotEquals(
                warmUp.answer().causes().get(0).title(),
                depth.answer().causes().get(0).title(),
                "CÃƒÂ¢u hÃ¡Â»Âi khÃƒÂ¡c nhau phÃ¡ÂºÂ£i cho nguyÃƒÂªn nhÃƒÂ¢n khÃƒÂ¡c nhau");
        assertTrue(warmUp.answer().causes().stream()
                .anyMatch(cause -> cause.title().toLowerCase().contains("warm-up")));
        assertTrue(depth.answer().causes().stream()
                .anyMatch(cause -> cause.title().toLowerCase().contains("range of motion")));
    }

    @Test
    void demoAnswerLeadsWithTheDetectedFormIssue() {
        when(openAi.isConfigured()).thenReturn(false);
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));

        var response = service.ask("member@example.com",
                new AskQuestionRequest("SQUAT", "What happened?", "session-1",
                        List.of("Knee valgus detected"), null));

        assertEquals("Knee valgus detected", response.answer().causes().get(0).title());
    }

    @Test
    void rejectsQuestionBeyondDailyQuota() {
        when(usageRepository.findForUpdate(7L, LocalDate.now()))
                .thenReturn(Optional.of(usage(AiSupportUsage.DAILY_QUESTION_LIMIT)));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.ask("member@example.com",
                        new AskQuestionRequest("SQUAT", "Why?", "session-1", List.of(), null)));

        assertEquals(429, exception.getStatusCode().value());
    }

    @Test
    void rejectsQuestionBeyondSessionLimit() {
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1"))
                .thenReturn(Optional.of(session(AiSupportUsage.SESSION_QUESTION_LIMIT)));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.ask("member@example.com",
                        new AskQuestionRequest("SQUAT", "Why?", "session-1", List.of(), null)));

        assertEquals(429, exception.getStatusCode().value());
    }

    @Test
    void rejectsQuestionWithFlaggedWords() {
        when(moderation.findFlaggedWords(anyString(), any(), any(), any()))
                .thenReturn(List.of("badword"));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.ask("member@example.com",
                        new AskQuestionRequest("SQUAT", "badword", "session-1", List.of(), null)));

        assertEquals(400, exception.getStatusCode().value());
    }

    @Test
    void autoProviderPrefersGeminiWhenBothAreConfigured() {
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.model()).thenReturn("gpt-4o-mini");
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.model()).thenReturn("gemini-3.5-flash");
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));
        when(gemini.chat(anyString(), anyList())).thenReturn(new AiChatProvider.ChatResult("{}", 30));
        when(gemini.toAnswer(anyString())).thenReturn(new com.calishealth.dtos.AiSupportDtos.AnswerResponse(
                List.of(new com.calishealth.dtos.AiSupportDtos.LikelyCause("Knee valgus", "Knees cave in.")),
                "Slow down.",
                List.of()));

        AiSupportService autoService = new AiSupportService(
                usageRepository, messageRepository, sessionRepository,
                users, exercises, formRules, openAi, gemini, moderation,
                physiologyService, physiologyAlerts, safetyService, "auto", false);

        var response = autoService.ask("member@example.com",
                new AskQuestionRequest("SQUAT", "Why do my knees cave in?", "session-1", List.of(), 70.0));

        assertEquals("gemini-3.5-flash", response.provider());
        assertEquals(30, response.totalTokens());
        // OpenAI khÃ´ng Ä‘Æ°á»£c gá»i khi Ä‘Ã£ chá»n Gemini.
        verify(openAi, never()).chat(anyString(), anyList());
    }

    @Test
    void autoProviderFallsBackToOpenAiWhenGeminiHasNoKey() {
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.model()).thenReturn("gpt-4o-mini");
        when(gemini.isConfigured()).thenReturn(false);
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));
        when(openAi.chat(anyString(), anyList())).thenReturn(new AiChatProvider.ChatResult("{}", 55));
        when(openAi.toAnswer(anyString())).thenReturn(new com.calishealth.dtos.AiSupportDtos.AnswerResponse(
                List.of(new com.calishealth.dtos.AiSupportDtos.LikelyCause("Depth", "Too shallow.")),
                "Go deeper.",
                List.of()));

        AiSupportService autoService = new AiSupportService(
                usageRepository, messageRepository, sessionRepository,
                users, exercises, formRules, openAi, gemini, moderation,
                physiologyService, physiologyAlerts, safetyService, "auto", false);

        var response = autoService.ask("member@example.com",
                new AskQuestionRequest("SQUAT", "Why is my depth low?", "session-1", List.of(), 70.0));

        assertEquals("gpt-4o-mini", response.provider());
        assertEquals(55, response.totalTokens());
    }

    @Test
    void quotaReportsGeminiModelWhenGeminiIsTheActiveProvider() {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.model()).thenReturn("gemini-3.5-flash");
        when(usageRepository.findByUser_IdAndUsageDate(7L, LocalDate.now()))
                .thenReturn(Optional.of(usage(1)));
        when(sessionRepository.countQuestions(7L, "session-1")).thenReturn(1);

        AiSupportService autoService = new AiSupportService(
                usageRepository, messageRepository, sessionRepository,
                users, exercises, formRules, openAi, gemini, moderation,
                physiologyService, physiologyAlerts, safetyService, "auto", false);

        QuotaResponse response = autoService.quota("member@example.com", "session-1");

        assertTrue(response.aiEnabled());
        assertEquals("gemini-3.5-flash", response.model());
    }

    /** Há»“ sÆ¡ sinh lÃ½ máº«u cá»§a má»™t bÃ i co tÄ©nh (plank). */
    private ExercisePhysiologyDTO plankProfile() {
        return new ExercisePhysiologyDTO(
                "ISOMETRIC", 4, 3, 60, 75, "RAISES", "HIGH", "NONE", 3, "SPINE",
                "Thá»Ÿ Ä‘á»u, khÃ´ng nÃ­n thá»Ÿ quÃ¡ 5 giÃ¢y",
                List.of("hypertension"),
                "BÃ i co tÄ©nh lÃ m ngháº½n máº¡ch mÃ¡u ngoáº¡i vi nÃªn huyáº¿t Ã¡p tÄƒng.",    null,    null);
    }

    @Test
    void blocksMedicalRedFlagQuestionWithoutCallingAi() {
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.model()).thenReturn("gpt-4o-mini");

        String question = "Tôi bị đau ngực khi tập squat, tôi có bị gì không?";
        var response = service.ask("member@example.com", new AskQuestionRequest(
                "SQUAT", question,
                "session-1", List.of(), 70.0));

        // KhÃ´ng gá»i AI, khÃ´ng dÃ¹ng token, tráº£ lá»i hÆ°á»›ng tá»›i bÃ¡c sÄ©.
        verify(openAi, never()).chat(anyString(), anyList());
        assertEquals("safety-guard", response.provider());
        assertEquals("MEDICAL_RED_FLAG", response.notice());
        assertEquals(0, response.totalTokens());
        assertTrue(response.answer().tip().toLowerCase(Locale.ROOT).contains("bác sĩ"));
        assertEquals(1, response.answer().causes().size());
    }

    @Test
    void groundsAnswerWithPhysiologyProfileAndAlertRules() {
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.model()).thenReturn("gpt-4o-mini");
        when(physiologyService.loadProfile(3L)).thenReturn(plankProfile());
        when(physiologyAlerts.countStaticExercisesInLatestSession(7L)).thenReturn(0);
        when(physiologyAlerts.evaluate(any(), anyInt(), any())).thenReturn(List.of(new PhysiologyAlertDTO(
                "R1_STATIC_ACCUMULATION",
                "TÃ­ch lÅ©y bÃ i giá»¯ tÄ©nh trong má»™t buá»•i",
                "DANGER",
                "CÆ¡ co tÄ©nh lÃ m ngháº½n máº¡ch mÃ¡u ngoáº¡i vi nÃªn huyáº¿t Ã¡p tÄƒng rÃµ rá»‡t.")));
        when(openAi.chat(anyString(), anyList())).thenReturn(new AiChatProvider.ChatResult("{}", 42));
        when(openAi.toAnswer(anyString())).thenReturn(new com.calishealth.dtos.AiSupportDtos.AnswerResponse(
                List.of(new com.calishealth.dtos.AiSupportDtos.LikelyCause("Core fatigue", "Hips drop.")),
                "Slow down.",
                List.of()));

        var response = service.ask("member@example.com", new AskQuestionRequest(
                "SQUAT", "Táº¡i sao tÃ´i khÃ´ng giá»¯ Ä‘Æ°á»£c plank lÃ¢u?", "session-1", List.of(), 70.0));

        var captor = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(openAi).chat(captor.capture(), anyList());
        String prompt = captor.getValue();
        assertTrue(prompt.contains("contraction type: ISOMETRIC"), prompt);
        assertTrue(prompt.contains("breath-holding (Valsalva) risk: HIGH"), prompt);
        assertTrue(prompt.contains("R1_STATIC_ACCUMULATION"), prompt);
        // Cáº£nh bÃ¡o sinh lÃ½ Ä‘Æ°á»£c tráº£ vá» cho frontend hiá»ƒn thá»‹.
        assertEquals(1, response.alerts().size());
        assertEquals("DANGER", response.alerts().get(0).severity());
    }

    @Test
    void warnsWhenMemberMentionsAContraindicatedCondition() {
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));
        when(openAi.isConfigured()).thenReturn(true);
        when(openAi.model()).thenReturn("gpt-4o-mini");
        when(physiologyService.loadProfile(3L)).thenReturn(plankProfile());
        when(openAi.chat(anyString(), anyList())).thenReturn(new AiChatProvider.ChatResult("{}", 42));
        when(openAi.toAnswer(anyString())).thenReturn(new com.calishealth.dtos.AiSupportDtos.AnswerResponse(
                List.of(), "", List.of()));

        service.ask("member@example.com", new AskQuestionRequest(
                "SQUAT", "Tôi bị cao huyết áp, tôi có nên tập plank không?",
                "session-1", List.of(), 70.0));

        var captor = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(openAi).chat(captor.capture(), anyList());
        String prompt = captor.getValue();
        assertTrue(prompt.contains("contraindication"), prompt);
        assertTrue(prompt.contains("cao huyết áp"), prompt);
    }

    @Test
    void offlineFreeFormQuestionIsRejectedWithoutConsumingQuota() {
        when(users.findByEmail("member@example.com")).thenReturn(Optional.of(member));
        when(exercises.findByCode("SQUAT")).thenReturn(Optional.of(exercise));
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));

        AiSupportService strictService = new AiSupportService(
                usageRepository, messageRepository, sessionRepository,
                users, exercises, formRules, openAi, gemini, moderation,
                physiologyService, physiologyAlerts, safetyService, "openai", true);

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> strictService.ask("member@example.com",
                        new AskQuestionRequest("SQUAT", "Why is my depth too low?", "session-1", List.of(), null)));
        assertEquals(503, exception.getStatusCode().value());
        assertTrue(exception.getReason().contains("AI_COACH_OFFLINE"));
        verify(messageRepository, never()).save(any(AiSupportMessage.class));
    }

    @Test
    void offlinePresetQuestionStillGetsRuleAnswer() {
        when(users.findByEmail("member@example.com")).thenReturn(Optional.of(member));
        when(exercises.findByCode("SQUAT")).thenReturn(Optional.of(exercise));
        when(usageRepository.findForUpdate(7L, LocalDate.now())).thenReturn(Optional.of(usage(0)));
        when(sessionRepository.findForUpdate(7L, "session-1")).thenReturn(Optional.of(session(0)));

        var response = service.ask("member@example.com",
                new AskQuestionRequest("SQUAT", "How do I warm up?", "session-1", List.of(), null,
                        List.of(), null, List.of(), Boolean.TRUE));
        assertEquals("local-rules", response.provider());
        assertEquals("AI_NOT_CONFIGURED", response.notice());
    }
}
