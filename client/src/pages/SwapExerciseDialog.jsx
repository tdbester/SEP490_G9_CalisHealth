import { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import TrendingDownRoundedIcon from "@mui/icons-material/TrendingDownRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import { equipmentLabel, equipmentNote } from "../utils/equipmentNote";
import { contentText, levelLabel } from "../utils/exerciseLabels";

/**
 * Hộp thoại gợi ý bài thay thế cho một bài trong buổi tập.
 *
 * <p>Chỉ hiện bài ĐÃ MỞ KHOÁ trong cây progression. Bài cần dụng cụ mà member
 * chưa có vẫn hiện kèm cảnh báo — member có thể đi mua thêm rồi quay lại, không
 * bắt họ phải vào hồ sơ cập nhật trước khi thấy lựa chọn.</p>
 */
export default function SwapExerciseDialog({
  direction,
  exerciseName,
  options,
  busy,
  onPick,
  onClose,
}) {
  const { t } = useTranslation();
  const isEasier = direction === "EASIER";

  const list = useMemo(() => (Array.isArray(options) ? options : []), [options]);

  // Đóng bằng Escape — popup này nằm trên modal bài tập, không để Esc đóng cả hai lớp.
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  // Render qua portal ra <body>: trước đây dialog nằm TRONG khung modal bài tập
  // (position:absolute; inset:0 + overflow:hidden + max-height:84vh) nên khi danh
  // sách gợi ý dài, hộp bị tràn lên trên/xuống dưới và bị cắt mất tiêu đề, phần
  // mô tả trên đầu và nút đóng. Portal + position:fixed cho dialog dùng toàn
  // viewport, phần đầu/cuối cố định, chỉ danh sách ở giữa tự cuộn trong khung.
  return createPortal(
    <div
      className="exercises-modal__confirm is-portal"
      role="dialog"
      aria-modal="true"
      aria-label={t(
        isEasier
          ? "member.schedule.swapDialogTitleEasier"
          : "member.schedule.swapDialogTitleHarder",
      )}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="exercises-modal__confirm-box is-swap">
        <div className="exercises-modal__confirm-head">
          <div className="exercises-modal__confirm-head-text">
            <h3 className="exercises-modal__confirm-title">
              {isEasier ? (
                <TrendingDownRoundedIcon sx={{ fontSize: 18 }} />
              ) : (
                <TrendingUpRoundedIcon sx={{ fontSize: 18 }} />
              )}
              {t(
                isEasier
                  ? "member.schedule.swapDialogTitleEasier"
                  : "member.schedule.swapDialogTitleHarder",
              )}
            </h3>
            <p className="exercises-modal__confirm-text">
              {t("member.schedule.swapDialogSubtitle", { name: exerciseName || "" })}
            </p>
          </div>
          <button
            type="button"
            className="exercises-modal__confirm-close"
            aria-label={t("common.close")}
            onClick={onClose}
          >
            <CloseRoundedIcon sx={{ fontSize: 18 }} />
          </button>
        </div>

          {list.length === 0 ? (
            <div className="exercises-modal__no-match">
              <p className="exercises-modal__no-match-title">
                {t("member.schedule.swapNoMatchTitle")}
              </p>
              <p className="exercises-modal__no-match-hint">
                {t("member.schedule.swapNoMatchHint")}
              </p>
            </div>
          ) : (
            <ul className="exercises-modal__options">
              {list.map((option) => {
                // Member chưa có dụng cụ của bài này -> vẫn cho chọn nhưng gắn
                // cảnh báo để member biết cần mua/chuẩn bị dụng cụ.
                const missingEquipment = option.equipmentAvailable === false;
                return (
                  <li key={option.code}>
                    <button
                      type="button"
                      className={[
                        "exercises-modal__option",
                        // Bài GỐC của workout -> bấm là quay lại bài gốc.
                        option.isOriginal ? "is-original-node" : "",
                        missingEquipment ? "is-equipment-blocked" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      onClick={() => onPick(option)}
                      disabled={busy}
                    >
                      <span className="exercises-modal__option-name">{contentText(option.name, option.nameVi)}</span>
                      <span className="exercises-modal__option-meta">
                        {levelLabel(option.level)}
                        {option.distance
                          ? ` · ${t("member.schedule.treeDistance", {
                              count: option.distance,
                            })}`
                          : ""}
                      </span>
                      {equipmentNote(option.equipment, t) && (
                        <span className="exercises-modal__option-equipment">
                          {equipmentNote(option.equipment, t)}
                        </span>
                      )}
                      {missingEquipment && (
                        <span className="exercises-modal__option-warning">
                          ⚠ {t("member.schedule.swapMissingEquipment", {
                            equipment: equipmentLabel(option.equipment, t),
                          })}
                        </span>
                      )}
                      <span className="exercises-modal__option-check">
                        <CheckRoundedIcon sx={{ fontSize: 14 }} />
                        {t("member.schedule.swapChoose")}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="exercises-modal__confirm-actions">
            <button
              type="button"
              className="exercises-modal__confirm-btn is-ghost"
              onClick={onClose}
            >
              {t("common.close")}
            </button>
          </div>
      </div>
    </div>,
    document.body,
  );
}
