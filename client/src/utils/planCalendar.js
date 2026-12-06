import i18n from "../i18n";

/*
 * Lịch tháng cho popup "Preview training plan".
 * Chương trình bắt đầu từ ngày 1 của tháng đang xem và kéo dài `plan.weeks × 7` ngày; phần còn lại của
 * tháng là ngày recovery. Ngày có buổi tập suy ra từ `plan.rhythm` (backend) — cùng nguồn với màn
 * Result nên hai màn không thể lệch nhau.
 */

/** "MON" -> 0 (thứ hai) … "SUN" -> 6. */
const DAY_INDEX = { MON: 0, TUE: 1, WED: 2, THU: 3, FRI: 4, SAT: 5, SUN: 6 };

/** Key của các thứ trong tuần -> dùng để tra cụm từ đã dịch. */
export const WEEKDAY_KEYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

/**
 * Chữ cái đầu của thứ trong tuần, theo ngôn ngữ đang dùng (lịch tháng).
 *
 * <p>Mốc ngày là 08/01/2024 — một THỨ HAI. Bắt buộc mốc này phải rơi vào
 * thứ hai, vì {@link WEEKDAY_KEYS} đặt thứ hai trước (index 0) và lịch cũng
 * tính thứ hai = 0. Trước đây mốc là 07/01/2024 (Chủ nhật) nên toàn bộ tiêu
 * đề lệch đúng 1 ngày: cột mang nhãn "T3" thực chất là thứ tư, và ngày 3/12
 * (thứ năm thật) rơi vào cột "T4" — hiển thị sai là thứ tư.</p>
 *
 * <p>Dùng {@code narrow} ("T2"…"T7", "CN") thay vì {@code short} ("Thứ 2")
 * vì lịch là grid 7 cột hẹp — nhãn dài sẽ tràn cột, nhất là trên mobile.</p>
 */
export function weekdayInitials() {
  const locale = i18n.language === "vi" ? "vi-VN" : "en-US";
  return WEEKDAY_KEYS.map((key) =>
    new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(
      new Date(2024, 0, 8 + DAY_INDEX[key]),
    ),
  );
}

/** Dựng lịch tháng chứa chương trình, tính từ ngày 1 của tháng. */
export function buildMonthCalendar(plan, today = new Date()) {
  const year = today.getFullYear();
  const month = today.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Date.getDay(): 0 = chủ nhật; lịch dùng 0 = thứ hai
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const planLength = Math.min(Math.max(plan.weeks, 1) * 7, daysInMonth);
  const sessionWeekdays = new Set(plan.rhythm.map((slot) => DAY_INDEX[slot.day]).filter((i) => i !== undefined));

  const sessionDays = [];
  const cells = Array.from({ length: firstWeekday }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const weekday = (firstWeekday + day - 1) % 7;
    const withinPlan = day <= planLength;
    const hasSession = withinPlan && sessionWeekdays.has(weekday);
    if (hasSession) sessionDays.push(day);
    cells.push({
      day,
      weekday,
      hasSession,
      isRecovery: !withinPlan,
      /** Ngày hôm nay trong tháng đang xem. */
      isToday: day === today.getDate(),
      /** Tuần (hàng) chứa hôm nay — dùng để tách tuần hiện tại khỏi tuần khác. */
      isCurrentWeek: false,
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  // Đánh dấu hàng chứa hôm nay để frontend tô đậm tuần hiện tại.
  const currentWeekIndex = weeks.findIndex((week) =>
    week.some((cell) => cell !== null && cell.isToday),
  );
  if (currentWeekIndex >= 0) {
    weeks[currentWeekIndex].forEach((cell) => {
      if (cell !== null) cell.isCurrentWeek = true;
    });
  }

  const firstOfMonth = new Date(year, month, 1);
  const locale = i18n.language === "vi" ? "vi-VN" : "en-US";
  return {
    label: firstOfMonth.toLocaleDateString(locale, { month: "long", year: "numeric" }),
    monthName: firstOfMonth.toLocaleDateString(locale, { month: "long" }),
    daysInMonth,
    planLength,
    weeks,
    sessionDays,
    weekdayKeys: WEEKDAY_KEYS,
    /** Chỉ số hàng (tuần) đang chứa hôm nay; -1 khi hôm nay ngoài tháng. */
    currentWeekIndex,
  };
}

/** Buổi tập ứng với thứ trong tuần. */
export const sessionForWeekday = (plan, weekday) => plan.rhythm.find((slot) => DAY_INDEX[slot.day] === weekday);

export const findDay = (calendar, day) => calendar.weeks.flat().find((cell) => cell !== null && cell.day === day);

/** Ngày mở mặc định: buổi tập đầu tiên từ giữa tháng trở đi. */
export function defaultSelectedDay(calendar) {
  const { sessionDays } = calendar;
  if (sessionDays.length === 0) return 1;
  return sessionDays.find((day) => day >= 15) ?? sessionDays[sessionDays.length - 1];
}

/** "Training runs April 1–28 (12 sessions); April 29–30 are recovery days." */
export function scheduleNote(calendar) {
  const { monthName, planLength, daysInMonth, sessionDays } = calendar;
  const scope = i18n.t("member:survey.planPreview.noteScope", {
    month: monthName,
    planLength,
    sessions: sessionDays.length,
  });
  const recovery =
    daysInMonth > planLength
      ? i18n.t("member:survey.planPreview.recoveryLeft", {
          month: monthName,
          from: planLength + 1,
          to: daysInMonth,
        })
      : i18n.t("member:survey.planPreview.recoveryNone");
  return `${scope}; ${recovery}`;
}

/** 30 -> "25–30 min" (chip thời lượng), 30 -> "25-30 min / session" (màn Result). */
export const durationRange = (minutes) =>
  i18n.t("member:survey.planPreview.durationRange", {
    min: Math.max(10, minutes - 5),
    max: minutes,
  });
