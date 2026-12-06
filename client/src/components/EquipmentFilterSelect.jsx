import { useTranslation } from "react-i18next";
import { MenuItem, TextField } from "@mui/material";
import {
  EQUIPMENT_ALL,
  EQUIPMENT_CODES,
  EQUIPMENT_FALLBACK_LABELS,
  EQUIPMENT_LABEL_KEYS,
  EQUIPMENT_NONE,
} from "../utils/equipment";

/**
 * Bộ lọc theo dụng cụ — dùng chung cho mọi danh sách bài tập / workout
 * (Content Manager và member).
 *
 * <p>Giá trị trả về:
 * <ul>
 *   <li>{@code ALL} — không lọc;</li>
 *   <li>{@code NONE} — chỉ những cái KHÔNG cần dụng cụ nào;</li>
 *   <li>mã dụng cụ cụ thể — chỉ những cái cần dụng cụ đó.</li>
 * </ul>
 *
 * <p>Danh sách KHÔNG cần hiện cột dụng cụ — bộ lọc nằm trên thanh công cụ nên
 * bảng vẫn gọn.</p>
 */
export default function EquipmentFilterSelect({
  value,
  onChange,
  label,
  size = "small",
  minWidth = { xs: 0, sm: 165 },
  sx = {},
  InputProps = {},
}) {
  const { t } = useTranslation();
  const current = value ?? EQUIPMENT_ALL;

  const labelOf = (code) => {
    const key = EQUIPMENT_LABEL_KEYS[code];
    const translated = key ? t(key, { defaultValue: "" }) : "";
    return translated || EQUIPMENT_FALLBACK_LABELS[code] || code;
  };

  return (
    <TextField
      select
      size={size}
      value={current}
      onChange={(event) => onChange?.(event.target.value)}
      label={label ?? t("common.equipment.filterLabel")}
      InputProps={InputProps}
      SelectProps={{ SelectDisplayProps: { "aria-label": label ?? t("common.equipment.filterLabel") } }}
      sx={{ minWidth, ...sx }}
    >
      <MenuItem value={EQUIPMENT_ALL}>{t("common.equipment.all")}</MenuItem>
      <MenuItem value={EQUIPMENT_NONE}>{t("common.equipment.none")}</MenuItem>
      {EQUIPMENT_CODES.filter((code) => code !== "BODYWEIGHT_ONLY").map((code) => (
        <MenuItem key={code} value={code}>
          {labelOf(code)}
        </MenuItem>
      ))}
    </TextField>
  );
}
