package com.calishealth.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Duration;
import java.util.Base64;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Map;

/**
 * Sinh giọng nói cho "voice coach" (huấn luyện viên giọng nói) khi máy member
 * KHÔNG có giọng đọc đúng ngôn ngữ.
 *
 * <p>VÌ SAO CẦN:
 * <ul>
 *   <li>Web Speech API của trình duyệt chỉ đọc được bằng giọng đã cài trên máy.
 *       Nhiều máy Windows mới chỉ có {@code en-US} -> chữ tiếng Việt bị đọc bằng
 *       giọng tiếng Anh, phát âm sai nghĩa.</li>
 *   <li>Member không nên phải tự cài gói giọng của hệ điều hành. Server đã có
 *       sẵn Gemini API key (free tier) nên có thể tự sinh audio tiếng Việt.</li>
 * </ul>
 *
 * <p>QUOTA — vì sao phải CACHE:
 * <ul>
 *   <li>Gemini free tier chỉ cho ~3 request/phút cho model TTS.</li>
 *   <li>Voice coach nói liên tục trong buổi tập (mỗi rep lại một câu) -> gọi
 *       API mỗi lần sẽ vô tình đụng quota ngay.</li>
 *   <li>Nội dung voice coach là HỮU HẠN (một bộ câu cố định theo i18n key +
 *       ngôn ngữ) -> cache theo (lang, voice, text) là đủ, không cần DB.</li>
 * </ul>
 *
 * <p>Cache dùng map trong bộ nhớ. Mỗi entry là audio WAV base64 (~200-400 KB).
 * Bộ câu của voice coach rất nhỏ (vài chục câu x 2 ngôn ngữ) nên tổng dung lượng
 * cache chỉ vài MB — không cần đưa vào database.
 */
@Service
@Slf4j
public class VoiceCoachTtsService {

    /** Đường dẫn sinh audio của Gemini. */
    private static final String TTS_PATH = "/v1beta/models/{model}:generateContent";

    /**
     * Giọng mặc định theo ngôn ngữ.
     *
     * <p>Gemini dùng tên giọng ("Kore", "Puck", ...) chứ không phải mã BCP-47.
     * Các giọng này đọc được tiếng Việt (Google đã huấn luyện đa ngôn ngữ).
     */
    private static final String DEFAULT_VOICE_VI = "Kore";
    private static final String DEFAULT_VOICE_EN = "Puck";

    /** Cache audio theo khóa "lang|voice|text". */
    private final Map<String, byte[]> cache = new ConcurrentHashMap<>();

    private final RestClient restClient;
    private final String apiKey;
    private final String model;
    private final boolean enabled;

    public VoiceCoachTtsService(
            @Value("${app.gemini.api-key:}") String apiKey,
            @Value("${app.gemini.tts-model:gemini-3.8-flash-tts}") String model,
            @Value("${app.gemini.base-url:https://generativelanguage.googleapis.com}") String baseUrl,
            @Value("${app.gemini.timeout-seconds:45}") int timeoutSeconds,
            @Value("${app.voice-coach.tts-enabled:true}") boolean enabled
    ) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model == null || model.isBlank() ? "gemini-3.8-flash-tts" : model.trim();
        this.enabled = enabled && !this.apiKey.isBlank();

        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        Duration timeout = Duration.ofSeconds(Math.max(5, timeoutSeconds));
        requestFactory.setConnectTimeout(timeout);
        requestFactory.setReadTimeout(timeout);
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
    }

    /** Server có thể sinh giọng nói không (cần Gemini API key). */
    public boolean isConfigured() {
        return enabled;
    }

    /** Số câu đã cache (để debug/log). */
    public int cachedCount() {
        return cache.size();
    }

    /**
     * Giọng mặc định cho một ngôn ngữ.
     *
     * @param lang mã ngôn ngữ ứng dụng ("vi" / "en")
     */
    public String defaultVoiceFor(String lang) {
        String code = lang == null ? "" : lang.trim().toLowerCase(Locale.ROOT);
        return code.startsWith("en") ? DEFAULT_VOICE_EN : DEFAULT_VOICE_VI;
    }

    /**
     * Sinh audio WAV cho một câu.
     *
     * @param text câu cần đọc (đã đúng ngôn ngữ hiển thị)
     * @param lang mã ngôn ngữ ứng dụng ("vi" / "en")
     * @return dữ liệu WAV, hoặc null nếu không sinh được
     */
    public byte[] synthesize(String text, String lang) {
        if (!enabled || text == null || text.isBlank()) {
            return null;
        }
        String content = text.trim();
        String voice = defaultVoiceFor(lang);
        String key = lang + "|" + voice + "|" + content;

        byte[] cached = cache.get(key);
        if (cached != null) {
            return cached;
        }

        byte[] audio = callGemini(content, voice);
        if (audio != null && audio.length > 0) {
            cache.put(key, audio);
        }
        return audio;
    }

    /** Gọi Gemini TTS và giải mã base64 -> bytes. */
    private byte[] callGemini(String text, String voice) {
        String payload = """
                {
                  "contents": [{"parts": [{"text": %s}]}],
                  "generationConfig": {
                    "responseModalities": ["AUDIO"],
                    "speechConfig": {
                      "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "%s"}}
                    }
                  }
                }
                """.formatted(jsonEscape(text), jsonEscape(voice));

        try {
            String response = restClient.post()
                    .uri(TTS_PATH, model)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("x-goog-api-key", apiKey)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(String.class);
            return extractAudio(response);
        } catch (RestClientException exception) {
            log.warn("Gemini TTS request failed: {}", exception.getMessage());
            return null;
        }
    }

    /**
     * Rút phần audio (base64) ra khỏi response JSON của Gemini.
     *
     * <p>Response có dạng:
     * {@code {"candidates":[{"content":{"parts":[{"inlineData":{"mimeType":"audio/wav","data":"<base64>"}}]}}]}}
     */
    private byte[] extractAudio(String response) {
        if (response == null || response.isBlank()) {
            return null;
        }
        try {
            tools.jackson.databind.JsonNode root =
                    tools.jackson.databind.json.JsonMapper.builder().build().readTree(response);
            tools.jackson.databind.JsonNode part =
                    root.path("candidates").path(0).path("content").path("parts").path(0);
            String data = part.path("inlineData").path("data").asText("");
            if (data.isBlank()) {
                log.warn("Gemini TTS returned no audio data");
                return null;
            }
            return Base64.getDecoder().decode(data);
        } catch (Exception exception) {
            log.warn("Could not parse Gemini TTS response", exception);
            return null;
        }
    }

    /** Escape chuỗi để nhúng vào JSON (escape backslash và dấu nháy). */
    private String jsonEscape(String value) {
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
