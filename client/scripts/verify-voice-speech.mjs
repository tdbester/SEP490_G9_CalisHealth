/**
 * Kiem thu lop phat giong noi cua "voice coach".
 *
 * Chay: node scripts/verify-voice-speech.mjs
 *
 * Kiem tra:
 *   1) Ngon nguat phat am bam theo nguon ngug cua he thong (vi <-> en).
 *   2) Chon dung giong noi khi trinh duyet co nhieu giong (tieng Viet / tieng Anh).
 *   3) Khong co giong dung van phat am duoc (khong lam hong trai nghiem).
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

/** Tao sandbox voi danh sach giong noi gia lap. */
function makeSandbox(voices = []) {
  const spoken = [];
  const sandbox = {
    console,
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
        this.lang = "";
        this.rate = 1;
        this.pitch = 1;
        this.voice = null;
      }
    },
    window: {
      speechSynthesis: {
        getVoices: () => voices,
        cancel: () => {},
        speak: (utterance) => spoken.push(utterance),
      },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(
    source
      .replace(/export default speakText;/, "")
      .replace(/export function /g, "function ")
      .concat("\nglobalThis.__api = { currentSpeechLang, pickVoice, speakText, stopSpeaking };"),
    sandbox,
  );
  return { api: sandbox.__api, spoken };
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
  const { api, spoken } = makeSandbox([]);
  api.speakText("Nice rep.", { lang: api.currentSpeechLang("en") });
  check("khong co giong -> van phat am", spoken.length, 1);
  check("ngon nguat la en-US", spoken[0].lang, "en-US");
  check("khong gan giong khi khong tim thay", spoken[0].voice, null);
}

{
  const { api } = makeSandbox([]);
  check("chuoi rong -> khong phat am", api.speakText("", {}), false);
  check("null -> khong phat am", api.speakText(null, {}), false);
}

console.log(
  "\n==================================================\n" +
    "Ket qua: " + passes + " pass, " + failures + " fail\n" +
    (failures === 0 ? "OK" : "FAILED"),
);
process.exit(failures === 0 ? 0 : 1);
