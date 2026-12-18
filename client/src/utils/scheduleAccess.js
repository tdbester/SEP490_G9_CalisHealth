/**
 * Điều kiện được vào màn "Lịch tập" và xây dựng lịch.
 *
 * <p>Member chỉ xếp lịch được khi hệ thống đủ dữ liệu để sinh kế hoạch:
 * đã làm khảo sát onboarding, HOẶC đã điền đủ thông tin bắt buộc trong hồ sơ
 * (trình độ, mục tiêu, số buổi/tuần, dụng cụ đang có).</p>
 *
 * <p>Nếu chưa đủ thông tin, member được đưa tới khảo sát để lấy trình độ và
 * kế hoạch gợi ý — không đưa vào thẳng màn lịch trống trơn.</p>
 */
import { profileApi } from "../api/profile";
import { surveyApi } from "../api/survey";

/**
 * Hồ sơ đã đủ thông tin để sinh kế hoạch tập chưa?
 *
 * <p>Cần đủ: {@code levelName} (trình độ), {@code goal} (mục tiêu),
 * {@code daysPerWeek} (số buổi/tuần) và {@code availableEquipment} (dụng cụ).</p>
 *
 * @param {object|null} profile - payload của {@code GET /profile}
 * @returns {boolean}
 */
export function hasScheduleProfile(profile) {
  const member = profile?.member;
  if (!member) return false;
  if (!member.levelName) return false;
  if (!member.goal) return false;
  const days = member.effectiveDaysPerWeek ?? member.daysPerWeek;
  if (!days || Number(days) < 1) return false;
  const equipment = member.effectiveEquipment ?? member.availableEquipment;
  if (!Array.isArray(equipment) || equipment.length === 0) return false;
  return true;
}

/**
 * Member đã hoàn thành khảo sát onboarding chưa?
 *
 * @returns {Promise<boolean>} false nếu gọi API lỗi (không chặn member).
 */
export async function hasCompletedSurvey() {
  try {
    const sessions = await surveyApi.sessions();
    return Array.isArray(sessions)
      ? sessions.some((s) => s.status === "COMPLETED")
      : false;
  } catch {
    return false;
  }
}

/**
 * Member đã bỏ qua khảo sát và chưa làm lại chưa?
 *
 * <p>Phiên gần nhất quyết định: bỏ qua rồi làm lại và hoàn thành thì không còn tính là
 * đã bỏ qua. Member bỏ qua thì không có trình độ, nên bị chặn khỏi lịch tập và kế
 * hoạch hằng ngày cho tới khi làm khảo sát.</p>
 */
export async function hasSkippedSurvey() {
  try {
    const sessions = await surveyApi.sessions();
    if (!Array.isArray(sessions) || sessions.length === 0) return false;
    const latest = sessions.reduce((newest, item) => {
      const started = new Date(item.startedAt ?? 0).getTime();
      const newestStarted = new Date(newest.startedAt ?? 0).getTime();
      if (started !== newestStarted) return started > newestStarted ? item : newest;
      return (item.sessionId ?? 0) > (newest.sessionId ?? 0) ? item : newest;
    });
    return latest?.status === "SKIPPED";
  } catch {
    return false;
  }
}

/**
 * Member có được vào màn lịch tập không?
 *
 * <p>Đủ điều kiện khi ĐÃ làm khảo sát, hoặc khi hồ sơ đã đủ thông tin để
 * tạo lịch (member tự nhập tay ở hồ sơ). Member đã BỎ QUA khảo sát thì luôn
 * bị chặn: chưa có trình độ nên hệ thống không sinh được kế hoạch.
 *
 * @returns {Promise<{ allowed: boolean, reason: "survey" | "profile" | "ok" }>}
 *   `reason` cho biết vì sao bị chặn để FE hiện thông báo phù hợp.
 */
export async function checkScheduleAccess() {
  // Bỏ qua khảo sát -> không có trình độ -> phải làm khảo sát trước khi xếp lịch.
  if (await hasSkippedSurvey()) return { allowed: false, reason: "survey" };

  let profile = null;
  try {
    profile = await profileApi.get();
  } catch {
    // Không đọc được hồ sơ -> để backend quyết định, không chặn ở FE.
    return { allowed: true, reason: "ok" };
  }

  if (hasScheduleProfile(profile)) return { allowed: true, reason: "ok" };
  if (await hasCompletedSurvey()) return { allowed: true, reason: "ok" };
  return { allowed: false, reason: "survey" };
}
