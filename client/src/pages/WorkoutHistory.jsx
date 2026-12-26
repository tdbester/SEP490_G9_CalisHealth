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

/** Dòng hiển thị "Tổng thời gian giữ": phút+giây một dòng; có giờ thì giờ ở trên, phút+giây ở dưới. */
function holdTimeLines(totalSeconds, t) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const minuteSecondLine = minutes
    ? seconds
      ? t("duration.minutesSeconds", { minutes, seconds })
      : t("duration.minutes", { minutes })
    : t("duration.seconds", { seconds });
  if (hours > 0) {
    return [t("duration.hours", { hours }), minuteSecondLine];
  }
  return [minuteSecondLine];
}

function summarizeFallback(workouts) {
  const totalMinutes = workouts.reduce((sum, w) => sum + (w.durationMin || 0), 0);
  const withAccuracy = workouts.filter((w) => w.accuracy != null);
  const averageAccuracy = withAccuracy.length
    ? Math.round(withAccuracy.reduce((s, w) => s + Number(w.accuracy), 0) / withAccuracy.length)
    : null;
  return {
    totalWorkouts: workouts.length,
    totalMinutes,
    averageAccuracy,
    cleanRepRatio: averageAccuracy,
    totalHoldSeconds: null,
    totalReps: null,
    totalSets: null,
  };
}

export default function WorkoutHistory() {
  const { t, i18n } = useTranslation();
  const vietnamese = String(i18n.language || "").toLowerCase().startsWith("vi");
  const dateInputRef = useRef(null);
  // null = mặc định 3 ngày gần nhất; có ngày = filter theo ngày đó ở icon lịch.
  const [date, setDate] = useState(null);
  const [selected, setSelected] = useState(null);
  const [allData, setAllData] = useState(null);
  const [filteredData, setFilteredData] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const closeLog = useCallback(() => setSelected(null), []);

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

  // Toàn bộ lịch sử (không lọc ngày): nguồn cho 5 thẻ tổng + 3 ngày gần nhất.
  useEffect(() => {
    let cancelled = false;
    trackingApi
      .getWorkoutHistory({})
      .then((res) => {
        if (!cancelled) {
          setAllData(res);
          setLoadError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Đã chọn ngày ở icon lịch -> lấy đúng ngày đó.
  useEffect(() => {
    if (!date) {
      setFilteredData(null);
      return undefined;
    }
    let cancelled = false;
    trackingApi
      .getWorkoutHistory({ date })
      .then((res) => {
        if (!cancelled) {
          setFilteredData(res);
          setLoadError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [date]);

  const sortDesc = (list) =>
    [...(list || [])].sort((a, b) => dayjs(b.completedAt).valueOf() - dayjs(a.completedAt).valueOf());

  const allWorkouts = useMemo(() => sortDesc(allData?.workouts), [allData]);
  const filteredWorkouts = useMemo(() => sortDesc(filteredData?.workouts), [filteredData]);

  const summaryFromApi = allData?.summary || filteredData?.summary;
  const computedAvg = useMemo(() => {
    const withAccuracy = allWorkouts.filter((w) => w.accuracy != null);
    return withAccuracy.length
      ? Math.round(withAccuracy.reduce((s, w) => s + Number(w.accuracy), 0) / withAccuracy.length)
      : null;
  }, [allWorkouts]);

  const summary = summaryFromApi
    ? {
        ...summaryFromApi,
        averageAccuracy: summaryFromApi.averageAccuracy ?? summaryFromApi.cleanRepRatio ?? computedAvg,
        totalReps: summaryFromApi.totalReps ?? null,
      }
    : summarizeFallback(allWorkouts);

  const latestId = allWorkouts[0]?.id;

  // Nhóm theo ngày: mặc định 3 ngày gần nhất có buổi tập; đã filter thì 1 ngày.
  const groups = useMemo(() => {
    if (date) {
      return filteredWorkouts.length ? [{ date, workouts: filteredWorkouts }] : [];
    }
    const byDay = new Map();
    allWorkouts.forEach((w) => {
      const key = dayjs(w.completedAt).format("YYYY-MM-DD");
      if (!byDay.has(key)) byDay.set(key, []);
      byDay.get(key).push(w);
    });
    const days = [...byDay.keys()].sort((a, b) => b.localeCompare(a)).slice(0, 3);
    return days.map((d) => ({ date: d, workouts: byDay.get(d) }));
  }, [date, allWorkouts, filteredWorkouts]);

  const isFiltered = Boolean(date);

  const stats = [
    { label: t("member.history.statWorkouts"), value: summary.totalWorkouts, icon: FitnessCenterRoundedIcon, tone: "purple" },
    {
      label: t("member.history.statTotalTime"),
      value: formatDuration((Number(summary.totalMinutes) || 0) * 60, t),
      icon: AccessTimeRoundedIcon,
      tone: "blue",
    },
    {
      label: t("member.history.statCleanRatio"),
      value: summary.averageAccuracy != null ? `${summary.averageAccuracy}%` : "—",
      icon: TrackChangesRoundedIcon,
      tone: "pink",
    },
    {
      label: t("member.history.statHoldTime"),
      value: summary.totalHoldSeconds != null ? holdTimeLines(summary.totalHoldSeconds, t) : "—",
      icon: TimerRoundedIcon,
      tone: "violet",
      hold: true,
    },
    {
      label: t("member.history.statTotalReps", { defaultValue: t("member.history.statTotalSets") }),
      value: summary.totalReps != null ? Number(summary.totalReps).toLocaleString() : "—",
      icon: FitnessCenterRoundedIcon,
      tone: "purple",
    },
  ];

  // Bộ lọc ngày dùng <input type="date"> hiển thị trực tiếp (bấm/chạm là trình
  // duyệt tự mở picker) thay vì nút icon + input ẩn 1px: input ẩn + showPicker()
  // không hoạt động trên iOS Safari, Cốc Cốc Android và Firefox Android.
  const openDatePicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    try {
      if (typeof input.showPicker === "function") input.showPicker();
      else input.focus();
    } catch {
      input.focus();
    }
  };

  const renderRow = (workout) => {
    const isLatest = workout.id === latestId;
    return (
      <li key={workout.id}>
        <button type="button" className="wh-card wh-row" onClick={() => openLog(workout)}>
          <span className={`wh-row-icon ${isLatest ? "featured" : `tone-${(workout.category || "").toLowerCase()}`}`}>
            {isLatest ? <FitnessCenterRoundedIcon /> : <MonitorHeartOutlinedIcon />}
          </span>
          <span className="wh-row-info">
            <span className="wh-row-date">{formatDateShort(workout.completedAt, vietnamese)}</span>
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
  };

  const dayTitle = (iso) => {
    const label = new Date(`${iso}T00:00:00`).toLocaleDateString(vietnamese ? "vi-VN" : "en-GB", { weekday: "long" });
    return (
      <>
        {label}
        <span>{formatDateShort(iso, vietnamese)}</span>
      </>
    );
  };

  const emptyGroups = groups.length === 0;

  return (
    <div className="workout-history">
      <BackButton to="/tracking">{t("member.history.backToOverview")}</BackButton>

      <header className="wh-header">
        <span className="wh-eyebrow">{t("member.history.eyebrow")}</span>
        <h1 className="wh-title">{t("member.history.title")}</h1>
        <p className="wh-subtitle">{t("member.history.subtitle")}</p>
      </header>

      <section className="wh-stats">
        {stats.map(({ label, value, icon: Icon, tone, hold }) => (
          <article key={label} className={`wh-card wh-stat${hold ? " wh-stat--hold" : ""}`}>
            <span className={`wh-stat-icon tone-${tone}`}>
              <Icon />
            </span>
            <strong className="wh-stat-value">
              {Array.isArray(value)
                ? value.map((line, i) => (
                    <span key={i} className="wh-hold-line">
                      {line}
                    </span>
                  ))
                : value}
            </strong>
            <span className="wh-stat-label">{label}</span>
          </article>
        ))}
      </section>

      <div className="wh-toolbar">
        <h2 className="wh-day-title">
          {isFiltered ? dayTitle(date) : t("member.history.last3Days", { defaultValue: "Last 3 days" })}
        </h2>

        <div className="wh-filters">
          {isFiltered && (
            <span className="wh-date-chip">
              {formatDateShort(date, vietnamese)}
              <button type="button" aria-label={t("member.history.backToToday")} onClick={() => setDate(null)}>
                <CloseRoundedIcon />
              </button>
            </span>
          )}
          <div className="wh-date-picker">
            <button
              type="button"
              className={`wh-icon-btn ${isFiltered ? "active" : ""}`}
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
              value={date || ""}
              onChange={(e) => setDate(e.target.value || null)}
            />
          </div>
        </div>
      </div>

      {emptyGroups ? (
        <p className="wh-card wh-empty">
          {loadError
            ? t("member.history.loadFailed")
            : isFiltered
              ? t("member.history.emptyDay")
              : t("member.history.emptyHistory", { defaultValue: t("member.history.emptyToday") })}
        </p>
      ) : (
        groups.map((group) => (
          <section key={group.date} className="wh-group wh-day-group">
            <h3 className="wh-day-title wh-day-group__title">
              {dayTitle(group.date)}
            </h3>
            <ul className="wh-list">{group.workouts.map(renderRow)}</ul>
          </section>
        ))
      )}

      <WorkoutLogModal workout={selected?.workout ?? null} status={selected?.status} onClose={closeLog} />
    </div>
  );
}
