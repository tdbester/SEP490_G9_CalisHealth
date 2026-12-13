import { useEffect, useState } from "react";
import { Box, Pagination, PaginationItem, TextField, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { CM } from "../theme-content";

/**
 * Thanh phân trang dùng chung cho các bảng danh sách.
 *
 * Bố cục giống `/admin/users`: bên trái là dòng "Hiển thị 1–10 trong 42",
 * bên phải là dãy số trang dạng nút tròn kèm Previous / Next. Trước đây mỗi
 * màn dùng một kiểu (`TablePagination`, cắt mảng thủ công, hoặc không phân
 * trang) nên số dòng mỗi trang và cách hiển thị lệch nhau.
 *
 * Phân trang ở đây là phía client vì API danh sách trả về toàn bộ dữ liệu một
 * lần; `count` là TỔNG số dòng sau khi lọc.
 *
 * @param {{
 *   page: number,            // 0-based
 *   pageSize: number,
 *   count: number,           // tổng số dòng sau khi lọc
 *   onPageChange: Function,  // (nextPage0Based) => void
 *   countLabelKey?: string,  // khoá i18n cho câu "Hiển thị ..." (mặc định common.pagination.showing)
 * }} props
 */
export default function ListPagination({
  page,
  pageSize,
  count,
  onPageChange,
  countLabelKey = "common.pagination.showing",
}) {
  const { t } = useTranslation();
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const from = safePage * pageSize + 1;
  const to = Math.min((safePage + 1) * pageSize, count);

  // Ô nhập số trang: chỉ đồng bộ lại từ `page` khi người dùng KHÔNG đang gõ,
  // nếu không mỗi lần bấm Next sẽ ghi đè lên chữ đang nhập dở.
  const [draft, setDraft] = useState(String(safePage + 1));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) setDraft(String(safePage + 1));
  }, [safePage, editing]);

  if (!count) return null;

  /**
   * Nhảy tới trang đã nhập. Giá trị ngoài khoảng được kẹp vào 1..totalPages,
   * chữ không phải số thì bỏ qua và trả ô nhập về trang hiện tại.
   */
  const goToPage = () => {
    const wanted = Number.parseInt(draft, 10);
    setEditing(false);
    if (!Number.isFinite(wanted)) {
      setDraft(String(safePage + 1));
      return;
    }
    const target = Math.min(Math.max(wanted, 1), totalPages) - 1;
    setDraft(String(target + 1));
    if (target !== safePage) onPageChange(target);
  };

  return (
    <Box
      sx={{
        mt: 2,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 2,
      }}
    >
      <Typography sx={{ fontSize: 13, color: CM.textMuted }}>
        {t(countLabelKey, {
          from,
          to,
          total: count.toLocaleString("en-US"),
          count,
        })}
      </Typography>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
        <TextField
          size="small"
          value={draft}
          onChange={(event) => {
            setEditing(true);
            // Chỉ giữ chữ số: ô này là số trang, không nhận dấu / chữ.
            setDraft(event.target.value.replace(/[^\d]/g, ""));
          }}
          onBlur={goToPage}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              goToPage();
            }
          }}
          inputProps={{
            inputMode: "numeric",
            "aria-label": t("common.pagination.goToPageAria"),
            style: { width: 44, textAlign: "center", padding: "6px 4px" },
          }}
          label={t("common.pagination.page")}
          sx={{ width: 92, "& .MuiInputBase-root": { height: 34 } }}
        />
        <Pagination
          count={totalPages}
          page={safePage + 1}
          onChange={(_, next) => onPageChange(next - 1)}
          shape="rounded"
          color="primary"
          renderItem={(item) => (
            <PaginationItem
              {...item}
              slots={{
                previous: () => <span>{t("common.pagination.previous")}</span>,
                next: () => <span>{t("common.pagination.next")}</span>,
              }}
            />
          )}
        />
      </Box>
    </Box>
  );
}
