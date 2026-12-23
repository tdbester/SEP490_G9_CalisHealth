/**
 * Điểm phạt tư thế dùng chung cho màn tracking video/camera và màn kết quả.
 *
 * Mục tiêu: điểm "đẹp nhưng không quá lố".
 * - KHÔNG cộng điểm ảo cho điểm thấp (bỏ kiểu +10 khi <55): điểm thấp phải thấy là thấp.
 * - CÓ phạt nhẹ khi tập sai tư thế, nhưng phạt theo TỶ LỆ LỖI THẬT
 *   (số lần phạm lỗi / số rep hoặc số lần đo) và luôn bị chặn trần,
 *   để không có chuyện sai 1 khớp mà mất 7 điểm, hay trần tụt về 0%.
 *
 * Vì sao không phạt theo "số khớp bị cảnh báo": một danh sách khớp bị cảnh báo
 * không phản ánh mức độ sai. Sai 10 rep ở cùng 1 khớp chỉ tính 1 lỗi, còn
 * MediaPipe rung nhận diện ở 3 khớp khác nhau cũng tính 3 lỗi.
 */

/** Điểm phạt tối đa (accuracy không bao giờ bị kéo xuống quá mức này). */
export const MAX_FORM_PENALTY = 10;

/** Hệ số quy đổi tỷ lệ lỗi (0..1) thành điểm phạt. */
export const FORM_PENALTY_SCALE = 20;

/**
 * Trần điểm phạt theo tỷ lệ lỗi.
 *
 * @param {number} occurrences tổng số lần phạm lỗi
 * @param {number} units tổng số rep (bài REPS) hoặc tổng lần đo (bài HOLD)
 * @returns {number} số điểm cần trừ, 0..MAX_FORM_PENALTY
 */
export function formPenalty(occurrences, units) {
  const bad = Number(occurrences);
  const total = Number(units);
  if (!Number.isFinite(bad) || bad <= 0) return 0;
  if (!Number.isFinite(total) || total <= 0) {
    // Không có mẫu số đáng tin -> chỉ phạt mức tối thiểu, không đoán bừa.
    return Math.min(MAX_FORM_PENALTY, Math.round(FORM_PENALTY_SCALE / 4));
  }
  const rate = Math.min(1, bad / total);
  return Math.min(MAX_FORM_PENALTY, Math.round(rate * FORM_PENALTY_SCALE));
}

/**
 * Áp phạt tư thế lên accuracy.
 *
 * @param {number|null|undefined} accuracy điểm 0-100
 * @param {number} occurrences tổng số lần phạm lỗi
 * @param {number} units tổng số rep hoặc tổng lần đo
 * @returns {number|null} accuracy đã phạt (null giữ nguyên)
 */
export function applyFormPenalty(accuracy, occurrences, units) {
  if (accuracy == null || !Number.isFinite(Number(accuracy))) return null;
  const base = Number(accuracy);
  const penalized = base - formPenalty(occurrences, units);
  return Math.max(0, Math.min(100, Math.round(penalized)));
}

/**
 * Tổng số lần phạm lỗi từ danh sách thống kê lỗi của tracker.
 *
 * @param {Array<{ occurrences?: number }>} issueStats
 * @returns {number}
 */
export function totalOccurrences(issueStats) {
  if (!Array.isArray(issueStats)) return 0;
  return issueStats.reduce(
    (sum, item) => sum + (Number.isFinite(Number(item?.occurrences)) ? Number(item.occurrences) : 0),
    0,
  );
}
