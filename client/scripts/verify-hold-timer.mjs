/**
 * Kiem chung gia thuc: bai HOLD co dem duoc thoi gian giu hay khong.
 *
 * Chay: node scripts/verify-hold-timer.mjs
 *
 * LY DO CO TEST NAY
 *   Bai "Arm Circles & Shoulder Mobility Flow" (EX_246, category = HOLD,
 *   duration = 30s) khi member vao man tap thi THOI GIAN KHONG CHAY.
 *
 *   Bai HOLD dem theo `cleanSeconds` — chi dem thoi gian giu DUNG tu the.
 *   Thoi gian chi duoc dem khi frame hien tai co diem >= CLEAN_JOINT_SCORE
 *   so voi tu the cua demo (giai doan 7 - cham diem theo demo).
 *
 *   Voi bai HOLD, `demoSession.scoreFrame()` so frame voi REP 0 cua demo.
 *   Neu demo la bai CHUYEN DONG (arm circles -> video co nhieu rep, moi rep
 *   mot vi tri khuac nhau trong chu ky), thi rep 0 chi la MOT vi tri ->
 *   frame o vi tri khac se lech > 15 do -> diem < 60 -> `cleanSeconds` KHONG
 *   BAO GIO tang -> dong ho giu dung im.
 *
 *   Fix: bai HOLD so frame voi TAT CA cac moc tu the cua demo (moc theo FRAME
 *   neu demo luu frame tho, ngược lai moc theo goc trung binh cua tung rep)
 *   va lay diem tot nhat — giu duoc o BAT KY vi tri nao trong chu ky deu la
 *   "dung tu the".
 *
 * FIXTURE
 *   `scripts/fixtures/hold-ex246.json` — quy dao tham chieu + frame tho thuc te
 *   cua EX_246 (sinh bang `scripts/build-hold-fixture.mjs` tu DB). Test khong
 *   can DB.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const load = (file) => import(pathToFileURL(path.join(root, file)).href);

const pose3d = await load("src/utils/pose3d.js");
const scoring = await load("src/utils/demoScoring.js");
const formIssues = await load("src/utils/demoFormIssues.js");
const sessionModule = await load("src/utils/demoScoringSession.js");
const { TRACKED_JOINTS, jointAngle3D } = pose3d;
const { scoreRepAgainstDemo } = scoring;
const { CLEAN_JOINT_SCORE } = formIssues;

/**
 * Nguong ghi loi khop TAI THOI DIEM phat hien bug: 60.
 *
 * <p>Luc do `CLEAN_JOINT_SCORE` = 60, cach CU (chi so voi rep 0) that bai o
 * nhieu vi tri -> dong ho giu dung im. Sau khi ha nguong xuong 50, cach CU
 * that bai o it vi tri hon, nhung van YEU hon cach MOI -> dung nguong LEGACY
 * de kiem chung dung nguyen nhan cua bug.
 */
const LEGACY_CLEAN_JOINT_SCORE = 60;
const { createDemoScoringSession, buildDemoPoseMasks } = sessionModule;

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

const fixture = JSON.parse(readFileSync(path.join(root, "scripts/fixtures/hold-ex246.json"), "utf8"));

console.log("\n[1] Fixture khop voi du lieu thuc te cua EX_246");
check("EX_246 co 11 rep trong chu ky", fixture.reps.length, 11);
check("moi rep day du 6 khop", fixture.reps.every((r) => Object.keys(r.joints).length === 6), true);
check("co frame tho de kiem chung", fixture.frames.length > 0, true);

console.log("\n[2] Moc tu the theo FRAME duoc sinh tu frame tho cua demo");
const poseMasks = buildDemoPoseMasks(
  fixture.frames.map((f) => ({
    repIndex: f.repIndex,
    frames: [{ points: f.points, frameIndex: f.frameIndex }],
  })),
  TRACKED_JOINTS,
);
check("sinh duoc moc cho tung frame demo", poseMasks.length, fixture.frames.length);
check(
  "moc co day du khop",
  poseMasks.every((m) => Object.keys(m).length === TRACKED_JOINTS.length),
  true,
);

console.log("\n[3] BAI TO CHAY: cach CU (chi so voi rep 0) bo loi that su");
/**
 * Kiem tra tung VI TRI trong chu ky cua demo.
 *
 * <p>Truong hop that: nguoi tap giu o vi tri cua rep N (khac rep 0). Frame
 * do co goc do cua vi tri do -> so voi goc TRUNG BINH cua rep 0 se lech
 * nhieu (vi du SHOULDER cua rep 0 = 77.79 do, cua rep 10 = 53.28 do ->
 * lech 24.5 do > 15 do -> diem < nguong sach).
 *
 * @param {Array} demoReps - quy dao demo
 * @param {string} label - ten bai
 */
function checkEveryPositionCounts(demoReps, label) {
  const failedOld = [];
  const failedNew = [];
  for (const demoRep of demoReps) {
    // Goc do THUC cua vi tri do (tu frame tho cua demo), khong phai goc avg.
    const frame = fixture.frames.find(
      (f) => f.repIndex === demoRep.repIndex && f.measured && f.measured.SHOULDER != null,
    );
    const measured = frame?.measured;
    if (!measured) continue;

    // CACH CU (sai): chi so voi rep 0.
    const vsRep0 = scoreRepAgainstDemo({
      userAngles: TRACKED_JOINTS.map((j) => ({ joint: j, angle: measured[j] })),
      demoRep: demoReps[0].joints,
      phase: "avg",
    });
    // NGUONG GOC (60) - dung de kiem chung nguyen nhan cua bug: tai thoi diem
    // bug phat hien, nguong ghi loi khop la 60 nen cach CU that bai o nhieu vi
    // tri -> dong ho giu dung im. Sau khi ha nguong xuong 50 (CLEAN_JOINT_SCORE
    // hien tai) cach CU khong con that bai o 0/11 nua, nhung van YEU hon cach
    // MOI (dien luon 100) -> phai kiem chung bang cach so sanh diem.
    if (!vsRep0.details.length || vsRep0.score < LEGACY_CLEAN_JOINT_SCORE) {
      failedOld.push(demoRep.repIndex);
    }

    // CACH MOI: so voi tat ca moc -> diem tot nhat.
    let best = null;
    for (const mask of poseMasks) {
      const r = scoreRepAgainstDemo({
        userAngles: TRACKED_JOINTS.map((j) => ({ joint: j, angle: measured[j] })),
        demoRep: mask,
        phase: "avg",
      });
      if (!r.details.length) continue;
      if (best == null || r.score > best) best = r.score;
    }
    if (best == null || best < CLEAN_JOINT_SCORE) failedNew.push(demoRep.repIndex);
  }
  console.log(`        ${label}: cach cu that bai o ${failedOld.length}/${demoReps.length} vi tri`);
  check(`${label}: moi vi tri trong chu ky deu cham duoc (cach moi)`, failedNew, []);
  check(`${label}: cach cu that bai that su (xac nhan nguyen nhan)`, failedOld.length > 0, true);
}

checkEveryPositionCounts(fixture.reps, "EX_246 Arm Circles");

console.log("\n[4] Phien cham diem that: frame nao cung phai cham duoc");
const session = createDemoScoringSession({
  reference: {
    hasReference: true,
    demoScore: 100,
    reps: fixture.reps.flatMap((r) =>
      Object.entries(r.joints).map(([joint, entry]) => ({
        repIndex: r.repIndex,
        joint,
        topAngle: entry.topAngle,
        bottomAngle: entry.bottomAngle,
        avgAngle: entry.avgAngle,
      })),
    ),
    frames: fixture.frames.map((f) => ({
      repIndex: f.repIndex,
      frameIndex: f.frameIndex,
      landmarksJson: JSON.stringify(f.points),
    })),
  },
});

let scored = 0;
let clean = 0;
for (const frame of fixture.frames) {
  const result = session.scoreFrame(frame.points);
  if (!result) continue;
  scored += 1;
  if (result.score >= CLEAN_JOINT_SCORE) clean += 1;
}
console.log(`        frame duoc cham: ${scored}/${fixture.frames.length}, dat nguong sach: ${clean}`);
check("moc theo frame: moi frame demo deu cham duoc", clean, fixture.frames.length);

console.log("\n[5] Code khong con hard-code rep 0 cho bai HOLD");
const source = readFileSync(path.join(root, "src/utils/demoScoringSession.js"), "utf8");
for (const marker of ["function scoreFrame(", "function takeHoldPoseResult(", "function peekHoldPoseScore("]) {
  const start = source.indexOf(marker);
  const end = source.indexOf("\n  function ", start + 10);
  const body = source.slice(start, end === -1 ? start + 2000 : end);
  const fnName = marker.replace("function ", "").replace("(", "");
  check(
    `${fnName} khong con pickDemoRep(demoReps, 0)`,
    /pickDemoRep\(demoReps,\s*0\)/.test(body),
    false,
  );
  check(
    `${fnName} dung scoreAgainstAngles / scoreAgainstDemoPoses`,
    /scoreAgainst(Angles|DemoPoses)/.test(body),
    true,
  );
}

console.log("\n[6] Bai REPS van phai so tung rep tuong ung (khong doi)");
const endRepBody = source.slice(
  source.indexOf("function endRep("),
  source.indexOf("function takeSetScore("),
);
check(
  "endRep van dung pickDemoRep(demoReps, repCounter)",
  /pickDemoRep\(demoReps,\s*repCounter\)/.test(endRepBody),
  true,
);

console.log("\n============================================================");
console.log(`Ket qua: ${passes} PASS, ${failures} FAIL`);
console.log("============================================================");
if (failures > 0) process.exit(1);
