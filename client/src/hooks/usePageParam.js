import { useCallback, useMemo, useRef } from "react";
import { useLocation, useSearchParams } from "react-router-dom";

/**
 * Số trang của danh sách, lưu trong URL (`?page=3`).
 *
 * Vì trang nằm trong URL nên khi mở chi tiết rồi bấm "quay lại danh sách",
 * trình duyệt dựng lại đúng URL cũ và danh sách trở về đúng trang đang xem
 * thay vì nhảy về trang 1. URL cũng chia sẻ/bookmark được.
 *
 * Quy ước: giá trị trong URL là 1-based (`?page=1` là trang đầu) cho dễ đọc,
 * còn giá trị trả về là 0-based để khớp với MUI Pagination / TablePagination.
 *
 * @param {string} key tên query param
 * @returns {[number, (next: number|Function) => void]} [page0Based, setPage]
 */
export default function usePageParam(key = "page") {
  const [searchParams, setSearchParams] = useSearchParams();

  const raw = Number.parseInt(searchParams.get(key) ?? "", 10);
  const page = Number.isFinite(raw) && raw > 1 ? raw - 1 : 0;

  const setPage = useCallback(
    (next) => {
      setSearchParams(
        (current) => {
          const params = new URLSearchParams(current);
          const currentRaw = Number.parseInt(params.get(key) ?? "", 10);
          const currentPage = Number.isFinite(currentRaw) && currentRaw > 1 ? currentRaw - 1 : 0;
          const value = typeof next === "function" ? next(currentPage) : next;
          const safe = Math.max(0, Number(value) || 0);
          // Trang đầu không ghi lên URL để đường dẫn danh sách giữ nguyên gọn.
          if (safe === 0) params.delete(key);
          else params.set(key, String(safe + 1));
          return params;
        },
        // `replace`: đổi trang không tạo thêm mục lịch sử, để nút Back của
        // trình duyệt vẫn quay về màn trước chứ không lùi từng trang.
        { replace: true },
      );
    },
    [key, setSearchParams],
  );

  return [page, setPage];
}

/**
 * Như {@link usePageParam} nhưng trả về số trang **1-based**.
 *
 * <p>Các màn Member đang hiển thị "Trang 3" và gọi API với `page - 1`; giữ
 * nguyên quy ước 1-based ở đó để không phải sửa mọi chỗ dùng, nhưng vẫn lưu
 * trang trong URL. Setter nhận cả số lẫn hàm `(current) => next` giống
 * `useState` để thay thế trực tiếp `const [page, setPage] = useState(1)`.</p>
 *
 * @param {string} key tên query param
 * @returns {[number, (next: number|Function) => void]} [page1Based, setPage]
 */
export function usePageParam1(key = "page") {
  const [page, setPage] = usePageParam(key);

  const setPage1 = useCallback(
    (next) => {
      setPage((current0Based) => {
        const current = current0Based + 1;
        const target = typeof next === "function" ? next(current) : next;
        const safe = Math.max(1, Number(target) || 1);
        return safe - 1;
      });
    },
    [setPage],
  );

  return [page + 1, setPage1];
}

/**
 * Đường dẫn quay lại danh sách: chính URL hiện tại (đã kèm `?page=...` và mọi
 * bộ lọc). Dùng để truyền sang màn chi tiết qua `location.state.returnTo`.
 */
export function useReturnTo() {
  const location = useLocation();
  return useMemo(() => `${location.pathname}${location.search}`, [location.pathname, location.search]);
}

/** Đọc `returnTo` do danh sách truyền sang, rơi về đường dẫn mặc định. */
export function useBackTo(defaultPath) {
  const location = useLocation();
  return location.state?.returnTo || defaultPath;
}

/**
 * Bộ lọc của một danh sách, lưu trong URL thay vì `useState`.
 *
 * <p>Trước đây mỗi màn danh sách giữ bộ lọc trong state của component, nên khi
 * mở chi tiết rồi quay lại, danh sách mount lại và mất hết lựa chọn (chỉ còn
 * `?page=`). Đưa bộ lọc lên query string làm cho `returnTo`, nút Back của
 * trình duyệt và việc chia sẻ/bookmark đường dẫn đều giữ nguyên bộ lọc.</p>
 *
 * <p>Quy ước: giá trị {@code defaultValue} không được ghi lên URL để đường dẫn
 * giữ gọn. Dùng {@code replace: true} để đổi bộ lọc không tạo thêm lịch sử.</p>
 *
 * @param {object} defaults giá trị mặc định của từng bộ lọc
 * @returns {{filters: object, setFilter: (key: string, value: string) => void,
 *            resetFilters: () => void}}
 */
export function useListFilters(defaults = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  // `defaults` là object literal mới ở mỗi lần render; giữ bản mới nhất trong ref
  // để callback không bị đóng băng trên giá trị của lần render đầu.
  const defaultsRef = useRef(defaults);
  defaultsRef.current = defaults;

  const filters = useMemo(() => {
    const result = {};
    Object.entries(defaultsRef.current).forEach(([key, fallback]) => {
      result[key] = searchParams.get(key) ?? fallback;
    });
    return result;
  }, [searchParams]);

  /**
   * Đổi một bộ lọc và đưa trang về 1 (bộ lọc mới làm thay đổi tập kết quả).
   * Các bộ lọc khác được giữ nguyên.
   */
  const setFilter = useCallback((key, value) => {
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      const fallback = defaultsRef.current[key];
      if (value === undefined || value === null || value === "" || value === fallback) {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }
      // Đổi bộ lọc thì trang hiện tại không còn nghĩa.
      params.delete("page");
      return params;
    }, { replace: true });
  }, [setSearchParams]);

  /** Xoá toàn bộ bộ lọc về giá trị mặc định (kèm các khoá ngoài `defaults` nếu cần). */
  const resetFilters = useCallback((extraKeys = []) => {
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      Object.keys(defaultsRef.current).forEach((key) => params.delete(key));
      extraKeys.forEach((key) => params.delete(key));
      params.delete("page");
      return params;
    }, { replace: true });
  }, [setSearchParams]);

  return { filters, setFilter, resetFilters };
}
