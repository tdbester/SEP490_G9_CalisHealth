import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import TrendingDownRoundedIcon from "@mui/icons-material/TrendingDownRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import { memberScheduleApi } from "../api/memberSchedule";
import { messageFromPayload } from "../utils/apiError";
import { equipmentLabel, equipmentNote } from "../utils/equipmentNote";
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
export default function WorkoutExercisesModal({ date, workoutCode, workoutName, onClose }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyCode, setBusyCode] = useState("");
  const [message, setMessage] = useState("");
  /** Bài gốc đang mở cây progression. */
  const [openExercise, setOpenExercise] = useState("");
  /**
   * Bài khó hơn đang chờ member xác nhận cảnh báo.
   * { exerciseCode, replacementCode, name, level }
   */
  const [pendingHarder, setPendingHarder] = useState(null);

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

  // Đóng bằng phím Escape.
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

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
        setOpenExercise("");
        setPendingHarder(null);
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
        setOpenExercise("");
        setPendingHarder(null);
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
   * Chọn một bài trong cây. Bài khó hơn -> mở hộp thoại cảnh báo thay vì
   * thay bài ngay.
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
      if (option.direction === "HARDER") {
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
   * Dựng cây progression cho từng bài trong buổi tập.
   *
   * <p>Mỗi bài gốc trong workout là GỐC của một cây. Backend trả về các bài
   * có thể thay kèm {@code parentCode} (bài cha trong cây) nên ta dựng được cây
   * nhiều nhánh đúng thứ tự progression: mỗi bài nằm dưới bài cha của nó,
   * các bài cùng cha nằm cùng một nhánh, sắp theo độ khó.</p>
   */
  const trees = useMemo(
    () =>
      exercises.map((exercise) => {
        const rootCode = exercise.originalCode || exercise.exerciseCode;
        const rootName = exercise.originalName || exercise.exerciseName;
        // Member đã thay bài -> bài đang dùng nằm ở vị trí của bài gốc
        // trong cây, nên nó mới là gốc hiển thị.
        const isReplaced = exercise.exerciseCode !== rootCode;
        // Cây nhánh phải dựng theo bài ĐANG DÙNG. Khi member đã thay bài,
        // `alternatives` có cả cây của bài gốc lẫn cây của bài thay — dùng
        // cây của bài thay để nhánh "dễ hơn / khó hơn" nằm đúng quanh bài
        // member đang tập (và bài gốc nằm ở nhánh "khó hơn" của cây đó).
        const options = (isReplaced
          ? alternatives[exercise.exerciseCode]
          : alternatives[rootCode]) || [];
        return {
          rootCode,
          rootName,
          /** Bài gốc trong workout (giữ để tra alternatives). */
          originalCode: rootCode,
          /** Tên hiển thị ở gốc cây. */
          rootDisplayName: isReplaced ? exercise.exerciseName : rootName,
          /** Member đã tự thay bài -> gốc cây phải bấm được để quay lại bài gốc. */
          isReplaced,
          currentCode: exercise.exerciseCode,
          currentName: exercise.exerciseName,
          /** Bài đang dùng trong buổi tập (để hiển thị số hiệp/số lần). */
          current: exercise,
          /**
           * Chú thích dụng cụ của bài GỐC trong workout.
           *
           * <p>Lấy từ bài gốc chứ không phải bài đang dùng: khi member đã thay
           * bài, gốc cây vẫn là bài trong workout nên chú thích phải khớp với
           * bài gốc đó.</p>
           */
          rootEquipmentNote: equipmentNote(
            options.find((item) => item.code === rootCode)?.equipment ||
              exercise.equipment,
            t,
          ),
          /**
           * Hai nhánh của cây progression, dựng riêng vì đi theo hai hướng
           * ngược nhau trong cây:
           * - EASIER: bài dễ hơn (hạ độ khó) — nằm bên dưới bài gốc.
           * - HARDER: bài khó hơn (pick up độ khó) — nằm bên trên bài gốc.
           */
          easierNodes: buildTreeNodes(options, exercise.exerciseCode, "EASIER", rootCode),
          harderNodes: buildTreeNodes(options, exercise.exerciseCode, "HARDER", rootCode),
        };
      }),
    [exercises, alternatives, t],
  );

  const totalOptions = trees.reduce(
    (sum, tree) => sum + tree.easierNodes.length + tree.harderNodes.length,
    0,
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
          {t("member.schedule.exercisesSubtitle")}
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
            {trees.map((tree) => {
              const isOpen = openExercise === tree.rootCode;
              const current = tree.current;
              return (
                <li key={tree.rootCode} className="exercises-modal__item">
                  <div className="exercises-modal__row">
                    <div className="exercises-modal__info">
                      <span className="exercises-modal__name">
                        {tree.currentName || tree.rootName}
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

                    {tree.easierNodes.length + tree.harderNodes.length > 0 || tree.isReplaced ? (
                      <button
                        type="button"
                        className={`exercises-modal__swap${isOpen ? " is-open" : ""}`}
                        onClick={() => setOpenExercise(isOpen ? "" : tree.rootCode)}
                        disabled={busyCode === tree.rootCode}
                      >
                        {t("member.schedule.viewTree")}
                      </button>
                    ) : (
                      <span className="exercises-modal__locked">
                        {t("member.schedule.noProgressionVersion")}
                      </span>
                    )}
                  </div>

                  {isOpen && (tree.easierNodes.length + tree.harderNodes.length > 0 || tree.isReplaced) && (
                    <div className="exercises-modal__tree">
                      {/* Gốc cây: bài gốc trong workout — mọi nhánh đều mọc ra từ đây.
                          Khi member đã thay bài, gốc cây BẤM ĐƯỢC để quay lại bài gốc. */}
                      <div className="exercises-modal__tree-root">
                        {tree.currentCode === tree.rootCode ? (
                          <>
                            <span className="exercises-modal__option-name">
                              {tree.rootName}
                            </span>
                            {tree.rootEquipmentNote && (
                              <span className="exercises-modal__option-equipment">
                                {tree.rootEquipmentNote}
                              </span>
                            )}
                            <span className="exercises-modal__option-current">
                              <CheckRoundedIcon sx={{ fontSize: 13 }} />
                              {t("member.schedule.currentVersion")}
                            </span>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="exercises-modal__option is-original"
                            onClick={() => handleRestoreOriginal(tree.rootCode)}
                            disabled={busyCode === tree.rootCode}
                            title={t("member.schedule.restoreOriginalTitle")}
                          >
                            <span className="exercises-modal__option-name">
                              {tree.rootName}
                            </span>
                            {tree.rootEquipmentNote && (
                              <span className="exercises-modal__option-equipment">
                                {tree.rootEquipmentNote}
                              </span>
                            )}
                            <span className="exercises-modal__option-meta is-original">
                              {t("member.schedule.originalVersion")}
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Nhánh bài KHÓ hơn — nằm trên bài gốc, mặc định bị khoá. */}
                      {tree.harderNodes.length > 0 && (
                        <section className="exercises-modal__branch is-harder">
                          <h4 className="exercises-modal__branch-title">
                            <TrendingUpRoundedIcon sx={{ fontSize: 15 }} />
                            {t("member.schedule.harderVersions")}
                          </h4>
                          <div className="exercises-modal__tree-nodes">
                            {tree.harderNodes.map((node) =>
                              renderTreeNode(node, {
                                busyCode,
                                currentCode: tree.currentCode,
                                rootCode: tree.rootCode,
                                onPick: handlePick,
                                t,
                              }),
                            )}
                          </div>
                        </section>
                      )}

                      {/* Nhánh bài DỄ hơn — nằm dưới bài gốc. */}
                      {tree.easierNodes.length > 0 && (
                        <section className="exercises-modal__branch is-easier">
                          <h4 className="exercises-modal__branch-title">
                            <TrendingDownRoundedIcon sx={{ fontSize: 15 }} />
                            {t("member.schedule.easierVersions")}
                          </h4>
                          <div className="exercises-modal__tree-nodes">
                            {tree.easierNodes.map((node) =>
                              renderTreeNode(node, {
                                busyCode,
                                currentCode: tree.currentCode,
                                rootCode: tree.rootCode,
                                onPick: handlePick,
                                t,
                              }),
                            )}
                          </div>
                        </section>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {!loading && exercises.length > 0 && totalOptions === 0 && (
          <p className="exercises-modal__empty">
            {t("member.schedule.noProgressionVersion")}
          </p>
        )}

        {/* Hộp thoại cảnh báo khi member chọn bài KHÓ hơn. */}
        {pendingHarder && (
          <div
            className="exercises-modal__confirm"
            role="alertdialog"
            aria-modal="true"
          >
            <div className="exercises-modal__confirm-box">
              <h3 className="exercises-modal__confirm-title">
                {t("member.schedule.harderWarningTitle")}
              </h3>
              <p className="exercises-modal__confirm-text">
                {t("member.schedule.harderWarning")}
              </p>
              <p className="exercises-modal__confirm-target">
                <strong>{pendingHarder.name}</strong>
                {pendingHarder.level ? ` · ${pendingHarder.level}` : ""}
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
          </div>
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
 * Dựng cây progression (lồng nhau) từ danh sách bài phẳng của backend.
 *
 * <p>Backend gửi {@code parentCode} cho mỗi bài — bài gần bài gốc hơn trong
 * cùng một nhánh. Ta gom các bài theo cha để dựng được cây nhiều nhánh đúng
 * thứ tự: bài cha luôn nằm trước con, và các bài cùng cha nằm cạnh nhau.</p>
 *
 * @param {Array} options danh sách bài phẳng từ backend
 * @param {string} currentCode mã bài member đang dùng (để đánh dấu)
 * @param {string} direction lọc theo hướng: "EASIER" | "HARDER"; null = lấy tất cả
 * @param {string} originalCode mã bài GỐC trong workout — đánh dấu để frontend
 *        biết node nào là "quay lại bài gốc" (không phải pick up độ khó)
 * @returns {Array} node gốc của cây, mỗi node có `children` đã dựng sẵn
 */
export function buildTreeNodes(options, currentCode, direction = null, originalCode = null) {
  const list = (Array.isArray(options) ? options : []).filter(
    (item) => !direction || item.direction === direction,
  );
  if (list.length === 0) return [];

  const byCode = new Map(list.map((item) => [item.code, item]));
  const childrenOf = new Map();
  const roots = [];

  list.forEach((item) => {
    const parent = item.parentCode;
    // Bài không có cha trong danh sách -> nằm ngay dưới bài gốc.
    if (!parent || !byCode.has(parent)) {
      roots.push(item);
      return;
    }
    if (!childrenOf.has(parent)) childrenOf.set(parent, []);
    childrenOf.get(parent).push(item);
  });

  // Bài đang dùng luôn phải xuất hiện trong cây, kể cả khi backend không trả
  // nó trong `alternatives` (bài gốc chưa từng bị thay).
  const current = byCode.get(currentCode);
  if (current && !current.parentCode && !roots.includes(current)) {
    roots.push(current);
  }

  const visited = new Set();

  const walk = (item) => {
    if (visited.has(item.code)) return null;
    visited.add(item.code);
    const children = (childrenOf.get(item.code) || [])
      .slice()
      .sort(
        (a, b) =>
          (a.distance ?? 0) - (b.distance ?? 0) ||
          a.name.localeCompare(b.name),
      )
      .map(walk)
      .filter(Boolean);
    return {
      ...item,
      isCurrent: item.code === currentCode,
      /** Node này chính là bài GỐC trong workout -> bấm vào là khôi phục. */
      isOriginal: Boolean(originalCode) && item.code === originalCode,
      children,
    };
  };

  const tree = roots
    .slice()
    .sort(
      (a, b) =>
        (a.distance ?? 0) - (b.distance ?? 0) || a.name.localeCompare(b.name),
    )
    .map(walk)
    .filter(Boolean);

  // Bài nào không dính vào cây nào (chu trình dữ liệu) thì vẫn phải hiện.
  list.forEach((item) => {
    if (!visited.has(item.code)) {
      const node = walk(item);
      if (node) tree.push(node);
    }
  });

  return tree;
}

/**
 * Render một node của cây kèm các con của nó. Node con nằm ngay dưới node
 * cha và được thụt sâu hơn — người dùng thấy đúng thứ tự trong cây progression.
 */
function renderTreeNode(node, ctx) {
  const { busyCode, currentCode, rootCode, onPick, t } = ctx;
  const locked = Boolean(node.locked);
  const isHarder = node.direction === "HARDER";
  const isCurrent = node.code === currentCode;
  // Node này là bài GỐC trong workout. Member đã thay bài nên bài gốc nằm ở
  // nhánh "khó hơn" của cây bài đang tập — bấm vào là KHÔI PHỤC bài gốc, không
  // phải "pick up độ khó" (nên không hiện cảnh báo quá sức).
  const isOriginal = Boolean(node.isOriginal);
  // Member thiếu dụng cụ của bài này -> làm mờ và gắn nhãn, nhưng VẪN bấm
  // được: cây tiến trình phải đầy đủ để member tự tìm bài khác.
  const equipmentBlocked = node.equipmentAvailable === false;

  return (
    <div className="exercises-modal__tree-level">
      <button
        type="button"
        className={[
          "exercises-modal__option",
          isHarder ? "is-harder" : "",
          locked ? "is-locked" : "",
          isCurrent ? "is-current" : "",
          isOriginal ? "is-original-node" : "",
          equipmentBlocked ? "is-equipment-blocked" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={() => {
          // Bài đang dùng thì không cần thay lại.
          if (isCurrent) return;
          onPick(rootCode, node);
        }}
        disabled={busyCode === rootCode || isCurrent}
      >
        <span className="exercises-modal__option-name">{node.name}</span>
        <span className="exercises-modal__option-meta">
          {node.level}
          {node.distance
            ? ` · ${t("member.schedule.treeDistance", {
                count: node.distance,
              })}`
            : ""}
        </span>
        {/* Chú thích dụng cụ của bài trong cây — member cần biết bài thay thế
            này cần chuẩn bị dụng cụ gì. */}
        {equipmentNote(node.equipment, t) && (
          <span className="exercises-modal__option-equipment">
            {equipmentNote(node.equipment, t)}
          </span>
        )}
        {equipmentBlocked && (
          <span className="exercises-modal__option-lock is-equipment">
            ⚠ {t("member.plan.equipmentBlocked", {
              equipment: equipmentLabel(node.equipment, t),
            })}
          </span>
        )}
        {locked && (
          <span className="exercises-modal__option-lock">
            <LockRoundedIcon sx={{ fontSize: 13 }} />
            {t("member.schedule.lockedBadge")}
          </span>
        )}
        {isCurrent && (
          <span className="exercises-modal__option-current">
            <CheckRoundedIcon sx={{ fontSize: 13 }} />
            {t("member.schedule.currentVersion")}
          </span>
        )}
        {/* Bài GỐC của workout — bấm để quay lại bài gốc. */}
        {isOriginal && !isCurrent && (
          <span className="exercises-modal__option-current is-original">
            <CheckRoundedIcon sx={{ fontSize: 13 }} />
            {t("member.schedule.originalVersion")}
          </span>
        )}
      </button>
      {node.children.length > 0 && (
        <div className="exercises-modal__tree-children">
          {node.children.map((child) => renderTreeNode(child, ctx))}
        </div>
      )}
    </div>
  );
}
