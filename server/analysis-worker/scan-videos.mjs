/**
 * Worker MediaPipe headless: quet video demo -> tra ve quy dao tham chieu.
 *
 * Worker chay headless Chrome (Puppeteer) va tai MOT TRANG trong do MediaPipe
 * (WASM) quet video theo dung thu muc client:
 *   - CUNG model, CUNG thu muc wasm, CUNG ham `analyzeDemoFrames`.
 *   -> ket qua khop 100% voi thao tac quet thu cong cua Content Manager.
 *
 * HAI DIA CH:
 *   1) `node scan-videos.mjs --codes EX_239,EX_240` -> quet va GHI thang vao
 *      DB qua API `POST /api/content/exercises/{code}/demo-analysis`.
 *      Day la duong "tu dong" cho ca 58 bai he thong.
 *   2) Worker chay lien tuc (`--watch`) -> moi khi co bai tap moi duoc tao
 *      tren he thong, worker tu quet video demo va luu quy dao tham chieu.
 *
 * GHI CHI QUAN TRONG
 *   - Delegate CPU: tren may khong co GPU that, `delegate: "GPU"` chay qua
 *     software rendering (SwiftShader) cham hon CPU ~11 lan (1854ms vs 168ms
 *     moi frame). Worker luon dung CPU.
 *   - Seek dung `seeked` + `readyState >= 2`, KHONG dung
 *     `requestVideoFrameCallback`: headless Chrome khong render frame nen
 *     callback khong bao gio chay -> treo 800ms moi frame.
 */

import { existsSync, writeFileSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import { startStaticServer, serverUrl } from "./static-server.mjs";

/** Thu muc giu trang thai worker (bai da quet that bai -> bo qua). */
const STATE_FILE = fileURLToPath(new URL("./worker-state.json", import.meta.url));

/**
 * Doc trang thai worker da luu.
 *
 * @returns {{failed: string[]}}
 */
function loadState() {
  try {
    const raw = readFileSync(STATE_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return { failed: Array.isArray(parsed.failed) ? parsed.failed : [] };
  } catch {
    return { failed: [] };
  }
}

/**
 * Luu trang thai worker.
 *
 * @param {object} state
 * @returns {void}
 */
function saveState(state) {
  try {
    writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf-8");
  } catch (err) {
    console.warn(`[worker] khong luu duoc state: ${err.message}`);
  }
}

/** Cac duong dan Chrome thuong co tren may. */
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].filter(Boolean);

/** So video quet dong thoi (moi worker = 1 tab Chrome = 1 luong CPU). */
const DEFAULT_CONCURRENCY = Number(process.env.WORKER_CONCURRENCY || 4);

/**
 * Tim Chrome de chay headless.
 *
 * @returns {string}
 */
function findChrome() {
  for (const candidate of CHROME_CANDIDATES) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(
    "Khong tim thay Chrome. Cai dat CHROME_PATH tro toi file chrome.exe.",
  );
}

/**
 * Khoi dong browser + trang worker.
 *
 * @returns {Promise<{ browser: object, page: object, baseUrl: string }>}
 */
export async function startWorker() {
  const executablePath = findChrome();
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    // Video dai (60s+) co the qua `protocolTimeout` mac dinh 180s -> dat lai
    // 10 phut de khong rot giua chung batch.
    protocolTimeout: 600000,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--mute-audio",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });

  let analyzeHandler = async () => ({ ok: false, error: "NO_HANDLER" });
  const server = await startStaticServer({
    onAnalyze: (url) => analyzeHandler(url),
  });
  const baseUrl = serverUrl(server);

  const page = await browser.newPage();
  page.on("console", (message) => {
    const text = message.text();
    if (text.startsWith("[worker]")) console.log(text);
  });
  page.on("pageerror", (error) => console.warn("[worker] page error:", error.message));

  await page.goto(`${baseUrl}/index.html`, { waitUntil: "domcontentloaded" });
  // Cho trang nap model xong truoc khi quet video dau tien.
  await page.waitForFunction("window.__workerReady === true", { timeout: 60000 });

  analyzeHandler = async (url) => page.evaluate(
    (target) => window.analyzeVideo(target),
    url,
  );

  return { browser, page, baseUrl };
}

/**
 * Quet mot video demo.
 *
 * @param {object} worker
 * @param {string} url
 * @returns {Promise<object>}
 */
export async function analyzeVideo(worker, url) {
  try {
    const result = await worker.page.evaluate(
      (target) => window.analyzeVideo(target),
      url,
    );
    return { ok: true, url, ...result };
  } catch (err) {
    return { ok: false, url, error: String(err?.message || err) };
  }
}

/**
 * Quet mot video demo, thu lai neu that bai.
 *
 * <p>Mot so video that bai `NO_PERSON_DETECTED` khi CPU dang bi qua tai
 * (nhieu worker chay song song) — lai thu giup video quet duoc. Video that
 * su khong co nguoi se fail o moi lan thu -> tra ket qua cuoi cung.
 *
 * @param {object} worker
 * @param {string} url
 * @param {number} [attempts]
 * @returns {Promise<object>}
 */
export async function analyzeVideoWithRetry(worker, url, attempts = 2) {
  let last = { ok: false, url, error: "UNKNOWN" };
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    last = await analyzeVideo(worker, url);
    if (last.ok) return last;
    // Chi thu lai loi tam thoi; `NO_PERSON_DETECTED` co the la do video that
    // su khong co nguoi -> thu lai cung that bai.
    if (last.error !== "NO_PERSON_DETECTED" && !/timed out/i.test(last.error)) {
      return last;
    }
    console.log(`[worker] retry ${attempt}/${attempts - 1} ${url.slice(-24)} (${last.error})`);
    // Cho CPU tho truoc khi thu lai.
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  return last;
}

/**
 * Doc danh sach URL tu argv.
 *
 * @param {string[]} argv
 * @returns {Promise<string[]>}
 */
async function readTargets(argv) {
  const args = argv.filter((arg) => arg !== "--file");
  if (args.length === 1 && argv.includes("--file")) {
    const content = await readFile(args[0], "utf-8");
    return content.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  }
  return args;
}

/** Dang nhap API de lay token (Content Manager). */
async function login(apiBase) {
  const email = process.env.API_EMAIL || "contentmanager@calishealth.com";
  const password = process.env.API_PASSWORD || "Test@123";
  const response = await fetch(`${apiBase}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Dang nhap that bai (${response.status}): ${text.slice(0, 200)}`);
  }
  const body = await response.json();
  return body.token;
}

/** Lay danh sach bai tap can quet tu API server. */
async function fetchExercises(apiBase, token, codes) {
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const response = await fetch(`${apiBase}/api/content/exercises`, { headers });
  if (!response.ok) throw new Error(`GET exercises failed: ${response.status}`);
  const body = await response.json();
  const list = Array.isArray(body) ? body : (body.content || []);

  return list
    .filter((item) => item.demoVideoUrl && !item.hasReference)
    .filter((item) => !codes || codes.includes(item.code))
    .map((item) => ({ code: item.code, videoUrl: item.demoVideoUrl, name: item.name }));
}

/** Luu ket qua quet vao DB qua API. */
async function saveAnalysis(apiBase, token, code, analysis, autoApply) {
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const payload = {
    reps: analysis.reps.map((rep) => ({
      repIndex: rep.repIndex,
      joint: rep.joint,
      topAngle: rep.topAngle,
      bottomAngle: rep.bottomAngle,
      avgAngle: rep.avgAngle,
      startMs: rep.startMs,
      endMs: rep.endMs,
    })),
    frames: (analysis.frames || []).map((frame) => ({
      repIndex: frame.repIndex,
      frameIndex: frame.frameIndex,
      landmarksJson: frame.landmarksJson,
    })),
    demoScore: analysis.demoScore,
  };

  const response = await fetch(`${apiBase}/api/content/exercises/${code}/demo-analysis`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`POST demo-analysis ${code} failed: ${response.status} ${text.slice(0, 200)}`);
  }

  if (autoApply) {
    const apply = await fetch(`${apiBase}/api/content/exercises/${code}/demo-reference`, {
      method: "POST",
      headers,
      body: JSON.stringify({ demoScore: analysis.demoScore }),
    });
    if (!apply.ok) {
      const text = await apply.text();
      throw new Error(`POST demo-reference ${code} failed: ${apply.status} ${text.slice(0, 200)}`);
    }
  }
}

// `import.meta.url` la "file:///C:/..." (chu thuong) nhung `process.argv[1]`
// co the "C:\..." -> so sanh bang duong dan chuan hoa de chay duoc tren Windows.
const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? "").href;

/**
 * Bat mot browser worker va quet cac video trong `queue` cho den khi het.
 *
 * @param {string[]} queue - danh sach ma bai tap can quet (bi rut khi xu ly)
 * @param {object} ctx - `{ apiBase, token, autoApply, results }`
 * @returns {Promise<void>}
 */
async function runWorker(queue, ctx) {
  const worker = await startWorker();
  try {
    while (queue.length) {
      const target = queue.shift();
      const started = Date.now();
      const result = await analyzeVideoWithRetry(worker, target.videoUrl);
      if (!result.ok) {
        console.log(`[worker] FAILED ${target.code}: ${result.error}`);
        ctx.results.failed += 1;
        continue;
      }
      try {
        await saveAnalysis(ctx.apiBase, ctx.token, target.code, result, ctx.autoApply);
        ctx.results.ok += 1;
        console.log(
          `[worker] ok ${target.code} reps=${result.reps?.length ?? 0} `
          + `frames=${result.frames?.length ?? 0} joint=${result.primaryJoint} `
          + `(${Math.round((Date.now() - started) / 1000)}s)`,
        );
      } catch (err) {
        console.log(`[worker] SAVE FAILED ${target.code}: ${err.message}`);
        ctx.results.failed += 1;
      }
    }
  } finally {
    await worker.browser.close();
  }
}

/**
 * Quet mot loat video theo so luong song song.
 *
 * @param {Array<{code: string, videoUrl: string}>} targets
 * @param {object} ctx
 * @returns {Promise<{ok: number, failed: number}>}
 */
async function scanBatch(targets, ctx) {
  const queue = [...targets];
  const workers = [];
  const count = Math.min(DEFAULT_CONCURRENCY, Math.max(1, queue.length));
  for (let i = 0; i < count; i += 1) workers.push(runWorker(queue, ctx));
  await Promise.all(workers);
  return ctx.results;
}

if (isMain) {
  const argv = process.argv.slice(2);
  const apiBase = process.env.API_BASE || "http://localhost:8080";
  const autoApply = !argv.includes("--no-apply");
  const watch = argv.includes("--watch");
  const codeArg = argv.find((arg) => arg.startsWith("--codes="));
  const codes = codeArg
    ? codeArg.slice("--codes=".length).split(",").map((c) => c.trim()).filter(Boolean)
    : null;

  const token = process.env.API_TOKEN || await login(apiBase);
  const ctx = { apiBase, token, autoApply, results: { ok: 0, failed: 0 } };

  if (!watch) {
    const targets = await fetchExercises(apiBase, token, codes);
    console.log(`[worker] ${targets.length} video can quet, concurrency=${DEFAULT_CONCURRENCY}`);
    await scanBatch(targets, ctx);
    console.log(`[worker] xong: ok=${ctx.results.ok} failed=${ctx.results.failed}`);
    process.exit(ctx.results.failed > 0 ? 1 : 0);
  }

  // CHE DO WATCH: tu dong quet moi khi co bai tap moi duoc tao tren he thong.
  // Worker poll API moi `WATCH_INTERVAL_MS` va quet moi bai co video demo nhung
  // chua co quy dao tham chieu (`hasReference = false`).
  const intervalMs = Number(process.env.WATCH_INTERVAL_MS || 60_000);
  console.log(`[worker] watch mode: poll moi ${Math.round(intervalMs / 1000)}s`);

  // Browser duy tri de khong phai khoi dong Chrome moi lan poll.
  const pool = [];
  const ensurePool = async (size) => {
    while (pool.length < size) {
      const worker = await startWorker();
      pool.push({ worker, busy: false });
    }
  };

  const pickIdle = () => pool.find((item) => !item.busy);

  const handleTarget = async (target) => {
    const slot = pickIdle();
    if (!slot) {
      await ensurePool(pool.length + 1);
      return handleTarget(target);
    }
    slot.busy = true;
    try {
      const started = Date.now();
      const result = await analyzeVideoWithRetry(slot.worker, target.videoUrl);
      if (!result.ok) {
        console.log(`[worker] FAILED ${target.code}: ${result.error}`);
        ctx.results.failed += 1;
        return;
      }
      await saveAnalysis(apiBase, token, target.code, result, autoApply);
      ctx.results.ok += 1;
      console.log(
        `[worker] ok ${target.code} reps=${result.reps?.length ?? 0} `
        + `frames=${result.frames?.length ?? 0} joint=${result.primaryJoint} `
        + `(${Math.round((Date.now() - started) / 1000)}s)`,
      );
    } catch (err) {
      console.log(`[worker] SAVE FAILED ${target.code}: ${err.message}`);
      ctx.results.failed += 1;
    } finally {
      slot.busy = false;
    }
  };

  await ensurePool(1);
  const pending = new Set();
  // Bai da quet that bai -> bo qua (tranh poll lai lien tuc). Giu tren dia
  // de khong phai quet lai sau khi restart worker.
  const failedCodes = new Set(loadState().failed);
  for (;;) {
    try {
      const targets = await fetchExercises(apiBase, token, codes);
      const fresh = targets
        .filter((item) => !pending.has(item.code))
        .filter((item) => !failedCodes.has(item.code));
      if (fresh.length) {
        console.log(`[worker] phat hien ${fresh.length} bai moi can quet`);
        for (const target of fresh) pending.add(target.code);
        for (const target of fresh) {
          const before = ctx.results.failed;
          await handleTarget(target);
          if (ctx.results.failed > before) {
            failedCodes.add(target.code);
            saveState({ failed: [...failedCodes] });
          }
          pending.delete(target.code);
        }
      }
    } catch (err) {
      console.log(`[worker] poll loi: ${err.message}`);
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
