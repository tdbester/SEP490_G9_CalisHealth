/**
 * Liet ke cac chuoi tieng Anh xuat hien trong migration SQL.
 *
 * Dung de biet chinh xac ten bai tap / nhom co / cap do nao can ban dich,
 * thay vi doan. Chay: node scripts/list-migration-strings.mjs
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "..", "server", "src", "main", "resources", "db", "migration");
const files = readdirSync(dir).filter((name) => name.endsWith(".sql"));

const counts = new Map();
for (const file of files) {
  const sql = readFileSync(join(dir, file), "utf8");
  for (const match of sql.matchAll(/'([^']{2,80})'/g)) {
    const value = match[1];
    // Bo qua chuoi trong nhu SQL, enum viet hoa, ma bai tap, UUID...
    if (!/[A-Za-z]/.test(value)) continue;
    if (!/^[A-Z0-9_,\-. ]+$/.test(value)) {
      counts.set(value, (counts.get(value) || 0) + 1);
    }
  }
}

const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
console.log(`Tong ${sorted.length} chuoi khac nhau`);
for (const [value, count] of sorted) console.log(`${String(count).padStart(3)}  ${value}`);
