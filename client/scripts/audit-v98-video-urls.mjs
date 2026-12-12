/**
 * Kiem tra URL video demo trong migration co khop whitelist cua client khong.
 * Client chi hien video neu: local /media/exercise-demos/*.mp4|mov|webm
 * hoac Cloudinary /video/upload/.../exercise-demos/<file>.mp4|mov|webm
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "..", "server", "src", "main", "resources", "db", "migration");
const cloudRe = /\/video\/upload\/.*\/exercise-demos\/[^/]+\.(mp4|mov|webm)$/i;
const localRe = /^\/media\/exercise-demos\/[^/]+\.(mp4|mov|webm)$/i;

let total = 0, bad = [];
const byCloud = new Map(), byExt = new Map();
for (const file of readdirSync(dir).filter((n) => n.endsWith(".sql"))) {
  const sql = readFileSync(join(dir, file), "utf8");
  for (const m of sql.matchAll(/'(https?:\/\/[^']+\.(mp4|mov|webm))'/gi)) {
    const url = m[1];
    total++;
    let u; try { u = new URL(url); } catch { bad.push([file, url, "parse"]); continue; }
    byCloud.set(u.origin, (byCloud.get(u.origin) || 0) + 1);
    byExt.set(m[2].toLowerCase(), (byExt.get(m[2].toLowerCase()) || 0) + 1);
    const okCloud = u.origin === "https://res.cloudinary.com" && cloudRe.test(u.pathname);
    if (!okCloud) bad.push([file, url, "WHITELIST-FAIL"]);
  }
}
console.log("Tong URL video trong migration:", total);
console.log("Theo origin:", [...byCloud.entries()]);
console.log("Theo ext:", [...byExt.entries()]);
console.log("Khong khop whitelist:", bad.length);
for (const [f, u, r] of bad.slice(0, 20)) console.log(" -", r, f, u);

// Liệt kê code+name của bài trong V98 kèm URL đầy đủ (để đối chiếu Wall Push-up)
const v98 = readFileSync(join(dir, "V98__seed_system_exercises_with_media.sql"), "utf8");
for (const m of v98.matchAll(/\('(EX_\d+)','([^']+)',[\s\S]*?'(https:\/\/[^']+\.mp4)'/g)) {
  console.log("V98", m[1], "|", m[2], "| whitelist:", cloudRe.test(new URL(m[3]).pathname), "|", m[3]);
}
