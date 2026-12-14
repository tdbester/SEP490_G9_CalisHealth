/**
 * Chuyển một setter % thành handler `onUploadProgress` của axios.
 *
 * <p>axios bắn event `{ loaded, total }` trong lúc gửi request; `total` có thể
 * là `undefined` khi trình duyệt/server không báo dung lượng, khi đó không cập
 * nhật để thanh tiến độ không nhảy về 0 giữa chừng.</p>
 *
 * @param {(value: number|null) => void} setProgress
 * @returns {(event: {loaded: number, total?: number}) => void}
 */
export function toUploadProgressHandler(setProgress) {
  return (event) => {
    if (!event?.total) return;
    setProgress(Math.round((event.loaded / event.total) * 100));
  };
}
