/**
 * Mã dụng cụ chuẩn — khớp với `server/.../dtos/EquipmentCodes.java`.
 *
 * <p>Danh sách này là hợp đồng giữa backend, khảo sát, hồ sơ member và các
 * bộ lọc theo dụng cụ. Mã ổn định nên dữ liệu cũ vẫn đọc được sau khi
 * Content Manager đổi nhãn hiển thị.</p>
 */
export const EQUIPMENT_CODES = [
  "BODYWEIGHT_ONLY",
  "PULL_UP_BAR",
  "DIP_BARS",
  "PULLUP_BARS",
  "RINGS",
  "RESISTANCE_BAND",
  "DUMBBELLS",
  "BENCH",
];

/** Giá trị đặc biệt: chỉ những cái KHÔNG cần dụng cụ nào. */
export const EQUIPMENT_NONE = "NONE";

/** Giá trị đặc biệt: không lọc. */
export const EQUIPMENT_ALL = "ALL";

/**
 * Nhãn tiếng Anh của mã dụng cụ (fallback khi chưa có bản dịch).
 */
export const EQUIPMENT_FALLBACK_LABELS = {
  BODYWEIGHT_ONLY: "Bodyweight only (no equipment)",
  PULL_UP_BAR: "Pull-up bar",
  DIP_BARS: "Dip bars / parallel bars",
  PULLUP_BARS: "Pull-up bars",
  RINGS: "Gymnastic rings",
  RESISTANCE_BAND: "Resistance band",
  DUMBBELLS: "Dumbbells",
  BENCH: "Bench / sturdy table",
};

/**
 * Key i18n của nhãn dụng cụ.
 *
 * <p>Dùng chung với nhãn ở ô checkbox hồ sơ (`member.survey.questions
 * .AVAILABLE_EQUIPMENT.options.*`) để mọi nơi hiển thị giống nhau.</p>
 */
export const EQUIPMENT_LABEL_KEYS = Object.fromEntries(
  EQUIPMENT_CODES.map((code) => [
    code,
    `member.survey.questions.AVAILABLE_EQUIPMENT.options.${code}`,
  ]),
);

/**
 * Chuẩn hoá giá trị equipment về mã chuẩn.
 *
 * <p>Nhận cả mã chuẩn lẫn text cũ tự do ("Bodyweight", "Pull-up bar", "Wall"...)
 * để dữ liệu cũ vẫn hiển thị đúng.</p>
 *
 * @param {string} value
 * @returns {string} mã chuẩn, không bao giờ rỗng
 */
export function normaliseEquipment(value) {
  if (value === null || value === undefined) return "BODYWEIGHT_ONLY";
  const raw = String(value).trim();
  if (!raw) return "BODYWEIGHT_ONLY";
  const upper = raw.toUpperCase();
  if (EQUIPMENT_CODES.includes(upper)) return upper;

  const aliases = [
    [["BODYWEIGHT", "NONE", "NO EQUIPMENT", "WALL", "FLOOR", "PARALLETTES", "LOW BAR"], "BODYWEIGHT_ONLY"],
    [["PULL-UP BAR", "PULL UP BAR", "PULLUP BAR", "PULL-UP BARS"], "PULL_UP_BAR"],
    [["PARALLEL BARS", "DIP BARS", "DIP BAR"], "DIP_BARS"],
    [["GYMNASTIC RINGS", "RING"], "RINGS"],
    [["RESISTANCE BAND", "BANDS", "BAND"], "RESISTANCE_BAND"],
    [["DUMBBELL"], "DUMBBELLS"],
    [["BENCH", "CHAIR", "TABLE"], "BENCH"],
  ];
  for (const [keys, code] of aliases) {
    if (keys.some((key) => upper === key || upper.includes(key))) return code;
  }
  return "BODYWEIGHT_ONLY";
}

/**
 * Bài tập / workout này có cần dụng cụ nào không.
 *
 * @param {string} value mã hoặc text equipment
 */
export function requiresEquipment(value) {
  const code = normaliseEquipment(value);
  return code !== "BODYWEIGHT_ONLY";
}

/**
 * Chuẩn hoá giá trị của bộ lọc dụng cụ.
 *
 * @param {string} value
 * @returns {string} `ALL`, `NONE` hoặc một mã dụng cụ hợp lệ
 */
export function normaliseEquipmentFilter(value) {
  if (value === null || value === undefined) return EQUIPMENT_ALL;
  const upper = String(value).trim().toUpperCase();
  if (!upper || upper === EQUIPMENT_ALL) return EQUIPMENT_ALL;
  if (upper === EQUIPMENT_NONE) return EQUIPMENT_NONE;
  return EQUIPMENT_CODES.includes(upper) ? upper : EQUIPMENT_ALL;
}
