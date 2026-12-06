/**
 * Script tạm để kiểm tra API lịch tập của member.
 * Chạy: node scripts/probe-schedule.mjs
 */
const BASE = "http://localhost:8080/api";

async function login(email, password) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`login failed: ${JSON.stringify(data)}`);
  return data.token;
}

const token = await login("halevinh1000@gmail.com", "Test@123");
const auth = { Authorization: `Bearer ${token}` };

async function get(path) {
  const res = await fetch(`${BASE}${path}`, { headers: auth });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  console.log(`GET ${path} -> ${res.status}`);
  console.log(JSON.stringify(body, null, 2).slice(0, 4000));
  return { status: res.status, body };
}

async function post(path, payload) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  console.log(`POST ${path} -> ${res.status}`);
  console.log(JSON.stringify(body, null, 2).slice(0, 4000));
  return { status: res.status, body };
}

const rule = await get("/member/schedule/week-rule");
const plan = await get("/member/schedule/plan-info");

// Xếp 1 workout vào hôm nay để test workout-detail.
const today = new Date();
const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
const code = plan.body?.days?.[0]?.workoutCode;
if (code) {
  await post("/member/schedule/week", {
    templateCode: plan.body?.templateCode ?? null,
    entries: [{ date: iso, workoutCode: code, orderInDay: 0 }],
  });
  await get(`/member/schedule/workout-detail?date=${iso}&workoutCode=${encodeURIComponent(code)}`);
}
