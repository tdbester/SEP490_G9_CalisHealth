/**
 * Doi chieu ten bai tap / nhom co / cap do trong migration voi tu dien seed.
 *
 * In ra nhung chuoi NGUOI DOC duoc ma chua co ban dich trong seed.js -> do la
 * danh sach can bo sung, thay vi doan.
 *
 * Chay: node scripts/audit-seed-coverage.mjs
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import viSeed from "../src/i18n/locales/vi/seed.js";

const dir = join(process.cwd(), "..", "server", "src", "main", "resources", "db", "migration");
const files = readdirSync(dir).filter((name) => name.endsWith(".sql"));

/** Chuoi trong SQL nhung KHONG phai noi dung nguoi doc (ma, enum, email...). */
function isContent(value) {
  if (value.length < 2 || value.length > 120) return false;
  if (/@/.test(value)) return false;                       // email
  if (/^[A-Z0-9_-]+$/.test(value)) return false;           // ma / enum viet hoa
  if (/^[a-z0-9_.-]+$/.test(value)) return false;          // slug / enum thuong
  if (!/^[A-Z]/.test(value)) return false;                 // phai bat dau hoa
  if (!/[a-z]/.test(value)) return false;
  return true;
}

const seen = new Map();
for (const file of files) {
  const sql = readFileSync(join(dir, file), "utf8");
  for (const match of sql.matchAll(/'([^']{2,120})'/g)) {
    const value = match[1];
    if (!isContent(value)) continue;
    seen.set(value, (seen.get(value) || 0) + 1);
  }
}

const missing = [...seen.entries()].filter(([value]) => viSeed[value] === undefined);
const covered = [...seen.entries()].filter(([value]) => viSeed[value] !== undefined);

console.log(`Noi dung nguoi doc duoc: ${seen.size} chuoi`);
console.log(`  da co ban dich : ${covered.length}`);
console.log(`  CHUA co        : ${missing.length}`);
console.log("\n--- Chua co ban dich ---");
for (const [value, count] of missing.sort((a, b) => b[1] - a[1])) {
  console.log(`${String(count).padStart(3)}  ${value}`);
}
