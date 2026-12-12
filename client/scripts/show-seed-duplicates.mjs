/**
 * In ra moi gia tri cua cac key bi trung trong seed.js.
 *
 * <p>JS object chi giu gia tri CUOI, nen key trung lam ban dich truoc bi mat
 * am tham. Script nay cho thay tung gia tri de quyet dinh giu ban nao.</p>
 *
 * Chay: node scripts/show-seed-duplicates.mjs
 */
import { readFileSync } from "node:fs";

const file = "src/i18n/locales/vi/seed.js";
const lines = readFileSync(file, "utf8").split(/\r?\n/);
const byKey = new Map();
lines.forEach((line, index) => {
  const match = /^\s*"((?:[^"\\]|\\.)*)"\s*:\s*"(.*)",?\s*$/.exec(line);
  if (!match) return;
  if (!byKey.has(match[1])) byKey.set(match[1], []);
  byKey.get(match[1]).push({ line: index + 1, value: match[2] });
});

for (const [key, entries] of byKey) {
  if (entries.length < 2) continue;
  console.log(`\nKEY: ${key}`);
  for (const entry of entries) console.log(`  dong ${entry.line}: ${entry.value}`);
}
