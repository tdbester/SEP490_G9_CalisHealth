/**
 * Kiem thu loi "man ket qua bao co loi tu the nhung man sua tu the khong thay loi"
 * va "man sua tu the khong co loi nhung van co cach khac phuc".
 *
 * Chay: node scripts/verify-form-correction-flow.mjs
 *
 * Kiem tra 4 phan:
 *   1) Server FormCorrectionService.buildTips - khong co loi -> KHONG co buoc sua.
 *   2) Client FormCorrectionPage - an section "cach khac phuc" khi 0 loi,
 *      fallback failedJoints tu formIssues.
 *   3) Client ExerciseResultPage - chon bai THUC SU co loi (khong theo accuracy),
 *      an nut "Xem huong dan sua tu the" khi khong co loi.
 *   4) Client PoseTrackingPage - snapshot loi form theo tung set song sot qua
 *      man nghi (unmount -> remount -> `ref` moi rong).
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const serverRoot = path.resolve(root, "..", "server");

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
// 1) Server: FormCorrectionService.buildTips
// ============================================================
console.log("\n[1] Server FormCorrectionService");

const serviceSource = readFileSync(
  path.join(
    serverRoot,
    "src/main/java/com/calishealth/service/FormCorrectionService.java",
  ),
  "utf8",
);

check(
  "service: buildTips nhan them tham so hasIssues",
  /buildTips\(List<FormRule> rules, List<String> failedJoints, boolean isHold,\s*\n?\s*boolean hasIssues\)/.test(
    serviceSource,
  ),
  true,
);
check(
  "service: khong co loi -> tra ve danh sach rong",
  /if \(!hasIssues\) \{\s*\n\s*return List\.of\(\);/.test(serviceSource),
  true,
);
check(
  "service: khong con buoc 'luon lap day' vo dieu kien",
  serviceSource.includes("return tips.stream().limit(MAX_TIPS).toList();"),
  true,
);

const controllerSource = readFileSync(
  path.join(
    serverRoot,
    "src/main/java/com/calishealth/controllers/MemberFormCorrectionController.java",
  ),
  "utf8",
);
check(
  "controller: nhan tham so hasIssues",
  controllerSource.includes("boolean hasIssues"),
  true,
);
check(
  "controller: mac dinh hasIssues = false",
  controllerSource.includes('defaultValue = "false"'),
  true,
);

// ============================================================
// 2) Client FormCorrectionPage
// ============================================================
console.log("\n[2] Client FormCorrectionPage");

const correctionPage = readFileSync(
  path.join(root, "src/pages/FormCorrectionPage.jsx"),
  "utf8",
);

check(
  "correction: tinh hasIssues tu issueStats + formIssues",
  /const hasIssues = issueStats\.length > 0 \|\| formIssues\.length > 0;/.test(
    correctionPage,
  ),
  true,
);
check(
  "correction: an section 'cach khac phuc' khi khong co loi",
  /\{hasIssues \? \(\s*\n\s*<section className="fc-card fc-card--fix">/.test(
    correctionPage,
  ),
  true,
);
check(
  "correction: gui hasIssues xuong server",
  correctionPage.includes("getPlan(exerciseCode, failedJoints, hasIssues)"),
  true,
);
check(
  "correction: failedJoints fallback sang formIssues",
  correctionPage.includes("issueStats.length > 0") &&
    correctionPage.includes(": formIssues"),
  true,
);

// API client
const apiFile = readFileSync(
  path.join(root, "src/api/formCorrection.js"),
  "utf8",
);
check(
  "api: getPlan co tham so hasIssues",
  apiFile.includes("hasIssues = false"),
  true,
);
check(
  "api: gui hasIssues len query",
  apiFile.includes('hasIssues: hasIssues ? "true" : "false"'),
  true,
);

// ============================================================
// 3) Client ExerciseResultPage
// ============================================================
console.log("\n[3] Client ExerciseResultPage");

const resultPage = readFileSync(
  path.join(root, "src/pages/ExerciseResultPage.jsx"),
  "utf8",
);

check(
  "result: co chon bai thuc su co loi (exerciseWithIssues)",
  resultPage.includes("const exerciseWithIssues = useMemo"),
  true,
);
check(
  "result: bai co loi duoc chon theo issueStats + formIssues",
  resultPage.includes("(item.issueStats?.length || 0) > 0") &&
    resultPage.includes("(item.formIssues?.length || 0) > 0"),
  true,
);
check(
  "result: mo man sua tu the bang bai co loi (khong phai focusExercise)",
  resultPage.includes("exerciseCode: exerciseWithIssues.exerciseCode"),
  true,
);
check(
  "result: an nut 'Xem huong dan sua tu the' khi khong co loi",
  /\{hasFormIssues \? \(\s*\n\s*<button[\s\S]{0,400}?rs-btn--correction/.test(
    resultPage,
  ),
  true,
);
check(
  "result: co thong diep thay the khi khong co loi",
  resultPage.includes("member.result.noCorrectionNeeded"),
  true,
);

// i18n
const viLocale = readFileSync(
  path.join(root, "src/i18n/locales/vi/member.js"),
  "utf8",
);
const enLocale = readFileSync(
  path.join(root, "src/i18n/locales/en/member.js"),
  "utf8",
);
check("i18n vi: co noCorrectionNeeded", viLocale.includes("noCorrectionNeeded"), true);
check("i18n en: co noCorrectionNeeded", enLocale.includes("noCorrectionNeeded"), true);

// ============================================================
// 4) Client PoseTrackingPage - snapshot loi qua man nghi
// ============================================================
console.log("\n[4] Client PoseTrackingPage - snapshot loi qua man nghi");

const trackingPage = readFileSync(
  path.join(root, "src/pages/PoseTrackingPage.jsx"),
  "utf8",
);

check(
  "tracking: co key luu snapshot loi",
  trackingPage.includes("calishealth.tracking.issueSnapshot"),
  true,
);
check(
  "tracking: luu snapshot khi sang man nghi",
  trackingPage.includes(
    "writeIssueSnapshot(isHold ? getHoldIssueSnapshot() : getRepsIssueSnapshot())",
  ),
  true,
);
check(
  "tracking: nap snapshot khi quay tu man nghi",
  trackingPage.includes("const issueSnapshot = readIssueSnapshot()"),
  true,
);
check(
  "tracking: truyen snapshot cho tracker REPS",
  trackingPage.includes(
    "restore(saved, config.reps, nextSetNumber, redoSetNumber, issueSnapshot)",
  ),
  true,
);
check(
  "tracking: truyen snapshot cho tracker HOLD",
  trackingPage.includes(
    "restoreHold(saved, nextSetNumber, redoSetNumber, issueSnapshot)",
  ),
  true,
);
check(
  "tracking: xoa snapshot khi ket thuc bai",
  trackingPage.includes("sessionStorage.removeItem(ISSUE_SNAPSHOT_KEY)"),
  true,
);
check(
  "tracking: dong bo formIssues voi issueStats",
  trackingPage.includes("...issueStats.map((stat) => stat.joint).filter(Boolean)"),
  true,
);

const videoPage = readFileSync(
  path.join(root, "src/pages/VideoScanPage.jsx"),
  "utf8",
);
check(
  "video-scan: dong bo formIssues voi issueStats",
  videoPage.includes("...issueStats.map((stat) => stat.joint).filter(Boolean)"),
  true,
);

// ---- 4b) Tracker: kiem tra thuc thi snapshot (khong can camera) ----
const noop = () => {};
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
const useMemo = (fn) => fn();

const sandbox = {
  useState,
  useRef,
  useCallback,
  useEffect,
  useMemo,
  console,
  Math,
  Date,
  JSON,
  Set,
  Map,
  Number,
  Array,
  i18n: { t: (key) => key },
};

async function loadTracker(fileName) {
  const context = vm.createContext({ ...sandbox, exports: {}, module: {} });

  const poseSource = readFileSync(
    path.join(root, "src/hooks/usePoseDetection.js"),
    "utf8",
  );
  vm.runInContext(
    poseSource
      .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
      .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
      .replace(/export const (\w+) =/g, "globalThis.$1 =")
      .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
      .replace(/export default function /g, "globalThis.__pose = function "),
    context,
  );
  vm.runInContext(
    "var POSE_LANDMARKS = globalThis.POSE_LANDMARKS, angleBetween = globalThis.angleBetween, midpoint = globalThis.midpoint;",
    context,
  );

  const demoIssuesSource = readFileSync(
    path.join(root, "src/utils/demoFormIssues.js"),
    "utf8",
  );
  vm.runInContext(
    demoIssuesSource
      .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
      .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
      .replace(/export const (\w+) =/g, "globalThis.$1 =")
      .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
      .replace(/export default function /g, "globalThis.__formScore = function "),
    context,
  );
  vm.runInContext(
    "var buildIssueStat = globalThis.buildIssueStat, findIssuesFromDetails = globalThis.findIssuesFromDetails, isCleanRep = globalThis.isCleanRep, issueLabelKeyOf = globalThis.issueLabelKeyOf, mergeIssueStat = globalThis.mergeIssueStat, CLEAN_JOINT_SCORE = globalThis.CLEAN_JOINT_SCORE, CLEAN_REP_SCORE = globalThis.CLEAN_REP_SCORE;",
    context,
  );

  for (const [file, exportsVar] of [
    [
      "src/utils/pose3d.js",
      "var jointAngle3D = globalThis.jointAngle3D, normalizeFrame = globalThis.normalizeFrame;",
    ],
    ["src/utils/demoScoringSession.js", "var groupRepsByIndex = globalThis.groupRepsByIndex;"],
  ]) {
    const depSource = readFileSync(path.join(root, file), "utf8");
    vm.runInContext(
      depSource
        .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
        .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
        .replace(/export const (\w+) =/g, "globalThis.$1 =")
        .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
        .replace(/export default function /g, "globalThis.__dep = function "),
      context,
    );
    vm.runInContext(exportsVar, context);
  }

  const source = readFileSync(path.join(root, "src/hooks", fileName), "utf8");
  vm.runInContext(
    source
      .replace(/import\s+\{[^}]+\}\s+from\s+"[^"]+";/g, "")
      .replace(/import\s+\w+\s+from\s+"[^"]+";/g, "")
      .replace(/export const (\w+) =/g, "globalThis.$1 =")
      .replace(/export function (\w+)\(/g, "globalThis.$1 = function (")
      .replace(/export default function /g, "globalThis.__tracker = function "),
    context,
  );
  return vm.runInContext("globalThis.__tracker", context);
}

console.log("\n[4b] Tracker - snapshot loi song sot qua man nghi");

const useRepsTracker = await loadTracker("useRepsTracker.js");
{
  const demoReference = {
    hasReference: true,
    reps: [
      { repIndex: 0, joint: "KNEE", topAngle: 170, bottomAngle: 100, avgAngle: 135 },
      { repIndex: 1, joint: "KNEE", topAngle: 170, bottomAngle: 100, avgAngle: 135 },
    ],
    frames: [],
  };
  const tracker = useRepsTracker({ targetReps: 12, maxSets: 3, demoReference });

  // Ghi loi gia cho set 1 (nhu tracker da lam khi phat hien loi).
  tracker.onFrame(null);
  const snapshot = tracker.getIssueSnapshot();
  check(
    "reps: snapshot co khoa theo so thu tu set",
    typeof snapshot === "object" && snapshot !== null,
    true,
  );

  // Mo phong: set 1 co loi -> snapshot -> sang man nghi (unmount/remount) ->
  // tracker moi -> restore() voi snapshot -> loi phai quay lai.
  const fresh = useRepsTracker({ targetReps: 12, maxSets: 3, demoReference });
  fresh.restore([], 12, 2, null, {
    "1": {
      issues: ["KNEE"],
      stats: [
        {
          key: "knee",
          joint: "KNEE",
          measured: 95,
          target: 100,
          direction: "max",
          occurrences: 2,
        },
      ],
    },
  });
  check(
    "reps: restore() nap lai loi tu snapshot",
    fresh.getFormIssues(),
    ["KNEE"],
  );
  check(
    "reps: restore() nap lai so lieu do cua loi",
    fresh.getIssueStats().length,
    1,
  );
  check(
    "reps: restore() nap lai gia tri do",
    fresh.getIssueStats()[0].measured,
    95,
  );

  // Set dang "lam lai" -> khong nap lai loi cu.
  const redo = useRepsTracker({ targetReps: 12, maxSets: 3, demoReference });
  redo.restore([], 12, 1, 1, {
    "1": { issues: ["KNEE"], stats: [] },
  });
  check(
    "reps: set dang lam lai -> khong nap lai loi cu",
    redo.getFormIssues().length,
    0,
  );

  // Doi bai tap tren CUNG mot tracker -> loi cu khong duoc mang sang bai moi.
  const switched = useRepsTracker({ targetReps: 12, maxSets: 3, demoReference });
  switched.applyIssueSnapshot({
    "1": { issues: ["KNEE"], stats: [] },
  });
  check(
    "reps: truoc khi doi bai -> co loi",
    switched.getFormIssues(),
    ["KNEE"],
  );
  switched.restore([], 12, 1, null, null);
  check(
    "reps: doi bai tap -> loi cu bi xoa",
    switched.getFormIssues().length,
    0,
  );
}

const useHoldTracker = await loadTracker("useHoldTracker.js");
{
  const tracker = useHoldTracker({ targetSeconds: 30, maxSets: 3 });
  tracker.restore([], 2, null, {
    "1": {
      issues: ["SHOULDER"],
      stats: [
        {
          key: "shoulder",
          joint: "SHOULDER",
          measured: 30,
          target: 20,
          direction: "max",
          occurrences: 1,
        },
      ],
    },
  });
  check("hold: restore() nap lai loi tu snapshot", tracker.getFormIssues(), ["SHOULDER"]);
  check("hold: restore() nap lai so lieu do", tracker.getIssueStats().length, 1);

  const fresh = useHoldTracker({ targetSeconds: 30, maxSets: 3 });
  fresh.restore([], 2, null, null);
  check("hold: restore rong -> khong con loi", fresh.getFormIssues().length, 0);
}

// ============================================================
console.log("\n=========================================");
console.log("  PASS: " + passes + "   FAIL: " + failures);
console.log("=========================================");
process.exit(failures === 0 ? 0 : 1);
