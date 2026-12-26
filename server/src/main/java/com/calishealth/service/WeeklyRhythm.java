package com.calishealth.service;

import com.calishealth.models.WeeklyRhythmRule;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;

/**
 * Tien ich dung chung cho nhip tuan: bitmask thu trong tuan va moc thoi gian Viet Nam.
 *
 * <p>Thu trong tuan duoc luu trong 1 so int (bitmask): MON = bit 0, TUE = bit 1,
 * ... SUN = bit 6. Cach nay giu duoc 2 uu diem: tra cuu rule chi can so sanh
 * integer, va kiem tra so buoi tap la {@link Integer#bitCount(int)}.</p>
 *
 * <p>Moi logic ve tuan dung moc gio Viet Nam ({@code Asia/Ho_Chi_Minh}) chu khong
 * phai gio cua server. Server co the chay o UTC — luc do 01:00 thu Hai theo gio
 * Viet Nam la 18:00 chu Nhat theo UTC, va "hom nay co phai thu Hai khong" se tra
 * loi sai, lam member doi so buoi/tuan bi hoan mot tuan.</p>
 */
public final class WeeklyRhythm {
    /** Moc gio dung cho toan bo logic tuan trong he thong. */
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    /** Ma cac thu trong tuan, dung khi tra ve cho client. */
    public static final String[] WEEKDAY_CODES = {"MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"};

    private WeeklyRhythm() {}

    /** Hom nay theo gio Viet Nam. */
    public static LocalDate today() {
        return LocalDate.now(ZONE);
    }

    /** Hom nay theo dong ho da tiem (dung trong service de test co dinh duoc ngay). */
    public static LocalDate today(Clock clock) {
        Clock vietnam = clock == null ? Clock.system(ZONE) : clock.withZone(ZONE);
        return LocalDate.now(vietnam);
    }

    /** Thoi diem hien tai theo gio Viet Nam. */
    public static LocalDateTime now() {
        return LocalDateTime.now(ZONE);
    }

    /** Thu Hai dau tuan chua {@code date}. */
    public static LocalDate weekStart(LocalDate date) {
        return date.with(DayOfWeek.MONDAY);
    }

    /** Chu Nhat cuoi tuan chua {@code date}. */
    public static LocalDate weekEnd(LocalDate date) {
        return weekStart(date).plusDays(6);
    }

    /** Hom nay co phai la thu Hai khong? */
    public static boolean isMonday(LocalDate date) {
        return date.getDayOfWeek() == DayOfWeek.MONDAY;
    }

    /** Thu Hai dau tuan sau {@code date}. */
    public static LocalDate nextMonday(LocalDate date) {
        return weekStart(date).plusWeeks(1);
    }

    /** Bitmask cua mot thu trong tuan (MON = bit 0 ... SUN = bit 6). */
    public static int bitOf(DayOfWeek day) {
        return 1 << (day.getValue() - 1);
    }

    /** Bitmask cua cac thu trong tuan, theo thu tu tu nhien. */
    public static int maskOf(DayOfWeek... days) {
        int mask = 0;
        for (DayOfWeek day : days) {
            mask |= bitOf(day);
        }
        return mask;
    }

    /** So thu trong tuan co bit duoc bat trong mask. */
    public static int dayCount(int mask) {
        return Integer.bitCount(mask);
    }

    /**
     * Cac thu trong tuan cua mask, theo thu tu tu nhien (thu Hai truoc).
     *
     * @return danh sach ma thu (MON..SUN)
     */
    public static List<String> weekdaysOf(int mask) {
        List<String> codes = new ArrayList<>();
        for (int index = 0; index < WEEKDAY_CODES.length; index++) {
            if ((mask & (1 << index)) != 0) {
                codes.add(WEEKDAY_CODES[index]);
            }
        }
        return codes;
    }

    /**
     * Cac thu trong tuan cua mask, theo thu tu tu nhien.
     *
     * @return danh sach {@link DayOfWeek}
     */
    public static List<DayOfWeek> daysOf(int mask) {
        List<DayOfWeek> days = new ArrayList<>();
        for (DayOfWeek day : DayOfWeek.values()) {
            if ((mask & bitOf(day)) != 0) {
                days.add(day);
            }
        }
        return days;
    }

    /** Mask co bat qua thu ngoai tuần (bit ngoai 0..6) khong? */
    public static boolean hasInvalidBits(int mask) {
        return (mask & ~WeeklyRhythmRule.ALL_DAYS) != 0;
    }
}
