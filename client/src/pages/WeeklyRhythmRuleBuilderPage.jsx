import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
  Alert, Box, Button, Card, Checkbox, Chip, CircularProgress, FormControlLabel, MenuItem,
  Stack, TextField, Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import SaveRoundedIcon from "@mui/icons-material/SaveRounded";
import { contentManagerApi } from "../api/contentManager";
import { useApiMutation, useApiQuery } from "../hooks";
import { useLevelNames } from "../useLevelNames";
import { CONTENT_PATHS, ContentPageHeader } from "../components/ContentShared";
import { CM } from "../theme-content";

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

export default function WeeklyRhythmRuleBuilderPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { code } = useParams();
  const isEdit = Boolean(code);
  const { levels, activeLevels } = useLevelNames();

  const [level, setLevel] = useState("");
  const [goal, setGoal] = useState("HEALTH");
  const [daysPerWeek, setDaysPerWeek] = useState(3);
  const [picked, setPicked] = useState(["MON", "WED", "FRI"]);
  const [durationWeeks, setDurationWeeks] = useState(4);
  const [minutesPerSession, setMinutesPerSession] = useState(30);
  const [active, setActive] = useState(true);

  const detailQuery = useApiQuery(
    () => (isEdit ? contentManagerApi.weeklyRhythmRule(code) : Promise.resolve(null)),
    { enabled: isEdit },
  );
  const detail = detailQuery.data;

  useEffect(() => {
    if (!detail) return;
    setLevel(detail.level || "");
    setGoal(detail.goal || "HEALTH");
    setDaysPerWeek(detail.daysPerWeek || 3);
    setPicked(detail.weekdays || []);
    setDurationWeeks(detail.planDurationWeeks || 4);
    setMinutesPerSession(detail.minutesPerSession || 30);
    setActive(detail.active !== false);
  }, [detail]);

  /** Số thứ đang chọn. */
  const selectedCount = picked.length;
  /** Số thứ đúng bằng số buổi/tuần — nếu lệch thì backend sẽ từ chối. */
  const matchesCount = selectedCount === daysPerWeek;

  const weekdayMask = useMemo(
    () => picked.reduce((mask, day) => mask | (1 << WEEKDAYS.indexOf(day)), 0),
    [picked],
  );

  const toggleDay = (day) => {
    setPicked((current) => (current.includes(day)
      ? current.filter((item) => item !== day)
      : [...current, day].sort((a, b) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b))));
  };

  const payload = {
    level,
    goal,
    daysPerWeek,
    weekdayMask,
    planDurationWeeks: durationWeeks,
    minutesPerSession,
    active,
  };

  const saveMutation = useApiMutation(
    () => (isEdit
      ? contentManagerApi.updateWeeklyRhythmRule(code, payload)
      : contentManagerApi.createWeeklyRhythmRule(payload)),
    {
      onSuccess: () => {
        navigate(CONTENT_PATHS.rhythmRules, {
          state: { successMessage: t("contentManager.rhythmRules.saved") },
        });
      },
    },
  );

  const canSave = Boolean(level) && matchesCount
    && daysPerWeek >= 1 && daysPerWeek <= 7
    && durationWeeks >= 1 && durationWeeks <= 52
    && minutesPerSession >= 10 && minutesPerSession <= 180;

  return (
    <Box sx={{ maxWidth: 980, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 } }}>
      <ContentPageHeader
        breadcrumb={[
          { labelKey: "nav.contentManagerRole", to: CONTENT_PATHS.dashboard },
          { labelKey: "nav.weeklyRhythmRules", to: CONTENT_PATHS.rhythmRules },
          { labelKey: isEdit ? "contentManager.rhythmRules.editRule" : "contentManager.rhythmRules.createRule" },
        ]}
        title={isEdit ? t("contentManager.rhythmRules.editRule") : t("contentManager.rhythmRules.createRule")}
        description={t("contentManager.rhythmRules.pageDescription")}
        action={(
          <Button
            component={RouterLink} to={CONTENT_PATHS.rhythmRules} variant="text"
            startIcon={<ArrowBackRoundedIcon />}
          >
            {t("contentManager.rhythmRules.back")}
          </Button>
        )}
      />

      {detailQuery.error && (
        <Alert severity="error" sx={{ mb: 2 }}>{detailQuery.error.message}</Alert>
      )}
      {saveMutation.error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => saveMutation.reset()}>
          {saveMutation.error.message}
        </Alert>
      )}

      {isEdit && detailQuery.isLoading ? (
        <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
          <CircularProgress size={24} />
        </Box>
      ) : (
        <Card sx={{ p: { xs: 2, sm: 3 }, mt: 2.5, bgcolor: "rgba(19,10,39,0.55)", border: `1px solid ${CM.border}` }}>
          <Stack spacing={3}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                select fullWidth label={t("contentManager.rhythmRules.formLevel")}
                value={level} onChange={(event) => setLevel(event.target.value)}
                error={!level}
                helperText={!level ? t("contentManager.rhythmRules.requiredLevel") : " "}
              >
                {(activeLevels.length ? activeLevels : levels).map((name) => (
                  <MenuItem key={name} value={name}>{name}</MenuItem>
                ))}
              </TextField>
              <TextField
                select fullWidth label={t("contentManager.rhythmRules.formGoal")}
                value={goal} onChange={(event) => setGoal(event.target.value)}
              >
                <MenuItem value="HEALTH">{t("contentManager.detail.goal_health")}</MenuItem>
                <MenuItem value="SKILLS">{t("contentManager.detail.goal_skills")}</MenuItem>
              </TextField>
            </Stack>

            <TextField
              select fullWidth label={t("contentManager.rhythmRules.formDaysPerWeek")}
              value={daysPerWeek} onChange={(event) => setDaysPerWeek(Number(event.target.value))}
            >
              {[1, 2, 3, 4, 5, 6, 7].map((value) => (
                <MenuItem key={value} value={value}>{value}</MenuItem>
              ))}
            </TextField>

            <Box>
              <Typography variant="subtitle2" sx={{ mb: 0.5, color: "#fff" }}>
                {t("contentManager.rhythmRules.formWeekdays")}
              </Typography>
              <Typography variant="caption" sx={{ color: CM.textDim, display: "block", mb: 1.5 }}>
                {t("contentManager.rhythmRules.weekdaysHint", { count: daysPerWeek })}
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {WEEKDAYS.map((day) => {
                  const checked = picked.includes(day);
                  return (
                    <FormControlLabel
                      key={day}
                      value={day}
                      control={<Checkbox checked={checked} onChange={() => toggleDay(day)} color="secondary" />}
                      label={t(`contentManager.rhythmRules.${WEEKDAY_LABEL_KEYS[day]}`)}
                      sx={{
                        m: 0,
                        px: 1.25,
                        py: 0.4,
                        border: `1px solid ${checked ? CM.violet : CM.border}`,
                        borderRadius: 2,
                        bgcolor: checked ? "rgba(139,92,246,0.14)" : "transparent",
                        "& .MuiFormControlLabel-label": { color: checked ? "#fff" : CM.textMuted, fontSize: 14 },
                      }}
                    />
                  );
                })}
              </Stack>
              {!matchesCount && (
                <Alert severity="warning" sx={{ mt: 1.5 }}>
                  {t("contentManager.rhythmRules.pickExactDays", { count: daysPerWeek, selected: selectedCount })}
                </Alert>
              )}
            </Box>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                type="number" fullWidth label={t("contentManager.rhythmRules.formDurationWeeks")}
                value={durationWeeks} onChange={(event) => setDurationWeeks(Number(event.target.value))}
                inputProps={{ min: 1, max: 52 }}
              />
              <TextField
                type="number" fullWidth label={t("contentManager.rhythmRules.formMinutesPerSession")}
                value={minutesPerSession} onChange={(event) => setMinutesPerSession(Number(event.target.value))}
                inputProps={{ min: 10, max: 180 }}
              />
            </Stack>

            <FormControlLabel
              control={<Checkbox checked={active} onChange={(event) => setActive(event.target.checked)} color="secondary" />}
              label={t("contentManager.rhythmRules.formActive")}
              sx={{ "& .MuiFormControlLabel-label": { color: CM.textMuted } }}
            />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems="center">
              <Chip
                icon={<CalendarMonthRoundedIcon />}
                label={picked.map((day) => t(`contentManager.rhythmRules.${WEEKDAY_LABEL_KEYS[day]}`)).join(", ")}
                variant="outlined"
                sx={{ color: CM.textMuted }}
              />
              <Box sx={{ flex: 1 }} />
              <Button
                variant="outlined" component={RouterLink} to={CONTENT_PATHS.rhythmRules}
              >
                {t("contentManager.rhythmRules.cancel")}
              </Button>
              <Button
                variant="contained" onClick={() => saveMutation.mutate()}
                disabled={!canSave || saveMutation.isPending}
                startIcon={saveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <SaveRoundedIcon />}
              >
                {saveMutation.isPending ? t("contentManager.rhythmRules.saving") : t("contentManager.rhythmRules.save")}
              </Button>
            </Stack>
          </Stack>
        </Card>
      )}
    </Box>
  );
}
