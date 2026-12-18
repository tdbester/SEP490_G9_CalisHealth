/**
 * Bo loc theo cach tinh diem cua bai tap (REPS / HOLD) cho danh sach bai tap.
 *
 * <p>Bai tap duoc gan la dem rep hay giu giay ngay trong du lieu
 * (`exercises.category`), nen bo loc nay gui thang ma do len server thay vi
 * doan theo ten bai hay theo thu tu bai trong buoi tap.</p>
 *
 * <p>Gia tri gui len server: ALL | REPS | HOLD.</p>
 */

import { useTranslation } from "react-i18next";

/** Gia tri cua bo loc — trung ten voi server (`ExerciseFilterRequestDTO.category`). */
export const CATEGORY_FILTER_ALL = "ALL";
export const CATEGORY_FILTER_REPS = "REPS";
export const CATEGORY_FILTER_HOLD = "HOLD";

/**
 * Chuẩn hoá giá trị bộ lọc thể loại (link cũ có thể chứa giá trị lạ).
 *
 * @param {string} value
 * @returns {string} ALL | REPS | HOLD
 */
export function normaliseCategoryFilter(value) {
  const upper = String(value ?? "").trim().toUpperCase();
  return [CATEGORY_FILTER_REPS, CATEGORY_FILTER_HOLD].includes(upper) ? upper : CATEGORY_FILTER_ALL;
}

function ChevronDownIcon({ className = "h-4 w-4" }) {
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
 * @param {string} props.value - gia tri dang chon (ALL | REPS | HOLD)
 * @param {(next: string) => void} props.onChange - callback khi doi gia tri
 * @param {boolean} [props.disabled] - khoa control
 * @param {string} [props.className] - class them cho wrapper
 */
export default function CategoryFilter({ value, onChange, disabled = false, className = "" }) {
  const { t } = useTranslation();

  const options = [
    { value: CATEGORY_FILTER_ALL, label: t("member.catalog.categoryFilter.all") },
    { value: CATEGORY_FILTER_REPS, label: t("member.catalog.categoryFilter.reps") },
    { value: CATEGORY_FILTER_HOLD, label: t("member.catalog.categoryFilter.hold") },
  ];

  return (
    <div className={`w-full sm:w-44 max-w-full sm:flex-shrink-0 relative flex items-center ${className}`.trim()}>
      <select
        aria-label={t("member.catalog.categoryFilter.label")}
        title={t("member.catalog.categoryFilter.label")}
        disabled={disabled}
        className="w-full appearance-none rounded-xl bg-[#130d2e] border border-[#22184c] px-4 py-2.5 pr-10 text-xs md:text-sm font-medium text-white outline-none focus:border-[#6340f1] cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        value={value || CATEGORY_FILTER_ALL}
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
