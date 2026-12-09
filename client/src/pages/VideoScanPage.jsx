import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import SessionTopbar from "../components/session/SessionTopbar";
import useRepsTracker from "../hooks/useRepsTracker";
import useHoldTracker from "../hooks/useHoldTracker";
import useVideoPoseScan from "../hooks/useVideoPoseScan";
import trackingApi from "../api/tracking";
import api from "../api/client";
import { addWorkoutResult, readWorkoutOrigin } from "../utils/workoutResults";
import { createDemoScoringSession } from "../utils/demoScoringSession";
import "./VideoScanPage.css";

const MAX_BYTES = 500 * 1024 * 1024;
const ACCEPTED_EXT = /\.(mp4|mov|webm)$/i;

/**
 * Màn "Video scan" — member chọn file video để hệ thống quét và chấm điểm.
 *
 * Đây là luồng thay thế cho việc quay camera trực tiếp: member tập sẵn, quay
 * bằng điện thoại rồi tải file lên đây. Hệ thống quét pose bằng MediaPipe và
 * chấm điểm y hệt luồng camera.
 *
 * Có thể nhúng trong popup tải video; quét xong mở kết quả video tại /session/rest.
 */
export default function VideoScanPage({ scanConfig, initialFile, embedded = false, onBusyChange }) {
  const { t, i18n } = useTranslation();
  const vi = i18n?.resolvedLanguage?.startsWith("vi");
  const navigate = useNavigate();
  const { state: routeState } = useLocation();
  const state = scanConfig ?? routeState;
  const finishStartedRef = useRef(false);
  const aliveRef = useRef(true);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  const exerciseCode = state?.exerciseCode || "";
  const exerciseName = state?.exerciseName || t("member.videoScanPage.defaultExerciseName");
  const isHold = state?.category === "HOLD";
  const targetReps = state?.reps ?? 12;
  const targetSeconds = state?.durationSeconds ?? 30;
  const sets = state?.sets ?? 3;
  /** Các bài còn lại trong buổi tập (nếu có). */
  const nextExercises = useMemo(
    () => (Array.isArray(state?.nextExercises) ? state.nextExercises : []),
    [state?.nextExercises],
  );

  const videoRef = useRef(null);
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [objectUrl, setObjectUrl] = useState("");
  /** Thời lượng video (giây) — dùng làm "elapsed" khi tính kết quả set. */
  const [duration, setDuration] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [phase, setPhase] = useState("pick"); // pick | scanning | saving | save-error | scan-error | done

  /**
   * Quỹ đạo tham chiếu của video demo.
   *
   * Bài REPS cần demo để suy ra khớp chính + biên độ ROM -> không có demo
   * thì không đếm rep được.
   */
  const [demoReference, setDemoReference] = useState(null);
  const [referenceLoaded, setReferenceLoaded] = useState(false);

  useEffect(() => {
    if (!exerciseCode) return undefined;
    let cancelled = false;
    api
      .get("/member/demo-reference", { params: { exerciseCode } })
      .then(({ data }) => {
        if (cancelled) return;
        setDemoReference(data?.hasReference ? data : null);
        setReferenceLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setDemoReference(null);
        setReferenceLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [exerciseCode]);

  /** Phiên chấm điểm theo demo (không dùng form rules nữa). */
  const demoSession = useMemo(
    () => createDemoScoringSession({ reference: demoReference }),
    [demoReference],
  );

  const scanSetsRef = useRef([]);
  const setStartedAtRef = useRef(0);
  const finalizedScanRef = useRef(null);
  const trackerStateRef = useRef(null);
  const lastMeasurementRef = useRef({ angle: null, primaryJoint: null });

  const {
    state: repsState,
    restore: restoreReps,
    getIssueSnapshot: getRepsIssueSnapshot,
    onFrame: onRepsFrame,
    getSetResults,
    getFormIssues,
    getIssueStats,
    canTrack: canTrackReps,
    reset: resetReps,
  } = useRepsTracker({
    targetReps,
    maxSets: Infinity,
    // Video lấy mẫu ở tần số thấp hơn camera nên cần giữ đáy ít frame hơn
    // để vẫn tính đúng rep sạch (tương đương ~130ms ở đáy).
    deepFramesRequired: 2,
    demoReference,
    demoSession,
  });
  const {
    state: holdState,
    restore: restoreHold,
    getIssueSnapshot: getHoldIssueSnapshot,
    onFrame: onHoldFrame,
    getSetResults: getHoldSetResults,
    getFormIssues: getHoldFormIssues,
    getIssueStats: getHoldIssueStats,
    reset: resetHold,
  } = useHoldTracker({ targetSeconds, maxSets: Infinity, demoSession });
  trackerStateRef.current = isHold ? holdState : repsState;

  // Reading results consumes the demo scorer. Commit only at a real boundary,
  // then restore the next set with the measured history and issue snapshots.
  const commitScanSet = useCallback((videoSeconds, startNext = true) => {
    const elapsed = Math.max(0, videoSeconds - setStartedAtRef.current);
    const results = isHold ? getHoldSetResults() : getSetResults(elapsed);
    const measured = results.at(-1);
    if (measured && (isHold ? measured.totalSeconds > 0 : measured.totalReps > 0)) {
      scanSetsRef.current.push({
        ...measured,
        setNumber: scanSetsRef.current.length + 1,
        // Reps tracker normally uses wall time; upload processing uses media time.
        ...(!isHold ? { totalSeconds: Math.round(elapsed), cleanSeconds: Math.round(elapsed) } : {}),
      });
    }
    if (startNext) {
      const history = scanSetsRef.current;
      const nextNumber = history.length + 1;
      if (isHold) {
        restoreHold(history, nextNumber, undefined, getHoldIssueSnapshot());
      } else {
        restoreReps(history, targetReps, nextNumber, undefined, getRepsIssueSnapshot());
      }
      setStartedAtRef.current = videoSeconds;
    }
  }, [isHold, getHoldSetResults, getSetResults, restoreHold, restoreReps,
    getHoldIssueSnapshot, getRepsIssueSnapshot, targetReps]);

  // Flush tracker state before checking this frame's target. An effect can lag
  // behind the scan loop and accidentally assign the next rep to the old set.
  const handleFrame = useCallback(
    (landmarks, worldLandmarks, timestamp) => {
      const videoSeconds = videoRef.current?.currentTime || 0;
      flushSync(() => {
        if (isHold) onHoldFrame(landmarks, timestamp, worldLandmarks);
        else onRepsFrame(landmarks, worldLandmarks);
      });
      const current = trackerStateRef.current;
      const angle = isHold ? current?.bodyAngle : current?.angle;
      if (Number.isFinite(angle)) {
        lastMeasurementRef.current = {
          angle,
          primaryJoint: isHold ? "HIP" : current.primaryJoint || null,
        };
      }
      const reached = isHold
        ? current?.setComplete || current?.overTime
        : current?.setReps >= targetReps;
      if (reached) {
        flushSync(() => commitScanSet(videoSeconds));
        // Seed the new hold with the boundary timestamp so no interval is lost.
        if (isHold) flushSync(() => onHoldFrame(landmarks, timestamp, worldLandmarks));
      }
    },
    [isHold, onHoldFrame, onRepsFrame, targetSeconds, targetReps, commitScanSet],
  );

  const { status: modelStatus, error: modelError, progress, framesScanned, scan, cancel } =
    useVideoPoseScan({ videoRef, onFrame: handleFrame });

  // Release the selected local video when replaced or unmounted.
  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  /** Chọn file video hợp lệ. */
  const acceptFile = useCallback(
    (picked) => {
      if (!picked) return;
      if (!ACCEPTED_EXT.test(picked.name)) {
        toast.error(t("member.videoScanPage.unsupportedFormat"));
        return;
      }
      if (picked.size > MAX_BYTES) {
        toast.error(t("member.videoScanPage.tooLarge"));
        return;
      }
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (modelStatus === "done" || modelStatus === "error") cancel();
      setFile(picked);
      setObjectUrl(URL.createObjectURL(picked));
      setDuration(0);
      setPhase("pick");
    },
    [objectUrl, t, modelStatus, cancel],
  );

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();
      setDragOver(false);
      const picked = event.dataTransfer.files?.[0];
      if (picked) acceptFile(picked);
    },
    [acceptFile],
  );

  useEffect(() => {
    if (initialFile) acceptFile(initialFile);
    // A fresh scanner is mounted for each selected upload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (!embedded || !file || !objectUrl || !referenceLoaded || modelStatus !== "ready") return;
    if ((!isHold && !canTrackReps) || autoStartedRef.current) return;
    autoStartedRef.current = true;
    startScan();
  });

  useEffect(() => {
    onBusyChange?.(phase === "scanning" || phase === "saving");
    return () => onBusyChange?.(false);
  }, [phase, onBusyChange]);

  /** Bắt đầu quét video. */
  const startScan = useCallback(async () => {
    if (!file || phase === "scanning" || phase === "saving") return;
    finishStartedRef.current = false;
    scanSetsRef.current = [];
    setStartedAtRef.current = 0;
    finalizedScanRef.current = null;
    lastMeasurementRef.current = { angle: null, primaryJoint: null };
    if (modelStatus === "done" || modelStatus === "error") cancel();
    resetReps(targetReps);
    resetHold(targetSeconds);
    demoSession?.reset();
    setPhase("scanning");
    // Chờ video nạp xong rồi mới seek từng frame.
    const video = await waitForVideo(videoRef.current);
    if (!aliveRef.current) return;
    if (!video) {
      setPhase("scan-error");
      toast.error(t("member.videoScanPage.unreadableVideo", { defaultValue: vi ? "Không đọc được video. Hãy thử file MP4 khác." : "Unable to read video; try another MP4." }));
      return;
    }
    const value = video.duration;
    setDuration(Number.isFinite(value) ? value : 0);
    await scan();
  }, [file, phase, modelStatus, cancel, scan, resetReps, resetHold, targetReps, targetSeconds, demoSession, t, vi]);

  /**
   * Sau khi quét xong: lưu kết quả lên server, tích lũy vào buổi tập rồi
   * đưa member tới màn kết quả.
   */
  const finishScan = useCallback(async () => {
    if (finishStartedRef.current) return;
    finishStartedRef.current = true;
    setSaveError(false);
    setPhase("saving");
    // Finalize once before network I/O: retrying a failed save must reuse the
    // same scores, because getSetResults consumes the demo scoring buffers.
    if (!finalizedScanRef.current) {
      commitScanSet(duration, false);
      const issueStats = isHold ? getHoldIssueStats() : getIssueStats();
      const formIssues = Array.from(new Set([
        ...(isHold ? getHoldFormIssues() : getFormIssues()),
        ...issueStats.map((stat) => stat.joint).filter(Boolean),
      ]));
      finalizedScanRef.current = {
        setResults: [...scanSetsRef.current], issueStats, formIssues,
        ...lastMeasurementRef.current,
      };
    }
    const { setResults: validSets, issueStats, formIssues, angle, primaryJoint } = finalizedScanRef.current;
    // Weight by measured work so a short partial set cannot outweigh a full set.
    const scoredSets = validSets.filter((set) => Number.isFinite(set.formScore));
    const scoreWeight = (set) => isHold ? set.totalSeconds : set.totalReps;
    const scoredCount = scoredSets.reduce((sum, set) => sum + scoreWeight(set), 0);
    const formScore = scoredCount > 0
      ? Math.round(scoredSets.reduce((sum, set) => sum + set.formScore * scoreWeight(set), 0) / scoredCount)
      : null;

    const valid = validSets.reduce(
      (sum, set) => sum + (isHold ? set.cleanSeconds || 0 : set.cleanReps || 0),
      0,
    );
    const total = validSets.reduce(
      (sum, set) => sum + (isHold ? set.totalSeconds || 0 : set.totalReps || 0),
      0,
    );
    const invalid = Math.max(0, total - valid);
    const computedAccuracy = total > 0 ? Math.round((valid / total) * 100) : 0;

    // Gửi lên server để lưu session và mở khóa progression rules.
    let serverAccuracy = null;
    if (validSets.length > 0 && exerciseCode) {
      try {
        const response = await trackingApi.submitExerciseResult({
          exerciseCode,
          sets: validSets,
          // V83: phân biệt buổi tập theo kế hoạch ngày với buổi tập trong thư viện.
          source: readWorkoutOrigin() === "/plan" ? "DAILY_PLAN" : "LIBRARY",
        });
        serverAccuracy = response?.cleanRate != null ? Number(response.cleanRate) : null;
      } catch (err) {
        console.error("Failed to submit scanned result:", err);
        toast.error(t("member.videoScanPage.saveFailed"));
        finishStartedRef.current = false;
        if (aliveRef.current) { setSaveError(true); setPhase("save-error"); }
        return;
      }
    }
    if (!aliveRef.current) return;

    const finalAccuracy = serverAccuracy ?? computedAccuracy;

    // Tích lũy vào buổi tập để màn kết quả cuối tổng hợp.
    addWorkoutResult({
      exerciseCode,
      exerciseName,
      isHold,
      accuracy: finalAccuracy,
      formScore,
      setResults: validSets,
      validCount: valid,
      invalidCount: invalid,
      totalCount: total,
      formIssues,
      issueStats,
      source: "video",
      exercise: state?.exercise,
      category: isHold ? "HOLD" : "REPS",
      sets, reps: targetReps, durationSeconds: targetSeconds,
      restSeconds: state?.restSeconds,
    });

    setPhase("done");

    const videoReview = {
      ...state,
      exerciseCode, exerciseName, category: isHold ? "HOLD" : "REPS",
      sets, reps: targetReps, durationSeconds: targetSeconds,
      nextExercises, valid, invalid, totalCount: total,
      accuracy: finalAccuracy, formScore, setResults: validSets, angle, primaryJoint,
      formIssues, issueStats, videoDuration: duration,
    };
    try { sessionStorage.setItem("calishealth.workout.videoReview", JSON.stringify(videoReview)); } catch { /* Route state still carries this review. */ }
    navigate("/session/rest", { state: { videoReview } });
  }, [
    isHold,
    exerciseCode,
    exerciseName,
    duration,
    targetReps,
    targetSeconds,
    commitScanSet,
    sets,
    getHoldFormIssues,
    getFormIssues,
    getHoldIssueStats,
    getIssueStats,
    nextExercises,
    navigate,
    state,
    t,
  ]);

  // Khi quét xong -> tự lưu kết quả rồi mở màn kết quả.
  useEffect(() => {
    if (phase === "scanning" && modelStatus === "done") {
      finishScan();
    }
  }, [phase, modelStatus, finishScan]);

  useEffect(() => {
    if (modelStatus === "error" && phase === "scanning") setPhase("scan-error");
  }, [modelStatus, phase]);

  const isScanning = phase === "scanning" || phase === "saving";
  const scanProgress = progress;

  return (
    <div className="vs-page">
      {!embedded && <SessionTopbar onBack={() => navigate(-1)} />}

      <main className="vs-body">
        <header className="vs-head">
          <h1 className="vs-title">{t("member.videoScanPage.title", { name: exerciseName })}</h1>
          <p className="vs-subtitle">
            {t("member.videoScanPage.subtitle")}
          </p>
        </header>

        <div className="vs-grid">
          {/* ---------------------------------------------- cột trái: video */}
          <section className="vs-card vs-video-card">
            {objectUrl ? (
              <video
                ref={videoRef}
                src={objectUrl}
                playsInline
                muted
                className="vs-video"
                controls={!isScanning}
                onLoadedMetadata={(event) => {
                  const value = event.currentTarget.duration;
                  setDuration(Number.isFinite(value) ? value : 0);
                }}
              />
            ) : (
              <div
                className={`vs-dropzone${dragOver ? " is-over" : ""}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
              >
                <svg viewBox="0 0 40 28" aria-hidden="true" className="vs-dropzone-icon">
                  <path d="M10 22a7 7 0 0 1-.5-13.98A10 10 0 0 1 29 7a8 8 0 0 1 1 15" />
                  <path d="M20 26V14M15 18l5-5 5 5" />
                </svg>
                <p className="vs-dropzone-title">{t("member.videoScanPage.dropTitle")}</p>
                <p className="vs-dropzone-hint">{t("member.videoScanPage.dropHint")}</p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
              hidden
              onChange={(event) => {
                const picked = event.target.files?.[0];
                if (picked) acceptFile(picked);
                event.target.value = "";
              }}
            />

            <div className="vs-actions">
              <button
                type="button"
                className="vs-btn vs-btn--ghost"
                disabled={isScanning}
                onClick={() => fileInputRef.current?.click()}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z" />
                </svg>
                {file
                  ? t("member.videoScanPage.chooseAnother")
                  : t("member.videoScanPage.browseFile")}
              </button>

              {phase !== "done" && (
                <button
                  type="button"
                  className="vs-btn vs-btn--primary"
                  disabled={
                    !file
                    || !referenceLoaded
                    || phase === "save-error"
                    || isScanning
                    || modelStatus === "loading"
                    || (!isHold && !canTrackReps)
                  }
                  onClick={startScan}
                >
                  {isScanning
                    ? phase === "saving"
                      ? t("member.uploadVideo.savingResult", { defaultValue: vi ? "Đang lưu kết quả…" : "Saving results…" })
                      : t("member.videoScanPage.scanning", { count: scanProgress })
                    : modelStatus === "loading"
                      ? t("member.videoScanPage.loadingModel")
                      : t("member.videoScanPage.startScanning")}
                </button>
              )}
            </div>

            {/*
              Bài REPS chưa có video demo -> KHÔNG quét được (không có gốc để
              suy ra khớp chính + biên độ ROM).
            */}
            {!isHold && !canTrackReps && (
              <p className="vs-progress-text">
                {t("member.tracking.demoRequiredTitle")}
              </p>
            )}

            {isScanning && (
              <div className="vs-progress">
                <div className="vs-progress-track" role="progressbar" aria-label={t("member.videoScanPage.startScanning")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={scanProgress}>
                  <span className="vs-progress-fill" style={{ width: `${scanProgress}%` }} />
                </div>
                <p className="vs-progress-text">
                  {modelStatus === "loading"
                    ? t("member.videoScanPage.loadingModelProgress")
                    : t("member.videoScanPage.scanningFrame", {
                        frame: framesScanned,
                        count: scanProgress,
                      })}
                </p>
              </div>
            )}

            {phase === "done" && (
              <div className="vs-progress" role="status">
                <p className="vs-progress-text">
                  {nextExercises.length > 0
                    ? t("member.videoScanPage.scanCompleteNext", {
                        name: nextExercises[0].exerciseName,
                      })
                    : t("member.videoScanPage.scanCompleteResult")}
                </p>
              </div>
            )}

            {saveError && (
              <button type="button" className="vs-btn vs-btn--primary" onClick={finishScan}>
                {t("member.plan.tryAgain")}
              </button>
            )}
            {modelStatus === "error" && (
              <p className="vs-error" role="alert">
                {modelError}
              </p>
            )}
          </section>

          {/* ------------------------------------------- cột phải: hướng dẫn */}
          <aside className="vs-side">
            <section className="vs-card vs-tip-card">
              <p className="vs-tip-title">{t("member.videoScanPage.howScanWorks")}</p>
              <ul className="vs-tip-list">
                <li>{t("member.videoScanPage.tipFilmSide")}</li>
                <li>{t("member.videoScanPage.tipKeepStill")}</li>
                <li>{t("member.videoScanPage.tipGradeReps")}</li>
                <li>{t("member.videoScanPage.tipSeeResult")}</li>
              </ul>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}

/**
 * Chờ video nạp xong metadata để seek được.
 * @param {HTMLVideoElement | null} video
 * @returns {Promise<HTMLVideoElement | null>}
 */
function waitForVideo(video) {
  if (!video) return Promise.resolve(null);
  if (video.readyState >= 1) return Promise.resolve(video);
  if (video.error) return Promise.resolve(null);
  return new Promise((resolve) => {
    const finish = (result) => {
      clearTimeout(timeout);
      video.removeEventListener("loadedmetadata", done);
      video.removeEventListener("error", failed);
      resolve(result);
    };
    const done = () => finish(video);
    const failed = () => finish(null);
    const timeout = setTimeout(failed, 15000);
    video.addEventListener("loadedmetadata", done, { once: true });
    video.addEventListener("error", failed, { once: true });
  });
}
