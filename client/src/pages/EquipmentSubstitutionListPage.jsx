import { useMemo, useState } from "react";
import {
  Alert, Autocomplete, Box, Button, Card, CircularProgress, FormControl, InputLabel, MenuItem, Select,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip,
  Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import FilterListRoundedIcon from "@mui/icons-material/FilterListRounded";
import FitnessCenterRoundedIcon from "@mui/icons-material/FitnessCenterRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import InputAdornment from "@mui/material/InputAdornment";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import { useTranslation } from "react-i18next";
import { contentManagerApi } from "../api/contentManager";
import { useApiMutation, useApiQuery } from "../hooks";
import usePageParam, { useListFilters } from "../hooks/usePageParam";
import { CONTENT_PATHS, ContentPageHeader, DarkPill, SummaryCard } from "../components/ContentShared";
import ListPagination from "../components/ListPagination";
import { CM } from "../theme-content";
import { EQUIPMENT_CODES, EQUIPMENT_FALLBACK_LABELS } from "../utils/equipment";
import { contentText } from "../utils/exerciseLabels";
import "./WorkoutListPage.css";

const BREADCRUMB = [
  { labelKey: "nav.contentManagerRole", to: CONTENT_PATHS.dashboard },
  { labelKey: "nav.equipmentSubstitutions" },
];

const COLUMN_WIDTHS = ["22%", "22%", "16%", "18%", "12%", "10%"];

/** Số dòng mỗi trang — giống /admin/users để các bảng phân trang đồng nhất. */
const PAGE_SIZE = 10;

/**
 * Quan ly ánh xa dung cu cho ke hoach tap.
 *
 * <p>He thong TU suy ra bai thay the tu cay progression (cung nhom co, cung do kho,
 * khong can dung cu). Man nay dung khi hai bai khac nhau ve co che nhung cung vai
 * tro trong buoi tap — nguoi quan ly khai bao cap do de he thong dung dung y minh.</p>
 */
export default function EquipmentSubstitutionListPage() {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    exerciseCode: "",
    replacementCode: "",
    requiredEquipment: "PULL_UP_BAR",
    relationType: "EQUIPMENT_VARIANT",
    priority: 100,
    note: "",
  });
  const [page, setPage] = usePageParam();
  const [formError, setFormError] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Bộ lọc bảng nằm trong URL để quay lại không bị mất lựa chọn.
  const { filters, setFilter } = useListFilters({
    q: "", equipment: "all", relation: "all", priority: "all",
  });
  const search = filters.q;
  const equipmentFilter = filters.equipment;
  const relationFilter = filters.relation;
  const priorityFilter = filters.priority;

  const { data, isLoading, error, isFetching, refetch, setData } =
    useApiQuery(() => contentManagerApi.equipmentSubstitutions());

  /**
   * Toàn bộ bài tập để chọn bằng tên thay vì gõ mã.
   *
   * <p>Payload gửi lên vẫn là {@code code} của bài (backend giữ nguyên hợp đồng);
   * autocomplete chỉ đổi cách nhập cho dễ dùng.</p>
   */
  const exercisesQuery = useApiQuery(() => contentManagerApi.exercises());
  const exerciseOptions = useMemo(
    () => (Array.isArray(exercisesQuery.data) ? exercisesQuery.data : []),
    [exercisesQuery.data],
  );
  /** Mã bài -> dữ liệu bài, để tên hiển thị đúng theo ngôn ngữ đang dùng. */
  const exerciseByCode = useMemo(() => {
    const map = new Map();
    exerciseOptions.forEach((exercise) => {
      if (exercise?.code) map.set(exercise.code, exercise);
    });
    return map;
  }, [exerciseOptions]);
  /**
   * Tên của bài trong bảng thay thế; mã vẫn hiện nhỏ bên dưới để đối chiếu.
   * Dùng contentText để bản tiếng Việt chỉ hiện khi giao diện đang là tiếng Việt.
   */
  const nameOf = (code) => {
    const exercise = exerciseByCode.get(code);
    return contentText(exercise?.name, exercise?.nameVi) || code;
  };

  const createMutation = useApiMutation(
    (payload) => contentManagerApi.createEquipmentSubstitution(payload),
    {
      onSuccess: (created) => {
        setData((current) => (Array.isArray(current) ? [...current, created] : current));
        setOpen(false);
        setFormError("");
      },
    },
  );
  const deleteMutation = useApiMutation(
    (id) => contentManagerApi.deleteEquipmentSubstitution(id),
    {
      onSuccess: (_, id) => setData((current) => (Array.isArray(current)
        ? current.filter((item) => item.id !== id) : current)),
    },
  );

  const rows = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const activeCount = rows.filter((item) => item.status === "ACTIVE").length;
  // Lựa chọn của bộ lọc lấy từ dữ liệu thật để không hardcode.
  const uniqueSorted = (values) => [...new Set(values)].sort((a, b) => a - b);
  const priorityOptions = useMemo(
    () => uniqueSorted(rows.map((item) => Number(item.priority)).filter((n) => Number.isFinite(n))),
    [rows],
  );
  const equipmentOptions = useMemo(
    () => [...new Set(rows.map((item) => item.requiredEquipment).filter(Boolean))].sort(),
    [rows],
  );
  const relationOptions = useMemo(
    () => [...new Set(rows.map((item) => item.relationType).filter(Boolean))].sort(),
    [rows],
  );
  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    // Tìm theo tên bài (cả bài gốc và bài thay thế) hoặc mã, để gõ "chống đẩy" hay "EX_" đều ra.
    // Tìm trên cả bản tiếng Anh lẫn tiếng Việt để không phụ thuộc ngôn ngữ giao diện đang chọn.
    const matchesName = (code) => {
      const exercise = exerciseByCode.get(code);
      const names = [exercise?.name, exercise?.nameVi, code].filter(Boolean);
      return names.some((name) => String(name).toLowerCase().includes(term));
    };
    return rows.filter((item) => {
      const matchesSearch = !term
        || String(item.code || "").toLowerCase().includes(term)
        || String(item.replacementCode || "").toLowerCase().includes(term)
        || matchesName(item.code)
        || matchesName(item.replacementCode);
      const matchesEquipment = equipmentFilter === "all" || item.requiredEquipment === equipmentFilter;
      const matchesRelation = relationFilter === "all" || item.relationType === relationFilter;
      const matchesPriority = priorityFilter === "all" || String(item.priority) === priorityFilter;
      return matchesSearch && matchesEquipment && matchesRelation && matchesPriority;
    });
    // i18n.language nằm trong deps để đổi ngôn ngữ là tên bài đổi theo.
  }, [rows, search, equipmentFilter, relationFilter, priorityFilter, exerciseByCode, i18n.language]);
  const safePage = Math.min(page, Math.max(0, Math.ceil(filteredRows.length / PAGE_SIZE) - 1));
  const pageRows = filteredRows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const equipmentLabel = (code) => {
    if (!code) return "";
    const key = `member.survey.questions.AVAILABLE_EQUIPMENT.options.${code}`;
    const translated = t(key, { defaultValue: "" });
    return translated || EQUIPMENT_FALLBACK_LABELS[code] || code;
  };

  const submit = (event) => {
    event.preventDefault();
    if (!form.exerciseCode.trim() || !form.replacementCode.trim()) {
      setFormError(t("contentManager.equipmentSubstitutions.fieldsRequired"));
      return;
    }
    setFormError("");
    createMutation.mutate({
      exerciseCode: form.exerciseCode.trim(),
      replacementCode: form.replacementCode.trim(),
      requiredEquipment: form.requiredEquipment,
      relationType: form.relationType,
      priority: Number(form.priority) || 100,
      note: form.note.trim() || null,
    });
  };

  return (
    <Box className="workout-list-page" sx={{ maxWidth: 1280, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 } }}>
      <ContentPageHeader
        breadcrumb={BREADCRUMB}
        guideId="cm-equipment-header"
        title={t("contentManager.equipmentSubstitutions.pageTitle")}
        description={t("contentManager.equipmentSubstitutions.pageDescription")}
        action={(
          <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setOpen((value) => !value)}>
            {t("contentManager.equipmentSubstitutions.create")}
          </Button>
        )}
      />

      <Box component="section" sx={{ mt: 2.5, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" } }}>
        <SummaryCard label={t("contentManager.equipmentSubstitutions.allRules")} count={rows.length} detail={t("contentManager.equipmentSubstitutions.rules")} />
        <SummaryCard label={t("contentManager.equipmentSubstitutions.active")} tone="success" count={activeCount} detail={t("contentManager.equipmentSubstitutions.rules")} />
        <SummaryCard label={t("contentManager.equipmentSubstitutions.variants")} tone="warning" count={rows.filter((item) => item.relationType === "EQUIPMENT_VARIANT").length} detail={t("contentManager.equipmentSubstitutions.rules")} />
      </Box>

      {open && (
        <Card sx={{ mt: 2.5, p: 2.5 }}>
          <Typography variant="h6" sx={{ color: "#fff", fontSize: 16, mb: 0.5 }}>
            {t("contentManager.equipmentSubstitutions.formTitle")}
          </Typography>
          <Typography variant="body2" sx={{ color: CM.textDim, mb: 2 }}>
            {t("contentManager.equipmentSubstitutions.formHint")}
          </Typography>
          {/* Giải thích ưu tiên: số nhỏ được xét trước. */}
          <Alert
            severity="info"
            icon={<InfoOutlinedIcon fontSize="inherit" />}
            sx={{ mb: 2, py: 0.5 }}
          >
            {t("contentManager.equipmentSubstitutions.priorityExplain")}
          </Alert>
          <Box component="form" onSubmit={submit}>
            <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
              {/* Chọn bài bằng TÊN (autocomplete) thay vì gõ mã; payload vẫn gửi code. */}
              <Autocomplete
                size="small"
                fullWidth
                options={exerciseOptions}
                value={exerciseOptions.find((exercise) => exercise.code === form.exerciseCode) || null}
                onChange={(_, option) => setForm({ ...form, exerciseCode: option?.code || "" })}
                getOptionLabel={(option) => option?.nameVi || option?.name || option?.code || ""}
                isOptionEqualToValue={(option, value) => option?.code === value?.code}
                filterOptions={(options, { inputValue }) => {
                  const term = inputValue.trim().toLowerCase();
                  if (!term) return options;
                  return options.filter((option) =>
                    String(option.code || "").toLowerCase().includes(term)
                    || String(option.name || "").toLowerCase().includes(term)
                    || String(option.nameVi || "").toLowerCase().includes(term));
                }}
                renderOption={(props, option) => (
                  <li {...props} key={option.code}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" sx={{ color: "#fff" }}>
                        {option.nameVi || option.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: CM.textDim }}>{option.code}</Typography>
                    </Box>
                  </li>
                )}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    required
                    label={t("contentManager.equipmentSubstitutions.colExercise")}
                    placeholder={t("contentManager.equipmentSubstitutions.searchExercisePlaceholder")}
                  />
                )}
              />
              <Autocomplete
                size="small"
                fullWidth
                options={exerciseOptions}
                value={exerciseOptions.find((exercise) => exercise.code === form.replacementCode) || null}
                onChange={(_, option) => setForm({ ...form, replacementCode: option?.code || "" })}
                getOptionLabel={(option) => option?.nameVi || option?.name || option?.code || ""}
                isOptionEqualToValue={(option, value) => option?.code === value?.code}
                filterOptions={(options, { inputValue }) => {
                  const term = inputValue.trim().toLowerCase();
                  if (!term) return options;
                  return options.filter((option) =>
                    String(option.code || "").toLowerCase().includes(term)
                    || String(option.name || "").toLowerCase().includes(term)
                    || String(option.nameVi || "").toLowerCase().includes(term));
                }}
                renderOption={(props, option) => (
                  <li {...props} key={option.code}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" sx={{ color: "#fff" }}>
                        {option.nameVi || option.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: CM.textDim }}>{option.code}</Typography>
                    </Box>
                  </li>
                )}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    required
                    label={t("contentManager.equipmentSubstitutions.colReplacement")}
                    placeholder={t("contentManager.equipmentSubstitutions.searchExercisePlaceholder")}
                  />
                )}
              />
              <FormControl size="small" sx={{ minWidth: { xs: 0, md: 200 }, flex: { md: 1 } }}>
                <InputLabel id="cm-equipment-label">{t("contentManager.equipmentSubstitutions.colRequired")}</InputLabel>
                <Select
                  labelId="cm-equipment-label" label={t("contentManager.equipmentSubstitutions.colRequired")}
                  value={form.requiredEquipment}
                  onChange={(event) => setForm({ ...form, requiredEquipment: event.target.value })}
                >
                  {EQUIPMENT_CODES.map((code) => (
                    <MenuItem key={code} value={code}>{equipmentLabel(code)}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: { xs: 0, md: 220 }, flex: { md: 1 } }}>
                <InputLabel id="cm-relation-label">{t("contentManager.equipmentSubstitutions.colRelation")}</InputLabel>
                <Select
                  labelId="cm-relation-label" label={t("contentManager.equipmentSubstitutions.colRelation")}
                  value={form.relationType}
                  onChange={(event) => setForm({ ...form, relationType: event.target.value })}
                >
                  <MenuItem value="EQUIPMENT_VARIANT">{t("contentManager.equipmentSubstitutions.relationVariant")}</MenuItem>
                  <MenuItem value="EQUIPMENT_ONLY">{t("contentManager.equipmentSubstitutions.relationOnly")}</MenuItem>
                </Select>
              </FormControl>
              <TextField
                size="small" label={t("contentManager.equipmentSubstitutions.colPriority")} type="number"
                value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}
                sx={{ width: { xs: "100%", md: 120 } }}
                // Giải thích rõ: số NHỎ = ưu tiên CAO (hệ thống sắp tăng dần).
                helperText={t("contentManager.equipmentSubstitutions.priorityHint")}
              />
              <TextField
                size="small" fullWidth label={t("contentManager.equipmentSubstitutions.colNote")}
                value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })}
              />
            </Stack>
            {(formError || createMutation.error) && (
              <Alert severity="error" sx={{ mt: 2 }} onClose={() => { setFormError(""); createMutation.reset(); }}>
                {formError || createMutation.error.message}
              </Alert>
            )}
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <Button type="submit" variant="contained" disabled={createMutation.isPending}>
                {createMutation.isPending ? <CircularProgress size={18} /> : t("contentManager.equipmentSubstitutions.save")}
              </Button>
              <Button variant="text" onClick={() => setOpen(false)}>
                {t("contentManager.equipmentSubstitutions.cancel")}
              </Button>
            </Stack>
          </Box>
        </Card>
      )}

      <Card sx={{ mt: 2.5, overflow: "hidden" }} data-guide="cm-equipment-list">
        {/* Thanh tìm kiếm + lọc: tìm theo TÊN bài, lọc theo dụng cụ, loại quan hệ, ưu tiên. */}
        <Stack
          direction="row"
          spacing={1.5}
          alignItems="center"
          sx={{ p: 1.5, borderBottom: `1px solid ${CM.border}` }}
        >
          <TextField
            size="small"
            fullWidth
            value={search}
            onChange={(event) => { setFilter("q", event.target.value); setPage(0); }}
            placeholder={t("contentManager.equipmentSubstitutions.searchPlaceholder")}
            inputProps={{ "aria-label": t("contentManager.equipmentSubstitutions.searchPlaceholder") }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" color="disabled" />
                </InputAdornment>
              ),
            }}
            sx={{ flex: 1, minWidth: { xs: 0, sm: 220 }, "& input": { fontSize: { xs: 16, sm: 13.5 } } }}
          />
          <Button
            className="staff-filter-toggle"
            variant="outlined"
            size="small"
            startIcon={<FilterListRoundedIcon />}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((current) => !current)}
            sx={{ borderColor: CM.borderStrong, color: "#fff", flex: "0 0 auto" }}
          >
            {t("common.ui.filter", "Bộ lọc")}
          </Button>
        </Stack>
        {filtersOpen ? (
          <Stack className="staff-filter-sheet" direction={{ xs: "column", md: "row" }}>
            <TextField
              select size="small" value={equipmentFilter}
              onChange={(event) => { setFilter("equipment", event.target.value); setPage(0); }}
              SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.equipmentSubstitutions.filterByEquipment") } }}
              sx={{ minWidth: { xs: 0, sm: 160 } }}
            >
              <MenuItem value="all">{t("contentManager.equipmentSubstitutions.allEquipment")}</MenuItem>
              {equipmentOptions.map((code) => (
                <MenuItem key={code} value={code}>{equipmentLabel(code)}</MenuItem>
              ))}
            </TextField>
            <TextField
              select size="small" value={relationFilter}
              onChange={(event) => { setFilter("relation", event.target.value); setPage(0); }}
              SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.equipmentSubstitutions.filterByRelation") } }}
              sx={{ minWidth: { xs: 0, sm: 180 } }}
            >
              <MenuItem value="all">{t("contentManager.equipmentSubstitutions.allRelations")}</MenuItem>
              {relationOptions.map((type) => (
                <MenuItem key={type} value={type}>
                  {type === "EQUIPMENT_VARIANT"
                    ? t("contentManager.equipmentSubstitutions.relationVariant")
                    : t("contentManager.equipmentSubstitutions.relationOnly")}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select size="small" value={priorityFilter}
              onChange={(event) => { setFilter("priority", event.target.value); setPage(0); }}
              SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.equipmentSubstitutions.filterByPriority") } }}
              sx={{ minWidth: { xs: 0, sm: 140 } }}
            >
              <MenuItem value="all">{t("contentManager.equipmentSubstitutions.allPriorities")}</MenuItem>
              {priorityOptions.map((priority) => (
                <MenuItem key={priority} value={String(priority)}>{priority}</MenuItem>
              ))}
            </TextField>
          </Stack>
        ) : null}
        {isLoading ? (
          <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
            <CircularProgress size={24} />
          </Box>
        ) : error ? (
          <Box sx={{ py: 6, px: 2 }}>
            <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => refetch()}>{t("common.ui.retry")}</Button>}>
              {t("contentManager.equipmentSubstitutions.loadFailed", { message: error.message })}
            </Alert>
          </Box>
        ) : (
          <>
          <TableContainer className="staff-card-table">
            <Table size="small" sx={{
              minWidth: 900, tableLayout: "fixed",
              "& th, & td": { textAlign: "center", verticalAlign: "middle", px: 1.5 },
              // Hai cột tên bài luôn căn trái để logo và tên thẳng hàng nhau.
              // Cần !important vì rule "& td" ở trên có độ ưu tiên cao hơn class của TableCell.
              "& th:first-of-type, & td:first-of-type, & th:nth-of-type(2), & td:nth-of-type(2)": { textAlign: "left !important", pl: 3 },
            }}>
              <colgroup>
                {COLUMN_WIDTHS.map((width, index) => <col key={index} style={{ width }} />)}
              </colgroup>
              <TableHead>
                <TableRow sx={{
                  "& th": {
                    bgcolor: "rgba(19,10,39,0.85)", color: CM.textMuted, fontWeight: 700, fontSize: 11,
                    textTransform: "uppercase", letterSpacing: 0.6, whiteSpace: "nowrap", py: 1.5,
                  },
                }}>
                  <TableCell>{t("contentManager.equipmentSubstitutions.colExercise")}</TableCell>
                  <TableCell>{t("contentManager.equipmentSubstitutions.colReplacement")}</TableCell>
                  <TableCell>{t("contentManager.equipmentSubstitutions.colRequired")}</TableCell>
                  <TableCell>{t("contentManager.equipmentSubstitutions.colRelation")}</TableCell>
                  <TableCell>{t("contentManager.equipmentSubstitutions.colPriority")}</TableCell>
                  <TableCell>{t("contentManager.equipmentSubstitutions.colAction")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {pageRows.map((item) => (
                  <TableRow key={item.id} hover sx={{ "& td": { borderColor: CM.border, py: 1.5 } }}>
                    <TableCell data-label={t("contentManager.equipmentSubstitutions.colReplacement")} sx={{ textAlign: "left !important" }}>
                      {/*
                        Theme `MuiTableCell` ép mọi Stack con về căn giữa
                        (`& > .MuiStack-root { justifyContent: center }`), độ ưu tiên
                        cao hơn prop của Stack -> phải dùng !important để logo, tên
                        và mã bài thẳng hàng bên trái.
                      */}
                      <Stack
                        direction="row"
                        spacing={1.25}
                        alignItems="flex-start"
                        sx={{
                          minWidth: 0,
                          justifyContent: "flex-start !important",
                          alignItems: "flex-start !important",
                        }}
                      >
                        <Box className="workout-row-mark" aria-hidden="true"><FitnessCenterRoundedIcon /></Box>
                        <Box sx={{ minWidth: 0, textAlign: "left" }}>
                          <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: "anywhere", color: "#fff", textAlign: "left" }}>
                            {nameOf(item.code)}
                          </Typography>
                          <Typography variant="caption" sx={{ color: CM.textDim, display: "block", textAlign: "left" }}>{item.code}</Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell data-label={t("contentManager.equipmentSubstitutions.colReplacement")} sx={{ textAlign: "left !important" }}>
                      <Typography variant="body2" sx={{ color: "#fff", fontWeight: 600, textAlign: "left" }}>{nameOf(item.replacementCode)}</Typography>
                      <Typography variant="caption" sx={{ color: CM.textDim, display: "block", textAlign: "left" }}>{item.replacementCode}</Typography>
                    </TableCell>
                    <TableCell data-label={t("contentManager.equipmentSubstitutions.colRequired")}>
                      <DarkPill tone="sky">{equipmentLabel(item.requiredEquipment)}</DarkPill>
                    </TableCell>
                    <TableCell data-label={t("contentManager.equipmentSubstitutions.colRelation")}>
                      <DarkPill tone={item.relationType === "EQUIPMENT_VARIANT" ? "teal" : "primary"}>
                        {item.relationType === "EQUIPMENT_VARIANT"
                          ? t("contentManager.equipmentSubstitutions.relationVariant")
                          : t("contentManager.equipmentSubstitutions.relationOnly")}
                      </DarkPill>
                    </TableCell>
                    <TableCell data-label={t("contentManager.equipmentSubstitutions.colPriority")}>
                      <Typography variant="body2" sx={{ color: "#fff", fontWeight: 600 }}>{item.priority}</Typography>
                    </TableCell>
                    <TableCell data-card-actions="true">
                      <Button
                        size="small" color="error" startIcon={<DeleteOutlineRoundedIcon />}
                        disabled={deleteMutation.isPending}
                        onClick={() => {
                          if (window.confirm(t("contentManager.equipmentSubstitutions.deleteConfirm"))) {
                            deleteMutation.mutate(item.id);
                          }
                        }}
                        sx={{ minWidth: 0, fontSize: 11.5 }}
                      >
                        {t("contentManager.equipmentSubstitutions.delete")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {pageRows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="staff-card-table-empty" sx={{ py: 6 }}>
                      <Stack alignItems="center" spacing={1}>
                        <FitnessCenterRoundedIcon sx={{ fontSize: { xs: 24, md: 44 }, color: CM.textDim, opacity: 0.4 }} />
                        <Typography variant="body2" color="text.secondary">
                          {rows.length
                            ? t("contentManager.equipmentSubstitutions.noMatch")
                            : t("contentManager.equipmentSubstitutions.empty")}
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
            count={filteredRows.length}
            onPageChange={setPage}
          />
          </>
        )}
      </Card>
    </Box>
  );
}
