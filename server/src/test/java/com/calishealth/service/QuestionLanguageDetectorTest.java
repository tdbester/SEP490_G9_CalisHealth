package com.calishealth.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiểm thử việc nhận diện ngôn ngữ câu hỏi của AI Support.
 *
 * <p>AI Support chỉ hỗ trợ 2 ngôn ngữ: tiếng Anh và tiếng Việt. Câu hỏi viết
 * bằng ngôn ngữ nào thì AI trả lời bằng chính ngôn ngữ đó.
 */
class QuestionLanguageDetectorTest {

    @Test
    @DisplayName("Cau hoi tieng Viet co duoc nhan dien dung")
    void detectsVietnamese() {
        assertThat(QuestionLanguageDetector.detect("Tại sao tôi bị đau gối khi squat?"))
                .isEqualTo(QuestionLanguageDetector.VIETNAMESE);
        assertThat(QuestionLanguageDetector.detect("Tôi nên làm gì để tập đúng khuỷu tay?"))
                .isEqualTo(QuestionLanguageDetector.VIETNAMESE);
        assertThat(QuestionLanguageDetector.detect("Bài tập này có tốt cho lưng không?"))
                .isEqualTo(QuestionLanguageDetector.VIETNAMESE);
        assertThat(QuestionLanguageDetector.isVietnamese("Giúp tôi giải thích lỗi tư thế"))
                .isTrue();
    }

    @Test
    @DisplayName("Cau hoi tieng Anh co duoc nhan dien dung")
    void detectsEnglish() {
        assertThat(QuestionLanguageDetector.detect("Why does my knee hurt during squats?"))
                .isEqualTo(QuestionLanguageDetector.ENGLISH);
        assertThat(QuestionLanguageDetector.detect("How do I improve my squat depth?"))
                .isEqualTo(QuestionLanguageDetector.ENGLISH);
        assertThat(QuestionLanguageDetector.detect("Is my form correct for push ups?"))
                .isEqualTo(QuestionLanguageDetector.ENGLISH);
        assertThat(QuestionLanguageDetector.isVietnamese("Why do my knees cave in?"))
                .isFalse();
    }

    @Test
    @DisplayName("Cau hoi khong ro mac dinh la tieng Anh")
    void defaultsToEnglish() {
        assertThat(QuestionLanguageDetector.detect(null)).isEqualTo(QuestionLanguageDetector.ENGLISH);
        assertThat(QuestionLanguageDetector.detect("")).isEqualTo(QuestionLanguageDetector.ENGLISH);
        assertThat(QuestionLanguageDetector.detect("   ")).isEqualTo(QuestionLanguageDetector.ENGLISH);
        assertThat(QuestionLanguageDetector.detect("???")).isEqualTo(QuestionLanguageDetector.ENGLISH);
        assertThat(QuestionLanguageDetector.detect("123")).isEqualTo(QuestionLanguageDetector.ENGLISH);
    }

    @Test
    @DisplayName("Cau hoi tieng Viet khong dau van nhan dien duoc")
    void detectsVietnameseWithoutDiacritics() {
        assertThat(QuestionLanguageDetector.detect("tai sao toi bi dau goi khi squat"))
                .isEqualTo(QuestionLanguageDetector.VIETNAMESE);
        assertThat(QuestionLanguageDetector.detect("lam sao de tap dung khuyu tay"))
                .isEqualTo(QuestionLanguageDetector.VIETNAMESE);
    }

    @Test
    @DisplayName("Chuan hoa bo dau tieng Viet")
    void normalizeRemovesDiacritics() {
        assertThat(QuestionLanguageDetector.normalize("Tại sao đau gối?")).isEqualTo("tai sao dau goi");
        assertThat(QuestionLanguageDetector.normalize("Đầu gối")).isEqualTo("dau goi");
        assertThat(QuestionLanguageDetector.normalize(null)).isEmpty();
        assertThat(QuestionLanguageDetector.normalize("Hello, World!")).isEqualTo("hello world");
    }

    @Test
    @DisplayName("Ten ngon nữ dùng cho system prompt")
    void languageName() {
        assertThat(QuestionLanguageDetector.languageName(QuestionLanguageDetector.VIETNAMESE))
                .isEqualTo("Vietnamese");
        assertThat(QuestionLanguageDetector.languageName(QuestionLanguageDetector.ENGLISH))
                .isEqualTo("English");
    }
}
