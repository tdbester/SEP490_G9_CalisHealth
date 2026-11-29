/**
 * Kiem thu logic dem reps + cham form cho push-up ma khong can camera.
 *
 * Trang thai cham diem MOI: 100% theo video demo (demo-based scoring).
 * - Khong co demo -> `formScore = null` (chua cham duoc).
 * - Co demo -> rep sach khi diem rep so voi demo >= CLEAN_REP_SCORE (85).
 * - Loi form suy ra tu do lech khớp so voi demo (KHONG con cong thuc 4 thanh
 *   phan depth/alignment/control/extension).
 *
 * Chay: node scripts/verify-pushup-tracker.mjs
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
    // Trả về chính khoá i18n -> test kiem tra duoc key loi mong muon.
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

// Nap usePushUpTracker.js
loadModule("../src/hooks/usePushUpTracker.js", {
  buildIssueStat: true,
  findIssuesFromDetails: true,
  isCleanRep: true,
  issueLabelKeyOf: true,
  mergeIssueStat: true,
});

const tracker = vm.runInContext("globalThis.__default", sandbox);

/**
 * Phien cham diem theo demo gia — tra ve diem & chi tiet do lech co dinh.
 *
 * @param {object} options
 * @param {number} options.score - diem cua moi rep
 * @param {Array} options.details - chi tiet do lech theo khớp
 */
function makeDemoSession({ score = 90, details = [] } = {}) {
  return {
    enabled: true,
    pushFrame() {},
    endRep() {
      return { score, details, trajectoryDistance: null };
    },
    takeSetScore() {
      return score;
    },
    peekSetScore() {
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
 * Tao 33 landmark cho push-up o goc may nghieng (side view).
 *
 * @param {number} elbowAngleDeg - goc khu yu tai (0 = thang, 180 = gap nguoc)
 * @param {object} options
 * @param {number} options.wristY - toa do Y cua co tay (px trong anh, 0..1)
 * @param {number} options.shoulderY - toa do Y cua vai (mac dinh = wristY - 0.25).
 * @param {number} options.hipOffsetX - lech X cua khung hong (px). Dung de mo
 *   phong vong lung (than khong thang hang).
 * @param {number} options.visibility
 */
function makePushUpPose(
  elbowAngleDeg,
  { wristY = 0.5, shoulderY = null, hipOffsetX = 0, visibility = 0.95 } = {},
) {
  const lm = new Array(33).fill(null).map(() => ({ x: 0, y: 0, z: 0, visibility: 0 }));

  // Vai -> co tay. `shoulderY` co dinh de do duoc do run cua chuyen dong.
  const wrist = { x: 0.35, y: wristY };
  const shoulder = { x: 0.35, y: shoulderY ?? wristY - 0.25 };

  // Khu yu: goc tai khu yu = elbowAngle.
  // Vai va co tay cung X, cach nhau D. Dat khu yu ngoai tam giac vuong:
  // canh doi = (D/2) / tan(goc/2) -> goc tai khu yu dung bang goc mong muon.
  const rad = (elbowAngleDeg * Math.PI) / 180;
  const span = Math.abs(wrist.y - shoulder.y);
  const opposite = span / 2 / Math.tan(rad / 2);
  const elbow = {
    x: shoulder.x - opposite,
    y: (shoulder.y + wrist.y) / 2,
  };

  lm[L.LS] = { ...shoulder, visibility };
  lm[L.RS] = { ...shoulder, visibility };
  lm[L.LE] = { ...elbow, visibility };
  lm[L.RE] = { ...elbow, visibility };
  lm[L.LW] = { ...wrist, visibility };
  lm[L.RW] = { ...wrist, visibility };

  // Than thang: vai - hong - cot chan deu tren mot duong thang.
  // `hipOffsetX` lech khung hong sang ngang -> than cong (vong lung).
  const hip = { x: 0.35 + hipOffsetX, y: shoulder.y - 0.25 };
  const knee = { x: 0.35, y: shoulder.y - 0.5 };
  const ankle = { x: 0.35, y: shoulder.y - 0.75 };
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
 * Feed mot chuoi frame: goc khu yu + do sau (khoang cach doc vai-co tay).
 */
function feed(t, elbowDeg, wristY, n) {
  for (let i = 0; i < n; i += 1) t.onFrame(makePushUpPose(elbowDeg, { wristY }));
}

// --- 1. Khong co nguoi -> khong dem rep ---------------------------------
let t = tracker({ targetReps: 12 });
for (let i = 0; i < 30; i += 1) t.onFrame([]);
check("khong co nguoi => reps = 0", t.state.reps, 0);
check(
  "khong co nguoi => feedback yeu cau buoc vao khung",
  t.state.lastFeedback,
  "member:tracking.feedback.stepIntoFrame",
);

// --- 1b. KHONG co demo -> formScore = null (chua cham duoc) -------------
check("khong co demo => formScore = null", t.state.formScore, null);

// --- 2. Landmark gia (visibility thap) -> khong dem rep ------------------
t = tracker({ targetReps: 12 });
for (let i = 0; i < 30; i += 1) {
  t.onFrame(makePushUpPose(170, { visibility: 0.2 }));
}
check("landmark visibility thap => reps = 0", t.state.reps, 0);

// --- 3. Mot rep hop le: tay duoi het -> xuong sau -> duoi het -----------
// Tai duoi het: co tay y = 0.75 (xa vai). Xuong sau: co tay y = 0.55.
t = tracker({ targetReps: 12 });
feed(t, 170, 0.75, 6);
feed(t, 130, 0.65, 3);
feed(t, 90, 0.55, 8);
feed(t, 170, 0.75, 6);
check("1 rep hop le => reps = 1", t.state.reps, 1);
check("1 rep hop le => cleanReps = 1", t.state.cleanReps, 1);
check("1 rep hop le => setReps = 1", t.state.setReps, 1);
check("elbow angle cap nhat", t.state.elbowAngle, 170);

// --- 3b. Co demo, diem rep cao -> rep sach ------------------------------
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 95 }) });
feed(t, 170, 0.75, 6);
feed(t, 130, 0.65, 3);
feed(t, 90, 0.55, 8);
feed(t, 170, 0.75, 6);
check("demo diem cao => cleanReps = 1", t.state.cleanReps, 1);
check("demo diem cao => formScore = 95", t.state.formScore, 95);

// --- 3c. Co demo, diem rep thap -> rep KHONG sach ------------------------
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 70 }) });
feed(t, 170, 0.75, 6);
feed(t, 130, 0.65, 3);
feed(t, 90, 0.55, 8);
feed(t, 170, 0.75, 6);
check("demo diem thap => reps = 1", t.state.reps, 1);
check("demo diem thap => cleanReps = 0", t.state.cleanReps, 0);
check("demo diem thap => formScore = 70", t.state.formScore, 70);

// --- 4. Ba rep lien tiep --------------------------------------------------
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 90 }) });
for (let rep = 0; rep < 3; rep += 1) {
  feed(t, 170, 0.75, 5);
  feed(t, 130, 0.65, 3);
  feed(t, 90, 0.55, 8);
  feed(t, 170, 0.75, 5);
}
check("3 rep => reps = 3", t.state.reps, 3);
check("3 rep => cleanReps = 3", t.state.cleanReps, 3);
check("repsLeft = 12 - 3", t.state.repsLeft, 9);

// --- 5. Rep nong: van dem, tinh sach theo DIEM DEMO ---------------------
// Luu y: khong con cong thuc rieng cho push-up -> "rep sach" chi duoc quyet
// dinh boi diem so sanh voi demo. Rep nong van duoc dem (nhip chuyen pha).
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 90 }) });
feed(t, 170, 0.75, 5);
feed(t, 140, 0.72, 3);
feed(t, 130, 0.70, 4);
feed(t, 170, 0.75, 5);
check("rep nong => reps = 1", t.state.reps, 1);
check("rep nong => cleanReps theo diem demo (90)", t.state.cleanReps, 1);

// 5b. Cung rep do nhung demo diem thap -> khong sach.
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 60 }) });
feed(t, 170, 0.75, 5);
feed(t, 140, 0.72, 3);
feed(t, 130, 0.70, 4);
feed(t, 170, 0.75, 5);
check("rep nong + demo diem thap => cleanReps = 0", t.state.cleanReps, 0);

// --- 6. getSetResults tra ve set hien tai --------------------------------
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 88 }) });
feed(t, 170, 0.75, 5);
feed(t, 130, 0.65, 3);
feed(t, 90, 0.55, 8);
feed(t, 170, 0.75, 6);
const setResults = t.getSetResults();
check("getSetResults co 1 set", setResults.length, 1);
check("set totalReps = 1", setResults[0].totalReps, 1);
check("set cleanReps = 1", setResults[0].cleanReps, 1);
check("set totalSeconds > 0", setResults[0].totalSeconds > 0, true);
check("set formScore = diem demo", setResults[0].formScore, 88);

// --- 6b. Khong co demo -> set formScore = null --------------------------
t = tracker({ targetReps: 12 });
feed(t, 170, 0.75, 5);
feed(t, 130, 0.65, 3);
feed(t, 90, 0.55, 8);
feed(t, 170, 0.75, 5);
check("set khong demo => formScore = null", t.getSetResults()[0].formScore, null);

// --- 7. nextSet chuyen set, giu tong reps --------------------------------
t.nextSet(12);
check("sau nextSet: setNumber = 2", t.state.setNumber, 2);
check("sau nextSet: setReps reset 0", t.state.setReps, 0);
check("sau nextSet: reps tong giu nguyen", t.state.reps, 1);
check("sau nextSet: completedSets = 1", t.getSetResults().length, 2);

// --- 8. Loi form suy ra tu DO LECH SO VOI DEMO ---------------------------
// KHONG con cong thuc rieng cho push-up (depth/alignment/control/extension).
// Chi tiet do lech do `demoSession` cung cap.

// 8a. Demo khong lech khop nao -> khong co loi form.
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 95, details: [] }) });
feed(t, 170, 0.75, 5);
feed(t, 130, 0.65, 3);
feed(t, 90, 0.55, 8);
feed(t, 170, 0.75, 5);
check("demo khong lech => issueStats rong", t.getIssueStats().length, 0);
check("demo khong lech => khong co loi form", t.getFormIssues().length, 0);

// 8b. Khop lech -> ghi loi theo KHOP.
t = tracker({
  targetReps: 12,
  demoSession: makeDemoSession({
    score: 70,
    details: [
      { joint: "ELBOW", score: 40, measured: 130, target: 100, deviation: 30 },
      { joint: "HIP", score: 95, measured: 170, target: 168, deviation: 2 },
    ],
  }),
});
feed(t, 170, 0.75, 5);
feed(t, 130, 0.65, 3);
feed(t, 90, 0.55, 8);
feed(t, 170, 0.75, 5);
const elbowIssues = t.getFormIssues();
check("demo lech khu yu => ghi 1 loi form", elbowIssues.length, 1);
check(
  "demo lech khu yu => loi theo khớp ELBOW",
  elbowIssues.includes("member:tracking.formIssues.jointElbow"),
  true,
);

// 8c. So lieu do cho man Form correction dung gia tri do cua demo.
const elbowStats = t.getIssueStats();
check("co so lieu do loi", elbowStats.length, 1);
check("khoa loi = khop (elbow)", elbowStats[0].key, "elbow");
check("khop do = khu yu", elbowStats[0].joint, "ELBOW");
check("gia tri do = goc do cua nguoi tap", elbowStats[0].measured, 130);
check("gia tri muc tieu = goc cua demo", elbowStats[0].target, 100);
check("so lan bi loi = 1", elbowStats[0].occurrences, 1);

// 8d. 2 rep -> occurrences = 2, measured giu gia tri "xau nhat".
t = tracker({
  targetReps: 12,
  demoSession: makeDemoSession({
    score: 70,
    details: [
      { joint: "ELBOW", score: 40, measured: 130, target: 100, deviation: 30 },
    ],
  }),
});
for (let rep = 0; rep < 2; rep += 1) {
  feed(t, 170, 0.75, 5);
  feed(t, 130, 0.65, 3);
  feed(t, 90, 0.55, 8);
  feed(t, 170, 0.75, 5);
}
const elbowStats2 = t.getIssueStats();
check("2 rep => occurrences = 2", elbowStats2[0].occurrences, 2);
check("measured giu gia tri xau nhat", elbowStats2[0].measured, 130);

// 8e. Khong co demo -> KHONG ghi loi form (khong co du lieu so sanh).
t = tracker({ targetReps: 12 });
feed(t, 170, 0.75, 5);
feed(t, 130, 0.65, 3);
feed(t, 90, 0.55, 8);
feed(t, 170, 0.75, 5);
check("khong demo => khong ghi loi form", t.getFormIssues().length, 0);
check("khong demo => khong co so lieu do", t.getIssueStats().length, 0);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} test passed`);
if (failed.length) process.exit(1);
