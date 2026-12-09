/**
 * Kiểm chứng ngưỡng `min_accuracy` của progression rules đã khớp với
 * hệ thống chấm điểm theo demo mới.
 *
 * Chạy: node scripts/verify-progression-thresholds.mjs
 *
 * Mục đích: đảm bảo ngưỡng mở khoá bài (70%) thực sự đạt được với hệ chấm
 * điểm hiện tại — không phải "trần điểm" khiến mọi rule bất khả thi.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const serverRoot = path.resolve(root, "..", "server");

let passes = 0;
let failures = 0;

/**
 * @param {string} name
 * @param {*} actual
 * @param {*} expected
 */
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    passes += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}`);
    console.log(`        expected: ${JSON.stringify(expected)}`);
    console.log(`        actual:   ${JSON.stringify(actual)}`);
  }
}

// ============================================================
// [1] Migration V108 tồn tại và hạ đúng các nhóm ngưỡng
// ============================================================
console.log("\n[1] Migration V108");

const migrationPath = path.join(
  serverRoot,
  "src/main/resources/db/migration/V108__align_progression_min_accuracy_with_demo_scoring.sql",
);
let migration = "";
try {
  migration = readFileSync(migrationPath, "utf8");
} catch {
  // File khong ton tai -> check duoi se FAIL, khien bao loi ro rang.
}

check("file migration V108 ton tai", migration.length > 0, true);
check("ha nguong 90 -> 70", migration.includes("min_accuracy = 90.000"), true);
check("ha nguong 85 -> 70", migration.includes("min_accuracy = 85.000"), true);
check("ha nguong 80 -> 70", migration.includes("min_accuracy = 80.000"), true);
check("chi sua rule ACTIVE", /WHERE status = 'ACTIVE'/.test(migration), true);
check("idempotent (khong tao rule moi)", /INSERT INTO progression_rules/.test(migration), false);

// ============================================================
// [2] Khong con nguong cao > 70 trong seed V99
// ============================================================
console.log("\n[2] Seed V99 chay sau V108 -> duoc chuan hoa");

const v99 = readFileSync(
  path.join(
    serverRoot,
    "src/main/resources/db/migration/V99__seed_progression_tree_and_plans_after_exercises.sql",
  ),
  "utf8",
);
// V99 chay TRUOC V108 (version 99 < 108) -> V108 se chuan hoa toan bo.
check("V99 co rule 80/85/90 (V108 se sua lai)", /,\s*90\.000\)/.test(v99), true);
check("V99 dung WHERE NOT EXISTS (khong ghi de rule da co)", v99.includes("WHERE NOT EXISTS"), true);

// ============================================================
// [3] Client: nhan muc nghiem ngat phai khop nguong moi
// ============================================================
console.log("\n[3] Client hien thi nguong");

const rulesPage = readFileSync(
  path.join(root, "src/pages/ProgressionRulesPage.jsx"),
  "utf8",
);
check(
  "nhan 'khong nghiem ngat' khi >= 70 (khong phai >= 75)",
  /Number\(rule\.minAccuracy\) >= 70 \?/.test(rulesPage),
  true,
);
check(
  "gia tri mac dinh cua form tao rule = 70",
  rulesPage.includes('minAccuracy: existing ? String(Number(existing.minAccuracy)) : "70"'),
  true,
);

// ============================================================
// [4] Xac nhan nguong 70 ACH DUOC voi he cham diem moi
// ============================================================
console.log("\n[4] Nguong 70 co dat duoc khong?");

const { scoreFromDeviation, combineScores, DTW_REFERENCE_DISTANCE, DEFAULT_DTW_WEIGHT } =
  await import(pathToFileURL(path.join(root, "src/utils/demoScoring.js")).href);
const { CLEAN_REP_SCORE } = await import(
  pathToFileURL(path.join(root, "src/utils/demoFormIssues.js")).href
);

const TOLERANCE = 15;
const MIN_ACCURACY = 70;

/**
 * % rep sach cua mot nguoi tap lech `dev` do (DTW xau nhat 0.35).
 * @param {number} dev
 */
function accuracy(dev) {
  const angle = scoreFromDeviation(dev, TOLERANCE);
  const score = combineScores({ angleScore: angle, distance: 0.35 });
  return score >= CLEAN_REP_SCORE ? 100 : 0;
}

// Nguoi tap XUAT SAC (lech 0 do) -> phai dat 100% -> mo khoa duoc rule 70%.
check("nguoi tap lech 0 do -> 100% clean", accuracy(0), 100);
check("nguoi tap lech 5 do -> 100% clean", accuracy(5), 100);
check("nguoi tap lech 8 do -> 100% clean", accuracy(8), 100);
check("nguoi tap lech 10 do -> 100% clean", accuracy(10), 100);
check("nguoi tap lech 12 do -> 100% clean", accuracy(12), 100);
// Nguoi tap SAI (lech 20 do tro len) -> khong dat -> khong mo khoa rule nao.
check("nguoi tap lech 20 do -> 0% clean (khong mo khoa)", accuracy(20), 0);
check("nguoi tap lech 30 do -> 0% clean (khong mo khoa)", accuracy(30), 0);

console.log(
  `  (nguong mo khoa ${MIN_ACCURACY}% | CLEAN_REP_SCORE=${CLEAN_REP_SCORE} | DTW tol=${DTW_REFERENCE_DISTANCE} | dtwWeight=${DEFAULT_DTW_WEIGHT})`,
);

// ============================================================
// [5] Mien xuat toi thieu cua rule (pass threshold) khop nguong 70
// ============================================================
console.log("\n[5] Pass threshold cua man ket qua");

const resultPage = readFileSync(path.join(root, "src/pages/ExerciseResultPage.jsx"), "utf8");
check("PASS_THRESHOLD = 70", /const PASS_THRESHOLD = 70;/.test(resultPage), true);

console.log("\n============================================================");
console.log(`Ket qua: ${passes} PASS, ${failures} FAIL`);
console.log("============================================================");
if (failures > 0) process.exitCode = 1;
