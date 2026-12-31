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
import { progressDayKey, clearSessionProgress } from "./sessionProgress.js";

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

/**
 * Đọc phiên buổi tập hiện tại (id + kết quả).
 *
 * <p>Phiên được gắn NGÀY và PHẠM VI (buổi tập nào). Sang ngày mới hoặc mở
 * buổi tập khác thì dữ liệu cũ không còn giá trị -> trả về phiên rỗng, đúng
 * quy tắc "tiến độ chỉ áp dụng trong ngày".</p>
 *
 * @param {string} [scope] - phạm vi đang mở; bỏ trống thì không kiểm tra phạm vi
 */
function readSession(scope) {
  ensureWorkoutStorageOwner();
  try {
    const raw = JSON.parse(localStorage.getItem(WORKOUT_KEY) || "null");
    if (raw && typeof raw === "object" && Array.isArray(raw.results)) {
      // Bản ghi của ngày khác / buổi tập khác -> coi như chưa tập gì.
      if (raw.day && raw.day !== progressDayKey()) return { id: "", results: [] };
      if (scope && raw.scope && raw.scope !== scope) return { id: "", results: [] };
      return raw;
    }
  } catch {
    // Bộ nhớ đầy / private mode -> tạo phiên mới.
  }
  return { id: "", results: [] };
}

/** Lưu phiên buổi tập. */
function writeSession(session) {
  ensureWorkoutStorageOwner();
  try {
    localStorage.setItem(
      WORKOUT_KEY,
      JSON.stringify({ day: progressDayKey(), ...session }),
    );
  } catch {
    // Bộ nhớ đầy / private mode -> bỏ qua, vẫn chạy được.
  }
}

/**
 * Bắt đầu buổi tập mới -> xoá toàn bộ kết quả đã tích lũy.
 *
 * Gọi khi member bấm "Start workout" trên màn "Today's plan" hoặc mở một
 * workout/bài tập mới từ thư viện.
 *
 * @param {string} [scope] - phạm vi buổi tập (xem `sessionProgress.js`)
 */
export function startWorkoutSession(scope) {
  try { localStorage.removeItem("calishealth.workout.videoReview"); } catch { /* Storage unavailable. */ }
  // Tập lại từ đầu -> xoá luôn vị trí dừng của phạm vi này, nếu không nút
  // "Tiếp tục tập" vẫn hiện dù member vừa chọn tập lại.
  if (scope) clearSessionProgress(scope);
  writeSession({ id: `w-${Date.now()}`, scope: scope || "", results: [] });
}

/**
 * Ghi phạm vi của buổi tập đang chạy mà KHÔNG xoá kết quả đã có.
 *
 * <p>Dùng khi member mở lại đúng buổi tập đang dở: phiên cũ được giữ để
 * "Tiếp tục tập" còn số liệu các bài/set đã xong.</p>
 *
 * <p>Nếu member mở một buổi/bài KHÁC (phạm vi khác) thì kết quả của buổi trước
 * không được mang sang: bắt đầu phiên mới cho phạm vi mới.</p>
 *
 * @param {string} scope
 */
export function setWorkoutSessionScope(scope) {
  const session = readSession();
  if (!session.id) {
    startWorkoutSession(scope);
    return;
  }
  if (scope && session.scope && session.scope !== scope) {
    startWorkoutSession(scope);
    return;
  }
  writeSession({ ...session, scope: scope || session.scope || "" });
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
    localStorage.setItem(WORKOUT_QUEUE_KEY, JSON.stringify(list));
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
    const raw = JSON.parse(localStorage.getItem(WORKOUT_QUEUE_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

/** Xoá danh sách bài của buổi tập. */
export function clearWorkoutQueue() {
  ensureWorkoutStorageOwner();
  try {
    localStorage.removeItem(WORKOUT_QUEUE_KEY);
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
    localStorage.setItem(WORKOUT_ORIGIN_KEY, path || "");
  } catch {
    // Bộ nhớ đầy / private mode -> bỏ qua, vẫn chạy được.
  }
}

/** Đọc nơi member bắt đầu buổi tập (mặc định "/plan"). */
export function readWorkoutOrigin() {
  ensureWorkoutStorageOwner();
  try {
    return localStorage.getItem(WORKOUT_ORIGIN_KEY) || "/plan";
  } catch {
    return "/plan";
  }
}

/** Xoá ghi nhớ nơi bắt đầu buổi tập (sau khi đã dùng xong). */
export function clearWorkoutOrigin() {
  ensureWorkoutStorageOwner();
  try {
    localStorage.removeItem(WORKOUT_ORIGIN_KEY);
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
    writeSession({ id: `w-${Date.now()}`, scope: "", results: [] });
  }
}

/**
 * Đọc phạm vi của buổi tập đang chạy (rỗng nếu chưa có phiên).
 *
 * @returns {string}
 */
export function readWorkoutSessionScope() {
  return readSession().scope || "";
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
  // Phòng thủ ở tầng ghi: bỏ object `exercise` nếu caller lỡ đính kèm (payload
  // bài tập nguyên bản) — nó không được dùng ở màn kết quả nhưng làm phình
  // localStorage và có thể khiến lần ghi này thất bại thầm lặng.
  const { exercise: _exercisePayload, ...storedResult } = result;
  results.push(storedResult);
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
