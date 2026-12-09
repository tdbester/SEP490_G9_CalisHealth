package com.calishealth.service;

import com.calishealth.dtos.ProgressionRuleDtos.SetResultInput;
import com.calishealth.service.ProgressionRuleService.Outcome;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ProgressionRuleEvaluationTest {
    private static SetResultInput reps(int total, int clean) {
        return new SetResultInput(total, clean, 0, 0);
    }

    private static SetResultInput hold(int total, int clean) {
        return new SetResultInput(0, 0, total, clean);
    }

    @Test
    void everySetMustReachTheRequiredRepsNotJustTheTotal() {
        // 4 sets x 12 reps required: one set of 48 clean reps must not pass.
        Outcome single = ProgressionRuleService.evaluate("REPS", 4, 12, null, new BigDecimal("80"), List.of(reps(48, 48)));
        assertThat(single.passed()).isFalse();
        assertThat(single.qualifyingSets()).isEqualTo(1);

        Outcome full = ProgressionRuleService.evaluate("REPS", 4, 12, null, new BigDecimal("80"),
                List.of(reps(12, 12), reps(12, 12), reps(13, 12), reps(12, 12)));
        assertThat(full.passed()).isTrue();
        assertThat(full.qualifyingSets()).isEqualTo(4);
    }

    @Test
    void cleanRateIsRecomputedFromCountsAndComparedToTheThreshold() {
        List<SetResultInput> sets = List.of(reps(10, 8), reps(10, 7)); // 15/20 = 75%
        assertThat(ProgressionRuleService.rate("REPS", sets)).isEqualByComparingTo("75");
        assertThat(ProgressionRuleService.evaluate("REPS", 2, 7, null, new BigDecimal("80"), sets).passed()).isFalse();
        assertThat(ProgressionRuleService.evaluate("REPS", 2, 7, null, new BigDecimal("75"), sets).passed()).isTrue();
    }

    @Test
    void holdExercisesAreMeasuredInSecondsPerSet() {
        List<SetResultInput> sets = List.of(hold(40, 36), hold(35, 30)); // 66/75 = 88%
        assertThat(ProgressionRuleService.evaluate("HOLD", 2, null, 30, new BigDecimal("80"), sets).passed()).isTrue();
        assertThat(ProgressionRuleService.evaluate("HOLD", 2, null, 44, new BigDecimal("80"), sets).passed()).isFalse();
    }

    @Test
    void holdSetNeedsSeventyPercentOfRequiredCleanSecondsNotTotalSeconds() {
        // Required 30s means at least 21 clean seconds; total held time alone does not qualify.
        List<SetResultInput> sets = List.of(hold(40, 20));

        Outcome outcome = ProgressionRuleService.evaluate("HOLD", 1, null, 30, new BigDecimal("80"), sets);

        assertThat(outcome.qualifyingSets()).isEqualTo(0);
        assertThat(outcome.passed()).isFalse();
    }

    @Test
    void holdSetQualifiesAtSeventyPercentOfRequiredCleanSeconds() {
        // A 30s target qualifies at ceil(30 * 0.70) = 21 clean seconds.
        List<SetResultInput> sets = List.of(hold(30, 21));

        Outcome outcome = ProgressionRuleService.evaluate("HOLD", 1, null, 30, new BigDecimal("80"), sets);

        assertThat(outcome.qualifyingSets()).isEqualTo(1);
        assertThat(outcome.passed()).isTrue();
    }

    @Test
    void holdNeedsFullDurationEvenWithEnoughCleanSeconds() {
        Outcome outcome = ProgressionRuleService.evaluate("HOLD", 1, null, 30,
                new BigDecimal("80"), List.of(hold(21, 21)));
        assertThat(outcome.passed()).isFalse();
    }

    @Test
    void holdCanTakeExtraTimeAndStillReportsActualCleanRate() {
        Outcome outcome = ProgressionRuleService.evaluate("HOLD", 1, null, 30,
                new BigDecimal("80"), List.of(hold(40, 21)));
        assertThat(outcome.passed()).isTrue();
        assertThat(outcome.cleanRate()).isEqualByComparingTo("52.5");
    }

    @Test
    void holdRoundsFractionalCleanTargetsUp() {
        assertThat(ProgressionRuleService.evaluate("HOLD", 1, null, 31,
                null, List.of(hold(31, 21))).passed()).isFalse();
        assertThat(ProgressionRuleService.evaluate("HOLD", 1, null, 31,
                null, List.of(hold(31, 22))).passed()).isTrue();
    }

    @Test
    void noSamplesMeansNotJudgedRatherThanPassOrFail() {
        assertThat(ProgressionRuleService.rate("REPS", List.of(reps(0, 0)))).isNull();
        Outcome outcome = ProgressionRuleService.evaluate("REPS", 1, 5, null, new BigDecimal("80"), List.of(reps(0, 0)));
        assertThat(outcome.passed()).isFalse();
        assertThat(outcome.cleanRate()).isNull();
    }

    // ------------------------------------------------------------- "làm lại set"

    @Test
    void averageFormScoreAveragesOnlyTheSetsThatCarryAScore() {
        List<SetResultInput> sets = List.of(
                new SetResultInput(1, 12, 10, 0, 0, new BigDecimal("80")),
                new SetResultInput(2, 12, 12, 0, 0, new BigDecimal("100")),
                new SetResultInput(3, 12, 12, 0, 0, null));

        // (80 + 100) / 2 = 90 — set không gửi điểm thì bỏ qua, không tính 0.
        assertThat(ProgressionRuleService.averageFormScore(sets)).isEqualByComparingTo("90");
    }

    @Test
    void averageFormScoreIsNullWhenNoSetCarriesAScore() {
        assertThat(ProgressionRuleService.averageFormScore(List.of(reps(12, 12), reps(12, 12)))).isNull();
        assertThat(ProgressionRuleService.averageFormScore(List.of())).isNull();
    }

    @Test
    void redoSetKeepsOnlyTheLatestAttemptBecauseTheClientOverwritesTheSameSetNumber() {
        // Member làm lại set 2: client gửi set 2 với kết quả MỚI (ghi đè lần cũ).
        // Server chỉ nhận danh sách set đã ghi đè -> số đếm và điểm đều của lần mới.
        List<SetResultInput> sets = List.of(
                new SetResultInput(1, 12, 10, 0, 0, new BigDecimal("80")),
                new SetResultInput(2, 12, 12, 0, 0, new BigDecimal("95")));

        // 22 rep sạch / 24 rep = 91.667% (làm tròn 3 chữ số).
        assertThat(ProgressionRuleService.rate("REPS", sets)).isEqualByComparingTo("91.667");
        assertThat(ProgressionRuleService.averageFormScore(sets)).isEqualByComparingTo("87.5");
        // Chỉ set 2 đạt 12 rep sạch -> 1 set đạt yêu cầu.
        assertThat(ProgressionRuleService.evaluate("REPS", 2, 12, null, new BigDecimal("80"), sets).qualifyingSets())
                .isEqualTo(1);
    }
}
