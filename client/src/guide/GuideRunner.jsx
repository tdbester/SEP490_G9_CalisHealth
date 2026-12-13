import { useEffect, useRef } from "react";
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

  /**
   * Chỉ tự chuyển sang màn của bước hướng dẫn khi BƯỚC đổi (bấm Tiếp/Quay lại
   * sang bước thuộc màn khác).
   *
   * Trước đây effect chạy theo `location.pathname` nên người dùng không thể rời
   * màn: vừa mở trang cá nhân là bị kéo ngược về màn của bước. Nay khi người dùng
   * chủ động đi nơi khác, tour tạm ẩn (overlay không vẽ) và chỉ quay lại khi họ
   * về đúng màn của bước đó.
   */
  const forcedStepRef = useRef(-1);
  useEffect(() => {
    if (!active) {
      forcedStepRef.current = -1;
      return;
    }
    if (onRightRoute) return;
    if (forcedStepRef.current === stepIndex) return;
    forcedStepRef.current = stepIndex;
    navigate(step.route);
  }, [active, onRightRoute, step, stepIndex, navigate]);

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
    // Chỉ khoá cuộn khi overlay đang thực sự hiển thị. Khi người dùng rời sang
    // màn khác (ví dụ mở trang cá nhân giữa tour) thì trang đó phải cuộn bình thường.
    if (!active || !onRightRoute) return undefined;
    lockBodyScroll();
    return () => {
      unlockBodyScroll();
    };
  }, [active, onRightRoute]);

  if (!active || !onRightRoute) return null;

  // Đang chờ target render: không vẽ gì để tránh màn hình tối và nhấp nháy sai vị trí.
  // Nếu target không bao giờ xuất hiện, effect phía trên sẽ tự bỏ bước.
  if (status !== "ready") return null;

  return (
    <>
      <GuideOverlay rect={rect} />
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
