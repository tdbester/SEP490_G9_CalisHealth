import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Gắn nhãn cột (lấy từ <thead> <th>) vào <td> của mọi bảng `.staff-card-table`
 * để CSS card-hoá trên ≤768px. Hỗ trợ cả MUI <TableContainer> lẫn <table> thuần,
 * và chạy lại khi React render lại danh sách (MutationObserver).
 */
export default function useCardTableLabels() {
  const { pathname } = useLocation();

  useEffect(() => {
    let raf = 0;

    const apply = () => {
      raf = 0;
      const tables = document.querySelectorAll(".staff-card-table");
      tables.forEach((table) => {
        const headers = Array.from(table.querySelectorAll("thead th"));
        const labels = headers.map((th) => th.textContent.trim());
        const colCount = labels.length;
        if (!colCount) return;

        table.querySelectorAll("tbody tr").forEach((row) => {
          const cells = Array.from(row.children).filter(
            (el) => el.tagName === "TD" || el.tagName === "TH",
          );
          cells.forEach((cell, index) => {
            if (cell.hasAttribute("colspan")) {
              cell.classList.add("staff-card-table-empty");
              return;
            }
            if (index === 0) {
              cell.setAttribute("data-card-head", "true");
              cell.removeAttribute("data-label");
            } else if (index === colCount - 1) {
              cell.setAttribute("data-card-actions", "true");
              cell.removeAttribute("data-label");
            } else {
              cell.removeAttribute("data-card-head");
              cell.removeAttribute("data-card-actions");
              const label = labels[index] || "";
              if (label) cell.setAttribute("data-label", label);
            }
          });
        });
      });
    };

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(apply);
    };

    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [pathname]);
}
