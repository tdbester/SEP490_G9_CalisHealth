/**
 * Quản lý luồng camera cho màn căn khung & màn đếm reps thời gian thực.
 *
 * Mục tiêu: người tập luôn có đường dự phòng khi 1 trong 2 camera hỏng,
 * dùng webcam rời trên PC, hoặc môi trường không cấp quyền/HTTPS.
 *
 * Chiến lược mở stream (không dùng `exact` để tránh OverconstrainedError):
 *   1. Đúng lựa chọn hiện tại (`deviceId` nếu có, else `facingMode` ideal).
 *   2. Nếu lỗi thiết bị (`NotFoundError` / `OverconstrainedError` /
 *      `NotReadableError`): thử mở bất kỳ camera nào còn hoạt động.
 *   3. Nếu vẫn lỗi: thử lại độ phân giải thấp 640x480.
 *
 * Mọi request cũ bị huỷ bằng `cancelled` / `runIdRef`, track cũ luôn được
 * `stop()` trước khi mở track mới để không rò rỉ camera trên iOS Safari.
 */

import { useCallback, useEffect, useRef, useState } from "react";

/** Phân loại lỗi để UI đưa ra hướng dẫn khắc phục đúng nguyên nhân. */
export function classifyCameraError(err) {
  const name = err?.name || "";
  if (
    name === "NotAllowedError"
    || name === "PermissionDeniedError"
    || name === "SecurityError"
  ) return "denied";
  if (name === "SupportedError") return "unsupported";
  if (
    typeof navigator !== "undefined"
    && navigator.mediaDevices !== undefined
    && !navigator.mediaDevices?.getUserMedia
  ) return "unsupported";
  if (
    name === "NotFoundError"
    || name === "DevicesNotFoundError"
    || name === "OverconstrainedError"
  ) return "not-found";
  if (name === "NotReadableError" || name === "TrackStartError") return "busy";
  return "error";
}

/** Tạo constraint theo lựa chọn hiện tại + độ phân giải mong muốn. */
function buildConstraints({ deviceId, facingMode, lowRes = false }) {
  const video = lowRes
    ? { width: { ideal: 640 }, height: { ideal: 480 } }
    : { width: { ideal: 1280 }, height: { ideal: 720 } };

  if (deviceId) {
    video.deviceId = { exact: deviceId };
  } else if (facingMode) {
    video.facingMode = { ideal: facingMode };
  }
  return { video, audio: false };
}

/** Các lỗi cho phép tự động thử camera/độ phân giải dự phòng. */
function isFallbackError(err) {
  const name = err?.name || "";
  return (
    name === "NotFoundError"
    || name === "DevicesNotFoundError"
    || name === "OverconstrainedError"
    || name === "NotReadableError"
    || name === "TrackStartError"
  );
}

/**
 * @param {object} options
 * @param {"user"|"environment"} [options.facingMode="user"]
 * @param {string|null} [options.deviceId=null]
 * @param {boolean} [options.enabled=true]
 */
export default function useCameraStream({
  facingMode = "user",
  deviceId = null,
  enabled = true,
} = {}) {
  const [status, setStatus] = useState("loading"); // loading | on | denied | not-found | busy | unsupported | error
  const [errorKind, setErrorKind] = useState("");
  const [stream, setStream] = useState(null);
  const [activeFacing, setActiveFacing] = useState(facingMode);
  const [activeDeviceId, setActiveDeviceId] = useState(deviceId);
  const [devices, setDevices] = useState([]);
  const [retryTick, setRetryTick] = useState(0);

  const streamRef = useRef(null);
  const runIdRef = useRef(0);

  const stopCurrent = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const cams = all.filter((d) => d.kind === "videoinput");
      setDevices(cams);
      return cams;
    } catch {
      return [];
    }
  }, []);

  const retry = useCallback(() => {
    runIdRef.current += 1;
    setRetryTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      stopCurrent();
      setStatus("skipped");
      setErrorKind("");
      return undefined;
    }

    const runId = ++runIdRef.current;
    let cancelled = false;

    async function requestCamera(constraints) {
      const media = await navigator.mediaDevices.getUserMedia(constraints);
      if (cancelled || runId !== runIdRef.current) {
        media.getTracks().forEach((track) => track.stop());
        return null;
      }
      // Dừng stream cũ trước khi gắn stream mới.
      stopCurrent();
      streamRef.current = media;
      setStream(media);
      const track = media.getVideoTracks?.()[0];
      const settings = track?.getSettings?.() || {};
      const resolvedFacing = settings.facingMode || constraints.video?.facingMode?.ideal || facingMode;
      setActiveFacing(resolvedFacing === "environment" ? "environment" : "user");
      setActiveDeviceId(settings.deviceId || deviceId || null);
      setStatus("on");
      setErrorKind("");
      await refreshDevices();
      return media;
    }

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("unsupported");
        setErrorKind("unsupported");
        return;
      }
      setStatus("loading");
      setErrorKind("");
      stopCurrent();

      const attempts = [
        buildConstraints({ deviceId, facingMode }),
        // Fallback 1: bỏ deviceId/facingMode, lấy bất kỳ camera nào còn sống.
        buildConstraints({}),
        // Fallback 2: hạ độ phân giải cho webcam rời / thiết bị yếu.
        buildConstraints({ lowRes: true }),
      ];

      let lastError = null;
      for (let i = 0; i < attempts.length; i += 1) {
        try {
          const media = await requestCamera(attempts[i]);
          if (media || cancelled || runId !== runIdRef.current) return;
        } catch (err) {
          lastError = err;
          // Quyền bị chặn hoặc không hỗ trợ: thử thêm không có ý nghĩa.
          if (!isFallbackError(err)) break;
        }
      }

      if (cancelled || runId !== runIdRef.current) return;
      const kind = classifyCameraError(lastError);
      setStatus(kind);
      setErrorKind(kind);
      await refreshDevices();
    }

    start();
    return () => {
      cancelled = true;
      runIdRef.current += 1;
      stopCurrent();
    };
  }, [enabled, facingMode, deviceId, retryTick, stopCurrent, refreshDevices]);

  return {
    stream,
    status,
    errorKind: errorKind || (status === "on" ? "" : status),
    devices,
    activeFacing,
    activeDeviceId,
    retry,
  };
}
