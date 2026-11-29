/**
 * Đếm reps và chấm form cho bài push-up dựa trên landmark từ MediaPipe.
 *
 * - Rep: góc khủyuu đi qua ngưỡng "dưới hết" -> xuống tới ngưỡng "đáy" -> quay
 *   lại ngưỡng "dưới hết" = 1 rep hợp lệ. Không quay lại thì rep đó không sạch.
 * - CHẤM ĐIỂM: 100% theo video demo (demo-based scoring). Không còn công thức
 *   4 thành phần (depth / alignment / control / extension) hay ngưỡng góc
 *   hard-code. Mỗi rep được so sánh với rep demo tương ứng (góc khớp 3D +
 *   đường cong chuyển động DTW).
 * - LỖI FORM: suy ra từ độ lệch của từng khớp so với demo.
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

/** Ngưỡng góc khủyuu (độ) khi tay dưới hết - vượt ngưỡng này là đã khoá. */
const DEFAULT_TOP_ANGLE = 165;

/** Ngưỡng góc khủyuu (độ) ở đáy nửa nhiệt của bài. */
const DEFAULT_BOTTOM_ANGLE = 97;

/** Góc thân (vai-hông-cổ chân) tối thiểu để coi là thân thẳng. */
const DEFAULT_ALIGN_MIN = 165;

/** Ngưỡng visibility tối thiểu để tin landmark. */
const MIN_VISIBILITY = 0.5;

/** Số frame cần giữ ở đáy nửa nhiệt để tính rep sạch. */
const BOTTOM_FRAMES_REQUIRED = 3;

/** Độ lệch góc (độ) để coi là chuyển pha trong máy. */
const PHASE_HYSTERESIS = 12;

/**
 * Độ lệch (độ) cho phép so với ngưỡng đáy khi đếm rep.
 *
 * Vùng này rộng hơn vùng chính xác của "đã đủ sâu" -> một lần xuống nông vẫn
 * được đếm là 1 rep (nhưng điểm form thấp -> không phải rep sạch).
 */
const REP_COUNT_TOLERANCE = 40;

const PHASE = {
  TOP: "top",
  DESCENT: "descent",
  INFLECTION: "inflection",
  ASCENT: "ascent",
};

function isVisible(point) {
  return !!point && (point.visibility ?? 0) >= MIN_VISIBILITY;
}

/**
 * Tìm rule theo khớp trong danh sách rule từ server.
 *
 * @param {Array} formRules
 * @param {string} joint
 * @returns {object|null}
 */
export function findPushUpRule(formRules, joint) {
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
 * Ghi nhận lỗi form của rep vừa hoàn thành — suy ra từ độ lệch so với demo.
 *
 * @param {object} current - ref hiện tại của tracker
 * @param {Array} details - chi tiết độ lệch từ `demoSession.endRep()`
 */
function recordDemoIssues(current, details) {
  const issues = findIssuesFromDetails(details);
  const formIssues = getSetFormIssues(current);
  const issueStats = getSetIssueStats(current);
  for (const detail of issues) {
    const label = t(issueLabelKeyOf(detail.joint));
    formIssues.add(label);
    mergeIssueStat(issueStats, buildIssueStat(detail));
  }
}

/**
 * Lay (hoac tao moi) bo chua loi form cua set dang chay.
 *
 * Loi form duoc luu THEO TUNG SET thay vi gop chung, de khi member chon
 * "lam lai set" thi loi cua lan tap cu o set do bi loai bo va thay bang
 * lan tap moi.
 *
 * @param {object} current - ref hien tai cua tracker
 * @returns {Map<string, object>} map key -> so lieu do
 */
function getSetIssueStats(current) {
  const setNumber = current.setNumber;
  if (!current.setIssueStats.has(setNumber)) {
    current.setIssueStats.set(setNumber, new Map());
  }
  return current.setIssueStats.get(setNumber);
}

/**
 * Lay (hoac tao moi) tap loi form (ten loi) cua set dang chay.
 *
 * @param {object} current - ref hien tai cua tracker
 * @returns {Set<string>}
 */
function getSetFormIssues(current) {
  const setNumber = current.setNumber;
  if (!current.setFormIssues.has(setNumber)) {
    current.setFormIssues.set(setNumber, new Set());
  }
  return current.setFormIssues.get(setNumber);
}

/**
 * @param {object} options
 * @param {number} options.targetReps - so reps muc tieu cua set hien tai
 * @param {number} options.maxSets - tong so set cua bai
 * @param {Array} options.formRules - danh sach rule tu server (ELBOW, HIP)
 * @param {number} options.bottomFramesRequired - so frame o day can giu
 * @param {object} options.demoSession - phien cham diem theo demo (giai doan 7)
 */
export default function usePushUpTracker({
  targetReps = 12,
  maxSets = Infinity,
  formRules = null,
  bottomFramesRequired = BOTTOM_FRAMES_REQUIRED,
  /**
   * Phien cham diem theo demo (giai doan 7).
   *
   * Khi `null` (bai chua duyet dung demo) -> KHONG cham diem theo cong thuc nua:
   * diem cua set la `null` (chua cham duoc) thay vi mot diem gia dinh.
   */
  demoSession = null,
  /**
   * Dung khi set hien tai da dat du `targetReps` lan -> dung dem, khong dem
   * vuot moc (mian tracking tu chuyen sang man nghi).
   */
  capAtTarget = false,
} = {}) {
  const [state, setState] = useState({
    phase: PHASE.TOP,
    reps: 0,
    cleanReps: 0,
    setReps: 0,
    setCleanReps: 0,
    elbowAngle: null,
    bodyAngle: null,
    /** Điểm tư thế của set hiện tại — null khi chưa có demo để so sánh. */
    formScore: null,
    setNumber: 1,
    repsLeft: targetReps,
    /** Set hien tai da dat du so reps muc tieu chua. */
    setComplete: false,
    lastFeedback: "",
    feedbackTone: "good",
    completedSets: [],
    setStartedAt: Date.now(),
  });

  const ref = useRef({
    phase: PHASE.TOP,
    reps: 0,
    cleanReps: 0,
    setReps: 0,
    setCleanReps: 0,
    elbowAngle: null,
    bodyAngle: null,
    totalFrames: 0,
    /** Số frame giữ ở đáy nửa nhiệt (dùng cho chuyển pha). */
    bottomFrames: 0,
    setNumber: 1,
    targetReps,
    maxSets,
    formRules,
    bottomFramesRequired,
    capAtTarget,
    lastFeedback: "",
    feedbackTone: "good",
    completedSets: [],
    setStartedAt: Date.now(),
    /**
     * Loi form va so lieu do TAC THEO TUNG SET (key = so thu tu set).
     *
     * Dung cho "lam lai set": khi member tap lai set N thi loi cua lan tap
     * cu o set N bi thay bang loi cua lan tap moi.
     */
    setFormIssues: new Map(),
    setIssueStats: new Map(),
    /** Phien cham diem theo demo (giai doan 7) — null neu bai chua duyet demo. */
    demoSession,
  });

  useEffect(() => {
    ref.current.formRules = formRules;
  }, [formRules]);

  useEffect(() => {
    ref.current.demoSession = demoSession;
  }, [demoSession]);

  useEffect(() => {
    ref.current.bottomFramesRequired = bottomFramesRequired;
  }, [bottomFramesRequired]);

  useEffect(() => {
    ref.current.capAtTarget = capAtTarget;
  }, [capAtTarget]);

  /**
   * Doc cac nguong tu rule cua server, fallback ve gia tri mac dinh.
   *
   * Hai nguong duoi day dung 2 muc dich khac nhau:
   * - `bottomAngle` (chặt): mốc để coi rep là ĐẠT (dùng cho đếm rep sạch).
   * - `countBottomAngle` (rộng): mốc để coi là ĐÃ XUỐNG (dùng cho đếm rep).
   *
   * Nếu dùng chung một ngưỡng, những lần xuống nông sẽ không được đếm -> member
   * thấy bộ đếm không nhảy. Đếm rộng + chấm chặt là cách các app fitness làm.
   */
  const readThresholds = useCallback((rules) => {
    const elbowRule = findPushUpRule(rules, "ELBOW");
    const alignRule = findPushUpRule(rules, "HIP");
    const topAngle = elbowRule?.angleThreshold ?? DEFAULT_TOP_ANGLE;
    const bottomAngle = elbowRule?.romDepth ?? DEFAULT_BOTTOM_ANGLE;
    // Ngưỡng đếm rep = ngưỡng đạt + dung sai, gọn trong khoảng hợp lý.
    const countBottomAngle = Math.min(
      topAngle - 20,
      bottomAngle + REP_COUNT_TOLERANCE,
    );
    const alignMin = alignRule?.minAngle ?? DEFAULT_ALIGN_MIN;
    return {
      topAngle, bottomAngle, countBottomAngle, alignMin,
    };
  }, []);

  const reset = useCallback((newTargetReps) => {
    const previous = ref.current;
    ref.current = {
      ...previous,
      phase: PHASE.TOP,
      reps: 0,
      cleanReps: 0,
      setReps: 0,
      setCleanReps: 0,
      elbowAngle: null,
      bodyAngle: null,
      totalFrames: 0,
      bottomFrames: 0,
      setNumber: 1,
      targetReps: newTargetReps ?? previous.targetReps,
      lastFeedback: "",
      feedbackTone: "good",
      completedSets: [],
      setStartedAt: Date.now(),
      setFormIssues: new Map(),
      setIssueStats: new Map(),
    };
    setState({
      phase: PHASE.TOP,
      reps: 0,
      cleanReps: 0,
      setReps: 0,
      setCleanReps: 0,
      elbowAngle: null,
      bodyAngle: null,
      formScore: null,
      setNumber: 1,
      repsLeft: ref.current.targetReps,
      setComplete: false,
      lastFeedback: "",
      feedbackTone: "good",
      completedSets: [],
      setStartedAt: Date.now(),
    });
  }, []);

  const nextSet = useCallback((newTargetReps) => {
    const current = ref.current;
    const seconds = Math.round((Date.now() - current.setStartedAt) / 1000);
    const totalSeconds = current.totalFrames > 0 ? Math.max(1, seconds) : seconds;
    // Điểm tư thế của set = điểm so sánh với demo (null khi chưa có demo).
    const demoSetScore = current.demoSession?.takeSetScore();
    const finishedSet = {
      // Số thứ tự set — dùng để ghi đè khi member chọn "làm lại set".
      setNumber: current.setNumber,
      totalReps: current.setReps,
      cleanReps: current.setCleanReps,
      totalSeconds,
      cleanSeconds: totalSeconds,
      formScore: demoSetScore != null ? Math.round(demoSetScore) : null,
    };
    const nextSetNumber = Math.min(current.setNumber + 1, current.maxSets);

    ref.current = {
      ...current,
      phase: PHASE.TOP,
      totalFrames: 0,
      bottomFrames: 0,
      setNumber: nextSetNumber,
      targetReps: newTargetReps ?? current.targetReps,
      lastFeedback: "",
      feedbackTone: "good",
      completedSets: [...current.completedSets, finishedSet],
      setStartedAt: Date.now(),
    };
    setState({
      phase: PHASE.TOP,
      reps: current.reps,
      cleanReps: current.cleanReps,
      setReps: 0,
      setCleanReps: 0,
      elbowAngle: current.elbowAngle,
      bodyAngle: current.bodyAngle,
      formScore: null,
      setNumber: nextSetNumber,
      repsLeft: ref.current.targetReps,
      setComplete: false,
      lastFeedback: "",
      feedbackTone: "good",
    });
  }, []);

  const restore = useCallback((completedSets, newTargetReps, newSetNumber, redoSetNumber) => {
    const sets = Array.isArray(completedSets) ? completedSets : [];
    const current = ref.current;
    const target = newTargetReps ?? current.targetReps;
    const totalReps = sets.reduce((sum, set) => sum + (set.totalReps || 0), 0);
    const cleanReps = sets.reduce((sum, set) => sum + (set.cleanReps || 0), 0);
    const setNumber = Math.min(newSetNumber ?? sets.length + 1, current.maxSets);

    // Member chọn "làm lại set" -> xoá lỗi form của lần tập cũ ở set đó.
    if (redoSetNumber != null) {
      current.setFormIssues.delete(redoSetNumber);
      current.setIssueStats.delete(redoSetNumber);
    }

    // Reset phien cham diem theo demo (giai doan 7) — buffer frame va diem
    // rep cua set CU phai bi xoa, neu giu lai set moi se bi cong them frame
    // cua set truoc va so sanh voi rep demo sai chi so.
    current.demoSession?.reset();

    ref.current = {
      ...current,
      phase: PHASE.TOP,
      totalFrames: 0,
      bottomFrames: 0,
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
      phase: PHASE.TOP,
      reps: totalReps,
      cleanReps,
      setReps: 0,
      setCleanReps: 0,
      elbowAngle: null,
      bodyAngle: null,
      formScore: null,
      setNumber,
      repsLeft: target,
      setComplete: false,
      lastFeedback: "",
      feedbackTone: "good",
    });
  }, []);

  const getSetResults = useCallback((elapsedOverride) => {
    const current = ref.current;
    const results = [...current.completedSets];
    const elapsed = elapsedOverride != null
      ? Math.round(elapsedOverride)
      : Math.round((Date.now() - current.setStartedAt) / 1000);
    const seconds = current.totalFrames > 0 ? Math.max(1, elapsed) : elapsed;
    // Điểm tư thế của set = điểm so sánh với demo (null khi chưa có demo).
    const demoSetScore = current.demoSession?.takeSetScore();
    results.push({
      // Số thứ tự set — dùng để ghi đè khi member chọn "làm lại set".
      setNumber: current.setNumber,
      totalReps: current.setReps,
      cleanReps: current.setCleanReps,
      totalSeconds: seconds,
      cleanSeconds: seconds,
      formScore: demoSetScore != null ? Math.round(demoSetScore) : null,
    });
    return results;
  }, []);

  /**
   * Danh sách lỗi form đã phát hiện — dùng cho màn kết quả.
   *
   * Gộp từ TẤT CẢ các set — mỗi set giữ riêng, nên khi member tập lại set N
   * thì lỗi của lần cũ ở set N bị thay bằng lỗi của lần tập mới.
   */
  const getFormIssues = useCallback(() => {
    const issues = new Set();
    ref.current.setFormIssues.forEach((setIssues) => {
      setIssues.forEach((issue) => issues.add(issue));
    });
    return [...issues];
  }, []);

  /**
   * Số liệu đo chi tiết của các lỗi form — dùng cho màn "Form correction".
   *
   * Gộp theo từng lỗi: giữ giá trị đo "xấu nhất" và cộng dồn số lần xảy ra.
   */
  const getIssueStats = useCallback(
    () => {
      const merged = new Map();
      ref.current.setIssueStats.forEach((setStats) => {
        setStats.forEach((item, key) => {
          const existing = merged.get(key);
          if (!existing) {
            merged.set(key, { ...item });
            return;
          }
          existing.measured = item.direction === "min"
            ? Math.min(existing.measured, item.measured)
            : Math.max(existing.measured, item.measured);
          existing.target = item.target;
          existing.occurrences += item.occurrences;
        });
      });
      return [...merged.values()].map((item) => ({
        ...item,
        label: t(issueLabelKeyOf(item.joint)),
        totalReps: ref.current.reps,
      }));
    },
    [],
  );

  /**
   * Xu ly mot frame landmark.
   *
   * @param {Array} landmarks - 33 diem tu MediaPipe (2D)
   * @param {Array} worldLandmarks - 33 diem 3D (met) cho demo-based scoring
   */
  const onFrame = useCallback((landmarks, worldLandmarks) => {
    const current = ref.current;
    // Gom quy dao 3D cho phien cham diem theo demo (giai doan 7).
    current.demoSession?.pushFrame(worldLandmarks);
    if (!landmarks || landmarks.length < 29) {
      current.lastFeedback = t("member:tracking.feedback.stepIntoFrame");
      current.feedbackTone = "warn";
      setState((prev) => ({ ...prev, lastFeedback: current.lastFeedback, feedbackTone: "warn" }));
      return;
    }

    const lm = landmarks;
    const leftShoulder = lm[POSE_LANDMARKS.LEFT_SHOULDER];
    const rightShoulder = lm[POSE_LANDMARKS.RIGHT_SHOULDER];
    const leftElbow = lm[POSE_LANDMARKS.LEFT_ELBOW];
    const rightElbow = lm[POSE_LANDMARKS.RIGHT_ELBOW];
    const leftWrist = lm[POSE_LANDMARKS.LEFT_WRIST];
    const rightWrist = lm[POSE_LANDMARKS.RIGHT_WRIST];
    const leftHip = lm[POSE_LANDMARKS.LEFT_HIP];
    const rightHip = lm[POSE_LANDMARKS.RIGHT_HIP];
    const leftKnee = lm[POSE_LANDMARKS.LEFT_KNEE];
    const rightKnee = lm[POSE_LANDMARKS.RIGHT_KNEE];
    const leftAnkle = lm[POSE_LANDMARKS.LEFT_ANKLE];
    const rightAnkle = lm[POSE_LANDMARKS.RIGHT_ANKLE];

    const useLeft = (leftElbow?.visibility ?? 0) >= (rightElbow?.visibility ?? 0);
    const shoulder = useLeft ? leftShoulder : rightShoulder;
    const elbow = useLeft ? leftElbow : rightElbow;
    const wrist = useLeft ? leftWrist : rightWrist;
    const hip = useLeft ? leftHip : rightHip;
    const knee = useLeft ? leftKnee : rightKnee;
    const ankle = useLeft ? leftAnkle : rightAnkle;

    if (!isVisible(shoulder) || !isVisible(elbow) || !isVisible(wrist)
      || !isVisible(hip) || !isVisible(knee) || !isVisible(ankle)) {
      current.lastFeedback = t("member:tracking.feedback.stepIntoFrame");
      current.feedbackTone = "warn";
      setState((prev) => ({ ...prev, lastFeedback: current.lastFeedback, feedbackTone: "warn" }));
      return;
    }

    const elbowAngle = angleBetween(shoulder, elbow, wrist);
    if (elbowAngle == null) return;

    // Than thang: goc vai - hong - cot chan.
    const shoulderMid = midpoint(leftShoulder, rightShoulder);
    const hipMid = midpoint(leftHip, rightHip);
    const ankleMid = midpoint(leftAnkle, rightAnkle);
    const bodyAngle = angleBetween(shoulderMid, hipMid, ankleMid);

    current.totalFrames += 1;
    current.elbowAngle = elbowAngle;
    if (bodyAngle != null) current.bodyAngle = Math.round(bodyAngle);

    const {
      topAngle, bottomAngle, countBottomAngle, alignMin,
    } = readThresholds(current.formRules);

    const isTop = elbowAngle >= topAngle - PHASE_HYSTERESIS;
    // Da xuong du (du de dem rep).
    const isBottom = elbowAngle <= countBottomAngle;

    let feedback = current.lastFeedback;
    let tone = current.feedbackTone;

    switch (current.phase) {
      case PHASE.TOP:
        if (!isTop && elbowAngle < topAngle - PHASE_HYSTERESIS) {
          current.phase = PHASE.DESCENT;
        }
        break;

      case PHASE.DESCENT:
        if (isBottom) {
          current.bottomFrames += 1;
          if (current.bottomFrames >= current.bottomFramesRequired) {
            current.phase = PHASE.INFLECTION;
          }
        }
        break;

      case PHASE.INFLECTION:
        if (isBottom) {
          current.bottomFrames += 1;
        } else if (isTop) {
          // Hoan thanh 1 rep: cham diem so voi demo.
          const repResult = current.demoSession?.endRep();
          const isClean = isCleanRep(repResult?.score);
          // Set da dat du so rep muc tieu -> dung dem, khong dem vuot moc.
          const targetReached = current.capAtTarget
            && current.setReps >= current.targetReps;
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
          current.phase = PHASE.ASCENT;
          current.bottomFrames = 0;
          // Ghi loi form suy ra tu do lech so voi demo.
          recordDemoIssues(current, repResult?.details);
        }
        break;

      case PHASE.ASCENT:
        if (isTop) {
          current.phase = PHASE.TOP;
        }
        break;

      default:
        break;
    }

    // Canh bao than khong thang khi dang o day nua nhat.
    //
    // CHI la phan hoi tuc thoi — KHONG quyet dinh diem hay loi form.
    if (
      current.phase === PHASE.INFLECTION
      && bodyAngle != null
      && bodyAngle < alignMin
    ) {
      feedback = t("member:tracking.feedback.braceCore");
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
      elbowAngle: Math.round(elbowAngle),
      bodyAngle: current.bodyAngle,
      formScore: demoSetScore != null ? Math.round(demoSetScore) : null,
      setNumber: current.setNumber,
      repsLeft: Math.max(0, current.targetReps - current.setReps),
      // Set du so rep muc tieu -> mian tracking tu chuyen sang man nghi.
      setComplete: current.setReps >= current.targetReps,
      lastFeedback: feedback,
      feedbackTone: tone,
    });
  }, [readThresholds]);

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
