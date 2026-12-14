// Doc toan bo exercises tu DB (ke ca khong active), ghep media theo ten.
import { writeFileSync, readdirSync, statSync, readFileSync } from "node:fs";
import { join, extname, basename } from "node:path";

const ROOT = "D:/new_data";
const OUT = "d:/capstone-gr9/SEP490_G9_CalisHealth/client/scripts/_db_media_mapping.csv";
const JSON_OUT = "d:/capstone-gr9/SEP490_G9_CalisHealth/client/scripts/_db_exercises.json";

const norm = (s) =>
  String(s || "").trim().replace(/^\d+[.)]\s*/, "").replace(/[`'’]/g, "")
    .replace(/[\u2013\u2014]/g, "-").replace(/[^a-zA-Z0-9 -]/g, " ")
    .replace(/\s+/g, " ").trim().toLowerCase();

// 1) doc bai tap tu DB dump (JSON xuat bang mysql-connector)
let all = [];
try { all = JSON.parse(readFileSync(JSON_OUT, "utf8")); } catch { all = []; }
console.log(`Exercises from DB dump: ${all.length}`);
if (!all.length) {
  console.log("Missing DB dump. Run scripts/_dump_db_exercises.ps1 first.");
  process.exit(1);
}

const byKey = new Map();
for (const e of all) {
  const k = norm(e.name);
  if (!byKey.has(k)) byKey.set(k, []);
  byKey.get(k).push(e);
}

const MEDIA_EXT = new Set([".mp4", ".mov", ".webm", ".png", ".jpg", ".jpeg", ".webp"]);
const files = [];
(function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (MEDIA_EXT.has(extname(e.name).toLowerCase())) files.push(p);
  }
})(ROOT);

const rows = [];
for (const p of files) {
  const base = basename(p, extname(p));
  const key = norm(base);
  const kind = [".mp4", ".mov", ".webm"].includes(extname(p).toLowerCase()) ? "video" : "image";
  let hits = byKey.get(key) || [];
  let how = hits.length ? "exact" : "";
  if (!hits.length) {
    const starts = all.filter((e) => norm(e.name).startsWith(key + " "));
    if (starts.length) { hits = starts; how = "prefix"; }
  }
  // Trung ten giua bai SYSTEM va bai member/custom: media thuoc thu vien chinh -> uu tien SYSTEM.
  if (hits.length > 1) {
    const sysHits = hits.filter((h) => h.source === "SYSTEM");
    if (sysHits.length === 1) { hits = sysHits; how = `${how}-system`; }
    else if (sysHits.length > 1) {
      // Nhieu ban SYSTEM trung ten (khac hoa thuong): chon ten ngan nhat, roi den ma EX_SYS_.
      const sorted = [...sysHits].sort((a, b) =>
        a.name.length - b.name.length ||
        (b.code.startsWith("EX_SYS_") ? 1 : 0) - (a.code.startsWith("EX_SYS_") ? 1 : 0));
      hits = [sorted[0]];
      how = `${how}-system-shortest`;
    }
  }
  rows.push({
    File: basename(p), Base: base, Kind: kind, How: how,
    Candidates: hits.map((h) => h.code).join("|"),
    Code: hits.length === 1 ? hits[0].code : "",
    DbName: hits.map((h) => h.name).join(" | "),
    Path: p, Size: statSync(p).size,
  });
}

const ok = rows.filter((r) => r.Code);
console.log(`Media ${rows.length} -> matched ${ok.length}, ambiguous ${rows.filter(r => r.Candidates.includes("|")).length}, none ${rows.filter(r => !r.Candidates).length}`);
const none = [...new Set(rows.filter((r) => !r.Candidates).map((r) => r.Base))].sort();
console.log(`--- no candidate (${none.length}) ---`);
for (const n of none) console.log(`  ${n}`);

const header = ["File", "Kind", "How", "Candidates", "Code", "DbName", "Path", "Size"];
writeFileSync(OUT, "\uFEFF" + [header.join(","), ...rows.map((r) => header.map((h) => `"${String(r[h]).replace(/"/g, '""')}"`).join(","))].join("\n"), "utf8");
console.log(`Written ${OUT}`);
