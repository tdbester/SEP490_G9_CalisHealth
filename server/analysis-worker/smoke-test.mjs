/**
 * Kiem thu worker: quet thu MOT video co that cua Cloudinary (bai EX_247 Dead
 * Hang) ma KHONG ghi gi vao DB.
 *
 * <p>Muc dich: chung minh vong "Chrome + MediaPipe + analyzeDemoFrames" chay
 * duoc tren may nay (model, wasm, chrome, CORS) TRUOCC khi 7 video demo cua bai
 * PULL bodyweight duoc upload. Neu vong nay hong, upload video cung khong giup
 * gi — chi la uoc cong.
 *
 * <p>Chay: `node smoke-test.mjs`
 */
import { startWorker, analyzeVideoWithRetry } from "./scan-videos.mjs";

const VIDEO_URL = process.env.TEST_VIDEO_URL
  || "https://res.cloudinary.com/u9vojlr2/video/upload/v1795962900/calishealth/exercise-demos/f3dd62a4-6fcb-4dc4-85ec-89fcf7dd0085.mp4";

const worker = await startWorker();
try {
  console.log(`[smoke] quet ${VIDEO_URL}`);
  const started = Date.now();
  const result = await analyzeVideoWithRetry(worker, VIDEO_URL);
  const seconds = Math.round((Date.now() - started) / 1000);
  if (!result.ok) {
    console.error(`[smoke] FAILED sau ${seconds}s: ${result.error}`);
    process.exit(1);
  }
  console.log(`[smoke] OK sau ${seconds}s`);
  console.log(`[smoke] reps=${result.reps?.length ?? 0} frames=${result.frames?.length ?? 0} joint=${result.primaryJoint}`);
  if (!result.reps?.length) {
    console.error("[smoke] KHONG tach duoc rep -> video co the khong co nguoi / nho / sai goc quay");
    process.exit(1);
  }
  console.log("[smoke] ket qua dung: worker san sang quet video that");
} finally {
  await worker.browser.close();
}
