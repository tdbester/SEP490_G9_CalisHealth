import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import { memberScheduleApi } from "../api/memberSchedule";
import "./PreviewTrainingPlanPage.css";

const WEEK_DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Nhãn danh mục lấy từ i18n theo mã category của backend. */
const CATEGORY_LABEL_KEY = {
  HEALTH: "member.schedule.categoryHealth",
  SKILL: "member.schedule.categorySkill",
};

function parseIso(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Danh sách bài tập của một entry — backend có thể không gửi (mẫu cũ). */
function exerciseList(entry) {
  return Array.isArray(entry.exercises) ? entry.exercises : [];
}

/** "3 sets × 12 reps" — bài HOLD hiển thị giây thay vì số lần. */
function exerciseSummary(exercise, t) {
  const count =
    exercise.category === "HOLD"
      ? t("member.plan.secondsUnit", { count: exercise.durationSeconds ?? 0 })
      : t("member.plan.repsUnit", { count: exercise.reps ?? 0 });
  const muscles = exercise.muscleGroup ? ` · ${exercise.muscleGroup}` : "";
  return `${t("member.plan.previewSummarySets", { sets: exercise.sets, count })}${muscles}`;
}

function mondayOf(date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const weekday = (monday.getDay() + 6) % 7; // 0 = Thứ 2
  monday.setDate(monday.getDate() - weekday);
  return monday;
}

export default function PreviewTrainingPlanPage() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === "vi" ? "vi-VN" : "en-GB";
  const [weekRule, setWeekRule] = useState(null);
  const [planInfo, setPlanInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [rule, plan] = await Promise.all([
          // week-rule đã gộp lịch của cả hai tháng khi tuần qua ranh giới tháng.
          memberScheduleApi.getWeekRule().catch(() => null),
          memberScheduleApi.getPlanInfo().catch(() => null),
        ]);
        if (cancelled) return;
        setWeekRule(rule || null);
        setPlanInfo(plan || null);
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError?.response?.data?.message ||
              t("member.plan.previewLoadError"),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [t]);

  // Tuần hiện tại, Thứ 2 -> Chủ nhật
  const week = useMemo(() => {
    const monday = mondayOf(new Date());
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
        date.getDate(),
      ).padStart(2, "0")}`;
      return {
        key: WEEK_DAYS[index],
        label: DAY_LABELS[index],
        iso,
        dateLabel: date.toLocaleDateString(locale, { day: "2-digit", month: "short" }),
        isToday: iso === todayIso(),
      };
    });
  }, [locale]);

  /** Buổi tập của tuần hiện tại (backend đã gộp cả 2 tháng nếu tuần qua ranh giới). */
  const byDate = useMemo(() => {
    const map = {};
    (weekRule?.entries || []).forEach((entry) => {
      const list = map[entry.date] || [];
      list.push(entry);
      map[entry.date] = list;
    });
    return map;
  }, [weekRule]);

  const plannedCount = week.reduce((sum, day) => sum + (byDate[day.iso]?.length || 0), 0);
  const plannedDays = week.filter((day) => (byDate[day.iso]?.length || 0) > 0).length;

  if (loading) {
    return <div className="preview-loading">{t("member.plan.previewLoading")}</div>;
  }

  return (
    <div className="preview-page">
      <header className="preview-head">
        <h1 className="preview-title">{t("member.plan.previewPlan")}</h1>
        <p className="preview-subtitle">
          {t("member.plan.previewPlanSubtitle", {
            month: formatMonth(new Date(), locale),
            start: week[0].dateLabel,
            end: week[6].dateLabel,
          })}
        </p>
      </header>

      {error && <div className="preview-alert">{error}</div>}

      {/* Plan info: ẩn khi member chưa có template phù hợp */}
      {planInfo && (
        <section className="preview-card">
          <h2 className="preview-card__title">{t("member.plan.previewPlanInfo")}</h2>
          <div className="preview-plan-grid">
            {[
              [t("member.plan.planName"), planInfo.templateName],
              [t("member.plan.planYear"), planInfo.year],
              [t("member.plan.planLevel"), planInfo.level],
            ].map(([label, value]) => (
              <div key={label}>
                <div className="preview-plan-grid__label">{label}</div>
                <div className="preview-plan-grid__value">{value}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="preview-week">
        <div className="preview-week__scroll">
        <div className="preview-week__head">
          {week.map((day) => (
            <div
              key={day.key}
              className={`preview-day-head${day.isToday ? " is-today" : ""}`}
            >
              <span className="preview-day-head__date">{day.dateLabel}</span>
              <span className="preview-day-head__name">{day.label}</span>
            </div>
          ))}
        </div>

        <div className="preview-week__body">
          {week.map((day) => {
            const entries = byDate[day.iso] || [];
            return (
              <div
                key={day.key}
                className={`preview-day-cell${day.isToday ? " is-today" : ""}`}
              >
                {entries.length > 0 ? (
                  entries.map((entry) => (
                    <article
                      key={entry.id ?? `${day.iso}-${entry.workoutCode}`}
                      className={`preview-workout preview-workout--${
                        entry.category === "SKILL" ? "skill" : "health"
                      }`}
                    >
                      <span
                        className={`preview-workout__badge preview-workout__badge--${
                          entry.category === "SKILL" ? "skill" : "health"
                        }`}
                      >
                        {t(
                          CATEGORY_LABEL_KEY[entry.category] ?? "member.schedule.categoryHealth",
                        )}
                      </span>
                      <h3 className="preview-workout__name">{entry.workoutName}</h3>
                      <p className="preview-workout__meta">
                        {t("member.plan.previewWorkoutMeta", {
                          level: entry.workoutLevel,
                          count: entry.exerciseCount,
                        })}
                      </p>
                      <p className="preview-workout__meta preview-workout__meta--dim">
                        {entry.durationMinutes} min
                      </p>

                      {/* Danh sách bài tập của buổi tập trong ngày này. */}
                      {exerciseList(entry).length > 0 && (
                        <ul className="preview-exercises">
                          {exerciseList(entry).map((exercise) => (
                            <li key={exercise.exerciseCode} className="preview-exercise">
                              <span className="preview-exercise__name">
                                {exercise.exerciseName}
                              </span>
                              <span className="preview-exercise__detail">
                                {exerciseSummary(exercise, t)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </article>
                  ))
                ) : (
                  <div className="preview-workout preview-workout--empty">
                    {t("member.plan.previewRestDay")}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        </div>
      </section>

      <p className="preview-summary">
        {plannedCount > 0
          ? t("member.plan.previewSummary", {
              count: plannedCount,
              plural: plannedCount === 1 ? "" : "s",
              days: plannedDays,
            })
          : t("member.plan.previewSummaryEmpty")}
      </p>

      <div className="preview-actions">
        <button type="button" className="preview-back" onClick={() => navigate("/schedule")}>
          <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
          {t("common.back")}
        </button>
        <button
          type="button"
          className="preview-go"
          onClick={() => navigate("/plan")}
          disabled={plannedCount === 0}
        >
          {t("member.plan.previewLetsGo")}
        </button>
      </div>
    </div>
  );
}

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

function formatMonth(value, locale) {
  const date = typeof value === "string" ? parseIso(value) : value;
  return date.toLocaleDateString(locale || "en-US", { month: "long", year: "numeric" });
}
