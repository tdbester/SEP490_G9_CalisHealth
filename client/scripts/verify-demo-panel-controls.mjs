/**
 * Kiem chung dieu kien bat/nhat cua 3 nut trong panel "Cham diem theo demo"
 * cua Content Manager.
 *
 * Chay: node scripts/verify-demo-panel-controls.mjs
 *
 * LY DO CO TEST NAY
 *   Mot loi that da gap: "Ap dung" bi disable bang `!hasReference`, trong khi
 *   `hasReference` chinh la THU "Ap dung" tao ra. Ket qua: bai quet xong ->
 *   ap dung -> tat -> khong ap dung lai duoc (nut luôn disable), quet lai
 *   cung khong vi "Phan tich demo" chi LUU du lieu chu BAT co.
 *
 *   Bai gap thuoc ve "Arm Circles & Shoulder Mobility Flow" (EX_246).
 *
 * QUY TAC
 *   - "Ap dung":  chi bat duoc khi DA CO du lieu tham chieu (repCount > 0).
 *                 KHONG duoc phu thuoc `hasReference` -> vong lap khong loi thoat.
 *   - "Tat":      chi bat duoc khi DANG BAT (hasReference = true).
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const PANEL = path.join(root, "src/components/exercise/DemoAnalysisPanel.jsx");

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

const source = readFileSync(PANEL, "utf8");

/**
 * Doc bieu thuc gan cho mot bien (`const canApply = <expr>;`).
 *
 * @param {string} name - ten bien
 * @returns {string|null} bieu thuc, null neu khong tim thay
 */
function readConst(name) {
  const match = source.match(new RegExp(`const\\s+${name}\\s*=\\s*([^;]+);`));
  return match ? match[1].trim() : null;
}

/**
 * Doc bieu thuc `disabled={...}` cua mot nut.
 *
 * <p>Tim dung khoi `<Button>` chua `marker` — khong quet theo khoang cach
 * ky tu, vi 2 nut nam sat nhau nen quet "phan 400 ky tu truoc" se lam lay
 * nhat disabled cua nut lien truoc.
 *
 * @param {string} marker - chuoi danh dau nut (vi du "onClick={handleApply}")
 * @returns {string|null} bieu thuc, null neu khong tim thay
 */
function readDisabled(marker) {
  const idx = source.indexOf(marker);
  if (idx === -1) return null;
  // Lan nguoc ve `<Button` bat dau khoi chua marker.
  const start = source.lastIndexOf("<Button", idx);
  if (start === -1) return null;
  const block = source.slice(start, idx);
  const match = block.match(/disabled=\{([^}]+)\}/);
  return match ? match[1].trim() : null;
}

/**
 * Danh gia bieu thuc JS trong sandbox voi cac bien da cho.
 *
 * @param {string} expr - bieu thuc
 * @param {object} scope - bien trong pham vi
 * @returns {*} ket qua
 */
function evaluate(expr, scope) {
  const context = vm.createContext({ ...scope });
  return vm.runInContext(expr, context);
}

console.log("\n[1] Nut 'Ap dung' khong duoc phu thuoc hasReference");
const applyDisabled = readDisabled("onClick={handleApply}");
check("tim thay disabled cua nut 'Ap dung'", Boolean(applyDisabled), true);
check(
  "disabled cua 'Ap dung' KHONG phai `!hasReference`",
  applyDisabled === "!hasReference",
  false,
);

console.log("\n[2] Dieu kien kich hoat = da co du lieu tham chieu");
const canApply = readConst("canApply");
check("tim thay bien canApply", Boolean(canApply), true);
check(
  "canApply dua vao repCount (du lieu tham chieu da luu)",
  /repCount/.test(canApply || ""),
  true,
);

console.log("\n[3] Bang trang thai day du (mo phong nguoi dung that)");

/**
 * Bang trang thai: [repCount, hasReference] -> [applyDisabled, revokeDisabled].
 *
 * - `repCount` = so rep server dang luu.
 * - `hasReference` = co dang bat cham theo demo hay khong.
 * - `true` = nút BỊ KHOÁ (khong bấm được).
 */
const scenarios = [
  {
    label: "chua quet gi: khong ap duoc, khong tat duoc",
    repCount: 0,
    hasReference: false,
    expect: [true, true],
  },
  {
    label: "da quet, chua bat: ap duoc, khong tat duoc",
    repCount: 66,
    hasReference: false,
    expect: [false, true],
  },
  {
    label: "da quet, dang bat: ap duoc (de quay lai), tat duoc",
    repCount: 66,
    hasReference: true,
    expect: [false, false],
  },
  {
    label: "da quet, DA TAT: ap duoc lai duoc (loi da gap)",
    repCount: 66,
    hasReference: false,
    expect: [false, true],
  },
];

const revokeDisabled = readDisabled("onClick={handleRevoke}");
check("tim thay disabled cua nut 'Tat'", Boolean(revokeDisabled), true);
const canRevoke = readConst("canRevoke");
check("tim thay bien canRevoke", Boolean(canRevoke), true);

/**
 * `disabled` cua nut la bieu thuc nghich dao cua dieu kien (`!canApply`).
 * De danh gia dung, scope phai chua ca `canApply`/`canRevoke` (tinh tu
 * bieu thuc `const` cua panel) va cac bien goc cua panel.
 *
 * @param {object} sc - trang thai {repCount, hasReference}
 * @returns {object} scope da resolve
 */
function resolveControls(sc) {
  const scope = {
    repCount: sc.repCount,
    hasReference: sc.hasReference,
    isScanning: false,
    modelLoading: false,
  };
  scope.canApply = evaluate(canApply, scope);
  scope.canRevoke = evaluate(canRevoke, scope);
  return scope;
}

for (const sc of scenarios) {
  const scope = resolveControls(sc);
  const apply = evaluate(applyDisabled, scope);
  const revoke = evaluate(revokeDisabled, scope);
  check(sc.label, [apply, revoke], sc.expect);
}

console.log("\n[4] Khong co vong lap khoa: moi bai co rep deu bat lai duoc");
check(
  "repCount=1, hasReference=false -> nut 'Ap dung' van bat duoc",
  evaluate(applyDisabled, resolveControls({ repCount: 1, hasReference: false })),
  false,
);

console.log("\n[5] Chip trang thai phai phan biet 3 trang thai");
// Anchor ASCII-only: vi tieng Viet co the khac unicode normalize giua 2 file.
const chipAnchor = source.indexOf('readyToApply');
check("tim thay nhanh chip 'readyToApply'", chipAnchor > 0, true);
const chipBlock = source.slice(Math.max(0, chipAnchor - 1200), chipAnchor + 200);
check("chip co nhanh 'dang ap dung' dung hasReference", /hasReference \?/.test(chipBlock), true);
check("chip co nhanh 'san sang ap dung' dung canApply", /canApply \?/.test(chipBlock), true);
check(
  "chip 'san sang ap dung' dung mau canh bao (warning)",
  /color="warning"/.test(chipBlock),
  true,
);
check(
  "chip 'dang ap dung' dung mau thanh cong (success)",
  /color="success"/.test(chipBlock),
  true,
);

console.log("\n[6] Co thong bao dieu kien ap dung (Alert)");
const alertAnchor = source.indexOf("severity={hasReference");
check("tim thay Alert dieu kien ap dung", alertAnchor > 0, true);
const alertBlock = source.slice(alertAnchor, alertAnchor + 900);
check(
  "Alert phan biet 3 trang thai qua hasReference / canApply",
  /hasReference/.test(alertBlock) && /canApply/.test(alertBlock),
  true,
);
check("Alert hien thi so rep tham chieu", /repCount/.test(alertBlock), true);
check(
  "Alert co 3 nhanh thong diep (activeHint / readyHint / notAnalyzedHint)",
  /activeHint/.test(alertBlock) &&
    /readyHint/.test(alertBlock) &&
    /notAnalyzedHint/.test(alertBlock),
  true,
);

console.log("\n[7] Nut co tooltip giai thich ly do bi khoa");
check(
  "nut 'Ap dung' co title giai thich",
  /title=\{/.test(
    source.slice(
      source.lastIndexOf("<Button", source.indexOf("onClick={handleApply}")),
      source.indexOf("onClick={handleApply}"),
    ),
  ),
  true,
);
check(
  "nut 'Tat' co title giai thich",
  /title=\{/.test(
    source.slice(
      source.lastIndexOf("<Button", source.indexOf("onClick={handleRevoke}")),
      source.indexOf("onClick={handleRevoke}"),
    ),
  ),
  true,
);

console.log("\n============================================================");
console.log(`Ket qua: ${passes} PASS, ${failures} FAIL`);
console.log("============================================================");

if (failures > 0) process.exit(1);
