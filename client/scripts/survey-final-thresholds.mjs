/**
 * MÔ PHỎNG KẾT QUẢ CHẤM ĐIỂM với ngưỡng HIỆN TẠI.
 *
 * Chạy: node scripts/survey-final-thresholds.mjs
 *
 * Mục đích: xác nhận bằng số liệu rằng sau khi nới ngưỡng, mọi kiểu người
 * tập đều nhận kết quả hợp lý (không còn 0% vô nghĩa, không còn 100% cho
 * người tập sai).
 */
import { pathToFileURL } from "node:url";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

const { scoreFromDeviation, combineScores, DTW_REFERENCE_DISTANCE, DEFAULT_DTW_WEIGHT } =
  await import(pathToFileURL(path.join(root, "src/utils/demoScoring.js")).href);
const { CLEAN_REP_SCORE, CLEAN_JOINT_SCORE } = await import(
  pathToFileURL(path.join(root, "src/utils/demoFormIssues.js")).href
);

const TOLERANCE = 15;

console.log("\n============================================================");
console.log("  CẤU HÌNH CHẤM ĐIỂM HIỆN TẠI");
console.log("============================================================");
console.log(`  DTW_REFERENCE_DISTANCE : ${DTW_REFERENCE_DISTANCE}`);
console.log(`  DEFAULT_DTW_WEIGHT     : ${DEFAULT_DTW_WEIGHT}`);
console.log(`  CLEAN_REP_SCORE        : ${CLEAN_REP_SCORE}`);
console.log(`  CLEAN_JOINT_SCORE      : ${CLEAN_JOINT_SCORE}`);
console.log(`  MIN_DEPTH_RATIO_CLEAN  : 0.5`);

/**
 * Điểm rep của 1 lần tập.
 * @param {number} dev - độ lệch góc (độ)
 * @param {number} dtwDistance - khoảng cách DTW thực tế
 */
function repScore(dev, dtwDistance) {
  return combineScores({
    angleScore: scoreFromDeviation(dev, TOLERANCE),
    distance: dtwDistance,
  });
}

/**
 * Tỉ lệ rep đạt chuẩn.
 * @param {number[]} devs
 * @param {number} dtwDistance
 */
function cleanRate(devs, dtwDistance) {
  const clean = devs.filter((dev) => repScore(dev, dtwDistance) >= CLEAN_REP_SCORE).length;
  return Math.round((clean / devs.length) * 100);
}

const PROFILES = {
  "Xuat sac 0-5 do": [2, 3, 1, 4, 2, 3, 0, 5, 2, 1, 3, 2],
  "Tot 5-12 do": [6, 8, 5, 10, 7, 9, 4, 11, 6, 8, 5, 7],
  "Binh thuong 12-20 do": [12, 15, 11, 18, 13, 16, 10, 19, 14, 12, 17, 15],
  "Kem 18-26 do": [19, 22, 18, 25, 21, 24, 19, 26, 20, 23, 19, 25],
  "Sai 26-40 do": [30, 35, 28, 40, 32, 25, 38, 33, 27, 36, 29, 34],
};

console.log("\n============================================================");
console.log("  TỈ LỆ ĐẠT CHUẨN (% rep sạch) theo kiểu người tập");
console.log("============================================================");
console.log("  Kiểu tập              | DTW tốt 0.05 | DTW TB 0.20 | DTW xấu 0.35");
for (const [name, devs] of Object.entries(PROFILES)) {
  const good = cleanRate(devs, 0.05);
  const mid = cleanRate(devs, 0.2);
  const bad = cleanRate(devs, 0.35);
  console.log(
    `  ${name.padEnd(22)} | ${String(good).padStart(11)}% | ${String(mid).padStart(9)}% | ${String(bad).padStart(9)}%`,
  );
}

console.log("\n============================================================");
console.log("  ĐIỂM REP THEO ĐỘ LỆCH GÓC (DTW xấu nhất 0.35)");
console.log("============================================================");
console.log("  lech(do) |  diem goc |  diem DTW |  diem rep | dat chuan?");
for (let dev = 0; dev <= 40; dev += 2) {
  const score = repScore(dev, 0.35);
  console.log(
    `  ${String(dev).padStart(8)} | ${scoreFromDeviation(dev, TOLERANCE).toFixed(1).padStart(8)} | ${scoreFromDeviation(0.35, DTW_REFERENCE_DISTANCE).toFixed(1).padStart(8)} | ${score.toFixed(1).padStart(8)} | ${score >= CLEAN_REP_SCORE ? "  CO     " : "  KHONG "}`,
  );
}

console.log("\n  Ngưỡng ghi lỗi khớp (CLEAN_JOINT_SCORE = " + CLEAN_JOINT_SCORE + "):");
for (let dev = 0; dev <= 30; dev += 5) {
  const score = scoreFromDeviation(dev, TOLERANCE);
  console.log(
    `  lech ${String(dev).padStart(2)} do -> diem ${score.toFixed(1).padStart(5)} -> ${score < CLEAN_JOINT_SCORE ? "BI GHI LOI" : "khong ghi loi"}`,
  );
}

console.log("\n============================================================");
console.log("  KẾT LUẬN");
console.log("============================================================");
const perfect = repScore(0, 0.35);
console.log(`  Rep hoàn hảo (lech 0 do, DTW xau nhat): ${perfect.toFixed(1)} diem`);
console.log(`  -> dat chuan khong? ${perfect >= CLEAN_REP_SCORE ? "CO (khong con tran diem)" : "KHONG (van bi tran diem)"}`);
console.log(`  Nguong dat chuan: ${CLEAN_REP_SCORE}`);

console.log("\n============================================================");
