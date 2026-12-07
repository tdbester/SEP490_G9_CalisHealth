/**
 * Đếm rep THỐNG NHẤT cho mọi bài tập (squat, push-up, pull-up, dip, ...).
 *
 * TRƯỚC ĐÂY hệ thống có 2 tracker riêng (`useSquatTracker` đo góc đầu gối,
 * `usePushUpTracker` đo góc khuỷu tay) với ngưỡng góc hard-code. Cả hai đều
 * bị loại bỏ: mọi bài tập giờ dùng CHUNG tracker này.
 *
 * NGUYÊN TẮC MỚI
 *   - KHÔNG có công thức riêng theo từng bài tập.
 *   - KHÔNG có ngưỡng góc hard-code.
 *   - Mọi thứ suy ra từ VIDEO DEMO:
 *       1) Khop chinh (`primaryJoint`) = khop có biên độ ROM lớn nhất trong demo.
 *       2) Ngưỡng ROM (`topAngle` / `bottomAngle`) = trung bình biên độ của khop
 *          chính qua cac rep cua demo.
 *   - Rep được đếm bằng máy trạng thái (TOP -> DESCENT -> BOTTOM -> ASCENT),
 *     dùng vị trí trong biên độ ROM làm "đồng hồ" (0 = sâu nhất, 1 = cao nhất).
 *   - CHẤM ĐIỂM: so sánh trực tiếp với demo (giai đoạn 7) — không công thức.
 *
 * YÊU CẦU BẮT BUỘC
 *   Bài tập PHẢI có video demo (`demoReference.hasReference`). Không có demo
 *   thì không xác định được khop chinh / biên độ ROM -> KHÔNG THỂ đếm rep
 *   đáng tin cậy -> tracker báo "cần video demo" và không đếm.
 *
 * Hook này thuần tuý về logic, không gọi camera.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import i18n from "../i18n";
import { jointAngle3D, normalizeFrame } from "../utils/pose3d";
import { groupRepsByIndex } from "../utils/demoScoringSession";
import { REP_TUNING } from "../utils/trackingTuning";
import {
  buildIssueStat,
  findIssuesFromDetails,
  isCleanRep,
  issueLabelKeyOf,
  mergeIssueStat,
} from "../utils/demoFormIssues";

/** Dịch chuỗi i18n theo ngôn ngữ hiện tại. */
const t = (key) => i18n.t(key);

/**
 * Biên độ ROM tối thiểu (độ) để coi là khop "biến động thật sự".
 *
 * Nếu thấp hơn, khả năng cao video demo không phải bài đếm rep (ví dụ: bài
 * HOLD, hoặc video quá ngắn) -> không đủ cơ sở để đếm rep.
 */
const MIN_ROM_DEGREE = REP_TUNING.minRomDegree;

/**
 * Số frame liên tiếp phải nằm ở vùng sâu (đáy ROM) để coi là rep "đạt".
 *
 * Camera thường chạy ~30 fps -> ~100ms giữ đáy. Giảm giá trị này khi tần số
 * lấy mẫu thấp hơn (quay video -> xem `deepFramesRequired`).
 */
const DEEP_FRAMES_REQUIRED = REP_TUNING.deepFramesRequired;

/**
 * Ngưỡng chuyển pha (tính theo tỉ lệ biên độ ROM).
 *
 * - `TOP_THRESHOLD` (0.75): từ đáy lên tới 75% biên độ -> coi là đã về đỉnh.
 * - `DESCENT_THRESHOLD` (0.6): rời khỏi đỉnh -> bắt đầu đi xuống.
 * - `BOTTOM_THRESHOLD` (0.3): xuống tới 30% biên độ -> coi là đáy.
 *
 * Vùng giữa (hysteresis) tránh việc rung đầu cơ làm đếm rep sai.
 *
 * Vì sao `DESCENT_THRESHOLD` (0.6) thấp hơn `TOP_THRESHOLD` (0.75):
 * nếu chỉ cần lệch khỏi đỉnh một chút là bắt đầu đếm, thì chỉ cần run tay
 * hay đổi tư thế nhẹ cũng sinh ra "rep". Ngưỡng 0.6 đòi hỏi người tập thực sự
 * hạ khớp xuống đáng kể mới coi là một chu kỳ.
 *
 * Tất cả ngưỡng nằm trong `utils/trackingTuning.js` -> sửa 1 chỗ cho cả hệ
 * thống.
 */
const TOP_THRESHOLD = REP_TUNING.topThreshold;
const DESCENT_THRESHOLD = REP_TUNING.descentThreshold;
const BOTTOM_THRESHOLD = REP_TUNING.bottomThreshold;
/** Khi đang ở đáy, phải vượt lên trên ngưỡng này mới tính là đã hồi. */
const ASCENT_CONFIRM_THRESHOLD = REP_TUNING.ascentConfirmThreshold;

/**
 * He so lam muot EMA tren goc khop chinh.
 *
 * 0.6 = can bang: rung 1 frame duoc san bang, dinh/day van duoc toi bang
 * trong ~2 frame (khong tre pha). Xem `smoothAngle`.
 */
const SMOOTHING_ALPHA = REP_TUNING.smoothingAlpha;

/**
 * Nguong chuyen dong duoc coi la "that" -> snap sang goc moi ngay (khong tre).
 *
 * Xem `smoothAngle`: giá trị này phải lớn hơn nhiễu MediaPipe (±2-3 độ) nhưng
 * nhỏ hơn biên độ ROM của bài (thường 30-90 độ).
 */
const SNAP_THRESHOLD = REP_TUNING.snapThreshold;

const PHASE = {
  TOP: "top",
  DESCENT: "descent",
  BOTTOM: "bottom",
  ASCENT: "ascent",
};

/**
 * Chuẩn hóa tên khop (KNEE / Elbow / ... -> KNEE).
 *
 * @param {string} joint
 * @returns {string}
 */
function normalizeJoint(joint) {
  return String(joint || "").toUpperCase();
}

/**
 * Tính "hồ sơ ROM" của bài tập từ cac rep cua video demo.
 *
 * Mỗi khop trong demo co:
 *   - `topAngle`    = goc lon nhat trong rep (the duoi -> khop duoi / khop gap)
 *   - `bottomAngle` = goc nho nhat trong rep (the tren -> khop gap)
 *   - `avgAngle`    = goc trung binh
 *
 * Bien do ROM cua khop = |topAngle - bottomAngle|. Khop chinh la khop co bien
 * do LON NHAT trung binh qua cac rep -> chinh la khop "di chuyen" khi thuc hien
 * bai tap (dau goi cho squat, khuỷu tay cho push-up, vai cho pull-up...).
 *
 * @param {Array} reps - rep cua demo (output cua `groupRepsByIndex`)
 * @returns {{
 *   primaryJoint: string|null,
 *   topAngle: number|null,
 *   bottomAngle: number|null,
 *   romDegree: number,
 *   inverted: boolean,
 *   repCount: number,
 * }}
 */
export function deriveRepProfile(reps) {
  const list = Array.isArray(reps) ? reps : [];
  const empty = {
    primaryJoint: null,
    topAngle: null,
    bottomAngle: null,
    romDegree: 0,
    inverted: false,
    repCount: 0,
  };
  if (!list.length) return empty;

  // Gom theo khop: joint -> danh sach { topAngle, bottomAngle } cua cac rep.
  const byJoint = new Map();
  for (const rep of list) {
    const joints = rep?.joints || {};
    for (const [joint, entry] of Object.entries(joints)) {
      const name = normalizeJoint(joint);
      const top = Number(entry?.topAngle);
      const bottom = Number(entry?.bottomAngle);
      if (!name || !Number.isFinite(top) || !Number.isFinite(bottom)) continue;
      if (!byJoint.has(name)) byJoint.set(name, []);
      byJoint.get(name).push({ topAngle: top, bottomAngle: bottom });
    }
  }
  if (!byJoint.size) return empty;

  // Chon khop co bien do ROM trung binh lon nhat.
  let primaryJoint = null;
  let bestRom = -1;
  for (const [joint, entries] of byJoint.entries()) {
    const rom =
      entries.reduce(
        (sum, entry) => sum + Math.abs(entry.topAngle - entry.bottomAngle),
        0,
      ) / entries.length;
    if (rom > bestRom) {
      bestRom = rom;
      primaryJoint = joint;
    }
  }
  if (!primaryJoint || bestRom < MIN_ROM_DEGREE) {
    // Bien do qua nho -> khong du tin cay de suy ra bien do ROM.
    return { ...empty, repCount: list.length };
  }

  const entries = byJoint.get(primaryJoint);
  const topAngle =
    entries.reduce((sum, entry) => sum + entry.topAngle, 0) / entries.length;
  const bottomAngle =
    entries.reduce((sum, entry) => sum + entry.bottomAngle, 0) / entries.length;

  // "inverted" = goc cua khop GIAM khi di chuyen (vi du: khuỷu tay coi chung
  // trong push-up: khi xuong thi goc khuỷu TANG; nhung bai nhu "hip hinge"
  // thi goc hip co the giam). Chu hoa hoa goc de moi chiều di chuyen duoc
  // quy ve mot truc: 0 = day nhat, 1 = cao nhat.
  const inverted = topAngle < bottomAngle;

  return {
    primaryJoint,
    topAngle,
    bottomAngle,
    romDegree: Math.abs(topAngle - bottomAngle),
    inverted,
    repCount: list.length,
  };
}

/**
 * Lam muot goc bang bo loc EMA + "snap" (bo loi rung nho, giu chuyen dong lon).
 *
 * MediaPipe rung khá mạnh ở các khớp gần camera (+/-2-3 độ). Với biên độ
 * ROM nho (vd 30 độ) thì rung do du de lam "progress" nhay qua nhay lai cac
 * nguong -> dem sai rep (1 rep thanh 2, hoac khong dem rep nao).
 *
 * Vì sao KHONG dung loc trung vi:
 *   Loc trung vi loi mất DINH DIEM (dinh va day) — ma dinh/day chinh la thu
 *   tracker can phat hien de biet da cham day ROM chua.
 *
 * Vì sao KHONG dung EMA thuan:
 *   EMA lam tre pha. Mot rep nhanh (xuong day ROI trong 2-3 frame) se khong
 *   bao gio cham day ROM -> rep bi tinh la "nông" (khong sach) hoac mat
 *   luon.
 *
 * Giai phap: EMA cho nhung chuyen dong NHO ( rung ), nhưng khi thay doi lon
 * (> `snapThreshold`) thi "snap" thang sang goc moi — vi day la chuyen dong
 * that cua nguoi tap, khong phai nhieu.
 *
 * @param {number|null} previous - goc da lam muot truoc do
 * @param {number} current - goc moi do duoc
 * @param {number} alpha - he so lam muot (0..1)
 * @param {number} snapThreshold - nguong chuyen dong duoc coi la "that"
 * @returns {number} goc da lam muot
 */
export function smoothAngle(previous, current, alpha = 0.6, snapThreshold = 10) {
  if (!Number.isFinite(current)) return previous;
  if (previous == null || !Number.isFinite(previous)) return current;
  const delta = current - previous;
  // Chuyen dong lon -> chuyen sang ngay (khong tre).
  if (Math.abs(delta) > snapThreshold) return current;
  const a = Math.max(0.05, Math.min(1, alpha));
  return previous + a * delta;
}

/**
 * Quy doi goc hien tai ve vi tri trong bien do ROM (0..1).
 *
 * - 1.0 = o dinh ROM (giống moc cao nhat cua demo).
 * - 0.0 = o day ROM (giống moc thap nhat cua demo).
 *
 * @param {number} angle - goc do hien tai
 * @param {number} topAngle - moc cao nhat cua demo
 * @param {number} bottomAngle - moc thap nhat cua demo
 * @returns {number|null} null khi khong tinh duoc
 */
export function romProgress(angle, topAngle, bottomAngle) {
  if (angle == null || !Number.isFinite(angle)) return null;
  if (topAngle == null || bottomAngle == null) return null;
  const span = topAngle - bottomAngle;
  if (!Number.isFinite(span) || Math.abs(span) < 1e-6) return null;
  const progress = (angle - bottomAngle) / span;
  return Math.max(0, Math.min(1, progress));
}

/**
 * Ghi nhan loi form cua rep vua hoan thanh -> suy ra tu do lech so voi demo.
 *
 * @param {object} current - ref hien tai cua tracker
 * @param {Array} details - chi tiet do lech tu `demoSession.endRep()`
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
 * @param {number} options.targetReps - so reps muc tieu cua set hien tai
 * @param {number} options.maxSets - tong so set (chuyen set counter vuot qua)
 * @param {number} options.deepFramesRequired - so frame phai giu o day ROM
 * @param {object} options.demoReference - du lieu demo tu server
 *        (`{ hasReference, reps, frames, demoScore }`)
 * @param {object} options.demoSession - phien cham diem theo demo (giai doan 7)
 * @param {boolean} options.capAtTarget - dung dem khi dat muc tieu reps
 */
export default function useRepsTracker({
  targetReps = 12,
  maxSets = Infinity,
  deepFramesRequired = DEEP_FRAMES_REQUIRED,
  demoReference = null,
  demoSession = null,
  capAtTarget = false,
} = {}) {
  /**
   * Ho so ROM suy ra tu video demo.
   *
   * `null` khi bai tap chua co demo -> tracker khong the dem rep.
   */
  const profile = useMemo(() => {
    if (!demoReference?.hasReference) return null;
    const derived = deriveRepProfile(groupRepsByIndex(demoReference?.reps));
    if (!derived.primaryJoint) return null;
    return derived;
  }, [demoReference]);

  /** Bai tap co the dem rep khong? */
  const canTrack = !!profile;

  const [state, setState] = useState({
    phase: PHASE.TOP,
    reps: 0,
    cleanReps: 0,
    /** So reps cua set hien tai. */
    setReps: 0,
    setCleanReps: 0,
    /** Goc cua khop chinh hien tai (do) — null khi chua do duoc. */
    angle: null,
    /** Ten khop chinh suy ra tu demo (KNEE | ELBOW | ...). */
    primaryJoint: profile?.primaryJoint ?? null,
    /** Diem tu the cua set hien tai — null khi chua cham duoc. */
    formScore: null,
    setNumber: 1,
    repsLeft: targetReps,
    /** Set hien tai da du so reps muc tieu chua. */
    setComplete: false,
    lastFeedback: "",
    lastFeedbackKey: "",
    feedbackTone: "good",
    completedSets: [],
    setStartedAt: Date.now(),
  });

  // Ref giu trang thai trong vong lap frame (khong re-render).
  const ref = useRef({
    phase: PHASE.TOP,
    reps: 0,
    cleanReps: 0,
    setReps: 0,
    setCleanReps: 0,
    angle: null,
    deepFrames: 0,
    totalFrames: 0,
    setNumber: 1,
    targetReps,
    deepFramesRequired,
    capAtTarget,
    /** Góc khớp chính đã làm mượt (EMA) — dùng để tính vị trí trong ROM. */
    smoothedAngle: null,
    lastFeedback: "",
    lastFeedbackKey: "",
    feedbackTone: "good",
    completedSets: [],
    setStartedAt: Date.now(),
    /** Set cac loi form phat hien — dung cho man "Form correction". */
    formIssues: new Set(),
    /** So lieu do chi tiet cua tung loi (key -> {...}). */
    issueStats: new Map(),
    demoSession,
    profile,
  });

  // Nguong "giu o day" co the den sau -> cap nhat vao ref.
  useEffect(() => {
    ref.current.deepFramesRequired = deepFramesRequired;
  }, [deepFramesRequired]);

  // Chi dung dem khi dat muc tieu reps -> cap nhat vao ref.
  useEffect(() => {
    ref.current.capAtTarget = capAtTarget;
  }, [capAtTarget]);

  // Phien cham diem theo demo co the den sau -> cap nhat vao ref.
  useEffect(() => {
    ref.current.demoSession = demoSession;
  }, [demoSession]);

  // Ho so ROM thay doi (doi bai tap) -> cap nhat vao ref.
  useEffect(() => {
    ref.current.profile = profile;
  }, [profile]);

  const reset = useCallback((newTargetReps) => {
    const previous = ref.current;
    ref.current = {
      ...previous,
      phase: PHASE.TOP,
      reps: 0,
      cleanReps: 0,
      setReps: 0,
      setCleanReps: 0,
      angle: null,
      deepFrames: 0,
      totalFrames: 0,
      setNumber: 1,
      targetReps: newTargetReps ?? previous.targetReps,
      smoothedAngle: null,
      lastFeedback: "",
      lastFeedbackKey: "",
      feedbackTone: "good",
      completedSets: [],
      setStartedAt: Date.now(),
      formIssues: new Set(),
      issueStats: new Map(),
    };
    setState({
      phase: PHASE.TOP,
      reps: 0,
      cleanReps: 0,
      setReps: 0,
      setCleanReps: 0,
      angle: null,
      primaryJoint: previous.profile?.primaryJoint ?? null,
      formScore: null,
      setNumber: 1,
      repsLeft: ref.current.targetReps,
      setComplete: false,
      lastFeedback: "",
      lastFeedbackKey: "",
      feedbackTone: "good",
    });
  }, []);

  /**
   * Bat dau set moi (sau khi nghi) -> set vua roi duoc ghi vao completedSets.
   */
  const nextSet = useCallback((newTargetReps) => {
    const current = ref.current;
    const seconds = Math.round((Date.now() - current.setStartedAt) / 1000);
    const totalSeconds = current.totalFrames > 0 ? Math.max(1, seconds) : seconds;
    // Diem tu the cua set = diem so sanh voi demo (null khi chua co demo).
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
      phase: PHASE.TOP,
      deepFrames: 0,
      totalFrames: 0,
      setNumber: nextSetNumber,
      targetReps: newTargetReps ?? current.targetReps,
      smoothedAngle: null,
      lastFeedback: "",
      lastFeedbackKey: "",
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
      angle: current.angle,
      primaryJoint: current.profile?.primaryJoint ?? null,
      formScore: null,
      setNumber: nextSetNumber,
      repsLeft: newTargetReps ?? current.targetReps,
      setComplete: false,
      lastFeedback: "",
      lastFeedbackKey: "",
      feedbackTone: "good",
    });
  }, [maxSets]);

  /**
   * Khoi phuc cac set da hoan thanh khi member quay lai man nghi giua nghi.
   *
   * @param {Array} completedSets - cac set da xong
   * @param {number} [newTargetReps] - so reps muc tieu cua set tiep theo
   * @param {number} [newSetNumber] - so thu tu set thuc te tiep theo
   * @param {number} [redoSetNumber] - set dang lam lai (neu co)
   */
  const restore = useCallback(
    (completedSets, newTargetReps, newSetNumber, redoSetNumber) => {
      const sets = Array.isArray(completedSets) ? completedSets : [];
      const current = ref.current;
      const target = newTargetReps ?? current.targetReps;
      const totalReps = sets.reduce((sum, set) => sum + (set.totalReps || 0), 0);
      const cleanReps = sets.reduce((sum, set) => sum + (set.cleanReps || 0), 0);
      const setNumber = Math.min(newSetNumber ?? sets.length + 1, maxSets);

      // Member chon "lam lai set" -> loi form cua lan tap cu o set do bi xoa.
      if (redoSetNumber != null) {
        current.formIssues = new Set(
          [...current.formIssues].filter((label) => label !== null),
        );
        current.issueStats.delete(redoSetNumber);
      }

      // Reset phien cham diem theo demo -> buffer frame cua set truoc khong
      // duoc cong thêm vao diem tu the cua set moi.
      current.demoSession?.reset();

      ref.current = {
        ...current,
        phase: PHASE.TOP,
        deepFrames: 0,
        totalFrames: 0,
        reps: totalReps,
        cleanReps,
        setReps: 0,
        smoothedAngle: null,
        setCleanReps: 0,
        setNumber,
        targetReps: target,
        completedSets: sets,
        lastFeedback: "",
        lastFeedbackKey: "",
        feedbackTone: "good",
        setStartedAt: Date.now(),
      };
      setState({
        phase: PHASE.TOP,
        reps: totalReps,
        cleanReps,
        setReps: 0,
        setCleanReps: 0,
        angle: null,
        primaryJoint: current.profile?.primaryJoint ?? null,
        formScore: null,
        setNumber,
        repsLeft: target,
        setComplete: false,
        lastFeedback: "",
        lastFeedbackKey: "",
        feedbackTone: "good",
      });
    },
    [maxSets],
  );

  /**
   * Lay ket qua tat ca set da hoan thanh (bao gom set dang tap day).
   *
   * @param {number} [elapsedOverride] - thoi luong thuc te cua set (giay)
   * @returns {Array<{ totalReps: number, cleanReps: number, totalSeconds: number, cleanSeconds: number }>}
   */
  const getSetResults = useCallback((elapsedOverride) => {
    const current = ref.current;
    const results = [...current.completedSets];
    const elapsed =
      elapsedOverride != null
        ? Math.round(elapsedOverride)
        : Math.round((Date.now() - current.setStartedAt) / 1000);
    const seconds = current.totalFrames > 0 ? Math.max(1, elapsed) : elapsed;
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

  /** Danh sach loi form phat hien -> dung cho man "Form correction". */
  const getFormIssues = useCallback(() => [...ref.current.formIssues], []);

  /**
   * So lieu do chi tiet cua tung loi form.
   * @returns {Array<object>}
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
   * Xu ly mot frame landmark.
   *
   * @param {Array} landmarks - 33 diem tu MediaPipe (2D)
   * @param {Array} worldLandmarks - 33 diem 3D (that) cho demo-based scoring
   */
  const onFrame = useCallback((landmarks, worldLandmarks) => {
    const current = ref.current;

    // Gom qua do 3D cho phien cham diem theo demo (giai doan 7).
    current.demoSession?.pushFrame(worldLandmarks);

    // Bai tap chua co video demo -> khong xac dinh duoc khop chinh / bien do ROM
    // -> KHONG dem rep. Chi bao member can bo video demo.
    if (!current.profile) {
      current.lastFeedbackKey = "member:tracking.feedback.demoRequired";
      current.lastFeedback = t(current.lastFeedbackKey);
      current.feedbackTone = "warn";
      setState((prev) => ({
        ...prev,
        lastFeedback: current.lastFeedback,
        lastFeedbackKey: current.lastFeedbackKey,
        feedbackTone: "warn",
      }));
      return;
    }

    const { primaryJoint, topAngle, bottomAngle } = current.profile;

    // Do goc 3D cua khop chinh (cung don vi voi goc cua demo).
    //
    // Tinh tren LANDMARK THO (khong phai `points` da chuan hoa) vi `normalizeFrame`
    // bo mat `visibility` — ma `jointAngle3D` can visibility de lo ben khong
    // tin cay. Do la xung quanh hip + chia cho do dai than (phe doi dong nhat)
    // -> GOC GOC KHONG DOI, nen tinh tren raw van cung ket qua.
    //
    // Ben co landmark khong tin cay (visibility thap) bi lo -> goc khong bi
    // "keo ve" giua hai ben, khong rung. Ca hai ben deu khong tin cay -> null
    // -> nguoi tap chua vao khung.
    const rawAngle = Array.isArray(worldLandmarks)
      ? jointAngle3D(worldLandmarks, primaryJoint)
      : null;
    if (rawAngle == null || !Number.isFinite(rawAngle)) {
      // Khong doc duoc khop chinh -> nguoi tap chua vao khung / khong du landmark.
      current.lastFeedbackKey = "member:tracking.feedback.stepIntoFrame";
      current.lastFeedback = t(current.lastFeedbackKey);
      current.feedbackTone = "warn";
      setState((prev) => ({
        ...prev,
        lastFeedback: current.lastFeedback,
        lastFeedbackKey: current.lastFeedbackKey,
        feedbackTone: "warn",
      }));
      return;
    }

    // --- Lam muot goc bang EMA + snap ---------------------------------------
    // Goc raw cua MediaPipe rung +/-2-3 do. Voi bien do ROM nho (30 do) thi
    // rung do du de lam "progress" nhay qua nhay lai cac nguong -> dem sai
    // rep. EMA bo loi rung nhung khong loi dinh/day (khac loc trung vi) nen
    // tracker van nhan ra duoc thoi diem cham day ROM. Chuyen dong lon (> snap
    // threshold) thi snap thang — vi day la chuyen dong that, khong phai nhieu.
    const angle = smoothAngle(
      current.smoothedAngle,
      rawAngle,
      SMOOTHING_ALPHA,
      SNAP_THRESHOLD,
    );
    current.smoothedAngle = angle;

    current.totalFrames += 1;
    current.angle = angle;

    // Vi tri hien tai trong bien do ROM (0 = day nhat, 1 = cao nhat).
    const progress = romProgress(angle, topAngle, bottomAngle);
    const isTop = progress != null && progress >= TOP_THRESHOLD;
    const isBottom = progress != null && progress <= BOTTOM_THRESHOLD;

    /** So frame phai giu o day ROM de tinh 1 rep "dat". */
    const deepRequired = current.deepFramesRequired || DEEP_FRAMES_REQUIRED;

    let feedbackKey = current.lastFeedbackKey;
    let tone = current.feedbackTone;

    /**
     * Set da du so reps muc tieu chua.
     *
     * Khi bat `capAtTarget`, member lam du so reps cua set thi dung dem tiep ->
     * man tracking chuyen sang man nghi, khong dem vuot muc.
     */
    const targetReached =
      current.capAtTarget && current.setReps >= current.targetReps;

    switch (current.phase) {
      case PHASE.TOP:
        // Roi khoi dinh that su -> bat dau xuong.
        if (progress != null && progress < DESCENT_THRESHOLD) {
          current.phase = PHASE.DESCENT;
        }
        break;

      case PHASE.DESCENT:
        if (isBottom) {
          current.deepFrames += 1;
          if (current.deepFrames >= deepRequired) {
            current.phase = PHASE.BOTTOM;
          }
        } else if (isTop) {
          // Loi len loi ma khong xuong duoc day ROM -> van dem 1 rep nhung
          // KHONG sach (khong cham diem).
          if (!targetReached) {
            current.reps += 1;
            current.setReps += 1;
          }
          const shallowResult = current.demoSession?.endRep();
          recordDemoIssues(current, shallowResult?.details);
          feedbackKey = "member:tracking.feedback.shallowRep";
          tone = "warn";
          current.phase = PHASE.TOP;
          current.deepFrames = 0;
        }
        break;

      case PHASE.BOTTOM:
        if (isBottom) current.deepFrames += 1;
        if (progress != null && progress >= ASCENT_CONFIRM_THRESHOLD) {
          // Hoan thanh 1 rep: cham diem so voi demo.
          const repResult = current.demoSession?.endRep();
          const isClean = isCleanRep(repResult?.score);
          if (!targetReached) {
            current.reps += 1;
            current.setReps += 1;
            if (isClean) {
              current.cleanReps += 1;
              current.setCleanReps += 1;
              feedbackKey = "member:tracking.feedback.goodRep";
              tone = "good";
            } else {
              feedbackKey = "member:tracking.feedback.shallowRep";
              tone = "warn";
            }
          }
          current.phase = PHASE.ASCENT;
          current.deepFrames = 0;
          recordDemoIssues(current, repResult?.details);
        }
        break;

      case PHASE.ASCENT:
        if (progress != null && progress >= ASCENT_CONFIRM_THRESHOLD) {
          current.phase = PHASE.TOP;
        }
        break;

      default:
        break;
    }

    current.lastFeedbackKey = feedbackKey;
    current.lastFeedback = feedbackKey ? t(feedbackKey) : current.lastFeedback;
    current.feedbackTone = tone;

    // Diem tu the cua set = diem so sanh voi demo.
    const demoSetScore = current.demoSession?.peekSetScore();

    setState({
      phase: current.phase,
      reps: current.reps,
      cleanReps: current.cleanReps,
      setReps: current.setReps,
      setCleanReps: current.setCleanReps,
      angle: Math.round(angle),
      primaryJoint,
      formScore: demoSetScore != null ? Math.round(demoSetScore) : null,
      setNumber: current.setNumber,
      repsLeft: Math.max(0, current.targetReps - current.setReps),
      setComplete: current.setReps >= current.targetReps,
      lastFeedback: current.lastFeedback,
      lastFeedbackKey: current.lastFeedbackKey,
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
    /** Bai tap co video demo de dem rep khong? */
    canTrack,
    /** Ho so ROM suy ra tu demo (null khi chua co demo). */
    profile,
  };
}
