import { Link as RouterLink } from "react-router-dom";
import { Box, Breadcrumbs, Link, Stack, Typography, Chip } from "@mui/material";
import NavigateNextRoundedIcon from "@mui/icons-material/NavigateNextRounded";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";
import { CM } from "../theme-content";

export function PageBreadcrumb({ items }) {
  const { t } = useTranslation();
  return (
    <Breadcrumbs
      separator={<NavigateNextRoundedIcon sx={{ fontSize: 13, color: CM.textDim }} />}
      aria-label={t("common.ui.breadcrumb")}
      sx={{ "& .MuiBreadcrumbs-separator": { mx: 0.6 } }}
    >
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        const text = item.labelKey ? t(item.labelKey) : item.label;
        return isLast || !item.to ? (
          <Typography
            key={item.labelKey || item.label}
            variant="caption"
            sx={{
              color: isLast ? CM.violetBright : CM.textDim,
              fontWeight: isLast ? 600 : 500,
              letterSpacing: "0.01em",
            }}
          >
            {text}
          </Typography>
        ) : (
          <Link
            key={item.labelKey || item.label}
            component={RouterLink}
            to={item.to}
            variant="caption"
            underline="none"
            sx={{ color: CM.textDim, "&:hover": { color: CM.violetBright } }}
          >
            {text}
          </Link>
        );
      })}
    </Breadcrumbs>
  );
}

export function ContentPageHeader({ breadcrumb, title, description, action, guideId }) {
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={2}
      alignItems={{ xs: "flex-start", sm: "flex-end" }}
      justifyContent="space-between"
      data-guide={guideId}
    >
      <Box sx={{ minWidth: 0 }}>
        {breadcrumb && <PageBreadcrumb items={breadcrumb} />}
        <Typography
          variant="h3"
          component="h1"
          sx={{
            mt: 1,
            fontSize: { xs: "1.45rem", sm: "1.6rem" },
            fontWeight: 700,
            letterSpacing: "-0.015em",
            color: "#fff",
          }}
        >
          {title}
        </Typography>
        {description && (
          <Typography variant="body2" sx={{ mt: 0.5, color: CM.textMuted }}>
            {description}
          </Typography>
        )}
      </Box>
      {/* Nút thao tác KHONG được co lại: nếu bị co, Stack con se xuống hang
          (wrap) -> nút cuối ("Quay lại danh sách") rơi xuống dong duoi, lech
          so voi cac nut khac. Thay vao do TIEU de ten bai co xuong dong
          (title Box co minWidth: 0 nen no se co lai + xuong dong). */}
      {action && (
        <Box sx={{ flexShrink: 0, maxWidth: "100%" }}>{action}</Box>
      )}
    </Stack>
  );
}

const TONE = {
  primary: { dot: CM.violetBright, glow: "rgba(139,92,246,0.28)" },
  success: { dot: CM.green, glow: "rgba(120,232,136,0.22)" },
  error: { dot: CM.pink, glow: "rgba(255,119,153,0.22)" },
  warning: { dot: CM.amber, glow: "rgba(248,200,88,0.22)" },
};

/** Summary count card used at the top of exercise and workout lists. */
export function SummaryCard({ label, count, detail, tone = "primary" }) {
  const colors = TONE[tone] ?? TONE.primary;
  return (
    <Box
      sx={{
        position: "relative",
        overflow: "hidden",
        height: "100%",
        border: `1px solid ${CM.border}`,
        borderRadius: "14px",
        bgcolor: CM.surface,
        px: { xs: 0.75, sm: 2 },
        py: { xs: 1.25, sm: 1.75 },
        transition: "border-color .16s ease, transform .16s ease",
        "&:hover": { borderColor: CM.borderStrong, transform: "translateY(-1px)" },
      }}
    >
      <Stack spacing={0.25} alignItems="center" sx={{ textAlign: "center", height: "100%", justifyContent: "center" }}>
        <Stack direction="row" spacing={0.75} alignItems="center" justifyContent="center" sx={{ minWidth: 0, maxWidth: "100%" }}>
          <Box
            sx={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              bgcolor: colors.dot,
              flexShrink: 0,
              display: { xs: "none", sm: "block" },
            }}
          />
          <Typography
            variant="caption"
            sx={{
              color: CM.textDim,
              textTransform: "uppercase",
              letterSpacing: { xs: "0.02em", sm: "0.08em" },
              fontWeight: 700,
              fontSize: { xs: 9, sm: 10.5 },
              lineHeight: 1.25,
              overflowWrap: "break-word",
            }}
          >
            {label}
          </Typography>
        </Stack>
        <Typography sx={{ color: "#fff", fontSize: { xs: 20, md: 36 }, fontWeight: 800, lineHeight: 1.15, overflowWrap: "break-word" }}>
          {count}
        </Typography>
        <Typography variant="caption" sx={{ color: CM.textMuted, fontSize: { xs: 9, sm: 12 }, lineHeight: 1.3, overflowWrap: "break-word" }}>
          {detail}
        </Typography>
      </Stack>
    </Box>
  );
}

/** Pill dùng cho các nhãn nhỏ (type, level...) trong bảng tối. */
export const TONE_STYLES = {
  primary: { color: "#C4B5FD", bg: "rgba(139,92,246,0.18)", border: "rgba(167,139,250,0.38)" },
  success: { color: "#86EFAC", bg: "rgba(120,232,136,0.14)", border: "rgba(120,232,136,0.34)" },
  warning: { color: "#FCD34D", bg: "rgba(248,200,88,0.14)", border: "rgba(248,200,88,0.34)" },
  danger: { color: "#FDA4AF", bg: "rgba(255,119,153,0.14)", border: "rgba(255,119,153,0.34)" },
  // Extra tones so every level can get its own colour (see useLevelNames).
  sky: { color: "#7DD3FC", bg: "rgba(56,189,248,0.14)", border: "rgba(56,189,248,0.34)" },
  orange: { color: "#FDBA74", bg: "rgba(251,146,60,0.15)", border: "rgba(251,146,60,0.36)" },
  pink: { color: "#F9A8D4", bg: "rgba(236,72,153,0.15)", border: "rgba(236,72,153,0.36)" },
  teal: { color: "#5EEAD4", bg: "rgba(45,212,191,0.14)", border: "rgba(45,212,191,0.34)" },
  neutral: { color: CM.textMuted, bg: "rgba(168,155,208,0.12)", border: "rgba(168,155,208,0.26)" },
};

export function DarkPill({ children, tone = "primary", icon, sx }) {
  const c = TONE_STYLES[tone] ?? TONE_STYLES.primary;
  return (
    <Chip
      size="small"
      label={children}
      icon={icon}
      sx={{
        height: 22,
        fontSize: 11,
        fontWeight: 600,
        color: c.color,
        bgcolor: c.bg,
        border: `1px solid ${c.border}`,
        "& .MuiChip-icon": { color: c.color, fontSize: 13, ml: 0.75 },
        ...sx,
      }}
    />
  );
}

const intlLocale = () => (i18n.language === "vi" ? "vi-VN" : "en-US");

export function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(intlLocale(), {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

export function formatDateTime(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(intlLocale(), { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}

export const CONTENT_PATHS = {
  dashboard: "/content/dashboard",
  templates: "/content/daily-training-plans",
  rhythmRules: "/content/weekly-rhythm-rules",
  equipmentSubstitutions: "/content/equipment-substitutions",
  exercises: "/content/exercises",
  progressionRules: "/content/progression-rules",
  levelCriteria: "/content/benchmark-criteria",
  pendingExerciseModeration: "/content/exercises/pending-moderation",
  exerciseApprovalHistory: "/content/exercises/approval-history",
  workouts: "/content/workouts",
  create: "/content/create",
  profile: "/content/profile",
  feedback: "/content/feedback",
};
