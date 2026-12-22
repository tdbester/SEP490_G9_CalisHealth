package com.calishealth.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Tach huong dan bai tap thanh tung buoc.
 *
 * <p>Loi that: bai EX_244 co huong dan la mot doan van lien (khong co xuong dong),
 * nen man chi tiet hien tat ca trong "Buoc 1".</p>
 */
class GuideTextTest {

    @Test
    void splitsOneParagraphIntoSentences() {
        List<String> steps = GuideText.split(
                "Start in a plank. Push your chest away from the floor. Return slowly.");

        assertThat(steps).containsExactly(
                "Start in a plank.",
                "Push your chest away from the floor.",
                "Return slowly.");
    }

    @Test
    void keepsExistingLineBreaksAsStepBoundaries() {
        List<String> steps = GuideText.split("Step one.\nStep two.\n\nStep three.");

        assertThat(steps).containsExactly("Step one.", "Step two.", "Step three.");
    }

    @Test
    void doesNotSplitDecimalsOrAbbreviations() {
        List<String> steps = GuideText.split(
                "Hold 1.5 seconds at the top, e.g. with elbows locked. Then lower.");

        assertThat(steps).containsExactly(
                "Hold 1.5 seconds at the top, e.g. with elbows locked.",
                "Then lower.");
    }

    @Test
    void keepsExclamationAndQuestionMarks() {
        List<String> steps = GuideText.split("Brace your core! Ready? Go now.");

        assertThat(steps).containsExactly("Brace your core!", "Ready?", "Go now.");
    }

    @Test
    void returnsEmptyForBlankInput() {
        assertThat(GuideText.split(null)).isEmpty();
        assertThat(GuideText.split("   ")).isEmpty();
    }
}
