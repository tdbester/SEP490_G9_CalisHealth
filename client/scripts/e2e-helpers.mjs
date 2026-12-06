/**
 * Helper dung chung cho kich ban E2E tren trinh duyet.
 *
 * Dung cho: scripts/verify-e2e-equipment-rhythm.mjs
 *
 * YEU CAU
 *   - Backend chay tai http://localhost:8080
 *   - Vite dev server chay tai http://localhost:5173
 *   - Chrome da cai (Playwright dung `channel: "chrome"`, khong can tai browser)
 *
 * Khong dung Playwright test-runner (vi du `npx playwright test`) de script chay
 * duoc bang `node` — giong het cac script `verify-*.mjs` co san trong repo.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const API = process.env.API_BASE || "http://localhost:8080/api";
export const WEB = process.env.WEB_BASE || "http://localhost:5173";

export const MEMBER = {
  email: process.env.MEMBER_EMAIL || "demo.member@calishealth.com",
  password: process.env.MEMBER_PASSWORD || "Test@123",
};

export const CONTENT_MANAGER = {
  email: process.env.CM_EMAIL || "contentmanager@calishealth.com",
  password: process.env.CM_PASSWORD || "Test@123",
};

/** Ghi loi va theo doi so PASS/FAIL. */
export function createReporter(title) {
  let passes = 0;
  let failures = 0;

  console.log(`\n${"=".repeat(66)}`);
  console.log(`  ${title}`);
  console.log(`${"=".repeat(66)}`);

  return {
    section(name) {
      console.log(`\n[${name}]`);
    },
    check(label, actual, expected) {
      const a = JSON.stringify(actual);
      const e = JSON.stringify(expected);
      if (a === e) {
        passes += 1;
        console.log(`  PASS  ${label}`);
        return true;
      }
      failures += 1;
      console.log(`  FAIL  ${label}`);
      console.log(`        expected: ${e}`);
      console.log(`        actual:   ${a}`);
      return false;
    },
    ok(label) {
      passes += 1;
      console.log(`  PASS  ${label}`);
      return true;
    },
    fail(label, detail) {
      failures += 1;
      console.log(`  FAIL  ${label}`);
      if (detail) console.log(`        ${detail}`);
      return false;
    },
    info(label) {
      console.log(`  ----  ${label}`);
    },
    summary() {
      console.log(`\n${"-".repeat(66)}`);
      console.log(`  KET QUA: ${passes} PASS, ${failures} FAIL`);
      console.log(`${"-".repeat(66)}`);
      return failures;
    },
    get failures() {
      return failures;
    },
  };
}

/** Dang nhap qua API, tra ve access token. */
export async function apiLogin(credentials) {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: credentials.email,
      password: credentials.password,
    }),
  });
  if (!res.ok) {
    throw new Error(`Dang nhap that bai (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return data.token;
}

/** Goi API co bearer token. */
export async function apiGet(path, token) {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

/** Goi API co bearer token + body JSON. */
export async function apiSend(method, path, token, payload) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

/**
 * Dong gop danh sach bai trong mot buoi tap, kem co danh dau.
 *
 * @param {object} detail - phan hoi cua GET /member/schedule/workout-detail
 * @returns {Array} [{code, name, equipment, requiredEquipment, adapted, equipmentMissing}]
 */
export function flattenExercises(detail) {
  if (!detail || !Array.isArray(detail.exercises)) return [];
  return detail.exercises.map((item) => ({
    code: item.exerciseCode,
    name: item.exerciseName,
    equipment: item.equipment,
    requiredEquipment: item.requiredEquipment,
    adapted: Boolean(item.adapted),
    equipmentMissing: Boolean(item.equipmentMissing),
  }));
}

/**
 * Lay danh sach bai cua ke hoach tuan (plan-preview).
 *
 * @param {object} plan - phan hoi cua GET /member/schedule/plan-preview
 * @returns {Array} [{day, workoutName, exercises: [...]}]
 */
export function flattenPlan(plan) {
  if (!plan || !Array.isArray(plan.rhythm)) return [];
  return plan.rhythm.map((day) => ({
    day: day.day,
    workoutName: day.name,
    exercises: (day.exercises || []).map((item) => ({
      name: item.name,
      equipment: item.equipment,
      requiredEquipment: item.requiredEquipment,
      adapted: Boolean(item.adapted),
      equipmentMissing: Boolean(item.equipmentMissing),
    })),
  }));
}

/**
 * Mo trinh duyet Chrome, goc proxy, chan popup.
 *
 * @param {object} [options] - { mobile: boolean } de emulate man hinh nho
 * @returns {Promise<{browser: object, context: object, page: object}>}
 */
export async function launchBrowser(options = {}) {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const context = await browser.newContext({
    viewport: options.mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
  });
  const page = await context.newPage();

  // Log loi console de biet ngay khi nao script that bai vi JS error.
  page.on("pageerror", (error) => {
    console.log(`  [browser error] ${error.message}`);
  });

  return { browser, context, page };
}

/**
 * Dang nhap tren trinh duyet va luu token vao localStorage.
 *
 * @param {object} page - trang Playwright
 * @param {object} credentials - { email, password }
 */
export async function browserLogin(page, credentials) {
  const res = await page.request.post(`${API}/auth/login`, {
    data: { email: credentials.email, password: credentials.password },
  });
  if (!res.ok()) {
    throw new Error(`Dang nhap that bai (${res.status()}): ${await res.text()}`);
  }
  const data = await res.json();

  // Client luu token trong localStorage — can kiem tra key that cua app.
  await page.goto(`${WEB}/login`, { waitUntil: "domcontentloaded" });
  await page.evaluate(
    ([token, email, role]) => {
      window.localStorage.setItem("token", token);
      window.localStorage.setItem(
        "user",
        JSON.stringify({ email, role, fullName: email }),
      );
      // Khoa ngon ngung tieng Viet de text tren man hinh deu la tieng Viet.
      window.localStorage.setItem("calishealth_lang", "vi");
    },
    [data.token, credentials.email, data.role || "MEMBER"],
  );
  return data.token;
}

/**
 * Cho server UI kip render xong truoc khi kiem tra.
 *
 * @param {object} page
 * @param {string} selector
 */
export async function waitForVisible(page, selector, timeout = 15000) {
  try {
    await page.waitForSelector(selector, { state: "visible", timeout });
    return true;
  } catch {
    return false;
  }
}

/**
 * Doc trang thai cua phan tu (disabled / checked / aria-pressed / title).
 *
 * @param {object} page
 * @param {string} selector
 */
export async function readState(page, selector) {
  return page.$eval(selector, (element) => ({
    disabled: Boolean(element.disabled),
    checked: Boolean(element.checked),
    ariaPressed: element.getAttribute("aria-pressed"),
    title: element.getAttribute("title"),
    text: (element.textContent || "").trim(),
  }));
}

/**
 * Chup man hinh vao thu muc `screenshots` de xem lai khi that bai.
 *
 * @param {object} page
 * @param {string} name
 */
export async function shot(page, name) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dir = path.resolve(here, "../../screenshots");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}
