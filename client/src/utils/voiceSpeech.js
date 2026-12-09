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
 * Nếu trình duyệt KHÔNG có giọng đúng ngôn ngữ thì app TỰ ĐỘNG dùng audio do
 * SERVER sinh (Gemini TTS) -> member không cần cài giọng vào máy.
 *
 * BA ĐIỂM ĐÃ SỬA (GĐ1)
 * --------------------
 * 1) **Giọng được CACHE** + lắng nghe sự kiện `voiceschanged`.
 *    Trình duyệt nạp danh sách giọng BẤT ĐỒNG BỘ (thường vài trăm ms sau khi
 *    mở trang). Trước đây gọi `getVoices()` mỗi lần đọc -> lúc đầu danh sách
 *    còn rỗng -> chọn nhầm giọng mặc định (tiếng Anh) cho cả tiếng Việt.
 * 2) **Hàng đợi đọc TỰ QUẢN LÝ** thay vì cắt câu: `synth.cancel()` trước mỗi
 *    câu khiến câu đang đọc bị cụt (ví dụ "Hiệp 1 hoàn thành" bị ngắt sau
 *    "Hiệp 1"). Nay giữ tối đa `MAX_QUEUED_UTTERANCES` câu -> câu dài không bị
 *    cụt VÀ hàng đợi không dồn vô hạn (dồn vô hạn -> đọc lặp trên màn kết quả).
 * 3) **Đổi ngôn ngữ giữa buổi tập** -> câu đang đọc bị dừng và đọc lại bằng
 *    ngôn ngữ mới (không đọc nửa tiếng Việt nửa tiếng Anh).
 *
 * DỪNG GIỌNG KHI RỜI MÀN (chống đọc lặp trên màn kết quả)
 * -------------------------------------------------------
 * Ba lớp bảo vệ:
 * 1) `stopSpeaking()` tăng `speechEpoch` -> mọi lời đọc ĐANG BAY (audio do
 *    server sinh, phải chờ mạng) bị bỏ khi trả về.
 * 2) Hàng đợi tự quản lý bị xoá sạch + `synth.cancel()` cắt câu đang đọc.
 * 3) `remoteVoiceSpeech` tăng `requestSeq` -> lời gọi tải audio cũ bị bỏ.
 *
 * Các màn gọi `stopSpeaking()` khi unmount: `PoseTrackingPage`,
 * `RestCountdownPage`; `ExerciseResultPage` gọi khi vào màn để chắc chắn im.
 */

/**
 * Import LẦN ĐẦU của lớp phát âm server.
 *
 * <p>Import tĩnh tạo vòng phụ thuộc: `remoteVoiceSpeech` -> `api/client` ->
 * `utils/maintenanceNotifications`. Vì `voiceSpeech` được import ở nhiều nơi
 * nên ta import lười (dynamic import) chỉ khi thật sự cần fallback.
 */
let remoteVoiceModule = null;
/** Đã hỏi server "có sinh giọng nói được không" chưa. */
let serverVoiceChecked = false;
/** Kết quả kiểm tra: server có sinh giọng nói được không. */
let serverVoiceSupported = false;

/**
 * Dừng audio đang phát từ server.
 *
 * <p>Gọi qua module đã nạp để tránh phụ thuộc import tĩnh (module này dùng
 * `api/client` -> vòng phụ thuộc với các trang đang import voiceSpeech).
 */
function stopServerAudio() {
  if (remoteVoiceModule?.stopServerAudio) {
    remoteVoiceModule.stopServerAudio();
  }
  // Vô hiệu hoá lời gọi tải audio ĐANG BAY -> câu đang chờ server sẽ được
  // bỏ khi trả về, không phát lên màn kết quả.
  if (remoteVoiceModule?.invalidateRemoteAudio) {
    remoteVoiceModule.invalidateRemoteAudio();
  }
}
/**
 * Nạp module phát âm server (lazy import).
 *
 * @returns {Promise<object|null>} module, hoặc null nếu không nạp được
 */
async function loadRemoteVoice() {
  if (remoteVoiceModule) return remoteVoiceModule;
  try {
    remoteVoiceModule = await import("./remoteVoiceSpeech.js");
    return remoteVoiceModule;
  } catch {
    return null;
  }
}

/** Ngôn ngữ ứng dụng -> mã ngôn ngữ phát âm (BCP-47). */
const SPEECH_LANG_BY_APP_LANG = {
  vi: "vi-VN",
  en: "en-US",
};

/**
 * Khoảng lặng tối thiểu (ms) giữa hai lần đọc CÙNG một câu.
 *
 * Tracker bắn ra cùng một phản hồi nhiều frame liên tiếp -> nếu không chặn
 * thì voice coach đọc lại đúng câu đó liên tục, rất khó chịu.
 */
const SAME_TEXT_COOLDOWN_MS = 2500;

/**
 * Số câu TỐI ĐA được phép chờ trong hàng đợi đọc của trình duyệt.
 *
 * <p>Web Speech API đọc theo HÀNG ĐỢI: mỗi lần tracker đổi phản hồi (A -> B
 * -> A -> B...) là thêm một câu vào hàng đợi. Nếu không giới hạn, hàng đợi dồn
 * lên vô hạn -> sau khi member rời màn tập, trình duyệt vẫn đọc nốt (và đọc
 * lặp) hàng đợi cũ trên màn kết quả. Đây là nguyên nhân chính của hiện tượng
 * "sang màn hình kết quả rồi voice coach vẫn lặp đi lặp lại".
 *
 * <p>Giới hạn 2 câu: đủ để câu ngắn xếp sau câu đang đọc mà không bị cụt, và
 * vẫn cắt được hàng đợi bị dồn.
 */
const MAX_QUEUED_UTTERANCES = 2;

/**
 * Hàng đợi đọc TỰ QUẢN LÝ (thay cho hàng đợi sẵn có của Web Speech API).
 *
 * <p>Vì sao không dùng hàng đợi của trình duyệt?
 * - Trình duyệt không cho xoá từng câu giữa chừng (chỉ `cancel()` xoá hết).
 * - Số câu đang chờ (`synth.pending`) không đáng tin ở một số trình duyệt ->
 *   không kiểm soát được độ dài hàng đợi -> dồn vô hạn -> đọc lặp.
 *
 * <p>Giờ ta tự giữ tối đa `MAX_QUEUED_UTTERANCES` câu; câu mới đến khi hàng đợi
 * đầy -> huỷ hàng đợi cũ (nhưng KHÔNG cắt câu đang đọc) -> luôn đọc câu mới
 * nhất. Kết quả: voice coach luôn theo kịp phản hồi mới nhất, không đọc lặp.
 *
 * @type {Array<{text: string, lang: string, rate: number, pitch: number}>}
 */
let speechQueue = [];

/**
 * Câu đang được đọc (đã gửi cho trình duyệt).
 *
 * <p>Cần biết để biết khi nào được phép đọc câu tiếp theo trong hàng đợi.
 */
let activeUtterance = null;

/**
 * "Epoch" của lớp phát âm — tăng mỗi lần dừng giọng.
 *
 * <p>Dùng để huỷ các lời đọc ĐANG BAY (đặc biệt là audio do server sinh, vì
 * phải chờ mạng) khi member đã chuyển sang màn khác. Nếu không, câu đã gọi
 * xong vẫn phát lên khi truy cập trả về -> phát âm trên màn kết quả.
 */
let speechEpoch = 0;

/** Câu vừa đọc — dùng để chặn đọc lặp. */
let lastSpokenText = "";
/** Thời điểm đọc câu vừa rồi. */
let lastSpokenAt = 0;
/**
 * Ngôn ngữ phát âm của câu đọc gần nhất.
 *
 * Dùng để phát hiện member đổi VI/EN giữa buổi tập -> huỷ hàng đợi đọc
 * của ngôn ngữ cũ, tránh đọc nửa tiếng Việt nửa tiếng Anh.
 */
let lastSpeechLang = "";

/**
 * Danh sách giọng đã cache.
 *
 * @type {SpeechSynthesisVoice[]}
 */
let cachedVoices = [];
/** Đã gắn listener `voiceschanged` hay chưa. */
let voicesListenerBound = false;

/**
 * Đọc danh sách giọng từ trình duyệt (luôn cập nhật cache).
 * @returns {SpeechSynthesisVoice[]}
 */
function readVoices() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  try {
    const voices = window.speechSynthesis.getVoices?.() || [];
    cachedVoices = Array.isArray(voices) ? voices : [];
  } catch {
    cachedVoices = [];
  }
  return cachedVoices;
}

/**
 * Bảo đảm cache giọng luôn được cập nhật khi trình duyệt nạp xong giọng.
 *
 * Gọi một lần khi module được nạp; listener được gắn đúng một lần.
 */
function ensureVoicesListener() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (voicesListenerBound) return;
  voicesListenerBound = true;
  readVoices();
  try {
    window.speechSynthesis.addEventListener?.("voiceschanged", readVoices);
    // Safari cũ chỉ hỗ trợ `onvoiceschanged`.
    if (!window.speechSynthesis.addEventListener) {
      window.speechSynthesis.onvoiceschanged = readVoices;
    }
  } catch {
    // Trình duyệt không hỗ trợ -> vẫn đọc giọng mặc định.
  }
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  ensureVoicesListener();
}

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
  ensureVoicesListener();
  // Cache rỗng -> đọc trực tiếp (lần đầu trước khi `voiceschanged` bắn).
  const voices = cachedVoices.length ? cachedVoices : readVoices();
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
 * Danh sách giọng hiện có trong trình duyệt.
 *
 * @returns {SpeechSynthesisVoice[]}
 */
export function listVoices() {
  ensureVoicesListener();
  return cachedVoices.length ? cachedVoices : readVoices();
}

/**
 * Trình duyệt có giọng đọc đúng ngôn ngữ không?
 *
 * <p>Đây là điều kiện tiên quyết để voice coach đọc đúng ngôn ngữ. Nếu máy
 * không cài giọng tiếng Việt (VD: Windows mới cài có en-US) thì Web Speech API
 * vẫn "đọc" được chữ tiếng Việt, nhưng phát âm bằng giọng tiếng Anh -> nghe
 * rất khó chịu và sai nghĩa. Vì vậy app cần phát hiện và CẢNH BÁO member thay
 * vì để member tưởng app bị lỗi.
 *
 * @param {string} lang mã ngôn ngữ phát âm, ví dụ "vi-VN"
 * @returns {boolean} true nếu có ít nhất một giọng khớp ngôn ngữ
 */
export function hasVoiceForLang(lang) {
  const target = String(lang || "").toLowerCase().replace(/_/g, "-");
  if (!target) return false;
  const prefix = target.split("-")[0];
  return listVoices().some((voice) =>
    String(voice?.lang || "").toLowerCase().replace(/_/g, "-").startsWith(prefix),
  );
}

/**
 * Quyết định nguồn phát âm của voice coach cho một ngôn ngữ.
 *
 * <p>Đây là quyết định của app về "có cần cài giọng vào máy không?":
 * <ul>
 *   <li>`native` — máy có sẵn giọng đúng ngôn ngữ -> dùng giọng của hệ điều
 *       hành, không cần làm gì.</li>
 *   <li>`server` — máy KHÔNG có giọng nhưng server sinh được audio -> app tự
 *       dùng audio do server tạo (tiếng Việt đúng chuẩn) -> member KHÔNG
 *       CẦN cài gì cả.</li>
 *   <li>`browser` — không có giọng, server cũng không sinh được -> app dùng
 *       giọng mặc định của trình duyệt (phát âm sai) -> cần cài giọng.</li>
 * </ul>
 *
 * @param {boolean} nativeAvailable máy có giọng đúng ngôn ngữ không
 * @param {boolean|null} serverAvailable server sinh được audio không (null =
 *   chưa biết)
 * @returns {"native"|"server"|"browser"} nguồn phát âm sẽ dùng
 */
export function resolveVoiceSource(nativeAvailable, serverAvailable) {
  if (nativeAvailable) return "native";
  if (serverAvailable === true) return "server";
  return "browser";
}

/**
 * Kiểm tra giọng đọc cho ngôn ngữ ứng dụng đang chọn.
 *
 * @param {string} [appLang] mã ngôn ngữ ứng dụng ("vi" / "en")
 * @returns {{lang: string, supported: boolean, voiceName: string|null}}
 */
export function voiceSupport(appLang) {
  const lang = currentSpeechLang(appLang);
  const voice = pickVoice(lang);
  return {
    lang,
    supported: Boolean(voice),
    voiceName: voice?.name || null,
  };
}

/**
 * Phát một câu bằng giọng nói của trình duyệt.
 *
 * Câu được ĐẨY VÀO HÀNG ĐỢI (không cắt câu đang đọc) để câu dài không bị
 * cụt giữa chừng. Cùng một câu trong khoảng `SAME_TEXT_COOLDOWN_MS` sẽ bị bỏ
 * qua để voice coach không đọc lặp.
 *
 * @param {string} text nội dung cần đọc (đã đúng ngôn ngữ hiển thị)
 * @param {object} [options]
 * @param {string} [options.lang] mã ngôn ngữ phát âm (mặc định theo i18n)
 * @param {number} [options.rate] tốc độ đọc (mặc định 1.05)
 * @param {number} [options.pitch] cao độ (mặc định 1)
 * @returns {boolean} true nếu đã yêu cầu phát âm
 */
export function speakText(text, options = {}) {
  if (!text) return false;
  const content = String(text).trim();
  if (!content) return false;

  // Chặn đọc lặp cùng câu trong thời gian ngắn.
  const now = Date.now();
  if (
    lastSpokenText === content &&
    now - lastSpokenAt < SAME_TEXT_COOLDOWN_MS
  ) {
    return false;
  }

  const lang = options.lang || currentSpeechLang();

  // ĐỔI NGÔN NGỮ giữa buổi tập -> huỷ hàng đợi đọc của ngôn ngữ cũ,
  // nếu không câu đang đọc (tiếng Việt) sẽ nối tiếp bằng câu tiếng Anh
  // (hoặc ngược lại) — nghe rất khó chịu.
  if (lastSpeechLang && lastSpeechLang !== lang) {
    stopSpeaking();
  }

  lastSpokenText = content;
  lastSpokenAt = now;
  lastSpeechLang = lang;
  // Lời đọc này thuộc epoch hiện tại -> nếu member chuyển màn (dừng giọng)
  // trước khi lời đọc server trả về, lời đọc này bị bỏ qua.
  const epoch = speechEpoch;

  // Máy KHÔNG có giọng đúng ngôn ngữ -> đọc bằng giọng sai (tiếng Anh đọc
  // chữ tiếng Việt). Trong trường hợp đó dùng audio do server sinh sẵn.
  const voice = pickVoice(lang);
  if (!voice) {
    // Ưu tiên audio từ server (tiếng Việt đúng chuẩn).
    speakViaServerFallback(content, lang, epoch);
    return false;
  }

  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    // Trình duyệt không hỗ trợ Web Speech API -> thử fallback server.
    speakViaServerFallback(content, lang, epoch);
    return false;
  }

  const synth = window.speechSynthesis;
  try {
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.lang = lang;
    utterance.rate = options.rate ?? 1.05;
    utterance.pitch = options.pitch ?? 1;
    utterance.voice = voice;

    // Đẩy vào hàng đợi đọc TỰ QUẢN LÝ -> giới hạn độ dài hàng đợi ->
    // voice coach luôn theo kịp phản hồi mới nhất, không đọc lặp (kể cả sau
    // khi member đã chuyển sang màn kết quả).
    enqueueSpeech({
      text: content,
      lang,
      rate: options.rate ?? 1.05,
      pitch: options.pitch ?? 1,
      voice,
      epoch,
    });
    return true;
  } catch {
    // Trình duyệt chặn speech (VD: chưa có tương tác người dùng) -> bỏ qua.
    speakViaServerFallback(content, lang, epoch);
    return false;
  }
}

/**
 * Đẩy câu vào hàng đợi đọc tự quản lý và đọc câu tiếp theo nếu trống.
 *
 * @param {object} item
 * @param {string} item.text nội dung câu
 * @param {string} item.lang mã ngôn ngữ phát âm
 * @param {number} item.rate tốc độ đọc
 * @param {number} item.pitch cao độ
 * @param {SpeechSynthesisVoice} item.voice giọng đã chọn
 * @param {number} item.epoch epoch lúc câu này được yêu cầu
 */
function enqueueSpeech(item) {
  // Hàng đợi đầy -> bỏ các câu CŨ (giữ câu đang đọc) -> luôn theo kịp câu
  // mới nhất, không dồn hàng đợi vô hạn.
  while (speechQueue.length >= MAX_QUEUED_UTTERANCES) {
    speechQueue.shift();
  }
  speechQueue.push(item);
  pumpSpeechQueue();
}

/**
 * Đọc câu tiếp theo trong hàng đợi nếu chưa có câu nào đang đọc.
 */
function pumpSpeechQueue() {
  if (activeUtterance) return;
  const item = speechQueue.shift();
  if (!item) return;

  // Câu này thuộc epoch cũ (đã bị dừng giọng) -> bỏ qua.
  if (item.epoch !== speechEpoch) {
    pumpSpeechQueue();
    return;
  }

  const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
  if (!synth) return;

  try {
    const utterance = new SpeechSynthesisUtterance(item.text);
    utterance.lang = item.lang;
    utterance.rate = item.rate;
    utterance.pitch = item.pitch;
    // `voice` null -> trình duyệt tự chọn giọng mặc định.
    if (item.voice) utterance.voice = item.voice;
    // Khi câu đọc xong -> đọc tiếp câu tiếp theo trong hàng đợi (nếu còn).
    utterance.onend = () => {
      if (activeUtterance === utterance) activeUtterance = null;
      pumpSpeechQueue();
    };
    utterance.onerror = () => {
      if (activeUtterance === utterance) activeUtterance = null;
      pumpSpeechQueue();
    };
    activeUtterance = utterance;
    synth.speak(utterance);
  } catch {
    // Trình duyệt chặn speech -> thử fallback server.
    activeUtterance = null;
    speakViaServerFallback(item.text, item.lang, item.epoch);
  }
}

/**
 * Đọc câu bằng audio do SERVER sinh (fallback khi máy thiếu giọng).
 *
 * <p>Chỉ hỏi server MỘT LẦN xem có sinh được audio không (endpoint
 * `/available`), rồi mới tải audio cho từng câu. Nhờ cache phía server, mỗi
 * câu chỉ được sinh đúng một lần cho toàn hệ thống.
 *
 * @param {string} content nội dung câu
 * @param {string} lang mã ngôn ngữ phát âm (vi-VN / en-US)
 * @param {number} [epoch] epoch lúc câu này được yêu cầu -> nếu epoch đã thay
 *   đổi (member đã chuyển màn / dừng giọng) thì bỏ qua, không phát.
 */
async function speakViaServerFallback(content, lang, epoch = speechEpoch) {
  const remote = await loadRemoteVoice();
  if (!remote) {
    // Không nạp được module -> dùng giọng mặc định của trình duyệt.
    speakWithDefaultVoice(content, lang, epoch);
    return false;
  }

  if (!serverVoiceChecked) {
    serverVoiceChecked = true;
    serverVoiceSupported = await remote.isServerVoiceAvailable();
  }
  // Server KHÔNG sinh được audio -> dùng giọng mặc định của trình duyệt
  // (phát âm sai chính tả nhưng vẫn CÓ âm thanh, tốt hơn là im lặng).
  if (!serverVoiceSupported) {
    speakWithDefaultVoice(content, lang, epoch);
    return false;
  }

  // Member đã chuyển màn trong lúc chờ server -> huỷ, không phát câu này.
  if (epoch !== speechEpoch) return false;

  // Mã ngôn ngữ phát âm (vi-VN) -> mã ngôn ngữ ứng dụng (vi) cho server.
  const appLang = lang.startsWith("en") ? "en" : "vi";
  await remote.speakViaServer(content, appLang);
  return true;
}

/**
 * Đọc bằng giọng MẶC ĐỊNH của trình duyệt (khi không có giọng đúng ngôn ngữ
 * VÀ server không sinh được audio).
 *
 * @param {string} content nội dung câu
 * @param {string} lang mã ngôn ngữ phát âm
 * @param {number} epoch epoch lúc câu này được yêu cầu
 */
function speakWithDefaultVoice(content, lang, epoch) {
  if (epoch !== speechEpoch) return false;
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  try {
    // `voice: null` -> trình duyệt tự chọn giọng mặc định của hệ điều hành.
    enqueueSpeech({
      text: content,
      lang,
      rate: 1.05,
      pitch: 1,
      voice: null,
      epoch,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Server có sinh được giọng nói thay thế không?
 *
 * <p>Dùng để UI hiển thị: khi máy thiếu giọng, app tự dùng audio từ server
 * nên member vẫn nghe được tiếng Việt đúng, không cần cài đặt gì.
 *
 * @returns {Promise<boolean>}
 */
export async function hasServerVoice() {
  const remote = await loadRemoteVoice();
  if (!remote) return false;
  if (!serverVoiceChecked) {
    serverVoiceChecked = true;
    serverVoiceSupported = await remote.isServerVoiceAvailable();
  }
  return serverVoiceSupported;
}

/**
 * Dừng giọng nói đang phát và xoá hàng đợi đọc.
 *
 * <p>Gọi khi rời màn tập (tracking / nghỉ) để voice coach KHÔNG đọc tiếp trên
 * màn kết quả. Tăng `speechEpoch` để huỷ các lời đọc đang bay (audio do
 * server sinh) — nếu không, câu đã gọi xong vẫn phát lên khi truy cập trả về.
 */
export function stopSpeaking() {
  // Tăng epoch TRƯỚC khi huỷ -> mọi lời đọc đang chờ sẽ bị loại.
  speechEpoch += 1;
  // Xoá hàng đợi đọc tự quản lý -> không câu nào còn chờ đọc.
  speechQueue = [];
  activeUtterance = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Không quan trọng.
    }
  }
  // Dừng luôn audio từ server (fallback khi máy thiếu giọng).
  stopServerAudio();
  lastSpokenText = "";
  lastSpokenAt = 0;
  lastSpeechLang = "";
}

/**
 * Số câu đang CHỜ đọc (hàng đợi tự quản lý).
 *
 * <p>Dùng cho kiểm thử: sau khi `stopSpeaking()` giá trị này phải bằng 0.
 *
 * @returns {number}
 */
export function pendingSpeechCount() {
  return speechQueue.length;
}

export default speakText;
