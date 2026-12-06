import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { checkScheduleAccess } from "../../utils/scheduleAccess";
import { isMemberSession } from "../../api/survey";

/**
 * Chặn màn "Lịch tập" khi member chưa đủ dữ liệu để tạo lịch.
 *
 * <p>Member chỉ được vào lịch tập khi đã làm khảo sát onboarding, hoặc đã
 * điền đủ thông tin trong hồ sơ (trình độ, mục tiêu, số buổi/tuần, dụng cụ).
 * Nếu chưa đủ, member bị đưa tới khảo sát để lấy trình độ và kế hoạch gợi ý
 * thay vì vào một màn lịch trống.</p>
 */
export default function ScheduleAccessGuard({ children }) {
  const location = useLocation();
  const [state, setState] = useState("checking");

  useEffect(() => {
    let active = true;
    if (!isMemberSession()) {
      setState("anonymous");
      return undefined;
    }
    checkScheduleAccess().then((access) => {
      if (!active) return;
      setState(access.allowed ? "allowed" : "blocked");
    });
    return () => {
      active = false;
    };
  }, []);

  if (state === "checking") {
    return null;
  }
  if (state === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (state === "blocked") {
    // Ghi nhớ nơi member muốn tới để sau khi làm survey có thể quay lại.
    return <Navigate to="/survey" replace state={{ from: location.pathname }} />;
  }
  return children;
}
