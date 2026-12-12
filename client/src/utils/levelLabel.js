/**
 * Nhãn trình độ dùng chung.
 *
 * Level do Content Manager cấu hình động trong Level & Benchmark Criteria nên không thể giả
 * định chỉ có Beginner / Intermediate / Advanced / Expert. Key trong dictionary
 * (`member.catalog.<level>`) chỉ tồn tại cho các level mặc định; level mới sẽ hiển thị đúng
 * tên do Content Manager đặt.
 */
import i18n from "../i18n";
import { currentLanguage } from "../i18n";

const LEVEL_KEYS = {
  BEGINNER: "member.catalog.beginner",
  INTERMEDIATE: "member.catalog.intermediate",
  ADVANCED: "member.catalog.advanced",
  EXPERT: "member.catalog.expert",
};

/**
 * Bản dịch tên level do server trả về (V118), khoá theo tên gốc viết thường.
 *
 * <p>Level là cấu hình động nên client không thể có sẵn từ điển cho tên do Content
 * Manager tự đặt. `useLevelNames` nạp bản dịch từ API vào đây; `getLevelLabel` tra
 * map này trước khi rơi về từ điển tĩnh.</p>
 */
const serverLevelNames = new Map();

/**
 * Cập nhật bản dịch tên level từ API.
 *
 * @param {{name: string, nameVi?: string}[]} levels danh sách level (đã hoặc chưa sắp xếp)
 */
export function setServerLevelNames(levels) {
  serverLevelNames.clear();
  (levels || []).forEach((level) => {
    const name = level?.name || level?.level;
    const nameVi = level?.nameVi || level?.levelVi;
    if (name && nameVi) serverLevelNames.set(String(name).trim().toLowerCase(), nameVi);
  });
}

/**
 * @param {string} level
 * @returns {string} nhãn đã dịch; nếu không có bản dịch thì trả về chuỗi gốc.
 */
export function getLevelLabel(level) {
  const raw = String(level ?? "").trim();
  if (!raw) return "";
  // Bản dịch do server cung cấp (level động, CM tự đặt tên) được ưu tiên —
  // nhưng chỉ khi người dùng đang chọn tiếng Việt, vì map luôn chứa bản tiếng Việt.
  if (currentLanguage() === "vi") {
    const fromServer = serverLevelNames.get(raw.toLowerCase());
    if (fromServer) return fromServer;
  }
  const key = LEVEL_KEYS[raw.toUpperCase()];
  if (!key) return raw;
  return i18n.t(key, { defaultValue: raw });
}

export default getLevelLabel;
