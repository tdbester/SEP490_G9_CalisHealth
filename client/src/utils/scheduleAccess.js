/**
 * Điều kiện được vào màn "Lịch tập" và xây dựng lịch.
 *
 * <p>Member chỉ xếp lịch được khi hồ sơ đã đủ dữ liệu để sinh kế hoạch
 * (trình độ, mục tiêu, số buổi/tuần, dụng cụ đang có) — tức là khảo sát đã
 * được CHỐT xuống hồ sơ bằng nút "Bắt đầu kế hoạch tập", hoặc member đã tự
 * điền đủ thông tin trong hồ sơ.</p>
 *
 * <p>Chỉ có phiên survey COMPLETED thôi thì chưa đủ: completed chỉ có nghĩa
 * là hệ thống đã chấm level, dữ liệu chỉ ghi vào hồ sơ khi member xác nhận
 * bắt đầu kế hoạch. Trước đây cho qua chỉ vì COMPLETED nên member lọt vào
 * màn lịch trống dù hồ sơ hoàn toàn trống.</p>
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

  // Chỉ hồ sơ ĐÃ LƯU đủ dữ liệu mới được vào lịch. COMPLETED một mình không
  // đủ nữa: có account đã chấm xong survey nhưng chưa bấm "Bắt đầu kế hoạch
  // tập" nên member_profiles vẫn trống — cho qua theo COMPLETED sẽ lọt vào
  // màn lịch trống. Chưa đủ thì đẩy về /survey: SurveyFlow đưa member đã
  // COMPLETED sang màn Result để bấm nút bắt đầu kế hoạch (lưu hồ sơ thật).
  if (hasScheduleProfile(profile)) return { allowed: true, reason: "ok" };
  return { allowed: false, reason: "survey" };
}

/**
 * Hồ sơ đã được chốt xuống DB sau survey chưa?
 *
 * <p>COMPLETED chỉ là đã chấm level; hồ sơ chỉ có dữ liệu khi member bấm
 * "Start my training plan". Dùng để mở lại lối vào survey cho member đã
 * COMPLETED nhưng chưa kích hoạt (trước đây mọi cửa vào survey đều đóng
 * với họ nên kẹt ở màn kết quả).</p>
 *
 * @returns {Promise<boolean>} true nếu hồ sơ đã đủ để xếp lịch.
 */
export async function hasActivatedProfile() {
  try {
    return hasScheduleProfile(await profileApi.get());
  } catch {
    return false;
  }
}
