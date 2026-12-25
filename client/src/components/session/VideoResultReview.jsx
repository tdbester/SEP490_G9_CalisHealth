import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import SessionTopbar from "./SessionTopbar";
import { JOINT_LABEL_KEYS } from "../../utils/demoFormIssues";
import { writeSessionProgress } from "../../utils/sessionProgress";
import { readWorkoutSessionScope, readWorkoutOrigin } from "../../utils/workoutResults";
import { stopSpeaking } from "../../utils/voiceSpeech";
import "../../pages/RestCountdownPage.css";

/** Uploaded videos are reviewed without starting a rest timer or a camera. */
export default function VideoResultReview({ review }) {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const vi = i18n.resolvedLanguage?.startsWith("vi");
  const text = (vn, en) => vi ? vn : en;
  const next = review.nextExercises?.[0];
  const score = Number.isFinite(review.formScore) ? Math.round(review.formScore) : null;
  const scoreTone = (value) => !Number.isFinite(value) ? "" : value >= 70 ? "vr-score-good" : value >= 60 ? "vr-score-fair" : "vr-score-low";
  const formatScore = (value) => Number.isFinite(value) ? `${Math.round(value)}%` : "—";
  const setResults = Array.isArray(review.setResults) ? review.setResults : [];
  /**
   * Set kế tiếp = số set đã xong + 1 (1-based).
   *
   * Trước đây lấy `priorSets.length + 1` (số set TRƯỚC video vừa quét) nên
   * vừa xong set 1 vẫn hiện "Tải video cho set 1", và video sau lại khởi tạo
   * từ priorSets cũ -> set 2 ghi đè set 1, member kẹt ở 1/4 mãi.
   */
  const nextSetNumber = setResults.length + 1;
  const unit = review.category === "HOLD" ? text("giây", "seconds") : text("lần", "reps");
  const redo = () => navigate(`/exercises/${encodeURIComponent(review.exerciseCode)}`, {
    // Quay lại đúng tiến độ trước video này để lần tải lại thay thế các set của nó.
    state: {
      ...review,
      priorSets: Array.isArray(review.priorSets) ? review.priorSets : [],
      priorSubmissions: Array.isArray(review.priorSubmissions) ? review.priorSubmissions : [],
      reopenUpload: true,
      preserveWorkout: true,
    },
  });
  /**
   * Còn thiếu set -> quay lại màn bài tập và mở popup tải video cho set kế.
   *
   * QUAN TRỌNG: `priorSets` phải là TOÀN BỘ set đã xong (kể cả set vừa quét
   * trong video này). Trước đây truyền `review.priorSets` (chỉ các set TRƯỚC
   * video vừa rồi) nên video sau khởi tạo lại từ số set cũ -> set mới ghi đè
   * đúng số hiệu set vừa xong và member kẹt ở 1/4 mãi.
   */
  const continueSets = () => navigate(`/exercises/${encodeURIComponent(review.exerciseCode)}`, {
    state: {
      ...review,
      priorSets: setResults,
      // Giữ danh sách video đã gửi để vẫn cảnh báo khi member chọn LẠI cùng
      // một file. Xác nhận dùng lại thì hệ thống vẫn quét và cộng set mới
      // (đi tiếp set kế), không gỡ set vừa xong.
      priorSubmissions: Array.isArray(review.priorSubmissions) ? review.priorSubmissions : [],
      reopenUpload: true,
      preserveWorkout: true,
    },
  });
  const advance = () => navigate(`/exercises/${encodeURIComponent(next.exerciseCode)}`, {
    state: {
      ...next, index: (review.index ?? 1) + 1, total: review.total,
      nextExercises: review.nextExercises.slice(1), preserveWorkout: true,
    },
  });
  // Hybrid: set ke tiep tap truc tiep bang camera, giu nguyen cac set video da xong.
  const continueLive = () => navigate(`/exercises/${encodeURIComponent(review.exerciseCode)}`, {
    state: {
      ...review,
      resumeCompletedSets: setResults,
      nextSetNumber,
      reopenCamera: true,
      preserveWorkout: true,
    },
  });
  // Luu va thoat: ghi tien do trong ngay (mode video) roi roi man, de
  // "Tiep tuc tap" o /plan/thu vien mo lai dung bai, dung set ke tiep.
  const handleSaveAndExit = () => {
    try { stopSpeaking(); } catch { /* khong quan trong */ }
    const scope = readWorkoutSessionScope() || `exercise:${review.exerciseCode}`;
    writeSessionProgress(scope, {
      exerciseCode: review.exerciseCode,
      exerciseIndex: review.index ?? 0,
      setNumber: nextSetNumber,
      completedSets: setResults,
      mode: "video",
      submissions: Array.isArray(review.priorSubmissions) ? review.priorSubmissions : [],
    });
    try {
      sessionStorage.removeItem("calishealth.workout.videoReview");
      sessionStorage.removeItem("calishealth.tracking.completedSets");
      sessionStorage.removeItem("calishealth.tracking.lastSet");
    } catch { /* khong quan trong */ }
    navigate(readWorkoutOrigin() || "/plan");
  };
  return (
    <div className="rc-page">
      <SessionTopbar onBack={redo} />
      <main className="rc-body" style={{ alignItems: "start" }}>
        <section className="rc-stage" style={{ padding: "2rem" }}>
          <span className="rc-rest-badge">{text("Phân tích từ video", "Video analysis")}</span>
          <h1 className="rc-title">{text("Kết quả phân tích video", "Video analysis results")}</h1>
          <h2>{review.exerciseName}</h2>
          <p className="rc-summary-value">{Number(review.totalCount.toFixed(1))} {unit}</p>
          <p>{text("Tổng số được nhận diện trong toàn bộ video", "Total detected across the video")}</p>
          {review.totalCount === 0 && <p role="status">{text("Chưa ghi nhận được lần tập. Hãy thử video khác có góc quay rõ hơn.", "No exercise was counted. Try another video with a clearer view.")}</p>}
          <section className="vr-form" aria-label={text("Điểm tư thế", "Form score")}>
            <p className="rc-panel-label">{text("Điểm tư thế so với demo", "Form score against the demo")}</p>
            <strong className={`vr-form-score ${scoreTone(score)}`}>{formatScore(score)}</strong>
            <p>{score == null
              ? text("Chưa có đủ dữ liệu để chấm điểm tư thế.", "Not enough data to score form.")
              : text("Điểm chấm chuyển động theo demo, cùng bộ chấm với camera trực tiếp.", "Movement quality scored against the demo, using the same scorer as live tracking.")}</p>
          </section>
          <section className="rc-summary">
            <div className="rc-summary-item"><p className="rc-summary-value">{Number(review.valid.toFixed(1))}</p><p>{text("Đạt chuẩn", "Valid")}</p></div>
            <div className="rc-summary-item"><p className="rc-summary-value">{Number(review.invalid.toFixed(1))}</p><p>{text("Chưa đạt chuẩn", "Invalid")}</p></div>
            <div className="rc-summary-item"><p className="rc-summary-value">{review.totalCount > 0 ? `${review.accuracy}%` : "—"}</p><p>{text("Tỷ lệ đạt chuẩn", "Accuracy")}</p></div>
          </section>
          {Number.isFinite(review.angle) && <p className="vr-help">{text("Góc đo cuối cùng", "Last measured angle")}{review.primaryJoint ? ` · ${t(JOINT_LABEL_KEYS[String(review.primaryJoint).toUpperCase()] || review.primaryJoint)}` : ""}: {Math.round(review.angle)}°</p>}
          <p className="vr-help">{text("Tỷ lệ đạt chuẩn = số lần hoặc giây đạt chuẩn / tổng số ghi nhận. Chỉ số này khác điểm tư thế.", "Valid rate = valid reps or seconds / total detected. This differs from the form score.")}</p>
          {setResults.length > 0 && <section className="vr-sets">
            <h3>{text("Kết quả từng hiệp", "Results by set")}</h3>
            <p className="vr-help">{text("Video được chia hiệp theo mục tiêu bài tập; thời gian nghỉ giữa hiệp không được tự nhận diện.", "Video sets follow the exercise target; rest periods are not detected automatically.")}</p>
            <div className="vr-table-wrap"><table className="vr-table">
              <thead><tr><th>{text("Hiệp", "Set")}</th><th>{text("Tổng", "Total")}</th><th>{text("Đạt chuẩn", "Valid")}</th><th>{text("Điểm tư thế", "Form score")}</th></tr></thead>
              <tbody>{setResults.map((set, index) => <tr key={set.setNumber ?? index}>
                <td>{set.setNumber ?? index + 1}</td>
                <td>{review.category === "HOLD" ? set.totalSeconds : set.totalReps} {unit}</td>
                <td>{review.category === "HOLD" ? set.cleanSeconds : set.cleanReps} {unit}</td>
                <td>{formatScore(set.formScore)}</td>
              </tr>)}</tbody>
            </table></div>
          </section>}
          {!!review.issueStats?.length && <section className="rc-tip-card"><ul>{review.issueStats.map((issue, index) => <li key={index}>{t(JOINT_LABEL_KEYS[String(issue.joint).toUpperCase()] || issue.label || issue.joint)}</li>)}</ul></section>}
        </section>
        <aside className="rc-panel">
          <p className="rc-panel-label">{text("Tiếp tục buổi tập", "Continue your workout")}</p>
          <p className="vr-help" role="status">
            {text(
              `Đã hoàn thành ${review.completedSets ?? setResults.length}/${review.targetSets ?? review.sets ?? "?"} hiệp`,
              `Completed ${review.completedSets ?? setResults.length}/${review.targetSets ?? review.sets ?? "?"} sets`,
            )}
          </p>
          {review.needsMoreSets ? (
            <button type="button" className="rc-skip-btn" onClick={continueSets}>
              {text(`Tải video cho hiệp ${nextSetNumber}`, `Upload video for set ${nextSetNumber}`)}
            </button>
          ) : next ? (
            <section className="rc-next"><div><p className="rc-next-label">{text("Bài tập tiếp theo", "Up next")}</p><h2 className="rc-next-title">{next.exerciseName}</h2></div></section>
          ) : (
            <p className="vr-help">{text("Đã xong bài cuối cùng của buổi tập.", "This was the last exercise of the workout.")}</p>
          )}
          <button type="button" className="rc-redo-btn" onClick={redo}>{text("Làm lại · Tải video khác", "Redo · Upload another video")}</button>
          {!review.needsMoreSets && next && <button type="button" className="rc-skip-btn" onClick={advance}>{text("Bài tập tiếp theo", "Next exercise")}</button>}
          {review.needsMoreSets && (
            <button type="button" className="rc-redo-btn" onClick={continueLive}>
              <span className="rc-redo-btn__text">
                {t("member.rest.liveNextSet", { count: nextSetNumber })}
              </span>
            </button>
          )}
          <button type="button" className="rc-redo-btn" onClick={handleSaveAndExit}>
            <span className="rc-redo-btn__text">
              {t("member.rest.saveAndExit")}
              <span className="rc-redo-btn__hint">{t("member.rest.saveAndExitHint")}</span>
            </span>
          </button>
          <button type="button" className="rc-end-btn" onClick={() => navigate("/session/result")}>
            {!review.needsMoreSets && !next
              ? text("Xem kết quả buổi tập", "View workout results")
              : text("Kết thúc buổi tập", "End workout")}
          </button>
        </aside>
      </main>
    </div>
  );
}
