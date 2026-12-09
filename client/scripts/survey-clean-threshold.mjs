/**
 * KHAO SAT (khong phai code san pham) — tac dong cua viec ha nguong "dat chuan".
 *
 * Chay: node scripts/survey-clean-threshold.mjs
 *
 * Tinh:
 *   1) Diem rep theo do lech: score = 100 * e^(-ln2 * dev / tolerance)
 *   2) Diem hop nhat: 0.6 * diem_goc + 0.4 * diem_DTW
 *   3) Nguong "rep dat chuan" hien tai = 85 (CLEAN_REP_SCORE)
 *   4) Nguong sau khi ha = 30
 *   5) Do lech (do) tuong ung voi tung nguong
 *   6) Anh huong len % clean cua buoi tap
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

const { scoreFromDeviation, combineScores } = await import(
  pathToFileURL(path.join(root, "src/utils/demoScoring.js")).href
);
const { CLEAN_REP_SCORE, CLEAN_JOINT_SCORE } = await import(
  pathToFileURL(path.join(root, "src/utils/demoFormIssues.js")).href
);

const LN2 = Math.LN2;
const TOLERANCE = 15; // DEFAULT_TOLERANCE (do) - form_rules da bi xoa (V96)
const DTW_REFERENCE_DISTANCE = 0.35;

console.log("\n=== [1] Nguong hien tai ===");
console.log("CLEAN_REP_SCORE (nguong rep dat chuan) :", CLEAN_REP_SCORE);
console.log("CLEAN_JOINT_SCORE (nguong ghi loi khớp) :", CLEAN_JOINT_SCORE);
console.log("DEFAULT_TOLERANCE (do lech cho phep)   :", TOLERANCE);

console.log("\n=== [2] Diem rep theo do lech goc (tolerance 15 do) ===");
console.log("  lech(do) | diem goc | diem hop nhat (DTW=0, xau nhat) | do lech khi DTW=0.35");
for (const dev of [0, 5, 8, 10, 12, 15, 18, 20, 25, 30, 40]) {
  const angle = scoreFromDeviation(dev, TOLERANCE);
  const worstDtw = scoreFromDeviation(DTW_REFERENCE_DISTANCE, DTW_REFERENCE_DISTANCE);
  const combined = combineScores({ angleScore: angle, distance: DTW_REFERENCE_DISTANCE });
  console.log(
    `  ${String(dev).padStart(8)} | ${angle.toFixed(1).padStart(8)} | ${combined.toFixed(1).padStart(10)} | ${worstDtw.toFixed(1)}`,
  );
}

console.log("\n=== [3] Do lech goc tuong ung voi tung nguong 'dat chuan' ===");
/**
 * Giai diem hop nhat = 0.6*angle + 0.4*dtw >= T
 * -> diem goc can >= (T - 0.4*dtw) / 0.6
 */
function deviationForThreshold(threshold, dtwDistance) {
  const dtw = scoreFromDeviation(dtwDistance, DTW_REFERENCE_DISTANCE);
  const neededAngle = (threshold - 0.4 * dtw) / 0.6;
  if (neededAngle <= 0) return 0;
  if (neededAngle > 100) return Infinity;
  // score = 100 * 2^(-dev/tol) -> dev = -log2(score/100) * tol
  return (-Math.log2(neededAngle / 100)) * TOLERANCE;
}

console.log("  nguong | DTW=0 (perfect) | DTW=0.2 | DTW=0.35 (xau nhat) | lich goc cho phep");
for (const threshold of [85, 80, 70, 60, 50, 40, 30]) {
  const d0 = deviationForThreshold(threshold, 0);
  const d2 = deviationForThreshold(threshold, 0.2);
  const d3 = deviationForThreshold(threshold, 0.35);
  console.log(
    `  ${String(threshold).padStart(6)} | ${d0.toFixed(1).padStart(15)} | ${d2.toFixed(1).padStart(8)} | ${d3.toFixed(1).padStart(17)} |`,
  );
}

console.log("\n=== [4] % clean cua mot buoi tap tren cac kieu hinh ===");
/**
 * Mo phong: 12 rep, moi rep lech goc khac nhau (nguoi tap thong thuong).
 * Do lech thuc te cua nguoi tap so voi demo thuong 10-30 do.
 */
function simulate(deviations, threshold) {
  const clean = deviations.filter((dev) => {
    const angle = scoreFromDeviation(dev, TOLERANCE);
    const combined = combineScores({ angleScore: angle, distance: DTW_REFERENCE_DISTANCE });
    return combined >= threshold;
  }).length;
  return { clean, total: deviations.length, rate: Math.round((clean / deviations.length) * 100) };
}

// Kieu hinh A: nguoi tap rat sai (lech 25-40 do) -> phai 0% chuan
const bad = [30, 35, 28, 40, 32, 25, 38, 33, 27, 36, 29, 34];
// Kieu hinh B: nguoi tap binh thuong (lech 12-22 do)
const avg = [15, 18, 12, 20, 16, 22, 14, 19, 17, 13, 21, 18];
// Kieu hinh C: nguoi tap tot (lech 5-12 do)
const good = [6, 8, 5, 10, 7, 9, 4, 11, 6, 8, 5, 7];
// Kieu hinh D: nguoi tap rat tot (lech 0-5 do)
const perfect = [2, 3, 1, 4, 2, 3, 0, 5, 2, 1, 3, 2];

console.log("  nguong |  rat sai |  binh thuong |  tot |  rat tot");
for (const threshold of [85, 80, 70, 60, 50, 40, 30]) {
  const a = simulate(bad, threshold);
  const b = simulate(avg, threshold);
  const c = simulate(good, threshold);
  const d = simulate(perfect, threshold);
  console.log(
    `  ${String(threshold).padStart(6)} | ${String(a.rate).padStart(7)}% | ${String(b.rate).padStart(10)}% | ${String(c.rate).padStart(3)}% | ${String(d.rate).padStart(6)}%`,
  );
}

console.log("\n=== [5] Tac dong len moc PASS_THRESHOLD (70) cua man ket qua ===");
console.log("  Man ket qua dung PASS_THRESHOLD = 70 de an " + "'dat' / 'chua dat'.");
console.log("  - Tai nguong 85: nguoi tap 'binh thuong' (lech 12-22 do) co the ra <70% -> 'chua dat'.");
console.log("  - Tai nguong 30: nguoi tap 'rat sai' (lech 25-40 do) van ra ~", simulate(bad, 30).rate + "% -> 'dat' -> mat y nghia.");

console.log("\n=== [6] Thay doi len client ===");
const tracker = readFileSync(path.join(root, "src/hooks/useRepsTracker.js"), "utf8");
const issues = readFileSync(path.join(root, "src/utils/demoFormIssues.js"), "utf8");
console.log("  CLEAN_REP_SCORE xuat hien tai:", /CLEAN_REP_SCORE = (\d+)/.exec(issues)?.[1]);
console.log("  CLEAN_JOINT_SCORE xuat hien tai:", /CLEAN_JOINT_SCORE = (\d+)/.exec(issues)?.[1]);
console.log("  MIN_DEPTH_RATIO_COUNT:", /MIN_DEPTH_RATIO_COUNT = ([\d.]+)/.exec(tracker)?.[1]);
console.log("  MIN_DEPTH_RATIO_CLEAN:", /MIN_DEPTH_RATIO_CLEAN = ([\d.]+)/.exec(tracker)?.[1]);
console.log("  -> MIN_DEPTH_RATIO_CLEAN la 'cua' thu 2 (bien do ROM) — ha rieng CLEAN_REP_SCORE khong du de mo khoa.");
console.log("\n============================================================");
