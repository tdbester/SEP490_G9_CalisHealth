import { useEffect, useRef, useState } from "react";

/** Hệ số EMA mặc định: đủ mượt để hết rung, đủ nhanh để không trễ khi đổi động tác. */
const DEFAULT_ALPHA = 0.25;
/** Nhịp cập nhật UI mặc định (ms) ~ 7 Hz. */
const DEFAULT_THROTTLE_MS = 140;

/**
 * Làm mượt + hạ tần số cập nhật của một góc khớp để hiển thị.
 *
 * <p>Camera chạy 30–60 FPS nên góc thô đổi liên tục vài phần mười độ mỗi
 * khung hình; hiển thị nguyên xi sẽ nhấp nháy không đọc được. Hook này áp
 * hai lớp:</p>
 *
 * <ol>
 *   <li><b>EMA</b> (lọc trung bình động hàm mũ):
 *   \(S_t = \alpha Y_t + (1-\alpha) S_{t-1}\) — khử rung ngẫu nhiên của
 *   landmarker mà vẫn bám được xu hướng thật của chuyển động.</li>
 *   <li><b>Throttle</b>: chỉ đẩy giá trị đã làm mượt lên React state mỗi
 *   ~140ms, nên mỗi khung hình không còn gây một lần render.</li>
 * </ol>
 *
 * <p>Chỉ dùng cho <b>hiển thị</b>. Việc đếm rep, tính thời gian giữ và chấm
 * điểm vẫn dùng góc thô bên trong tracker để không làm sai ngưỡng phát hiện.</p>
 *
 * @param {number|null|undefined} angle góc thô của khung hình hiện tại
 * @param {{ alpha?: number, throttleMs?: number }} options
 * @returns {number|null} góc đã làm mượt, cập nhật theo nhịp throttle
 */
export default function useSmoothedAngle(angle, options = {}) {
  const { alpha = DEFAULT_ALPHA, throttleMs = DEFAULT_THROTTLE_MS } = options;

  const smoothedRef = useRef(null);
  const lastEmitRef = useRef(0);
  const [display, setDisplay] = useState(null);

  useEffect(() => {
    if (angle == null || !Number.isFinite(angle)) {
      // Mất dấu khớp -> reset để lần có lại không bị kéo về giá trị cũ.
      smoothedRef.current = null;
      lastEmitRef.current = 0;
      setDisplay(null);
      return;
    }

    const previous = smoothedRef.current;
    const next = previous == null ? angle : alpha * angle + (1 - alpha) * previous;
    smoothedRef.current = next;

    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - lastEmitRef.current < throttleMs) return;
    lastEmitRef.current = now;
    setDisplay(Math.round(next));
  }, [angle, alpha, throttleMs]);

  return display;
}
