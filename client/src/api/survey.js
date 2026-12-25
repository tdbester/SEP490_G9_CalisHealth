import api from "./client";
import i18n from "../i18n";
import { profileApi } from "./profile";

/** Mã khảo sát onboarding của member (surveys.survey_code). */
export const ONBOARDING_SURVEY_CODE = "CALISHEALTH_ONBOARDING";

export const surveyApi = {
  /** Định nghĩa khảo sát; truyền version để đọc đúng version của phiên đang làm. */
  definition: (version) =>
    api
      .get(`/surveys/${ONBOARDING_SURVEY_CODE}`, { params: version ? { version } : undefined })
      .then((res) => res.data),

  /** Lịch sử phiên của member hiện tại, mới nhất trước. */
  sessions: () =>
    api
      .get("/survey-sessions", { params: { surveyCode: ONBOARDING_SURVEY_CODE } })
      .then((res) => res.data),

  /** Trả về phiên IN_PROGRESS nếu đã có, nếu không thì tạo phiên mới. */
  start: () =>
    api.post("/survey-sessions", { surveyCode: ONBOARDING_SURVEY_CODE }).then((res) => res.data),

  session: (sessionId) => api.get(`/survey-sessions/${sessionId}`).then((res) => res.data),

  saveStep: (sessionId, stepCode, surveyVersion, answers) =>
    api
      .put(`/survey-sessions/${sessionId}/steps/${stepCode}/answers`, { surveyVersion, answers })
      .then((res) => res.data),

  complete: (sessionId) =>
    api.post(`/survey-sessions/${sessionId}/complete`).then((res) => res.data),

  skip: (sessionId) => api.post(`/survey-sessions/${sessionId}/skip`).then((res) => res.data),

  resume: (sessionId) => api.post(`/survey-sessions/${sessionId}/resume`).then((res) => res.data),

  result: (sessionId) => api.get(`/survey-sessions/${sessionId}/result`).then((res) => res.data),

  /** "Start my training plan": chốt kế hoạch gợi ý của phiên đã hoàn thành. */
  startPlan: (sessionId) => api.post(`/survey-sessions/${sessionId}/start-plan`).then((res) => res.data),

  /** "Back to level test": mở lại phiên đã hoàn thành để sửa câu trả lời level test. */
  reopen: (sessionId) => api.post(`/survey-sessions/${sessionId}/reopen`).then((res) => res.data),
};

/**
 * Member cần làm onboarding khi chưa từng hoàn thành hoặc bỏ qua khảo sát.
 * Chỉ yêu cầu onboarding nếu có survey ACTIVE và chưa có phiên hoàn tất/bỏ qua.
 * Lỗi (vd survey chưa được seed) -> không chặn member, coi như không cần.
 */
export async function needsOnboarding() {
  try {
    await surveyApi.definition();
    const sessions = await surveyApi.sessions();
    if (!sessions.some((s) => s.status === "COMPLETED" || s.status === "SKIPPED")) {
      return true;
    }
    // COMPLETED mới chỉ là đã chấm level: hồ sơ chỉ được chốt xuống DB khi member
    // bấm "Start my training plan". Nếu hồ sơ vẫn chưa đủ dữ liệu xếp lịch thì
    // member vẫn cần vào lại survey (màn Result) để kích hoạt — trước đây mọi
    // cửa vào đều đóng với trường hợp này nên họ kẹt ở màn kết quả trống.
    if (sessions.some((s) => s.status === "COMPLETED")) {
      return !(await hasActivatedProfile());
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Hồ sơ đã được chốt xuống DB sau survey chưa (đủ dữ liệu để xếp lịch)?
 * Đọc từ GET /profile, cùng tiêu chí với rào /schedule ở scheduleAccess.js.
 *
 * @returns {Promise<boolean>} false nếu gọi API lỗi (không chặn member).
 */
export async function hasActivatedProfile() {
  try {
    const profile = await profileApi.get();
    const member = profile?.member;
    if (!member?.levelName || !member?.goal) return false;
    const days = member.effectiveDaysPerWeek ?? member.daysPerWeek;
    if (!days || Number(days) < 1) return false;
    const equipment = member.effectiveEquipment ?? member.availableEquipment;
    return Array.isArray(equipment) && equipment.length > 0;
  } catch {
    return false;
  }
}

/** Đang đăng nhập bằng tài khoản member (khách gọi Survey API sẽ bị 401 -> bị đẩy sang /login). */
export function isMemberSession() {
  try {
    return Boolean(localStorage.getItem("token")) && JSON.parse(localStorage.getItem("user"))?.role === "MEMBER";
  } catch {
    return false;
  }
}

/**
 * Đã tự đưa member vào survey trong phiên trình duyệt này chưa (tránh kéo lại mỗi lần về dashboard).
 * Tách theo email để đổi tài khoản trong cùng tab không dùng nhầm cờ của tài khoản trước.
 */
function promptedKey() {
  try {
    return `calis.onboardingPrompted:${JSON.parse(localStorage.getItem("user"))?.email ?? ""}`;
  } catch {
    return "calis.onboardingPrompted:";
  }
}

export function onboardingPrompted() {
  try {
    return sessionStorage.getItem(promptedKey()) === "1";
  } catch {
    return false;
  }
}

export function markOnboardingPrompted() {
  try {
    sessionStorage.setItem(promptedKey(), "1");
  } catch {
    // trình duyệt chặn storage -> lần sau có thể được đưa vào survey lại, không ảnh hưởng dữ liệu
  }
}

/** Thông báo lỗi đọc được từ response của Survey API ({code, message, errors}). */
export function surveyErrorMessage(err, fallback) {
  const data = err?.response?.data;
  if (typeof data?.message === "string" && data.message) return data.message;
  if (!err?.response) return i18n.t("common.apiError.unreachable");
  return fallback || i18n.t("common.error.generic");
}
