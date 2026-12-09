/**
 * Kiem thu logic "lam lai set" (redo set) ma khong can camera.
 *
 * Chay: node scripts/verify-redo-set.mjs
 *
 * Kiem tra 3 phan:
 *   1) utils/setResults.js - thay set / go set / tong hop diem.
 *   2) Tracker squat - set moi co setNumber + formScore, restore() xoa loi
 *      form cua set bi tap lai.
 *   3) Tracker hold + push-up - cung kiem tra nhu (2).
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

let failures = 0;
let passes = 0;

/**
 * Kiem tra 1 dieu kien. Neu `actual` khac `expected` -> in loi va tang
 * so failure.
 */
function check(label, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    passes += 1;
    console.log("  PASS  " + label);
    return true;
  }
  failures += 1;
  console.log("  FAIL  " + label);
  console.log("        expected: " + e);
  console.log("        actual:   " + a);
  return false;
}

// ============================================================
// 1) utils/setResults.js
// ============================================================
console.log("\n[1] utils/setResults.js");

const setResultsSource = readFileSync(
  path.join(root, "src/utils/setResults.js"),
  "utf8",
);
const setResultsModule = await import(
  pathToFileURL(path.join(root, "src/utils/setResults.js")).href
);
const {
  normalizeSet,
  normalizeSets,
  removeSet,
  replaceSet,
  aggregateFormScore,
  aggregateCounts,
  aggregateCleanRate,
  plannedCompletion,
} = setResultsModule;

console.log("  -- normalizeSet");
check(
  "set thieu -> setNumber fallback",
  normalizeSet({ totalReps: 5 }, 3).setNumber,
  3,
);
check(
  "so am -> 0",
  normalizeSet({ totalReps: -4, cleanReps: null }).totalReps,
  0,
);
check(
  "formScore > 100 -> 100",
  normalizeSet({ formScore: 130 }).formScore,
  100,
);
check(
  "formScore khong hop le -> null",
  normalizeSet({ formScore: "abc" }).formScore,
  null,
);

console.log("  -- normalizeSets");
check(
  "loai bo set rong",
  normalizeSets([
    { setNumber: 1, totalReps: 10 },
    { setNumber: 2, totalReps: 0, totalSeconds: 0 },
  ]).length,
  1,
);
check(
  "sap xep theo so thu tu",
  normalizeSets([
    { setNumber: 3, totalReps: 1 },
    { setNumber: 1, totalReps: 1 },
  ]).map((s) => s.setNumber),
  [1, 3],
);

console.log("  -- removeSet (go set vua xong khi lam lai)");
const threeSets = [
  { setNumber: 1, totalReps: 12, cleanReps: 10, formScore: 80 },
  { setNumber: 2, totalReps: 12, cleanReps: 8, formScore: 60 },
  { setNumber: 3, totalReps: 12, cleanReps: 12, formScore: 95 },
];
check(
  "go set 2 -> con set 1 va 3",
  removeSet(threeSets, 2).map((s) => s.setNumber),
  [1, 3],
);
check(
  "go set khong ton tai -> khong doi",
  removeSet(threeSets, 9).length,
  3,
);
check(
  "khong mutate danh sach goc",
  threeSets.length,
  3,
);

console.log("  -- replaceSet (ket qua moi ghi de ket qua cu)");
const replaced = replaceSet(threeSets, {
  setNumber: 2,
  totalReps: 12,
  cleanReps: 12,
  formScore: 100,
});
check(
  "so set khong doi",
  replaced.length,
  3,
);
check(
  "set 2 da ghi de",
  replaced[1].cleanReps,
  12,
);
check(
  "set 2 co diem moi",
  replaced[1].formScore,
  100,
);
check(
  "set khac khong doi",
  replaced[0].cleanReps,
  10,
);
check(
  "set chua ton tai -> them vao cuoi",
  replaceSet(threeSets, { setNumber: 4, totalReps: 5 }).length,
  4,
);

console.log("  -- aggregateFormScore (diem bai lay lan tap cuoi cung)");
check(
  "trung binh 80/100/95",
  aggregateFormScore([
    { formScore: 80 },
    { formScore: 100 },
    { formScore: 95 },
  ]),
  92,
);
check(
  "set khong co diem -> bo qua",
  aggregateFormScore([{ formScore: 80 }, { formScore: null }]),
  80,
);
check(
  "khong set nao co diem -> null",
  aggregateFormScore([{ formScore: null }]),
  null,
);
check(
  "diem bai lay set vua tap lai",
  aggregateFormScore(replaced.map((s) => ({ formScore: s.formScore }))),
  92,
);

console.log("  -- aggregateCounts / aggregateCleanRate");
check(
  "tong so dem",
  aggregateCounts(threeSets),
  { totalReps: 36, cleanReps: 30, totalSeconds: 0, cleanSeconds: 0 },
);
check(
  "% clean bai REPS",
  aggregateCleanRate(threeSets, false),
  83,
);
check(
  "% clean bai HOLD",
  aggregateCleanRate(
    [{ totalSeconds: 40, cleanSeconds: 20 }],
    true,
  ),
  50,
);
check(
  "khong mau -> null",
  aggregateCleanRate([], false),
  null,
);
check(
  "planned HOLD completion includes skipped sets in denominator",
  plannedCompletion({ isHold: true, sets: 3, durationSeconds: 30, setResults: [{ setNumber: 1, cleanSeconds: 20 }, { setNumber: 2, cleanSeconds: 30 }] }),
  56,
);
check(
  "planned REPS completion uses all planned sets",
  plannedCompletion({ sets: 3, reps: 12, setResults: [{ setNumber: 1, cleanReps: 8 }, { setNumber: 2, cleanReps: 10 }] }),
  50,
);
check(
  "extra volume cannot compensate for skipped set",
  plannedCompletion({ isHold: true, sets: 3, durationSeconds: 30, setResults: [{ setNumber: 1, cleanSeconds: 60 }] }),
  33,
);
check(
  "latest redo result replaces earlier result for the set",
  plannedCompletion({ isHold: true, sets: 3, durationSeconds: 30, setResults: [{ setNumber: 1, cleanSeconds: 10 }, { setNumber: 1, cleanSeconds: 30 }] }),
  33,
);

check(
  "setResults.js khong rong",
  setResultsSource.length > 100,
  true,
);

// ============================================================
// 2) Tracker: set moi co setNumber + formScore
// ============================================================
console.log("\n[2] Tracker squat / push-up / hold");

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
 * Load hook tracking vao sandbox de chay duoc trong Node (hook React dung
 * useState/useRef/useCallback/useEffect).
 */
/**
 * Load hook tracking vao sandbox de chay duoc trong Node (hook React dung
 * useState/useRef/useCallback/useEffect).
 *
 * Cac module phu thuoc (usePoseDetection, utils/demoFormIssues) duoc load truoc
 * va expose vao global cua context de tracker goi duoc.
 */
async function loadTracker(fileName) {
  const context = vm.createContext({ ...sandbox, exports: {}, module: {} });

  // Module phu thuoc: usePoseDetection (POSE_LANDMARKS, angleBetween, midpoint).
  const poseSource = readFileSync(
    path.join(root, "src/hooks/usePoseDetection.js"),
    "utf8",
  );
  vm.runInContext(
    poseSource
      .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
      .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
      .replace(/export const (\w+) =/g, "globalThis.$1 =")
      .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
      .replace(/export default function /g, "globalThis.__pose = function "),
    context,
  );
  vm.runInContext(
    "var POSE_LANDMARKS = globalThis.POSE_LANDMARKS, angleBetween = globalThis.angleBetween, midpoint = globalThis.midpoint;",
    context,
  );

  // Module phu thuoc: utils/demoFormIssues (nguong + tien ich loi theo demo).
  const demoIssuesSource = readFileSync(
    path.join(root, "src/utils/demoFormIssues.js"),
    "utf8",
  );
  vm.runInContext(
    demoIssuesSource
      .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
      .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
      .replace(/export const (\w+) =/g, "globalThis.$1 =")
      .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
      .replace(/export default function /g, "globalThis.__formScore = function "),
    context,
  );
  vm.runInContext(
    "var buildIssueStat = globalThis.buildIssueStat, findIssuesFromDetails = globalThis.findIssuesFromDetails, isCleanRep = globalThis.isCleanRep, issueLabelKeyOf = globalThis.issueLabelKeyOf, mergeIssueStat = globalThis.mergeIssueStat, CLEAN_JOINT_SCORE = globalThis.CLEAN_JOINT_SCORE, CLEAN_REP_SCORE = globalThis.CLEAN_REP_SCORE;",
    context,
  );

  // Module phu thuoc: utils/pose3d.js (goc 3D) + utils/demoScoringSession.js
  // (groupRepsByIndex) — can cho tracker REPS thong nhat.
  for (const [file, exportsVar] of [
    ["src/utils/pose3d.js", "var jointAngle3D = globalThis.jointAngle3D, normalizeFrame = globalThis.normalizeFrame;"],
    ["src/utils/demoScoringSession.js", "var groupRepsByIndex = globalThis.groupRepsByIndex;"],
  ]) {
    const depSource = readFileSync(path.join(root, file), "utf8");
    vm.runInContext(
      depSource
        .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
        .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
        .replace(/export const (\w+) =/g, "globalThis.$1 =")
        .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
        .replace(/export default function /g, "globalThis.__dep = function "),
      context,
    );
    vm.runInContext(exportsVar, context);
  }

  const source = readFileSync(path.join(root, "src/hooks", fileName), "utf8");
  vm.runInContext(
    source
      .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
      .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
      .replace(/export const (\w+) =/g, "globalThis.$1 =")
      .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
      .replace(/export default function /g, "globalThis.__tracker = function "),
    context,
  );
  return vm.runInContext("globalThis.__tracker", context);
}

// ---- 2a) Reps tracker ----
const useRepsTracker = await loadTracker("useRepsTracker.js");
{
  // Bài REPS cần video demo để suy ra khớp chính + biên độ ROM.
  const demoReference = {
    hasReference: true,
    reps: [
      { repIndex: 0, joint: "KNEE", topAngle: 170, bottomAngle: 100, avgAngle: 135 },
      { repIndex: 1, joint: "KNEE", topAngle: 170, bottomAngle: 100, avgAngle: 135 },
    ],
    frames: [],
  };
  const tracker = useRepsTracker({ targetReps: 12, maxSets: 3, demoReference });
  tracker.onFrame(null);
  // Set 1 chua co rep -> ket qua set phai co setNumber = 1.
  const sets = tracker.getSetResults(30);
  const active = sets[sets.length - 1];
  check("reps: set moi co setNumber", active.setNumber, 1);
  check("reps: set moi co formScore (null khi chua co demo)", active.formScore, null);

  // Sang set 2 -> set moi mang setNumber = 2.
  tracker.nextSet(12);
  const afterNext = tracker.getSetResults(30);
  check(
    "reps: set moi co setNumber = 2",
    afterNext[afterNext.length - 1].setNumber,
    2,
  );
  check("reps: completedSets co 1 set", tracker.getSetResults(30).length, 2);

  // restore() khi tap lai set 1 -> setNumber = 1 va loi form cu bi xoa.
  tracker.restore([], 12, 1, 1);
  check("reps: restore setNumber = 1", tracker.state.setNumber, 1);
  check("reps: restore xoa setReps", tracker.state.setReps, 0);
  check("reps: restore xoa loi form cu", tracker.getFormIssues().length, 0);
}

// ---- 2b) Hold tracker ----
const useHoldTracker = await loadTracker("useHoldTracker.js");
{
  const tracker = useHoldTracker({ targetSeconds: 30, maxSets: 3 });
  const sets = tracker.getSetResults();
  const active = sets[sets.length - 1];
  check("hold: set moi co setNumber", active.setNumber, 1);
  check("hold: set moi co formScore (null khi chua co demo)", active.formScore, null);

  tracker.nextSet(30);
  const afterNext = tracker.getSetResults();
  check(
    "hold: set moi co setNumber = 2",
    afterNext[afterNext.length - 1].setNumber,
    2,
  );

  tracker.restore([], 1, 1);
  check("hold: restore setNumber = 1", tracker.state.setNumber, 1);
  check("hold: restore xoa loi form cu", tracker.getFormIssues().length, 0);
}

// ---- 2c) Tracker REPS khong co demo -> phai chan dem rep ----
{
  const tracker = useRepsTracker({ targetReps: 12, maxSets: 3, demoReference: null });
  check("reps khong demo: canTrack = false", tracker.canTrack, false);
  check("reps khong demo: khong dem rep", tracker.state.reps, 0);
}

// ============================================================
// 3) Luu truong trong source: kiem tra cac diem quan trong
// ============================================================
console.log("\n[3] Source: cac diem bat buoc");

const restPage = readFileSync(
  path.join(root, "src/pages/RestCountdownPage.jsx"),
  "utf8",
);
check("rest: co nut rc-redo-btn", restPage.includes("rc-redo-btn"), true);
check("rest: co handleRedoSet", restPage.includes("handleRedoSet"), true);
check(
  "rest: gui redoSetNumber xuong tracking",
  restPage.includes("redoSetNumber"),
  true,
);
check(
  "rest: go set qua removeSet",
  restPage.includes("removeSet(completedSets, doneSetNumber)"),
  true,
);

const trackingPage = readFileSync(
  path.join(root, "src/pages/PoseTrackingPage.jsx"),
  "utf8",
);
check(
  "tracking: doc redoSetNumber tu state",
  trackingPage.includes("location.state?.redoSetNumber"),
  true,
);
check(
  "tracking: truyen redoSetNumber cho tracker",
  trackingPage.includes(
    "restore(saved, config.reps, nextSetNumber, redoSetNumber, issueSnapshot)",
  ),
  true,
);

const viLocale = readFileSync(
  path.join(root, "src/i18n/locales/vi/member.js"),
  "utf8",
);
const enLocale = readFileSync(
  path.join(root, "src/i18n/locales/en/member.js"),
  "utf8",
);
check("i18n vi: co redoSetAction", viLocale.includes("redoSetAction"), true);
check("i18n en: co redoSetAction", enLocale.includes("redoSetAction"), true);
check("i18n vi: co redoSetHint", viLocale.includes("redoSetHint"), true);
check("i18n en: co redoSetHint", enLocale.includes("redoSetHint"), true);

// ============================================================
console.log("\n=========================================");
console.log("  PASS: " + passes + "   FAIL: " + failures);
console.log("=========================================");
process.exit(failures === 0 ? 0 : 1);
