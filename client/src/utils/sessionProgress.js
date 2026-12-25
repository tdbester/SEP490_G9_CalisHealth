/**
 * Tiến độ tập dở của member — dùng chung cho CẢ 4 nguồn bài:
 *  - system exercise / member-provided exercise (tập 1 bài lẻ),
 *  - system workout / custom workout (tập cả buổi từ thư viện),
 *  - daily training plan (`/plan`).
 *
 * <p>Mục đích: nút "Tiếp tục tập" đưa member về ĐÚNG bài và ĐÚNG set đang dở,
 * còn "Tập lại từ đầu" xoá tiến độ đó và bắt đầu lại từ set 1.</p>
 *
 * <p><b>Chỉ áp dụng trong ngày.</b> Mỗi bản ghi nằm dưới key
 * `calishealth.session.progress:<owner>:<YYYY-MM-DD>` nên sang ngày mới là
 * không đọc được nữa (và key của ngày cũ bị dọn) — member chỉ có thể tập từ đầu.
 * Nhờ vậy quy tắc "qua ngày là reset" đúng cho cả library lẫn daily plan,
 * không phụ thuộc vào việc member còn mở tab hay không.</p>
 */

import { ensureWorkoutStorageOwner } from "./workoutStorage.js";

/** Tiền tố key tiến độ (phần sau là owner + ngày). */
const PROGRESS_KEY_PREFIX = "calishealth.session.progress";

/**
 * Khoá ngày theo giờ local (YYYY-MM-DD).
 *
 * <p>Dùng giờ local chứ không UTC: member ở UTC+7 tập lúc 23h vẫn phải tính là
 * ngày hôm đó, không phải ngày hôm sau.</p>
 *
 * @param {Date} [date]
 * @returns {string}
 */
export function progressDayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Phạm vi tiến độ của MỘT BÀI tập lẻ (system exercise / member-provided).
 *
 * @param {string} exerciseCode
 * @returns {string}
 */
export function exerciseScope(exerciseCode) {
  return `exercise:${String(exerciseCode || "").trim()}`;
}

/**
 * Phạm vi tiến độ của MỘT BUỔI tập mở từ thư viện.
 *
 * @param {"system"|"custom"} kind - loại workout
 * @param {string|number} id - id workout
 * @returns {string}
 */
export function libraryWorkoutScope(kind, id) {
  return `workout:${kind || "custom"}:${String(id ?? "")}`;
}

/**
 * Phạm vi tiến độ của MỘT BUỔI trong kế hoạch ngày.
 *
 * @param {string} workoutCode
 * @returns {string}
 */
export function planScope(workoutCode) {
  return `plan:${String(workoutCode || "").trim()}`;
}

/** Key localStorage của một ngày. */
function dayStorageKey(owner, day) {
  return `${PROGRESS_KEY_PREFIX}:${encodeURIComponent(owner)}:${day}`;
}

/**
 * Xoá bản ghi tiến độ của các NGÀY KHÁC.
 *
 * <p>Không dọn thì mỗi ngày tập lại thêm một key và localStorage phình dần;
 * dọn ở đây cũng là bước thực thi quy tắc "qua ngày là reset".</p>
 */
function purgeOtherDays(owner, keepDay) {
  const stale = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key?.startsWith(`${PROGRESS_KEY_PREFIX}:`)) continue;
    if (key === dayStorageKey(owner, keepDay)) continue;
    // Chỉ dọn key của chính member này (key của người khác đã bị
    // `ensureWorkoutStorageOwner` dọn khi đăng nhập).
    if (key.startsWith(`${PROGRESS_KEY_PREFIX}:${encodeURIComponent(owner)}:`)) stale.push(key);
  }
  stale.forEach((key) => localStorage.removeItem(key));
}

/** Đọc toàn bộ tiến độ của hôm nay: `{ [scope]: entry }`. */
function readDayMap(date = new Date()) {
  const owner = ensureWorkoutStorageOwner();
  const day = progressDayKey(date);
  if (!owner) return {};
  try {
    purgeOtherDays(owner, day);
    const raw = JSON.parse(localStorage.getItem(dayStorageKey(owner, day)) || "null");
    if (!raw || raw.day !== day || typeof raw.entries !== "object" || !raw.entries) return {};
    return raw.entries;
  } catch {
    return {};
  }
}

/** Ghi lại tiến độ của hôm nay. */
function writeDayMap(entries, date = new Date()) {
  const owner = ensureWorkoutStorageOwner();
  const day = progressDayKey(date);
  if (!owner) return;
  try {
    localStorage.setItem(dayStorageKey(owner, day), JSON.stringify({ day, entries }));
  } catch {
    // Bộ nhớ đầy / private mode -> bỏ qua, màn vẫn chạy được.
  }
}

/**
 * Đọc tiến độ đang dở của một phạm vi (chỉ trong ngày).
 *
 * @param {string} scope
 * @param {Date} [date]
 * @returns {{exerciseCode: string, exerciseIndex: number, setNumber: number,
 *   completedSets: Array<object>, updatedAt: number} | null}
 */
export function readSessionProgress(scope, date = new Date()) {
  if (!scope) return null;
  const entry = readDayMap(date)[scope];
  if (!entry || typeof entry !== "object") return null;
  const completedSets = Array.isArray(entry.completedSets) ? entry.completedSets : [];
  const setNumber = Number(entry.setNumber) > 0 ? Number(entry.setNumber) : completedSets.length + 1;
  const exerciseIndex = Number(entry.exerciseIndex) > 0 ? Number(entry.exerciseIndex) : 0;
  return {
    exerciseCode: String(entry.exerciseCode || ""),
    exerciseIndex,
    setNumber,
    completedSets,
    mode: entry.mode || null,
    // Video đã quét của bài này (fingerprint) — để resume vẫn cảnh báo trùng file.
    submissions: Array.isArray(entry.submissions) ? entry.submissions : [],
    updatedAt: Number(entry.updatedAt) || 0,
  };
}

/**
 * Có tiến độ để "tiếp tục" không?
 *
 * <p>Chỉ tính là tiếp tục được khi member đã xong ít nhất 1 set — nếu chưa có
 * set nào thì "tiếp tục" chẳng khác gì "tập từ đầu".</p>
 *
 * @param {string} scope
 * @param {Date} [date]
 * @returns {boolean}
 */
export function hasSessionProgress(scope, date = new Date()) {
  const entry = readSessionProgress(scope, date);
  return Boolean(entry && entry.completedSets.length > 0);
}

/**
 * Ghi/cập nhật tiến độ của một phạm vi.
 *
 * @param {string} scope
 * @param {{exerciseCode?: string, exerciseIndex?: number, setNumber?: number,
 *   completedSets?: Array<object>}} patch
 * @param {Date} [date]
 */
export function writeSessionProgress(scope, patch = {}, date = new Date()) {
  if (!scope) return;
  const entries = readDayMap(date);
  const previous = entries[scope] || {};
  const completedSets = Array.isArray(patch.completedSets)
    ? patch.completedSets
    : (Array.isArray(previous.completedSets) ? previous.completedSets : []);
  const setNumber = Number(patch.setNumber) > 0
    ? Number(patch.setNumber)
    : Number(previous.setNumber) || completedSets.length + 1;
  const exerciseIndex = Number(patch.exerciseIndex) > 0
    ? Number(patch.exerciseIndex)
    : Number(previous.exerciseIndex) || 0;

  entries[scope] = {
    exerciseCode: patch.exerciseCode ?? previous.exerciseCode ?? "",
    exerciseIndex,
    setNumber,
    completedSets,
    // Mode cua set cuoi cung (camera/video) de resume mo dung popup.
    mode: patch.mode ?? previous.mode ?? null,
    // Fingerprint các video đã quét của bài này — resume vẫn cảnh báo trùng file.
    submissions: Array.isArray(patch.submissions)
      ? patch.submissions
      : (Array.isArray(previous.submissions) ? previous.submissions : []),
    updatedAt: Date.now(),
  };
  writeDayMap(entries, date);
}

/**
 * Xoá tiến độ của một phạm vi ("Tập lại từ đầu"), hoặc của tất cả phạm vi.
 *
 * @param {string} [scope] - bỏ trống thì xoá hết tiến độ hôm nay
 * @param {Date} [date]
 */
export function clearSessionProgress(scope, date = new Date()) {
  const entries = readDayMap(date);
  if (!scope) {
    writeDayMap({}, date);
    return;
  }
  if (!(scope in entries)) return;
  delete entries[scope];
  writeDayMap(entries, date);
}
