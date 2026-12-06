/**
 * Nap video demo vao the <video> de MediaPipe doc duoc (demo-based scoring).
 *
 * VAN DE GOC
 *   MediaPipe chay `delegate: "GPU"` -> dua frame video vao texture WebGL
 *   (`texImage2D`). Video den tu origin khai ma KHONG co `crossOrigin` -> canvas
 *   bi "tainted" -> WebGL nem `SecurityError` o MOI frame -> khong frame nao
 *   nhan dien duoc, panel bao "khong tim thay rep".
 *
 *   Cloudinary (`res.cloudinary.com`) va backend (`:8080` khi dev o `:5173`)
 *   deu tra `Access-Control-Allow-Origin`, nen chi can bat `crossorigin`.
 *
 * CACH DUNG
 *   1) `attachScannableVideo(video, url)` -> Promise<{ corsBlocked }>.
 *      - Thu lai `crossorigin="anonymous"` truoc khi gan `src`.
 *      - Neu video tu origin khac KHONG cho phep CORS, browser chan load ->
 *        doi thu lai khong co `crossorigin` de video van phat, va tra
 *        `corsBlocked = true` de UI hien thong bao chinh xac.
 *   2) Video cung origin (blob URL cua member, file local) -> khong can CORS.
 */

/** Loi khi video khong tai duoc trong thoi gian cho phep. */
const LOAD_TIMEOUT_MS = 20000;

/**
 * @param {HTMLVideoElement|null} video
 * @param {string} url
 * @returns {Promise<{ corsBlocked: boolean }>}
 */
export function attachScannableVideo(video, url) {
  if (!video || !url) {
    return Promise.reject(new Error("VIDEO_SOURCE_MISSING"));
  }

  const loadOnce = (useCors) =>
    new Promise((resolve, reject) => {
      const cleanup = () => {
        video.removeEventListener("loadeddata", onLoaded);
        video.removeEventListener("error", onError);
        clearTimeout(timer);
      };
      const onLoaded = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error("VIDEO_LOAD_FAILED"));
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("VIDEO_LOAD_TIMEOUT"));
      }, LOAD_TIMEOUT_MS);

      video.addEventListener("loadeddata", onLoaded, { once: true });
      video.addEventListener("error", onError, { once: true });

      if (useCors) video.setAttribute("crossorigin", "anonymous");
      else video.removeAttribute("crossorigin");
      video.src = url;
      // `load()` bat buoc tai lai: doi `crossorigin` tren cung mot src thi
      // trinh duyet van dung cache cu.
      video.load();
    });

  // Lan 1: bat crossorigin -> MediaPipe doc duoc frame.
  return loadOnce(true)
    .then(() => ({ corsBlocked: false }))
    .catch(() =>
      // Lan 2: khong co crossorigin -> video van phat duoc, nhung khong quet duoc.
      loadOnce(false).then(() => ({ corsBlocked: true })),
    );
}

/**
 * Loi do video cross-origin chua bat CORS.
 *
 * <p>WebGL nem `SecurityError` khi `texImage2D` nap texture tu video bi
 * "tainted" (khong co header CORS). Day la nguyen nhan pho bien nhat khi
 * MediaPipe khong nhan dien duoc frame nao cua video demo.</p>
 *
 * @param {unknown} err
 * @returns {boolean}
 */
export function isCrossOriginError(err) {
  const name = err?.name || "";
  const message = String(err?.message || "");
  return name === "SecurityError"
    || /cross-origin data/i.test(message)
    || /tainted/i.test(message);
}
