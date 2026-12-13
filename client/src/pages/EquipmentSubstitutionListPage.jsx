import { useMemo, useState } from "react";
import {
  Alert, Box, Button, Card, CircularProgress, FormControl, InputLabel, MenuItem, Select,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField,
  Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import FitnessCenterRoundedIcon from "@mui/icons-material/FitnessCenterRounded";
import { useTranslation } from "react-i18next";
import { contentManagerApi } from "../api/contentManager";
import { useApiMutation, useApiQuery } from "../hooks";
import usePageParam from "../hooks/usePageParam";
import { CONTENT_PATHS, ContentPageHeader, DarkPill, SummaryCard } from "../components/ContentShared";
import ListPagination from "../components/ListPagination";
import { CM } from "../theme-content";
import { EQUIPMENT_CODES, EQUIPMENT_FALLBACK_LABELS } from "../utils/equipment";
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
  const { t } = useTranslation();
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

  const { data, isLoading, error, isFetching, refetch, setData } =
    useApiQuery(() => contentManagerApi.equipmentSubstitutions());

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
  const safePage = Math.min(page, Math.max(0, Math.ceil(rows.length / PAGE_SIZE) - 1));
  const pageRows = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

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
          <Box component="form" onSubmit={submit}>
            <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
              <TextField
                size="small" fullWidth required label={t("contentManager.equipmentSubstitutions.colExercise")}
                value={form.exerciseCode} onChange={(event) => setForm({ ...form, exerciseCode: event.target.value })}
              />
              <TextField
                size="small" fullWidth required label={t("contentManager.equipmentSubstitutions.colReplacement")}
                value={form.replacementCode} onChange={(event) => setForm({ ...form, replacementCode: event.target.value })}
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
          <TableContainer>
            <Table size="small" sx={{
              minWidth: 900, tableLayout: "fixed",
              "& th, & td": { textAlign: "center", verticalAlign: "middle", px: 1.5 },
              "& th:first-of-type, & td:first-of-type": { textAlign: "left", pl: 3 },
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
                    <TableCell sx={{ textAlign: "left" }}>
                      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                        <Box className="workout-row-mark" aria-hidden="true"><FitnessCenterRoundedIcon /></Box>
                        <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: "anywhere", color: "#fff" }}>
                          {item.code}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: "#fff", fontWeight: 600 }}>{item.replacementCode}</Typography>
                    </TableCell>
                    <TableCell>
                      <DarkPill tone="sky">{equipmentLabel(item.requiredEquipment)}</DarkPill>
                    </TableCell>
                    <TableCell>
                      <DarkPill tone={item.relationType === "EQUIPMENT_VARIANT" ? "teal" : "primary"}>
                        {item.relationType === "EQUIPMENT_VARIANT"
                          ? t("contentManager.equipmentSubstitutions.relationVariant")
                          : t("contentManager.equipmentSubstitutions.relationOnly")}
                      </DarkPill>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: "#fff", fontWeight: 600 }}>{item.priority}</Typography>
                    </TableCell>
                    <TableCell>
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
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ py: 6 }}>
                      <Stack alignItems="center" spacing={1}>
                        <FitnessCenterRoundedIcon sx={{ fontSize: { xs: 24, md: 44 }, color: CM.textDim, opacity: 0.4 }} />
                        <Typography variant="body2" color="text.secondary">
                          {t("contentManager.equipmentSubstitutions.empty")}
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
            count={rows.length}
            onPageChange={setPage}
          />
          </>
        )}
      </Card>
    </Box>
  );
}
