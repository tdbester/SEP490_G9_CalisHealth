/**
 * Hạ tầng đa ngôn ngữ (English / Tiếng Việt).
 *
 * Ngôn ngữ được lưu ở localStorage và đồng bộ với server qua header
 * `Accept-Language` để các message do backend trả về cũng đúng ngôn ngữ.
 *
 * Thêm ngôn ngữ mới: thêm vào `SUPPORTED_LANGUAGES` + tạo khối tương ứng
 * trong `resources` bên dưới.
 */
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import dayjs from "dayjs";
import "dayjs/locale/vi";
import "dayjs/locale/en";
import { resources } from "./resources.js";
import { singleBraceProcessor } from "./singleBraceProcessor.js";

/** Ngôn ngữ đang được hỗ trợ. */
export const SUPPORTED_LANGUAGES = [
  { code: "vi", label: "Tiếng Việt", short: "VI" },
  { code: "en", label: "English", short: "EN" },
];

export const DEFAULT_LANG = "vi";

/**
 * Key lưu lựa chọn ngôn ngữ.
 *
 * Backend đọc cùng key này qua header `Accept-Language` để trả message
 * đúng ngôn ngữ — xem `client/src/api/client.js`.
 */
export const LANG_STORAGE_KEY = "calishealth_lang";

/** Ngôn ngữ đang dùng, luôn là một mã trong `SUPPORTED_LANGUAGES`. */
export function currentLanguage() {
  const stored = localStorage.getItem(LANG_STORAGE_KEY);
  return SUPPORTED_LANGUAGES.some((item) => item.code === stored)
    ? stored
    : DEFAULT_LANG;
}

/**
 * Chọn bản tiếng Việt khi đang ở tiếng Việt, ngược lại dùng bản tiếng Anh.
 *
 * Dùng cho nội dung dài lấy từ server (tên bài, mô tả, hướng dẫn, ghi chú sinh lý)
 * vì những câu này nằm trong DB chứ không nằm trong từ điển của client.
 *
 * Không bao giờ tự sinh bản dịch: nếu content manager chưa nhập bản tiếng Việt thì
 * trả về bản tiếng Anh, thà hiện tiếng Anh còn hơn hiện một câu máy dịch sai.
 *
 * @param {string|null|undefined} english bản gốc tiếng Anh
 * @param {string|null|undefined} vietnamese bản tiếng Việt do content manager nhập
 */
export function localized(english, vietnamese) {
  if (currentLanguage() !== "vi") return english ?? null;
  const trimmed = typeof vietnamese === "string" ? vietnamese.trim() : "";
  return trimmed ? vietnamese : english ?? null;
}

/**
 * Đổi ngôn ngữ và báo cho server biết.
 *
 * `document.documentElement.lang` giúp trình đọc màn hình đọc đúng.
 */
export function changeLanguage(code) {
  const next = SUPPORTED_LANGUAGES.some((item) => item.code === code) ? code : DEFAULT_LANG;
  localStorage.setItem(LANG_STORAGE_KEY, next);
  document.documentElement.lang = next;
  // dayjs giữ locale riêng, không tự theo i18n: không đồng bộ ở đây thì
  // "dddd, DD MMMM YYYY" luôn ra tiếng Anh dù app đang tiếng Việt.
  dayjs.locale(next);
  // Báo cho các module đọc ngôn ngữ ngoài React (utils, nhãn ngày...) cập nhật
  // dù người dùng đổi ngôn ngữ từ popover của member hoặc từ topbar staff.
  window.dispatchEvent(new CustomEvent("app-language-changed", { detail: next }));
  return i18n.changeLanguage(next);
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .use({
    type: "postProcessor",
    name: "singleBrace",
    process: singleBraceProcessor,
  })
  .init({
    resources,
    fallbackLng: DEFAULT_LANG,
    supportedLngs: SUPPORTED_LANGUAGES.map((item) => item.code),
    // Đọc ngôn ngữ đã lưu trước; nếu chưa có thì dùng `fallbackLng`.
    detection: {
      order: ["localStorage", "navigator", "htmlTag"],
      lookupLocalStorage: LANG_STORAGE_KEY,
      caches: ["localStorage"],
    },
    interpolation: {
      // React tự escape, không cần escape thêm.
      escapeValue: false,
    },
    // Chạy post-processor hỗ trợ placeholder một dấu ngoặc `{name}`.
    // Interpolation mặc định của i18next chỉ hiểu `{{name}}`, trong khi locale
    // file của dự án dùng `{name}` — xem `singleBraceProcessor.js`.
    postProcess: ["singleBrace"],
    react: {
      useSuspense: false,
    },
  });

// Lần tải đầu: đồng bộ dayjs với ngôn ngữ đã lưu (changeLanguage chỉ chạy khi
// người dùng bấm đổi ngôn ngữ).
dayjs.locale(currentLanguage());

export default i18n;
