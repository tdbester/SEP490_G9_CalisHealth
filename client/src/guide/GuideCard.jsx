import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

/**
 * Card nội dung của hướng dẫn, giống mẫu Locka: tiêu đề + mô tả ngắn và đúng
 * ba nút "Bỏ qua / Quay lại / Tiếp".
 *
 * Card được giữ trong viewport: nếu target ở nửa dưới màn hình thì card đặt phía
 * trên, và ngược lại, để không che mất phần đang được làm sáng.
 */

const CARD_MAX_WIDTH = 380;
const CARD_MARGIN = 16;
/** Khoảng cách tối thiểu từ mép màn hình để card không dính sát. */
const SAFE_GAP = 12;

/** Tính vị trí card dựa trên vùng sáng và kích thước viewport. */
function placeCard(rect, placement, cardHeight) {
  const viewportWidth = window.innerWidth || 0;
  const viewportHeight = window.innerHeight || 0;

  // Không có target (bước chỉ có nội dung): ghim ở đáy màn hình.
  if (!rect) {
    const width = Math.min(viewportWidth - CARD_MARGIN * 2, CARD_MAX_WIDTH);
    return { left: (viewportWidth - width) / 2, bottom: SAFE_GAP, width };
  }

  const spotRight = rect.left + rect.width;
  const spotBottom = rect.top + rect.height;

  // Khoảng trống thật sự còn lại quanh vùng sáng (đã trừ mép an toàn).
  const spaceBottom = viewportHeight - spotBottom - SAFE_GAP;
  const spaceTop = rect.top - SAFE_GAP;
  const spaceRight = viewportWidth - spotRight - SAFE_GAP;
  const spaceLeft = rect.left - SAFE_GAP;

  // Màn hình hẹp hoặc vùng sáng quá cao: chỉ có thể đặt trên/dưới, và nếu cả hai
  // đều không đủ chỗ thì thu nhỏ card chứ không để nó đè lên phần đang làm sáng.
      if (viewportWidth <= 768) {
    const width = Math.min(viewportWidth - CARD_MARGIN * 2, CARD_MAX_WIDTH);
    if (spaceBottom >= cardHeight) {
      return { left: (viewportWidth - width) / 2, top: spotBottom + SAFE_GAP, width };
    }
    return { left: (viewportWidth - width) / 2, top: SAFE_GAP, width };
  }

  const fullWidth = CARD_MAX_WIDTH;
  // Cạnh bên chỉ dùng được khi card còn đọc được. Ngưỡng phải đủ cho ba nút
  // "Bỏ qua / Quay lại / Tiếp" nằm trên một dòng (nhãn tiếng Việt dài hơn tiếng
  // Anh); hẹp hơn thì nút bị bẻ thành hai dòng.
  const MIN_SIDE_WIDTH = 290;

  // Ưu tiên cạnh được khai báo nếu đủ rộng.
  const sideFits = (side) =>
    side === "right" ? spaceRight >= MIN_SIDE_WIDTH : spaceLeft >= MIN_SIDE_WIDTH;

  if (placement === "right" && sideFits("right")) {
    const width = Math.min(fullWidth, spaceRight);
    return { left: spotRight + SAFE_GAP, top: clamp(rect.top, SAFE_GAP, Math.max(viewportHeight - cardHeight - SAFE_GAP, SAFE_GAP)), width };
  }
  if (placement === "left" && sideFits("left")) {
    const width = Math.min(fullWidth, spaceLeft);
    return { left: rect.left - width - SAFE_GAP, top: clamp(rect.top, SAFE_GAP, Math.max(viewportHeight - cardHeight - SAFE_GAP, SAFE_GAP)), width };
  }

  // Không đủ chỗ trên/dưới (vùng sáng gần kín màn hình, ví dụ khung camera):
  // chuyển sang cạnh bên rộng rãi hơn. Đây là trường hợp card từng đè lên spotlight.
  if (spaceBottom < cardHeight && spaceTop < cardHeight) {
    if (spaceRight >= MIN_SIDE_WIDTH || spaceLeft >= MIN_SIDE_WIDTH) {
      const useRight = spaceRight >= spaceLeft;
      const available = useRight ? spaceRight : spaceLeft;
      const width = Math.min(fullWidth, available);
      const top = clamp(
        spotBottom / 2 - cardHeight / 2,
        SAFE_GAP,
        Math.max(viewportHeight - cardHeight - SAFE_GAP, SAFE_GAP),
      );
      return useRight
        ? { left: spotRight + SAFE_GAP, top, width }
        : { left: rect.left - width - SAFE_GAP, top, width };
    }
    // Cùng đường thì ghim đáy màn hình, chấp nhận đè một phần vùng sáng.
    const width = Math.min(viewportWidth - CARD_MARGIN * 2, fullWidth);
    return { left: (viewportWidth - width) / 2, bottom: SAFE_GAP, width };
  }

  const left = clamp(
    rect.left + rect.width / 2 - fullWidth / 2,
    CARD_MARGIN,
    Math.max(viewportWidth - fullWidth - CARD_MARGIN, CARD_MARGIN),
  );

  // Mặc định: dưới target nếu còn chỗ, không thì lên trên.
  // `spaceTop` đã trừ sẵn SAFE_GAP nên không cộng lại lần nữa, nếu không card sẽ
  // dính sát mép spotlight thay vì cách ra đúng một khoảng an toàn.
  if (placement === "top" || spaceBottom < cardHeight) {
    return { left, top: Math.max(spaceTop - cardHeight, SAFE_GAP), width: fullWidth };
  }
  return { left, top: spotBottom + SAFE_GAP, width: fullWidth };
}

function clamp(value, min, max) {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * @param {{
 *   step: { key: string, placement?: string },
 *   rect: {top,left,width,height}|null,
 *   stepIndex: number,
 *   total: number,
 *   onNext: Function, onBack: Function, onSkip: Function,
 * }} props
 */
export default function GuideCard({ step, rect, stepIndex, total, onNext, onBack, onSkip }) {
  const { t } = useTranslation("guide");
  const cardRef = useRef(null);
  const [cardHeight, setCardHeight] = useState(0);
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === total - 1;

  // Đưa focus vào card để bàn phím và trình đọc màn hình theo đúng ngữ cảnh.
  useEffect(() => {
    cardRef.current?.focus();
  }, [step.key]);

  // Đo chiều cao thật của card sau khi render để đặt nó không đè lên target.
  // Nội dung tiếng Việt dài hơn tiếng Anh nên không thể dùng chiều cao cố định.
  useEffect(() => {
    const element = cardRef.current;
    if (!element) return undefined;
    const update = () => setCardHeight(element.offsetHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [step.key]);

  // Vị trí tính lại mỗi lần render vì `rect` đổi khi cuộn / target đổi kích thước.
  const style = {
    ...placeCard(rect, step.placement, cardHeight || 200),
    position: "fixed",
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onSkip();
    }
    // Chặn Tab thoát ra khỏi card: chỉ có 3 nút nên xoay vòng trong card.
    if (event.key === "Tab") {
      const focusables = cardRef.current?.querySelectorAll("button");
      if (!focusables || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  return (
    <div
      className="guide-card"
      style={style}
      ref={cardRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-card-title"
      aria-describedby="guide-card-body"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      <p className="guide-card-progress">
        {t("common.stepOf", { current: stepIndex + 1, total })}
      </p>
      <h2 className="guide-card-title" id="guide-card-title">
        {t(`${step.key}.title`)}
      </h2>
      <p className="guide-card-body" id="guide-card-body">
        {t(`${step.key}.body`)}
      </p>

      <div className="guide-card-actions">
        <button type="button" className="guide-btn guide-btn--ghost" onClick={onSkip}>
          {t("common.skip")}
        </button>
        <div className="guide-card-spacer" />
        <button
          type="button"
          className="guide-btn guide-btn--ghost"
          onClick={onBack}
          disabled={isFirst}
        >
          {t("common.back")}
        </button>
        <button type="button" className="guide-btn guide-btn--primary" onClick={onNext}>
          {isLast ? t("common.done") : t("common.next")}
        </button>
      </div>
    </div>
  );
}
