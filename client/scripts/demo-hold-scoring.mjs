/**
 * SO SANH cach tinh giua hai bai HOLD: Plank (than thang) va L-sit / Boat hold
 * (co the DUNG, chan ngang).
 *
 * Chay: node scripts/demo-hold-scoring.mjs
 *
 * TRANG THAI MOI: 100% cham diem theo video demo (demo-based scoring).
 * Khong con ham cham diem theo cong thuc (`scoreByRange`) hay dai goc lay tu
 * `form_rules` — video demo la nguon su that duy nhat. Script nay mo phong
 * bang mot phien cham diem gia de minh hoa cach hai dang co the duoc cham.
 *
 *   - Plank  : vai + co chan cung cao, thang.
 *   - L-sit  : vai tren, co chan duoi, chan ngang.
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";

const noop = () => {};

/** useState gia: gia tri tra ve la Proxy doc truc tiep tu o nho. */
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
vm.createContext(sandbox);

const strip = (src) =>
  src
    .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
    .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
    .replace(/export const (\w+) =/g, "globalThis.$1 =")
    .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
    .replace(/^function (\w+)\(/gm, "globalThis.$1 = function (")
    .replace(/export default /, "globalThis.__tracker = ");

vm.runInContext(
  strip(
    readFileSync(new URL("../src/hooks/usePoseDetection.js", import.meta.url), "utf8"),
  ),
  sandbox,
);
vm.runInContext(
  "var POSE_LANDMARKS = globalThis.POSE_LANDMARKS, angleBetween = globalThis.angleBetween, midpoint = globalThis.midpoint;",
  sandbox,
);

// Nap utils/demoFormIssues.js (nguong + tien ich loi theo demo).
vm.runInContext(
  strip(
    readFileSync(new URL("../src/utils/demoFormIssues.js", import.meta.url), "utf8"),
  ),
  sandbox,
);
vm.runInContext(
  "var buildIssueStat = globalThis.buildIssueStat, findIssuesFromDetails = globalThis.findIssuesFromDetails, issueLabelKeyOf = globalThis.issueLabelKeyOf, mergeIssueStat = globalThis.mergeIssueStat, CLEAN_JOINT_SCORE = globalThis.CLEAN_JOINT_SCORE;",
  sandbox,
);

vm.runInContext(
  strip(readFileSync(new URL("../src/hooks/useHoldTracker.js", import.meta.url), "utf8")),
  sandbox,
);

const tracker = vm.runInContext("globalThis.__tracker", sandbox);

const L = {
  LS: 11, RS: 12, LE: 13, RE: 14, LW: 15, RW: 16,
  LH: 23, RH: 24, LK: 25, RK: 26, LA: 27, RA: 28,
};

/**
 * Phien cham diem theo demo gia.
 *
 * @param {object} options
 * @param {number} options.score - diem cua tung frame
 * @param {Array} options.details - chi tiet do lech theo khớp
 */
function makeDemoSession({ score = 90, details = [] } = {}) {
  return {
    enabled: true,
    pushFrame() {},
    scoreFrame: () => ({ score, details }),
    peekHoldPoseScore: () => score,
    takeHoldPoseScore: () => score,
    reset() {},
    getLastRepDetails: () => details,
  };
}

/**
 * Tao landmark cho co the.
 *
 * @param {number} bodyAngleDeg - goc than tai hong (vai-hop-goi)
 * @param {object} options
 * @param {number} options.visibility
 * @param {number} options.hipDrop - lech Y cua hong so voi duong than.
 *        > 0 -> hong thap hon duong than (vong lung).
 *        < 0 -> hong cao hon duong than (vong lung nguoc).
 * @param {"horizontal"|"vertical"} options.posture - dang co the
 */
function makePose(bodyAngleDeg, { visibility = 0.95, hipDrop = 0, posture = "horizontal" } = {}) {
  const lm = new Array(33).fill(null).map(() => ({ x: 0, y: 0, z: 0, visibility: 0 }));

  // Co the NAM NGANG (plank): vai (trai) -> co chan (phai), cung cao.
  let shoulder = { x: 0.30, y: 0.50 };
  let hip = { x: 0.50, y: 0.50 + hipDrop };
  let ankle = { x: 0.70, y: 0.50 };

  // Co the DUNG (L-sit): vai o tren, co chan o duoi.
  if (posture === "vertical") {
    shoulder = { x: 0.50, y: 0.25 };
    hip = { x: 0.50 + hipDrop, y: 0.50 };
    ankle = { x: 0.50, y: 0.75 };
  }

  // Goc tai hip giua vector (vai - hip) va (goi - hip) = bodyAngleDeg.
  const v1 = { x: shoulder.x - hip.x, y: shoulder.y - hip.y };
  const rad = (bodyAngleDeg * Math.PI) / 180;
  const legLength = 0.15;
  const v2 = {
    x: (v1.x * Math.cos(rad) + v1.y * Math.sin(rad)) * legLength,
    y: (-v1.x * Math.sin(rad) + v1.y * Math.cos(rad)) * legLength,
  };
  const knee = { x: hip.x + v2.x, y: hip.y + v2.y };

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

function feed(t, bodyAngleDeg, frameCount, frameMs = 100, options = {}) {
  let clock = t.state.__clock ?? 0;
  for (let i = 0; i < frameCount; i += 1) {
    clock += frameMs;
    t.onFrame(makePose(bodyAngleDeg, options), clock);
  }
  t.state.__clock = clock;
}

function line(char = "-", n = 74) {
  return char.repeat(n);
}

console.log(line("="));
console.log("SO SANH: PLANK vs L-SIT (BOAT HOLD) — cung hook, cham theo DEMO");
console.log(line("="));

// ---------------------------------------------------------------------------
// 1. Bang diem theo so sanh voi demo
// ---------------------------------------------------------------------------
console.log("\n[1] DIEM THEO DEMO — moi frame so sanh voi tu the cua demo\n");

const DEMO_SCORES = [100, 92, 85, 70, 60, 55, 40, 30, 20];
console.log("   diem demo | xep loai");
for (const s of DEMO_SCORES) {
  console.log(
    `   ${String(s).padStart(8)} | ${s >= 60 ? "CLEAN (dung tu the)" : "dirty (sai tu the)"}`,
  );
}
console.log("");

// ---------------------------------------------------------------------------
// 2. Cung mot nguoi, cung mot loi sai — ket qua khac nhau ra sao?
// ---------------------------------------------------------------------------
console.log(line("="));
console.log("[2] CUNG MOT LOI SAI — 'HA NGANG GOC MOT CHUT' — ket qua ra sao?");
console.log(line("="));

// Plank: nguoi giu than thang 172 do (tot), roi rut xuong 160 (vong lung nhe).
{
  const t = tracker({
    targetSeconds: 30,
    demoSession: makeDemoSession({
      score: 90,
      details: [{ joint: "HIP", score: 45, measured: 160, target: 172, deviation: 12 }],
    }),
  });
  feed(t, 172, 200, 100, { posture: "horizontal" }); // 20s tot
  feed(t, 160, 100, 100, { posture: "horizontal" }); // 10s rut xuong
  const s = t.state;
  console.log("\nPLANK  (demo = than thang):");
  console.log(`  tong giu      : ${Math.round(s.holdSeconds)}s`);
  console.log(`  cleanSeconds  : ${Math.round(s.cleanSeconds)}s  (muc tieu 30s)`);
  console.log(`  dirtySeconds  : ${Math.round(s.dirtySeconds)}s`);
  console.log(`  formScore     : ${s.formScore}%`);
  console.log(`  setComplete   : ${s.setComplete}`);
  console.log(`  feedback      : ${s.lastFeedback}`);
}

// L-sit: nguoi giu chan ngang 90 do (tot), roi rut xuong 70 (hong tụt).
{
  const t = tracker({
    targetSeconds: 30,
    demoSession: makeDemoSession({
      score: 90,
      details: [{ joint: "HIP", score: 45, measured: 70, target: 90, deviation: 20 }],
    }),
  });
  feed(t, 90, 200, 100, { posture: "vertical" }); // 20s tot
  feed(t, 70, 100, 100, { posture: "vertical" }); // 10s rut xuong
  const s = t.state;
  console.log("\nL-SIT  (demo = chan ngang):");
  console.log(`  tong giu      : ${Math.round(s.holdSeconds)}s`);
  console.log(`  cleanSeconds  : ${Math.round(s.cleanSeconds)}s  (muc tieu 30s)`);
  console.log(`  dirtySeconds  : ${Math.round(s.dirtySeconds)}s`);
  console.log(`  formScore     : ${s.formScore}%`);
  console.log(`  setComplete   : ${s.setComplete}`);
  console.log(`  feedback      : ${s.lastFeedback}`);
}

// ---------------------------------------------------------------------------
// 3. KHONG co demo -> khong cham duoc
// ---------------------------------------------------------------------------
console.log("\n" + line("="));
console.log("[3] BAI CHUA DUYET DEMO — khong cham duoc (formScore = null)");
console.log(line("="));

{
  const t = tracker({ targetSeconds: 30 });
  feed(t, 172, 200, 100, { posture: "horizontal" });
  const s = t.state;
  console.log("\nPLANK  (khong co demo):");
  console.log(`  tong giu      : ${Math.round(s.holdSeconds)}s`);
  console.log(`  cleanSeconds  : ${Math.round(s.cleanSeconds)}s`);
  console.log(`  formScore     : ${s.formScore}`);
  console.log(`  setComplete   : ${s.setComplete}`);
}

// ---------------------------------------------------------------------------
// 4. VAI - CAMERA: bai nao can camera ben hong, bai nao khong?
// ---------------------------------------------------------------------------
console.log("\n" + line("="));
console.log("[4] CAI DAT CAMERA — suy ra tu 'co than nam ngang hay dung'");
console.log(line("="));

for (const [name, posture] of Object.entries({
  plank: "horizontal",
  lsit: "vertical",
})) {
  const t = tracker({ targetSeconds: 30, demoSession: makeDemoSession({ score: 90 }) });
  feed(t, name === "plank" ? 172 : 90, 10, 100, { posture });
  const dev = t.state.hipDeviation;
  console.log(
    `${name.padEnd(6)} co than ${posture.padEnd(10)} -> horizontal=${dev?.horizontal}  sag=${dev?.sag?.toFixed(4)}`,
  );
}
console.log(
  "\n=> PLANK (nam ngang): phan biet duoc vong lung / vong lung nguoc.",
);
console.log(
  "=> L-SIT (dung):     khong phan biet duoc -> dung loi chung 'alignment'.",
);

// ---------------------------------------------------------------------------
// 5. Ket qua gui len server
// ---------------------------------------------------------------------------
console.log("\n" + line("="));
console.log("[5] DU LIEU GUI LEN SERVER (set moi) — server tu tinh lai");
console.log(line("="));

for (const [name, posture] of Object.entries({
  plank: "horizontal",
  lsit: "vertical",
})) {
  const t = tracker({ targetSeconds: 30, demoSession: makeDemoSession({ score: 90 }) });
  feed(t, name === "plank" ? 172 : 90, 200, 100, { posture }); // 20s tot
  feed(t, name === "plank" ? 150 : 70, 100, 100, { posture }); // 10s sai
  const sets = t.getSetResults();
  const s = sets[sets.length - 1];
  const cleanRate = Math.round((s.cleanSeconds / s.totalSeconds) * 100);
  console.log(`\n${name}:`);
  console.log(`  totalSeconds : ${s.totalSeconds}s`);
  console.log(`  cleanSeconds : ${s.cleanSeconds}s`);
  console.log(`  % clean       : ${cleanRate}%  (server tinh lai tu 2 so lieu nay)`);
  console.log(
    `  set dat (can cleanSeconds >= 30): ${s.cleanSeconds >= 30}`,
  );
}

console.log("\n" + line("="));
console.log("KET LUAN");
console.log(line("="));
console.log(`
Hai bai dung CHUNG:
  - cung hook useHoldTracker
  - cung phien cham diem theo demo (demoScoringSession)
  - cung co che cleanSeconds / dirtySeconds / setComplete theo cleanSeconds
  - cung co che feedback phan biet loi

Khac nhau CHI o VIDEO DEMO:
  - Plank : demo the hien than thang
  - L-sit : demo the hien chan ngang

Neu bai CHUA co video demo -> diem = null (chua cham duoc), KHONG dung
  cong thuc hay dai goc gia dinh de cham thay.
`);
