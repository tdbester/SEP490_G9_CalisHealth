import { contentText } from "../../utils/exerciseLabels";
import "./NotificationPopoverItem.css";

function formatNotificationDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-US");
}

export default function NotificationPopoverItem({ notification, onClick }) {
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
          {formatNotificationDate(notification.createdAt)}
        </time>
      </span>
    </button>
  );
}
