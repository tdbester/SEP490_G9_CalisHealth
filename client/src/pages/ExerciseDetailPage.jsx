import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/client";
import { getExerciseDetail, getSystemExerciseDetail } from "../api/library";
import { FAVORITE_ITEM_TYPES } from "../api/favorites";
import FavoriteButton from "../components/favorites/FavoriteButton";
import PhysiologyPanel from "../components/exercise/PhysiologyPanel";
import PhysiologyAlerts from "../components/exercise/PhysiologyAlerts";
import MemberDemoAnalysisPanel from "../components/exercise/MemberDemoAnalysisPanel";
import { mockSystemWorkouts } from "./WorkoutSystemListPage";
import { getAnatomyImage } from "../utils/anatomyImages";
import { getLevelBadgeStyle } from "../utils/levelBadge";
import { getLevelLabel } from "../utils/levelLabel";
import { getExerciseMovementGroup } from "../utils/exerciseMedia";
import { startLibraryExercise } from "../utils/libraryWorkout";
import { useSessionResume } from "../components/session/SessionResumeActions";
import UndoRoundedIcon from "@mui/icons-material/UndoRounded";
import { localizeSeed, localizeSeedDeep } from "../utils/seedText";
import { localized, currentLanguage } from "../i18n";
import { getUploadedDemoVideoUrl } from "../utils/exerciseDemoVideo";
import { EQUIPMENT_FALLBACK_LABELS, EQUIPMENT_LABEL_KEYS, normaliseEquipment } from "../utils/equipment";

// Default detailed guide data matching Figma mockup 100%
const EXERCISE_CATALOG = {
  "diamond-push-up": {
    id: 999,
    name: "Diamond push-up",
    level: "Intermediate",
    description:
      "A push-up variation where your hands form a diamond under the chest. It shifts more of the load onto the triceps and inner chest, and is a solid stepping stone toward archer and one-arm push-ups.",
    duration: 84, // 1:24 in seconds
    initialTime: 25, // 0:25 in mockup
    steps: [
      {
        step: 1,
        title: "Set your hands",
        content:
          "Place your hands together under your chest, thumbs and index fingers touching to form a diamond shape.",
      },
      {
        step: 2,
        title: "Align your body",
        content:
          "Extend your legs back and squeeze your glutes. Keep one straight line from head to heels.",
      },
      {
        step: 3,
        title: "Lower with control",
        content:
          "Bend your elbows close to your ribs and lower your chest toward your hands in about two seconds.",
      },
      {
        step: 4,
        title: "Push back up",
        content:
          "Press through your palms until your arms are fully extended, without locking out hard.",
      },
      {
        step: 5,
        title: "Breathe and repeat",
        content:
          "Inhale on the way down, exhale on the way up. Aim for 3 sets of 8 reps.",
      },
    ],
  },
  "wall-handstand-hold": {
    id: 201,
    name: "Wall handstand hold",
    level: "Beginner",
    description:
      "Essential inverted balance drill establishing wrist mobility, shoulder flexion strength, and hollow body alignment against the wall.",
    duration: 90,
    initialTime: 20,
    steps: [
      {
        step: 1,
        title: "Kick-up position",
        content:
          "Place hands 15-20cm away from the wall, fingers spread wide and gripping the floor.",
      },
      {
        step: 2,
        title: "Elevate shoulders",
        content:
          "Kick one leg up followed by the second, resting heels gently against the wall surface.",
      },
      {
        step: 3,
        title: "Push tall",
        content:
          "Actively push through palms, shrugging shoulders up toward ears to open shoulder angles completely.",
      },
      {
        step: 4,
        title: "Hollow posture",
        content:
          "Tuck pelvis and squeeze glutes so your lower back does not arch into the wall.",
      },
      {
        step: 5,
        title: "Breathe and hold",
        content:
          "Maintain steady deep diaphragmatic breathing. Aim for 4 sets of 30 seconds.",
      },
    ],
  },
  "handstand-push-up": {
    id: 202,
    name: "Handstand push-up",
    level: "Advanced",
    description:
      "Elite vertical pressing calisthenic skill lifting 100% of body mass overhead with supreme shoulder and tricep power.",
    duration: 75,
    initialTime: 15,
    steps: [
      {
        step: 1,
        title: "Establish stable handstand",
        content:
          "Kick up into a rigid handstand against the wall with core braced and glutes engaged.",
      },
      {
        step: 2,
        title: "Tripod trajectory",
        content:
          "Lower yourself diagonally forward so your head touches floor slightly in front of your hands.",
      },
      {
        step: 3,
        title: "Elbow path",
        content:
          "Ensure elbows track backward at roughly 45 degrees rather than flaring out laterally.",
      },
      {
        step: 4,
        title: "Press to lockout",
        content:
          "Drive palms hard into the floor, pushing head back through shoulders at peak lockout.",
      },
      {
        step: 5,
        title: "Cadence & reps",
        content:
          "Lower under full control for 2 seconds, press up explosively. Perform 3 sets of 5 reps.",
      },
    ],
  },
  "explosive-pull-up": {
    id: 203,
    name: "Explosive pull-up",
    level: "Intermediate",
    description:
      "Explosive pulling variation building the vertical velocity and power required for muscle-up transitions.",
    duration: 70,
    initialTime: 20,
    steps: [
      {
        step: 1,
        title: "Grip and hollow body",
        content: "Grip pull-up bar slightly wider than shoulder width with active hollow body tension.",
      },
      {
        step: 2,
        title: "Explosive hip drive",
        content: "Initiate pull violently by pulling elbows downward and backward toward hips.",
      },
      {
        step: 3,
        title: "Chest to bar",
        content: "Accelerate through the middle phase aiming to touch sternum to the bar.",
      },
      {
        step: 4,
        title: "Fast return",
        content: "Lower under control back to active hang without disengaging scapulae.",
      },
      {
        step: 5,
        title: "Power sets",
        content: "Keep repetitions low (3–5 reps per set) to prioritize maximal velocity.",
      },
    ],
  },
  "straight-bar-dip": {
    id: 204,
    name: "Straight bar dip",
    level: "Intermediate",
    description:
      "Essential transitional dipping strength exercise developing chest and tricep pressing power directly above the straight bar.",
    duration: 75,
    initialTime: 22,
    steps: [
      {
        step: 1,
        title: "Top support",
        content: "Lock out arms above the straight bar with shoulders depressed and legs angled slightly forward.",
      },
      {
        step: 2,
        title: "Forward lean",
        content: "Lean chest over the bar to balance center of gravity as you descend.",
      },
      {
        step: 3,
        title: "Deep descent",
        content: "Bend elbows backward until your lower chest touches the bar.",
      },
      {
        step: 4,
        title: "Press to lockout",
        content: "Drive palms hard through the bar, pressing back up to full elbow extension.",
      },
      {
        step: 5,
        title: "Sets and cadence",
        content: "Aim for 3 sets of 8 strict repetitions with no leg kicking.",
      },
    ],
  },
  "jumping-jacks": {
    id: 101,
    name: "Jumping jacks",
    level: "Beginner",
    description:
      "Classic rhythmic cardiovascular warm-up drill activating the entire kinetic chain while increasing blood circulation and dynamic shoulder mobility.",
    duration: 60,
    initialTime: 15,
    steps: [
      {
        step: 1,
        title: "Starting posture",
        content: "Stand upright with feet together and arms resting comfortably at your sides.",
      },
      {
        step: 2,
        title: "Explosive jump",
        content: "Bend knees slightly and jump upward, spreading feet outward shoulder-width or wider.",
      },
      {
        step: 3,
        title: "Sweep arms overhead",
        content: "Simultaneously sweep both arms outward and upward until palms almost meet above head.",
      },
      {
        step: 4,
        title: "Soft landing",
        content: "Spring softly on the balls of your feet and return immediately to the start position.",
      },
      {
        step: 5,
        title: "Pacing & rhythm",
        content: "Maintain continuous smooth breathing. Aim for 3 sets of 30-45 seconds.",
      },
    ],
  },
  "push-up": {
    id: 104,
    name: "Push-up",
    level: "Beginner",
    description:
      "The foundational horizontal pushing exercise building upper chest, shoulders, and triceps while establishing rigid core anti-extension stability.",
    duration: 65,
    initialTime: 20,
    steps: [
      {
        step: 1,
        title: "Hand placement",
        content: "Place hands slightly wider than shoulder-width, fingers pointing straight forward.",
      },
      {
        step: 2,
        title: "Core bracing",
        content: "Lock your core, glutes, and quadriceps to form a rigid plank from neck to heels.",
      },
      {
        step: 3,
        title: "Controlled descent",
        content: "Tuck elbows at 45 degrees and lower yourself under control until chest nearly touches floor.",
      },
      {
        step: 4,
        title: "Drive and lock",
        content: "Exhale forcefully and push the floor away to return to full elbow lock.",
      },
      {
        step: 5,
        title: "Target volume",
        content: "Perform 3 sets of 8–12 clean repetitions with zero lower back sagging.",
      },
    ],
  },
  "pull-up": {
    id: 105,
    name: "Pull-up",
    level: "Intermediate",
    description:
      "The cornerstone calisthenics vertical pull activating latissimus dorsi, biceps brachii, rhomboids, and core musculature.",
    duration: 70,
    initialTime: 18,
    steps: [
      {
        step: 1,
        title: "Grip the bar",
        content: "Grasp the pull-up bar with an overhand grip slightly wider than your shoulders.",
      },
      {
        step: 2,
        title: "Active hang",
        content: "Engage shoulders by depressing scapulae down and away from your ears.",
      },
      {
        step: 3,
        title: "Explosive pull",
        content: "Drive elbows down toward your hips and pull your chest upward until chin clears the bar.",
      },
      {
        step: 4,
        title: "Smooth descent",
        content: "Lower your body smoothly under tension over 2-3 seconds back to active dead hang.",
      },
      {
        step: 5,
        title: "Volume goal",
        content: "Execute 3 sets of 5–8 strict reps without swinging or kicking.",
      },
    ],
  },
};

// Helper format seconds -> mm:ss
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

/**
 * Các bước hướng dẫn theo ngôn ngữ hiện tại.
 *
 * <p>Chọn TRỌN MỘT ngôn ngữ cho cả danh sách thay vì ghép từng bước theo chỉ
 * số: khi bản tiếng Việt ngắn hơn bản tiếng Anh, cách ghép cũ cho ra bước 1
 * tiếng Việt và các bước sau tiếng Anh trong cùng khung hướng dẫn.</p>
 *
 * @param {Array<{content: string}>} englishSteps các bước bản tiếng Anh
 * @param {string[]|undefined} guideStepsVi các bước bản tiếng Việt (có thể thiếu)
 */
function localizeSteps(englishSteps, guideStepsVi) {
  const english = Array.isArray(englishSteps) ? englishSteps : [];
  const vietnamese = Array.isArray(guideStepsVi)
    ? guideStepsVi.map((step) => String(step ?? "").trim()).filter(Boolean)
    : [];
  // Chỉ dùng bản Việt khi nó phủ đủ số bước; thiếu bước nào thì hiện trọn bản
  // Anh, không trộn hai ngôn ngữ trong cùng khung hướng dẫn.
  if (currentLanguage() !== "vi" || vietnamese.length < english.length) {
    return english;
  }
  return english.map((stepItem, index) => ({
    ...stepItem,
    content: vietnamese[index],
  }));
}

function normalizeMuscleGroups(...values) {
  const muscles = [];
  const addMuscles = (value) => {
    if (Array.isArray(value)) {
      value.forEach(addMuscles);
      return;
    }
    if (typeof value !== "string" || !value.trim()) return;

    const text = value.trim();
    if (text.startsWith("[") && text.endsWith("]")) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          parsed.forEach(addMuscles);
          return;
        }
      } catch {
        // Fall back to treating malformed JSON as a delimited label.
      }
    }

    text.split(/[,·;|&]/)
      .map((muscle) => muscle.trim())
      .filter(Boolean)
      .forEach((muscle) => muscles.push(muscle));
  };

  values.forEach(addMuscles);
  return [...new Set(muscles)];
}

function inferMuscleGroups(exercise) {
  const name = String(exercise?.name || "").toLowerCase();
  if (/\b(push|dip|press|planche|handstand)\b/.test(name)) {
    return ["Chest", "Triceps", "Shoulders"];
  }
  if (/\b(pull|row|chin|hang|muscle.?up|lever)\b/.test(name)) {
    return ["Back", "Biceps"];
  }
  if (/\b(squat|lunge|pistol|leg|calf)\b/.test(name)) {
    return ["Legs", "Glutes"];
  }
  if (/\b(plank|hollow|sit|flag|knee tuck|abs|core)\b/.test(name)) {
    return ["Core"];
  }
  return ["Full Body"];
}

export default function ExerciseDetailPage() {
  const { t } = useTranslation();
  const { id, exerciseId } = useParams();
  const currentExerciseId = exerciseId || id;
  const navigate = useNavigate();
  const location = useLocation();
  const isMemberExercise =
    location.pathname.startsWith("/library/community/") ||
    location.pathname.startsWith("/library/member/");
  const isSystemExercise = location.pathname.startsWith("/library/exercise/")
    || location.pathname.startsWith("/library/exercises/system/");
  const isMockSystemExercise = isSystemExercise
    && new URLSearchParams(location.search).get("mock") === "true";
  const memberAuthor = location.state?.author || "Linh Tran";
  const memberPostedTime = location.state?.postedTime || "3 days ago";

  // Normalize slug / ID to find matching catalog item
  const slug = (currentExerciseId || "diamond-push-up").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const mockWorkoutExercise = isMockSystemExercise
    ? mockSystemWorkouts.flatMap((workout) => workout.exercises)
        .find((item) => String(item.id) === currentExerciseId)
    : null;
  const routedExercise = location.state?.exercise || mockWorkoutExercise;
  const catalogItem = routedExercise
    ? {
        ...routedExercise,
        id: currentExerciseId,
        name: routedExercise.name || routedExercise.title || "Exercise",
        targetMuscle: routedExercise.targetMuscle || routedExercise.muscleGroup || "",
        duration: Number.parseInt(routedExercise.duration, 10) || 84,
        steps: (routedExercise.instructions || routedExercise.guideSteps || []).map((instruction, index) => ({
          step: index + 1,
          title: t("member.exerciseDetail.stepLabel", { number: index + 1 }),
          content: typeof instruction === "string" ? instruction : instruction.content,
        })),
      }
    :
    EXERCISE_CATALOG[slug] ||
    Object.values(EXERCISE_CATALOG).find(
      (item) => String(item.id) === currentExerciseId || item.name.toLowerCase() === slug.replace(/-/g, " ")
    ) ||
    // Bài mẫu chỉ dùng khi KHÔNG có bài thật nào để tải: nếu có `currentExerciseId`,
    // dùng bài mẫu làm giá trị khởi tạo sẽ khiến màn hình hiện tên/mô tả/hướng dẫn
    // của Diamond push-up cho một bài hoàn toàn khác trước khi API trả về.
    (currentExerciseId
      ? { name: "", steps: [], description: "", targetMuscle: "", duration: 84, initialTime: 0 }
      : EXERCISE_CATALOG["diamond-push-up"]);

  const [exercise, setExercise] = useState(catalogItem);
  const [failedAnatomyImageUrl, setFailedAnatomyImageUrl] = useState("");
  /**
   * Bài đang khoá trong Exercise Tree (server trả `locked`) — member chỉ tập được
   * bài đã mở khoá. Chỉ bài hệ thống mới có cờ này; bài của member tự tạo thì tập
   * được bình thường.
   */
  const isExerciseLocked = Boolean(exercise.locked);
  /** Phạm vi tiến độ của bài này (chỉ trong ngày) — dùng cho nút Tiếp tục. */
  const { canResume } = useSessionResume({ kind: "exercise", id: exercise.code || currentExerciseId });
  // Chuỗi của dữ liệu mẫu được dịch lúc render để đổi ngôn ngữ không cần tải lại trang.
  const localizedExercise = localizeSeedDeep(exercise);
  // Nội dung dài từ DB: chọn bản tiếng Việt lúc render theo ngôn ngữ HIỆN TẠI.
  // (Trước đây việc này diễn ra lúc fetch nên bấm đổi EN/VI không ăn.)
  // Thiếu bản dịch ở bước nào thì giữ bản đã dịch qua seedText ở trên.
  const displayedExercise = {
    ...localizedExercise,
    name:
      // `localizedExercise.name` đã đi qua từ điển seed; dùng nó làm bản gốc để
      // tên ở màn chi tiết khớp với danh sách khi DB chưa có `name_vi`.
      localized(
        localizedExercise.name || exercise.title,
        exercise.titleVi || exercise.nameVi,
      ) || localizedExercise.name,
    description:
      localized(localizedExercise.description, exercise.descriptionVi) ??
      localizedExercise.description,
    steps: localizeSteps(localizedExercise.steps, exercise.guideStepsVi),
  };
  const displayedMemberAuthor = exercise.authorName || memberAuthor;
  const displayedMemberPostedTime = exercise.postedTimeAgo || memberPostedTime;
  const muscleGroups = normalizeMuscleGroups(
    exercise?.muscleGroups,
    exercise?.targetMuscle,
    exercise?.muscleGroup,
    exercise?.muscle_group,
    exercise?.primaryMuscles,
    exercise?.secondaryMuscles,
    exercise?.targetMuscles,
  );
  const displayedMuscleGroups = muscleGroups.length > 0
    ? muscleGroups
    : inferMuscleGroups(exercise);
  // Dụng cụ của bài: lưu dạng MÃ chuẩn (BODYWEIGHT_ONLY / PULL_UP_BAR...) nên phải
  // chuẩn hoá trước khi hiển thị, dữ liệu cũ có thể còn text tự do.
  const equipmentCode = normaliseEquipment(
    exercise?.equipment ?? exercise?.equipmentCode ?? exercise?.requiredEquipment
  );
  const equipmentLabel = (() => {
    const key = EQUIPMENT_LABEL_KEYS[equipmentCode];
    const translated = key ? t(key, { defaultValue: "" }) : "";
    return translated || EQUIPMENT_FALLBACK_LABELS[equipmentCode] || equipmentCode;
  })();
  const uploadedAnatomyImageUrl =
    exercise?.anatomyImageUrl || exercise?.anatomy_image_url || exercise?.muscleImage || "";
  const anatomyImageUrl = uploadedAnatomyImageUrl && failedAnatomyImageUrl !== uploadedAnatomyImageUrl
    ? uploadedAnatomyImageUrl
    : getAnatomyImage(displayedMuscleGroups);
  const demoVideoUrl = getUploadedDemoVideoUrl(exercise?.videoUrl || exercise?.demoVideoUrl || exercise?.video_url);
  /**
   * Video demo dùng cho QUÉT PHÂN TÍCH (member tự kích hoạt chấm điểm theo demo).
   *
   * <p>Khác với video hiển thị trên player, quét không bắt buộc video phải nằm
   * trong media server: bài tạo ở modal Community có thể dán URL bất kỳ (YouTube
   * CDN, Cloudinary...). Chỉ cần trình duyệt đọc được là quét được.</p>
   */
  const scannableDemoVideoUrl =
    demoVideoUrl
    || (typeof exercise?.videoUrl === "string" && exercise.videoUrl.trim() ? exercise.videoUrl.trim() : null)
    || (typeof exercise?.demoVideoUrl === "string" && exercise.demoVideoUrl.trim() ? exercise.demoVideoUrl.trim() : null);
  const isCustomExercise =
    exercise.isSystem === false ||
    String(exercise.isSystem).toLowerCase() === "false" ||
    exercise.authorId != null;
  const hasUploadedDemoVideo = Boolean(demoVideoUrl);

  /**
   * Exercise Tree (cây progression) chỉ thuộc về bài của hệ thống do Content Manager quản lý.
   * Bài do Member cung cấp (community / personal) không có cây progression nên không hiện nút này.
   */
  const canOpenExerciseTree = isSystemExercise && !isMemberExercise && !isCustomExercise;

  /**
   * Hồ sơ sinh lý (V76) CHỈ dành cho bài của hệ thống do Content Manager duyệt.
   * Bài do Member tải lên không có hồ sơ được đối chiếu với nguồn học thuật
   * nên không hiện panel này.
   */
  const canShowPhysiology = isSystemExercise && !isMemberExercise && !isCustomExercise;

  /**
   * Nút "Sửa bài tập" chỉ dành cho Content Manager, và chỉ mở được cho bài của
   * HỆ THỐNG (bài do member tạo thì không sửa ở khu /content được).
   *
   * <p>Role lấy từ `/auth/me` (cache `localStorage.user` có thể thiếu role ở
   * phiên cũ) — màn này nằm trong khu member nên không dùng được guard của
   * Content Manager.</p>
   */
  const [viewerRole, setViewerRole] = useState(null);
  useEffect(() => {
    let cancelled = false;
    api.get("/auth/me")
      .then(({ data }) => {
        if (!cancelled) setViewerRole(data?.role || null);
      })
      .catch(() => {
        if (!cancelled) setViewerRole(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const canEditExercise =
    viewerRole === "CONTENT_MANAGER" && isSystemExercise && !isMemberExercise && !isCustomExercise;

  /**
   * Panel phân tích video demo chỉ dành cho Content Manager.
   *
   * <p>Đây là công cụ kiểm duyệt: CM quét video demo để tạo reference trước khi
   * duyệt bài. Member không có bước này nên không được thấy panel.</p>
   */
  const canAnalyzeDemo = viewerRole === "CONTENT_MANAGER";

  /**
   * Loại favorite của bài đang xem. Dựa trên URL vì API chi tiết không trả về
   * `source` / `isSystem` — chỉ đường dẫn mới phân biệt được bài của hệ thống
   * với bài do Member cung cấp.
   */
  const currentFavoriteType = isMemberExercise
    ? FAVORITE_ITEM_TYPES.MEMBER_EXERCISE
    : FAVORITE_ITEM_TYPES.SYSTEM_EXERCISE;

  // Video player state
  const [videoDuration, setVideoDuration] = useState(null);
  const totalDuration = videoDuration || exercise.duration || 84;
  const [currentTime, setCurrentTime] = useState(exercise.initialTime ?? 25);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const playerRef = useRef(null);
  const videoRef = useRef(null);

  useEffect(() => {
    setExercise(catalogItem);
    setCurrentTime(catalogItem.initialTime ?? 25);
    setVideoDuration(null);
    setIsPlaying(false);
  }, [currentExerciseId, isMockSystemExercise, routedExercise]);

  // Sync document title to match mockup window header: CalisHealth - [Exercise name]
  useEffect(() => {
    document.title = `CalisHealth - ${exercise.name}`;
    return () => {
      document.title = "CalisHealth";
    };
  }, [exercise.name]);

  // Fetch from API if exists, or fall back seamlessly
  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      if (!currentExerciseId) return;
      try {
        const data = isSystemExercise
          ? await getSystemExerciseDetail(currentExerciseId)
          : await getExerciseDetail(currentExerciseId);
        if (data && isMounted) {
          setExercise((prev) => ({
            ...prev,
            ...(isSystemExercise
              ? {
                  ...data,
                  // API chi tiết bài hệ thống trả `name` (không phải `title`).
                  // Giữ bản gốc tiếng Anh + các trường *_vi trong state; việc chọn
                  // ngôn ngữ diễn ra lúc render (xem displayedExercise) để bấm
                  // đổi EN/VI là thấy ngay, không phải tải lại trang/refetch.
                  name: data.name || data.title || "",
                  videoUrl: data.videoUrl || data.demoVideoUrl || prev.videoUrl,
                  targetMuscle: data.targetMuscle || data.muscleGroup || prev.targetMuscle,
                  // Như `description`: không rơi về `prev.steps`, vì đó là bước của bài mẫu.
                  steps: (data.guideSteps || []).map((content, index) => ({
                    step: index + 1,
                    title: typeof content === "string" ? t("member.exerciseDetail.stepLabel", { number: index + 1 }) : content.title,
                    content: typeof content === "string" ? content : content.content,
                  })),
                }
              : {
                  ...data,
                  name: data.title || data.name || "",
                  videoUrl: data.videoUrl || data.demoVideoUrl,
                  steps: (data.guideSteps || []).map((content, index) => ({
                    step: index + 1,
                    title: t("member.exerciseDetail.stepLabel", { number: index + 1 }),
                    content,
                  })),
                }),
            name: data.name || data.title || "",
            level: data.level || prev.level,
            targetMuscle: normalizeMuscleGroups(
              data.targetMuscle,
              data.muscleGroup,
              data.muscle_group,
              data.primaryMuscles,
              data.secondaryMuscles,
              data.targetMuscles,
            ).join(", ") || prev.targetMuscle || prev.muscleGroup,
            // KHÔNG rơi về `prev`: `prev` khởi tạo từ bài mẫu trong EXERCISE_CATALOG,
            // nên fallback sẽ trộn mô tả của bài mẫu (vd Diamond push-up) vào bài thật
            // khi bài thật chưa có mô tả. Bài thật không có thì để trống.
            description: data.description || "",
            descriptionVi: data.descriptionVi || null,
            tips: data.tips || null,
          }));
        }
      } catch (error) {
        console.error("Failed to fetch exercise details:", error);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [currentExerciseId, isMockSystemExercise, isSystemExercise]);

  // Simulated player timer
  useEffect(() => {
    if (demoVideoUrl) return undefined;
    let timer = null;
    if (isPlaying) {
      timer = setInterval(() => {
        setCurrentTime((prev) => {
          if (prev >= totalDuration) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, totalDuration, demoVideoUrl]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play().catch((error) => {
          console.error("Failed to play exercise video:", error);
        });
      } else {
        videoRef.current.pause();
      }
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const toggleMute = () => {
    setIsMuted((prev) => {
      if (videoRef.current) videoRef.current.muted = !prev;
      return !prev;
    });
  };

  const toggleFullscreen = () => {
    if (!playerRef.current) return;
    if (!document.fullscreenElement) {
      playerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleSeek = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    const time = Math.floor(pct * totalDuration);
    if (videoRef.current) videoRef.current.currentTime = time;
    setCurrentTime(time);
  };

  const progressPercent = Math.min(100, Math.max(0, (currentTime / totalDuration) * 100));
  const searchParams = new URLSearchParams(location.search);
  const workoutId = searchParams.get("workoutId");
  const workoutType = searchParams.get("type") || "health";
  const returnToPath = location.state?.returnTo || null;
  const workoutBackPath = returnToPath
    || location.state?.backPath
    || (workoutId
    ? `/library/workouts/system/${workoutId}?type=${workoutType}${isMockSystemExercise ? "&mock=true" : ""}`
    : null);

  // Badge level color tokens — level do Content Manager cấu hình động nên không
  // hard-code một tên level mặc định khi bài chưa gán level.
  const level = exercise.level || exercise.difficultyLevel || "";

  return (
    <div
      className="exercise-detail-page w-full max-w-6xl mx-auto text-white pb-10"
      style={{ fontFamily: "var(--font-app)" }}
    >
      {/* Explicit style reset to prevent any browser default button styles (buttonface/white box) */}
      <style>{`
        .exercise-detail-page button {
          background-color: transparent !important;
          border: none !important;
          box-shadow: none !important;
          outline: none !important;
        }
        .exercise-detail-page button.center-play-btn {
          background-color: #643bf6 !important;
          border-radius: 9999px !important;
          box-shadow: 0 10px 25px -5px rgba(91, 50, 232, 0.5) !important;
        }
        .exercise-detail-page button.center-play-btn:hover {
          background-color: #522cd9 !important;
        }
        .exercise-detail-page button.exercise-tree-btn {
          margin-left: auto !important;
          min-width: 180px !important;
          height: 42px !important;
          justify-content: center !important;
          color: #fff !important;
          background-color: #7c5dfa !important;
          border: 0 !important;
          border-radius: 16px !important;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.18) !important;
          transition: background-color 150ms ease !important;
        }
        .exercise-detail-page button.exercise-tree-btn:hover {
          background-color: #6c47ff !important;
        }
        .exercise-detail-page button.exercise-start-btn {
          min-width: 0 !important;
          height: 42px !important;
          justify-content: center !important;
          color: #fff !important;
          background-color: #22c55e !important;
          border: 0 !important;
          border-radius: 16px !important;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.18) !important;
          transition: background-color 150ms ease !important;
        }
        .exercise-detail-page button.exercise-start-btn:hover {
          background-color: #16a34a !important;
        }
        .exercise-detail-page button.exercise-restart-btn {
          min-width: 0 !important;
          background-color: #eab308 !important;
          color: #1c1917 !important;
          border: 1px solid #ca8a04 !important;
        }
        .exercise-detail-page button.exercise-restart-btn:hover {
          background-color: #ca8a04 !important;
          color: #1c1917 !important;
        }
        /* Mobile: levels được tách xuống dưới tên bài, sao favorite chuyển cạnh level
           (xem markup md:hidden / hidden md:block) để "Start exercise" không đè lên level.
           Nút Bắt đầu tập căn trái, Cây bài tập căn phải trên cùng một hàng. */
        @media (max-width: 767px) {
          .exercise-detail-page .exercise-detail-head .min-w-0 > div:first-child {
            flex-direction: column;
            align-items: flex-start;
            gap: 8px;
          }
        }
        @media (max-width: 640px) {
          .exercise-detail-page .exercise-detail-head {
            flex-direction: column;
            align-items: stretch;
            gap: 12px;
          }
          .exercise-detail-page .exercise-detail-head__actions {
            width: 100%;
            justify-content: flex-start;
            flex: none;
          }
          .exercise-detail-page .exercise-detail-head__buttons {
            width: 100%;
            flex-wrap: nowrap;
            justify-content: flex-start;
            gap: 8px;
          }
          .exercise-detail-page .exercise-detail-head__buttons > button {
            flex: 0 1 auto;
            min-width: 0;
            padding-left: 10px;
            padding-right: 10px;
          }
          .exercise-detail-page .exercise-detail-head__buttons > button.exercise-tree-btn,
          .exercise-detail-page .exercise-detail-head__buttons > button.exercise-edit-btn {
            flex: 0 1 auto;
            margin-left: auto !important;
          }
        }
      `}</style>

      {/* 1. TOPBAR & NÚT QUAY LẠI */}
      <div className="mb-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          {/* Nút quay lại: < Back to list (dạng text link tối giản, không nền, không viền) */}
          <button
            type="button"
            onClick={() => navigate(workoutBackPath || -1)}
            className="bg-transparent border-0 p-0 text-xs text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer group outline-none"
            aria-label={t("member.exerciseDetail.backToExerciseList")}
          >
            <svg
              className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z"
                clipRule="evenodd"
              />
            </svg>
            <span>{workoutBackPath && !returnToPath ? t("member.exerciseDetail.backToWorkout") : t("member.exerciseDetail.backToList")}</span>
          </button>
        </div>

        {/* Hàng tiêu đề bài tập & Badge level: PC giữ tên + level cùng dòng;
            mobile tách level xuống dưới và đưa sao favorite cạnh level. */}
        <div className="exercise-detail-head flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3.5 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                {displayedExercise.name}
              </h1>
              <span
                className={`px-4 py-1.5 text-xs font-semibold rounded-full border capitalize ${
                  level ? getLevelBadgeStyle(level) : "bg-slate-500/10 border-slate-500/30 text-slate-400"
                }`}
              >
                {level ? getLevelLabel(level) : "—"}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2.5 flex-wrap md:hidden">
              <FavoriteButton
                itemType={currentFavoriteType}
                itemId={exercise.id || exercise.code}
                label={exercise.name}
                size="lg"
              />
            </div>
            {isMemberExercise && (
              <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#643bf6] text-[9px] font-semibold text-white">
                  {displayedMemberAuthor
                    .split(/\s+/)
                    .map((namePart) => namePart[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <span>
                  {t("member.exerciseDetail.sharedBy")} <strong className="font-semibold text-slate-200">{displayedMemberAuthor}</strong>
                  {" · "}{displayedMemberPostedTime}
                </span>
              </p>
            )}
          </div>
          <div className="exercise-detail-head__actions flex min-w-0 flex-1 flex-wrap items-center justify-end gap-3 max-sm:w-full">
            {/* PC: sao favorite nằm trong khối nút hành động như trước. Mobile: ẩn ở đây,
                sao được hiển thị cạnh level ở phía trên (tránh đè nút Bắt đầu tập). */}
            <div className="hidden md:block">
              <FavoriteButton
                itemType={currentFavoriteType}
                itemId={exercise.id || exercise.code}
                label={exercise.name}
                size="lg"
              />
            </div>
            {exercise.code && (
              <div className="exercise-detail-head__buttons flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => startLibraryExercise(navigate, exercise)}
                  disabled={isExerciseLocked}
                  aria-disabled={isExerciseLocked}
                  className={`exercise-start-btn flex items-center gap-2 rounded-2xl px-5 py-2 text-sm font-semibold text-white shadow-md transition-all ${
                    isExerciseLocked
                      ? "cursor-not-allowed bg-slate-600 opacity-70"
                      : "bg-[#22c55e] hover:bg-[#16a34a]"
                  }`}
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  {isExerciseLocked
                    ? t("member.catalog.exerciseLockedBadge")
                    : canResume
                      ? t("member.plan.resumeWorkout")
                      : t("member.catalog.startExercise")}
                </button>
                {/* Đã có tiến độ trong ngày -> cho phép chọn tập lại từ đầu. */}
                {canResume && !isExerciseLocked && (
                  <button
                    type="button"
                    onClick={() => startLibraryExercise(navigate, exercise, { restart: true })}
                    className="exercise-restart-btn flex items-center gap-2 rounded-2xl border border-yellow-600 bg-[#eab308] px-5 py-2 text-sm font-semibold text-[#1c1917] shadow-md transition-all hover:bg-[#ca8a04]"
                  >
                    <UndoRoundedIcon sx={{ fontSize: 18 }} />
                    {t("member.session.restartWorkout")}
                  </button>
                )}
              </div>
            )}
            {/* Bài đang khoá trong Exercise Tree -> member phải mở khoá trước khi tập. */}
            {isExerciseLocked && (
              <div
                role="alert"
                className="rounded-xl border border-amber-800/70 bg-amber-950/30 px-4 py-3 text-xs text-amber-200"
              >
                {t("member.catalog.exerciseLocked")}
              </div>
            )}
            {canOpenExerciseTree && (
              <button
                type="button"
                onClick={() => {
                  const movementGroup = getExerciseMovementGroup(exercise);
                  const params = new URLSearchParams({
                    highlight: String(exercise.code || exercise.id || ""),
                    exercise: exercise.name || "",
                    exerciseId: String(exercise.id || ""),
                    exerciseName: exercise.name || "",
                  });
                  if (movementGroup) {
                    params.set("group", movementGroup);
                  }
                  navigate(
                    { pathname: "/library/skills/tree", search: params.toString() },
                    {
                      state: {
                        selectedExercise: exercise,
                      },
                    },
                  );
                }}
                className="exercise-tree-btn shrink-0 flex items-center gap-2 rounded-2xl bg-[#7c5dfa] px-5 py-2 text-sm font-semibold text-white shadow-md transition-all hover:bg-[#6c47ff]"
              >
                {t("member.exerciseTree.shortTitle")}
              </button>
            )}
            {/* Content Manager sửa bài ở khu /content — màn này chỉ là lối vào. */}
            {canEditExercise && exercise.code && (
              <button
                type="button"
                onClick={() => navigate(`/content/exercises/${encodeURIComponent(exercise.code)}?edit=1`)}
                className="exercise-edit-btn shrink-0 flex items-center gap-2 rounded-2xl border border-[#7c5dfa] bg-transparent px-5 py-2 text-sm font-semibold text-[#c4b5fd] transition-all hover:bg-[#24194f] hover:text-white"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
                </svg>
                {t("member.exerciseDetail.editExercise")}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. BỐ CỤC CHÍNH 2 CỘT (CỘT TRÁI ~62% / CỘT PHẢI ~38%) */}
      <div className="flex flex-col lg:flex-row items-start gap-6 mt-6 w-full">
        {/* CỘT BÊN TRÁI: VIDEO DEMO & DESCRIPTION */}
        <div className="w-full lg:w-[62%] flex-shrink-0 min-w-0">
          {/* KHỐI 1 - VIDEO DEMO */}
          <section className="rounded-2xl border border-[#231b46] bg-[#120d29] p-5 shadow-xl">
            <h2 className="text-sm font-semibold text-white mb-3">{t("member.exerciseDetail.videoDemo")}</h2>

            {/* Khung Video Player 16:9 */}
            <div
              ref={playerRef}
              className="aspect-video w-full rounded-xl overflow-hidden relative border border-[#1e173e] select-none flex flex-col justify-between group"
              style={{
                background: "radial-gradient(circle at center, #1e1548 0%, #0d0924 70%, #080518 100%)",
              }}
            >
              {demoVideoUrl ? (
                <video
                  ref={videoRef}
                  src={demoVideoUrl}
                  className="absolute inset-0 h-full w-full object-contain"
                  muted={isMuted}
                  onLoadedMetadata={(event) => {
                    setVideoDuration(event.currentTarget.duration);
                    setCurrentTime(0);
                  }}
                  onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                />
              ) : (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <p className="text-sm font-semibold text-slate-200">
                    {t("member.exerciseDetail.noDemoVideo")}
                  </p>
                </div>
              )}
              {/* Overlay decor pattern */}
              <div className="absolute inset-0 bg-gradient-to-tr from-[#1b1244]/40 to-transparent pointer-events-none" />

              {/* Top spacer */}
              <div className="w-full h-8 z-10" />

              {/* Nút Play tròn to chính giữa: h-16 w-16 bg-[#643bf6] */}
              {demoVideoUrl && (
              <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                <button
                  type="button"
                  onClick={togglePlay}
                  className={`center-play-btn h-16 w-16 rounded-full bg-[#643bf6] hover:bg-[#522cd9] text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105 border-0 outline-none pointer-events-auto cursor-pointer ${
                    isPlaying ? "opacity-0 group-hover:opacity-80" : "opacity-100"
                  }`}
                  aria-label={isPlaying ? t("member.exerciseDetail.pauseVideo") : t("member.exerciseDetail.playVideo")}
                >
                  {isPlaying ? (
                    <svg className="w-7 h-7 fill-white" viewBox="0 0 24 24">
                      <rect x="6" y="5" width="4" height="14" rx="1" />
                      <rect x="14" y="5" width="4" height="14" rx="1" />
                    </svg>
                  ) : (
                    <svg className="w-7 h-7 fill-white ml-0.5" viewBox="0 0 24 24">
                      <path d="M8 5.14v13.72a1 1 0 0 0 1.54.84l11-6.86a1 1 0 0 0 0-1.68l-11-6.86A1 1 0 0 0 8 5.14z" />
                    </svg>
                  )}
                </button>
              </div>
              )}

              {/* Thanh điều khiển video ở đáy: Các nút trong suốt không viền */}
              {demoVideoUrl && (
              <div className="w-full px-4 py-2.5 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex items-center gap-3 z-10">
                {/* Nút Play/Pause nhỏ */}
                <button
                  type="button"
                  onClick={togglePlay}
                  className="bg-transparent border-0 text-slate-300 hover:text-white p-1 flex items-center justify-center cursor-pointer outline-none shadow-none flex-shrink-0"
                  aria-label={isPlaying ? t("member.exerciseDetail.pause") : t("member.exerciseDetail.play")}
                >
                  {isPlaying ? (
                    <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24">
                      <rect x="6" y="5" width="4" height="14" rx="1" />
                      <rect x="14" y="5" width="4" height="14" rx="1" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 fill-white ml-0.5" viewBox="0 0 24 24">
                      <path d="M8 5.14v13.72a1 1 0 0 0 1.54.84l11-6.86a1 1 0 0 0 0-1.68l-11-6.86A1 1 0 0 0 8 5.14z" />
                    </svg>
                  )}
                </button>

                {/* Thanh tiến trình màu tím sáng có nút kéo trắng */}
                <div
                  className="flex-1 h-1 bg-[#281f50] rounded-full relative cursor-pointer group/slider flex items-center"
                  onClick={handleSeek}
                  role="progressbar"
                  aria-valuenow={currentTime}
                  aria-valuemin="0"
                  aria-valuemax={totalDuration}
                >
                  <div
                    className="h-full bg-[#5b32e8] rounded-full relative transition-all"
                    style={{ width: `${progressPercent}%` }}
                  />
                  <div
                    className="absolute top-1/2 w-3 h-3 bg-white rounded-full shadow-md pointer-events-none"
                    style={{
                      left: `${progressPercent}%`,
                      transform: "translate(-50%, -50%)",
                    }}
                  />
                </div>

                {/* Thời gian hiển thị dạng "0:25 / 1:24" */}
                <div className="text-xs text-slate-400 flex-shrink-0 select-none" style={{ fontFamily: "var(--font-app)" }}>
                  {formatTime(currentTime)} / {formatTime(totalDuration)}
                </div>

                {/* Nút âm lượng */}
                <button
                  type="button"
                  onClick={toggleMute}
                  className="bg-transparent border-0 text-slate-300 hover:text-white p-1 flex items-center justify-center cursor-pointer outline-none shadow-none flex-shrink-0"
                  aria-label={isMuted ? t("member.exerciseDetail.unmute") : t("member.exerciseDetail.mute")}
                >
                  {isMuted ? (
                    <svg
                      className="w-4 h-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      <line x1="23" y1="9" x2="17" y2="15" />
                      <line x1="17" y1="9" x2="23" y2="15" />
                    </svg>
                  ) : (
                    <svg
                      className="w-4 h-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    </svg>
                  )}
                </button>

                {/* Nút toàn màn hình (fullscreen) */}
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="bg-transparent border-0 text-slate-300 hover:text-white p-1 flex items-center justify-center cursor-pointer outline-none shadow-none flex-shrink-0"
                  aria-label={t("member.exerciseDetail.toggleFullscreen")}
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="15 3 21 3 21 9" />
                    <polyline points="9 21 3 21 3 15" />
                    <line x1="21" y1="3" x2="14" y2="10" />
                    <line x1="3" y1="21" x2="10" y2="14" />
                  </svg>
                </button>
              </div>
              )}
            </div>
            {(isMemberExercise || isCustomExercise) && !hasUploadedDemoVideo && (
              <p className="mt-2 text-xs text-slate-400">
                {t("member.exerciseDetail.customSampleNote")}
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-[#382b68] bg-[#171133] p-5 mt-4 shadow-xl">
            <h2 className="text-sm font-bold text-[#c4b5fd] mb-4">{t("member.exerciseDetail.muscleAnatomy")}</h2>
            <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-xl border border-[#2d2254] bg-[#100b26] p-3">
              <img
                src={anatomyImageUrl}
                alt={t("member.exerciseDetail.anatomyAlt", { name: exercise?.name || "" })}
                onError={() => {
                  if (uploadedAnatomyImageUrl && failedAnatomyImageUrl !== uploadedAnatomyImageUrl) {
                    setFailedAnatomyImageUrl(uploadedAnatomyImageUrl);
                  }
                }}
                className="max-h-64 w-full rounded-xl object-contain"
              />
            </div>
            <div className="mt-4">
              <h3 className="text-xs font-bold text-white mb-2">{t("member.exerciseDetail.muscleGroup")}</h3>
              <div className="flex flex-wrap gap-2">
                {displayedMuscleGroups.map((muscle) => (
                  <span
                    key={muscle}
                    className="rounded-full border border-violet-700/70 bg-violet-950/50 px-3 py-1 text-xs font-medium text-violet-200"
                  >
                    {localizeSeed(muscle)}
                  </span>
                ))}
              </div>
            </div>
            {/* Dụng cụ: API chi tiết đã trả `equipment` nhưng màn này trước đây không hiển thị. */}
            <div className="mt-4">
              <h3 className="text-xs font-bold text-white mb-2">{t("common.equipment.label")}</h3>
              <span className="rounded-full border border-violet-700/70 bg-violet-950/50 px-3 py-1 text-xs font-medium text-violet-200">
                {equipmentLabel}
              </span>
            </div>
          </section>

          {/* KHỐI 3 - DESCRIPTION */}
          <section className="rounded-2xl border border-[#231b46] bg-[#120d29] p-5 mt-4 shadow-xl">
            <h2 className="text-sm font-semibold text-white mb-2">{t("member.exerciseDetail.description")}</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {displayedExercise.description || t("member.preview.noDescriptionYet")}
            </p>
          </section>

          {/* KHỐI 4 - SINH LÝ VẬN ĐỘNG (V76): chỉ bài SYSTEM của hệ thống mới có hồ sơ */}
          {canShowPhysiology && (
            <PhysiologyPanel physiology={exercise.physiology || localizedExercise.physiology} />
          )}

          {/* KHỐI 5 - CẢNH BÁO SINH LÝ (V76): luật cảnh báo khớp bài tập */}
          {canShowPhysiology && (
            <PhysiologyAlerts exerciseCode={exercise?.code} />
          )}
        </div>

        {/* CỘT BÊN PHẢI: GUIDE - HƯỚNG DẪN CÁC BƯỚC */}
        <div className="w-full lg:flex-1 min-w-0">
          <section className="rounded-2xl border border-[#231b46] bg-[#120d29] p-5 shadow-xl">
            <h2 className="text-sm font-semibold text-white mb-4">{t("member.exerciseDetail.guide")}</h2>

            {/* Stepper dạng Timeline dọc (5 bước) */}
            <div className="flex flex-col">
              {(displayedExercise.steps || []).map((stepItem, idx) => {
                const isLast = idx === (displayedExercise.steps || []).length - 1;
                return (
                  <div
                    key={stepItem.step || idx}
                    className={`relative flex items-start gap-3.5 ${!isLast ? "pb-5" : ""}`}
                  >
                    {!isLast && (
                      <div className="absolute left-[13px] top-7 bottom-0 w-px bg-[#2a2055]" />
                    )}
                    <div className="relative z-10 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-[#5b32e8] bg-[#201748] text-xs font-bold text-[#a855f7] shadow-sm">
                      {stepItem.step}
                    </div>

                    <div className="min-w-0 flex-1 -mt-2.5">
                      <h3 className="text-sm font-semibold text-white tracking-tight">
                        {stepItem.title}
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed mt-1">
                        {stepItem.content}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          {localizedExercise.tips && (
            <section className="mt-4 rounded-2xl border border-amber-900/60 bg-amber-950/20 p-5">
              <h2 className="text-sm font-semibold text-amber-200">{t("member.exerciseDetail.tipsSafety")}</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">{localizedExercise.tips}</p>
            </section>
          )}

          {/* Bài do member tự tạo: video demo là của chính member -> member tự
              phân tích để bài này được chấm điểm (đếm rep + % clean) y hệt
              bài của hệ thống. Không có bước này thì bài của member không có
              `hasReference` -> không đếm rep được. */}
          {isMemberExercise && exercise?.code && canAnalyzeDemo && (
            <div className="mt-4">
              <MemberDemoAnalysisPanel
                exerciseCode={exercise.code}
                videoUrl={scannableDemoVideoUrl}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
