/**
 * Trang chay trong headless Chrome: quet video demo bang MediaPipe.
 *
 * QUY TRINH (mot lan goi `window.analyzeVideo(url)`):
 *   1) Nap model PoseLandmarker (WASM + file .task) qua FilesetResolver.
 *   2) Nap video vao <video> voi `crossorigin="anonymous"` -> WebGL doc duoc
 *      frame (khong bi "tainted" -> khong SecurityError).
 *   3) Duyet tung moc thoi gian (12 fps), goi `detectForVideo` de lay
 *      `worldLandmarks` (toa do 3D thuc).
 *   4) Giao ket qua cho `analyzeDemoFrames` — CUNG MOT HAM voi client dung
 *      de quet thu cong -> ket qua khop 100% voi thao tac cua Content Manager.
 *
 * Ket qua tra ve cho Puppeteer qua `window.__analysisResult`.
 */

import { analyzeDemoFrames } from "/client/utils/demoAnalysis.js";

const MODEL_URL = "/models/pose_landmarker_heavy.task";
const WASM_PATH = "/wasm";

/** 12 fps — cung tan so voi client (useVideoPoseScan). */
const SAMPLE_FPS = 12;
const SAMPLE_STEP = 1 / SAMPLE_FPS;

/**
 * Timestamp phai tang don dieu tren cung mot instance (che do VIDEO cua
 * MediaPipe). Moi video dung landmarker rieng nen moc bat dau lai tu 0.
 */
let lastTimestamp = 0;

/**
 * Tao MOT landmarker moi cho moi video.
 *
 * <p>Ly do: `detectForVideo` cua MediaPipe yeu cau timestamp TANG DON DIEU tren
 * cung mot instance va giu state tracking noi bo. Khi mot instance xu ly nhieu
 * video lien tiep, trang thai tracking cua video truoc lan se anh huong video
 * sau -> `NO_PERSON_DETECTED`.
 *
 * <p>Chi nap model mot lan moi (`fileset`), phan tao landmarker rat nhanh
 * (~600ms) nen kiem duoc.
 *
 * @returns {Promise<object>}
 */
async function createLandmarker() {
  const { FilesetResolver, PoseLandmarker } = await import("/mediapipe/vision_bundle.mjs");
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
  const options = {
    // CPU: may CI/bao tri khong co GPU that -> `delegate: "GPU"` chay qua
    // software rendering (SwiftShader) va cham HON CPU ~11 lan
    // (1854ms vs 168ms moi frame tren i7-1260P).
    baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
    runningMode: "VIDEO",
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  };
  try {
    return await PoseLandmarker.createFromOptions(fileset, options);
  } catch (cpuError) {
    console.warn("CPU delegate failed, falling back to GPU", cpuError);
    return await PoseLandmarker.createFromOptions(fileset, {
      ...options,
      baseOptions: { ...options.baseOptions, delegate: "GPU" },
    });
  }
}

/**
 * Seek video toi `time` va cho trinh duyet ve frame moi.
 *
 * KHONG dung `requestVideoFrameCallback`: headless Chrome khong render frame
 * (khong co display/compositor) nen callback khong bao gio chay -> treo 800ms
 * moi frame (30s video = 4 phút). Thay bang `seeked` + `readyState >= 2`:
 * seek tren file MP4 remote rat nhanh (~5-7ms).
 *
 * @param {HTMLVideoElement} video
 * @param {number} time
 * @returns {Promise<void>}
 */
function seekTo(video, time) {
  return new Promise((resolve) => {
    const target = Math.min(time, Math.max(0, (video.duration || 0) - 0.05));
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener("seeked", onSeeked);
      resolve();
    };
    const onSeeked = () => {
      if (video.readyState >= 2) {
        finish();
        return;
      }
      // Browser chua san sang frame -> cho them mot vong render.
      requestAnimationFrame(() => finish());
    };
    video.addEventListener("seeked", onSeeked, { once: true });
    try {
      video.currentTime = target;
    } catch {
      finish();
      return;
    }
    // Chot: neu `seeked` khong chay (video hong) -> van phai tiep tuc.
    setTimeout(finish, 500);
  });
}

/**
 * Nap video vao DOM va cho no san sang de seek.
 *
 * @param {string} url
 * @returns {Promise<HTMLVideoElement>}
 */
function loadVideo(url) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    // `crossorigin` phai duoc gan TRUOC `src` — trinh duyet chi chap nhan
    // CORS khi attribute co san luc bat dau tai.
    video.crossOrigin = "anonymous";
    video.addEventListener("loadedmetadata", () => resolve(video), { once: true });
    video.addEventListener("error", () => reject(new Error("VIDEO_LOAD_FAILED")), { once: true });
    video.src = url;
    video.load();
  });
}

/**
 * Quet mot video demo va tra ve ket qua phan tich.
 *
 * @param {string} url
 * @returns {Promise<object>}
 */
window.analyzeVideo = async function analyzeVideo(url) {
  // Landmarker rieng cho moi video: `detectForVideo` giu state tracking noi bo
  // va yeu cau timestamp tang don dieu. Dung chung mot instance cho nhieu video
  // lien tiep se lam video sau khong detect duoc nguoi (`NO_PERSON_DETECTED`).
  const landmarker = await createLandmarker();
  const video = await loadVideo(url);
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  if (duration <= 0) {
    landmarker.close();
    video.remove();
    throw new Error("VIDEO_NO_DURATION");
  }

  const frames = [];
  let detected = 0;
  let corsError = null;

  // Timestamp bat dau lai tu 0 cho moi video (landmarker moi nen hoan toan
  // doc lap) va luon tang don dieu trong video.
  let videoTimestamp = 0;

  for (let time = 0; time <= duration; time += SAMPLE_STEP) {
    await seekTo(video, time);
    const timestamp = Math.max(videoTimestamp + 1, Math.round(time * 1000));
    try {
      const result = landmarker.detectForVideo(video, timestamp);
      videoTimestamp = timestamp;
      lastTimestamp = timestamp;
      const landmarks = result?.landmarks?.[0] || [];
      const worldLandmarks = result?.worldLandmarks?.[0] || [];
      if (landmarks.length) detected += 1;
      frames.push({ t: timestamp, worldLandmarks });
    } catch (err) {
      if (!corsError && /SecurityError|cross-origin|tainted/i.test(String(err?.name || err?.message || ""))) {
        corsError = err;
        break;
      }
      console.warn("detect failed", err);
    }
    // Cho trinh duyet tho khi quet frame ke tiep (ke toan de khong treo).
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  landmarker.close();
  video.remove();

  if (corsError) {
    throw new Error("CORS_BLOCKED");
  }
  if (!detected) {
    throw new Error("NO_PERSON_DETECTED");
  }

  const analysis = analyzeDemoFrames(frames);
  return {
    ok: true,
    durationMs: Math.round(duration * 1000),
    framesScanned: frames.length,
    detectedFrames: detected,
    reps: analysis.reps,
    frames: analysis.frames,
    demoScore: analysis.demoScore,
    primaryJoint: analysis.primaryJoint,
  };
};

/** Bao worker da san sang. */
window.__workerReady = true;
