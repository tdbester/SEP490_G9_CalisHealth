/**
 * Kiểm tra hướng dẫn sử dụng (tour) khớp với giao diện.
 *
 * <p>Lỗi nguy hiểm nhất của tour là "im lặng": sửa giao diện rồi quên cập nhật
 * `data-guide`, hoặc khai báo một bước trỏ tới target không còn tồn tại. Khi đó
 * tour vẫn chạy nhưng spotlight nhảy sai chỗ, và không có gì báo lỗi. Script này
 * đối chiếu ba nguồn với nhau:</p>
 *
 *   1. `guideRegistry.js`  — bước nào được khai báo
 *   2. `data-guide="..."`  — phần tử nào thật sự có trong JSX
 *   3. `i18n/locales/{en,vi}/guide.js` — có đủ title/body cho cả hai ngôn ngữ
 *
 * Chạy: node scripts/verify-guide.mjs
 * Thoát với mã 1 nếu có lỗi, để dùng được trong CI.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { TOURS, tourSteps, declaredTargets } from "../src/guide/guideRegistry.js";
import enGuide from "../src/i18n/locales/en/guide.js";
import viGuide from "../src/i18n/locales/vi/guide.js";

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

/** Mọi file .jsx/.js trong src (bỏ qua chính thư mục guide). */
function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walk(full, files);
    } else if (/\.(jsx?|tsx?)$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

/** Gom key lá của một object lồng nhau — dùng để so bản Anh với bản Việt. */
function leafKeys(value, prefix = "") {
  const keys = [];
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, item] of Object.entries(value)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (item && typeof item === "object" && !Array.isArray(item)) {
        keys.push(...leafKeys(item, path));
      } else {
        keys.push(path);
      }
    }
  }
  return keys;
}

const problems = [];
const warnings = [];

// ── 1. Target khai báo trong registry có thật trong code? ─────────────────
const declared = new Set(declaredTargets());
const foundInCode = new Map(); // target -> [file...]

for (const file of walk(SRC_DIR)) {
  // Bỏ qua chính thư mục guide: nội dung ở đó là code của tour, không phải
  // phần tử giao diện cần làm sáng.
  if (file.includes(`${join("src", "guide")}`)) continue;
  const source = readFileSync(file, "utf8");
  // Bắt cả dạng tĩnh `data-guide="x"` và dạng có điều kiện
  // `data-guide={cond ? "x" : undefined}` — với dạng sau chỉ lấy nhánh chuỗi.
  for (const match of source.matchAll(/data-guide="([^"]+)"/g)) {
    const target = match[1];
    const list = foundInCode.get(target) ?? [];
    list.push(relative(SRC_DIR, file));
    foundInCode.set(target, list);
  }
  for (const match of source.matchAll(/data-guide=\{[^}]*?\?\s*"([^"]+)"/g)) {
    const target = match[1];
    const list = foundInCode.get(target) ?? [];
    list.push(relative(SRC_DIR, file));
    foundInCode.set(target, list);
  }
}

// Một số anchor được sinh động từ các mảng NAV_ITEMS / CONTENT_LINKS / ADMIN_LINKS
// (`data-guide={item.guideId}`) và từ prop `guideId` của ContentPageHeader, nên
// đối chiếu được phải đọc các khai báo `guideId` trong code.
for (const file of walk(SRC_DIR)) {
  if (file.includes(`${join("src", "guide")}`)) continue;
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(/guideId[=:]\s*"([^"]+)"/g)) {
    foundInCode.set(match[1], [`${relative(SRC_DIR, file)} (guideId)`]);
  }
}

// Chốt: mọi target khai báo phải tìm được trong code (tĩnh hoặc động).
for (const target of declared) {
  if (!foundInCode.has(target)) {
    problems.push(
      `Target "${target}" duoc khai bao trong guideRegistry.js nhung khong tim thay data-guide="${target}" trong src/`,
    );
  }
}

// ── 2. data-guide trong code có được tour nào dùng? ───────────────────────
const dynamicPrefixes = new Set(["nav-"]); // nav-* sinh từ NAV_ITEMS
for (const [target, files] of foundInCode) {
  if (declared.has(target)) continue;
  const isDynamic = [...dynamicPrefixes].some((prefix) => target.startsWith(prefix));
  if (!isDynamic) {
    warnings.push(`data-guide="${target}" (${files.join(", ")}) khong duoc tour nao dung`);
  }
}

// ── 3. Đủ title + body cho cả en và vi? ───────────────────────────────────
const enKeys = new Set(leafKeys(enGuide));
const viKeys = new Set(leafKeys(viGuide));

for (const [tourId] of Object.entries(TOURS)) {
  for (const step of tourSteps(tourId)) {
    for (const suffix of ["title", "body"]) {
      const key = `${step.key}.${suffix}`;
      if (!enKeys.has(key)) problems.push(`[en] thieu "${key}" (tour ${tourId}, buoc ${step.target})`);
      if (!viKeys.has(key)) problems.push(`[vi] thieu "${key}" (tour ${tourId}, buoc ${step.target})`);
    }
  }
}

// Key có trong từ điển nhưng không tour nào dùng — dấu hiệu đổi tên bước mà
// quên xoá nội dung cũ.
const usedKeys = new Set();
for (const [tourId] of Object.entries(TOURS)) {
  for (const step of tourSteps(tourId)) {
    usedKeys.add(`${step.key}.title`);
    usedKeys.add(`${step.key}.body`);
  }
}
for (const key of enKeys) {
  if (key.startsWith("common.")) continue;
  if (!usedKeys.has(key)) warnings.push(`[en] key "${key}" khong duoc buoc nao dung`);
}

// ── 4. Tour rỗng hoặc bước thiếu trường bắt buộc ─────────────────────────
for (const [tourId] of Object.entries(TOURS)) {
  const steps = tourSteps(tourId);
  if (steps.length === 0) {
    problems.push(`Tour "${tourId}" khong co buoc nao`);
    continue;
  }
  steps.forEach((step, index) => {
    if (!step.route) problems.push(`Tour "${tourId}" buoc ${index + 1} thieu "route"`);
    if (!step.target) problems.push(`Tour "${tourId}" buoc ${index + 1} thieu "target"`);
    if (!step.key) problems.push(`Tour "${tourId}" buoc ${index + 1} thieu "key"`);
  });
}

// ── In kết quả ────────────────────────────────────────────────────────────
const totalSteps = Object.keys(TOURS).reduce((sum, id) => sum + tourSteps(id).length, 0);
console.log(`\nDa kiem tra ${Object.keys(TOURS).length} tour, ${totalSteps} buoc, ${declared.size} target.`);

if (warnings.length > 0) {
  console.log(`\nCANH BAO (${warnings.length}):`);
  for (const item of warnings) console.log(`  - ${item}`);
}

if (problems.length > 0) {
  console.log(`\nLOI (${problems.length}):`);
  for (const item of problems) console.log(`  - ${item}`);
  console.log("\nKiem tra huong dan that bai.");
  process.exit(1);
}

console.log("\nTat ca target va noi dung huong dan deu khop.");
