import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import {
  Alert, Box, Button, Card, CircularProgress, IconButton, InputAdornment, Menu, MenuItem, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField,
  Tooltip, Typography,
} from "@mui/material";
import { keyframes } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import MoreVertRoundedIcon from "@mui/icons-material/MoreVertRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import { contentManagerApi } from "../api/contentManager";
import { useApiMutation, useApiQuery } from "../hooks";
import usePageParam, { useListFilters } from "../hooks/usePageParam";
import { useLevelNames } from "../useLevelNames";
import { CONTENT_PATHS, ContentPageHeader, DarkPill, SummaryCard } from "../components/ContentShared";
import ListPagination from "../components/ListPagination";
import { CM } from "../theme-content";
import "./WorkoutListPage.css";

const rise = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
`;
const enter = (delay = 0) => ({
  animation: `${rise} .45s ease-out ${delay}ms both`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});

const BREADCRUMB = [
  { labelKey: "nav.contentManagerRole", to: CONTENT_PATHS.dashboard },
  { labelKey: "nav.weeklyRhythmRules" },
];

/** Thứ trong tuần theo thứ tự tự nhiên — bit 0..6 trong weekdayMask. */
const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

const COLUMN_WIDTHS = ["16%", "9%", "8%", "24%", "8%", "9%", "13%", "13%"];

/** Số dòng mỗi trang — giống /admin/users để các bảng phân trang đồng nhất. */
const PAGE_SIZE = 10;

function goalLabel(goal, t) {
  const value = String(goal || "HEALTH").toUpperCase();
  return value === "SKILLS"
    ? t("contentManager.detail.goal_skills")
    : t("contentManager.detail.goal_health");
}

export default function WeeklyRhythmRuleListPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const routedSuccess = location.state?.successMessage;
  const [successMessage, setSuccessMessage] = useState(routedSuccess || null);
  // Bộ lọc nằm trong URL để quay lại từ màn sửa không bị mất.
  const { filters, setFilter } = useListFilters({
    q: "", status: "all", level: "all", goal: "all", days: "all", weekday: "all", weeks: "all", minutes: "all",
  });
  const search = filters.q;
  const status = filters.status;
  const level = filters.level;
  const goal = filters.goal;
  const daysPerWeek = filters.days;
  const weekday = filters.weekday;
  const planWeeks = filters.weeks;
  const minutesPerSession = filters.minutes;
  const [page, setPage] = usePageParam();
  const [menu, setMenu] = useState({ anchor: null, rule: null });
  const { levels: levelNames, levelTone } = useLevelNames();

  const { data, isLoading, error, isFetching, refetch, setData } =
    useApiQuery(() => contentManagerApi.weeklyRhythmRules());
  const replace = (updated) => setData((current) => (Array.isArray(current)
    ? current.map((item) => (item.code === updated.code ? updated : item)) : current));
  const statusMutation = useApiMutation(
    ({ code, active }) => contentManagerApi.updateWeeklyRhythmRuleStatus(code, active),
    { onSuccess: replace },
  );
  const deleteMutation = useApiMutation(
    (code) => contentManagerApi.deleteWeeklyRhythmRule(code),
    {
      onSuccess: (_, code) => setData((current) => (Array.isArray(current)
        ? current.filter((item) => item.code !== code) : current)),
    },
  );

  useEffect(() => {
    if (!routedSuccess) return;
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [routedSuccess, navigate, location.pathname, location.search]);

  const rules = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const activeCount = rules.filter((item) => item.active).length;
  // Lựa chọn của các bộ lọc mới lấy từ dữ liệu thật thay vì hardcode.
  const uniqueSorted = (values) => [...new Set(values)].sort((a, b) => a - b);
  const daysOptions = useMemo(
    () => uniqueSorted(rules.map((item) => Number(item.daysPerWeek)).filter((n) => Number.isFinite(n) && n > 0)),
    [rules],
  );
  const weeksOptions = useMemo(
    () => uniqueSorted(rules.map((item) => Number(item.planDurationWeeks)).filter((n) => Number.isFinite(n) && n > 0)),
    [rules],
  );
  const minutesOptions = useMemo(
    () => uniqueSorted(rules.map((item) => Number(item.minutesPerSession)).filter((n) => Number.isFinite(n) && n > 0)),
    [rules],
  );
  // Thứ tập: rule lưu mask + danh sách tên thứ, gom lại thành các thứ đang có.
  const weekdayOptions = useMemo(() => {
    const seen = new Map();
    rules.forEach((item) => {
      (Array.isArray(item.weekdays) ? item.weekdays : []).forEach((name) => {
        const key = String(name || "").toUpperCase();
        if (key && !seen.has(key)) seen.set(key, name);
      });
    });
    return [...seen.entries()];
  }, [rules]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rules.filter((item) =>
      (!term || item.code?.toLowerCase().includes(term))
      && (status === "all" || (status === "active" ? item.active : !item.active))
      && (level === "all" || String(item.level || "").toLowerCase() === level)
      && (goal === "all" || String(item.goal || "HEALTH").toUpperCase() === goal)
      && (daysPerWeek === "all" || Number(item.daysPerWeek) === Number(daysPerWeek))
      && (weekday === "all"
        || (Array.isArray(item.weekdays)
          && item.weekdays.some((name) => String(name || "").toUpperCase() === weekday)))
      && (planWeeks === "all" || Number(item.planDurationWeeks) === Number(planWeeks))
      && (minutesPerSession === "all" || Number(item.minutesPerSession) === Number(minutesPerSession)));
  }, [rules, search, status, level, goal, daysPerWeek, weekday, planWeeks, minutesPerSession]);
  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / PAGE_SIZE) - 1));
  const rows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const closeMenu = () => setMenu({ anchor: null, rule: null });
  const resetPage = (key) => (event) => setFilter(key, event.target.value);
  const headSx = {
    bgcolor: "rgba(19,10,39,0.85)", color: CM.textMuted, fontWeight: 700, fontSize: 11,
    textTransform: "uppercase", letterSpacing: 0.6, whiteSpace: "nowrap", py: 1.5,
  };

  return (
    <Box className="workout-list-page" sx={{ maxWidth: 1280, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 } }}>
      {successMessage && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccessMessage(null)}>{successMessage}</Alert>
      )}

      <ContentPageHeader
        breadcrumb={BREADCRUMB}
        guideId="cm-rhythm-header"
        title={t("contentManager.rhythmRules.pageTitle")}
        description={t("contentManager.rhythmRules.pageDescription")}
        action={(
          <Button component={RouterLink} to={`${CONTENT_PATHS.rhythmRules}/new`} variant="contained" startIcon={<AddRoundedIcon />}>
            {t("contentManager.rhythmRules.createRule")}
          </Button>
        )}
      />

      <Box component="section" aria-label={t("contentManager.rhythmRules.summary")} sx={{ mt: 2.5, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" } }}>
        <Box sx={enter(0)}><SummaryCard label={t("contentManager.rhythmRules.allRules")} count={rules.length} detail={t("contentManager.rhythmRules.rules")} /></Box>
        <Box sx={enter(80)}><SummaryCard label={t("contentManager.rhythmRules.active")} tone="success" count={activeCount} detail={t("contentManager.rhythmRules.rules")} /></Box>
        <Box sx={enter(160)}><SummaryCard label={t("contentManager.rhythmRules.inactive")} tone="error" count={rules.length - activeCount} detail={t("contentManager.rhythmRules.rules")} /></Box>
      </Box>

      <Card sx={{ mt: 2.5, overflow: "hidden", ...enter(220) }} data-guide="cm-rhythm-list">
        {/* Hàng 1: ô tìm kiếm đứng một mình cho dễ gõ. */}
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ p: 1.5, pb: 0 }}>
          <TextField
            size="small" fullWidth value={search} onChange={resetPage("q")}
            placeholder={t("contentManager.rhythmRules.searchPlaceholder")} inputProps={{ "aria-label": t("contentManager.rhythmRules.searchAria") }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" color="disabled" /></InputAdornment> }}
            sx={{ flex: 1, minWidth: 0 }}
          />
          <Tooltip title={t("contentManager.rhythmRules.refresh")}>
            <span>
              <IconButton onClick={() => refetch()} disabled={isFetching} aria-label={t("contentManager.rhythmRules.refreshAria")} sx={{ border: 1, borderColor: "divider", borderRadius: 2 }}>
                {isFetching ? <CircularProgress size={18} /> : <RefreshRoundedIcon fontSize="small" />}
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
        {/* Hàng 2: các bộ lọc tự xuống dòng nên không tràn màn hình. */}
        <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1.5} alignItems="center" sx={{ p: 1.5, borderBottom: `1px solid ${CM.border}` }}>
          <TextField select size="small" value={status} onChange={resetPage("status")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.rhythmRules.filterByStatus") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.rhythmRules.allStatus")}</MenuItem>
            <MenuItem value="active">{t("contentManager.rhythmRules.active")}</MenuItem>
            <MenuItem value="inactive">{t("contentManager.rhythmRules.inactive")}</MenuItem>
          </TextField>
          <TextField select size="small" value={level} onChange={resetPage("level")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.rhythmRules.filterByLevel") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.rhythmRules.allLevels")}</MenuItem>
            {levelNames.map((name) => <MenuItem key={name} value={name.toLowerCase()}>{name}</MenuItem>)}
          </TextField>
          <TextField select size="small" value={goal} onChange={resetPage("goal")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.rhythmRules.filterByGoal") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.rhythmRules.allGoals")}</MenuItem>
            <MenuItem value="HEALTH">{t("contentManager.detail.goal_health")}</MenuItem>
            <MenuItem value="SKILLS">{t("contentManager.detail.goal_skills")}</MenuItem>
          </TextField>
          {/* Số ngày/tuần, thứ tập, số tuần áp dụng và số phút/buổi của rule. */}
          <TextField select size="small" value={daysPerWeek} onChange={resetPage("days")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.rhythmRules.filterByDaysPerWeek") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.rhythmRules.allDaysPerWeek")}</MenuItem>
            {daysOptions.map((days) => (
              <MenuItem key={days} value={String(days)}>{t("contentManager.rhythmRules.daysPerWeekOption", { count: days })}</MenuItem>
            ))}
          </TextField>
          <TextField select size="small" value={weekday} onChange={resetPage("weekday")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.rhythmRules.filterByWeekday") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.rhythmRules.allWeekdays")}</MenuItem>
            {weekdayOptions.map(([key, label]) => (
              <MenuItem key={key} value={key}>{label}</MenuItem>
            ))}
          </TextField>
          <TextField select size="small" value={planWeeks} onChange={resetPage("weeks")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.rhythmRules.filterByPlanDurationWeeks") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.rhythmRules.allPlanDurationWeeks")}</MenuItem>
            {weeksOptions.map((weeks) => (
              <MenuItem key={weeks} value={String(weeks)}>{t("contentManager.rhythmRules.planDurationWeeksOption", { count: weeks })}</MenuItem>
            ))}
          </TextField>
          <TextField select size="small" value={minutesPerSession} onChange={resetPage("minutes")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.rhythmRules.filterByMinutesPerSession") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.rhythmRules.allMinutesPerSession")}</MenuItem>
            {minutesOptions.map((minutes) => (
              <MenuItem key={minutes} value={String(minutes)}>{t("contentManager.rhythmRules.minutesPerSessionOption", { count: minutes })}</MenuItem>
            ))}
          </TextField>
        </Stack>

        {(statusMutation.error || deleteMutation.error) && (
          <Alert severity="error" sx={{ m: 2 }} onClose={() => { statusMutation.reset(); deleteMutation.reset(); }}>
            {(deleteMutation.error || statusMutation.error).message}
          </Alert>
        )}

        {isLoading ? (
          <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
            <Stack spacing={1.5} alignItems="center"><CircularProgress size={24} /><Typography variant="body2" color="text.secondary">{t("contentManager.rhythmRules.loading")}</Typography></Stack>
          </Box>
        ) : error ? (
          <Box sx={{ py: 6, px: 2 }}>
            <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => refetch()}>{t("contentManager.rhythmRules.tryAgain")}</Button>}>
              {t("contentManager.rhythmRules.loadFailed", { message: error.message })}
            </Alert>
          </Box>
        ) : (
          <>
            <TableContainer className="staff-card-table" data-card-labels="colLevel,colGoal,colDaysPerWeek,colWeekdays,colDuration,colMinutes,colStatus,colAction">
              <Table size="small" sx={{
                minWidth: 1080, tableLayout: "fixed",
                "& th, & td": { textAlign: "center", verticalAlign: "middle", px: 1.5 },
                "& th:first-of-type, & td:first-of-type": { textAlign: "left", pl: 3 },
              }}>
                <colgroup>
                  {COLUMN_WIDTHS.map((width, index) => <col key={index} style={{ width }} />)}
                </colgroup>
                <TableHead>
                  <TableRow sx={{ "& th": headSx }}>
                    <TableCell>{t("contentManager.rhythmRules.colLevel")}</TableCell>
                    <TableCell>{t("contentManager.rhythmRules.colGoal")}</TableCell>
                    <TableCell>{t("contentManager.rhythmRules.colDaysPerWeek")}</TableCell>
                    <TableCell>{t("contentManager.rhythmRules.colWeekdays")}</TableCell>
                    <TableCell>{t("contentManager.rhythmRules.colDuration")}</TableCell>
                    <TableCell>{t("contentManager.rhythmRules.colMinutes")}</TableCell>
                    <TableCell>{t("contentManager.rhythmRules.colStatus")}</TableCell>
                    <TableCell>{t("contentManager.rhythmRules.colAction")}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((item, idx) => (
                    <TableRow key={item.code} hover sx={{ "& td": { borderColor: CM.border, py: 1.5 }, "&:hover": { bgcolor: "rgba(139,92,246,0.06)" }, ...enter(240 + idx * 25) }}>
                      <TableCell>
                        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                          <Box className="workout-row-mark" aria-hidden="true"><CalendarMonthRoundedIcon /></Box>
                          <Box sx={{ minWidth: 0, textAlign: "left" }}>
                            {/* Tên trình độ không được bẻ giữa từ ("Advanc/ed"): giữ
                                nguyên một dòng, cột đã được nới rộng cho vừa. */}
                            <Typography variant="body2" fontWeight={600} sx={{ whiteSpace: "nowrap", color: "#fff" }}>{item.level}</Typography>
                            <Typography variant="caption" sx={{ color: CM.textDim }}>{item.code}</Typography>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell data-cell="goal"><DarkPill tone={item.goal === "SKILLS" ? "teal" : "sky"}>{goalLabel(item.goal, t)}</DarkPill></TableCell>
                      <TableCell data-cell="days"><Typography sx={{ color: "#fff", fontSize: 18, fontWeight: 700, lineHeight: 1.2 }}>{item.daysPerWeek}</Typography></TableCell>
                      <TableCell data-cell="weekdays">
                        <Stack direction="row" spacing={0.5} justifyContent="center" flexWrap="wrap">
                          {(item.weekdays || []).map((day) => (
                            <DarkPill key={day} tone="primary">
                              {t(`contentManager.rhythmRules.weekday${day.charAt(0)}${day.slice(1).toLowerCase()}`)}
                            </DarkPill>
                          ))}
                        </Stack>
                      </TableCell>
                      <TableCell data-cell="duration"><Typography sx={{ color: "#fff", fontSize: 14, fontWeight: 600 }}>{item.planDurationWeeks}</Typography></TableCell>
                      <TableCell data-cell="minutes"><Typography sx={{ color: "#fff", fontSize: 14, fontWeight: 600 }}>{item.minutesPerSession}</Typography></TableCell>
                      <TableCell data-cell="status">
                        <Stack direction="row" spacing={0.75} alignItems="center" justifyContent="center">
                          <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: item.active ? CM.green : CM.pink }} />
                          <Typography variant="caption" sx={{ color: item.active ? CM.green : CM.pink, fontWeight: 600 }}>
                            {item.active ? t("contentManager.rhythmRules.active") : t("contentManager.rhythmRules.inactive")}
                          </Typography>
                        </Stack>
                      </TableCell>
                      <TableCell data-cell="actions">
                        <Stack direction="row" spacing={0.5} justifyContent="center" alignItems="center">
                          <Button component={RouterLink} to={`${CONTENT_PATHS.rhythmRules}/${encodeURIComponent(item.code)}/edit`} size="small" variant="outlined" sx={{ py: 0.25, px: 1.25, fontSize: 11.5, minWidth: 0, borderRadius: "8px" }}>
                            {t("contentManager.rhythmRules.edit")}
                          </Button>
                          <IconButton size="small" aria-label={t("contentManager.rhythmRules.moreActions", { name: item.level })} onClick={(event) => setMenu({ anchor: event.currentTarget, rule: item })}>
                            <MoreVertRoundedIcon fontSize="small" />
                          </IconButton>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="staff-card-table-empty" sx={{ py: 6 }}>
                        <Stack alignItems="center" spacing={1}>
                          <CalendarMonthRoundedIcon sx={{ fontSize: { xs: 24, md: 44 }, color: CM.textDim, opacity: 0.4 }} />
                          <Typography variant="body2" color="text.secondary">
                            {rules.length ? t("contentManager.rhythmRules.noMatch") : t("contentManager.rhythmRules.empty")}
                          </Typography>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <ListPagination
              page={safePage}
              pageSize={PAGE_SIZE}
              count={filtered.length}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Menu anchorEl={menu.anchor} open={Boolean(menu.anchor)} onClose={closeMenu}>
        <MenuItem component={RouterLink} to={menu.rule ? `${CONTENT_PATHS.rhythmRules}/${encodeURIComponent(menu.rule.code)}/edit` : "#"} onClick={closeMenu}>
          {t("contentManager.rhythmRules.viewDetails")}
        </MenuItem>
        <MenuItem
          disabled={statusMutation.isPending}
          onClick={() => { const item = menu.rule; closeMenu(); if (item) statusMutation.mutate({ code: item.code, active: !item.active }); }}
        >
          {menu.rule?.active ? t("contentManager.rhythmRules.setInactive") : t("contentManager.rhythmRules.setActive")}
        </MenuItem>
        <MenuItem
          disabled={deleteMutation.isPending} sx={{ color: "error.main" }}
          onClick={() => {
            const item = menu.rule; closeMenu();
            if (item && window.confirm(t("contentManager.rhythmRules.deleteConfirm"))) deleteMutation.mutate(item.code);
          }}
        >
          <DeleteOutlineRoundedIcon fontSize="small" sx={{ mr: 1 }} />{t("contentManager.rhythmRules.delete")}
        </MenuItem>
      </Menu>
    </Box>
  );
}
