// Upload media tu D:\new_data cho tung bai tap qua API content manager.
// - Doc mapping tung file -> code (xem _db_mapping.mjs).
// - Voi moi bai: giu nguyen du lieu hien co, chi gui kem demoVideo / anatomyImage.
// - Ghi tien do vao _upload_progress.json de chay tiep khi bi ngat.
import { readFileSync, writeFileSync, existsSync, statSync, openAsBlob } from "node:fs";
import { basename, extname } from "node:path";

const ROOT = "d:/capstone-gr9/SEP490_G9_CalisHealth";
const CSV = `${ROOT}/client/scripts/_db_media_mapping.csv`;
const PROGRESS = `${ROOT}/client/scripts/_upload_progress.json`;
const API = "http://localhost:8080/api";
const TOKEN = process.argv[2];
if (!TOKEN) throw new Error("usage: node _upload_media.mjs <token> [--dry]");
const DRY = process.argv.includes("--dry");

function parseCsv(text) {
  const rows = []; let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) { if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; } else field += ch; }
    else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (ch !== "\r") field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const rows = parseCsv(readFileSync(CSV, "utf8").replace(/^\uFEFF/, "")).filter((r) => r.Code);
const byCode = new Map();
for (const r of rows) {
  if (!byCode.has(r.Code)) byCode.set(r.Code, { code: r.Code, name: r.DbName, image: null, video: null });
  const e = byCode.get(r.Code);
  if (r.Kind === "video") e.video = r.Path; else e.image = r.Path;
}

const progress = existsSync(PROGRESS) ? JSON.parse(readFileSync(PROGRESS, "utf8")) : {};
console.log(`Exercises with media: ${byCode.size}, already done: ${Object.values(progress).filter((p) => p.ok).length}`);

const headers = { Authorization: `Bearer ${TOKEN}` };

const MIME = {
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
};
const mimeOf = (p) => MIME[extname(p).toLowerCase()] || "application/octet-stream";

async function getExercise(code) {
  const res = await fetch(`${API}/content/exercises/${code}`, { headers });
  if (!res.ok) throw new Error(`GET ${code} -> ${res.status}`);
  return res.json();
}

const toData = (ex) => JSON.stringify({
  name: ex.name,
  type: (ex.type || "").toUpperCase() === "SKILL" ? "SKILL" : "HEALTH",
  description: ex.description ?? null,
  category: ex.category,
  muscleGroup: ex.muscleGroup,
  level: ex.level,
  guide: ex.guide ?? null,
  defaultSets: ex.defaultSets,
  // HOLD chi dung duration, REPS chi dung defaultReps.
  defaultReps: ex.category === "REPS" ? ex.defaultReps : null,
  duration: ex.category === "HOLD" ? ex.duration : null,
  movementGroup: ex.movementGroup ?? null,
  equipment: ex.equipment ?? null,
  nameVi: ex.nameVi ?? null,
  descriptionVi: ex.descriptionVi ?? null,
  guideVi: ex.guideVi ?? null,
});

let done = 0, failed = 0, skipped = 0;
for (const entry of byCode.values()) {
  const prev = progress[entry.code];
  if (prev?.ok) { skipped++; continue; }

  const sizeInfo = [];
  if (entry.image) sizeInfo.push(`img ${(statSync(entry.image).size / 1024 / 1024).toFixed(1)}MB`);
  if (entry.video) sizeInfo.push(`vid ${(statSync(entry.video).size / 1024 / 1024).toFixed(1)}MB`);
  process.stdout.write(`[${done + failed + skipped + 1}/${byCode.size}] ${entry.code} ${entry.name} (${sizeInfo.join(", ")}) ... `);

  if (DRY) { console.log("dry"); skipped++; continue; }

  try {
    const ex = await getExercise(entry.code);
    const form = new FormData();
    form.append("data", new Blob([toData(ex)], { type: "application/json" }), "data.json");
    if (entry.video) form.append("demoVideo", await openAsBlob(entry.video, { type: mimeOf(entry.video) }), basename(entry.video));
    if (entry.image) form.append("anatomyImage", await openAsBlob(entry.image, { type: mimeOf(entry.image) }), basename(entry.image));

    const res = await fetch(`${API}/content/exercises/${entry.code}`, { method: "PUT", headers, body: form });
    const text = await res.text();
    if (!res.ok) throw new Error(`PUT ${res.status} ${text.slice(0, 200)}`);
    const saved = JSON.parse(text);
    progress[entry.code] = { ok: true, video: saved.demoVideoUrl, image: saved.anatomyImageUrl };
    done++;
    console.log("ok");
  } catch (error) {
    progress[entry.code] = { ok: false, error: String(error.message || error) };
    failed++;
    console.log(`FAIL ${error.message || error}`);
  }
  writeFileSync(PROGRESS, JSON.stringify(progress, null, 2));
}

console.log(`\nDone: ${done}, failed: ${failed}, skipped: ${skipped}`);
