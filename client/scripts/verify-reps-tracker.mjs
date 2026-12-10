/**
 * Kiem thu tracker REPS thong nhat (giai doan: bo squat/push-up rieng).
 *
 * Chay: node scripts/verify-reps-tracker.mjs
 *
 * Kiem tra:
 *   1) utils/demoScoring.js   - fallback rule khi khong co form_rules.
 *   2) hooks/useRepsTracker.js - suy ra khop chinh + bien do ROM tu demo,
 *                                dem rep bang may trang thai, chan khi thieu demo.
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";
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

// ============================================================
// 1) utils/demoScoring.js - fallback rule
// ============================================================
console.log("\n[1] utils/demoScoring.js (fallback rule khong co form_rules)");

const scoring = await load("src/utils/demoScoring.js");

check(
  "buildDefaultRules: tao rule cho moi khop co mat",
  scoring.buildDefaultRules({ KNEE: 100 }, { KNEE: 100, HIP: 90 }).length,
  2,
);
check(
  "buildDefaultRules: trong so bang nhau",
  scoring.buildDefaultRules({ KNEE: 100 }, { KNEE: 100 }).map((r) => r.weight),
  [1],
);
check(
  "buildDefaultRules: dung sai mac dinh 20 do",
  scoring.buildDefaultRules({ KNEE: 100 }, { KNEE: 100 })[0].tolerance,
  20,
);

// Khong truyen `rules` -> tu dung fallback.
const fallback = scoring.scoreRep({
  measured: { KNEE: 100, HIP: 90 },
  target: { KNEE: 100, HIP: 90 },
});
check("scoreRep khong rules: cham 2 khop", fallback.details.length, 2);
check("scoreRep khong rules: diem 100 khi giong het", fallback.score, 100);

// Chi 1 khop lech -> phai bi truong diem, KHONG phai 100.
const partial = scoring.scoreRep({
  measured: { KNEE: 100, HIP: 60 },
  target: { KNEE: 100, HIP: 90 },
});
checkTrue(
  "scoreRep khong rules: khop lech bi truong diem",
  partial.score < 100,
  `score = ${partial.score}`,
);
check(
  "scoreRep khong rules: khop giong het van 100",
  partial.details.find((d) => d.joint === "KNEE").score,
  100,
);

// Rules van duoc uu tien khi co.
const withRules = scoring.scoreRep({
  measured: { KNEE: 100, HIP: 60 },
  target: { KNEE: 100, HIP: 90 },
  rules: [{ joint: "KNEE", weight: 1, tolerance: 20 }],
});
check("scoreRep co rules: chi cham khop trong rules", withRules.details.length, 1);

// ============================================================
// 2) hooks/useRepsTracker.js
// ============================================================
console.log("\n[2] hooks/useRepsTracker.js");

const noop = () => {};

/**
 * useState gia: gia tri tra ve la Proxy doc truc tiep tu o nho, nen test doc
 * state sau khi hook goi setState se thay gia tri moi.
 */
function useState(init) {
  const cell = { v: typeof init === "function" ? init() : init };
  const proxy = new Proxy(
    {},
    {
      get: (_t, key) => cell.v[key],
      set: (_t, key, value) => {
        cell.v = { ...cell.v, [key]: value };
        return true;
      },
      has: (_t, key) => key in cell.v,
      ownKeys: () => Reflect.ownKeys(cell.v),
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    },
  );
  const set = (update) => {
    cell.v = typeof update === "function" ? update(cell.v) : update;
  };
  return [proxy, set];
}

const useRef = (init) => ({ current: init });
const useCallback = (fn) => fn;
const useEffect = noop;
/** useMemo gia: tinh lai moi lan goi (du cho test). */
const useMemo = (fn) => fn();

const sandbox = {
  useState,
  useRef,
  useCallback,
  useEffect,
  useMemo,
  console,
  Math,
  Date,
  JSON,
  Set,
  Map,
  Number,
  Array,
  i18n: { t: (key) => key },
};

/**
 * Nap 1 file JS thuoc module ES vao sandbox (bo import/export).
 */
function loadInto(context, file) {
  const source = readFileSync(path.join(root, file), "utf8");
  vm.runInContext(
    source
      .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
      .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
      .replace(/export const (\w+) =/g, "globalThis.$1 =")
      .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
      .replace(/export default function /g, "globalThis.__default = function "),
    context,
  );
}

/**
 * Load hook `useRepsTracker` vao sandbox de chay duoc trong Node.
 */
async function loadRepsTracker() {
  const context = vm.createContext({ ...sandbox, exports: {}, module: {} });

  // Module phu thuoc: utils/pose3d.js (tinh goc 3D).
  loadInto(context, "src/utils/pose3d.js");
  vm.runInContext(
    "var jointAngle3D = globalThis.jointAngle3D, normalizeFrame = globalThis.normalizeFrame, TRACKED_JOINTS = globalThis.TRACKED_JOINTS;",
    context,
  );

  // Module phu thuoc: utils/demoScoringSession.js (groupRepsByIndex).
  loadInto(context, "src/utils/demoScoringSession.js");
  vm.runInContext(
    "var groupRepsByIndex = globalThis.groupRepsByIndex;",
    context,
  );

  // Module phu thuoc: utils/demoFormIssues.js (nguong + tien ich loi theo demo).
  loadInto(context, "src/utils/demoFormIssues.js");
  vm.runInContext(
    "var buildIssueStat = globalThis.buildIssueStat, findIssuesFromDetails = globalThis.findIssuesFromDetails, isCleanRep = globalThis.isCleanRep, issueLabelKeyOf = globalThis.issueLabelKeyOf, mergeIssueStat = globalThis.mergeIssueStat, CLEAN_JOINT_SCORE = globalThis.CLEAN_JOINT_SCORE, CLEAN_REP_SCORE = globalThis.CLEAN_REP_SCORE;",
    context,
  );

  // Module chinh.
  loadInto(context, "src/hooks/useRepsTracker.js");
  vm.runInContext(
    "var deriveRepProfile = globalThis.deriveRepProfile, romProgress = globalThis.romProgress;",
    context,
  );
  return vm.runInContext("globalThis.__default", context);
}

const useRepsTracker = await loadRepsTracker();
const { deriveRepProfile, romProgress } = await (async () => {
  const context = vm.createContext({ ...sandbox, exports: {}, module: {} });
  loadInto(context, "src/hooks/useRepsTracker.js");
  return {
    deriveRepProfile: vm.runInContext("globalThis.deriveRepProfile", context),
    romProgress: vm.runInContext("globalThis.romProgress", context),
  };
})();

// --- Suy ra khop chinh + bien do ROM ---
const profile = deriveRepProfile([
  {
    repIndex: 0,
    joints: {
      KNEE: { topAngle: 170, bottomAngle: 100 },
      ELBOW: { topAngle: 150, bottomAngle: 140 },
    },
  },
  {
    repIndex: 1,
    joints: {
      KNEE: { topAngle: 168, bottomAngle: 98 },
      ELBOW: { topAngle: 152, bottomAngle: 142 },
    },
  },
]);
check("deriveRepProfile: khop chinh = bien do ROM lon nhat", profile.primaryJoint, "KNEE");
check("deriveRepProfile: topAngle = trung binh", profile.topAngle, 169);
check("deriveRepProfile: bottomAngle = trung binh", profile.bottomAngle, 99);
check("deriveRepProfile: romDegree", profile.romDegree, 70);
check("deriveRepProfile: inverted = false", profile.inverted, false);
check("deriveRepProfile: so rep", profile.repCount, 2);

// Khong co du lieu -> null.
check("deriveRepProfile: rong -> primaryJoint null", deriveRepProfile([]).primaryJoint, null);
check(
  "deriveRepProfile: khong co rep -> primaryJoint null",
  deriveRepProfile(null).primaryJoint,
  null,
);

// Bien do qua nho (khong phai bai dem rep) -> khong suy ra duoc.
const flat = deriveRepProfile([
  { repIndex: 0, joints: { KNEE: { topAngle: 170, bottomAngle: 165 } } },
]);
check("deriveRepProfile: bien do < 15 do -> null", flat.primaryJoint, null);

// --- romProgress ---
check("romProgress: o dinh ROM -> 1", romProgress(169, 169, 99), 1);
check("romProgress: o day ROM -> 0", romProgress(99, 169, 99), 0);
check("romProgress: giua -> 0.5", romProgress(134, 169, 99), 0.5);
check("romProgress: vuot bien do -> clamp 1", romProgress(200, 169, 99), 1);
check("romProgress: goc null -> null", romProgress(null, 169, 99), null);
check("romProgress: top == bottom -> null", romProgress(100, 100, 100), null);

// --- Dem rep bang may trang thai ---
/**
 * Tao worldLandmarks gia lap de jointAngle3D ra goc ~`angle` do.
 *
 * @param {number} angle - goc do cua khop
 * @returns {Array} 33 diem 3D
 */
function makeLandmarks(angle) {
  const points = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
  const rad = (angle * Math.PI) / 180;
  const hip = { x: 0, y: 1, z: 0 };
  const knee = { x: 0, y: 0, z: 0 };
  const ankle = { x: Math.sin(rad), y: Math.cos(rad), z: 0 };
  points[23] = hip;
  points[25] = knee;
  points[27] = ankle;
  points[24] = hip;
  points[26] = knee;
  points[28] = ankle;
  return points;
}

/**
 * Nap mot chuoi goc vao tracker qua onFrame.
 */
function feed(tracker, angles) {
  for (const angle of angles) {
    tracker.onFrame(makeLandmarks(angle), makeLandmarks(angle));
  }
}

/**
 * Nap chuoi goc kem MOC THOI GIAN (ms) de kiem tra các cổng thời gian.
 *
 * @param {object} tracker
 * @param {Array<[number, number]>} frames - cặp [góc, mốc thời gian ms]
 */
function feedTimed(tracker, frames) {
  for (const [angle, at] of frames) {
    tracker.onFrame(makeLandmarks(angle), makeLandmarks(angle), at);
  }
}

/**
 * Moc demo gia lap: khop chinh KNEE, ROM 100 -> 170.
 */
const demoReference = {
  hasReference: true,
  demoScore: 100,
  reps: [
    { repIndex: 0, joint: "KNEE", topAngle: 170, bottomAngle: 100, avgAngle: 135 },
    { repIndex: 1, joint: "KNEE", topAngle: 170, bottomAngle: 100, avgAngle: 135 },
  ],
  frames: [],
};

console.log("\n  -- canTrack");
{
  const tracker = useRepsTracker({ demoReference });
  check("co demo -> canTrack = true", tracker.canTrack, true);
  check("co demo -> primaryJoint = KNEE", tracker.state.primaryJoint, "KNEE");
}
{
  const tracker = useRepsTracker({ demoReference: null });
  check("khong co demo -> canTrack = false", tracker.canTrack, false);
  check("khong co demo -> profile null", tracker.profile, null);
}

console.log("\n  -- chan dem rep khi thieu demo");
{
  const tracker = useRepsTracker({ demoReference: null });
  feed(tracker, [170, 100, 170]);
  check("khong co demo -> khong dem rep", tracker.state.reps, 0);
  checkTrue(
    "khong co demo -> bao can video demo",
    typeof tracker.state.lastFeedback === "string" && tracker.state.lastFeedback.length > 0,
  );
}

console.log("\n  -- dem rep bang may trang thai");
{
  const tracker = useRepsTracker({
    demoReference,
    targetReps: 12,
    deepFramesRequired: 1,
  });
  // Mot rep: 170 (TOP) -> 100 (BOTTOM) -> 170 (ASCENT/TOP).
  feed(tracker, [170, 100, 170]);
  check("1 vong xuong-len -> 1 rep", tracker.state.reps, 1);
  check("setReps = 1", tracker.state.setReps, 1);
  check("phase quay lai top", tracker.state.phase, "top");
}
{
  const tracker = useRepsTracker({
    demoReference,
    targetReps: 12,
    deepFramesRequired: 1,
  });
  // 3 rep.
  feed(tracker, [170, 100, 170, 170, 100, 170, 170, 100, 170]);
  check("3 vong xuong-len -> 3 rep", tracker.state.reps, 3);
}
{
  const tracker = useRepsTracker({
    demoReference,
    targetReps: 12,
    deepFramesRequired: 1,
  });
  // Khong xuong duoc day ROM (chi xuong nong) -> van dem rep nhung khong sach.
  feed(tracker, [170, 140, 170]);
  check("xuong nong -> van dem 1 rep", tracker.state.reps, 1);
  check("xuong nong -> 0 rep sach", tracker.state.cleanReps, 0);
}
{
  const tracker = useRepsTracker({
    demoReference,
    targetReps: 12,
    deepFramesRequired: 1,
  });
  // Di chuyen nho trong vung ROM -> khong dem rep.
  feed(tracker, [170, 160, 150, 160, 170]);
  check("di chuyen nho -> khong dem rep", tracker.state.reps, 0);
}

console.log("\n  -- chong dem du rep (co moc thoi gian)");
{
  // 3 chu ky day du, moi chu ky ~1 giay -> van dem du 3 rep.
  const tracker = useRepsTracker({ demoReference, targetReps: 12, deepFramesRequired: 1 });
  feedTimed(tracker, [
    [170, 0], [100, 200], [100, 400], [170, 800],
    [100, 1300], [100, 1500], [170, 1900],
    [100, 2400], [100, 2600], [170, 3000],
  ]);
  check("3 chu ky day du (co thoi gian) -> 3 rep", tracker.state.reps, 3);
}
{
  // Rung lien tuc quanh nguong dinh -> KHONG duoc sinh rep.
  const tracker = useRepsTracker({ demoReference, targetReps: 12, deepFramesRequired: 1 });
  feedTimed(tracker, [
    [170, 0], [168, 40], [170, 80], [167, 120], [170, 160], [169, 200],
  ]);
  check("rung quanh dinh -> 0 rep", tracker.state.reps, 0);
}
{
  // Vong 2 chi cach vong 1 360ms (< 600ms) -> cung mot rep, khong dem lan 2.
  const tracker = useRepsTracker({ demoReference, targetReps: 12, deepFramesRequired: 1 });
  feedTimed(tracker, [
    [170, 0], [100, 300], [100, 350], [170, 560],
    [100, 700], [100, 750], [170, 900],
  ]);
  check("2 vong qua nhanh -> 1 rep", tracker.state.reps, 1);
}
{
  // Xuong nong + len ngay lap tuc (chua du thoi gian xuong) -> khong dem.
  const tracker = useRepsTracker({ demoReference, targetReps: 12, deepFramesRequired: 1 });
  feedTimed(tracker, [
    [170, 0], [150, 30], [170, 60],
  ]);
  check("xuong nong qua nhanh -> 0 rep", tracker.state.reps, 0);
}

console.log("\n  -- set / lifecycle");
{
  const tracker = useRepsTracker({
    demoReference,
    targetReps: 12,
    maxSets: 3,
    deepFramesRequired: 1,
  });
  tracker.onFrame(null);
  let sets = tracker.getSetResults(30);
  check("set moi co setNumber = 1", sets[sets.length - 1].setNumber, 1);
  check("set moi co formScore null (chua cham duoc)", sets[sets.length - 1].formScore, null);

  tracker.nextSet(12);
  sets = tracker.getSetResults(30);
  check("sau nextSet: setNumber = 2", sets[sets.length - 1].setNumber, 2);
  check("sau nextSet: completedSets co 1 set", tracker.getSetResults(30).length, 2);

  tracker.restore([], 12, 1, 1);
  check("restore: setNumber = 1", tracker.state.setNumber, 1);
  check("restore: setReps = 0", tracker.state.setReps, 0);
  check("restore: xoa loi form cu", tracker.getFormIssues().length, 0);
}

// ============================================================
console.log("\n" + "=".repeat(50));
console.log(`Ket qua: ${passes} pass, ${failures} fail`);
if (failures > 0) {
  process.exit(1);
}
console.log("OK");
