import { useMemo, useRef, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert, Box, Button, Card, CircularProgress, InputAdornment, MenuItem,
  Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import { contentManagerApi } from "../api/contentManager";
import { useApiQuery } from "../hooks";
import { useBackTo } from "../hooks/usePageParam";
import { useLevelNames } from "../useLevelNames";
import { CONTENT_PATHS, ContentPageHeader, DarkPill } from "../components/ContentShared";
import EquipmentFilterSelect from "../components/EquipmentFilterSelect";
import ListPagination from "../components/ListPagination";
import { CM } from "../theme-content";
import { contentText } from "../utils/exerciseLabels";
import {
  EQUIPMENT_ALL, EQUIPMENT_CODES, EQUIPMENT_FALLBACK_LABELS, EQUIPMENT_LABEL_KEYS,
  EQUIPMENT_NONE, normaliseEquipment,
} from "../utils/equipment";
import { GAP_X, GAP_Y, NODE_H, NODE_W, layoutChain, rootsOf } from "../exerciseTreeLayout";
import { routeEdges } from "../exerciseTreeRouting";

const BREADCRUMB = [
  { labelKey: "nav.contentManagerRole", to: CONTENT_PATHS.dashboard },
  { labelKey: "nav.progressionRules", to: CONTENT_PATHS.progressionRules },
  { labelKey: "nav.exerciseTree" },
];

const PAGE_SIZE = 10;
const names = (list, t) => (list.length ? list.map((node) => node.name).join(", ") : t("contentManager.exerciseTree.none"));
const norm = (v) => String(v || "").toLowerCase();
const cellSx = { px: 2, py: 1.5, fontSize: 13.5 };

function TreeNode({ item, x, y, state, levelTone, onSelect, t }) {
  const { node, col } = item;
  const styles = {
    selected: { border: CM.violetBright, bg: "rgba(139,92,246,0.22)", badge: CM.violetBright, Icon: PlayArrowRoundedIcon },
    normal: { border: CM.border, bg: CM.surface, badge: null, Icon: null },
  }[state];
  return <Box
    component="button"
    type="button"
    onClick={onSelect}
    aria-pressed={state === "selected"}
    aria-label={t("contentManager.exerciseTree.nodeAria", { name: node.name, level: col + 1 }) + (node.difficultyLevel ? `, ${node.difficultyLevel}` : "")}
    sx={{
      position: "absolute", left: x, top: y, width: NODE_W, height: NODE_H, p: 1.25,
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between",
      border: `1.5px solid ${styles.border}`, borderRadius: "14px", bgcolor: styles.bg, color: "#fff",
      cursor: "pointer", font: "inherit", textAlign: "center", transition: "border-color .15s ease, transform .15s ease",
      "&:hover": { borderColor: CM.violetBright, transform: "translateY(-2px)" },
      "&:focus-visible": { outline: `2px solid ${CM.violetBright}`, outlineOffset: 2 },
      "@media (prefers-reduced-motion: reduce)": { transition: "none", "&:hover": { transform: "none" } },
    }}
  >
    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ width: "100%" }}>
      <Box aria-hidden sx={{ width: 22, height: 22, borderRadius: "50%", bgcolor: styles.badge || "transparent", display: "grid", placeItems: "center" }}>
        {styles.Icon && <styles.Icon sx={{ fontSize: 14, color: "#fff" }} />}
      </Box>
      <Typography sx={{ fontSize: 11, color: CM.textMuted }}>{t("contentManager.exerciseTree.nodeLevel", { count: col + 1 })}</Typography>
    </Stack>
    <Typography sx={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.25, px: 0.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
      {node.name}
    </Typography>
    <DarkPill tone={levelTone(node.difficultyLevel)} sx={{ height: 18, fontSize: 10 }}>{node.difficultyLevel || t("contentManager.exerciseTree.noLevel")}</DarkPill>
  </Box>;
}

function LegendDot({ color, hollow, label }) {
  return <Stack direction="row" spacing={0.75} alignItems="center">
    <Box aria-hidden sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: hollow ? "transparent" : color, border: `1.5px solid ${color}` }} />
    <Typography variant="caption" sx={{ color: CM.textMuted }}>{label}</Typography>
  </Stack>;
}

/** Tóm tắt một chuỗi (một gốc) cho màn danh sách. */
function summarizeChain(nodes, edges, root) {
  const chain = layoutChain(nodes, edges, root.code);
  const maxCol = chain.cols - 1;
  const ends = chain.items.filter((item) => item.col === maxCol).map((item) => item.node);
  // Dụng cụ của cả cây: union các bài trong chuỗi (đã chuẩn hoá về mã chuẩn).
  const equipment = [...new Set(chain.items.map((item) => normaliseEquipment(item.node.equipment)))].sort();
  return {
    root,
    exerciseCount: chain.items.length,
    ruleCount: chain.edges.length,
    activeRules: chain.edges.filter((e) => e.status === "ACTIVE").length,
    depth: chain.cols,
    ends,
    equipment,
    /** Có bài nào cần đúng dụng cụ này không. */
    usesEquipment: (code) => chain.items.some((item) => normaliseEquipment(item.node.equipment) === code),
    searchText: [root.code, root.name, root.nameVi,
      ...chain.items.flatMap((item) => [item.node.code, item.node.name, item.node.nameVi])].map(norm).join(" "),
    hasHighlight: (code) => chain.items.some((item) => item.node.code === code),
  };
}

/**
 * Màn cây bài tập (Content Manager).
 * - Mặc định: DANH SÁCH các chuỗi có search + phân trang (gọn khi đã có hàng chục chuỗi).
 * - Chỉ khi mở một chuỗi (`?chain=` / `?highlight=`) mới vẽ CANVAS của chuỗi đó.
 * Back: ưu tiên `returnTo` của màn trước (vd chi tiết bài tập), không thì về danh sách
 * chuỗi này, rồi mới tới `/content/progression-rules`.
 */
export default function ExerciseTreePage() {
  const { t } = useTranslation();
  const equipmentLabel = (code) => {
    const key = EQUIPMENT_LABEL_KEYS[code];
    const translated = key ? t(key, { defaultValue: "" }) : "";
    return translated || EQUIPMENT_FALLBACK_LABELS[code] || code;
  };
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const query = useApiQuery(() => contentManagerApi.progressionTree());
  const { levelTone } = useLevelNames();
  const fallbackBack = useBackTo(CONTENT_PATHS.progressionRules);

  const [reverse, setReverse] = useState(false);
  const [selectedCode, setSelectedCode] = useState(null);
  // Search / filter dụng cụ / trang nằm trên URL để Back và F5 giữ nguyên trạng thái.
  const search = params.get("q") || "";
  const equipment = params.get("equipment") || EQUIPMENT_ALL;
  const rawPage = Number.parseInt(params.get("page") || "1", 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const setListParams = (patch, { keepChain = false } = {}) => {
    const next = new URLSearchParams(keepChain ? params : {});
    if (!keepChain) { next.delete("chain"); next.delete("highlight"); }
    Object.entries(patch).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "" || value === EQUIPMENT_ALL || (key === "page" && Number(value) === 1)) next.delete(key);
      else next.set(key, String(value));
    });
    setParams(next, { state: location.state });
    setSelectedCode(null);
  };
  const viewportRef = useRef(null);
  const drag = useRef(null);
  const [dragging, setDragging] = useState(false);

  const DRAG_THRESHOLD = 5;
  const onPointerDown = (event) => {
    if (event.button !== 0 || event.pointerType === "touch") return;
    const el = viewportRef.current;
    if (!el) return;
    drag.current = { x: event.clientX, y: event.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false, id: event.pointerId };
  };
  const onPointerMove = (event) => {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.x;
    const dy = event.clientY - state.y;
    if (!state.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!state.moved) {
      state.moved = true;
      setDragging(true);
      viewportRef.current.setPointerCapture(state.id);
    }
    viewportRef.current.scrollLeft = state.left - dx;
    viewportRef.current.scrollTop = state.top - dy;
  };
  const endDrag = () => {
    const el = viewportRef.current;
    if (drag.current?.moved && el?.hasPointerCapture(drag.current.id)) el.releasePointerCapture(drag.current.id);
    setTimeout(() => { drag.current = null; }, 0);
    setDragging(false);
  };
  const onClickCapture = (event) => {
    if (drag.current?.moved) { event.stopPropagation(); event.preventDefault(); }
  };

  const nodes = query.data?.nodes || [];
  const edges = query.data?.edges || [];
  const roots = useMemo(() => rootsOf(nodes, edges), [nodes, edges]);
  const summaries = useMemo(
    () => roots.map((root) => summarizeChain(nodes, edges, root)),
    [nodes, edges, roots],
  );

  const highlightCode = params.get("highlight");
  const chainParam = params.get("chain");
  const highlightSummary = useMemo(
    () => (highlightCode ? summaries.find((s) => s.hasHighlight(highlightCode)) || null : null),
    [highlightCode, summaries],
  );
  const highlightMissing = Boolean(highlightCode) && nodes.length > 0 && !highlightSummary;
  const selectedSummary =
    summaries.find((s) => s.root.code === chainParam) || highlightSummary || null;
  const inDetail = Boolean(selectedSummary);

  const openChain = (code, highlight) => {
    setListParams({ chain: code, highlight: highlight || undefined }, { keepChain: true });
  };

  if (query.isLoading) return <Box sx={{ py: 10, display: "grid", placeItems: "center" }}><CircularProgress /></Box>;

  const listPath = `${CONTENT_PATHS.progressionRules}/tree`;
  const backTarget = inDetail
    ? (location.state?.returnTo || listPath)
    : fallbackBack;
  const backButton = <Button component={RouterLink} to={backTarget} variant="outlined" startIcon={<ArrowBackRoundedIcon />}>{t("contentManager.exerciseTree.back")}</Button>;
  const header = <ContentPageHeader
    breadcrumb={BREADCRUMB}
    title={t("contentManager.exerciseTree.title")}
    description={t("contentManager.exerciseTree.description")}
    action={backButton}
  />;

  if (query.error) {
    return <Box sx={{ maxWidth: 1100, mx: "auto", px: 3, py: 2.5 }}>
      {header}
      <Alert severity="error" sx={{ mt: 2 }} action={<Button color="inherit" size="small" onClick={query.refetch}>{t("contentManager.exerciseTree.retry")}</Button>}>{query.error.message}</Alert>
    </Box>;
  }

  /* ----------------------------- DANH SÁCH CHUỖI ----------------------------- */
  if (!inDetail) {
    const keyword = norm(search.trim());
    const filtered = summaries.filter((s) => {
      const matchesSearch = !keyword || s.searchText.includes(keyword);
      // Dụng cụ: cây khớp khi có ÍT NHẤT MỘT bài trong cây cần dụng cụ đó.
      // NONE = chỉ những cây hoàn toàn không cần dụng cụ.
      const matchesEquipment =
        equipment === EQUIPMENT_ALL ||
        (equipment === EQUIPMENT_NONE
          ? s.equipment.every((code) => code === "BODYWEIGHT_ONLY")
          : s.usesEquipment(equipment));
      return matchesSearch && matchesEquipment;
    });
    const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const safePage = Math.min(page, pageCount);
    const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

    return <Box sx={{ maxWidth: 1240, mx: "auto", px: { xs: 2, sm: 3 }, py: 2.5 }}>
      {header}

      {highlightMissing && (
        <Alert severity="warning" sx={{ mt: 2.5 }}
          action={<Button color="inherit" size="small" component={RouterLink} to={`${CONTENT_PATHS.progressionRules}/new`}>{t("contentManager.exerciseTree.createRule")}</Button>}>
          {t("contentManager.exerciseTree.notInTree", { code: highlightCode })}
        </Alert>
      )}

      <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", md: "center" }} gap={1.5} sx={{ mt: 2.5 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <AccountTreeRoundedIcon sx={{ color: CM.violetBright }} />
          <Box>
            <Typography sx={{ color: "#fff", fontWeight: 700, fontSize: 18 }}>{t("contentManager.exerciseTree.listTitle")}</Typography>
            <Typography variant="caption" sx={{ color: CM.textMuted }}>
              {t("contentManager.exerciseTree.listSummary", { trees: summaries.length, exercises: nodes.length, rules: edges.length })}
            </Typography>
          </Box>
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ width: { xs: "100%", md: "auto" } }}>
          <TextField
            size="small"
            value={search}
            onChange={(e) => setListParams({ q: e.target.value, page: 1 })}
            placeholder={t("contentManager.exerciseTree.searchPlaceholder")}
            sx={{ width: { xs: "100%", sm: 300, lg: 360 } }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment> }}
          />
          <EquipmentFilterSelect
            value={equipment}
            onChange={(value) => setListParams({ equipment: value, page: 1 })}
            label={t("contentManager.exerciseTree.filterByEquipment")}
          />
        </Stack>
      </Stack>

      <Card sx={{ mt: 2, overflow: "hidden" }}>
        <Box sx={{ overflowX: "auto" }}>
          <Box component="table" sx={{ width: "100%", minWidth: 760, borderCollapse: "collapse" }}>
            <Box component="thead">
              <Box component="tr" sx={{ bgcolor: "rgba(139,92,246,0.08)", textAlign: "left" }}>
                {[t("contentManager.exerciseTree.colTree"), t("contentManager.exerciseTree.colExercises"),
                  t("contentManager.exerciseTree.colRules"), t("contentManager.exerciseTree.colDepth"),
                  t("contentManager.exerciseTree.colEquipment"), t("contentManager.exerciseTree.colEnds"), ""].map((h, i) => (
                  <Box component="th" key={i} sx={{ ...cellSx, color: CM.textMuted, fontSize: 11, textTransform: "uppercase", letterSpacing: ".06em" }}>{h}</Box>
                ))}
              </Box>
            </Box>
            <Box component="tbody">
              {visible.map((s) => (
                <Box component="tr" key={s.root.code}
                  onClick={() => openChain(s.root.code, highlightCode && s.hasHighlight(highlightCode) ? highlightCode : undefined)}
                  sx={{ borderTop: `1px solid ${CM.border}`, cursor: "pointer", "&:hover": { bgcolor: "rgba(139,92,246,0.06)" } }}>
                  <Box component="td" sx={cellSx}>
                    <Typography sx={{ color: "#fff", fontWeight: 700 }}>{contentText(s.root.name, s.root.nameVi)}</Typography>
                    <Typography variant="caption" sx={{ color: CM.textDim }}>{s.root.code}{s.root.difficultyLevel ? ` · ${s.root.difficultyLevel}` : ""}</Typography>
                  </Box>
                  <Box component="td" sx={cellSx}>{s.exerciseCount}</Box>
                  <Box component="td" sx={cellSx}>{s.ruleCount}{s.activeRules !== s.ruleCount ? ` (${s.activeRules} ${t("contentManager.exerciseTree.activeShort")})` : ""}</Box>
                  <Box component="td" sx={cellSx}>{t("contentManager.exerciseTree.depthValue", { count: s.depth })}</Box>
                  <Box component="td" sx={{ ...cellSx, maxWidth: 240 }}>
                    <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap>
                      {s.equipment.map((code) => (
                        <DarkPill key={code} tone={code === "BODYWEIGHT_ONLY" ? "teal" : "sky"} sx={{ fontSize: 10, height: 20 }}>
                          {equipmentLabel(code)}
                        </DarkPill>
                      ))}
                    </Stack>
                  </Box>
                  <Box component="td" sx={{ ...cellSx, color: CM.textMuted, maxWidth: 320 }}>
                    <Typography variant="body2" noWrap title={s.ends.map((n) => n.name).join(", ")}>{s.ends.map((n) => contentText(n.name, n.nameVi)).join(", ") || "—"}</Typography>
                  </Box>
                  <Box component="td" sx={{ ...cellSx, textAlign: "right", whiteSpace: "nowrap" }}>
                    <Button size="small" variant="contained" startIcon={<AccountTreeRoundedIcon fontSize="small" />}
                      onClick={(e) => { e.stopPropagation(); openChain(s.root.code, highlightCode && s.hasHighlight(highlightCode) ? highlightCode : undefined); }}>
                      {t("contentManager.exerciseTree.viewTree")}
                    </Button>
                  </Box>
                </Box>
              ))}
              {!visible.length && (
                <Box component="tr"><Box component="td" colSpan={6} sx={{ ...cellSx, textAlign: "center", color: CM.textMuted, py: 5 }}>
                  {summaries.length ? t("contentManager.exerciseTree.noMatch") : t("contentManager.exerciseTree.empty")}
                  {!summaries.length && <Box sx={{ mt: 1.5 }}><Button component={RouterLink} to={`${CONTENT_PATHS.progressionRules}/new`} variant="contained">{t("contentManager.exerciseTree.createRule")}</Button></Box>}
                </Box></Box>
              )}
            </Box>
          </Box>
        </Box>
        {pageCount > 1 && (
          <Box sx={{ px: 2, pb: 1.5 }}>
            <ListPagination
              page={safePage - 1}
              pageSize={PAGE_SIZE}
              count={filtered.length}
              onPageChange={(next) => setListParams({ page: next + 1 })}
            />
          </Box>
        )}
      </Card>
    </Box>;
  }

  /* ----------------------------- CANVAS MỘT CHUỖI ----------------------------- */
  const rootCode = selectedSummary.root.code;
  const chain = layoutChain(nodes, edges, rootCode);
  const spot = new Map(chain.items.map((item) => {
    const col = reverse ? chain.cols - 1 - item.col : item.col;
    return [item.node.code, { ...item, vcol: col, x: col * (NODE_W + GAP_X), y: item.row * (NODE_H + GAP_Y) }];
  }));
  const routed = routeEdges(spot, chain.edges, reverse);
  const width = chain.cols * NODE_W + (chain.cols - 1) * GAP_X;
  const height = Math.max(chain.rows * NODE_H + (chain.rows - 1) * GAP_Y, routed.maxY + 8);
  const selected = spot.get(selectedCode) || spot.get(highlightCode) || spot.get(rootCode);
  const incoming = chain.edges.filter((edge) => edge.exerciseCode === selected.node.code);
  const outgoing = chain.edges.filter((edge) => edge.prerequisiteCode === selected.node.code);
  const nodeOf = (code) => spot.get(code).node;
  const stateOf = (code) => (code === selected.node.code ? "selected" : "normal");
  const openRule = (ruleId) => navigate(`${CONTENT_PATHS.progressionRules}/${ruleId}`, {
    state: { from: "tree", chain: rootCode, returnTo: location.state?.returnTo },
  });

  return <Box sx={{ maxWidth: 1240, mx: "auto", px: { xs: 2, sm: 3 }, py: 2.5 }}>
    {header}

    <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", md: "center" }} gap={1.5} sx={{ mt: 2.5 }}>
      <Stack direction="row" gap={1.25} alignItems="center" flexWrap="wrap">
        <TextField
          select size="small" value={rootCode} label={t("contentManager.exerciseTree.pickTree")}
          onChange={(e) => openChain(e.target.value)}
          sx={{ minWidth: { xs: 220, sm: 320 } }}
        >
          {summaries.map((s) => (
            <MenuItem key={s.root.code} value={s.root.code}>
              {contentText(s.root.name, s.root.nameVi)} ({s.exerciseCount})
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      <ToggleButtonGroup
        exclusive size="small" value={reverse ? "hard" : "easy"}
        onChange={(_, value) => value && setReverse(value === "hard")}
        aria-label={t("contentManager.exerciseTree.directionAria")}
        sx={{ alignSelf: { xs: "flex-start", md: "auto" } }}
      >
        <ToggleButton value="easy" sx={{ px: 2, textTransform: "none" }}>{t("contentManager.exerciseTree.easyToHard")}</ToggleButton>
        <ToggleButton value="hard" sx={{ px: 2, textTransform: "none" }}>{t("contentManager.exerciseTree.hardToEasy")}</ToggleButton>
      </ToggleButtonGroup>
    </Stack>

    <Card sx={{ mt: 2, p: { xs: 2, sm: 2.5 } }}>
      <Box
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
        onDragStart={(event) => event.preventDefault()}
        aria-label={t("contentManager.exerciseTree.viewportAria")}
        sx={{
          overflow: "auto", pb: 1, cursor: dragging ? "grabbing" : "grab", userSelect: "none",
          scrollbarWidth: "none", msOverflowStyle: "none", "&::-webkit-scrollbar": { display: "none" },
          "& button": { cursor: dragging ? "grabbing" : "pointer" },
        }}
      >
        <Box sx={{ position: "relative", width, height, mx: "auto" }}>
          <svg width={width} height={height} style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden="true">
            <defs>
              <marker id="tree-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill={CM.textMuted} />
              </marker>
              <marker id="tree-arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill={CM.violetBright} />
              </marker>
            </defs>
            {[...chain.edges].sort((a, b) => {
              const rel = (edge) => (edge.prerequisiteCode === selected.node.code || edge.exerciseCode === selected.node.code ? 1 : 0);
              return rel(a) - rel(b);
            }).map((edge) => {
              const inactive = edge.status !== "ACTIVE";
              const related = edge.prerequisiteCode === selected.node.code || edge.exerciseCode === selected.node.code;
              return <path
                key={edge.ruleId}
                d={routed.paths.get(edge.ruleId)}
                fill="none"
                strokeLinejoin="round"
                stroke={related ? CM.violetBright : CM.textMuted}
                strokeOpacity={inactive ? 0.45 : related ? 1 : 0.7}
                strokeWidth={related ? 2 : 1.5}
                strokeDasharray={inactive ? "5 5" : undefined}
                markerEnd={related ? "url(#tree-arrow-active)" : "url(#tree-arrow)"}
              />;
            })}
          </svg>
          {[...spot.values()].map((item) => <TreeNode
            key={item.node.code}
            item={item} x={item.x} y={item.y}
            state={stateOf(item.node.code)} levelTone={levelTone}
            onSelect={() => setSelectedCode(item.node.code)} t={t}
          />)}
        </Box>
      </Box>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1} sx={{ mt: 2 }}>
        <Stack direction="row" gap={2} flexWrap="wrap">
          <LegendDot color={CM.violetBright} label={t("contentManager.exerciseTree.legendSelected")} />
          <LegendDot color={CM.textMuted} hollow label={t("contentManager.exerciseTree.legendOther")} />
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Box aria-hidden sx={{ width: 18, borderTop: `1.5px dashed ${CM.textMuted}` }} />
            <Typography variant="caption" sx={{ color: CM.textMuted }}>{t("contentManager.exerciseTree.legendInactive")}</Typography>
          </Stack>
        </Stack>
        <Typography variant="caption" sx={{ color: CM.textMuted }}>{t("contentManager.exerciseTree.arrowsHint")}</Typography>
      </Stack>
    </Card>

    <Card sx={{ mt: 2, p: { xs: 2, sm: 2.5 } }}>
      <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", md: "center" }} gap={2}>
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography sx={{ color: "#fff", fontWeight: 700, fontSize: 18 }}>{contentText(selected.node.name, selected.node.nameVi)}</Typography>
            <DarkPill tone="primary">{t("contentManager.exerciseTree.selectedPill")}</DarkPill>
          </Stack>
          <Typography variant="body2" sx={{ color: CM.textMuted, mt: 0.75 }}>
            {t("contentManager.exerciseTree.detailMeta", {
              level: selected.col + 1,
              difficulty: selected.node.difficultyLevel || t("contentManager.exerciseTree.noLevel"),
              type: selected.node.type === "SKILL" ? t("contentManager.exerciseTree.typeSkill") : t("contentManager.exerciseTree.typeHealth"),
              category: selected.node.category === "HOLD" ? t("contentManager.exerciseTree.categoryHold") : t("contentManager.exerciseTree.categoryReps"),
            })}
          </Typography>
          <Typography variant="caption" sx={{ color: CM.textDim, display: "block", mt: 0.5 }}>
            {t("contentManager.exerciseTree.previousNext", {
              previous: names(incoming.map((edge) => nodeOf(edge.prerequisiteCode)), t),
              next: names(outgoing.map((edge) => nodeOf(edge.exerciseCode)), t),
            })}
          </Typography>
        </Box>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ flexShrink: 0 }}>
          {incoming.length === 0 && <Typography variant="body2" sx={{ color: CM.textMuted, alignSelf: "center" }}>{t("contentManager.exerciseTree.startOfChain")}</Typography>}
          {incoming.map((edge) => <Button key={edge.ruleId} variant="contained" onClick={() => openRule(edge.ruleId)} sx={{ minWidth: { xs: 0, sm: 180 }, width: { xs: "100%", sm: "auto" } }}>
            {incoming.length > 1
              ? t("contentManager.exerciseTree.viewRuleFrom", { name: nodeOf(edge.prerequisiteCode).name })
              : t("contentManager.exerciseTree.viewRule")}
          </Button>)}
        </Stack>
      </Stack>
    </Card>
  </Box>;
}
