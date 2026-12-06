/**
 * Kiem chung logic chon phien survey (SurveyFlow) va chon phien de mo lai
 * (SurveyReminder) — dam bao member luon vao duoc dung phien dang lam.
 *
 * - Phien IN_PROGRESS -> dung phien do (khong goi resume).
 * - Phien SKIPPED -> goi resume de mo lai.
 * - Resume that bai (da co phien IN_PROGRESS) -> lay phien dang lam ve thay vi
 *   bao loi "Only a skipped session can be resumed".
 * - Loi "ACTIVE_SESSION_EXISTS" -> lay phien IN_PROGRESS dang co.
 *
 * Chay: node scripts/verify-survey-session.mjs
 */

/** Phong ban: dung lai logic chon phian cua SurveyFlow. */
function resolveSession(sessions, api) {
  const inProgress = sessions.find((s) => s.status === "IN_PROGRESS");
  const latest = sessions[0];
  if (inProgress) {
    return { kind: "existing", sessionId: inProgress.sessionId };
  }
  if (latest?.status === "SKIPPED") {
    return { kind: "resume", sessionId: latest.sessionId };
  }
  return { kind: "start" };
}

/**
 * Phong ban resolveSession voi xu ly loi:
 * - ACTIVE_SESSION_EXISTS -> lay phien IN_PROGRESS.
 * - resume that bai -> server tra phien do (khong loi).
 */
function resolveSessionWithFallback(sessions, api) {
  const plan = resolveSession(sessions, api);
  if (plan.kind === "existing") {
    return { kind: "existing", sessionId: plan.sessionId };
  }
  if (plan.kind === "start") {
    return { kind: "start" };
  }
  // plan.kind === "resume"
  try {
    return { kind: "resumed", sessionId: api.resume(plan.sessionId) };
  } catch (error) {
    const code = error?.response?.data?.code;
    if (code === "ACTIVE_SESSION_EXISTS") {
      const active = api.sessions().find((s) => s.status === "IN_PROGRESS");
      if (active) return { kind: "existing", sessionId: active.sessionId };
      // Van khong co -> tao phien moi.
      return { kind: "start" };
    }
    throw error;
  }
}

/** Phong ban chon phien de mo lai cho nut "Lam survey" (SurveyReminder). */
function pickResumable(sessions) {
  return (
    sessions.find((s) => s.status === "IN_PROGRESS") ??
    sessions.find((s) => s.status === "SKIPPED") ??
    sessions[0]
  );
}

// ---------------------------------------------------------------- kiem chung

let pass = 0;
let fail = 0;

function check(name, condition, detail) {
  if (condition) {
    pass += 1;
    console.log(`  PASS  ${name}`);
  } else {
    fail += 1;
    console.log(`  FAIL  ${name}${detail ? ` -> ${detail}` : ""}`);
  }
}

function apiStub(overrides = {}) {
  return {
    resume: () => {
      throw new Error("resume should not be called");
    },
    sessions: () => [],
    ...overrides,
  };
}

console.log("\n[1] Chon phien survey theo trang thai");
{
  const sessions = [
    { sessionId: 3, status: "SKIPPED" },
    { sessionId: 2, status: "COMPLETED" },
  ];
  const plan = resolveSession(sessions, apiStub());
  check("SKIPPED -> resume phien moi nhat", plan.kind === "resume" && plan.sessionId === 3);
}
{
  const sessions = [
    { sessionId: 5, status: "IN_PROGRESS" },
    { sessionId: 4, status: "SKIPPED" },
  ];
  const plan = resolveSession(sessions, apiStub());
  check(
    "IN_PROGRESS -> dung phien dang lam, khong resume",
    plan.kind === "existing" && plan.sessionId === 5,
    JSON.stringify(plan),
  );
}
{
  const plan = resolveSession([], apiStub());
  check("Chua co phien -> tao phien moi", plan.kind === "start");
}
{
  const sessions = [{ sessionId: 9, status: "COMPLETED" }];
  const plan = resolveSession(sessions, apiStub());
  check("COMPLETED -> tao phien moi (retake do client quyet dinh)", plan.kind === "start");
}

console.log("\n[2] Resume loi -> lay phien dang lam");
{
  const sessions = [
    { sessionId: 7, status: "SKIPPED" },
    { sessionId: 6, status: "IN_PROGRESS" },
  ];
  // Server tra loi "ACTIVE_SESSION_EXISTS" khi co phien IN_PROGRESS khac.
  const api = apiStub({
    resume: () => {
      const error = new Error("conflict");
      error.response = { data: { code: "ACTIVE_SESSION_EXISTS" } };
      throw error;
    },
    sessions: () => sessions,
  });
  const result = resolveSessionWithFallback(sessions, api);
  check(
    "ACTIVE_SESSION_EXISTS -> lay phien IN_PROGRESS",
    result.kind === "existing" && result.sessionId === 6,
    JSON.stringify(result),
  );
}
{
  const sessions = [{ sessionId: 8, status: "SKIPPED" }];
  const api = apiStub({
    resume: () => 8,
    sessions: () => sessions,
  });
  const result = resolveSessionWithFallback(sessions, api);
  check("Resume thanh cong -> dung phien vua resume", result.kind === "resumed" && result.sessionId === 8);
}
{
  // Server da idempotent: resume phien IN_PROGRESS tra ve chinh phien do.
  const sessions = [{ sessionId: 4, status: "IN_PROGRESS" }];
  const api = apiStub({
    resume: () => 4,
    sessions: () => sessions,
  });
  const result = resolveSessionWithFallback(sessions, api);
  check(
    "Phien da IN_PROGRESS -> khong goi resume",
    result.kind === "existing" && result.sessionId === 4,
    JSON.stringify(result),
  );
}
{
  // Loi khac -> nem len, khong nuot im.
  const sessions = [{ sessionId: 2, status: "SKIPPED" }];
  const api = apiStub({
    resume: () => {
      const error = new Error("boom");
      error.response = { data: { code: "SOMETHING_ELSE" } };
      throw error;
    },
    sessions: () => sessions,
  });
  let thrown = null;
  try {
    resolveSessionWithFallback(sessions, api);
  } catch (error) {
    thrown = error;
  }
  check("Loi khac -> nem len cho client xu ly", thrown !== null);
}

console.log("\n[3] Nut 'Lam survey' chon dung phien");
{
  const sessions = [
    { sessionId: 12, status: "SKIPPED" },
    { sessionId: 11, status: "IN_PROGRESS" },
  ];
  const picked = pickResumable(sessions);
  check("Uu tien phien IN_PROGRESS", picked.sessionId === 11, JSON.stringify(picked));
}
{
  const sessions = [
    { sessionId: 21, status: "SKIPPED" },
    { sessionId: 20, status: "SKIPPED" },
  ];
  const picked = pickResumable(sessions);
  check("Khong co IN_PROGRESS -> phien SKIPPED moi nhat", picked.sessionId === 21);
}
{
  const sessions = [{ sessionId: 31, status: "NONE" }];
  const picked = pickResumable(sessions);
  check("Khong co phien dung -> tra phien dau tien", picked?.sessionId === 31);
}

console.log("\n==================================================");
console.log(`Ket qua: ${pass} pass, ${fail} fail`);
console.log("==================================================");
process.exit(fail === 0 ? 0 : 1);
