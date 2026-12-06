/**
 * Kiem chung layout header cua cac trang Content Manager.
 *
 * Chay: node scripts/verify-content-header-layout.mjs
 *
 * LY DO CO TEST NAY
 *   Mot loi that da gap o man hinh "Arm Circles & Shoulder Mobility Flow"
 *   (EX_246): nut "Quay lai danh sach" bi thut xuong duoi dong, lech so voi
 *   cac nut khac trong cung header.
 *
 *   NGUYEN NHAN
 *     `ContentPageHeader` render:
 *       <Stack direction={{xs:'column', sm:'row'}} justifyContent="space-between">
 *         <Box sx={{minWidth:0}}>  ... tieu de ...  </Box>
 *         {action}                   // cac nut
 *       </Stack>
 *     Stack mac dinh `flexWrap: nowrap`, nen khi tieu de + nut khong vua
 *     chieu ngang, Stack CHI co the:
 *       - rut gon tieu de (neu tieu de co minWidth:0) -> nen vua, hoac
 *       - rut gon khoang action -> Stack con co `flexWrap: wrap` (nhu trong
 *         SystemExerciseDetailPage) -> 3 nut se xuong HANG, nut cuoi
 *         ("Quay lai danh sach") roi xuong dong thu hai, lech so voi 2 nut
 *         dau. Day chinh la hien tuong "bi thut xuong duoi".
 *
 *   CACH SUA
 *     Boc `action` vao mot Box co `flexShrink: 0` -> khoang nut KHONG bao
 *     gio bi rut gon, nen khong bao gio xuong hang. Thay vao do TIEU DE co
 *     minWidth:0 se bi rut gon va xuong dong khi can (title wrap).
 *
 * QUY TAC KIEM TRA
 *   1) `action` phai nam trong Box co `flexShrink: 0`.
 *   2) Header phai co `justifyContent="space-between"`.
 *   3) Tieu de phai co `minWidth: 0` de duoc rut gon thay vi lam nut xuong hang.
 *   4) Khong trang nao truyen `action` truc tiep (khong boc trong Box).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const SHARED = path.join(root, "src/components/ContentShared.jsx");
const SRC = path.join(root, "src");

let failures = 0;
let passes = 0;

function check(label, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    passes += 1;
    console.log("  PASS  " + label);
    return true;
  }
  failures += 1;
  console.log("  FAIL  " + label);
  console.log("        expected: " + e);
  console.log("        actual:   " + a);
  return false;
}

const shared = readFileSync(SHARED, "utf8");

console.log("\n[1] Wrapper cua `action` phai co flexShrink: 0");
const headerStart = shared.indexOf("export function ContentPageHeader");
const headerBlock = shared.slice(headerStart, headerStart + 2200);
check("tim thay ham ContentPageHeader", headerStart !== -1, true);
check(
  "action duoc boc trong Box co flexShrink: 0",
  /\{action\s*&&\s*\(\s*<Box sx=\{\{[^}]*flexShrink:\s*0/.test(headerBlock),
  true,
);
check(
  "khong con render action truc tiep (khong co wrapper)",
  /^\s*\{action\}\s*$/m.test(headerBlock),
  false,
);

console.log("\n[2] Header giu hai canh bang justifyContent");
check(
  'co justifyContent="space-between"',
  /justifyContent="space-between"/.test(headerBlock),
  true,
);

console.log("\n[3] Tieu de phai co minWidth: 0 de duoc rut gon thay vi lam nut xuong hang");
check(
  "Box chua tieu de co minWidth: 0",
  /<Box sx=\{\{\s*minWidth:\s*0/.test(headerBlock),
  true,
);

/**
 * Duyet tat ca file .jsx trong src/ tim cac lan goi `ContentPageHeader`.
 *
 * @param {string} dir - thu muc
 * @returns {Array<{file: string, uses: number, raw: number}>}
 */
function collectHeaderUsages(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectHeaderUsages(full));
      continue;
    }
    if (!/\.(jsx|js)$/.test(name)) continue;
    const src = readFileSync(full, "utf8");
    if (!src.includes("ContentPageHeader")) continue;
    const uses = src.match(/<ContentPageHeader\b/g) || [];
    // `action={...}` truyen truc tiep van OK - ContentPageHeader da boc moi
    // `action` vao Box `flexShrink: 0`. Chi canh bao truong hop action la
    // chuoi (khong phai element) - truong hop do wrapper se khong co gia tri.
    const raw = src.match(/action=\{["'`]/g) || [];
    out.push({ file: path.relative(root, full), uses: uses.length, raw: raw.length });
  }
  return out;
}

const usages = collectHeaderUsages(SRC);
console.log(`\n[4] ${usages.length} file su dung ContentPageHeader`);
check("co file su dung ContentPageHeader", usages.length > 0, true);
// Luu y: `action={<Stack ...}` truyen truc tiep van OK - vi ContentPageHeader da
// boc moi `action` vao Box `flexShrink: 0`, nen khoang nut luon duoc bao ve.
// Chi can canh bao trang nao truyen action truc tiep ma KHONG phai element
// (vi du mang chuoi rong) - truong hop do se khong duoc boc wrapper.
check(
  "khong trang nao truyen action la chuoi rong (khong phai element)",
  usages.filter((u) => u.raw > 0).map((u) => u.file),
  [],
);

console.log("\n[5] Cac trang chi tiet phai truyen `action` qua element hop le");
for (const file of ["SystemExerciseDetailPage.jsx", "WorkoutDetailPage.jsx"]) {
  const src = readFileSync(path.join(SRC, "pages", file), "utf8");
  check(`${file} co truyen action={...}`, /action=\{/.test(src), true);
  check(
    `${file} action la mot element (Stack/Box), khong phai mang chuoi`,
    /action=\{[\s\n]*<(Stack|Box)\b/.test(src),
    true,
  );
}

console.log("\n============================================================");
console.log(`Ket qua: ${passes} PASS, ${failures} FAIL`);
console.log("============================================================");
if (failures > 0) process.exit(1);
