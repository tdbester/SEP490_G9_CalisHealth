/**
 * Kiem tra man nghi (session/rest) hien thi DUNG khoi thong so chinh cua man
 * tap (session/tracking) cho bai REPS.
 *
 * Chay: node scripts/verify-rest-summary.mjs
 *
 * Van de truoc do:
 *   - Man nghi hien `cleanReps / config.reps` (so rep DAT CHUAN ky thuat).
 *   - Man tap hien `reps.setReps` (tong rep dem duoc).
 *   => Tap du 12 rep van thay `0 / 12` o man nghi -> lech so lieu.
 *
 * Kiem tra:
 *   1) buildRestSummary cho bai REPS lay `totalReps` (khong phai cleanReps).
 *   2) Dinh dang giong man tracking: `12`, `/ 12 reps · Set 1 · 0:45`.
 *   3) Bai HOLD giu nguyen cach hien thi cu (giay).
 *   4) Man tracking truyen `setNumber` + `elapsedSeconds` sang man nghi.
 */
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

// ============================================================
// 1) Unit: buildRestSummary
// ============================================================
console.log("\n[1] Unit buildRestSummary");

const { buildRestSummary } = await import(
  pathToFileURL(path.join(root, "src/utils/restSummary.js")).href
);

// Bai REPS: tap du 12 rep, tat ca deu khong dat chuan ky thuat (cleanReps = 0).
const repsSummary = buildRestSummary({
  lastSet: {
    totalReps: 12,
    cleanReps: 0,
    setNumber: 1,
    elapsedSeconds: 45,
    formScore: 78,
  },
  config: { category: "REPS", reps: 12 },
  exerciseName: "Wall Push-up",
  doneSetNumber: 1,
});

check("bai REPS: value = tong rep dem duoc (khong phai cleanReps)", repsSummary.value, "12");
check("bai REPS: value dem 2 chu so", buildRestSummary({
  lastSet: { totalReps: 3 },
  config: { category: "REPS", reps: 12 },
  exerciseName: "Wall Push-up",
}).value, "03");
check("bai REPS: title giong man tracking", repsSummary.title, "Wall Push-up · Reps");
check(
  "bai REPS: sub giong man tracking",
  repsSummary.sub,
  "/ 12 reps · Set 1 · 0:45",
);
check("bai REPS: co nhan 'Số lần'", repsSummary.label, "member.rest.repsMetric");

// Bai REPS: chua co setNumber -> fallback sang doneSetNumber.
check(
  "bai REPS: setNumber fallback doneSetNumber",
  buildRestSummary({
    lastSet: { totalReps: 5 },
    config: { category: "REPS", reps: 12 },
    exerciseName: "Wall Push-up",
    doneSetNumber: 2,
  }).sub,
  "/ 12 reps · Set 2 · 0:00",
);

// Bai REPS: khong co lastSet -> 0 / target mac dinh 12.
check(
  "bai REPS: khong co lastSet -> 00 / 12 reps",
  buildRestSummary({
    lastSet: null,
    config: { category: "REPS", reps: 12 },
    exerciseName: "Wall Push-up",
  }).sub,
  "/ 12 reps · Set 0 · 0:00",
);

// Bai HOLD: giu nguyen cach hien thi cu.
const holdSummary = buildRestSummary({
  lastSet: { totalSeconds: 30, cleanSeconds: 28 },
  config: { category: "HOLD", durationSeconds: 30 },
  exerciseName: "Wall Push-up",
  doneSetNumber: 1,
});
check("bai HOLD: value = giay", holdSummary.value, "30s");
check("bai HOLD: khong co sub", holdSummary.sub, "");
check("bai HOLD: co nhan 'Giữ'", holdSummary.label, "member.rest.holdMetric");

// ============================================================
// 2) Man tracking truyen du so lieu sang man nghi
// ============================================================
console.log("\n[2] Man tracking truyen setNumber + elapsedSeconds");

const trackingPage = readFileSync(
  path.join(root, "src/pages/PoseTrackingPage.jsx"),
  "utf8",
);

check(
  "tracking: lastSet co setNumber",
  /setNumber:\s*currentSetNumber,/.test(trackingPage),
  true,
);
check(
  "tracking: lastSet co elapsedSeconds",
  /elapsedSeconds:\s*elapsed,/.test(trackingPage),
  true,
);
check(
  "tracking: lastSet REPS van giu totalReps + cleanReps",
  /totalReps:\s*reps\.setReps,/.test(trackingPage) &&
    /cleanReps:\s*reps\.setCleanReps,/.test(trackingPage),
  true,
);

// ============================================================
// 3) Man nghi dung util chung
// ============================================================
console.log("\n[3] Man nghi dung buildRestSummary");

const restPage = readFileSync(
  path.join(root, "src/pages/RestCountdownPage.jsx"),
  "utf8",
);

check(
  "rest: import buildRestSummary",
  restPage.includes('import { buildRestSummary } from "../utils/restSummary";'),
  true,
);
check(
  "rest: khong con hien cleanReps / config.reps",
  !restPage.includes("cleanReps ?? 0} / ${config.reps"),
  true,
);
check(
  "rest: render khoi thong so chinh (title + value + sub)",
  restPage.includes("rc-summary-title") &&
    restPage.includes("rc-summary-sub"),
  true,
);

// ============================================================
// 4) Khong dung lai "repsLeft" o man nghi
// ============================================================
console.log("\n[4] Man nghi khong dung repsLeft");

check(
  "rest: khong tham chieu repsLeft",
  !restPage.includes("repsLeft"),
  true,
);

console.log("\n============================================================");
console.log(`Ket qua: ${passes} PASS, ${failures} FAIL`);
console.log("============================================================");
if (failures > 0) process.exit(1);
