/**
 * Bo loc theo dung cu cho danh sach bai tap & workout cua member.
 *
 * <p>Dung cu cua bai tap luu o cot `exercises.equipment` (ma chuan), cua workout
 * duoc SUY RA tu cac bai tap ben trong. Client chi dung bo loc nay de gui
 * `equipment` len server; khong loc o phia client de tranh sai so voi phan trang
 * server.</p>
 *
 * <p>Gia tri gui len server: ALL | NONE | <ma dung cu>.</p>
 */

import { useTranslation } from "react-i18next";
import {
  EQUIPMENT_ALL,
  EQUIPMENT_CODES,
  EQUIPMENT_FALLBACK_LABELS,
  EQUIPMENT_LABEL_KEYS,
  EQUIPMENT_NONE,
} from "../../utils/equipment";

/** Gia tri cua bo loc — trung ten voi server (`ExerciseFilterRequestDTO.equipment`). */
export const EQUIPMENT_FILTER_ALL = EQUIPMENT_ALL;
export const EQUIPMENT_FILTER_NONE = EQUIPMENT_NONE;

function ChevronDownIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

/**
 * @param {object} props
 * @param {string} props.value - gia tri dang chon (ALL | NONE | ma dung cu)
 * @param {(next: string) => void} props.onChange - callback khi doi gia tri
 * @param {boolean} [props.disabled] - khoa control
 * @param {string} [props.className] - class them cho wrapper
 */
export default function EquipmentFilter({ value, onChange, disabled = false, className = "" }) {
  const { t } = useTranslation();

  const labelOf = (code) => {
    const key = EQUIPMENT_LABEL_KEYS[code];
    const translated = key ? t(key, { defaultValue: "" }) : "";
    return translated || EQUIPMENT_FALLBACK_LABELS[code] || code;
  };

  const options = [
    { value: EQUIPMENT_ALL, label: t("common.equipment.all") },
    { value: EQUIPMENT_NONE, label: t("common.equipment.none") },
    ...EQUIPMENT_CODES.filter((code) => code !== "BODYWEIGHT_ONLY").map((code) => ({
      value: code,
      label: labelOf(code),
    })),
  ];

  return (
    <div className={`w-full sm:w-48 max-w-full sm:flex-shrink-0 relative flex items-center ${className}`.trim()}>
      <select
        aria-label={t("common.equipment.filterLabel")}
        title={t("common.equipment.filterLabel")}
        disabled={disabled}
        className="w-full appearance-none rounded-xl bg-[#130d2e] border border-[#22184c] px-4 py-2.5 pr-10 text-xs md:text-sm font-medium text-white outline-none focus:border-[#6340f1] cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        value={value || EQUIPMENT_ALL}
        onChange={(event) => onChange?.(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} className="bg-[#130d2e] text-white">
            {option.label}
          </option>
        ))}
      </select>
      <div className="absolute right-3.5 pointer-events-none flex items-center justify-center">
        <ChevronDownIcon className="w-4 h-4 text-[#8a82af]" />
      </div>
    </div>
  );
}
