/**
 * Trich ten bai tap / nhom co / cap do / mo ta buoi tap tu migration.
 *
 * Chi lay chuoi nguoi doc duoc va bo qua ma, email, chuoi tieng Viet san co,
 * de ra duoc danh sach CAN BAN DICH gon gang.
 *
 * Chay: node scripts/extract-translatable.mjs
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import viSeed from "../src/i18n/locales/vi/seed.js";

const dir = join(process.cwd(), "..", "server", "src", "main", "resources", "db", "migration");
const files = readdirSync(dir).filter((name) => name.endsWith(".sql"));

/** Chuoi co dau hieu bi loi ma hoa (mojibake) -> bo qua khi kiem tra. */
const mojibake = (value) => /[┬╖ß╗ç]/.test(value);

/** Chuoi tieng Anh ma nguoi doc thuc su nhin thay. */
function isContent(value) {
  if (value.length < 2 || value.length > 160) return false;
  if (mojibake(value)) return false;
  if (/@/.test(value)) return false;
  if (/^[A-Z0-9_-]+$/.test(value)) return false;
  if (/^[a-z0-9_.-]+$/.test(value)) return false;
  if (!/^[A-Z]/.test(value)) return false;
  if (!/[a-z]/.test(value)) return false;
  return true;
}

const seen = new Map();
for (const file of files) {
  const sql = readFileSync(join(dir, file), "utf8");
  for (const match of sql.matchAll(/'([^']{2,160})'/g)) {
    const value = match[1];
    if (!isContent(value)) continue;
    seen.set(value, (seen.get(value) || 0) + 1);
  }
}

const missing = [...seen.entries()]
  .filter(([value]) => viSeed[value] === undefined)
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

console.log(`Can ban dich: ${missing.length} chuoi`);
for (const [value, count] of missing) console.log(`${String(count).padStart(3)}  ${value}`);
