import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import { surveyErrorMessage } from "../api/survey";
import { memberScheduleApi } from "../api/memberSchedule";
import { profileApi } from "../api/profile";
import { TrainingPlanPreviewContent } from "../components/survey/TrainingPlanPreviewModal";
import { contentText, levelLabel } from "../utils/exerciseLabels";
import "./ScheduleSuggestionPage.css";

/**
 * Màn "Gợi ý xây dựng lịch tập phù hợp".
 *
 * <p>Nguồn dữ liệu là KẾ HOẠCH TUẦN ĐỘNG của member
 * ({@code GET /member/schedule/plan-preview}) — được suy ra từ hồ sơ (level, mục
 * tiêu, số buổi/tuần đang áp dụng) + Daily Training Plan Template + nhịp tuần
 * do Content Manager cấu hình.</p>
 *
 * <p>Vì kế hoạch được tính động nên màn này luôn khớp với màn "Lịch tập" và
 * cập nhật ngay khi member đổi hồ sơ hoặc admin sửa template/nhịp tuần.</p>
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
      const [plan, profile] = await Promise.all([
        memberScheduleApi.getPlanPreview(),
        // Hồ sơ chỉ để biết số buổi/tuần member ĐÃ KHAI — khi khác với số
        // buổi đang chạy thì cần nói rõ để member không tưởng lịch bị sai.
        profileApi.get().catch(() => null),
      ]);

      if (!plan) {
        setState({ status: "empty" });
        return;
      }

      setState({
        status: "ready",
        plan,
        declaredDaysPerWeek: profile?.member?.daysPerWeek ?? null,
        effectiveDaysPerWeek: profile?.member?.effectiveDaysPerWeek ?? null,
        pendingChange: Boolean(profile?.member?.pendingChange),
        effectiveFrom: profile?.member?.effectiveFrom ?? null,
      });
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

  /**
   * Tải lại khi tab được focus: member thường sửa hồ sơ ở tab khác rồi quay lại đây,
   * nên gợi ý phải tính lại theo thông tin mới nhất thay vì dữ liệu cũ.
   */
  useEffect(() => {
    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") load();
    };
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);
    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, [load]);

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

  /**
   * Cảnh báo: số buổi/tuần đang chạy khác số member đã khai ở profile.
   *
   * <p>Chuyện này xảy ra khi member đổi số buổi giữa tuần — theo quy tắc đã
   * chốt, giá trị mới chỉ áp dụng từ thứ 2 tuần sau, tuần này giữ kế hoạch cũ.
   * Không nói rõ thì member sẽ tưởng hệ thống tính sai.</p>
   */
  const pendingFrequencyNote = useMemo(() => {
    if (!state.pendingChange) return null;
    const declared = state.declaredDaysPerWeek;
    const effective = state.effectiveDaysPerWeek ?? plan?.sessionsPerWeek;
    if (!declared || !effective || declared === effective) return null;
    const dateText = state.effectiveFrom
      ? new Date(`${state.effectiveFrom}T00:00:00`).toLocaleDateString("vi-VN")
      : null;
    return t("member.schedule.suggestionPendingFrequency", {
      effective,
      declared,
      date: dateText,
    });
  }, [state.pendingChange, state.declaredDaysPerWeek, state.effectiveDaysPerWeek, state.effectiveFrom, plan, t]);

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
              <h2 className="suggestion-template-name">{contentText(templatePlan.templateName, templatePlan.templateNameVi)}</h2>
              <p className="suggestion-template-meta">
                {t("member.schedule.planMeta", {
                  level: levelLabel(templatePlan.level),
                  days: templatePlan.daysPerWeek,
                })}
              </p>
              <ol className="suggestion-template-days">
                {(templatePlan.days ?? []).map((day) => (
                  <li key={day.dayNumber} className="suggestion-template-day">
                    <span className="suggestion-template-daynum">
                      {t("member.schedule.planDay", { number: day.dayNumber })}
                    </span>
                    <span>{contentText(day.workoutName, day.workoutNameVi)}</span>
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
            <h2 className="suggestion-plan-name">{contentText(plan.name, plan.nameVi)}</h2>
            {plan.description && (
              <p className="suggestion-plan-desc">{contentText(plan.description, plan.descriptionVi)}</p>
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
                  // Hien dung so phut moi buoi (server tinh tu cac buoi that trong
                  // ke hoach). Truoc day tru 5 phut cho thanh "khoang", nen chip
                  // ghi 40-45 trong khi moi buoi chi 30 phut.
                  duration: `${plan.minutesPerSession} min`,
                })}
              </span>
            </div>

            {plan.note && <p className="suggestion-note">{plan.note}</p>}
            {!plan.note && plan.sessionsPerWeek > 0 && (
              <p className="suggestion-note">
                {t("member.schedule.suggestionBuiltFor", { count: plan.sessionsPerWeek })}
              </p>
            )}

            {pendingFrequencyNote && (
              <p className="suggestion-pending-frequency" role="status">
                {pendingFrequencyNote}
              </p>
            )}
          </section>

          <section className="suggestion-calendar">
            <TrainingPlanPreviewContent plan={plan} />
          </section>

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
