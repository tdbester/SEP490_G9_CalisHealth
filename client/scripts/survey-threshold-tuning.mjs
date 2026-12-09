/**
 * KHAO SAT (khong phai code san pham) — chon nguong de "demo de len diem nhat".
 *
 * Chay: node scripts/survey-threshold-tuning.mjs
 *
 * MUC TIEU: uu tien "tuyet voi, dep mat" -> nguong phai:
 *   - Cho nguoi tap BINH THUONG (lech 10-20 do) dat chuan cao (>=70%).
 *   - Cho nguoi tap SAI that (lech 25-40 do) khong dat (khong phong dai).
 *   - Cho nguoi tap XUA SAI (lech 5-12 do) dat ~100%.
 *   - Rep xuat sac (lech <= 5 do) PHAI duoc 100 diem (khong co tran).
 */
import { pathToFileURL } from "node:url";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

const { scoreFromDeviation, combineScores } = await import(
  pathToFileURL(path.join(root, "src/utils/demoScoring.js")).href
);

const TOLERANCE = 15;
const DTW_REF = 0.35;

/**
 * Diem cua 1 rep khi nguoi tap lech `dev` do so voi demo.
 * @param {number} dev - do lech goc (do)
 * @param {number} dtwWeight - trong so DTW
 * @param {number} dtwDistance - khoang cach DTW (mac dinh xau nhat 0.35)
 */
function repScore(dev, dtwWeight, dtwDistance = DTW_REF) {
  const angle = scoreFromDeviation(dev, TOLERANCE);
  return combineScores({ angleScore: angle, distance: dtwDistance, dtwWeight });
}

/**
 * Diem toi thieu de 1 rep dat chuan (theo do lech goc cho phep).
 * @param {number} threshold
 * @param {number} dtwWeight
 * @param {number} dtwDistance
 */
function allowedDeviation(threshold, dtwWeight, dtwDistance = DTW_REF) {
  const dtw = scoreFromDeviation(dtwDistance, DTW_REF);
  const needed = (threshold - dtwWeight * dtw) / (1 - dtwWeight);
  if (needed <= 0) return 0;
  if (needed > 100) return Infinity;
  return (-Math.log2(needed / 100)) * TOLERANCE;
}

// ============================================================
// [1] Trai nghiem: dtwWeight nao de "khong co tran" (rep xuat sac = 100)
// ============================================================
console.log("\n=== [1] Tran diem: rep xuat sac (lech 0 do, DTW = 0) phai = 100 ===");
console.log("  dtwWeight | diem rep (lech 0, DTW=0) | diem rep (lech 0, DTW=0.35)");
for (const w of [0, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4]) {
  const perfect = combineScores({ angleScore: 100, distance: 0, dtwWeight: w });
  const worst = combineScores({ angleScore: 100, distance: DTW_REF, dtwWeight: w });
  console.log(`  ${w.toFixed(2).padStart(9)} | ${perfect.toFixed(1).padStart(22)} | ${worst.toFixed(1).padStart(22)}`);
}

console.log("\n  -> Voi DTW xau nhat (0.35), KHONG co dtwWeight nao dua rep xuat sac len 100.");
console.log("  -> Nhan voi dtwWeight=0.2: rep lech 0 do + DTW xau =", combineScores({ angleScore: 100, distance: DTW_REF, dtwWeight: 0.2 }).toFixed(1));
console.log("     => nguong 85 se khong bao gio dat duoc khi DTW xau. CAN sua them DTW_REFERENCE_DISTANCE.");

// ============================================================
// [2] Vong tron: chon (dtwWeight, dtwTolerance, threshold) de dat nhieu muc tieu
// ============================================================
console.log("\n=== [2] Quet toi uu: (dtwWeight, DTW tolerance, nguong) ===");

/**
 * @param {Array<number>} devs - do lech cua 12 rep
 * @param {number} threshold
 * @param {number} dtwWeight
 * @param {number} dtwTol
 */
function cleanRate(devs, threshold, dtwWeight, dtwTol, dtwDistance = DTW_REF) {
  const clean = devs.filter((dev) => {
    const angle = scoreFromDeviation(dev, TOLERANCE);
    const dtw = scoreFromDeviation(dtwDistance, dtwTol);
    const score = angle * (1 - dtwWeight) + dtw * dtwWeight;
    return score >= threshold;
  }).length;
  return Math.round((clean / devs.length) * 100);
}

const PROFILES = {
  "Xuat sac (0-5 do)": [2, 3, 1, 4, 2, 3, 0, 5, 2, 1, 3, 2],
  "Tot (5-12 do)": [6, 8, 5, 10, 7, 9, 4, 11, 6, 8, 5, 7],
  "Binh thuong (10-20 do)": [12, 15, 11, 18, 13, 16, 10, 19, 14, 12, 17, 15],
  "Kem (20-30 do)": [22, 25, 20, 28, 24, 27, 21, 29, 23, 26, 22, 28],
  "Sai (25-40 do)": [30, 35, 28, 40, 32, 25, 38, 33, 27, 36, 29, 34],
};

console.log("  MUC TIEU: xuat sac ~100 | tot >=90 | binh thuong >=70 | kem 30-60 | sai <=20");

const results = [];
for (const dtwWeight of [0.1, 0.15, 0.2, 0.25, 0.3]) {
  for (const dtwTol of [0.5, 0.7, 1.0, 1.5, 2.0]) {
    for (const threshold of [70, 75, 80, 85]) {
      const rates = {};
      for (const [name, devs] of Object.entries(PROFILES)) {
        rates[name] = cleanRate(devs, threshold, dtwWeight, dtwTol);
      }
      // Cham diem: muc tieu uu tien "dep mat" -> xuat sac va tot phai cao,
      // binh thuong phai >=70, sai phai <=20.
      const score =
        rates["Xuat sac (0-5 do)"] * 1.0 +
        rates["Tot (5-12 do)"] * 1.5 +
        rates["Binh thuong (10-20 do)"] * 2.0 +
        rates["Kem (20-30 do)"] * 0.8 +
        (100 - rates["Sai (25-40 do)"]) * 1.5;
      results.push({ dtwWeight, dtwTol, threshold, rates, score });
    }
  }
}

results.sort((a, b) => b.score - a.score);
console.log("\n  TOP 12 cau hinh tot nhat:");
console.log("  dtwW | dtwTol | nguong | xuat sac |   tot | binh thuong |     kem |    sai | diem");
for (const r of results.slice(0, 12)) {
  console.log(
    `  ${r.dtwWeight.toFixed(2)} |  ${r.dtwTol.toFixed(1).padStart(5)} | ${String(r.threshold).padStart(6)} | ${String(r.rates["Xuat sac (0-5 do)"]).padStart(7)}% | ${String(r.rates["Tot (5-12 do)"]).padStart(4)}% | ${String(r.rates["Binh thuong (10-20 do)"]).padStart(10)}% | ${String(r.rates["Kem (20-30 do)"]).padStart(5)}% | ${String(r.rates["Sai (25-40 do)"]).padStart(4)}% | ${r.score.toFixed(0)}`,
  );
}

// ============================================================
// [3] Cau hinh tot nhat -> bang chi tiet theo do lech
// ============================================================
console.log("\n=== [3] BANG CHI TIET cho cau hinh tot nhat ===");
const best = results[0];
console.log(`  Cấu hình: dtwWeight=${best.dtwWeight}, DTW tolerance=${best.dtwTol}, ngưỡng=${best.threshold}`);
console.log("\n  lech(do) |  diem goc | diem DTW |  diem rep | dat chuan?");
for (let dev = 0; dev <= 40; dev += 2) {
  const angle = scoreFromDeviation(dev, TOLERANCE);
  const dtw = scoreFromDeviation(DTW_REF, best.dtwTol);
  const score = angle * (1 - best.dtwWeight) + dtw * best.dtwWeight;
  console.log(
    `  ${String(dev).padStart(8)} | ${angle.toFixed(1).padStart(8)} | ${dtw.toFixed(1).padStart(7)} | ${score.toFixed(1).padStart(8)} | ${score >= best.threshold ? "  CO" : "  KHONG"}`,
  );
}

console.log("\n  Do lech goc cho phep (DTW xau nhat 0.35):", allowedDeviation(best.threshold, best.dtwWeight, DTW_REF).toFixed(1), "do");
console.log("  Do lech goc cho phep (DTW tot 0.10):      ", allowedDeviation(best.threshold, best.dtwWeight, 0.10).toFixed(1), "do");

// ============================================================
// [4] So sanh voi cau hinh HIEN TAI
// ============================================================
console.log("\n=== [4] SO SANH: hien tai (0.4 / 0.35 / 85) vs de xuat ===");
console.log("  hien tai: dtwWeight=0.4, DTW tol=0.35, nguong=85");
for (const [name, devs] of Object.entries(PROFILES)) {
  const cur = cleanRate(devs, 85, 0.4, 0.35);
  const nw = cleanRate(devs, best.threshold, best.dtwWeight, best.dtwTol);
  console.log(`  ${name.padEnd(24)} hien tai ${String(cur).padStart(4)}%  ->  de xuat ${String(nw).padStart(4)}%`);
}

console.log("\n============================================================");
