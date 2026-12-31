import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import SessionTopbar from "../components/session/SessionTopbar";
import VideoResultReview from "../components/session/VideoResultReview";
import { ensureWorkoutStorageOwner } from "../utils/workoutStorage";
import VoiceToggleButton from "../components/session/VoiceToggleButton";
import { removeSet, resolveSessionSetState } from "../utils/setResults";
import { buildRestSummary } from "../utils/restSummary";
import { useVoiceMuted } from "../utils/voiceCoach";
import { currentSpeechLang, speakText, stopSpeaking } from "../utils/voiceSpeech";
import { writeSessionProgress, readSessionProgress } from "../utils/sessionProgress";
import { readWorkoutSessionScope, readWorkoutOrigin } from "../utils/workoutResults";
import "./RestCountdownPage.css";

/** Key lưu cấu hình phiên để sống sót khi F5 (location.state mất khi reload). */
const SESSION_CONFIG_KEY = "calishealth.tracking.session";
/** Key lưu các set đã hoàn thành khi member bấm "Continue" sang màn nghỉ. */
const COMPLETED_SETS_KEY = "calishealth.tracking.completedSets";
/** Key lưu số liệu set vừa xong để màn nghỉ hiển thị "Last set summary". */
const LAST_SET_KEY = "calishealth.tracking.lastSet";

/** Cỡ vòng tròn đếm ngược (px) — khớp Figma 551:1374 (280 x 280). */
const RING_SIZE = 280;
/** Bán kính vòng tròn. */
const RING_RADIUS = 122;

/** Đọc cấu hình phiên từ sessionStorage. */
function readSessionConfig() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_CONFIG_KEY) || "null") || {};
  } catch {
    return {};
  }
}

/** Đọc số liệu set vừa xong (reps / form / góc khớp) cho phần "Last set summary". */
function readLastSet() {
  try {
    return JSON.parse(sessionStorage.getItem(LAST_SET_KEY) || "null") || null;
  } catch {
    return null;
  }
}

/** Màu nhấn theo % form: >=70 xanh lá, >=60 hổ phách, <60 hồng. */
function formTone(score) {
  if (score == null) return "";
  if (score >= 70) return "is-good";
  if (score >= 60) return "is-warn";
  return "is-bad";
}

/**
 * Màn đếm ngược nghỉ giữa các set ("Rest between sets").
 *
 * Member bấm "Continue" ở màn tracking -> sang màn này -> hết giờ hoặc bấm
 * "Skip rest" để quay lại màn tracking và bắt đầu set tiếp theo.
 *
 * Member cũng có thể bấm "Làm lại set" để tập lại set vừa xong — set đó bị
 * gỡ khỏi danh sách và màn tracking bắt đầu lại đúng set đó. Khi tập xong,
 * kết quả mới ghi đè kết quả cũ (điểm tổng kết lấy lần tập CUỐI CÙNG).
 */
export default function RestCountdownPage() {
  ensureWorkoutStorageOwner();
  const { state } = useLocation();
  let review = state?.videoReview;
  if (!review && !state) {
    try { review = JSON.parse(sessionStorage.getItem("calishealth.workout.videoReview") || "null"); } catch { /* No stored review. */ }
  }
  return review ? <VideoResultReview review={review} /> : <CameraRestCountdownPage />;
}

function CameraRestCountdownPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { state } = useLocation();
  /** Member tắt giọng ở màn tracking -> màn nghỉ cũng im lặng. */
  const [voiceMuted] = useVoiceMuted();
  const speakEnabled = !voiceMuted;

  const config = useMemo(() => readSessionConfig(), []);
  const restSeconds = state?.restSeconds ?? config.restSeconds ?? 60;
  const exerciseName =
    state?.exerciseName ?? config.exerciseName ?? t("member.rest.defaultExerciseName");
  const totalSets = state?.totalSets ?? config.sets ?? 1;
  /**
   * Các set đã hoàn thành — trả lại màn tracking để bắt đầu đúng set tiếp theo.
   * Đây là NGUỒN SỰ THẬT duy nhất cho số set đã xong.
   */
  const completedSetsInput = useMemo(() => {
    if (Array.isArray(state?.completedSets)) return state.completedSets;
    try {
      const raw = JSON.parse(sessionStorage.getItem(COMPLETED_SETS_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }, [state?.completedSets]);
  /**
   * Số thứ tự set tiếp theo (raw) — màn tracking gửi `currentSetNumber + 1`.
   * Member có thể bấm Continue nhiều lần kể cả khi hệ thống không nhận được
   * lần tập nào, nên giá trị này có thể vượt quá `totalSets`.
   */
  const rawNextSetNumber = state?.nextSetNumber ?? 1;
  /**
   * Số set vừa xong + set tiếp theo theo MỘT công thức dùng chung với màn
   * tracking (`resolveSessionSetState`). Công thức cũ chỉ lấy
   * `completedSets.length` nên khi set vừa xong cốm dữ liệu (0 rep/0s) và bị
   * `normalizeSets` lọc mất, màn nghỉ quay lại ĐÚNG set đó -> vòng lặp không
   * đếm tiếp hiệp dù member bấm Tiếp tục/Skip. Helper mới suy số set đã xong
   * từ cả độ dài, số set lớn nhất đã lưu và `nextSetNumber`, đồng thời giữ
   * placeholder của set rỗng.
   */
  const sessionSetState = useMemo(
    () => resolveSessionSetState({
      completedSets: completedSetsInput,
      requestedNextSetNumber: rawNextSetNumber,
      totalSets,
    }),
    [completedSetsInput, rawNextSetNumber, totalSets],
  );
  const completedSets = sessionSetState.completedSets;
  const doneSetNumber = sessionSetState.doneSetNumber;
  /** Set tiếp theo màn tracking sẽ khôi phục — chặn ở set cuối cùng. */
  const nextSetNumber = sessionSetState.activeSetNumber;
  /** Hết set cuối thì không còn set kế tiếp — nút chính chuyển sang bài kế tiếp. */
  const isLastSet = sessionSetState.isLastSet;
  /** Các bài còn lại trong buổi tập — dùng cho nút "Finish". */
  const nextExercises = useMemo(
    () => (Array.isArray(state?.nextExercises) ? state.nextExercises : []),
    [state?.nextExercises],
  );
  /** Số liệu set vừa xong để hiển thị bên phải. */
  const lastSet = useMemo(() => state?.lastSet ?? readLastSet(), [state?.lastSet]);

  const [remaining, setRemaining] = useState(restSeconds);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(restSeconds <= 0);

  // Lưu các set đã hoàn thành vào sessionStorage để sống sót khi F5.
  useEffect(() => {
    try {
      sessionStorage.setItem(COMPLETED_SETS_KEY, JSON.stringify(completedSets));
    } catch {
      // Bộ nhớ đầy / private mode -> bỏ qua, vẫn chạy được.
    }
  }, [completedSets]);

  /**
   * DỪNG GIỌNG khi rời màn nghỉ.
   *
   * <p>Không có effect này thì câu đếm ngược (và các lời đọc audio từ server
   * đang bay) vẫn phát trên màn kế tiếp -> voice coach đọc lặp ở màn
   * kết quả. `stopSpeaking()` xoá hàng đợi đọc và huỷ lời đọc đang chờ.
   */
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  /**
   * Voice coach báo "hiệp vừa hoàn thành" + "nghỉ N giây".
   *
   * <p>Câu này do màn nghỉ đọc (màn tracking truyền qua `announce`) vì màn
   * tracking đã dọn giọng ngay khi rời màn -> nếu đọc ở màn tracking thì câu
   * bị cắt giữa chừng khi chuyển màn.
   */
  const announceRef = useRef(null);
  useEffect(() => {
    const announce = state?.announce;
    if (!announce) return undefined;
    // Chỉ đọc MỘT lần cho mỗi lần nhận thông báo.
    if (announceRef.current === announce) return undefined;
    announceRef.current = announce;
    if (!speakEnabled) return undefined;
    speakText(t("member.tracking.setCompleteVoice", { set: announce.set }), {
      lang: currentSpeechLang(i18n.language),
    });
    speakText(t("member.tracking.restFor", { seconds: announce.restSeconds }), {
      lang: currentSpeechLang(i18n.language),
    });
    return undefined;
  }, [state?.announce, speakEnabled, t, i18n.language]);

  const goBackToTracking = useCallback(() => {
    // Dừng giọng đếm ngược trước khi sang màn tracking (màn kia sẽ tự đọc
    // phản hồi mới theo đúng ngôn ngữ đang chọn).
    stopSpeaking();
    // Thời gian nghỉ THỰC TẾ đã trôi qua trên màn nghỉ (kế hoạch - còn lại):
    // bấm Skip sớm -> nghỉ ít hơn kế hoạch, chờ hết giờ -> đủ kế hoạch,
    // nút -15/+15 cũng phản ánh đúng qua `remaining`.
    const restSecondsActual = Math.max(0, Math.round((restSeconds || 0) - (remaining || 0)));
    // Hết set cuối của bài: màn tracking vẫn phải chạy để LƯU kết quả bài vừa
    // tập, rồi nó mở màn CHI TIẾT của bài kế tiếp (không vào thẳng màn tập).
    navigate("/session/tracking", {
      replace: true,
      state: {
        fromRest: true,
        completedSets,
        nextSetNumber,
        restSecondsActual,
        // Set cuối cùng đã xong -> màn tracking lưu kết quả rồi chuyển bài.
        finishWorkout: isLastSet,
      },
    });
  }, [navigate, completedSets, nextSetNumber, isLastSet, restSeconds, remaining]);

  /**
   * "Lam lai set" -> tap lai set vua xong.
   *
   * Set vua xong bi GO khoi danh sach (khong con trong `completedSets`) va
   * man tracking bat dau lai dung set do. Khi member tap xong, ket qua moi
   * cua set do se ghi de ket qua cu (diem tong ket lay lan tap CUOI CUNG).
   */
  const handleRedoSet = useCallback(() => {
    if (doneSetNumber <= 0) return;
    const remainingSets = removeSet(completedSets, doneSetNumber);
    try {
      sessionStorage.setItem(COMPLETED_SETS_KEY, JSON.stringify(remainingSets));
    } catch {
      // Bo nho day / private mode -> bo qua, van chay duoc.
    }
    navigate("/session/tracking", {
      replace: true,
      state: {
        fromRest: true,
        completedSets: remainingSets,
        // Set dang tap lai = set vua xong.
        nextSetNumber: doneSetNumber,
        // Danh dau cho man tracking biet can xoa loi form cua lan tap cu.
        redoSetNumber: doneSetNumber,
      },
    });
  }, [navigate, completedSets, doneSetNumber]);

  // Đồng hồ đếm ngược.
  useEffect(() => {
    if (paused || finished) return undefined;
    const timer = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [paused, finished]);

  /**
   * Voice coach đếm ngược 3-2-1 rồi báo "Bắt đầu".
   *
   * Giọng đọc theo ngôn ngữ đang chọn của hệ thống (vi/en) và tôn trọng nút
   * bật/tắt giọng. Chỉ đọc 3 giây cuối để không làm phiền.
   */
  const lastSpokenCountdownRef = useRef(null);
  useEffect(() => {
    if (paused || !speakEnabled) return undefined;
    if (remaining > 3) {
      lastSpokenCountdownRef.current = null;
      return undefined;
    }
    if (lastSpokenCountdownRef.current === remaining) return undefined;
    lastSpokenCountdownRef.current = remaining;
    const text = remaining <= 0
      ? t("member.rest.countdownFinal")
      : t("member.rest.countdownTick", { seconds: remaining });
    speakText(text, { lang: currentSpeechLang(i18n.language) });
    return undefined;
  }, [remaining, paused, speakEnabled, t, i18n.language]);

  // Hết giờ -> tự động quay lại màn tracking để set tiếp theo bắt đầu.
  // Set cuối đã xong thì KHÔNG quay lại tracking: màn tracking đã lưu kết quả
  // rồi mở màn /session/result. Tự quay lại ở đây sẽ đè màn kết quả.
  useEffect(() => {
    if (!finished || isLastSet) return undefined;
    const timer = setTimeout(() => goBackToTracking(), 1200);
    return () => clearTimeout(timer);
  }, [finished, goBackToTracking, isLastSet]);

  const total = Math.max(1, restSeconds);
  const progress = finished ? 1 : (total - remaining) / total;
  const circumference = 2 * Math.PI * RING_RADIUS;
  const isUrgent = !finished && remaining <= 3;

  /** Bài HOLD đo theo giây, bài REPS đo theo số lần. */
  const isHold = config.category === "HOLD";

  /**
   * Khối "Tổng kết hiệp vừa rồi".
   *
   * Bài REPS: lấy NGUYÊN khối thông số chính của màn tracking
   * (`Wall Push-up · Reps` / `12` / `/ 12 reps · Set 1 · 0:45`).
   *
   * Trước đây màn nghỉ hiện `cleanReps / config.reps` (số rep ĐẠT CHUẨN kỹ
   * thuật) nên member tập đủ 12 rep vẫn thấy `0 / 12`, lệch với con số mà
   * màn tracking hiển thị. Giờ lấy đúng `setReps` (tổng rep đếm được).
   */
  const summary = useMemo(
    () =>
      buildRestSummary({
        lastSet,
        config,
        exerciseName,
        doneSetNumber,
      }),
    [lastSet, config, exerciseName, doneSetNumber],
  );
  const displayFormScore = lastSet?.formScore != null ? Math.round(lastSet.formScore) : null;

  /** Bài HOLD giữ nguyên cách hiển thị cũ (đã ổn). */
  const metricValue = summary.value;
  const metricLabel = t(summary.label);

  /** Cấu hình bài kế tiếp trong buổi tập (nếu có). */
  const nextExerciseName = state?.nextExerciseName ?? config.exerciseName ?? exerciseName;
  const nextTarget = isHold
    ? t("member.rest.nextTargetSeconds", { count: config.durationSeconds ?? 30 })
    : t("member.rest.nextTargetReps", { count: config.reps ?? 12 });
  const nextVolume = t("member.rest.nextVolume", { sets: totalSets, target: nextTarget });

  /**
   * "End workout" -> quay lại màn tracking với cờ kết thúc buổi tập.
   * Màn tracking sẽ lưu kết quả rồi mở màn kết quả tổng hợp của buổi tập.
   */
  const handleEndWorkout = () => {
    navigate("/session/tracking", {
      replace: true,
      state: {
        fromRest: true,
        completedSets,
        endWorkout: true,
      },
    });
  };

  /**
   * "Luu va thoat" -> ghi tien do trong ngay (mode camera) roi roi man,
   * giu nguyen completedSets de "Tiep tuc tap" o /plan/thu vien khoi phuc
   * dung set. Khac voi End workout (ket thuc han -> /session/result).
   */
  const handleSaveAndExit = useCallback(() => {
    stopSpeaking();
    const code = config.exerciseCode || state?.exerciseCode || "";
    if (code) {
      writeSessionProgress(readWorkoutSessionScope() || `exercise:${code}`, {
        exerciseCode: code,
        exerciseIndex: config.index ?? state?.index ?? 0,
        setNumber: nextSetNumber,
        completedSets,
        mode: "camera",
      });
    }
    try {
      sessionStorage.removeItem(COMPLETED_SETS_KEY);
      sessionStorage.removeItem(LAST_SET_KEY);
      sessionStorage.removeItem("calishealth.workout.videoReview");
    } catch { /* khong quan trong */ }
    navigate(readWorkoutOrigin() || "/plan");
  }, [config.exerciseCode, config.index, state?.exerciseCode, state?.index, completedSets, nextSetNumber, navigate]);

  /**
   * Hybrid: set ke tiep upload video thay vi tap truc tiep. Truyen toan bo
   * set camera da xong lam priorSets de VideoScan noi tiep dung so hieu set.
   */
  const handleUploadNextSet = useCallback(() => {
    stopSpeaking();
    const code = config.exerciseCode || state?.exerciseCode || "";
    if (!code) return;
    writeSessionProgress(readWorkoutSessionScope() || `exercise:${code}`, {
      exerciseCode: code,
      exerciseIndex: config.index ?? state?.index ?? 0,
      setNumber: nextSetNumber,
      completedSets,
      mode: "video",
    });
    const savedSubmissions = readSessionProgress(readWorkoutSessionScope() || `exercise:${code}`)?.submissions || [];
    navigate(`/exercises/${encodeURIComponent(code)}`, {
      state: {
        ...config,
        exerciseCode: code,
        index: config.index ?? state?.index,
        total: config.total ?? state?.total,
        nextExercises,
        priorSets: completedSets,
        resumeCompletedSets: completedSets,
        priorSubmissions: (Array.isArray(state?.priorSubmissions) && state.priorSubmissions.length > 0)
          ? state.priorSubmissions
          : savedSubmissions,
        nextSetNumber,
        reopenUpload: true,
        preserveWorkout: true,
      },
    });
  }, [config, state, completedSets, nextSetNumber, nextExercises, navigate]);

  /** Hết set cuối thì không còn set kế tiếp — nút chính chuyển sang kết thúc buổi tập. */

  /**
   * Bấm logo CalisHealth -> về dashboard.
   *
   * Kết quả các set đã xong đã được lưu ở màn tracking trước khi sang màn
   * nghỉ, nên chỉ cần dọn session rồi rời đi.
   */
  const goToDashboard = useCallback(() => {
    stopSpeaking();
    try {
      sessionStorage.removeItem(COMPLETED_SETS_KEY);
      sessionStorage.removeItem(LAST_SET_KEY);
    } catch {
      // Không quan trọng.
    }
    navigate("/");
  }, [navigate]);

  return (
    <div className="rc-page">
      <SessionTopbar
        onBack={goBackToTracking}
        onBrand={goToDashboard}
        right={<VoiceToggleButton className="vt-icon-btn" />}
      />

      <main className="rc-body">
        {/* ------------------------------------------------ cột trái: đồng hồ */}
        <section className="rc-stage">
          <div className="rc-stage-head">
            <span className="rc-rest-badge">
              <span className="rc-rest-dot" aria-hidden="true" />
              {t("member.rest.badge")}
            </span>
            <span className="rc-stage-meta">
              {t("member.rest.setProgress", { exercise: exerciseName, done: doneSetNumber, total: totalSets })}
            </span>
          </div>

          <div className="rc-stage-main">
            <h1 className="rc-title">{t("member.rest.title")}</h1>
            <p className="rc-subtitle">{t("member.rest.subtitle", { count: doneSetNumber })}</p>

            <div className="rc-timer-wrap">
              <svg
                className="rc-ring"
                width="100%"
                height="100%"
                viewBox="0 0 280 280"
                preserveAspectRatio="xMidYMid meet"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    id="rc-ring-gradient"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="1"
                    gradientUnits="objectBoundingBox"
                  >
                    <stop offset="0" stopColor="#ec4899" />
                    <stop offset="1" stopColor="#a855f7" />
                  </linearGradient>
                </defs>
                <circle className="rc-ring-track" cx="140" cy="140" r={RING_RADIUS} />
                <circle
                  className={`rc-ring-fill${isUrgent ? " is-urgent" : ""}`}
                  cx="140"
                  cy="140"
                  r={RING_RADIUS}
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - progress)}
                />
              </svg>
              <div className="rc-timer">
                <span className="rc-timer-value">{finished ? "GO" : remaining}</span>
                <span className="rc-timer-label">{t("member.rest.secondsLeft")}</span>
              </div>
            </div>

            <div className="rc-adjust">
              <button
                type="button"
                className="rc-adjust-btn"
                onClick={() => setRemaining((prev) => Math.max(0, prev - 15))}
                disabled={finished}
              >
                {t("member.rest.minusSeconds")}
              </button>
              <button
                type="button"
                className="rc-adjust-btn"
                onClick={() => setRemaining((prev) => prev + 15)}
                disabled={finished}
              >
                {t("member.rest.plusSeconds")}
              </button>
            </div>

            <p className="rc-tip">
              {t("member.rest.tip")}
            </p>
          </div>
        </section>

        {/* ------------------------------------------------ cột phải: tổng kết */}
        <aside className="rc-panel">
          <p className="rc-panel-label">{t("member.rest.lastSetSummary")}</p>
          <section className="rc-summary">
            <div className="rc-summary-item">
              {/* Bài REPS chỉ hiển thị nhãn Reps và số lần đếm được. */}
              {summary.isHold ? (
                <>
                  <p className="rc-summary-value">{metricValue}</p>
                  <p className="rc-summary-label">{metricLabel}</p>
                </>
              ) : (
                <>
                  <p className="rc-summary-title">Reps</p>
                  <p className="rc-summary-value">{metricValue}</p>
                </>
              )}
            </div>
            <span className="rc-summary-divider" aria-hidden="true" />
            <div className="rc-summary-item">
              <p className={`rc-summary-value ${formTone(displayFormScore)}`}>
                {displayFormScore != null ? `${displayFormScore}%` : "--"}
              </p>
              <p className="rc-summary-label">{t("member.rest.form")}</p>
            </div>
            <span className="rc-summary-divider" aria-hidden="true" />
            <div className="rc-summary-item">
              <p className="rc-summary-value">
                {lastSet?.angle != null ? `${lastSet.angle}°` : "--"}
              </p>
              <p className="rc-summary-label">
                {isHold ? t("member.rest.bodyAngle") : t("member.rest.avgKnee")}
              </p>
            </div>
          </section>

          <section className="rc-tip-card">
            <span className="rc-tip-icon" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none">
                <path d="M10 2v2M10 16v2M2 10h2M16 10h2" strokeLinecap="round" />
                <circle cx="10" cy="10" r="4" />
              </svg>
            </span>
            <p className="rc-tip-text">
              {lastSet?.feedback || t("member.rest.defaultAiTip")}
            </p>
          </section>

          <section className="rc-next">
            <span className="rc-next-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 4l8 6-8 6-8-6 8-6z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <div>
              <p className="rc-next-label">{t("member.rest.upNext")}</p>
              {isLastSet ? (
                <>
                  <p className="rc-next-title">
                    {nextExercises.length > 0
                      ? nextExercises[0].exerciseName
                      : t("member.rest.finishWorkout")}
                  </p>
                  <p className="rc-next-sub">
                    {nextExercises.length > 0
                      ? t("member.rest.nextExerciseInPlan")
                      : t("member.rest.lastExerciseOfWorkout")}
                  </p>
                </>
              ) : (
                <>
                  <p className="rc-next-title">
                    {t("member.rest.nextSetTitle", {
                      exercise: nextExerciseName,
                      done: nextSetNumber,
                      total: totalSets,
                    })}
                  </p>
                  <p className="rc-next-sub">{nextVolume}</p>
                </>
              )}
            </div>
          </section>

          {/*
            "Lam lai set" -> tap lai set vua xong.
            Chi hien khi da co set vua xong (doneSetNumber >= 1).
          */}
          {doneSetNumber > 0 && (
            <button type="button" className="rc-redo-btn" onClick={handleRedoSet}>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M4 10a6 6 0 1 1 1.8 4.2"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M4 5v5h5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="rc-redo-btn__text">
                {t("member.rest.redoSetAction", { count: doneSetNumber })}
                <span className="rc-redo-btn__hint">{t("member.rest.redoSetHint")}</span>
              </span>
            </button>
          )}

          <button type="button" className="rc-skip-btn" onClick={goBackToTracking}>
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M6 4l8 6-8 6V4z" fill="currentColor" />
              <path d="M15 4v12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            {isLastSet
              ? nextExercises.length > 0
                ? t("member.rest.nextExerciseAction", { name: nextExercises[0].exerciseName })
                : t("member.rest.finishWorkout")
              : t("member.rest.skipRestAction", { count: nextSetNumber })}
          </button>

          {!isLastSet && (
            <button type="button" className="rc-redo-btn" onClick={handleUploadNextSet}>
              <span className="rc-redo-btn__text">
                {t("member.rest.uploadNextSet", { count: nextSetNumber })}
                <span className="rc-redo-btn__hint">{t("member.rest.saveAndExitHint")}</span>
              </span>
            </button>
          )}
          <button type="button" className="rc-redo-btn" onClick={handleSaveAndExit}>
            <span className="rc-redo-btn__text">
              {t("member.rest.saveAndExit")}
              <span className="rc-redo-btn__hint">{t("member.rest.saveAndExitHint")}</span>
            </span>
          </button>
          <button type="button" className="rc-end-btn" onClick={handleEndWorkout}>
            <span className="rc-end-dot" aria-hidden="true" />
            {t("member.rest.endWorkout")}
          </button>
        </aside>
      </main>
    </div>
  );
}
