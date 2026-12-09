/**
 * Tích lũy kết quả của từng bài tập trong một buổi tập.
 *
 * Member có thể tập bài bằng 2 cách:
 *  - Camera thật (màn AI Pose Tracking) -> đếm trực tiếp.
 *  - Upload file video (màn Video scan) -> hệ thống quét video rồi chấm điểm.
 *
 * Cả 2 luồng đều ghi kết quả vào đây để màn kết quả cuối cùng tổng hợp
 * được toàn bộ buổi tập.
 */

import { ensureWorkoutStorageOwner } from "./workoutStorage.js";

/** Key lưu phiên buổi tập (id + danh sách kết quả). */
const WORKOUT_KEY = "calishealth.workout.session";
/** Key lưu nơi member bắt đầu buổi tập — màn kết quả dùng để quay lại đúng chỗ. */
const WORKOUT_ORIGIN_KEY = "calishealth.workout.origin";
/**
 * Key lưu DANH SÁCH BÀI của buổi tập (theo thứ tự).
 *
 * <p>Màn kết quả chỉ biết các bài đã tập (qua `WORKOUT_KEY`), không biết bài
 * nào còn lại trong buổi. Màn "Sửa tư thế" cần danh sách đó để cho member
 * chọn "tập bài khác trong buổi tập" — nên danh sách bài được ghi lại khi
 * member bắt đầu buổi tập từ kế hoạch ngày.
 */
const WORKOUT_QUEUE_KEY = "calishealth.workout.queue";

/**
 * @typedef {object} ExerciseResult
 * @property {string} exerciseCode
 * @property {string} exerciseName
 * @property {boolean} isHold
 * @property {number} accuracy - % clean (0-100)
 * @property {number} validCount - rep hợp lệ (bài REPS) hoặc giây giữ đúng tư thế (bài HOLD)
 * @property {number} invalidCount - rep không hợp lệ (bài REPS) hoặc giây giữ sai tư thế (bài HOLD)
 * @property {number} totalCount - tổng số (rep hoặc giây)
 * @property {string[]} formIssues - các lỗi form AI phát hiện
 * @property {FormIssueStat[]} issueStats - số liệu đo chi tiết của lỗi form
 * @property {string} source - "camera" | "video"
 */

/** Đọc phiên buổi tập hiện tại (id + kết quả). */
function readSession() {
  ensureWorkoutStorageOwner();
  try {
    const raw = JSON.parse(sessionStorage.getItem(WORKOUT_KEY) || "null");
    if (raw && typeof raw === "object" && Array.isArray(raw.results)) return raw;
  } catch {
    // Bộ nhớ đầy / private mode -> tạo phiên mới.
  }
  return { id: "", results: [] };
}

/** Lưu phiên buổi tập. */
function writeSession(session) {
  ensureWorkoutStorageOwner();
  try {
    sessionStorage.setItem(WORKOUT_KEY, JSON.stringify(session));
  } catch {
    // Bộ nhớ đầy / private mode -> bỏ qua, vẫn chạy được.
  }
}

/**
 * Bắt đầu buổi tập mới -> xoá toàn bộ kết quả đã tích lũy.
 *
 * Gọi khi member bấm "Start workout" trên màn "Today's plan".
 */
export function startWorkoutSession() {
  try { sessionStorage.removeItem("calishealth.workout.videoReview"); } catch { /* Storage unavailable. */ }
  writeSession({ id: `w-${Date.now()}`, results: [] });
}

/**
 * Ghi nhớ danh sách bài của buổi tập (theo thứ tự member sẽ tập).
 *
 * <p>Dùng cho màn "Sửa tư thế": member chọn "tập bài khác trong buổi tập"
 * thì cần biết đủ bài của buổi, không chỉ các bài đã tập.
 *
 * @param {Array<object>} exercises - danh sách bài (exerciseCode, exerciseName,
 *   category, sets, reps, durationSeconds, restSeconds)
 */
export function setWorkoutQueue(exercises = []) {
  ensureWorkoutStorageOwner();
  try {
    const list = (Array.isArray(exercises) ? exercises : [])
      .filter((item) => item?.exerciseCode)
      .map((item) => ({
        exerciseCode: item.exerciseCode,
        exerciseName: item.exerciseName || "",
        category: item.category || "REPS",
        sets: item.sets ?? null,
        reps: item.reps ?? null,
        durationSeconds: item.durationSeconds ?? null,
        restSeconds: item.restSeconds ?? null,
      }));
    sessionStorage.setItem(WORKOUT_QUEUE_KEY, JSON.stringify(list));
  } catch {
    // Bộ nhớ đầy / private mode -> bỏ qua, màn "Sửa tư thế" vẫn chạy được.
  }
}

/**
 * Đọc danh sách bài của buổi tập (rỗng nếu không có).
 *
 * @returns {Array<object>}
 */
export function readWorkoutQueue() {
  ensureWorkoutStorageOwner();
  try {
    const raw = JSON.parse(sessionStorage.getItem(WORKOUT_QUEUE_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

/** Xoá danh sách bài của buổi tập. */
export function clearWorkoutQueue() {
  ensureWorkoutStorageOwner();
  try {
    sessionStorage.removeItem(WORKOUT_QUEUE_KEY);
  } catch {
    // Không quan trọng.
  }
}

/**
 * Ghi nhớ member bắt đầu buổi tập từ đâu (kế hoạch ngày hay thư viện).
 *
 * Màn kết quả cuối buổi dùng để quay lại đúng chỗ đó, thay vì luôn về "/plan".
 *
 * @param {string} path - ví dụ "/library" hoặc "/plan"
 */
export function setWorkoutOrigin(path) {
  ensureWorkoutStorageOwner();
  try {
    sessionStorage.setItem(WORKOUT_ORIGIN_KEY, path || "");
  } catch {
    // Bộ nhớ đầy / private mode -> bỏ qua, vẫn chạy được.
  }
}

/** Đọc nơi member bắt đầu buổi tập (mặc định "/plan"). */
export function readWorkoutOrigin() {
  ensureWorkoutStorageOwner();
  try {
    return sessionStorage.getItem(WORKOUT_ORIGIN_KEY) || "/plan";
  } catch {
    return "/plan";
  }
}

/** Xoá ghi nhớ nơi bắt đầu buổi tập (sau khi đã dùng xong). */
export function clearWorkoutOrigin() {
  ensureWorkoutStorageOwner();
  try {
    sessionStorage.removeItem(WORKOUT_ORIGIN_KEY);
  } catch {
    // Không quan trọng.
  }
}

/**
 * Đảm bảo đang có một phiên buổi tập (member tập bài lẻ, không bấm
 * "Start workout" thì tự tạo).
 */
export function ensureWorkoutSession() {
  const session = readSession();
  if (!session.id) {
    writeSession({ id: `w-${Date.now()}`, results: [] });
  }
}

/** Đọc toàn bộ kết quả đã tích lũy trong buổi tập. */
export function readWorkoutResults() {
  return readSession().results;
}

/**
 * Thêm (hoặc ghi đè) kết quả của một bài tập.
 *
 * @param {ExerciseResult} result
 */
export function addWorkoutResult(result) {
  if (!result?.exerciseCode) return;
  ensureWorkoutSession();
  const session = readSession();
  const results = session.results.filter(
    (item) => item.exerciseCode !== result.exerciseCode,
  );
  results.push(result);
  writeSession({ ...session, results });
}

/**
 * Tổng hợp kết quả của cả buổi tập để màn kết quả hiển thị.
 *
 * @returns {{
 *   accuracy: number,
 *   validCount: number,
 *   invalidCount: number,
 *   totalCount: number,
 *   formIssues: string[],
 *   exerciseCount: number,
 * }}
 */
export function aggregateWorkoutResults() {
  const results = readWorkoutResults();

  const validCount = results.reduce((sum, item) => sum + (item.validCount || 0), 0);
  const invalidCount = results.reduce((sum, item) => sum + (item.invalidCount || 0), 0);
  const totalCount = validCount + invalidCount;

  // % clean của cả buổi = tổng phần đúng / tổng phần đếm.
  const counted = validCount + invalidCount;
  const accuracy = counted > 0 ? Math.round((validCount / counted) * 100) : 0;

  // Lỗi form gộp theo tên, không trùng lặp.
  const formIssues = Array.from(
    new Set(results.flatMap((item) => item.formIssues || [])),
  );

  return {
    accuracy,
    validCount,
    invalidCount,
    totalCount,
    formIssues,
    exerciseCount: results.length,
  };
}
