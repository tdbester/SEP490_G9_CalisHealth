import { useEffect, useState } from "react";
import { getMaintenanceServiceStatuses } from "../api/library";

const REFRESH_MS = 60_000;

// Cache dùng chung giữa các lần mount: mỗi lần điều hướng lại mount một
// FeatureGuard/Sidebar mới, không nên gọi lại API liên tục.
let cachedLocks = null;
let cachedAt = 0;
let inFlight = null;

async function loadLocks(force = false) {
  const fresh = cachedLocks && Date.now() - cachedAt < REFRESH_MS;
  if (fresh && !force) return cachedLocks;
  if (inFlight) return inFlight;
  inFlight = getMaintenanceServiceStatuses()
    .then((data) => {
      cachedLocks = data && typeof data === "object" ? data : {};
      cachedAt = Date.now();
      return cachedLocks;
    })
    .catch(() => cachedLocks || {})
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/**
 * Trạng thái khoá bảo trì của mọi khu vực (kể cả khoá theo từng chức năng của
 * Member / Content Manager).
 *
 * Trả về `locks` là một object `{ AREA_KEY: boolean }`. Lần tải đầu tiên trả
 * `loading = true` để nơi dùng không nháy item vừa ẩn vừa hiện. Nếu API lỗi thì
 * coi như không khoá gì (fail-open) để bảo trì không chặn oan người dùng.
 */
export default function useMaintenanceLocks() {
  const [locks, setLocks] = useState(cachedLocks || {});
  const [loading, setLoading] = useState(!cachedLocks);

  useEffect(() => {
    let cancelled = false;

    const load = async (force) => {
      const data = await loadLocks(force);
      if (cancelled) return;
      setLocks(data);
      setLoading(false);
    };

    load(false);
    const intervalId = window.setInterval(() => load(true), REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  // API trả 503 cho chính chức năng đang bị khoá -> cập nhật ngay, không chờ poll.
  useEffect(() => {
    const handleMaintenance = (event) => {
      const serviceKey = event.detail?.serviceKey;
      if (!serviceKey) return;
      cachedLocks = { ...(cachedLocks || {}), [serviceKey]: true };
      cachedAt = Date.now();
      setLocks(cachedLocks);
    };
    window.addEventListener("calishealth:maintenance", handleMaintenance);
    return () => window.removeEventListener("calishealth:maintenance", handleMaintenance);
  }, []);

  const isLocked = (featureKey) => (featureKey ? locks[featureKey] === true : false);

  return { locks, loading, isLocked };
}
