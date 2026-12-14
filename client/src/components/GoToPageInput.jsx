import { useTranslation } from "react-i18next";
import useGoToPage from "../hooks/useGoToPage";

/**
 * Ô "Go to page" kiểu Tailwind cho các thanh phân trang tự vẽ ở khu Member.
 *
 * <p>Khu Admin / Content Manager dùng `ListPagination` (MUI) nên đã có ô nhập
 * riêng; component này giữ hành vi y hệt cho các màn Member để member không
 * phải bấm Next nhiều lần khi danh sách dài.</p>
 *
 * @param {{
 *   page: number,        // 1-based
 *   totalPages: number,
 *   onJump: (target: number) => void,
 * }} props
 */
export default function GoToPageInput({ page, totalPages, onJump }) {
  const { t } = useTranslation();
  const { draft, onChange, onKeyDown, onBlur, lastPage } = useGoToPage(page, totalPages, onJump);

  if (lastPage <= 1) return null;

  return (
    <label className="flex items-center gap-1.5 text-xs text-[#8a82af]">
      <span className="hidden sm:inline">{t("common.pagination.page")}</span>
      <input
        type="text"
        inputMode="numeric"
        value={draft}
        onChange={onChange}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
        aria-label={t("common.pagination.goToPageAria")}
        placeholder={String(page)}
        className="h-8 w-12 rounded-md border border-[#22184c] bg-[#130d2e] px-2 text-center text-xs text-white outline-none transition-all placeholder:text-[#5b5480] focus:border-[#6340f1]"
      />
    </label>
  );
}
