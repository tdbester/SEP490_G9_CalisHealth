import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import { surveyApi, surveyErrorMessage } from "../api/survey";
import { memberScheduleApi } from "../api/memberSchedule";
import { TrainingPlanPreviewContent } from "../components/survey/TrainingPlanPreviewModal";
import "./ScheduleSuggestionPage.css";

/**
 * Màn "Gợi ý xây dựng lịch tập phù hợp".
 *
 * <p>Nguồn dữ liệu là KẾ HOẠCH GỢI Ý mà khảo sát đã sinh ra
 * ({@code GET /survey-sessions/{id}/result} -> {@code assessment.plan}) — cùng
 * nguồn với popup "Preview training plan" ở màn Result nên hiển thị giống hệt.
 * Member dùng màn này để tham khảo trước khi tự xếp lịch ở màn "Lịch tập".</p>
 */
export default function ScheduleSuggestionPage() {
  const navigate = useNavigate();
  // Namespace mặc định (`translation`) gộp sẵn các khối `member.*` và
  // `common.*` — dùng namespace này để key có tiền tố vẫn tra đúng.
  const { t } = useTranslation();

  const [state, setState] = useState({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const sessions = await surveyApi.sessions();
      const completed = (sessions ?? []).find((item) => item.status === "COMPLETED");

      if (!completed) {
        setState({ status: "empty" });
        return;
      }

      const result = await surveyApi.result(completed.sessionId);
      const plan = result?.assessment?.plan ?? null;

      if (!plan) {
        setState({ status: "empty" });
        return;
      }

      setState({ status: "ready", plan, level: result.assessment.level ?? null });
    } catch (error) {
      setState({
        status: "error",
        message: surveyErrorMessage(error, t("member.schedule.suggestionLoadFailed")),
      });
    }
  }, [t]);

  useEffect(() => {
    document.title = t("member.schedule.suggestionTitle");
    load();
  }, [load, t]);

  /** Kế hoạch template do Content Manager dựng — dự phòng khi survey chưa có plan. */
  const [templatePlan, setTemplatePlan] = useState(null);

  useEffect(() => {
    if (state.status !== "empty") return;
    let cancelled = false;
    memberScheduleApi
      .getPlanInfo()
      .then((info) => {
        if (cancelled || !info) return;
        setTemplatePlan(info);
      })
      .catch(() => {
        // Không có template cũng không sao — màn hiển thị thông báo rỗng.
      });
    return () => {
      cancelled = true;
    };
  }, [state.status]);

  const plan = state.plan ?? null;

  return (
    <div className="suggestion-page">
      <header className="suggestion-head">
        <button
          type="button"
          className="suggestion-back"
          onClick={() => navigate("/schedule")}
        >
          <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
          {t("common.back")}
        </button>
        <h1 className="suggestion-title">{t("member.schedule.suggestionTitle")}</h1>
      </header>

      {state.status === "loading" && (
        <p className="suggestion-status">{t("member.schedule.suggestionLoading")}</p>
      )}

      {state.status === "error" && (
        <div className="suggestion-alert" role="alert">
          <p>{state.message}</p>
          <button type="button" className="suggestion-retry" onClick={load}>
            {t("common.retry")}
          </button>
        </div>
      )}

      {state.status === "empty" && (
        <div className="suggestion-empty">
          <p className="suggestion-empty-text">
            {t("member.schedule.suggestionEmpty")}
          </p>
          {templatePlan && (
            <div className="suggestion-template">
              <h2 className="suggestion-template-name">{templatePlan.templateName}</h2>
              <p className="suggestion-template-meta">
                {t("member.schedule.planMeta", {
                  level: templatePlan.level,
                  days: templatePlan.daysPerWeek,
                })}
              </p>
              <ol className="suggestion-template-days">
                {(templatePlan.days ?? []).map((day) => (
                  <li key={day.dayNumber} className="suggestion-template-day">
                    <span className="suggestion-template-daynum">
                      {t("member.schedule.planDay", { number: day.dayNumber })}
                    </span>
                    <span>{day.workoutName}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <button
            type="button"
            className="suggestion-primary"
            onClick={() => navigate("/schedule")}
          >
            {t("member.schedule.suggestionBackToSchedule")}
          </button>
        </div>
      )}

      {state.status === "ready" && plan && (
        <div className="suggestion-body">
          <section className="suggestion-plan">
            <p className="suggestion-eyebrow">
              {t("member.schedule.suggestionEyebrow")}
            </p>
            <h2 className="suggestion-plan-name">{plan.name}</h2>
            {plan.description && (
              <p className="suggestion-plan-desc">{plan.description}</p>
            )}

            <div className="suggestion-chips">
              <span>{t("member.schedule.suggestionWeeks", { count: plan.weeks })}</span>
              <span>
                {t("member.schedule.suggestionSessions", {
                  count: plan.sessionsPerWeek,
                })}
              </span>
              <span>
                {t("member.schedule.suggestionDuration", {
                  duration: `${Math.max(10, plan.minutesPerSession - 5)}–${plan.minutesPerSession} min`,
                })}
              </span>
            </div>

            {state.level?.name && (
              <p className="suggestion-level">
                {t("member.schedule.suggestionLevel", { name: state.level.name })}
              </p>
            )}
          </section>

          <section className="suggestion-calendar">
            <TrainingPlanPreviewContent plan={plan} />
          </section>

          {plan.note && <p className="suggestion-note">{plan.note}</p>}

          <div className="suggestion-actions">
            <button
              type="button"
              className="suggestion-primary"
              onClick={() => navigate("/schedule")}
            >
              {t("member.schedule.suggestionApply")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
