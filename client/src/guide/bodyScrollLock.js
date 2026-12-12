/**
 * Khoá cuộn nền khi lớp phủ hướng dẫn đang mở.
 *
 * Vì sao không làm gọn trong một `useEffect [active]`:
 *   - React StrictMode (môi trường dev) chạy effect hai lần, nên nếu mỗi lần
 *     chạy đều đọc `document.body.style.overflow` làm "giá trị gốc" thì lần thứ
 *     hai sẽ đọc nhầm chính giá trị "hidden" do lần thứ nhất đặt vào, và trang
 *     bị khoá cuộn vĩnh viễn sau khi tour đóng.
 *   - Nhiều lớp phủ (tour + modal) có thể cùng khoá, nên cần đếm tham chiếu.
 *
 * Giá trị gốc chỉ được ghi lại ở lần khoá đầu tiên và chỉ khôi phục khi lớp
 * khoá cuối cùng được nhả.
 */

let lockCount = 0;
/** Giá trị `overflow` gốc của body, `null` khi chưa từng khoá. */
let originalOverflow = null;

export function lockBodyScroll() {
  if (typeof document === "undefined") return;
  if (lockCount === 0) {
    originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  lockCount += 1;
}

export function unlockBodyScroll() {
  if (typeof document === "undefined") return;
  if (lockCount === 0) return;
  lockCount -= 1;
  if (lockCount === 0) {
    document.body.style.overflow = originalOverflow ?? "";
    originalOverflow = null;
  }
}

/** Dùng cho test: đưa module về trạng thái ban đầu. */
export function resetBodyScrollLock() {
  if (typeof document !== "undefined") {
    document.body.style.overflow = "";
  }
  lockCount = 0;
  originalOverflow = null;
}
