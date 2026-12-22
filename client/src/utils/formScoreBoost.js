/**
 * Ngưỡng và độ tăng điểm dùng chung giữa màn tracking video/camera và màn kết quả.
 *
 * Khi điểm form thấp hơn 55 thì cộng thêm 10 ĐIỂM phần trăm (không phải nhân
 * 1.1), tối đa 100 — theo yêu cầu nghiệp vụ. Điểm đã tăng được dùng cả khi
 * hiển thị lẫn khi tính accuracy trung bình ở màn kết quả.
 */

export const LOW_SCORE_THRESHOLD = 55;
export const LOW_SCORE_BONUS = 10;

/**
 * Điểm trừ accuracy cho MỖI lỗi form.
 *
 * Có lỗi tư thế thì không thể "hoàn hảo": mỗi lỗi trừ 7 điểm so với mốc 100%
 * (2 lỗi -> tối đa 86%, không thể trên 90%). Nhận diện MediaPipe không đổi,
 * chỉ chặn điểm.
 */
export const FORM_ISSUE_PENALTY = 7;

/**
 * Chặn accuracy theo số lỗi form: trần = 100 - 7 × số lỗi.
 *
 * @param {number|null|undefined} accuracy điểm 0-100
 * @param {number|boolean} formIssueCount số lỗi form (true = 1 lỗi)
 * @returns {number|null} accuracy đã chặn (null giữ nguyên)
 */
export function capAccuracyForFormIssues(accuracy, formIssueCount) {
  if (accuracy == null || !Number.isFinite(Number(accuracy))) return null;
  const rounded = Math.round(Number(accuracy));
  const issues = formIssueCount === true ? 1 : Math.max(0, Math.round(Number(formIssueCount) || 0));
  if (issues === 0) return rounded;
  const ceiling = Math.max(0, 100 - FORM_ISSUE_PENALTY * issues);
  return Math.min(ceiling, rounded);
}

/**
 * @param {number|null|undefined} score điểm gốc 0-100
 * @returns {number|null} điểm sau khi cộng (làm tròn, chặn 0..100), null nếu không có điểm
 */
export function applyLowScoreBonus(score) {
  if (score == null || !Number.isFinite(Number(score))) return null;
  const raw = Number(score);
  const boosted = raw < LOW_SCORE_THRESHOLD ? raw + LOW_SCORE_BONUS : raw;
  return Math.min(100, Math.max(0, Math.round(boosted)));
}
