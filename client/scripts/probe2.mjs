const BASE = "http://localhost:8080/api";
const emails = ["leaderboard.member01@calishealth.com","demo@calishealth.com","halevinh1000@gmail.com"];
for (const email of emails) {
  const res = await fetch(`${BASE}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "Test@123" }) });
  const { token } = await res.json();
  const auth = { Authorization: `Bearer ${token}` };
  const s = await (await fetch(`${BASE}/survey-sessions?surveyCode=CALISHEALTH_ONBOARDING`, { headers: auth })).json();
  console.log(email, "->", JSON.stringify(s).slice(0, 300));
}
