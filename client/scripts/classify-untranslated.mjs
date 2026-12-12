/**
 * Phan loai cac chuoi chua dich de biet thuc su can dich bao nhieu.
 *
 * <p>`measure-localize-coverage` chi dem chuoi ma `localizeSeed` doi duoc, nen
 * chuoi da la tieng Viet va ten rieng cung bi tinh la "chua dich". Script nay
 * tach chung ra:</p>
 * <ul>
 *   <li>DA_VI: chuoi da co dau tieng Viet, khong can dich</li>
 *   <li>TEN_RIENG: ten bai tap / nhan ky thuat ngan, dich khi co ban dich chuan</li>
 *   <li>CAN_DICH: cau tieng Anh that su can ban dich</li>
 * </ul>
 *
 * Chay: node scripts/classify-untranslated.mjs [--json]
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

// Dau tieng Viet quyet dinh: khong co dau thi khong the biet chuoi da duoc dich chua.
const VIETNAMESE = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
const WORD_LIMIT = 3;
// Cau lenh SQL trong migration khong phai noi dung hien thi cho nguoi dung.
const SQL = /^(ALTER|ADD|CREATE|DROP|INSERT|UPDATE|DELETE|SELECT|SET|COMMENT|CONSTRAINT|INDEX|KEY|PRIMARY|FOREIGN)\b/i;

const groups = { DA_VI: [], TEN_RIENG: [], CAN_DICH: [] };
for (const value of all) {
  if (localizeSeed(value) !== value) continue; // da dich duoc qua tu dien
  if (SQL.test(value)) continue;
  if (VIETNAMESE.test(value)) groups.DA_VI.push(value);
  else if (value.split(/\s+/).length <= WORD_LIMIT) groups.TEN_RIENG.push(value);
  else groups.CAN_DICH.push(value);
}

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(groups, null, 2));
} else {
  for (const [name, values] of Object.entries(groups)) {
    console.log(`${name}: ${values.length}`);
  }
  console.log("\n--- CAN_DICH ---");
  for (const value of groups.CAN_DICH.sort()) console.log(value);
  console.log("\n--- TEN_RIENG ---");
  for (const value of groups.TEN_RIENG.sort()) console.log(value);
}
