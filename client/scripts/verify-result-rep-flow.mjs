import { readFileSync } from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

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
  const proxy = new Proxy({}, {
    get: (_t, k) => cell.v[k],
    set: (_t, k, v) => { cell.v = { ...cell.v, [k]: v }; return true; },
    has: (_t, k) => k in cell.v,
    ownKeys: () => Reflect.ownKeys(cell.v),
    getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
  });
  const set = (u) => { cell.v = typeof u === "function" ? u(cell.v) : u; };
  return [proxy, set];
}
const useRef = (i) => ({ current: i });
const useCallback = (f) => f;
const useEffect = noop;
const useMemo = (f) => f();

const sandbox = {
  useState, useRef, useCallback, useEffect, useMemo,
  console, Math, Date, JSON, Set, Map, Number, Array,
  i18n: { t: (k) => k },
};

async function loadTracker(fileName) {
  const context = vm.createContext({ ...sandbox, exports: {}, module: {} });
  for (const [file, exportsVar] of [
    ["src/utils/pose3d.js", "var jointAngle3D = globalThis.jointAngle3D, normalizeFrame = globalThis.normalizeFrame;"],
    ["src/utils/demoScoringSession.js", "var groupRepsByIndex = globalThis.groupRepsByIndex;"],
    ["src/utils/demoFormIssues.js", "var buildIssueStat = globalThis.buildIssueStat, findIssuesFromDetails = globalThis.findIssuesFromDetails, isCleanRep = globalThis.isCleanRep, issueLabelKeyOf = globalThis.issueLabelKeyOf, mergeIssueStat = globalThis.mergeIssueStat;"],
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

const useRepsTracker = await loadTracker("useRepsTracker.js");

/**
 * Tao frame 3D mo phong nguoi dang cong vai theo goc.
 *
 * @param {number} kneeBend
 * @returns {Array}
 */
function makeBody(kneeBend) {
  const lm = new Array(33).fill(null).map(() => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  const set = (i, x, y, z) => { lm[i] = { x, y, z, visibility: 1 }; };
  set(11, -0.1, -0.3, 0); set(12, 0.1, -0.3, 0);
  set(23, -0.1, 0, 0); set(24, 0.1, 0, 0);
  set(25, -0.1, 0.4, kneeBend); set(26, 0.1, 0.4, kneeBend);
  set(27, -0.1, 0.8, 0); set(28, 0.1, 0.8, 0);
  set(13, -0.2, -0.1, 0); set(14, 0.2, -0.1, 0);
  set(15, -0.2, 0.1, 0); set(16, 0.2, 0.1, 0);
  return lm;
}

// Demo cua CM: KNEE ROM 170 (dinh) -> 100 (day), bien do 70 do.
const demoReference = {
  hasReference: true,
  reps: [
    { repIndex: 0, joint: "KNEE", topAngle: 170, bottomAngle: 100, avgAngle: 135 },
    { repIndex: 1, joint: "KNEE", topAngle: 170, bottomAngle: 100, avgAngle: 135 },
  ],
  frames: [],
};

/**
 * Diem MOT rep: xuong day ROM roi quay lai dinh.
 *
 * @param {object} tracker
 * @param {number} reps
 * @param {number} deepBend
 */
function doReps(tracker, reps, deepBend) {
  for (let r = 0; r < reps; r += 1) {
    for (let i = 0; i < 4; i += 1) tracker.onFrame(null, makeBody(deepBend), i);
    for (let i = 0; i < 4; i += 1) tracker.onFrame(null, makeBody(0), i);
  }
}

console.log("\n[1] Nguoi tap co ROM KHAC demo (dang bai ve) -> rep PHAI duoc tinh la SACH");

const t1 = useRepsTracker({ targetReps: 5, maxSets: 3, demoReference });
doReps(t1, 5, 0.15);
const s1 = t1.getSetResults(30);
console.log("      totalReps =", s1[0].totalReps, " cleanReps =", s1[0].cleanReps);
check("rep dem duoc", s1[0].totalReps, 5);
check("rep dat chuan (truoc day = 0)", s1[0].cleanReps, 5);

console.log("\n[2] ROM cua nguoi tap RONG HON demo (bien do nho) -> van phai la rep chuan");

const t2 = useRepsTracker({ targetReps: 5, maxSets: 3, demoReference });
doReps(t2, 5, 0.15);
const s2 = t2.getSetResults(30);
check("rep dat chuan", s2[0].cleanReps, 5);

console.log("\n[3] Ket qua cuoi buoi tap: tong hop phai ra tong so rep");

const t3 = useRepsTracker({ targetReps: 3, maxSets: 3, demoReference });
doReps(t3, 3, 0.15);
const finishedSets = t3.getSetResults(30);
// Man nghi -> quay lai -> set 2.
t3.restore(finishedSets, 3, 2, null);
doReps(t3, 3, 0.15);
const all = t3.getSetResults(30);
const totalReps = all.reduce((sum, set) => sum + (set.totalReps || 0), 0);
const cleanReps = all.reduce((sum, set) => sum + (set.cleanReps || 0), 0);
check("tong rep ca buoi tap = 6", totalReps, 6);
check("tong rep dat chuan = 6 (truoc day = 0)", cleanReps, 6);
check("do chinh xac = 100%", Math.round((cleanReps / totalReps) * 100), 100);

console.log("\n[4] normalizeSets giu nguyen so lieu");

const { normalizeSets } = await import(
  pathToFileURL(path.join(root, "src/utils/setResults.js")).href
);
const normalized = normalizeSets(all);
check("2 set duoc giu", normalized.length, 2);
check("tong rep giu nguyen",
  normalized.reduce((sum, set) => sum + set.totalReps, 0), 6);
check("tong rep sach giu nguyen",
  normalized.reduce((sum, set) => sum + set.cleanReps, 0), 6);

console.log("\n============================================================");
console.log(`Ket qua: ${passes} PASS, ${failures} FAIL`);
console.log("============================================================");
if (failures > 0) process.exit(1);
