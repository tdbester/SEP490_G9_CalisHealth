import { useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import LocalFireDepartmentRoundedIcon from "@mui/icons-material/LocalFireDepartmentRounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import LanguageRoundedIcon from "@mui/icons-material/LanguageRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import InstallMobileRoundedIcon from "@mui/icons-material/InstallMobileRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import api from "../../api/client";
import NotificationBell from "../notifications/NotificationBell";
import { avatarUrl, profileApi } from "../../api/profile";
import BrandLogo from "../BrandLogo";
import { changeLanguage, currentLanguage, SUPPORTED_LANGUAGES } from "../../i18n";
import { notifyAuthSessionChanged } from "../../utils/authSession";
import { resetAllGuides, resetGuideProgress } from "../../guide/GuideProvider";
import { tourForRoute } from "../../guide/guideRegistry";
import useGuide from "../../guide/useGuide";
import AddToHomeScreenHint, { hasInstalledPwa } from "../AddToHomeScreenHint";
import "./Topbar.css";

function Logo() {
  return <BrandLogo width={12} height={18} />;
}

export default function Topbar({ onOpenMenu = null, menuOpen = false }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const topbarRef = useRef(null);
  // Tour của màn đang mở — nút "?" trên Topbar chỉ hiện khi màn này có hướng dẫn.
  const screenTourId = tourForRoute(pathname, { prefix: true });
  const { t } = useTranslation();
  const { start: startGuide, tourId } = useGuide();
  const [user, setUser] = useState(null);
  const [currentStreak, setCurrentStreak] = useState(null);
  const [openPanel, setOpenPanel] = useState(null);
  // Popup hướng dẫn tạo lối tắt — mở chủ đích từ mục "Tạo lối tắt" trong
  // dropdown avatar (member, mobile, chưa cài), xem lại được bất cứ lúc nào.
  const [showInstallHint, setShowInstallHint] = useState(false);
  // Ẩn mục "Tạo lối tắt" khi đã cài PWA trên thiết bị này / đang chạy standalone.
  const [pwaInstalled, setPwaInstalled] = useState(() => hasInstalledPwa());
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 768px)").matches,
  );

  useEffect(() => {
    const query = window.matchMedia("(max-width: 768px)");
    const sync = () => setIsMobileViewport(query.matches);
    sync();
    query.addEventListener?.("change", sync);
    return () => query.removeEventListener?.("change", sync);
  }, []);
  // The language is read from the storage on every render, so a change made in the account menu
  // (or in another tab) is reflected here too.
  const [language, setLanguage] = useState(() => currentLanguage());

  useEffect(() => {
    const cached = localStorage.getItem("token")
      ? localStorage.getItem("user")
      : null;
    if (!cached) return;
    try {
      setUser(JSON.parse(cached));
    } catch (error) {
      console.error("Could not read the cached member profile:", error);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    profileApi
      .get()
      .then((profile) => {
        if (cancelled) return;
        setUser((current) => ({ ...current, ...profile }));
        localStorage.setItem(
          "user",
          JSON.stringify({
            email: profile.email,
            fullName: profile.fullName,
            role: profile.role,
            avatarUrl: profile.avatarUrl || null,
          }),
        );
      })
      .catch(() => {
        // The topbar keeps the cached account when the profile refresh is unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, [user?.email]);

  useEffect(() => {
    const handleProfileUpdated = (event) => {
      setUser((current) => ({ ...current, ...event.detail }));
    };
    const handleStorageUpdated = (event) => {
      if (event.key !== "user" || !event.newValue) return;
      try {
        setUser(JSON.parse(event.newValue));
      } catch {
        // Ignore malformed cache updates and keep the current account.
      }
    };
    window.addEventListener("profile-updated", handleProfileUpdated);
    window.addEventListener("storage", handleStorageUpdated);
    return () => {
      window.removeEventListener("profile-updated", handleProfileUpdated);
      window.removeEventListener("storage", handleStorageUpdated);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setCurrentStreak(null);
      return undefined;
    }

    let cancelled = false;
    const today = new Date();
    api.get("/member/day-streak", {
      params: { year: today.getFullYear(), month: today.getMonth() + 1 },
    })
      .then(({ data }) => {
        if (!cancelled) setCurrentStreak(data?.currentStreak ?? 0);
      })
      .catch(() => {
        if (!cancelled) setCurrentStreak(null);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    const closePanel = (event) => {
      if (event.type === "keydown" && event.key === "Escape") {
        setOpenPanel(null);
      } else if (
        event.type === "pointerdown" &&
        !topbarRef.current?.contains(event.target)
      ) {
        setOpenPanel(null);
      }
    };
    document.addEventListener("pointerdown", closePanel);
    document.addEventListener("keydown", closePanel);
    return () => {
      document.removeEventListener("pointerdown", closePanel);
      document.removeEventListener("keydown", closePanel);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    notifyAuthSessionChanged();
    navigate("/login");
  };

  // Đổi ngôn ngữ tại chỗ, KHÔNG reload trang: reload sẽ làm mất tour hướng dẫn
  // đang chạy (tiến độ chỉ nằm ở sessionStorage và tour sẽ bị đóng). react-i18next
  // phát lại sự kiện languageChanged nên mọi màn đang mount tự render lại; các
  // phần đọc i18n ngoài React (utils, cấu hình ngày) nghe qua sự kiện bên dưới.
  const handleLanguage = (code) => {
    if (code === currentLanguage()) return;
    changeLanguage(code);
    setLanguage(code);
  };

  const navigateFromPanel = (path) => {
    setOpenPanel(null);
    navigate(path);
  };

  /**
   * "Xem lại hướng dẫn": xoá tiến độ của mọi tour rồi mở lại tour đầu tiên.
   * Đóng popover trước để lớp phủ hướng dẫn không bị popover che.
   */
  const handleReplayGuide = () => {
    setOpenPanel(null);
    resetAllGuides();
    navigate("/", { replace: false });
    // Đợi qua một nhịp để dashboard render xong rồi mới mở tour.
    window.setTimeout(() => startGuide("member-onboarding"), 150);
  };

  /** "Xem lại hướng dẫn của màn này": chỉ xoá tiến độ của tour hiện tại rồi mở lại ngay tại chỗ. */
  const handleReplayScreenGuide = () => {
    if (!screenTourId) return;
    setOpenPanel(null);
    resetGuideProgress(screenTourId);
    startGuide(screenTourId);
  };

  const initials =
    user?.fullName
      ?.split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "HV";

  return (
    <header className="topbar" ref={topbarRef}>
      {onOpenMenu ? (
        <button
          type="button"
          className="topbar-menu-btn"
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          aria-expanded={menuOpen}
          onClick={onOpenMenu}
        >
          {menuOpen ? <CloseRoundedIcon /> : <MenuRoundedIcon />}
        </button>
      ) : null}
      <button
        type="button"
        className="topbar-logo"
        aria-label={t("common.ui.goToDashboard")}
        onClick={() => navigateFromPanel("/")}
      >
        <div className="topbar-logo-icon">
          <Logo />
        </div>
        <span className="topbar-logo-text">Calis</span>
        <span className="gradient-text">Health</span>
      </button>

      {user && openPanel === "settings" && (
        <div className="topbar-popover topbar-settings-popover" role="menu">
          <div className="topbar-popover-heading">{t("common.ui.accountAndSettings")}</div>
          <button
            type="button"
            className="topbar-menu-item"
            role="menuitem"
            onClick={() => navigateFromPanel("/profile")}
          >
            <PersonOutlineRoundedIcon />
            <span>{t("nav.profile")}</span>
          </button>
          <label className="topbar-language">
            <span>{t("common.changeLanguage")}</span>
            <select
              value={currentLanguage()}
              onChange={(event) => handleLanguage(event.target.value)}
              aria-label={t("common.changeLanguage")}
            >
              <option value="en">English</option>
              <option value="vi">Tiếng Việt</option>
            </select>
          </label>
          {/* Hướng dẫn chỉ có nội dung cho member — vai trò khác không thấy mục này. */}
          {user?.role === "MEMBER" && (
            <>
              {/* Mobile-only: đã cài PWA/đang standalone thì ẩn. Bấm vào đóng
                  dropdown rồi mở popup hướng dẫn (xem lại nhiều lần được). */}
              {isMobileViewport && !pwaInstalled && (
                <button
                  type="button"
                  className="topbar-menu-item"
                  role="menuitem"
                  onClick={() => {
                    setOpenPanel(null);
                    setShowInstallHint(true);
                  }}
                >
                  <InstallMobileRoundedIcon />
                  <span>{t("common.ui.installHintMenuItem")}</span>
                </button>
              )}
              <button
                type="button"
                className="topbar-menu-item"
                role="menuitem"
                onClick={handleReplayGuide}
              >
                <HelpOutlineRoundedIcon />
                <span>{t("common.ui.replayGuide")}</span>
              </button>
            </>
          )}
        </div>
      )}

      <div className="topbar-spacer" />

      <div className="topbar-right">
        {user && user.role === "MEMBER" && screenTourId && (
          <button
            type="button"
            className="topbar-guide-btn"
            title={t("common.ui.replayScreenGuide")}
            aria-label={t("common.ui.replayScreenGuide")}
            onClick={handleReplayScreenGuide}
          >
            <HelpOutlineRoundedIcon />
          </button>
        )}
        {user && (
          <>
            <button
              type="button"
              className={`topbar-streak${tourId ? " is-guide-locked" : ""}`}
              data-guide="topbar-streak"
              title={t("common.ui.openStreak")}
              aria-label={t("common.ui.openStreak")}
              disabled={Boolean(tourId)}
              onClick={() => navigateFromPanel("/day-streak")}
            >
              <LocalFireDepartmentRoundedIcon className="topbar-streak-icon" />
              <span className="topbar-streak-days">
                {currentStreak == null
                  ? "-"
                  : t("common.ui.streakDays", { count: currentStreak })}
              </span>
            </button>

            <NotificationBell
              apiClient={api}
              onOpen={() => setOpenPanel(null)}
            />
          </>
        )}

        {/* Guest có account menu; chỉ guest mới cần nút chuyển ngôn ngữ ở thanh trên.
            Member đổi ngôn ngữ trong popover avatar (đã đồng bộ qua handleLanguage). */}
        {!user && (
          <div
            className="topbar-lang"
            role="group"
            aria-label={t("common.changeLanguage")}
          >
            <LanguageRoundedIcon className="topbar-lang-icon" />
            {SUPPORTED_LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                className={`topbar-lang-option${language === item.code ? " is-active" : ""}`}
                onClick={() => handleLanguage(item.code)}
                aria-pressed={language === item.code}
                aria-label={item.label}
                lang={item.code}
              >
                {item.short}
              </button>
            ))}
          </div>
        )}

        {user ? (
          <>
            <button
              type="button"
              className="topbar-avatar"
              data-guide="topbar-avatar"
              title={user.fullName || "Profile"}
              aria-label={t("common.ui.openAccountMenu")}
              aria-expanded={openPanel === "settings"}
              onClick={() => {
                setOpenPanel(openPanel === "settings" ? null : "settings");
                profileApi.get().then((profile) => {
                  setUser((current) => ({ ...current, ...profile }));
                  localStorage.setItem(
                    "user",
                    JSON.stringify({
                      email: profile.email,
                      fullName: profile.fullName,
                      role: profile.role,
                      avatarUrl: profile.avatarUrl || null,
                    }),
                  );
                }).catch(() => {});
              }}
            >
              {user.avatarUrl ? (
                <img src={avatarUrl(user.avatarUrl)} alt="" className="topbar-avatar-image" />
              ) : (
                initials
              )}
            </button>
            <button type="button" className="topbar-logout-btn" onClick={handleLogout}>
              <LogoutRoundedIcon />
              <span>{t("nav.logout")}</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            className="topbar-login-btn"
            onClick={() => navigate("/login")}
          >
            <span>{t("nav.login")}</span>
          </button>
        )}
      </div>
      <AddToHomeScreenHint
        open={showInstallHint}
        onClose={() => setShowInstallHint(false)}
        onInstalled={() => setPwaInstalled(true)}
      />
    </header>
  );
}
