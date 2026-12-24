import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import FitnessCenterRoundedIcon from "@mui/icons-material/FitnessCenterRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import TrackChangesRoundedIcon from "@mui/icons-material/TrackChangesRounded";
import TimerRoundedIcon from "@mui/icons-material/TimerRounded";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import MonitorHeartOutlinedIcon from "@mui/icons-material/MonitorHeartOutlined";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import BackButton from "../components/common/BackButton";
import WorkoutLogModal from "../components/tracking/WorkoutLogModal";
import trackingApi from "../api/tracking";
import { contentText } from "../utils/exerciseLabels";
import { formatDateShort, formatDuration } from "../utils/duration";
import "./WorkoutHistory.css";

const todayStr = () => dayjs().format("YYYY-MM-DD");

/**
 * Tổng hợp từ danh sách khi backend chưa trả về summary.
 * Danh sách không có số rep / giây giữ nên clean rep ratio và hold time để trống,
 * nhưng tổng số hiệp suy được từ sessionSets (số hiệp thật) của từng buổi.
 */
function summarize(workouts) {
  const totalMinutes = workouts.reduce((sum, w) => sum + (w.durationMin || 0), 0);
  const totalSets = workouts.reduce((sum, w) => sum + (Number(w.sessionSets) || 0), 0);
  return { totalWorkouts: workouts.length, totalMinutes, cleanRepRatio: null, totalHoldSeconds: null, totalSets };
}

export default function WorkoutHistory() {
  const { t, i18n } = useTranslation();
  // Ngày giờ hiển thị theo ngôn ngữ đang chọn: VI -> 12/12/2026, EN -> 12 Dec 2026.
  const vietnamese = String(i18n.language || "").toLowerCase().startsWith("vi");
  const dateInputRef = useRef(null);
  // Ngày đang xem; không chọn ngày thì luôn là hôm nay
  const [date, setDate] = useState(todayStr);
  const isToday = date === todayStr();
  // { status: "loading" | "ready" | "error", workout } của buổi đang xem; null = popup đóng
  const [selected, setSelected] = useState(null);
  const [apiData, setApiData] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const closeLog = useCallback(() => setSelected(null), []);

  // Danh sách chỉ có thông tin tóm tắt; bài tập của buổi lấy từ API chi tiết khi mở popup
  const openLog = useCallback((workout) => {
    setSelected({ status: "loading", workout: { ...workout, exercises: [] } });
    trackingApi
      .getWorkoutSessionDetail(workout.id)
      .then((detail) =>
        setSelected((cur) => (cur?.workout.id === workout.id ? { status: "ready", workout: detail } : cur)),
      )
      .catch(() =>
        setSelected((cur) => (cur?.workout.id === workout.id ? { ...cur, status: "error" } : cur)),
      );
  }, []);

  useEffect(() => {
    trackingApi
      .getWorkoutHistory({ date })
      .then((res) => {
        setApiData(res);
        setLoadError(false);
      })
      .catch(() => setLoadError(true));
  }, [date]);

  const rawWorkouts = apiData?.workouts ?? [];
  const workouts = useMemo(
    () =>
      [...rawWorkouts].sort(
        (a, b) => dayjs(b.completedAt).valueOf() - dayjs(a.completedAt).valueOf(),
      ),
    [rawWorkouts],
  );
  const summaryFromApi = apiData?.summary;
  const summary = summaryFromApi
    ? {
        ...summaryFromApi,
        // Backend cũ không trả totalSets -> suy từ sessionSets của các buổi đã tải,
        // không để thẻ "Tổng số hiệp" trống.
        totalSets: summaryFromApi.totalSets ?? workouts.reduce((sum, w) => sum + (Number(w.sessionSets) || 0), 0),
      }
    : summarize(workouts);
  const latestId = workouts[0]?.id;

  const visible = apiData
    ? workouts
    : workouts.filter((w) => dayjs(w.completedAt).format("YYYY-MM-DD") === date);

  const stats = [
    { label: t("member.history.statWorkouts"), value: summary.totalWorkouts, icon: FitnessCenterRoundedIcon, tone: "purple" },
    {
      label: t("member.history.statTotalTime"),
      value: formatDuration(summary.totalMinutes * 60, t),
      icon: AccessTimeRoundedIcon,
      tone: "blue",
    },
    {
      label: t("member.history.statCleanRatio"),
      value: summary.cleanRepRatio != null ? `${summary.cleanRepRatio}%` : "—",
      icon: TrackChangesRoundedIcon,
      tone: "pink",
    },
    {
      label: t("member.history.statHoldTime"),
      value: summary.totalHoldSeconds != null ? formatDuration(summary.totalHoldSeconds, t) : "—",
      icon: TimerRoundedIcon,
      tone: "violet",
    },
    {
      label: t("member.history.statTotalSets"),
      value: summary.totalSets != null ? summary.totalSets.toLocaleString() : "—",
      icon: FitnessCenterRoundedIcon,
      tone: "purple",
    },
  ];

  const openDatePicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    if (typeof input.showPicker === "function") input.showPicker();
    else input.click();
  };

  return (
    <div className="workout-history">
      <BackButton to="/tracking">{t("member.history.backToOverview")}</BackButton>

      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="wh-header">
        <span className="wh-eyebrow">{t("member.history.eyebrow")}</span>
        <h1 className="wh-title">{t("member.history.title")}</h1>
        <p className="wh-subtitle">{t("member.history.subtitle")}</p>
      </header>

      {/* ── Summary ────────────────────────────────────────────── */}
      <section className="wh-stats">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <article key={label} className="wh-card wh-stat">
            <span className={`wh-stat-icon tone-${tone}`}>
              <Icon />
            </span>
            <strong className="wh-stat-value">{value}</strong>
            <span className="wh-stat-label">{label}</span>
          </article>
        ))}
      </section>

      {/* ── Date filter ────────────────────────────────────────── */}
      <div className="wh-toolbar">
        <h2 className="wh-day-title">
          {isToday
            ? t("member.history.today")
            : new Date(date).toLocaleDateString(vietnamese ? "vi-VN" : "en-GB", { weekday: "long" })}
          <span>{formatDateShort(date, vietnamese)}</span>
        </h2>

        <div className="wh-filters">
          {!isToday && (
            <span className="wh-date-chip">
              {formatDateShort(date, vietnamese)}
              <button type="button" aria-label={t("member.history.backToToday")} onClick={() => setDate(todayStr())}>
                <CloseRoundedIcon />
              </button>
            </span>
          )}
          <div className="wh-date-picker">
            <button
              type="button"
              className={`wh-icon-btn ${!isToday ? "active" : ""}`}
              aria-label={t("member.history.searchByDate")}
              onClick={openDatePicker}
            >
              <CalendarTodayOutlinedIcon />
            </button>
            <input
              ref={dateInputRef}
              type="date"
              tabIndex={-1}
              aria-hidden="true"
              max={todayStr()}
              value={date}
              // Xóa ngày trong picker -> quay về hôm nay
              onChange={(e) => setDate(e.target.value || todayStr())}
            />
          </div>
        </div>
      </div>

      {/* ── List ───────────────────────────────────────────────── */}
      {visible.length === 0 ? (
        <p className="wh-card wh-empty">
          {loadError
            ? t("member.history.loadFailed")
            : isToday
              ? t("member.history.emptyToday")
              : t("member.history.emptyDay")}
        </p>
      ) : (
        <section className="wh-group">
          <ul className="wh-list">
            {visible.map((workout) => {
                const isLatest = workout.id === latestId;
                return (
                  <li key={workout.id}>
                    <button
                      type="button"
                      className="wh-card wh-row"
                      onClick={() => openLog(workout)}
                    >
                      <span
                        className={`wh-row-icon ${isLatest ? "featured" : `tone-${(workout.category || "").toLowerCase()}`}`}
                      >
                        {isLatest ? <FitnessCenterRoundedIcon /> : <MonitorHeartOutlinedIcon />}
                      </span>
                      <span className="wh-row-info">
                        <span className="wh-row-date">
                          {formatDateShort(workout.completedAt, vietnamese)}
                        </span>
                        <span className="wh-row-name">{contentText(workout.name, workout.nameVi)}</span>
                        <span className="wh-row-duration">{t("member.history.durationMinutes", { count: workout.durationMin })}</span>
                      </span>
                      <span className="wh-row-accuracy">
                        <strong>{workout.accuracy != null ? `${workout.accuracy}%` : "—"}</strong>
                        <span>{t("member.history.accuracy")}</span>
                      </span>
                      <span className="wh-row-link">
                        {t("member.history.viewDetails")}
                        <ChevronRightRoundedIcon />
                      </span>
                    </button>
                  </li>
                );
              })}
          </ul>
        </section>
      )}

      <WorkoutLogModal workout={selected?.workout ?? null} status={selected?.status} onClose={closeLog} />
    </div>
  );
}
