/**
 * Kiem thu hoi quy cho cac fix cua GĐ3 (mman tong hop ket qua: 0% chinh xac,
 * 0 lan dat chuan).
 *
 * Chay: node scripts/verify-gd3-regression.mjs
 *
 * BA NGUON GOC DA DUOC SU LAI:
 *   1) Video demo bat dau o tu the DINH -> diem dau/cuoi la dinh that.
 *      `findRepMaxima` bo qua diem dau/cuoi -> mat chu ky dau cua demo ->
 *      demo tach rep o moc DAY ROM (lech nua chu ky so voi tracker).
 *   2) `prominence` cua diem dau/cuoi tinh hai chieu -> bang 0 -> dinh bi lo.
 *   3) Nguoi tap nhanh/cham hon demo: DTW subsequence phai "phu" het frame
 *      demo -> chi phi cong don -> khoang cach DTW to -> diem rep sup.
 *      Fix: chuan hoa PHA (resample theo chi so) truoc khi so sanh.
 */
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const load = (file) => import(pathToFileURL(path.join(root, file)).href);

let failures = 0;
let passes = 0;

function checkTrue(label, condition, detail = "") {
  if (condition) {
    passes += 1;
    console.log("  PASS  " + label);
    return true;
  }
  failures += 1;
  console.log("  FAIL  " + label + " " + detail);
  return false;
}

const pose3d = await load("src/utils/pose3d.js");
const analysis = await load("src/utils/demoAnalysis.js");
const alignment = await load("src/utils/demoRepAlignment.js");
const matcher = await load("src/utils/referenceMatcher.js");

console.log("\n[1] utils/demoRepAlignment.js — diem dau/cuoi la dinh that");

/**
 * Tao 1 chuoi goc don so (hump) — dung de kiem thu `findRepMaxima`.
 *
 * @param {number} length
 * @param {boolean} startAtPeak - true -> chuoi BAT DAU o dinh
 * @returns {number[]}
 */
function hump(length, startAtPeak) {
  const values = [];
  for (let i = 0; i < length; i += 1) {
    const phase = (i / (length - 1)) * Math.PI;
    // `cos` bat dau o gia tri MAX (dinh) va ket thuc o MIN (day).
    values.push(startAtPeak ? Math.cos(phase) : -Math.cos(phase));
  }
  return values;
}

const peaksTopStart = alignment.findRepMaxima(hump(12, true));
checkTrue("findRepMaxima: video bat dau o DINH -> dinh dau duoc giu",
  peaksTopStart.includes(0),
  `peaks=${JSON.stringify(peaksTopStart)}`);

const peaksBottomStart = alignment.findRepMaxima(hump(12, false));
checkTrue("findRepMaxima: video bat dau o DAY -> dinh dau khong phai dinh",
  !peaksBottomStart.includes(0),
  `peaks=${JSON.stringify(peaksBottomStart)}`);

const peaksTwoCycles = alignment.findRepMaxima(
  [...hump(12, true), ...hump(12, false).slice(1)],
);
checkTrue("findRepMaxima: 2 chu ky -> it nhat 2 dinh",
  peaksTwoCycles.length >= 2,
  `peaks=${JSON.stringify(peaksTwoCycles)}`);

console.log("\n[2] Tach chu ky demo theo DINH khop voi tracker");

/**
 * Tao frame worldLandmarks mo phong nguoi dung.
 *
 * @param {object} options
 * @returns {Array}
 */
function makeBody({ scale = 1, kneeBend = 0 } = {}) {
  const lm = new Array(33).fill(null).map(() => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  const set = (i, x, y, z) => {
    lm[i] = { x: x * scale, y: y * scale, z: (z || 0) * scale, visibility: 1 };
  };
  set(pose3d.POSE_INDEX.LEFT_SHOULDER, -0.1, -0.3, 0);
  set(pose3d.POSE_INDEX.RIGHT_SHOULDER, 0.1, -0.3, 0);
  set(pose3d.POSE_INDEX.LEFT_HIP, -0.1, 0, 0);
  set(pose3d.POSE_INDEX.RIGHT_HIP, 0.1, 0, 0);
  set(pose3d.POSE_INDEX.LEFT_KNEE, -0.1, 0.4, kneeBend);
  set(pose3d.POSE_INDEX.RIGHT_KNEE, 0.1, 0.4, kneeBend);
  set(pose3d.POSE_INDEX.LEFT_ANKLE, -0.1, 0.8, 0);
  set(pose3d.POSE_INDEX.RIGHT_ANKLE, 0.1, 0.8, 0);
  set(pose3d.POSE_INDEX.LEFT_ELBOW, -0.2, -0.1, 0);
  set(pose3d.POSE_INDEX.RIGHT_ELBOW, 0.2, -0.1, 0);
  set(pose3d.POSE_INDEX.LEFT_WRIST, -0.2, 0.1, 0);
  set(pose3d.POSE_INDEX.RIGHT_WRIST, 0.2, 0.1, 0);
  return lm;
}

// Video demo 1 rep, bat dau o tu the DUNG (dinh).
const demoVideo = [];
for (let f = 0; f < 12; f += 1) {
  const phase = (f / 11) * Math.PI;
  demoVideo.push({
    t: f * (1000 / 12),
    worldLandmarks: makeBody({ kneeBend: Math.sin(phase) * 0.35 }),
  });
}
const analyzed = analysis.analyzeDemoFrames(demoVideo);
checkTrue("analyzeDemoFrames: tach duoc 1 rep", analyzed.reps.length > 0,
  `reps=${analyzed.reps.length}`);

const cycles = alignment.splitDemoFramesByPeaks(analyzed.frames, analyzed.primaryJoint);
checkTrue("splitDemoFramesByPeaks: tach duoc 1 chu ky dinh -> dinh",
  cycles.length === 1,
  `cycles=${cycles.length}`);
checkTrue("splitDemoFramesByPeaks: chu ky giu toan bo frame demo",
  cycles.length === 1 && cycles[0].length === analyzed.frames.length,
  `cycle=${cycles[0]?.length} total=${analyzed.frames.length}`);

console.log("\n[3] utils/referenceMatcher.js — chuan hoa PHA");

const demoFrames = matcher.groupFramesByRepIndex(analyzed.frames)[0].frames;

function userFrames(count) {
  const frames = [];
  for (let f = 0; f < count; f += 1) {
    const phase = (f / (count - 1)) * Math.PI;
    const { points } = pose3d.normalizeFrame(makeBody({ kneeBend: Math.sin(phase) * 0.35 }));
    frames.push({ points, t: f * (1000 / 12) });
  }
  return frames;
}

// Nguoi tap nhanh (6 frame) va cham (24 frame) deu phai ra khoang cach nho.
const fast = matcher.compareTrajectories(userFrames(6), demoFrames, {
  subsequence: true,
  normalizePhase: true,
});
checkTrue("compareTrajectories: nguoi tap nhanh -> khoang cach nho",
  fast.distance < 0.1,
  `distance=${fast.distance}`);

const slow = matcher.compareTrajectories(userFrames(24), demoFrames, {
  subsequence: true,
  normalizePhase: true,
});
checkTrue("compareTrajectories: nguoi tap cham -> khoang cach nho",
  slow.distance < 0.1,
  `distance=${slow.distance}`);

const same = matcher.compareTrajectories(userFrames(12), demoFrames, {
  subsequence: true,
  normalizePhase: true,
});
checkTrue("compareTrajectories: nguoi tap giong het -> khoang cach ~ 0",
  same.distance < 0.01,
  `distance=${same.distance}`);

// Nguoi tap SAI HINH DANG -> khoang cach phai lon (khac bi "chua phat hien loi").
const wrongFrames = userFrames(12).map((frame) => ({
  ...frame,
  points: frame.points.map((point, index) => (
    index === pose3d.POSE_INDEX.LEFT_ELBOW || index === pose3d.POSE_INDEX.RIGHT_ELBOW
      ? { ...point, x: point.x + 0.3, z: point.z + 0.3 }
      : point
  )),
}));
const wrong = matcher.compareTrajectories(wrongFrames, demoFrames, {
  subsequence: true,
  normalizePhase: true,
});
checkTrue("compareTrajectories: sai hinh dang -> khoang cach lon",
  wrong.distance > same.distance * 10,
  `wrong=${wrong.distance} same=${same.distance}`);

// Resample theo chi so -> do dai luon bang nhau.
const resampled = matcher.resampleFramesByPhase(demoFrames, 32);
checkTrue("resampleFramesByPhase: do dai chuan hoa = so mau yeu cau",
  resampled.length === 32,
  `length=${resampled.length}`);

const pairs = matcher.alignFramesByPhase(userFrames(6), demoFrames, 32);
checkTrue("alignFramesByPhase: cap da can chinh co cung do dai",
  pairs.length === 32,
  `pairs=${pairs.length}`);

console.log("\n============================================================");
console.log(`Ket qua: ${passes} PASS, ${failures} FAIL`);
console.log("============================================================");
if (failures > 0) process.exit(1);
