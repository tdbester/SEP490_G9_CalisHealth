import { useMemo } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Avatar, Box, Button, Card, InputAdornment, MenuItem, Stack, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Tooltip, Typography,
} from "@mui/material";
import { keyframes } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import { contentManagerApi } from "../api/contentManager";
import { useApiQuery } from "../hooks";
import usePageParam, { useListFilters, useReturnTo } from "../hooks/usePageParam";
import { useLevelNames } from "../useLevelNames";
import { CONTENT_PATHS, ContentPageHeader, DarkPill, formatDateTime, SummaryCard } from "../components/ContentShared";
import ContentDataCard, { DbSourceNote, EmptyState, HEAD_ROW_SX } from "../components/ContentDataCard";
import ListPagination from "../components/ListPagination";
import { CM } from "../theme-content";
import { getLevelBadgeStyle } from "../utils/levelBadge";
import { getLevelLabel } from "../utils/levelLabel";
import { muscleGroupLabel } from "../utils/exerciseLabels";

const PAGE_SIZE = 10;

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

const dateFilterSx = {
  "& .MuiInputLabel-root": { color: "#c5cbd5" },
  "& .MuiInputLabel-root.Mui-focused": { color: "#8dd8c5" },
  "& .MuiOutlinedInput-root": {
    color: "#f4f6f8",
    bgcolor: "rgba(255,255,255,0.045)",
    "& fieldset": { borderColor: "rgba(203,213,225,0.42)" },
    "&:hover fieldset": { borderColor: "rgba(203,213,225,0.75)" },
    "&.Mui-focused fieldset": { borderColor: "#65c9ad", borderWidth: 1 },
  },
  "& input": { colorScheme: "dark", minHeight: 22 },
  "& input::-webkit-calendar-picker-indicator": {
    filter: "invert(0.9)",
    cursor: "pointer",
  },
};

export default function ExerciseApprovalHistoryPage() {
  const { t } = useTranslation();
  const query = useApiQuery(() => contentManagerApi.exerciseApprovalHistory());
  const { levels: levelNames } = useLevelNames();
  const rows = Array.isArray(query.data)
    ? query.data.filter((row) => row.decision === "APPROVED" || row.decision === "REJECTED")
    : [];
  // Bộ lọc nằm trong URL để quay lại từ màn chi tiết không bị mất.
  const { filters, setFilter, resetFilters } = useListFilters({
    decision: "all",
    type: "all",
    level: "all",
    muscleGroup: "all",
    category: "all",
    search: "",
    sort: "newest",
    from: "",
    to: "",
  });
  const {
    decision, type, level, muscleGroup, category, search, sort, from: fromDate, to: toDate,
  } = filters;
  const [page, setPage] = usePageParam();
  const returnTo = useReturnTo();
  const historyDetailPath = (row) => `${CONTENT_PATHS.exercises}/moderation/${encodeURIComponent(row.code)}`;

  const approvedCount = rows.filter((row) => row.decision === "APPROVED").length;
  const rejectedCount = rows.filter((row) => row.decision === "REJECTED").length;
  const totalDecisions = approvedCount + rejectedCount;
  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const fromTimestamp = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const toTimestamp = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null;
    return rows
      .filter((row) => decision === "all" || row.decision === decision)
      .filter((row) => type === "all" || String(row.type || "").toLowerCase() === type)
      .filter((row) => level === "all" || String(row.level || "").toLowerCase() === level)
      .filter((row) => muscleGroup === "all"
        || String(row.muscleGroup || "").toLowerCase().includes(muscleGroup.toLowerCase()))
      .filter((row) => category === "all" || String(row.category || "").toUpperCase() === category)
      .filter((row) => {
        const reviewedAt = new Date(row.reviewedAt || 0).getTime();
        return (!fromTimestamp || reviewedAt >= fromTimestamp) && (!toTimestamp || reviewedAt <= toTimestamp);
      })
      .filter((row) => !term || [row.name, row.code, row.createdByName, row.muscleGroup, row.level]
        .some((value) => String(value || "").toLowerCase().includes(term)))
      .sort((first, second) => {
        const delta = new Date(first.reviewedAt || 0).getTime() - new Date(second.reviewedAt || 0).getTime();
        return sort === "oldest" ? delta : -delta;
      });
  }, [rows, decision, type, level, muscleGroup, category, search, sort, fromDate, toDate]);
  const visibleRows = filteredRows.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const updateFilter = (key) => (event) => setFilter(key, event.target.value);

  return (
    <Box sx={{ maxWidth: 1280, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 } }}>
      <ContentPageHeader
        breadcrumb={[
          { labelKey: "nav.contentManagerRole", to: CONTENT_PATHS.dashboard },
          { labelKey: "nav.exerciseAndWorkout", to: CONTENT_PATHS.exercises },
          { labelKey: "nav.approvalHistory" },
        ]}
        title={t("admin.approvalHistory.title")}
        description={t("admin.approvalHistory.description")}
        action={<Button component={RouterLink} to={CONTENT_PATHS.pendingExerciseModeration} variant="outlined" startIcon={<ArrowBackRoundedIcon />}>{t("admin.approvalHistory.backToPending")}</Button>}
      />

      <Box component="section" aria-label={t("admin.approvalHistory.summary")} sx={{ mt: 2.5, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" } }}>
        <Box sx={enter(0)}><SummaryCard label={t("admin.approvalHistory.totalDecisions")} count={totalDecisions} detail={t("admin.approvalHistory.exercises")} /></Box>
        <Box sx={enter(80)}><SummaryCard label={t("admin.approvalHistory.approved")} tone="success" count={approvedCount} detail={t("admin.approvalHistory.exercises")} /></Box>
        <Box sx={enter(160)}><SummaryCard label={t("admin.approvalHistory.rejected")} tone="warning" count={rejectedCount} detail={t("admin.approvalHistory.exercises")} /></Box>
      </Box>

      <Card sx={{ mt: 2.5, overflow: "hidden", ...enter(220) }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems="flex-start" sx={{ p: 1.5, borderBottom: `1px solid ${CM.border}`, flexWrap: "wrap", rowGap: 1.5 }}>
          <TextField size="small" value={search} onChange={updateFilter("search")} placeholder={t("admin.approvalHistory.searchPlaceholder")} inputProps={{ "aria-label": t("admin.approvalHistory.searchAria") }} InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" color="disabled" /></InputAdornment> }} sx={{ flex: 1, minWidth: { xs: "100%", sm: 220 }, flexShrink: 0 }} />
          <TextField select size="small" value={decision} onChange={updateFilter("decision")} SelectProps={{ SelectDisplayProps: { "aria-label": t("admin.approvalHistory.filterByDecision") } }} sx={{ width: { xs: "100%", sm: 160 }, flexShrink: 0 }}>
            <MenuItem value="all">{t("admin.approvalHistory.tabAll")}</MenuItem>
            <MenuItem value="APPROVED">{t("admin.approvalHistory.approved")}</MenuItem>
            <MenuItem value="REJECTED">{t("admin.approvalHistory.rejected")}</MenuItem>
          </TextField>
          <TextField select size="small" value={type} onChange={updateFilter("type")} SelectProps={{ SelectDisplayProps: { "aria-label": t("admin.approvalHistory.filterByType") } }} sx={{ width: { xs: "100%", sm: 120 }, flexShrink: 0 }}>
            <MenuItem value="all">{t("admin.approvalHistory.allTypes")}</MenuItem>
            <MenuItem value="health">{t("contentManager.exercises.typeHealth")}</MenuItem>
            <MenuItem value="skill">{t("contentManager.exercises.typeSkill")}</MenuItem>
          </TextField>
          <TextField select size="small" value={level} onChange={updateFilter("level")} SelectProps={{ SelectDisplayProps: { "aria-label": t("admin.approvalHistory.filterByLevel") } }} sx={{ width: { xs: "100%", sm: 150 }, flexShrink: 0 }}>
            <MenuItem value="all">{t("admin.approvalHistory.allLevels")}</MenuItem>
            {levelNames.map((name) => <MenuItem key={name} value={name.toLowerCase()}>{getLevelLabel(name)}</MenuItem>)}
          </TextField>
          <TextField select size="small" value={category} onChange={updateFilter("category")} SelectProps={{ SelectDisplayProps: { "aria-label": t("admin.approvalHistory.filterByCategory") } }} sx={{ width: { xs: "100%", sm: 130 }, flexShrink: 0 }}>
            <MenuItem value="all">{t("admin.approvalHistory.allCategories")}</MenuItem>
            <MenuItem value="REPS">{t("admin.approvalHistory.categoryReps")}</MenuItem>
            <MenuItem value="HOLD">{t("admin.approvalHistory.categoryHold")}</MenuItem>
          </TextField>
          {/* Hai ô ngày độc lập: trước đây đặt "From" muộn hơn "To" thì tự ghi đè "To". */}
          <TextField size="small" type="date" label={t("admin.approvalHistory.fromDate")} value={fromDate} onChange={updateFilter("from")} InputLabelProps={{ shrink: true }} inputProps={{ "aria-label": t("admin.approvalHistory.reviewedFromAria"), max: toDate || undefined }} sx={{ ...dateFilterSx, width: { xs: "100%", md: 155 }, flexShrink: 0 }} />
          <TextField size="small" type="date" label={t("admin.approvalHistory.toDate")} value={toDate} onChange={updateFilter("to")} InputLabelProps={{ shrink: true }} inputProps={{ "aria-label": t("admin.approvalHistory.reviewedToAria"), min: fromDate || undefined }} sx={{ ...dateFilterSx, width: { xs: "100%", md: 155 }, flexShrink: 0 }} />
          <TextField select size="small" value={sort} onChange={updateFilter("sort")} SelectProps={{ SelectDisplayProps: { "aria-label": t("admin.approvalHistory.sortAria") } }} sx={{ width: { xs: "100%", sm: 150 }, flexShrink: 0 }}>
            <MenuItem value="newest">{t("admin.approvalHistory.newestFirst")}</MenuItem><MenuItem value="oldest">{t("admin.approvalHistory.oldestFirst")}</MenuItem>
          </TextField>
          <Tooltip title={t("admin.approvalHistory.clearFilters")}>
            <Button onClick={resetFilters} variant="text" sx={{ minWidth: 0, flexShrink: 0 }}>{t("admin.approvalHistory.clearFilters")}</Button>
          </Tooltip>
        </Stack>

        <ContentDataCard query={query} title={t("admin.approvalHistory.title")}>
          {filteredRows.length === 0 ? <EmptyState message={rows.length ? t("admin.approvalHistory.noMatch") : t("admin.approvalHistory.empty")} /> : (
            <>
              <TableContainer className="staff-card-table">
                <Table size="small" sx={{ minWidth: 980 }}>
                  <TableHead><TableRow sx={HEAD_ROW_SX}>
                    <TableCell sx={{ textAlign: "left !important", pl: 3 }}>{t("admin.approvalHistory.colExercise")}</TableCell><TableCell>{t("admin.approvalHistory.colUploadedBy")}</TableCell><TableCell>{t("admin.approvalHistory.colMuscleGroup")}</TableCell><TableCell>{t("admin.approvalHistory.colLevel")}</TableCell><TableCell>{t("admin.approvalHistory.colDecision")}</TableCell><TableCell>{t("admin.approvalHistory.colReviewed")}</TableCell><TableCell align="center">{t("admin.approvalHistory.colAction")}</TableCell>
                  </TableRow></TableHead>
                  <TableBody>{visibleRows.map((row) => (
                    <TableRow key={row.id} hover sx={{
                      transition: "all .2s ease",
                      "&:hover": { bgcolor: "rgba(139,92,246,0.06)" },
                    }}>
                      <TableCell sx={{ textAlign: "left !important", pl: 3, "& > .MuiStack-root": { justifyContent: "flex-start" } }}><Stack direction="row" spacing={1.25} alignItems="center"><Box sx={{ width: 32, height: 32, borderRadius: 1.5, display: "grid", placeItems: "center", flexShrink: 0, bgcolor: "rgba(168,155,208,0.14)", color: CM.textMuted }}><FitnessIconSmall /></Box><Box sx={{ minWidth: 0, textAlign: "left" }}><Typography variant="body2" fontWeight={600} sx={{ color: "#fff" }}>{row.name}</Typography><Typography variant="caption" sx={{ color: CM.textDim }}>{row.code}</Typography></Box></Stack></TableCell>
                      <TableCell><Stack direction="row" spacing={1} alignItems="center"><Avatar sx={{ width: 28, height: 28, fontSize: 11, fontWeight: 700, bgcolor: "rgba(65,201,173,0.2)", color: "#8dd8c5" }}>{initials(row.createdByName)}</Avatar><Typography variant="caption" sx={{ color: CM.textMuted }}>{row.createdByName || t("admin.approvalHistory.unknown")}</Typography></Stack></TableCell>
                      <TableCell><Typography variant="caption" sx={{ color: CM.textMuted }}>{muscleGroupLabel(row.muscleGroup) || "—"}</Typography></TableCell>
                      <TableCell>
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${getLevelBadgeStyle(row.level)}`}>
                          {row.level ? getLevelLabel(row.level) : t("admin.approvalHistory.defaultLevel")}
                        </span>
                      </TableCell>
                      <TableCell><DarkPill tone={row.decision === "APPROVED" ? "success" : "danger"}>{row.decision === "APPROVED" ? t("admin.approvalHistory.approved") : t("admin.approvalHistory.rejected")}</DarkPill></TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}><Typography variant="caption" sx={{ color: CM.textDim }}>{formatDateTime(row.reviewedAt)}</Typography></TableCell>
                      <TableCell align="center"><Button component={RouterLink} to={historyDetailPath(row)} state={{ historyRow: row, returnTo }} size="small" variant="outlined" sx={{ py: 0.25, px: 1.25, fontSize: 11.5 }}>{t("admin.approvalHistory.view")}</Button></TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              </TableContainer>
              <Box sx={{ px: 2, py: 1 }}>
                <ListPagination page={page} pageSize={PAGE_SIZE} count={filteredRows.length} onPageChange={setPage} countLabelKey="admin.approvalHistory.showingRows" />
              </Box>
              <Box sx={{ px: 2, py: 1.5 }}><DbSourceNote>{t("admin.approvalHistory.decisionsNote", { count: filteredRows.length })}</DbSourceNote></Box>
            </>
          )}
        </ContentDataCard>
      </Card>
    </Box>
  );
}
