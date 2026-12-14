import { useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormHelperText,
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  Skeleton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { keyframes } from "@mui/material/styles";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CloudUploadRoundedIcon from "@mui/icons-material/CloudUploadRounded";
import FitnessCenterRoundedIcon from "@mui/icons-material/FitnessCenterRounded";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import KeyboardArrowUpRoundedIcon from "@mui/icons-material/KeyboardArrowUpRounded";
import KeyboardArrowLeftRoundedIcon from "@mui/icons-material/KeyboardArrowLeftRounded";
import KeyboardArrowRightRoundedIcon from "@mui/icons-material/KeyboardArrowRightRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import VideoLibraryRoundedIcon from "@mui/icons-material/VideoLibraryRounded";
import ImageRoundedIcon from "@mui/icons-material/ImageRounded";
import MonitorHeartRoundedIcon from "@mui/icons-material/MonitorHeartRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import { useTranslation } from "react-i18next";
import { contentManagerApi } from "../api/contentManager";
import { levelColumnLabels, useLevelNames } from "../useLevelNames";
import { useApiMutation, useApiQuery } from "../hooks";
import { getLevelBadgeStyle } from "../utils/levelBadge";
import { getLevelLabel } from "../utils/levelLabel";
import { isDuplicateNameMessage } from "../utils/apiError";
import {
  EQUIPMENT_CODES,
  EQUIPMENT_FALLBACK_LABELS,
  EQUIPMENT_LABEL_KEYS,
} from "../utils/equipment";
import { CONTENT_PATHS, ContentPageHeader, DarkPill, TONE_STYLES } from "../components/ContentShared";
import { CM } from "../theme-content";
import ConfirmDialog from "../components/common/ConfirmDialog";
import UploadProgress from "../components/UploadProgress";
import { toUploadProgressHandler } from "../utils/uploadProgress";
import ExercisePhysiologyFields, { EMPTY_PHYSIOLOGY, normalizeContraindications } from "../components/exercise/ExercisePhysiologyFields";

const rise = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
`;
const enter = (delay = 0) => ({
  animation: `${rise} .45s ease-out ${delay}ms both`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});

const SYSTEM_PAGE_SIZE = 6;
const ITEM_PAGE_SIZE = 2;
const MUSCLE_OPTIONS = [
  { value: "Chest", labelKey: "member.customExercise.muscleChest" },
  { value: "Back", labelKey: "member.customExercise.muscleBack" },
  { value: "Shoulders", labelKey: "member.customExercise.muscleShoulders" },
  { value: "Arms", labelKey: "member.customExercise.muscleArms" },
  { value: "Core", labelKey: "member.customExercise.muscleCore" },
  { value: "Legs", labelKey: "member.customExercise.muscleLegs" },
  { value: "Glutes", labelKey: "member.customExercise.muscleGlutes" },
];
const CATEGORY_OPTIONS = ["REPS", "HOLD"];

/**
 * Nhóm chuyển động của bài tập (PUSH | PULL | LEGS | CORE).
 *
 * Trước đây nhóm chuyển động chỉ nằm trong card "AI Form Rules" -> bị gỡ
 * khỏi form khi chuyển sang chấm điểm theo video demo. Vì backend vẫn lưu
 * trường này (`exercises.movement_group`), nó được đưa vào card thông tin chính.
 */
const MOVEMENT_GROUP_OPTIONS = ["PUSH", "PULL", "LEGS", "CORE"];

const WEEK_DAYS_FALLBACK = [
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
];

const CATEGORY_LABELS = {
  REPS: "contentManager.form.categoryReps",
  HOLD: "contentManager.form.categoryHold",
};

/** Tên các ngày trong tuần — lấy động từ i18n để hỗ trợ đa ngôn ngữ. */
function weekdayNames(t) {
  const names = t("common.date.weekdaysFull", { returnObjects: true });
  return Array.isArray(names) && names.length === 7 ? names : WEEK_DAYS_FALLBACK;
}

export function workoutTypeFromExercises(items, exercises) {
  const typeByCode = new Map(
    exercises.map((exercise) => [exercise.code, String(exercise.type || "").toUpperCase()]),
  );
  const types = new Set(
    items
      .map((item) => typeByCode.get(item.exerciseCode))
      .filter((type) => type === "HEALTH" || type === "SKILL"),
  );
  return types.size === 1 ? [...types][0] : "FLEX";
}

const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
const ALLOWED_VIDEO_EXTENSIONS = [".mp4", ".mov", ".webm"];
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

const BREADCRUMB = [
  { labelKey: "nav.contentManagerRole", to: CONTENT_PATHS.dashboard },
  { labelKey: "nav.exerciseAndWorkout", to: CONTENT_PATHS.exercises },
  { labelKey: "nav.createContent" },
];

const EMPTY_EXERCISE = {
  name: "",
  type: "HEALTH",
  description: "",
  category: "REPS",
  value: 10,
  defaultSets: 3,
  // Filled with the first configured level once levels load (see ExerciseFormPage).
  level: "",
  guide: "",
  // Bản tiếng Việt: để trống thì member dùng tiếng Việt sẽ thấy bản tiếng Anh.
  nameVi: "",
  descriptionVi: "",
  guideVi: "",
};

const EMPTY_WORKOUT = {
  name: "",
  description: "",
  nameVi: "",
  descriptionVi: "",
  type: "FLEX",
  level: "",
  // Mỗi bài trong workout: { exerciseCode, countBy: "REPS" | "DURATION", sets, reps, durationSeconds, restSeconds }
  items: [],
  planItems: [],
};

/**
 * Cấu hình ban đầu của một bài khi thêm vào workout. countBy cố định theo exercises.category
 * (HOLD = Duration, REPS = Sets & Reps), người dùng không đổi được.
 */
export function defaultWorkoutItem(exercise) {
  const byDuration = String(exercise.category || "").toUpperCase() === "HOLD";
  return {
    exerciseCode: exercise.code,
    countBy: byDuration ? "DURATION" : "REPS",
    sets: exercise.defaultSets ?? 3,
    reps: exercise.defaultReps ?? 10,
    durationSeconds: exercise.duration ?? 30,
    restSeconds: 60,
  };
}

/** Lỗi của một dòng bài tập; trả về object rỗng nếu hợp lệ. */
export function workoutItemErrors(item) {
  const errors = {};
  if (!Number.isInteger(item.sets) || item.sets < 1 || item.sets > 20) errors.sets = "1–20";
  if (item.countBy === "DURATION") {
    if (!Number.isInteger(item.durationSeconds) || item.durationSeconds < 1 || item.durationSeconds > 3600) {
      errors.durationSeconds = "1–3600";
    }
  } else if (!Number.isInteger(item.reps) || item.reps < 1 || item.reps > 100) {
    errors.reps = "1–100";
  }
  if (!Number.isInteger(item.restSeconds) || item.restSeconds < 0 || item.restSeconds > 3600) {
    errors.restSeconds = "0–3600";
  }
  return errors;
}

/** Body gửi lên API: chỉ gửi trường phù hợp với cách đếm. */
export function toWorkoutItemRequests(items) {
  return items.map((item) => ({
    exerciseCode: item.exerciseCode,
    sets: item.sets,
    reps: item.countBy === "DURATION" ? null : item.reps,
    durationSeconds: item.countBy === "DURATION" ? item.durationSeconds : null,
    restSeconds: item.restSeconds,
  }));
}

/** Tổng kết ước tính: "3 exercises · 9 sets · About 11 min". */
export function summarizeWorkoutItems(items) {
  const totalSets = items.reduce((sum, item) => sum + (Number(item.sets) || 0), 0);
  const seconds = items.reduce((sum, item) => {
    const sets = Number(item.sets) || 0;
    const work = item.countBy === "DURATION" ? Number(item.durationSeconds) || 0 : (Number(item.reps) || 0) * 3;
    // Nghỉ sau mỗi hiệp, trừ hiệp cuối của bài.
    return sum + sets * work + Math.max(sets - 1, 0) * (Number(item.restSeconds) || 0);
  }, 0);
  const minutes = Math.max(Math.round(seconds / 60), items.length ? 1 : 0);
  return `${items.length} exercise${items.length === 1 ? "" : "s"} · ${totalSets} sets · About ${minutes} min`;
}

function extensionOf(file) {
  return file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
}

function fileSizeMb(file) {
  return (file.size / (1024 * 1024)).toFixed(1);
}

/** Validate file phía client trước khi gửi (BE cũng kiểm tra lại). */
function validateFile(file, { maxSize, allowedTypes, allowedExtensions, label }) {
  if (file.size > maxSize) {
    return `${label} must be ${Math.round(maxSize / (1024 * 1024))} MB or smaller.`;
  }
  if (
    !allowedExtensions.includes(extensionOf(file)) ||
    (file.type && !allowedTypes.includes(file.type))
  ) {
    return `${label}: choose ${allowedExtensions.join(", ")}.`;
  }
  return null;
}

/* ------------------------------- Guide editor ------------------------------ */

function GuideEditor({ value, onChange, error = false }) {
  const { t } = useTranslation();
  const steps = value ? value.split("\n") : [""];

  const updateStep = (index, step) => {
    const next = [...steps];
    next[index] = step;
    onChange(next.join("\n"));
  };

  const removeStep = (index) => onChange(steps.filter((_, i) => i !== index).join("\n"));

  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      {steps.map((step, index) => (
        <Stack key={index} direction="row" spacing={1} alignItems="flex-start" flexWrap="nowrap">
          <Typography
            variant="caption"
            sx={{ width: 18, textAlign: "right", color: "primary.main", flexShrink: 0, mt: 1 }}
          >
            {index + 1}
          </Typography>
          <TextField
            size="small"
            fullWidth
            value={step}
            onChange={(event) => updateStep(index, event.target.value)}
            placeholder={
              index === 0
                ? t("contentManager.form.guideStepPlaceholderFirst")
                : t("contentManager.form.guideStepPlaceholderNext")
            }
            error={error && !step.trim()}
            helperText={error && !step.trim() ? t("contentManager.form.errGuide") : ""}
            inputProps={{ "aria-label": t("contentManager.form.guideStepAria", { number: index + 1 }) }}
            sx={{ flex: 1, minWidth: 0 }}
          />
          <Button
            type="button"
            color="error"
            aria-label={t("contentManager.form.removeGuideStepAria", { number: index + 1 })}
            disabled={steps.length === 1}
            onClick={() => removeStep(index)}
            sx={{ minWidth: 0, px: 1, flexShrink: 0, mt: 0.25 }}
          >
            <CloseRoundedIcon fontSize="small" />
          </Button>
        </Stack>
      ))}
      <Box>
        <Button
          type="button"
          size="small"
          variant="outlined"
          startIcon={<AddRoundedIcon />}
          onClick={() => onChange([...steps, ""].join("\n"))}
        >
          {t("contentManager.form.addStep")}
        </Button>
      </Box>
    </Stack>
  );
}

/* ------------------------------ Exercise form ------------------------------ */

function FileDropField({ label, hint, accept, file, error, onChange, preview }) {
  const { t } = useTranslation();
  return (
    <Box
      sx={{
        border: "1px dashed",
        borderColor: error ? "error.main" : CM.borderStrong,
        borderRadius: "14px",
        p: 2.25,
        bgcolor: "rgba(139,92,246,0.03)",
        transition: "all .2s ease",
        "&:hover": { borderColor: CM.violetBright, bgcolor: "rgba(139,92,246,0.06)" },
      }}
    >
      <Typography variant="body2" fontWeight={700} sx={{ color: "#fff" }}>
        {label}
      </Typography>
      <Typography variant="caption" sx={{ color: CM.textMuted }} display="block">
        {hint}
      </Typography>
      <Button
        component="label"
        variant="outlined"
        size="small"
        startIcon={<CloudUploadRoundedIcon />}
        sx={{ mt: 1.5, borderColor: CM.borderStrong, bgcolor: "rgba(139,92,246,0.1)", transition: "all .2s ease", "&:hover": { borderColor: CM.violetBright, bgcolor: "rgba(139,92,246,0.2)" } }}
      >
        {t("contentManager.form.chooseFile")}
        <input
          hidden
          type="file"
          accept={accept}
          aria-invalid={Boolean(error)}
          aria-label={label}
          onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        />
      </Button>
      {file && (
        <Typography variant="caption" sx={{ color: CM.green, fontWeight: 600, mt: 1, display: "block" }}>
          {t("contentManager.form.selectedFile", { name: file.name, size: fileSizeMb(file) })}
        </Typography>
      )}
      {preview}
      {error && <FormHelperText error>{error}</FormHelperText>}
    </Box>
  );
}

function LocalImagePreview({ file }) {
  const { t } = useTranslation();
  const [url, setUrl] = useState(null);

  useEffect(() => {
    if (!file) {
      setUrl(null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  if (!url) return null;
  return (
    <Box
      component="img"
      src={url}
      alt={t("contentManager.form.anatomyPreviewAlt")}
      sx={{
        mt: 1.5,
        width: "100%",
        maxHeight: 260,
        objectFit: "contain",
        borderRadius: 1.5,
        bgcolor: "background.default",
      }}
    />
  );
}

export function validateExerciseUpload(file, kind) {
  if (!file) return null;
  const isVideo = kind === "video";
  return validateFile(file, {
    maxSize: isVideo ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE,
    allowedTypes: isVideo ? ALLOWED_VIDEO_TYPES : ALLOWED_IMAGE_TYPES,
    allowedExtensions: isVideo ? ALLOWED_VIDEO_EXTENSIONS : ALLOWED_IMAGE_EXTENSIONS,
    label: isVideo ? "Video" : "Image",
  });
}

/**
 * Chuẩn hoá hồ sơ sinh lý từ form sang payload API.
 * Trả về null khi CM không bật hồ sơ -> backend xoá hồ sơ cũ (nếu có).
 */
export function buildPhysiologyPayload(physiology) {
  if (!physiology) return null;
  const num = (value) => {
    if (value === "" || value === null || value === undefined) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };
  return {
    contractionType: physiology.contractionType || "DYNAMIC",
    leverGrade: num(physiology.leverGrade) ?? 3,
    cardiovascularLoad: num(physiology.cardiovascularLoad) ?? 3,
    hrZoneLow: num(physiology.hrZoneLow) ?? 60,
    hrZoneHigh: num(physiology.hrZoneHigh) ?? 80,
    bloodPressureEffect: physiology.bloodPressureEffect || "NEUTRAL",
    valsalvaRisk: physiology.valsalvaRisk || "LOW",
    giRisk: physiology.giRisk || "NONE",
    tendonLoad: num(physiology.tendonLoad) ?? 3,
    primaryJoint: physiology.primaryJoint || "KNEE",
    breathingCue: physiology.breathingCue?.trim() || null,
    contraindications: normalizeContraindications(physiology.contraindications),
    physiologyNote: physiology.physiologyNote?.trim() || null,
    breathingCueVi: physiology.breathingCueVi?.trim() || null,
    physiologyNoteVi: physiology.physiologyNoteVi?.trim() || null,
  };
}

/** Kiểm tra hồ sơ sinh lý phía client. Trả về true nếu hợp lệ. */
export function validatePhysiology(physiology) {
  if (!physiology) return true;
  const scale = [physiology.leverGrade, physiology.cardiovascularLoad, physiology.tendonLoad];
  if (scale.some((value) => !Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 5)) {
    return false;
  }
  const low = Number(physiology.hrZoneLow);
  const high = Number(physiology.hrZoneHigh);
  if (!Number.isInteger(low) || low < 30 || low > 95) return false;
  if (!Number.isInteger(high) || high < low || high > 100) return false;
  return true;
}

export function ExerciseFields({
  value,
  onChange,
  selectedMuscles,
  onToggleMuscle,
  onClearField,
  invalid,
  demoVideo,
  demoVideoError,
  onDemoVideoChange,
  demoVideoPreview,
  anatomyImage,
  anatomyImageError,
  onAnatomyImageChange,
  anatomyImagePreview,
  /** Bật phần sinh lý (chỉ dành cho màn Create/Update System Exercise của Content Manager). */
  showPhysiology = false,
  physiology,
  onPhysiologyChange,
  physiologyEnabled = false,
  onPhysiologyEnabledChange,
  /** Nhóm chuyển động của bài (PUSH | PULL | LEGS | CORE) — null = tự suy ra. */
  movementGroup = "",
  onMovementGroupChange,
  /** Mã dụng cụ bài cần (chuẩn trong `utils/equipment.js`) — rỗng = không cần dụng cụ. */
  equipment = "",
  onEquipmentChange,
  /** 0-100 trong lúc đang tải video/ảnh lên; null = không hiện thanh tiến độ. */
  uploadProgress = null,
}) {
  const { t } = useTranslation();
  const { levels: LEVELS, activeLevels } = useLevelNames();
  return (
    <Stack spacing={2.5}>
      <Card sx={{ overflow: "hidden", position: "relative" }}>
        <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2 }}>
            <Box sx={{ width: 34, height: 34, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: "rgba(139,92,246,0.15)", border: `1px solid ${CM.border}` }}>
              <FitnessCenterRoundedIcon sx={{ color: CM.violetBright, fontSize: 18 }} />
            </Box>
            <Typography variant="subtitle1" fontWeight={700} sx={{ color: "#fff" }}>
              {t("contentManager.form.exerciseDetails")}
            </Typography>
          </Stack>
          <Stack spacing={2}>
            <TextField
              label={t("contentManager.form.fieldTitle")}
              required
              size="small"
              value={value.name}
              onChange={(event) => {
                onChange({ ...value, name: event.target.value });
                onClearField("title");
                onClearField("duplicateName");
              }}
              placeholder={t("contentManager.form.exerciseTitlePlaceholder")}
              inputProps={{ maxLength: 120 }}
              error={invalid.title || invalid.duplicateName}
              helperText={
                invalid.duplicateName
                  ? t("contentManager.form.errDuplicateName")
                  : invalid.title
                    ? t("contentManager.form.errTitleLength")
                    : ` ${value.name.length}/120`
              }
            />
            <TextField
              label={t("contentManager.form.fieldTitleVi")}
              size="small"
              value={value.nameVi || ""}
              onChange={(event) => onChange({ ...value, nameVi: event.target.value })}
              placeholder={t("contentManager.form.exerciseTitleViPlaceholder")}
              inputProps={{ maxLength: 120 }}
              helperText={`${(value.nameVi || "").length}/120`}
            />
            <TextField
              label={t("contentManager.form.fieldDescription")}
              size="small"
              multiline
              minRows={3}
              value={value.description}
              onChange={(event) => onChange({ ...value, description: event.target.value })}
              placeholder={t("contentManager.form.exerciseDescPlaceholder")}
              inputProps={{ maxLength: 300 }}
              helperText={`${value.description.length}/300`}
            />
            <TextField
              label={t("contentManager.form.fieldDescriptionVi")}
              size="small"
              multiline
              minRows={3}
              value={value.descriptionVi || ""}
              onChange={(event) => onChange({ ...value, descriptionVi: event.target.value })}
              placeholder={t("contentManager.form.exerciseDescViPlaceholder")}
              inputProps={{ maxLength: 300 }}
              helperText={`${(value.descriptionVi || "").length}/300`}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                select
                label={t("contentManager.form.fieldType")}
                size="small"
                fullWidth
                value={value.type}
                onChange={(event) => {
                  onChange({ ...value, type: event.target.value });
                  onClearField("type");
                }}
                error={invalid.type}
                helperText={invalid.type ? t("contentManager.form.errType") : " "}
              >
                <MenuItem value="HEALTH">{t("contentManager.form.typeHealth")}</MenuItem>
                <MenuItem value="SKILL">{t("contentManager.form.typeSkill")}</MenuItem>
              </TextField>
              <TextField
                select
                label={t("contentManager.form.fieldCategory")}
                size="small"
                fullWidth
                value={CATEGORY_OPTIONS.includes(value.category) ? value.category : "REPS"}
                onChange={(event) => {
                  onChange({ ...value, category: event.target.value || "REPS" });
                  onClearField("category");
                }}
                error={invalid.category}
                helperText={invalid.category ? t("contentManager.form.errCategory") : " "}
                SelectProps={{
                  displayEmpty: true,
                  renderValue: (selected) => (
                    <Box
                      component="span"
                      sx={{ color: selected ? CM.text : CM.textDim }}
                    >
                      {CATEGORY_LABELS[selected]
                        ? t(CATEGORY_LABELS[selected])
                        : t("contentManager.form.categoryReps")}
                    </Box>
                  ),
                }}
              >
                {CATEGORY_OPTIONS.map((category) => (
                  <MenuItem key={category} value={category}>
                    {t(`contentManager.form.${category === "HOLD" ? "categoryHold" : "categoryReps"}`)}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                select
                label={t("contentManager.form.fieldMovementGroup")}
                size="small"
                fullWidth
                value={MOVEMENT_GROUP_OPTIONS.includes(movementGroup) ? movementGroup : ""}
                onChange={(event) => onMovementGroupChange?.(event.target.value)}
                error={invalid.movementGroup}
                helperText={invalid.movementGroup ? t("contentManager.form.errMovementGroup") : undefined}
                slotProps={{
                  inputLabel: {
                    sx: {
                      position: "static",
                      transform: "none",
                      mb: 0.75,
                      fontSize: 12.5,
                      fontWeight: 600,
                    },
                  },
                }}
                SelectProps={{
                  displayEmpty: true,
                  renderValue: (selected) => (
                    <Box component="span" sx={{ color: selected ? CM.text : CM.textDim }}>
                      {selected
                        ? t(`contentManager.form.movementGroup.${selected}`)
                        : t("contentManager.form.movementGroupAuto")}
                    </Box>
                  ),
                }}
              >
                <MenuItem value="">{t("contentManager.form.movementGroupAuto")}</MenuItem>
                {MOVEMENT_GROUP_OPTIONS.map((group) => (
                  <MenuItem key={group} value={group}>
                    {t(`contentManager.form.movementGroup.${group}`)}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label={t("common.equipment.label")}
                size="small"
                fullWidth
                value={equipment || "BODYWEIGHT_ONLY"}
                onChange={(event) => onEquipmentChange?.(event.target.value)}
                slotProps={{
                  inputLabel: {
                    sx: {
                      position: "static",
                      transform: "none",
                      mb: 0.75,
                      fontSize: 12.5,
                      fontWeight: 600,
                    },
                  },
                }}
                SelectProps={{
                  renderValue: (selected) => (
                    <Box component="span" sx={{ color: selected ? CM.text : CM.textDim }}>
                      {selected
                        ? t(EQUIPMENT_LABEL_KEYS[selected], { defaultValue: selected })
                        : "—"}
                    </Box>
                  ),
                }}
              >
                {EQUIPMENT_CODES.map((code) => (
                  <MenuItem key={code} value={code}>
                    {t(EQUIPMENT_LABEL_KEYS[code], { defaultValue: EQUIPMENT_FALLBACK_LABELS[code] })}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label={value.category === "HOLD" ? t("contentManager.form.fieldHoldDuration") : t("contentManager.form.fieldNumberOfReps")}
                type="number"
                size="small"
                fullWidth
                value={value.value}
                onChange={(event) => onChange({ ...value, value: event.target.value })}
                inputProps={{ min: 1, max: 3600, step: 1 }}
                InputProps={{ endAdornment: <InputAdornment position="end">{value.category === "HOLD" ? t("contentManager.form.unitSec") : t("contentManager.form.unitReps")}</InputAdornment> }}
                error={invalid.value}
                helperText={invalid.value ? t("contentManager.form.errValueRange") : " "}
              />
              <TextField
                label={t("contentManager.form.fieldDefaultSets")}
                type="number"
                size="small"
                fullWidth
                value={value.defaultSets}
                onChange={(event) => onChange({ ...value, defaultSets: event.target.value })}
                inputProps={{ min: 1, max: 20, step: 1 }}
                error={invalid.defaultSets}
                helperText={invalid.defaultSets ? t("contentManager.form.errSetsRange") : " "}
              />
            </Stack>

            <Box>
              <Typography variant="caption" color="text.secondary">
                {t("contentManager.form.fieldLevel")}
              </Typography>
              <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                value={value.level}
                onChange={(_, next) => {
                  if (!next) return;
                  onChange({ ...value, level: next });
                  onClearField("level");
                }}
                aria-label={t("contentManager.form.fieldLevel")}
                sx={{
                  mt: 0.75,
                  "& .MuiToggleButton-root": invalid.level ? { borderColor: "error.main" } : undefined,
                }}
              >
                {LEVELS.map((level) => {
                  // An inactive level cannot receive exercises; an exercise already at one keeps showing it.
                  const unavailable = !activeLevels.includes(level) && value.level !== level;
                  return (
                    <ToggleButton key={level} value={level} disabled={unavailable} sx={{ fontSize: 12.5 }}>
                      {unavailable ? t("contentManager.form.levelInactive", { level }) : level}
                    </ToggleButton>
                  );
                })}
              </ToggleButtonGroup>
            </Box>

            <Box
              sx={{
                border: 1,
                borderColor: invalid.muscles ? "error.main" : "transparent",
                borderRadius: 1,
                p: invalid.muscles ? 0.75 : 0,
              }}
            >
              <Typography variant="caption" color="text.secondary">
                {t("contentManager.form.fieldMuscleGroups")}
              </Typography>
              <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1} sx={{ mt: 0.75 }}>
                {MUSCLE_OPTIONS.map((muscle) => {
                  const selected = selectedMuscles.includes(muscle.value);
                  return (
                    <Chip
                      key={muscle.value}
                      label={t(muscle.labelKey)}
                      clickable
                      onClick={() => onToggleMuscle(muscle.value)}
                      color={selected ? "primary" : "default"}
                      variant={selected ? "filled" : "outlined"}
                      aria-pressed={selected}
                    />
                  );
                })}
              </Stack>
              {invalid.muscles && (
                <FormHelperText error>{t("contentManager.form.errMuscles")}</FormHelperText>
              )}
            </Box>
          </Stack>
        </CardContent>
      </Card>

      <Card sx={{ overflow: "hidden" }}>
        <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1 }}>
            <Box sx={{ width: 34, height: 34, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: "rgba(139,92,246,0.15)", border: `1px solid ${CM.border}` }}>
              <MenuBookRoundedIcon sx={{ color: CM.violetBright, fontSize: 18 }} />
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={700} sx={{ color: "#fff" }}>
                {t("contentManager.form.guide")}
              </Typography>
              <Typography variant="caption" sx={{ color: CM.textMuted }}>
                {t("contentManager.form.guideCaption")}
              </Typography>
            </Box>
          </Stack>
          <GuideEditor value={value.guide} onChange={(guide) => onChange({ ...value, guide })} error={invalid.guide} />
          {/* Bản tiếng Việt của các bước; để trống thì member thấy bản tiếng Anh ở trên. */}
          <Typography variant="caption" sx={{ color: CM.textMuted, mt: 2, display: "block" }}>
            {t("contentManager.form.fieldGuideVi")}
          </Typography>
          <GuideEditor value={value.guideVi || ""} onChange={(guideVi) => onChange({ ...value, guideVi })} />
        </CardContent>
      </Card>

      <Card sx={{ overflow: "hidden" }}>
        <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5 }}>
            <Box sx={{ width: 34, height: 34, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: "rgba(139,92,246,0.15)", border: `1px solid ${CM.border}` }}>
              <VideoLibraryRoundedIcon sx={{ color: CM.violetBright, fontSize: 18 }} />
            </Box>
            <Typography variant="subtitle1" fontWeight={700} sx={{ color: "#fff" }}>
              {t("contentManager.form.demoVideo")}
            </Typography>
          </Stack>
          <FileDropField
            label={t("contentManager.form.uploadVideo")}
            hint={t("contentManager.form.uploadVideoHint")}
            accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
            file={demoVideo}
            error={demoVideoError}
            onChange={onDemoVideoChange}
          />
          <UploadProgress value={uploadProgress} />
        </CardContent>
      </Card>

      <Card sx={{ overflow: "hidden" }}>
        <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5 }}>
            <Box sx={{ width: 34, height: 34, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: "rgba(139,92,246,0.15)", border: `1px solid ${CM.border}` }}>
              <ImageRoundedIcon sx={{ color: CM.violetBright, fontSize: 18 }} />
            </Box>
            <Typography variant="subtitle1" fontWeight={700} sx={{ color: "#fff" }}>
              {t("contentManager.form.anatomyImage")}
            </Typography>
          </Stack>
          <FileDropField
            label={t("contentManager.form.uploadImage")}
            hint={t("contentManager.form.uploadImageHint")}
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            file={anatomyImage}
            error={anatomyImageError}
            onChange={onAnatomyImageChange}
            preview={anatomyImagePreview || <LocalImagePreview file={anatomyImage} />}
          />
        </CardContent>
      </Card>

      {showPhysiology && (
        <Card sx={{ overflow: "hidden" }}>
          <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1 }} flexWrap="wrap">
              <Box sx={{ width: 34, height: 34, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: "rgba(139,92,246,0.15)", border: `1px solid ${CM.border}` }}>
                <MonitorHeartRoundedIcon sx={{ color: CM.violetBright, fontSize: 18 }} />
              </Box>
              <Box sx={{ flex: 1 }}>
                <Typography variant="subtitle1" fontWeight={700} sx={{ color: "#fff" }}>
                  {t("contentManager.form.physiology.title")}
                </Typography>
                <Typography variant="caption" sx={{ color: CM.textMuted }}>
                  {t("contentManager.form.physiology.caption")}
                </Typography>
              </Box>
              <Button
                size="small"
                variant={physiologyEnabled ? "outlined" : "contained"}
                color="primary"
                onClick={() => onPhysiologyEnabledChange?.(!physiologyEnabled)}
                startIcon={physiologyEnabled ? <DeleteOutlineRoundedIcon /> : <AddRoundedIcon />}
                sx={{ whiteSpace: "nowrap" }}
              >
                {physiologyEnabled
                  ? t("contentManager.form.physiology.removeProfile")
                  : t("contentManager.form.physiology.addProfile")}
              </Button>
            </Stack>
            {physiologyEnabled ? (
              <ExercisePhysiologyFields
                value={physiology}
                onChange={onPhysiologyChange}
              />
            ) : (
              <Typography variant="body2" sx={{ color: CM.textMuted }}>
                {t("contentManager.form.physiology.offHint")}
              </Typography>
            )}
          </CardContent>
        </Card>
      )}

    </Stack>
  );
}

/* ------------------------------ Workout form ------------------------------- */

function PlanLevelInputs({ label, sets, reps, onSetsChange, onRepsChange }) {
  const { t } = useTranslation();
  return (
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: 1 }}>
      <Typography variant="caption" fontWeight={600} sx={{ fontSize: 10.5 }}>
        {label}
      </Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 0.5 }}>
        <TextField
          label={t("contentManager.form.fieldSets")}
          type="number"
          size="small"
          value={sets}
          onChange={(event) => onSetsChange(Number(event.target.value))}
          inputProps={{ min: 1, max: 20 }}
          InputLabelProps={{ shrink: true, sx: { fontSize: 11 } }}
          sx={{ "& input": { fontSize: 12, py: 0.75 } }}
        />
        <TextField
          label={t("contentManager.form.fieldReps")}
          type="number"
          size="small"
          value={reps}
          onChange={(event) => onRepsChange(Number(event.target.value))}
          inputProps={{ min: 1, max: 100 }}
          InputLabelProps={{ shrink: true, sx: { fontSize: 11 } }}
          sx={{ "& input": { fontSize: 12, py: 0.75 } }}
        />
      </Stack>
    </Box>
  );
}

function ItemNumberField({ label, value, onChange, min, max, error, unit }) {
  return (
    <TextField
      label={label}
      type="number"
      size="small"
      fullWidth
      value={Number.isFinite(value) ? value : ""}
      onChange={(event) => onChange(event.target.value === "" ? NaN : Number(event.target.value))}
      error={Boolean(error)}
      helperText={error || " "}
      inputProps={{ min, max, style: { textAlign: "center" } }}
      InputProps={unit ? { endAdornment: <InputAdornment position="end">{unit}</InputAdornment> } : undefined}
      InputLabelProps={{ shrink: true }}
      FormHelperTextProps={{ sx: { mx: 0, minHeight: 16, fontSize: 10.5 } }}
    />
  );
}

/**
 * Chân phân trang: "Showing 1–6 of 63 exercises" bên trái, Previous · số trang · Next bên phải.
 * Nút chuyển trang ẩn khi chỉ có một trang.
 */
function ListPager({ page, count, total, pageSize, noun, onChange, label }) {
  const { t } = useTranslation();
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <Stack
      direction="row"
      justifyContent="space-between"
      alignItems="center"
      flexWrap="wrap"
      sx={{ mt: 2, pt: 1.5, borderTop: 1, borderColor: "divider", columnGap: 1.5, rowGap: 1 }}
    >
      <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
        {t("contentManager.form.showingRange", { from, to, total, noun })}
      </Typography>
      {count > 1 && (
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0, flexWrap: "wrap", ml: "auto" }}>
          <Button
            type="button"
            size="small"
            variant="outlined"
            disabled={page <= 1}
            onClick={() => onChange(page - 1)}
            startIcon={<KeyboardArrowLeftRoundedIcon fontSize="small" />}
            sx={{ fontSize: 11, minWidth: 0 }}
            aria-label={t("contentManager.form.pageAria", { label, page: page - 1 })}
          >
            {t("contentManager.form.previous")}
          </Button>
          <Pagination
            size="small"
            shape="rounded"
            color="primary"
            page={page}
            count={count}
            siblingCount={0}
            boundaryCount={1}
            hidePrevButton
            hideNextButton
            sx={{ "& .MuiPagination-ul": { flexWrap: "nowrap" }, "& .MuiPaginationItem-root": { whiteSpace: "nowrap", flexShrink: 0 } }}
            onChange={(_, next) => onChange(next)}
            getItemAriaLabel={(type, itemPage) => t("contentManager.form.pageAria", { label, page: itemPage })}
          />
          <Button
            type="button"
            size="small"
            variant="outlined"
            disabled={page >= count}
            onClick={() => onChange(page + 1)}
            endIcon={<KeyboardArrowRightRoundedIcon fontSize="small" />}
            sx={{ fontSize: 11, minWidth: 0 }}
            aria-label={t("contentManager.form.pageAria", { label, page: page + 1 })}
          >
            {t("contentManager.form.next")}
          </Button>
        </Stack>
      )}
    </Stack>
  );
}

/** Thẻ một bài trong workout: count by, sets, reps / duration, rest, đổi thứ tự và xoá. */
function WorkoutItemCard({ item, index, total, entry, showErrors, onChange, onMove, onRemove }) {
  const { t } = useTranslation();
  const errors = showErrors ? workoutItemErrors(item) : {};
  const byDuration = item.countBy === "DURATION";
  const name = entry?.name || item.exerciseCode;

  return (
    <Box component="li" sx={{ border: 1, borderColor: "divider", borderRadius: 1.5, p: 1.5 }}>
      <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap">
        <Box
          sx={{
            width: 24,
            height: 24,
            borderRadius: "7px",
            bgcolor: "rgba(139,92,246,0.18)",
            color: CM.violetBright,
            fontSize: 11,
            fontWeight: 700,
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
          }}
        >
          {index + 1}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ overflowWrap: "anywhere" }} variant="body2" fontWeight={600} >
            {name}
          </Typography>
          <Typography sx={{ overflowWrap: "anywhere" }} variant="caption" color="text.secondary"  display="block">
            {entry?.muscleGroup || " "}
          </Typography>
        </Box>
        <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }} flexWrap="wrap">
          <IconButton size="small" aria-label={t("contentManager.form.moveUpAria", { name })} disabled={index === 0} onClick={() => onMove(-1)}>
            <KeyboardArrowUpRoundedIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            aria-label={t("contentManager.form.moveDownAria", { name })}
            disabled={index === total - 1}
            onClick={() => onMove(1)}
          >
            <KeyboardArrowDownRoundedIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" color="error" aria-label={t("contentManager.form.removeExerciseAria", { name })} onClick={onRemove}>
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Stack>

      {/* Count by cố định theo category của bài tập, chỉ hiển thị. */}
      <Box sx={{ mt: 1.5 }}>
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.5 }}>
          {t("contentManager.form.countBy")}
        </Typography>
        <Box
          sx={{
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
            py: 0.75,
            textAlign: "center",
            fontSize: 13,
            fontWeight: 600,
            bgcolor: "rgba(255,255,255,0.03)",
          }}
        >
          {byDuration ? t("contentManager.form.countByDuration") : t("contentManager.form.countBySetsReps")}
        </Box>
      </Box>

      <Box sx={{ mt: 1.5, display: "grid", gap: 1, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" } }}>
        <ItemNumberField
          label={t("contentManager.form.fieldSets")}
          value={item.sets}
          min={1}
          max={20}
          error={errors.sets}
          onChange={(sets) => onChange({ sets })}
        />
        {byDuration ? (
          <ItemNumberField
            label={t("contentManager.form.fieldDuration")}
            unit={t("contentManager.form.unitSec")}
            value={item.durationSeconds}
            min={1}
            max={3600}
            error={errors.durationSeconds}
            onChange={(durationSeconds) => onChange({ durationSeconds })}
          />
        ) : (
          <ItemNumberField
            label={t("contentManager.form.fieldReps")}
            value={item.reps}
            min={1}
            max={100}
            error={errors.reps}
            onChange={(reps) => onChange({ reps })}
          />
        )}
        <ItemNumberField
          label={t("contentManager.form.fieldRest")}
          unit={t("contentManager.form.unitSec")}
          value={item.restSeconds}
          min={0}
          max={3600}
          error={errors.restSeconds}
          onChange={(restSeconds) => onChange({ restSeconds })}
        />
      </Box>
    </Box>
  );
}

/** Small dot in the level's own colour, shown next to level names in menus. */
function LevelDot({ tone }) {
  const color = (TONE_STYLES[tone] ?? TONE_STYLES.neutral).color;
  return <Box component="span" aria-hidden="true" sx={{ display: "inline-block", width: 8, height: 8, mr: 1, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />;
}

function ExercisePickerRow({ entry, onAdd, toneOf, knownLevels }) {
  const { t } = useTranslation();
  const level = entry.level || entry.difficultyLevel || "";
  // Level do Content Manager cấu hình động nên chỉ những level có trong hệ thống mới dùng
  // badge màu cố định; level ngoài danh sách dùng pill theo tone để không bị gán nhầm màu.
  const isStandardLevel = knownLevels.some(
    (name) => String(name).trim().toLowerCase() === String(level).trim().toLowerCase(),
  );

  return (
    <Stack
      direction="row"
      spacing={1.25}
      alignItems="center"
      sx={{ border: 1, borderColor: "divider", borderRadius: 1.5, px: 1.25, py: 1, minHeight: 58 }} flexWrap="wrap">
      <Box
        aria-hidden="true"
        sx={{
          width: 32,
          height: 32,
          borderRadius: "9px",
          bgcolor: "rgba(139,92,246,0.15)",
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
        }}
      >
        <FitnessCenterRoundedIcon sx={{ fontSize: 16, color: CM.violetBright }} />
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography sx={{ overflowWrap: "anywhere" }} variant="body2" fontWeight={600} >
            {entry.name}
          </Typography>
          <Chip
            size="small"
            label={String(entry.type).toUpperCase() === "SKILL" ? t("contentManager.form.typeSkill") : t("contentManager.form.typeHealth")}
            color={String(entry.type).toUpperCase() === "SKILL" ? "secondary" : "info"}
            sx={{ height: 18, fontSize: 10, fontWeight: 700 }}
          />
          {isStandardLevel ? (
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${getLevelBadgeStyle(level)}`}>
              {getLevelLabel(level)}
            </span>
          ) : level ? (
            <DarkPill tone={toneOf(level)} sx={{ height: 18, fontSize: 10 }}>{getLevelLabel(level)}</DarkPill>
          ) : (
            <DarkPill tone="neutral" sx={{ height: 18, fontSize: 10 }}>—</DarkPill>
          )}
        </Stack>
        <Typography variant="caption" color="text.secondary"  display="block" sx={{ overflowWrap: "anywhere", minHeight: 18 }}>
          {entry.muscleGroup || " "}
        </Typography>
      </Box>
      <Button
        type="button"
        size="small"
        variant="outlined"
        onClick={onAdd}
        sx={{ flexShrink: 0, fontSize: 11 }}
      >
        {t("contentManager.form.addExercise")}
      </Button>
    </Stack>
  );
}

export function WorkoutFields({
  value,
  onChange,
  entries,
  allEntries,
  totalExerciseCount,
  isLoadingExercises,
  exerciseLoadError,
  search,
  onSearchChange,
  level,
  onLevelChange,
  hasSubmitted,
  selectedDay,
  onSelectedDayChange,
}) {
  const { t } = useTranslation();
  const { levels: LEVELS, activeLevels, levelTone } = useLevelNames();
  // Nhãn 3 cột sets/reps của daily plan lấy theo level đang cấu hình (thứ tự score).
  const planLevelColumns = levelColumnLabels(LEVELS);
  const WEEK_DAYS = weekdayNames(t);
  const isDailyPlan = value.type === "DAILY_TRAINING_PLAN";
  const dayItems = value.planItems.filter((item) => item.dayOfWeek === selectedDay);
  const entryByCode = useMemo(() => {
    const map = new Map();
    allEntries.forEach((entry) => map.set(entry.code, entry));
    return map;
  }, [allEntries]);

  // Phân trang thay cho thanh trượt: "System exercises" và "Workout exercises" mỗi trang một số mục.
  const [systemPage, setSystemPage] = useState(1);
  const [itemPage, setItemPage] = useState(1);
  const systemPageCount = Math.max(1, Math.ceil(entries.length / SYSTEM_PAGE_SIZE));
  const itemPageCount = Math.max(1, Math.ceil(value.items.length / ITEM_PAGE_SIZE));
  const currentSystemPage = Math.min(systemPage, systemPageCount);
  const currentItemPage = Math.min(itemPage, itemPageCount);
  const pagedEntries = entries.slice((currentSystemPage - 1) * SYSTEM_PAGE_SIZE, currentSystemPage * SYSTEM_PAGE_SIZE);
  const itemOffset = (currentItemPage - 1) * ITEM_PAGE_SIZE;
  const pagedItems = value.items.slice(itemOffset, itemOffset + ITEM_PAGE_SIZE);
  // Đổi từ khoá hoặc level thì quay về trang đầu.
  useEffect(() => {
    setSystemPage(1);
  }, [search, level]);

  const addExercise = (exercise) => {
    if (isDailyPlan) {
      if (dayItems.some((item) => item.exerciseCode === exercise.code)) return;
      onChange({
        ...value,
        planItems: [
          ...value.planItems,
          {
            dayOfWeek: selectedDay,
            exerciseCode: exercise.code,
            beginnerSets: 3,
            beginnerReps: 10,
            intermediateSets: 3,
            intermediateReps: 12,
            advancedSets: 4,
            advancedReps: 12,
          },
        ],
      });
      return;
    }
    // Rest của bài mới mặc định là 60 giây, sửa được riêng từng bài.
    onChange({ ...value, items: [...value.items, defaultWorkoutItem(exercise)] });
    // Chuyển tới trang chứa bài vừa thêm.
    setItemPage(Math.floor(value.items.length / ITEM_PAGE_SIZE) + 1);
  };

  const updateItem = (index, patch) => {
    onChange({
      ...value,
      items: value.items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    });
  };

  const moveItem = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= value.items.length) return;
    const next = [...value.items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange({ ...value, items: next });
  };

  const updatePlanItem = (code, field, nextValue) => {
    onChange({
      ...value,
      planItems: value.planItems.map((item) =>
        item.dayOfWeek === selectedDay && item.exerciseCode === code
          ? { ...item, [field]: nextValue }
          : item,
      ),
    });
  };

  const removeExercise = (code) => {
    if (isDailyPlan) {
      onChange({
        ...value,
        planItems: value.planItems.filter(
          (item) => !(item.dayOfWeek === selectedDay && item.exerciseCode === code),
        ),
      });
      return;
    }
    onChange({
      ...value,
      items: value.items.filter((_, index) => index !== code),
    });
  };

  const missingExercises =
    hasSubmitted &&
    ((isDailyPlan && value.planItems.length === 0) ||
      (!isDailyPlan && value.items.length === 0));

  return (
    <Stack spacing={2.5}>
      <Card sx={{ overflow: "hidden", position: "relative" }}>
        <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2 }}>
            <Box sx={{ width: 34, height: 34, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: "rgba(139,92,246,0.15)", border: `1px solid ${CM.border}` }}>
              <FitnessCenterRoundedIcon sx={{ color: CM.violetBright, fontSize: 18 }} />
            </Box>
            <Typography variant="subtitle1" fontWeight={700} sx={{ color: "#fff" }}>
              {t("contentManager.form.workoutDetails")}
            </Typography>
          </Stack>
          <Stack spacing={2}>
            <TextField
              label={t("contentManager.form.fieldTitle")}
              required
              size="small"
              value={value.name}
              onChange={(event) => onChange({ ...value, name: event.target.value })}
              placeholder={t("contentManager.form.workoutTitlePlaceholder")}
              inputProps={{ maxLength: 60 }}
              error={hasSubmitted && !value.name.trim()}
              helperText={`${value.name.length}/60`}
            />
            <TextField
              label={t("contentManager.form.fieldDescription")}
              required
              size="small"
              multiline
              minRows={2}
              value={value.description}
              onChange={(event) => onChange({ ...value, description: event.target.value })}
              placeholder={t("contentManager.form.workoutDescPlaceholder")}
              inputProps={{ maxLength: 300 }}
              error={hasSubmitted && !value.description.trim()}
              helperText={`${value.description.length}/300`}
            />
            {/* Bản tiếng Việt: không bắt buộc. Để trống thì member chọn VI vẫn thấy bản tiếng Anh. */}
            <TextField
              label={t("contentManager.form.fieldTitleVi")}
              size="small"
              value={value.nameVi || ""}
              onChange={(event) => onChange({ ...value, nameVi: event.target.value })}
              placeholder={t("contentManager.form.workoutTitleViPlaceholder")}
              inputProps={{ maxLength: 60 }}
              helperText={`${(value.nameVi || "").length}/60`}
            />
            <TextField
              label={t("contentManager.form.fieldDescriptionVi")}
              size="small"
              multiline
              minRows={2}
              value={value.descriptionVi || ""}
              onChange={(event) => onChange({ ...value, descriptionVi: event.target.value })}
              placeholder={t("contentManager.form.workoutDescViPlaceholder")}
              inputProps={{ maxLength: 300 }}
              helperText={`${(value.descriptionVi || "").length}/300`}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label={t("contentManager.form.fieldType")}
                size="small"
                fullWidth
                value={value.type === "HEALTH"
                  ? t("contentManager.form.typeHealth")
                  : value.type === "SKILL"
                    ? t("contentManager.form.typeSkill")
                    : t("contentManager.form.typeFlex")}
                InputProps={{ readOnly: true }}
                helperText={t("contentManager.form.workoutTypeAuto")}
              >
              </TextField>
              <TextField
                select
                label={t("contentManager.form.fieldLevel")}
                size="small"
                fullWidth
                value={value.level}
                onChange={(event) => onChange({ ...value, level: event.target.value })}
              >
                {LEVELS.map((item) => {
                  // An inactive level cannot receive workouts; a workout already at one keeps showing it.
                  const unavailable = !activeLevels.includes(item) && value.level !== item;
                  return (
                    <MenuItem key={item} value={item} disabled={unavailable}>
                      <LevelDot tone={levelTone(item)} />
                      {unavailable ? t("contentManager.form.levelInactive", { level: item }) : item}
                    </MenuItem>
                  );
                })}
              </TextField>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {isDailyPlan && (
        <Card>
          <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
              <Box>
                <Typography variant="subtitle2" fontWeight={700}>
                  {t("contentManager.form.planScheduleTitle")}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t("contentManager.form.planScheduleCaption")}
                </Typography>
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                {t("contentManager.form.planScheduledCount", { count: value.planItems.length })}
              </Typography>
            </Stack>

            <Box
              sx={{
                mt: 2,
                display: "grid",
                gap: 1,
                gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))", lg: "repeat(7, minmax(0, 1fr))" },
              }}
            >
              {WEEK_DAYS.map((day, index) => {
                const number = index + 1;
                const count = value.planItems.filter((item) => item.dayOfWeek === number).length;
                const selected = selectedDay === number;
                return (
                  <Box
                    key={day}
                    component="button"
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectedDayChange(number)}
                    sx={{
                      textAlign: "left",
                      cursor: "pointer",
                      borderRadius: 1.5,
                      border: 1,
                      borderColor: selected ? "primary.main" : "divider",
                      bgcolor: selected ? "primary.main" : "background.paper",
                      color: selected ? "#fff" : "text.primary",
                      p: 1,
                      font: "inherit",
                    }}
                  >
                    <Typography variant="caption" fontWeight={700} display="block">
                      {day}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ fontSize: 10.5, opacity: selected ? 0.85 : 0.7 }}
                    >
                      {count ? t("contentManager.form.planExerciseCount", { count }) : t("contentManager.form.planRestDay")}
                    </Typography>
                  </Box>
                );
              })}
            </Box>

            <Box
              sx={{
                mt: 2,
                border: 1,
                borderColor: hasSubmitted && value.planItems.length === 0 ? "error.main" : "divider",
                borderRadius: 2,
                p: 1.5,
              }}
            >
              <Typography variant="caption" fontWeight={700}>
                {t("contentManager.form.planDayExercises", { day: WEEK_DAYS[selectedDay - 1] })}
              </Typography>
              {dayItems.length === 0 ? (
                <Typography variant="caption" color="text.secondary" display="block" sx={{ py: 4, textAlign: "center" }}>
                  {t("contentManager.form.planRestDayHint")}
                </Typography>
              ) : (
                <Stack spacing={1.25} sx={{ mt: 1 }}>
                  {dayItems.map((item, index) => (
                    <Box key={`${item.dayOfWeek}-${item.exerciseCode}`} sx={{ border: 1, borderColor: "divider", borderRadius: 1.5, p: 1.25 }}>
                      <Stack direction="row" spacing={1} alignItems="flex-start" flexWrap="wrap">
                        <Typography variant="caption" fontWeight={700} color="primary.main" sx={{ mt: 0.25 }}>
                          {index + 1}
                        </Typography>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography sx={{ overflowWrap: "anywhere" }} variant="body2" fontWeight={600} >
                            {entryByCode.get(item.exerciseCode)?.name || item.exerciseCode}
                          </Typography>
                          <Typography sx={{ overflowWrap: "anywhere" }} variant="caption" color="text.secondary"  display="block">
                            {entryByCode.get(item.exerciseCode)?.muscleGroup}
                          </Typography>
                        </Box>
                        <Button
                          type="button"
                          color="error"
                          size="small"
                          aria-label={t("contentManager.form.removeFromDayAria", { code: item.exerciseCode, day: WEEK_DAYS[selectedDay - 1] })}
                          onClick={() => removeExercise(item.exerciseCode)}
                          sx={{ minWidth: 0, px: 0.75, py: 0 }}
                        >
                          <CloseRoundedIcon fontSize="small" />
                        </Button>
                      </Stack>
                      <Box
                        sx={{
                          mt: 1,
                          display: "grid",
                          gap: 1,
                          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" },
                        }}
                      >
                        {planLevelColumns.map((column) => (
                          <PlanLevelInputs
                            key={column.key}
                            label={column.label}
                            sets={item[`${column.key}Sets`]}
                            reps={item[`${column.key}Reps`]}
                            onSetsChange={(n) => updatePlanItem(item.exerciseCode, `${column.key}Sets`, n)}
                            onRepsChange={(n) => updatePlanItem(item.exerciseCode, `${column.key}Reps`, n)}
                          />
                        ))}
                      </Box>
                    </Box>
                  ))}
                </Stack>
              )}
            </Box>
          </CardContent>
        </Card>
      )}

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: isDailyPlan ? "minmax(0, 1fr)" : "minmax(0, 1fr) minmax(0, 1fr)" }, gap: 2, alignItems: "stretch" }}>
      <Card variant="outlined" sx={{ display: "flex", flexDirection: "column" }}>
        <CardContent sx={{ p: { xs: 2, sm: 2.5 }, flex: 1, display: "flex", flexDirection: "column", "&:last-child": { pb: { xs: 2, sm: 2.5 } } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
            <Typography variant="subtitle2" fontWeight={700}>
              {isDailyPlan ? t("contentManager.form.addExercisesToDay", { day: WEEK_DAYS[selectedDay - 1] }) : t("contentManager.form.systemExercises")}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {t("contentManager.form.availableCount", { count: totalExerciseCount })}
            </Typography>
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.5 }}>
            <TextField
              size="small"
              fullWidth
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={t("contentManager.form.searchByTitle")}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon fontSize="small" color="disabled" />
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              select
              size="small"
              value={level}
              onChange={(event) => onLevelChange(event.target.value)}
              SelectProps={{ SelectDisplayProps: { "aria-label": t("contentManager.form.filterByLevelAria") } }}
              sx={{ minWidth: { xs: 0, sm: 140 } }}
            >
              <MenuItem value="all">{t("contentManager.form.allLevels")}</MenuItem>
              {LEVELS.map((item) => (
                <MenuItem key={item} value={item.toLowerCase()}>
                  <LevelDot tone={levelTone(item)} />
                  {item}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          <Stack spacing={1} sx={{ mt: 1.5 }}>
            {isLoadingExercises ? (
              [0, 1, 2, 3].map((row) => <Skeleton key={row} variant="rounded" height={48} />)
            ) : exerciseLoadError ? (
              <Alert severity="error">{t("contentManager.form.loadExercisesFailed")}</Alert>
            ) : entries.length === 0 ? (
              <Typography variant="caption" color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
                {t("contentManager.form.noActiveExercises")}
              </Typography>
            ) : (
              pagedEntries.map((entry) => (
                <ExercisePickerRow
                  key={entry.code}
                  entry={entry}
                  toneOf={levelTone}
                  knownLevels={LEVELS}
                  onAdd={() => addExercise(entry)}
                />
              ))
            )}
          </Stack>
          {!isLoadingExercises && !exerciseLoadError && (
            <Box sx={{ mt: "auto" }}>
              <ListPager
                page={currentSystemPage}
                count={systemPageCount}
                total={entries.length}
                pageSize={SYSTEM_PAGE_SIZE}
                noun={t("member.catalog.exercises")}
                onChange={setSystemPage}
                label={t("contentManager.form.systemExercises")}
              />
            </Box>
          )}
        </CardContent>
      </Card>

      {!isDailyPlan && (
        <Card variant="outlined" sx={{ display: "flex", flexDirection: "column", borderColor: missingExercises ? "error.main" : "divider" }}>
          <CardContent sx={{ p: { xs: 2, sm: 2.5 }, flex: 1, display: "flex", flexDirection: "column", "&:last-child": { pb: { xs: 2, sm: 2.5 } } }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
              <Typography variant="subtitle2" fontWeight={700}>
                {t("contentManager.form.workoutExercises")}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {t("contentManager.form.addedCount", { count: value.items.length })}
              </Typography>
            </Stack>
            {value.items.length === 0 ? (
              <Typography variant="caption" color="text.secondary" display="block" sx={{ py: 6, textAlign: "center" }}>
                {t("contentManager.form.noExercisesYet")}
              </Typography>
            ) : (
              <>
                <Stack
                  component="ol"
                  spacing={1.25}
                  sx={{ mt: 1.5, p: 0, listStyle: "none" }}
                >
                  {pagedItems.map((item, pageIndex) => {
                    // Chỉ số thật trong workout để đánh số, đổi thứ tự và xoá đúng bài.
                    const index = itemOffset + pageIndex;
                    return (
                      <WorkoutItemCard
                        key={`${item.exerciseCode}-${index}`}
                        item={item}
                        index={index}
                        total={value.items.length}
                        entry={entryByCode.get(item.exerciseCode)}
                        showErrors={hasSubmitted}
                        onChange={(patch) => updateItem(index, patch)}
                        onMove={(direction) => {
                          moveItem(index, direction);
                          // Bài chuyển sang trang khác thì đi theo nó.
                          const target = index + direction;
                          if (target >= 0 && target < value.items.length) {
                            setItemPage(Math.floor(target / ITEM_PAGE_SIZE) + 1);
                          }
                        }}
                        onRemove={() => removeExercise(index)}
                      />
                    );
                  })}
                </Stack>
                <Box sx={{ mt: "auto" }}>
                  <ListPager
                    page={currentItemPage}
                    count={itemPageCount}
                    total={value.items.length}
                    pageSize={ITEM_PAGE_SIZE}
                    noun={t("member.catalog.exercises")}
                    onChange={setItemPage}
                    label={t("contentManager.form.workoutExercises")}
                  />
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                    {summarizeWorkoutItems(value.items)}
                  </Typography>
                </Box>
              </>
            )}
          </CardContent>
        </Card>
      )}
      </Box>
    </Stack>
  );
}

/* --------------------------------- Page ----------------------------------- */

/**
 * Chuyển message lỗi từ server thành danh sách field bị lỗi để tô đỏ đúng ô.
 *
 * Server trả message tiếng Anh. Bảng dưới map message -> field của form.
 * Thứ tự kiểm tra từ cụ thể nhất tới rộng nhất để không map nhầm
 * (vd "Movement group must be PUSH..." chứa "mov" -> không được map
 * thành demoVideo).
 *
 * @param {string} message
 * @returns {string[]} danh sách key field
 */
function fieldErrorsFromMessage(message) {
  const normalized = String(message || "").toLowerCase();
  const fields = [];
  if (isDuplicateNameMessage(normalized)) {
    // Lỗi trùng tên: đánh dấu riêng để hiện đúng thông báo, không báo lỗi độ dài tiêu đề.
    fields.push("duplicateName");
    return fields;
  }

  // --- Lỗi của phần hướng dẫn ---
  if (normalized.includes("execution step") || normalized.includes("guide")) {
    fields.push("guide");
    return [...new Set(fields)];
  }

  // --- Lỗi của các ô số / danh mục ---
  if (normalized.includes("default sets")) {
    fields.push("defaultSets");
  }
  if (
    normalized.includes("hold duration")
    || normalized.includes("number of reps")
    || normalized.includes("repetition")
  ) {
    fields.push("value");
  }
  if (normalized.includes("exercise category") || normalized.includes("hold exercise category")) {
    fields.push("category");
  }
  if (normalized.includes("movement group")) {
    fields.push("movementGroup");
  }

  // --- Lỗi media: so khớp từ khoá cuối để tránh map nhầm ---
  if (["video", "mp4", ".webm", "webm", "demo video"].some((token) => normalized.includes(token))) {
    fields.push("demoVideo");
  }
  if (["image", "jpg", "jpeg", "png", "anatomy"].some((token) => normalized.includes(token))) {
    fields.push("anatomyImage");
  }

  // --- Lỗi chung về bài tập ---
  if (normalized.includes("title") || normalized.includes("name")) fields.push("title");
  if (normalized.includes("type")) fields.push("type");
  if (normalized.includes("level")) fields.push("level");
  if (normalized.includes("muscle")) fields.push("muscles");
  if (normalized.includes("exercise data")) fields.push("title", "type", "level", "muscles");
  return [...new Set(fields)];
}

export default function ExerciseFormPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const kind = searchParams.get("type") === "workout" ? "workout" : "exercise";
  const [confirmCancel, setConfirmCancel] = useState(false);

  const [exercise, setExercise] = useState(EMPTY_EXERCISE);
  const [selectedMuscles, setSelectedMuscles] = useState([]);
  const [demoVideo, setDemoVideo] = useState(null);
  const [demoVideoError, setDemoVideoError] = useState(null);
  const [anatomyImage, setAnatomyImage] = useState(null);
  const [anatomyImageError, setAnatomyImageError] = useState(null);
  /** 0-100 trong lúc tải video/ảnh lên; null = chưa tải. */
  const [uploadProgress, setUploadProgress] = useState(null);
  const [physiology, setPhysiology] = useState(EMPTY_PHYSIOLOGY);
  const [physiologyEnabled, setPhysiologyEnabled] = useState(false);
  /** Nhóm chuyển động của bài hệ thống (rỗng = tự suy ra từ tên/nhóm cơ). */
  const [movementGroup, setMovementGroup] = useState("");
  /** Mã dụng cụ bài cần (chuẩn trong `utils/equipment.js`). */
  const [equipment, setEquipment] = useState("BODYWEIGHT_ONLY");
  const [workout, setWorkout] = useState(EMPTY_WORKOUT);
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [exerciseLevel, setExerciseLevel] = useState("all");
  const [selectedDay, setSelectedDay] = useState(1);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [error, setError] = useState(null);
  const [invalidFields, setInvalidFields] = useState([]);
  const { levels: LEVELS, activeLevels } = useLevelNames();

  // Default to the first configured level (lowest score range) until the user picks one. New exercises
  // can only use active levels.
  useEffect(() => {
    if (LEVELS.length === 0) return;
    if (activeLevels.length > 0) {
      setExercise((current) => (activeLevels.includes(current.level) ? current : { ...current, level: activeLevels[0] }));
    }
    setWorkout((current) => (LEVELS.includes(current.level) ? current : { ...current, level: LEVELS[0] }));
  }, [LEVELS, activeLevels]);

  const {
    data: systemExercises,
    isLoading: isLoadingExercises,
    error: exerciseLoadError,
  } = useApiQuery(() => contentManagerApi.exercises(), { enabled: true });

  // Danh sách workout hệ thống để chặn trùng tên giữa bài tập và workout.
  const { data: systemWorkouts } = useApiQuery(() => contentManagerApi.workouts(), { enabled: true });

  // Tên workout đã có (không phân biệt hoa thường, bỏ khoảng trắng thừa).
  const existingWorkoutNames = useMemo(() => {
    const names = new Set();
    (Array.isArray(systemWorkouts) ? systemWorkouts : []).forEach((entry) => {
      const key = String(entry.name || "").trim().toLowerCase();
      if (key) names.add(key);
    });
    return names;
  }, [systemWorkouts]);

  const isWorkoutNameTaken = (name) =>
    existingWorkoutNames.has(String(name || "").trim().toLowerCase());

  // Workouts are built from the system library only; user-submitted (CUSTOM) exercises are excluded.
  const allExercises = useMemo(
    () => (Array.isArray(systemExercises) ? systemExercises : []).filter((entry) => entry.source === "SYSTEM"),
    [systemExercises],
  );

  // Tên đã có trong DB (không phân biệt hoa thường, bỏ khoảng trắng thừa) -> chặn tạo trùng.
  const existingExerciseNames = useMemo(() => {
    const names = new Set();
    (Array.isArray(systemExercises) ? systemExercises : []).forEach((entry) => {
      const key = String(entry.name || "").trim().toLowerCase();
      if (key) names.add(key);
    });
    return names;
  }, [systemExercises]);

  const isDuplicateExerciseName = (name) =>
    existingExerciseNames.has(String(name || "").trim().toLowerCase());

  // Tên bài tập trùng tuyệt đối với tên một workout nào cũng bị chặn.
  const isExerciseNameConflictingWithWorkout = (name) =>
    isWorkoutNameTaken(name);

  useEffect(() => {
    if (kind !== "workout") return;
    const nextType = workoutTypeFromExercises(workout.items, allExercises);
    setWorkout((current) => (current.type === nextType ? current : { ...current, type: nextType }));
  }, [allExercises, kind, workout.items]);

  const filteredExercises = useMemo(() => {
    const term = exerciseSearch.trim().toLowerCase();
    return allExercises.filter(
      (entry) =>
        entry.active &&
        (!term || entry.name?.toLowerCase().includes(term)) &&
        (exerciseLevel === "all" || String(entry.level).toLowerCase() === exerciseLevel),
    );
  }, [allExercises, exerciseSearch, exerciseLevel]);

  const exerciseMutation = useApiMutation(
    ({ data, video, image }) =>
      contentManagerApi.createExercise(data, video, image, toUploadProgressHandler(setUploadProgress)),
    {
      onSuccess: (entry) =>
        navigate(`${CONTENT_PATHS.exercises}/${encodeURIComponent(entry.code)}`),
      onError: (requestError) => {
        setUploadProgress(null);
        const message = requestError.message || "";
        const duplicate = isDuplicateNameMessage(message);
        setError(duplicate ? t("contentManager.form.errDuplicateName") : message);
        setInvalidFields(fieldErrorsFromMessage(message));
      },
    },
  );

  const workoutMutation = useApiMutation((data) => contentManagerApi.createWorkout(data), {
    onSuccess: (entry) =>
      navigate(CONTENT_PATHS.workouts, {
        replace: true,
        state: { successMessage: t("contentManager.form.workoutCreated", { name: entry.name }) },
      }),
    onError: (requestError) => {
      const message = requestError.message || "";
      const duplicate = /already exists|already used|duplicate/i.test(message);
      setError(duplicate ? t("contentManager.form.errDuplicateName") : message);
    },
  });

  const isSaving = exerciseMutation.isPending || workoutMutation.isPending;

  const clearField = (field) =>
    setInvalidFields((current) => current.filter((item) => item !== field));

  const changeKind = (nextKind) => {
    setSearchParams({ type: nextKind });
    setError(null);
    setHasSubmitted(false);
    setInvalidFields([]);
  };

  const submit = (event) => {
    event.preventDefault();
    setError(null);
    setHasSubmitted(true);

    if (kind === "exercise") {
      const invalid = [];
      if (!exercise.name.trim() || exercise.name.length > 120) invalid.push("title");
      else if (isDuplicateExerciseName(exercise.name)) invalid.push("duplicateName");
      else if (isExerciseNameConflictingWithWorkout(exercise.name)) invalid.push("duplicateName");
      if (!["HEALTH", "SKILL"].includes(exercise.type)) invalid.push("type");
      if (!activeLevels.includes(exercise.level)) invalid.push("level");
      if (selectedMuscles.length === 0) invalid.push("muscles");
      // Hướng dẫn thực hiện (các bước) là bắt buộc — server cũng chặn.
      if (!exercise.guide.trim()) invalid.push("guide");
      const exerciseValue = exercise.value === "" ? NaN : Number(exercise.value);
      if (!Number.isInteger(exerciseValue) || exerciseValue < 1 || exerciseValue > 3600) invalid.push("value");
      const defaultSets = Number(exercise.defaultSets);
      if (!Number.isInteger(defaultSets) || defaultSets < 1 || defaultSets > 20) invalid.push("defaultSets");
      if (physiologyEnabled && !validatePhysiology(physiology)) invalid.push("physiology");

      if (demoVideoError || anatomyImageError) {
        setInvalidFields([
          ...invalid,
          ...(demoVideoError ? ["demoVideo"] : []),
          ...(anatomyImageError ? ["anatomyImage"] : []),
        ]);
        setError(demoVideoError || anatomyImageError);
        return;
      }
      setInvalidFields(invalid);
      if (invalid.length > 0) {
        setError(
          invalid.includes("duplicateName")
            ? t("contentManager.form.errDuplicateName")
            : t("contentManager.form.errCorrectFields"),
        );
        return;
      }

      exerciseMutation.mutate({
        data: {
          name: exercise.name,
          type: exercise.type,
          description: exercise.description,
          category: exercise.category,
          defaultSets: Number(exercise.defaultSets),
          defaultReps: exercise.category === "REPS" ? Number(exercise.value) : null,
          duration: exercise.category === "HOLD" ? Number(exercise.value) : null,
          level: exercise.level,
          guide: exercise.guide,
          // Bản tiếng Việt đi cùng bản tiếng Anh; để trống thì lưu null và member
          // dùng tiếng Việt sẽ thấy bản tiếng Anh.
          nameVi: exercise.nameVi?.trim() || null,
          descriptionVi: exercise.descriptionVi?.trim() || null,
          guideVi: exercise.guideVi?.trim() || null,
          muscleGroup: selectedMuscles.join(" · "),
          physiology: physiologyEnabled ? buildPhysiologyPayload(physiology) : null,
          movementGroup: movementGroup || null,
          equipment: equipment || null,
        },
        video: demoVideo,
        image: anatomyImage,
      });
      return;
    }

    if (!workout.name.trim() || !workout.description.trim()) {
      setError(t("contentManager.form.errWorkoutTitleDesc"));
      return;
    }
    // Tên workout không được trùng tuyệt đối với tên của một bài tập hay workout khác.
    if (isDuplicateExerciseName(workout.name) || isWorkoutNameTaken(workout.name)) {
      setError(t("contentManager.form.errDuplicateName"));
      return;
    }
    if (!["HEALTH", "SKILL", "FLEX"].includes(workout.type)) {
      setError(t("contentManager.form.errWorkoutType"));
      return;
    }
    if (!activeLevels.includes(workout.level)) {
      setError(t("contentManager.form.errWorkoutLevel"));
      return;
    }
    if (workout.items.length === 0) {
      setError(t("contentManager.form.errWorkoutItems"));
      return;
    }
    if (workout.items.some((item) => Object.keys(workoutItemErrors(item)).length > 0)) {
      setError(t("contentManager.form.errWorkoutItemConfig"));
      return;
    }
    workoutMutation.mutate({
      name: workout.name,
      description: workout.description,
      nameVi: workout.nameVi?.trim() || null,
      descriptionVi: workout.descriptionVi?.trim() || null,
      type: workout.type,
      level: workout.level,
      exerciseCodes: workout.items.map((item) => item.exerciseCode),
      items: toWorkoutItemRequests(workout.items),
    });
  };

  const invalid = {
    title: invalidFields.includes("title"),
    duplicateName: invalidFields.includes("duplicateName"),
    type: invalidFields.includes("type"),
    level: invalidFields.includes("level"),
    muscles: invalidFields.includes("muscles"),
    value: invalidFields.includes("value"),
    defaultSets: invalidFields.includes("defaultSets"),
    demoVideo: invalidFields.includes("demoVideo"),
    anatomyImage: invalidFields.includes("anatomyImage"),
    category: invalidFields.includes("category"),
    guide: invalidFields.includes("guide"),
    movementGroup: invalidFields.includes("movementGroup"),
  };

  return (
    <Box sx={{ maxWidth: 1024, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 } }}>
      <ContentPageHeader
        breadcrumb={BREADCRUMB}
        title={t("contentManager.form.pageTitle")}
        description={
          kind === "workout"
            ? t("contentManager.form.descWorkout")
            : t("contentManager.form.descExercise")
        }
      />

      <ToggleButtonGroup
        exclusive
        size="small"
        value={kind}
        onChange={(_, next) => next && changeKind(next)}
        aria-label={t("contentManager.form.contentTypeAria")}
        sx={{
          mt: 2.5,
          p: 0.5,
          bgcolor: CM.surfaceSoft,
          borderRadius: "12px",
          border: `1px solid ${CM.border}`,
          "& .MuiToggleButton-root": {
            borderRadius: "8px !important",
            border: "none !important",
            px: 3,
            py: 0.75,
            fontSize: 13,
            fontWeight: 600,
            color: CM.textMuted,
            "&.Mui-selected": {
              background: CM.buttonGradient,
              color: "#fff",
            },
          },
        }}
      >
        <ToggleButton value="exercise">
          {t("contentManager.form.toggleExercise")}
        </ToggleButton>
        <ToggleButton value="workout">
          {t("contentManager.form.toggleWorkout")}
        </ToggleButton>
      </ToggleButtonGroup>

      <Box component="form" id="create-content-form" onSubmit={submit} sx={{ mt: 2.5, ...enter(100) }}>
        {kind === "exercise" ? (
          <ExerciseFields
            value={exercise}
            onChange={setExercise}
            selectedMuscles={selectedMuscles}
            invalid={invalid}
            onClearField={clearField}
            onToggleMuscle={(muscle) => {
              setSelectedMuscles((current) =>
                current.includes(muscle)
                  ? current.filter((item) => item !== muscle)
                  : [...current, muscle],
              );
              clearField("muscles");
            }}
            demoVideo={demoVideo}
            demoVideoError={demoVideoError}
            onDemoVideoChange={(file) => {
              clearField("demoVideo");
              setDemoVideoError(null);
              setUploadProgress(null);
              if (!file) {
                setDemoVideo(null);
                return;
              }
              const message = validateFile(file, {
                maxSize: MAX_VIDEO_SIZE,
                allowedTypes: ALLOWED_VIDEO_TYPES,
                allowedExtensions: ALLOWED_VIDEO_EXTENSIONS,
                label: "Video",
              });
              setDemoVideo(message ? null : file);
              setDemoVideoError(message);
            }}
            anatomyImage={anatomyImage}
            anatomyImageError={anatomyImageError}
            onAnatomyImageChange={(file) => {
              clearField("anatomyImage");
              setAnatomyImageError(null);
              setUploadProgress(null);
              if (!file) {
                setAnatomyImage(null);
                return;
              }
              const message = validateFile(file, {
                maxSize: MAX_IMAGE_SIZE,
                allowedTypes: ALLOWED_IMAGE_TYPES,
                allowedExtensions: ALLOWED_IMAGE_EXTENSIONS,
                label: "Image",
              });
              setAnatomyImage(message ? null : file);
              setAnatomyImageError(message);
            }}
            showPhysiology
            physiology={physiology}
            onPhysiologyChange={setPhysiology}
            physiologyEnabled={physiologyEnabled}
            onPhysiologyEnabledChange={(next) => {
              setPhysiologyEnabled(next);
              clearField("physiology");
            }}
            movementGroup={movementGroup}
            onMovementGroupChange={setMovementGroup}
            equipment={equipment}
            onEquipmentChange={setEquipment}
            uploadProgress={uploadProgress}
          />
        ) : (
          <WorkoutFields
            value={workout}
            onChange={setWorkout}
            entries={filteredExercises}
            allEntries={allExercises}
            totalExerciseCount={allExercises.length}
            isLoadingExercises={isLoadingExercises}
            exerciseLoadError={exerciseLoadError}
            search={exerciseSearch}
            onSearchChange={setExerciseSearch}
            level={exerciseLevel}
            onLevelChange={setExerciseLevel}
            hasSubmitted={hasSubmitted}
            selectedDay={selectedDay}
            onSelectedDayChange={setSelectedDay}
          />
        )}

        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
        {!isLoadingExercises && kind === "workout" && allExercises.length === 0 && !exerciseLoadError && (
          <Alert severity="info" sx={{ mt: 2 }}>
            {t("contentManager.form.noSystemExercises")}
          </Alert>
        )}
      </Box>

      <Divider sx={{ mt: 3 }} />
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        justifyContent="flex-end"
        sx={{
          position: "sticky",
          bottom: 0,
          py: 1.5,
          bgcolor: "background.default",
          zIndex: 5,
        }}
      >
        <Button
          component={RouterLink}
          to={kind === "exercise" ? CONTENT_PATHS.exercises : CONTENT_PATHS.workouts}
          variant="outlined"
          onClick={(event) => {
            event.preventDefault();
            setConfirmCancel(true);
          }}
        >
          {t("contentManager.form.cancel")}
        </Button>
        <Button
          type="submit"
          form="create-content-form"
          variant="contained"
          disabled={isSaving}
          sx={{ minWidth: { xs: 0, sm: 140 } }}
        >
          {isSaving ? t("contentManager.form.creating") : t("contentManager.form.createAction", { kind: t(kind === "workout" ? "contentManager.form.toggleWorkout" : "contentManager.form.toggleExercise") })}
        </Button>
      </Stack>
      <ConfirmDialog
        open={confirmCancel}
        title={t("contentManager.form.discardTitle", { kind: t(kind === "workout" ? "contentManager.form.toggleWorkout" : "contentManager.form.toggleExercise") })}
        message={t("contentManager.form.discardMessage", { kind: t(kind === "workout" ? "contentManager.form.toggleWorkout" : "contentManager.form.toggleExercise") })}
        confirmLabel={t("contentManager.form.discard")}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => navigate(kind === "exercise" ? CONTENT_PATHS.exercises : CONTENT_PATHS.workouts)}
      />
    </Box>
  );
}
