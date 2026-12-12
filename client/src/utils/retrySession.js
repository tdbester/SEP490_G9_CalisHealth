/**
 * LƯU ĐỒNG LUỒNG "TẬP LẠI" từ màn "Sửa tư thế" (Form correction).
 *
 * <p>Member bấm "Tập lại bài này" -> mở menu với 2 lựa chọn:
 * <ol>
 *   <li><b>Tập lại bài này từ đầu</b> — xoá sạch dữ liệu set đã tập rồi vào
 *       lại màn đếm rep từ hiệp 1.</li>
 *   <li><b>Chọn bài khác trong buổi tập</b> — hiện danh sách bài của buổi tập,
 *       bấm 1 bài -> sang màn CHI TIẾT bài tập đó (member xem demo rồi mới tập).</li>
 * </ol>
 *
 * <p>File này thuần túy về toán/dữ liệu (không phụ thuộc React) nên script
 * kiểm thử nạp được trực tiếp.
 */

/**
 * Các key `sessionStorage` của màn tập (đếm rep / giữ) cần XOÁ khi tập lại
 * từ đầu — nếu không, màn tập sẽ nạp lại set đã hoàn thành và lỗi form cũ.
 *
 * <p>Khai báo ở đây (thay vì rải ở từng màn) để không sót key nào.
 */
export const TRACKING_SESSION_KEYS = [
  "calishealth.tracking.session",
  "calishealth.tracking.completedSets",
  "calishealth.tracking.lastSet",
  "calishealth.tracking.formIssues",
  "calishealth.tracking.issueSnapshot",
];

/**
 * Cấu hình mặc định khi bài tập không khai báo (khớp với màn tracking).
 */
export const DEFAULT_SETS = 3;
export const DEFAULT_REPS = 12;
export const DEFAULT_HOLD_SECONDS = 30;
export const DEFAULT_REST_SECONDS = 60;

/**
 * Chuẩn hoá 1 bài tập về cùng một khuôn.
 *
 * @param {object} item - `{ exerciseCode, exerciseName, category, sets, reps,
 *   durationSeconds, restSeconds }`
 * @returns {object|null} null nếu không có mã bài
 */
export function normalizeExerciseItem(item) {
  const exerciseCode = String(item?.exerciseCode || "").trim();
  if (!exerciseCode) return null;
  const category = String(item?.category || "REPS").toUpperCase() === "HOLD"
    ? "HOLD"
    : "REPS";
  return {
    exerciseCode,
    exerciseName: String(item?.exerciseName || "").trim(),
    // Bản tiếng Việt đi theo suốt luồng tập lại -> màn chi tiết / tracking / kết quả.
    exerciseNameVi: item?.exerciseNameVi ?? null,
    category,
    sets: Number.isFinite(Number(item?.sets)) ? Number(item.sets) : null,
    reps: Number.isFinite(Number(item?.reps)) ? Number(item.reps) : null,
    durationSeconds: Number.isFinite(Number(item?.durationSeconds))
      ? Number(item.durationSeconds)
      : null,
    restSeconds: Number.isFinite(Number(item?.restSeconds))
      ? Number(item.restSeconds)
      : null,
  };
}

/**
 * Ghép danh sách bài của buổi tập: bài ĐANG TẬP đứng đầu, rồi tới các bài còn
 * lại (theo đúng thứ tự buổi tập).
 *
 * <p>Danh sách gốc là `queue` (toàn bộ bài của buổi tập). Bài đang tập được
 * tìm trong đó theo `exerciseCode`; các bài còn lại là những bài nằm SAU nó.
 *
 * @param {object} options
 * @param {object} options.current - bài đang tập (có thể rỗng)
 * @param {Array<object>} options.queue - toàn bộ bài của buổi tập
 * @param {Array<object>} [options.nextExercises] - danh sách bài còn lại do
 *   màn tracking truyền xuống (dùng khi không có `queue`)
 * @returns {Array<object>} danh sách bài để hiển thị trong menu
 */
export function buildWorkoutExerciseList({ current, queue = [], nextExercises = [] } = {}) {
  const all = (Array.isArray(queue) ? queue : [])
    .map(normalizeExerciseItem)
    .filter(Boolean);

  const currentItem = normalizeExerciseItem(current);

  // Tìm vị trí bài đang tập trong danh sách buổi tập.
  let currentIndex = -1;
  if (currentItem) {
    currentIndex = all.findIndex((item) => item.exerciseCode === currentItem.exerciseCode);
  }

  let rest = [];
  if (currentIndex >= 0) {
    // Bài đang tập nằm trong buổi -> các bài còn lại là những bài sau nó.
    rest = all.slice(currentIndex + 1);
  } else if (Array.isArray(nextExercises) && nextExercises.length) {
    // Không có `queue` -> dùng danh sách bài còn lại do màn tracking truyền xuống.
    rest = nextExercises.map(normalizeExerciseItem).filter(Boolean);
  }

  // Bài đang tập đứng đầu, lấy cấu hình đầy đủ nhất có sẵn.
  const head = currentItem
    ? {
      ...currentItem,
      ...(all[currentIndex] || {}),
      // Tên bài do màn hiện tại mang vào là chính xác nhất.
      exerciseName: currentItem.exerciseName || all[currentIndex]?.exerciseName || "",
    }
    : null;

  const list = head ? [head, ...rest] : rest;

  // Loại trùng mã bài (bài đang tập có thể lặp trong danh sách buổi).
  const seen = new Set();
  return list.filter((item) => {
    if (seen.has(item.exerciseCode)) return false;
    seen.add(item.exerciseCode);
    return true;
  });
}

/**
 * Tạo `location.state` cho màn chi tiết bài tập (`/exercises/:code`).
 *
 * <p>Màn chi tiết đọc `state.index` để biết đây là bài trong buổi tập (không
 * mở phiên tập mới) và truyền tiếp `nextExercises` xuống màn tập.
 *
 * @param {object} exercise - bài được chọn
 * @param {object} options
 * @param {number} options.index - vị trí bài trong buổi (1-based)
 * @param {number} options.total - tổng số bài của buổi
 * @param {Array<object>} options.nextExercises - các bài còn lại SAU bài này
 * @returns {object} state cho `navigate("/exercises/:code", { state })`
 */
export function buildExerciseDetailState(exercise, { index = 1, total = 1, nextExercises = [] } = {}) {
  const item = normalizeExerciseItem(exercise);
  return {
    sets: item?.sets ?? undefined,
    reps: item?.reps ?? undefined,
    durationSeconds: item?.durationSeconds ?? undefined,
    restSeconds: item?.restSeconds ?? DEFAULT_REST_SECONDS,
    category: item?.category ?? "REPS",
    index,
    total,
    /**
     * Mở bài từ buổi tập đang chạy ("Tập lại bài này") -> màn chi tiết bỏ qua
     * khoá của Exercise Tree, giống đường vào từ daily training plan.
     */
    fromWorkoutSession: true,
    nextExercises: (Array.isArray(nextExercises) ? nextExercises : [])
      .map(normalizeExerciseItem)
      .filter(Boolean),
    /**
     * Dữ liệu bài tối thiểu kèm theo.
     *
     * <p>Màn chi tiết dùng `state.exercise` làm FALLBACK khi API public không
     * trả về bài (bài custom của member) -> không có nó thì member thấy
     * "không tìm thấy bài tập" dù bài vẫn tồn tại.
     */
    exercise: exercise
      ? {
        name: exercise.exerciseName || exercise.name || exercise.exerciseCode,
        nameVi: exercise.exerciseNameVi ?? exercise.nameVi ?? null,
        category: item?.category ?? "REPS",
      }
      : undefined,
  };
}

/**
 * Tạo `location.state` cho màn tập (`/session/tracking`) khi tập lại.
 *
 * @param {object} exercise - bài được tập
 * @param {object} options
 * @param {number} options.index - vị trí bài trong buổi (1-based)
 * @param {number} options.total - tổng số bài của buổi
 * @param {Array<object>} options.nextExercises - các bài còn lại SAU bài này
 * @returns {object} state cho `navigate("/session/tracking", { state })`
 */
export function buildTrackingState(exercise, { index = 1, total = 1, nextExercises = [] } = {}) {
  const item = normalizeExerciseItem(exercise) || {};
  return {
    exerciseCode: item.exerciseCode || "",
    exerciseName: item.exerciseName || "",
    exerciseNameVi: item.exerciseNameVi ?? null,
    category: item.category || "REPS",
    sets: item.sets ?? DEFAULT_SETS,
    reps: item.reps ?? DEFAULT_REPS,
    durationSeconds: item.durationSeconds ?? DEFAULT_HOLD_SECONDS,
    restSeconds: item.restSeconds ?? DEFAULT_REST_SECONDS,
    index,
    total,
    nextExercises: (Array.isArray(nextExercises) ? nextExercises : [])
      .map(normalizeExerciseItem)
      .filter(Boolean),
  };
}

/**
 * Mô tả ngắn cấu hình 1 bài cho menu ("3 hiệp × 12 lần").
 *
 * @param {object} exercise
 * @param {(key: string, options?: object) => string} t - hàm dịch
 * @returns {string}
 */
export function describeExerciseVolume(exercise, t) {
  const item = normalizeExerciseItem(exercise);
  if (!item) return "";
  const sets = item.sets ?? DEFAULT_SETS;
  const count =
    item.category === "HOLD"
      ? item.durationSeconds ?? DEFAULT_HOLD_SECONDS
      : item.reps ?? DEFAULT_REPS;
  const unit = t(
    item.category === "HOLD" ? "member.plan.secondsUnit" : "member.plan.repsUnit",
    { count },
  );
  return t("member.plan.summarySets", { sets, count: unit });
}
