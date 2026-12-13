import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import BrandLogo from "../BrandLogo";
import LanguageSwitcher from "../LanguageSwitcher";
import useGuide from "../../guide/useGuide";
import { resetGuideProgress } from "../../guide/GuideProvider";
import { tourForRoute } from "../../guide/guideRegistry";
import "./SessionTopbar.css";

/**
 * Topbar dùng chung cho các màn trong luồng tập fullscreen
 * (Real-time AI Pose Tracking và Rest between sets).
 *
 * Gồm nút Back (quay lại màn trước) + logo CalisHealth — đồng bộ với
 * layout chính của app thay vì topbar riêng kiểu browser.
 *
 * `showBack={false}` ẩn nút back — dùng cho màn kết quả (Figma 549:1175).
 * `brandHref` là đích khi bấm logo (mặc định: dashboard của member).
 * `onBrand` ghi đè hành vi mặc định — dùng ở màn tracking để lưu kết quả
 * buổi tập trước khi rời đi.
 *
 * `showLanguageSwitcher` (mặc định true) gắn nút đổi VI/EN vào góc phải
 * — nhờ đó member có thể đổi ngôn ngữ NGAY TRONG lúc tập (màn tracking,
 * màn nghỉ, màn kết quả, màn sửa tư thế) mà không phải thoát ra ngoài.
 */
export default function SessionTopbar({
  onBack,
  right = null,
  showBack = true,
  brandHref = "/",
  onBrand = null,
  showLanguageSwitcher = true,
  showGuideButton = true,
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { start: startGuide } = useGuide();
  // Tour của màn đang mở — khớp theo tiền tố để màn con vẫn mở được tour.
  const screenTourId = showGuideButton ? tourForRoute(pathname, { prefix: true }) : null;

  // Phát lại hướng dẫn của màn hiện tại từ bước đầu tiên.
  const handleReplayGuide = () => {
    if (!screenTourId) return;
    resetGuideProgress(screenTourId);
    startGuide(screenTourId);
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    navigate(-1);
  };

  const handleBrandClick = () => {
    if (onBrand) {
      onBrand();
      return;
    }
    // Trong phiên tập, member có thể muốn về dashboard để xem lại tổng quan.
    navigate(brandHref);
  };

  return (
    <header className="sb-topbar">
      {showBack ? (
        <button
          type="button"
          className="sb-back"
          aria-label={t("common.ui.goBack")}
          onClick={handleBack}
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M12.5 4.5L7 10l5.5 5.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      ) : null}

      <button
        type="button"
        className="sb-brand"
        aria-label={t("common.ui.goToDashboard")}
        title={t("common.ui.goToDashboard")}
        onClick={handleBrandClick}
      >
        <span className="sb-brand-icon">
          <BrandLogo width={12} height={18} />
        </span>
        <span className="sb-brand-text">
          Calis<span className="sb-brand-text-accent">Health</span>
        </span>
      </button>

      {showLanguageSwitcher || right || screenTourId ? (
        <div className="sb-topbar-right">
          {screenTourId ? (
            <button
              type="button"
              className="sb-guide"
              title={t("common.ui.replayScreenGuide")}
              aria-label={t("common.ui.replayScreenGuide")}
              onClick={handleReplayGuide}
            >
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <circle cx="10" cy="10" r="7.4" stroke="currentColor" strokeWidth="1.6" />
                <path
                  d="M8.1 7.7c.15-1 1-1.7 2.05-1.7 1.16 0 2.05.82 2.05 1.85 0 .95-.68 1.5-1.5 1.92-.62.32-.85.68-.85 1.33v.2"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <circle cx="9.9" cy="14.1" r=".95" fill="currentColor" />
              </svg>
            </button>
          ) : null}
          {showLanguageSwitcher ? (
            <LanguageSwitcher className="sb-lang-switcher" />
          ) : null}
          {right}
        </div>
      ) : null}
    </header>
  );
}
