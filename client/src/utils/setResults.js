/**
 * Quy tắc lưu & ghi đè kết quả set trong buổi tập.
 *
 * Vì sao cần file riêng:
 *  - Member có thể "làm lại set" (tập lại một set vừa xong) — khi đó set cũ bị
 *    THAY THẾ, không cộng dồn.
 *  - Điểm tổng kết của bài lấy từ các set CUỐI CÙNG (tức là sau khi đã thay
 *    thế xong).
 *  - Server cần biết điểm form của từng set, nên mỗi set mang theo `formScore`.
 *
 * Mọi hàm ở đây đều thuần tuý (không đụng React) để test được bằng script Node.
 */

/**
 * @typedef {object} SetResult
 * @property {number} setNumber      - số thứ tự set (1-based)
 * @property {number} totalReps      - tổng số rep của set
 * @property {number} cleanReps      - số rep đạt (bài REPS)
 * @property {number} totalSeconds   - tổng thời gian của set (giây)
 * @property {number} cleanSeconds   - số giây giữ đúng tư thế (bài HOLD)
 * @property {number|null} formScore - điểm tư thế của set (0-100)
 */

/**
 * Tạo object set chuẩn hoá — luôn có `setNumber` để ghi đè được theo vị trí.
 *
 * @param {object} raw - dữ liệu set thô
 * @param {number} [fallbackNumber] - số thứ tự dùng khi raw không có
 * @returns {SetResult}
 */
export function normalizeSet(raw, fallbackNumber = 1) {
  const number = Number.isFinite(raw?.setNumber) && raw.setNumber > 0
    ? Math.round(raw.setNumber)
    : fallbackNumber;
  return {
    setNumber: number,
    totalReps: toCount(raw?.totalReps),
    cleanReps: toCount(raw?.cleanReps),
    totalSeconds: toCount(raw?.totalSeconds),
    cleanSeconds: toCount(raw?.cleanSeconds),
    formScore: toScore(raw?.formScore),
    elapsedSeconds: raw?.elapsedSeconds != null ? toCount(raw.elapsedSeconds) : null,
    restSecondsBefore: raw?.restSecondsBefore != null ? toCount(raw.restSecondsBefore) : null,
  };
}

/** Đưa về số nguyên không âm (giá trị thiếu = 0). */
function toCount(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return 0;
  return Math.round(number);
}

/** Điểm 0-100, giá trị không hợp lệ -> null (không phải 0). */
function toScore(value) {
  // null/undefined = chưa có điểm -> giữ null (không phải 0, vì 0 nghĩa là "tệ").
  if (value == null) return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.min(100, Math.max(0, Math.round(number)));
}

/**
 * Chuẩn hoá cả danh sách set — sắp xếp theo số thứ tự và loại set rỗng.
 *
 * Set không có dữ liệu nào (0 rep, 0 giây) bị loại vì server từ chối.
 *
 * @param {Array} sets
 * @returns {SetResult[]}
 */
export function normalizeSets(sets) {
  if (!Array.isArray(sets)) return [];
  // Mỗi số hiệp chỉ giữ kết quả LẦN CUỐI (set tập lại ghi đè set cũ), kể cả khi
  // mảng đầu vào còn sót bản cũ từ snapshot/tiến độ của lần tập trước.
  const byNumber = new Map();
  sets.forEach((set, index) => {
    const normalized = normalizeSet(set, index + 1);
    byNumber.set(normalized.setNumber, normalized);
  });
  return [...byNumber.values()]
    .filter((set) => set.totalReps > 0 || set.totalSeconds > 0)
    .sort((a, b) => a.setNumber - b.setNumber);
}

/**
 * Chuẩn hoá danh sách set cho TIẾN ĐỘ tập (khác `normalizeSets`).
 *
 * <p>`normalizeSets` loại set rỗng vì server từ chối dữ liệu trống, nhưng
 * tiến độ qua màn nghỉ phải GIỮ placeholder của set đã "kết thúc" kể cả khi
 * hệ thống không đếm được rep/giây nào. Nếu loại set rỗng, độ dài mảng bị
 * thiếu so với số set đã qua và màn nghỉ khôi phục lại ĐÚNG set đó -> vòng
 * lặp không bao giờ đếm tiếp hiệp dù member bấm Tiếp tục/Skip.</p>
 *
 * <p>Hàm này chỉ khử trùng theo số set (giữ lần ghi cuối), sắp xếp tăng dần
 * và KHÔNG lọc set rỗng. Khi gửi server vẫn dùng `normalizeSets`.</p>
 *
 * @param {Array} sets
 * @returns {SetResult[]}
 */
export function normalizeSetsForProgress(sets) {
  if (!Array.isArray(sets)) return [];
  const byNumber = new Map();
  sets.forEach((set, index) => {
    const normalized = normalizeSet(set, index + 1);
    byNumber.set(normalized.setNumber, normalized);
  });
  return [...byNumber.values()].sort((a, b) => a.setNumber - b.setNumber);
}

/**
 * Giải quyết số set đang tập từ dữ liệu truyền qua màn nghỉ / resume.
 *
 * <p>Một nguồn chân lý duy nhất cho tracking, rest và resume để các màn
 * không lệch nhau: số set đã xong được suy từ cả độ dài danh sách, số set
 * lớn nhất đã lưu và `requestedNextSetNumber`, rồi chặn ở tổng số set.
 * Cách cũ ở màn nghỉ chỉ lấy `completedSets.length` nên dữ liệu cũ (thiếu
 * set rỗng) làm số hiệp đứng yên.</p>
 *
 * @param {object} params
 * @param {Array} [params.completedSets]
 * @param {number} [params.requestedNextSetNumber] - set caller muốn tập tiếp
 * @param {number} [params.totalSets]
 * @param {number|null} [params.redoSetNumber] - set đang làm lại, nếu có
 * @returns {{completedSets: SetResult[], doneSetNumber: number, activeSetNumber: number, isLastSet: boolean}}
 */
export function resolveSessionSetState({
  completedSets = [],
  requestedNextSetNumber = null,
  totalSets = 1,
  redoSetNumber = null,
} = {}) {
  const total = Math.max(1, Math.round(Number(totalSets) || 1));
  let sets = normalizeSetsForProgress(completedSets);
  const redo = redoSetNumber != null && Number.isFinite(Number(redoSetNumber))
    ? Math.max(1, Math.round(Number(redoSetNumber)))
    : null;
  if (redo != null) {
    sets = sets.filter((set) => set.setNumber !== redo);
  }
  const maxSavedSet = sets.reduce((max, set) => Math.max(max, set.setNumber), 0);
  const requested = requestedNextSetNumber != null && Number.isFinite(Number(requestedNextSetNumber))
    ? Math.round(Number(requestedNextSetNumber))
    : null;
  let done = Math.max(sets.length, maxSavedSet, requested != null ? requested - 1 : 0);
  done = Math.min(total, Math.max(0, done));
  let active;
  if (redo != null) {
    active = Math.min(total, redo);
    done = Math.min(done, active - 1);
  } else if (done >= total) {
    active = total;
  } else {
    active = Math.min(total, Math.max(done + 1, requested ?? done + 1));
  }
  return {
    completedSets: sets,
    doneSetNumber: done,
    activeSetNumber: active,
    isLastSet: done >= total,
  };
}

/**
 * Gỡ bỏ một set khỏi danh sách (dùng khi member chọn "làm lại set").
 *
 * @param {Array} sets
 * @param {number} setNumber - số thứ tự set cần gỡ
 * @returns {Array} danh sách set mới (không sửa danh sách cũ)
 */
export function removeSet(sets, setNumber) {
  if (!Array.isArray(sets)) return [];
  return sets.filter((set) => set.setNumber !== setNumber);
}

/**
 * Thay thế một set bằng kết quả mới (dùng khi member tập lại set).
 *
 * - Set có sẵn  -> thay tại đúng vị trí (giữ thứ tự).
 * - Set chưa có -> thêm vào cuối rồi sắp xếp lại theo số thứ tự.
 *
 * @param {Array} sets
 * @param {object} newSet - kết quả của lần tập mới
 * @returns {Array} danh sách set mới (không sửa danh sách cũ)
 */
export function replaceSet(sets, newSet) {
  const incoming = normalizeSet(newSet, (sets?.length || 0) + 1);
  const list = Array.isArray(sets) ? [...sets] : [];
  const index = list.findIndex((set) => set.setNumber === incoming.setNumber);
  if (index >= 0) {
    list[index] = incoming;
  } else {
    list.push(incoming);
  }
  return list.sort((a, b) => a.setNumber - b.setNumber);
}

/**
 * Điểm tư thế trung bình của bài — lấy từ các set cuối cùng.
 *
 * Mỗi set mang `formScore` (điểm của lần tập CUỐI CÙNG của set đó, vì lần
 * tập lại đã thay thế set cũ). Điểm bài = trung bình các set có điểm.
 *
 * @param {Array} sets
 * @returns {number|null} điểm 0-100, null khi không set nào có điểm
 */
export function aggregateFormScore(sets) {
  const scores = (Array.isArray(sets) ? sets : [])
    .map((set) => toScore(set?.formScore))
    .filter((score) => score != null);
  if (scores.length === 0) return null;
  const sum = scores.reduce((total, score) => total + score, 0);
  return Math.round(sum / scores.length);
}

/**
 * Tổng hợp số đếm của bài (dùng cho % clean và progression rules).
 *
 * @param {Array} sets
 * @returns {{ totalReps: number, cleanReps: number, totalSeconds: number, cleanSeconds: number }}
 */
export function aggregateCounts(sets) {
  const list = Array.isArray(sets) ? sets : [];
  return {
    totalReps: list.reduce((sum, set) => sum + toCount(set?.totalReps), 0),
    cleanReps: list.reduce((sum, set) => sum + toCount(set?.cleanReps), 0),
    totalSeconds: list.reduce((sum, set) => sum + toCount(set?.totalSeconds), 0),
    cleanSeconds: list.reduce((sum, set) => sum + toCount(set?.cleanSeconds), 0),
  };
}

/**
 * % clean của bài.
 *
 * - Bài REPS: cleanReps / totalReps
 * - Bài HOLD: cleanSeconds / totalSeconds
 *
 * @param {Array} sets
 * @param {boolean} isHold
 * @returns {number|null} 0-100, null khi chưa có mẫu nào
 */
/** Planned completion: missing sets contribute zero; extra work cannot replace a skipped set. */
export function plannedCompletion(result = {}) {
  const count = (value) => Math.max(0, Number(value) || 0);
  const plannedSets = Math.floor(count(result.sets));
  const target = count(result.isHold ? result.durationSeconds : result.reps);
  const denominator = plannedSets * target;
  if (!denominator) return null;
  let clean = 0;
  if (Array.isArray(result.setResults)) {
    const latest = new Map();
    result.setResults.forEach((set, index) => {
      const number = set.setNumber ?? index + 1;
      if (Number.isInteger(number) && number >= 1 && number <= plannedSets) latest.set(number, set);
    });
    for (const set of latest.values()) {
      clean += Math.min(target, count(result.isHold ? set.cleanSeconds : set.cleanReps));
    }
  } else {
    // Older sessions only stored the aggregate; per-set caps cannot be reconstructed.
    clean = Math.min(denominator, count(result.validCount));
  }
  return Math.round(clean / denominator * 100);
}

/**
 * Accuracy đúng theo từng set: trung bình cộng % hoàn thành của MỖI set.
 *
 * Khác với `aggregateCleanRate` (tổng clean / tổng count) — cách đó để set
 * nhiều rep lấn át set ít rep nên điểm bị đội lên. Ở đây mỗi set đóng góp đúng
 * 1 phiếu, và mẫu số là mục tiêu kế hoạch (15 reps / 30s) chứ không phải số
 * rep thực tế đếm được (đếm thừa không được cộng điểm).
 *
 * @param {Array} sets - setResults của 1 bài
 * @param {boolean} isHold
 * @param {number} target - reps hoặc giây mục tiêu
 * @param {number} plannedSets - số set theo kế hoạch
 * @returns {number|null} 0-100, null khi không có set nào có dữ liệu
 */
export function averageSetAccuracy(sets, isHold, target, plannedSets) {
  const list = Array.isArray(sets) ? sets : [];
  const goal = Math.max(0, Number(target) || 0);
  const byNumber = new Map();
  list.forEach((set, index) => {
    const number = set.setNumber ?? index + 1;
    if (Number.isInteger(number) && number >= 1) {
      // Set tập lại -> chỉ giữ kết quả LẦN CUỐI cùng số hiệu.
      byNumber.set(number, set);
    }
  });
  const validNumbers = [...byNumber.keys()].filter(
    (number) => !plannedSets || number <= plannedSets,
  );
  if (validNumbers.length === 0 || goal <= 0) return null;
  const sum = validNumbers.reduce((total, number) => {
    const set = byNumber.get(number);
    const clean = Math.max(0, Math.min(goal, Number(isHold ? set?.cleanSeconds : set?.cleanReps) || 0));
    return total + (clean / goal) * 100;
  }, 0);
  return Math.round(sum / validNumbers.length);
}

export function aggregateCleanRate(sets, isHold) {
  const { totalReps, cleanReps, totalSeconds, cleanSeconds } = aggregateCounts(sets);
  const total = isHold ? totalSeconds : totalReps;
  if (total <= 0) return null;
  const clean = isHold ? cleanSeconds : cleanReps;
  return Math.round((clean / total) * 100);
}
