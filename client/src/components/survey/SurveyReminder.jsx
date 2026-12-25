import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { hasActivatedProfile, surveyApi } from "../../api/survey";
import { ArrowRight } from "./SurveyIcons";
import { useTranslation } from "react-i18next";
import "./SurveyReminder.css";

/**
 * Nút làm survey onboarding trên trang Tracking cho member chưa hoàn thành (đã bỏ qua lần đầu đăng nhập,
 * hoặc làm dở): làm để được xếp level và nhận kế hoạch gợi ý. Ẩn khi đã hoàn thành hoặc không gọi được API.
 */
export default function SurveyReminder() {
  const navigate = useNavigate();
  const { t } = useTranslation("member");
  const [status, setStatus] = useState(null); // null | "NONE" | "IN_PROGRESS" | "SKIPPED"

  useEffect(() => {
    let active = true;
    surveyApi
      .sessions()
      .then(async (sessions) => {
        if (!active) return;
        // Đã COMPLETED nhưng hồ sơ chưa được chốt (chưa bấm "Start my training
        // plan") thì vẫn phải hiện nút quay lại survey để kích hoạt kế hoạch —
        // trước đây ẩn hẳn nên member kẹt, không tìm thấy chỗ làm lại.
        if (sessions.some((s) => s.status === "COMPLETED")) {
          if (await hasActivatedProfile()) return;
          if (active) setStatus("COMPLETED");
          return;
        }
        // Ưu tiên phiên đang làm dở; nếu không có thì lấy phiên mới nhất
        // (thường là phiên vừa bỏ qua) để nút "Làm survey" mở lại đúng phiên đó.
        const resumable =
          sessions.find((s) => s.status === "IN_PROGRESS") ??
          sessions.find((s) => s.status === "SKIPPED") ??
          sessions[0];
        setStatus(resumable?.status ?? "NONE");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!status) return null;

  return (
    <section className="survey-reminder">
      <div>
        <h2 className="survey-reminder-title">{t("survey.reminder.title")}</h2>
        <p className="survey-reminder-text">{t("survey.reminder.text")}</p>
      </div>
      <button type="button" className="survey-reminder-btn" onClick={() => navigate("/survey")}>
        {status === "IN_PROGRESS" ? t("survey.reminder.continue") : t("survey.reminder.take")}
        <ArrowRight />
      </button>
    </section>
  );
}
