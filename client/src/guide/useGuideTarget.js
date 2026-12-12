import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Đo vị trí phần tử đang được hướng dẫn trong viewport.
 *
 * Một target có thể chưa render ngay (trang đang tải dữ liệu) hoặc đổi kích
 * thước khi ảnh/danh sách load xong, nên hook này:
 *   1. Chờ target xuất hiện, tối đa `TIMEOUT_MS` rồi báo "missing" để tour bỏ bước.
 *   2. Đo bằng getBoundingClientRect (toạ độ viewport, khớp với overlay fixed).
 *   3. Theo dõi ResizeObserver + scroll/resize để cập nhật spotlight.
 *
 * Không dùng `scrollIntoView` mặc định vì nó có thể đẩy target sát mép trên,
 * khiến card hướng dẫn không còn chỗ hiển thị.
 */

const TIMEOUT_MS = 2000;
const RETRY_MS = 80;

/** Khoảng trống quanh target để spotlight không cắt sát viền phần tử. */
const PADDING = 6;

function measure(element) {
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return {
    top: rect.top - PADDING,
    left: rect.left - PADDING,
    width: rect.width + PADDING * 2,
    height: rect.height + PADDING * 2,
  };
}

/** Cuộn target vào giữa màn hình nếu nó đang nằm ngoài viewport. */
function ensureVisible(element) {
  const rect = element.getBoundingClientRect();
  const viewportHeight = window.innerHeight || 0;
  const outOfView = rect.top < 0 || rect.bottom > viewportHeight;
  if (!outOfView) return;
  element.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
}

/**
 * @param {string|null|undefined} guideId giá trị của thuộc tính `data-guide`
 * @param {boolean} active có đang chạy tour hay không
 * @returns {{ rect: object|null, status: "idle"|"waiting"|"ready"|"missing", remeasure: Function }}
 */
export default function useGuideTarget(guideId, active) {
  const [state, setState] = useState({ rect: null, status: "idle" });
  const elementRef = useRef(null);

  const remeasure = useCallback(() => {
    const element = elementRef.current;
    if (!element) return;
    const rect = measure(element);
    setState((current) =>
      rect
        ? { rect, status: "ready" }
        : // Phần tử có trong DOM nhưng đang bị ẩn (display:none) — coi như đang chờ.
          { rect: null, status: "waiting" },
    );
  }, []);

  useEffect(() => {
    if (!active || !guideId) {
      elementRef.current = null;
      setState({ rect: null, status: "idle" });
      return undefined;
    }

    let cancelled = false;
    let retryTimer = null;
    let observer = null;
    const startedAt = Date.now();

    const find = () => {
      if (cancelled) return;
      const element = document.querySelector(`[data-guide="${guideId}"]`);
      if (!element) {
        if (Date.now() - startedAt >= TIMEOUT_MS) {
          // Hết thời gian chờ: báo "missing" để Provider tự bỏ bước này thay vì treo tour.
          setState({ rect: null, status: "missing" });
          return;
        }
        setState((current) =>
          current.status === "waiting" ? current : { rect: null, status: "waiting" },
        );
        retryTimer = window.setTimeout(find, RETRY_MS);
        return;
      }

      elementRef.current = element;
      ensureVisible(element);
      // Cuộn mượt cần một nhịp để dừng hẳn rồi mới đo được toạ độ cuối.
      retryTimer = window.setTimeout(() => {
        if (cancelled) return;
        remeasure();
        observer = new ResizeObserver(remeasure);
        observer.observe(element);
      }, 120);
    };

    setState({ rect: null, status: "waiting" });
    find();

    window.addEventListener("scroll", remeasure, true);
    window.addEventListener("resize", remeasure);

    return () => {
      cancelled = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      if (observer) observer.disconnect();
      window.removeEventListener("scroll", remeasure, true);
      window.removeEventListener("resize", remeasure);
      elementRef.current = null;
    };
  }, [guideId, active, remeasure]);

  return { ...state, remeasure };
}
