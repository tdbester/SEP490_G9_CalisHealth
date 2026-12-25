/**
 * Tiện ích dùng chung cho luồng "member tập từ thư viện".
 *
 * Thư viện có 2 loại nội dung member có thể tập ngay:
 *  - Một bài tập đơn lẻ  -> mở màn chi tiết bài (`/exercises/:code`) rồi bấm
 *    "Start workout" để vào màn AI Pose Tracking, giống hệt luồng kế hoạch ngày.
 *  - Một workout (nhiều bài) -> xếp hàng toàn bộ bài, màn tracking tự chuyển bài
 *    kế tiếp và cuối buổi mở màn kết quả tổng hợp (`/session/result`).
 *
 * Dữ liệu bài tập trong workout từ API luôn có `exerciseCode` — đây là mã mà
 * màn tracking dùng để gửi kết quả lên server.
 */
import {
  startWorkoutSession,
  setWorkoutOrigin,
  setWorkoutSessionScope,
} from "./workoutResults";
import { libraryWorkoutScope, readSessionProgress } from "./sessionProgress";

/** Nghỉ mặc định giữa các set (giống luồng kế hoạch ngày). */
export const LIBRARY_DEFAULT_REST_SECONDS = 60;

/** Số set mặc định khi bài không khai báo. */
const DEFAULT_SETS = 3;
/** Số rep mặc định khi bài không khai báo. */
const DEFAULT_REPS = 8;
/** Số giây giữ mặc định cho bài HOLD. */
const DEFAULT_HOLD_SECONDS = 30;

/**
 * Chuẩn hoá 1 bài trong workout thành mục của hàng đợi tập.
 *
 * Chấp nhận cả 2 shape:
 *  - Shape gốc từ server: `exerciseCode`, `exerciseTitle`, `duration`, `restSeconds`.
 *  - Shape đã chuẩn hoá ở `api/library.js`: `name`, `durationSeconds`, `restSec`.
 *
 * @param {object} item
 * @returns {object|null} mục hàng đợi, hoặc null nếu bài thiếu mã (không tập được).
 */
export function toWorkoutQueueItem(item) {
  const exerciseCode = item?.exerciseCode ?? item?.code ?? null;
  if (!exerciseCode) return null;

  const isHold =
    String(item?.category ?? "").toUpperCase() === "HOLD" ||
    String(item?.countBy ?? "").toUpperCase() === "SECONDS" ||
    item?.countBy === "sec";

  const durationSeconds = item?.durationSeconds ?? item?.duration ?? null;
  const reps = item?.repsCount ?? item?.reps ?? null;

  return {
    exerciseCode,
    exerciseName:
      item?.exerciseTitle ?? item?.exerciseName ?? item?.name ?? item?.title ?? "",
    // Thông tin nhóm cơ / ảnh giải phẫu để màn tracking hiển thị ảnh anatomy
    // của bài đang tập.
    muscleGroup: item?.muscleGroup ?? item?.targetMuscle ?? null,
    anatomyImageUrl: item?.anatomyImageUrl ?? item?.anatomy_image_url ?? null,
    // Link video demo — màn tracking dùng để mở popup "Xem video demo".
    videoUrl: item?.videoUrl ?? item?.demoVideoUrl ?? item?.demo_video_url ?? null,
    category: isHold ? "HOLD" : "REPS",
    sets: Number(item?.sets) > 0 ? Number(item.sets) : DEFAULT_SETS,
    reps: isHold ? null : reps ?? DEFAULT_REPS,
    durationSeconds: isHold ? durationSeconds ?? DEFAULT_HOLD_SECONDS : null,
    restSeconds: Number(item?.restSeconds ?? item?.restSec) > 0
      ? Number(item.restSeconds ?? item.restSec)
      : LIBRARY_DEFAULT_REST_SECONDS,
  };
}

/**
 * Đổi danh sách bài trong workout thành hàng đợi tập (bỏ các bài không tập được).
 * @param {Array<object>} exercises
 * @returns {Array<object>}
 */
export function toWorkoutQueue(exercises) {
  if (!Array.isArray(exercises)) return [];
  return exercises.map(toWorkoutQueueItem).filter(Boolean);
}

/**
 * Bắt đầu buổi tập từ một workout trong thư viện.
 *
 * Mở màn chi tiết của bài đầu tiên (giống hệt luồng kế hoạch ngày) kèm danh
 * sách bài còn lại; màn tracking sẽ tự chuyển bài và mở màn kết quả tổng hợp
 * khi bài cuối cùng hoàn tất.
 *
 * @param {Function} navigate - react-router `navigate`
 * @param {Array<object>} exercises - danh sách bài của workout
 * @param {{restart?: boolean, scope?: string}} [options] - `restart` = bấm
 *   "Tập lại từ đầu" (xoá tiến độ cũ); mặc định giữ tiến độ trong ngày.
 * @returns {boolean} true nếu đã mở được buổi tập
 */
export function startLibraryWorkout(navigate, exercises, { restart = false, scope = "" } = {}) {
  const queue = toWorkoutQueue(exercises);
  if (!queue.length) return false;

  const sessionScope = scope || libraryWorkoutScope("custom", queue.map((item) => item.exerciseCode).join("-"));
  // Chỉ xoá phiên khi member CHỦ ĐỘNG tập lại từ đầu. Bấm "Bắt đầu" lúc đang
  // tập dở trong ngày thì giữ nguyên vị trí để còn "Tiếp tục".
  if (restart) {
    startWorkoutSession(sessionScope);
  } else {
    setWorkoutSessionScope(sessionScope);
  }
  // Màn kết quả cuối buổi sẽ quay lại thư viện (thay vì "/plan").
  setWorkoutOrigin("/library");

  const resume = restart ? null : readSessionProgress(sessionScope);
  // Tiếp tục giữa buổi: mở đúng bài member đã dừng, không phải bài đầu.
  const resumeIndex = resume
    ? Math.max(0, queue.findIndex((item) => item.exerciseCode === resume.exerciseCode))
    : 0;
  const startIndex = resumeIndex >= 0 ? resumeIndex : 0;
  const current = queue[startIndex] || queue[0];
  const rest = queue.slice(startIndex + 1);

  navigate(`/exercises/${encodeURIComponent(current.exerciseCode)}`, {
    state: {
      sets: current.sets,
      reps: current.reps,
      durationSeconds: current.durationSeconds,
      restSeconds: current.restSeconds,
      category: current.category,
      index: startIndex + 1,
      total: queue.length,
      nextExercises: rest,
      // Có tiến độ trong ngày -> màn tập khôi phục đúng set đang dở.
      resumeCompletedSets: resume?.completedSets || undefined,
      nextSetNumber: resume?.setNumber,
      resumeMode: resume?.mode || null,
      priorSets: resume?.mode === "video" ? resume.completedSets : undefined,
      priorSubmissions: resume?.submissions || [],
      reopenUpload: resume?.mode === "video",
      reopenCamera: resume?.mode === "camera",
      preserveWorkout: restart ? undefined : Boolean(resume?.completedSets?.length),
    },
  });
  return true;
}

/**
 * Bắt đầu tập một bài đơn lẻ từ thư viện.
 *
 * Mở màn chi tiết bài (`/exercises/:code`) — nơi có nút "Start workout" và bước
 * kiểm tra camera — rồi màn tracking đếm reps theo AI.
 *
 * @param {Function} navigate
 * @param {object} exercise - bài tập (cần `code` hoặc `exerciseCode`)
 * @param {{restart?: boolean, scope?: string}} [options]
 * @returns {boolean} true nếu bài tập tập được
 */
export function startLibraryExercise(navigate, exercise, { restart = false, scope = "" } = {}) {
  const code = exercise?.code ?? exercise?.exerciseCode ?? null;
  if (!code) return false;

  const category = resolveExerciseCategory(exercise);
  const sets = Number(exercise?.defaultSets ?? exercise?.sets) > 0
    ? Number(exercise.defaultSets ?? exercise.sets)
    : DEFAULT_SETS;
  const reps = exercise?.defaultReps ?? exercise?.reps ?? null;
  const duration = exercise?.defaultDuration ?? exercise?.duration ?? null;

  const sessionScope = scope || `exercise:${String(code).trim()}`;
  if (restart) {
    startWorkoutSession(sessionScope);
  } else {
    setWorkoutSessionScope(sessionScope);
  }
  setWorkoutOrigin("/library");

  const resume = restart ? null : readSessionProgress(sessionScope);
  navigate(`/exercises/${encodeURIComponent(code)}`, {
    state: {
      sets,
      reps: category === "HOLD" ? null : reps ?? DEFAULT_REPS,
      durationSeconds: category === "HOLD" ? duration ?? DEFAULT_HOLD_SECONDS : null,
      restSeconds: LIBRARY_DEFAULT_REST_SECONDS,
      category,
      // Mang theo toàn bộ thông tin bài tập sang màn tập để màn chi tiết
      // (và màn tracking) không bị mất dữ liệu khi API public không trả về
      // đúng bài (bài custom / bài member tự tạo).
      exercise: normalizeExercisePayload(exercise),
      // Có tiến độ trong ngày -> màn tập khôi phục đúng set đang dở.
      resumeCompletedSets: resume?.completedSets || undefined,
      nextSetNumber: resume?.setNumber,
      resumeMode: resume?.mode || null,
      priorSets: resume?.mode === "video" ? resume.completedSets : undefined,
      priorSubmissions: resume?.submissions || [],
      reopenUpload: resume?.mode === "video",
      reopenCamera: resume?.mode === "camera",
      preserveWorkout: restart ? undefined : Boolean(resume?.completedSets?.length),
    },
  });
  return true;
}

/**
 * Chuẩn hoá bài tập gửi qua route state — chỉ giữ các field an toàn (string/số).
 *
 * @param {object} exercise
 * @returns {object|null}
 */
export function normalizeExercisePayload(exercise) {
  if (!exercise || typeof exercise !== "object") return null;
  const source = exercise.exercise || exercise;
  const payload = {
    code: source.code ?? source.exerciseCode ?? null,
    id: source.id ?? null,
    name: source.name ?? source.title ?? source.exerciseTitle ?? null,
    description: source.description ?? null,
    // Bản tiếng Việt do content manager nhập: phải mang theo, nếu không màn chi
    // tiết và màn tập mở từ route state sẽ mất bản dịch dù API có trả về.
    nameVi: source.nameVi ?? source.titleVi ?? null,
    descriptionVi: source.descriptionVi ?? null,
    guideVi: source.guideVi ?? null,
    muscleGroup: source.muscleGroup ?? source.targetMuscle ?? null,
    anatomyImageUrl: source.anatomyImageUrl ?? source.anatomy_image_url ?? null,
    videoUrl: source.videoUrl ?? source.demoVideoUrl ?? null,
    category: source.category ?? null,
    defaultSets: source.defaultSets ?? source.sets ?? null,
    defaultReps: source.defaultReps ?? source.reps ?? null,
    defaultDuration: source.defaultDuration ?? source.duration ?? null,
    // Mã dụng cụ — màn chi tiết và màn tập hiển thị chú thích dụng cụ.
    equipment: source.equipment ?? null,
    // Bài đang khoá trong Cây bài tập — màn chi tiết dùng để chặn nút "Bắt đầu tập".
    locked: source.locked ?? null,
  };
  return payload;
}

/**
 * Suy ra cách đo của bài tập: HOLD (đếm giây) hay REPS (đếm số lần).
 *
 * Bài tạo bởi member thường không khai báo `category` (chỉ có "Custom"), nên
 * fallback dựa vào cấu hình mặc định: có duration mà không có reps -> HOLD.
 *
 * @param {object} exercise
 * @returns {"HOLD"|"REPS"}
 */
export function resolveExerciseCategory(exercise) {
  const raw = String(exercise?.category ?? "").toUpperCase();
  if (raw === "HOLD") return "HOLD";
  if (raw === "REPS") return "REPS";

  const reps = exercise?.defaultReps ?? exercise?.reps ?? null;
  const duration = exercise?.defaultDuration ?? exercise?.duration ?? null;
  return reps == null && duration != null ? "HOLD" : "REPS";
}
