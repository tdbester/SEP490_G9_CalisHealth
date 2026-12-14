/**
 * Worker batch: phan tich video demo cho nhieu bai tap mot lan.
 *
 * <p>Chay dung luong phan tich co san tren UI (MediaPipe trong trinh duyet) bang
 * Playwright: mo trang chi tiet bai -> bam "Analyse demo" -> cho luu xong.
 * Khong tinh lai toan hoc o day, nen ket qua giong het CM bam tay.</p>
 *
 * <p>Mac dinh KHONG bat cham diem theo demo (co `has_reference`): luu ket qua
 * roi de CM quyet dinh bam "Apply" (quy tac D2). Dung `--auto-apply` neu muon
 * bat luon sau khi phan tich thanh cong.</p>
 *
 * Vi du:
 *   node scripts/batch-analyze-demo.mjs --limit 50
 *   node scripts/batch-analyze-demo.mjs --retry-failed
 *   node scripts/batch-analyze-demo.mjs --auto-apply --headed
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const ROOT = "d:/capstone-gr9/SEP490_G9_CalisHealth";
const PROGRESS = `${ROOT}/client/scripts/_demo_analysis_progress.json`;
const API = process.env.API_URL || "http://localhost:8080/api";
const APP = process.env.APP_URL || "http://localhost:5173";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const TOKEN = process.env.CM_TOKEN || value("token", "");
const LIMIT = Number(value("limit", "0")) || 0;
const AUTO_APPLY = flag("auto-apply");
const HEADED = flag("headed");
const RETRY_FAILED = flag("retry-failed");
// Headless dung WebGL phan mem nen quet cham (~10 phut/video dai). Chay
// `--headed` tren may co GPU that thi nhanh hon nhieu.
const TIMEOUT_MS = Number(value("timeout", "1200000"));

if (!TOKEN) throw new Error("Thieu token: dat CM_TOKEN hoac --token <jwt>");

const headers = { Authorization: `Bearer ${TOKEN}` };

const progress = existsSync(PROGRESS) ? JSON.parse(readFileSync(PROGRESS, "utf8")) : {};
const saveProgress = () => writeFileSync(PROGRESS, JSON.stringify(progress, null, 2));

async function listExercises() {
  const res = await fetch(`${API}/content/exercises?equipment=ALL`, { headers });
  if (!res.ok) throw new Error(`GET exercises -> ${res.status}`);
  return res.json();
}

/** URL video demo: uu tien Cloudinary, fallback qua media server. */
const hasVideo = (e) => Boolean(e.demoVideoUrl || e.videoUrl);

let { chromium } = {};
try { ({ chromium } = await import("playwright")); } catch {
  throw new Error("Chua cai playwright: npm i -D playwright && npx playwright install chromium");
}

const all = await listExercises();

/** Bai da co quy dao tham chieu -> bo qua (tru khi --retry-failed/re-analyze). */
async function hasReference(code) {
  const res = await fetch(`${API}/content/exercises/${encodeURIComponent(code)}/demo-reference`, { headers });
  if (!res.ok) return false;
  const data = await res.json().catch(() => null);
  return Boolean(data?.hasReference);
}

const withVideo = all.filter((e) => e.source === "SYSTEM" && hasVideo(e));
const pending = [];
for (const e of withVideo) {
  const p = progress[e.code];
  if (p?.ok) continue;
  if (p && !p.ok && !RETRY_FAILED) continue;
  // Bai da bat cham diem theo demo thi khong can phan tich lai.
  if (!flag("re-analyze") && await hasReference(e.code)) {
    progress[e.code] = { ok: true, skipped: "already-has-reference", at: new Date().toISOString() };
    continue;
  }
  pending.push(e);
}
saveProgress();
const queue = pending.slice(0, LIMIT || undefined);

console.log(`Bai co video: ${withVideo.length}`);
console.log(`Can xu ly: ${queue.length}${AUTO_APPLY ? " (auto-apply)" : ""}`);
if (!queue.length) process.exit(0);

const browser = await chromium.launch({ headless: !HEADED });
const context = await browser.newContext();
// Nap token that de app dang nhap san (app doc localStorage "token").
await context.addInitScript((token) => {
  window.localStorage.setItem("token", token);
}, TOKEN);

let ok = 0, failed = 0;
try {
  for (const [index, exercise] of queue.entries()) {
    const label = `[${index + 1}/${queue.length}] ${exercise.code} ${exercise.name}`;
    process.stdout.write(`${label} ... `);
    const page = await context.newPage();
    page.setDefaultTimeout(TIMEOUT_MS);
    try {
      // KHONG dung ?edit=1: panel phan tich demo chi hien o che do xem chi tiet.
      await page.goto(`${APP}/content/exercises/${encodeURIComponent(exercise.code)}`, {
        waitUntil: "domcontentloaded",
      });

      // Bam "Analyse demo" (nut chi bat khi da co video va model da nap).
      const analyze = page.getByRole("button", { name: "Analyse demo" });
      await analyze.waitFor({ state: "visible" });
      await analyze.waitFor({ state: "attached" });
      // Nut bi disable trong luc model dang nap -> cho bat lai.
      await page.waitForFunction(() => {
        const button = [...document.querySelectorAll("button")]
          .find((b) => b.textContent.trim() === "Analyse demo");
        return button && !button.disabled;
      }, undefined, { timeout: TIMEOUT_MS });
      await analyze.click();

      // Cho den khi nut quay ve trang thai binh thuong (het "Analysing...")
      // VA ket qua da duoc luu: alert "ready to apply" hoac chip tuong ung.
      // Dong thoi thoat ngay khi panel bao loi (vd. bai stretch khong co rep nao)
      // thay vi treo den het timeout.
      const outcome = await page.waitForFunction(() => {
        const text = document.body.innerText;
        const busy = text.includes("Analysing") || text.includes("Scanning video");
        if (busy) return null;
        if (/reference reps are stored|Analysis result/i.test(text)) return "saved";
        const error = [
          "No rep could be detected",
          "Could not scan the demo video",
          "Could not save the demo analysis result",
          "cross-origin",
          "no uploaded demo video",
        ].find((m) => text.includes(m));
        return error ? `error:${error}` : null;
      }, undefined, { timeout: TIMEOUT_MS }).then((handle) => handle.jsonValue());

      if (String(outcome).startsWith("error:")) {
        throw new Error(String(outcome).slice("error:".length));
      }

      if (AUTO_APPLY) {
        const apply = page.getByRole("button", { name: "Apply", exact: true });
        await apply.click();
        await page.getByText(/Demo-based scoring is on/i).first().waitFor({ state: "visible" });
      }

      progress[exercise.code] = { ok: true, applied: AUTO_APPLY, at: new Date().toISOString() };
      ok++;
      console.log("ok");
    } catch (error) {
      const message = String(error.message || error).split("\n")[0].slice(0, 200);
      progress[exercise.code] = { ok: false, error: message, at: new Date().toISOString() };
      failed++;
      console.log(`FAIL ${message}`);
    } finally {
      saveProgress();
      await page.close();
    }
  }
} finally {
  await browser.close();
}

console.log(`\nDone: ${ok} ok, ${failed} fail`);
process.exit(failed ? 1 : 0);
