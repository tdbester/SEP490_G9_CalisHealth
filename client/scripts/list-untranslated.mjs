/**
 * In cac chuoi CHUA dich duoc, kem so lan xuat hien trong migration.
 *
 * Dung chinh `localizeSeed` de biet chuoi nao con thieu -> bo sung dung cho
 * can thiet, uu tien chuoi xuat hien nhieu nhat.
 *
 * Chay: node scripts/list-untranslated.mjs [soLuong]
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const store = new Map([["calishealth_lang", "vi"]]);
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};
globalThis.document = { documentElement: {}, hidden: false };
globalThis.window = globalThis;

const { localizeSeed } = await import("../src/utils/seedText.js");

const dir = join(process.cwd(), "..", "server", "src", "main", "resources", "db", "migration");
const mojibake = (value) => /[A-Za-z]/.test(value) && /[\u2500-\u257F]/.test(value);
const isContent = (value) =>
  value.length >= 2 && value.length <= 160 && !mojibake(value) && !/@/.test(value)
  && !/^[A-Z0-9_-]+$/.test(value) && !/^[a-z0-9_.-]+$/.test(value)
  && /^[A-Z]/.test(value) && /[a-z]/.test(value);

const counts = new Map();
for (const file of readdirSync(dir).filter((name) => name.endsWith(".sql"))) {
  const sql = readFileSync(join(dir, file), "utf8");
  for (const match of sql.matchAll(/'([^']{2,160})'/g)) {
    const value = match[1];
    if (!isContent(value)) continue;
    counts.set(value, (counts.get(value) || 0) + 1);
  }
}

const limit = Number(process.argv[2]) || 150;
const untranslated = [...counts.entries()]
  .filter(([value]) => localizeSeed(value) === value)
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

console.log(`Con ${untranslated.length} chuoi chua dich (hien ${Math.min(limit, untranslated.length)}):`);
for (const [value, count] of untranslated.slice(0, limit)) {
  console.log(`${String(count).padStart(3)}  ${value}`);
}
