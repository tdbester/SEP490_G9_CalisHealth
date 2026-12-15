import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import {
  Alert, Avatar, Box, Button, Card, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogContentText, DialogTitle, InputAdornment, MenuItem, Stack, Table,
  TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField,
  Tooltip, Typography,
} from "@mui/material";
import { keyframes } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import { contentManagerApi } from "../api/contentManager";
import { useApiMutation, useApiQuery } from "../hooks";
import usePageParam, { useListFilters, useReturnTo } from "../hooks/usePageParam";
import EquipmentFilterSelect from "../components/EquipmentFilterSelect";
import { useLevelNames } from "../useLevelNames";
import { CONTENT_PATHS, ContentPageHeader, DarkPill, SummaryCard } from "../components/ContentShared";
import ContentDataCard, { DbSourceNote, EmptyState, HEAD_ROW_SX } from "../components/ContentDataCard";
import { CM } from "../theme-content";
import { levelLabel, muscleGroupLabel, movementGroupLabel } from "../utils/exerciseLabels";

const rise = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
`;
const enter = (delay = 0) => ({
  animation: `${rise} .45s ease-out ${delay}ms both`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});

function initials(value) {
  return String(value || "Unknown").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
}

function FitnessIconSmall() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M3 9v6m3-9v12m12-12v12m3-9v6M6 12h12" />
    </svg>
  );
}

function relativeAge(value, t) {
  if (!value) return "—";
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
  if (days <= 0) return t("admin.moderation.today");
  if (days === 1) return t("admin.moderation.oneDayAgo");
  return t("admin.moderation.daysAgo", { count: days });
}

export default function PendingModerationPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const query = useApiQuery(() => contentManagerApi.pendingExercises());
  const historyQuery = useApiQuery(() => contentManagerApi.exerciseApprovalHistory());
  const [busyCode, setBusyCode] = useState(null);
  // Bộ lọc nằm trong URL: quay lại từ màn duyệt chi tiết vẫn giữ nguyên lựa chọn.
  const { filters, setFilter, resetFilters } = useListFilters({
    search: "",
    level: "all",
    sort: "oldest",
    type: "all",
    movement: "all",
    equipment: "ALL",
    reference: "all",
    category: "all",
    from: "",
    to: "",
  });
  const {
    search, level, sort, type, movement: movementGroup,
    equipment, reference, category, from: fromDate, to: toDate,
  } = filters;
  const { levels: levelNames, levelTone } = useLevelNames();
  const [page, setPage] = usePageParam();
  const returnTo = useReturnTo();
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [confirmAction, setConfirmAction] = useState(null);
  const [hiddenCodes, setHiddenCodes] = useState(() => new Set());
  const [successNotice, setSuccessNotice] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  useEffect(() => {
    const routedSuccess = location.state?.successMessage;
    if (routedSuccess) {
      setSuccessNotice(routedSuccess);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location, navigate]);

  const approve = useApiMutation(({ code }) => contentManagerApi.updateExerciseStatus(code, true), {
    onSuccess: () => { setBusyCode(null); query.refetch(); historyQuery.refetch(); },
    onError: () => setBusyCode(null),
  });
  const reject = useApiMutation(({ code, reason }) => contentManagerApi.updateExerciseStatus(code, false, reason), {
    onSuccess: () => { setBusyCode(null); query.refetch(); historyQuery.refetch(); },
    onError: (_, variables) => {
      setBusyCode(null);
      setHiddenCodes((current) => {
        const next = new Set(current);
        next.delete(variables.code);
        return next;
      });
    },
  });

  const rows = (Array.isArray(query.data) ? query.data : []).filter((row) => !hiddenCodes.has(row.code));
  const waitingOverThreeDays = rows.filter((row) => row.submittedAt && Date.now() - new Date(row.submittedAt).getTime() > 3 * 86400000).length;
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const reviewedThisWeek = (Array.isArray(historyQuery.data) ? historyQuery.data : []).filter((row) => row.reviewedAt && new Date(row.reviewedAt) >= weekStart).length;
  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const fromTime = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const toTime = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null;
    return rows
      .filter((row) => (!term || [row.name, row.code, row.createdByName].some((value) => String(value || "").toLowerCase().includes(term))))
      .filter((row) => level === "all" || String(row.level || "").toLowerCase() === level)
      .filter((row) => type === "all" || String(row.type || "").toLowerCase() === type)
      .filter((row) => movementGroup === "all" || String(row.movementGroup || "").toUpperCase() === movementGroup)
      .filter((row) => category === "all" || String(row.category || "").toUpperCase() === category)
      .filter((row) => {
        if (equipment === "ALL") return true;
        const code = String(row.equipment || "").toUpperCase();
        if (equipment === "NONE") return !code || code === "BODYWEIGHT_ONLY";
        return code === equipment;
      })
      // Chưa phân tích demo = chưa đủ điều kiện duyệt, nên trạng thái này
      // cần lọc được để CM biết bài nào phải chờ member quét lại video.
      .filter((row) => {
        if (reference === "all") return true;
        return reference === "yes" ? Boolean(row.hasReference) : !row.hasReference;
      })
      .filter((row) => {
        if (!fromTime && !toTime) return true;
        const submitted = new Date(row.submittedAt || 0).getTime();
        return (!fromTime || submitted >= fromTime) && (!toTime || submitted <= toTime);
      })
      .sort((a, b) => {
        const delta = new Date(a.submittedAt || 0).getTime() - new Date(b.submittedAt || 0).getTime();
        return sort === "newest" ? -delta : delta;
      });
  }, [rows, search, level, sort, type, movementGroup, equipment, reference, category, fromDate, toDate]);
  const visibleRows = filteredRows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  // Hook useListFilters đã tự đưa trang về 1 khi đổi bộ lọc.
  const resetPage = (key) => (event) => setFilter(key, event.target.value);
  const handleApprove = (row) => setConfirmAction({ type: "approve", row });
  const handleReject = (row) => {
    setRejectionReason("");
    setConfirmAction({ type: "reject", row });
  };
  const closeConfirm = () => setConfirmAction(null);
  const confirmModerationAction = () => {
    const action = confirmAction;
    if (action?.type === "reject" && !rejectionReason.trim()) return;
    closeConfirm();
    if (!action) return;
    const actionWithReason = action.type === "reject" ? { ...action, reason: rejectionReason.trim() } : action;
    setBusyCode(actionWithReason.row.code);
    if (actionWithReason.type === "approve") {
      approve.mutate({ code: actionWithReason.row.code });
      return;
    }
    setHiddenCodes((current) => new Set(current).add(actionWithReason.row.code));
    reject.mutate({ code: actionWithReason.row.code, reason: actionWithReason.reason });
  };

  return (
    <Box sx={{ maxWidth: 1280, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 } }}>
      <ContentPageHeader
        breadcrumb={[
          { labelKey: "nav.contentManagerRole", to: CONTENT_PATHS.dashboard },
          { labelKey: "nav.exerciseAndWorkout", to: CONTENT_PATHS.exercises },
          { labelKey: "nav.pendingModerationCrumb" },
        ]}
        title={t("admin.moderation.pendingTitle")}
        description={t("admin.moderation.pendingDescription")}
        action={
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <Button component={RouterLink} to={CONTENT_PATHS.exerciseApprovalHistory} variant="outlined">{t("admin.moderation.approvalHistory")}</Button>
            <Button component={RouterLink} to={CONTENT_PATHS.exercises} variant="outlined" startIcon={<ArrowBackRoundedIcon />}>{t("admin.moderation.backToExerciseList")}</Button>
          </Stack>
        }
      />

      <Box component="section" aria-label={t("admin.moderation.summary")} sx={{ mt: 2.5, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" } }}>
        <Box sx={enter(0)}><SummaryCard label={t("admin.moderation.pendingReview")} count={rows.length} detail={t("admin.moderation.exercises")} /></Box>
        <Box sx={enter(80)}><SummaryCard label={t("admin.moderation.waitingOverThreeDays")} tone="warning" count={waitingOverThreeDays} detail={t("admin.moderation.exercises")} /></Box>
        <Box sx={enter(160)}><SummaryCard label={t("admin.moderation.reviewedThisWeek")} tone="success" count={reviewedThisWeek} detail={t("admin.moderation.exercises")} /></Box>
      </Box>

      {successNotice && <Alert severity="success" sx={{ mt: 2 }} onClose={() => setSuccessNotice("")}>{successNotice}</Alert>}
      {(approve.error || reject.error) && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {reject.error
            ? t("admin.moderation.rejectFailed", { message: reject.error.message })
            : t("admin.moderation.approveFailed", { message: approve.error.message })}
        </Alert>
      )}

      <Card sx={{ mt: 2.5, overflow: "hidden", ...enter(220) }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ xs: "stretch", md: "center" }} sx={{ p: 1.5, borderBottom: `1px solid ${CM.border}`, flexWrap: "wrap", rowGap: 1.5 }}>
          <TextField size="small" fullWidth value={search} onChange={resetPage("search")} placeholder={t("admin.moderation.searchPlaceholder")} inputProps={{ "aria-label": t("admin.moderation.searchPlaceholder") }} InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" color="disabled" /></InputAdornment> }} sx={{ flex: 1, minWidth: { xs: 0, sm: 200 } }} />
          <TextField select size="small" value={type} onChange={resetPage("type")} SelectProps={{ SelectDisplayProps: { "aria-label": t("admin.moderation.filterByType") } }} sx={{ minWidth: { xs: 0, sm: 120 } }}>
            <MenuItem value="all">{t("admin.moderation.allTypes")}</MenuItem>
            <MenuItem value="health">{t("contentManager.exercises.typeHealth")}</MenuItem>
            <MenuItem value="skill">{t("contentManager.exercises.typeSkill")}</MenuItem>
          </TextField>
          <TextField select size="small" value={level} onChange={resetPage("level")} SelectProps={{ SelectDisplayProps: { "aria-label": t("admin.moderation.filterByLevel") } }} sx={{ minWidth: { xs: 0, sm: 150 } }}>
            <MenuItem value="all">{t("admin.moderation.allLevels")}</MenuItem>{levelNames.map((name) => <MenuItem key={name} value={name.toLowerCase()}>{name}</MenuItem>)}
          </TextField>
          <TextField select size="small" value={movementGroup} onChange={resetPage("movement")} SelectProps={{ SelectDisplayProps: { "aria-label": t("admin.moderation.filterByMovement") } }} sx={{ minWidth: { xs: 0, sm: 130 } }}>
            <MenuItem value="all">{t("admin.moderation.allMovements")}</MenuItem>
            {["PUSH", "PULL", "LEGS", "CORE"].map((value) => <MenuItem key={value} value={value}>{movementGroupLabel(value, t)}</MenuItem>)}
          </TextField>
          <EquipmentFilterSelect value={equipment} onChange={(event) => setFilter("equipment", event.target.value)} label={t("admin.moderation.filterByEquipment")} />
          <TextField select size="small" value={category} onChange={resetPage("category")} SelectProps={{ SelectDisplayProps: { "aria-label": t("admin.moderation.filterByCategory") } }} sx={{ minWidth: { xs: 0, sm: 130 } }}>
            <MenuItem value="all">{t("admin.moderation.allCategories")}</MenuItem>
            <MenuItem value="REPS">{t("admin.moderation.categoryReps")}</MenuItem>
            <MenuItem value="HOLD">{t("admin.moderation.categoryHold")}</MenuItem>
          </TextField>
          <TextField select size="small" value={reference} onChange={resetPage("reference")} SelectProps={{ SelectDisplayProps: { "aria-label": t("admin.moderation.filterByReference") } }} sx={{ minWidth: { xs: 0, sm: 160 } }}>
            <MenuItem value="all">{t("admin.moderation.allReferences")}</MenuItem>
            <MenuItem value="yes">{t("admin.moderation.referenceReady")}</MenuItem>
            <MenuItem value="no">{t("admin.moderation.referenceMissing")}</MenuItem>
          </TextField>
          <TextField size="small" type="date" label={t("admin.moderation.submittedFrom")} value={fromDate} onChange={resetPage("from")} InputLabelProps={{ shrink: true }} inputProps={{ max: toDate || undefined }} sx={{ minWidth: { xs: "100%", sm: 150 } }} />
          <TextField size="small" type="date" label={t("admin.moderation.submittedTo")} value={toDate} onChange={resetPage("to")} InputLabelProps={{ shrink: true }} inputProps={{ min: fromDate || undefined }} sx={{ minWidth: { xs: "100%", sm: 150 } }} />
          <TextField select size="small" value={sort} onChange={resetPage("sort")} SelectProps={{ SelectDisplayProps: { "aria-label": t("admin.moderation.sortSubmissions") } }} sx={{ minWidth: { xs: 0, sm: 145 } }}>
            <MenuItem value="oldest">{t("admin.moderation.oldestFirst")}</MenuItem><MenuItem value="newest">{t("admin.moderation.newestFirst")}</MenuItem>
          </TextField>
          <Tooltip title={t("admin.moderation.clearFilters")}>
            <Button onClick={resetFilters} variant="text" sx={{ minWidth: 0 }}>{t("admin.moderation.clearFilters")}</Button>
          </Tooltip>
          <Tooltip title={t("admin.moderation.refresh")}>
            <span>
              <Button onClick={() => query.refetch()} disabled={query.isFetching} variant="outlined" aria-label={t("admin.moderation.refreshAria")} sx={{ minWidth: { xs: 0, sm: 40 }, width: 40, px: 0, transition: "all .2s ease", "&:hover": { borderColor: CM.violetBright, bgcolor: "rgba(139,92,246,0.1)" } }}>
                {query.isFetching ? <CircularProgress size={18} /> : <RefreshRoundedIcon />}
              </Button>
            </span>
          </Tooltip>
        </Stack>

        {(query.isLoading || query.error) ? (
          <ContentDataCard query={query} title={t("admin.moderation.pendingTitle")}><EmptyState message={t("admin.moderation.displayFailed")} /></ContentDataCard>
        ) : filteredRows.length === 0 ? (
          <EmptyState message={rows.length ? t("admin.moderation.noMatch") : t("admin.moderation.empty")} />
        ) : (
          <>
            <TableContainer>
              <Table size="small" sx={{ minWidth: 900 }}>
                <TableHead><TableRow sx={HEAD_ROW_SX}>
                  <TableCell sx={{ textAlign: "left !important", pl: 3 }}>{t("admin.moderation.colExercise")}</TableCell><TableCell>{t("admin.moderation.colUploadedBy")}</TableCell><TableCell>{t("admin.moderation.colMuscleGroup")}</TableCell><TableCell>{t("admin.moderation.colLevel")}</TableCell><TableCell>{t("admin.moderation.colSubmitted")}</TableCell><TableCell align="center">{t("admin.moderation.colAction")}</TableCell>
                </TableRow></TableHead>
                <TableBody>{visibleRows.map((row, idx) => {
                  return (
                    <TableRow key={row.code} hover sx={{
                      transition: "all .2s ease",
                      "&:hover": { bgcolor: "rgba(139,92,246,0.06)" },
                      ...enter(240 + idx * 25),
                    }}>
                      <TableCell sx={{ textAlign: "left !important", pl: 3, "& > .MuiStack-root": { justifyContent: "flex-start" } }}><Stack direction="row" spacing={1.25} alignItems="center"><Box sx={{ width: 32, height: 32, borderRadius: 1.5, display: "grid", placeItems: "center", flexShrink: 0, bgcolor: "rgba(168,155,208,0.14)", color: CM.textMuted }}><FitnessIconSmall /></Box><Box sx={{ minWidth: 0, textAlign: "left" }}><Typography variant="body2" fontWeight={600} sx={{ color: "#fff" }}>{row.name}</Typography><Typography variant="caption" sx={{ color: CM.textDim }}>{row.code}</Typography></Box></Stack></TableCell>
                      <TableCell><Stack direction="row" spacing={1} alignItems="center"><Avatar sx={{ width: 28, height: 28, fontSize: 11, fontWeight: 700, bgcolor: "rgba(65,201,173,0.2)", color: "#8dd8c5" }}>{initials(row.createdByName)}</Avatar><Typography variant="caption" sx={{ color: CM.textMuted }}>{row.createdByName || t("admin.moderation.unknown")}</Typography></Stack></TableCell>
                      <TableCell><Typography variant="caption" sx={{ color: CM.textMuted }}>{muscleGroupLabel(row.muscleGroup) || "—"}</Typography></TableCell>
                      <TableCell><DarkPill tone={levelTone(row.level)}>{levelLabel(row.level) || "—"}</DarkPill></TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}><Typography variant="caption" sx={{ color: CM.textDim }}>{relativeAge(row.submittedAt, t)}</Typography></TableCell>
                      <TableCell align="center"><Stack direction="row" spacing={0.75} justifyContent="center" alignItems="center" flexWrap="wrap">
                        <Button size="small" variant="outlined" component={RouterLink} to={`${CONTENT_PATHS.exercises}/moderation/${encodeURIComponent(row.code)}`} state={{ returnTo }} sx={{ py: 0.25, px: 1.25, fontSize: 11.5, minWidth: 0 }}>{t("admin.moderation.review")}</Button>
                        <Button size="small" variant="contained" disabled={busyCode === row.code} onClick={() => handleApprove(row)} sx={{ py: 0.25, px: 1.5, fontSize: 11.5, minWidth: 0 }}>{approve.isPending && busyCode === row.code ? t("admin.moderation.approving") : t("admin.moderation.approve")}</Button>
                        <Button size="small" variant="contained" color="error" disabled={busyCode === row.code} onClick={() => handleReject(row)} sx={{ py: 0.25, px: 1.25, fontSize: 11.5, minWidth: 0 }}>{reject.isPending && busyCode === row.code ? t("admin.moderation.rejecting") : t("admin.moderation.reject")}</Button>
                      </Stack></TableCell>
                    </TableRow>
                  );
                })}</TableBody>
              </Table>
            </TableContainer>
            <TablePagination component="div" count={filteredRows.length} page={page} onPageChange={(_, nextPage) => setPage(nextPage)} rowsPerPage={rowsPerPage} onRowsPerPageChange={(event) => { setRowsPerPage(parseInt(event.target.value, 10)); setPage(0); }} rowsPerPageOptions={[10, 20, 50]} labelDisplayedRows={({ from, to, count }) => t("admin.moderation.showingRows", { from, to, count })} />
            <Box sx={{ px: 2, py: 1.5 }}><DbSourceNote>{t("admin.moderation.awaitingApproval", { count: filteredRows.length })}</DbSourceNote></Box>
          </>
        )}
      </Card>

      <Dialog
        open={Boolean(confirmAction)}
        onClose={closeConfirm}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { fontFamily: "var(--font-app)", "& *": { fontFamily: "var(--font-app)" } } }}
      >
        <DialogTitle>{confirmAction?.type === "approve" ? t("admin.moderation.approveTitle") : t("admin.moderation.rejectTitle")}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {confirmAction?.type === "approve"
              ? t("admin.moderation.approveMessage", { name: confirmAction?.row.name })
              : t("admin.moderation.rejectMessage", { name: confirmAction?.row.name })}
          </DialogContentText>
          {confirmAction?.type === "reject" && (
            <TextField
              autoFocus
              required
              fullWidth
              multiline
              minRows={3}
              margin="dense"
              label={t("admin.moderation.rejectionReason")}
              placeholder={t("admin.moderation.rejectionReasonPlaceholder")}
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              error={!rejectionReason.trim()}
              helperText={!rejectionReason.trim() ? t("admin.moderation.rejectionReasonRequired") : ""}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeConfirm}>{t("admin.moderation.cancel")}</Button>
          <Button color={confirmAction?.type === "reject" ? "error" : "primary"} variant="contained" onClick={confirmModerationAction}>
            {confirmAction?.type === "reject" ? t("admin.moderation.reject") : t("admin.moderation.approve")}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
