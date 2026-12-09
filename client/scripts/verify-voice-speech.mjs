/**
 * Kiem thu lop phat giong noi cua "voice coach".
 *
 * Chay: node scripts/verify-voice-speech.mjs
 *
 * Kiem tra:
 *   1) Ngon nguat phat am bam theo nguon ngug cua he thong (vi <-> en).
 *   2) Chon dung giong noi khi trinh duyet co nhieu giong (tieng Viet / tieng Anh).
 *   3) Khong co giong dung van phat am duoc (khong lam hong trai nghiem).
 *   4) HAN GIOI HAN DOC LAP: hang doi doc khong duoc don len vo han.
 *   5) DUNG GIONG khi roi man -> khong con gi doc tren man ket qua.
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(
  new URL("../src/utils/voiceSpeech.js", import.meta.url),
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

/**
 * Tao sandbox voi danh sach giong noi gia lap.
 *
 * @param {Array} [voices] danh sach giong noi
 * @param {object} [options]
 * @param {boolean} [options.autoEnd] neu true, moi cau duoc doc se tu "ket thuc"
 *   ngay -> gia lap hanh vi trinh duyet.
 */
function makeSandbox(voices = [], options = {}) {
  const spoken = [];
  const cancelled = [];
  const sandbox = {
    console,
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
        this.lang = "";
        this.rate = 1;
        this.pitch = 1;
        this.voice = null;
        this.onend = null;
        this.onerror = null;
      }
    },
    window: {
      speechSynthesis: {
        getVoices: () => voices,
        cancel: () => {
          cancelled.push(true);
        },
        speak: (utterance) => {
          spoken.push(utterance);
          if (options.autoEnd) {
            // Giong doi doc ngay -> cho phep cau tiep theo trong hang doi doc.
            setTimeout(() => utterance.onend?.(), 0);
          }
        },
      },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(
    source
      .replace(/export default speakText;/, "")
      .replace(/export async function /g, "async function ")
      .replace(/export function /g, "function ")
      .concat(
        "\nglobalThis.__api = { currentSpeechLang, pickVoice, speakText, stopSpeaking,"
        + " listVoices, hasVoiceForLang, voiceSupport, pendingSpeechCount };",
      ),
    sandbox,
  );
  return { api: sandbox.__api, spoken, cancelled };
}

console.log("\n[1] Ngon nguat phat am bam theo he thong");

{
  const { api } = makeSandbox([]);
  check("ngon ngug 'vi' -> vi-VN", api.currentSpeechLang("vi"), "vi-VN");
  check("ngon ngug 'en' -> en-US", api.currentSpeechLang("en"), "en-US");
  check("ngon ngug 'vi-VN' -> vi-VN", api.currentSpeechLang("vi-VN"), "vi-VN");
  check("ngon ngug rong -> mac dinh vi-VN", api.currentSpeechLang(""), "vi-VN");
  check("ngon ngug null -> mac dinh vi-VN", api.currentSpeechLang(null), "vi-VN");
  check(
    "ngon ngug la 'VI' (hoa) -> vi-VN",
    api.currentSpeechLang("VI"),
    "vi-VN",
  );
}

console.log("\n[2] Chon dung giong noi theo ngon nguat");

{
  const voices = [
    { lang: "en-US", name: "Microsoft David", default: true, localService: true },
    { lang: "en-GB", name: "Microsoft Ryan", default: false, localService: true },
    { lang: "vi-VN", name: "Microsoft An", default: false, localService: true },
    { lang: "vi-VN", name: "Microsoft HoaiMy", default: false, localService: false },
  ];
  const { api } = makeSandbox(voices);
  check(
    "tieng Viet -> chon dung 'vi-VN'",
    api.pickVoice("vi-VN").name,
    "Microsoft An",
  );
  check(
    "tieng Anh -> chon dung 'en-US'",
    api.pickVoice("en-US").name,
    "Microsoft David",
  );
}

{
  const voices = [{ lang: "vi-VN", name: "Google Vietnamese", localService: false }];
  const { api } = makeSandbox(voices);
  check(
    "tieng Viet chi co 1 giong -> lay giong do",
    api.pickVoice("vi-VN").name,
    "Google Vietnamese",
  );
}

console.log("\n[3] Phat am");

{
  const voices = [{ lang: "vi-VN", name: "Microsoft An", localService: true }];
  const { api, spoken } = makeSandbox(voices);
  const ok = api.speakText("Lần tập tốt.", { lang: api.currentSpeechLang("vi") });
  check("speakText tra ve true", ok, true);
  check("so mot cau", spoken.length, 1);
  check("noi dung dung y", spoken[0].text, "Lần tập tốt.");
  check("ngon nguat la vi-VN", spoken[0].lang, "vi-VN");
  check("chon dung giong Viet", spoken[0].voice.name, "Microsoft An");
}

{
  // May KHONG co giong tieng Viet -> app dung audio tu server (fallback),
  // nen KHONG phat bang giong sai cua trinh duyet.
  const { api, spoken } = makeSandbox([
    { lang: "en-US", name: "Microsoft David", default: true, localService: true },
  ]);
  const ok = api.speakText("Nice rep.", { lang: api.currentSpeechLang("en") });
  check("tieng Anh co giong -> phat am", ok, true);
  check("so mot cau", spoken.length, 1);
  check("ngon nguat la en-US", spoken[0].lang, "en-US");
  check("chon dung giong Anh", spoken[0].voice.name, "Microsoft David");
}

{
  const { api } = makeSandbox([]);
  check("chuoi rong -> khong phat am", api.speakText("", {}), false);
  check("null -> khong phat am", api.speakText(null, {}), false);
}

console.log("\n[4] Phat hien giong de canh bao khi may thieu giong");

{
  // May chi co giong tieng Anh (truong hop that cua may WINDOWS MOI).
  const voices = [
    { lang: "en-US", name: "Microsoft David", default: true, localService: true },
    { lang: "ja-JP", name: "Microsoft Haruka", default: false, localService: true },
  ];
  const { api } = makeSandbox(voices);
  check("listVoices tra ve danh sach giong", api.listVoices().length, 2);
  check("khong co giong Viet -> false", api.hasVoiceForLang("vi-VN"), false);
  check("co giong tieng Anh -> true", api.hasVoiceForLang("en-US"), true);
  check("ma rut gon 'vi' cung khong co -> false", api.hasVoiceForLang("vi"), false);
}

{
  // May da cai giong tieng Viet -> khong canh bao.
  const voices = [
    { lang: "en-US", name: "Microsoft David", default: true, localService: true },
    { lang: "vi-VN", name: "Microsoft An", default: false, localService: true },
  ];
  const { api } = makeSandbox(voices);
  check("co giong tieng Viet -> true", api.hasVoiceForLang("vi-VN"), true);
}

{
  const { api } = makeSandbox([]);
  check("khong co giong nao -> false", api.hasVoiceForLang("vi-VN"), false);
  check("lang rong -> false", api.hasVoiceForLang(""), false);
}

console.log("\n[5] voiceSupport - tom tat cho UI");
{
  const voices = [
    { lang: "en-US", name: "Microsoft David", default: true, localService: true },
    { lang: "vi-VN", name: "Microsoft An", default: false, localService: true },
  ];
  const { api } = makeSandbox(voices);
  check("voiceSupport('vi') -> lang vi-VN", api.voiceSupport("vi").lang, "vi-VN");
  check("voiceSupport('vi') -> supported", api.voiceSupport("vi").supported, true);
  check("voiceSupport('vi') -> ten giong", api.voiceSupport("vi").voiceName, "Microsoft An");
  check("voiceSupport('en') -> supported", api.voiceSupport("en").supported, true);
}
{
  const { api } = makeSandbox([
    { lang: "en-US", name: "Microsoft David", default: true, localService: true },
  ]);
  check("thieu giong Viet -> supported false", api.voiceSupport("vi").supported, false);
  check("thieu giong Viet -> voiceName null", api.voiceSupport("vi").voiceName, null);
}

console.log("\n[6] Hang doi doc khong duoc don len vo han (LOI: doc lap tren man ket qua)");

{
  // Tinh huong THUC TE: giong doc cham (cau dang doc chua xong) trong khi
  // tracker doi phan hoi lien tuc (A -> B -> C -> ...).
  const voices = [{ lang: "vi-VN", name: "Microsoft An", localService: true }];
  const { api, spoken } = makeSandbox(voices);
  const lang = api.currentSpeechLang("vi");

  for (let i = 0; i < 30; i += 1) {
    api.speakText("Phan hoi so " + i, { lang });
  }

  // Chi 1 cau duoc giao cho trinh duyet, toi da 2 cau xep cho.
  check("chi 1 cau duoc doc", spoken.length, 1);
  check("hang doi doi toi da 2 cau", api.pendingSpeechCount(), 2);
}

{
  // Tinh huong giong doc NHANH: hang doi phai thoat duoc, khong dung lai.
  const voices = [{ lang: "vi-VN", name: "Microsoft An", localService: true }];
  const { api, spoken } = makeSandbox(voices, { autoEnd: true });
  const lang = api.currentSpeechLang("vi");

  for (let i = 0; i < 30; i += 1) {
    api.speakText("Phan hoi so " + i, { lang });
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
  await new Promise((resolve) => setTimeout(resolve, 20));

  check("hang doi doi con <= 2 cau", api.pendingSpeechCount() <= 2, true);
  check("het hang doi sau khi doc xong", api.pendingSpeechCount(), 0);
}

{
  // Cung mot cau lap lai -> bi chan boi cooldown (khong doc lap).
  const voices = [{ lang: "vi-VN", name: "Microsoft An", localService: true }];
  const { api, spoken } = makeSandbox(voices, { autoEnd: true });
  const lang = api.currentSpeechLang("vi");
  api.speakText("Giu nguyen", { lang });
  await new Promise((resolve) => setTimeout(resolve, 5));
  const first = spoken.length;
  api.speakText("Giu nguyen", { lang });
  await new Promise((resolve) => setTimeout(resolve, 5));
  check("cung cau -> khong doc lai", spoken.length, first);
}

console.log("\n[7] Dung giong khi roi man -> im lang tren man ket qua");

{
  const voices = [{ lang: "vi-VN", name: "Microsoft An", localService: true }];
  const { api, spoken, cancelled } = makeSandbox(voices);
  const lang = api.currentSpeechLang("vi");

  api.speakText("Dang chay", { lang });
  check("co 1 cau dang doc", spoken.length, 1);

  // Member rời màn tập -> stopSpeaking() -> hủy hàng đợi + huỷ câu đang đọc.
  api.stopSpeaking();
  check("da huy cau dang doc", cancelled.length >= 1, true);
  check("hang doi rong", api.pendingSpeechCount(), 0);

  // Câu mới đến sau khi dừng vẫn đọc được (màn mới bắt đầu).
  const before = spoken.length;
  api.speakText("Moi sang man", { lang });
  check("mau man moi van doc duoc", spoken.length, before + 1);
}

{
  // Dung giong -> cau da xep vao hang doi bi lo (khong doc len man sau).
  const voices = [{ lang: "vi-VN", name: "Microsoft An", localService: true }];
  const { api, spoken } = makeSandbox(voices);
  const lang = api.currentSpeechLang("vi");

  // Cau 1 dang doc (chua ket thuc) -> cau 2 xep hang doi.
  api.speakText("Cau dang doc", { lang });
  api.speakText("Cau xep hang doi", { lang });
  check("co 1 cau xep hang doi", api.pendingSpeechCount(), 1);

  api.stopSpeaking();
  check("sau khi dung -> hang doi rong", api.pendingSpeechCount(), 0);

  // Kết thúc câu đang đọc (giả lập trình duyệt) -> KHÔNG có câu nào đọc tiếp.
  spoken[0].onend?.();
  await new Promise((resolve) => setTimeout(resolve, 5));
  check("khong doc cau xep hang doi", spoken.length, 1);
}

console.log(
  "\n==================================================\n" +
    "Ket qua: " + passes + " pass, " + failures + " fail\n" +
    (failures === 0 ? "OK" : "FAILED"),
);
process.exit(failures === 0 ? 0 : 1);
