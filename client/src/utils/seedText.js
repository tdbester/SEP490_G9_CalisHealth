/**
 * Dịch chuỗi của dữ liệu mẫu (mock/seed) sang ngôn ngữ đang dùng.
 *
 * Dữ liệu mẫu được viết sẵn bằng tiếng Anh trong code, nên không thể gắn
 * `t()` trực tiếp. Thay vào đó, mỗi chuỗi là một key trong dictionary
 * `i18n/locales/<lang>/seed.js` và helper này tra key đó.
 *
 * Không dùng i18next cho phần này vì key chứa dấu chấm, dấu phẩy và khoảng
 * trắng — i18next sẽ tách key theo dấu "." nên không tra được.
 *
 * Ví dụ:
 *   localizeSeed("Full Body Health Maintenance")
 *     -> "Full Body Health Maintenance" (en)
 *     -> "Duy trì sức khỏe toàn thân" (vi)
 */
import enSeed from "../i18n/locales/en/seed.js";
import viSeed from "../i18n/locales/vi/seed.js";
import { currentLanguage } from "../i18n/index.js";

const DICTIONARIES = { en: enSeed, vi: viSeed };

/**
 * Mẫu động: key chứa `{{...}}` được biên dịch thành RegExp để khớp các
 * biến thể có số/ngữ khác nhau, ví dụ "20 min" -> "{{n}} min".
 */
const PATTERNS = [
  {
    regex: /^The (.+) develops (.+) strength and supports (.+) training\.$/,
    key: "The {{name}} develops {{muscle}} strength and supports {{level}} training.",
    args: ["name", "muscle", "level"],
  },
  {
    regex: /^Set up in a stable position for (.+)\.$/,
    key: "Set up in a stable position for {{name}}.",
    args: ["name"],
  },
  {
    regex: /^About (\d+) min$/,
    key: "About {{n}} min",
    args: ["n"],
  },
  {
    regex: /^(\d+) min$/,
    key: "{{n}} min",
    args: ["n"],
  },
  {
    regex: /^(\d+) sec$/,
    key: "{{n}} sec",
    args: ["n"],
  },
  {
    regex: /^(\d+) reps$/,
    key: "{{n}} reps",
    args: ["n"],
  },
  {
    regex: /^(\d+) sets · (.+)$/,
    key: "{{n}} sets · {{rest}}",
    args: ["n", "rest"],
  },
  /**
   * Mô tả buổi tập sinh ra từ dữ liệu seed:
   * "Cardio & Conditioning calisthenics session for Beginner · 3 exercises · about 15 minutes."
   *
   * Các phần con (loại bài, cấp độ, nhóm cơ) được dịch tiếp nhờ đệ quy trong
   * `localizeSeed`, nên không phải khai báo từng tổ hợp.
   */
  {
    regex: /^(.+) calisthenics session for (.+) · (\d+) exercises · about (\d+) minutes\.$/,
    key: "{{type}} calisthenics session for {{level}} · {{n}} exercises · about {{minutes}} minutes.",
    args: ["type", "level", "n", "minutes"],
  },
  {
    regex: /^(.+) · (\d+) exercises · about (\d+) minutes\.$/,
    key: "{{type}} · {{n}} exercises · about {{minutes}} minutes.",
    args: ["type", "n", "minutes"],
  },
  {
    regex: /^(.+) session for (.+) level · (.+) goal · (\d+) exercises from the Calisthenics progression tree\.$/,
    key: "{{type}} session for {{level}} level · {{goal}} goal · {{n}} exercises from the Calisthenics progression tree.",
    args: ["type", "level", "goal", "n"],
  },
  {
    regex: /^(.+) \((.+)\)$/,
    key: "{{name}} ({{detail}})",
    args: ["name", "detail"],
  },
  {
    regex: /^(.+) - (\d+) days?\/week$/,
    key: "{{level}} - {{n}} day/week",
    args: ["level", "n"],
  },
  {
    // "About 15 minutes" / "About 30 min": so it trong cau hien thi la "phút".
    regex: /^About (\d+) min(?:ute)?s?$/,
    key: "About {{n}} minutes",
    args: ["n"],
  },
  /**
   * Thông báo hệ thống ghép chuỗi động (tên bài tập, lý do từ chối...) nên
   * không khớp được từ điển theo nguyên câu. Khai báo mẫu để phần cố định
   * được dịch còn phần động (tên bài) giữ nguyên.
   */
  {
    regex: /^Exercise "(.+)" is waiting for moderation\.$/,
    key: 'Exercise "{{name}}" is waiting for moderation.',
    args: ["name"],
  },
  {
    regex: /^Your exercise submission "(.+)" has been approved!$/,
    key: 'Your exercise submission "{{name}}" has been approved!',
    args: ["name"],
  },
  {
    regex: /^Your exercise submission "(.+)" was rejected\. Reason: (.+)$/,
    key: 'Your exercise submission "{{name}}" was rejected. Reason: {{reason}}',
    args: ["name", "reason"],
  },
  /**
   * Danh sách ngăn bằng "·" (cấp độ · mục tiêu · nhóm cơ · thời lượng).
   *
   * Đặt CUỐI CÙNG vì nó rất rộng: mỗi phần được dịch đệ quy, phần nào không
   * có trong từ điển thì giữ nguyên -> không làm hỏng chuỗi đã có bản dịch.
   */
  {
    regex: /^([^·]+) · (.+)$/,
    key: "{{head}} · {{tail}}",
    args: ["head", "tail"],
  },
];

function dictionary() {
  return DICTIONARIES[currentLanguage()] || DICTIONARIES.en;
}

/**
 * @param {string} text chuỗi gốc (tiếng Anh) của dữ liệu mẫu
 * @returns {string} bản dịch theo ngôn ngữ hiện tại, hoặc chính `text` nếu
 *   không có bản dịch (ví dụ tên riêng, tên bài tập kỹ thuật).
 */
export function localizeSeed(text, depth = 0) {
  if (typeof text !== "string" || !text) return text;
  const dict = dictionary();
  if (dict[text]) return dict[text];
  // Guard chong de quy vo han khi mot mau sinh ra chinh chuoi khop no.
  if (depth >= 3) return text;
  // Huong dan nhieu buoc duoc luu chung mot chuoi, ngan bang "\n" (dau xuong dong that).
  // Dich tung buoc roi ghep lai, de khong phai khai bao tung to hop cau.
  if (text.includes("\n")) {
    return text.split("\n").map((part) => localizeSeed(part, depth + 1)).join("\n");
  }
  for (const pattern of PATTERNS) {
    const match = pattern.regex.exec(text);
    if (!match) continue;
    const template = dict[pattern.key];
    if (!template) continue;
    return template.replace(/\{\{(\w+)\}\}/g, (token, name) => {
      const index = pattern.args.indexOf(name);
      if (index < 0 || match[index + 1] == null) return token;
      // Phần được chèn vào (tên bài, nhóm cơ, cấp độ...) cũng cần dịch:
      // "Cardio & Conditioning · 3 exercises · about 15 minutes." chèn
      // "Cardio & Conditioning" và số phút, cả hai đều có bản dịch riêng.
      return localizeSeed(match[index + 1], depth + 1);
    });
  }
  return text;
}

/**
 * Dịch một chuỗi có sẵn các placeholder dạng `{{name}}`.
 * @param {string} template
 * @param {Record<string, unknown>} values
 */
export function localizeSeedTemplate(template, values) {
  if (typeof template !== "string" || !template) return template;
  const localized = localizeSeed(template);
  return localized.replace(/\{\{(\w+)\}\}/g, (match, key) =>
    values && values[key] != null ? String(values[key]) : match,
  );
}

/**
 * Duyệt đệ quy mọi thuộc tính chuỗi của một object mẫu và trả về bản đã dịch.
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function localizeSeedDeep(value) {
  if (typeof value === "string") return localizeSeed(value);
  if (Array.isArray(value)) return value.map((item) => localizeSeedDeep(item));
  if (value && typeof value === "object") {
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = localizeSeedDeep(item);
    }
    return result;
  }
  return value;
}

export default localizeSeed;
