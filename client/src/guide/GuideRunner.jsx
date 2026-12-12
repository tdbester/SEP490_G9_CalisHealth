import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import useGuide from "./useGuide";
import useGuideTarget from "./useGuideTarget";
import GuideOverlay from "./GuideOverlay";
import GuideCard from "./GuideCard";
import { lockBodyScroll, unlockBodyScroll } from "./bodyScrollLock";
import "./guide.css";

/**
 * Điều phối một bước hướng dẫn đang chạy: tìm target, vẽ lớp phủ và card.
 *
 * Tách khỏi `GuideProvider` để phần state không phụ thuộc vào DOM, và để
 * `GuideProvider` dùng được ở nơi không cần vẽ gì (test, script kiểm tra).
 */
export default function GuideRunner() {
  const { tourId, step, stepIndex, steps, next, back, stop, cancel } = useGuide();
  const navigate = useNavigate();
  const location = useLocation();

  const active = Boolean(tourId && step);
  const onRightRoute = active && step.route === location.pathname;
  const { rect, status } = useGuideTarget(active && onRightRoute ? step.target : null, active);

  // Bước thuộc màn khác: chuyển sang màn đó thay vì hiện spotlight sai chỗ.
  useEffect(() => {
    if (!active || onRightRoute) return;
    navigate(step.route);
  }, [active, onRightRoute, step, navigate]);

  /**
   * Target của bước hiện tại không xuất hiện (giao diện đổi tên, hoặc màn đang ở
   * trạng thái rỗng như "tháng này chưa có kế hoạch tập").
   *
   * Bỏ qua bước đó và đi tiếp thay vì đóng cả tour — các bước sau vẫn có thể
   * hữu ích. Chỉ khi hết bước để đi tiếp mới đóng tour, và đóng KHÔNG ghi
   * "skipped": đây là lỗi tạm thời, member cần được hướng dẫn lại lần sau.
   */
  useEffect(() => {
    if (!active || !onRightRoute || status !== "missing") return;
    if (stepIndex >= steps.length - 1) {
      cancel();
    } else {
      next();
    }
  }, [active, onRightRoute, status, stepIndex, steps.length, cancel, next]);

  // Khoá cuộn nền khi đang hướng dẫn để spotlight không lệch khỏi target.
  // Giá trị gốc được nhớ ở phạm vi module: nếu đọc lại mỗi lần effect chạy thì
  // một lần chạy lặp (StrictMode ở môi trường dev) có thể "nhớ" nhầm trạng thái
  // "hidden" rồi khoá cuộn vĩnh viễn sau khi tour đóng.
  useEffect(() => {
    if (!active) return undefined;
    lockBodyScroll();
    return () => {
      unlockBodyScroll();
    };
  }, [active]);

  if (!active || !onRightRoute) return null;

  // Đang chờ target render: không vẽ gì để tránh màn hình tối và nhấp nháy sai vị trí.
  // Nếu target không bao giờ xuất hiện, effect phía trên sẽ tự bỏ bước.
  if (status !== "ready") return null;

  return (
    <>
      <GuideOverlay rect={rect} onBackdropClick={() => stop("skipped")} />
      <GuideCard
        step={step}
        rect={rect}
        stepIndex={stepIndex}
        total={steps.length}
        onNext={next}
        onBack={back}
        onSkip={() => stop("skipped")}
      />
    </>
  );
}
