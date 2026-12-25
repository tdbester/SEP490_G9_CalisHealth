/**
 * Cặp nút "Tiếp tục tập" / "Tập lại từ đầu" dùng chung cho CẢ 4 nguồn bài:
 * system exercise, member-provided exercise, system workout, custom workout
 * và kế hoạch ngày (`/plan`).
 *
 * <p>Quy tắc nghiệp vụ (giống nhau ở mọi nơi):</p>
 * <ul>
 *   <li>Tiến độ chỉ áp dụng TRONG NGÀY. Sang ngày mới, tiến độ hết hiệu lực
 *       nên chỉ còn "Tập lại từ đầu".</li>
 *   <li>"Tiếp tục tập" chỉ hiện khi member đã xong ít nhất 1 set và chưa xong
 *       buổi tập.</li>
 *   <li>"Tập lại từ đầu" luôn có, và xoá sạch tiến độ của phạm vi đó.</li>
 * </ul>
 */

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import UndoRoundedIcon from "@mui/icons-material/UndoRounded";
import {
  clearSessionProgress,
  exerciseScope,
  libraryWorkoutScope,
  planScope,
  readSessionProgress,
} from "../../utils/sessionProgress";

/**
 * Tính phạm vi tiến độ từ loại nội dung.
 *
 * @param {{kind: "exercise"|"systemWorkout"|"customWorkout"|"plan",
 *   id?: string|number, workoutCode?: string, scope?: string}} target
 * @returns {string}
 */
export function resolveScope(target) {
  if (!target) return "";
  if (target.scope) return target.scope;
  if (target.kind === "exercise") return exerciseScope(target.id);
  if (target.kind === "systemWorkout") return libraryWorkoutScope("system", target.id);
  if (target.kind === "customWorkout") return libraryWorkoutScope("custom", target.id);
  if (target.kind === "plan") return planScope(target.workoutCode);
  return "";
}

/**
 * Hook trạng thái "có thể tiếp tục" của một phạm vi.
 *
 * @param {{kind: string, id?: string|number, workoutCode?: string, scope?: string}} target
 * @returns {{canResume: boolean, resume: object|null, clear: Function}}
 */
export function useSessionResume(target) {
  const scope = resolveScope(target);
  const [resume, setResume] = useState(null);

  useEffect(() => {
    // Chỉ đọc khi còn trong ngày: key của ngày cũ không còn tồn tại nên
    // `readSessionProgress` trả null -> nút "Tiếp tục" biến mất.
    setResume(scope ? readSessionProgress(scope) : null);
  }, [scope]);

  const clear = useCallback(() => {
    if (!scope) return;
    clearSessionProgress(scope);
    setResume(null);
  }, [scope]);

  return { canResume: Boolean(resume && resume.completedSets.length > 0), resume, clear };
}

/**
 * Cặp nút "Tiếp tục tập" / "Tập lại từ đầu".
 *
 * @param {object} props
 * @param {{kind: string, id?: string|number, workoutCode?: string, scope?: string}} props.target
 * @param {Function} props.onResume - bắt đầu lại và khôi phục đúng set dở
 * @param {Function} props.onRestart - bắt đầu lại từ set 1
 * @param {boolean} [props.disabled]
 * @param {string} [props.className] - class cho nút chính
 * @param {string} [props.secondaryClassName] - class cho nút "Tập lại từ đầu"
 */
export default function SessionResumeActions({
  target,
  onResume,
  onRestart,
  disabled = false,
  className = "",
  secondaryClassName = "",
}) {
  const { t } = useTranslation();
  const { canResume, clear } = useSessionResume(target);

  const handleRestart = () => {
    // Xoá tiến độ của phạm vi này -> nút "Tiếp tục" biến mất ngay, và lần
    // mở sau cũng không còn gì để tiếp tục.
    clear();
    onRestart?.();
  };

  return (
    <>
      {canResume && (
        <button
          type="button"
          className={className}
          onClick={() => onResume?.()}
          disabled={disabled}
        >
          {t("member.plan.resumeWorkout")}
        </button>
      )}
      <button
        type="button"
        className={secondaryClassName}
        style={canResume ? { display: "inline-flex", alignItems: "center", gap: 8, backgroundColor: "#eab308", borderColor: "#ca8a04", color: "#1c1917" } : undefined}
        onClick={handleRestart}
        disabled={disabled}
      >
        {canResume && <UndoRoundedIcon sx={{ fontSize: 18 }} />}
        {canResume ? t("member.session.restartWorkout") : t("member.catalog.startWorkout")}
      </button>
    </>
  );
}
