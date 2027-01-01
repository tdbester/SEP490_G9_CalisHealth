/**
 * Nhãn hiển thị dùng chung cho exercise / workout ở mọi màn (content manager và member).
 *
 * <p>Ba loại dữ liệu khác nhau, không được trộn cách xử lý:</p>
 * <ul>
 *   <li><b>Mã chuẩn</b> ({@code HEALTH}, {@code REPS}, {@code PUSH}, mã dụng cụ): chỉ lưu mã
 *       trong DB, dịch ở client theo mã.</li>
 *   <li><b>Nội dung content manager viết</b> (tên bài, mô tả, các bước): lưu song song
 *       tiếng Anh và {@code *_vi}, chọn bản theo ngôn ngữ hiện tại.</li>
 *   <li><b>Tên cấu hình động</b> (level, nhóm cơ do CM đặt): chỉ có một tên, dịch được thì
 *       dịch, không thì hiện nguyên tên gốc.</li>
 * </ul>
 *
 * <p>Mọi hàm ở đây đọc ngôn ngữ HIỆN TẠI lúc render (qua {@code localizeSeed} /
 * {@code getLevelLabel} / {@code t}), nên bấm nút EN/VI là thay đổi ngay, không cần tải
 * lại trang hay gọi lại API.</p>
 */
import { localizeSeed } from "./seedText";
import { localized } from "../i18n";
import { getLevelLabel } from "./levelLabel";

/** Nhóm cơ / nhãn ngắn cách nhau bằng "·", ",", ";" hoặc "|" trong dữ liệu DB. */
const GROUP_SEPARATOR = /\s*[·,;|]\s*/;

/**
 * Tách một chuỗi nhóm cơ thành từng nhóm riêng lẻ.
 *
 * <p>Dữ liệu có thể là {@code "Core · Arms"}, {@code "Chest"}, hoặc JSON dạng mảng
 * {@code ["Chest","Arms"]} do API cũ trả về.</p>
 */
export function splitGroups(value) {
  if (value == null) return [];
  if (Array.isArray(value)) return value.flatMap(splitGroups);

  const text = String(value).trim();
  if (!text) return [];

  if (text.startsWith("[") && text.endsWith("]")) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed.flatMap(splitGroups);
    } catch {
      // JSON hỏng: coi như một nhãn cách nhau bằng dấu phân cách.
    }
  }
  return text.split(GROUP_SEPARATOR).map((part) => part.trim()).filter(Boolean);
}

/**
 * Nhãn nhóm cơ theo ngôn ngữ hiện tại, giữ nguyên dấu phân cách để CM đọc được cùng thứ tự.
 *
 * <p>Ví dụ {@code "Core · Arms"} -> {@code "Cơ lõi · Tay"} khi chọn tiếng Việt.</p>
 *
 * @param {string|string[]} value nhóm cơ thô từ DB / API
 * @param {string} [separator=" · "] dấu nối giữa các nhóm
 */
export function muscleGroupLabel(value, separator = " · ") {
  const groups = splitGroups(value);
  if (groups.length === 0) return "";
  return groups.map((group) => localizeSeed(group)).join(separator);
}

/**
 * Nhãn loại bài: HEALTH -> "Health", SKILL -> "Skill" (đã dịch).
 *
 * @param {string} type mã loại bài ({@code HEALTH} / {@code SKILL}, hoa thường đều được)
 * @param {Function} t hàm {@code t} của react-i18next
 */
export function exerciseTypeLabel(type, t) {
  const normalised = String(type ?? "").trim().toUpperCase();
  if (normalised === "SKILL") return t("contentManager.exercises.typeSkill");
  if (normalised === "HEALTH") return t("contentManager.exercises.typeHealth");
  return normalised || "—";
}

/**
 * Nhãn cách đếm: REPS -> "Reps", HOLD -> "Hold" (đã dịch).
 *
 * @param {string} category {@code REPS} / {@code HOLD}
 * @param {Function} t hàm {@code t} của react-i18next
 */
export function exerciseCategoryLabel(category, t) {
  const normalised = String(category ?? "").trim().toUpperCase();
  if (normalised === "HOLD") {
    return t("contentManager.exercises.categoryHold", { defaultValue: "Hold" });
  }
  if (normalised === "REPS") {
    return t("contentManager.exercises.categoryReps", { defaultValue: "Reps" });
  }
  return normalised || "—";
}

/**
 * Nhãn nhóm chuyển động: PUSH / PULL / LEGS / CORE.
 *
 * @param {string} group mã nhóm chuyển động
 * @param {Function} t hàm {@code t} của react-i18next
 */
export function movementGroupLabel(group, t) {
  const normalised = String(group ?? "").trim().toUpperCase();
  if (!["PUSH", "PULL", "LEGS", "CORE"].includes(normalised)) return normalised || "—";
  return t(`contentManager.exercises.movementGroup.${normalised}`, {
    defaultValue: normalised,
  });
}

/**
 * Nhãn cấp độ theo ngôn ngữ hiện tại.
 *
 * <p>Level do CM cấu hình động, nên chỉ những level mặc định mới có bản dịch;
 * level tự đặt sẽ hiện đúng tên CM nhập.</p>
 */
export function levelLabel(level) {
  return getLevelLabel(level);
}

/**
 * Chọn bản nội dung dài (tên, mô tả, các bước) theo ngôn ngữ hiện tại.
 *
 * <p>Bản tiếng Anh được đi qua {@code localizeSeed} trước để vẫn dịch được những
 * chuỗi mẫu cũ; bản {@code *_vi} do CM nhập được ưu tiên khi có.</p>
 *
 * @param {string} english nội dung gốc tiếng Anh
 * @param {string} vietnamese nội dung tiếng Việt (có thể null)
 */
export function contentText(english, vietnamese) {
  return localized(localizeSeed(english), vietnamese);
}

/**
 * Chọn nội dung một bước hướng dẫn theo ngôn ngữ hiện tại.
 *
 * <p>Khác {@link contentText} ở chỗ bản tiếng Việt là MỘT DANH SÁCH bước: nếu có
 * bản dịch thì phải lấy trọn bộ theo index của chính nó, không ghép từng bước
 * giữa hai bản. Bản EN và VI có thể tách câu khác nhau (bản VI gộp 2 câu thành
 * 1 bước), ghép theo index sẽ ra danh sách nửa Việt nửa Anh.</p>
 *
 * @param {string} english nội dung bước tiếng Anh
 * @param {string[]|null|undefined} vietnameseSteps toàn bộ bước tiếng Việt
 * @param {number} index vị trí bước
 */
export function localizedGuideStep(english, vietnameseSteps, index) {
  const steps = Array.isArray(vietnameseSteps) ? vietnameseSteps : [];
  if (steps.length === 0) return english;
  const step = typeof steps[index] === "string" ? steps[index].trim() : "";
  return step || english;
}

/**
 * Nhãn mức rủi ro của hồ sơ sinh lý (Valsalva, tiêu hoá, huyết áp).
 *
 * <p>Đây là mã chuẩn trong DB ({@code LOW}, {@code NONE}, {@code MODERATE}...), phải dịch
 * theo mã chứ không hiển thị thẳng như trước.</p>
 *
 * @param {string} risk mã rủi ro ({@code LOW}, {@code NONE}, {@code MODERATE}, {@code HIGH}...)
 * @param {Function} t hàm {@code t} của react-i18next
 */
export function riskLabel(risk, t) {
  const normalised = String(risk ?? "").trim().toUpperCase();
  if (!normalised) return "—";
  const key = `member.exerciseDetail.physiology.risk.${normalised}`;
  return t(key, { defaultValue: normalised });
}

/**
 * Nhãn chống chỉ định: mã chuẩn tra từ điển, chữ tự do (dữ liệu cũ) giữ nguyên.
 *
 * @param {string} entry một mục trong {@code contraindications}
 * @param {Function} t hàm {@code t} của react-i18next
 */
export function contraindicationLabel(entry, t) {
  const text = String(entry ?? "").trim();
  if (!text) return "";
  const code = text.toLowerCase().replace(/[\s-]+/g, "_").replace(/[(),]/g, "");
  // Member namespace first: member pages must not depend on the contentManager
  // bundle being loaded. Fall back to the CM dictionary, then raw text.
  const memberKey = `member.exerciseDetail.physiology.contraindicationsList.${code}`;
  const memberLabel = t(memberKey, { defaultValue: "" });
  if (memberLabel) return memberLabel;
  const key = `contentManager.form.physiology.contraindicationsList.${code}`;
  return t(key, { defaultValue: text });
}

export default muscleGroupLabel;
