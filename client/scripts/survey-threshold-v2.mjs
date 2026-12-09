/**
 * KHAO SAT vong 2 (khong phai code san pham) — toi uu "dep mat": nguoi tap
 * BINH THUONG phai dat chuan cao, nguoi tap SAI that phai khong dat.
 *
 * Chay: node scripts/survey-threshold-v2.mjs
 */
import { pathToFileURL } from "node:url";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

const { scoreFromDeviation } = await import(
  pathToFileURL(path.join(root, "src/utils/demoScoring.js")).href
);

const TOLERANCE = 15;
const DTW_REF = 0.35;

/**
 * Diem rep hop nhat.
 * @param {number} dev - lech goc (do)
 * @param {number} dtwWeight
 * @param {number} dtwTol - dung sai DTW
 * @param {number} dtwDistance - khoang cach DTW thuc te
 */
function repScore(dev, dtwWeight, dtwTol, dtwDistance) {
  const angle = scoreFromDeviation(dev, TOLERANCE);
  const dtw = scoreFromDeviation(dtwDistance, dtwTol);
  return angle * (1 - dtwWeight) + dtw * dtwWeight;
}

const PROFILES = {
  "Xuat sac 0-5": [2, 3, 1, 4, 2, 3, 0, 5, 2, 1, 3, 2],
  "Tot 5-12": [6, 8, 5, 10, 7, 9, 4, 11, 6, 8, 5, 7],
  "Binh thuong 12-20": [12, 15, 11, 18, 13, 16, 10, 19, 14, 12, 17, 15],
  "Kem 18-26": [19, 22, 18, 25, 21, 24, 19, 26, 20, 23, 19, 25],
  "Sai 26-40": [30, 35, 28, 40, 32, 25, 38, 33, 27, 36, 29, 34],
};

function rate(devs, threshold, dtwWeight, dtwTol, dtwDistance = DTW_REF) {
  const clean = devs.filter(
    (dev) => repScore(dev, dtwWeight, dtwTol, dtwDistance) >= threshold,
  ).length;
  return Math.round((clean / devs.length) * 100);
}

console.log("\n=== [1] QUAET: chi dtwWeight + threshold (giu DTW tol = 0.35) ===");
console.log("  dtwW | nguong | xuat sac |   tot | binh thuong |     kem |    sai |  diem");
const cands = [];
for (const dtwWeight of [0.1, 0.15, 0.2, 0.25, 0.3]) {
  for (const threshold of [60, 65, 70, 75, 80]) {
    const rates = {};
    for (const [name, devs] of Object.entries(PROFILES)) {
      rates[name] = rate(devs, threshold, dtwWeight, DTW_REF);
    }
    // Cham diem: uu tien "bình thường đạt cao" + "tốt gần 100" + "sai không đạt".
    const score =
      rates["Xuat sac 0-5"] * 1.0 +
      rates["Tot 5-12"] * 1.5 +
      rates["Binh thuong 12-20"] * 2.5 +
      rates["Kem 18-26"] * 0.5 +
      (100 - rates["Sai 26-40"]) * 2.0;
    cands.push({ dtwWeight, threshold, rates, score });
  }
}
cands.sort((a, b) => b.score - a.score);
for (const c of cands.slice(0, 10)) {
  console.log(
    `  ${c.dtwWeight.toFixed(2)} | ${String(c.threshold).padStart(6)} | ${String(c.rates["Xuat sac 0-5"]).padStart(7)}% | ${String(c.rates["Tot 5-12"]).padStart(4)}% | ${String(c.rates["Binh thuong 12-20"]).padStart(10)}% | ${String(c.rates["Kem 18-26"]).padStart(5)}% | ${String(c.rates["Sai 26-40"]).padStart(4)}% | ${c.score.toFixed(0)}`,
  );
}

console.log("\n=== [2] QUAET: them DTW tolerance (cho phep lech quy dao) ===");
console.log("  dtwW | dtwTol | nguong | xuat sac |   tot | binh thuong |     kem |    sai |  diem");
const cands2 = [];
for (const dtwWeight of [0.1, 0.15, 0.2, 0.25]) {
  for (const dtwTol of [0.35, 0.5, 0.8, 1.2]) {
    for (const threshold of [60, 65, 70, 75]) {
      const rates = {};
      for (const [name, devs] of Object.entries(PROFILES)) {
        rates[name] = rate(devs, threshold, dtwWeight, dtwTol);
      }
      const score =
        rates["Xuat sac 0-5"] * 1.0 +
        rates["Tot 5-12"] * 1.5 +
        rates["Binh thuong 12-20"] * 2.5 +
        rates["Kem 18-26"] * 0.5 +
        (100 - rates["Sai 26-40"]) * 2.0;
      cands2.push({ dtwWeight, dtwTol, threshold, rates, score });
    }
  }
}
cands2.sort((a, b) => b.score - a.score);
for (const c of cands2.slice(0, 10)) {
  console.log(
    `  ${c.dtwWeight.toFixed(2)} | ${c.dtwTol.toFixed(2).padStart(5)} | ${String(c.threshold).padStart(6)} | ${String(c.rates["Xuat sac 0-5"]).padStart(7)}% | ${String(c.rates["Tot 5-12"]).padStart(4)}% | ${String(c.rates["Binh thuong 12-20"]).padStart(10)}% | ${String(c.rates["Kem 18-26"]).padStart(5)}% | ${String(c.rates["Sai 26-40"]).padStart(4)}% | ${c.score.toFixed(0)}`,
  );
}

// ============================================================
// [3] Voi cau hinh tot nhat -> bang lech day du
// ============================================================
console.log("\n=== [3] BANG LECH day du voi 3 cau hinh tot nhat ===");
const top = cands2.slice(0, 3);
for (const cfg of top) {
  console.log(
    `\n  --- dtwWeight=${cfg.dtwWeight}, DTW tol=${cfg.dtwTol}, ngưỡng=${cfg.threshold} ---`,
  );
  console.log("  lech |  diem goc |  diem DTW |  diem rep | dat chuan?");
  for (let dev = 0; dev <= 40; dev += 2) {
    const score = repScore(dev, cfg.dtwWeight, cfg.dtwTol, DTW_REF);
    console.log(
      `  ${String(dev).padStart(4)} | ${scoreFromDeviation(dev, TOLERANCE).toFixed(1).padStart(9)} | ${scoreFromDeviation(DTW_REF, cfg.dtwTol).toFixed(1).padStart(9)} | ${score.toFixed(1).padStart(8)} | ${score >= cfg.threshold ? "  CO     " : "  KHONG "}`,
    );
  }
}

// ============================================================
// [4] Bien do ROM (cua thu 2) — anh huong rieng
// ============================================================
console.log("\n=== [4] CUA THU 2: MIN_DEPTH_RATIO_CLEAN (bien do ROM) ===");
console.log("  Vi du nguoi tap co bien do ROM = 70% cua demo:");
console.log("  depthRatio = 0.70 >= 0.5 -> 'dat chuan' theo bien do  => KHONG chan rep o buoc nay.");
console.log("  -> Muon nong hon: ha MIN_DEPTH_RATIO_CLEAN 0.5 -> 0.4 hoac 0.35.");
console.log("  Vi du ROM 40% cua demo: 0.40 >= 0.5? KHONG -> bi chan o bien do");
console.log("  -> 0.35 thi 0.40 >= 0.35 -> qua. Nguoi tap ROM 40% van duoc tinh la dat chuan.");

console.log("\n============================================================");
