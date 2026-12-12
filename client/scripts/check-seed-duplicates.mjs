/**
 * Phat hien key trung lap trong tu dien seed (JS object chi giu gia tri cuoi).
 *
 * Trung key nghia la ban dich viet truoc bi ghi de am tham -> mat ban dich.
 *
 * Chay: node scripts/check-seed-duplicates.mjs
 */
import { readFileSync } from "node:fs";

const files = [
  "src/i18n/locales/vi/seed.js",
  "src/i18n/locales/en/seed.js",
];

let found = false;
for (const file of files) {
  const source = readFileSync(file, "utf8");
  const counts = new Map();
  // Key luon viet tren dong rieng dang:  "chuoi": "ban dich",
  for (const line of source.split(/\r?\n/)) {
    const match = /^\s*"((?:[^"\\]|\\.)*)"\s*:/.exec(line);
    if (!match) continue;
    counts.set(match[1], (counts.get(match[1]) || 0) + 1);
  }
  const duplicates = [...counts].filter(([, count]) => count > 1);
  if (duplicates.length) found = true;
  console.log(`${file}: ${duplicates.length ? duplicates.map(([key, count]) => `${count}x ${key}`).join(" | ") : "khong trung"}`);
}
process.exitCode = found ? 1 : 0;
