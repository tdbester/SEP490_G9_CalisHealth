import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import usePoseDetection, { POSE_CONNECTIONS, POSE_LANDMARKS } from "../hooks/usePoseDetection";
import useCameraStream from "../hooks/useCameraStream";
import useRepsTracker from "../hooks/useRepsTracker";
import useHoldTracker from "../hooks/useHoldTracker";
import useSmoothedAngle from "../hooks/useSmoothedAngle";
import trackingApi from "../api/tracking";
import api from "../api/client";
import SessionTopbar from "../components/session/SessionTopbar";
import VoiceToggleButton from "../components/session/VoiceToggleButton";
import VideoDemoModal from "../components/exercise/VideoDemoModal";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { addWorkoutResult, readWorkoutOrigin, readWorkoutSessionScope } from "../utils/workoutResults";
import { clearSessionProgress, readSessionProgress, writeSessionProgress } from "../utils/sessionProgress";
import { normalizeSets, normalizeSetsForProgress, resolveSessionSetState } from "../utils/setResults";
import { buildExerciseDetailState } from "../utils/retrySession";
import useGuide from "../guide/useGuide";
import { tourSteps } from "../guide/guideRegistry";
import { createDemoScoringSession } from "../utils/demoScoringSession";
import { useVoiceMuted } from "../utils/voiceCoach";
import { currentSpeechLang, speakText, stopSpeaking } from "../utils/voiceSpeech";
import { contentText } from "../utils/exerciseLabels";
import { mediaUrl } from "../api/contentManager";
import { toast } from "react-toastify";
import "./PoseTrackingPage.css";

const DEFAULT_REPS = 12;
const DEFAULT_SETS = 3;
/** Thời lượng giữ mặc định cho bài HOLD (plank) khi bài không khai báo. */
const DEFAULT_HOLD_SECONDS = 30;
/**
 * Chờ (ms) trước khi tự chuyển sang màn nghỉ khi set đã đạt mục tiêu.
 *
 * Khoảng trễ ngắn để member kịp thấy bộ đếm dừng ở đúng mốc trước khi
 * màn hình chuyển sang màn đếm ngược nghỉ.
 */
const AUTO_REST_DELAY_MS = 1200;
/**
 * Màn tracking đọc lại cùng 1 câu nhắc tối đa 1 lần / 8 giây.
 *
 * Trước đây phản hồi A -> B -> A (vd "Hạ gót" -> "Tốt" -> "Hạ gót") được đọc
 * lại ngay sau 2.5s nên member nghe lặp liên tục. Cooldown 8s được áp ngay ở
 * màn tracking, trên cả cooldown chung của `voiceSpeech.js`.
 */
const VOICE_REMINDER_INTERVAL_MS = 8000;

/** Bảng màu lấy từ Figma (frame 549:683). */
const COLORS = {
  bg: "#0d0b1a",
  panel: "#111024",
  panelBorder: "#241d45",
  accent: "#c084fc",
  accentSoft: "#a855f7",
  mint: "#34d399",
  rose: "#fb7185",
  amber: "#fbbf24",
  text: "#ffffff",
  muted: "#b4aedb",
  dim: "#8b85b8",
};

function formatClock(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Tách nhóm cơ từ dữ liệu bài tập (nhiều shape khác nhau giữa các nguồn dữ liệu).
 *
 * @param {object} exercise
 * @returns {string[]}
 */
function readMuscleGroups(exercise) {
  const raw = exercise?.muscleGroup
    ?? exercise?.targetMuscle
    ?? exercise?.muscleGroups
    ?? exercise?.targetMuscles
    ?? "";
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  return String(raw || "")
    .split(/[,·;|&]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Key lưu cấu hình phiên để sống sót khi F5 (location.state mất khi reload). */
const SESSION_CONFIG_KEY = "calishealth.tracking.session";
/** Key lưu các set đã hoàn thành khi quay lại từ màn nghỉ ngơi. */
const COMPLETED_SETS_KEY = "calishealth.tracking.completedSets";
/** Key lưu số liệu set vừa xong để màn nghỉ hiển thị "Last set summary". */
const LAST_SET_KEY = "calishealth.tracking.lastSet";
/** Key lưu các lỗi form đã phát hiện — sống sót qua màn nghỉ để màn kết quả có đủ. */
const FORM_ISSUES_KEY = "calishealth.tracking.formIssues";
/**
 * Key lưu snapshot lỗi form THEO TỪNG SET.
 *
 * Tracker giữ lỗi trong `useRef` -> khi member sang màn nghỉ, màn tracking bị
 * unmount -> quay lại là instance mới, `ref` rỗng -> lỗi của các set trước
 * mất. Snapshot này giữ lại lỗi kèm số liệu đo để nạp lại khi quay từ màn
 * nghỉ, nhờ đó màn "Sửa tư thế" thấy đúng lỗi đã phát hiện.
 */
const ISSUE_SNAPSHOT_KEY = "calishealth.tracking.issueSnapshot";

/** Đọc danh sách lỗi form đã lưu trong phiên. */
function readFormIssues() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(FORM_ISSUES_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

/**
 * Đọc snapshot lỗi form theo từng set đã lưu trong phiên.
 *
 * @returns {Object<string, {issues: string[], stats: object[]}>}
 */
function readIssueSnapshot() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(ISSUE_SNAPSHOT_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

/**
 * Lưu snapshot lỗi form theo từng set vào phiên.
 *
 * @param {Object<string, {issues: string[], stats: object[]}>} snapshot
 */
function writeIssueSnapshot(snapshot) {
  try {
    sessionStorage.setItem(ISSUE_SNAPSHOT_KEY, JSON.stringify(snapshot ?? {}));
  } catch {
    // Bộ nhớ đầy / private mode -> bỏ qua, vẫn chạy được.
  }
}

/**
 * Đọc cấu hình bài tập được truyền từ màn Exercise detail.
 *
 * `location.state` mất khi người dùng F5 -> fallback sang sessionStorage để
 * màn tracking vẫn biết exerciseCode (cần cho bước submit kết quả).
 */
function useSessionConfig() {
  const { state } = useLocation();

  const [saved] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_CONFIG_KEY) || "null");
    } catch {
      return null;
    }
  });

  const config = {
    exerciseCode: state?.exerciseCode || saved?.exerciseCode || "",
    // Tên hiển thị: ưu tiên bản tiếng Việt khi ngôn ngữ đang là tiếng Việt.
    exerciseName: contentText(
      state?.exerciseName || saved?.exerciseName || "Squat",
      state?.exerciseNameVi || saved?.exerciseNameVi,
    ),
    // Thông tin bài tập đầy đủ (nhóm cơ, ảnh giải phẫu) — dùng để vẽ ảnh
    // anatomy ở màn tracking.
    exercise: state?.exercise || saved?.exercise || null,
    reps: state?.reps || saved?.reps || DEFAULT_REPS,
    sets: state?.sets || saved?.sets || DEFAULT_SETS,
    index: state?.index || saved?.index || 1,
    total: state?.total || saved?.total || 1,
    restSeconds: state?.restSeconds ?? saved?.restSeconds ?? 60,
    // HOLD = bài tính theo thời gian giữ (plank), REPS = bài tính theo số lần.
    category: state?.category || saved?.category || "REPS",
    durationSeconds: state?.durationSeconds ?? saved?.durationSeconds ?? DEFAULT_HOLD_SECONDS,
    // Mã dụng cụ của bài đang tập — hiển thị chú thích dụng cụ trên màn tập.
    equipment: state?.equipment || saved?.equipment || state?.exercise?.equipment || null,
    // Mã dụng cụ bắt buộc của bài GỐC (khi bài đã bị thay theo thiết bị).
    requiredEquipment:
      state?.requiredEquipment || saved?.requiredEquipment || null,
    // Các bài còn lại trong buổi tập — dùng cho nút "Finish" sang bài tiếp theo.
    nextExercises: state?.nextExercises || saved?.nextExercises || [],
  };

  // Lưu lại mỗi khi có config mới (đi qua màn Exercise detail).
  useEffect(() => {
    if (!state?.exerciseCode) return;
    try {
      sessionStorage.setItem(SESSION_CONFIG_KEY, JSON.stringify(state));
    } catch {
      // Bộ nhớ đầy / private mode -> bỏ qua, vẫn chạy được.
    }
  }, [state]);

  return config;
}

/**
 * Đọc 1 frame landmark và vẽ skeleton lên canvas.
 * Canvas đặt đúng tỉ lệ với video nên không bị méo.
 */
function drawPose(canvas, landmarks, width, height) {
  if (!canvas || !width || !height) return;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);

  if (!landmarks || landmarks.length < 29) return;

  // Đường nối xương.
  ctx.lineWidth = 4;
  ctx.strokeStyle = COLORS.accent;
  ctx.lineCap = "round";
  POSE_CONNECTIONS.forEach(([a, b]) => {
    const p1 = landmarks[a];
    const p2 = landmarks[b];
    if (!p1 || !p2) return;
    ctx.beginPath();
    ctx.moveTo(p1.x * width, p1.y * height);
    ctx.lineTo(p2.x * width, p2.y * height);
    ctx.stroke();
  });

  // Điểm khớp: xanh lá = chân, hồng = đầu/vai.
  landmarks.forEach((point, index) => {
    const isLowerBody = index >= POSE_CONNECTIONS.length; // giữ đơn giản, tô đều
    ctx.beginPath();
    ctx.arc(point.x * width, point.y * height, isLowerBody ? 4 : 5, 0, Math.PI * 2);
    ctx.fillStyle = index <= 10 ? COLORS.rose : COLORS.mint;
    ctx.fill();
  });
}

export default function PoseTrackingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const { tourId } = useGuide();
  /**
   * Đang chạy hướng dẫn cho màn này?
   *
   * <p>Trong lúc tour bật, overlay hướng dẫn che màn hình nên member không thể
   * tập đúng tư thế. Nếu để đồng hồ chạy tiếp, thời lượng bài và số rep bị tính
   * cả khoảng thời gian đọc hướng dẫn -> số liệu sai. Vì vậy mọi thứ "đếm"
   * (countdown chuẩn bị, thời lượng, nghỉ tự động, detection) đều dừng lại.</p>
   */
  const isTourActive = Boolean(
    tourId && tourSteps(tourId).some((step) => step.route === location.pathname),
  );
  const config = useSessionConfig();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const landmarksRef = useRef([]);
  /**
   * Khóa xử lý điều hướng vào màn tập theo `location.key`.
   *
   * Trước đây có 2 cờ rời (`restReturnRef` + `resumeRestoreRef`) cộng với
   * deps đổi mỗi render khiến khôi phục set / submit có thể chạy lại sau khi
   * quay từ màn nghỉ. Nay mọi đường vào (fromRest / resume) đi qua đúng MỘT
   * effect và chỉ xử lý một lần cho mỗi lần điều hướng.
   */
  const entryHandledRef = useRef("");
  /** Chặn submit + navigate trùng khi bấm Finish/Continue liên tục hoặc effect chạy lại. */
  const finishInFlightRef = useRef(false);
  const navigationLockRef = useRef(false);
  // Thời gian nghỉ thực tế tích lũy qua các màn nghỉ của bài này (giây):
  // màn nghỉ gửi `restSecondsActual` mỗi lần quay lại tracking.
  const accumulatedRestRef = useRef(0);

  const shouldSkipPreparation = Boolean(
    location.state?.finishWorkout || location.state?.endWorkout,
  );
  const [cameraFacing, setCameraFacing] = useState(
    location.state?.cameraFacing || "user",
  );
  const [cameraDeviceId, setCameraDeviceId] = useState(
    location.state?.cameraDeviceId || null,
  );
  const {
    stream,
    status: cameraStatus,
    errorKind: cameraErrorKind,
    devices: cameraDevices,
    activeFacing,
    activeDeviceId,
    retry: retryCamera,
  } = useCameraStream({
    facingMode: cameraFacing,
    deviceId: cameraDeviceId,
    enabled: !shouldSkipPreparation,
  });
  const cameraState = shouldSkipPreparation ? "skipped" : cameraStatus;
  const mirrored = !shouldSkipPreparation && activeFacing === "user";
  const switchCamera = () => {
    setCameraDeviceId(null);
    // Nếu đang dùng thiết bị cụ thể (webcam rời / camera đã chọn), ưu tiên
    // thử camera còn lại theo facingMode trước; nếu đã theo facingMode thì đảo.
    const nextFacing = (activeFacing || cameraFacing) === "environment" ? "user" : "environment";
    setCameraFacing(nextFacing);
  };
  const [videoReady, setVideoReady] = useState(false);
  const detectionTimestampRef = useRef(null);
  const [running, setRunning] = useState(true);
  const [prepRemaining, setPrepRemaining] = useState(() => (
    shouldSkipPreparation ? 0 : 10
  ));
  const [isDocumentVisible, setIsDocumentVisible] = useState(
    () => typeof document === "undefined" || !document.hidden,
  );
  const [elapsed, setElapsed] = useState(0);
  // Trạng thái tắt giọng được nhớ trong sessionStorage nên khi chuyển sang màn
  // nghỉ / bài tiếp theo / màn kết quả thì giọng vẫn tắt cho tới khi member
  // bấm nút bật lại.
  const [voiceMuted] = useVoiceMuted();
  const speakEnabled = !voiceMuted;
  const [landmarkCount, setLandmarkCount] = useState(0);
  /** Mốc thời gian lần cuối đẩy số landmark lên UI (throttle ~5 Hz). */
  const landmarkEmitRef = useRef(0);
  const jointTipRef = useRef(null);
  /**
   * Thông tin bài tập đầy đủ (nhóm cơ, ảnh giải phẫu). Ưu tiên dữ liệu đi kèm
   * route state; nếu không có (bài tiếp theo trong workout) thì gọi API lấy.
   */
  const [exerciseDetail, setExerciseDetail] = useState(config.exercise || null);

  /**
   * Mở popup xem lại video demo ngay trong màn tập.
   *
   * <p>Member không cần quay lại màn chi tiết bài tập để xem lại kỹ thuật —
   * bấm nút trên camera là xem được ngay, phiên tập vẫn giữ nguyên.
   */
  const [showDemoModal, setShowDemoModal] = useState(false);
  /** Popup xác nhận "kết thúc bài" (nút Stop). */
  const [stopOpen, setStopOpen] = useState(false);

  /** Bài HOLD (plank) đếm theo thời gian giữ + set, không tính rep. */
  const isHold = config.category === "HOLD";
  const targetHoldSeconds = config.durationSeconds || DEFAULT_HOLD_SECONDS;

  /**
   * Link video demo của bài đang tập (đã resolve về URL tuyệt đối).
   *
   * <p>`normalizeExercisePayload` đưa video qua `videoUrl`, còn API công khai
   * trả `demoVideoUrl` -> nhận cả hai để nút "Xem video demo" luôn có nguồn.
   */
  const demoVideoSrc = useMemo(() => {
    const raw = exerciseDetail?.demoVideoUrl || exerciseDetail?.videoUrl || "";
    return raw ? mediaUrl(raw) || raw : "";
  }, [exerciseDetail]);

  /**
   * Quỹ đạo tham chiếu của video demo (giai đoạn demo-based scoring).
   *
   * Chỉ được dùng khi Content Manager đã bấm "Áp dụng" (`hasReference = true`).
   * Nếu không, `demoReference` = null -> KHÔNG đếm rep được (bài chưa có demo).
   */
  const [demoReference, setDemoReference] = useState(null);

  useEffect(() => {
    if (!config.exerciseCode) return undefined;
    let cancelled = false;
    api
      .get("/member/demo-reference", { params: { exerciseCode: config.exerciseCode } })
      .then(({ data }) => {
        if (cancelled) return;
        if (data?.hasReference) setDemoReference(data);
        else setDemoReference(null);
      })
      .catch(() => {
        // Không có demo hoặc lỗi mạng -> không đếm rep được.
        setDemoReference(null);
      });
    return () => {
      cancelled = true;
    };
  }, [config.exerciseCode]);

  /**
   * Phiên chấm điểm theo demo cho bài đang tập.
   *
   * Dùng chung cho cả 2 loại bài (REPS / HOLD) vì dữ liệu quỹ đạo và cách gộp
   * điểm như nhau.
   *
   * Không truyền `rules`: hệ thống đã bỏ `form_rules`, mọi khớp có mặt trong
   * rep đều được so sánh với demo với trọng số bằng nhau.
   */
  const demoSession = useMemo(
    () => createDemoScoringSession({ reference: demoReference }),
    [demoReference],
  );

  const {
    state: reps,
    onFrame: onRepsFrame,
    restore,
    getSetResults,
    getFormIssues: getRepsFormIssues,
    getIssueStats: getRepsIssueStats,
    getIssueSnapshot: getRepsIssueSnapshot,
    applyIssueSnapshot: applyRepsIssueSnapshot,
    canTrack: canTrackReps,
  } = useRepsTracker({
    targetReps: config.reps,
    maxSets: config.sets,
    // Member làm đủ số rep của set -> hệ thống tự chuyển sang màn nghỉ.
    capAtTarget: true,
    // Quỹ đạo demo: nguồn duy nhất để suy ra khớp chính + biên độ ROM.
    demoReference,
    // Chấm điểm theo quỹ đạo demo (giai đoạn 7) — null khi bài chưa duyệt demo.
    demoSession,
  });
  const {
    state: hold,
    onFrame: onHoldFrame,
    restore: restoreHold,
    getSetResults: getHoldSetResults,
    getFormIssues: getHoldFormIssues,
    getIssueStats: getHoldIssueStats,
    getIssueSnapshot: getHoldIssueSnapshot,
    applyIssueSnapshot: applyHoldIssueSnapshot,
  } = useHoldTracker({
    targetSeconds: targetHoldSeconds,
    maxSets: config.sets,
    demoSession,
  });

  /** Tracker đang dùng — chỉ còn 2 loại: HOLD (giữ) và REPS (đếm rep). */
  const tracker = isHold ? "hold" : "reps";

  /** Số set đã xong (hiển thị "Set 2 / 3"). */
  const currentSetNumber = isHold ? hold.setNumber : reps.setNumber;

  /**
   * Khi chuyển sang bài tiếp theo (cùng route `/session/tracking`) component
   * không remount -> phải tự reset tracker, nếu không số set của bài trước
   * sẽ "mang theo" sang bài mới.
   */
  const lastExerciseRef = useRef(config.exerciseCode);
  useEffect(() => {
    if (lastExerciseRef.current === config.exerciseCode) return;
    lastExerciseRef.current = config.exerciseCode;
    if (isHold) {
      restoreHold([], 1);
    } else {
      restore([], config.reps, 1);
    }
    // Lỗi form của bài trước không áp dụng cho bài mới.
    try {
      sessionStorage.removeItem(FORM_ISSUES_KEY);
      sessionStorage.removeItem(ISSUE_SNAPSHOT_KEY);
    } catch {
      // Không quan trọng.
    }
    setRunning(true);
    setPrepRemaining(10);
  }, [config.exerciseCode, config.reps, isHold, restoreHold, restore]);

  /**
   * Bài đang tập có sẵn trong route state không (bài đầu tiên mở từ màn chi tiết
   * bài tập) — nếu không thì gọi API lấy để có nhóm cơ + ảnh giải phẫu.
   */
  useEffect(() => {
    if (config.exercise) {
      setExerciseDetail(config.exercise);
      return undefined;
    }
    if (!config.exerciseCode) return undefined;

    let cancelled = false;
    // Bỏ dữ liệu của bài trước trước khi lấy bài mới để không hiển thị nhầm.
    setExerciseDetail(null);
    api
      .get(`/public/library/exercises/${encodeURIComponent(config.exerciseCode)}`)
      .then(({ data }) => {
        if (!cancelled && data) {
          setExerciseDetail({
            name: data.name,
            description: data.description,
            muscleGroup: data.muscleGroup,
            anatomyImageUrl: data.anatomyImageUrl,
            demoVideoUrl: data.demoVideoUrl,
          });
        }
      })
      .catch(() => {
        // Không lấy được thì dùng hình giải phẫu vẽ mặc định theo suy luận.
      });
    return () => {
      cancelled = true;
    };
  }, [config.exercise, config.exerciseCode]);

  /**
   * Lấy link video demo của bài đang tập.
   *
   * <p>Route state có thể đã mang `videoUrl` (bài mở từ màn chi tiết) — khi đó
   * khỏi gọi API. Bài tiếp theo trong workout thì không có -> gọi API lấy.
   *
   * <p>Độc lập với effect trên vì effect đó dừng sớm khi đã có `config.exercise`
   * (chỉ để lấy ảnh giải phẫu).
   */
  useEffect(() => {
    const known = config.exercise?.videoUrl || config.exercise?.demoVideoUrl;
    if (known) {
      setExerciseDetail((prev) => ({ ...(prev || {}), videoUrl: known }));
      return undefined;
    }
    // Bài mở từ màn chi tiết luôn có `config.exercise` -> effect bên trên đã lấy
    // đủ video demo trong response, không cần gọi API lần nữa.
    if (!config.exercise || !config.exerciseCode) return undefined;

    let cancelled = false;
    api
      .get(`/public/library/exercises/${encodeURIComponent(config.exerciseCode)}`)
      .then(({ data }) => {
        if (cancelled || !data?.demoVideoUrl) return;
        setExerciseDetail((prev) => ({ ...(prev || {}), demoVideoUrl: data.demoVideoUrl }));
      })
      .catch(() => {
        // Không có video demo -> nút "Xem video demo" hiện thông báo chưa có video.
      });
    return () => {
      cancelled = true;
    };
  }, [config.exercise, config.exerciseCode]);

  // ------------------------------------------------------------------ camera stream -> <video>
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = shouldSkipPreparation ? null : stream || null;
    if (stream) {
      video.play?.().catch(() => {});
    }
  }, [stream, shouldSkipPreparation]);

  // ------------------------------------------------------------------ voice
  /**
   * Đọc câu bằng giọng nói của trình duyệt.
   *
   * Ngôn ngữ đọc BÁM THEO nút chuyển ngôn ngữ của hệ thống: đang ở "vi" thì
   * đọc `vi-VN` (và ưu tiên giọng tiếng Việt nếu trình duyệt có), đang ở "en"
   * thì đọc `en-US`. Nội dung đọc cũng đã được dịch theo đúng ngôn ngữ đó.
   */
  const speak = useCallback(
    (text) => {
      if (!speakEnabled || !text) return;
      speakText(text, { lang: currentSpeechLang(i18n.language) });
    },
    [speakEnabled, i18n.language],
  );

  const lastSpokenRef = useRef({ text: "", at: 0 });
  /** Thời điểm đọc câu gần nhất — dùng để giãn lời nhắc ra 8s / lần. */
  const lastVoiceAtRef = useRef(0);
  /**
   * Phản hồi đang hiển thị + đọc ra.
   *
   * <p>Tracker trả về cả khoá i18n (`lastFeedbackKey`) lẫn chuỗi đã dịch
   * (`lastFeedback`). Ta hiển thị/đọc theo khoá để khi member đổi ngôn ngữ
   * giữa buổi tập, voice coach đọc lại đúng ngôn ngữ mới (chứ không phải
   * chuỗi đã dịch sẵn từ lúc bắt đầu tập).
   */
  const activeFeedbackKey = prepRemaining > 0
    ? null
    : isHold ? hold.lastFeedbackKey : reps.lastFeedbackKey;
  const activeFeedback = activeFeedbackKey
    ? t(activeFeedbackKey)
    : isHold
      ? hold.lastFeedback
      : reps.lastFeedback;
  useEffect(() => {
    if (!activeFeedback) return;
    // Dù câu có đổi A -> B -> A thì vẫn chỉ đọc 1 lần / 8s (tránh lời nhắc dồn).
    const now = Date.now();
    if (activeFeedback === lastSpokenRef.current.text
      || now - lastVoiceAtRef.current < VOICE_REMINDER_INTERVAL_MS) return;
    // Lần đầu vào màn: lastVoiceAtRef = 0 nên luôn đọc ngay. Các lần sau chỉ
    // đọc khi đã qua 8s (kiểm tra ở trên), rồi cập nhật mốc thời gian mới.
    lastVoiceAtRef.current = now;
    lastSpokenRef.current = { text: activeFeedback, at: now };
    speak(activeFeedback);
  }, [activeFeedback, speak]);

  /**
   * DỪNG GIỌNG khi rời màn tập.
   *
   * <p>Không có effect này thì voice coach vẫn đọc tiếp (và đọc lặp) trên màn
   * kết quả: hàng đợi của Web Speech API + các lời đọc audio từ server đã
   * gọi xong vẫn còn hiệu lực. Gọi `stopSpeaking()` khi unmount để xoá sạch
   * hàng đợi và huỷ các lời đọc đang bay.
   */
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  // ------------------------------------------------------------------ detect
  const handleFrame = useCallback(
    (landmarks, worldLandmarks, timestamp) => {
      landmarksRef.current = landmarks;
      // Số landmark chỉ để hiển thị ở góc camera -> hạ về ~5 Hz thay vì
      // setState mỗi khung hình (30–60 FPS) gây render liên tục.
      const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (nowMs - landmarkEmitRef.current >= 200) {
        landmarkEmitRef.current = nowMs;
        setLandmarkCount(landmarks?.length || 0);
      }

      // Tooltip góc khớp bám theo vị trí khớp chính trên khung hình.
      const video = videoRef.current;
      const tipEl = jointTipRef.current;
      if (tipEl && landmarks?.length >= 29) {
        const leftKnee = landmarks[POSE_LANDMARKS.LEFT_KNEE];
        const rightKnee = landmarks[POSE_LANDMARKS.RIGHT_KNEE];
        const useLeft = (leftKnee?.visibility ?? 0) >= (rightKnee?.visibility ?? 0);
        const knee = useLeft ? leftKnee : rightKnee;
        if (knee) {
          tipEl.style.left = `${(mirrored ? 1 - knee.x : knee.x) * 100}%`;
          tipEl.style.top = `${knee.y * 100}%`;
        }
      }

      // Preparation frames are visual-only: no rep/hold/scoring state may move.
      // Trong lúc hướng dẫn cũng vậy: overlay đang che màn hình nên không
      // được tính rep/hold từ những khung hình member chưa tập.
      if (prepRemaining > 0 || isTourActive) {
        detectionTimestampRef.current = null;
        return;
      }
      if (isHold) {
        const previousTimestamp = detectionTimestampRef.current;
        detectionTimestampRef.current = timestamp;
        // A paused/hidden interval must not become HOLD time on resume.
        if (previousTimestamp == null || timestamp - previousTimestamp > 250) return;
        onHoldFrame(landmarks, timestamp, worldLandmarks);
      } else {
        // Truyền mốc thời gian để tracker đo thời gian giữ đáy / khoảng cách
        // giữa 2 rep (không phụ thuộc FPS).
        onRepsFrame(landmarks, worldLandmarks, timestamp);
      }
    },
    [onRepsFrame, onHoldFrame, isHold, prepRemaining, isTourActive, mirrored],
  );

  const { status: modelStatus, error: modelError, fps } = usePoseDetection(
    videoRef,
    // Keep the preview alive during preparation, but avoid invoking pose
    // detection until the countdown has completed. Khi tour hướng dẫn đang
    // bật, detection cũng dừng để rep/hold/điểm không nhảy.
    running && cameraState === "on" && prepRemaining === 0 && !showDemoModal && !isTourActive,
    handleFrame,
  );

  // Vẽ skeleton lên canvas mỗi frame.
  useEffect(() => {
    let raf;
    const draw = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas) {
        const width = video.videoWidth || 1280;
        const height = video.videoHeight || 720;
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        drawPose(canvas, landmarksRef.current, width, height);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ------------------------------------------------------------------ preparation
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    const onVideoReady = () => setVideoReady(video.readyState >= 2);
    video.addEventListener("loadedmetadata", onVideoReady);
    video.addEventListener("canplay", onVideoReady);
    onVideoReady();
    return () => {
      video.removeEventListener("loadedmetadata", onVideoReady);
      video.removeEventListener("canplay", onVideoReady);
    };
  }, [cameraState]);

  useEffect(() => {
    const onVisibilityChange = () => setIsDocumentVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  // The preparation clock only advances when camera and model are ready. It
  // deliberately shares the pause/modal/visibility gates with tracking.
  useEffect(() => {
    if (
      prepRemaining <= 0
      || !running
      || cameraState !== "on"
      || !videoReady
      || modelStatus !== "ready"
      || showDemoModal
      || !isDocumentVisible
      || isTourActive
    ) return undefined;
    const timer = setInterval(() => {
      setPrepRemaining((previous) => Math.max(0, previous - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [prepRemaining, running, cameraState, videoReady, modelStatus, showDemoModal, isDocumentVisible, isTourActive]);

  // ------------------------------------------------------------------ timer
  useEffect(() => {
    // Đồng hồ thời lượng dừng khi hướng dẫn đang mở: thời gian đọc hướng dẫn
    // không được tính vào bài tập.
    if (!running || prepRemaining > 0 || isTourActive) return undefined;
    // Set cuối đã đạt mục tiêu -> dừng hẳn đồng hồ. Trước đây đồng hồ vẫn chạy
    // tiếp trong lúc chờ chuyển màn nghỉ/kết quả nên thời lượng bị đội lên.
    const lastSetDone = (isHold ? hold.setComplete : reps.setComplete)
      && (isHold ? hold.setNumber : reps.setNumber) >= config.sets;
    if (lastSetDone) return undefined;
    const timer = setInterval(() => setElapsed((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, [running, prepRemaining, isTourActive, isHold, hold.setComplete, hold.setNumber, reps.setComplete, reps.setNumber, config.sets]);

  // ------------------------------------------------------------------ actions
  const togglePause = () => {
    setRunning((prev) => {
      detectionTimestampRef.current = null;
      if (prev) {
        speak(t("member.tracking.paused"));
        return false;
      }
      speak(t("member.tracking.resumed"));
      return true;
    });
  };

  /**
   * Chuyển sang bài tiếp theo trong buổi tập.
   *
   * Xoá cấu hình phiên của bài vừa xong để bài mới bắt đầu từ set 1.
   * Nếu không còn bài nào -> mở màn kết quả tổng hợp của cả buổi tập.
   */
  const goToNextExercise = useCallback(() => {
    const next = config.nextExercises?.[0];
    // Bài này đã hoàn thành và kết quả đã gửi -> xóa tiến độ "tiếp tục tập"
    // của phạm vi này, tránh lần tập sau khôi phục lại các set của buổi trước.
    clearSessionProgress(readWorkoutSessionScope() || `exercise:${config.exerciseCode}`);
    try {
      sessionStorage.removeItem(SESSION_CONFIG_KEY);
      sessionStorage.removeItem(COMPLETED_SETS_KEY);
      sessionStorage.removeItem(LAST_SET_KEY);
      sessionStorage.removeItem(FORM_ISSUES_KEY);
      sessionStorage.removeItem(ISSUE_SNAPSHOT_KEY);
    } catch {
      // Không quan trọng.
    }

    if (!next) {
      // Hết bài trong buổi tập -> màn kết quả tổng hợp (chỉ mở 1 lần cuối buổi).
      navigate("/session/result");
      return;
    }

    // Còn bài sau nữa -> mở màn CHI TIẾT của bài kế tiếp trước, member xem
    // demo + hướng dẫn rồi mới bấm "Ready" để vào màn tập.
    //
    // Không dùng `replace`: nút Back ở màn chi tiết phải quay lại đúng màn
    // member vừa thao tác (màn tập vừa xong).
    navigate(`/exercises/${encodeURIComponent(next.exerciseCode)}`, {
      state: buildExerciseDetailState(next, {
        index: (config.index ?? 1) + 1,
        total: config.total ?? 1,
        nextExercises: config.nextExercises.slice(1),
      }),
    });
  }, [config, navigate]);

  /**
   * "Finish" -> lưu kết quả bài này rồi chuyển sang bài tiếp theo.
   *
   * Chỉ khi bài này là bài CUỐI CÙNG của buổi tập thì mới mở màn kết quả
   * tổng hợp ("/session/result") — không mở màn kết quả cho từng bài.
   *
   * Member vẫn bấm được kể cả khi hệ thống không nhận được lần tập nào
   * (bài chưa có dữ liệu) — buổi tập vẫn tiếp tục được.
   */
  const finishExercise = async () => {
    // Chặn bấm Finish liên tục / auto-rest gọi trùng -> submit + navigate 2 lần.
    if (finishInFlightRef.current) return;
    finishInFlightRef.current = true;
    stopSpeaking();
    setRunning(false);
    await goToResult();
  };

  /**
   * Gửi kết quả từng set lên server để tính % clean và mở khóa progression rules,
   * đồng thời tích lũy kết quả của bài này vào buổi tập.
   *
   * Màn kết quả chỉ mở MỘT lần cuối buổi tập, nên mọi bài đều phải ghi kết quả
   * vào đây để màn đó tổng hợp được toàn bộ.
   *
   * @param {Array} [setsOverride] - dùng khi set đã hoàn thành ở màn nghỉ.
   * @returns {Promise<{accuracy:number, validCount:number, invalidCount:number, totalCount:number, formIssues:string[]}>}
   */
  const recordExerciseResult = useCallback(async (setsOverride) => {
    const allSets = setsOverride ?? (isHold
      ? getHoldSetResults()
      : getSetResults());
    // Set chưa có dữ liệu (bỏ dở) không gửi lên — server cần ít nhất 1 mẫu.
    //
    // Sắp xếp lại theo số thứ tự set: khi member làm lại set 1 (trong khi set 2,
    // 3 đã xong) thì mảng sẽ là [2, 3, 1] — server cần đúng thứ tự để
    // `set_number` khớp với thứ tự hiển thị.
    const sets = normalizeSets(allSets).filter((set) =>
      isHold ? set.totalSeconds > 0 : set.totalReps > 0,
    );

    const totalReps = sets.reduce((sum, set) => sum + (set.totalReps || 0), 0);
    const validReps = sets.reduce((sum, set) => sum + (set.cleanReps || 0), 0);
    // Bài HOLD đo theo giây -> "rep hợp lệ" là số giây giữ đúng tư thế.
    const totalSeconds = sets.reduce((sum, set) => sum + (set.totalSeconds || 0), 0);
    const cleanSeconds = sets.reduce((sum, set) => sum + (set.cleanSeconds || 0), 0);
    const formIssues = isHold ? getHoldFormIssues() : getRepsFormIssues();
    // Gộp với lỗi form đã phát hiện ở các set trước (đã đi qua màn nghỉ).
    //
    // Lỗi được lưu theo MÃ KHỚP ("KNEE", "HIP"...) chứ không phải chuỗi đã
    // dịch -> màn kết quả và màn "Sửa tư thế" dịch theo ngôn ngữ đang chọn,
    // nên member đổi VI/EN giữa buổi tập vẫn thấy nhất quán.
    const mergedIssues = Array.from(
      new Set([...readFormIssues(), ...formIssues]),
    );
    try {
      sessionStorage.setItem(FORM_ISSUES_KEY, JSON.stringify(mergedIssues));
    } catch {
      // Bộ nhớ đầy / private mode -> bỏ qua.
    }

    // Số liệu đo chi tiết của từng lỗi (góc đo đo được vs mục tiêu).
    let issueStats = isHold ? getHoldIssueStats() : getRepsIssueStats();

    /**
     * Tracker rỗng nhưng phiên vẫn còn snapshot lỗi -> nạp lại.
     *
     * <p>Trường hợp: member F5 ngay tại màn tracking sau khi đã qua màn nghỉ.
     * Màn tracking remount -> `ref` của tracker rỗng -> `getIssueStats()` trả
     * về mảng rỗng, trong khi `sessionStorage` vẫn còn snapshot lỗi của các
     * set đã tập. Nạp lại snapshot để kết quả không bị mất lỗi.
     */
    if (issueStats.length === 0) {
      const snapshot = readIssueSnapshot();
      const hasSnapshot = Object.values(snapshot).some(
        (entry) => (entry?.issues?.length || 0) > 0,
      );
      if (hasSnapshot) {
        if (isHold) {
          applyHoldIssueSnapshot(snapshot);
        } else {
          applyRepsIssueSnapshot(snapshot);
        }
        issueStats = isHold ? getHoldIssueStats() : getRepsIssueStats();
      }
    }

    /**
     * Đồng bộ 2 nguồn lỗi: `formIssues` (mã khớp) và `issueStats` (đo đạc).
     *
     * <p>Chúng PHẢI khớp nhau. Nếu `issueStats` có lỗi mà `formIssues` không
     * thì màn kết quả báo "không có vấn đề" trong khi màn "Sửa tư thế" hiện lỗi
     * -> ngược lại của lỗi đang sửa. Vì `issueStats` là nguồn đầy đủ hơn (có cả
     * tên khớp và số đo), ta dùng nó để suy ra `formIssues` khi thiếu.
     */
    const syncedIssues = Array.from(
      new Set([
        ...mergedIssues,
        ...issueStats.map((stat) => stat.joint).filter(Boolean),
      ]),
    );

    // Tỷ lệ đạt chuẩn = số đạt chuẩn / tổng số ghi nhận (không phạt form; chất
    // lượng tư thế nằm ở formScore riêng). Gửi lên để /tracking/assessment dùng
    // đúng số này thay vì tự tính lại khác với màn kết quả buổi tập.
    const clientCountedForFinal = isHold ? totalSeconds : totalReps;
    const clientCleanForFinal = isHold ? cleanSeconds : validReps;
    const clientFinalAccuracy = clientCountedForFinal > 0
      ? Math.round((clientCleanForFinal / clientCountedForFinal) * 100)
      : 0;

    // Accuracy lấy từ server (% clean) nếu gửi được, không thì tính tại client.
    let accuracy = null;
    if (sets.length > 0) {
      try {
        const response = await trackingApi.submitExerciseResult({
          exerciseCode: config.exerciseCode,
          sets,
          // V83: phân biệt buổi tập theo kế hoạch ngày với buổi tập trong thư viện.
          source: readWorkoutOrigin() === "/plan" ? "DAILY_PLAN" : "LIBRARY",
          // Mục tiêu kế hoạch của bài -> server tính plannedAccuracy (set thiếu tính 0).
          plannedSets: config.sets ?? null,
          plannedRepsPerSet: isHold ? null : (config.reps ?? null),
          plannedSecondsPerSet: isHold ? (config.durationSeconds ?? null) : null,
          plannedRestSeconds: config.restSeconds ?? null,
          finalAccuracy: clientFinalAccuracy,
        });
        accuracy = response?.cleanRate != null ? Number(response.cleanRate) : null;
        toast.success(t("member.tracking.sessionSaved"));
      } catch (err) {
        console.error("Failed to submit exercise result:", err);
        toast.error(t("member.tracking.sessionSaveFailed"));
      }
    } else {
      // Member chưa tập được lần nào — không chặn, chỉ báo nhẹ để họ biết
      // dữ liệu chưa có gì để lưu (vẫn skip sang set/bài tiếp theo được).
      toast(
        isHold
          ? t("member.tracking.noHoldRecorded")
          : t("member.tracking.noRepsRecorded"),
      );
    }

    if (accuracy == null) {
      const counted = isHold ? totalSeconds : totalReps;
      const clean = isHold ? cleanSeconds : validReps;
      accuracy = counted > 0 ? Math.round((clean / counted) * 100) : 0;
    }
    // Tỷ lệ đạt chuẩn = đạt chuẩn / tổng số (fallback ở trên đã đúng công thức
    // này; server cleanRate cũng cùng công thức) — formScore là chỉ số riêng.

    // Tích lũy kết quả bài này vào buổi tập -> màn kết quả cuối tổng hợp.
    const validCount = isHold ? cleanSeconds : validReps;
    const totalCount = isHold ? totalSeconds : totalReps;
    addWorkoutResult({
      exerciseCode: config.exerciseCode,
      exerciseName: config.exerciseName,
      isHold,
      setResults: sets,
      accuracy: Math.round(accuracy),
      validCount,
      invalidCount: Math.max(0, totalCount - validCount),
      totalCount,
      formIssues: syncedIssues,
      issueStats,
      source: "camera",
      // Cấu hình bài -> màn "Sửa tư thế" cần để mở lại bài đúng cấu hình
      // buổi tập (số hiệp / số lần / thời gian giữ), không phải mặc định
      // của thư viện.
      category: config.category,
      sets: config.sets,
      reps: config.reps,
      durationSeconds: config.durationSeconds,
      restSeconds: config.restSeconds,
    });

    return {
      accuracy: Math.round(accuracy),
      validCount,
      invalidCount: Math.max(0, totalCount - validCount),
      totalCount,
      formIssues: syncedIssues,
    };
  }, [isHold, getHoldSetResults, getSetResults,
    getHoldFormIssues, getRepsFormIssues,
    getHoldIssueStats, getRepsIssueStats, config.exerciseCode]);

  /**
   * Lưu kết quả bài hiện tại vào buổi tập, rồi điều hướng:
   *  - Còn bài sau -> sang bài tiếp theo (màn tracking).
   *  - Hết bài   -> mở màn kết quả tổng hợp của cả buổi tập.
   */
  const goToResult = useCallback(async () => {
    await recordExerciseResult();

    const next = config.nextExercises?.[0];
    if (next) {
      // Còn bài trong buổi tập -> chuyển sang bài tiếp theo, chưa mở màn kết quả.
      goToNextExercise();
      return;
    }

    // Bài cuối cùng -> mở màn kết quả tổng hợp của cả buổi tập.
    clearSessionProgress(readWorkoutSessionScope() || `exercise:${config.exerciseCode}`);
    try {
      sessionStorage.removeItem(SESSION_CONFIG_KEY);
      sessionStorage.removeItem(COMPLETED_SETS_KEY);
      sessionStorage.removeItem(LAST_SET_KEY);
      sessionStorage.removeItem(FORM_ISSUES_KEY);
      sessionStorage.removeItem(ISSUE_SNAPSHOT_KEY);
    } catch {
      // Không quan trọng.
    }

    navigate("/session/result");
  }, [recordExerciseResult, config, navigate, goToNextExercise]);

  /**
   * Gửi kết quả từng set lên server để tính % clean và mở khóa progression rules.
   * @param {Array} [setsOverride] - dùng khi set đã hoàn thành ở màn nghỉ.
   */
  const submitResults = async (setsOverride) => {
    if (!config.exerciseCode) return;
    await recordExerciseResult(setsOverride);
  };

  /**
   * Kết thúc phiên tập: lưu kết quả, dọn sessionStorage rồi rời màn.
   *
   * @param {string|number} [target] đích đến sau khi lưu (mặc định: màn trước)
   */
  const stopSession = async (target = -1) => {
    stopSpeaking();
    setRunning(false);
    await submitResults();

    /**
     * Giữ lại vị trí dở để "Tiếp tục tập" mở lại đúng bài, đúng set.
     *
     * <p>Trước đây mọi lối thoát đều xoá sạch set đã xong -> member thoát giữa
     * buổi là mất vị trí. Nay chỉ dọn cấu hình phiên (màn tập sẽ nạp lại từ
     * route state) còn tiến độ thì ghi lại, kèm NGÀY nên sang ngày mới tự hết
     * hiệu lực (xem `sessionProgress.js`).</p>
     */
    const finishedSets = normalizeSetsForProgress(isHold ? getHoldSetResults() : getSetResults());
    writeSessionProgress(readWorkoutSessionScope() || `exercise:${config.exerciseCode}`, {
      exerciseCode: config.exerciseCode,
      exerciseIndex: config.index,
      setNumber: currentSetNumber,
      completedSets: finishedSets.filter((set) => set.setNumber < currentSetNumber),
      mode: "camera",
    });

    try {
      sessionStorage.removeItem(SESSION_CONFIG_KEY);
      sessionStorage.removeItem(FORM_ISSUES_KEY);
      sessionStorage.removeItem(ISSUE_SNAPSHOT_KEY);
    } catch {
      // Không quan trọng.
    }

    navigate(target);
  };

  /**
   * Chuyển sang tải video khi camera lỗi / không có camera / webcam rời chưa cắm.
   * Lưu tiến độ các set đã hoàn thành để màn /session/scan tiếp tục đúng set.
   */
  const goToUpload = async () => {
    stopSpeaking();
    setRunning(false);
    await submitResults();
    const finishedSets = normalizeSetsForProgress(isHold ? getHoldSetResults() : getSetResults());
    const completedSets = finishedSets.filter((set) => set.setNumber < currentSetNumber);
    writeSessionProgress(readWorkoutSessionScope() || `exercise:${config.exerciseCode}`, {
      exerciseCode: config.exerciseCode,
      exerciseIndex: config.index,
      setNumber: currentSetNumber,
      completedSets,
      mode: "upload",
    });
    try {
      sessionStorage.removeItem(SESSION_CONFIG_KEY);
      sessionStorage.removeItem(FORM_ISSUES_KEY);
      sessionStorage.removeItem(ISSUE_SNAPSHOT_KEY);
    } catch {
      // Không quan trọng.
    }
    navigate("/session/scan", {
      state: {
        ...location.state,
        exerciseCode: config.exerciseCode,
        exerciseName: config.exerciseName,
        category: config.category,
        sets: config.sets,
        reps: config.reps,
        durationSeconds: config.durationSeconds,
        resumeCompletedSets: completedSets,
        nextSetNumber: currentSetNumber,
      },
    });
  };

  /**
   * Bấm logo CalisHealth -> về dashboard.
   *
   * Vẫn lưu kết quả phiên tập trước (giống nút Back) để không mất dữ liệu
   * những set đã tập được.
   */
  const goToDashboard = async () => {
    await stopSession("/");
  };

  /**
   * "Continue" -> màn đếm ngược nghỉ ngơi.
   *
   * Các set đã xong được truyền sang màn nghỉ (và lưu vào sessionStorage để
   * sống sót khi F5) để màn tracking khôi phục đúng số set khi quay lại —
   * nghỉ xong bắt đầu set tiếp theo chứ không phải set đầu tiên.
   *
   * Set number luôn được chặn ở `config.sets`: nếu hệ thống không nhận được
   * lần tập nào, member vẫn bấm Continue được nhưng bộ đếm không vượt quá
   * set cuối cùng.
   */
  const startRest = () => {
    if (navigationLockRef.current) return;
    navigationLockRef.current = true;
    // Giữ cả set đang tập dở: bấm "Continue" nghĩa là kết thúc set hiện tại
    // và sang set kế tiếp, nên số set phải tăng đúng 1.
    // Dùng normalizeSetsForProgress (KHÔNG lọc set rỗng): nếu set vừa xong
    // không đếm được rep/giây nào mà bị lọc mất, màn nghỉ sẽ khôi phục lại
    // đúng set đó -> vòng lặp không đếm tiếp hiệp. Placeholder set rỗng vẫn
    // được giữ trong tiến độ; khi gửi server mới lọc bằng normalizeSets.
    const finishedSets = normalizeSetsForProgress(isHold ? getHoldSetResults() : getSetResults());

    // Số liệu set vừa xong để màn nghỉ hiển thị "Last set summary".
    const lastSet = isHold
      ? {
          totalSeconds: Math.round(hold.holdSeconds),
          // Số giây giữ đúng tư thế đã tích luỹ thật trong tracker.
          cleanSeconds: Math.round(hold.cleanSeconds),
          formScore: hold.formScore,
          angle: hold.bodyAngle,
          feedback: hold.lastFeedback,
        }
      : {
          totalReps: reps.setReps,
          cleanReps: reps.setCleanReps,
          // Số thứ tự hiệp vừa xong — màn nghỉ hiển thị "Set N" giống màn tập.
          setNumber: currentSetNumber,
          // Tổng thời gian tập hiệp vừa xong — màn nghỉ hiển thị giống màn tập.
          elapsedSeconds: elapsed,
          formScore: reps.formScore,
          angle: reps.angle,
          feedback: reps.lastFeedback,
        };

    try {
      sessionStorage.setItem(COMPLETED_SETS_KEY, JSON.stringify(finishedSets));
      sessionStorage.setItem(LAST_SET_KEY, JSON.stringify(lastSet));
    } catch {
      // Bộ nhớ đầy / private mode -> bỏ qua.
    }

    // Ghi lại vị trí dừng (bài nào, set nào) để "Tiếp tục tập" mở lại đúng set.
    // Chỉ có giá trị trong ngày — key được gắn ngày ở `sessionProgress.js`.
    writeSessionProgress(readWorkoutSessionScope() || `exercise:${config.exerciseCode}`, {
      exerciseCode: config.exerciseCode,
      exerciseIndex: config.index,
      setNumber: currentSetNumber + 1,
      completedSets: finishedSets,
      mode: "camera",
    });

    // Lưu snapshot lỗi form theo từng set trước khi rời màn.
    //
    // Màn tracking sẽ bị unmount khi sang màn nghỉ -> tracker tạo `ref` mới
    // rỗng khi quay lại -> lỗi của các set đã tập bị mất hoàn toàn. Nhờ
    // snapshot này, lỗi được nạp lại và màn "Sửa tư thế" hiện đúng.
    writeIssueSnapshot(isHold ? getHoldIssueSnapshot() : getRepsIssueSnapshot());

    setRunning(false);

    navigate("/session/rest", {
      state: {
        restSeconds: config.restSeconds,
        exerciseName: config.exerciseName,
        /**
         * Voice coach sẽ được MÀN NGHỈ đọc (màn tracking đã bị dọn giọng khi
         * rời màn) -> câu không bị cắt giữa chừng khi chuyển màn.
         */
        announce: {
          set: currentSetNumber,
          restSeconds: config.restSeconds,
        },
        // Số thứ tự set tiếp theo (chưa clamp) — màn nghỉ dùng để biết set
        // vừa xong là set cuối cùng hay không. Bản thân bộ đếm set luôn được
        // chặn ở `config.sets` nên không bao giờ hiện "set 4 of 3".
        nextSetNumber: currentSetNumber + 1,
        totalSets: config.sets,
        completedSets: finishedSets,
        lastSet,
        nextExercises: config.nextExercises,
      },
    });
  };

  /**
   * Set hiện tại đã đạt mục tiêu chưa (đủ số rep / đủ thời gian giữ).
   */
  const setReachedTarget = isHold ? hold.setComplete : reps.setComplete;

  /**
   * Ref giữ `startRest` mới nhất.
   *
   * Mỗi frame camera đều render lại -> hàm `startRest` được tạo lại mỗi lần.
   * Effect tự chuyển màn nghỉ dùng ref này để không bị reset timer mỗi lần
   * render (nếu không, timer sẽ bị huỷ liên tục và không bao giờ chạy).
   */
  const startRestRef = useRef(startRest);
  useEffect(() => {
    startRestRef.current = startRest;
  });
  /** Ref hàm kết thúc bài (async) để effect tự chuyển màn không stale closure. */
  const finishExerciseRef = useRef(null);
  finishExerciseRef.current = finishExercise;

  /**
   * Tự chuyển sang màn nghỉ khi member đã làm đủ số rep (hoặc giữ đủ thời
   * gian) của set hiện tại.
   *
   * Trước đây bộ đếm cứ tiếp tục đếm vượt mốc và member phải bấm "Continue"
   * mới sang màn nghỉ. Giờ đạt đúng mốc là hệ thống tự chuyển sang màn
   * đếm ngược nghỉ, đúng như các app fitness khác.
   *
   * Chỉ chuyển khi còn set tiếp theo; nếu đây là set CUỐI thì tự lưu kết quả
   * rồi sang bài tiếp theo (màn chi tiết) hoặc màn tổng kết nếu hết buổi.
   * Member không phải bấm "Finish" nữa — đủ 15/15 reps hoặc 30/30s là xong.
   */
  const autoRestRef = useRef(false);
  useEffect(() => {
    // Hướng dẫn đang mở -> không tự chuyển sang màn nghỉ giữa lúc member đọc.
    if (!running || isTourActive) return undefined;
    if (!setReachedTarget) {
      // Chưa đạt mốc -> cho phép effect chạy lại ở set sau.
      autoRestRef.current = false;
      return undefined;
    }
    if (autoRestRef.current) return undefined;

    autoRestRef.current = true;
    // Chờ thêm một nhịp để member thấy bộ đếm dừng ở mốc rồi mới chuyển màn.
    const isLastSet = currentSetNumber >= config.sets;
    const timer = setTimeout(() => {
      if (isLastSet) {
        // Set cuối: lưu kết quả rồi đi tiếp (bài sau hoặc màn tổng kết).
        // Không cần qua màn nghỉ — yêu cầu là chuyển thẳng sau khi đếm xong.
        finishExerciseRef.current?.();
      } else {
        // Các set trước: sang màn nghỉ. Câu báo set hoàn thành do MÀN NGHỈ
        // đọc (truyền qua `announce`) vì màn tracking dọn giọng khi rời màn.
        // Set cuối thì gọi finishExerciseRef ngay ở đây (không qua màn nghỉ).
        startRestRef.current();
      }
    }, AUTO_REST_DELAY_MS);
    return () => clearTimeout(timer);
  }, [setReachedTarget, running, currentSetNumber, config.sets, speak, t, isTourActive]);

  /**
   * CỔNG VÀO DUY NHẤT khi quay lại màn tập (từ màn nghỉ HOẶC resume).
   *
   * Trước đây có 2 effect rời nhau (`restReturnRef` + `resumeRestoreRef`)
   * cùng restore tracker với deps thay đổi theo render -> có thể restore 2
   * lần, restore sai nguồn, hoặc submit/navigate trùng. Nay:
   *  - Mọi đường vào đi qua đúng effect này, khóa theo `location.key` nên
   *    mỗi lần điều hướng chỉ xử lý một lần (idempotent).
   *  - Số set dùng chung `resolveSessionSetState` (nguồn chân lý duy nhất
   *    với màn nghỉ), giữ placeholder set rỗng và tôn trọng redo.
   *  - `finishWorkout`/`endWorkout` submit đúng MỘT lần rồi mới navigate.
   */
  useEffect(() => {
    const entryKey = location.key || "";
    if (entryHandledRef.current === entryKey) return;

    const state = location.state || {};
    const fromRest = Boolean(state.fromRest);
    const hasResumeSets = Array.isArray(state.resumeCompletedSets)
      || (Array.isArray(state.completedSets) && !fromRest);
    if (!fromRest && !hasResumeSets) return;
    entryHandledRef.current = entryKey;
    navigationLockRef.current = false;
    autoRestRef.current = false;
    finishInFlightRef.current = false;

    let saved = fromRest
      ? state.completedSets
      : (state.resumeCompletedSets || state.completedSets);
    if (!Array.isArray(saved)) {
      if (fromRest) {
        try {
          const raw = JSON.parse(sessionStorage.getItem(COMPLETED_SETS_KEY) || "[]");
          saved = Array.isArray(raw) ? raw : [];
        } catch {
          saved = [];
        }
      } else {
        saved = readSessionProgress(readWorkoutSessionScope())?.completedSets || [];
      }
    }

    // Nghỉ thực tế vừa trải qua ở màn nghỉ -> cộng vào tổng tích lũy và gắn
    // vào set vừa xong (hiệp kế tiếp ghi `restSecondsBefore` khi submit).
    const restActualJustNow = Math.max(0, Math.round(Number(state.restSecondsActual) || 0));
    if (fromRest && restActualJustNow > 0 && Array.isArray(saved) && saved.length > 0) {
      accumulatedRestRef.current += restActualJustNow;
      const normalized = normalizeSetsForProgress(saved);
      const lastIdx = normalized.length - 1;
      saved = normalized.map((s, i) => (i === lastIdx ? { ...s, restSecondsBefore: restActualJustNow } : s));
    }

    const redoSetNumber = state.redoSetNumber ?? null;
    const resolved = resolveSessionSetState({
      completedSets: saved,
      requestedNextSetNumber: state.nextSetNumber ?? null,
      totalSets: config.sets,
      redoSetNumber,
    });
    const activeSetNumber = resolved.activeSetNumber;

    // Snapshot lỗi form của các set đã tập (lưu lúc sang màn nghỉ) — nạp lại
    // vì tracker vừa remount với ref rỗng. Không có bước này thì màn "Sửa
    // tư thế" không thấy lỗi dù màn kết quả đã báo.
    const issueSnapshot = readIssueSnapshot();

    if (isHold) {
      restoreHold(resolved.completedSets, activeSetNumber, redoSetNumber, issueSnapshot);
    } else {
      restore(resolved.completedSets, config.reps, activeSetNumber, redoSetNumber, issueSnapshot);
    }

    if (state.endWorkout || state.finishWorkout) {
      if (finishInFlightRef.current) return;
      finishInFlightRef.current = true;
      submitResults(resolved.completedSets).finally(() => {
        if (state.endWorkout) {
          try {
            sessionStorage.removeItem(SESSION_CONFIG_KEY);
            sessionStorage.removeItem(COMPLETED_SETS_KEY);
            sessionStorage.removeItem(LAST_SET_KEY);
            sessionStorage.removeItem(FORM_ISSUES_KEY);
            sessionStorage.removeItem(ISSUE_SNAPSHOT_KEY);
          } catch {
            // Không quan trọng.
          }
          navigate("/session/result");
        } else {
          // Đã xong bài này -> lưu kết quả rồi chuyển bài. Nếu đây là bài CUỐI
          // của buổi tập, `goToNextExercise` sẽ mở thẳng màn /session/result.
          goToNextExercise();
        }
      });
      return;
    }

    setPrepRemaining(shouldSkipPreparation ? 0 : 10);
    setRunning(true);
    // Chỉ chạy một lần cho mỗi lần điều hướng (khóa bằng location.key ở ref) —
    // cố ý không đưa các giá trị hay đổi theo render vào deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  const isPreparing = prepRemaining > 0;
  const prepText = (key, vi, en) => t(key, {
    defaultValue: i18n.language?.startsWith("vi") ? vi : en,
  });

  const formScore = isHold ? hold.formScore : reps.formScore;
  /**
   * Góc khớp hiển thị: đã làm mượt (EMA) và hạ tần số cập nhật.
   *
   * <p>Góc thô đổi theo từng khung hình camera nên nhấp nháy liên tục vài
   * phần mười độ. Chỉ áp dụng cho phần <b>hiển thị</b> — `reps.angle` /
   * `hold.bodyAngle` bên trong tracker vẫn là góc thô dùng để đếm rep,
   * tính thời gian giữ và chấm điểm.</p>
   */
  const rawAngle = isHold ? hold.bodyAngle : reps.angle;
  const smoothedAngle = useSmoothedAngle(prepRemaining > 0 ? null : rawAngle);
  // Chưa có demo để so sánh -> chưa chấm được (null) -> không hiển thị điểm giả.
  const hasFormScore = prepRemaining <= 0
    && typeof formScore === "number"
    && Number.isFinite(formScore);
  // Ngưỡng xanh hạ xuống 70 để khớp công thức điểm (dưới 70 mới được nâng
  // nhẹ) -> điểm đã nâng vẫn hiện xanh, không rơi vào màu cảnh báo.
  const formTone = !hasFormScore
    ? "good"
    : formScore >= 70 ? "good" : formScore >= 60 ? "warn" : "bad";

  /** Thông số chính: reps cho bài REPS, giây cho bài HOLD. */
  const primaryMetric = useMemo(() => {
    if (isPreparing) {
      return {
        label: prepText("member.tracking.preparing", "Chuẩn bị", "Get ready"),
        value: "--",
        sub: prepText("member.tracking.preparingHint", "Bắt đầu sau khi đếm ngược kết thúc", "Starts when the countdown ends"),
        secondaryLabel: isHold ? t("member.tracking.secondsLeft") : t("member.tracking.repsLeft"),
        secondaryValue: "--",
      };
    }
    if (isHold) {
      // Mục tiêu hiển thị là 70% thời lượng sạch; set vẫn yêu cầu đủ thời lượng giữ tổng.
      const requiredCleanSeconds = Math.ceil(targetHoldSeconds * 0.7);
      const remaining = Math.max(0,
        requiredCleanSeconds - Math.floor(hold.cleanSeconds),
        targetHoldSeconds - Math.floor(hold.holdSeconds));
      return {
        label: `${config.exerciseName} · ${t("member.tracking.holdLabel", { defaultValue: "Hold" })}`,
        value: formatClock(hold.cleanSeconds),
        sub: `/ ${requiredCleanSeconds}s ${i18n.language.startsWith("vi") ? "đúng tư thế" : "clean"} · ${formatClock(hold.holdSeconds)}/${targetHoldSeconds}s · Set ${currentSetNumber}`,
        secondaryLabel: t("member.tracking.secondsLeft"),
        secondaryValue: `${remaining}s`,
      };
    }
    const activeReps = reps.setReps;
    const activeRepsLeft = reps.repsLeft;
    return {
      label: `${config.exerciseName} · ${t("member.tracking.repsLabel", { defaultValue: "Reps" })}`,
      value: String(activeReps).padStart(2, "0"),
      sub: `/ ${config.reps} reps · Set ${currentSetNumber} · ${formatClock(elapsed)}`,
      secondaryLabel: t("member.tracking.repsLeft"),
      secondaryValue: String(activeRepsLeft),
    };
  }, [isPreparing, isHold, config.exerciseName, config.reps, hold.cleanSeconds, hold.holdSeconds, targetHoldSeconds, currentSetNumber, elapsed, reps.setReps, reps.repsLeft, i18n.language]);

  return (
    <div className="pt-page">
      <SessionTopbar
        onBack={stopSession}
        onBrand={goToDashboard}
      />

      <div className="pt-body">
        {/* ---------------------------------------------------- camera panel */}
        <section className="pt-stage" data-guide="pose-stage">
          {/* Thanh điều khiển camera nằm TRÊN khung video, cùng 1 hàng:
              chọn camera thủ công bên trái + lật trước/sau bên phải. */}
          {!shouldSkipPreparation && (
            <div className="pt-camera-toolbar">
              {cameraDevices.filter((d) => d.deviceId).length > 1 && (
                <label className="pt-camera-toolbar__select">
                  <select
                    value={activeDeviceId || cameraDeviceId || ""}
                    onChange={(e) => {
                      setCameraFacing("user");
                      setCameraDeviceId(e.target.value || null);
                    }}
                    aria-label={t("member.tracking.chooseCamera")}
                  >
                    <option value="">{t("member.tracking.autoCamera")}</option>
                    {cameraDevices.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `${t("member.tracking.camera")} ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="button"
                className="pt-cam-btn"
                onClick={switchCamera}
                aria-label={t("member.tracking.switchCamera")}
                title={t("member.tracking.switchCamera")}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 7h-3l-2-2H9L7 7H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z" />
                  <path d="M15 13a3 3 0 1 1-4.2-2.75" />
                  <path d="M15 10.5V13h-2.5" />
                </svg>
                <span>{t("member.tracking.switchCamera")}</span>
              </button>
            </div>
          )}

          <div className="pt-video-wrap">
            <video
              ref={videoRef}
              className={`pt-video${mirrored ? " is-mirrored" : ""}`}
              muted
              playsInline
            />
            <canvas
              ref={canvasRef}
              className={`pt-canvas${mirrored ? " is-mirrored" : ""}`}
            />

            {/* Badge LIVE + thông số tracking đè trên video. */}
            <div className="pt-stage-overlay-head">
              <span className="pt-live">
                <span className="pt-live-dot" aria-hidden="true" />
                LIVE
              </span>
              <div className="pt-stage-actions">
                <span className="pt-stage-meta">
                  {landmarkCount} landmarks · {fps} FPS
                </span>
              </div>
            </div>
            {/* Tooltip góc khớp bám theo khớp chính (suy ra từ video demo). */}
            {!isHold && reps.angle != null && (
              <span className="pt-joint-tip" ref={jointTipRef}>
                {reps.primaryJoint || "Joint"} {reps.angle}°
              </span>
            )}

            {cameraState !== "on" && shouldSkipPreparation !== true && (
              <div className="pt-overlay pt-overlay--camera" role={cameraState === "loading" ? "status" : "alert"}>
                <p>
                  {cameraState === "loading"
                    ? t("member.tracking.startingCamera")
                    : t(`member.tracking.cameraError.${cameraErrorKind}`, {
                        defaultValue: t("member.tracking.cameraStartError"),
                      })}
                </p>
                {cameraState !== "loading" && (
                  <div className="pt-overlay__actions">
                    <button type="button" className="pt-overlay__btn" onClick={retryCamera}>
                      {t("member.tracking.retryCamera")}
                    </button>
                    <button type="button" className="pt-overlay__btn" onClick={switchCamera}>
                      {t("member.tracking.switchCamera")}
                    </button>
                    <button
                      type="button"
                      className="pt-overlay__btn pt-overlay__btn--primary"
                      onClick={goToUpload}
                    >
                      {t("member.tracking.uploadInstead")}
                    </button>
                  </div>
                )}
              </div>
            )}
            {modelStatus === "loading" && cameraState === "on" && (
              <div className="pt-overlay pt-overlay--soft">
                <p>{t("member.tracking.modelLoading")}</p>
              </div>
            )}

            {isPreparing && cameraState === "on" && videoReady && modelStatus === "ready" && (
              <div className="pt-preparation" role="status" aria-live="polite">
                <span className="pt-preparation__label">
                  {prepText("member.tracking.preparing", "Chuẩn bị", "Get ready")}
                </span>
                <strong className="pt-preparation__count">{prepRemaining}</strong>
                <span className="pt-preparation__hint">
                  {prepText("member.tracking.preparingHint", "Bắt đầu sau khi đếm ngược kết thúc", "Starts when the countdown ends")}
                </span>
              </div>
            )}

            {modelStatus === "error" && (
              <div className="pt-overlay">
                <p>{modelError}</p>
              </div>
            )}

            {/*
              Bài REPS chưa có video demo -> KHÔNG đếm rep được.

              Lý do: khớp chính và biên độ ROM đều suy ra từ video demo.
              Không có demo thì không có gốc so sánh -> bộ đếm sẽ sai.
            */}
            {!isHold && !canTrackReps && demoReference === null && cameraState === "on" && (
              <div className="pt-overlay pt-overlay--soft">
                <p>{t("member.tracking.demoRequiredTitle")}</p>
              </div>
            )}
          </div>
        </section>

        {/* ---------------------------------------------------- stats panel */}
        <aside className="pt-panel" data-guide="pose-panel">
          {/* 1. Tên bài + bộ đếm rep/hold: thứ member liếc nhiều nhất khi tập
              nên đứng đầu panel. Nút bật/tắt coach voice nằm ngay góc phải
              trên khung này để member thấy nó thuộc về bài đang tập. */}
          <section className="pt-card pt-card--metric">
            <div className="pt-card-head">
              <p className="pt-card-label">{primaryMetric.label}</p>
              <VoiceToggleButton className="pt-voice-inline" />
            </div>
            <p className="pt-reps">{primaryMetric.value}</p>
            <p className="pt-set">{primaryMetric.sub}</p>
          </section>

          {/* 2. Nút "Xem video demo" — member xem lại kỹ thuật ngay trong màn tập,
              không cần quay lại màn chi tiết bài tập. */}
          <button
            type="button"
            className="pt-demo-btn"
            data-guide="pose-demo"
            onClick={() => setShowDemoModal(true)}
            aria-label={t("member.tracking.watchDemoAria", { name: config.exerciseName || "" })}
          >
            <span className="pt-demo-btn__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
            <span className="pt-demo-btn__text">
              <strong>{t("member.tracking.watchDemo")}</strong>
              <small>{t("member.tracking.watchDemoHint")}</small>
            </span>
          </button>

          {/* 3. Điểm tư thế + toàn bộ phần còn lại bên dưới. */}
          <section className="pt-card">
            <div className="pt-card-row">
              <p className="pt-card-label">{t("member.tracking.form")}</p>
              <p className={`pt-form-score is-${formTone}`}>
                {hasFormScore ? `${formScore}%` : "--"}
              </p>
            </div>
            <div className="pt-progress">
              <span
                className={`pt-progress-fill is-${formTone}`}
                style={{ width: hasFormScore ? `${formScore}%` : "0%" }}
              />
            </div>
            <p className="pt-tip">
              {activeFeedback
                || (hasFormScore
                  ? t("member.tracking.formTipDefault")
                  : t("member.tracking.formTipNoDemo"))}
            </p>
            {prepRemaining <= 0 && isHold && hold.overTime && (
              <p className="pt-tip pt-tip--warn">
                {t("member.tracking.holdOverTime")}
              </p>
            )}
          </section>

          <div className="pt-metrics">
            <section className="pt-metric">
              <p className="pt-metric-label">
                {isHold ? t("member.tracking.bodyAngle") : t("member.tracking.jointAngle")}
              </p>
              <p className="pt-metric-value">
                {prepRemaining > 0 || smoothedAngle == null ? "--" : smoothedAngle}
                {prepRemaining > 0 || smoothedAngle == null ? "" : "°"}
              </p>
            </section>
            <section className="pt-metric">
              <p className="pt-metric-label">{primaryMetric.secondaryLabel}</p>
              <p className="pt-metric-value">{primaryMetric.secondaryValue}</p>
            </section>
          </div>

          <div className="pt-actions">
            {/* Tạm dừng: ngừng đếm nhưng VẪN Ở MÀN, dữ liệu set được giữ. */}
            <button
              type="button"
              className="pt-btn pt-btn--pause"
              onClick={togglePause}
              title={t("member.tracking.pauseHint")}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
              {running ? t("member.tracking.pause") : t("member.tracking.resume")}
            </button>
            {/* Kết thúc: lưu kết quả rồi RỜI màn (hỏi lại trước để không mất set đang tập). */}
            <button
              type="button"
              className="pt-btn pt-btn--stop"
              onClick={() => setStopOpen(true)}
              title={t("member.tracking.stopHint")}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="6" y="6" width="12" height="12" rx="1.5" />
              </svg>
              {t("member.tracking.endExercise")}
            </button>
          </div>
          <p className="pt-action-hint">
            {running ? t("member.tracking.pauseHint") : t("member.tracking.resumeHint")}
          </p>

          {/* Nút "Continue" -> màn đếm ngược nghỉ ngơi, xong quay lại set sau. */}
          <button type="button" className="pt-continue-btn" onClick={startRest}>
            {t("member.tracking.continue")}
            <span className="pt-continue-btn__hint">
              {currentSetNumber >= config.sets
                ? t("member.tracking.restHintContinue", { seconds: config.restSeconds })
                : t("member.tracking.restHintNextSet", {
                    seconds: config.restSeconds,
                    set: currentSetNumber + 1,
                  })}
            </span>
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M4 10h11M10.5 5.5L15 10l-4.5 4.5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* Nút "Finish" -> lưu kết quả bài này rồi sang bài tiếp theo.
              Chỉ bài cuối cùng mới mở màn kết quả tổng hợp của buổi tập. */}
          <button type="button" className="pt-finish-btn" onClick={finishExercise}>
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M6 4l8 6-8 6V4z" fill="currentColor" />
              <path d="M15 4v12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            {config.nextExercises?.length > 0
              ? t("member.tracking.finishExercise")
              : t("member.tracking.finishWorkout")}
          </button>
        </aside>
      </div>

      {/* Popup xem lại video demo — mở ngay trong màn tập, phiên tập giữ nguyên. */}
      {showDemoModal && (
        <VideoDemoModal
          exercise={{
            name: config.exerciseName || exerciseDetail?.name || "",
            description: exerciseDetail?.description || "",
          }}
          videoSrc={demoVideoSrc}
          onClose={() => setShowDemoModal(false)}
        />
      )}

      {/* Nút "Kết thúc" hỏi lại: kết quả đã tập sẽ được lưu và rời màn. */}
      <ConfirmDialog
        open={stopOpen}
        title={t("member.tracking.endExerciseConfirmTitle")}
        message={t("member.tracking.endExerciseConfirmBody")}
        confirmLabel={t("member.tracking.endExerciseConfirmAction")}
        largeActions
        onCancel={() => setStopOpen(false)}
        onConfirm={() => {
          setStopOpen(false);
          stopSession();
        }}
      />
    </div>
  );
}
