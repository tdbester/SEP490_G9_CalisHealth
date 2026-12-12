/**
 * Do do phu THUC TE cua `localizeSeed` cho chuoi lay tu migration.
 *
 * <p>Khac voi `audit-seed-coverage.mjs` (chi tra key chinh xac), script nay
 * chay dung ham `localizeSeed` cua ung dung o che do tieng Viet, nen tinh ca
 * cac MAU dong ("N bai", "khoang M phut"...).</p>
 *
 * Chay: node scripts/measure-localize-coverage.mjs
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// `seedText` doc ngon ngu qua i18n -> i18n can localStorage. Gia lap truoc khi import.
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
const mojibake = (value) => /[┬╖ß╗ç]/.test(value);
const isContent = (value) =>
  value.length >= 2 && value.length <= 160 && !mojibake(value) && !/@/.test(value)
  && !/^[A-Z0-9_-]+$/.test(value) && !/^[a-z0-9_.-]+$/.test(value)
  && /^[A-Z]/.test(value) && /[a-z]/.test(value);

const all = new Set();
for (const file of readdirSync(dir).filter((name) => name.endsWith(".sql"))) {
  const sql = readFileSync(join(dir, file), "utf8");
  for (const match of sql.matchAll(/'([^']{2,160})'/g)) {
    if (isContent(match[1])) all.add(match[1]);
  }
}

const values = [...all];
const translated = values.filter((value) => localizeSeed(value) !== value);
console.log(`Tong chuoi noi dung : ${values.length}`);
console.log(`Da dich duoc        : ${translated.length}`);
console.log(`Chua dich           : ${values.length - translated.length}`);
console.log(`Ty le               : ${((translated.length / values.length) * 100).toFixed(1)}%`);
