/**
 * Don key trung lap trong seed.js.
 *
 * <p>JS object chi giu gia tri CUOI cung, nen ban dich nam o dong truoc bi mat
 * am tham. Script nay giu lai lan xuat hien CUOI (dung bang gia tri dang hien
 * thi hien nay) va xoa cac dong truoc do -> khong doi giao dien, chi lam file
 * gon va de doc.</p>
 *
 * Chay: node scripts/dedupe-seed.mjs [--dry]
 */
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const file = args.find((arg) => !arg.startsWith("--")) || "src/i18n/locales/vi/seed.js";
const lines = readFileSync(file, "utf8").split(/\r?\n/);

/** Vi tri dong cua tung key. */
const positions = new Map();
lines.forEach((line, index) => {
  const match = /^\s*"((?:[^"\\]|\\.)*)"\s*:/.exec(line);
  if (!match) return;
  if (!positions.has(match[1])) positions.set(match[1], []);
  positions.get(match[1]).push(index);
});

/** Dong can xoa: moi lan xuat hien truoc lan cuoi cua cung mot key. */
const drop = new Set();
for (const indexes of positions.values()) {
  for (const index of indexes.slice(0, -1)) drop.add(index);
}

const kept = lines.filter((_, index) => !drop.has(index));
console.log(`${file}: xoa ${drop.size} dong trung, con ${kept.length} dong`);
if (!dry) writeFileSync(file, kept.join("\n"));
