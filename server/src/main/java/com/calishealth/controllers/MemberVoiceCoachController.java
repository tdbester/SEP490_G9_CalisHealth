package com.calishealth.controllers;

import com.calishealth.service.VoiceCoachTtsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.Map;

/**
 * Voice coach — sinh giọng nói tiếng Việt / tiếng Anh phía server.
 *
 * <p>Được dùng KHI MÁY MEMBER KHÔNG CÓ giọng đọc đúng ngôn ngữ. Web Speech API
 * của trình duyệt chỉ phát được bằng giọng đã cài sẵn trên máy (nhiều máy
 * Windows chỉ có {@code en-US}), nên chữ tiếng Việt bị đọc sai phát âm. Server
 * đã có Gemini API key nên tự sinh audio chuẩn tiếng Việt.
 *
 * <p>Audio được cache theo nội dung câu (bộ câu voice coach là hữu hạn) nên
 * không vượt quota của Gemini free tier.
 */
@RestController
@RequestMapping("/api/member/voice-coach")
@RequiredArgsConstructor
@Tag(name = "Member Voice Coach", description = "Sinh giọng nói cho voice coach khi máy không có giọng đọc")
public class MemberVoiceCoachController {

    private final VoiceCoachTtsService tts;

    @Operation(summary = "Kiểm tra server có sinh được giọng nói không",
            description = "Trả về true nếu server đã cấu hình TTS để sinh audio cho voice coach")
    @GetMapping("/available")
    public Map<String, Object> available() {
        return Map.of(
                "available", tts.isConfigured(),
                "cachedPhrases", tts.cachedCount());
    }

    /**
     * Sinh audio WAV cho một câu.
     *
     * <p>Trả về {@code audio/wav} để trình duyệt phát trực tiếp bằng
     * {@code URL.createObjectURL(blob)}.
     */
    @Operation(summary = "Sinh audio cho câu thoại voice coach",
            description = "Trả về file WAV để phát trong trình duyệt. Có cache theo nội dung câu.")
    @PostMapping(value = "/speak", produces = MediaType.APPLICATION_OCTET_STREAM_VALUE)
    public ResponseEntity<byte[]> speak(@RequestBody SpeakRequest request) {
        String text = request.text() == null ? "" : request.text().trim();
        if (text.isEmpty()) {
            return ResponseEntity.badRequest().build();
        }
        if (text.length() > 500) {
            // Chặn câu quá dài -> tránh tạo audio cực lớn và lạm dụng endpoint.
            text = text.substring(0, 500);
        }
        byte[] audio = tts.synthesize(text, request.lang());
        if (audio == null || audio.length == 0) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
        }
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("audio/wav"))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
                .body(audio);
    }

    /**
     * Body của request sinh audio.
     *
     * @param text câu cần đọc
     * @param lang mã ngôn ngữ ứng dụng ("vi" / "en")
     */
    public record SpeakRequest(String text, String lang) {}
}
