/**
 * Kiem thu pipeline demo-based scoring (giai doan 2-5).
 *
 * Chay: node scripts/verify-demo-scoring.mjs
 *
 * Kiem tra 4 file:
 *   1) utils/pose3d.js           - toan 3D, chuan hoa theo kich thuoc co the.
 *   2) utils/trajectoryFilter.js - loc visibility, lo outlier, lam muot, resample.
 *   3) utils/referenceMatcher.js - DTW (full = 2 hang = band).
 *   4) utils/demoScoring.js      - cong thuc 100 * e^(-lambda * deviation).
 */
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

let failures = 0;
let passes = 0;

function check(label, actual, expected, epsilon = 1e-6) {
  const ok = typeof expected === "number"
    ? Number.isFinite(actual) && Math.abs(actual - expected) <= epsilon
    : JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    passes += 1;
    console.log("  PASS  " + label);
    return true;
  }
  failures += 1;
  console.log("  FAIL  " + label);
  console.log("        expected: " + JSON.stringify(expected));
  console.log("        actual:   " + JSON.stringify(actual));
  return false;
}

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

const load = (file) => import(pathToFileURL(path.join(root, file)).href);

const pose3d = await load("src/utils/pose3d.js");
const filter = await load("src/utils/trajectoryFilter.js");
const matcher = await load("src/utils/referenceMatcher.js");
const scoring = await load("src/utils/demoScoring.js");

// ============================================================
// 1) utils/pose3d.js
// ============================================================
console.log("\n[1] utils/pose3d.js");

check("angle3: goc 90 do", pose3d.angle3({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }), 90);
check("angle3: goc 180 do", pose3d.angle3({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }), 180);
check("angle3: goc 0 do", pose3d.angle3({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }), 0);
checkTrue("angle3: thieu diem -> null", pose3d.angle3(null, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }) === null);
check("distance3", pose3d.distance3({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 0 }), 5);

/**
 * Tao frame worldLandmarks mo phong nguoi dung.
 * Vai o y=-0.3, hong o y=0 -> torsoLength = 0.3 met.
 */
function makeBody({ scale = 1, kneeBend = 0 } = {}) {
  const lm = new Array(33).fill(null).map(() => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  const set = (i, x, y, z) => { lm[i] = { x: x * scale, y: y * scale, z: (z || 0) * scale, visibility: 1 }; };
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

const small = makeBody({ scale: 1.0 });
const tall = makeBody({ scale: 1.2 });

const normalizedSmall = pose3d.normalizeFrame(small);
const normalizedTall = pose3d.normalizeFrame(tall);
checkTrue("normalizeFrame: toa do chuan hoa giong nhau khi khac chieu cao",
  Math.abs(normalizedSmall.points[pose3d.POSE_INDEX.LEFT_KNEE].x
    - normalizedTall.points[pose3d.POSE_INDEX.LEFT_KNEE].x) < 1e-9);
checkTrue("normalizeFrame: do dai than do lao khac nhung diem chuan hoa giong nhau",
  normalizedSmall.torsoLength > 0
  && Math.abs(normalizedSmall.points[pose3d.POSE_INDEX.LEFT_SHOULDER].y
    - normalizedTall.points[pose3d.POSE_INDEX.LEFT_SHOULDER].y) < 1e-9,
  `${normalizedSmall.torsoLength} vs ${normalizedTall.torsoLength}`);
checkTrue("normalizeFrame: frame rong -> points null", pose3d.normalizeFrame([]).points === null);
checkTrue("isReliable: visibility thap -> false", pose3d.isReliable({ visibility: 0.3 }) === false);
checkTrue("isReliable: visibility cao -> true", pose3d.isReliable({ visibility: 0.9 }) === true);

const kneeAngle = pose3d.jointAngle3D(small, "KNEE");
checkTrue("jointAngle3D: goi duoi thang -> ~180", kneeAngle > 170 && kneeAngle <= 180, `got ${kneeAngle}`);

// ============================================================
// 2) utils/trajectoryFilter.js
// ============================================================
console.log("\n[2] utils/trajectoryFilter.js");

function makeFrames({ count = 20, visibility = 1, jitter = 0 } = {}) {
  const frames = [];
  for (let i = 0; i < count; i += 1) {
    const points = new Array(33).fill(null).map(() => ({
      x: Math.sin(i / 3) + (Math.random() - 0.5) * jitter,
      y: Math.cos(i / 3) + (Math.random() - 0.5) * jitter,
      z: 0,
      visibility,
    }));
    frames.push({ t: i * (1000 / 30), points });
  }
  return frames;
}

const withHidden = makeFrames({ count: 10 });
withHidden[4].points[0].visibility = 0.1;
withHidden[7].points[0].visibility = 0.2;
const visibleOnly = filter.filterByVisibility(withHidden, { minVisibility: 0.5, indices: [0] });
check("filterByVisibility: bo frame khong tin cay", visibleOnly.length, 8);

const outliers = makeFrames({ count: 20 });
outliers[10].points[0].x = 99;
const cleaned = filter.rejectOutliers(outliers, { threshold: 0.5, indices: [0], window: 5 });
check("rejectOutliers: bo frame dot ngat", cleaned.length, 19);
checkTrue("rejectOutliers: frame dot ngat da bi lo",
  !cleaned.some((frame) => frame.points[0].x === 99));

const noisy = makeFrames({ count: 30, jitter: 0.4 });
const smoothed = filter.smoothSavitzkyGolay(noisy, { windowSize: 5, polyOrder: 2 });
check("smoothSavitzkyGolay: giu so frame", smoothed.length, noisy.length);
// Do nhieu bang tong sai lech bac hai (tinhieu bac hai gan 0, nhieu thi lon)
// -> phai ton tai tren toan bo chuoi thay vi mot diem don le (co the nho ngoi).
function rmsSecondDifference(frames) {
  let sum = 0;
  let count = 0;
  for (let i = 1; i < frames.length - 1; i += 1) {
    const a = frames[i - 1].points[0].x;
    const b = frames[i].points[0].x;
    const c = frames[i + 1].points[0].x;
    sum += (a - 2 * b + c) ** 2;
    count += 1;
  }
  return count ? Math.sqrt(sum / count) : 0;
}
const noiseBefore = rmsSecondDifference(noisy);
const noiseAfter = rmsSecondDifference(smoothed);
checkTrue("smoothSavitzkyGolay: nhieu giam", noiseAfter < noiseBefore,
  `before=${noiseBefore.toFixed(4)} after=${noiseAfter.toFixed(4)}`);

const sg = filter.savitzkyGolayCoefficients(5, 2);
check("savitzkyGolayCoefficients: tong he so = 1", sg.reduce((a, b) => a + b, 0), 1, 1e-9);
checkTrue("savitzkyGolayCoefficients: doi xung",
  Math.abs(sg[0] - sg[4]) < 1e-9 && Math.abs(sg[1] - sg[3]) < 1e-9);

const resampled = filter.resampleUniform(makeFrames({ count: 30 }), { targetFps: 12 });
// 30 frame @ 30fps = ~1s -> resample 12fps -> ~12 frame.
check("resampleUniform: tan so ~12fps", resampled.length, 12);

const trajectory = filter.buildTrajectory(makeFrames({ count: 30 }));
checkTrue("buildTrajectory: tra ve chuoi khong rong", trajectory.length > 0);

// ============================================================
// 3) utils/referenceMatcher.js
// ============================================================
console.log("\n[3] utils/referenceMatcher.js");

function makeTrajectory({ frames = 60, repFrames = 30, noise = 0.004, jointCount = 6 } = {}) {
  const out = [];
  for (let f = 0; f < frames; f += 1) {
    const phase = (f % repFrames) / repFrames;
    const swing = 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);
    const base = [0.4 - 0.25 * swing, -0.05 * swing, 0.4 - 0.1 * swing, 0.5, 0.25 - 0.1 * swing, 0.45 - 0.05 * swing];
    const jitter = () => (Math.random() - 0.5) * 2 * noise;
    const frame = [];
    for (let k = 0; k < jointCount; k += 1) {
      const v = base[k % base.length];
      frame.push([v + jitter(), jitter(), jitter()]);
    }
    out.push(frame);
  }
  return out;
}

const W6 = [1, 1, 0.6, 1, 0.8, 0.6];
check("dtwFull: chuoi rong -> 0", matcher.dtwFull([], [], W6), 0);
const same = makeTrajectory({ frames: 60, repFrames: 30, noise: 0 });
check("dtwFull: chuoi giong het -> 0", matcher.dtwFull(same, same, W6), 0, 1e-9);

const seqA = makeTrajectory({ frames: 120, repFrames: 30 });
const seqB = makeTrajectory({ frames: 150, repFrames: 30 });
const fullCost = matcher.dtwFull(seqA, seqB, W6);
const twoRowCost = matcher.dtwTwoRow(seqA, seqB, W6);
checkTrue("dtwTwoRow: ket qua bang dtwFull",
  Math.abs(fullCost - twoRowCost) / fullCost < 1e-9,
  `full=${fullCost} twoRow=${twoRowCost}`);

const seqC = makeTrajectory({ frames: 120, repFrames: 30 });
const seqD = makeTrajectory({ frames: 132, repFrames: 30 });
const band = matcher.autoBand(seqC.length, seqD.length);
const bandCost = matcher.dtwBanded(seqC, seqD, W6, band);
const fullC = matcher.dtwFull(seqC, seqD, W6);
checkTrue("dtwBanded: ket qua gan full",
  Number.isFinite(bandCost) && Math.abs(fullC - bandCost) / fullC < 0.02,
  `full=${fullC.toFixed(5)} band=${bandCost}`);

check("buildJointWeights: 12 khop", matcher.buildJointWeights().length, 12);

// So sanh hai quy dao that su (frame `{ points }`).
function toFrames(vectors) {
  return vectors.map((vector, index) => ({
    t: index * (1000 / 12),
    points: vector.map(([x, y, z]) => ({ x, y, z, visibility: 1 })),
  }));
}
const demoFrames = toFrames(makeTrajectory({ frames: 60, repFrames: 30, noise: 0 }));
const userFrames = toFrames(makeTrajectory({ frames: 60, repFrames: 30, noise: 0 }));
const comparison = matcher.compareTrajectories(userFrames, demoFrames, {
  indices: [0, 1, 2, 3, 4, 5],
});
checkTrue("compareTrajectories: giong het -> distance ~0", comparison.distance < 1e-6,
  `got ${comparison.distance}`);

const userShifted = toFrames(makeTrajectory({ frames: 60, repFrames: 30, noise: 0 }))
  .map((frame) => ({
    ...frame,
    points: frame.points.map((point) => ({ ...point, y: point.y + 1.0 })),
  }));
const shifted = matcher.compareTrajectories(userShifted, demoFrames, { indices: [0, 1, 2, 3, 4, 5] });
checkTrue("compareTrajectories: lech ro -> distance lon", shifted.distance > 0.1,
  `got ${shifted.distance}`);

// ============================================================
// 4) utils/demoScoring.js
// ============================================================
console.log("\n[4] utils/demoScoring.js");

check("scoreFromDeviation: lech 0 -> 100", scoring.scoreFromDeviation(0, 15), 100, 1e-9);
check("scoreFromDeviation: lech = tolerance -> 50", scoring.scoreFromDeviation(15, 15), 50, 1e-9);
check("scoreFromDeviation: lech = 2*tolerance -> 25", scoring.scoreFromDeviation(30, 15), 25, 1e-9);
check("scoreFromDeviation: lech 0 voi tolerance 0 -> 100", scoring.scoreFromDeviation(0, 0), 100);
check("scoreFromDeviation: lech > 0 voi tolerance 0 -> 0", scoring.scoreFromDeviation(5, 0), 0);
checkTrue("scoreFromDeviation: lech null -> 0", scoring.scoreFromDeviation(null, 15) === 0);

check("scoreJoint: giong het -> 100", scoring.scoreJoint(120, 120, 15), 100, 1e-9);
check("scoreJoint: lech 15 -> 50", scoring.scoreJoint(135, 120, 15), 50, 1e-9);

check("weightedScore: trong so bang nhau -> trung binh",
  scoring.weightedScore([{ score: 100, weight: 1 }, { score: 50, weight: 1 }]), 75, 1e-9);
check("weightedScore: trong so 0.7/0.3",
  scoring.weightedScore([{ score: 100, weight: 0.7 }, { score: 0, weight: 0.3 }]), 70, 1e-9);
check("weightedScore: rong -> 0", scoring.weightedScore([]), 0);

const repResult = scoring.scoreRep({
  measured: { KNEE: 100, HIP: 170 },
  target: { KNEE: 100, HIP: 150 },
  rules: [
    { joint: "KNEE", weight: 0.6, tolerance: 15 },
    { joint: "HIP", weight: 0.4, tolerance: 15 },
  ],
});
checkTrue("scoreRep: KNEE dat 100, HIP lech 20",
  repResult.details.length === 2 && repResult.details[0].score === 100,
  JSON.stringify(repResult.details));
checkTrue("scoreRep: diem gop trong khoang 0-100",
  repResult.score > 0 && repResult.score < 100, `got ${repResult.score}`);

check("aggregateRepScores: trung binh", scoring.aggregateRepScores([100, 50, 75]), 75, 1e-9);
check("aggregateRepScores: bo qua rep khong hop le", scoring.aggregateRepScores([100, null, 50]), 75, 1e-9);
check("aggregateRepScores: rong -> 0", scoring.aggregateRepScores([]), 0);

const demoResult = scoring.scoreRepAgainstDemo({
  userAngles: [{ joint: "KNEE", angle: 100 }],
  demoRep: { KNEE: { topAngle: 170, bottomAngle: 100, avgAngle: 135 } },
  rules: [{ joint: "KNEE", weight: 1, tolerance: 20 }],
  phase: "bottom",
});
checkTrue("scoreRepAgainstDemo: so sanh dung pha",
  demoResult.details.length === 1 && demoResult.details[0].deviation === 0,
  JSON.stringify(demoResult.details));

check("aggregateSetScore: demo 100 -> giu nguyen",
  scoring.aggregateSetScore({ repScores: [80], demoScore: 100 }), 80, 1e-9);
check("aggregateSetScore: demo 50 -> nhan voi 0.5",
  scoring.aggregateSetScore({ repScores: [80], demoScore: 50 }), 40, 1e-9);

// --- 4b) Khớp chính + loại khớp lạc (outlier) ------------------------------
console.log("\n[4b] khớp chính + loại outlier");

const tuning = await load("src/utils/trackingTuning.js");

// Khớp chính được nhân trọng số -> điểm rep cao hơn khi khớp chính chuẩn
// dù khớp phụ lệch.
const primaryWeighted = scoring.scoreRep({
  measured: { KNEE: 100, HIP: 60 },
  target: { KNEE: 100, HIP: 90 },
  primaryJoint: "KNEE",
});
const noPrimary = scoring.scoreRep({
  measured: { KNEE: 100, HIP: 60 },
  target: { KNEE: 100, HIP: 90 },
});
checkTrue(
  "scoreRep: khớp chính được nhân trọng số -> điểm cao hơn",
  primaryWeighted.score > noPrimary.score,
  `primary=${primaryWeighted.score} plain=${noPrimary.score}`,
);
check(
  "scoreRep: khớp chính khớp hơn khớp phụ",
  primaryWeighted.details.find((d) => d.joint === "KNEE").weight
    > primaryWeighted.details.find((d) => d.joint === "HIP").weight,
  true,
);

// Khớp phụ lệch quá 2 × tolerance -> bị đánh dấu outlier (loại khỏi phép
// tính điểm nhưng vẫn ghi nhận).
const outlier = scoring.scoreRep({
  measured: { KNEE: 100, HIP: 30 },
  target: { KNEE: 100, HIP: 90 },
  primaryJoint: "KNEE",
});
checkTrue(
  "scoreRep: khớp lạc bi danh dau outlier",
  outlier.details.find((d) => d.joint === "HIP").isOutlier === true,
  JSON.stringify(outlier.details),
);
checkTrue(
  "scoreRep: khớp chính khong bao gio bi lo",
  outlier.details.find((d) => d.joint === "KNEE").isOutlier === false,
);
checkTrue(
  "scoreRep: khớp lạc khong keo tut diem rep",
  outlier.score > 80,
  `got ${outlier.score}`,
);

// weightedScore bỏ qua outlier.
check(
  "weightedScore: bo qua thanh phan outlier",
  scoring.weightedScore([
    { score: 100, weight: 3 },
    { score: 0, weight: 1, isOutlier: true },
  ]),
  100,
  1e-9,
);

// ============================================================
// 5) utils/demoAnalysis.js (giai doan 6 - phan tich video demo)
// ============================================================
console.log("\n[5] utils/demoAnalysis.js");

const analysis = await load("src/utils/demoAnalysis.js");

checkTrue("findRepMinima: chuoi cong tim duoc moc",
  analysis.findRepMinima([180, 170, 150, 120, 100, 120, 150, 170, 180]).length === 1,
  JSON.stringify(analysis.findRepMinima([180, 170, 150, 120, 100, 120, 150, 170, 180])));
checkTrue("findRepMinima: hai rep -> hai moc",
  analysis.findRepMinima([180, 100, 180, 180, 100, 180]).length === 2,
  JSON.stringify(analysis.findRepMinima([180, 100, 180, 180, 100, 180])));
check("findRepMinima: chuoi phang -> khong co moc",
  analysis.findRepMinima([170, 170, 170, 170]).length, 0);

check("pickPrimaryJoint: khop bien do lon nhat",
  analysis.pickPrimaryJoint({ KNEE: [180, 90], HIP: [175, 170] }), "KNEE");

/**
 * Tao video demo gia lap: 3 rep squat, moi rep 12 frame.
 * Khop cong di xuong (kneeBend lon) rồi quay lai.
 */
function makeDemoVideo({ reps = 3, framesPerRep = 12 } = {}) {
  const frames = [];
  let t = 0;
  for (let r = 0; r < reps; r += 1) {
    for (let f = 0; f < framesPerRep; f += 1) {
      // Goc cong: bang 0 o dau/cuoi rep, lon nhat o giua.
      const phase = (f / (framesPerRep - 1)) * Math.PI;
      const bend = Math.sin(phase) * 0.35;
      frames.push({ t, worldLandmarks: makeBody({ kneeBend: bend }) });
      t += 1000 / 12;
    }
  }
  return frames;
}

const demoVideo = makeDemoVideo();
const analyzed = analysis.analyzeDemoFrames(demoVideo);
checkTrue("analyzeDemoFrames: tach duoc nhieu rep",
  analyzed.reps.length > 0, `reps=${analyzed.reps.length}`);
const repIndexes = [...new Set(analyzed.reps.map((rep) => rep.repIndex))];
checkTrue("analyzeDemoFrames: co nhieu chi so rep", repIndexes.length >= 2,
  JSON.stringify(repIndexes));
checkTrue("analyzeDemoFrames: co khung hinh 3D cho DTW",
  analyzed.frames.length > 0 && typeof analyzed.frames[0].landmarksJson === "string",
  `frames=${analyzed.frames.length}`);
checkTrue("analyzeDemoFrames: goc trong khoang 0-180",
  analyzed.reps.every((rep) =>
    rep.avgAngle >= 0 && rep.avgAngle <= 180
    && rep.topAngle >= 0 && rep.topAngle <= 180
    && rep.bottomAngle >= 0 && rep.bottomAngle <= 180),
  JSON.stringify(analyzed.reps.slice(0, 2)));
checkTrue("analyzeDemoFrames: khop la ten hop le",
  analyzed.reps.every((rep) =>
    ["KNEE", "HIP", "ELBOW", "SHOULDER", "WRIST", "ANKLE"].includes(rep.joint)),
  JSON.stringify(analyzed.reps.slice(0, 2)));
check("analyzeDemoFrames: video qua ngan -> khong co rep",
  analysis.analyzeDemoFrames([]).reps.length, 0);
check("analyzeDemoFrames: demoScore mac dinh 100", analyzed.demoScore, 100);

// Frame khong co nguoi (MediaPipe tra rong) phai bi bo truocc khi tinh goc,
// neu khong chuoi goc se chua NaN va moc rep sai.
const mixedVideo = [];
for (let f = 0; f < 12; f += 1) {
  mixedVideo.push({ t: f * 1000 / 12, worldLandmarks: null });
}
for (const frame of demoVideo) {
  mixedVideo.push(frame);
}
for (let f = 0; f < 12; f += 1) {
  mixedVideo.push({ t: (12 + demoVideo.length + f) * 1000 / 12, worldLandmarks: [] });
}
const mixed = analysis.analyzeDemoFrames(mixedVideo);
checkTrue("analyzeDemoFrames: bo frame khong co nguoi -> van tach duoc rep",
  mixed.reps.length > 0
  && mixed.reps.every((rep) => Number.isFinite(rep.avgAngle)),
  `reps=${mixed.reps.length}`);
checkTrue("analyzeDemoFrames: toan bo frame khong co nguoi -> khong co rep",
  analysis.analyzeDemoFrames(
    Array.from({ length: 20 }, (_, i) => ({ t: i * 1000 / 12, worldLandmarks: null })),
  ).reps.length === 0);

const heldVideo = [];
for (let f = 0; f < 20; f += 1) {
  heldVideo.push({ t: f * 1000 / 12, worldLandmarks: makeBody({ kneeBend: 0.05 }) });
}
const held = analysis.analyzeDemoFrames(heldVideo);
checkTrue("analyzeDemoFrames: bai HOLD giu tu the -> van co du lieu",
  held.reps.length > 0, `reps=${held.reps.length}`);

// ============================================================
// 6) utils/demoScoringSession.js (giai doan 7 - DTW noi vao phien cham diem)
// ============================================================
console.log("\n[6] utils/demoScoringSession.js");

const session = await load("src/utils/demoScoringSession.js");

checkTrue("groupRepsByIndex: gom theo repIndex",
  session.groupRepsByIndex([
    { repIndex: 0, joint: "KNEE", avgAngle: 120 },
    { repIndex: 0, joint: "HIP", avgAngle: 170 },
    { repIndex: 1, joint: "KNEE", avgAngle: 115 },
  ]).length === 2);

checkTrue("groupFramesByRepIndex: tach frame theo rep",
  matcher.groupFramesByRepIndex([
    { repIndex: 0, frameIndex: 0, landmarksJson: "[[0,0,0]]" },
    { repIndex: 0, frameIndex: 1, landmarksJson: "[[1,1,1]]" },
    { repIndex: 1, frameIndex: 0, landmarksJson: "[[2,2,2]]" },
  ]).length === 2);

checkTrue("parseLandmarksJson: JSON hong -> mang rong (khong nem loi)",
  matcher.parseLandmarksJson("{khong hop le").length === 0);
check("parseLandmarksJson: parse JSON hop le",
  matcher.parseLandmarksJson("[[1,2,3]]").length, 1);

/**
 * Tao video demo 1 rep (12 frame) va bien thanh payload server tra ve.
 * Server luu `landmarks_json` lai CHOI -> client phai parse.
 */
function makeDemoReference({ reps = 1, framesPerRep = 12, kneeBend = 0.35 } = {}) {
  const video = [];
  for (let r = 0; r < reps; r += 1) {
    for (let f = 0; f < framesPerRep; f += 1) {
      const phase = (f / (framesPerRep - 1)) * Math.PI;
      video.push({
        t: (r * framesPerRep + f) * (1000 / 12),
        worldLandmarks: makeBody({ kneeBend: Math.sin(phase) * kneeBend }),
      });
    }
  }
  const analyzed = analysis.analyzeDemoFrames(video);
  return {
    hasReference: true,
    demoScore: 100,
    reps: analyzed.reps,
    frames: analyzed.frames,
  };
}

const demoRef = makeDemoReference();
const demoRules = [{ joint: "KNEE", weight: 1, tolerance: 20 }];

/**
 * Tao chuoi worldLandmarks cua nguoi tap (dung cho `pushFrame`).
 * `kneeBend` = bien do cong cua goi.
 */
function makeUserFrames({ count = 12, kneeBend = 0.35 } = {}) {
  const frames = [];
  for (let f = 0; f < count; f += 1) {
    const phase = (f / (count - 1)) * Math.PI;
    frames.push(makeBody({ kneeBend: Math.sin(phase) * kneeBend }));
  }
  return frames;
}

// 6.1 Khong co demo -> moi ham tra null (khong nem loi).
const idleSession = session.createDemoScoringSession({ reference: null, rules: demoRules });
checkTrue("createDemoScoringSession: khong co demo -> enabled = false", idleSession.enabled === false);
checkTrue("createDemoScoringSession: khong co demo -> endRep tra null", idleSession.endRep() === null);
checkTrue("createDemoScoringSession: khong co demo -> takeSetScore tra null",
  idleSession.takeSetScore() === null);

// 6.2 Nguoi tap GIONG HET demo -> diem cao, DTW ~ 0.
const perfectSession = session.createDemoScoringSession({
  reference: demoRef,
  rules: demoRules,
});
for (const frame of makeUserFrames()) perfectSession.pushFrame(frame);
const perfectRep = perfectSession.endRep();
checkTrue("endRep: nguoi tap giong demo -> co diem", perfectRep != null, JSON.stringify(perfectRep));
checkTrue("endRep: nguoi tap giong demo -> DTW ~ 0",
  perfectRep && perfectRep.trajectoryDistance < 1e-3,
  `distance=${perfectRep?.trajectoryDistance}`);

// 6.3 Nguoi tap SAI HINH DANG (khuu tay sai huong) -> DTW phai lon,
//     va diem phai GIAM so voi truong hop giong het.
const wrongSession = session.createDemoScoringSession({
  reference: demoRef,
  rules: demoRules,
});
for (const frame of makeUserFrames()) {
  wrongSession.pushFrame(frame.map((point, index) => (
    // Di chuyen khuu tay theo huong khac -> thay doi HINH DANG, khong phai vi tri.
    index === pose3d.POSE_INDEX.LEFT_ELBOW || index === pose3d.POSE_INDEX.RIGHT_ELBOW
      ? { ...point, x: point.x + 0.3, z: point.z + 0.3 }
      : point
  )));
}
const wrongRep = wrongSession.endRep();
checkTrue("endRep: nguoi tap sai -> DTW lon hon 0",
  wrongRep && wrongRep.trajectoryDistance > 0.01,
  `distance=${wrongRep?.trajectoryDistance}`);
checkTrue("endRep: nguoi tap sai -> diem thap hon truong hop giong het",
  wrongRep && perfectRep && wrongRep.score < perfectRep.score,
  `wrong=${wrongRep?.score} perfect=${perfectRep?.score}`);

// 6.4 Nguoi tap LAM CHAY (nhip khac) -> DTW van phai nho (khong phat hien loi).
//     Demo 12 frame, nguoi tap 6 frame -> DTW phai noi 2 frame user voi 1 frame demo.
const fastSession = session.createDemoScoringSession({
  reference: demoRef,
  rules: demoRules,
});
for (const frame of makeUserFrames({ count: 6 })) fastSession.pushFrame(frame);
const fastRep = fastSession.endRep();
checkTrue("endRep: nguoi tap nhanh -> DTW van nho (khong phat hien loi)",
  fastRep && fastRep.trajectoryDistance < 0.1,
  `fast=${fastRep?.trajectoryDistance}`);

// 6.5 Demo khong co frame tho -> chi cham theo goc (DTW = null, diem khong doi).
const noFramesRef = { ...demoRef, frames: [] };
const noFramesSession = session.createDemoScoringSession({
  reference: noFramesRef,
  rules: demoRules,
});
for (const frame of makeUserFrames()) noFramesSession.pushFrame(frame);
const noFramesRep = noFramesSession.endRep();
checkTrue("endRep: demo khong co frame -> DTW null", noFramesRep?.trajectoryDistance === null);
checkTrue("endRep: demo khong co frame -> van cham duoc theo goc",
  noFramesRep && noFramesRep.score > 0, `score=${noFramesRep?.score}`);

// 6.6 takeSetScore -> trung binh cac rep.
const setSession = session.createDemoScoringSession({
  reference: demoRef,
  rules: demoRules,
});
for (const frame of makeUserFrames()) setSession.pushFrame(frame);
setSession.endRep();
const setScore = setSession.takeSetScore();
checkTrue("takeSetScore: tra diem cua set", setScore != null && setScore > 0, `got ${setScore}`);

// 6.7 combineScores: goc 100 + DTW 0 -> 100; DTW xa -> giam.
check("combineScores: DTW null -> giu nguyen diem goc",
  scoring.combineScores({ angleScore: 80, distance: null }), 80, 1e-9);
check("combineScores: goc 100 + DTW 0 -> 100",
  scoring.combineScores({ angleScore: 100, distance: 0 }), 100, 1e-9);
checkTrue("combineScores: DTW xa -> diem giam",
  scoring.combineScores({ angleScore: 100, distance: 1 }) < 100,
  `got ${scoring.combineScores({ angleScore: 100, distance: 1 })}`);
check("scoreFromDistance: lech 0 -> 100", scoring.scoreFromDistance(0, 0.35), 100, 1e-9);
check("scoreFromDistance: lech = tolerance -> 50",
  scoring.scoreFromDistance(0.35, 0.35), 50, 1e-9);

// ============================================================
console.log("\n" + "=".repeat(60));
console.log(`Ket qua: ${passes} PASS, ${failures} FAIL`);
console.log("=".repeat(60));
if (failures > 0) process.exit(1);
