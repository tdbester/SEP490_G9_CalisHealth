/**
 * Bo loc trang thai mo khoa (Locked / Unlocked) cho danh sach bai tap & workout
 * cua member.
 *
 * <p>Trang thai khoa cua bai tap / workout khong phai thuoc tinh luu tren ban ghi
 * ma duoc suy ra tu Cay bai tap (progression rules) — server tinh va tra kem theo
 * tung dong. Client CHI dung bo loc nay de gui `lockStatus` len server; khong
 * loc o phia client de tranh sai so voi phan trang server.</p>
 *
 * <p>Gia tri gui len server: ALL | UNLOCKED | LOCKED.</p>
 */

import { useTranslation } from "react-i18next";

/** Gia tri cua bo loc — trung ten voi server (`ExerciseFilterRequestDTO.lockStatus`). */
export const LOCK_STATUS_ALL = "ALL";
export const LOCK_STATUS_UNLOCKED = "UNLOCKED";
export const LOCK_STATUS_LOCKED = "LOCKED";

/**
 * Chuẩn hoá giá trị bộ lọc trạng thái khoá (link cũ có thể chứa giá trị lạ).
 *
 * @param {string} value
 * @returns {string} ALL | UNLOCKED | LOCKED
 */
export function normaliseLockStatus(value) {
  const upper = String(value ?? "").trim().toUpperCase();
  return [LOCK_STATUS_UNLOCKED, LOCK_STATUS_LOCKED].includes(upper) ? upper : LOCK_STATUS_ALL;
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
 * @param {string} props.value - gia tri dang chon (ALL | UNLOCKED | LOCKED)
 * @param {(next: string) => void} props.onChange - callback khi doi gia tri
 * @param {boolean} [props.disabled] - khoa control (vi du: guest khong co trang thai khoa)
 * @param {string} [props.className] - class them cho wrapper
 */
export default function LockStatusFilter({ value, onChange, disabled = false, className = "" }) {
  const { t } = useTranslation();

  const options = [
    { value: LOCK_STATUS_ALL, label: t("member.catalog.lockFilter.all") },
    { value: LOCK_STATUS_UNLOCKED, label: t("member.catalog.lockFilter.unlocked") },
    { value: LOCK_STATUS_LOCKED, label: t("member.catalog.lockFilter.locked") },
  ];

  return (
    <div className={`w-48 flex-shrink-0 relative flex items-center ${className}`.trim()}>
      <select
        aria-label={t("member.catalog.lockFilter.label")}
        title={t("member.catalog.lockFilter.label")}
        disabled={disabled}
        className="w-full appearance-none rounded-xl bg-[#130d2e] border border-[#22184c] px-4 py-2.5 pr-10 text-xs md:text-sm font-medium text-white outline-none focus:border-[#6340f1] cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        value={value || LOCK_STATUS_ALL}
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
