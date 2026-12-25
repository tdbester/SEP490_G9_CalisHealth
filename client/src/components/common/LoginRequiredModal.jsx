import { useTranslation } from "react-i18next";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import ModalShell from "./ModalShell";
import "./ConfirmDialog.css";

/**
 * Hộp thoại "Cần đăng nhập để sử dụng tính năng" cho GUEST.
 * Dựng trên ModalShell/ConfirmDialog.css dùng chung để đồng nhất giao diện popup.
 */
export default function LoginRequiredModal({ open, returnTo, onClose, onLogin }) {
  const { t } = useTranslation();
  return (
    <ModalShell open={open} onClose={onClose} labelledBy="login-required-title" className="confirm-dialog">
      <span className="confirm-dialog-icon">
        <LockRoundedIcon />
      </span>
      <h2 id="login-required-title">{t("common.loginRequired.title")}</h2>
      <p className="confirm-dialog-message">{t("common.loginRequired.message")}</p>
      <div className="confirm-dialog-actions">
        <button type="button" className="confirm-dialog-cancel" onClick={onClose}>
          {t("common.loginRequired.later")}
        </button>
        <button
          type="button"
          className="confirm-dialog-confirm"
          autoFocus
          onClick={() => onLogin?.(returnTo)}
        >
          {t("common.loginRequired.login")}
        </button>
      </div>
    </ModalShell>
  );
}
