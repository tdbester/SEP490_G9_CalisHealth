/**
 * May chu tinh cho worker: phuc vu file tinh (worker page, model, wasm, code
 * phan tich cua client) va cac route POST de chup/analyze video.
 *
 * Dung `node:http` thuan de khong them dependency nao (worker phai chay duoc
 * o may CI/bao tri khong co internet).
 */

import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const STATIC_DIR = resolve(HERE, "static");

/** Cac thu muc duoc phuc vu (ke ca code phan tich cua client). */
const MOUNTS = [
  { prefix: "/models", dir: resolve(process.env.CLIENT_DIR || "../../client", "public/models") },
  { prefix: "/wasm", dir: resolve(process.env.CLIENT_DIR || "../../client", "public/wasm") },
  { prefix: "/client", dir: resolve(process.env.CLIENT_DIR || "../../client", "src") },
  { prefix: "/mediapipe", dir: resolve(process.env.CLIENT_DIR || "../../client", "node_modules/@mediapipe/tasks-vision") },
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".task": "application/octet-stream",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

/**
 * Giai duong URL -> file thuoc (neu ton tai).
 *
 * @param {string} urlPath
 * @returns {string|null}
 */
function resolveFile(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath.split("?")[0])).replace(/^([/\\])+/, "");
  if (!clean || clean.includes("..")) return null;

  const candidates = [join(STATIC_DIR, clean)];
  for (const mount of MOUNTS) {
    if (urlPath.startsWith(mount.prefix)) {
      const rest = urlPath.slice(mount.prefix.length).replace(/^\/+/, "");
      candidates.push(join(mount.dir, rest));
    }
  }
  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue;
    const stat = statSync(candidate);
    if (stat.isFile()) return candidate;
  }
  return null;
}

/**
 * Doc body cua request (JSON).
 *
 * @param {import("node:http").IncomingMessage} req
 * @returns {Promise<object>}
 */
function readJson(req) {
  return new Promise((resolvePromise, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf-8");
        resolvePromise(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

/**
 * Khoi dong may chu tinh.
 *
 * @param {{ onAnalyze: (url: string) => Promise<object> }} options
 * @returns {Promise<import("node:http").Server>}
 */
export function startStaticServer({ onAnalyze }) {
  const server = createServer(async (req, res) => {
    const url = req.url || "/";

    if (req.method === "POST" && url === "/analyze") {
      try {
        const body = await readJson(req);
        const result = await onAnalyze(String(body.url || ""));
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
      }
      return;
    }

    const file = resolveFile(url);
    if (!file) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": MIME[extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    createReadStream(file).pipe(res);
  });

  return new Promise((resolvePromise) => {
    server.listen(0, "127.0.0.1", () => resolvePromise(server));
  });
}

/**
 * Dia chi cua may chu sau khi listen.
 *
 * @param {import("node:http").Server} server
 * @returns {string}
 */
export function serverUrl(server) {
  const address = server.address();
  if (!address || typeof address === "string") return "";
  return `http://127.0.0.1:${address.port}`;
}
