/**
 * Kiểm thử logic đếm reps squat mà không cần camera.
 *
 * Trang thái chấm điểm MỚI: 100% theo video demo (demo-based scoring).
 * - Không có demo -> `formScore = null` (chưa chấm được), KHÔNG phải 100.
 * - Có demo -> rep sạch khi điểm rep so với demo >= CLEAN_REP_SCORE (85).
 * - Lỗi form suy ra từ độ lệch khớp so với demo.
 *
 * Chạy: node scripts/verify-squat-tracker.mjs
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";

const noop = () => {};

/**
 * useState giả: giá trị trả về là Proxy đọc trực tiếp từ ô nhớ,
 * nên test đọc state sau khi hook gọi setState sẽ thấy giá trị mới.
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
    // Trả về chính khoá i18n -> test kiểm tra được key lỗi mong muốn.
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

// Nạp usePoseDetection.js để có POSE_LANDMARKS / angleBetween / midpoint.
loadModule("../src/hooks/usePoseDetection.js", {
  POSE_LANDMARKS: true,
  angleBetween: true,
  midpoint: true,
});

// Nạp utils/demoFormIssues.js (nguong + tien ich phat hien loi theo demo).
loadModule("../src/utils/demoFormIssues.js", {
  buildIssueStat: true,
  findIssuesFromDetails: true,
  isCleanRep: true,
  issueLabelKeyOf: true,
  mergeIssueStat: true,
  CLEAN_JOINT_SCORE: true,
  CLEAN_REP_SCORE: true,
});

// Nạp useSquatTracker.js
loadModule("../src/hooks/useSquatTracker.js", {
  buildIssueStat: true,
  findIssuesFromDetails: true,
  isCleanRep: true,
  issueLabelKeyOf: true,
  mergeIssueStat: true,
});

const tracker = vm.runInContext("globalThis.__default", sandbox);

/**
 * Phiên chấm điểm theo demo giả — trả về điểm & chi tiết độ lệch cố định.
 *
 * @param {object} options
 * @param {number} options.score - điểm của mỗi rep
 * @param {Array} options.details - chi tiết độ lệch theo khớp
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
  LS: 11, RS: 12, LH: 23, RH: 24, LK: 25, RK: 26, LA: 27, RA: 28,
};

/**
 * Tạo 33 landmark sao cho góc hip-knee-ankle đúng bằng góc yêu cầu.
 *
 * Hình học:
 *  - Cẳng chân LUÔN thẳng xuống (cổ chân ngay dưới gối).
 *  - Đùi xoay quanh gối để tạo góc hip-knee-ankle mong muốn.
 *  - Vai nằm trên đường thẳng ankle -> hông nên khi `torsoBend = 0` thì góc
 *    thân ~180° (lưng thẳng) ở MỌI vị trí của rep.
 *
 * @param {number} kneeAngleDeg - góc hip-knee-ankle (độ)
 * @param {object} options
 * @param {number} options.visibility
 * @param {number} options.torsoBend - độ gật lưng (0 = thẳng, > 0 = gật về trước)
 */
function makePose(kneeAngleDeg, { visibility = 0.95, torsoBend = 0 } = {}) {
  const knee = { x: 0.5, y: 0.72 };
  const legLen = 0.22;
  const ankle = { x: knee.x, y: knee.y + legLen };
  // Xoay đùi quanh gối để tạo góc hip-knee-ankle mong muốn.
  const phi = (180 - kneeAngleDeg) * (Math.PI / 180);
  const hip = {
    x: knee.x + Math.sin(phi) * legLen,
    y: knee.y - Math.cos(phi) * legLen,
  };
  // Vai trên đường thẳng ankle -> hông (giữ lưng thẳng).
  const shoulder = {
    x: hip.x + (hip.x - ankle.x) * 0.8,
    y: hip.y + (hip.y - ankle.y) * 0.8,
  };
  const lm = new Array(33).fill(null).map(() => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  lm[L.LH] = { ...hip, visibility };
  lm[L.RH] = { ...hip, visibility };
  lm[L.LK] = { ...knee, visibility };
  lm[L.RK] = { ...knee, visibility };
  lm[L.LA] = { ...ankle, visibility };
  lm[L.RA] = { ...ankle, visibility };
  // `torsoBend` dịch vai về phía trước để tạo lưng gật.
  lm[L.LS] = { x: shoulder.x - 0.05 - torsoBend * 0.3, y: shoulder.y, visibility };
  lm[L.RS] = { x: shoulder.x + 0.05 - torsoBend * 0.3, y: shoulder.y, visibility };
  return lm;
}

const results = [];
function check(name, actual, expected) {
  const ok = actual === expected;
  results.push({ name, actual, expected, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: actual=${actual} expected=${expected}`);
}

const feed = (t, deg, n) => {
  for (let i = 0; i < n; i += 1) t.onFrame(makePose(deg));
};

/** Feed 1 chuoi frame voi tham so tuy chon. */
const feedWith = (t, deg, n, options) => {
  for (let i = 0; i < n; i += 1) t.onFrame(makePose(deg, options));
};

// --- 1. Không có người -> không đếm rep -------------------------------
let t = tracker({ targetReps: 12 });
for (let i = 0; i < 30; i += 1) t.onFrame([]);
check("không có người => reps = 0", t.state.reps, 0);
check(
  "không có người => feedback yêu cầu bước vào khung",
  t.state.lastFeedback,
  "member:tracking.feedback.stepIntoFrame",
);

// --- 1b. KHÔNG có demo -> formScore = null (chưa chấm được) ------------
check("không có demo => formScore = null", t.state.formScore, null);

// --- 2. Landmark giả (visibility thấp) -> không đếm rep ----------------
t = tracker({ targetReps: 12 });
for (let i = 0; i < 30; i += 1) t.onFrame(makePose(80, { visibility: 0.2 }));
check("landmark visibility thấp => reps = 0", t.state.reps, 0);

// --- 3. Một rep hợp lệ: đứng -> xuống sâu -> đứng -----------------------
// Không có demo -> rep vẫn đếm, nhưng KHÔNG có "rep sạch" (không chấm được).
t = tracker({ targetReps: 12 });
feed(t, 175, 6);
feed(t, 150, 3);
feed(t, 85, 10);
feed(t, 175, 6);
check("1 rep => reps = 1", t.state.reps, 1);
check("1 rep (không demo) => cleanReps = 1", t.state.cleanReps, 1);
check("1 rep => setReps = 1", t.state.setReps, 1);
check("knee angle cập nhật", t.state.kneeAngle, 175);

// --- 3b. CÓ demo, điểm rep cao -> rep sạch -----------------------------
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 92 }) });
feed(t, 175, 6);
feed(t, 150, 3);
feed(t, 85, 10);
feed(t, 175, 6);
check("demo điểm cao => reps = 1", t.state.reps, 1);
check("demo điểm cao => cleanReps = 1", t.state.cleanReps, 1);
check("demo điểm cao => formScore = 92", t.state.formScore, 92);

// --- 3c. CÓ demo, điểm rep thấp -> rep KHÔNG sạch ----------------------
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 60 }) });
feed(t, 175, 6);
feed(t, 150, 3);
feed(t, 85, 10);
feed(t, 175, 6);
check("demo điểm thấp => reps = 1", t.state.reps, 1);
check("demo điểm thấp => cleanReps = 0", t.state.cleanReps, 0);
check("demo điểm thấp => formScore = 60", t.state.formScore, 60);

// --- 4. Ba rep liên tiếp ------------------------------------------------
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 90 }) });
for (let rep = 0; rep < 3; rep += 1) {
  feed(t, 175, 5);
  feed(t, 140, 3);
  feed(t, 85, 10);
  feed(t, 175, 5);
}
check("3 rep => reps = 3", t.state.reps, 3);
check("3 rep => cleanReps = 3", t.state.cleanReps, 3);
check("repsLeft = 12 - 3", t.state.repsLeft, 9);

// --- 5. Rep nông (không đủ sâu) vẫn đếm nhưng không sạch ---------------
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 90 }) });
feed(t, 175, 5);
feed(t, 140, 3);
feed(t, 120, 3);
feed(t, 175, 5);
check("rep nông => reps = 1", t.state.reps, 1);
check("rep nông => cleanReps = 0", t.state.cleanReps, 0);

// --- 6. getSetResults trả về set hiện tại --------------------------------
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 88 }) });
feed(t, 175, 5);
feed(t, 140, 3);
feed(t, 85, 10);
feed(t, 175, 5);
const setResults = t.getSetResults();
check("getSetResults có 1 set", setResults.length, 1);
check("set totalReps = 1", setResults[0].totalReps, 1);
check("set cleanReps = 1", setResults[0].cleanReps, 1);
check("set totalSeconds > 0", setResults[0].totalSeconds > 0, true);
check("set formScore = điểm demo", setResults[0].formScore, 88);

// --- 6b. Không có demo -> set formScore = null --------------------------
t = tracker({ targetReps: 12 });
feed(t, 175, 5);
feed(t, 140, 3);
feed(t, 85, 10);
feed(t, 175, 5);
check("set không demo => formScore = null", t.getSetResults()[0].formScore, null);

// --- 7. nextSet chuyển set, giữ tổng reps --------------------------------
t.nextSet(12);
check("sau nextSet: setNumber = 2", t.state.setNumber, 2);
check("sau nextSet: setReps reset 0", t.state.setReps, 0);
check("sau nextSet: reps tổng giữ nguyên", t.state.reps, 1);
check("sau nextSet: completedSets = 1", t.getSetResults().length, 2);

// --- 8. Chế độ capAtTarget: dừng đếm khi đạt mốc ----------------------
// Bật capAtTarget -> bộ đếm dừng ở mốc, không đếm vượt, và báo setComplete.
t = tracker({ targetReps: 3, capAtTarget: true, demoSession: makeDemoSession({ score: 90 }) });
for (let rep = 0; rep < 3; rep += 1) {
  feed(t, 175, 5);
  feed(t, 140, 3);
  feed(t, 85, 10);
  feed(t, 175, 5);
}
check("capAtTarget: setReps dừng ở mốc = 3", t.state.setReps, 3);
check("capAtTarget: setComplete = true", t.state.setComplete, true);
check("capAtTarget: repsLeft = 0", t.state.repsLeft, 0);

// Làm thêm 2 rep nữa -> vẫn dừng ở mốc, không tăng.
feed(t, 175, 5);
feed(t, 140, 3);
feed(t, 85, 10);
feed(t, 175, 5);
check("capAtTarget: không đếm vượt mốc", t.state.setReps, 3);
check("capAtTarget: reps tổng cũng dừng", t.state.reps, 3);

// --- 9. Không bật capAtTarget -> vẫn đếm vượt mốc (luồng quét video) ---
t = tracker({ targetReps: 3, demoSession: makeDemoSession({ score: 90 }) });
for (let rep = 0; rep < 5; rep += 1) {
  feed(t, 175, 5);
  feed(t, 140, 3);
  feed(t, 85, 10);
  feed(t, 175, 5);
}
check("không cap: đếm đủ 5 rep", t.state.setReps, 5);
check("không cap: setComplete = true", t.state.setComplete, true);

// --- 10. nextSet sau khi cap -> set mới bắt đầu lại từ 0 -------------
t = tracker({ targetReps: 3, capAtTarget: true, demoSession: makeDemoSession({ score: 90 }) });
for (let rep = 0; rep < 3; rep += 1) {
  feed(t, 175, 5);
  feed(t, 140, 3);
  feed(t, 85, 10);
  feed(t, 175, 5);
}
t.nextSet(3);
check("sau nextSet (cap): setReps reset 0", t.state.setReps, 0);
check("sau nextSet (cap): setComplete reset false", t.state.setComplete, false);
check("sau nextSet (cap): repsLeft = 3", t.state.repsLeft, 3);

// --- 11. Loi form suy ra tu DO LECH SO VOI DEMO --------------------------
// Không còn ngưỡng goc rieng cua bai tap: chi tiet do lech do `demoSession`
// cung cap, chi tiet nao co diem < 60 thi bi ghi loi.

// 11a. Demo khong lech khop nao -> khong co loi form.
t = tracker({ targetReps: 12, demoSession: makeDemoSession({ score: 95, details: [] }) });
feed(t, 175, 5);
feed(t, 140, 3);
feed(t, 85, 10);
feed(t, 175, 5);
check("demo khong lech => khong ghi loi form", t.getFormIssues().length, 0);

// 11b. Khop lech -> ghi loi theo KHOP (khong phai loai loi rieng cua bai tap).
t = tracker({
  targetReps: 12,
  demoSession: makeDemoSession({
    score: 70,
    details: [
      { joint: "KNEE", score: 40, measured: 120, target: 95, deviation: 25 },
      { joint: "HIP", score: 90, measured: 170, target: 165, deviation: 5 },
    ],
  }),
});
feed(t, 175, 5);
feed(t, 140, 3);
feed(t, 85, 10);
feed(t, 175, 5);
const kneeIssues = t.getFormIssues();
check("demo lech gối => ghi 1 loi form", kneeIssues.length, 1);
check(
  "demo lech gối => loi theo khớp KNEE",
  kneeIssues.includes("member:tracking.formIssues.jointKnee"),
  true,
);

// 11c. So lieu do cho man Form correction dung gia tri do cua demo.
const stats = t.getIssueStats();
check("co so lieu do loi", stats.length, 1);
check("khoa loi = khop (knee)", stats[0].key, "knee");
check("gia tri do = goc do cua nguoi tap", stats[0].measured, 120);
check("gia tri muc tieu = goc cua demo", stats[0].target, 95);
check("so lan bi loi = 1", stats[0].occurrences, 1);

// 11d. Khong co demo -> KHONG ghi loi form (khong co du lieu so sanh).
t = tracker({ targetReps: 12 });
feed(t, 175, 5);
feed(t, 140, 3);
feed(t, 120, 3);
feed(t, 175, 5);
check("không demo => không ghi lỗi form", t.getFormIssues().length, 0);
check("không demo => không có số liệu đo", t.getIssueStats().length, 0);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} test passed`);
if (failed.length) process.exit(1);
