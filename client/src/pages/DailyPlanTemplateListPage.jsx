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
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import EventNoteRoundedIcon from "@mui/icons-material/EventNoteRounded";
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
import { getLevelLabel } from "../utils/levelLabel";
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
  { labelKey: "nav.dailyTrainingPlans" },
];

// Fixed widths: Name, Level, Goal, Type, Days/week, Minutes/session, Status, Action.
const COLUMN_WIDTHS = ["23%", "11%", "11%", "12%", "10%", "11%", "10%", "12%"];

/** Số dòng mỗi trang — giống /admin/users để các bảng phân trang đồng nhất. */
const PAGE_SIZE = 10;

export function StatusDot({ active }) {
  const { t } = useTranslation();
  return (
    <Stack direction="row" spacing={0.75} alignItems="center">
      <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: active ? CM.green : CM.pink }} />
      <Typography variant="caption" sx={{ color: active ? CM.green : CM.pink, fontWeight: 600 }}>
        {active ? t("contentManager.templates.active") : t("contentManager.templates.inactive")}
      </Typography>
    </Stack>
  );
}

function planType(days, t) {
  const types = new Set((days || []).flatMap((day) => day.workoutTypes || []).map((type) => String(type).toUpperCase()));
  if (types.has("FLEX") || (types.has("HEALTH") && types.has("SKILL"))) return t("contentManager.templates.typeFlex");
  if (types.has("HEALTH")) return t("contentManager.templates.typeHealth");
  if (types.has("SKILL")) return t("contentManager.templates.typeSkill");
  return t("contentManager.templates.typeFlex");
}

/** Nhãn mục tiêu của kế hoạch (HEALTH / SKILLS); template cũ coi như HEALTH. */
function goalLabel(goal, t) {
  const value = String(goal || "HEALTH").toUpperCase();
  return value === "SKILLS"
    ? t("contentManager.detail.goal_skills")
    : t("contentManager.detail.goal_health");
}

export default function DailyPlanTemplateListPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const routedSuccess = location.state?.successMessage;
  const [successMessage, setSuccessMessage] = useState(routedSuccess || null);
  // Bộ lọc nằm trong URL để quay lại từ màn sửa không bị mất.
  const { filters, setFilter } = useListFilters({
    q: "", status: "all", level: "all", goal: "all", days: "all", minutes: "all",
  });
  const search = filters.q;
  const status = filters.status;
  const level = filters.level;
  const goal = filters.goal;
  const daysPerWeek = filters.days;
  const minutesPerSession = filters.minutes;
  const [page, setPage] = usePageParam();
  const [menu, setMenu] = useState({ anchor: null, template: null });
  const { levels: levelNames, levelTone } = useLevelNames();

  const { data, isLoading, error, isFetching, refetch, setData } = useApiQuery(() => contentManagerApi.dailyPlanTemplates());
  const replace = (updated) => setData((current) => (Array.isArray(current)
    ? current.map((item) => (item.code === updated.code ? updated : item)) : current));
  const statusMutation = useApiMutation(
    ({ code, active }) => contentManagerApi.updateDailyPlanTemplateStatus(code, active),
    { onSuccess: replace },
  );
  const deleteMutation = useApiMutation(
    (code) => contentManagerApi.deleteDailyPlanTemplate(code),
    { onSuccess: (_, code) => setData((current) => (Array.isArray(current) ? current.filter((item) => item.code !== code) : current)) },
  );

  useEffect(() => {
    if (!routedSuccess) return;
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [routedSuccess, navigate, location.pathname, location.search]);

  const templates = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const activeCount = templates.filter((item) => item.active).length;
  // Lựa chọn của 2 bộ lọc mới lấy từ chính dữ liệu (không hardcode 3/4/5 ngày
  // hay 30/45 phút) để luôn khớp với seed hiện có.
  const daysOptions = useMemo(
    () => [...new Set(templates.map((item) => Number(item.daysPerWeek)).filter((n) => Number.isFinite(n) && n > 0))].sort((a, b) => a - b),
    [templates],
  );
  const minutesOptions = useMemo(
    () => [...new Set(templates.map((item) => Number(item.estimatedMinutesPerSession)).filter((n) => Number.isFinite(n) && n > 0))].sort((a, b) => a - b),
    [templates],
  );
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return templates.filter((item) =>
      (!term || item.name?.toLowerCase().includes(term) || item.code?.toLowerCase().includes(term))
      && (status === "all" || (status === "active" ? item.active : !item.active))
      && (level === "all" || String(item.level || "").toLowerCase() === level)
      && (goal === "all" || String(item.goal || "HEALTH").toUpperCase() === goal)
      && (daysPerWeek === "all" || Number(item.daysPerWeek) === Number(daysPerWeek))
      && (minutesPerSession === "all" || Number(item.estimatedMinutesPerSession) === Number(minutesPerSession)));
  }, [templates, search, status, level, goal, daysPerWeek, minutesPerSession]);
  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / PAGE_SIZE) - 1));
  const rows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const closeMenu = () => setMenu({ anchor: null, template: null });
  const resetPage = (key) => (event) => setFilter(key, event.target.value);
  const headSx = { bgcolor: "rgba(19,10,39,0.85)", color: CM.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.6, whiteSpace: "nowrap", py: 1.5 };

  return (
    <Box className="workout-list-page" sx={{ maxWidth: 1280, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 } }}>
      {successMessage && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccessMessage(null)}>{successMessage}</Alert>
      )}

      <ContentPageHeader
        breadcrumb={BREADCRUMB}
        guideId="cm-templates-header"
        title={t("contentManager.templates.pageTitle")}
        description={t("contentManager.templates.pageDescription")}
        action={(
          <Button component={RouterLink} to={`${CONTENT_PATHS.templates}/new`} variant="contained" startIcon={<AddRoundedIcon />}>
            {t("contentManager.templates.createPlan")}
          </Button>
        )}
      />

      <Box component="section" aria-label={t("contentManager.templates.summary")} sx={{ mt: 2.5, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" } }}>
        <Box sx={enter(0)}><SummaryCard label={t("contentManager.templates.allPlans")} count={templates.length} detail={t("contentManager.templates.templates")} /></Box>
        <Box sx={enter(80)}><SummaryCard label={t("contentManager.templates.active")} tone="success" count={activeCount} detail={t("contentManager.templates.templates")} /></Box>
        <Box sx={enter(160)}><SummaryCard label={t("contentManager.templates.inactive")} tone="error" count={templates.length - activeCount} detail={t("contentManager.templates.templates")} /></Box>
      </Box>

      <Card sx={{ mt: 2.5, overflow: "hidden", ...enter(220) }} data-guide="cm-templates-list">
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ xs: "stretch", md: "center" }} sx={{ p: 1.5, borderBottom: `1px solid ${CM.border}` }}>
          <TextField
            size="small" fullWidth value={search} onChange={resetPage("q")}
            placeholder={t("contentManager.templates.searchPlaceholder")} inputProps={{ "aria-label": t("contentManager.templates.searchAria") }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" color="disabled" /></InputAdornment> }}
            sx={{ flex: 1, minWidth: { xs: 0, sm: 200 } }}
          />
          <TextField select size="small" value={status} onChange={resetPage("status")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.templates.filterByStatus") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.templates.allStatus")}</MenuItem>
            <MenuItem value="active">{t("contentManager.templates.active")}</MenuItem>
            <MenuItem value="inactive">{t("contentManager.templates.inactive")}</MenuItem>
          </TextField>
          <TextField select size="small" value={level} onChange={resetPage("level")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.templates.filterByLevel") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.templates.allLevels")}</MenuItem>
            {levelNames.map((name) => <MenuItem key={name} value={name.toLowerCase()}>{getLevelLabel(name)}</MenuItem>)}
          </TextField>
          <TextField select size="small" value={goal} onChange={resetPage("goal")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.templates.filterByGoal") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.templates.allGoals")}</MenuItem>
            <MenuItem value="HEALTH">{t("contentManager.detail.goal_health")}</MenuItem>
            <MenuItem value="SKILLS">{t("contentManager.detail.goal_skills")}</MenuItem>
          </TextField>
          {/* Số ngày tập mỗi tuần (daysPerWeek) và số phút mỗi buổi (estimatedMinutesPerSession). */}
          <TextField select size="small" value={daysPerWeek} onChange={resetPage("days")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.templates.filterByDaysPerWeek") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.templates.allDaysPerWeek")}</MenuItem>
            {daysOptions.map((days) => (
              <MenuItem key={days} value={String(days)}>
                {t("contentManager.templates.daysPerWeekOption", { count: days })}
              </MenuItem>
            ))}
          </TextField>
          <TextField select size="small" value={minutesPerSession} onChange={resetPage("minutes")} SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.templates.filterByMinutesPerSession") } }} sx={{ minWidth: { xs: 0, sm: 125 } }}>
            <MenuItem value="all">{t("contentManager.templates.allMinutesPerSession")}</MenuItem>
            {minutesOptions.map((minutes) => (
              <MenuItem key={minutes} value={String(minutes)}>
                {t("contentManager.templates.minutesPerSessionOption", { count: minutes })}
              </MenuItem>
            ))}
          </TextField>
          <Tooltip title={t("contentManager.templates.refresh")}>
            <span>
              <IconButton onClick={() => refetch()} disabled={isFetching} aria-label={t("contentManager.templates.refreshAria")} sx={{ border: 1, borderColor: "divider", borderRadius: 2 }}>
                {isFetching ? <CircularProgress size={18} /> : <RefreshRoundedIcon fontSize="small" />}
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        {(statusMutation.error || deleteMutation.error) && (
          <Alert severity="error" sx={{ m: 2 }} onClose={() => { statusMutation.reset(); deleteMutation.reset(); }}>
            {(deleteMutation.error || statusMutation.error).message}
          </Alert>
        )}

        {isLoading ? (
          <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
            <Stack spacing={1.5} alignItems="center"><CircularProgress size={24} /><Typography variant="body2" color="text.secondary">{t("contentManager.templates.loading")}</Typography></Stack>
          </Box>
        ) : error ? (
          <Box sx={{ py: 6, px: 2 }}>
            <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => refetch()}>{t("contentManager.templates.tryAgain")}</Button>}>
              {t("contentManager.templates.loadFailed", { message: error.message })}
            </Alert>
          </Box>
        ) : (
          <>
            <TableContainer className="staff-card-table">
              <Table size="small" sx={{
                minWidth: 960, tableLayout: "fixed",
                "& th, & td": { textAlign: "center", verticalAlign: "middle", px: 1.5 },
                // Name column is left-aligned while the compact metadata stays centred.
                "& th:first-of-type, & td:first-of-type": { textAlign: "left", pl: 3 },
                "& td:first-of-type > .MuiStack-root": { justifyContent: "flex-start" },
              }}>
                <colgroup>
                  {COLUMN_WIDTHS.map((width, index) => <col key={index} style={{ width }} />)}
                </colgroup>
                <TableHead>
                  <TableRow sx={{ "& th": headSx }}>
                    <TableCell>{t("contentManager.templates.colName")}</TableCell>
                    <TableCell>{t("contentManager.templates.colLevel")}</TableCell>
                    <TableCell>{t("contentManager.templates.colGoal")}</TableCell>
                    <TableCell>{t("contentManager.templates.colType")}</TableCell>
                    <TableCell>{t("contentManager.templates.colDaysPerWeek")}</TableCell>
                    <TableCell>{t("contentManager.templates.colMinutesPerSession")}</TableCell>
                    <TableCell>{t("contentManager.templates.colStatus")}</TableCell>
                    <TableCell>{t("contentManager.templates.colAction")}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((item, idx) => (
                    <TableRow key={item.code} hover sx={{ "& td": { borderColor: CM.border, py: 1.5 }, "&:hover": { bgcolor: "rgba(139,92,246,0.06)" }, ...enter(240 + idx * 25) }}>
                      <TableCell>
                        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                          <Box className="workout-row-mark" aria-hidden="true"><EventNoteRoundedIcon /></Box>
                          <Box sx={{ minWidth: 0, textAlign: "left" }}>
                            <Typography variant="body2" fontWeight={600}  sx={{ overflowWrap: "anywhere", color: "#fff" }}>{item.name}</Typography>
                            <Typography variant="caption" sx={{ color: CM.textDim }}>{item.code}</Typography>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell><DarkPill tone={levelTone(item.level)}>{getLevelLabel(item.level) || "—"}</DarkPill></TableCell>
                      <TableCell><DarkPill tone={item.goal === "SKILLS" ? "teal" : "sky"}>{goalLabel(item.goal, t)}</DarkPill></TableCell>
                      <TableCell><DarkPill tone="primary">{planType(item.days, t)}</DarkPill></TableCell>
                      <TableCell><Typography sx={{ color: "#fff", fontSize: 18, fontWeight: 700, lineHeight: 1.2 }}>{item.daysPerWeek}</Typography></TableCell>
                      <TableCell>
                        <DarkPill tone="teal">
                          {t("contentManager.detail.estimatedMinutesPill", { minutes: item.estimatedMinutesPerSession ?? 30 })}
                        </DarkPill>
                      </TableCell>
                      <TableCell><Box sx={{ display: "flex", justifyContent: "center" }}><StatusDot active={item.active} /></Box></TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} justifyContent="center" alignItems="center" flexWrap="wrap">
                          <Button component={RouterLink} to={`${CONTENT_PATHS.templates}/${encodeURIComponent(item.code)}`} size="small" variant="outlined" sx={{ py: 0.25, px: 1.25, fontSize: 11.5, minWidth: 0, borderRadius: "8px" }}>
                            {t("contentManager.templates.view")}
                          </Button>
                          <IconButton size="small" aria-label={t("contentManager.templates.moreActions", { name: item.name })} onClick={(event) => setMenu({ anchor: event.currentTarget, template: item })}>
                            <MoreVertRoundedIcon fontSize="small" />
                          </IconButton>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} sx={{ py: 6 }}>
                        <Stack alignItems="center" spacing={1}>
                          <EventNoteRoundedIcon sx={{ fontSize: { xs: 24, md: 44 }, color: CM.textDim, opacity: 0.4 }} />
                          <Typography variant="body2" color="text.secondary">
                            {templates.length ? t("contentManager.templates.noMatch") : t("contentManager.templates.empty")}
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
        <MenuItem component={RouterLink} to={menu.template ? `${CONTENT_PATHS.templates}/${encodeURIComponent(menu.template.code)}` : "#"} onClick={closeMenu}>
          {t("contentManager.templates.viewDetails")}
        </MenuItem>
        <MenuItem
          disabled={statusMutation.isPending}
          onClick={() => { const item = menu.template; closeMenu(); if (item) statusMutation.mutate({ code: item.code, active: !item.active }); }}
        >
          {menu.template?.active ? t("contentManager.templates.setInactive") : t("contentManager.templates.setActive")}
        </MenuItem>
        <MenuItem
          disabled={deleteMutation.isPending} sx={{ color: "error.main" }}
          onClick={() => {
            const item = menu.template; closeMenu();
            if (item && window.confirm(t("contentManager.templates.deleteConfirm", { name: item.name }))) deleteMutation.mutate(item.code);
          }}
        >
          <DeleteOutlineRoundedIcon fontSize="small" sx={{ mr: 1 }} />{t("contentManager.templates.delete")}
        </MenuItem>
      </Menu>
    </Box>
  );
}
