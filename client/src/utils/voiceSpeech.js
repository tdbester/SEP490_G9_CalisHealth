/**
 * Lớp phát giọng nói cho "voice coach" (huấn luyện viên giọng nói trong màn tập).
 *
 * Vì sao cần file riêng?
 * ----------------------
 * 1) Ngôn ngữ phải BÁM THEO nút chuyển ngôn ngữ của hệ thống (`i18n.language`)
 *    chứ không phải ngôn ngữ mặc định của trình duyệt. Member đổi sang
 *    tiếng Việt thì voice coach phải nói tiếng Việt (và ngược lại).
 * 2) Trình duyệt có thể đã cài sẵn nhiều giọng (voice). Ta phải CHỌN đúng giọng
 *    theo ngôn ngữ đang dùng, nếu không Web Speech API có thể đọc tiếng Việt
 *    bằng giọng tiếng Anh (phát âm sai, nghe rất khó chịu).
 *
 * Giọng tiếng Việt (`vi-VN`) trên Windows/macOS/Android thường có sẵn:
 * - Windows: "Microsoft An", "Microsoft Hoai My", "Microsoft Lan Vi"...
 * - macOS/iOS: "Linh", "Minh", "Cao", "Hieu"...
 * - Android/Chrome: "Google Tiếng Việt".
 *
 * Nếu trình duyệt KHÔNG có giọng đúng ngôn ngữ thì vẫn phát âm (dùng giọng
 * mặc định của hệ điều hành) — thiếu giọng không được làm hỏng trải nghiệm.
 */

/** Ngôn ngữ ứng dụng -> mã ngôn ngữ phát âm (BCP-47). */
const SPEECH_LANG_BY_APP_LANG = {
  vi: "vi-VN",
  en: "en-US",
};

/**
 * Ngôn ngữ phát âm đang dùng, bám theo nút chuyển ngôn ngữ của hệ thống.
 *
 * Ngôn ngữ rỗng/không nhận diện được -> lấy ngôn ngữ đang chạy của i18n
 * (ngôn ngữ mặc định của hệ thống, xem `i18n/DEFAULT_LANG`).
 *
 * @param {string} [appLang] mã ngôn ngữ ứng dụng (mặc định lấy từ i18n)
 * @returns {string} mã BCP-47, ví dụ "vi-VN" / "en-US"
 */
export function currentSpeechLang(appLang) {
  const raw = appLang == null ? "" : String(appLang);
  const app = raw.trim().toLowerCase();
  if (!app) return SPEECH_LANG_BY_APP_LANG.vi;
  if (app.startsWith("vi")) return SPEECH_LANG_BY_APP_LANG.vi;
  if (app.startsWith("en")) return SPEECH_LANG_BY_APP_LANG.en;
  return SPEECH_LANG_BY_APP_LANG.vi;
}

/**
 * Chọn giọng nói khớp ngôn ngữ.
 *
 * Ưu tiên: đúng mã ngôn ngữ > cùng ngôn ngữ (tiền tố) > giọng offline >
 * giọng mặc định của hệ thống.
 *
 * @param {string} lang mã BCP-47, ví dụ "vi-VN"
 * @returns {SpeechSynthesisVoice|null}
 */
export function pickVoice(lang) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices?.() || [];
  if (!voices.length) return null;

  const target = String(lang || "").toLowerCase().replace(/_/g, "-");
  const prefix = target.split("-")[0];
  const matches = (voice) =>
    String(voice?.lang || "").toLowerCase().replace(/_/g, "-").startsWith(prefix);

  const exact = voices.find((voice) =>
    String(voice?.lang || "").toLowerCase().replace(/_/g, "-") === target,
  );
  if (exact) return exact;

  const sameLanguage = voices.filter(matches);
  if (!sameLanguage.length) return null;
  return (
    sameLanguage.find((voice) => voice.localService) ||
    sameLanguage.find((voice) => voice.default) ||
    sameLanguage[0]
  );
}

/**
 * Phát một câu bằng giọng nói của trình duyệt.
 *
 * @param {string} text nội dung cần đọc (đã đúng ngôn ngữ hiển thị)
 * @param {object} [options]
 * @param {string} [options.lang] mã ngôn ngữ phát âm (mặc định theo i18n)
 * @param {number} [options.rate] tốc độ đọc (mặc định 1.05)
 * @param {number} [options.pitch] cao độ (mặc định 1)
 * @returns {boolean} true nếu đã yêu cầu phát âm
 */
export function speakText(text, options = {}) {
  if (!text || typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }
  const synth = window.speechSynthesis;
  try {
    synth.cancel();
    const lang = options.lang || currentSpeechLang();
    const utterance = new SpeechSynthesisUtterance(String(text));
    utterance.lang = lang;
    utterance.rate = options.rate ?? 1.05;
    utterance.pitch = options.pitch ?? 1;
    const voice = pickVoice(lang);
    if (voice) utterance.voice = voice;
    synth.speak(utterance);
    return true;
  } catch {
    // Trình duyệt chặn speech (VD: chưa có tương tác người dùng) -> bỏ qua.
    return false;
  }
}

/**
 * Dừng giọng nói đang phát.
 */
export function stopSpeaking() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Không quan trọng.
  }
}

export default speakText;
