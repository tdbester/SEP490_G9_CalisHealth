/**
 * Kiểm chứng luồng "Tập lại" từ màn "Sửa tư thế" (Form correction).
 *
 * Chạy: node scripts/verify-retry-flow.mjs
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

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

const {
  TRACKING_SESSION_KEYS,
  buildExerciseDetailState,
  buildTrackingState,
  buildWorkoutExerciseList,
  describeExerciseVolume,
  normalizeExerciseItem,
} = await import(pathToFileURL(path.join(root, "src/utils/retrySession.js")).href);

// ============================================================
// [1] Danh sách bài của buổi tập
// ============================================================
console.log("\n[1] buildWorkoutExerciseList");

const queue = [
  { exerciseCode: "SQUAT", exerciseName: "Squat", category: "REPS", sets: 3, reps: 12 },
  { exerciseCode: "PUSHUP", exerciseName: "Wall Push-up", category: "REPS", sets: 3, reps: 12 },
  { exerciseCode: "PLANK", exerciseName: "Plank", category: "HOLD", sets: 3, durationSeconds: 30 },
];

// Bài đang tập là bài giữa -> danh sách phải gồm bài đang tập + bài sau nó.
const listMid = buildWorkoutExerciseList({
  current: { exerciseCode: "PUSHUP", exerciseName: "Wall Push-up", category: "REPS" },
  queue,
});
check("bài đang tập đứng đầu", listMid[0].exerciseCode, "PUSHUP");
check("danh sách gồm 2 bài (đang tập + sau)", listMid.length, 2);
check("bài sau là bài cuối", listMid[1].exerciseCode, "PLANK");
check(
  "bài HOLD giữ đúng category + duration",
  [listMid[1].category, listMid[1].durationSeconds],
  ["HOLD", 30],
);

// Bài đang tập là bài CUỐI -> không còn bài nào sau.
const listLast = buildWorkoutExerciseList({
  current: { exerciseCode: "PLANK", exerciseName: "Plank" },
  queue,
});
check("bài cuối -> danh sách chỉ có 1 bài", listLast.length, 1);

// Bài đang tập là bài ĐẦU -> danh sách gồm cả 3 bài.
const listFirst = buildWorkoutExerciseList({
  current: { exerciseCode: "SQUAT", exerciseName: "Squat" },
  queue,
});
check("bài đầu -> danh sách đủ 3 bài", listFirst.length, 3);

// Không có `queue` -> dùng `nextExercises` do màn tracking truyền xuống.
const listFallback = buildWorkoutExerciseList({
  current: { exerciseCode: "SQUAT", exerciseName: "Squat" },
  queue: [],
  nextExercises: [{ exerciseCode: "PUSHUP", exerciseName: "Wall Push-up" }],
});
check("fallback nextExercises -> 2 bài", listFallback.length, 2);
check("fallback: bài đang tập đứng đầu", listFallback[0].exerciseCode, "SQUAT");
check("fallback: bài sau là nextExercises", listFallback[1].exerciseCode, "PUSHUP");

// Không có gì cả -> danh sách rỗng (không vỡ).
check("không có dữ liệu -> danh sách rỗng", buildWorkoutExerciseList({}).length, 0);

// Loại trùng mã bài.
const listDup = buildWorkoutExerciseList({
  current: { exerciseCode: "SQUAT" },
  queue: [...queue, { exerciseCode: "SQUAT", exerciseName: "Squat" }],
});
check("loại trùng mã bài", listDup.length, 3);

// ============================================================
// [2] State cho màn chi tiết / màn tập
// ============================================================
console.log("\n[2] buildExerciseDetailState / buildTrackingState");

const detailState = buildExerciseDetailState(
  { exerciseCode: "PLANK", exerciseName: "Plank", category: "HOLD", sets: 3, durationSeconds: 30, restSeconds: 45 },
  { index: 3, total: 3, nextExercises: [{ exerciseCode: "X" }] },
);
check("chi tiết: index", detailState.index, 3);
check("chi tiết: total", detailState.total, 3);
check("chi tiết: restSeconds", detailState.restSeconds, 45);
check("chi tiết: category HOLD", detailState.category, "HOLD");
check("chi tiết: nextExercises chuẩn hoá", detailState.nextExercises.length, 1);
check("chi tiết: nextExercises có mã", detailState.nextExercises[0].exerciseCode, "X");

const trackingState = buildTrackingState(
  { exerciseCode: "SQUAT", exerciseName: "Squat", category: "REPS", sets: 3, reps: 12 },
  { index: 1, total: 3, nextExercises: [] },
);
check("tracking: exerciseCode", trackingState.exerciseCode, "SQUAT");
check("tracking: sets", trackingState.sets, 3);
check("tracking: reps", trackingState.reps, 12);
check("tracking: index", trackingState.index, 1);
check("tracking: total", trackingState.total, 3);

// Bài thiếu cấu hình -> dùng mặc định.
const trackingDefault = buildTrackingState({ exerciseCode: "X" }, {});
check("tracking: sets mặc định", trackingDefault.sets, 3);
check("tracking: reps mặc định", trackingDefault.reps, 12);
check("tracking: restSeconds mặc định", trackingDefault.restSeconds, 60);

// ============================================================
// [3] Mô tả cấu hình bài
// ============================================================
console.log("\n[3] describeExerciseVolume");

const viT = (key, opts = {}) => {
  if (key === "member.plan.secondsUnit") return `${opts.count} giây`;
  if (key === "member.plan.repsUnit") return `${opts.count} lần`;
  return `${opts.sets} hiệp × ${opts.count}`;
};
const enT = (key, opts = {}) => {
  if (key === "member.plan.secondsUnit") return `${opts.count}s`;
  if (key === "member.plan.repsUnit") return `${opts.count} reps`;
  return `${opts.sets} sets × ${opts.count}`;
};

check("mô tả bài REPS (vi)", describeExerciseVolume({ exerciseCode: "A", sets: 3, reps: 12 }, viT), "3 hiệp × 12 lần");
check("mô tả bài HOLD (vi)", describeExerciseVolume({ exerciseCode: "A", category: "HOLD", sets: 3, durationSeconds: 30 }, viT), "3 hiệp × 30 giây");
check("mô tả bài REPS (en)", describeExerciseVolume({ exerciseCode: "A", sets: 3, reps: 12 }, enT), "3 sets × 12 reps");

// ============================================================
// [4] Key sessionStorage cần xoá khi tập lại
// ============================================================
console.log("\n[4] TRACKING_SESSION_KEYS");

const trackingPage = readFileSync(path.join(root, "src/pages/PoseTrackingPage.jsx"), "utf8");
const keyList = [];
for (const match of trackingPage.matchAll(/const\s+([A-Z_]+_KEY)\s*=\s*"(calishealth\.tracking\.[a-zA-Z]+)"/g)) {
  keyList.push(match[2]);
}
check("đủ 5 key tracking", TRACKING_SESSION_KEYS.length, 5);
check(
  "mọi key tracking trong màn tracking đều được xoá",
  TRACKING_SESSION_KEYS.every((key) => keyList.includes(key)),
  true,
);

// ============================================================
// [5] Màn "Sửa tư thế" dùng đúng luồng
// ============================================================
console.log("\n[5] FormCorrectionPage dùng luồng mới");

const correctionPage = readFileSync(path.join(root, "src/pages/FormCorrectionPage.jsx"), "utf8");
check(
  "nút retry mở menu (không gọi API trực tiếp)",
  correctionPage.includes("onClick={() => setRetryOpen(true)}"),
  true,
);
check("không còn handler retryExercise cũ", correctionPage.includes("retryExercise("), false);
check("có lựa chọn tập lại từ đầu", correctionPage.includes("restartCurrentExercise"), true);
check("có lựa chọn chọn bài trong buổi tập", correctionPage.includes("openWorkoutExerciseWithDetail"), true);
check(
  "chọn bài -> đi qua màn CHI TIẾT bài tập",
  /navigate\(`\/exercises\/\$\{encodeURIComponent\(item\.exerciseCode\)\}`/.test(correctionPage),
  true,
);
check("xoá sạch session khi tập lại", correctionPage.includes("clearTrackingSession"), true);
check(
  "dùng danh sách bài của buổi tập",
  correctionPage.includes("readWorkoutQueue"),
  true,
);

// ============================================================
// [6] Kế hoạch ngày ghi danh sách bài của buổi
// ============================================================
console.log("\n[6] DailyWorkoutPlan ghi danh sách bài buổi tập");

const planPage = readFileSync(path.join(root, "src/pages/DailyWorkoutPlan.jsx"), "utf8");
check("gọi setWorkoutQueue", planPage.includes("setWorkoutQueue("), true);

const workoutResults = readFileSync(path.join(root, "src/utils/workoutResults.js"), "utf8");
check("workoutResults có setWorkoutQueue", workoutResults.includes("export function setWorkoutQueue"), true);
check("workoutResults có readWorkoutQueue", workoutResults.includes("export function readWorkoutQueue"), true);

// ============================================================
// [7] Ngưỡng chấm điểm mới
// ============================================================
console.log("\n[7] Ngưỡng chấm điểm (Phần 1)");

const { CLEAN_REP_SCORE, CLEAN_JOINT_SCORE } = await import(
  pathToFileURL(path.join(root, "src/utils/demoFormIssues.js")).href
);
const { DTW_REFERENCE_DISTANCE, DEFAULT_DTW_WEIGHT } = await import(
  pathToFileURL(path.join(root, "src/utils/demoScoring.js")).href
);

check("CLEAN_REP_SCORE = 60", CLEAN_REP_SCORE, 60);
check("CLEAN_JOINT_SCORE = 50", CLEAN_JOINT_SCORE, 50);
check("DTW_REFERENCE_DISTANCE = 1.2", DTW_REFERENCE_DISTANCE, 1.2);
check("DEFAULT_DTW_WEIGHT = 0.2", DEFAULT_DTW_WEIGHT, 0.2);

console.log("\n============================================================");
console.log(`Ket qua: ${passes} PASS, ${failures} FAIL`);
console.log("============================================================");
if (failures > 0) process.exitCode = 1;
