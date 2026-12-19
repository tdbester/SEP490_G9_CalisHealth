/**
 * Quét video bằng MediaPipe Pose để chấm điểm bài tập.
 *
 * Luồng: member chọn file video -> hook nạp model -> duyệt từng frame của
 * video (seek theo lưới thời gian) -> trả landmark cho tracker đếm.
 *
 * Vì quét bằng cách nhảy frame (seek) thay vì phát realtime, tốc độ nhanh
 * hơn thời gian thực: video 30 giây thường xong trong vài giây.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import i18n from "../i18n";
import { isCrossOriginError } from "../utils/scannableVideo";

/** Model heavy để đạt độ ổn định trên laptop tầm trung. */
const MODEL_URL = "/models/pose_landmarker_heavy.task";
const WASM_PATH = "/wasm";

/**
 * Số frame lấy mẫu mỗi giây video.
 *
 * 12 fps đủ chính xác cho đếm rep (mỗi rep kéo dài >= 1s) và giữ được trạng
 * thái "đáy" của rep (cần giữ đủ sâu nhiều frame mới tính rep sạch), đồng thời
 * không quá nặng cho CPU khi seek từng frame.
 */
const SAMPLE_FPS = 12;

/** Bước nhảy giữa các frame lấy mẫu (giây). */
const SAMPLE_STEP = 1 / SAMPLE_FPS;

/**
 * Tốc độ phát khi quét video.
 *
 * Quét bằng cách PHÁT video nhanh (mỗi frame chỉ decode 1 lần) thay vì seek
 * từng mốc thời gian (mỗi lần seek phải decode lại từ keyframe gần nhất).
 * 3x thường nhanh hơn nhiều lần seek mà vẫn đủ mẫu; tốc độ tự giảm khi máy
 * không theo kịp (xem `MIN_SAMPLES_PER_SECOND`).
 */
const SCAN_PLAYBACK_RATE = 3;

/** Số mẫu tối thiểu mỗi giây video để giữ đủ trạng thái đáy của rep. */
const MIN_SAMPLES_PER_SECOND = 8;

/**
 * @param {object} options
 * @param {React.RefObject<HTMLVideoElement>} options.videoRef - video đang phát file đã chọn
 * @param {(landmarks: Array, worldLandmarks: Array, timestamp: number) => void} options.onFrame
 */
export default function useVideoPoseScan({ videoRef, onFrame }) {
  const [status, setStatus] = useState("idle"); // idle | loading | ready | scanning | error | done
  const [error, setError] = useState("");
  /** 0-100 — tiến độ quét. */
  const [progress, setProgress] = useState(0);
  /** Số frame đã xử lý. */
  const [framesScanned, setFramesScanned] = useState(0);

  const landmarkerRef = useRef(null);
  /** Promise nạp model — dùng để chờ model sẵn sàng trước khi quét. */
  const loadPromiseRef = useRef(null);
  const onFrameRef = useRef(onFrame);
  const cancelRef = useRef(false);
  /** Mã lượt quét hiện tại: lượt cũ dừng khi có lượt mới hoặc bị huỷ. */
  const runIdRef = useRef(0);
  /**
   * Timestamp của lần detect cuối — MediaPipe chế độ VIDEO yêu cầu timestamp
   * tăng đơn điệu trên cùng một instance, kể cả khi member quét lại video khác.
   */
  const lastTimestampRef = useRef(0);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  // Nạp model một lần.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (landmarkerRef.current) {
        setStatus("ready");
        return;
      }
      setStatus("loading");
      try {
        const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
        const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
        if (cancelled) return;
        const landmarker = await PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        if (cancelled) {
          landmarker.close();
          return;
        }
        landmarkerRef.current = landmarker;
        setStatus("ready");
      } catch (err) {
        console.error("Failed to load pose model:", err);
        if (!cancelled) {
          setError(
            err?.message
              || i18n.t("member:videoScan.poseModelLoadFailed"),
          );
          setStatus("error");
        }
      }
    }

    loadPromiseRef.current = load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Giải phóng khi component unmount.
  useEffect(() => {
    return () => {
      cancelRef.current = true;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, []);

  /**
   * Quét video từ đầu đến cuối.
   *
   * Duyệt theo lưới thời gian: seek tới từng mốc rồi chờ frame được vẽ
   * xong trước khi detect — tránh đọc frame cũ.
   */
  const scan = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;

    // Mỗi lần quét một mã lượt: huỷ trong lúc chờ model nạp vẫn có hiệu lực,
    // vì lượt cũ không được phép đặt lại cờ huỷ của lượt mới.
    const runId = runIdRef.current + 1;
    runIdRef.current = runId;

    // Chờ model nạp xong (nếu đang nạp) rồi mới quét.
    if (loadPromiseRef.current) {
      await loadPromiseRef.current;
    }
    if (runIdRef.current !== runId) return;
    const landmarker = landmarkerRef.current;
    if (!landmarker) {
      setError("The AI pose model isn't ready yet. Please retry.");
      setStatus("error");
      return;
    }

    cancelRef.current = false;
    setStatus("scanning");
    setProgress(0);
    setFramesScanned(0);

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    if (duration <= 0) {
      setError(i18n.t("member:videoScan.noReadableDuration"));
      setStatus("error");
      return;
    }

    let scanned = 0;
    /** So frame doc duoc co nguoi (khong phai so frame da quet). */
    let detected = 0;
    /** Loi WebGL do video cross-origin -> MediaPipe khong doc duoc frame nao. */
    let corsError = null;

    // Preserve video-time spacing when the same model scans another file.
    const scanTimestampBase = lastTimestampRef.current + 1;

    /** Cham 1 frame tai thoi diem video `time` (giay). */
    const detectAt = (time) => {
      // Timestamp phải tăng đơn điệu cho chế độ VIDEO của MediaPipe.
      const timestamp = scanTimestampBase + Math.round(time * 1000);
      try {
        const result = landmarker.detectForVideo(video, timestamp);
        lastTimestampRef.current = timestamp;
        const landmarks = result?.landmarks?.[0] || [];
        // Toa do 3D thuc (met) cho so sanh quy dao demo-based scoring.
        const worldLandmarks = result?.worldLandmarks?.[0] || [];
        if (landmarks.length) detected += 1;
        scanned += 1;
        onFrameRef.current(landmarks, worldLandmarks, timestamp);
      } catch (err) {
        // `SecurityError` khi video den tu origin khac ma khong bat `crossorigin`:
        // WebGL khong upload duoc texture -> khong frame nao nhan dien duoc.
        if (!corsError && isCrossOriginError(err)) {
          corsError = err;
          console.error("Pose detection blocked by cross-origin video (CORS). "
            + "Set crossorigin=\"anonymous\" on the <video> element.", err);
        } else {
          console.error("Pose detection failed while scanning video:", err);
        }
      }
    };

    /** Cap nhat tien do (khong cap nhat moi frame de do ton them). */
    let lastReportAt = 0;
    const report = (time) => {
      const now = performance.now();
      if (now - lastReportAt < 100 && time < duration) return;
      lastReportAt = now;
      setFramesScanned(scanned);
      setProgress(Math.min(100, Math.round((time / duration) * 100)));
    };

    /**
     * Quet bang cach PHAT video (nhanh hơn seek từng frame rất nhiều vì chỉ
     * decode mỗi frame 1 lần) và lấy mẫu theo lưới thời gian SAMPLE_STEP.
     * Tốc độ phát tự giảm nếu máy không theo kịp để giữ đủ số mẫu/giây.
     *
     * @returns {Promise<boolean>} false khi trình duyệt không phát được video
     *          -> rơi về vòng seek cũ.
     */
    const scanByPlayback = async () => {
      if (typeof video.requestVideoFrameCallback !== "function") return false;
      const prevMuted = video.muted;
      const prevRate = video.playbackRate;
      video.muted = true;
      let rate = SCAN_PLAYBACK_RATE;
      try { video.playbackRate = rate; } catch { /* giữ tốc độ mặc định */ }
      await seekTo(video, 0);
      if (cancelRef.current || runIdRef.current !== runId) return true;

      let lastSample = -Infinity;
      let windowStart = 0;
      let windowSamples = 0;

      const playbackDone = new Promise((resolve) => {
        const onVideoFrame = (_now, metadata) => {
          if (cancelRef.current || runIdRef.current !== runId || video.ended) {
            resolve();
            return;
          }
          const time = Number.isFinite(metadata?.mediaTime) ? metadata.mediaTime : video.currentTime;
          if (time - lastSample >= SAMPLE_STEP - 0.005) {
            lastSample = time;
            detectAt(time);
            windowSamples += 1;
          }
          // Không đủ mẫu/giây video (máy chậm, tốc độ phát quá cao) -> giảm tốc
          // để không mất frame đáy của rep.
          const windowMedia = time - windowStart;
          if (windowMedia >= 1) {
            if (windowSamples / windowMedia < MIN_SAMPLES_PER_SECOND && rate > 1) {
              rate = Math.max(1, rate / 2);
              try { video.playbackRate = rate; } catch { /* bỏ qua */ }
            }
            windowStart = time;
            windowSamples = 0;
          }
          report(time);
          video.requestVideoFrameCallback(onVideoFrame);
        };
        video.requestVideoFrameCallback(onVideoFrame);
      });

      try {
        await video.play();
      } catch {
        try { video.playbackRate = prevRate; video.muted = prevMuted; } catch { /* bỏ qua */ }
        return false;
      }
      await playbackDone;
      try {
        video.pause();
        video.playbackRate = prevRate;
        video.muted = prevMuted;
      } catch { /* bỏ qua */ }
      return true;
    };

    const usedPlayback = await scanByPlayback();
    if (cancelRef.current || runIdRef.current !== runId) return;

    if (!usedPlayback) {
      for (let time = 0; time <= duration; time += SAMPLE_STEP) {
        if (cancelRef.current) return;

        await seekTo(video, time);
        if (cancelRef.current || runIdRef.current !== runId) return;

        detectAt(time);
        report(time);
      }
    }

    // Bị huỷ đúng lúc quét xong -> không báo hoàn tất cho lần quét đã bỏ.
    if (cancelRef.current || runIdRef.current !== runId) return;

    // Video cross-origin chua bat CORS -> nem loi o moi frame.
    if (corsError) {
      setError(i18n.t("member:videoScan.crossOriginBlocked"));
      setStatus("error");
      return;
    }

    // Quet xong nhung khong frame nao co nguoi -> video khong phai bai tap
    // (hoac nguoi khong xuat hien trong khung hinh).
    if (detected === 0) {
      setError(i18n.t("member:videoScan.noPersonDetected"));
      setStatus("error");
      return;
    }

    setProgress(100);
    setStatus("done");
  }, [videoRef]);

  const cancel = useCallback(() => {
    // Tăng mã lượt: lần quét đang chờ model hoặc đang chạy đều dừng.
    runIdRef.current += 1;
    cancelRef.current = true;
    setStatus("idle");
  }, []);

  return { status, error, progress, framesScanned, scan, cancel };
}

/**
 * Seek video tới `time` và chờ frame mới được vẽ.
 * @param {HTMLVideoElement} video
 * @param {number} time
 */
function seekTo(video, time) {
  return new Promise((resolve) => {
    const target = Math.min(time, Math.max(0, (video.duration || 0) - 0.05));
    if (Math.abs(video.currentTime - target) < 0.001 && video.readyState >= 2) {
      resolve();
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener("seeked", onSeeked);
      resolve();
    };
    const onSeeked = () => {
      // Chờ browser vẽ xong frame mới rồi mới detect.
      if (typeof video.requestVideoFrameCallback === "function") {
        video.requestVideoFrameCallback(() => finish());
      } else {
        requestAnimationFrame(() => requestAnimationFrame(finish));
      }
    };

    video.addEventListener("seeked", onSeeked, { once: true });
    try {
      video.currentTime = target;
    } catch {
      finish();
      return;
    }

    // Fallback: nếu 'seeked' không bắn (video ngắn, browser cache) thì vẫn tiến.
    setTimeout(finish, 600);
  });
}

/** Nhường luồng cho browser render (dùng để cập nhật thanh tiến độ). */
function nextTick() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
