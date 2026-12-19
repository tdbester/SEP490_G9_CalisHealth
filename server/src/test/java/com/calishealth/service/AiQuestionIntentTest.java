package com.calishealth.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Kiểm tra phân loại ý định câu hỏi cho AI Support. */
class AiQuestionIntentTest {

    @Test
    @DisplayName("cau hoi ve nghi -> REST")
    void detectsRest() {
        assertThat(AiQuestionIntent.detect("How long should I rest between sets?"))
                .isEqualTo(AiQuestionIntent.REST);
        assertThat(AiQuestionIntent.detect("nên nghỉ bao lâu giữa các hiệp?"))
                .isEqualTo(AiQuestionIntent.REST);
    }

    @Test
    @DisplayName("cau hoi ve khoi dong -> WARM_UP (ca khong dau)")
    void detectsWarmUp() {
        assertThat(AiQuestionIntent.detect("How do I warm up for squat?"))
                .isEqualTo(AiQuestionIntent.WARM_UP);
        assertThat(AiQuestionIntent.detect("lam sao khoi dong cho bai nay"))
                .isEqualTo(AiQuestionIntent.WARM_UP);
    }

    @Test
    @DisplayName("cau hoi ve do sau / nhip do / tai trong")
    void detectsDepthTempoLoad() {
        assertThat(AiQuestionIntent.detect("my depth is too shallow"))
                .isEqualTo(AiQuestionIntent.DEPTH);
        assertThat(AiQuestionIntent.detect("my tempo is too fast"))
                .isEqualTo(AiQuestionIntent.TEMPO);
        assertThat(AiQuestionIntent.detect("the load is too heavy"))
                .isEqualTo(AiQuestionIntent.LOAD);
    }

    @Test
    @DisplayName("cau hoi vi sao loi -> FORM_ERROR")
    void detectsFormError() {
        assertThat(AiQuestionIntent.detect("why do my knees cave in?"))
                .isEqualTo(AiQuestionIntent.FORM_ERROR);
        assertThat(AiQuestionIntent.detect("vì sao lỗi tư thế của tôi xảy ra?"))
                .isEqualTo(AiQuestionIntent.FORM_ERROR);
    }

    @Test
    @DisplayName("cau hoi ve dau -> PAIN")
    void detectsPain() {
        assertThat(AiQuestionIntent.detect("my shoulder hurts when I press"))
                .isEqualTo(AiQuestionIntent.PAIN);
        assertThat(AiQuestionIntent.detect("tôi bị đau gối khi squat"))
                .isEqualTo(AiQuestionIntent.PAIN);
    }

    @Test
    @DisplayName("cach sua / ky thuat -> TECHNIQUE")
    void detectsTechnique() {
        assertThat(AiQuestionIntent.detect("how do I fix my form?"))
                .isEqualTo(AiQuestionIntent.TECHNIQUE);
        assertThat(AiQuestionIntent.detect("làm sao cải thiện kỹ thuật push up?"))
                .isEqualTo(AiQuestionIntent.TECHNIQUE);
    }

    @Test
    @DisplayName("cau hoi ve tho / tien bo")
    void detectsBreathingAndProgression() {
        assertThat(AiQuestionIntent.detect("how should I breathe during push ups?"))
                .isEqualTo(AiQuestionIntent.BREATHING);
        assertThat(AiQuestionIntent.detect("how many days a week should I train to progress?"))
                .isEqualTo(AiQuestionIntent.PROGRESSION);
        assertThat(AiQuestionIntent.detect("khi nào thì tôi lên cấp?"))
                .isEqualTo(AiQuestionIntent.PROGRESSION);
    }

    @Test
    @DisplayName("chi co ky hieu -> OFF_TOPIC")
    void symbolsOnlyIsOffTopic() {
        assertThat(AiQuestionIntent.detect("???"))
                .isEqualTo(AiQuestionIntent.OFF_TOPIC);
    }

    @Test
    @DisplayName("chao hoi ngan -> GREETING")
    void detectsGreeting() {
        assertThat(AiQuestionIntent.detect("hi"))
                .isEqualTo(AiQuestionIntent.GREETING);
        assertThat(AiQuestionIntent.detect("cảm ơn bạn"))
                .isEqualTo(AiQuestionIntent.GREETING);
    }

    @Test
    @DisplayName("cau hoi ngoai chu de -> OFF_TOPIC")
    void detectsOffTopic() {
        assertThat(AiQuestionIntent.detect("what is the capital of France?"))
                .isEqualTo(AiQuestionIntent.OFF_TOPIC);
        assertThat(AiQuestionIntent.detect("how do I cook pasta?"))
                .isEqualTo(AiQuestionIntent.OFF_TOPIC);
        assertThat(AiQuestionIntent.detect(""))
                .isEqualTo(AiQuestionIntent.OFF_TOPIC);
        assertThat(AiQuestionIntent.detect(null))
                .isEqualTo(AiQuestionIntent.OFF_TOPIC);
    }

    @Test
    @DisplayName("\"hi\" khong bi nham khi nam trong tu khac")
    void doesNotMatchHiInsideWords() {
        // "this" chứa "hi" nhưng không phải lời chào.
        assertThat(AiQuestionIntent.detect("this is my squat form"))
                .isEqualTo(AiQuestionIntent.TECHNIQUE);
    }
}
