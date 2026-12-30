import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { keyframes } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import FitnessCenterRoundedIcon from "@mui/icons-material/FitnessCenterRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import MoreVertRoundedIcon from "@mui/icons-material/MoreVertRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import { contentManagerApi } from "../api/contentManager";
import { useApiMutation, useApiQuery } from "../hooks";
import usePageParam, { useListFilters, useReturnTo } from "../hooks/usePageParam";
import ListPagination from "../components/ListPagination";
import { useLevelNames } from "../useLevelNames";
import ContentListToolbar from "../components/ContentListToolbar";
import EquipmentFilterSelect from "../components/EquipmentFilterSelect";
import {
  EQUIPMENT_ALL,
  EQUIPMENT_NONE,
  normaliseEquipment,
} from "../utils/equipment";
import {
  CONTENT_PATHS,
  ContentPageHeader,
  DarkPill,
  SummaryCard,
  formatDate,
} from "../components/ContentShared";
import { levelLabel } from "../utils/exerciseLabels";
import { CM } from "../theme-content";
import "./WorkoutListPage.css";

const PAGE_SIZE = 10;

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
  { labelKey: "nav.exerciseAndWorkout", to: CONTENT_PATHS.exercises },
  { labelKey: "nav.workoutList" },
];

function LevelChip({ level, toneOf }) {
  // Level là tên do CM cấu hình động: levelLabel dịch các level mặc định,
  // level tự đặt không có bản dịch thì giữ nguyên tên gốc.
  return <DarkPill tone={toneOf(level)}>{levelLabel(level) || "—"}</DarkPill>;
}

function StatusDot({ active }) {
  const { t } = useTranslation();
  return (
    <Stack direction="row" spacing={0.75} alignItems="center">
      <Box
        sx={{
          width: 7,
          height: 7,
          borderRadius: "50%",
          bgcolor: active ? CM.green : CM.pink,
        }}
      />
      <Typography variant="caption" sx={{ color: active ? CM.green : CM.pink, fontWeight: 600 }}>
        {active
          ? t("contentManager.exercises.active")
          : t("contentManager.exercises.inactive")}
      </Typography>
    </Stack>
  );
}

export default function WorkoutListPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const routedSuccess = location.state?.successMessage;
  const [successMessage, setSuccessMessage] = useState(routedSuccess || null);
  // Bộ lọc nằm trong URL để quay lại từ màn chi tiết không bị mất.
  const { filters, setFilter } = useListFilters({
    search: "",
    status: "all",
    source: "all",
    level: "all",
    equipment: EQUIPMENT_ALL,
    allocation: "all",
  });
  const { search, status, source, level, equipment, allocation } = filters;
  const { levels: levelNames, levelTone } = useLevelNames();
  const [page, setPage] = usePageParam();
  const returnTo = useReturnTo();
  const [menu, setMenu] = useState({ anchor: null, workout: null });

  const { data, isLoading, error, isFetching, refetch, setData } = useApiQuery(
    () =>
      // Khi đang tìm kiếm thì lấy cả workout đã lưu trữ, để gõ mã cũ
      // (VD SYS_BEGINNER_FULL_BODY) vẫn tra được thay vì "không có kết quả".
      contentManagerApi.workouts({ includeArchived: search.trim().length > 0 }),
    // Đổi từ khoá phải gọi lại API, nếu không danh sách vẫn giữ bản không kèm
    // workout lưu trữ đã tải trước đó.
    { deps: [search.trim().length > 0] },
  );
  const statusMutation = useApiMutation(
    ({ code, active }) => contentManagerApi.updateWorkoutStatus(code, active),
    {
      onSuccess: (updated) => {
        setData((current) => Array.isArray(current)
          ? current.map((workout) => workout.code === updated.code ? updated : workout)
          : current);
        refetch();
      },
    },
  );
  const deleteMutation = useApiMutation(
    (code) => contentManagerApi.deleteWorkout(code),
    {
      onSuccess: (_, code) => {
        setData((current) => Array.isArray(current)
          ? current.filter((workout) => workout.code !== code)
          : current);
        refetch();
      },
    },
  );

  useEffect(() => {
    if (!routedSuccess) return;
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [routedSuccess, navigate, location.pathname, location.search]);

  const workouts = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  // Trạng thái publish của RIÊNG workout (bỏ qua level). Nếu dùng `active`
  // (đã nhân với levelActive) thì khi level inactive, `active` luôn false và
  // nút toggle sẽ không bao giờ đổi trạng thái.
  const isSelfActive = (workout) => (workout?.selfActive ?? workout?.active ?? false);
  const activeCount = workouts.filter(isSelfActive).length;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return workouts.filter((workout) => {
      const matchesSearch =
        !term ||
        workout.name?.toLowerCase().includes(term) ||
        workout.code?.toLowerCase().includes(term);
      const matchesStatus =
        status === "all" || (status === "active" ? isSelfActive(workout) : !isSelfActive(workout));
      const workoutSource = String(workout.source || "").toLowerCase();
      const matchesSource =
        source === "all" || workoutSource === source;
      const matchesLevel =
        level === "all" || String(workout.level || "").toLowerCase() === level;
      // Dụng cụ của workout suy ra từ các bài tập bên trong — lọc ở client vì
      // danh sách CM đã tải hết.
      const workoutEquipment = normaliseEquipment(workout.equipment);
      const matchesEquipment =
        equipment === EQUIPMENT_ALL ||
        (equipment === EQUIPMENT_NONE
          ? workoutEquipment === "BODYWEIGHT_ONLY"
          : workoutEquipment === equipment);
      const matchesAllocation =
        allocation === "all" ||
        (allocation === "daily_plan" ? Boolean(workout.usedInDailyPlan) : !workout.usedInDailyPlan);
      return matchesSearch && matchesStatus && matchesSource && matchesLevel && matchesEquipment && matchesAllocation;
    });
  }, [workouts, search, status, source, level, equipment, allocation]);

  /**
   * SYSTEM trước, CUSTOM (kèm member-provided) sau; trong cùng nhóm giữ thứ tự
   * server trả về để không đảo danh sách mỗi lần render.
   */
  const ordered = useMemo(() => {
    const rank = (workout) => (String(workout.source || "").toUpperCase() === "SYSTEM" ? 0 : 1);
    return [...filtered].sort((first, second) => rank(first) - rank(second));
  }, [filtered]);

  const rows = ordered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const closeMenu = () => setMenu({ anchor: null, workout: null });

  return (
    <Box className="workout-list-page" sx={{ maxWidth: 1280, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 } }}>
      {successMessage && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccessMessage(null)}>
          {successMessage}
        </Alert>
      )}

      <ContentPageHeader
        breadcrumb={BREADCRUMB}
        title={t("contentManager.exercises.workoutListTitle")}
        description={t("contentManager.exercises.workoutListDescription")}
        action={
          <Button
            component={RouterLink}
            to={`${CONTENT_PATHS.create}?type=workout`}
            variant="contained"
            startIcon={<AddRoundedIcon />}
          >
            {t("contentManager.exercises.createContent")}
          </Button>
        }
      />

      <Box
        component="section"
        aria-label={t("contentManager.exercises.summary")}
        sx={{
          mt: 2.5,
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" },
        }}
      >
        <Box sx={enter(0)}><SummaryCard label={t("contentManager.exercises.allWorkouts")} count={workouts.length} detail={t("contentManager.exercises.workoutsUnit")} /></Box>
        <Box sx={enter(80)}><SummaryCard
          label={t("contentManager.exercises.active")}
          tone="success"
          count={activeCount}
          detail={t("contentManager.exercises.workoutsUnit")}
        /></Box>
        <Box sx={enter(160)}><SummaryCard
          label={t("contentManager.exercises.inactive")}
          tone="error"
          count={workouts.length - activeCount}
          detail={t("contentManager.exercises.workoutsUnit")}
        /></Box>
      </Box>

      <Card className="workout-list-table-card" sx={{ mt: 2.5, overflow: "hidden", ...enter(220) }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          alignItems={{ xs: "stretch", md: "center" }}
          sx={{ p: 1.5, borderBottom: `1px solid ${CM.border}` }}
        >
          <ContentListToolbar active="workouts" />
          <TextField
            size="small"
            fullWidth
            value={search}
            onChange={(event) => setFilter("search", event.target.value)}
            placeholder={t("contentManager.exercises.workoutSearchPlaceholder")}
            inputProps={{ "aria-label": t("contentManager.exercises.workoutSearchAria") }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" color="disabled" />
                </InputAdornment>
              ),
            }}
            sx={{ flex: 1, minWidth: { xs: 0, sm: 200 } }}
          />
          <TextField
            select
            size="small"
            value={status}
            onChange={(event) => setFilter("status", event.target.value)}
            SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.exercises.filterByStatus") } }}
            sx={{ minWidth: { xs: 0, sm: 125 } }}
          >
            <MenuItem value="all">{t("contentManager.exercises.allStatus")}</MenuItem>
            <MenuItem value="active">{t("contentManager.exercises.active")}</MenuItem>
            <MenuItem value="inactive">{t("contentManager.exercises.inactive")}</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            value={level}
            onChange={(event) => setFilter("level", event.target.value)}
            SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.exercises.filterByLevel") } }}
            sx={{ minWidth: { xs: 0, sm: 125 } }}
          >
            <MenuItem value="all">{t("contentManager.exercises.allLevels")}</MenuItem>
            {levelNames.map((name) => (
              <MenuItem key={name} value={name.toLowerCase()}>{levelLabel(name)}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            value={source}
            onChange={(event) => setFilter("source", event.target.value)}
            SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.exercises.filterByType") } }}
            sx={{ minWidth: { xs: 0, sm: 125 } }}
          >
            <MenuItem value="all">{t("contentManager.exercises.allTypes")}</MenuItem>
            <MenuItem value="system">{t("contentManager.exercises.typeSystem")}</MenuItem>
            <MenuItem value="custom">{t("contentManager.exercises.typeCustom")}</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            value={allocation}
            onChange={(event) => setFilter("allocation", event.target.value)}
            SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.exercises.filterByAllocation") } }}
            sx={{ minWidth: { xs: 0, sm: 150 } }}
          >
            <MenuItem value="all">{t("contentManager.exercises.allocationAll")}</MenuItem>
            <MenuItem value="library">{t("contentManager.exercises.allocationLibrary")}</MenuItem>
            <MenuItem value="daily_plan">{t("contentManager.exercises.allocationDailyPlan")}</MenuItem>
          </TextField>
          <EquipmentFilterSelect
            value={equipment}
            onChange={(value) => setFilter("equipment", value)}
            label={t("contentManager.exercises.workoutFilterByEquipment")}
          />
          <Tooltip title={t("contentManager.exercises.refresh")}>
            <span>
              <IconButton
                onClick={() => refetch()}
                disabled={isFetching}
                aria-label={t("contentManager.exercises.workoutRefreshAria")}
                sx={{ border: 1, borderColor: "divider", borderRadius: 2, transition: "all .2s ease", "&:hover": { borderColor: CM.violetBright, bgcolor: "rgba(139,92,246,0.1)" } }}
              >
                {isFetching ? <CircularProgress size={18} /> : <RefreshRoundedIcon fontSize="small" />}
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        {(statusMutation.error || deleteMutation.error) && (
          <Alert severity="error" sx={{ m: 2 }} onClose={() => { statusMutation.reset(); deleteMutation.reset(); }}>
            {deleteMutation.error
              ? t("contentManager.exercises.workoutDeleteFailed", { message: deleteMutation.error.message })
              : t("contentManager.exercises.statusUpdateFailed", { message: statusMutation.error.message })}
          </Alert>
        )}

        {isLoading ? (
          <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
            <Stack spacing={1.5} alignItems="center">
              <CircularProgress size={24} />
              <Typography variant="body2" color="text.secondary">
                {t("contentManager.exercises.workoutLoading")}
              </Typography>
            </Stack>
          </Box>
        ) : error ? (
          <Box sx={{ py: 6, px: 2 }}>
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={() => refetch()}>
                  {t("contentManager.exercises.tryAgain")}
                </Button>
              }
            >
              {t("contentManager.exercises.workoutLoadFailed", { message: error.message })}
            </Alert>
          </Box>
        ) : (
          <>
            <TableContainer className="staff-card-table">
              <Table size="small" sx={{ minWidth: { xs: 760, md: 900 }, "& th, & td": { textAlign: "center" } }}>
                <TableHead>
                  <TableRow sx={{ "& th": { bgcolor: "rgba(19,10,39,0.85)", color: CM.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.6, whiteSpace: "nowrap", py: 1.5 } }}>
                    <TableCell sx={{ textAlign: "left !important", pl: 3 }}>{t("contentManager.exercises.colWorkout")}</TableCell>
                    <TableCell align="center">{t("contentManager.exercises.colSource")}</TableCell>
                    <TableCell align="center">{t("contentManager.exercises.colAllocation")}</TableCell>
                    <TableCell align="center">{t("contentManager.exercises.colLevel")}</TableCell>
                    <TableCell align="center">{t("contentManager.exercises.colExercises")}</TableCell>
                    <TableCell align="center">{t("contentManager.exercises.colStatus")}</TableCell>
                    <TableCell align="center">{t("contentManager.exercises.colUpdated")}</TableCell>
                    <TableCell align="center">{t("contentManager.exercises.colAction")}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((workout, idx) => (
                    <TableRow key={workout.code} hover sx={{
                      "& td": { borderColor: CM.border, py: 1.5 },
                      transition: "all .2s ease",
                      "&:hover": { bgcolor: "rgba(139,92,246,0.06)" },
                      ...enter(240 + idx * 25),
                    }}>
                      <TableCell sx={{ width: 300, textAlign: "left !important", pl: 3, "& > .MuiStack-root": { justifyContent: "flex-start" } }}>
                        <Stack direction="row" spacing={1.25} alignItems="center" justifyContent="flex-start" sx={{ width: "100%" }}>
                          <Box className="workout-row-mark" aria-hidden="true">
                            <FitnessCenterRoundedIcon />
                          </Box>
                          <Box sx={{ minWidth: 0, textAlign: "left" }}>
                            <Typography variant="body2" fontWeight={600}  sx={{ overflowWrap: "anywhere", color: "#fff" }}>
                              {workout.name}
                            </Typography>
                            <Typography variant="caption" sx={{ color: CM.textDim }}>
                              {workout.code}
                            </Typography>
                            {String(workout.templateStatus || "").toUpperCase() === "ARCHIVED" && (
                              <Typography variant="caption" sx={{ display: "block", color: CM.textDim, fontStyle: "italic" }}>
                                {t("contentManager.exercises.workoutArchived")}
                              </Typography>
                            )}
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell align="center">
                        <DarkPill tone={String(workout.source).toLowerCase() === "system" ? "info" : "warning"}>
                          {String(workout.source || "unknown").toLowerCase() === "system"
                            ? t("contentManager.exercises.typeSystem")
                            : String(workout.source || "Unknown").toLowerCase() === "custom"
                              ? t("contentManager.exercises.typeCustom")
                              : t("contentManager.exercises.typeUnknown")}
                        </DarkPill>
                      </TableCell>
                      <TableCell align="center">
                        <DarkPill tone={workout.usedInDailyPlan ? "primary" : "success"}>
                          {workout.usedInDailyPlan
                            ? t("contentManager.exercises.allocationDailyPlan")
                            : t("contentManager.exercises.allocationLibrary")}
                        </DarkPill>
                      </TableCell>
                      <TableCell align="center">
                        <LevelChip level={workout.level} toneOf={levelTone} />
                      </TableCell>
                      <TableCell align="center">
                        <Typography sx={{ color: "#fff", fontSize: 18, fontWeight: 700, lineHeight: 1.2 }}>
                          {Array.isArray(workout.exercises) ? workout.exercises.length : 0}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">
                        <Box sx={{ display: "flex", justifyContent: "center" }}>
                          <StatusDot active={isSelfActive(workout)} />
                        </Box>
                      </TableCell>
                      <TableCell align="center" sx={{ whiteSpace: "nowrap" }}>
                        <Typography variant="caption" sx={{ color: CM.textDim }}>
                          {formatDate(workout.updatedAt)}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">
                        <Stack direction="row" spacing={0.5} justifyContent="center" flexWrap="wrap">
                          <Button
                            component={RouterLink}
                            to={`${CONTENT_PATHS.workouts}/${encodeURIComponent(workout.code)}`}
                            state={{ returnTo }}
                            size="small"
                            variant="outlined"
                            sx={{ py: 0.25, px: 1.25, fontSize: 11.5, minWidth: 0, borderRadius: "8px" }}
                          >
                            {t("contentManager.exercises.view")}
                          </Button>
                          <IconButton
                            size="small"
                            aria-label={t("contentManager.exercises.moreActions", { name: workout.name })}
                            aria-expanded={Boolean(menu.anchor) && menu.workout?.code === workout.code}
                            onClick={(event) => setMenu({ anchor: event.currentTarget, workout })}
                          >
                            <MoreVertRoundedIcon fontSize="small" />
                          </IconButton>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} sx={{ py: 6, textAlign: "center" }}>
                        <Stack alignItems="center" spacing={1}>
                          <FitnessCenterRoundedIcon sx={{ fontSize: { xs: 24, md: 44 }, color: CM.textDim, opacity: 0.4 }} />
                          <Typography variant="body2" color="text.secondary">
                            {workouts.length
                              ? t("contentManager.exercises.workoutNoMatch")
                              : t("contentManager.exercises.workoutEmpty")}
                          </Typography>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <Box sx={{ px: 2, py: 1 }}>
              <ListPagination
                page={page}
                pageSize={PAGE_SIZE}
                count={ordered.length}
                onPageChange={setPage}
                countLabelKey="contentManager.exercises.workoutShowingRows"
              />
            </Box>
          </>
        )}
      </Card>

      <Menu anchorEl={menu.anchor} open={Boolean(menu.anchor)} onClose={closeMenu}>
        <MenuItem
          component={RouterLink}
          to={menu.workout ? `${CONTENT_PATHS.workouts}/${encodeURIComponent(menu.workout.code)}` : "#"}
          state={{ returnTo }}
          onClick={closeMenu}
        >
          {t("contentManager.exercises.viewDetails")}
        </MenuItem>
        <MenuItem
          disabled={statusMutation.isPending}
          onClick={() => {
            const workout = menu.workout;
            closeMenu();
            if (workout) statusMutation.mutate({ code: workout.code, active: !isSelfActive(workout) });
          }}
        >
          {isSelfActive(menu.workout)
            ? t("contentManager.exercises.setInactive")
            : t("contentManager.exercises.setActive")}
        </MenuItem>
        <MenuItem
          disabled={deleteMutation.isPending}
          sx={{ color: "error.main" }}
          onClick={() => {
            const workout = menu.workout;
            closeMenu();
            if (workout && window.confirm(t("contentManager.exercises.deleteConfirmWorkout", { name: workout.name }))) {
              deleteMutation.mutate(workout.code);
            }
          }}
        >
          <DeleteOutlineRoundedIcon fontSize="small" sx={{ mr: 1 }} />
          {t("contentManager.exercises.delete")}
        </MenuItem>
      </Menu>
    </Box>
  );
}
