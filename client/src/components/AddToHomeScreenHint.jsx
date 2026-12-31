import { useEffect, useMemo, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import MoreVertRoundedIcon from "@mui/icons-material/MoreVertRounded";
import IosShareRoundedIcon from "@mui/icons-material/IosShareRounded";
import InstallMobileRoundedIcon from "@mui/icons-material/InstallMobileRounded";
import AddBoxRoundedIcon from "@mui/icons-material/AddBoxRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { lockBodyScroll, unlockBodyScroll } from "../guide/bodyScrollLock";
import "./AddToHomeScreenHint.css";

/**
 * Popup hướng dẫn tạo lối tắt ra màn hình chính cho member trên mobile.
 *
 * "Thêm vào màn hình chính" là tính năng của trình duyệt + hệ điều hành, không
 * phải của web app, nên nội dung 3 bước khác nhau theo nền tảng:
 *   - iOS (Safari và mọi browser đều dùng WebKit): nút Chia sẻ → Thêm vào màn hình chính → Thêm.
 *   - Android: menu ⋮ → Cài đặt ứng dụng / Thêm vào màn hình chính → Cài đặt.
 * Site đã có manifest + service worker (xem `public/manifest.webmanifest`,
 * `public/sw.js` và đăng ký ở `main.jsx`) nên Chrome Android có thể phát sinh
 * `beforeinstallprompt`: khi đó popup hiện nút "Cài đặt ngay" gọi
 * `deferredPrompt.prompt()`. Các browser còn lại (kể cả toàn bộ iOS dùng
 * WebKit) không có sự kiện này nên vẫn dùng hướng dẫn tay theo nền tảng.
 */

/** Key localStorage đánh dấu member đã xem (hoặc đã đóng) popup này một lần. */
export function installHintStorageKey(email) {
  return `calis.installHintSeen:${email ?? ""}`;
}

/** Đang chạy như app đã cài (lối tắt/pwa) thì không hỏi lại nữa. */
export function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  if (window.navigator?.standalone === true) return true; // iOS Safari
  return window.matchMedia(
    "(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)",
  ).matches;
}

/** Nhận diện iOS kể cả iPadOS giả desktop (MacIntel + cảm ứng). */
export function detectMobilePlatform(userAgent = "", platform = "", maxTouchPoints = 0) {
  if (/iP(hone|od|ad)/i.test(userAgent)) return "ios";
  if (platform === "MacIntel" && maxTouchPoints > 1) return "ios";
  return "android";
}

/**
 * Điều kiện hiện popup: member, màn hình mobile (khớp breakpoint 768px của
 * Topbar), chưa chạy dạng standalone và chưa từng xem/đóng trước đó.
 */
export function shouldShowInstallHint(user = null) {
  if (typeof window === "undefined" || !user || user.role !== "MEMBER") return false;
  if (!window.matchMedia("(max-width: 768px)").matches) return false;
  if (isStandaloneDisplay()) return false;
  try {
    return !window.localStorage.getItem(installHintStorageKey(user.email));
  } catch {
    return true;
  }
}

function markInstallHintSeen(email) {
  try {
    window.localStorage.setItem(installHintStorageKey(email), "1");
  } catch {
    // Lưu trữ bị chặn (private mode...) thì bỏ qua: popup có thể hiện lại lần sau.
  }
}

const STEP_KEYS = {
  ios: ["installHintStep1Ios", "installHintStep2Ios", "installHintStep3Ios"],
  android: ["installHintStep1Android", "installHintStep2Android", "installHintStep3Android"],
};

export default function AddToHomeScreenHint({ open, email = "", onClose = () => {} }) {
  const { t } = useTranslation();
  const gotItRef = useRef(null);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const emailRef = useRef(email);
  const onCloseRef = useRef(onClose);
  emailRef.current = email;
  onCloseRef.current = onClose;
  const canInstall = Boolean(deferredPrompt);

  // Bắt `beforeinstallprompt` ngay khi component mount (Topbar luôn mount
  // component này) để không lỡ sự kiện trước lúc người dùng bấm avatar.
  useEffect(() => {
    const handleBeforeInstall = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };
    const handleInstalled = () => {
      setDeferredPrompt(null);
      markInstallHintSeen(emailRef.current);
      onCloseRef.current?.();
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const platform = useMemo(() => {
    if (typeof navigator === "undefined") return "android";
    return detectMobilePlatform(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
  }, []);
  const icons =
    platform === "ios"
      ? [<IosShareRoundedIcon key="s1" />, <AddBoxRoundedIcon key="s2" />, <CheckRoundedIcon key="s3" />]
      : [<MoreVertRoundedIcon key="s1" />, <InstallMobileRoundedIcon key="s2" />, <CheckRoundedIcon key="s3" />];

  useEffect(() => {
    if (!open) return undefined;
    lockBodyScroll();
    gotItRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event) => {
      if (event.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      unlockBodyScroll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, email]);

  if (!open) return null;

  const handleClose = () => {
    markInstallHintSeen(email);
    onClose();
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    const promptEvent = deferredPrompt;
    setDeferredPrompt(null);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === "accepted") {
        markInstallHintSeen(email);
        onClose();
      }
    } catch {
      // Prompt bị browser từ chối → giữ popup với hướng dẫn tay.
      setDeferredPrompt(promptEvent);
    }
  };

  return (
    <div
      className="install-hint-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div className="install-hint-panel" role="dialog" aria-modal="true" aria-labelledby="install-hint-title">
        <button
          type="button"
          className="install-hint-close"
          aria-label={t("common.ui.installHintClose")}
          onClick={handleClose}
        >
          <CloseRoundedIcon />
        </button>

        <div className="install-hint-header">
          <span className="install-hint-badge" aria-hidden="true">
            <InstallMobileRoundedIcon />
          </span>
          <div className="install-hint-heading">
            <h2 id="install-hint-title">{t("common.ui.installHintTitle")}</h2>
            <p>{t("common.ui.installHintSubtitle")}</p>
          </div>
        </div>

        <ol className="install-hint-steps">
          {STEP_KEYS[platform].map((key, index) => (
            <li key={key}>
              <span className="install-hint-step-num" aria-hidden="true">{index + 1}</span>
              <span className="install-hint-step-icon" aria-hidden="true">{icons[index]}</span>
              <span className="install-hint-step-text">
                <Trans i18nKey={`common.ui.${key}`} components={{ strong: <strong /> }} />
              </span>
            </li>
          ))}
        </ol>

        {canInstall ? (
          <>
            <button type="button" ref={gotItRef} className="install-hint-cta" onClick={handleInstall}>
              {t("common.ui.installHintInstallNow")}
            </button>
            <button type="button" className="install-hint-later" onClick={handleClose}>
              {t("common.ui.installHintGotIt")}
            </button>
          </>
        ) : (
          <button type="button" ref={gotItRef} className="install-hint-cta" onClick={handleClose}>
            {t("common.ui.installHintGotIt")}
          </button>
        )}
      </div>
    </div>
  );
}
