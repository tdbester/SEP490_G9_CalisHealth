/**
 * Kiem chung luong cham diem theo demo (giai doan 7) co that su duoc dung
 * trong luong that cua member hay khong.
 *
 * Chay: node scripts/verify-demo-integration.mjs
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

let failures = 0;
let passes = 0;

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

const noop = () => {};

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

const sandbox = {
  useState,
  useRef,
  useCallback,
  useEffect,
  console,
  Math,
  Date,
  JSON,
  i18n: { t: (key) => key },
};

/**
 * Load hook tracking vao sandbox.
 *
 * @param {string} fileName - ten file trong src/hooks
 * @param {object} extra - module phu thuoc can expose them globalThis
 * @returns {Function} hook
 */
async function loadTracker(fileName, extra) {
  const context = vm.createContext({ ...sandbox, exports: {}, module: {} });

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

  const formScoreSource = readFileSync(
    path.join(root, "src/utils/formScore.js"),
    "utf8",
  );
  vm.runInContext(
    formScoreSource
      .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
      .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
      .replace(/export const (\w+) =/g, "globalThis.$1 =")
      .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
      .replace(/export default function /g, "globalThis.__formScore = function "),
    context,
  );
  vm.runInContext(
    "var scoreByDeviation = globalThis.scoreByDeviation, scoreByRange = globalThis.scoreByRange;",
    context,
  );

  for (const [file, names] of Object.entries(extra || {})) {
    const source = readFileSync(path.join(root, file), "utf8");
    vm.runInContext(
      source
        .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
        .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
        .replace(/export const (\w+) =/g, "globalThis.$1 =")
        .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
        .replace(/export default function /g, "globalThis.__dep = function "),
      context,
    );
    vm.runInContext(
      "var " + names.map((n) => `${n} = globalThis.${n}`).join(", ") + ";",
      context,
    );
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

// ============================================================
// 1) Luong that cua member: PoseTrackingPage goi gi khi chuyen set?
// ============================================================
console.log("\n[1] Luong that cua member (PoseTrackingPage)");

const trackingPage = readFileSync(
  path.join(root, "src/pages/PoseTrackingPage.jsx"),
  "utf8",
);

// Member chuyen set qua man nghi -> khoi phuc bang `restore(...)`.
// `nextSet()` KHONG duoc goi trong luong that cua member.
check(
  "member KHONG goi nextSet() khi sang set moi",
  /nextSet\(/.test(trackingPage),
  false,
);
check(
  "member khoi phuc set bang restore(...)",
  trackingPage.includes("restore(saved, config.reps, nextSetNumber, redoSetNumber)"),
  true,
);

// ============================================================
// 2) Tracker: set moi co dung diem demo khong?
// ============================================================
console.log("\n[2] Tracker: getSetResults() lay diem tu demo hay rule?");

const squatSource = readFileSync(
  path.join(root, "src/hooks/useSquatTracker.js"),
  "utf8",
);
const pushUpSource = readFileSync(
  path.join(root, "src/hooks/usePushUpTracker.js"),
  "utf8",
);
const holdSource = readFileSync(
  path.join(root, "src/hooks/useHoldTracker.js"),
  "utf8",
);

// getSetResults() la noi gui diem len server -> phai dung diem demo neu co.
const squatGetSetResults = squatSource.slice(
  squatSource.indexOf("const getSetResults = useCallback"),
  squatSource.indexOf("const getSetResults = useCallback") + 1400,
);
const pushUpGetSetResults = pushUpSource.slice(
  pushUpSource.indexOf("const getSetResults = useCallback"),
  pushUpSource.indexOf("const getSetResults = useCallback") + 1400,
);
const holdGetSetResults = holdSource.slice(
  holdSource.indexOf("const getSetResults = useCallback"),
  holdSource.indexOf("const getSetResults = useCallback") + 1400,
);

check(
  "squat: getSetResults() DUNG diem demo",
  squatGetSetResults.includes("takeSetScore"),
  true,
);
check(
  "pushup: getSetResults() DUNG diem demo",
  pushUpGetSetResults.includes("takeSetScore"),
  true,
);
check(
  "hold: getSetResults() DUNG diem demo",
  holdGetSetResults.includes("takeHoldPoseScore"),
  true,
);

// ============================================================
// 3) RepCounter co reset giua cac set khong?
// ============================================================
// `takeSetScore()` reset `repCounter` (rep nao cua demo se so sanh).
// Neu tracker khong goi `takeSetScore()` khi ket thuc set -> repCounter
// tang lien tuc -> set 2 se so sanh voi rep demo thu 2 (sai).
console.log("\n[3] Rep counter reset giua cac set");

const demoSessionSource = readFileSync(
  path.join(root, "src/utils/demoScoringSession.js"),
  "utf8",
);
check(
  "takeSetScore() reset repCounter",
  /function takeSetScore\(\)[\s\S]{0,400}repCounter = 0/.test(demoSessionSource),
  true,
);
check(
  "takeHoldPoseResult() reset buffer",
  /function takeHoldPoseResult\(\)[\s\S]{0,600}buffer = \[\]/.test(demoSessionSource),
  true,
);
const peekHoldPoseBody = demoSessionSource.slice(
  demoSessionSource.indexOf("function peekHoldPoseScore"),
  demoSessionSource.indexOf("function reset"),
);
check(
  "peekHoldPoseScore() KHONG reset buffer",
  /buffer = \[\]/.test(peekHoldPoseBody),
  false,
);

// `restore()` la ham khoi phuc set moi -> phai reset phien cham diem.
const squatRestore = squatSource.slice(
  squatSource.indexOf("const restore = useCallback"),
  squatSource.indexOf("const restore = useCallback") + 1600,
);
const pushUpRestore = pushUpSource.slice(
  pushUpSource.indexOf("const restore = useCallback"),
  pushUpSource.indexOf("const restore = useCallback") + 1600,
);
check(
  "squat: restore() reset phien cham diem demo",
  /demoSession\??\.reset\(\)/.test(squatRestore),
  true,
);
check(
  "pushup: restore() reset phien cham diem demo",
  /demoSession\??\.reset\(\)/.test(pushUpRestore),
  true,
);
const holdRestore = holdSource.slice(
  holdSource.indexOf("const restore = useCallback"),
  holdSource.indexOf("const restore = useCallback") + 1600,
);
check(
  "hold: restore() reset phien cham diem demo",
  /demoSession\??\.reset\(\)/.test(holdRestore),
  true,
);

console.log("\n============================================================");
console.log(`Ket qua: ${passes} PASS, ${failures} FAIL`);
console.log("============================================================");
if (failures > 0) process.exitCode = 1;
