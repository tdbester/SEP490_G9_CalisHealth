/**
 * URL của video demo dùng được, hoặc null.
 *
 * <p>Chỉ hai dạng URL là video demo thật của hệ thống:</p>
 * <ul>
 *   <li>file do server phục vụ: {@code /media/exercise-demos/<file>.mp4|mov|webm}</li>
 *   <li>file trên Cloudinary: {@code https://res.cloudinary.com/.../video/upload/.../exercise-demos/<file>.mp4|mov|webm}</li>
 * </ul>
 *
 * <p>Một URL khác (ảnh, link ngoài, dữ liệu cũ) không được đưa vào thẻ {@code <video>}: nó chỉ
 * hiện khung "video không còn" thay vì báo đúng là bài chưa có video demo. Trước đây mỗi màn hình
 * tự kiểm tra một kiểu, nên cùng một bài có thể hiện video ở màn này mà không ở màn khác.</p>
 *
 * @param {string|null|undefined} value URL video lưu trong exercise
 * @returns {string|null} URL tuyệt đối, hoặc null khi không phải video demo
 */
export function getUploadedDemoVideoUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const apiUrl = new URL(import.meta.env.VITE_API_URL || "/api", window.location.origin);
    // Video do backend phục vụ nằm ở origin web (nginx /media -> server),
    // không phải origin API. Dùng apiUrl.origin ở đây sẽ trả sai domain khi
    // deploy (VITE_API_URL=/api hoăc API nằm domain riêng).
    const mediaOrigin = import.meta.env.VITE_MEDIA_ORIGIN || window.location.origin;
    const videoUrl = new URL(value.trim(), mediaOrigin);
    const isLocalUpload =
      videoUrl.origin === apiUrl.origin &&
      /^\/media\/exercise-demos\/[^/]+\.(mp4|mov|webm)$/i.test(videoUrl.pathname);
    const isCloudinaryUpload =
      videoUrl.origin === "https://res.cloudinary.com" &&
      /\/video\/upload\/.*\/exercise-demos\/[^/]+\.(mp4|mov|webm)$/i.test(videoUrl.pathname);
    if (!isLocalUpload && !isCloudinaryUpload) {
      return null;
    }
    return videoUrl.href;
  } catch {
    return null;
  }
}

export default getUploadedDemoVideoUrl;
