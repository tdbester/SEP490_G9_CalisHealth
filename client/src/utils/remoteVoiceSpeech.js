import api from "../api/client";

/**
 * Sinh giọng nói phía SERVER cho voice coach.
 *
 * <p>Được dùng KHI máy member không có giọng đọc đúng ngôn ngữ (rất hay gặp:
 * Windows mới chỉ cài sẵn `en-US`). Khi đó Web Speech API đọc chữ tiếng Việt
 * bằng giọng tiếng Anh -> phát âm sai nghĩa.
 *
 * <p>Server đã có Gemini API key nên tự sinh audio WAV chuẩn tiếng Việt và
 * cache theo nội dung câu (bộ câu voice coach là hữu hạn) -> không vượt quota.
 *
 * <p>Không cần member cài bất cứ thứ gì: chỉ cần app kết nối được server.
 */

/** Audio đang phát (để dừng được và giải phóng blob). */
let currentAudio = null;
/** URL blob tạm — phải revoke sau khi hết dùng. */
let currentObjectUrl = null;
/**
 * Số thứ tự của lời gọi tải audio.
 *
 * <p>Mỗi lần bắt đầu tải audio mới, số này tăng. Khi tải xong, nếu số đã
 * thay đổi (đã có lời gọi mới hơn, hoặc member đã chuyển màn / dừng giọng)
 * -> BỎ QUA, không phát.
 *
 * <p>Đây là chốt chặn cuối cùng để câu đang bay (phải chờ mạng) không phát
 * lên màn kết quả sau khi member đã rời màn tập.
 */
let requestSeq = 0;

/**
 * Server có sinh được giọng nói không?
 *
 * @returns {Promise<boolean>}
 */
export async function isServerVoiceAvailable() {
  try {
    const response = await api.get("/member/voice-coach/available", { silentOnMaintenance: true });
    return Boolean(response?.data?.available);
  } catch {
    // Server lỗi / offline -> coi như không có.
    return false;
  }
}

/**
 * Tải audio WAV cho một câu từ server.
 *
 * @param {string} text câu cần đọc
 * @param {string} lang mã ngôn ngữ ứng dụng ("vi" / "en")
 * @returns {Promise<Blob|null>} blob WAV, hoặc null nếu không tải được
 */
export async function fetchServerAudio(text, lang) {
  if (!text) return null;
  try {
    const response = await api.post(
      "/member/voice-coach/speak",
      { text: String(text).slice(0, 500), lang },
      { responseType: "blob", silentOnMaintenance: true },
    );
    const blob = response?.data;
    if (!blob || typeof blob.size !== "number" || blob.size === 0) return null;
    return blob;
  } catch {
    return null;
  }
}

/**
 * Phát audio từ server (dùng HTMLAudioElement để không phụ thuộc Web Speech API).
 *
 * @param {string} text câu cần đọc
 * @param {string} lang mã ngôn ngữ ứng dụng ("vi" / "en")
 * @returns {Promise<boolean>} true nếu đã bắt đầu phát
 */
export async function speakViaServer(text, lang) {
  // Đánh dấu lời gọi này -> các lời gọi mới hơn sẽ vô hiệu hoá nó.
  const token = ++requestSeq;

  const blob = await fetchServerAudio(text, lang);
  if (!blob) return false;
  if (typeof window === "undefined" || typeof Audio === "undefined") return false;

  // Đã có lời gọi mới hơn, hoặc member đã dừng giọng / chuyển màn trong lúc
  // chờ server -> bỏ qua câu này (KHÔNG phát trên màn kết quả).
  if (token !== requestSeq) return false;

  stopServerAudio();

  const url = URL.createObjectURL(blob);
  currentObjectUrl = url;
  const audio = new Audio(url);
  currentAudio = audio;

  audio.onended = () => {
    stopServerAudio();
  };
  audio.onerror = () => {
    stopServerAudio();
  };

  try {
    await audio.play();
    return true;
  } catch {
    // Trình duyệt chặn phát tự động (chưa có tương tác) -> dọn dẹp.
    stopServerAudio();
    return false;
  }
}

/**
 * Vô hiệu hoá mọi lời gọi tải audio đang bay.
 *
 * <p>Gọi khi member chuyển màn hoặc tắt giọng -> các lời gọi đang chờ server
 * sẽ bị bỏ khi trả về, không phát lên màn sau.
 */
export function invalidateRemoteAudio() {
  requestSeq += 1;
}

/** Dừng audio đang phát và giải phóng blob. */
export function stopServerAudio() {
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // Bỏ qua — đang dọn dẹp.
    }
    currentAudio = null;
  }
  if (currentObjectUrl) {
    try {
      URL.revokeObjectURL(currentObjectUrl);
    } catch {
      // Bỏ qua.
    }
    currentObjectUrl = null;
  }
}
