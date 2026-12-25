import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import FitnessCenterRoundedIcon from "@mui/icons-material/FitnessCenterRounded";
import { useTranslation } from "react-i18next";
import ModalShell from "../common/ModalShell";
import { contentText } from "../../utils/exerciseLabels";
import { formatDateShort, formatExerciseDuration, formatMinutes } from "../../utils/duration";
import "./WorkoutLogModal.css";

/** Fallback cho buổi cũ chưa lưu per-set: API trả tổng -> trung bình mỗi set. */
function perSet(total, sets) {
  return sets > 0 ? Math.round(total / sets) : total;
}

/** Chuẩn hoá set thật từ API (session_set_results) — giữ nguyên thứ tự, bỏ set rỗng. */
function realSets(exercise) {
  if (!Array.isArray(exercise?.setResults)) return [];
  return exercise.setResults
    .map((s, i) => ({
      setNumber: Number(s.setNumber) || i + 1,
      totalReps: Number(s.totalReps) || 0,
      cleanReps: s.cleanReps != null ? Number(s.cleanReps) : null,
      totalSeconds: Number(s.totalSeconds) || 0,
      cleanSeconds: s.cleanSeconds != null ? Number(s.cleanSeconds) : null,
      elapsedSeconds: s.elapsedSeconds != null ? Number(s.elapsedSeconds) : null,
      restSecondsBefore: s.restSecondsBefore != null ? Number(s.restSecondsBefore) : null,
      formScore: s.formScore != null ? Math.round(Number(s.formScore)) : null,
    }))
    .filter((s) => s.totalReps > 0 || s.totalSeconds > 0)
    .sort((a, b) => a.setNumber - b.setNumber);
}

/**
 * Popup chi tiết một buổi tập (Workout log). `workout` = null thì popup đóng.
 * status: "loading" khi đang lấy danh sách bài tập từ API chi tiết, "error" khi lấy thất bại.
 */
export default function WorkoutLogModal({ workout, status = "ready", onClose }) {
  const { t, i18n } = useTranslation();
  // Ngày hoàn thành hiển thị theo ngôn ngữ đang chọn, không dùng chuỗi dayjs cứng.
  const vietnamese = String(i18n.language || "").toLowerCase().startsWith("vi");
  const exercises = workout?.exercises ?? [];
  const exerciseCount = status === "ready" ? exercises.length : workout?.exerciseCount ?? 0;
  const countLabel = t("member.workoutLog.exerciseCount", { count: exerciseCount });

  return (
    <ModalShell open={workout != null} onClose={onClose} labelledBy="wlm-title" className="wlm">
      {workout && (
        <>
          <header className="wlm-head">
            <div>
              <span className="wlm-breadcrumb">{t("member.workoutLog.breadcrumb")}</span>
              <span className="wlm-date">
                {formatDateShort(workout.completedAt, vietnamese)}
              </span>
              <h2 id="wlm-title" className="wlm-title">{contentText(workout.name, workout.nameVi)}</h2>
            </div>
            <button type="button" className="modal-close" aria-label={t("common.ui.closeAria")} onClick={onClose}>
              <CloseRoundedIcon />
            </button>
          </header>

          <section className="wlm-total">
            <span className="wlm-total-icon">
              <FitnessCenterRoundedIcon />
            </span>
            <div>
              <span className="wlm-total-label">{t("member.workoutLog.listTotalTime")}</span>
              <strong className="wlm-total-value">{formatMinutes(workout.durationMin, t)}</strong>
              <p className="wlm-total-note">{t("member.workoutLog.completedInList", { count: countLabel })}</p>
            </div>
          </section>

          <section>
            <h3 className="wlm-section-title">{t("member.workoutLog.exerciseDetails")}</h3>
            <div className="wlm-table-head">
              <span>{t("member.workoutLog.completedCount", { count: exerciseCount })}</span>
              <span>{t("member.workoutLog.totalSets")}</span>
              <span>{t("member.workoutLog.repsOrHoldPerSet")}</span>
              <span>{t("member.workoutLog.exerciseTime")}</span>
            </div>

            {status !== "ready" && (
              <p className="wlm-total-note" role={status === "error" ? "alert" : undefined}>
                {status === "loading"
                  ? t("member.workoutLog.loadingExercises")
                  : t("member.workoutLog.loadFailed")}
              </p>
            )}
            <ol className="wlm-list">
              {exercises.map((exercise, index) => {
                const sets = realSets(exercise);
                const perSetValues = sets.length
                  ? sets.map((s) => (exercise.hold ? (s.cleanSeconds ?? s.totalSeconds) : (s.cleanReps ?? s.totalReps))).join(" · ")
                  : `${exercise.hold ? perSet(exercise.cleanSeconds ?? exercise.durationSec, exercise.sets) : perSet(exercise.cleanReps ?? exercise.reps, exercise.sets)}`;
                return (
                <li key={`${exercise.name}-${index}`} className="wlm-row-wrap">
                  <div className="wlm-row">
                    <span className="wlm-row-name">
                      <span className="wlm-row-index">{index + 1}</span>
                      {contentText(exercise.name, exercise.nameVi)}
                    </span>
                    <span className="wlm-row-stat" data-label={t("member.workoutLog.totalSets")}>
                      {sets.length || exercise.sets}
                      <small>{t("member.workoutLog.setsUnit")}</small>
                    </span>
                    <span className="wlm-row-stat wlm-row-perset" data-label={exercise.hold ? t("member.workoutLog.holdPerSet") : t("member.workoutLog.repsPerSet")}>
                      {perSetValues}
                      <small>{exercise.hold ? t("member.workoutLog.secHold") : t("member.workoutLog.repsUnit")}</small>
                    </span>
                    <span className="wlm-row-stat wlm-row-time" data-label={t("member.workoutLog.exerciseTime")}>
                      {formatExerciseDuration(exercise.durationSec, t)}
                    </span>
                  </div>
                  {sets.length > 0 && (
                    <div className="wlm-set-breakdown">
                      <span className="wlm-set-title">{t("member.workoutLog.setBreakdown")}</span>
                      <ul>
                        {sets.map((s) => (
                          <li key={s.setNumber}>
                            <strong>{t("member.workoutLog.setLabel", { number: s.setNumber })}</strong>
                            <span>{exercise.hold
                              ? t("member.workoutLog.cleanSeconds", { clean: s.cleanSeconds ?? s.totalSeconds, total: s.totalSeconds })
                              : t("member.workoutLog.cleanReps", { clean: s.cleanReps ?? s.totalReps, total: s.totalReps })}</span>
                            {s.formScore != null && <span>{t("member.workoutLog.formScore", { score: s.formScore })}</span>}
                            {s.restSecondsBefore != null && s.restSecondsBefore > 0 && (
                              <span>{t("member.workoutLog.restBefore", { seconds: s.restSecondsBefore })}</span>
                            )}
                            {s.elapsedSeconds != null && (
                              <span>{formatExerciseDuration(s.elapsedSeconds, t)}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
                );
              })}
            </ol>
          </section>

          <button type="button" className="modal-primary-btn wlm-done" onClick={onClose}>
            {t("common.ui.done")}
            <CheckRoundedIcon />
          </button>
        </>
      )}
    </ModalShell>
  );
}
