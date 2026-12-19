package com.calishealth.service;

import com.calishealth.models.WeeklyRhythmRule;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Test tiện ích nhịp tuần: bitmask thứ trong tuần và mốc tuần. */
class WeeklyRhythmTest {

    @Test
    @DisplayName("weekStart / weekEnd bao quanh ngày bất kỳ")
    void weekBounds() {
        LocalDate wednesday = LocalDate.of(2026, 12, 16);

        assertThat(WeeklyRhythm.weekStart(wednesday)).isEqualTo(LocalDate.of(2026, 12, 14));
        assertThat(WeeklyRhythm.weekEnd(wednesday)).isEqualTo(LocalDate.of(2026, 12, 20));
        assertThat(WeeklyRhythm.nextMonday(wednesday)).isEqualTo(LocalDate.of(2026, 12, 21));
    }

    @Test
    @DisplayName("thứ Hai là mốc đầu tuần")
    void mondayDetection() {
        assertThat(WeeklyRhythm.isMonday(LocalDate.of(2026, 12, 14))).isTrue();
        assertThat(WeeklyRhythm.isMonday(LocalDate.of(2026, 12, 15))).isFalse();
        // Chính thứ Hai vẫn là đầu tuần của nó.
        assertThat(WeeklyRhythm.weekStart(LocalDate.of(2026, 12, 14)))
                .isEqualTo(LocalDate.of(2026, 12, 14));
    }

    @Test
    @DisplayName("bitOf / maskOf: MON = bit 0, SUN = bit 6")
    void bitMaskMapping() {
        assertThat(WeeklyRhythm.bitOf(DayOfWeek.MONDAY)).isEqualTo(1);
        assertThat(WeeklyRhythm.bitOf(DayOfWeek.SUNDAY)).isEqualTo(64);
        assertThat(WeeklyRhythm.maskOf(DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY))
                .isEqualTo(1 | 4);
        assertThat(WeeklyRhythm.maskOf()).isZero();
        assertThat(WeeklyRhythm.dayCount(WeeklyRhythm.maskOf(
                DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY, DayOfWeek.SATURDAY))).isEqualTo(3);
    }

    @Test
    @DisplayName("weekdaysOf: mã thứ theo thứ tự thứ Hai trước")
    void weekdayCodesInOrder() {
        int mask = WeeklyRhythm.maskOf(DayOfWeek.SUNDAY, DayOfWeek.MONDAY, DayOfWeek.FRIDAY);

        assertThat(WeeklyRhythm.weekdaysOf(mask)).containsExactly("MON", "FRI", "SUN");
        assertThat(WeeklyRhythm.weekdaysOf(0)).isEmpty();
    }

    @Test
    @DisplayName("daysOf: trả về DayOfWeek theo thứ tự tự nhiên")
    void daysInNaturalOrder() {
        int mask = WeeklyRhythm.maskOf(DayOfWeek.THURSDAY, DayOfWeek.TUESDAY);

        assertThat(WeeklyRhythm.daysOf(mask)).containsExactly(DayOfWeek.TUESDAY, DayOfWeek.THURSDAY);
        assertThat(WeeklyRhythm.daysOf(0)).isEmpty();
    }

    @Test
    @DisplayName("hasInvalidBits: chỉ chấp nhận bit 0..6")
    void invalidBits() {
        assertThat(WeeklyRhythm.hasInvalidBits(WeeklyRhythmRule.ALL_DAYS)).isFalse();
        assertThat(WeeklyRhythm.hasInvalidBits(0)).isFalse();
        assertThat(WeeklyRhythm.hasInvalidBits(1 << 7)).isTrue();
        assertThat(WeeklyRhythm.hasInvalidBits(WeeklyRhythmRule.ALL_DAYS | (1 << 8))).isTrue();
    }

    @Test
    @DisplayName("today / now dùng mốc giờ Việt Nam")
    void usesVietnamZone() {
        assertThat(WeeklyRhythm.today()).isEqualTo(LocalDate.now(WeeklyRhythm.ZONE));
        assertThat(WeeklyRhythm.now().toLocalDate()).isEqualTo(WeeklyRhythm.today());
    }

    @Test
    @DisplayName("WEEKDAY_CODES đủ 7 thứ từ MON đến SUN")
    void weekdayCodeList() {
        assertThat(List.of(WeeklyRhythm.WEEKDAY_CODES))
                .containsExactly("MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN");
    }
}
