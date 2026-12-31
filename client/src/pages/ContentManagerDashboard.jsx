import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Card, CardContent, LinearProgress, Stack, Typography } from "@mui/material";
import { keyframes } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import FitnessCenterRoundedIcon from "@mui/icons-material/FitnessCenterRounded";
import GroupRoundedIcon from "@mui/icons-material/GroupRounded";
import EventNoteRoundedIcon from "@mui/icons-material/EventNoteRounded";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import SelfImprovementRoundedIcon from "@mui/icons-material/SelfImprovementRounded";
import { CONTENT_PATHS, ContentPageHeader, TONE_STYLES } from "../components/ContentShared";
import { useLevelNames } from "../useLevelNames";
import { CM } from "../theme-content";
import { contentManagerApi } from "../api/contentManager";
import { useApiQuery } from "../hooks";
import { getLevelLabel } from "../utils/levelLabel";

const rise = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
`;
const enter = (delay = 0) => ({
  animation: `${rise} .45s ease-out ${delay}ms both`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});

const BREADCRUMB = [
  { labelKey: "role.contentManager" },
  { labelKey: "nav.dashboard" },
];

const CARD_TONES = [
  { accent: CM.violetBright, wash: "rgba(167,139,250,0.12)" },
  { accent: CM.green, wash: "rgba(120,232,136,0.10)" },
  { accent: CM.amber, wash: "rgba(248,200,88,0.10)" },
  { accent: CM.pink, wash: "rgba(255,119,153,0.10)" },
];

function ManagementCard({ title, description, to, action, icon: Icon, preview, tone }) {
  return (
    <Card
      sx={{
        position: "relative",
        height: "100%",
        minHeight: 254,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        border: `1px solid ${CM.border}`,
        borderRadius: "16px",
        transition: "transform .22s ease, border-color .22s ease, box-shadow .22s ease",
        "&:hover": {
          transform: "translateY(-4px)",
          borderColor: tone.accent,
        },
        "&:hover .action-btn": {
          transform: "translateX(3px)",
        },
        "&:focus-within": { borderColor: tone.accent },
      }}
    >
      <CardContent sx={{ p: { xs: 2, sm: 2.25 }, display: "flex", flexDirection: "column", gap: 1.25, flex: 1, "&:last-child": { pb: { xs: 2, sm: 2.25 } } }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: "12px",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
              color: tone.accent,
              border: `1px solid ${CM.border}`,
            }}
          >
            <Icon sx={{ fontSize: 22 }} />
          </Box>
          <Typography variant="subtitle1" fontWeight={700} sx={{ color: "#fff", fontSize: 15, lineHeight: 1.35, letterSpacing: "-0.005em" }}>
            {title}
          </Typography>
        </Stack>
        <Box
          sx={{
            minHeight: 46,
            px: 1.25,
            py: 0.9,
            display: "flex",
            alignItems: "center",
            border: `1px solid ${CM.border}`,
            borderRadius: "8px",
          }}
        >
          <Typography variant="body2" sx={{ color: "#E4DDF2", lineHeight: 1.5, fontSize: 12.5 }}>
            {description}
          </Typography>
        </Box>
        <Box
          aria-hidden="true"
          sx={{
            minHeight: 76,
            p: 1.5,
            display: "flex",
            alignItems: "center",
            border: `1px solid ${CM.border}`,
            borderRadius: "12px",
            bgcolor: "rgba(12,8,27,0.42)",
          }}
        >
          {preview}
        </Box>
        <Box sx={{ flex: 1 }} />
        <Button
          component={RouterLink}
          to={to}
          size="small"
          variant="outlined"
          className="action-btn"
          endIcon={<ArrowForwardRoundedIcon sx={{ fontSize: 16, transition: "transform .2s ease" }} />}
          sx={{
            py: 0.75,
            px: 1.5,
            fontSize: 12.5,
            alignSelf: "flex-start",
            color: tone.accent,
            borderColor: `${tone.accent}66`,
            transition: "all .2s ease",
            "&:hover": { borderColor: tone.accent },
          }}
        >
          {action}
        </Button>
      </CardContent>
    </Card>
  );
}

function PreviewList({ items, tone }) {
  return (
    <Stack spacing={0.75} sx={{ width: "100%" }}>
      {items.map(({ label, detail }) => (
        <Stack
          key={label}
          direction="row"
          spacing={1}
          alignItems="center"
          justifyContent="space-between"
          sx={{ minWidth: 0 }}
        >
          <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
            <Box sx={{ width: 6, height: 6, flexShrink: 0, borderRadius: "50%", bgcolor: tone.accent }} />
            <Typography variant="caption" sx={{ color: "#EDE8F8", fontWeight: 600, fontSize: 11.5, overflowWrap: "anywhere" }}>
              {label}
            </Typography>
          </Stack>
          <Typography variant="caption" sx={{ color: CM.textDim, fontSize: 10.5, flexShrink: 0 }}>
            {detail}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
}

export default function ContentManagerDashboard() {
  const { t } = useTranslation();
  const memberLevelsQuery = useApiQuery(() => contentManagerApi.memberLevels());
  const memberLevels = Array.isArray(memberLevelsQuery.data) ? memberLevelsQuery.data : [];
  const totalMembers = memberLevels.reduce((total, item) => total + Number(item.memberCount || 0), 0);
  const { levelTone, levels: systemLevels } = useLevelNames();
  const colorOf = (levelName) => (TONE_STYLES[levelTone(levelName)] ?? TONE_STYLES.neutral).color;
  // Preview của card "Level & Benchmark Criteria" lấy từ level đang cấu hình thật
  // (Content Manager có thể thêm/đổi tên level) thay vì hard-code Beginner/Intermediate/Advanced.
  const levelPreviewItems = systemLevels.slice(0, 3).map((levelName) => ({
    label: getLevelLabel(levelName),
    detail: t("contentManager.dashboard.previewLevel", { level: getLevelLabel(levelName) }),
  }));

  return (
    <Box sx={{ maxWidth: 1240, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 } }}>
      <ContentPageHeader
        breadcrumb={BREADCRUMB}
        guideId="cm-dashboard-header"
        title={t("contentManager.dashboard.pageTitle")}
        description={t("contentManager.dashboard.description")}
      />

      <Box
        component="section"
        aria-label={t("contentManager.dashboard.managementAreas")}
        data-guide="cm-dashboard-cards"
        sx={{
          mt: 2,
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
        }}
      >
        <Box sx={enter(0)}>
          <ManagementCard
            title={t("contentManager.dashboard.exerciseWorkout")}
            description={t("contentManager.dashboard.exerciseWorkoutDesc")}
            to={CONTENT_PATHS.exercises}
            action={t("contentManager.dashboard.manageExercises")}
            icon={SelfImprovementRoundedIcon}
            preview={<PreviewList items={[{ label: t("contentManager.dashboard.previewPushUp"), detail: t("contentManager.dashboard.previewExercise") }, { label: t("contentManager.dashboard.previewPullUp"), detail: t("contentManager.dashboard.previewExercise") }, { label: t("contentManager.dashboard.previewUpperBodyA"), detail: t("contentManager.dashboard.previewWorkout") }]} tone={CARD_TONES[0]} />}
            tone={CARD_TONES[0]}
          />
        </Box>
        <Box sx={enter(80)}>
          <ManagementCard
            title={t("contentManager.dashboard.dailyPlans")}
            description={t("contentManager.dashboard.dailyPlansDesc")}
            to={CONTENT_PATHS.templates}
            action={t("contentManager.dashboard.managePlans")}
            icon={EventNoteRoundedIcon}
            preview={<PreviewList items={[{ label: t("contentManager.dashboard.previewFullBodyA"), detail: t("contentManager.dashboard.previewDay", { number: 1 }) }, { label: t("contentManager.dashboard.previewFullBodyB"), detail: t("contentManager.dashboard.previewDay", { number: 2 }) }, { label: t("contentManager.dashboard.previewFullBodyC"), detail: t("contentManager.dashboard.previewDay", { number: 3 }) }]} tone={CARD_TONES[1]} />}
            tone={CARD_TONES[1]}
          />
        </Box>
        <Box sx={enter(160)}>
          <ManagementCard
            title={t("contentManager.dashboard.progressionRules")}
            description={t("contentManager.dashboard.progressionRulesDesc")}
            to={CONTENT_PATHS.progressionRules}
            action={t("contentManager.dashboard.manageRules")}
            icon={FitnessCenterRoundedIcon}
            preview={<PreviewList items={[{ label: t("contentManager.dashboard.previewStrength"), detail: t("contentManager.dashboard.previewRepetitions") }, { label: t("contentManager.dashboard.previewEndurance"), detail: t("contentManager.dashboard.previewDuration") }, { label: t("contentManager.dashboard.previewMobility"), detail: t("contentManager.dashboard.previewRange") }]} tone={CARD_TONES[2]} />}
            tone={CARD_TONES[2]}
          />
        </Box>
        <Box sx={enter(240)}>
          <ManagementCard
            title={t("contentManager.dashboard.levelCriteria")}
            description={t("contentManager.dashboard.levelCriteriaDesc")}
            to={CONTENT_PATHS.levelCriteria}
            action={t("contentManager.dashboard.manageCriteria")}
            icon={RuleRoundedIcon}
            preview={<PreviewList items={levelPreviewItems.length ? levelPreviewItems : [{ label: t("contentManager.dashboard.previewLevel", { level: "—" }), detail: "" }]} tone={CARD_TONES[3]} />}
            tone={CARD_TONES[3]}
          />
        </Box>
      </Box>

      <Card component="section" aria-labelledby="members-by-level-title" sx={{ mt: 2.5, p: { xs: 2, sm: 2.5 }, ...enter(300), position: "relative", overflow: "hidden" }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }} flexWrap="wrap" useFlexGap>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
            <Box sx={{ width: 34, height: 34, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: "rgba(139,92,246,0.15)", border: `1px solid ${CM.border}`, flexShrink: 0 }}>
              <GroupRoundedIcon sx={{ color: CM.violetBright, fontSize: 18 }} />
            </Box>
            <Typography id="members-by-level-title" variant="subtitle1" fontWeight={700} sx={{ color: "#fff", fontSize: 15.5, minWidth: 0, overflowWrap: "anywhere" }}>
              {t("contentManager.dashboard.membersByLevel")}
            </Typography>
          </Stack>
          <Typography variant="caption" sx={{ color: CM.textMuted, bgcolor: "rgba(139,92,246,0.1)", px: 1.5, py: 0.5, borderRadius: 99, border: `1px solid ${CM.border}` }}>
            {memberLevelsQuery.isLoading
              ? t("common.loading")
              : t("contentManager.dashboard.membersCount", { count: totalMembers.toLocaleString() })}
          </Typography>
        </Stack>
        {memberLevelsQuery.error ? (
          <Typography variant="body2" sx={{ color: CM.textMuted }}>
            {t("contentManager.dashboard.statsUnavailable")}
          </Typography>
        ) : memberLevelsQuery.isLoading ? (
          <LinearProgress sx={{ maxWidth: 360, my: 2 }} />
        ) : memberLevels.length === 0 ? (
          <Typography variant="body2" sx={{ color: CM.textMuted }}>
            {t("contentManager.dashboard.noLevelData")}
          </Typography>
        ) : (
          <Box>
            <Box
              role="img"
              aria-label={t("contentManager.dashboard.distributionAria", {
                levels: memberLevels
                  .map(
                    (item) =>
                      `${getLevelLabel(item.level)} ${totalMembers ? Math.round((Number(item.memberCount || 0) / totalMembers) * 100) : 0}%`,
                  )
                  .join(", "),
              })}
              sx={{
                display: "flex",
                width: "100%",
                height: 26,
                overflow: "hidden",
                borderRadius: "10px",
                bgcolor: "rgba(203,190,230,0.12)",
                border: "1px solid rgba(255,255,255,0.16)",
              }}
            >
              {memberLevels.map((item, index) => {
                const count = Number(item.memberCount || 0);
                const percent = totalMembers ? (count / totalMembers) * 100 : 0;
                return (
                  <Box
                    key={item.level}
                    title={t("contentManager.dashboard.levelSegmentTitle", {
                      level: getLevelLabel(item.level),
                      percent: percent.toFixed(1),
                      count: count.toLocaleString(),
                    })}
                    sx={{
                      width: `${percent}%`,
                      minWidth: count > 0 ? 3 : 0,
                      bgcolor: colorOf(item.level),
                      borderRight: index < memberLevels.length - 1 ? "2px solid rgba(20,15,32,0.8)" : "none",
                      transition: "width .4s ease",
                    }}
                  />
                );
              })}
            </Box>
            <Box sx={{ display: "grid", gap: 1, mt: 1.5, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
              {memberLevels.map((item) => {
                const count = Number(item.memberCount || 0);
                const percent = totalMembers ? Math.round((count / totalMembers) * 100) : 0;
                const color = colorOf(item.level);
                return (
                  <Stack
                    key={item.level}
                    direction="row"
                    spacing={0.75}
                    alignItems="center"
                    title={t("contentManager.dashboard.levelSegmentTitleShort", {
                      level: getLevelLabel(item.level),
                      count: count.toLocaleString(),
                      percent,
                    })}
                    sx={{
                      minWidth: 0,
                      px: 1.5,
                      py: 0.75,
                      border: `1px solid ${CM.border}`,
                      borderRadius: "10px",
                      bgcolor: "rgba(12,8,27,0.3)",
                      transition: "all .18s ease",
                      "&:hover": { borderColor: color },
                    }}
                  >
                    <Box sx={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, bgcolor: color }} />
                    <Typography variant="caption" sx={{ color: CM.textMuted, flex: 1, minWidth: 0, fontWeight: 600, overflowWrap: "break-word" }}>{getLevelLabel(item.level)}</Typography>
                    <Typography variant="caption" fontWeight={700} sx={{ color: "#fff", whiteSpace: "nowrap" }}>{percent}%</Typography>
                    <Typography variant="caption" sx={{ color: CM.textDim, whiteSpace: "nowrap" }}>· {count.toLocaleString()}</Typography>
                  </Stack>
                );
              })}
            </Box>
          </Box>
        )}
      </Card>
    </Box>
  );
}
