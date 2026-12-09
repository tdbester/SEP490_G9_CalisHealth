/**
 * Tính khối "Tổng kết hiệp vừa rồi" cho màn nghỉ (session/rest).
 *
 * <p>Bài REPS: lấy NGUYÊN khối thông số chính của màn tập (session/tracking)
 * — tên bài · Reps / số rep đếm được / `/ N reps · Set N · mm:ss`.
 *
 * <p>Trước đây màn nghỉ hiển thị `cleanReps / config.reps` (số rep ĐẠT CHUẨN kỹ
 * thuật) nên member tập đủ 12 rep vẫn thấy `0 / 12`, lệch với con số mà màn
 * tập hiển thị. Bài HOLD giữ nguyên cách hiển thị cũ.
 */

/** Định dạng mm:ss — dùng cho thời gian tập (giống màn tracking). */
export function formatClock(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Dựng khối thông số chính cho màn nghỉ.
 *
 * @param {object} params
 * @param {object|null} params.lastSet - số liệu set vừa xong (từ màn tracking).
 * @param {object} params.config - cấu hình bài đang tập (reps / category / ...).
 * @param {string} params.exerciseName - tên bài để hiển thị.
 * @param {number} params.doneSetNumber - số hiệp vừa xong (fallback).
 * @returns {{
 *   isHold: boolean,
 *   title: string,
 *   value: string,
 *   sub: string,
 *   label: string,
 * }} `label` là khoá i18n của nhãn (chỉ dùng cho bài HOLD).
 */
export function buildRestSummary({ lastSet, config = {}, exerciseName = "", doneSetNumber = 0 } = {}) {
  const isHold = config.category === "HOLD";

  if (isHold) {
    return {
      isHold: true,
      title: "",
      value: `${lastSet?.totalSeconds ?? 0}s`,
      sub: "",
      label: "member.rest.holdMetric",
    };
  }

  const target = config.reps ?? 12;
  const done = lastSet?.totalReps ?? 0;
  const setNumber = lastSet?.setNumber ?? doneSetNumber;
  const elapsed = lastSet?.elapsedSeconds ?? 0;

  return {
    isHold: false,
    title: `${exerciseName} · Reps`,
    // Giống hệt màn tracking: số rep đếm được, đệm 2 chữ số.
    value: String(done).padStart(2, "0"),
    sub: `/ ${target} reps · Set ${setNumber} · ${formatClock(elapsed)}`,
    label: "member.rest.repsMetric",
  };
}
