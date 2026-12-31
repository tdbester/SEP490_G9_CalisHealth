import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./i18n";
// Inter (variable) gồm đủ subset latin, latin-ext và vietnamese để hiển thị đúng tiếng Việt.
// Ban them ban "italic" that: neu chi nap wght.css, trinh duyet se "faux italic"
// (tu nghieng gia lap) lam dau tieng Viet nhu "Ă", "Â", "Đ", "Ơ", "Ư" lech va mat dau.
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/inter/wght-italic.css";
import "./styles/global.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// PWA: đăng ký service worker để Chrome Android phát sinh `beforeinstallprompt`
// (nút "Cài đặt ngay" trong popup hướng dẫn) và mở app dạng standalone.
// Chỉ đăng ký ở production để dev không bị cache bundle cũ.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // SW lỗi không được làm vỡ app: popup vẫn chạy bằng hướng dẫn tay.
    });
  });
}
