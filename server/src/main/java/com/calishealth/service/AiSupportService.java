package com.calishealth.service;

import com.calishealth.dtos.AiSupportDtos;
import com.calishealth.dtos.AiSupportDtos.AnswerResponse;
import com.calishealth.dtos.AiSupportDtos.AskQuestionRequest;
import com.calishealth.dtos.AiSupportDtos.AskQuestionResponse;
import com.calishealth.dtos.AiSupportDtos.LikelyCause;
import com.calishealth.dtos.AiSupportDtos.IssueStat;
import com.calishealth.dtos.AiSupportDtos.QuotaResponse;
import com.calishealth.dtos.AiSupportDtos.SetResult;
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
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * AI Support — member hỏi AI về lỗi form sau buổi tập.
 *
 * Quota: mỗi member tối đa {@link AiSupportUsage#DAILY_QUESTION_LIMIT} câu/ngày
 * (reset 00:00 theo giờ server) và tối đa {@link AiSupportUsage#SESSION_QUESTION_LIMIT}
 * câu trong một phiên chat mở.
 *
 * Câu trả lời được bám theo ngữ cảnh thật của bài vừa tập: tên bài, ngưỡng
 * form rules, accuracy và danh sách lỗi form AI đã phát hiện.
 */
@Service
@Slf4j
public class AiSupportService {

    /**
     * Số lượt hỏi/đáp cũ (trong cùng phiên chat) được gửi lại cho AI.
     *
     * AI nhớ được ngữ cảnh cuộc trò chuyện mà vẫn giữ prompt gọn và rẻ.
     */
    private static final int HISTORY_TURNS = 4;

    private final AiSupportUsageRepository usageRepository;
    private final AiSupportMessageRepository messageRepository;
    private final AiSupportSessionRepository sessionRepository;
    private final UserRepository users;
    private final ExerciseRepository exercises;
    private final FormRuleRepository formRules;
    private final OpenAiChatService openAi;
    private final GeminiChatService gemini;
    private final ContentModerationService moderation;
    /** Đọc hồ sơ sinh lý (V76) của bài tập để ground câu trả lời AI. */
    private final ExercisePhysiologyService physiologyService;
    /** Chọn luật cảnh báo sinh lý khớp với bài tập (V76). */
    private final PhysiologyAlertService physiologyAlerts;
    /** Chặn red flag y tế và đối chiếu chống chỉ định của bài. */
    private final ExerciseSafetyService safetyService;
    /**
     * Provider AI đang dùng: "gemini", "openai" hoặc null (không có API nào).
     *
     * Ưu tiên Gemini vì free tier không cần nạp credit; đổi sang OpenAI
     * bằng cách đặt AI_PROVIDER=openai trong .env.
     */
    private final String aiProvider;
    /**
     * Bật chặn triệt để câu tự nhập khi AI thật không khả dụng (mặc định TRUE trong production).
     * Test kế thừa của bộ luật nội bộ có thể tắt cờ này để kiểm thử trực tiếp engine luật.
     */
    private final boolean strictOfflineGating;

    @Autowired
    public AiSupportService(
            AiSupportUsageRepository usageRepository,
            AiSupportMessageRepository messageRepository,
            AiSupportSessionRepository sessionRepository,
            UserRepository users,
            ExerciseRepository exercises,
            FormRuleRepository formRules,
            OpenAiChatService openAi,
            GeminiChatService gemini,
            ContentModerationService moderation,
            ExercisePhysiologyService physiologyService,
            PhysiologyAlertService physiologyAlerts,
            ExerciseSafetyService safetyService,
            @Value("${app.ai.provider:auto}") String aiProvider) {
        this(usageRepository, messageRepository, sessionRepository, users, exercises, formRules,
                openAi, gemini, moderation, physiologyService, physiologyAlerts, safetyService,
                aiProvider, true);
    }

    public AiSupportService(
            AiSupportUsageRepository usageRepository,
            AiSupportMessageRepository messageRepository,
            AiSupportSessionRepository sessionRepository,
            UserRepository users,
            ExerciseRepository exercises,
            FormRuleRepository formRules,
            OpenAiChatService openAi,
            GeminiChatService gemini,
            ContentModerationService moderation,
            ExercisePhysiologyService physiologyService,
            PhysiologyAlertService physiologyAlerts,
            ExerciseSafetyService safetyService,
            String aiProvider,
            boolean strictOfflineGating) {
        this.usageRepository = usageRepository;
        this.messageRepository = messageRepository;
        this.sessionRepository = sessionRepository;
        this.users = users;
        this.exercises = exercises;
        this.formRules = formRules;
        this.openAi = openAi;
        this.gemini = gemini;
        this.moderation = moderation;
        this.physiologyService = physiologyService;
        this.physiologyAlerts = physiologyAlerts;
        this.safetyService = safetyService;
        this.aiProvider = aiProvider == null ? "" : aiProvider.trim().toLowerCase(Locale.ROOT);
        this.strictOfflineGating = strictOfflineGating;
    }

    /**
     * Provider sẽ dùng cho lượt hỏi tiếp theo.
     *
     * "auto" -> ưu tiên Gemini (free tier), fallback sang OpenAI nếu Gemini
     * chưa có key. Trả null khi không provider nào sẵn sàng.
     */
    private AiChatProvider activeProvider() {
        List<AiChatProvider> providers = configuredProviders();
        return providers.isEmpty() ? null : providers.get(0);
    }

    /** Danh sách provider thật đã cấu hình, theo thứ tự ưu tiên. */
    private List<AiChatProvider> configuredProviders() {
        boolean preferOpenAi = "openai".equals(aiProvider);
        List<AiChatProvider> providers = new ArrayList<>();
        if (!preferOpenAi && gemini.isConfigured()) {
            providers.add(gemini);
        }
        if (preferOpenAi && openAi.isConfigured()) {
            providers.add(openAi);
        }
        if (gemini.isConfigured() && !providers.contains(gemini)) {
            providers.add(gemini);
        }
        if (openAi.isConfigured() && !providers.contains(openAi)) {
            providers.add(openAi);
        }
        return providers;
    }

    // ---------------------------------------------------------------- quota

    /** Trạng thái quota hôm nay của member (để mở popup mà không cần hỏi trước). */
    @Transactional(readOnly = true)
    public QuotaResponse quota(String email, String sessionId) {
        User user = users.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "The signed-in user no longer exists"));
        int used = usageRepository.findByUser_IdAndUsageDate(user.getId(), LocalDate.now())
                .map(AiSupportUsage::getQuestionCount)
                .orElse(0);
        AiChatProvider provider = activeProvider();
        String modelName = provider == null ? null : provider.model();
        return new QuotaResponse(
                used,
                AiSupportUsage.DAILY_QUESTION_LIMIT,
                Math.max(0, AiSupportUsage.DAILY_QUESTION_LIMIT - used),
                AiSupportUsage.SESSION_QUESTION_LIMIT,
                countSessionQuestions(user.getId(), sessionId),
                modelName != null,
                modelName,
                provider == null ? openAi.isDemoFallbackEnabled() : provider.isDemoFallbackEnabled());
    }

    // ------------------------------------------------------------------ ask

    /**
     * Lịch sử hỏi của member hôm nay (mới nhất trước).
     *
     * Cho phép member mở lại popup sau khi đóng và vẫn thấy hội thoại hôm nay.
     */
    @Transactional(readOnly = true)
    public List<AiSupportDtos.HistoryItem> history(String email) {
        User user = users.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "The signed-in user no longer exists"));
        LocalDateTime from = LocalDate.now().atStartOfDay();
        return messageRepository
                .findByUser_IdAndCreatedAtGreaterThanEqualOrderByCreatedAtDesc(user.getId(), from)
                .stream()
                .map(item -> new AiSupportDtos.HistoryItem(
                        item.getExercise() != null ? item.getExercise().getName() : null,
                        item.getQuestion(),
                        item.getAnswer(),
                        item.getSessionId(),
                        item.getCreatedAt()))
                .toList();
    }

    /**
     * Lịch sử hỏi của một phiên chat cụ thể (cũ nhất trước).
     *
     * Dùng để khôi phục hội thoại khi member đóng popup rồi mở lại.
     */
    @Transactional(readOnly = true)
    public List<AiSupportDtos.HistoryItem> sessionHistory(String email, String sessionId) {
        User user = users.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "The signed-in user no longer exists"));
        if (sessionId == null || sessionId.isBlank()) {
            return List.of();
        }
        return messageRepository
                .findByUser_IdAndSessionIdOrderByCreatedAtAsc(user.getId(), sessionId)
                .stream()
                .map(item -> new AiSupportDtos.HistoryItem(
                        item.getExercise() != null ? item.getExercise().getName() : null,
                        item.getQuestion(),
                        item.getAnswer(),
                        item.getSessionId(),
                        item.getCreatedAt()))
                .toList();
    }

    /**
     * Cảnh báo sinh lý (V76) của một bài tập.
     *
     * <p>Member xem được cảnh báo mà không cần mở popup hỏi AI — ví dụ ở màn
     * chi tiết bài tập trước khi bắt đầu buổi tập.
     *
     * @param exerciseCode mã bài tập
     * @return danh sách luật cảnh báo khớp (rỗng nếu bài không có hồ sơ sinh lý)
     */
    @Transactional(readOnly = true)
    public List<PhysiologyAlertDTO> alertsFor(String exerciseCode) {
        return alertsFor(exerciseCode, null);
    }

    /**
     * Cảnh báo sinh lý của bài tập, có tính ngữ cảnh buổi tập của member.
     *
     * @param exerciseCode mã bài tập
     * @param userId       id member (null nếu chưa đăng nhập)
     * @return danh sách luật cảnh báo khớp (rỗng nếu bài không có hồ sơ sinh lý)
     */
    @Transactional(readOnly = true)
    public List<PhysiologyAlertDTO> alertsFor(String exerciseCode, Long userId) {
        Exercise exercise = exercises.findByCode(exerciseCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exercise not found"));
        int staticCount = physiologyAlerts.countStaticExercisesInLatestSession(userId);
        return physiologyAlerts.evaluate(physiologyService.loadProfile(exercise.getId()), staticCount, userId);
    }

    /**
     * Member đặt câu hỏi — trả về câu trả lời có cấu trúc.
     *
     * @param email  email member đang đăng nhập
     * @param request câu hỏi + bài tập liên quan
     */
    @Transactional
    public AskQuestionResponse ask(String email, AskQuestionRequest request) {
        User user = users.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "The signed-in user no longer exists"));
        Exercise exercise = exercises.findByCode(request.exerciseCode())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exercise not found"));

        String question = request.question().trim();

        // Chặn câu hỏi chứa từ ngữ không phù hợp (dùng chung bộ lọc của khu vực
        // content) để tránh lạm dụng và trả lời nội dung không liên quan.
        String flagged = moderation.findFlaggedWords(question, null, null, null).stream().findFirst().orElse(null);
        if (flagged != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Please rephrase your question without inappropriate language.");
        }

        // Chặn chạm hạn mức ngày (khoá ghi để request song song không vượt).
        AiSupportUsage usage = lockUsage(user);
        if (usage.getQuestionCount() >= AiSupportUsage.DAILY_QUESTION_LIMIT) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "You've used all " + AiSupportUsage.DAILY_QUESTION_LIMIT
                            + " AI questions for today. Your quota resets tomorrow.");
        }

        // Chặn chạm hạn mức phiên chat (5 câu). Phiên do client sinh khi mở
        // popup và gửi kèm -> đếm chính xác số câu đã hỏi trong phiên này.
        String sessionId = request.sessionId();
        int sessionIndex = 1;
        if (sessionId != null && !sessionId.isBlank()) {
            AiSupportSession session = lockSession(user, sessionId);
            if (session.getQuestionCount() >= AiSupportUsage.SESSION_QUESTION_LIMIT) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "This AI support chat is limited to " + AiSupportUsage.SESSION_QUESTION_LIMIT
                                + " questions. Close it and open a new chat to keep going.");
            }
            sessionIndex = session.getQuestionCount() + 1;
            session.setQuestionCount(sessionIndex);
            sessionRepository.save(session);
        }

        List<FormRule> rules = formRules.findByExerciseCode(exercise.getCode());

        // Hồ sơ sinh lý (V76) của bài tập — chỉ bài SYSTEM mới có. Dùng để
        // ground câu trả lời AI bằng dữ liệu sinh lý có trích dẫn bằng chứng.
        ExercisePhysiologyDTO physiology = physiologyService.loadProfile(exercise.getId());
        int staticCount = physiologyAlerts.countStaticExercisesInLatestSession(user.getId());
        List<PhysiologyAlertDTO> alerts = physiologyAlerts.evaluate(physiology, staticCount, user.getId());

        // Lớp bảo vệ 1: red flag y tế -> KHÔNG gọi AI, hướng member tới bác sĩ.
        // Ngôn ngữ câu trả lời bám theo ngôn ngữ câu hỏi của member.
        String questionLanguage = QuestionLanguageDetector.detect(question);
        String redFlag = safetyService.redFlagMessage(question);
        if (redFlag != null) {
            AnswerResponse safe = redFlagAnswer(redFlag, questionLanguage,
                    safetyService.redFlagGroup(question));
            return finishAsk(user, exercise, sessionId, question, safe,
                    usage, sessionIndex, "safety-guard", 0, "MEDICAL_RED_FLAG", alerts);
        }

        // Lớp bảo vệ 2: member nhắc tới bệnh nền nằm trong chống chỉ định của bài.
        List<String> contraindicationHits =
                safetyService.matchedContraindications(physiology, question);

        // Phân loại ý định câu hỏi (chào hỏi / lỗi form / kỹ thuật / nghỉ / khởi
        // động / độ sâu / nhịp độ / tải / đau / tiến bộ / thở / ngoài chủ đề).
        // Câu hỏi mơ hồ nhưng có lỗi form đã phát hiện -> coi là hỏi về lỗi đó.
        AiQuestionIntent intent = AiQuestionIntent.detect(question);
        if (intent == AiQuestionIntent.OFF_TOPIC
                && request.formIssues() != null && !request.formIssues().isEmpty()) {
            intent = AiQuestionIntent.FORM_ERROR;
        }
        boolean preset = Boolean.TRUE.equals(request.preset());

        // Chào hỏi và câu hỏi ngoài chủ đề được trả lời ngay bằng rule: AI Support
        // là chuyên gia về động tác nên từ chối lịch sự thay vì bịa nguyên nhân.
        if (intent == AiQuestionIntent.GREETING || intent == AiQuestionIntent.OFF_TOPIC) {
            boolean vietnamese = QuestionLanguageDetector.VIETNAMESE.equals(questionLanguage);
            AnswerResponse smallTalk = intent == AiQuestionIntent.GREETING
                    ? greetingAnswer(vietnamese, exercise)
                    : refusalAnswer(vietnamese, exercise);
            return finishAsk(user, exercise, sessionId, question, smallTalk,
                    usage, sessionIndex, "local-rules", 0, null, alerts);
        }

        // Triệt để phía ứng dụng: khi AI thật không khả dụng, CHỈ câu hỏi preset
        // (chip setup sẵn) mới được phép trả lời bằng luật nội bộ. Câu tự nhập
        // bị chặn trước khi tốn quota, để không còn "hỏi 1 đằng, trả lời 1 nẻo".
        if (strictOfflineGating && activeProvider() == null && !preset) {
            releaseQuestionUsage(user, usage, sessionId);
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "AI_COACH_OFFLINE", new IllegalStateException("AI provider not configured"));
        }

        String systemPrompt = buildSystemPrompt(
                exercise, rules, request.formIssues(), request.accuracy(),
                request.sets(), request.formScore(), request.issueStats(),
                physiology, alerts, contraindicationHits, questionLanguage, intent);

        AnswerResponse answer;
        int tokens;
        String provider;
        String notice = null;
        OpenAiException lastProviderFailure = null;
        List<AiChatProvider> providers = configuredProviders();
        if (!providers.isEmpty()) {
            // Thử từng provider được cấu hình theo thứ tự ưu tiên: Gemini trước
            // (đã tự thử lần lượt các model dự phòng), rồi OpenAI. Chỉ khi MỌI
            // provider đều hỏng mới rơi về luật nội bộ (và chỉ cho câu preset).
            for (AiChatProvider candidate : providers) {
                try {
                    List<AiChatProvider.ChatMessage> chat =
                            buildChatHistory(user.getId(), sessionId, question);
                    AiChatProvider.ChatResult result = candidate.chat(systemPrompt, chat);
                    if (result == null) {
                        throw new OpenAiException("AI_EMPTY_RESPONSE", "Empty AI result", null);
                    }
                    answer = candidate.toAnswer(result.content());
                    tokens = result.totalTokens();
                    provider = candidate.providerName();
                    if (provider == null || provider.isBlank()
                            || "OpenAiChatService".equals(provider)
                            || "GeminiChatService".equals(provider)) {
                        provider = candidate.model();
                    }
                    if (provider == null || provider.isBlank()) {
                        provider = candidate instanceof GeminiChatService ? "gemini-3.5-flash" : "gpt-4o-mini";
                    }
                    return finishAsk(user, exercise, sessionId, question, answer,
                            usage, sessionIndex, provider, tokens, null, alerts);
                } catch (OpenAiException exception) {
                    lastProviderFailure = exception;
                    log.warn("AI provider {} unavailable: {}", candidate.providerName(), exception.getCode());
                }
            }
            if (!preset) {
                // Câu tự nhập: báo lỗi thật, KHÔNG trả lời bằng luật nội bộ,
                // không tiêu quota của câu hỏi này.
                releaseQuestionUsage(user, usage, sessionId);
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                        "AI_COACH_OFFLINE", lastProviderFailure);
            }
            log.warn("All AI providers unavailable, serving preset rule answer: {}",
                    lastProviderFailure == null ? "none" : lastProviderFailure.getCode());
            answer = fallbackAnswer(exercise, rules, request.formIssues(), question,
                    questionLanguage, intent);
            tokens = 0;
            provider = "local-rules";
            notice = lastProviderFailure == null ? "AI_NOT_CONFIGURED" : lastProviderFailure.getCode();
        } else {
            // Chưa cấu hình API key -> chỉ câu preset mới được trả lời bằng rule.
            answer = fallbackAnswer(exercise, rules, request.formIssues(), question,
                    questionLanguage, intent);
            tokens = 0;
            provider = "local-rules";
            notice = "AI_NOT_CONFIGURED";
        }

        return finishAsk(user, exercise, sessionId, question, answer,
                usage, sessionIndex, provider, tokens, notice, alerts);
    }

    /**
     * Lưu lịch sử, cập nhật bộ đếm quota và dựng response trả về cho client.
     *
     * @param user       member đang hỏi
     * @param exercise   bài tập liên quan
     * @param sessionId  id phiên chat
     * @param question   câu hỏi của member
     * @param answer     câu trả lời đã cấu trúc
     * @param usage      dòng quota hôm nay (đã khoá)
     * @param sessionIndex số thứ tự câu hỏi trong phiên
     * @param provider   nguồn câu trả lời
     * @param tokens     số token đã dùng
     * @param notice     mã lý do dùng câu trả lời nội bộ (null nếu AI thật)
     * @param alerts     luật cảnh báo sinh lý khớp với bài tập
     */
    private AskQuestionResponse finishAsk(User user, Exercise exercise, String sessionId,
                                          String question, AnswerResponse answer,
                                          AiSupportUsage usage, int sessionIndex,
                                          String provider, int tokens, String notice,
                                          List<PhysiologyAlertDTO> alerts) {
        // Ghi lại lịch sử + bộ đếm quota.
        AiSupportMessage message = new AiSupportMessage();
        message.setUser(user);
        message.setExercise(exercise);
        message.setSessionId(sessionId);
        message.setQuestion(question);
        message.setAnswer(renderAnswerJson(answer));
        message.setTotalTokens(tokens);
        messageRepository.save(message);

        usage.setQuestionCount(usage.getQuestionCount() + 1);
        usage.setTotalTokens(usage.getTotalTokens() + tokens);
        usageRepository.save(usage);

        return new AskQuestionResponse(
                answer,
                usage.getQuestionCount(),
                AiSupportUsage.DAILY_QUESTION_LIMIT,
                usage.remaining(),
                sessionIndex,
                AiSupportUsage.SESSION_QUESTION_LIMIT,
                provider,
                tokens,
                notice,
                alerts);
    }

    /**
     * Hoàn lại lượt đã tăng tạm thời khi câu hỏi tự nhập bị chặn vì AI offline.
     *
     * <p>Quota và session được tăng trước để chặn request song song vượt giới hạn;
     * nếu không gọi hàm này thì member bị mất lượt oan dù chưa nhận được câu trả lời.</p>
     */
    private void releaseQuestionUsage(User user, AiSupportUsage usage, String sessionId) {
        usage.setQuestionCount(Math.max(0, usage.getQuestionCount() - 1));
        usageRepository.save(usage);
        if (sessionId != null && !sessionId.isBlank()) {
            sessionRepository.findForUpdate(user.getId(), sessionId)
                    .ifPresent(session -> {
                        session.setQuestionCount(Math.max(0, session.getQuestionCount() - 1));
                        sessionRepository.save(session);
                    });
        }
    }

    /**
     * Câu trả lời an toàn khi câu hỏi chứa triệu chứng red flag y tế.
     *
     * <p>Không gọi AI và không đưa vào prompt — AI Support không được phép chẩn
     * đoán hay tư vấn y tế. Member được hướng dẫn tới chuyên gia.
     *
     * @param guidance  thông điệp hướng dẫn (tiếng Việt, do detector cung cấp)
     * @param language  ngôn ngữ cần trả lời (vi / en)
     * @param group     mã nhóm triệu chứng (cardiac / neuro / ...) hoặc null
     */
    private AnswerResponse redFlagAnswer(String guidance, String language, String group) {
        boolean vietnamese = QuestionLanguageDetector.VIETNAMESE.equals(language);
        List<LikelyCause> causes;
        String tip;
        List<String> followUps;
        if (vietnamese) {
            causes = List.of(new LikelyCause(
                    "Cần bác sĩ đánh giá trực tiếp",
                    guidance));
            tip = "Hãy dừng bài này và đi khám bác sĩ. AI Support chỉ hỗ trợ về kỹ thuật "
                    + "tập, không thể chẩn đoán hay tư vấn y tế.";
            followUps = List.of("Làm sao để tôi tập lại an toàn sau khi đã khám?");
        } else {
            causes = List.of(new LikelyCause(
                    "A clinician should assess this directly",
                    englishRedFlagGuidance(group)));
            tip = "Stop this exercise and see a doctor. AI Support only covers technique "
                    + "and form — it cannot diagnose or give medical advice.";
            followUps = List.of("How can I train this safely after I've seen a doctor?");
        }
        return new AnswerResponse(causes, tip, followUps);
    }

    /**
     * Thông điệp hướng dẫn red flag bằng tiếng Anh, theo nhóm triệu chứng.
     *
     * <p>Thông điệp gốc trong {@link MedicalRedFlagDetector} viết bằng tiếng Việt
     * (ngôn ngữ mặc định của hệ thống). Khi member hỏi bằng tiếng Anh thì câu
     * trả lời phải là tiếng Anh.
     *
     * @param group mã nhóm triệu chứng (null -> dùng thông điệp chung)
     * @return thông điệp tiếng Anh
     */
    private String englishRedFlagGuidance(String group) {
        if (group == null) {
            return "These symptoms need to be assessed by a doctor. Stop training and "
                    + "see a clinician.";
        }
        return switch (group) {
            case "cardiac" -> "Chest or heart symptoms need to be assessed by a doctor "
                    + "directly. Stop training and see a clinician.";
            case "neuro" -> "Symptoms like dizziness, fainting, numbness or shooting pain "
                    + "need to be assessed by a doctor directly. Stop training and see a clinician.";
            case "breathing" -> "Shortness of breath or coughing up blood needs a doctor "
                    + "right away. Stop training and see a clinician.";
            case "joint_injury" -> "Swelling, a dislocated joint or a suspected fracture needs "
                    + "a doctor directly before you train again. Stop this exercise and see a clinician.";
            case "systemic" -> "Persistent pain with fever or weight loss needs a doctor "
                    + "directly. Stop training and see a clinician.";
            default -> "These symptoms need to be assessed by a doctor. Stop training and "
                    + "see a clinician.";
        };
    }

    /**
     * Dựng lịch sử hội thoại để gửi kèm lệnh gọi AI.
     *
     * Chỉ lấy các lượt trong cùng phiên chat và giới hạn số lượt gần nhất để
     * không làm prompt phình to. Mỗi lượt cũ được gửi lại đúng 2 message
     * (user hỏi + assistant trả lời) để AI nhớ được ngữ cảnh.
     *
     * @param userId    id member đang hỏi
     * @param sessionId id phiên chat (null/blank -> chỉ gửi câu hỏi mới)
     * @param question  câu hỏi mới của member
     */
    private List<AiChatProvider.ChatMessage> buildChatHistory(Long userId, String sessionId, String question) {
        List<AiChatProvider.ChatMessage> messages = new ArrayList<>();
        if (sessionId != null && !sessionId.isBlank()) {
            List<AiSupportMessage> previous = messageRepository
                    .findByUser_IdAndSessionIdOrderByCreatedAtAsc(userId, sessionId);
            // Chỉ giữ N lượt gần nhất -> prompt gọn, giá rẻ.
            int from = Math.max(0, previous.size() - HISTORY_TURNS);
            for (AiSupportMessage item : previous.subList(from, previous.size())) {
                messages.add(AiChatProvider.ChatMessage.user(item.getQuestion()));
                String answer = item.getAnswer();
                if (answer != null && !answer.isBlank()) {
                    messages.add(AiChatProvider.ChatMessage.assistant(answerAsPlainText(answer)));
                }
            }
        }
        messages.add(AiChatProvider.ChatMessage.user(question));
        return messages;
    }

    /**
     * Đổi câu trả lời đã lưu (JSON) thành văn bản thuần cho AI đọc.
     *
     * Lịch sử chỉ để AI nhớ ngữ cảnh, không cần đúng định dạng JSON đầy đủ —
     * dạng text dễ đọc hơn và tiết kiệm token.
     */
    private String answerAsPlainText(String answerJson) {
        AnswerResponse answer = openAi.toAnswer(answerJson);
        StringBuilder builder = new StringBuilder();
        for (LikelyCause cause : answer.causes()) {
            if (cause.title() != null && !cause.title().isBlank()) {
                builder.append("- ").append(cause.title());
                if (cause.detail() != null && !cause.detail().isBlank()) {
                    builder.append(": ").append(cause.detail());
                }
                builder.append('\n');
            }
        }
        if (answer.tip() != null && !answer.tip().isBlank()) {
            builder.append("Tip: ").append(answer.tip()).append('\n');
        }
        return builder.toString().trim();
    }

    /**
     * Lấy bản ghi quota kèm khóa ghi, tạo mới nếu chưa có.
     *
     * Khóa pessimistic để các request song song không vượt hạn mức ngày:
     * request sau phải chờ request trước trả về rồi mới đọc số lượt đã dùng.
     */
    private AiSupportUsage lockUsage(User user) {
        // Bảo đảm dòng của ngày tồn tại (idempotent, chịu được request song song).
        usageRepository.ensureUsageRow(user.getId(), LocalDate.now());
        return usageRepository.findForUpdate(user.getId(), LocalDate.now())
                .orElseThrow(() -> new IllegalStateException("Could not lock the AI support quota row"));
    }

    /**
     * Số câu đã hỏi trong một phiên chat.
     *
     * Phiên được client sinh khi mở popup và gửi kèm từng câu hỏi, nên đếm
     * theo (user, sessionId) là chính xác — không phụ thuộc thời gian.
     */
    private int countSessionQuestions(Long userId, String sessionId) {
        if (sessionId == null || sessionId.isBlank()) {
            return 0;
        }
        return sessionRepository.countQuestions(userId, sessionId);
    }

    /**
     * Lấy dòng phiên chat kèm khóa ghi, tạo mới nếu chưa có.
     *
     * Khóa pessimistic để các request song song không vượt giới hạn câu/phiên:
     * request sau phải chờ request trước commit rồi mới đọc số lượt.
     */
    private AiSupportSession lockSession(User user, String sessionId) {
        sessionRepository.ensureSessionRow(user.getId(), sessionId);
        return sessionRepository.findForUpdate(user.getId(), sessionId)
                .orElseThrow(() -> new IllegalStateException("Could not lock the AI support session row"));
    }

    // --------------------------------------------------------------- prompt

    /**
     * System prompt — persona AI coach + ngữ cảnh bài tập.
     *
     * <p>Ngữ cảnh lấy từ dữ liệu thật (form rules do Content Manager khai báo)
     * để AI không nói chung chung mà bám đúng bài member vừa tập.
     *
     * <p>Ngoài ra prompt được ground bằng hồ sơ sinh lý (V76) của bài tập và các
     * luật cảnh báo sinh lý đã được kiểm chứng, để AI giải thích đúng cơ chế
     * (VD: bài co tĩnh làm huyết áp tĩnh tăng) thay vì đoán mò.
     *
     * @param language ngôn ngữ cần trả lời (vi / en) — suy ra từ câu hỏi
     */
    private String buildSystemPrompt(Exercise exercise, List<FormRule> rules,
                                     List<String> formIssues, Double accuracy,
                                     ExercisePhysiologyDTO physiology,
                                     List<PhysiologyAlertDTO> alerts,
                                     List<String> contraindicationHits,
                                     String language) {
        return buildSystemPrompt(exercise, rules, formIssues, accuracy, List.of(),
                null, List.of(), physiology, alerts, contraindicationHits, language,
                AiQuestionIntent.detect(formIssues == null || formIssues.isEmpty()
                        ? "" : String.join(" ", formIssues)));
    }

    /**
     * Prompt hệ thống, ground bằng KẾT QUẢ BUỔI TẬT THẬT (từ màn /session/result).
     *
     * <p>Trước đây AI chỉ nhận các chuỗi lỗi form và một con số accuracy, nên câu
     * trả lời chung chung. Nay prompt có thêm: số hiệp, số lần/giây đạt chuẩn
     * từng hiệp, điểm tư thế, và thống kê lỗi theo khớp (góc đo được so với góc
     * mục tiêu) để AI trả lời bám đúng dữ liệu member vừa tập.</p>
     */
    private String buildSystemPrompt(Exercise exercise, List<FormRule> rules,
                                     List<String> formIssues, Double accuracy,
                                     List<SetResult> sets, Double formScore,
                                     List<IssueStat> issueStats,
                                     ExercisePhysiologyDTO physiology,
                                     List<PhysiologyAlertDTO> alerts,
                                     List<String> contraindicationHits,
                                     String language,
                                     AiQuestionIntent intent) {
        StringBuilder prompt = new StringBuilder();
        prompt.append("""
                You are CalisHealth AI Support, an expert calisthenics form coach.
                You answer a member's question about one exercise they just trained,
                using the form rules, the detected form issues and the physiology
                profile given below.

                Rules:
                - Answer ONLY about the exercise, its form and how to train it.
                - Be concrete: reference the joint, the angle threshold and the
                  form issues detected for THIS exercise when they are relevant.
                - Answer the member's ACTUAL question first. Detected form issues
                  are context, not the answer: only lead with them when the question
                  is about why an error happens.
                - Match the intent of the question (see INTENT below) and keep every
                  cause on that topic. Do not repeat the same cause for different
                  questions.
                - Never give medical, injury-diagnosis or nutrition advice. For pain,
                  give general technique guidance and suggest a professional if it
                  persists.
                - If the question is unrelated to exercise or training, do NOT invent
                  causes: politely say you can only help with exercise form and
                  technique, and return an empty causes list with a short tip.
                - Reply with JSON only, no markdown, using this exact shape:
                  {"causes":[{"title":"short cause name","detail":"one or two sentences"}],
                   "tip":"one actionable tip for this member",
                   "followUps":["suggested follow-up question","another one"]}
                - Provide up to 3 causes and exactly 2 followUps.
                """);
        appendIntentInstruction(prompt, intent);
        appendLanguageInstruction(prompt, language);
        prompt.append("\n\nExercise: ").append(exercise.getName());
        if (exercise.getCategory() != null) {
            prompt.append(" (").append(exercise.getCategory()).append(')');
        }
        if (exercise.getMuscleGroup() != null && !exercise.getMuscleGroup().isBlank()) {
            prompt.append(" · target muscles: ").append(exercise.getMuscleGroup());
        }

        if (!rules.isEmpty()) {
            prompt.append("\n\nForm rules used by the AI tracker for this exercise:");
            for (FormRule rule : rules) {
                prompt.append("\n- joint ").append(rule.getJoint());
                if (rule.getAngleThreshold() != null) {
                    prompt.append(", considered fully extended at ")
                            .append(rule.getAngleThreshold().stripTrailingZeros().toPlainString())
                            .append("°");
                }
                if (rule.getRomDepth() != null) {
                    prompt.append(", counts as deep enough at ")
                            .append(rule.getRomDepth().stripTrailingZeros().toPlainString())
                            .append("°");
                }
            }
        }

        appendPhysiologyContext(prompt, physiology, alerts, contraindicationHits);

        // Lỗi form AI đã phát hiện trong buổi tập — đây là ngữ cảnh quan trọng nhất.
        if (formIssues != null && !formIssues.isEmpty()) {
            prompt.append("\n\nForm issues detected for this member in the session just finished:");
            for (String issue : formIssues) {
                if (issue != null && !issue.isBlank()) {
                    prompt.append("\n- ").append(issue.trim());
                }
            }
        }
        if (accuracy != null) {
            prompt.append("\n\nSession accuracy for this exercise: ")
                    .append(Math.round(accuracy))
                    .append("%");
        }
        if (formScore != null) {
            prompt.append("\nForm score for this exercise: ").append(Math.round(formScore)).append("%");
        }
        // Kết quả từng hiệp lấy từ màn /session/result — dữ liệu THẬT của buổi tập.
        if (sets != null && !sets.isEmpty()) {
            prompt.append("\n\nSet-by-set results from the workout just finished:");
            for (SetResult set : sets) {
                if (set == null) {
                    continue;
                }
                prompt.append("\n- set ").append(set.setNumber() == null ? "?" : set.setNumber()).append(": ");
                List<String> parts = new ArrayList<>();
                if (set.totalReps() != null) {
                    parts.add("reps " + number(set.cleanReps()) + "/" + number(set.totalReps()) + " clean");
                }
                if (set.totalSeconds() != null) {
                    parts.add("seconds " + number(set.cleanSeconds()) + "/" + number(set.totalSeconds()) + " clean");
                }
                if (set.formScore() != null) {
                    parts.add("form " + Math.round(set.formScore()) + "%");
                }
                prompt.append(parts.isEmpty() ? "no data" : String.join(", ", parts));
            }
        }
        // Lỗi theo khớp: góc đo được so với góc mục tiêu -> AI nói đúng chỗ lệch.
        if (issueStats != null && !issueStats.isEmpty()) {
            prompt.append("\n\nJoint-level errors from the tracker (measured vs target):");
            for (IssueStat stat : issueStats) {
                if (stat == null || stat.joint() == null) {
                    continue;
                }
                prompt.append("\n- ").append(stat.joint());
                if (stat.label() != null && !stat.label().isBlank()) {
                    prompt.append(" (").append(stat.label()).append(')');
                }
                if (stat.errors() != null) {
                    prompt.append(": ").append(stat.errors()).append(" errors");
                }
                if (stat.angle() != null) {
                    prompt.append(", measured ").append(Math.round(stat.angle())).append("°");
                }
                if (stat.target() != null) {
                    prompt.append(", target ").append(Math.round(stat.target())).append("°");
                }
            }
        }
        return prompt.toString();
    }

    /** Số gọn cho prompt: bỏ phần thập phân thừa, null -> "?". */
    private static String number(Double value) {
        if (value == null) {
            return "?";
        }
        return value == Math.rint(value)
                ? String.valueOf(value.longValue())
                : String.format(java.util.Locale.ROOT, "%.1f", value);
    }

    /**
     * Thêm chỉ dẫn riêng theo ý định câu hỏi.
     *
     * <p>Mỗi loại câu hỏi cần một hướng trả lời khác nhau: hỏi nghỉ thì nói về
     * thời gian nghỉ, hỏi độ sâu thì nói về biên độ... Chỉ dẫn này giữ nguyên
     * nhân đúng chủ đề và tránh lặp lại cùng một câu cho mọi câu hỏi.
     *
     * @param prompt builder đang dựng system prompt
     * @param intent ý định đã phân loại
     */
    private void appendIntentInstruction(StringBuilder prompt, AiQuestionIntent intent) {
        String instruction = switch (intent) {
            case GREETING -> "INTENT: the member is greeting you. Answer briefly and invite "
                    + "a form question about this exercise.";
            case PAIN -> "INTENT: the member reports pain or discomfort. Give general technique "
                    + "guidance, suggest easing the load or range, and advise a professional if the "
                    + "pain persists or is sharp. Do not diagnose.";
            case FORM_ERROR -> "INTENT: the member asks why a form error happens. Lead with the "
                    + "detected form issues, explain the mechanical cause, and reference the joint "
                    + "and depth threshold.";
            case TECHNIQUE -> "INTENT: the member asks how to fix or improve technique. Give "
                    + "corrective cues and drills specific to this exercise.";
            case REST -> "INTENT: the member asks about rest or recovery. Answer with rest time "
                    + "between sets, between exercises and between sessions.";
            case WARM_UP -> "INTENT: the member asks about warming up. Give a specific warm-up "
                    + "for this exercise: general warm-up, activation and ramp-up sets.";
            case DEPTH -> "INTENT: the member asks about depth or range of motion. Explain the "
                    + "required depth for this exercise and how to reach it safely.";
            case TEMPO -> "INTENT: the member asks about tempo or speed. Give a controlled tempo "
                    + "(e.g. seconds down, pause, seconds up) for this exercise.";
            case LOAD -> "INTENT: the member asks about load or difficulty. Explain how to scale "
                    + "this exercise up or down with variations.";
            case PROGRESSION -> "INTENT: the member asks about progress or frequency. Explain "
                    + "progression and how often to train this exercise.";
            case BREATHING -> "INTENT: the member asks about breathing. Give the breathing "
                    + "pattern for this exercise.";
            case OFF_TOPIC -> "INTENT: the question is unrelated to exercise. Politely say you "
                    + "only help with exercise form and technique, return an empty causes list, "
                    + "and offer follow-ups about this exercise.";
        };
        prompt.append('\n').append(instruction);
    }

    /**
     * Thêm chỉ dẫn ngôn ngữ vào system prompt.
     *
     * <p>AI Support chỉ hỗ trợ <b>tiếng Anh và tiếng Việt</b>:
     * <ul>
     *   <li>Câu hỏi tiếng Việt -> trả lời tiếng Việt.</li>
     *   <li>Câu hỏi tiếng Anh -> trả lời tiếng Anh.</li>
     *   <li>Câu hỏi bằng ngôn ngữ khác -> nhắc member dùng tiếng Anh hoặc
     *       tiếng Việt (và trả lời bằng tiếng Anh).</li>
     * </ul>
     *
     * <p>Nội dung trả lời (title / detail / tip / followUps) đều phải theo đúng
     * ngôn ngữ này, kể cả khi ngữ cảnh bài tập đang viết bằng ngôn ngữ khác.
     *
     * @param prompt  builder đang dựng system prompt
     * @param language ngôn ngữ cần trả lời (vi / en)
     */
    private void appendLanguageInstruction(StringBuilder prompt, String language) {
        boolean vietnamese = QuestionLanguageDetector.VIETNAMESE.equals(language);
        prompt.append("\n\nLanguage rules:");
        if (vietnamese) {
            prompt.append("\n- The member asked in Vietnamese. Reply in Vietnamese.");
            prompt.append("\n- Every text value in your JSON (cause titles, cause details,");
            prompt.append(" the tip and the follow-up questions) must be written in Vietnamese.");
            // Dinh dang ngay phai theo thong le Viet Nam, khong theo kieu My.
            prompt.append("\n- Write every date as dd/MM/yyyy (for example 20/12/2026),");
            prompt.append(" never MM/dd/yyyy. Write times as HH:mm (24-hour).");
            prompt.append("\n- Use Vietnamese words for weekdays (thứ Hai, thứ Ba ...) and");
            prompt.append(" for units (lần, hiệp, giây, phút).");
        } else {
            prompt.append("\n- The member asked in English. Reply in English.");
            prompt.append("\n- Every text value in your JSON (cause titles, cause details,");
            prompt.append(" the tip and the follow-up questions) must be written in English.");
        }
        prompt.append("\n- CalisHealth AI Support only supports English and Vietnamese.");
        prompt.append(" If the member writes in any other language, reply in English and");
        prompt.append(" politely ask them to continue in English or Vietnamese.");
        prompt.append("\n- Keep the JSON keys exactly as shown (causes, title, detail, tip,");
        prompt.append(" followUps) — only translate their values.");
    }

    /**
     * Thêm ngữ cảnh sinh lý (V76) vào system prompt.
     *
     * <p>Hồ sơ sinh lý do Content Manager khai báo. AI được phép dùng các dữ kiện
     * này để giải thích cơ chế, nhưng vẫn không được chẩn đoán hay khuyến nghị
     * điều trị.
     */
    private void appendPhysiologyContext(StringBuilder prompt, ExercisePhysiologyDTO physiology,
                                         List<PhysiologyAlertDTO> alerts,
                                         List<String> contraindicationHits) {
        if (physiology == null && (alerts == null || alerts.isEmpty())) {
            return;
        }
        prompt.append("\n\nPhysiology profile for this exercise");
        prompt.append(" (declared by the content team).");
        prompt.append(" Use it to explain WHY a form error happens and how to train safely.");

        if (physiology != null) {
            if (physiology.contractionType() != null) {
                prompt.append("\n- contraction type: ").append(physiology.contractionType());
            }
            if (physiology.leverGrade() != null) {
                prompt.append("\n- lever grade (1-5, higher means further from the joint axis): ")
                        .append(physiology.leverGrade());
            }
            if (physiology.cardiovascularLoad() != null) {
                prompt.append("\n- cardiovascular load (1-5): ").append(physiology.cardiovascularLoad());
            }
            if (physiology.hrZoneLow() != null && physiology.hrZoneHigh() != null) {
                prompt.append("\n- estimated target heart-rate zone: ")
                        .append(physiology.hrZoneLow()).append("-").append(physiology.hrZoneHigh())
                        .append("% of max HR (HRmax = 208 - 0.7 x age, Tanaka 2001)");
            }
            if (physiology.bloodPressureEffect() != null) {
                prompt.append("\n- blood-pressure effect: ").append(physiology.bloodPressureEffect());
            }
            if (physiology.valsalvaRisk() != null) {
                prompt.append("\n- breath-holding (Valsalva) risk: ").append(physiology.valsalvaRisk());
            }
            if (physiology.giRisk() != null) {
                prompt.append("\n- digestive discomfort risk: ").append(physiology.giRisk());
            }
            if (physiology.tendonLoad() != null) {
                prompt.append("\n- tendon load (1-5): ").append(physiology.tendonLoad());
            }
            if (physiology.primaryJoint() != null) {
                prompt.append("\n- primary joint: ").append(physiology.primaryJoint());
            }
            if (physiology.breathingCue() != null && !physiology.breathingCue().isBlank()) {
                prompt.append("\n- breathing cue: \"").append(physiology.breathingCue()).append('"');
            }
            if (physiology.physiologyNote() != null && !physiology.physiologyNote().isBlank()) {
                prompt.append("\n- note: \"").append(physiology.physiologyNote()).append('"');
            }
        }

        if (alerts != null && !alerts.isEmpty()) {
            prompt.append("\n\nSafety alerts for this exercise (severity in brackets):");
            for (PhysiologyAlertDTO alert : alerts) {
                prompt.append("\n- [").append(alert.severity()).append("] ")
                        .append(alert.title()).append(" (").append(alert.ruleCode()).append("): ")
                        .append(alert.messageTemplate());
            }
            prompt.append("\nMention the relevant alert when it explains the member's issue, "
                    + "and always include the practical advice it contains.");
        }

        if (contraindicationHits != null && !contraindicationHits.isEmpty()) {
            prompt.append("\n\nIMPORTANT: the member mentioned a health condition that is listed "
                    + "as a contraindication for this exercise (")
                    .append(String.join(", ", contraindicationHits)).append(").");
            prompt.append(" Do NOT diagnose and do NOT tell them to continue or stop medically.");
            prompt.append(" Advise them to consult a qualified clinician before training this exercise,");
            prompt.append(" and keep your technique advice general.");
        }
    }

    /** User prompt — câu hỏi của member kèm ngữ cảnh ngắn gọn. */
    private String buildUserPrompt(String question, List<FormRule> rules,
                                   List<String> formIssues, Double accuracy) {
        StringBuilder prompt = new StringBuilder(question);
        if (!rules.isEmpty()) {
            prompt.append("\n\n(Form rules for this exercise: ");
            for (FormRule rule : rules) {
                prompt.append(rule.getJoint());
                if (rule.getRomDepth() != null) {
                    prompt.append(" romDepth=").append(rule.getRomDepth().stripTrailingZeros().toPlainString());
                }
                prompt.append("; ");
            }
            prompt.append(')');
        }
        if (formIssues != null && !formIssues.isEmpty()) {
            prompt.append("\n(Detected form issues: ")
                    .append(String.join("; ", formIssues))
                    .append(')');
        }
        return prompt.toString();
    }


    // ------------------------------------------------------------- fallback

    /**
     * Trả lời khi chưa cấu hình API key hoặc lệnh gọi AI thất bại.
     *
     * Dùng nguyên nhân phổ biến theo khớp đang theo dõi + câu nhắc của
     * Content Manager, để member vẫn nhận được gợi ý hữu ích.
     *
     * Câu trả lời bám theo ý định câu hỏi (nhiệt, độ sâu, lỗi cụ thể...) và
     * ngữ cảnh thật của bài vừa tập, không phải một bộ cố định cho mọi câu.
     *
     * <p>Ngôn ngữ của câu trả lời bám theo ngôn ngữ câu hỏi: hỏi tiếng Việt thì
     * trả lời tiếng Việt, hỏi tiếng Anh thì trả lời tiếng Anh.
     *
     * @param language ngôn ngữ cần trả lời (vi / en)
     */
    private AnswerResponse fallbackAnswer(Exercise exercise, List<FormRule> rules,
                                          List<String> formIssues, String question,
                                          String language, AiQuestionIntent intent) {
        boolean vi = QuestionLanguageDetector.VIETNAMESE.equals(language);
        List<LikelyCause> causes = new ArrayList<>();
        String joint = rules.isEmpty() ? "BODY" : rules.get(0).getJoint();
        String name = exercise.getName();
        String lower = question == null ? "" : question.toLowerCase(Locale.ROOT);
        /** Tên khớp đã dịch (tiếng Việt) để câu trả lời tự nhiên. */
        String jointName = vi ? jointInVietnamese(joint) : joint.toLowerCase(Locale.ROOT);
        /** Tên bài tập — giữ nguyên tên server (vi/en đều dùng tên tiếng Anh). */
        String exerciseName = name;

        // Lỗi form đã phát hiện trong buổi tập. Chúng KHÔNG được đứng đầu mọi
        // câu trả lời: câu hỏi về nghỉ / khởi động / độ sâu phải nhận nguyên
        // nhân đúng chủ đề. Lỗi form chỉ bổ sung sau nguyên nhân theo câu hỏi.
        List<LikelyCause> issueCauses = new ArrayList<>();
        if (formIssues != null && !formIssues.isEmpty()) {
            for (String issue : formIssues) {
                if (issue == null || issue.isBlank()) {
                    continue;
                }
                String detail = vi
                        ? "AI theo dõi đã ghi nhận \"" + issue.trim()
                                + "\" trong hiệp của bạn, nên đây là nguyên nhân có khả năng nhất."
                        : "The AI tracker flagged \"" + issue.trim()
                                + "\" during your set, so this is the most likely cause.";
                issueCauses.add(new LikelyCause(issue.trim(), detail));
            }
        }

        // Nguyên nhân theo ý định câu hỏi (phân loại ở AiQuestionIntent nên mỗi
        // chủ đề chỉ nhận đúng nguyên nhân của nó).
        switch (intent) {
            case PAIN -> {
                String bodyPart = bodyPartIn(lower, vi);
                causes.add(new LikelyCause(
                        vi ? bodyPart + " chịu tải khi chưa ổn định" : bodyPart + " not stable under load",
                        vi
                                ? "Cơn đau khi tập " + exerciseName
                                        + " thường đến từ việc " + jointName
                                        + " lệch trục khi hiệp nặng lên. Hãy giảm biên độ hoặc tải, giữ "
                                        + jointName + " thẳng hàng, và dừng lại nếu đau nhói."
                                : "Pain during " + name + " usually comes from your "
                                        + bodyPart.toLowerCase(Locale.ROOT)
                                        + " drifting off-axis as the set gets hard. Reduce range or load, keep it "
                                        + "stacked, and stop if the pain is sharp."));
            }
            case FORM_ERROR -> {
                // Lỗi form thật (issueCauses) được chèn ở dưới, đứng ĐẦU vì member
                // đang hỏi vì sao lỗi xảy ra.
                causes.add(new LikelyCause(
                        vi ? "Cơ giữ yếu trước cơ mục tiêu" : "Stabilisers fatigue before the target muscles",
                        vi
                                ? "Các nhóm cơ quanh " + jointName
                                        + " kiệt sức trước nhóm cơ chính, nên tư thế xấu đi ở các lần cuối hiệp."
                                : "The muscles around your " + joint.toLowerCase(Locale.ROOT)
                                        + " give out before the target muscles, so form breaks down on the last reps."));
                causes.add(new LikelyCause(
                        vi ? "Thói quen của tư thế cũ" : "Muscle memory of the old pattern",
                        vi
                                ? "Lặp lại tư thế cũ là luyện luôn điều đó. Hãy đi chậm xuống đáy và giữ lại "
                                        + "một nhịp để tư thế đúng được chú ý và ghi nhớ."
                                : "Repeating the same shape trains the pattern. Move slowly through the bottom position "
                                        + "and pause there for a beat so the corrected pattern gets the attention it needs."));
            }
            case TECHNIQUE -> {
                // Member đã biết lỗi, đang hỏi CÁCH SỬA -> nguyên nhân hướng tới
                // hành động khắc phục, không phải lý giải lỗi.
                causes.add(new LikelyCause(
                        vi ? "Chưa tách riêng động tác để sửa" : "The fix is not isolated from the full rep",
                        vi
                                ? "Sửa cả hiệp cùng lúc thì rất khó. Hãy tách riêng một phần của " + exerciseName
                                        + ": hạ chậm, dừng ở đúng vị trí " + jointName
                                        + " rồi mới đẩy lên, và tập 2-3 hiệp ngắn như vậy."
                                : "Fixing the whole rep at once is hard. Isolate one part of " + name
                                        + ": lower slowly, pause where your " + joint.toLowerCase(Locale.ROOT)
                                        + " is stacked, then press up, and drill 2-3 short sets like that."));
                causes.add(new LikelyCause(
                        vi ? "Thiếu phản hồi ngay khi tập" : "No immediate feedback while training",
                        vi
                                ? "Bạn không thấy được lúc nào tư thế lệch. Hãy tập trước gương, quay lại hiệp, "
                                        + "hoặc dùng chế độ theo dõi để bộ đếm báo lỗi ngay trong hiệp."
                                : "You cannot see the moment the shape breaks. Train in front of a mirror, record the set, "
                                        + "or use tracking so the counter flags the error inside the rep."));
            }
            case REST -> causes.add(new LikelyCause(
                    vi ? "Thời gian nghỉ giữa các hiệp chưa đủ" : "Recovery not long enough between sets",
                    vi
                            ? "Nhóm cơ giữ cần khoảng 60-90 giây trên cùng một động tác để hồi phục hoàn toàn. "
                                    + "Chạy liên tiếp các hiệp " + exerciseName
                                    + " là lý do thường gặp khiến tư thế xấu đi khi hiệp càng nặng."
                            : "Your stabiliser muscles need roughly 60-90 seconds on the same movement to recover fully. "
                                    + "Chaining " + name + " sets back to back is the usual reason your form drops "
                                    + "as the set gets harder."));
            case WARM_UP -> causes.add(new LikelyCause(
                    vi ? "Khởi động chưa đủ đặc hiệu" : "Warm-up not specific enough",
                    vi
                            ? "Khởi động chung chưa kích hoạt các nhóm cơ giữ " + jointName
                                    + " thẳng hàng. Hãy làm thêm 2-3 hiệp kích hoạt " + exerciseName
                                    + " với nhịp chậm trước các hiệp chính."
                            : "A general warm-up does not wake up the stabilisers that hold your "
                                    + joint.toLowerCase(Locale.ROOT) + " in line. Add 2-3 activation sets of "
                                    + name + " at a controlled tempo before your working sets."));
            case DEPTH -> causes.add(new LikelyCause(
                    vi ? "Biên độ chuyển động chưa đủ" : "Range of motion shorter than required",
                    vi
                            ? "Bộ đếm chỉ tính một lần tập là chuẩn khi " + jointName + " của bạn đạt độ sâu yêu cầu"
                                    + (rules.isEmpty() || rules.get(0).getRomDepth() == null
                                    ? " của " + exerciseName
                                    : " (" + rules.get(0).getRomDepth().stripTrailingZeros().toPlainString() + "°)")
                                    + ", nên dừng quá sớm sẽ khiến cả hiệp bị đánh dấu chưa chuẩn."
                            : "The tracker scores a rep as clean only when your " + joint.toLowerCase(Locale.ROOT)
                                    + " reaches the required depth"
                                    + (rules.isEmpty() || rules.get(0).getRomDepth() == null
                                    ? " for " + name
                                    : " (" + rules.get(0).getRomDepth().stripTrailingZeros().toPlainString() + "°)")
                                    + ", so stopping short marks the whole set as inaccurate."));
            case TEMPO -> causes.add(new LikelyCause(
                    vi ? "Nhịp độ nhanh quá để kiểm soát khớp" : "Tempo too fast to control the joint",
                    vi
                            ? "Một lần tập nhanh đi qua vị trí đúng mà không dừng lại, nên bộ đếm "
                                    + "không ghi nhận được góc khớp ổn định và tính là lần tập chưa chuẩn."
                            : "A fast rep passes through the correct position without staying there, so the tracker "
                                    + "never sees a stable joint angle and counts it as an inaccurate rep."));
            case LOAD -> causes.add(new LikelyCause(
                    vi ? "Tải trọng vượt quá thể lực hiện tại" : "Load outpaces the current capacity",
                    vi
                            ? "Khi tải quá nặng, các nhóm cơ giữ " + jointName
                                    + " kiệt sức trước khi nhóm cơ mục tiêu mỏi. Hãy giảm tải "
                                    + exerciseName + " rồi xây dựng lại từ từ."
                            : "When the load is too high, the muscles that stabilise the "
                                    + joint.toLowerCase(Locale.ROOT)
                                    + " give out before the target muscles fatigue. Drop to a lighter variation of "
                                    + name + " and rebuild from there."));
            case PROGRESSION -> causes.add(new LikelyCause(
                    vi ? "Tần suất chưa đủ để tiến bộ" : "Frequency too low to progress",
                    vi
                            ? "Tiến bộ ở " + exerciseName
                                    + " cần tập đều 2-4 buổi/tuần và tăng dần số lần hoặc độ sâu trước khi tăng độ khó."
                            : "Progress on " + name + " needs 2-4 sessions per week, adding reps or depth "
                                    + "before you move to a harder variation."));
            case BREATHING -> causes.add(new LikelyCause(
                    vi ? "Nhịp thở chưa ổn định" : "Breathing not controlled",
                    vi
                            ? "Nín thở khi gắng sức làm huyết áp tăng và mất ổn định thân. Hãy thở ra khi đẩy lên và hít vào khi hạ xuống."
                            : "Holding your breath under effort raises blood pressure and costs you trunk stability. "
                                    + "Exhale as you push up and inhale as you lower."));
            case GREETING, OFF_TOPIC -> {
                // Đã trả lời ở ask() bằng greetingAnswer/refusalAnswer.
            }
        }

        // Lỗi form thật: câu hỏi về NGUYÊN NHÂN/LỖI thì lỗi form đứng đầu, còn câu
        // hỏi về nghỉ / khởi động / độ sâu / nhịp độ / tải / thở thì đứng SAU nguyên
        // nhân đúng chủ đề (không lặp lại lỗi form cho mọi câu hỏi).
        // Ý định đã được phân loại ở AiQuestionIntent nên chỉ xét một lần.
        if (intent == AiQuestionIntent.FORM_ERROR) {
            causes.addAll(0, issueCauses);
        } else {
            causes.addAll(issueCauses);
        }

        // Chưa khớp ý định nào -> nói thẳng là chưa đủ thông tin, kèm gợi ý hỏi.
        if (causes.isEmpty()) {
            causes.add(new LikelyCause(
                    vi ? "Cần thêm thông tin về lỗi" : "Need more detail about the error",
                    vi
                            ? "Dữ liệu theo dõi của " + exerciseName
                                    + " không cho biết khớp nào bị lệch, nên chưa thể xác định chính xác nguyên nhân. "
                                    + "Hãy hỏi cụ thể về khớp, độ sâu bạn đạt tới, hoặc tốc độ thực hiện."
                            : "The tracker data for " + name + " does not say which joint moved, so the likely cause "
                                    + "cannot be pinned down. Ask about the specific joint, the depth you reached, "
                                    + "or how fast you performed the reps."));
        }

        // Bổ sung nguyên nhân theo ngữ cảnh thật cho tới khi đủ 3 nguyên nhân,
        // để member luôn nhận được gợi ý đủ thông tin.
        List<String> contextCauses = vi
                ? List.of(
                        "Vị trí " + jointName + " trôi khi chịu tải",
                        "Biên độ chuyển động chưa đủ",
                        "Nhịp độ chưa được kiểm soát")
                : List.of(
                        joint + " position drifts under load",
                        "Insufficient range of motion",
                        "Tempo not controlled");
        List<String> contextDetails = vi
                ? List.of(
                        "Thế của " + jointName
                                + " thay đổi khi hiệp càng nặng, thường là do nhóm cơ giữ kiệt sức trước nhóm cơ mục tiêu.",
                        "Lần tập dừng lại trước khi khớp đạt độ sâu mà bộ đếm yêu cầu ("
                                + (rules.isEmpty() || rules.get(0).getRomDepth() == null
                                ? "xem quy tắc tư thế của bài"
                                : rules.get(0).getRomDepth().stripTrailingZeros().toPlainString() + "°")
                                + "), nên hiệp bị chấm là chưa chuẩn.",
                        "Di chuyển quá nhanh giữa các vị trí khiến khớp lướt qua vùng đúng mà không dừng đủ lâu "
                                + "để được tính là một lần tập chuẩn.")
                : List.of(
                        "Your " + joint.toLowerCase(Locale.ROOT)
                                + " alignment changes as the set gets harder, which usually means the stabiliser "
                                + "muscles fatigue before the target muscles do.",
                        "The rep stops before the joint reaches the depth the AI tracker requires ("
                                + (rules.isEmpty() || rules.get(0).getRomDepth() == null
                                ? "see the exercise's form rule"
                                : rules.get(0).getRomDepth().stripTrailingZeros().toPlainString() + "°")
                                + "), so the set is scored as inaccurate.",
                        "Moving too fast between positions means the joint passes through the correct range without "
                                + "staying there long enough to be counted as a clean rep.");
        for (int index = 0; index < contextCauses.size() && causes.size() < 3; index += 1) {
            causes.add(new LikelyCause(contextCauses.get(index), contextDetails.get(index)));
        }

        // Giới hạn 3 nguyên nhân như thiết kế.
        while (causes.size() > 3) {
            causes.remove(causes.size() - 1);
        }

        String tip = vi
                ? "Mẹo: giảm tốc độ hiệp và giữ đúng tư thế ở đáy trong một nhịp."
                : "Tip: slow the set down and hold the correct position for a beat at the bottom.";
        // Mẹo phải trả lời đúng việc member hỏi, không lặp lại mẹo chung.
        switch (intent) {
            case REST -> tip = vi
                    ? "Mẹo: nghỉ 60-90 giây giữa các hiệp (bài nặng hơn thì 2-3 phút) và thở đều trước khi vào hiệp kế."
                    : "Tip: rest 60-90 seconds between sets (2-3 minutes for heavier work) and breathe steadily before the next set.";
            case WARM_UP -> tip = vi
                    ? "Mẹo: 5 phút làm nóng toàn thân rồi 2-3 hiệp nhẹ với chính bài tập, tăng dần biên độ."
                    : "Tip: 5 minutes of general warm-up, then 2-3 light sets of the same exercise, building range gradually.";
            case DEPTH -> tip = vi
                    ? "Mẹo: hạ chậm tới đáy, dừng một nhịp đúng độ sâu rồi mới đẩy lên."
                    : "Tip: lower slowly to the bottom, pause a beat at full depth, then push up.";
            case TEMPO -> tip = vi
                    ? "Mẹo: đếm 2 giây hạ, 1 nhịp dừng ở đáy, 1 giây đẩy lên."
                    : "Tip: 2 seconds down, a 1-beat pause at the bottom, 1 second up.";
            case LOAD -> tip = vi
                    ? "Mẹo: giảm một bậc độ khó để làm chuẩn 8-12 lần rồi mới quay lại bài này."
                    : "Tip: drop one difficulty level, own 8-12 clean reps, then come back to this exercise.";
            case PAIN -> tip = vi
                    ? "Mẹo: giảm biên độ và tải ngay khi đau, tập quanh vùng đau nhẹ nhàng; đau nhói kéo dài thì hãy đi khám."
                    : "Tip: reduce range and load as soon as it hurts, work gently around the area, and see a professional if sharp pain persists.";
            case BREATHING -> tip = vi
                    ? "Mẹo: thở ra khi đẩy lên, hít vào khi hạ xuống, không nín thở."
                    : "Tip: exhale as you push up, inhale as you lower, and never hold your breath.";
            case PROGRESSION -> tip = vi
                    ? "Mẹo: tăng số lần hoặc độ sâu trước, chỉ chuyển biến thể khó hơn khi đã làm chuẩn 12 lần."
                    : "Tip: add reps or depth first, and only move to a harder variation once you own 12 clean reps.";
            case TECHNIQUE -> tip = vi
                    ? "Mẹo: chọn MỘT lỗi để sửa mỗi hiệp, tập chậm ở đoạn đó thay vì sửa mọi thứ cùng lúc."
                    : "Tip: pick ONE error per set and drill that segment slowly instead of fixing everything at once.";
            case FORM_ERROR -> tip = vi
                    ? "Mẹo: xem lại đúng lần tập bị đánh dấu lỗi và so góc khớp với ngưỡng của bài này."
                    : "Tip: replay the exact rep that was flagged and compare the joint angle with this exercise's threshold.";
            case GREETING, OFF_TOPIC -> {
                // Không tới đây: ask() đã trả greetingAnswer/refusalAnswer trước.
            }
        }

        // Câu hỏi gợi ý phải liên quan tới chủ đề vừa hỏi, để member bấm là hỏi tiếp được.
        List<String> followUps = switch (intent) {
            case REST -> vi
                    ? List.of("Nên nghỉ bao lâu giữa các hiệp của " + exerciseName + "?",
                            "Tập " + exerciseName + " mấy buổi mỗi tuần thì hợp lý?")
                    : List.of("What rest should I take between sets of " + name + "?",
                            "How many sessions of " + name + " per week is right?");
            case WARM_UP -> vi
                    ? List.of("Khởi động bao lâu trước " + exerciseName + "?",
                            "Có cần giãn cơ sau khi tập " + exerciseName + " không?")
                    : List.of("How long should I warm up before " + name + "?",
                            "Should I stretch after " + name + "?");
            case DEPTH -> vi
                    ? List.of("Độ sâu nào được tính là chuẩn cho " + exerciseName + "?",
                            "Làm sao để xuống sâu hơn mà không mất tư thế?")
                    : List.of("What depth counts as clean for " + name + "?",
                            "How do I get deeper without losing position?");
            case TEMPO -> vi
                    ? List.of("Nhịp độ nào là hợp lý khi tập " + exerciseName + "?",
                            "Làm sao kiểm soát nhịp độ khi tập " + exerciseName + "?")
                    : List.of("What tempo should I use on " + name + "?",
                            "How do I control my tempo on " + name + "?");
            case LOAD -> vi
                    ? List.of("Biến thể dễ hơn của " + exerciseName + " là gì?",
                            "Khi nào thì nên tăng độ khó của " + exerciseName + "?")
                    : List.of("What is an easier variation of " + name + "?",
                            "When should I make " + name + " harder?");
            case PAIN -> vi
                    ? List.of("Đau này có bình thường không?",
                            "Làm sao tập " + exerciseName + " mà không đau?")
                    : List.of("Is this pain normal?",
                            "How can I train " + name + " without pain?");
            case BREATHING -> vi
                    ? List.of("Khi nào thì nên thở ra trong " + exerciseName + "?",
                            "Làm sao để không nín thở khi gắng sức?")
                    : List.of("When should I exhale on " + name + "?",
                            "How do I stop holding my breath under effort?");
            case PROGRESSION -> vi
                    ? List.of("Bao lâu thì nên tăng độ khó của " + exerciseName + "?",
                            "Tập " + exerciseName + " mấy buổi mỗi tuần thì tiến bộ?")
                    : List.of("When should I progress " + name + "?",
                            "How many sessions of " + name + " per week to improve?");
            case FORM_ERROR -> vi
                    ? List.of("Vì sao lỗi tư thế của tôi xảy ra ở " + exerciseName + "?",
                            "Lỗi này nghĩa là gì?")
                    : List.of("Why do my form errors happen in " + name + "?",
                            "What does this error mean?");
            case TECHNIQUE -> vi
                    ? List.of("Làm sao để sửa lỗi tư thế ở hiệp gần nhất?",
                            "Có bài tập bổ trợ nào giúp " + exerciseName + " không?")
                    : List.of("How do I fix the form issue detected in my last set?",
                            "Any accessory drill that helps " + name + "?");
            case GREETING, OFF_TOPIC -> vi
                    ? List.of("Làm sao khởi động cho " + exerciseName + "?",
                            "Nên nghỉ bao lâu giữa các hiệp của " + exerciseName + "?")
                    : List.of("How do I warm up for " + name + "?",
                            "What rest should I take between sets of " + name + "?");
        };

        return new AnswerResponse(causes, tip, followUps);
    }

    /**
     * Câu trả lời cho lời chào hỏi ngắn.
     *
     * @param vietnamese member hỏi bằng tiếng Việt
     * @param exercise   bài tập đang mở
     * @return câu trả lời thân thiện, mời hỏi tiếp về động tác
     */
    private AnswerResponse greetingAnswer(boolean vietnamese, Exercise exercise) {
        String name = exercise.getName();
        if (vietnamese) {
            return new AnswerResponse(
                    List.of(new LikelyCause(
                            "Xin chào! Tôi là huấn luyện viên AI về động tác",
                            "Tôi có thể giải thích lỗi tư thế, cách sửa kỹ thuật, khởi động, độ sâu, "
                                    + "nhịp độ hay thời gian nghỉ cho " + name + ".")),
                    "Mẹo: hỏi cụ thể về một khớp hoặc một lỗi bạn thấy để tôi tư vấn chính xác hơn.",
                    List.of("Vì sao lỗi tư thế của tôi xảy ra ở " + name + "?",
                            "Làm sao khởi động cho " + name + "?"));
        }
        return new AnswerResponse(
                List.of(new LikelyCause(
                        "Hi! I'm your AI form coach",
                        "I can explain form errors, how to fix technique, warm-ups, depth, tempo or rest for "
                                + name + ".")),
                "Tip: ask about a specific joint or the error you saw so I can be precise.",
                List.of("Why do my form errors happen in " + name + "?",
                        "How do I warm up for " + name + "?"));
    }

    /**
     * Từ chối lịch sự khi câu hỏi nằm ngoài chủ đề động tác / luyện tập.
     *
     * <p>AI Support là chuyên gia tư vấn về động tác, không trả lời kiến thức
     * chung hay chủ đề khác. Trả về danh sách nguyên nhân rỗng để UI không
     * hiển thị mục "likely causes" giả tạo.
     *
     * @param vietnamese member hỏi bằng tiếng Việt
     * @param exercise   bài tập đang mở
     * @return câu trả lời từ chối lịch sự kèm gợi ý đúng chủ đề
     */
    private AnswerResponse refusalAnswer(boolean vietnamese, Exercise exercise) {
        String name = exercise.getName();
        if (vietnamese) {
            return new AnswerResponse(
                    List.of(),
                    "Xin lỗi, tôi chỉ tư vấn về động tác và kỹ thuật tập luyện, nên chưa thể trả lời câu hỏi này. "
                            + "Bạn thử hỏi về lỗi tư thế, độ sâu, nhịp độ hay thời gian nghỉ của " + name + " nhé.",
                    List.of("Vì sao lỗi tư thế của tôi xảy ra ở " + name + "?",
                            "Làm sao để sửa lỗi tư thế ở hiệp gần nhất?"));
        }
        return new AnswerResponse(
                List.of(),
                "Sorry, I only advise on exercise form and training technique, so I can't answer that one. "
                        + "Try asking about form errors, depth, tempo or rest for " + name + ".",
                List.of("Why do my form errors happen in " + name + "?",
                        "How do I fix the form issue detected in my last set?"));
    }

    /**
     * Tên khớp bằng tiếng Việt.
     *
     * @param joint mã khớp (KNEE / HIP / ...)
     * @return tên khớp tiếng Việt
     */
    private String jointInVietnamese(String joint) {
        String code = joint == null ? "" : joint.trim().toUpperCase(Locale.ROOT);
        return switch (code) {
            case "KNEE" -> "đầu gối";
            case "HIP" -> "hông";
            case "ELBOW" -> "khuỷu tay";
            case "SHOULDER" -> "vai";
            case "WRIST" -> "cổ tay";
            case "ANKLE" -> "cổ chân";
            case "SPINE", "BACK" -> "cột sống";
            case "BODY" -> "cơ thể";
            default -> code.toLowerCase(Locale.ROOT);
        };
    }

    /**
     * Kiểm tra câu hỏi có chứa một trong các từ khoá không.
     *
     * @param lower câu hỏi đã chuyển chữ thường
     * @param words  các từ khoá cần tìm
     */
    private boolean mentions(String lower, String... words) {
        for (String word : words) {
            if (lower.contains(word)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Tìm khớp cơ thể được nhắc tới trong câu hỏi.
     *
     * @param lower câu hỏi đã chuyển chữ thường
     * @param vietnamese trả về tên tiếng Việt hay tiếng Anh
     */
    private String bodyPartIn(String lower, boolean vietnamese) {
        if (vietnamese) {
            for (String part : List.of("vai", "khuỷu", "gối", "hông", "cổ tay", "cổ chân", "lưng", "cổ")) {
                if (lower.contains(part)) {
                    return Character.toUpperCase(part.charAt(0)) + part.substring(1);
                }
            }
            return "Khớp";
        }
        for (String part : List.of("shoulder", "elbow", "knee", "hip", "wrist", "ankle", "back", "neck")) {
            if (lower.contains(part)) {
                return Character.toUpperCase(part.charAt(0)) + part.substring(1);
            }
        }
        return "Joint";
    }

    /** Render câu trả lời thành JSON để client khôi phục lại hội thoại khi mở popup. */
    private String renderAnswerJson(AnswerResponse answer) {
        StringBuilder builder = new StringBuilder();
        builder.append("{\"causes\":[");
        for (int index = 0; index < answer.causes().size(); index += 1) {
            LikelyCause cause = answer.causes().get(index);
            if (index > 0) {
                builder.append(',');
            }
            builder.append("{\"title\":\"").append(escapeJson(cause.title()))
                    .append("\",\"detail\":\"").append(escapeJson(cause.detail()))
                    .append("\"}");
        }
        builder.append("],\"tip\":\"").append(escapeJson(answer.tip()))
                .append("\",\"followUps\":[");
        for (int index = 0; index < answer.followUps().size(); index += 1) {
            if (index > 0) {
                builder.append(',');
            }
            builder.append('"').append(escapeJson(answer.followUps().get(index))).append('"');
        }
        builder.append("]}");
        return builder.toString();
    }

    /** Escape ký tự đặc biệt cho JSON. */
    private String escapeJson(String value) {
        if (value == null) {
            return "";
        }
        StringBuilder builder = new StringBuilder(value.length() + 16);
        for (int index = 0; index < value.length(); index += 1) {
            char character = value.charAt(index);
            switch (character) {
                case '"' -> builder.append("\\\"");
                case '\\' -> builder.append("\\\\");
                case '\n' -> builder.append("\\n");
                case '\r' -> builder.append("\\r");
                case '\t' -> builder.append("\\t");
                default -> {
                    if (character < 0x20) {
                        builder.append(String.format("\\u%04x", (int) character));
                    } else {
                        builder.append(character);
                    }
                }
            }
        }
        return builder.toString();
    }
}
