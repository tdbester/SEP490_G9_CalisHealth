/**
 * Bao cao cac key trung lap trong seed.js va cho biet gia tri co giong nhau khong.
 *
 * <p>Neu moi lan xuat hien cua mot key deu cung mot gia tri thi xoa bot la an toan.
 * Neu khac nhau thi lan xuat hien sau dang ghi de lan truoc, phai xem lai bang tay.</p>
 *
 * Chay: node scripts/compare-seed-duplicates.mjs
 */
import { readFileSync } from "node:fs";

const file = process.argv[2] || "src/i18n/locales/vi/seed.js";
const lines = readFileSync(file, "utf8").split(/\r?\n/);

const values = new Map();
lines.forEach((line, index) => {
  const match = /^\s*"((?:[^"\\]|\\.)*)"\s*:\s*(.*?),?\s*$/.exec(line);
  if (!match) return;
  if (!values.has(match[1])) values.set(match[1], []);
  values.get(match[1]).push({ line: index + 1, value: match[2] });
});

let differing = 0;
for (const [key, entries] of values) {
  if (entries.length < 2) continue;
  const first = entries[0].value;
  const same = entries.every((entry) => entry.value === first);
  if (same) continue;
  differing++;
  console.log(`KHAC GIA TRI: ${key}`);
  for (const entry of entries) console.log(`  dong ${entry.line}: ${entry.value}`);
}
console.log(`Key trung lap co gia tri KHAC nhau: ${differing}`);
