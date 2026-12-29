import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import useCameraStream from "../../hooks/useCameraStream";
import Modal from "../Modal";
import "./ExerciseModals.css";

const CHECKLIST_KEYS = [
  "member.cameraCheck.checklist1",
  "member.cameraCheck.checklist2",
  "member.cameraCheck.checklist3",
];

const CameraIcon = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <circle cx="12" cy="12.5" r="3.5" />
  </svg>
);

const CAMERA_MESSAGE_KEYS = {
  loading: "member.cameraCheck.msgLoading",
  denied: "member.cameraCheck.msgDenied",
  unsupported: "member.cameraCheck.msgUnsupported",
  "not-found": "member.cameraCheck.msgNotFound",
  busy: "member.cameraCheck.msgBusy",
  error: "member.cameraCheck.msgError",
};

/**
 * Popup căn khung camera trước khi tập.
 * `bodyDetected` sẽ do MediaPipe Pose cung cấp; hiện chưa nối nên mặc định false.
 */
export default function CameraCheckModal({
  bodyDetected = false,
  initialFacingMode = "user",
  initialDeviceId = null,
  onReady,
  onUpload,
  onClose,
}) {
  const { t } = useTranslation();
  const videoRef = useRef(null);
  const [facingMode, setFacingMode] = useState(initialFacingMode);
  const [deviceId, setDeviceId] = useState(initialDeviceId);
  const { stream, status, errorKind, devices, retry } = useCameraStream({ facingMode, deviceId });

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream || null;
    if (stream) {
      // autoPlay trong JSX đôi khi bị iOS Safari bỏ qua; gọi play() sau khi gắn stream.
      video.play?.().catch(() => {});
    }
  }, [stream]);

  const switchFacing = () => {
    setDeviceId(null);
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const cameraOk = status === "on";
  const canSwitch = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
  const cameraMessage = cameraOk
    ? ""
    : t(CAMERA_MESSAGE_KEYS[errorKind] || CAMERA_MESSAGE_KEYS.error);

  return (
    <Modal title={t("member.cameraCheck.title")} titleIcon={CameraIcon} onClose={onClose} width={600}>
      <div className="exm-camera">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={facingMode === "environment" ? "" : "is-mirrored"}
          hidden={!cameraOk}
        />
        {!cameraOk && (
          <p className="exm-camera-msg" role={status === "loading" ? "status" : "alert"}>
            {cameraMessage}
          </p>
        )}

        <div className="exm-frame" aria-hidden="true">
          <svg className="exm-silhouette" viewBox="0 0 96 243">
            <circle cx="48" cy="15" r="13.5" />
            <path d="M24 42h48l10 70-14 4-6-40-4 80 8 82H52l-4-70-4 70H30l8-82-4-80-6 40-14-4z" />
          </svg>
          <div className="exm-distance">
            <span className="exm-distance-dot" />
            <span className="exm-distance-line" />
            <span className="exm-distance-label">{t("member.cameraCheck.distanceLabel")}</span>
            <span className="exm-distance-line" />
            <span className="exm-distance-dot" />
          </div>
        </div>

        {/* Thanh điều khiển nằm TRÊN khung camera: chọn camera bên trái, lật trước/sau bên phải. */}
        <div className="exm-camera-toolbar">
          {devices.filter((d) => d.deviceId).length > 1 && (
            <label className="exm-camera-select">
              <select
                value={deviceId || ""}
                onChange={(e) => setDeviceId(e.target.value || null)}
                aria-label={t("member.cameraCheck.chooseCamera")}
              >
                <option value="">{t("member.cameraCheck.autoCamera")}</option>
                {devices.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId}>
                    {d.label || `${t("member.cameraCheck.camera")} ${idx + 1}`}
                  </option>
                ))}
              </select>
            </label>
          )}
          {canSwitch && (
            <button type="button" className="exm-camera-ctrl" onClick={switchFacing}>
              {t("member.cameraCheck.switchCamera")}
            </button>
          )}
        </div>

        <div className="exm-camera-controls">
          {!cameraOk && status !== "loading" && (
            <button type="button" className="exm-camera-ctrl" onClick={retry}>
              {t("member.cameraCheck.retryCamera")}
            </button>
          )}
        </div>

        <span className="exm-badge exm-badge--info">{t("member.cameraCheck.distanceHint")}</span>
        <span
          className={`exm-badge exm-badge--bottom ${bodyDetected ? "exm-badge--ok" : "exm-badge--warn"}`}
          role="status"
        >
          <span className="exm-badge-dot" aria-hidden="true" />
          {bodyDetected ? t("member.cameraCheck.fullBodyDetected") : t("member.cameraCheck.fullBodyNotDetected")}
        </span>
      </div>

      <ul className="exm-checklist">
        {CHECKLIST_KEYS.map((key) => (
          <li key={key}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            {t(key)}
          </li>
        ))}
      </ul>

      <button type="button" className="mdl-primary" onClick={() => onReady({ facingMode, deviceId })}>
        {t("member.cameraCheck.readyStartCounting")}
      </button>

      <p className="exm-alt">
        {t("member.cameraCheck.or")}{" "}
        <button type="button" className="exm-link" onClick={onUpload}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 19V5M6 11l6-6 6 6" />
          </svg>
          {t("member.cameraCheck.uploadFromDevice")}
        </button>
      </p>
    </Modal>
  );
}
