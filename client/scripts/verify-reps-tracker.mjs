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
const tuning = await load("src/utils/trackingTuning.js");
const pose3d = await load("src/utils/pose3d.js");
const { jointAngle3D } = pose3d;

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
  "buildDefaultRules: dung sai mac dinh theo trackingTuning",
    scoring.buildDefaultRules({ KNEE: 100 }, { KNEE: 100 })[0].tolerance,
    tuning.SCORING_TUNING.defaultTolerance,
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
    "var jointAngle3D = globalThis.jointAngle3D, normalizeFrame = globalThis.normalizeFrame, TRACKED_JOINTS = globalThis.TRACKED_JOINTS, JOINT_TRIADS = globalThis.JOINT_TRIADS;",
    context,
  );

  // Module phu thuoc: utils/trackingTuning.js (nguong tap trung).
  loadInto(context, "src/utils/trackingTuning.js");
  vm.runInContext(
    "var REP_TUNING = globalThis.REP_TUNING, SCORING_TUNING = globalThis.SCORING_TUNING;",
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

  // Module phu thuoc: utils/demoScoring.js (cham diem theo demo).
  loadInto(context, "src/utils/demoScoring.js");
  vm.runInContext(
    "var scoreRep = globalThis.scoreRep, scoreRepAgainstDemo = globalThis.scoreRepAgainstDemo, buildDefaultRules = globalThis.buildDefaultRules, combineScores = globalThis.combineScores;",
    context,
  );

  // Module chinh.
  loadInto(context, "src/hooks/useRepsTracker.js");
  vm.runInContext(
    "var deriveRepProfile = globalThis.deriveRepProfile, romProgress = globalThis.romProgress, smoothAngle = globalThis.smoothAngle;",
    context,
  );
  return vm.runInContext("globalThis.__default", context);
}

const useRepsTracker = await loadRepsTracker();
const { deriveRepProfile, romProgress, smoothAngle } = await (async () => {
  const context = vm.createContext({ ...sandbox, exports: {}, module: {} });
  loadInto(context, "src/utils/pose3d.js");
  loadInto(context, "src/utils/trackingTuning.js");
  vm.runInContext(
    "var REP_TUNING = globalThis.REP_TUNING, SCORING_TUNING = globalThis.SCORING_TUNING, JOINT_TRIADS = globalThis.JOINT_TRIADS, jointAngle3D = globalThis.jointAngle3D, normalizeFrame = globalThis.normalizeFrame;",
    context,
  );
  loadInto(context, "src/hooks/useRepsTracker.js");
  return {
    deriveRepProfile: vm.runInContext("globalThis.deriveRepProfile", context),
    romProgress: vm.runInContext("globalThis.romProgress", context),
    smoothAngle: vm.runInContext("globalThis.smoothAngle", context),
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

console.log("\n  -- lam muot goc (EMA + snap)");
{
  // Chuyen dong nho (rung) -> duoc lam muot.
  const smoothed = smoothAngle(100, 102, 0.6, 10);
  checkTrue(
    "smoothAngle: rung nho -> lam muot (khong nhay het den goc moi)",
    smoothed > 100 && smoothed < 102,
    `got ${smoothed}`,
  );
  // Chuyen dong lon (thật) -> snap ngay, khong tre.
  const snapped = smoothAngle(100, 150, 0.6, 10);
  check("smoothAngle: chuyen dong lon -> snap ngay", snapped, 150);
  // Chuyen dong vua -> van dung EMA.
  const mid = smoothAngle(100, 110, 0.6, 10);
  check("smoothAngle: chuyen dong vua -> dung EMA", mid, 106, 1e-9);
  // Frame dau tien -> lay nguyên goc moi.
  check("smoothAngle: frame dau -> lay nguyen goc moi", smoothAngle(null, 123, 0.6, 10), 123);
  // Goc khong hop le -> giu goc truoc.
  check("smoothAngle: goc NaN -> giu goc truoc", smoothAngle(100, NaN, 0.6, 10), 100);
}

console.log("\n  -- rung khong duoc dem sai thanh nhieu rep");
{
  // ROM nho (30 do) + rung +/-2 do quanh vung nguong -> neu khong loc se
  // nhay qua nhay lai va dem sai. Loc EMA phai giu duoc 1 rep.
  const tracker = useRepsTracker({
    demoReference,
    targetReps: 12,
    deepFramesRequired: 1,
  });
  // Vung nguong cua ROM 100..170: rung 2 do quanh 140 (giua ROM).
  feed(tracker, [140, 142, 138, 141, 139]);
  check("rung trong vung giua ROM -> khong dem rep", tracker.state.reps, 0);
}

console.log("\n  -- frame khong tin cay bi bo");
{
  const tracker = useRepsTracker({
    demoReference,
    targetReps: 12,
    deepFramesRequired: 1,
  });
  // CA HAI ben cua khop chinh deu khong tin cay -> khong doc duoc goc -> khong
  // dem rep, bao member buoc vao khung.
  const lowVis = makeLandmarks(100).map((point, index) => (
    index >= 23 && index <= 28
      ? { ...point, visibility: 0.1 }
      : { ...point, visibility: 1 }
  ));
  tracker.onFrame(lowVis, lowVis);
  check("ca hai ben deu khong tin cay -> khong dem rep", tracker.state.reps, 0);
  checkTrue(
    "khong tin cay -> bao buoc vao khung",
    typeof tracker.state.lastFeedback === "string" && tracker.state.lastFeedback.length > 0,
  );
}
{
  // MOT ben khong tin cay -> van tinh duoc goc tu ben con lai.
  // (truoc day goc bi "keo ve" giua hai ben -> nhieu -> sai pha dem rep)
  const halfVis = makeLandmarks(100).map((point, index) => (
    index === 23 || index === 25 || index === 27
      ? { ...point, visibility: 0.1 }
      : { ...point, visibility: 1 }
  ));
  const angle = jointAngle3D(halfVis, "KNEE");
  checkTrue(
    "mot ben khong tin cay -> van tinh duoc goc tu ben con lai",
    angle != null && Number.isFinite(angle),
    `got ${angle}`,
  );
  // CA HAI ben deu khong tin cay -> khong tinh duoc goc.
  const bothLow = makeLandmarks(100).map((point, index) => (
    index >= 23 && index <= 28
      ? { ...point, visibility: 0.1 }
      : { ...point, visibility: 1 }
  ));
  check(
    "ca hai ben deu khong tin cay -> khong tinh duoc goc",
    jointAngle3D(bothLow, "KNEE"),
    null,
  );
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
