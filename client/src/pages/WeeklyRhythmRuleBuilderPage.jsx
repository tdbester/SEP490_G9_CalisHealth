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

/**
 * Số phút ước tính cho một buổi tập — CỐ ĐỊNH 4 mức, giống hệt Daily Training
 * Plan Template và câu hỏi khảo sát "How long is each training session?".
 * 60 = "60 minutes or more".
 */
const ESTIMATED_MINUTES_OPTIONS = [15, 30, 45, 60];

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
    && ESTIMATED_MINUTES_OPTIONS.includes(minutesPerSession);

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
            {/* Lưới 6 cột ở desktop:
                Hàng 1 -> Level / Goal / Training sessions per week (mỗi ô 2 cột).
                Hàng 2 -> Estimated minutes / Plan length in weeks (mỗi ô 3 cột = 50/50). */}
            <Box
              sx={{
                display: "grid",
                gap: { xs: 1.75, sm: 2 },
                gridTemplateColumns: {
                  xs: "minmax(0, 1fr)",
                  sm: "repeat(2, minmax(0, 1fr))",
                  md: "repeat(6, minmax(0, 1fr))",
                },
                alignItems: "stretch",
              }}
            >
              <TextField
                select
                fullWidth
                label={t("contentManager.rhythmRules.formLevel")}
                value={level} onChange={(event) => setLevel(event.target.value)}
                error={!level}
                helperText={!level ? t("contentManager.rhythmRules.requiredLevel") : " "}
                sx={{ gridColumn: { xs: "1 / -1", sm: "auto", md: "span 2" } }}
              >
                {(activeLevels.length ? activeLevels : levels).map((name) => (
                  <MenuItem key={name} value={name}>{name}</MenuItem>
                ))}
              </TextField>
              <TextField
                select
                fullWidth
                label={t("contentManager.rhythmRules.formGoal")}
                value={goal} onChange={(event) => setGoal(event.target.value)}
                helperText=" "
                sx={{ gridColumn: { xs: "1 / -1", sm: "auto", md: "span 2" } }}
              >
                <MenuItem value="HEALTH">{t("contentManager.detail.goal_health")}</MenuItem>
                <MenuItem value="SKILLS">{t("contentManager.detail.goal_skills")}</MenuItem>
              </TextField>
              <TextField
                select
                fullWidth
                label={t("contentManager.rhythmRules.formDaysPerWeek")}
                value={daysPerWeek}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setDaysPerWeek(next);
                  // Giam so buoi thi bo cac thu thua ra, de khong bi chan luu boi
                  // "phai chon dung N thu" ma khong ro ly do.
                  setPicked((current) => (current.length > next ? current.slice(0, next) : current));
                }}
                helperText=" "
                sx={{ gridColumn: { xs: "1 / -1", sm: "auto", md: "span 2" } }}
              >
                {[1, 2, 3, 4, 5, 6, 7].map((value) => (
                  <MenuItem key={value} value={value}>
                    {t("contentManager.detail.dayCount", { count: value })}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                fullWidth
                label={t("contentManager.rhythmRules.formMinutesPerSession")}
                value={minutesPerSession} onChange={(event) => setMinutesPerSession(Number(event.target.value))}
                helperText=" "
                sx={{ gridColumn: { xs: "1 / -1", sm: "auto", md: "span 3" } }}
              >
                {ESTIMATED_MINUTES_OPTIONS.map((value) => (
                  <MenuItem key={value} value={value}>
                    {t(`contentManager.detail.estimatedMinutes_${value}`)}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                type="number"
                fullWidth
                label={t("contentManager.rhythmRules.formDurationWeeks")}
                value={durationWeeks} onChange={(event) => setDurationWeeks(Number(event.target.value))}
                inputProps={{ min: 1, max: 52 }}
                // Giải thích rõ "số tuần": đây là vòng đời áp dụng của nhịp, hết số
                // tuần đó thì nhịp không còn dùng và member được mời làm lại khảo sát.
                helperText={t("contentManager.rhythmRules.durationWeeksHint", { count: durationWeeks || 1 })}
                sx={{ gridColumn: { xs: "1 / -1", sm: "auto", md: "span 3" } }}
              />
            </Box>

            <Box>
              <Typography variant="subtitle2" sx={{ mb: 0.5, color: "#fff" }}>
                {t("contentManager.rhythmRules.formWeekdays")}
              </Typography>
              <Typography variant="caption" sx={{ color: CM.textDim, display: "block", mb: 1.5 }}>
                {t("contentManager.rhythmRules.weekdaysHint", { count: daysPerWeek })}
              </Typography>
              {/* 7 o ngay trong tuan, deu nhau. Label co the co lai de "Wednesday"
                  khong tran ra ngoai o (tranh de chong chu khi o rong). */}
              <Box
                sx={{
                  display: "grid",
                  gap: { xs: 0.75, sm: 1 },
                  gridTemplateColumns: {
                    xs: "repeat(2, minmax(0, 1fr))",
                    sm: "repeat(4, minmax(0, 1fr))",
                    md: "repeat(7, minmax(0, 1fr))",
                  },
                }}
              >
                {WEEKDAYS.map((day) => {
                  const checked = picked.includes(day);
                  return (
                    <FormControlLabel
                      key={day}
                      value={day}
                      control={<Checkbox checked={checked} onChange={() => toggleDay(day)} color="secondary" size="small" />}
                      label={t(`contentManager.rhythmRules.${WEEKDAY_LABEL_KEYS[day]}`)}
                      sx={{
                        m: 0,
                        minWidth: 0,
                        px: { xs: 0.75, sm: 1 },
                        py: 0.5,
                        gap: 0.5,
                        justifyContent: "center",
                        border: `1px solid ${checked ? CM.violet : CM.border}`,
                        borderRadius: 2,
                        bgcolor: checked ? "rgba(139,92,246,0.14)" : "transparent",
                        "& .MuiFormControlLabel-label": {
                          color: checked ? "#fff" : CM.textMuted,
                          fontSize: { xs: 13, sm: 13.5 },
                          minWidth: 0,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        },
                      }}
                    />
                  );
                })}
              </Box>
              {!matchesCount && (
                <Alert severity="warning" sx={{ mt: 1.5 }}>
                  {t("contentManager.rhythmRules.pickExactDays", { count: daysPerWeek, selected: selectedCount })}
                </Alert>
              )}
            </Box>

            {/* Hang thao tac: chip ngay + nut Active o ben trai, Cancel/Save o ben phai. */}
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1.5}
              alignItems={{ xs: "stretch", sm: "center" }}
              sx={{ pt: 0.5 }}
            >
              <Chip
                icon={<CalendarMonthRoundedIcon />}
                label={picked.map((day) => t(`contentManager.rhythmRules.${WEEKDAY_LABEL_KEYS[day]}`)).join(", ")}
                variant="outlined"
                sx={{ color: CM.textMuted, alignSelf: { xs: "flex-start", sm: "auto" }, maxWidth: "100%" }}
              />
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.75,
                  px: 1.25,
                  py: 0.4,
                  borderRadius: 2,
                  border: `1px solid ${active ? CM.violet : CM.border}`,
                  bgcolor: active ? "rgba(139,92,246,0.14)" : "transparent",
                  alignSelf: { xs: "flex-start", sm: "auto" },
                }}
              >
                <Checkbox
                  checked={active}
                  onChange={(event) => setActive(event.target.checked)}
                  color="secondary"
                  size="small"
                  sx={{ p: 0.25 }}
                />
                <Typography
                  sx={{
                    color: active ? "#fff" : CM.textMuted,
                    fontSize: 13.5,
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    userSelect: "none",
                  }}
                >
                  {t("contentManager.rhythmRules.formActive")}
                </Typography>
              </Box>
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
