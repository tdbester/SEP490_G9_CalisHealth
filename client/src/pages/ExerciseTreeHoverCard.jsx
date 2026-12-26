import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getLevelBadgeStyle } from "../utils/levelBadge";
import { getLevelLabel } from "../utils/levelLabel";
import { equipmentLabel, equipmentNote } from "../utils/equipmentNote";
import { contentText } from "../utils/exerciseLabels";

/** Bề rộng popup. */
const CARD_WIDTH = 304;
/** Khoảng cách giữa popup và node. */
const GAP = 14;
/** Khoảng cách tối thiểu so với mép màn hình. */
const EDGE = 8;

/**
 * Popup xem nhanh khi hover vào một node trong Cây bài tập Calisthenics.
 *
 * <p>Vì cây được vẽ trong container có `transform: scale()` (zoom), popup không thể
 * nằm trong cây — nếu nằm trong đó chữ sẽ bị méo theo mức zoom. Vì vậy popup được
 * render qua portal ra `<body>` với `position: fixed`, toạ độ tính từ
 * `getBoundingClientRect()` của node nên luôn nằm đúng chỗ ở mọi mức zoom.</p>
 *
 * @param node node đang hover
 * @param anchorEl element của node (để bám theo khi zoom / cuộn)
 * @param levelNumber cấp của bài (1 = dễ nhất)
 * @param onViewExercise callback khi bấm nút "Xem bài tập"
 * @param onMouseEnter callback khi chuột vào popup (để huỷ đóng)
 * @param onMouseLeave callback khi chuột rời popup (để đóng sau delay)
 * @param t hàm dịch
 */
export default function ExerciseTreeHoverCard({
  node,
  anchorEl,
  levelNumber,
  onViewExercise,
  onMouseEnter,
  onMouseLeave,
  onClose,
  t,
}) {
  const cardRef = useRef(null);
  const [pos, setPos] = useState({ left: 0, top: 0, side: "right" });

  // Đo kích thước popup rồi đặt vị trí: ưu tiên bên phải node, không đủ chỗ
  // thì sang bên trái, không đủ nữa thì đặt đè bên dưới.
  // Vị trí được tính lại mỗi khi node đổi, khi cuộn và khi đổi kích thước
  // cửa sổ, nên popup luôn bám sát node.
  useEffect(() => {
    if (!anchorEl) return undefined;
    let frame = 0;
    const place = () => {
      const el = cardRef.current;
      const anchorRect = anchorEl.getBoundingClientRect();
      if (!el || !anchorRect) return;
      const rect = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = rect.width || CARD_WIDTH;

      let left = anchorRect.right + GAP;
      let side = "right";
      if (left + width > vw - EDGE) {
        left = anchorRect.left - width - GAP;
        side = "left";
      }
      if (left < EDGE) {
        left = Math.max(
          EDGE,
          Math.min(vw - width - EDGE, anchorRect.left + anchorRect.width / 2 - width / 2),
        );
        side = "bottom";
      }
      let top = anchorRect.top + anchorRect.height / 2 - rect.height / 2;
      top = Math.max(EDGE, Math.min(vh - rect.height - EDGE, top));
      setPos({ left, top, side });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    schedule();
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
    };
  }, [anchorEl, node]);

  if (!node || !anchorEl) return null;

  const isMastered = node.state === "mastered";
  const isCurrent = node.state === "current";
  const isEquipmentBlocked = node.equipmentBlocked === true;
  const muscles = (node.targetMuscle || "")
    .split(",")
    .map((muscle) => muscle.trim())
    .filter(Boolean);
  const note = equipmentNote(node.equipment, t);

  return createPortal(
    <div
      ref={cardRef}
      role="tooltip"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="fixed z-[1200] w-[min(304px,calc(100vw-16px))] max-h-[calc(100dvh-16px)] overflow-y-auto rounded-2xl border-2 border-[#a78bfa] bg-[#150f2e] shadow-[0_0_0_1px_rgba(167,139,250,0.45),0_0_28px_-4px_rgba(124,93,250,0.55),0_22px_48px_-12px_rgba(0,0,0,0.9)] p-4 flex flex-col gap-3"
      style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
    >
      {/* Khoang trong suot giua node va popup de chuot di chuyen qua khong
          lam popup bien mat (trang thai hover duoc giu bang timer). */}
      <span
        aria-hidden
        className="absolute pointer-events-none"
        style={{
          left: pos.side === "left" ? -GAP : 0,
          top: pos.side === "bottom" ? -GAP : 0,
          width: pos.side === "bottom" ? "100%" : GAP,
          height: pos.side === "bottom" ? GAP : "100%",
        }}
      />
      {/* Mui ten chi ve node de lien he giua popup va node ro rang. */}
      <span
        aria-hidden
        className="absolute w-3 h-3 rotate-45 bg-[#150f2e] border-[#a78bfa] pointer-events-none"
        style={
          pos.side === "left"
            ? { right: -7, top: "50%", marginTop: -6, borderRightWidth: 2, borderTopWidth: 2 }
            : pos.side === "bottom"
              ? { bottom: -7, left: "50%", marginLeft: -6, borderRightWidth: 2, borderBottomWidth: 2 }
              : { left: -7, top: "50%", marginTop: -6, borderLeftWidth: 2, borderTopWidth: 2 }
        }
      />
      {/* Header: tên bài + trạng thái */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-bold text-white leading-snug break-words">{contentText(node.name, node.nameVi)}</p>
          <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#2b1d5e] text-violet-100 border border-[#51427f]">
            {t("member.exerciseTree.levelBadge", { level: levelNumber })}
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${getLevelBadgeStyle(node.difficulty)}`}
          >
            {getLevelLabel(node.difficulty)}
          </span>
          <span
            className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
              isMastered
                ? "border-emerald-500/50 bg-emerald-900/30 text-emerald-300"
                : isCurrent
                  ? "border-purple-400/70 bg-purple-900/50 text-purple-200"
                  : "border-slate-500/70 bg-slate-800/60 text-slate-300"
            }`}
          >
            {isMastered
              ? t("member.exerciseTree.stateMastered")
              : isCurrent
                ? t("member.exerciseTree.stateCurrent")
                : t("member.exerciseTree.stateLocked")}
          </span>
        </div>
      </div>

      {/* Cơ bắp + dụng cụ */}
      <div className="flex flex-col gap-1 text-[11px] leading-snug">
        {muscles.length > 0 && (
          <p className="text-slate-300">
            <span className="text-slate-500">{t("member.exerciseTree.hoverMuscles")}: </span>
            {muscles.join(", ")}
          </p>
        )}
        <p className="text-slate-300">
          <span className="text-slate-500">{t("member.exerciseTree.hoverEquipment")}: </span>
          {equipmentLabel(node.equipment, t)}
        </p>
        {isEquipmentBlocked && (
          <p className="text-amber-300 bg-amber-500/10 border border-amber-500/40 rounded-lg px-2 py-1.5">
            ⚠ {t("member.exerciseTree.hoverEquipmentMissing")}
          </p>
        )}
        {!isEquipmentBlocked && note && (
          <p className="text-[#8d84b8]">{note}</p>
        )}
      </div>

      {/* Bài trước / bài sau */}
      {(node.previous?.length > 0 || node.next?.length > 0) && (
        <div className="flex flex-col gap-0.5 text-[11px] leading-snug border-t border-[#2d2254] pt-2">
          {node.previous?.length > 0 && (
            <p className="text-slate-400 truncate">
              <span className="text-slate-500">{t("member.exerciseTree.previousLabel")}: </span>
              {node.previous.join(", ")}
            </p>
          )}
          {node.next?.length > 0 && (
            <p className="text-slate-400 truncate">
              <span className="text-slate-500">{t("member.exerciseTree.nextLabel")}: </span>
              {node.next.join(", ")}
            </p>
          )}
        </div>
      )}

      {/* Hành động */}
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
        >
          {"\u00D7"}
        </button>
      )}
      <button
        type="button"
        onClick={onViewExercise}
        className="w-full rounded-xl bg-[#643bf6] hover:bg-[#522cd9] text-white text-xs font-semibold px-4 py-2.5 shadow-md transition-all active:scale-[0.98] cursor-pointer border-0 whitespace-nowrap"
      >
        {t("member.exerciseTree.viewExercise")}
      </button>
    </div>,
    document.body,
  );
}
