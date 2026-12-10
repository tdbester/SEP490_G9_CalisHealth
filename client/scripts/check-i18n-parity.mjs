/**
 * So sánh bộ key giữa bản tiếng Anh và tiếng Việt của từng namespace.
 *
 * <p>Key chỉ có ở bản Anh nghĩa là màn hình đang hiển thị tiếng Anh dù member
 * đã chọn tiếng Việt (i18next rơi về fallback). Script in ra danh sách đó để
 * biết chính xác cần bổ sung gì thay vì đoán.</p>
 *
 * Chạy: node scripts/check-i18n-parity.mjs
 */
import enMember from "../src/i18n/locales/en/member.js";
import viMember from "../src/i18n/locales/vi/member.js";
import enCommon from "../src/i18n/locales/en/common.js";
import viCommon from "../src/i18n/locales/vi/common.js";
import enAdmin from "../src/i18n/locales/en/admin.js";
import viAdmin from "../src/i18n/locales/vi/admin.js";
import enContentManager from "../src/i18n/locales/en/contentManager.js";
import viContentManager from "../src/i18n/locales/vi/contentManager.js";
import enStorage from "../src/i18n/locales/en/storage.js";
import viStorage from "../src/i18n/locales/vi/storage.js";
import enSeed from "../src/i18n/locales/en/seed.js";
import viSeed from "../src/i18n/locales/vi/seed.js";
import enFormRuleHelp from "../src/i18n/locales/en/formRuleHelp.js";
import viFormRuleHelp from "../src/i18n/locales/vi/formRuleHelp.js";

/** Gom mọi đường dẫn key lá của một object lồng nhau. */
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

const NAMESPACES = [
  ["member", enMember, viMember],
  ["common", enCommon, viCommon],
  ["admin", enAdmin, viAdmin],
  ["contentManager", enContentManager, viContentManager],
  ["storage", enStorage, viStorage],
  ["seed", enSeed, viSeed],
  ["formRuleHelp", enFormRuleHelp, viFormRuleHelp],
];

let totalMissing = 0;
for (const [name, en, vi] of NAMESPACES) {
  const viKeys = new Set(leafKeys(vi));
  const missing = leafKeys(en).filter((key) => !viKeys.has(key));
  totalMissing += missing.length;
  console.log(`\n[${name}] thieu ${missing.length} key`);
  for (const key of missing.slice(0, 40)) console.log(`  - ${key}`);
  if (missing.length > 40) console.log(`  ... va ${missing.length - 40} key nua`);
}
console.log(`\nTong so key thieu ban tieng Viet: ${totalMissing}`);
