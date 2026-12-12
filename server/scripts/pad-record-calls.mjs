/**
 * Them tham so moi vao cac loi goi constructor record trong test.
 *
 * <p>Khi mot record (DTO) duoc them field, moi loi goi `new XDTO(...)` trong test deu
 * sai so tham so. Sua tay hang chuc cho de sai sot, nen script nay doc file, tim loi goi
 * theo ten, dem ngoac de biet dau la ngoac dong cua loi goi do, roi chen them gia tri
 * ngay truoc ngoac dong.</p>
 *
 * Chay: node scripts/pad-record-calls.mjs <ten record> <so tham so them> <gia tri, gia tri> <file...>
 * Vi du: node scripts/pad-record-calls.mjs ExercisePhysiologyInputDTO 2 null null src/test/.../X.java
 */
import { readFileSync, writeFileSync } from "node:fs";

const [recordName, countArg, ...rest] = process.argv.slice(2);
const count = Number(countArg);
const values = rest.slice(0, count);
const files = rest.slice(count);

let changed = 0;
for (const file of files) {
  const source = readFileSync(file, "utf8");
  const needle = `new ${recordName}(`;
  let out = "";
  let index = 0;
  for (;;) {
    const start = source.indexOf(needle, index);
    if (start < 0) {
      out += source.slice(index);
      break;
    }
    // Vi tri ngoac mo cua loi goi, roi tim ngoac dong tuong ung.
    const open = start + needle.length - 1;
    let depth = 0;
    let close = -1;
    for (let i = open; i < source.length; i++) {
      const ch = source[i];
      if (ch === "(") depth++;
      else if (ch === ")") {
        depth--;
        if (depth === 0) {
          close = i;
          break;
        }
      } else if (ch === '"') {
        // Bo qua chuoi, ke ca escape, de ngoac trong chuoi khong lam lech phep dem.
        i++;
        while (i < source.length && source[i] !== '"') {
          if (source[i] === "\\") i++;
          i++;
        }
      }
    }
    if (close < 0) {
      out += source.slice(index);
      break;
    }
    // Giu nguyen dinh dang: chen truoc ngoac dong, cung khoang trang dau dong neu co.
    const before = source.slice(0, close);
    const indentMatch = /(\n[ \t]*)$/.exec(before);
    const indent = indentMatch ? indentMatch[1] : "";
    // Tham so cuoi co the chua co dau phay: them vao truoc khi chen tham so moi.
    const body = source.slice(index, close).replace(/\s*$/, "");
    const withComma = /,\s*$/.test(body) || /\(\s*$/.test(body) ? body : `${body},`;
    // Java khong cho dau phay ngay truoc ngoac dong: tham so cuoi cung khong co dau phay.
    const insert = values.map((value, i) => `${indent}    ${value}${i === values.length - 1 ? "" : ","}`).join("");
    out += withComma + insert + source.slice(close, close + 1);
    index = close + 1;
    changed++;
  }
  if (out !== source) writeFileSync(file, out);
}
console.log(`da sua ${changed} loi goi ${recordName}`);
