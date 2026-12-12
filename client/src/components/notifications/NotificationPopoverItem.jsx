import { useTranslation } from "react-i18next";
import { contentText } from "../../utils/exerciseLabels";
import "./NotificationPopoverItem.css";

function formatNotificationDate(value, locale) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(locale);
}

export default function NotificationPopoverItem({ notification, onClick }) {
  // useTranslation cần thiết cả ở đây: contentText phụ thuộc ngôn ngữ hiện tại,
  // và hook này là thứ khiến item render lại khi member bấm đổi ngôn ngữ.
  const { i18n } = useTranslation();
  const locale = i18n.language === "vi" ? "vi-VN" : "en-US";
  return (
    <button
      type="button"
      role="menuitem"
      className={`notification-popover-item${notification.read ? " is-read" : ""}`}
      onClick={onClick}
    >
      <span className="notification-popover-dot" aria-hidden="true" />
      <span className="notification-popover-content">
        <strong className="notification-popover-title">{contentText(notification.title, notification.titleVi)}</strong>
        <span className="notification-popover-message">{contentText(notification.message, notification.messageVi)}</span>
        <time className="notification-popover-meta">
          {String(notification.type || "SYSTEM").toUpperCase()}
          {" · "}
          {formatNotificationDate(notification.createdAt, locale)}
        </time>
      </span>
    </button>
  );
}
