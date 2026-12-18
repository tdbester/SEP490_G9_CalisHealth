import { NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import useGuide from "../../guide/useGuide";
import useMaintenanceLocks from "../../hooks/useMaintenanceLocks";
import "./StaffLayout.css";

/**
 * Sidebar dùng chung cho Admin và Content Manager.
 *
 * Giống Member: danh sách mục điều hướng dọc theo cạnh trái, mục đang xem
 * được tô sáng. Không có nút đổi ngôn ngữ ở đáy — việc đổi ngôn ngữ nằm
 * trong menu tài khoản trên topbar.
 */
export default function StaffSidebar({ links, open = false, onNavigate }) {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  // Khi đang hướng dẫn, sidebar bị khoá — tour không bị phá bởi điều hướng.
  const { tourId } = useGuide();
  const { isLocked } = useMaintenanceLocks();
  // Item của chức năng đang bị khoá bảo trì thì ẩn khỏi sidebar; vào thẳng URL
  // vẫn bị backend trả 503 nên không cần chặn thêm ở đây.
  const visibleLinks = links.filter((link) => !isLocked(link.featureKey));

  return (
    <aside
      className={`staff-sidebar${open ? " is-open" : ""}${tourId ? " is-guide-locked" : ""}`}
      aria-label={t("nav.home")}
    >
      <nav className="staff-nav">
        {visibleLinks.map(({ to, labelKey, label, icon: Icon, guideId }) => {
          const active =
            to === "/"
              ? pathname === "/"
              : pathname === to || pathname.startsWith(`${to}/`);
          return (
            <NavLink
              key={to}
              to={to}
              onClick={onNavigate}
              data-guide={guideId}
              className={`staff-nav-item${active ? " active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <Icon sx={{ fontSize: 18 }} />
              <span>{labelKey ? t(labelKey) : label}</span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
