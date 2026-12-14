// Sinh migration Flyway tu ket qua upload (_upload_progress.json).
// URL Cloudinary la vinh vien, nen migration chi can UPDATE theo code.
import { readFileSync, writeFileSync } from "node:fs";

const ROOT = "d:/capstone-gr9/SEP490_G9_CalisHealth";
const progress = JSON.parse(readFileSync(`${ROOT}/client/scripts/_upload_progress.json`, "utf8"));
const entries = Object.entries(progress).filter(([, p]) => p.ok);
if (!entries.length) throw new Error("no successful uploads yet");

const esc = (s) => String(s).replace(/'/g, "''");
const lines = [
  "-- Gan media (anh giai phau + video demo) cho thu vien bai tap.",
  "-- Nguon: bo du lieu media moi, upload len Cloudinary qua API content manager.",
  "-- Chi cap nhat cot media; khong dung toi noi dung bai tap.",
  "-- Idempotent: chay lai chi ghi de cung URL.",
  "",
];
for (const [code, p] of entries.sort()) {
  const sets = [];
  if (p.video) sets.push(`video_url = '${esc(p.video)}'`);
  if (p.image) sets.push(`anatomy_image_url = '${esc(p.image)}'`);
  if (!sets.length) continue;
  lines.push(`UPDATE exercises SET ${sets.join(", ")} WHERE code = '${esc(code)}';`);
}
lines.push("");

const out = `${ROOT}/server/src/main/resources/db/migration/V129__attach_exercise_library_media.sql`;
writeFileSync(out, lines.join("\n"), "utf8");
console.log(`Wrote ${out} with ${entries.length} exercises`);
