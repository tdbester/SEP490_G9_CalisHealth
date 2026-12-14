/**
 * Kiem thu luong "voice coach tieng Viet KHONG can cai dat ngoai".
 *
 * Chay: node scripts/verify-voice-no-install.mjs
 *
 * Kiem tra:
 *   1) Quyet dinh nguon phat am (native / server / browser).
 *   2) Server co endpoint sinh audio + co bao ve quyen.
 *   3) Client goi dung endpoint, dung mime type, dung tham so.
 *   4) Server co cache (khong vuot quota Gemini free tier).
 *   5) Client KHONG bao gio yeu cau cai dat gi tren may member.
 */
import { readFileSync } from "node:fs";

const clientRoot = new URL("../", import.meta.url);
const serverRoot = new URL("../server/", clientRoot);

const voiceSpeech = readFileSync(new URL("src/utils/voiceSpeech.js", clientRoot), "utf8");
const remoteVoice = readFileSync(new URL("src/utils/remoteVoiceSpeech.js", clientRoot), "utf8");
const voiceCoach = readFileSync(new URL("src/utils/voiceCoach.js", clientRoot), "utf8");
const trackingPage = readFileSync(new URL("src/pages/PoseTrackingPage.jsx", clientRoot), "utf8");
const ttsService = readFileSync(
  new URL("src/main/java/com/calishealth/service/VoiceCoachTtsService.java", serverRoot),
  "utf8",
);
const ttsController = readFileSync(
  new URL("src/main/java/com/calishealth/controllers/MemberVoiceCoachController.java", serverRoot),
  "utf8",
);
const securityConfig = readFileSync(
  new URL("src/main/java/com/calishealth/security/SecurityConfig.java", serverRoot),
  "utf8",
);
const appYml = readFileSync(
  new URL("src/main/resources/application.yml", serverRoot),
  "utf8",
);

let failures = 0;
let passes = 0;

function check(label, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    passes += 1;
    console.log("  PASS  " + label);
    return true;
  }
  failures += 1;
  console.log("  FAIL  " + label);
  console.log("        expected: " + e);
  console.log("        actual:   " + a);
  return false;
}

/** Lay ham `resolveVoiceSource` tu file va chay trong sandbox. */
function loadResolveVoiceSource() {
  const start = voiceSpeech.indexOf("export function resolveVoiceSource");
  if (start < 0) throw new Error("khong tim thay resolveVoiceSource");
  const end = voiceSpeech.indexOf("\n}", start) + 2;
  const snippet = voiceSpeech.slice(start, end).replace("export function", "function");
  const sandbox = { console };
  // eslint-disable-next-line no-new-func
  const fn = new Function(`${snippet}; return resolveVoiceSource;`)();
  return fn;
}

console.log("\n[1] Quyet dinh nguon phat am");

{
  const resolve = loadResolveVoiceSource();

  // May da co giong tieng Viet -> dung giong cua he dieu hanh.
  check("co giong native -> 'native'", resolve(true, true), "native");
  check("co giong native (server chua biet) -> 'native'", resolve(true, null), "native");

  // May KHONG co giong nhung server sinh duoc audio -> KHONG can cai gi.
  check("khong giong + server OK -> 'server'", resolve(false, true), "server");

  // Khong co giong, server chua biet -> coi nhu dung giong trinh duyet.
  check("khong giong + server chua biet -> 'browser'", resolve(false, null), "browser");

  // Khong co gi, server khong sinh duoc -> buoc phai cai giong.
  check("khong giong + server fail -> 'browser'", resolve(false, false), "browser");
}

console.log("\n[2] Server: endpoint sinh audio + bao ve quyen");

{
  check(
    "co endpoint GET /available",
    ttsController.includes('GetMapping("/available")'),
    true,
  );
  check(
    "co endpoint POST /speak",
    ttsController.includes('PostMapping(value = "/speak"'),
    true,
  );
  check(
    "endpoint nam trong /api/member/voice-coach",
    ttsController.includes('RequestMapping("/api/member/voice-coach")'),
    true,
  );
  check(
    "endpoint tra ve audio/wav",
    ttsController.includes('parseMediaType("audio/wav")'),
    true,
  );
  check(
    "endpoint co bao ve: /api/member/voice-coach/**",
    securityConfig.includes('requestMatchers("/api/member/voice-coach/**")'),
    true,
  );
  check(
    "endpoint tra ve 'available' cho client",
    ttsController.includes('"available"'),
    true,
  );
}

console.log("\n[3] Server: model TTS + cache (khong vuot quota)");

{
  check("dung Gemini TTS model", ttsService.includes("generateContent"), true);
  check("co speechConfig cho TTS", ttsService.includes("speechConfig"), true);
  check("co prebuiltVoiceConfig", ttsService.includes("prebuiltVoiceConfig"), true);
  check("co giong mac dinh 'Kore'", ttsService.includes('DEFAULT_VOICE_VI = "Kore"'), true);
  check("co giong mac dinh 'Puck'", ttsService.includes('DEFAULT_VOICE_EN = "Puck"'), true);
  check(
    "cache in-memory theo lang|voice|text",
    ttsService.includes('lang + "|" + voice + "|" + content'),
    true,
  );
  check("cache la ConcurrentHashMap", ttsService.includes("ConcurrentHashMap"), true);
  check(
    "co bao ve do dai cau (500)",
    ttsService.includes("text.length() > 500") || ttsController.includes("text.length() > 500"),
    true,
  );
  check(
    "payload TTS dung voiceConfig.prebuiltVoiceConfig.voiceName",
    ttsService.includes('"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "%s"}}'),
    true,
  );
  check(
    "payload TTS khong truyen languageCode (sai schema v1beta)",
    ttsService.includes("languageCode"),
    false,
  );
}

console.log("\n[4] Server: bat/tat qua bien moi truong");

{
  check("co khoa tts-enabled", appYml.includes("tts-enabled"), true);
  check("lay key tu GEMINI_API_KEY", appYml.includes("GEMINI_API_KEY"), true);
  check("co khoa tts-model", appYml.includes("tts-model"), true);
  check("chi bat khi co api key", ttsService.includes("enabled && !this.apiKey.isBlank()"), true);
}

console.log("\n[5] Client: goi dung endpoint + phat WAV");

{
  check(
    "client goi GET /member/voice-coach/available",
    remoteVoice.includes('api.get("/member/voice-coach/available")'),
    true,
  );
  check(
    "client goi POST /member/voice-coach/speak",
    remoteVoice.includes('api.post(\n      "/member/voice-coach/speak"') ||
      remoteVoice.includes('"/member/voice-coach/speak"'),
    true,
  );
  check("client yeu cau blob", remoteVoice.includes('responseType: "blob"'), true);
  check("client phat qua HTMLAudioElement", remoteVoice.includes("new Audio(url)"), true);
  check("client tao object URL tu blob", remoteVoice.includes("URL.createObjectURL(blob)"), true);
  check("client thu hoi object URL", remoteVoice.includes("URL.revokeObjectURL"), true);
}

console.log("\n[6] Client: tu dong chuyen sang audio server khi thieu giong");

{
  check("co ham speakViaServerFallback", voiceSpeech.includes("speakViaServerFallback"), true);
  check(
    "khong tim thay giong -> goi fallback server",
    voiceSpeech.includes("if (!voice) {\n    // Ưu tiên audio từ server")
      || voiceSpeech.includes("speakViaServerFallback(content, lang, epoch)"),
    true,
  );
  check("co kiem tra epoch truoc khi phat", voiceSpeech.includes("epoch !== speechEpoch"), true);
  check(
    "tu choi phat neu may chua co gi ong va server fail -> dung giong trinh duyet",
    voiceSpeech.includes("speakWithDefaultVoice"),
    true,
  );
  // Hook đã được đổi tên `useServerVoice` -> `useVoiceSource` (hook nay trả
  // về cả 3 nguồn: native / server / browser).
  check("co hook useVoiceSource", voiceCoach.includes("useVoiceSource"), true);
  check("khong con hook cu useServerVoice", voiceCoach.includes("useServerVoice"), false);
  // Màn tracking đã bỏ phần HIỂN THỊ TEXT của voice coach, nhưng voice coach
  // vẫn hoạt động: nút bật/tắt giọng ở topbar và logic chọn nguồn phát âm giữ nguyên.
  check(
    "logic chon nguon phat am van con trong voiceCoach",
    voiceCoach.includes("useVoiceSource"),
    true,
  );
  check(
    "tracking khong con hien thi text cua voice coach",
    trackingPage.includes("pt-card--voice"),
    false,
  );
  check(
    "tracking van con nut bat/tat giong",
    trackingPage.includes("VoiceToggleButton"),
    true,
  );
}

console.log("\n[7] Client: KHONG hien thi huong dan cai dat khi server da san sang");

{
  // Khi server san sang -> thong bao phai noi ro "khong can cai gi".
  const vi = readFileSync(new URL("src/i18n/locales/vi/member.js", clientRoot), "utf8");
  const en = readFileSync(new URL("src/i18n/locales/en/member.js", clientRoot), "utf8");
  check("VI co khoa voiceServerBody", vi.includes("voiceServerBody"), true);
  check("EN co khoa voiceServerBody", en.includes("voiceServerBody"), true);
  check("VI co khoa voiceNoSourceBody", vi.includes("voiceNoSourceBody"), true);
  check("EN co khoa voiceNoSourceBody", en.includes("voiceNoSourceBody"), true);
  check(
    "VI: thong bao server nói ro khong can cai gi",
    vi.includes("bạn không cần cài thêm gì cả"),
    true,
  );
  check(
    "EN: thong bao server noi ro khong can cai gi",
    en.includes("nothing to install at all"),
    true,
  );
}

console.log(
  "\n==================================================\n" +
    "Ket qua: " + passes + " pass, " + failures + " fail\n" +
    (failures === 0 ? "OK" : "FAILED"),
);
process.exit(failures === 0 ? 0 : 1);
