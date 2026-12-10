/**
 * HEAD-check every V98 seed demo video on Cloudinary.
 *
 * A 200 per file means the asset still exists at the seeded URL; a 404 means
 * the file was moved (trash/rename) or deleted, so exercises pointing at it
 * show "This video is no longer available.".
 *
 * Run: node scripts/probe-v98-heads.mjs
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "..", "server", "src", "main", "resources", "db", "migration");
const v98 = readFileSync(join(dir, "V98__seed_system_exercises_with_media.sql"), "utf8");

const rows = [];
for (const m of v98.matchAll(/\('(EX_\d+)','([^']+)',[\s\S]*?'(https:\/\/[^']+\.mp4)'/g)) {
  rows.push({ code: m[1], name: m[2], url: m[3] });
}
console.log(`Found ${rows.length} seeded demo videos`);

async function probe(row) {
  try {
    const res = await fetch(row.url, { method: "HEAD", redirect: "follow" });
    return { ...row, status: res.status };
  } catch (err) {
    return { ...row, status: `ERR ${err.message}` };
  }
}

// Small batches so we do not hammer Cloudinary.
const results = [];
for (let i = 0; i < rows.length; i += 8) {
  results.push(...(await Promise.all(rows.slice(i, i + 8).map(probe))));
}

const dead = results.filter((r) => r.status !== 200);
console.log(`Alive (200): ${results.length - dead.length} / ${results.length}`);
for (const r of results) console.log(`${r.status}  ${r.code}  ${r.name}`);
console.log(`\nDEAD (${dead.length}):`);
for (const r of dead) console.log(`  ${r.status}  ${r.code}  ${r.name}  ${r.url}`);
