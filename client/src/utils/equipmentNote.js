/**
 * Nhãn dụng cụ cho member — dùng chung ở mọi màn hiển thị bài tập.
 *
 * <p>Nguồn chuẩn của mã dụng cụ là `server/.../dtos/EquipmentCodes.java`; danh
 * sách mã ở `utils/equipment.js` khớp với nó. Nhãn hiển thị lấy từ bản dịch
 * `member.survey.questions.AVAILABLE_EQUIPMENT.options.*` — cùng bản dịch với
 * ô checkbox ở hồ sơ, nên mọi nơi gọi tên dụng cụ giống nhau.</p>
 *
 * <p>Các component dùng namespace i18n khác nhau (`member` hay mặc định
 * `translation`) nên hàm này tự tra cả hai dạng key: `member.survey...` và
 * `survey...`. Nhờ vậy không phụ thuộc component gọi `useTranslation()` với
 * namespace nào.</p>
 */
import { EQUIPMENT_FALLBACK_LABELS, normaliseEquipment } from "./equipment";

/** Key i18n của nhãn dụng cụ theo mã chuẩn. */
const LABEL_KEY = "survey.questions.AVAILABLE_EQUIPMENT.options";

/**
 * Mã dụng cụ "không cần dụng cụ".
 *
 * <p>Nhãn đầy đủ trong khảo sát là "Chỉ trọng lượng cơ thể (không dụng cụ)" —
 * hợp với câu hỏi "Dụng cụ bạn đang sẵn có?". Nhưng ở chú thích cạnh tên bài
 * tập thì chỗ đó quá dài và dễ làm tràn dòng, nên dùng nhãn riêng ngắn gọn.</p>
 */
const NO_EQUIPMENT = "BODYWEIGHT_ONLY";

/**
 * Nhãn hiển thị của một mã dụng cụ.
 *
 * @param {string} code - mã dụng cụ (có thể là text cũ tự do)
 * @param {Function} t - hàm `t` của react-i18next
 * @returns {string} nhãn đã dịch, hoặc mã gốc nếu không có bản dịch
 */
export function equipmentLabel(code, t) {
  if (!code) return "";
  const normalised = normaliseEquipment(code);
  if (!t) return EQUIPMENT_FALLBACK_LABELS[normalised] || normalised;
  // "Không dụng cụ" — nhãn ngắn dùng cho chú thích cạnh tên bài tập.
  if (normalised === NO_EQUIPMENT) {
    const short =
      t("member.plan.equipmentNone", { defaultValue: "" }) ||
      t("plan.equipmentNone", { defaultValue: "" });
    if (short) return short;
  }
  // Thử cả hai dạng key vì component có thể dùng namespace "member" hoặc mặc định.
  const translated =
    t(`${LABEL_KEY}.${normalised}`, { defaultValue: "" }) ||
    t(`member.${LABEL_KEY}.${normalised}`, { defaultValue: "" });
  return translated || EQUIPMENT_FALLBACK_LABELS[normalised] || normalised;
}

/**
 * Mô tả ngắn về dụng cụ của một bài tập, dùng làm chú thích.
 *
 * <p>Ví dụ: "Dụng cụ: Xà kéo" hoặc "Dụng cụ: Không dụng cụ".</p>
 *
 * @param {string} code - mã dụng cụ của bài tập
 * @param {Function} t - hàm `t` của react-i18next
 * @returns {string} chuỗi chú thích, rỗng khi bài không có dụng cụ
 */
export function equipmentNote(code, t) {
  if (!code) return "";
  const normalised = normaliseEquipment(code);
  // "Không cần dụng cụ" — bỏ tiền tố "Dụng cụ:" vì câu này đã nói hết ý,
  // giữ chú thích thật ngắn để không tràn dòng trong cây tiến trình.
  if (normalised === NO_EQUIPMENT) {
    return (
      t("member.plan.equipmentNoteNone", { defaultValue: "" }) ||
      t("plan.equipmentNoteNone", { defaultValue: "" }) ||
      equipmentLabel(normalised, t)
    );
  }
  const label = equipmentLabel(normalised, t);
  if (!label) return "";
  return t("member.plan.equipmentNote", { equipment: label });
}

/**
 * Bài tập này có cần dụng cụ riêng không (khác "chỉ trọng lượng cơ thể")?
 *
 * @param {string} code - mã dụng cụ của bài tập
 */
export function needsEquipment(code) {
  if (!code) return false;
  return normaliseEquipment(code) !== NO_EQUIPMENT;
}
