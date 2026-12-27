import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import MoreVertRoundedIcon from "@mui/icons-material/MoreVertRounded";
import TrendingDownRoundedIcon from "@mui/icons-material/TrendingDownRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import RestoreRoundedIcon from "@mui/icons-material/RestoreRounded";
import { memberScheduleApi } from "../api/memberSchedule";
import { messageFromPayload } from "../utils/apiError";
import { equipmentLabel, equipmentNote } from "../utils/equipmentNote";
import { contentText, levelLabel } from "../utils/exerciseLabels";
import SwapExerciseDialog from "./SwapExerciseDialog";
import "./WorkoutExercisesModal.css";

/**
 * Pop-up danh sách bài tập của một buổi tập đã xếp.
 *
 * <p>Mở khi member bấm vào chip buổi tập trên lịch (khác với thao tác kéo-thả).
 * Trong pop-up, mỗi bài tập hiển thị theo dạng CÂY PROGRESSION: bài gốc là gốc
 * cây, bên dưới là các bài DỄ HƠN (hạ độ khó), bên trên là các bài KHÓ HƠN
 * (pick up độ khó). Bài khó hơn mặc định bị KHOÁ — member phải xác nhận cảnh
 * báo "tập khó hơn có thể quá sức / gây chấn thương" trước khi được thay bài.</p>
 */
export default function WorkoutExercisesModal({ date, workoutCode, workoutName, onClose, readOnly = false }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyCode, setBusyCode] = useState("");
  const [message, setMessage] = useState("");
  /**
   * Mã bài đang mở menu 3 chấm (menu đổi bài của bài đó).
   */
  const [menuCode, setMenuCode] = useState("");
  // Vị trí menu 3 chấm render qua portal: menu absolute trong list overflow-y:auto
  // bị cắt ở cuối danh sách. Tính từ getBoundingClientRect của nút bấm.
  const [menuPos, setMenuPos] = useState(null);
  /**
   * Bài đang mở hộp thoại gợi ý.
   * { exerciseCode, rootCode, direction, name }
   */
  const [swapTarget, setSwapTarget] = useState(null);
  /**
   * Bài khó hơn đang chờ member xác nhận cảnh báo.
   * { exerciseCode, replacementCode, name, level }
   */
  const [pendingHarder, setPendingHarder] = useState(null);
  /**
   * Bài đổi sang có thiếu dụng cụ đang chờ member xác nhận cảnh báo màu vàng.
   * { exerciseCode, replacementCode, name, level, equipment, direction }
   */
  const [pendingMissingEquipment, setPendingMissingEquipment] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const data = await memberScheduleApi.getWorkoutDetail({ date, workoutCode });
        if (!cancelled) setDetail(data);
      } catch (loadError) {
        if (!cancelled) setError(t("member.schedule.exercisesLoadFailed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [date, workoutCode, t]);

  // Đóng bằng phím Escape — chỉ đóng modal này khi không có lớp popup nào
  // (hộp gợi ý dễ/khó hơn, cảnh báo bài khó hơn) đang mở phía trên.
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape" && !swapTarget && !pendingHarder && !pendingMissingEquipment) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, swapTarget, pendingHarder, pendingMissingEquipment]);

  // Escape trong hộp cảnh báo bài khó hơn: chỉ đóng hộp cảnh báo (về lại
  // danh sách bài), không đóng cả modal buổi tập.
  useEffect(() => {
    if (!pendingHarder && !pendingMissingEquipment) return undefined;
    function onKeyDown(event) {
      if (event.key === "Escape") {
        event.stopPropagation();
        setPendingHarder(null);
        setPendingMissingEquipment(null);
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [pendingHarder, pendingMissingEquipment]);

  // Reset mọi trạng thái tạm khi modal đóng — nếu không, mở lại modal sẽ thấy
  // menu 3 chấm của bài trước vẫn đang mở.
  useEffect(() => {
    return () => {
      setMenuCode("");
      setMenuPos(null);
      setSwapTarget(null);
      setPendingHarder(null);
      setPendingMissingEquipment(null);
    };
  }, []);

  // Đóng menu 3 chấm khi bấm ra ngoài vùng menu.
  useEffect(() => {
    if (!menuCode) return undefined;
    function onPointerDown(event) {
      // Dùng closest() vì menu nằm trong .exercises-modal__menu-wrap — bấm vào
      // nút 3 chấm cũng phải tính là "bên trong", nếu không menu bị đóng trước
      // rồi click mới mở lại -> nhấp nháy.
      const target = event.target;
      if (
        target &&
        target.closest &&
        (target.closest(".exercises-modal__menu-wrap") ||
          target.closest(".exercises-modal__menu-portal"))
      ) {
        return;
      }
      setMenuCode("");
      setMenuPos(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [menuCode]);

  /**
   * Đổi một bài sang bài khác trong cây progression. Backend trả lại chi tiết
   * buổi tập đã cập nhật nên ta thay cả danh sách bài lẫn các lựa chọn.
   *
   * @param {string} exerciseCode mã bài gốc trong workout
   * @param {object} option bài thay thế (trong `alternatives`)
   * @param {boolean} confirmHarder member đã xác nhận cảnh báo bài khó hơn
   */
  const handleSwap = useCallback(
    async (exerciseCode, option, confirmHarder = false) => {
      setBusyCode(exerciseCode);
      setError("");
      setMessage("");
      try {
        const updated = await memberScheduleApi.swapExercise({
          date,
          workoutCode,
          exerciseCode,
          replacementCode: option.code,
          confirmHarder,
        });
        setDetail(updated);
        setSwapTarget(null);
        setMenuCode("");
        setPendingHarder(null);
        setPendingMissingEquipment(null);
        setMessage(
          confirmHarder
            ? t("member.schedule.swapHarderSucceeded")
            : t("member.schedule.swapSucceeded"),
        );
      } catch (swapError) {
        setError(
          messageFromPayload(swapError?.response?.data) ||
            t("member.schedule.swapFailed"),
        );
      } finally {
        setBusyCode("");
      }
    },
    [date, workoutCode, t],
  );

  /**
   * Khôi phục bài GỐC trong workout (đường đi ngược của việc thay bài).
   *
   * <p>Gửi {@code replacementCode} rỗng -> backend xoá bài thay đã lưu và
   * member quay lại đúng bài gốc trong workout.</p>
   */
  const handleRestoreOriginal = useCallback(
    async (exerciseCode) => {
      setBusyCode(exerciseCode);
      setError("");
      setMessage("");
      try {
        const updated = await memberScheduleApi.swapExercise({
          date,
          workoutCode,
          exerciseCode,
          replacementCode: "",
          confirmHarder: false,
        });
        setDetail(updated);
        setSwapTarget(null);
        setMenuCode("");
        setPendingHarder(null);
        setPendingMissingEquipment(null);
        setMessage(t("member.schedule.restoreOriginalSucceeded"));
      } catch (restoreError) {
        setError(
          messageFromPayload(restoreError?.response?.data) ||
            t("member.schedule.restoreOriginalFailed"),
        );
      } finally {
        setBusyCode("");
      }
    },
    [date, workoutCode, t],
  );

  /**
   * Chọn một bài trong hộp thoại gợi ý. Bài khó hơn -> mở hộp thoại cảnh báo
   * thay vì thay bài ngay.
   */
  const handlePick = useCallback(
    (exerciseCode, option) => {
      // Bài GỐC của workout nằm trong nhánh "khó hơn" khi member đã hạ độ khó
      // (bài gốc là hậu kiện của bài đang tập). Chọn lại bài gốc KHÔNG phải là
      // "pick up độ khó" -> không hiện cảnh báo quá sức, mà khôi phục bài gốc.
      if (option.isOriginal) {
        handleRestoreOriginal(exerciseCode);
        return;
      }
      // Thiếu dụng cụ -> cảnh báo màu vàng trước khi đổi (kể cả bài dễ hơn
      // hoặc bài khó hơn). Member vẫn được phép xác nhận đổi sau khi đọc cảnh báo.
      if (option.equipmentAvailable === false) {
        setSwapTarget(null);
        setPendingMissingEquipment({
          exerciseCode,
          replacementCode: option.code,
          name: option.name,
          nameVi: option.nameVi,
          level: option.level,
          equipment: option.equipment,
          direction: option.direction,
        });
        return;
      }
      if (option.direction === "HARDER") {
        setSwapTarget(null);
        setPendingHarder({
          exerciseCode,
          replacementCode: option.code,
          name: option.name,
          level: option.level,
        });
        return;
      }
      handleSwap(exerciseCode, option, false);
    },
    [handleSwap, handleRestoreOriginal],
  );

  const exercises = detail?.exercises || [];
  const alternatives = detail?.alternatives || {};

  /**
   * Danh sách bài của buổi tập, kèm các lựa chọn thay thế cho từng bài.
   *
   * <p>Backend trả về mọi bài trong cây progression. Ta chỉ lọc bài ĐANG KHOÁ
   * (member chưa mở khoá được thì không cho chọn), còn bài thiếu dụng cụ vẫn
   * hiện kèm cảnh báo — member có thể đi mua thêm dụng cụ rồi quay lại, không
   * bắt họ phải vào hồ sơ cập nhật trước khi thấy lựa chọn.</p>
   */
  const items = useMemo(
    () =>
      exercises.map((exercise) => {
        const rootCode = exercise.originalCode || exercise.exerciseCode;
        const rootName = exercise.originalName || exercise.exerciseName;
        // Bài đang tập có thể khác bài gốc (member đã đổi bài một lần) ->
        // lựa chọn mới phải xét theo bài ĐANG TẬP, không phải bài gốc.
        // Backend đặt danh sách lựa chọn theo bài đang tập khi đã đổi bài, nên
        // ưu tiên key của bài đang tập; không trộn hai danh sách (đường đi trong
        // cây khác nhau nên bài hợp lệ với một bài có thể không hợp lệ với bài kia).
        const currentCode = exercise.exerciseCode;
        const options = alternatives[currentCode] || alternatives[rootCode] || [];
        // Bài đang tập không phải là một lựa chọn thay thế.
        const candidates = options.filter((item) => item.code !== currentCode);
        /** Bài đã mở khoá — member chọn được ngay. */
        const usable = candidates.filter((item) => !item.locked);
        // Member đã tự đổi bài -> bài GỐC vẫn phải chọn được để quay lại.
        const isReplaced = currentCode !== rootCode;
        // Đánh dấu bài GỐC trong danh sách lựa chọn để frontend biết node nào
        // là "quay lại bài gốc" (không phải pick up độ khó -> không cảnh báo).
        const markOriginal = (item) =>
          isReplaced && item.code === rootCode ? { ...item, isOriginal: true } : item;
        return {
          rootCode,
          rootName,
          currentCode,
          currentName: exercise.exerciseName,
          current: exercise,
          /** Member đã đổi bài -> hiện thêm lựa chọn "quay lại bài gốc". */
          isReplaced,
          /** Gợi ý hạ độ khó. */
          easier: usable.filter((item) => item.direction === "EASIER").map(markOriginal),
          /** Gợi ý pick up độ khó. */
          harder: usable.filter((item) => item.direction === "HARDER").map(markOriginal),
        };
      }),
    [exercises, alternatives],
  );

  return (
    <div
      className="exercises-modal__backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="exercises-modal"
        role="dialog"
        aria-modal="true"
        aria-label={t("member.schedule.exercisesTitle")}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="exercises-modal__head">
          <div>
            <h2 className="exercises-modal__title">
              {t("member.schedule.exercisesTitle")}
            </h2>
            <p className="exercises-modal__subtitle">
              {detail?.workoutName || workoutName || ""}
              {detail?.durationMinutes ? ` · ${detail.durationMinutes} min` : ""}
            </p>
          </div>
          <button
            type="button"
            className="exercises-modal__close"
            aria-label={t("common.close")}
            onClick={onClose}
          >
            <CloseRoundedIcon sx={{ fontSize: 20 }} />
          </button>
        </header>

        <p className="exercises-modal__hint">
          {readOnly
            ? t("member.schedule.exercisesReadOnlyHint")
            : t("member.schedule.exercisesSubtitle")}
        </p>

        {error && <div className="exercises-modal__alert">{error}</div>}
        {message && !error && (
          <div className="exercises-modal__success">{message}</div>
        )}

        {loading ? (
          <p className="exercises-modal__empty">
            {t("member.schedule.exercisesLoading")}
          </p>
        ) : exercises.length === 0 ? (
          <p className="exercises-modal__empty">
            {t("member.schedule.exercisesEmpty")}
          </p>
        ) : (
          <ul className="exercises-modal__list">
            {items.map((item) => {
              const current = item.current;
              const menuOpen = menuCode === item.rootCode;
              const hasAny = item.easier.length + item.harder.length > 0;
              return (
                <li key={item.rootCode} className="exercises-modal__item">
                  <div className="exercises-modal__row">
                    <div className="exercises-modal__info">
                      <span className="exercises-modal__name">
                        {item.currentName || item.rootName}
                      </span>
                      <span className="exercises-modal__meta">
                        {t("member.schedule.exerciseSets", {
                          sets: current?.sets ?? 0,
                        })}
                        {current?.reps
                          ? ` · ${t("member.schedule.exerciseReps", {
                              count: current.reps,
                            })}`
                          : ""}
                        {current?.durationSeconds
                          ? ` · ${t("member.schedule.exerciseHold", {
                              count: current.durationSeconds,
                            })}`
                          : ""}
                        {current?.restSeconds
                          ? ` · ${t("member.schedule.exerciseRest", {
                              count: current.restSeconds,
                            })}`
                          : ""}
                      </span>
                      {current?.adapted && (
                        <span className="exercises-modal__equipment-badge is-adapted">
                          {t("member.plan.equipmentAdapted")}
                        </span>
                      )}
                      {current?.equipmentMissing && (
                        <span className="exercises-modal__equipment-badge is-blocked">
                          ⚠ {t("member.plan.equipmentBlocked", {
                            equipment: equipmentLabel(current.requiredEquipment, t),
                          })}
                        </span>
                      )}
                      {/* Chú thích dụng cụ của bài đang dùng — member cần biết
                          bài này cần chuẩn bị dụng cụ gì trước khi tập. */}
                      {equipmentNote(current?.equipment, t) && (
                        <span className="exercises-modal__equipment-note">
                          {equipmentNote(current.equipment, t)}
                        </span>
                      )}
                      {current?.equipmentMissing && (
                        <p className="exercises-modal__equipment-hint">
                          {t("member.plan.equipmentBlockedHint")}
                        </p>
                      )}
                      {current?.equipmentMissing && (
                        <button
                          type="button"
                          className="exercises-modal__equipment-link"
                          onClick={() => {
                            onClose();
                            navigate("/library/skills/tree", {
                              state: {
                                selectedExercise: {
                                  code: current.originalCode || current.exerciseCode,
                                  name: current.originalName || current.exerciseName,
                                },
                              },
                            });
                          }}
                        >
                          {t("member.plan.equipmentOpenTree")}
                        </button>
                      )}
                    </div>

                    {/* Nút 3 chấm: mở menu chọn hướng đổi bài. Ẩn hoàn toàn khi
                        buổi tập đã qua ngày — chỉ xem được thông tin. */}
                    {!readOnly && (
                    <div className="exercises-modal__menu-wrap">
                      <button
                        type="button"
                        className={`exercises-modal__menu-btn${menuOpen ? " is-open" : ""}`}
                        aria-label={t("member.schedule.swapMenu")}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        onClick={(event) => {
                          if (menuOpen) {
                            setMenuCode("");
                            setMenuPos(null);
                            return;
                          }
                          const rect = event.currentTarget.getBoundingClientRect();
                          const width = Math.min(220, window.innerWidth - 16);
                          const left = Math.max(
                            8,
                            Math.min(rect.right - width, window.innerWidth - width - 8),
                          );
                          const estH = item.isReplaced ? 190 : 150;
                          const below = rect.bottom + 6;
                          const top =
                            below + estH > window.innerHeight
                              ? Math.max(8, rect.top - estH - 6)
                              : below;
                          setMenuCode(item.rootCode);
                          setMenuPos({ top, left, width });
                        }}
                        disabled={busyCode === item.rootCode}
                      >
                        <MoreVertRoundedIcon sx={{ fontSize: 18 }} />
                      </button>

                      {menuOpen && menuPos && createPortal(
                        <div
                          className="exercises-modal__menu exercises-modal__menu-portal"
                          role="menu"
                          style={{ top: menuPos.top, left: menuPos.left, width: menuPos.width }}
                        >
                          {/* Member đã đổi bài -> thêm lựa chọn quay lại bài GỐC. */}
                          {item.isReplaced && (
                            <button
                              type="button"
                              role="menuitem"
                              className="exercises-modal__menu-item is-original"
                              onClick={() => {
                                setMenuCode("");
                                setMenuPos(null);
                                handleRestoreOriginal(item.rootCode);
                              }}
                            >
                              <RestoreRoundedIcon sx={{ fontSize: 16 }} />
                              {t("member.schedule.restoreOriginal")}
                            </button>
                          )}
                          <button
                            type="button"
                            role="menuitem"
                            className="exercises-modal__menu-item is-easier"
                            onClick={() => {
                              setMenuCode("");
                              setMenuPos(null);
                              setSwapTarget({
                                exerciseCode: item.rootCode,
                                rootCode: item.rootCode,
                                direction: "EASIER",
                                name: item.currentName || item.rootName,
                              });
                            }}
                          >
                            <TrendingDownRoundedIcon sx={{ fontSize: 16 }} />
                            {t("member.schedule.swapMenuEasier")}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="exercises-modal__menu-item is-harder"
                            onClick={() => {
                              setMenuCode("");
                              setMenuPos(null);
                              setSwapTarget({
                                exerciseCode: item.rootCode,
                                rootCode: item.rootCode,
                                direction: "HARDER",
                                name: item.currentName || item.rootName,
                              });
                            }}
                          >
                            <TrendingUpRoundedIcon sx={{ fontSize: 16 }} />
                            {t("member.schedule.swapMenuHarder")}
                          </button>
                        </div>,
                        document.body,
                      )}
                    </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* Hộp thoại gợi ý bài thay thế (chỉ bài đã mở khoá trong cây progression). */}
        {swapTarget && (
          <SwapExerciseDialog
            direction={swapTarget.direction}
            exerciseName={swapTarget.name}
            options={
              swapTarget.direction === "EASIER"
                ? items.find((item) => item.rootCode === swapTarget.rootCode)
                    ?.easier || []
                : items.find((item) => item.rootCode === swapTarget.rootCode)
                    ?.harder || []
            }
            busy={busyCode === swapTarget.exerciseCode}
            onPick={(option) =>
              handlePick(swapTarget.exerciseCode, {
                ...option,
                direction: swapTarget.direction,
              })
            }
            onClose={() => setSwapTarget(null)}
          />
        )}

        {/* Hộp thoại cảnh báo khi member chọn bài KHÓ hơn — qua portal ra
            <body> như SwapExerciseDialog để không bị khung modal cắt mất. */}
        {pendingHarder &&
          createPortal(
            <div
              className="exercises-modal__confirm is-portal"
              role="alertdialog"
              aria-modal="true"
              onClick={(event) => {
                if (event.target === event.currentTarget) setPendingHarder(null);
              }}
            >
              <div className="exercises-modal__confirm-box">
              <h3 className="exercises-modal__confirm-title">
                {t("member.schedule.harderWarningTitle")}
              </h3>
              <p className="exercises-modal__confirm-text">
                {t("member.schedule.harderWarning")}
              </p>
              <p className="exercises-modal__confirm-target">
                <strong>{contentText(pendingHarder.name, pendingHarder.nameVi)}</strong>
                {pendingHarder.level ? ` · ${levelLabel(pendingHarder.level)}` : ""}
              </p>
              <div className="exercises-modal__confirm-actions">
                <button
                  type="button"
                  className="exercises-modal__confirm-btn is-ghost"
                  onClick={() => setPendingHarder(null)}
                >
                  {t("member.schedule.harderWarningCancel")}
                </button>
                <button
                  type="button"
                  className="exercises-modal__confirm-btn is-danger"
                  onClick={() =>
                    handleSwap(
                      pendingHarder.exerciseCode,
                      {
                        code: pendingHarder.replacementCode,
                        name: pendingHarder.name,
                        direction: "HARDER",
                      },
                      true,
                    )
                  }
                  disabled={busyCode === pendingHarder.exerciseCode}
                >
                  {t("member.schedule.harderWarningConfirm")}
                </button>
              </div>
              </div>
            </div>,
            document.body,
          )}

        {/* Hộp cảnh báo thiếu dụng cụ màu vàng: đổi bài vẫn được phép nhưng
            phải xác nhận. Render qua portal ra <body> để không bị khung modal cắt. */}
        {pendingMissingEquipment &&
          createPortal(
            <div
              className="exercises-modal__confirm is-portal is-warning"
              role="alertdialog"
              aria-modal="true"
              onClick={(event) => {
                if (event.target === event.currentTarget) setPendingMissingEquipment(null);
              }}
            >
              <div className="exercises-modal__confirm-box">
                <h3 className="exercises-modal__confirm-title">
                  {t("member.schedule.missingEquipmentWarningTitle")}
                </h3>
                <p className="exercises-modal__confirm-text">
                  {t("member.schedule.missingEquipmentWarning", {
                    equipment: equipmentLabel(pendingMissingEquipment.equipment, t),
                  })}
                </p>
                <p className="exercises-modal__confirm-target">
                  <strong>{contentText(pendingMissingEquipment.name, pendingMissingEquipment.nameVi)}</strong>
                  {pendingMissingEquipment.level ? ` · ${levelLabel(pendingMissingEquipment.level)}` : ""}
                </p>
                <div className="exercises-modal__confirm-actions">
                  <button
                    type="button"
                    className="exercises-modal__confirm-btn is-ghost"
                    onClick={() => setPendingMissingEquipment(null)}
                  >
                    {t("member.schedule.missingEquipmentWarningCancel")}
                  </button>
                  <button
                    type="button"
                    className="exercises-modal__confirm-btn is-warning"
                    onClick={() =>
                      handleSwap(
                        pendingMissingEquipment.exerciseCode,
                        {
                          code: pendingMissingEquipment.replacementCode,
                          name: pendingMissingEquipment.name,
                          direction: pendingMissingEquipment.direction || "EASIER",
                        },
                        false,
                      )
                    }
                    disabled={busyCode === pendingMissingEquipment.exerciseCode}
                  >
                    {t("member.schedule.missingEquipmentWarningConfirm")}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )}
        <footer className="exercises-modal__foot">
          <button
            type="button"
            className="exercises-modal__done"
            onClick={onClose}
          >
            {t("common.close")}
          </button>
        </footer>
      </div>
    </div>
  );
}

/**
 * (Đã bỏ) Dựng cây progression lồng nhau — thay bằng hộp thoại gợi ý phẳng.
 */
export function buildTreeNodes() {
  return [];
}

/**
 * (Đã bỏ) Render node của cây progression — thay bằng danh sách phẳng trong
 * {@link SwapExerciseDialog}.
 */
