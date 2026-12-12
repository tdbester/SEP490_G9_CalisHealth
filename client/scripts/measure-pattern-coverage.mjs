/**
 * Do muc do phu neu dung MAU (pattern) thay vi dich tung chuoi.
 *
 * Voi moi mau de xuat, dem xem bao nhieu chuoi trong danh sach can dich khop.
 * Muc dich: biet nen viet them mau nao la co loi nhat.
 *
 * Chay: node scripts/measure-pattern-coverage.mjs
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import viSeed from "../src/i18n/locales/vi/seed.js";

const dir = join(process.cwd(), "..", "server", "src", "main", "resources", "db", "migration");
const files = readdirSync(dir).filter((name) => name.endsWith(".sql"));
const mojibake = (value) => /[┬╖ß╗ç]/.test(value);
const isContent = (value) =>
  value.length >= 2 && value.length <= 160 && !mojibake(value) && !/@/.test(value)
  && !/^[A-Z0-9_-]+$/.test(value) && !/^[a-z0-9_.-]+$/.test(value)
  && /^[A-Z]/.test(value) && /[a-z]/.test(value);

const all = new Set();
for (const file of files) {
  const sql = readFileSync(join(dir, file), "utf8");
  for (const match of sql.matchAll(/'([^']{2,160})'/g)) {
    if (isContent(match[1])) all.add(match[1]);
  }
}
const missing = [...all].filter((value) => viSeed[value] === undefined);

/** Cac mau ung vien: [ten, regex]. */
const PATTERNS = [
  [": calisthenics session for : · N exercises · about M minutes.",
    /^(.+) calisthenics session for (Beginner|Intermediate|Advanced) · (\d+) exercises · about (\d+) minutes\.$/],
  ["· N exercises · about M minutes.",
    /^(.+) · (\d+) exercises · about (\d+) minutes\.$/],
  ["(Level · Goal)",
    /^(.+) \((Beginner|Intermediate|Advanced) · (Health|Skills)\)$/],
  ["Level · Goal · N day(s)/week",
    /^(Beginner|Intermediate|Advanced) · (Health|Skills) · (\d+) day\/week$/],
  [": session for L level · G goal · N exercises from the ... tree.",
    /^(.+) session for (Beginner|Intermediate|Advanced) level · (Health|Skills) goal · (\d+) exercises from the Calisthenics progression tree\.$/],
];

let covered = 0;
console.log(`Chuoi can dich: ${missing.length}`);
for (const [label, regex] of PATTERNS) {
  const hits = missing.filter((value) => regex.test(value));
  covered += hits.length;
  console.log(`${String(hits.length).padStart(5)}  ${label}`);
}
console.log(`Tong phu boi mau: ${covered} / ${missing.length}`);
console.log(`Con lai (can tu dien tung chuoi): ${missing.length - covered}`);
