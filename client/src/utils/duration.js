/**
 * Định dạng thời lượng theo ngôn ngữ đang chọn.
 *
 * <p>Lịch sử buổi tập và nhật ký buổi tập từng nối chuỗi cứng {@code "1h32m"},
 * {@code "2m45s"}, {@code "12 min"} nên khi chuyển sang tiếng Việt vẫn hiện kiểu
 * tiếng Anh. Mọi đơn vị giờ đi qua {@code t()} để EN/VI dùng đúng từ của mình
 * ("1h 32m" / "1 giờ 32 phút").</p>
 */

/** Tách tổng số giây thành giờ / phút / giây (làm tròn xuống). */
function splitSeconds(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return { hours, minutes, seconds };
}

/**
 * Thời lượng đầy đủ cho thống kê: "2 giờ", "1 giờ 32 phút", "2 phút 45 giây", "45 giây".
 *
 * <p>Bỏ phần bằng 0 ở đơn vị nhỏ nhất để câu ngắn gọn: 2h00m -> "2 giờ".</p>
 *
 * @param {number} totalSeconds tổng số giây
 * @param {(key: string, options?: object) => string} t hàm dịch của i18next
 */
export function formatDuration(totalSeconds, t) {
  const { hours, minutes, seconds } = splitSeconds(totalSeconds);

  if (hours) {
    return minutes
      ? t("duration.hoursMinutes", { hours, minutes })
      : t("duration.hours", { hours });
  }
  if (minutes) {
    return seconds
      ? t("duration.minutesSeconds", { minutes, seconds })
      : t("duration.minutes", { minutes });
  }
  return t("duration.seconds", { seconds });
}

/**
 * Thời lượng ngắn gọn cho từng bài trong danh sách (cột "Thời gian bài tập").
 *
 * <p>Khác {@link formatDuration}: luôn hiện cả phút và giây khi có giây, để so
 * sánh nhanh giữa các bài ("2m 45s" / "2 phút 45 giây").</p>
 *
 * @param {number} totalSeconds tổng số giây
 * @param {(key: string, options?: object) => string} t hàm dịch của i18next
 */
export function formatExerciseDuration(totalSeconds, t) {
  const { minutes, seconds } = splitSeconds(totalSeconds);
  return seconds
    ? t("duration.minutesSeconds", { minutes, seconds })
    : t("duration.minutes", { minutes });
}

/**
 * Số phút cho nhãn ngắn ("30 phút" / "30 min") — dùng ở tổng thời gian buổi tập.
 *
 * @param {number} minutes số phút
 * @param {(key: string, options?: object) => string} t hàm dịch của i18next
 */
export function formatMinutes(minutes, t) {
  return t("duration.minutes", { minutes: Math.max(0, Math.round(Number(minutes) || 0)) });
}

/**
 * Ngày theo ngôn ngữ đang chọn: VI -> "12/12/2026", EN -> "12 Dec 2026".
 *
 * <p>Trước đây lịch sử/nhật ký buổi tập dùng chuỗi dayjs {@code "DD MMMM YYYY"} nên khi
 * chuyển sang tiếng Việt vẫn ra "12 December 2026".</p>
 *
 * @param {string|Date} value mốc thời gian (ISO hoặc Date)
 * @param {boolean} vietnamese true khi đang ở tiếng Việt
 * @returns {string} chuỗi ngày, hoặc "—" khi không có giá trị
 */
export function formatDateShort(value, vietnamese) {
  if (!value) return "\u2014";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "\u2014";
  return date.toLocaleDateString(vietnamese ? "vi-VN" : "en-GB", {
    day: "2-digit",
    month: vietnamese ? "2-digit" : "short",
    year: "numeric",
  });
}
