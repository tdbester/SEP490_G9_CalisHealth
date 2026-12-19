package com.calishealth.service;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Test {@link VoiceCoachTtsService}: cấu hình, cache và gọi Gemini TTS qua một
 * HTTP server cục bộ (không cần mạng thật).
 */
class VoiceCoachTtsServiceTest {

    private HttpServer server;
    private final AtomicReference<String> lastBody = new AtomicReference<>();
    private final AtomicReference<String> lastPath = new AtomicReference<>();
    private final AtomicInteger hits = new AtomicInteger();
    private volatile int status = 200;
    private volatile String responseBody = "{}";

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            hits.incrementAndGet();
            lastPath.set(exchange.getRequestURI().getPath());
            lastBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            respond(exchange, status, responseBody);
        });
        server.start();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    private static void respond(HttpExchange exchange, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        exchange.getResponseBody().write(bytes);
        exchange.close();
    }

    private String baseUrl() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    private VoiceCoachTtsService service(String apiKey, String model, boolean enabled) {
        return new VoiceCoachTtsService(apiKey, model, baseUrl(), 5, enabled);
    }

    private static String audioResponse(byte[] audio) {
        String data = Base64.getEncoder().encodeToString(audio);
        return "{\"candidates\":[{\"content\":{\"parts\":[{\"inlineData\":"
                + "{\"mimeType\":\"audio/wav\",\"data\":\"" + data + "\"}}]}}]}";
    }

    @Test
    @DisplayName("isConfigured: cần cả cờ enabled và API key")
    void configuredRequiresKeyAndFlag() {
        assertThat(service("key", "model", true).isConfigured()).isTrue();
        assertThat(service("", "model", true).isConfigured()).isFalse();
        assertThat(service("  ", "model", true).isConfigured()).isFalse();
        assertThat(service("key", "model", false).isConfigured()).isFalse();
    }

    @Test
    @DisplayName("defaultVoiceFor: tiếng Anh dùng Puck, còn lại dùng Kore")
    void defaultVoices() {
        VoiceCoachTtsService service = service("key", "model", true);

        assertThat(service.defaultVoiceFor("en")).isEqualTo("Puck");
        assertThat(service.defaultVoiceFor(" EN-us ")).isEqualTo("Puck");
        assertThat(service.defaultVoiceFor("vi")).isEqualTo("Kore");
        assertThat(service.defaultVoiceFor(null)).isEqualTo("Kore");
    }

    @Test
    @DisplayName("synthesize: tắt hoặc text rỗng -> null, không gọi mạng")
    void synthesizeSkipsWhenDisabledOrEmpty() {
        assertThat(service("key", "model", false).synthesize("Xin chào", "vi")).isNull();
        assertThat(service("key", "model", true).synthesize(null, "vi")).isNull();
        assertThat(service("key", "model", true).synthesize("   ", "vi")).isNull();
        assertThat(hits.get()).isZero();
    }

    @Test
    @DisplayName("synthesize: gọi Gemini, giải mã base64 và cache theo câu")
    void synthesizeCallsAndCaches() {
        byte[] audio = {1, 2, 3, 4, 5};
        responseBody = audioResponse(audio);
        VoiceCoachTtsService service = service("my-key", "tts-model", true);

        assertThat(service.synthesize("  Xin chào  ", "vi")).containsExactly(audio);
        assertThat(service.cachedCount()).isEqualTo(1);
        assertThat(lastPath.get()).isEqualTo("/v1beta/models/tts-model:generateContent");
        assertThat(lastBody.get()).contains("Xin chào").contains("\"Kore\"");
        assertThat(hits.get()).isEqualTo(1);

        // Lần thứ hai lấy từ cache, không gọi lại API.
        assertThat(service.synthesize("Xin chào", "vi")).containsExactly(audio);
        assertThat(hits.get()).isEqualTo(1);
    }

    @Test
    @DisplayName("synthesize: ngôn ngữ khác nhau là cache key khác nhau")
    void cacheKeyIncludesLanguage() {
        responseBody = audioResponse(new byte[]{9});
        VoiceCoachTtsService service = service("key", "model", true);

        service.synthesize("Hello", "vi");
        service.synthesize("Hello", "en");

        assertThat(hits.get()).isEqualTo(2);
        assertThat(service.cachedCount()).isEqualTo(2);
    }

    @Test
    @DisplayName("synthesize: response thiếu audio -> null và không cache")
    void synthesizeWithoutAudio() {
        responseBody = "{\"candidates\":[{\"content\":{\"parts\":[{}]}}]}";
        VoiceCoachTtsService service = service("key", "model", true);

        assertThat(service.synthesize("Xin chào", "vi")).isNull();
        assertThat(service.cachedCount()).isZero();
    }

    @Test
    @DisplayName("synthesize: response rỗng hoặc JSON hỏng -> null")
    void synthesizeWithBadResponse() {
        VoiceCoachTtsService service = service("key", "model", true);

        responseBody = "   ";
        assertThat(service.synthesize("A", "vi")).isNull();

        responseBody = "not-json";
        assertThat(service.synthesize("B", "vi")).isNull();
    }

    @Test
    @DisplayName("synthesize: base64 hỏng -> null")
    void synthesizeWithInvalidBase64() {
        responseBody = "{\"candidates\":[{\"content\":{\"parts\":[{\"inlineData\":{\"data\":\"@@@\"}}]}}]}";
        VoiceCoachTtsService service = service("key", "model", true);

        assertThat(service.synthesize("Xin chào", "vi")).isNull();
        assertThat(service.cachedCount()).isZero();
    }

    @Test
    @DisplayName("synthesize: lỗi HTTP -> null, không ném exception")
    void synthesizeHandlesHttpError() {
        status = 500;
        responseBody = "{\"error\":\"boom\"}";
        VoiceCoachTtsService service = service("key", "model", true);

        assertThat(service.synthesize("Xin chào", "vi")).isNull();
        assertThat(service.cachedCount()).isZero();
    }

    @Test
    @DisplayName("payload JSON: escape nháy, backslash, xuống dòng và ký tự điều khiển")
    void payloadEscapesText() {
        responseBody = audioResponse(new byte[]{1});
        VoiceCoachTtsService service = service("key", "model", true);

        service.synthesize("a\"b\\c\nd\re\tf\u0001g", "vi");

        String body = lastBody.get();
        assertThat(body).contains("a\\\"b\\\\c\\nd\\re\\tf\\u0001g");
    }

    @Test
    @DisplayName("model rỗng -> dùng model mặc định")
    void blankModelFallsBackToDefault() {
        responseBody = audioResponse(new byte[]{1});
        VoiceCoachTtsService service = service("key", "   ", true);

        service.synthesize("Xin chào", "vi");

        assertThat(lastPath.get()).isEqualTo("/v1beta/models/gemini-3.8-flash-tts:generateContent");
    }
}
