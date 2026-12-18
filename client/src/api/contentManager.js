import axios from "axios";
import i18n from "../i18n";
import { handleMaintenanceError } from "../utils/maintenanceNotifications";
import {
  messageFromPayload as sharedMessageFromPayload,
  statusMessage as sharedStatusMessage,
} from "../utils/apiError";

/**
 * API client riêng cho khu Content Manager. Không tự đăng xuất khi nhận 401
 * để giữ nguyên form hiện tại trong lúc xử lý lỗi xác thực.
 */
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080/api";

const contentApi = axios.create({
  baseURL: API_URL,
  headers: { Accept: "application/json" },
});

contentApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

contentApi.interceptors.response.use(
  (response) => response,
  (error) => {
    handleMaintenanceError(error);
    return Promise.reject(error);
  },
);

/**
 * Resolve URL media (video demo / ảnh giải phẫu / avatar) về URL tuyệt đối.
 *
 * <p>Ba dạng cần xử lý:</p>
 * <ul>
 *   <li>URL tuyệt đối (Cloudinary, http(s)://...) -> giữ nguyên;</li>
 *   <li>`/media/exercise-demos/x.mp4` (file lưu local trên backend) -> phải
 *       resolve theo <b>origin web</b>, không phải origin API. Ở deploy Docker,
 *       nginx web và API cùng domain nên `/media/...` đi qua nginx tới server.
 *       Nếu nối theo `VITE_API_URL` thì khi API là `/api` hoặc domain khác, ta
 *       sẽ ra `http://localhost/api/media/...` -> ảnh/video biến mất sau deploy;</li>
 *   <li>`media/exercise-demos/x.mp4` (thiếu dấu / đầu) -> chuẩn hoá.</li>
 * </ul>
 *
 * @param {string|null|undefined} value URL lưu trong DB
 * @returns {string|null} URL dùng được trong <img>/<video>, hoặc null
 */
export function mediaUrl(value) {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    // URL tuyệt đối (https://res.cloudinary.com/... hoặc http://host:8080/...)
    // giữ nguyên; chỉ xử lý path tương đối.
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return new URL(trimmed).href;

    // Origin web là nguồn phục vụ nginx/app -> /media/... của backend.
    // Khi chạy dev Vite (5173) mà backend ở 8080 thì /media không có trên
    // Vite, nên dev phải dùng proxy tới API (xem vite.config.js); ở deploy
    // nginx đã proxy /media -> server nên dùng window.location.origin là đúng.
    const base = new URL(import.meta.env.VITE_MEDIA_ORIGIN || window.location.origin);
    const path = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    return new URL(path, base).href;
  } catch {
    return trimmed;
  }
}

export class ApiRequestError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

function messageFromPayload(payload) {
  return sharedMessageFromPayload(payload);
}

function statusMessage(status) {
  return sharedStatusMessage(status);
}
export function requestError(error) {
  if (error instanceof ApiRequestError) return error;
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const message = messageFromPayload(error.response?.data) || statusMessage(status);
    return new ApiRequestError(message, status);
  }
  return new ApiRequestError(
    error instanceof Error ? error.message : i18n.t("common.apiError.sendFailed"),
  );
}

export const contentManagerApi = {
  /** Danh sách bài tập của Content Manager. `equipment` lọc theo dụng cụ (ALL/NONE/mã). */
  exercises: (params = {}) =>
    contentApi.get("/content/exercises", { params: { equipment: params.equipment || "ALL" } }).then((r) => r.data),

  levelBenchmarkConfiguration: () =>
    contentApi.get("/content/level-benchmarks").then((r) => r.data).catch((error) => { throw requestError(error); }),

  updateLevelBenchmarkConfiguration: (data) =>
    contentApi.put("/content/level-benchmarks", data).then((r) => r.data).catch((error) => { throw requestError(error); }),

  deleteLevelBenchmark: (id) =>
    contentApi.delete(`/content/level-benchmarks/levels/${encodeURIComponent(id)}`).then((r) => r.data).catch((error) => { throw requestError(error); }),

  updateLevelBenchmarkStatus: (level, status) =>
    contentApi.patch(`/content/level-benchmarks/levels/${encodeURIComponent(level)}/status`, null, { params: { status } })
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  memberLevels: () => contentApi.get("/content/dashboard/member-levels").then((r) => r.data),

  progressionRules: () =>
    contentApi.get("/content/progression-rules").then((r) => r.data).catch((error) => { throw requestError(error); }),

  progressionTree: () =>
    contentApi.get("/content/progression-rules/tree").then((r) => r.data).catch((error) => { throw requestError(error); }),

  progressionRule: (id) =>
    contentApi.get(`/content/progression-rules/${encodeURIComponent(id)}`).then((r) => r.data).catch((error) => { throw requestError(error); }),

  createProgressionRule: (data) =>
    contentApi.post("/content/progression-rules", data).then((r) => r.data).catch((error) => { throw requestError(error); }),

  updateProgressionRule: (id, data) =>
    contentApi.put(`/content/progression-rules/${encodeURIComponent(id)}`, data).then((r) => r.data).catch((error) => { throw requestError(error); }),

  updateProgressionRuleStatus: (id, status) =>
    contentApi.patch(`/content/progression-rules/${encodeURIComponent(id)}/status`, null, { params: { status } })
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  deleteProgressionRule: (id) =>
    contentApi.delete(`/content/progression-rules/${encodeURIComponent(id)}`).catch((error) => { throw requestError(error); }),

  exercise: (code) =>
    contentApi.get(`/content/exercises/${encodeURIComponent(code)}`).then((r) => r.data),

  exercisesByCodes: (codes) => Promise.all(
    [...new Set(codes.filter(Boolean))].map((code) =>
      contentApi
        .get(`/content/exercises/${encodeURIComponent(code)}`)
        .then((response) => response.data)
        .catch(() => null),
    ),
  ),

  /**
   * Tạo exercise/skill: backend nhận multipart với part "data" (JSON) và 2 part
   * file tuỳ chọn.
   */
  createExercise: (data, demoVideo, anatomyImage, onUploadProgress) => {
    const form = new FormData();
    form.append("data", new Blob([JSON.stringify(data)], { type: "application/json" }));
    if (demoVideo) form.append("demoVideo", demoVideo);
    if (anatomyImage) form.append("anatomyImage", anatomyImage);

    if (!localStorage.getItem("token")) {
      return Promise.reject(
        new ApiRequestError(i18n.t("common.apiError.notSignedIn"), 401),
      );
    }

    return contentApi
      .post("/content/exercises", form, { onUploadProgress })
      .then((r) => r.data)
      .catch((error) => {
        throw requestError(error);
      });
  },

  updateExercise: (code, data, demoVideo, anatomyImage, onUploadProgress) => {
    const form = new FormData();
    form.append("data", new Blob([JSON.stringify(data)], { type: "application/json" }));
    if (demoVideo) form.append("demoVideo", demoVideo);
    if (anatomyImage) form.append("anatomyImage", anatomyImage);
    if (!localStorage.getItem("token")) {
      return Promise.reject(
        new ApiRequestError(i18n.t("common.apiError.noToken"), 401),
      );
    }
    return contentApi
      .put(`/content/exercises/${encodeURIComponent(code)}`, form, { onUploadProgress })
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); });
  },

  updateExerciseStatus: (code, active, rejectionReason = null) =>
    contentApi
      .patch(`/content/exercises/${encodeURIComponent(code)}/status`, { active, rejectionReason })
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  // ------------------------------------------------------------------
  // Demo-based scoring: phân tích video demo + kích hoạt chấm theo demo
  // ------------------------------------------------------------------

  /** Lưu kết quả phân tích video demo (chưa kích hoạt). */
  saveDemoAnalysis: (code, payload) =>
    contentApi
      .post(`/content/exercises/${encodeURIComponent(code)}/demo-analysis`, payload)
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  /** Kích hoạt chấm điểm theo demo (quyết định D2 — CM bấm "Áp dụng"). */
  applyDemoScoring: (code, payload) =>
    contentApi
      .post(`/content/exercises/${encodeURIComponent(code)}/demo-reference`, payload)
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  /** Tắt chấm điểm theo demo, quay lại chấm theo rule. */
  revokeDemoScoring: (code) =>
    contentApi
      .delete(`/content/exercises/${encodeURIComponent(code)}/demo-reference`)
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  /** Đọc quỹ đạo tham chiếu của video demo. */
  getDemoReference: (code) =>
    contentApi
      .get(`/content/exercises/${encodeURIComponent(code)}/demo-reference`)
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  deleteExercise: (code) =>
    contentApi
      .delete(`/content/exercises/${encodeURIComponent(code)}`)
      .catch((error) => { throw requestError(error); }),

  /**
   * Chỉ bài tập do người dùng tạo (CUSTOM) chưa được duyệt mới nằm trong hàng chờ.
   * Dùng danh sách hiện có vì backend chưa có endpoint moderation riêng.
   */
  pendingExercises: () => contentApi.get("/content/exercises/pending-moderation").then((r) => r.data),

  exerciseApprovalHistory: () => contentApi.get("/content/exercises/approval-history").then((r) => r.data),

  /** Danh sách buổi tập của Content Manager. `equipment` lọc theo dụng cụ (ALL/NONE/mã). */
  workouts: (params = {}) =>
    contentApi
      .get("/content/workouts", {
        params: {
          equipment: params.equipment || "ALL",
          // Khi CM tìm theo mã/tên, kèm cả workout đã lưu trữ để tra cứu được
          // (VD SYS_BEGINNER_FULL_BODY đã bị V97 lưu trữ nhưng còn lịch sử tập).
          includeArchived: params.includeArchived === true,
        },
      })
      .then((r) => r.data),

  updateWorkoutStatus: (code, active) =>
    contentApi
      .patch(`/content/workouts/${encodeURIComponent(code)}/status`, { active })
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  deleteWorkout: (code) =>
    contentApi
      .delete(`/content/workouts/${encodeURIComponent(code)}`)
      .catch((error) => { throw requestError(error); }),

  workout: (code) =>
    contentApi.get(`/content/workouts/${encodeURIComponent(code)}`).then((r) => r.data),

  createWorkout: (data) =>
    contentApi
      .post("/content/workouts", data)
      .then((r) => r.data)
      .catch((error) => {
        throw requestError(error);
      }),

  updateWorkout: (code, data) =>
    contentApi
      .put(`/content/workouts/${encodeURIComponent(code)}`, data)
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  cloneWorkout: (code, data) =>
    contentApi.post(`/content/workouts/${encodeURIComponent(code)}/clone`, data)
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  quickUpdateWorkout: (code, data) =>
    contentApi.patch(`/content/workouts/${encodeURIComponent(code)}/quick-update`, data)
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  /** Daily Training Plan Templates: existing workouts scheduled on training days. */
  dailyPlanTemplates: () =>
    contentApi.get("/content/daily-plan-templates").then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  dailyPlanTemplate: (code) =>
    contentApi.get(`/content/daily-plan-templates/${encodeURIComponent(code)}`).then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  createDailyPlanTemplate: (data) =>
    contentApi.post("/content/daily-plan-templates", data)
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  updateDailyPlanTemplate: (code, data) =>
    contentApi.put(`/content/daily-plan-templates/${encodeURIComponent(code)}`, data)
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  updateDailyPlanTemplateStatus: (code, active) =>
    contentApi.patch(`/content/daily-plan-templates/${encodeURIComponent(code)}/status`, { active })
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  deleteDailyPlanTemplate: (code) =>
    contentApi.delete(`/content/daily-plan-templates/${encodeURIComponent(code)}`)
      .catch((error) => { throw requestError(error); }),

  // ---- Nhịp tuần cho kế hoạch tập ----
  /** Danh sách rule nhịp tuần (level + mục tiêu + số buổi/tuần -> các thứ tập). */
  weeklyRhythmRules: () =>
    contentApi.get("/content/weekly-rhythm-rules").then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  weeklyRhythmRule: (code) =>
    contentApi.get(`/content/weekly-rhythm-rules/${encodeURIComponent(code)}`).then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  createWeeklyRhythmRule: (data) =>
    contentApi.post("/content/weekly-rhythm-rules", data)
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  updateWeeklyRhythmRule: (code, data) =>
    contentApi.put(`/content/weekly-rhythm-rules/${encodeURIComponent(code)}`, data)
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  updateWeeklyRhythmRuleStatus: (code, active) =>
    contentApi.patch(`/content/weekly-rhythm-rules/${encodeURIComponent(code)}/status`, { active })
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  deleteWeeklyRhythmRule: (code) =>
    contentApi.delete(`/content/weekly-rhythm-rules/${encodeURIComponent(code)}`)
      .catch((error) => { throw requestError(error); }),

  // ---- Ánh xạ dụng cụ: bài thay thế cho bài cần dụng cụ ----
  /** Toàn bộ ánh xạ dụng cụ do Content Manager khai báo. */
  equipmentSubstitutions: () =>
    contentApi.get("/content/equipment-substitutions").then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  createEquipmentSubstitution: (data) =>
    contentApi.post("/content/equipment-substitutions", data)
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  updateEquipmentSubstitution: (id, data) =>
    contentApi.put(`/content/equipment-substitutions/${id}`, data)
      .then((r) => r.data).catch((error) => { throw requestError(error); }),

  deleteEquipmentSubstitution: (id) =>
    contentApi.delete(`/content/equipment-substitutions/${id}`)
      .catch((error) => { throw requestError(error); }),

  // ---- Góp ý & khiếu nại của Member ----
  /**
   * Danh sách đơn góp ý.
   *
   * @param {object} filters
   * @param {string} [filters.status] lọc theo trạng thái
   * @param {string} [filters.category] lọc theo nhóm nội dung
   * @param {string} [filters.search] tìm theo tên/email thành viên hoặc tiêu đề/nội dung
   * @param {string} [filters.fromDate] ngày gửi bắt đầu (yyyy-MM-dd)
   * @param {string} [filters.toDate] ngày gửi kết thúc (yyyy-MM-dd)
   */
  feedback: (filters = {}) =>
    contentApi
      .get("/content/feedback", {
        params: {
          status: filters.status || undefined,
          category: filters.category || undefined,
          search: filters.search || undefined,
          fromDate: filters.fromDate || undefined,
          toDate: filters.toDate || undefined,
        },
      })
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  /** Chi tiết một đơn góp ý. */
  feedbackDetail: (id) =>
    contentApi
      .get(`/content/feedback/${encodeURIComponent(id)}`)
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  /** Content Manager nhận việc xử lý một đơn. */
  takeFeedback: (id) =>
    contentApi
      .patch(`/content/feedback/${encodeURIComponent(id)}/take`)
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); }),

  /** Xử lý đơn: APPROVE (tự giải quyết) | ESCALATE (chuyển lên Admin) | REJECT. */
  handleFeedback: (id, action, resolutionNote) =>
    contentApi
      .patch(`/content/feedback/${encodeURIComponent(id)}/handle`, {
        action,
        resolutionNote: resolutionNote || null,
      })
      .then((r) => r.data)
      .catch((error) => { throw requestError(error); }),
};

export default contentApi;
