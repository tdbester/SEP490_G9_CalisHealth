import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  PaginationItem,
  Skeleton,
  Snackbar,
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
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import PersonOffOutlinedIcon from "@mui/icons-material/PersonOffOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import FilterListRoundedIcon from "@mui/icons-material/FilterListRounded";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { adminUsersApi, apiErrorMessage } from "../api/adminUsers";
import usePageParam, { useListFilters, useReturnTo } from "../hooks/usePageParam";
import useGoToPage from "../hooks/useGoToPage";
import { CM } from "../theme-content";

const PAGE_SIZE = 10;

const ROLE_KEY = { MEMBER: "role.member", CONTENT_MANAGER: "role.contentManager", ADMIN: "role.admin" };
const ROLE_TONE = {
  MEMBER: { fg: "#A78BFA", bg: "rgba(139,92,246,0.16)" },
  CONTENT_MANAGER: { fg: "#F8C858", bg: "rgba(248,200,88,0.14)" },
  ADMIN: { fg: "#FF7799", bg: "rgba(255,119,153,0.15)" },
};
const STATUS_KEY = { ACTIVE: "admin.users.active", INACTIVE: "admin.users.inactive" };
const SORT_KEYS = {
  newest: "admin.users.sortNewest",
  oldest: "admin.users.sortOldest",
  name_asc: "admin.users.sortNameAsc",
  name_desc: "admin.users.sortNameDesc",
};

/** Ngày tham gia theo ngôn ngữ đang chọn: VI -> 12/12/2026, EN -> 12 Dec 2026. */
const fmtDate = (iso, language) =>
  iso
    ? new Date(iso).toLocaleDateString(
      String(language || "").toLowerCase().startsWith("vi") ? "vi-VN" : "en-GB",
      { day: "2-digit", month: "short", year: "numeric" },
    )
    : "-";

const initials = (name) =>
  (name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

function Pill({ children, fg, bg, border }) {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        px: 1.25,
        py: 0.3,
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: "nowrap",
        color: fg,
        bgcolor: bg,
        border: border ? `1px solid ${border}` : "none",
      }}
    >
      {children}
    </Box>
  );
}

function StatCard({ label, value, tone }) {
  return (
    <Box
      sx={{
        flex: 1,
        minWidth: { xs: 0, sm: 180 },
        p: 2.25,
        borderRadius: "16px",
        bgcolor: CM.surface,
        border: `1px solid ${CM.border}`,
      }}
    >
      <Typography sx={{ fontSize: 13, color: CM.textMuted }}>{label}</Typography>
      <Typography sx={{ mt: 0.5, fontSize: { xs: 20, md: 28 }, fontWeight: 700, color: tone || CM.text }}>
        {value == null ? "-" : value.toLocaleString("en-US")}
      </Typography>
    </Box>
  );
}

const fieldSx = {
  "& .MuiOutlinedInput-root": { bgcolor: CM.surfaceSoft, borderRadius: "10px" },
  "& input": { fontSize: { xs: 16, sm: 13.5 } },
};

const headCellSx = {
  color: CM.textDim,
  fontSize: 11.5,
  fontWeight: 700,
  letterSpacing: "0.08em",
  borderBottom: `1px solid ${CM.border}`,
  bgcolor: CM.surfaceSoft,
  whiteSpace: "nowrap",
};
const bodyCellSx = { borderBottom: `1px solid ${CM.border}`, fontSize: 13.5 };
// The theme centres every table cell; the name column is left-aligned so avatar, name and USR id line up.
const userCellSx = { ...bodyCellSx, textAlign: "left" };

/** Admin user management (Figma users-list 1, node 710:520). */
export default function AdminUsersPage() {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Bộ lọc nằm trong URL để quay lại từ trang chi tiết người dùng không bị mất.
  const { filters, setFilter } = useListFilters({
    q: "",
    role: "",
    status: "",
    joinedOn: "",
    sort: "newest",
  });
  const { q, role, status, joinedOn, sort } = filters;
  // Ô tìm kiếm giữ state cục bộ để không giật khi gõ; giá trị đã chốt nằm ở `?q=`.
  const [searchInput, setSearchInput] = useState(filters.q);
  const [page, setPage] = usePageParam();
  const returnTo = useReturnTo();
  const [selected, setSelected] = useState(() => new Set());
  const navigate = useNavigate();
  const location = useLocation();
  // The create page navigates back here with a success message in the router state.
  const [toast, setToast] = useState(location.state?.toast ?? "");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    if (location.state?.toast) navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.title = `${t("admin.users.pageTitle")} | CalisHealth`;
  }, [t]);

  // Debounce the search box so we do not call the API on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilter("q", searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const res = await adminUsersApi.list({ q, role, status, joinedOn, sort, page, size: PAGE_SIZE });
      if (id !== requestId.current) return; // a newer request superseded this one
      setData(res);
      if (res.totalPages > 0 && page >= res.totalPages) setPage(res.totalPages - 1);
    } catch (err) {
      if (id === requestId.current) setError(apiErrorMessage(err, t("admin.users.loadFailed")));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [q, role, status, joinedOn, sort, page, t]);

  useEffect(() => {
    load();
  }, [load]);

  const items = data?.items ?? [];
  const summary = data?.summary;
  const selectedOnPage = useMemo(() => items.filter((u) => selected.has(u.id)).length, [items, selected]);
  const allOnPageSelected = items.length > 0 && selectedOnPage === items.length;

  const toggleOne = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const toggleAllOnPage = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      items.forEach((u) => (allOnPageSelected ? next.delete(u.id) : next.add(u.id)));
      return next;
    });

  const applyStatus = async (active) => {
    const ids = [...selected];
    if (!ids.length) return;
    try {
      const res = await adminUsersApi.setActive(ids, active);
      setToast(t("admin.users.statusUpdated", {
        count: res.affected,
        action: t(active ? "admin.users.activated" : "admin.users.deactivated"),
      }));
      setSelected(new Set());
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  const from = data && data.totalElements > 0 ? data.page * data.size + 1 : 0;
  const to = data ? Math.min((data.page + 1) * data.size, data.totalElements) : 0;
  // Ô "Go to page" cho thanh phân trang MUI của màn này (dùng chung hành vi
  // với ListPagination: chỉ nhảy khi nhấn Enter, kẹp trong 1..totalPages).
  const {
    draft: pageDraft,
    onChange: onPageDraftChange,
    onKeyDown: onPageKeyDown,
    onBlur: onPageBlur,
  } = useGoToPage((data?.page ?? 0) + 1, data?.totalPages ?? 1, (target) => setPage(target - 1));
  return (
    <Box sx={{ p: { xs: 2, md: 3.5 } }}>
      <Typography sx={{ fontSize: 13, color: CM.textMuted }}>{t("admin.users.breadcrumb")}</Typography>

      <Box
        data-guide="admin-users-header"
        sx={{
          mt: 1,
          mb: 3,
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 2,
        }}
      >
        <Box sx={{ maxWidth: 640 }}>
          <Typography component="h1" sx={{ fontSize: { xs: 24, md: 34 }, fontWeight: 700, lineHeight: 1.2 }}>
            {t("admin.users.pageTitle")}
          </Typography>
          <Typography sx={{ mt: 0.75, fontSize: 14, color: CM.textMuted }}>
            {t("admin.users.description")}
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/admin/users/create")}
          sx={{ background: CM.buttonGradient, borderRadius: "10px", px: 2.25 }}>
          {t("admin.users.addStaff")}
        </Button>
      </Box>

      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 3 }}>
        <StatCard label={t("admin.users.allUsers")} value={summary?.total} />
        <StatCard label={t("admin.users.active")} value={summary?.active} tone={CM.green} />
        <StatCard label={t("admin.users.inactive")} value={summary?.inactive} tone={CM.pink} />
      </Box>

      <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", mb: 2, alignItems: "center" }}>
        <TextField
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t("admin.users.searchPlaceholder")}
          inputProps={{ "aria-label": t("admin.users.searchAria") }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon sx={{ fontSize: 19, color: CM.textDim }} />
              </InputAdornment>
            ),
          }}
          sx={{ ...fieldSx, flex: "1 1 200px", maxWidth: 392 }}
        />
        <TextField
          select
          value={role}
          onChange={(e) => setFilter("role", e.target.value)}
          inputProps={{ "aria-label": t("admin.users.filterByRole") }}
          SelectProps={{
            displayEmpty: true,
            renderValue: (v) =>
              v ? t("admin.users.rolePrefix", { role: t(ROLE_KEY[v]) }) : t("admin.users.roleAll"),
          }}
          sx={{ ...fieldSx, width: { xs: "100%", sm: 220 } }}
        >
          <MenuItem value="">{t("admin.users.roleAll")}</MenuItem>
          {Object.keys(ROLE_KEY).map((r) => (
            <MenuItem key={r} value={r}>
              {t(ROLE_KEY[r])}
            </MenuItem>
          ))}
        </TextField>
        <Button
          className="staff-filter-toggle"
          variant="outlined"
          size="small"
          startIcon={<FilterListRoundedIcon />}
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((v) => !v)}
          sx={{ borderColor: CM.borderStrong, color: "#fff", flex: "0 0 auto" }}
        >
          {t("common.ui.filter", "Bộ lọc")}
        </Button>
        <Box className="staff-filter-toolbar-desktop" sx={{ display: "contents" }}>
          <TextField
          select
          value={status}
          onChange={(e) => setFilter("status", e.target.value)}
          inputProps={{ "aria-label": t("admin.users.filterByStatus") }}
          SelectProps={{
            displayEmpty: true,
            renderValue: (v) =>
              v ? t("admin.users.statusPrefix", { status: t(STATUS_KEY[v]) }) : t("admin.users.statusAll"),
          }}
          sx={{ ...fieldSx, width: { xs: "100%", sm: 190 } }}
        >
          <MenuItem value="">{t("admin.users.statusAll")}</MenuItem>
          {Object.keys(STATUS_KEY).map((s) => (
            <MenuItem key={s} value={s}>
              {t(STATUS_KEY[s])}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          type="date"
          label={t("admin.users.joinedDate")}
          value={joinedOn}
          onChange={(e) => setFilter("joinedOn", e.target.value)}
          InputLabelProps={{ shrink: true }}
          inputProps={{ "aria-label": t("admin.users.filterByJoinedDate") }}
          sx={{
            ...fieldSx,
            width: { xs: "100%", sm: 190 },
            // The native calendar icon is dark by default; invert it so it shows white on the dark theme.
            "& input::-webkit-calendar-picker-indicator": { filter: "invert(1)", cursor: "pointer" },
          }}
        />
        {(status || joinedOn) && (
          <Button
            color="inherit"
            onClick={() => {
              setFilter("status", "");
              setFilter("joinedOn", "");
            }}
            sx={{ borderRadius: "10px" }}
          >
            {t("admin.users.clearFilters")}
          </Button>
        )}
        <TextField
          select
          value={sort}
          onChange={(e) => setFilter("sort", e.target.value)}
          inputProps={{ "aria-label": t("admin.users.sortUsers") }}
          sx={{ ...fieldSx, width: { xs: "100%", sm: 230 } }}
        >
          {Object.keys(SORT_KEYS).map((s) => (
            <MenuItem key={s} value={s}>
              {t(SORT_KEYS[s])}
            </MenuItem>
          ))}
        </TextField>
        </Box>
      </Box>
      {filtersOpen ? (
        <Box className="staff-filter-sheet">
          <TextField
          select
          value={status}
          onChange={(e) => setFilter("status", e.target.value)}
          inputProps={{ "aria-label": t("admin.users.filterByStatus") }}
          SelectProps={{
            displayEmpty: true,
            renderValue: (v) =>
              v ? t("admin.users.statusPrefix", { status: t(STATUS_KEY[v]) }) : t("admin.users.statusAll"),
          }}
          sx={{ ...fieldSx, width: { xs: "100%", sm: 190 } }}
        >
          <MenuItem value="">{t("admin.users.statusAll")}</MenuItem>
          {Object.keys(STATUS_KEY).map((s) => (
            <MenuItem key={s} value={s}>
              {t(STATUS_KEY[s])}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          type="date"
          label={t("admin.users.joinedDate")}
          value={joinedOn}
          onChange={(e) => setFilter("joinedOn", e.target.value)}
          InputLabelProps={{ shrink: true }}
          inputProps={{ "aria-label": t("admin.users.filterByJoinedDate") }}
          sx={{
            ...fieldSx,
            width: { xs: "100%", sm: 190 },
            // The native calendar icon is dark by default; invert it so it shows white on the dark theme.
            "& input::-webkit-calendar-picker-indicator": { filter: "invert(1)", cursor: "pointer" },
          }}
        />
        {(status || joinedOn) && (
          <Button
            color="inherit"
            onClick={() => {
              setFilter("status", "");
              setFilter("joinedOn", "");
            }}
            sx={{ borderRadius: "10px" }}
          >
            {t("admin.users.clearFilters")}
          </Button>
        )}
        <TextField
          select
          value={sort}
          onChange={(e) => setFilter("sort", e.target.value)}
          inputProps={{ "aria-label": t("admin.users.sortUsers") }}
          sx={{ ...fieldSx, width: { xs: "100%", sm: 230 } }}
        >
          {Object.keys(SORT_KEYS).map((s) => (
            <MenuItem key={s} value={s}>
              {t(SORT_KEYS[s])}
            </MenuItem>
          ))}
        </TextField>
        </Box>
      ) : null}

      {selected.size > 0 && (
        <Box
          role="region"
          aria-label={t("admin.users.bulkActions")}
          sx={{
            mb: 2,
            px: 2,
            py: 1.25,
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            flexWrap: "wrap",
            borderRadius: "12px",
            bgcolor: "rgba(139,92,246,0.14)",
            border: `1px solid ${CM.borderStrong}`,
            "@media (max-width:768px)": {
              position: "sticky",
              bottom: "calc(8px + var(--safe-bottom, 0px))",
              zIndex: 20,
              boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
            },
          }}
        >
          <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
            {t("admin.users.selectedCount", { count: selected.size })}
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Tooltip title={t("admin.users.activateSelected")}>
            <IconButton
              aria-label={t("admin.users.activateSelectedAria")}
              onClick={() => applyStatus(true)}
              sx={{
                color: CM.green,
                border: `1px solid rgba(120,232,136,0.35)`,
                "&:hover": { bgcolor: "rgba(120,232,136,0.12)" },
              }}
            >
              <PersonOutlineOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title={t("admin.users.deactivateSelected")}>
            <IconButton
              aria-label={t("admin.users.deactivateSelectedAria")}
              onClick={() => applyStatus(false)}
              sx={{
                color: CM.pink,
                border: `1px solid rgba(255,119,153,0.35)`,
                "&:hover": { bgcolor: "rgba(255,119,153,0.12)" },
              }}
            >
              <PersonOffOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Button color="inherit" size="small" onClick={() => setSelected(new Set())}>
            {t("admin.users.clear")}
          </Button>
        </Box>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {/* Mobile: thead (chứa checkbox chọn tất cả) bị ẩn khi card-hoá nên có thanh riêng. */}
      {items.length > 0 && (
        <Box
          sx={{
            display: { xs: "flex", md: "none" },
            alignItems: "center",
            gap: 0.5,
            mb: 1.5,
            px: 1,
            py: 0.5,
            borderRadius: "12px",
            bgcolor: CM.surface,
            border: `1px solid ${CM.border}`,
          }}
        >
          <Checkbox
            checked={allOnPageSelected}
            indeterminate={selectedOnPage > 0 && !allOnPageSelected}
            onChange={toggleAllOnPage}
            inputProps={{ "aria-label": t("admin.users.selectAll") }}
            sx={{ minWidth: 44, minHeight: 44 }}
          />
          <Typography sx={{ fontSize: 13.5, fontWeight: 600, flex: 1, minWidth: 0 }}>
            {t("admin.users.selectAll")}
          </Typography>
          {selected.size > 0 && (
            <Typography sx={{ fontSize: 12.5, color: CM.textMuted, flexShrink: 0 }}>
              {t("admin.users.selectedCount", { count: selected.size })}
            </Typography>
          )}
        </Box>
      )}

      <TableContainer sx={{ borderRadius: "16px", bgcolor: CM.surface, border: `1px solid ${CM.border}` }} data-guide="admin-users-list" className="staff-card-table">
        {/* tableLayout fixed: độ rộng cột lấy từ hàng header, không co giãn theo nội
            dung từng trang -> trang 2 trở đi thẳng hàng với trang 1. */}
        <Table aria-label={t("admin.users.tableAria")} sx={{ minWidth: 860, tableLayout: "fixed" }}>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" sx={{ ...headCellSx, width: 56 }}>
                <Checkbox
                  checked={allOnPageSelected}
                  indeterminate={selectedOnPage > 0 && !allOnPageSelected}
                  onChange={toggleAllOnPage}
                  inputProps={{ "aria-label": t("admin.users.selectAll") }}
                />
              </TableCell>
              <TableCell sx={{ ...headCellSx, textAlign: "left", width: "26%" }}>{t("admin.users.colUser")}</TableCell>
              <TableCell sx={{ ...headCellSx, width: "22%" }}>{t("admin.users.colEmail")}</TableCell>
              <TableCell sx={{ ...headCellSx, width: 120 }}>{t("admin.users.colRole")}</TableCell>
              <TableCell sx={{ ...headCellSx, width: 110 }}>{t("admin.users.colStatus")}</TableCell>
              <TableCell sx={{ ...headCellSx, width: 140 }}>{t("admin.users.colJoined")}</TableCell>
              <TableCell sx={{ ...headCellSx, width: 110 }}>{t("admin.users.colActions")}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && !data
              ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7} sx={bodyCellSx}>
                      <Skeleton height={36} />
                    </TableCell>
                  </TableRow>
                ))
              : items.map((u) => {
                  const tone = ROLE_TONE[u.role] ?? ROLE_TONE.MEMBER;
                  return (
                    <TableRow key={u.id} hover selected={selected.has(u.id)}
                      sx={{ opacity: loading ? 0.6 : 1, transition: "opacity .15s" }}>
                      <TableCell padding="checkbox" sx={bodyCellSx}>
                        <Checkbox
                          checked={selected.has(u.id)}
                          onChange={() => toggleOne(u.id)}
                          inputProps={{ "aria-label": t("admin.users.selectUser", { name: u.fullName }) }}
                        />
                      </TableCell>
                      <TableCell sx={userCellSx}>
                        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "flex-start", gap: 1.5 }}>
                          <Box
                            aria-hidden
                            sx={{
                              width: 38,
                              height: 38,
                              flexShrink: 0,
                              display: "grid",
                              placeItems: "center",
                              borderRadius: "50%",
                              fontSize: 13,
                              fontWeight: 700,
                              background: CM.gradientSoft,
                              color: CM.violetBright,
                            }}
                          >
                            {initials(u.fullName)}
                          </Box>
                          <Box sx={{ minWidth: 0, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
                            <Typography sx={{ overflowWrap: "anywhere", fontSize: 14, fontWeight: 600, textAlign: "left", maxWidth: "100%" }} >
                              {u.fullName}
                            </Typography>
                            <Box sx={{ mt: 0.25 }}>
                              <Pill fg={CM.textMuted} bg="rgba(150,124,255,0.1)">
                                {u.userCode}
                              </Pill>
                            </Box>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ ...bodyCellSx, color: CM.textMuted }}>{u.email}</TableCell>
                      <TableCell sx={bodyCellSx}>
                        <Pill fg={tone.fg} bg={tone.bg}>
                          {t(ROLE_KEY[u.role] ?? `role.${u.role?.toLowerCase()}`, u.role)}
                        </Pill>
                      </TableCell>
                      <TableCell sx={bodyCellSx}>
                        {u.active ? (
                          <Pill fg={CM.green} bg="rgba(120,232,136,0.13)">{t("admin.users.active")}</Pill>
                        ) : (
                          <Pill fg={CM.textMuted} bg="rgba(168,155,208,0.14)">{t("admin.users.inactive")}</Pill>
                        )}
                      </TableCell>
                      <TableCell sx={{ ...bodyCellSx, color: CM.textMuted }}>{fmtDate(u.createdAt, i18n.language)}</TableCell>
                      <TableCell sx={bodyCellSx}>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => navigate(`/admin/users/${u.id}`, { state: { returnTo } })}
                          aria-label={t("admin.users.viewDetailsAria", { name: u.fullName })}
                          sx={{ borderRadius: "8px", minWidth: { xs: 0, sm: 84 } }}
                        >
                          {t("admin.users.details")}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
            {!loading && !error && items.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ ...bodyCellSx, py: 6, color: CM.textMuted }}>
                  {t("admin.users.empty")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {data && data.totalElements > 0 && (
        <Box
          sx={{
            mt: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 2,
          }}
        >
          <Typography sx={{ fontSize: 13, color: CM.textMuted }}>
            {t("admin.users.showing", {
              from,
              to,
              total: data.totalElements.toLocaleString("en-US"),
            })}
          </Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <TextField
              size="small"
              value={pageDraft}
              onChange={onPageDraftChange}
              onBlur={onPageBlur}
              onKeyDown={onPageKeyDown}
              inputProps={{
                inputMode: "numeric",
                "aria-label": t("common.pagination.goToPageAria"),
                style: { width: 44, textAlign: "center", padding: "6px 4px" },
              }}
              label={t("common.pagination.page")}
              sx={{ width: 92, "& .MuiInputBase-root": { height: 34 } }}
            />
            <Pagination
              count={data.totalPages}
              page={data.page + 1}
              onChange={(_, p) => setPage(p - 1)}
              shape="rounded"
              color="primary"
              renderItem={(item) => (
                <PaginationItem
                  {...item}
                  slots={{
                    previous: () => <span>{t("admin.users.previous")}</span>,
                    next: () => <span>{t("admin.users.next")}</span>,
                  }}
                />
              )}
            />
          </Box>
        </Box>
      )}

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4000}
        onClose={() => setToast("")}
        message={toast}
      />
    </Box>
  );
}
