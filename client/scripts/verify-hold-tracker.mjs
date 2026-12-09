/**
 * Kiem thu logic cham form + dem giay giu cho bai HOLD ma khong can camera.
 * Chay: node scripts/verify-hold-tracker.mjs
 *
 * Trang thai cham diem MOI: 100% theo video demo (demo-based scoring).
 * - Khong co demo -> `formScore = null` (chua cham duoc), khong dung cong thuc.
 * - Co demo -> tung frame duoc so sanh truc tiep voi tu the cua demo
 *   (`demoSession.scoreFrame`).
 *   - Vào trạng thái sạch ở 45 điểm ổn định 0,3s; duy trì ở 40 điểm.
 *   - `cleanSeconds` = thời gian được tracker ghi nhận sạch.
 *   - Set đạt khi đủ thời lượng tổng và ceil(70% mục tiêu) giây sạch.
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";

const noop = () => {};

/**
 * useState gia: gia tri tra ve la Proxy doc truc tiep tu o nho,
 * nen test doc state sau khi hook goi setState se thay gia tri moi.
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

const sandbox = {
  useState,
  useRef,
  useCallback,
  useEffect,
  console,
  Math,
  Date,
  JSON,
  i18n: {
    t: (key) => key,
  },
};
vm.createContext(sandbox);

/** Nap 1 module ESM vao sandbox (bo phan `import`/`export`). */
function loadModule(file, globals = {}) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  vm.runInContext(
    source
      .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
      .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
      .replace(/export const (\w+) =/g, "globalThis.$1 =")
      .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
      .replace(/export default function /g, "globalThis.__default = function ")
      .replace(/export default /, "globalThis.__default = "),
    sandbox,
  );
  const names = Object.keys(globals);
  if (names.length) {
    vm.runInContext(
      `var ${names.map((n) => `${n} = globalThis.${n}`).join(", ")};`,
      sandbox,
    );
  }
}

// Nap usePoseDetection.js de co POSE_LANDMARKS / angleBetween / midpoint.
loadModule("../src/hooks/usePoseDetection.js", {
  POSE_LANDMARKS: true,
  angleBetween: true,
  midpoint: true,
});

// Nap utils/demoFormIssues.js (nguong + tien ich phat hien loi theo demo).
loadModule("../src/utils/demoFormIssues.js", {
  buildIssueStat: true,
  findIssuesFromDetails: true,
  isCleanRep: true,
  issueLabelKeyOf: true,
  mergeIssueStat: true,
  CLEAN_JOINT_SCORE: true,
  CLEAN_REP_SCORE: true,
});

// Nap useHoldTracker.js
loadModule("../src/hooks/useHoldTracker.js", {
  buildIssueStat: true,
  findIssuesFromDetails: true,
  issueLabelKeyOf: true,
  mergeIssueStat: true,
  CLEAN_JOINT_SCORE: true,
});

const tracker = vm.runInContext("globalThis.__default", sandbox);

/**
 * Phien cham diem theo demo gia — luon tra diem & chi tiet do lech co dinh.
 *
 * @param {object} options
 * @param {number} options.score - diem cua moi frame
 * @param {Array} options.details - chi tiet do lech theo khớp
 */
function makeDemoSession({ score = 90, details = [] } = {}) {
  return {
    enabled: true,
    pushFrame() {},
    scoreFrame() {
      return { score, details };
    },
    peekHoldPoseScore() {
      return score;
    },
    takeHoldPoseScore() {
      return score;
    },
    reset() {},
    getLastRepDetails: () => details,
  };
}

const L = {
  LS: 11, RS: 12, LE: 13, RE: 14, LW: 15, RW: 16,
  LH: 23, RH: 24, LK: 25, RK: 26, LA: 27, RA: 28,
};

/**
 * Tao 33 landmark cho bai HOLD o goc may nghieng (side view).
 *
 * Bieu dien co the NAM NGANG trong anh (nhu plank): vai va co chan cung cao.
 * Hong o giua duong thai, lech `hipDrop` theo truc Y:
 *   - `hipDrop > 0` -> hong thap hon duong thai (vong lung).
 *   - `hipDrop < 0` -> hong cao hon duong thai (vong lung nguoc).
 *
 * `bodyAngleDeg` la goc than tai hong (vai-hop-goi). Khi do lech goc can
 * nghien vo duong thai de goc do dung gia tri truyen vao.
 *
 * @param {number} bodyAngleDeg - goc than tai hong (vai-hop-goi)
 * @param {object} options
 * @param {number} options.visibility
 * @param {number} options.hipDrop - do lech Y cua hong so voi duong than.
 * @param {boolean} options.vertical - co than DUNG trong anh (L-sit, dung tay)
 *        thay vi nam ngang. Khi do khong suy ra vong lung du goc be.
 */
function makeHoldPose(bodyAngleDeg, { visibility = 0.95, hipDrop = 0, vertical = false } = {}) {
  const lm = new Array(33).fill(null).map(() => ({ x: 0, y: 0, z: 0, visibility: 0 }));

  // Co than nam ngang: vai (trai) -> co chan (phai).
  const shoulder = { x: 0.30, y: 0.50 };
  const ankle = { x: 0.70, y: 0.50 };

  // Hong o giua duong thai, lech `hipDrop` theo truc Y (y lon hon = thap hon).
  const hip = { x: 0.50, y: 0.50 + hipDrop };

  // Goc tai hip giua vector (vai - hong) va (goi - hong) = bodyAngleDeg.
  const v1 = { x: shoulder.x - hip.x, y: shoulder.y - hip.y };
  const rad = (bodyAngleDeg * Math.PI) / 180;
  const legLength = 0.15;
  const v2 = {
    x: (v1.x * Math.cos(rad) + v1.y * Math.sin(rad)) * legLength,
    y: (-v1.x * Math.sin(rad) + v1.y * Math.cos(rad)) * legLength,
  };
  const knee = { x: hip.x + v2.x, y: hip.y + v2.y };

  // Co than DUNG: xoay toan bo khung quanh vai 90 do nguoc chieu kim dong ho.
  if (vertical) {
    const rotate = (point) => ({
      x: shoulder.x + (point.y - shoulder.y),
      y: shoulder.y - (point.x - shoulder.x),
    });
    const rotatedHip = rotate(hip);
    const rotatedKnee = rotate(knee);
    const rotatedAnkle = rotate(ankle);
    hip.x = rotatedHip.x;
    hip.y = rotatedHip.y;
    knee.x = rotatedKnee.x;
    knee.y = rotatedKnee.y;
    ankle.x = rotatedAnkle.x;
    ankle.y = rotatedAnkle.y;
  }

  lm[L.LS] = { ...shoulder, visibility };
  lm[L.RS] = { ...shoulder, visibility };
  lm[L.LH] = { ...hip, visibility };
  lm[L.RH] = { ...hip, visibility };
  lm[L.LK] = { ...knee, visibility };
  lm[L.RK] = { ...knee, visibility };
  lm[L.LA] = { ...ankle, visibility };
  lm[L.RA] = { ...ankle, visibility };
  return lm;
}

const results = [];
function check(name, actual, expected) {
  const ok = actual === expected;
  results.push({ name, actual, expected, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: actual=${actual} expected=${expected}`);
}

/**
 * Feed mot chuoi frame. Moi frame them `frameMs` ms vao dong ho.
 */
function feed(t, bodyAngleDeg, frameCount, frameMs = 100, options = {}) {
  let clock = t.state.__clock ?? 0;
  for (let i = 0; i < frameCount; i += 1) {
    clock += frameMs;
    t.onFrame(makeHoldPose(bodyAngleDeg, options), clock);
  }
  t.state.__clock = clock;
}

// --- 1. Khong co nguoi -> dong ho dung, khong tinh gia ---------------------
let t = tracker({ targetSeconds: 10 });
for (let i = 0; i < 10; i += 1) t.onFrame([], i * 100);
check("khong co nguoi => holdSeconds = 0", t.state.holdSeconds, 0);
check("khong co nguoi => cleanSeconds = 0", t.state.cleanSeconds, 0);
check(
  "khong co nguoi => feedback yeu cau buoc vao khung",
  t.state.lastFeedback,
  "member:tracking.feedback.stepIntoFrame",
);

// --- 1b. KHONG co demo -> formScore = null (chua cham duoc) ---------------
check("khong co demo => formScore = null", t.state.formScore, null);

// --- 2. Giu dung tu the: cleanSeconds tang theo thoi gian -----------------
t = tracker({ targetSeconds: 30, demoSession: makeDemoSession({ score: 100 }) });
feed(t, 172, 100); // 100 frame x 100ms = 10s
check("giu tot => cleanSeconds = 10", Math.round(t.state.cleanSeconds), 10);
check("giu tot => dirtySeconds = 0", Math.round(t.state.dirtySeconds), 0);
check("giu tot => setComplete = false", t.state.setComplete, false);
check("giu tot => formScore = 100", t.state.formScore, 100);
check("giu tot => overTime = false", t.state.overTime, false);

// --- 3. Set dat muc tieu khi cleanSeconds du targetSeconds -----------------
t = tracker({ targetSeconds: 5, demoSession: makeDemoSession({ score: 100 }) });
feed(t, 172, 60); // 6s giu tot
check("cleanSeconds >= target => setComplete = true", t.state.setComplete, true);
check("holdSeconds = 6", Math.round(t.state.holdSeconds), 6);

// --- 4. Diem frame thap -> KHONG tinh vao cleanSeconds ----------------------
t = tracker({ targetSeconds: 5, demoSession: makeDemoSession({ score: 40 }) });
feed(t, 172, 60);
check("diem thap => cleanSeconds = 0", Math.round(t.state.cleanSeconds), 0);
check("diem thap => dirtySeconds = 6", Math.round(t.state.dirtySeconds), 6);
check("diem thap => setComplete = false", t.state.setComplete, false);
check("diem thap => formScore = 40", t.state.formScore, 40);

// --- 5. Tong thoi gian du ma giu sai => VAN chua dat -----------------------
t = tracker({ targetSeconds: 5, demoSession: makeDemoSession({ score: 40 }) });
feed(t, 172, 60);
check("giu sai 6s => holdSeconds = 6", Math.round(t.state.holdSeconds), 6);
check("giu sai 6s => setComplete = false", t.state.setComplete, false);

// --- 6. KHONG co demo -> khong cham duoc, khong tinh cleanSeconds ---------
t = tracker({ targetSeconds: 5 });
feed(t, 172, 20);
check("khong co demo => cleanSeconds = 0", Math.round(t.state.cleanSeconds), 0);
check("khong co demo => formScore = null", t.state.formScore, null);
check("khong co demo => setComplete = false", t.state.setComplete, false);

// --- 7. Ghi nhan loi form suy ra tu DO LECH SO VOI DEMO --------------------
// Chi tiet do lech do `demoSession.scoreFrame()` cung cap.
const demoDetails = [
  { joint: "HIP", score: 40, measured: 140, target: 170, deviation: 30 },
];
t = tracker({ targetSeconds: 5, demoSession: makeDemoSession({ score: 40, details: demoDetails }) });
feed(t, 140, 20, 100, { hipDrop: 0.05 });
const issues = t.getFormIssues();
check("ghi nhan loi khi lech so voi demo", issues.length, 1);
// Loi form luu theo MA KHOP (chua dich) -> man "Sua tu the" dich lai theo
// ngon ngu dang chon, nen doi ngon ngu giua buoi tap khong bi "dong bang".
check(
  "loi luu theo ma khớp HIP",
  issues[0],
  "HIP",
);
const stats = t.getIssueStats();
check("co so lieu do loi", stats.length, 1);
check("measured = goc do cua nguoi giu", stats[0].measured, 140);
check("target = goc cua demo", stats[0].target, 170);
check("key = hip", stats[0].key, "hip");
check(
  "feedback bao vong lung khi hong tut",
  t.state.lastFeedback,
  "member:tracking.feedback.hipSag",
);

// --- 8. KHONG co demo -> khong ghi loi form --------------------------------
t = tracker({ targetSeconds: 5 });
feed(t, 140, 20, 100, { hipDrop: 0.05 });
check("khong demo => khong ghi loi form", t.getFormIssues().length, 0);
check("khong demo => khong co so lieu do", t.getIssueStats().length, 0);

// --- 9. getSetResults tra cleanSeconds that -------------------------------
t = tracker({ targetSeconds: 30, demoSession: makeDemoSession({ score: 100 }) });
feed(t, 172, 100); // 10s giu tot
const setResults = t.getSetResults();
check("getSetResults co 1 set", setResults.length, 1);
check("set totalSeconds = 10", setResults[0].totalSeconds, 10);
check("set cleanSeconds = 10 (thoi gian giu dung)", setResults[0].cleanSeconds, 10);
check("set formScore = diem demo", setResults[0].formScore, 100);

// --- 10. nextSet chuyen set va giu tong so set da hoan thanh --------------
t = tracker({ targetSeconds: 30, demoSession: makeDemoSession({ score: 100 }) });
feed(t, 172, 100);
t.nextSet(30);
check("sau nextSet: setNumber = 2", t.state.setNumber, 2);
check("sau nextSet: cleanSeconds reset 0", Math.round(t.state.cleanSeconds), 0);
check("sau nextSet: completedSets = 1", t.getSetResults().length, 2);
check("sau nextSet: set complete truoc do = 10s", t.getSetResults()[0].cleanSeconds, 10);

// --- 11. restore sau khi member quay lai tu man nghi ------------------------
t = tracker({ targetSeconds: 30 });
t.restore([{ totalReps: 0, cleanReps: 0, totalSeconds: 30, cleanSeconds: 25 }], 2);
check("restore: setNumber = 2", t.state.setNumber, 2);
check("restore: completedSetCount = 1", t.state.completedSetCount, 1);
check("restore: cleanSeconds reset 0", Math.round(t.state.cleanSeconds), 0);

// --- 12. Canh bao giu qua lau ma tu the chua dung -------------------------
t = tracker({ targetSeconds: 5, demoSession: makeDemoSession({ score: 40 }) });
feed(t, 172, 100); // 10s giu sai -> > 5 * 1.5 = 7.5s
check("giu qua lau => overTime = true", t.state.overTime, true);
check("giu qua lau => setComplete = false", t.state.setComplete, false);

// --- 13. 70% clean target, full hold duration, and hysteresis -------------
let score = 60;
const changingDemo = makeDemoSession();
changingDemo.scoreFrame = () => ({ score, details: [] });
t = tracker({ targetSeconds: 10, demoSession: changingDemo });
feed(t, 172, 76);
check("70% clean must not finish before full duration", t.state.setComplete, false);
score = 10;
feed(t, 172, 30);
check("full duration with 70% clean qualifies", t.state.setComplete, true);
score = 60;
t.reset(10);
feed(t, 172, 10);
score = 41;
const cleanBefore = t.state.cleanSeconds;
feed(t, 172, 10);
check("score 41 maintains an established clean hold", t.state.cleanSeconds > cleanBefore + 0.9, true);
score = 10;
feed(t, 172, 10);
const afterDrop = t.state.cleanSeconds;
feed(t, 172, 10);
check("persistent bad form stops clean time", t.state.cleanSeconds, afterDrop);
t.onFrame([], 10000);
score = 41;
feed(t, 172, 10);
check("lost body resets clean entry threshold", t.state.cleanSeconds, afterDrop);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} test passed`);
if (failed.length) process.exit(1);
