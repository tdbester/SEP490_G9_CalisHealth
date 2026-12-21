import api from "./client";
import { currentLanguage } from "../i18n";

/**
 * Ngày gửi lên backend phải là LocalDate (YYYY-MM-DD) theo giờ local,
 * không dùng toISOString() vì sẽ bị lệch 1 ngày khi múi giờ > UTC.
 */
export function toIsoDate(value) {
  if (!value) return null;
  if (typeof value === "string") return value.slice(0, 10);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Ngày 1 của tháng chứa `date` — backend chuẩn hoá lịch theo tháng. */
export function firstOfMonth(date = new Date()) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  first.setHours(0, 0, 0, 0);
  return first;
}

/**
 * 42 ô của lịch tháng (6 hàng x 7 cột), bắt đầu từ Thứ 2 của tuần chứa ngày 1
 * — giống hệt Figma: hàng đầu và cuối có thể thuộc tháng trước/sau.
 */
export function buildMonthGrid(monthDate) {
  const first = firstOfMonth(monthDate);
  const offset = (first.getDay() + 6) % 7; // 0 = Thứ 2
  const start = new Date(first);
  start.setDate(first.getDate() - offset);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    date.setHours(0, 0, 0, 0);
    return {
      date,
      iso: toIsoDate(date),
      dayOfMonth: date.getDate(),
      inMonth: date.getMonth() === first.getMonth(),
      /** Hàng của ô trong lưới 6 tuần (0-5), dùng để tính "days/week". */
      weekIndex: Math.floor(index / 7),
    };
  });
}

/** "November 2026" / "Tháng 11 2026" theo ngôn ngữ đang dùng. */
export function monthLabel(date) {
  const locale = currentLanguage() === "vi" ? "vi-VN" : "en-US";
  return date.toLocaleDateString(locale, { month: "long", year: "numeric" });
}

/** Nhãn thứ trong tuần theo ngôn ngữ đang dùng (T2…CN / Mon…Sun). */
export function weekdayLabels() {
  const locale = currentLanguage() === "vi" ? "vi-VN" : "en-US";
  // 2024-01-08 là thứ hai -> lấy 7 ngày liên tiếp từ mốc đó.
  return Array.from({ length: 7 }, (_, index) =>
    new Date(2024, 0, 8 + index).toLocaleDateString(locale, { weekday: "short" }),
  );
}

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Thứ 2 của tuần chứa `date` (0 = Thứ 2 ... 6 = Chủ nhật). */
export function mondayOf(date = new Date()) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - offset);
  return copy;
}

/** Khoảng ngày của tuần hiện tại: { startIso, endIso, dates[] }. */
export function currentWeekRange(date = new Date()) {
  return weekRangeFromStart(toIsoDate(mondayOf(date)));
}

/**
 * Khoảng ngày của tuần bắt đầu từ `startIso` (ngày Thứ 2).
 * Dùng `weekStart` từ backend để FE và BE luôn tính cùng một tuần.
 */
export function weekRangeFromStart(startIso) {
  const [year, month, day] = startIso.split("-").map(Number);
  const monday = new Date(year, month - 1, day);
  const dates = Array.from({ length: 7 }, (_, index) => {
    const item = new Date(monday);
    item.setDate(monday.getDate() + index);
    return toIsoDate(item);
  });
  return { startIso: dates[0], endIso: dates[6], dates };
}

export const memberScheduleApi = {
  /** Sidebar trái: workout có thể kéo vào lịch. */
  getAvailableWorkouts: () =>
    api.get("/member/schedule/workouts").then((res) => res.data),

  /** Thẻ "Plan info" của màn Review; null khi member chưa có template phù hợp. */
  getPlanInfo: () =>
    api.get("/member/schedule/plan-info").then((res) => res.data),

  /**
   * Kế hoạch tuần ĐỘNG của member (level + mục tiêu + số buổi/tuần đang áp dụng
   * + template + nhịp tuần của Content Manager).
   *
   * <p>Đây là nguồn cho màn "Gợi ý xây dựng lịch tập" — luôn khớp với màn
   * "Lịch tập" và phản ánh ngay khi member đổi hồ sơ.</p>
   */
  getPlanPreview: () =>
    api.get("/member/schedule/plan-preview").then((res) => res.data),

  applySuggestion: () =>
    api.post("/member/schedule/apply-suggestion").then((res) => res.data),

  /**
   * Ràng buộc tuần hiện tại: weekStart/weekEnd, số ngày tập tối đa, số ngày
   * đã dùng và cờ đã chạm giới hạn.
   */
  getWeekRule: () =>
    api.get("/member/schedule/week-rule").then((res) => res.data),

  /**
   * Gợi ý xếp lịch cho tuần hiện tại: các ngày tập theo kế hoạch gợi ý,
   * kèm cờ báo khoá khi lịch hiện tại đã lệch ở ngày đã trôi qua.
   */
  getSuggestedWeek: () =>
    api.get("/member/schedule/suggested-week").then((res) => res.data),

  /**
   * Gợi ý xếp lịch tính trên lịch ĐANG HIỂN THỊ của member.
   *
   * <p>Gửi kèm lịch tuần đang thấy (kể cả buổi chưa lưu) để backend tính
   * ngày trên đúng trạng thái màn hình — nếu không, việc member vừa xoá một
   * buổi sẽ không được phản ánh và bài bị dồn sang ngày khác so với lịch
   * member vừa xoá.</p>
   */
  getSuggestedWeekFor: (entries = []) =>
    api
      .post("/member/schedule/suggested-week", {
        entries: entries.map((entry) => ({
          date: entry.date,
          workoutCode: entry.workoutCode,
          orderInDay: entry.orderInDay ?? 0,
        })),
      })
      .then((res) => res.data),

  /** Lưu lịch của tuần hiện tại; các tuần khác trong tháng giữ nguyên. */
  saveWeek: ({ templateCode = null, entries }) =>
    api
      .post("/member/schedule/week", {
        templateCode,
        entries: entries.map((entry) => ({
          date: toIsoDate(entry.date),
          workoutCode: entry.workoutCode,
          orderInDay: entry.orderInDay ?? 0,
        })),
      })
      .then((res) => res.data),

  /** Upsert lịch của tháng chứa `month`. */
  saveSchedule: ({ month, templateCode = null, entries }) =>
    api
      .post("/member/schedule", {
        month: toIsoDate(firstOfMonth(month)),
        templateCode,
        entries: entries.map((entry) => ({
          date: toIsoDate(entry.date),
          workoutCode: entry.workoutCode,
          orderInDay: entry.orderInDay ?? 0,
        })),
      })
      .then((res) => res.data),

  /** Lịch tháng hiện tại; null khi chưa xếp. */
  getCurrentMonthSchedule: () =>
    api.get("/member/schedule/current").then((res) => res.data),

  /** Lịch của tháng chứa `date`; null khi chưa xếp. */
  getMonthSchedule: (date) =>
    api
      .get("/member/schedule", { params: { month: toIsoDate(date) } })
      .then((res) => res.data),

  getAllSchedules: () =>
    api.get("/member/schedule/all").then((res) => res.data),

  /** status: PENDING | COMPLETED | SKIPPED */
  updateDayStatus: ({ date, status }) =>
    api
      .patch("/member/schedule/status", null, {
        params: { date: toIsoDate(date), status },
      })
      .then((res) => res.data),

  /** Buổi tập đã xếp cho `date` (mặc định hôm nay); [] khi là Rest day. */
  getTodayWorkouts: (date) =>
    api
      .get("/member/schedule/today", { params: date ? { date: toIsoDate(date) } : {} })
      .then((res) => res.data),

  /**
   * Chi tiết buổi tập đã xếp: danh sách bài tập + các bài dễ hơn có thể thay
   * cho từng bài (theo cây progression). Dùng cho pop-up "Bài tập hôm đó".
   */
  getWorkoutDetail: ({ date, workoutCode }) =>
    api
      .get("/member/schedule/workout-detail", {
        params: { date: toIsoDate(date), workoutCode },
      })
      .then((res) => res.data),

  /**
   * Thay một bài trong buổi tập bằng bài khác trong cây progression.
   *
   * - Bài dễ hơn: bài thay là tiền kiện của bài gốc và phải đã mở khóa.
   * - Bài khó hơn: bài thay là hậu kiện của bài gốc; member phải xác nhận
   *   cảnh báo quá sức / chấn thương bằng `confirmHarder: true`.
   * - `replacementCode` rỗng = khôi phục bài GỐC (bỏ bài member đã tự thay).
   */
  swapExercise: ({ date, workoutCode, exerciseCode, replacementCode, confirmHarder = false }) =>
    api
      .patch(
        "/member/schedule/workout-exercise",
        { exerciseCode, replacementCode, confirmHarder },
        { params: { date: toIsoDate(date), workoutCode } },
      )
      .then((res) => res.data),
};

export default memberScheduleApi;
