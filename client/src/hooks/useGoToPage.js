import { useEffect, useState } from "react";

/**
 * Trạng thái ô nhập "Go to page" dùng chung cho mọi thanh phân trang.
 *
 * <p>Tách khỏi phần hiển thị vì các màn dùng hai bộ UI khác nhau (MUI ở khu
 * Admin/Content Manager, Tailwind ở khu Member) nhưng hành vi phải giống hệt:
 * chỉ nhận chữ số, kẹp trong `1..totalPages`, nhấn Enter mới nhảy trang.</p>
 *
 * <p>Không commit khi blur: người dùng đang gõ dở rồi bấm sang nút "Next" sẽ
 * bị nhảy sai trang hai lần. Blur chỉ trả ô nhập về trang hiện tại.</p>
 *
 * @param {number} page số trang hiện tại (1-based)
 * @param {number} totalPages tổng số trang
 * @param {(target: number) => void} onJump gọi khi người dùng nhấn Enter
 */
export default function useGoToPage(page, totalPages, onJump) {
  const lastPage = Math.max(1, Number(totalPages) || 1);
  const safePage = Math.min(Math.max(Number(page) || 1, 1), lastPage);

  const [draft, setDraft] = useState(String(safePage));
  const [editing, setEditing] = useState(false);

  // Chỉ đồng bộ lại từ trang hiện tại khi người dùng KHÔNG đang gõ,
  // nếu không mỗi lần bấm Next sẽ ghi đè lên chữ đang nhập dở.
  useEffect(() => {
    if (!editing) setDraft(String(safePage));
  }, [safePage, editing]);

  /** Nhảy tới trang đã nhập. Chữ không phải số thì bỏ qua và trả về trang hiện tại. */
  const commit = () => {
    setEditing(false);
    const wanted = Number.parseInt(draft, 10);
    if (!Number.isFinite(wanted)) {
      setDraft(String(safePage));
      return;
    }
    const target = Math.min(Math.max(wanted, 1), lastPage);
    setDraft(String(target));
    if (target !== safePage) onJump(target);
  };

  const onChange = (event) => {
    setEditing(true);
    // Ô này là số trang: bỏ mọi ký tự không phải chữ số.
    setDraft(String(event.target.value).replace(/[^\d]/g, ""));
  };

  const onKeyDown = (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    commit();
  };

  /** Rời ô nhập mà chưa nhấn Enter -> huỷ phần đang gõ dở. */
  const onBlur = () => {
    setEditing(false);
    setDraft(String(safePage));
  };

  return { draft, onChange, onKeyDown, onBlur, commit, safePage, lastPage };
}
