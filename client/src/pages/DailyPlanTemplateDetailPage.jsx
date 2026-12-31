import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate, useParams } from "react-router-dom";
import { Alert, Box, Button, Card, CircularProgress, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import EventNoteRoundedIcon from "@mui/icons-material/EventNoteRounded";
import FitnessCenterRoundedIcon from "@mui/icons-material/FitnessCenterRounded";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import SignalCellularAltRoundedIcon from "@mui/icons-material/SignalCellularAltRounded";
import TimerRoundedIcon from "@mui/icons-material/TimerRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import { contentManagerApi } from "../api/contentManager";
import { useApiQuery } from "../hooks";
import { useLevelNames } from "../useLevelNames";
import { useBackTo } from "../hooks/usePageParam";
import { CONTENT_PATHS, ContentPageHeader, DarkPill, formatDateTime } from "../components/ContentShared";
import { StatusDot } from "./DailyPlanTemplateListPage";
import { CM } from "../theme-content";
import { getLevelLabel } from "../utils/levelLabel";
import { contentText, muscleGroupLabel } from "../utils/exerciseLabels";

/** Thứ trong tuần theo thứ tự tự nhiên — bit 0..6 trong weekdayMask. */
const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

/** Nhãn i18n của từng thứ. */
const WEEKDAY_LABEL_KEYS = {
  MON: "weekdayMon",
  TUE: "weekdayTue",
  WED: "weekdayWed",
  THU: "weekdayThu",
  FRI: "weekdayFri",
  SAT: "weekdaySat",
  SUN: "weekdaySun",
};

const panelSx = {
  p: 2,
  border: `1px solid ${CM.border}`,
  borderRadius: "14px",
  bgcolor: CM.surfaceSoft,
};

/** Tiêu đề một khối — dùng chung kiểu với trang dựng kế hoạch. */
function SectionTitle({ icon: Icon, title, caption }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="center">
      <Box
        aria-hidden
        sx={{
          width: 36,
          height: 36,
          borderRadius: "10px",
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
          background: CM.gradientSoft,
          border: `1px solid ${CM.border}`,
        }}
      >
        <Icon sx={{ fontSize: 19, color: "#fff" }} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ color: "#fff", fontWeight: 700, lineHeight: 1.3 }}>{title}</Typography>
        {caption && <Typography variant="caption" sx={{ color: CM.textMuted }}>{caption}</Typography>}
      </Box>
    </Stack>
  );
}

/** Ô thông tin nhỏ (trình độ / mục tiêu / số buổi) hiển thị trên desktop. */
function InfoCard({ icon: Icon, label, children }) {
  return (
    <Box
      sx={{
        p: 1.75,
        minHeight: 96,
        border: `1px solid ${CM.border}`,
        borderRadius: "14px",
        bgcolor: CM.surface,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 0.75,
        textAlign: "center",
      }}
    >
      <Stack direction="row" spacing={0.75} alignItems="center">
        <Icon sx={{ fontSize: 15, color: CM.violetBright }} aria-hidden />
        <Typography
          variant="caption"
          sx={{
            color: CM.textDim,
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            fontSize: 10.5,
          }}
        >
          {label}
        </Typography>
      </Stack>
      {children}
    </Box>
  );
}

export default function DailyPlanTemplateDetailPage() {
  const { t } = useTranslation();
  const { code } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  // Danh sách template truyền `returnTo` (kèm ?page=) -> nút Back về đúng trang.
  const backToList = useBackTo(CONTENT_PATHS.templates);
  const routedSuccess = location.state?.successMessage;
  const [successMessage, setSuccessMessage] = useState(routedSuccess || null);
  const { levelTone } = useLevelNames();
  const { data: plan, isLoading, error, refetch } = useApiQuery(
    () => contentManagerApi.dailyPlanTemplate(code),
    { deps: [code] },
  );
  /** Nhịp tuần của kế hoạch: rule active khớp (level, mục tiêu, số buổi/tuần). */
  const rhythmQuery = useApiQuery(
    () => contentManagerApi.weeklyRhythmRules(),
    { enabled: Boolean(plan) },
  );

  useEffect(() => {
    if (!routedSuccess) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [routedSuccess, navigate, location.pathname]);

  const crumb = [
    { labelKey: "nav.contentManagerRole", to: CONTENT_PATHS.dashboard },
    { labelKey: "nav.dailyTrainingPlans", to: CONTENT_PATHS.templates },
    { labelKey: "nav.planDetails" },
  ];

  /**
   * Nhịp tuần đang áp dụng cho kế hoạch: rule ACTIVE khớp trình độ + mục tiêu +
   * số buổi/tuần. Không có rule thì hệ thống chia đều các ngày trong tuần.
   */
  const rhythm = useMemo(() => {
    if (!plan) return null;
    const rules = Array.isArray(rhythmQuery.data) ? rhythmQuery.data : [];
    const match = rules.find(
      (rule) =>
        String(rule.level || "").toLowerCase() === String(plan.level || "").toLowerCase()
        && String(rule.goal || "HEALTH").toUpperCase() === String(plan.goal || "HEALTH").toUpperCase()
        && rule.daysPerWeek === plan.daysPerWeek
        && rule.active,
    );
    return match || null;
  }, [plan, rhythmQuery.data]);

  /**
   * Thứ trong tuần của từng ngày tập: Ngày 1 rơi vào thứ đầu tiên của nhịp,
   * Ngày 2 rơi vào thứ thứ hai… (thứ tự luôn theo lẽ thường: thứ 2 trước).
   */
  const rhythmWeekdays = useMemo(() => {
    const picked = rhythm?.weekdays || [];
    if (!picked.length) return [];
    const ordered = [...picked].sort((a, b) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b));
    return (plan?.days || []).map((_, index) => ordered[index] || null);
  }, [rhythm?.weekdays, plan?.days]);

  if (isLoading) {
    return <Box sx={{ py: 10, display: "grid", placeItems: "center" }}><CircularProgress size={26} /></Box>;
  }
  if (error || !plan) {
    return (
      <Box sx={{ maxWidth: 1080, mx: "auto", px: { xs: 2, sm: 3 }, py: 3 }}>
        <ContentPageHeader breadcrumb={crumb} title={t("contentManager.templates.notFound")} />
        <Alert severity="warning" sx={{ mt: 2 }} action={<Button color="inherit" size="small" onClick={() => refetch()}>{t("contentManager.templates.tryAgain")}</Button>}>
          {error?.message || t("contentManager.templates.notFoundMessage")}
        </Alert>
        <Button component={RouterLink} to={backToList} sx={{ mt: 2 }} startIcon={<ArrowBackRoundedIcon />}>{t("contentManager.templates.backToPlanList")}</Button>
      </Box>
    );
  }

  const days = plan.days || [];
  const totalExercises = days.reduce((sum, day) => sum + (day.exerciseCount || 0), 0);
  const goal = String(plan.goal || "HEALTH").toUpperCase() === "SKILLS"
    ? t("contentManager.detail.goal_skills")
    : t("contentManager.detail.goal_health");

  return (
    <Box sx={{ maxWidth: 1240, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 } }}>
      {successMessage && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccessMessage(null)}>{successMessage}</Alert>}
      <ContentPageHeader
        breadcrumb={crumb}
        title={plan.name}
        description={plan.description
          || t("contentManager.templates.updatedMeta", { code: plan.code, date: formatDateTime(plan.updatedAt) })
          + (plan.createdByName ? t("contentManager.templates.updatedBy", { name: plan.createdByName }) : "")}
        action={(
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <Button
              component={RouterLink}
              to={`${CONTENT_PATHS.templates}/${encodeURIComponent(plan.code)}/edit`}
              variant="contained"
              startIcon={<EditRoundedIcon />}
            >
              {t("contentManager.templates.editPlan")}
            </Button>
            <Button component={RouterLink} to={backToList} variant="outlined" startIcon={<ArrowBackRoundedIcon />}>
              {t("contentManager.templates.back")}
            </Button>
          </Stack>
        )}
      />

      {/* ============ PHẦN 1: THÔNG TIN KẾ HOẠCH + NHỊP TUẦN ============ */}
      <Card sx={{ mt: 2.5, overflow: "hidden" }}>
        <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
          <SectionTitle
            icon={TuneRoundedIcon}
            title={t("contentManager.detail.planInformation")}
            caption={t("contentManager.detail.planInformationCaption")}
          />

          {/* Ô thông tin — trên desktop hiện thành 3 cột, trên mobile xuống dòng. */}
          <Box
            sx={{
              mt: 2,
              display: "grid",
              gap: 1.5,
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                md: "repeat(4, minmax(0, 1fr))",
              },
            }}
          >
            <InfoCard icon={SignalCellularAltRoundedIcon} label={t("contentManager.templates.infoLevel")}>
              <DarkPill tone={levelTone(plan.level)}>{getLevelLabel(plan.level)}</DarkPill>
            </InfoCard>
            <InfoCard icon={FlagRoundedIcon} label={t("contentManager.templates.infoGoal")}>
              <DarkPill tone={String(plan.goal || "HEALTH").toUpperCase() === "SKILLS" ? "teal" : "sky"}>
                {goal}
              </DarkPill>
            </InfoCard>
            <InfoCard icon={EventNoteRoundedIcon} label={t("contentManager.templates.infoDaysPerWeek")}>
              <Typography sx={{ color: "#fff", fontWeight: 800, fontSize: 22 }}>{plan.daysPerWeek}</Typography>
            </InfoCard>
            <InfoCard icon={TimerRoundedIcon} label={t("contentManager.templates.infoEstimatedMinutes")}>
              <Typography sx={{ color: "#fff", fontWeight: 800, fontSize: 22 }}>
                {plan.estimatedMinutesPerSession ?? 30}
                <Typography component="span" variant="caption" sx={{ color: CM.textMuted, ml: 0.5, fontWeight: 600 }}>
                  {t("contentManager.detail.minutesUnit")}
                </Typography>
              </Typography>
            </InfoCard>
          </Box>

          {/* Nhịp tuần — cùng khối với thông tin kế hoạch, đúng như trang dựng kế hoạch. */}
          <Box sx={{ mt: 2.5, ...panelSx }}>
            <SectionTitle
              icon={CalendarMonthRoundedIcon}
              title={t("contentManager.rhythmRules.inPlanTitle")}
              caption={t("contentManager.rhythmRules.inPlanCaption", {
                level: getLevelLabel(plan.level) || "-",
                goal,
                days: plan.daysPerWeek,
              })}
            />
            {rhythm ? (
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 2 }}>
                {rhythmWeekdays.map((weekday, index) => (
                  <Box
                    key={`${weekday}-${index}`}
                    sx={{
                      px: 1.1,
                      py: 0.4,
                      borderRadius: "999px",
                      fontSize: 12,
                      fontWeight: 600,
                      color: "#C4B5FD",
                      bgcolor: "rgba(139,92,246,0.18)",
                      border: "1px solid rgba(167,139,250,0.38)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {t(`contentManager.rhythmRules.${WEEKDAY_LABEL_KEYS[weekday]}`)}
                  </Box>
                ))}
                <DarkPill tone="primary">
                  {t("contentManager.rhythmRules.colDuration")}: {rhythm.planDurationWeeks}
                </DarkPill>
                <DarkPill tone="primary">
                  {t("contentManager.rhythmRules.colMinutes")}: {rhythm.minutesPerSession}
                </DarkPill>
                <DarkPill tone={rhythm.active ? "success" : "danger"}>
                  {rhythm.active
                    ? t("contentManager.rhythmRules.active")
                    : t("contentManager.rhythmRules.inactive")}
                </DarkPill>
              </Stack>
            ) : (
              <Typography variant="body2" sx={{ mt: 2, color: CM.textMuted }}>
                {t("contentManager.rhythmRules.noRuleForPlan", {
                  level: getLevelLabel(plan.level) || "-",
                  days: plan.daysPerWeek,
                })}
              </Typography>
            )}
          </Box>
        </Box>
      </Card>

      {/* ============ PHẦN 2: NGÀY TẬP (trái) + CHI TIẾT BUỔI TẬP (phải) ============ */}
      <Box
        sx={{
          mt: 2.5,
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" },
          alignItems: "stretch",
        }}
      >
        <Box sx={{ ...panelSx, display: "flex", flexDirection: "column" }}>
          <SectionTitle
            icon={EventNoteRoundedIcon}
            title={t("contentManager.templates.weeklySchedule")}
            caption={t("contentManager.templates.weeklyScheduleMeta", { days: days.length, exercises: totalExercises })}
          />
          <Stack spacing={1} sx={{ mt: 2 }}>
            {days.map((day) => {
              const weekday = rhythmWeekdays[day.dayNumber - 1] || null;
              return (
                <Box
                  key={day.dayNumber}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    px: 1.5,
                    py: 1.1,
                    borderRadius: "12px",
                    border: `1px solid ${CM.border}`,
                    bgcolor: CM.surface,
                  }}
                >
                  <Typography
                    sx={{
                      color: CM.violetBright,
                      fontWeight: 800,
                      fontSize: 12,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      minWidth: { xs: 0, sm: 48 },
                    }}
                  >
                    {t("contentManager.templates.dayLabel", { count: day.dayNumber })}
                  </Typography>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ overflowWrap: "break-word", color: "#fff", fontWeight: 600 }}>
                      {contentText(day.workoutName, day.workoutNameVi)}
                    </Typography>
                    <Typography variant="caption" sx={{ color: CM.textDim }}>
                      {day.workoutCode} · {t("contentManager.templates.exercisesCount", { count: day.exerciseCount })}
                    </Typography>
                  </Box>
                  {weekday && (
                    <DarkPill tone="primary">
                      {t(`contentManager.rhythmRules.${WEEKDAY_LABEL_KEYS[weekday]}`)}
                    </DarkPill>
                  )}
                  <Box sx={{ display: { xs: "none", sm: "flex" } }}>
                    <StatusDot active={day.workoutActive} />
                  </Box>
                </Box>
              );
            })}
            {days.length === 0 && (
              <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
                {t("contentManager.templates.noWorkoutsScheduled")}
              </Typography>
            )}
          </Stack>
        </Box>

        <Box sx={{ ...panelSx, display: "flex", flexDirection: "column" }}>
          <SectionTitle
            icon={FitnessCenterRoundedIcon}
            title={t("contentManager.detail.systemWorkoutsForDayTitle")}
            caption={t("contentManager.detail.systemWorkoutsCaption", { level: getLevelLabel(plan.level) || t("contentManager.detail.level") })}
          />
          <Stack spacing={1} sx={{ mt: 2 }}>
            {days.map((day) => (
              <Box
                key={day.dayNumber}
                sx={{
                  px: 1.5,
                  py: 1.25,
                  borderRadius: "12px",
                  border: `1px solid ${CM.border}`,
                  bgcolor: CM.surface,
                }}
              >
                {/* Hàng 1: icon + tên buổi tập + nút View — tên có toàn bộ chiều rộng còn lại,
                    không bị cụm chip nhóm cơ chen ép thành từng chữ. */}
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
                  <Box
                    className="workout-row-mark"
                    aria-hidden="true"
                    sx={{
                      width: 32,
                      height: 32,
                      borderRadius: "9px",
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0,
                      color: "#c4b5fd",
                      bgcolor: "rgba(139,92,246,0.2)",
                      border: "1px solid rgba(167,139,250,0.3)",
                    }}
                  >
                    <FitnessCenterRoundedIcon sx={{ fontSize: 16 }} />
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ overflowWrap: "break-word", color: "#fff", fontWeight: 600, lineHeight: 1.4 }}>
                      {contentText(day.workoutName, day.workoutNameVi)}
                    </Typography>
                    <Typography variant="caption" sx={{ color: CM.textDim }}>
                      {t("contentManager.templates.dayLabel", { count: day.dayNumber })} · {day.workoutCode}
                    </Typography>
                  </Box>
                  <Button
                    component={RouterLink}
                    to={`${CONTENT_PATHS.workouts}/${encodeURIComponent(day.workoutCode)}`}
                    state={{
                      returnTo: `${CONTENT_PATHS.templates}/${encodeURIComponent(plan.code)}`,
                      returnLabel: t("contentManager.templates.backToDetailsLabel"),
                    }}
                    size="small"
                    variant="outlined"
                    sx={{ py: 0.25, px: 1.25, fontSize: 11.5, minWidth: 0, borderRadius: "8px", flexShrink: 0, whiteSpace: "nowrap" }}
                  >
                    {t("contentManager.templates.view")}
                  </Button>
                </Box>
                {/* Hàng 2: nhóm cơ — xuống dòng tự nhiên dưới tên buổi tập. */}
                <Stack
                  direction="row"
                  spacing={0.5}
                  flexWrap="wrap"
                  useFlexGap
                  sx={{ mt: 1, pl: { xs: 0, sm: 5.5 } }}
                >
                  {(day.targetMuscles || []).length
                    ? day.targetMuscles.map((muscle) => <DarkPill key={muscle} tone="primary">{muscleGroupLabel(muscle)}</DarkPill>)
                    : <Typography variant="caption" sx={{ color: CM.textDim }}>{t("contentManager.templates.noTargetMuscle")}</Typography>}
                </Stack>
              </Box>
            ))}
            {days.length === 0 && (
              <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
                {t("contentManager.templates.noWorkoutsScheduled")}
              </Typography>
            )}
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}
