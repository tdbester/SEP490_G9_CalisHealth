/**
 * Đếm reps và chấm form cho bài squat dựa trên landmark từ MediaPipe.
 *
 * - Rep: góc đầu gối đi qua ngưỡng "đứng thẳng" → xuống dưới ngưỡng "sâu"
 *   → quay lại trên = 1 rep hợp lệ.
 * - CHẤM ĐIỂM: 100% theo video demo (demo-based scoring). Không còn công
 *   thức / ngưỡng góc hard-code cho điểm. Mỗi rep được so sánh với rep demo
 *   tương ứng (góc khớp 3D + đường cong chuyển động DTW).
 * - LỖI FORM: suy ra từ độ lệch của từng khớp so với demo, không dùng
 *   ngưỡng riêng của bài tập.
 * - Ngưỡng góc đếm rep có thể override bằng form rules do Content Manager
 *   khai báo (chỉ dùng để ĐẾM, không dùng để CHẤM ĐIỂM).
 *
 * Hook này thuần tuý về logic, không gọi camera.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import i18n from "../i18n";
import { POSE_LANDMARKS, angleBetween, midpoint } from "./usePoseDetection";
import {
  buildIssueStat,
  findIssuesFromDetails,
  isCleanRep,
  issueLabelKeyOf,
  mergeIssueStat,
} from "../utils/demoFormIssues";

/** Dịch chuỗi phản hồi / lỗi form theo ngôn ngữ hiện tại. */
const t = (key) => i18n.t(key);

/** Góc đầu gối (độ) khi đứng thẳng — trên ngưỡng này coi như đã lên hết. */
const STANDING_ANGLE = 160;
/** Góc đầu gối khi xuống sâu — dưới ngưỡng này coi như đã xuống đủ. */
const DEEP_ANGLE = 100;
/**
 * Cần giữ đủ sâu liên tục bao nhiêu frame mới tính là rep sạch.
 *
 * Mặc định cho luồng camera (~30 fps) -> khoảng 130ms ở đáy.
 * Khi quét video, tần số lấy mẫu thấp hơn nên ngưỡng này được giảm tương ứng
 * (xem `deepFramesRequired` trong options).
 */
const DEEP_FRAMES_REQUIRED = 4;

/**
 * Ngưỡng visibility tối thiểu để tin landmark.
 *
 * MediaPipe đôi khi trả về 33 điểm "ảo" (hallucination) khi khung hình không
 * có người — visibility thấp nhưng vẫn đủ độ dài mảng. Nếu không lọc, các
 * điểm này tạo ra góc đầu gối ngẫu nhiên và đếm reps sai. Dưới ngưỡng này
 * coi như không có người trong khung hình.
 */
const MIN_VISIBILITY = 0.5;

/** Landmark có đủ tin cậy để dùng không. */
function isVisible(point) {
  return !!point && (point.visibility ?? 0) >= MIN_VISIBILITY;
}

/**
 * Tìm rule của một khớp trong danh sách rule từ server.
 *
 * @param {Array} formRules - danh sách rule do server trả về
 * @param {string} joint - tên khớp cần tìm (KNEE | ELBOW | HIP | ...)
 * @returns {object|null} rule tương ứng, null nếu không có
 */
export function findRule(formRules, joint) {
  if (!Array.isArray(formRules)) return null;
  const target = String(joint || "").toUpperCase();
  if (!target) return null;
  return (
    formRules.find(
      (rule) => String(rule?.joint || "").toUpperCase() === target,
    ) || null
  );
}

/**
 * Tìm rule của khớp KNEE — giữ lại để các nơi gọi cũ không bị đổi.
 */
export function findKneeRule(formRules) {
  return findRule(formRules, "KNEE");
}

const PHASE = {
  STANDING: "standing",
  DESCENDING: "descending",
  BOTTOM: "bottom",
  ASCENDING: "ascending",
};

/**
 * Góc thân dưới ngưỡng này thì cảnh báo "ngực gục".
 *
 * CHỈ là phản hồi tức thời cho member — KHÔNG dùng để chấm điểm hay ghi
 * lỗi form (những việc đó do demo quyết định).
 */
const TORSO_WARN_ANGLE = 105;

/**
 * @typedef {object} FormIssueStat
 * @property {string} key      - khoá lỗi (theo khớp: knee | hip | elbow ...)
 * @property {string} label    - nhãn lỗi hiển thị
 * @property {string} joint    - khớp liên quan (HIP | KNEE | ...)
 * @property {number} measured - giá trị đo được (góc độ)
 * @property {number} target   - giá trị mục tiêu (góc độ của demo)
 * @property {number} occurrences - số rep bị lỗi này
 * @property {number} totalReps    - tổng số rep đã đếm
 */

/**
 * Ghi nhận lỗi form của rep vừa hoàn thành — suy ra từ độ lệch so với demo.
 *
 * Mỗi khớp có điểm chấm dưới `CLEAN_JOINT_SCORE` bị ghi thành lỗi kèm số đo
 * (góc đo được vs góc của demo) để màn "Form correction" hiển thị.
 *
 * @param {object} current - ref hiện tại của tracker
 * @param {Array} details - chi tiết độ lệch từ `demoSession.endRep()`
 */
function recordDemoIssues(current, details) {
  const issues = findIssuesFromDetails(details);
  for (const detail of issues) {
    const label = t(issueLabelKeyOf(detail.joint));
    current.formIssues.add(label);
    mergeIssueStat(current.issueStats, buildIssueStat(detail));
  }
}

/**
 * @param {object} options
 * @param {number} options.targetReps - số reps mục tiêu của set hiện tại
 * @param {number} options.maxSets - tổng số set của bài (chặn set counter vượt quá)
 * @param {number} options.deepFramesRequired - số frame phải giữ đủ sâu để tính
 *        rep sạch. Giảm giá trị này khi tần số lấy mẫu thấp hơn (quét video).
 * @param {object} options.demoSession - phiên chấm điểm theo demo (giai đoạn 7)
 */
export default function useSquatTracker({
  targetReps = 12,
  kneeRule = null,
  maxSets = Infinity,
  deepFramesRequired = DEEP_FRAMES_REQUIRED,
  /**
   * Phiên chấm điểm theo demo (giai đoạn 7).
   *
   * Khi bài tập có `has_reference = TRUE`, tracker gom quỹ đạo 3D của người tập
   * vào phiên này và chấm điểm mỗi rep so với rep demo tương ứng.
   *
   * Khi `null` (bài chưa duyệt dùng demo) -> KHÔNG chấm điểm theo công thức
   * nữa: điểm của set là `null` (chưa chấm được) thay vì một điểm giả định.
   */
  demoSession = null,
  /**
   * Dừng đếm khi set hiện tại đã đạt đủ `targetReps` lần.
   *
   * Chỉ bật cho luồng camera trực tiếp: khi member đã làm đủ số rep của set
   * thì hệ thống tự chuyển sang màn nghỉ, không đếm vượt mốc.
   * Luồng quét video (VideoScanPage) để mở vì video có thể chứa nhiều set
   * liên tiếp — cần đếm hết rồi mới tách set.
   */
  capAtTarget = false,
} = {}) {
  const [state, setState] = useState({
    phase: PHASE.STANDING,
    reps: 0,
    cleanReps: 0,
    /** Số reps của set hiện tại (Figma hiển thị "08 / 12 reps · Set 2"). */
    setReps: 0,
    setCleanReps: 0,
    kneeAngle: null,
    /** Điểm tư thế của set hiện tại — null khi chưa có demo để so sánh. */
    formScore: null,
    setNumber: 1,
    repsLeft: targetReps,
    /** Set hiện tại đã đạt đủ số reps mục tiêu chưa. */
    setComplete: false,
    lastFeedback: "",
    feedbackTone: "good",
    completedSets: [],
    setStartedAt: Date.now(),
  });

  // Ref giữ trạng thái để xử lý trong vòng lặp frame mà không re-render.
  const ref = useRef({
    phase: PHASE.STANDING,
    reps: 0,
    cleanReps: 0,
    setReps: 0,
    setCleanReps: 0,
    kneeAngle: null,
    deepFrames: 0,
    totalFrames: 0,
    setNumber: 1,
    targetReps,
    kneeRule,
    deepFramesRequired,
    capAtTarget,
    lastFeedback: "",
    feedbackTone: "good",
    completedSets: [],
    setStartedAt: Date.now(),
    /** Set các lỗi form đã phát hiện — dùng cho màn kết quả. */
    formIssues: new Set(),
    /**
     * Số liệu đo chi tiết của từng lỗi form (màn Form correction).
     * key -> { key, joint, measured, target, direction, occurrences }
     */
    issueStats: new Map(),
    /** Phiên chấm điểm theo demo — null nếu bài chưa duyệt demo. */
    demoSession,
  });

  // Rule có thể đến sau (server trả về bất đồng bộ) -> cập nhật vào ref.
  useEffect(() => {
    ref.current.kneeRule = kneeRule;
  }, [kneeRule]);

  // Ngưỡng "giữ đủ sâu" có thể đổi theo tần số lấy mẫu -> cập nhật vào ref.
  useEffect(() => {
    ref.current.deepFramesRequired = deepFramesRequired;
  }, [deepFramesRequired]);

  // Chế độ dừng ở mốc reps -> cập nhật vào ref.
  useEffect(() => {
    ref.current.capAtTarget = capAtTarget;
  }, [capAtTarget]);

  // Phiên chấm điểm theo demo có thể đến sau -> cập nhật vào ref.
  useEffect(() => {
    ref.current.demoSession = demoSession;
  }, [demoSession]);

  const reset = useCallback((newTargetReps) => {
    ref.current = {
      phase: PHASE.STANDING,
      reps: 0,
      cleanReps: 0,
      setReps: 0,
      setCleanReps: 0,
      kneeAngle: null,
      deepFrames: 0,
      totalFrames: 0,
      setNumber: 1,
      targetReps: newTargetReps ?? ref.current.targetReps,
      kneeRule: ref.current.kneeRule,
      lastFeedback: "",
      feedbackTone: "good",
      completedSets: [],
      setStartedAt: Date.now(),
      formIssues: new Set(),
      issueStats: new Map(),
      demoSession: ref.current.demoSession,
    };
    setState({
      phase: PHASE.STANDING,
      reps: 0,
      cleanReps: 0,
      setReps: 0,
      setCleanReps: 0,
      kneeAngle: null,
      formScore: null,
      setNumber: 1,
      repsLeft: ref.current.targetReps,
      setComplete: false,
      lastFeedback: "",
      feedbackTone: "good",
    });
  }, []);

  /**
   * Bắt đầu set mới (sau khi nghỉ) — giữ tổng reps của bài để hiển thị.
   * Set vừa rồi được ghi vào completedSets để gửi lên server.
   *
   * Set number không vượt quá `maxSets` — khi member bấm Continue nhiều lần
   * (kể cả khi hệ thống không nhận được frame nào) thì bộ đếm vẫn dừng ở
   * set cuối cùng thay vì tăng vô hạn.
   */
  const nextSet = useCallback((newTargetReps) => {
    const current = ref.current;
    const seconds = Math.round((Date.now() - current.setStartedAt) / 1000);
    const totalSeconds = current.totalFrames > 0 ? Math.max(1, seconds) : seconds;
    // Điểm tư thế của set = điểm so sánh với demo (null khi chưa có demo).
    const demoSetScore = current.demoSession?.takeSetScore();
    const finishedSet = {
      setNumber: current.setNumber,
      totalReps: current.setReps,
      cleanReps: current.setCleanReps,
      totalSeconds,
      cleanSeconds: totalSeconds,
      formScore: demoSetScore != null ? Math.round(demoSetScore) : null,
    };

    const nextSetNumber = Math.min(current.setNumber + 1, maxSets);

    ref.current = {
      ...current,
      phase: PHASE.STANDING,
      deepFrames: 0,
      totalFrames: 0,
      setNumber: nextSetNumber,
      targetReps: newTargetReps ?? current.targetReps,
      lastFeedback: "",
      feedbackTone: "good",
      completedSets: [...current.completedSets, finishedSet],
      setStartedAt: Date.now(),
    };
    setState({
      phase: PHASE.STANDING,
      reps: current.reps,
      cleanReps: current.cleanReps,
      setReps: 0,
      setCleanReps: 0,
      kneeAngle: current.kneeAngle,
      formScore: null,
      setNumber: nextSetNumber,
      repsLeft: (newTargetReps ?? current.targetReps) - 0,
      setComplete: false,
      lastFeedback: "",
      feedbackTone: "good",
    });
  }, [maxSets]);

  /**
   * Khôi phục các set đã hoàn thành khi member quay lại từ màn nghỉ ngơi.
   *
   * @param {Array} completedSets - các set đã xong, mỗi set gồm
   *        { totalReps, cleanReps, totalSeconds, cleanSeconds }
   * @param {number} [newTargetReps] - số reps mục tiêu của set tiếp theo
   * @param {number} [newSetNumber] - số thứ tự của set tiếp theo (do màn
   *        tracking truyền xuống — không suy ra từ độ dài mảng vì member có
   *        thể bấm Continue nhiều lần mà hệ thống không nhận được lần tập nào)
   */
  const restore = useCallback((completedSets, newTargetReps, newSetNumber) => {
    const sets = Array.isArray(completedSets) ? completedSets : [];
    const current = ref.current;
    const target = newTargetReps ?? current.targetReps;
    const totalReps = sets.reduce((sum, set) => sum + (set.totalReps || 0), 0);
    const cleanReps = sets.reduce((sum, set) => sum + (set.cleanReps || 0), 0);
    // Set number không vượt quá maxSets.
    const setNumber = Math.min(newSetNumber ?? sets.length + 1, maxSets);
    // Reset phiên chấm điểm theo demo — buffer frame và điểm rep của set CŨ
    // phải bị xoá, nếu giữ lại set mới sẽ bị cộng thêm frame của set trước
    // và so sánh với rep demo sai chỉ số.
    current.demoSession?.reset();
    ref.current = {
      ...current,
      phase: PHASE.STANDING,
      deepFrames: 0,
      totalFrames: 0,
      reps: totalReps,
      cleanReps,
      setReps: 0,
      setCleanReps: 0,
      setNumber,
      targetReps: target,
      completedSets: sets,
      lastFeedback: "",
      feedbackTone: "good",
      setStartedAt: Date.now(),
    };
    setState({
      phase: PHASE.STANDING,
      reps: totalReps,
      cleanReps,
      setReps: 0,
      setCleanReps: 0,
      kneeAngle: null,
      formScore: null,
      setNumber,
      repsLeft: target,
      setComplete: false,
      lastFeedback: "",
      feedbackTone: "good",
    });
  }, [maxSets]);

  /**
   * Lấy kết quả tất cả set đã hoàn thành (bao gồm set đang tập dở).
   *
   * @param {number} [elapsedOverride] - thời lượng thực tế của set (giây). Khi
   *        quét video thì thời lượng phải lấy theo thời lượng video, không phải
   *        thời gian thực đã trôi qua lúc quét.
   * @returns {Array<{ totalReps: number, cleanReps: number, totalSeconds: number, cleanSeconds: number }>}
   */
  const getSetResults = useCallback((elapsedOverride) => {
    const current = ref.current;
    const results = [...current.completedSets];
    const elapsed =
      elapsedOverride != null
        ? Math.round(elapsedOverride)
        : Math.round((Date.now() - current.setStartedAt) / 1000);
    // Set chạy dưới 1 giây vẫn phải ghi nhận ít nhất 1 giây để server
    // không từ chối dữ liệu (bài HOLD cần thời lượng > 0).
    const seconds = current.totalFrames > 0 ? Math.max(1, elapsed) : elapsed;
    // Điểm tư thế của set = điểm so sánh với demo (null khi chưa có demo).
    const demoSetScore = current.demoSession?.takeSetScore();
    results.push({
      setNumber: current.setNumber,
      totalReps: current.setReps,
      cleanReps: current.setCleanReps,
      totalSeconds: seconds,
      cleanSeconds: seconds,
      formScore: demoSetScore != null ? Math.round(demoSetScore) : null,
    });
    return results;
  }, []);

  /** Danh sách lỗi form đã phát hiện — dùng cho màn kết quả. */
  const getFormIssues = useCallback(() => [...ref.current.formIssues], []);

  /**
   * Số liệu đo chi tiết của các lỗi form — dùng cho màn "Form correction".
   * @returns {FormIssueStat[]}
   */
  const getIssueStats = useCallback(
    () =>
      [...ref.current.issueStats.values()].map((item) => ({
        ...item,
        label: t(issueLabelKeyOf(item.joint)),
        totalReps: ref.current.reps,
      })),
    [],
  );

  /**
   * Xử lý một frame landmark.
   * @param {Array} landmarks - 33 điểm từ MediaPipe
   * @param {Array} worldLandmarks - 33 điểm 3D (mét) cho demo-based scoring
   */
  const onFrame = useCallback((landmarks, worldLandmarks) => {
    const current = ref.current;

    // Gom quỹ đạo 3D cho phiên chấm điểm theo demo (giai đoạn 7).
    current.demoSession?.pushFrame(worldLandmarks);

    if (!landmarks || landmarks.length < 29) {
      // Không thấy người trong khung -> báo "bước vào khung hình".
      current.lastFeedback = t("member:tracking.feedback.stepIntoFrame");
      current.feedbackTone = "warn";
      setState((prev) => ({ ...prev, lastFeedback: current.lastFeedback, feedbackTone: "warn" }));
      return;
    }

    const lm = landmarks;
    const leftHip = lm[POSE_LANDMARKS.LEFT_HIP];
    const rightHip = lm[POSE_LANDMARKS.RIGHT_HIP];
    const leftKnee = lm[POSE_LANDMARKS.LEFT_KNEE];
    const rightKnee = lm[POSE_LANDMARKS.RIGHT_KNEE];
    const leftAnkle = lm[POSE_LANDMARKS.LEFT_ANKLE];
    const rightAnkle = lm[POSE_LANDMARKS.RIGHT_ANKLE];

    // Chọn chân có visibility cao hơn để góc đầu gối ổn định hơn.
    const useLeft = (leftKnee?.visibility ?? 0) >= (rightKnee?.visibility ?? 0);
    const knee = useLeft ? leftKnee : rightKnee;
    const hip = useLeft ? leftHip : rightHip;
    const ankle = useLeft ? leftAnkle : rightAnkle;

    // Không đủ tin cậy -> coi như không có người, không tính rep.
    if (!isVisible(knee) || !isVisible(hip) || !isVisible(ankle)) {
      current.lastFeedback = t("member:tracking.feedback.stepIntoFrame");
      current.feedbackTone = "warn";
      setState((prev) => ({ ...prev, lastFeedback: current.lastFeedback, feedbackTone: "warn" }));
      return;
    }

    const kneeAngle = angleBetween(hip, knee, ankle);
    if (kneeAngle == null) return;

    const shoulderMid = midpoint(lm[POSE_LANDMARKS.LEFT_SHOULDER], lm[POSE_LANDMARKS.RIGHT_SHOULDER]);
    const hipMid = midpoint(leftHip, rightHip);
    // Góc thân: đứng thẳng ~180°, gật ngang ~90°. Dùng để cảnh báo lưng.
    const torsoAngle = angleBetween(shoulderMid, hipMid, midpoint(knee, ankle));

    current.totalFrames += 1;
    current.kneeAngle = kneeAngle;

    // Ngưỡng có thể override bằng form rule do Content Manager khai báo.
    // CHỈ dùng để ĐẾM rep, KHÔNG dùng để chấm điểm.
    const rule = current.kneeRule;
    // rom_depth la goc DO (khong phai phan tram ROM) -> lay thang gia tri tu rule.
    const deepAngle = rule?.romDepth != null ? rule.romDepth : DEEP_ANGLE;
    const standingAngle = rule?.angleThreshold != null
      ? Math.min(180, Math.max(deepAngle + 30, rule.angleThreshold))
      : STANDING_ANGLE;

    const isDeep = kneeAngle <= deepAngle;
    const isStanding = kneeAngle >= standingAngle;

    // Số frame cần giữ đủ sâu để tính rep sạch (phụ thuộc tần số lấy mẫu).
    const deepRequired = current.deepFramesRequired || DEEP_FRAMES_REQUIRED;

    let feedback = current.lastFeedback;
    let tone = current.feedbackTone;

    /**
     * Set đã đạt đủ số rep mục tiêu chưa.
     *
     * Khi bật `capAtTarget`, member làm đủ số rep của set thì bộ đếm dừng lại
     * — không đếm vượt mốc — để màn tracking tự chuyển sang màn nghỉ.
     */
    const targetReached = current.capAtTarget
      && current.setReps >= current.targetReps;

    switch (current.phase) {
      case PHASE.STANDING:
        if (!isStanding && kneeAngle < standingAngle - 12) {
          current.phase = PHASE.DESCENDING;
        }
        break;

      case PHASE.DESCENDING:
        if (isDeep) {
          current.deepFrames += 1;
          if (current.deepFrames >= deepRequired) {
            current.phase = PHASE.BOTTOM;
          }
        } else if (isStanding) {
          // Đi lên lại mà chưa chạm ngưỡng "sâu" -> vẫn tính 1 rep,
          // nhưng không sạch (độ sâu không đạt).
          if (!targetReached) {
            current.reps += 1;
            current.setReps += 1;
          }
          // Chấm rep so với demo -> điểm rep + chi tiết độ lệch theo khớp.
          const shallowResult = current.demoSession?.endRep();
          recordDemoIssues(current, shallowResult?.details);
          feedback = t("member:tracking.feedback.shallowRep");
          tone = "warn";
          current.phase = PHASE.STANDING;
          current.deepFrames = 0;
        }
        break;

      case PHASE.BOTTOM:
        if (isDeep) current.deepFrames += 1;
        if (isStanding) {
          // Hoàn thành 1 rep: chấm điểm so với demo.
          const repResult = current.demoSession?.endRep();
          const isClean = isCleanRep(repResult?.score);
          if (!targetReached) {
            current.reps += 1;
            current.setReps += 1;
            if (isClean) {
              current.cleanReps += 1;
              current.setCleanReps += 1;
              feedback = t("member:tracking.feedback.goodRep");
              tone = "good";
            } else {
              feedback = t("member:tracking.feedback.shallowRep");
              tone = "warn";
            }
          }
          current.phase = PHASE.ASCENDING;
          current.deepFrames = 0;
          recordDemoIssues(current, repResult?.details);
        }
        break;

      case PHASE.ASCENDING:
        if (isStanding) current.phase = PHASE.STANDING;
        break;

      default:
        break;
    }

    // Cảnh báo lưng gật khi đang ở đáy nửa nhiều.
    //
    // Lưu ý: ngưỡng cảnh báo này CHỈ để nhắc member trong lúc tập, KHÔNG
    // quyết định điểm hay lỗi form — những việc đó do demo quyết định.
    if (
      current.phase === PHASE.BOTTOM
      && torsoAngle != null
      && torsoAngle < TORSO_WARN_ANGLE
      && feedback !== t("member:tracking.feedback.chestUp")
    ) {
      feedback = t("member:tracking.feedback.chestUp");
      tone = "warn";
    }

    current.lastFeedback = feedback;
    current.feedbackTone = tone;

    // Điểm tư thế của set = điểm so sánh với demo.
    // Chưa có demo -> null (chưa chấm được), KHÔNG dùng điểm giả định.
    const demoSetScore = current.demoSession?.peekSetScore();

    setState({
      phase: current.phase,
      reps: current.reps,
      cleanReps: current.cleanReps,
      setReps: current.setReps,
      setCleanReps: current.setCleanReps,
      kneeAngle: Math.round(kneeAngle),
      formScore: demoSetScore != null ? Math.round(demoSetScore) : null,
      setNumber: current.setNumber,
      repsLeft: Math.max(0, current.targetReps - current.setReps),
      // Set đủ số rep mục tiêu -> màn tracking tự chuyển sang màn nghỉ.
      setComplete: current.setReps >= current.targetReps,
      lastFeedback: feedback,
      feedbackTone: tone,
    });
  }, []);

  return {
    state,
    onFrame,
    reset,
    nextSet,
    restore,
    getSetResults,
    getFormIssues,
    getIssueStats,
  };
}
