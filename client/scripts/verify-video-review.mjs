/** Run with: node scripts/verify-video-review.mjs
 * Executes the current VideoScanPage hook/effect logic in a deterministic hook
 * harness. MediaPipe, media decoding and network I/O are deliberately stubbed;
 * this is a lifecycle regression, not a browser/pose-accuracy test.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = (file) => readFileSync(new URL(file, root), "utf8").replace(/\r\n/g, "\n");
const source = read("src/pages/VideoScanPage.jsx");
const prefix = source.slice(0, source.indexOf('  return (\n    <div className="vs-page">'));
assert(prefix.length > 100, "VideoScanPage render boundary must be found");
const executable = prefix.replace(/^import .*;\r?\n/gm, "")
  .replace("export default function VideoScanPage", "function VideoScanPage")
  + "return { startScan, finishScan, phase, file, saveError, modelStatus };\n}\n"
  + source.slice(source.indexOf("function fileFingerprint("), source.indexOf("function waitForVideo("))
  + source.slice(source.indexOf("function waitForVideo("))
  + "\nglobalThis.Page = VideoScanPage;";

function harness({ outcome = "done", count = 4, existing = [], failSave = false, unreadable = false, frames = null, hold = false, plannedSets = 3, target = 12 } = {}) {
  const cells = [];
  let cursor = 0;
  let pending = [];
  let dirty = false;
  let modelStatus = "ready";
  let apiCalls = 0;
  let scans = 0;
  let busy = false;
  let result;
  const navigations = [];
  const results = [...existing];
  const file = { name: "chosen.mp4", size: 1024 };
  const video = { readyState: unreadable ? 0 : 2, duration: unreadable ? NaN : 10, addEventListener() {}, removeEventListener() {} };
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  function useState(initial) {
    const index = cursor++;
    if (!(index in cells)) cells[index] = typeof initial === "function" ? initial() : initial;
    return [cells[index], (next) => {
      const value = typeof next === "function" ? next(cells[index]) : next;
      if (!Object.is(value, cells[index])) { cells[index] = value; dirty = true; }
    }];
  }
  function useRef(initial) {
    const index = cursor++;
    if (!(index in cells)) cells[index] = { current: initial };
    // Hook order: finish ref(0), alive ref(1), save state, alive effect,
    // priorSets memo, priorSubmissions memo, replaced state, pendingDuplicate
    // state, autoStarted ref(8), nextExercises memo, video ref(10).
    if (index === 10) cells[index].current = video;
    return cells[index];
  }
  function useMemo(fn, deps) {
    const index = cursor++;
    if (!cells[index] || !same(cells[index].deps, deps)) cells[index] = { value: fn(), deps };
    return cells[index].value;
  }
  function useEffect(fn, deps) {
    const index = cursor++;
    const previous = cells[index];
    if (!previous || !same(previous.deps, deps)) {
      cells[index] = { deps, cleanup: previous?.cleanup };
      pending.push(() => { cells[index].cleanup?.(); cells[index].cleanup = fn(); });
    }
  }
  let frameHandler;
  let scoreReads = 0;
  const submitted = [];
  let remainingSaveFailures = failSave === true ? Infinity : Number(failSave);
  let measured = { setReps: frames ? 0 : count, setCleanReps: frames ? 0 : count, holdSeconds: 0, cleanSeconds: 0, formScore: 90 };
  let history = [];
  let lastTimestamp = null;
  const tracker = {
    get state() { return measured; },
    onFrame(frame, second) {
      measured = { ...measured, angle: frame.angle, primaryJoint: "KNEE", bodyAngle: frame.angle };
      if (hold) {
        const delta = lastTimestamp == null ? 0 : Math.min(0.5, (second - lastTimestamp) / 1000);
        lastTimestamp = second;
        measured = { ...measured, holdSeconds: measured.holdSeconds + delta, cleanSeconds: measured.cleanSeconds + (frame.clean ? delta : 0), formScore: frame.score };
      } else {
        measured = { ...measured, setReps: measured.setReps + 1, setCleanReps: measured.setCleanReps + (frame.clean ? 1 : 0), formScore: frame.score };
      }
    },
    reset() {}, canTrack: true,
    restore(sets) { history = [...sets]; measured = { setReps: 0, setCleanReps: 0, holdSeconds: 0, cleanSeconds: 0, formScore: null }; lastTimestamp = null; },
    getIssueSnapshot: () => ({}),
    getSetResults: () => {
      scoreReads++;
      const score = measured.formScore;
      measured = { ...measured, formScore: null };
      return [...history, { setNumber: history.length + 1, totalReps: measured.setReps, cleanReps: measured.setCleanReps, totalSeconds: Math.round(measured.holdSeconds), cleanSeconds: Math.round(measured.cleanSeconds), formScore: score }];
    },
    getFormIssues: () => [], getIssueStats: () => [],
  };
  const config = { exerciseCode: "SQUAT", exerciseName: "Squat", category: hold ? "HOLD" : "REPS", reps: target, durationSeconds: target, sets: plannedSets };
  const scan = async () => {
    scans++;
    for (const frame of frames || []) {
      video.currentTime = frame.time;
      frameHandler(frame, [], frame.time * 1000 + 100001);
    }
    modelStatus = outcome; dirty = true;
  };
  const navigate = (...args) => navigations.push(args);
  const context = vm.createContext({
    useState, useRef, useMemo, useCallback: (fn, deps) => useMemo(() => fn, deps), useEffect,
    useTranslation: () => ({ t: (key) => key }), useNavigate: () => navigate,
    useLocation: () => ({ state: config }), useRepsTracker: () => tracker, useHoldTracker: () => tracker,
    flushSync: (fn) => { fn(); render(); },
    useVideoPoseScan: ({ onFrame }) => { frameHandler = onFrame; return { status: modelStatus, error: "scan failed", progress: 0, framesScanned: 0, scan }; },
    createDemoScoringSession: () => ({ reset() {} }),
    api: { get: async () => ({ data: { hasReference: true } }) },
    trackingApi: { submitExerciseResult: async (payload) => { apiCalls++; submitted.push(JSON.parse(JSON.stringify(payload))); if (remainingSaveFailures-- > 0) throw Error("save failed"); return {}; } },
    readWorkoutOrigin: () => "/library",
    readWorkoutSessionScope: () => null,
    writeSessionProgress: () => {},
    addWorkoutResult: (value) => { const old = results.findIndex((r) => r.exerciseCode === value.exerciseCode); if (old >= 0) results.splice(old, 1); results.push(value); },
    sessionStorage: { setItem() {} }, URL: { createObjectURL: () => "blob:same-file", revokeObjectURL() {} },
    toast: { error() {} }, console: { error() {} }, clearTimeout, setTimeout: (callback) => setTimeout(callback, 0),
  });
  vm.runInContext(executable, context, { filename: fileURLToPath(new URL("src/pages/VideoScanPage.jsx", root)) });
  // VideoScanPage báo pha hiện tại ("pick" | "scanning" | "saving" | ...) —
  // chỉ "saving" mới chặn đóng/bận, còn lại đều không giữ busy.
  const onBusyChange = (value) => { busy = value === "saving"; };
  function render() {
    cursor = 0;
    result = context.Page({ scanConfig: config, initialFile: file, embedded: true, onBusyChange });
  }
  async function flush() {
    for (let i = 0; i < 30; i++) {
      dirty = false;
      render();
      const effects = pending; pending = [];
      effects.forEach((effect) => effect());
      await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
      if (!dirty) break;
    }
    return { ...result, busy, apiCalls, scans, navigations, results, submitted, scoreReads };
  }
  return { flush, get current() { return result; } };
}

let failures = 0;
async function test(name, fn) {
  try { await fn(); console.log(`PASS ${name}`); }
  catch (error) { failures++; console.error(`FAIL ${name}: ${error.message}`); }
}

await test("selected file auto-analyzes inline and submits once", async () => {
  const h = harness();
  const state = await h.flush();
  assert.equal(state.file.name, "chosen.mp4");
  assert.equal(state.scans, 1);
  assert.equal(state.apiCalls, 1);
  assert.equal(state.navigations[0]?.[0], "/session/rest");
  await h.current.finishScan();
  assert.equal((await h.flush()).apiCalls, 1, "finish guard prevents a second submission");
});
await test("save failure stays inline without navigating or retaining busy", async () => {
  const state = await harness({ failSave: true }).flush();
  assert.equal(state.phase, "save-error");
  assert.equal(state.saveError, true);
  assert.equal(state.navigations.length, 0);
  assert.equal(state.busy, false);
});
await test("scan failure unlocks file picker, retry and modal close", async () => {
  const state = await harness({ outcome: "error" }).flush();
  assert.equal(state.apiCalls, 0);
  assert.equal(state.busy, false, `phase=${state.phase}, modelStatus=${state.modelStatus} must not retain busy`);
});
await test("unreadable video metadata has an error/timeout escape instead of locking the modal", async () => {
  const state = await harness({ unreadable: true }).flush();
  // No loadedmetadata event can arrive for an undecodable file. Production
  // waitForVideo must also subscribe to error or bound its wait with a timer.
  const waiter = source.slice(source.indexOf("function waitForVideo("));
  assert(/addEventListener\(["']error|setTimeout/.test(waiter), `phase=${state.phase}, busy=${state.busy}; metadata wait has no failure path`);
});
await test("zero-count first upload reaches review without submitting an empty set", async () => {
  const state = await harness({ count: 0 }).flush();
  assert.equal(state.apiCalls, 0);
  assert.equal(state.results.length, 1);
  assert.equal(state.results[0].totalCount, 0);
  assert.equal(state.navigations[0]?.[1].state.videoReview.totalCount, 0);
});
await test("zero-count redo does not leave the previous exercise result in final totals", async () => {
  const state = await harness({ count: 0, existing: [{ exerciseCode: "SQUAT", totalCount: 12 }] }).flush();
  assert(!state.results.some((item) => item.exerciseCode === "SQUAT" && item.totalCount > 0), "review shows 0 but prior 12-rep result remains in workout results");
});
await test("good first and bad second sets retain measured counts, scores and media durations", async () => {
  const frames = [1, 2, 3, 4, 5].map((time) => ({ time, clean: time <= 2, score: time <= 2 ? 96 : 40 }));
  const state = await harness({ frames, target: 2, plannedSets: 1 }).flush();
  const sets = state.submitted[0].sets;
  assert.deepEqual(sets.map((s) => s.cleanReps), [2, 0, 0]);
  assert.deepEqual(sets.map((s) => s.totalReps), [2, 2, 1]);
  assert.deepEqual(sets.map((s) => s.formScore), [96, 40, 40]);
  assert.deepEqual(sets.map((s) => s.setNumber), [1, 2, 3], "capture beyond the planned sets, including the partial");
  assert.deepEqual(sets.map((s) => s.totalSeconds), [2, 2, 6]);
  const review = state.navigations[0][1].state.videoReview;
  assert.equal(review.formScore, 62);
  assert.equal(state.results[0].formScore, 62);
  assert.equal(review.setResults.length, 3);
});
await test("save retry reuses finalized measurements without consuming scores again", async () => {
  const h = harness({ failSave: 1 });
  const failed = await h.flush();
  assert.equal(failed.phase, "save-error");
  await h.current.finishScan();
  const saved = await h.flush();
  assert.equal(saved.scoreReads, failed.scoreReads);
  assert.deepEqual(saved.submitted[1], saved.submitted[0]);
  assert.equal(saved.results[0].formScore, 90);
});
await test("hold sets use total measured hold time and retain good/bad seconds", async () => {
  const frames = Array.from({ length: 11 }, (_, i) => ({ time: i / 2, clean: i <= 4, score: i <= 4 ? 95 : 35 }));
  const state = await harness({ hold: true, frames, target: 2, plannedSets: 1 }).flush();
  const sets = state.submitted[0].sets;
  assert.deepEqual(sets.map((s) => s.totalSeconds), [2, 2, 1]);
  assert.deepEqual(sets.map((s) => s.cleanSeconds), [2, 0, 0]);
  assert.deepEqual(sets.map((s) => s.formScore), [95, 35, 35]);
  assert.deepEqual(sets.map((s) => s.setNumber), [1, 2, 3]);
});
await test("exact target ending does not submit an empty trailing set", async () => {
  const state = await harness({ target: 2, frames: [{ time: 1, clean: true, score: 97 }, { time: 2, clean: true, score: 97 }] }).flush();
  assert.equal(state.submitted[0].sets.length, 1);
  assert.equal(state.results[0].formScore, 97);
});
await test("last finite tracker angle survives a set boundary and an invalid final frame", async () => {
  const state = await harness({ target: 1, frames: [
    { time: 1, clean: true, score: 95, angle: 172 },
    { time: 2, clean: true, score: 95, angle: NaN },
  ] }).flush();
  const review = state.navigations[0][1].state.videoReview;
  assert.equal(review.angle, 172);
  assert.equal(review.primaryJoint, "KNEE");
});
await test("unmeasured video angle stays null", async () => {
  const state = await harness().flush();
  const review = state.navigations[0][1].state.videoReview;
  assert.equal(review.angle, null);
  assert.equal(review.primaryJoint, null);
});
await test("hold review identifies its measured body angle at the hip", async () => {
  const state = await harness({ hold: true, frames: [{ time: 0, clean: true, score: 95, angle: 178 }] }).flush();
  const review = state.navigations[0][1].state.videoReview;
  assert.equal(review.angle, 178);
  assert.equal(review.primaryJoint, "HIP");
});
await test("video review is isolated from camera-rest effects and preserves the session", () => {
  const rest = read("src/pages/RestCountdownPage.jsx");
  const review = read("src/components/session/VideoResultReview.jsx");
  const detail = read("src/pages/ExerciseDetailPreview.jsx");
  assert(rest.includes("return review ? <VideoResultReview review={review} /> : <CameraRestCountdownPage />"));
  assert(!/setInterval|\/session\/tracking|getUserMedia/.test(review));
  assert(/reopenUpload:\s*true/.test(review) && /preserveWorkout:\s*true/.test(review));
  assert(review.includes('navigate("/session/result")'));
  assert(detail.includes("state?.index || state?.preserveWorkout"));
});
console.log(`\n${failures} regression failure(s). Browser media/MediaPipe accuracy is not covered.`);
process.exitCode = failures ? 1 : 0;
