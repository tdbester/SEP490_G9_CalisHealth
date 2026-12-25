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
const MIN_ROM_DEGREE = 15;

/**
 * So frame giu trong "cua so" dung de suy ra bien do ROM thuc te cua nguoi tap.
 *
 * <p>1 giay @ 30 fps -> cua so nay dai hon mot chu ky chuyen dong (chuyen
 * dong lai 1 giay) -> bien do ROM do duoc chín xac.
 */
const ROM_WINDOW_FRAMES = 90;

/**
 * So frame toi thieu de dung bien do trong cua so (thay vi bien do tich luy).
 *
 * <p>Cua so qua ngan thi chua du chu ky de uoc luong bien do -> dung bien do
 * tich luy de co moc chinh xac.
 */
const ROM_WINDOW_MIN_FRAMES = 12;

/**
 * Ty le bien do ROM cua nguoi tap so voi bien do ROM cua demo.
 *
 * <p>Bien do (ROM) cua moi nguoi tap KHAC NHAU — nguoi cao, goi doi, cam goc,
 * co the — nen khong the so sanh goc tuyet doi voi demo. Chi so sanh TONG
 * RELATIVE giua hai ben:
 *
 * <ul>
 *   <li>Nguoi tap di het bien do cua minh (100%) -> dinh dang dung, du ROM cua
 *       ho hon cua demo.</li>
 *   <li>Nguoi tap chi di mot phan -> day la rep NONG.</li>
 * </ul>
 *
 * <p>Do lech biet giua "rep dat chuan" va "rep nong" theo ty le nay:
 * <ul>
 *   <li>`MIN_DEPTH_RATIO_COUNT` (0.35) — du de coi la mot REP (co chuyen
 *       dong that).</li>
 *   <li>`MIN_DEPTH_RATIO_CLEAN` (0.5) — du de coi la rep DAT CHUAN.</li>
 * </ul>
 *
 * <p>Giu nguyen 0.5 (KHONG ha xuong 0.4): bien do ROM la hai lan song song
 * cua phan "dat chuan" — nguoi xuong nong 43% ROM van la rep nong, khong
 * phai rep dat chuan. Ha nguong nay se lam nguoi tap qua dong bien do van
 * duoc tinh la dat chuan, pha vo y nghia cua chi so.
 */
const MIN_DEPTH_RATIO_COUNT = 0.35;
const MIN_DEPTH_RATIO_CLEAN = 0.5;

/**
 * Số frame liên tiếp phải nằm ở vùng sâu (đáy ROM) để coi là rep "đạt".
 *
 * Camera thường chạy ~30 fps -> ~130ms giữ đáy. Giảm giá trị này khi tần số
 * lấy mẫu thấp hơn (quay video -> xem `deepFramesRequired`).
 */
const DEEP_FRAMES_REQUIRED = 4;

/**
 * Thời gian tối thiểu phải GIỮ ở đáy ROM (ms) để rep được tính.
 *
 * <p>Đếm theo THỜI GIAN chứ không theo số frame: số frame phụ thuộc tần số
 * lấy mẫu (webcam ~30 fps, còn màn quét video xử lý nhanh hơn nhiều) -> cùng
 * một động tác có thể đủ 4 frame chỉ trong ~60ms khi quét video, khiến một
 * lần xuống nông bị tính thành rep. 150ms ổn định cho mọi nguồn frame.</p>
 */
const DEEP_HOLD_MS = 150;

/**
 * Thời gian tối thiểu giữa hai rep được ĐẾM (ms).
 *
 * <p>Chống đếm dư khi người tập chỉ rung quanh ngưỡng đỉnh/đáy: một rep thật
 * (xuống + lên) mất ít nhất khoảng 0.6 giây. Hai lần đếm gần hơn mức này là
 * cùng một rep bị đếm hai lần.</p>
 */
const MIN_REP_INTERVAL_MS = 600;

/**
 * Thời gian tối thiểu của pha ĐI XUỐNG (ms) trước khi được tính một rep.
 *
 * <p>Chặn trường hợp member chỉ rung nhẹ quanh ngưỡng đỉnh: chưa hạ khớp
 * xuống đáng kể mà đã được cộng rep.</p>
 */
const MIN_DESCENT_MS = 200;

/**
 * Ngưỡng chuyển pha (tính theo tỉ lệ biên độ ROM).
 *
 * - `TOP_THRESHOLD` (0.8): từ đáy lên tới 80% biên độ -> coi là đã về đỉnh.
 * - `DESCENT_THRESHOLD` (0.6): rời khỏi đỉnh -> bắt đầu đi xuống.
 * - `BOTTOM_THRESHOLD` (0.2): xuống tới 20% biên độ -> coi là đáy.
 *
 * Vùng giữa (hysteresis) tránh việc rung đầu cơ làm đếm rep sai.
 *
 * Vì sao `DESCENT_THRESHOLD` (0.6) thấp hơn `TOP_THRESHOLD` (0.8):
 * nếu chỉ cần lệch khỏi đỉnh một chút là bắt đầu đếm, thì chỉ cần run tay
 * hay đổi tư thế nhẹ cũng sinh ra "rep". Ngưỡng 0.6 đòi hỏi người tập thực sự
 * hạ khớp xuống đáng kể mới coi là một chu kỳ.
 */
const TOP_THRESHOLD = 0.8;
const DESCENT_THRESHOLD = 0.6;
const BOTTOM_THRESHOLD = 0.2;
/** Khi đang ở đáy, phải vượt lên trên ngưỡng này mới tính là đã hồi. */
const ASCENT_CONFIRM_THRESHOLD = 0.8;

const PHASE = {
  TOP: "top",
  DESCENT: "descent",
  BOTTOM: "bottom",
  ASCENT: "ascent",
};

/**
 * Chuẩn hóa tên khop (KNEE / Elbow / ... -> KNEE).
 *
 * <p>Khai báo cục bộ (không import từ `utils/demoFormIssues`) vì hook này phải
 * chạy được trong script kiểm thử `scripts/verify-reps-tracker.mjs`, nơi module
 * được nạp vào sandbox mà không có import thực sự.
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
export function romProgress(angle, topAngle, bottomAngle, adaptive = null) {
  if (angle == null || !Number.isFinite(angle)) return null;

  /**
   * ROM TU HIEU CHUAN (neu co).
   *
   * VY SAO: goc tuyet doi cua moi nguoi khac nhau (nguoi cao, goi doi, cam
   * goc, co the). Demo squat co KNEE 170 -> 100 (bien do 70 do) trong khi
   * nguoi tap thuong co 180 -> 139 (bien do 41 do). Neu dung goc cua demo
   * lam moc, `progress` cua nguoi tap LUON nam giua ~0.3 va ~0.85 -> KHONG
   * bao gio cham nguong DAY (0.2) -> moi rep roi vao nhanh "len ma khong xuong
   * du day ROM" -> rep co dem nhung KHONG BAO GIO duoc cong vao `cleanReps`
   * -> man ket qua hien "0 lan dat chuan, 0% chinh xac" du nguoi tap dung
   * ky thuat.
   *
   * `adaptive` = { min, max } la bien do ROM thuc te cua CHINH nguoi tap
   * (tu hieu chuan theo chu ky) -> `progress` luon phan bo 0..1 dung theo
   * bien do cua ho, khong con phu thuoc vao goc cua demo.
   */
  if (adaptive) {
    const adaptiveMin = Number(adaptive.min);
    const adaptiveMax = Number(adaptive.max);
    const adaptiveSpan = adaptiveMax - adaptiveMin;
    if (Number.isFinite(adaptiveSpan) && Math.abs(adaptiveSpan) > 1e-6) {
      const adaptiveProgress = (angle - adaptiveMin) / adaptiveSpan;
      return Math.max(0, Math.min(1, adaptiveProgress));
    }
  }

  if (topAngle == null || bottomAngle == null) return null;
  const span = topAngle - bottomAngle;
  if (!Number.isFinite(span) || Math.abs(span) < 1e-6) return null;
  const progress = (angle - bottomAngle) / span;
  return Math.max(0, Math.min(1, progress));
}

/**
 * Lay (hoac tao moi) bo luu loi form cua set dang chay.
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
 * Ghi nhan loi form cua rep vua hoan thanh -> suy ra tu do lech so voi demo.
 *
 * Loi duoc luu THEO MA KHOP ("KNEE", "HIP"...) chu khong phai chuoi da dich ->
 * khi member doi ngon ngu giua buoi tap, man "Sua tu the" van hien thi dung
 * ngon ngu moi.
 *
 * @param {object} current - ref hien tai cua tracker
 * @param {Array} details - chi tiet do lech tu `demoSession.endRep()`
 */
function recordDemoIssues(current, details) {
  const issues = findIssuesFromDetails(details);
  const formIssues = getSetFormIssues(current);
  const issueStats = getSetIssueStats(current);
  for (const detail of issues) {
    formIssues.add(normalizeJoint(detail.joint));
    mergeIssueStat(issueStats, buildIssueStat(detail));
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
    /** Mốc bắt đầu giữ đáy ROM (ms) — tính thời gian giữ đáy. */
    deepStartAt: null,
    /** Mốc của rep được đếm gần nhất (ms) — chặn đếm dư. */
    lastRepAt: null,
    /** Mốc bắt đầu pha đi xuống (ms) — chặn rep sinh ra do rung tay. */
    descentStartedAt: null,
    totalFrames: 0,
    setNumber: 1,
    targetReps,
    deepFramesRequired,
    capAtTarget,
    lastFeedback: "",
    lastFeedbackKey: "",
    feedbackTone: "good",
    completedSets: [],
    setStartedAt: Date.now(),
    /**
     * CUA SO cua cac goc da quan sat (rolling window) — dung de TU HIEU CHUAN
     * vi tri trong ROM.
     *
     * <p>Xem `romProgress`: goc tuyet doi cua moi nguoi khac nhau (nguoi cao,
     * goi doi, cam goc) nen dung moc cua demo lam chuan se lam nguoi tap co ROM
     * hep hon bao gio cham duoc nguong DAY -> moi rep bi tinh la "nong" ->
     * `cleanReps` = 0.
     */
    angleWindow: [],
    /** Bien do ROM lon nhat da quan sat duoc trong set (tich luy). */
    romSpan: 0,
    /**
     * Set cac loi form phat hien — dung cho man "Form correction".
     *
     * Luu THEO TUNG SET (key = so thu tu set) de khi member chon "lam lai
     * set" thi loi cua lan tap cu o set do bi thay bang lan tap moi.
     */
    setFormIssues: new Map(),
    /** So lieu do chi tiet cua tung loi, tach theo tung set. */
    setIssueStats: new Map(),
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
      deepStartAt: null,
      lastRepAt: null,
      totalFrames: 0,
      setNumber: 1,
      targetReps: newTargetReps ?? previous.targetReps,
      lastFeedback: "",
      lastFeedbackKey: "",
      feedbackTone: "good",
      completedSets: [],
      setStartedAt: Date.now(),
      setFormIssues: new Map(),
      setIssueStats: new Map(),
      angleWindow: [],
      romSpan: 0,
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
      elapsedSeconds: totalSeconds,
    };

    const nextSetNumber = Math.min(current.setNumber + 1, maxSets);

    ref.current = {
      ...current,
      phase: PHASE.TOP,
      deepFrames: 0,
      deepStartAt: null,
      // Giữ `lastRepAt`: set mới bắt đầu ngay sau set cũ, không nên đếm rep
      // đầu tiên chỉ vì mốc thời gian vừa được đặt lại.
      totalFrames: 0,
      setNumber: nextSetNumber,
      targetReps: newTargetReps ?? current.targetReps,
      lastFeedback: "",
      lastFeedbackKey: "",
      feedbackTone: "good",
      completedSets: [...current.completedSets, finishedSet],
      setStartedAt: Date.now(),
      // Set moi -> cua so cua set truoc khong dung.
      angleWindow: [],
      romSpan: 0,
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
   * @param {Object} [issueSnapshot] - snapshot loi form theo tung set (xem
   *        `getIssueSnapshot`) -> nap lai loi cua cac set truoc da qua man nghi
   */
  const restore = useCallback(
    (completedSets, newTargetReps, newSetNumber, redoSetNumber, issueSnapshot) => {
      const sets = Array.isArray(completedSets) ? completedSets : [];
      const current = ref.current;
      const target = newTargetReps ?? current.targetReps;
      const totalReps = sets.reduce((sum, set) => sum + (set.totalReps || 0), 0);
      const cleanReps = sets.reduce((sum, set) => sum + (set.cleanReps || 0), 0);
      const setNumber = Math.min(newSetNumber ?? sets.length + 1, maxSets);

      // Member chon "lam lai set" -> loi form cua lan tap cu o set do bi xoa.
      //
      // Loi duoc luu THEO TUNG SET (key = so thu tu set) -> xoa dung set do.
      // Truoc day loi luu gop trong 1 Map phang voi key = ten khop ("knee") ->
      // `delete(redoSetNumber)` xoa nhầm / khong xoa gi ca.
      if (redoSetNumber != null) {
        current.setFormIssues.delete(redoSetNumber);
        current.setIssueStats.delete(redoSetNumber);
      }

      // Nap lai loi form cua cac set truoc (da di qua man nghi).
      //
      // Luon XOA map loi cu truoc do truoc khi nap: khi doi bai tap
      // (`restore([], ...)`) thi loi cua bai truoc khong duoc mang sang bai
      // moi. Snapshot (neu co) la nguon su that duy nhat cho cac set truoc.
      current.setFormIssues.clear();
      current.setIssueStats.clear();

      // Khong co buoc nay thi loi cua set truoc bi mat khi man tracking bi
      // unmount sang man nghi -> man "Sua tu the" khong thay loi nao.
      if (issueSnapshot && typeof issueSnapshot === "object") {
        Object.entries(issueSnapshot).forEach(([snapshotSet, data]) => {
          const snapshotKey = Number(snapshotSet);
          if (!Number.isFinite(snapshotKey)) return;
          // Set dang "lam lai" -> ban tap moi se ghi de, khong nap lai.
          if (snapshotKey === redoSetNumber) return;
          const issues = Array.isArray(data?.issues) ? data.issues : [];
          const stats = Array.isArray(data?.stats) ? data.stats : [];
          if (issues.length === 0) return;
          current.setFormIssues.set(snapshotKey, new Set(issues));
          const statMap = new Map();
          stats.forEach((item) => {
            if (item?.key) statMap.set(item.key, { ...item });
          });
          current.setIssueStats.set(snapshotKey, statMap);
        });
      }

      // Reset phien cham diem theo demo -> buffer frame cua set truoc khong
      // duoc cong thêm vao diem tu the cua set moi.
      current.demoSession?.reset();

      ref.current = {
        ...current,
        phase: PHASE.TOP,
        deepFrames: 0,
        deepStartAt: null,
        totalFrames: 0,
        reps: totalReps,
        cleanReps,
        setReps: 0,
        setCleanReps: 0,
        setNumber,
        targetReps: target,
        completedSets: sets,
        lastFeedback: "",
        lastFeedbackKey: "",
        feedbackTone: "good",
        setStartedAt: Date.now(),
        // Set moi -> cua so cua set truoc khong dung.
        angleWindow: [],
        romSpan: 0,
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
      elapsedSeconds: seconds,
    });
    return results;
  }, []);

  /**
   * Danh sach loi form phat hien -> dung cho man "Form correction".
   *
   * Gop tu TAT CA cac set — moi set giu loi rieng, nen khi member tap lai
   * set N thi loi cua lan tap cu o set N bi thay bang loi cua lan tap moi.
   */
  const getFormIssues = useCallback(() => {
    const issues = new Set();
    ref.current.setFormIssues.forEach((setIssues) => {
      setIssues.forEach((issue) => issues.add(issue));
    });
    return [...issues];
  }, []);

  /**
   * So lieu do chi tiet cua tung loi form.
   *
   * Gop theo tung loi: giu gia tri do "xau nhat" va cong don so lan xay ra.
   * `totalReps` = tong so rep thuc te cua ca bai (khong phai rep cua set
   * hien tai) de man "Form correction" hien thi dung ty le.
   *
   * @returns {Array<object>}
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
   * Snapshot loi form theo tung set (de song sot qua man nghi).
   *
   * <p>Tracker giu loi trong `useRef` -> khi member sang man nghi, man tracking
   * bi UNMOUNT -> lan sau quay lai la mot instance MOI -> `ref` moi rong ->
   * loi cua cac set truoc bi MAT. Bam "Xem huong dan sua tu the" se khong
   * thay loi nao, trong khi man ket qua van bao co loi.
   *
   * <p>Snapshot nay duoc luu vao `sessionStorage` o man tracking va nap lai
   * khi quay tu man nghi (xem `applyIssueSnapshot`).
   *
   * @returns {Object<string, {issues: string[], stats: object[]}>}
   */
  const getIssueSnapshot = useCallback(() => {
    /** @type {Object<string, {issues: string[], stats: object[]}>} */
    const snapshot = {};
    ref.current.setFormIssues.forEach((setIssues, setNumber) => {
      const issues = [...setIssues];
      if (issues.length === 0) return;
      const stats = [];
      ref.current.setIssueStats.get(setNumber)?.forEach((item) => {
        stats.push({ ...item });
      });
      snapshot[String(setNumber)] = { issues, stats };
    });
    return snapshot;
  }, []);

  /**
   * Nap lai snapshot loi form (sau khi quay tu man nghi).
   *
   * <p>Snapshot cua set dang "lam lai" bi bo qua — ban tap moi se ghi de loi
   * cua set do (xem `restore`).
   *
   * @param {Object<string, {issues: string[], stats: object[]}>} snapshot
   */
  const applyIssueSnapshot = useCallback((snapshot) => {
    if (!snapshot || typeof snapshot !== "object") return;
    Object.entries(snapshot).forEach(([setNumber, data]) => {
      const key = Number(setNumber);
      if (!Number.isFinite(key)) return;
      const issues = Array.isArray(data?.issues) ? data.issues : [];
      const stats = Array.isArray(data?.stats) ? data.stats : [];
      if (issues.length === 0) return;
      ref.current.setFormIssues.set(key, new Set(issues));
      const statMap = new Map();
      stats.forEach((item) => {
        if (item?.key) statMap.set(item.key, { ...item });
      });
      ref.current.setIssueStats.set(key, statMap);
    });
  }, []);

  /**
   * Xu ly mot frame landmark.
   *
   * @param {Array} landmarks - 33 diem tu MediaPipe (2D)
   * @param {Array} worldLandmarks - 33 diem 3D (that) cho demo-based scoring
   */
  const onFrame = useCallback((landmarks, worldLandmarks, timestamp) => {
    const current = ref.current;
    /**
     * Mốc thời gian của frame (ms).
     *
     * <p>Dùng timestamp do nguồn frame truyền vào (media time khi quét video,
     * đồng hồ khi chạy camera trực tiếp) để thời gian giữ đáy / khoảng cách
     * giữa 2 rep không phụ thuộc tần số lấy mẫu. Không có thì lấy giờ hệ thống.
     */
    /**
     * Có đồng hồ thật hay không.
     *
     * <p>Nguồn frame luôn truyền timestamp (camera: giờ hệ thống, quét video:
     * thời gian video). Nếu không có (script kiểm thử, tích hợp cũ) thì BỎ QUA
     * các cổng thời gian để giữ nguyên hành vi cũ thay vì chặn nhầm mọi rep.</p>
     */
    const hasClock = Number.isFinite(timestamp);
    const frameAt = hasClock ? timestamp : 0;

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
    const { points } = normalizeFrame(worldLandmarks);
    const angle = points ? jointAngle3D(points, primaryJoint) : null;
    if (angle == null || !Number.isFinite(angle)) {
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

    current.totalFrames += 1;
    current.angle = angle;

    /**
     * BO THE DOI ROM cua nguoi tap (tu hieu chuan).
     *
     * <p>Ghi nho goc cao nhat / thap nhat da quan sat duoc trong set hien tai.
     * Mot ca chu ky day du se lam bien do nay "noi" ra, nho do khong dung
     * dem trong khi nguoi tap moi chi moi hạ khớp.
     *
     * <p>CHI dung bo nay khi da quan sat du MOT CHU KY DAY DU (da cham cao
     * nhat va day) — neu chua du thi van dung moc cua demo de vi tri trong
     * ROM co y nghia.
     */
    /**
     * CUA SO cua goc da quan sat (rolling window).
     *
     * <p>De suy ra bien do ROM THUC TE cua chinh nguoi tap: cua so phai dai
     * hon mot chu ky chuyen dong (chuyen dong lai 1 giay).
     */
    const window = current.angleWindow;
    window.push(angle);
    if (window.length > ROM_WINDOW_FRAMES) window.shift();

    // Bien do ROM thuc te cua nguoi tap (trong cua so hien tai).
    let windowMin = Infinity;
    let windowMax = -Infinity;
    for (const value of window) {
      if (value < windowMin) windowMin = value;
      if (value > windowMax) windowMax = value;
    }
    const windowSpan = windowMax - windowMin;

    /**
     * Bien do ROM lon nhat da quan sat duoc trong set (TICH LUY).
     *
     * <p>Cua so cuon co the bi cat nganh giua chu ky (chu ky dai hon cua so)
     * -> dung them bien do tich luy de luon co bien do day du nhat.
     */
    if (windowSpan > current.romSpan) current.romSpan = windowSpan;

    const userRomSpan = Math.max(windowSpan, current.romSpan);

    /**
     * Bien do ROM dung de DANH GIA rep.
     *
     * <p>Uu tien bien do trong cua so hien tai (phan anh chuyen dong vua roi);
     * cua so qua ngan (moi bat dau) -> dung bien do tich luy.
     */
    const depthSpan = window.length >= ROM_WINDOW_MIN_FRAMES
      ? windowSpan
      : userRomSpan;

    /**
     * Ty le bien do ROM cua nguoi tap so voi demo.
     *
     * <p>Bien do ROM cua moi nguoi khac nhau (nguoi cao, goi doi, cam goc) ->
     * KHONG the so sanh goc tuyet doi voi demo. Chi so sanh TONG RELATIVE:
     * nguoi tap di het bien do cua minh (100%) -> dinh dang dung du ROM cua ho
     * hon cua demo; nguoi tap chi di mot phan -> day la rep NONG.
     *
     * <p>Do lech biet giua "rep dat chuan" va "rep nong" theo ty le nay:
     * <ul>
     *   <li>MIN_DEPTH_RATIO_COUNT (0.35) — du de coi la mot REP (co chuyen
     *       dong that).</li>
     *   <li>MIN_DEPTH_RATIO_CLEAN (0.5) — du de coi la rep DAT CHUAN.</li>
     * </ul>
     */
    const demoSpan = Number(current.profile?.romDegree) || 0;
    const depthRatio = demoSpan > 1e-6 ? depthSpan / demoSpan : 1;

    /** Chuyen dong du day de coi la MOT rep? */
    const depthCounts = depthRatio >= MIN_DEPTH_RATIO_COUNT;
    /** Chuyen dong du sau de coi la rep DAT CHUAN? */
    const depthClean = depthRatio >= MIN_DEPTH_RATIO_CLEAN;

    /**
     * Vi tri hien tai trong bien do ROM (0 = day nhat, 1 = cao nhat).
     *
     * <p>Uu tien moc TU HIEU CHUAN (bien do ROM cua chinh nguoi tap) khi da
     * quan sat du bien do — nguoi tap co the co goc khop khac demo
     * (nguoi cao, goi doi, cam goc) nhung van phai dem duoc rep dat chuan.
     * Chua du bien do -> dung moc cua demo (moc bat buoc ban dau).
     */
    const adaptive = windowSpan >= MIN_ROM_DEGREE
      ? { min: windowMin, max: windowMax }
      : null;
    const progress = romProgress(angle, topAngle, bottomAngle, adaptive);
    const isTop = progress != null && progress >= TOP_THRESHOLD;
    const isBottom = progress != null && progress <= BOTTOM_THRESHOLD;

    /**
     * Đã giữ đủ lâu ở đáy ROM chưa (tính theo THỜI GIAN, không theo số frame).
     *
     * `deepFramesRequired` vẫn được tôn trọng như số frame tối thiểu để giữ
     * tương thích với cấu hình cũ, nhưng điều kiện chính là `DEEP_HOLD_MS`.
     */
    const deepRequired = current.deepFramesRequired || DEEP_FRAMES_REQUIRED;
    const deepHeldMs = current.deepStartAt == null ? 0 : frameAt - current.deepStartAt;
    const deepEnough =
      current.deepFrames >= deepRequired
      && (!hasClock || deepHeldMs >= DEEP_HOLD_MS);

    /**
     * Hai lần đếm quá gần nhau -> cùng một rep bị đếm hai lần.
     *
     * Người tập thật mất ít nhất ~0.6s cho một rep (xuống + lên); nhanh hơn
     * mức đó chỉ là rung quanh ngưỡng.
     */
    const repTooSoon =
      hasClock
      && current.lastRepAt != null
      && frameAt - current.lastRepAt < MIN_REP_INTERVAL_MS;

    /** Ghi nhận một rep (nếu đủ điều kiện) và trả về true khi đã đếm. */
    const countRep = (clean) => {
      if (targetReached || !depthCounts || repTooSoon) return false;
      current.reps += 1;
      current.setReps += 1;
      if (clean) {
        current.cleanReps += 1;
        current.setCleanReps += 1;
      }
      current.lastRepAt = frameAt;
      return true;
    };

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
          current.descentStartedAt = frameAt;
        }
        break;

      case PHASE.DESCENT:
        if (isBottom) {
          current.deepFrames += 1;
          if (current.deepStartAt == null) current.deepStartAt = frameAt;
          if (deepEnough) {
            current.phase = PHASE.BOTTOM;
          }
        } else if (isTop) {
          /**
           * Loi len ma khong giu duoc day ROM.
           *
           * <p>Rep van duoc dem (member thay co chuyen dong), nhung "DAT CHUAN"
           * hay khong phai phu thuoc VI TRI tuyet doi cua demo ma phu thuoc
           * BIEN DO thuc te cua nguoi tap.
           *
           * <p>VI SAO: nguoi tap co ROM hep hon demo (vi du ROM 41 do cua ho
           * so voi 70 do cua demo) -> `progress` cua ho theo moc demo LUON
           * nam giua 0.3 va 0.85 -> KHONG bao gio cham nguong DAY (0.2) ->
           * MOI rep roi vao nhanh nay -> `cleanReps` = 0 -> man ket qua hien
           * "0 lan dat chuan, 0% chinh xac" du nguoi tap lam dung ky thuat.
           *
           * <p>Bien do da duoc ("DAT CHUAN") khi nguoi tap di duoc it nhat
           * `MIN_DEPTH_RATIO_CLEAN` x bien do ROM cua demo.
           */
          const shallowResult = current.demoSession?.endRep();
          const shallowClean = depthClean && isCleanRep(shallowResult?.score);
          /**
           * Phải thực sự ĐI XUỐNG đủ lâu rồi mới lên lại được tính là 1 rep.
           *
           * <p>Không có điều kiện này, chỉ cần run tay quanh ngưỡng đỉnh
           * (0.8) là sinh ra "rep" dù member chưa hạ khớp xuống đáng kể.</p>
           */
          const descentLongEnough =
            !hasClock
            || current.descentStartedAt == null
            || frameAt - current.descentStartedAt >= MIN_DESCENT_MS;
          // Chuyen dong qua nho -> KHONG dem rep (member chi rung / doi tu the).
          if (descentLongEnough) countRep(shallowClean);
          recordDemoIssues(current, shallowResult?.details);
          if (shallowClean) {
            feedbackKey = "member:tracking.feedback.goodRep";
            tone = "good";
          } else {
            feedbackKey = "member:tracking.feedback.shallowRep";
            tone = "warn";
          }
          current.phase = PHASE.TOP;
          current.deepFrames = 0;
          current.deepStartAt = null;
          current.descentStartedAt = null;
        }
        break;

      case PHASE.BOTTOM:
        if (isBottom) current.deepFrames += 1;
        if (progress != null && progress >= ASCENT_CONFIRM_THRESHOLD) {
          // Hoan thanh 1 rep: cham diem so voi demo.
          const repResult = current.demoSession?.endRep();
          // Bien do du de dat chuan hay khong (xem MIN_DEPTH_RATIO_CLEAN).
          const isClean = depthClean && isCleanRep(repResult?.score);
          // `countRep` tự chặn rep quá nhanh / quá nông -> không đếm dư.
          if (countRep(isClean)) {
            if (isClean) {
              feedbackKey = "member:tracking.feedback.goodRep";
              tone = "good";
            } else {
              feedbackKey = "member:tracking.feedback.shallowRep";
              tone = "warn";
            }
          }
          current.phase = PHASE.ASCENT;
          current.deepFrames = 0;
          current.deepStartAt = null;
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
    /** Snapshot loi form theo tung set (de song sot qua man nghi). */
    getIssueSnapshot,
    /** Nap lai snapshot loi form khi quay tu man nghi. */
    applyIssueSnapshot,
    /** Bai tap co video demo de dem rep khong? */
    canTrack,
    /** Ho so ROM suy ra tu demo (null khi chua co demo). */
    profile,
  };
}
