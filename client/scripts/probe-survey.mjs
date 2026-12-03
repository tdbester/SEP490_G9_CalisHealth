/** Script tạm: xem kết quả khảo sát (kế hoạch gợi ý). */
const BASE = "http://localhost:8080/api";

const res = await fetch(`${BASE}/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "halevinh1000@gmail.com", password: "Test@123" }),
});
const { token } = await res.json();
const auth = { Authorization: `Bearer ${token}` };

const sessionsRes = await fetch(`${BASE}/survey-sessions?surveyCode=CALISHEALTH_ONBOARDING`, { headers: auth });
const sessions = await sessionsRes.json();
console.log("sessions:", JSON.stringify(sessions, null, 2).slice(0, 2000));

const completed = (sessions || []).find((s) => s.status === "COMPLETED");
if (!completed) {
  console.log("khong co session COMPLETED");
  process.exit(0);
}
const resultRes = await fetch(`${BASE}/survey-sessions/${completed.sessionId}/result`, { headers: auth });
const result = await resultRes.json();
console.log("result:", JSON.stringify(result, null, 2).slice(0, 6000));
