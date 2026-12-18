import useMaintenanceLocks from "../hooks/useMaintenanceLocks";
import MaintenanceModePage from "../pages/MaintenanceModePage";

/**
 * Chặn truy cập trực tiếp bằng URL vào một chức năng đang bị khoá bảo trì.
 *
 * Sidebar đã ẩn item bị khoá, nhưng người dùng vẫn có thể gõ URL hoặc dùng
 * bookmark — guard này hiển thị trang bảo trì thay vì để trang gọi API và nhận
 * 503 hàng loạt.
 *
 * `featureKeys`: một khoá hoặc danh sách khoá (khoá nào bị khoá cũng chặn).
 */
export default function FeatureGuard({ featureKeys, children }) {
  const { isLocked, loading } = useMaintenanceLocks();
  const keys = Array.isArray(featureKeys) ? featureKeys : [featureKeys];

  if (loading) return children;
  if (keys.some((key) => isLocked(key))) return <MaintenanceModePage />;
  return children;
}
