/**
 * Đếm thời gian giữ cho bài HOLD (plank, wall handstand hold…).
 *
 * Bài HOLD được tính theo GIÂY và SET, không tính rep:
 *  - Mỗi set có một mục tiêu thời gian (targetSeconds).
 *  - Thời gian chỉ chạy khi người vẫn nằm trong khung hình; mất dấu người
 *    thì đồng hồ dừng (không tính phần không ai giữ).
 *  - CHẤM ĐIỂM: 100% theo video demo (demo-based scoring). Mỗi frame được so
 *    sánh trực tiếp với tư thế của demo (góc khớp 3D) -> frame đó đúng tư thế
 *    hay không. Không còn công thức / dải góc hard-code.
 *  - `cleanSeconds` = số giây giữ ĐÚNG tư thế; `dirtySeconds` = số giây giữ
 *    sai tư thế. Set được coi là đạt khi đạt tối thiểu 70% thời gian mục tiêu ở tư thế sạch.
 *
 * Hook này thuần tuý về logic, không gọi camera.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import i18n from "../i18n";
import { POSE_LANDMARKS, angleBetween, midpoint } from "./usePoseDetection";
import {
  buildIssueStat,
  findIssuesFromDetails,
  issueLabelKeyOf,
  mergeIssueStat,
  normalizeJoint,
} from "../utils/demoFormIssues";

/** Dịch chuỗi phản hồi / lỗi form theo ngôn ngữ hiện tại. */
const t = (key) => i18n.t(key);

/** Ngưỡng visibility tối thiểu để tin landmark. */
const MIN_VISIBILITY = 0.5;

/** Bước thời gian tối đa tính cho một frame (s) — chống nhảy số khi tab bị treo. */
const MAX_FRAME_DELTA = 0.5;

/**
 * Hệ số giới hạn tổng thời gian so với mục tiêu.
 *
 * Member giữ sai form mãi thì `cleanSeconds` không bao giờ đạt mốc. Hệ số
 * này cho phép tracker cảnh báo "đã giữ quá lâu nhưng tư thế chưa đúng" thay
 * vì để member tự bấm Continue mù.
 */
const MAX_TIME_RATIO = 1.5;

/**
 * Điểm tối thiểu để một frame được coi là "giữ đúng tư thế".
 *
 * Ngưỡng riêng cho HOLD, áp dụng lên điểm tổng hợp của frame so với demo.
 * Dùng hysteresis 45/40 và khoảng xác nhận ngắn để giảm chập chờn.
 */
const CLEAN_FRAME_SCORE = 40;
const HOLD_CLEAN_TARGET_RATIO = 0.7;
const HOLD_CLEAN_START_SCORE = 45;
const HOLD_CLEAN_HYSTERESIS_SECONDS = 0.4;

/**
 * Nguong lech hong so voi duong than (chu hoa theo chieu dai than) de coi la vong lung.
 *
 * Gia tri 0.03 = hong lech 3% chieu dai than. Duoi nguong nay chua du de goi la vong lung
 * (nhieu nguoi tap sai do cam goc MediaPipe 15-25 do, xem tai lieu nguon hoc thuat).
 */
const HIP_SAG_THRESHOLD = 0.03;

function isVisible(point) {
  return !!point && (point.visibility ?? 0) >= MIN_VISIBILITY;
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
 * Do lech cua hong so voi duong than vai -> co chan.
 *
 * Goc than (vai-hop-goi) KHONG phan biet duoc vong lung (hong tut) voi vong lung
 * nguoc (hong nang): ca hai deu lam goc be di. Phai so vi tri cua hong voi
 * duong than moi phan biet duoc.
 *
 * Duong than = duong thang noi vai va co chan. Khi co than nam ngang trong anh
 * (plank, front lever, planche):
 *   - Hong nam DUOI duong than (y lon hon) -> vong lung.
 *   - Hong nam TREN duong than (y nho hon) -> vong lung nguoc.
 *
 * @param {object} shoulder - diem vai (midpoint trai + phai)
 * @param {object} hip - diem hong (midpoint trai + phai)
 * @param {object} ankle - diem co chan (midpoint trai + phai)
 * @returns {{ sag: number, horizontal: boolean } | null}
 *            `sag` = lech vuong goc chuan hoa theo chieu dai than.
 *            Duong = hong thap hon duong than (vong lung).
 *            Am = hong cao hon duong than (vong lung nguoc).
 *            `horizontal` = co than nam ngang trong anh hay khong.
 */
function hipDeviationFromBodyLine(shoulder, hip, ankle) {
  if (!shoulder || !hip || !ankle) return null;
  const dx = ankle.x - shoulder.x;
  const dy = ankle.y - shoulder.y;
  const length = Math.hypot(dx, dy);
  if (!length) return null;

  // Diem P = shoulder + t * (ankle - shoulder) la diem tren duong than co
  // cung hoa do X voi hong.
  const t = ((hip.x - shoulder.x) * dx + (hip.y - shoulder.y) * dy) / (length * length);
  const lineY = shoulder.y + t * dy;

  // Chuan hoa theo chieu dai than de khong phu thuoc khoang cach camera.
  const deviation = (hip.y - lineY) / length;

  // Co than nam ngang trong anh hay khong. Chi khi ngang moi so sanh
  // "duoi duong than" theo chieu trong truong co y nghia (vong lung).
  const horizontal = Math.abs(dx) >= Math.abs(dy);

  return { sag: deviation, horizontal };
}

/**
 * Lệch tương đối bao nhiêu để phân biệt võng lưng và vồng hông.
 *
 * Đường thân đi qua vai và cổ chân. Nếu cơ thể nằm ngang trong ảnh
 * (plank, front lever, planche) thì:
 *   - Hông nằm DƯỚI đường thân (y lớn hơn) -> võng lưng.
 *   - Hông nằm TRÊN đường thân (y nhỏ hơn) -> vồng hông.
 *
 * Với cơ thể đứng (đứng tay, L-sit) thì không áp dụng để suy ra
 * võng lưng hay không — trong trường hợp đó coi như không xuất hiện lỗi.
 *
 * @param {object} deviation - kết quả của {@link hipDeviationFromBodyLine}
 * @returns {boolean} true nếu đang là võng lưng
 */
function isHipSagging(deviation) {
  if (!deviation || !deviation.horizontal) return false;
  if (deviation.sag == null || !Number.isFinite(deviation.sag)) return false;
  return deviation.sag > HIP_SAG_THRESHOLD;
}

/**
 * Hông nằm TRÊN đường thân -> vồng hông (lưng cong lên).
 *
 * @param {object} deviation - kết quả của {@link hipDeviationFromBodyLine}
 * @returns {boolean} true nếu đang là vồng hông
 */
function isHipPiked(deviation) {
  if (!deviation || !deviation.horizontal) return false;
  if (deviation.sag == null || !Number.isFinite(deviation.sag)) return false;
  return deviation.sag < -HIP_SAG_THRESHOLD;
}

/**
 * Ghi nhan loi form cua set dang chay — suy ra tu do lech so voi demo.
 *
 * Loi duoc luu THEO MA KHOP ("KNEE", "HIP"...) chu khong phai chuoi da dich ->
 * khi member doi ngon ngu giua buoi tap, man "Sua tu the" van hien thi dung
 * ngon ngu moi.
 *
 * @param {object} current - ref hien tai cua tracker
 * @param {Array} details - chi tiet do lech tu `demoSession.scoreFrame()`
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
 * @param {number} options.targetSeconds - số giây cần giữ trong 1 set
 * @param {number} options.maxSets - tổng số set của bài (chặn set counter vượt quá)
 * @param {object} options.bodyRule - rule đo góc thân cho bài HOLD
 * @param {object} options.demoSession - phien cham diem theo demo (giai doan 7)
 */
export default function useHoldTracker({
  targetSeconds = 30,
  maxSets = Infinity,
  bodyRule = null,
  /**
   * Phien cham diem theo demo (giai doan 7).
   *
   * Bai HOLD khong co rep -> tung frame duoc so sanh truc tiep voi tu the cua
   * demo bang `scoreFrame()`; khi ket thuc lan giu, toan bo duong cong duoc
   * so sanh bang DTW.
   *
   * Khi `null` (bai chua duyet dung demo) -> KHONG cham diem theo cong thuc nua:
   * diem cua set la `null` (chua cham duoc).
   */
  demoSession = null,
} = {}) {
  const [state, setState] = useState({
    /** Số giây đã giữ trong set hiện tại (kể cả phần giữ sai tư thế). */
    holdSeconds: 0,
    /**
     * Số giây giữ ĐÚNG tư thế trong set hiện tại.
     * Đây là con số dùng để quyết định set đã đạt mục tiêu hay chưa.
     */
    cleanSeconds: 0,
    /** Số giây giữ SAI tư thế trong set hiện tại. */
    dirtySeconds: 0,
    targetSeconds,
    setNumber: 1,
    /** Số set đã hoàn thành. */
    completedSetCount: 0,
    /** Điểm tư thế của set — null khi chưa có demo để so sánh. */
    formScore: null,
    lastFeedback: "",
    lastFeedbackKey: "",
    feedbackTone: "good",
    /** Góc thân hiện tại (độ) để hiển thị. */
    bodyAngle: null,
    /** Set hiện tại đã giữ đủ thời gian chưa. */
    setComplete: false,
    /** Member đã giữ quá lâu mà tư thế vẫn chưa đúng. */
    overTime: false,
  });

  const ref = useRef({
    holdSeconds: 0,
    cleanSeconds: 0,
    dirtySeconds: 0,
    targetSeconds,
    bodyRule,
    setNumber: 1,
    completedSets: [],
    totalFrames: 0,
    /** Tổng số set của bài (đọc qua ref để onFrame luôn thấy giá trị mới nhất). */
    maxSets,
    /** Set hiện tại đã đạt mục tiêu chưa — dùng để đóng băng bộ đếm giây. */
    setTargetDone: false,
    lastFeedback: "",
    lastFeedbackKey: "",
    feedbackTone: "good",
    bodyAngle: null,
    /** Lech cua hong so voi duong than vai -> goi (%) — phan biet vong lung / vong lung nguoc. */
    hipDeviation: null,
    /** Timestamp của frame cuối — dùng để tính delta thời gian. */
    lastTimestamp: null,
    cleanActive: false,
    cleanStartSeconds: 0,
    cleanDropSeconds: 0,
    /**
     * Lỗi form và số liệu đo TÁCH THEO TỪNG SET (key = số thứ tự set).
     *
     * Dùng cho "làm lại set": khi member tập lại set N thì lỗi của lần tập
     * cũ ở set N bị thay bằng lỗi của lần tập mới.
     */
    setFormIssues: new Map(),
    setIssueStats: new Map(),
    /** Phien cham diem theo demo (giai doan 7) — null neu bai chua duyet demo. */
    demoSession,
  });

  // targetSeconds có thể đến sau (props đổi) -> cập nhật vào ref.
  useEffect(() => {
    ref.current.targetSeconds = targetSeconds;
  }, [targetSeconds]);

  // Phien cham diem theo demo co the den sau -> cap nhat vao ref.
  useEffect(() => {
    ref.current.demoSession = demoSession;
  }, [demoSession]);

  // Rule thân thẳng có thể đến sau (server trả rule bất đồng bộ) -> cập nhật ref.
  useEffect(() => {
    ref.current.bodyRule = bodyRule;
  }, [bodyRule]);

  // Tong so set co the doi khi chuyen bai ma khong remount -> giu ref dong bo.
  useEffect(() => {
    ref.current.maxSets = maxSets;
  }, [maxSets]);

  const reset = useCallback((newTargetSeconds) => {
    const previous = ref.current;
    ref.current = {
      holdSeconds: 0,
      cleanSeconds: 0,
      dirtySeconds: 0,
      targetSeconds: newTargetSeconds ?? previous.targetSeconds,
      bodyRule: previous.bodyRule,
      setNumber: 1,
      completedSets: [],
      totalFrames: 0,
      maxSets: previous.maxSets,
      setTargetDone: false,
      lastFeedback: "",
      lastFeedbackKey: "",
      feedbackTone: "good",
      bodyAngle: null,
    /** Lệch của hông so với đường thân vai -> cổ chân — phân biệt võng lưng / vồng hông. */
    hipDeviation: null,
      lastTimestamp: null,
      cleanActive: false,
      cleanStartSeconds: 0,
      cleanDropSeconds: 0,
      setStartedAt: Date.now(),
      // Loi form duoc luu theo tung set -> reset xoa het phan dem cua bai moi.
      setFormIssues: new Map(),
      setIssueStats: new Map(),
      demoSession: previous.demoSession,
    };
    setState({
      holdSeconds: 0,
      cleanSeconds: 0,
      dirtySeconds: 0,
      targetSeconds: ref.current.targetSeconds,
      setNumber: 1,
      completedSetCount: 0,
      formScore: null,
      lastFeedback: "",
      lastFeedbackKey: "",
      feedbackTone: "good",
      bodyAngle: null,
    /** Lệch của hông so với đường thân vai -> cổ chân — phân biệt võng lưng / vồng hông. */
    hipDeviation: null,
      setComplete: false,
      overTime: false,
    });
  }, []);

  /**
   * Bắt đầu set mới (sau khi nghỉ) — set vừa rồi đã được ghi vào completedSets.
   *
   * Set number không vượt quá `maxSets` — bấm Continue nhiều lần (kể cả khi
   * hệ thống không nhận được frame nào) thì bộ đếm vẫn dừng ở set cuối.
   */
  const nextSet = useCallback((newTargetSeconds) => {
    const current = ref.current;
    const totalSeconds = Math.round(current.holdSeconds);
    // Điểm tư thế của set = điểm so sánh với demo (null khi chưa có demo).
    const demoSetScore = current.demoSession?.takeHoldPoseScore();

    const finishedSet = {
      // Số thứ tự set — dùng để ghi đè khi member chọn "làm lại set".
      setNumber: current.setNumber,
      totalReps: 0,
      cleanReps: 0,
      totalSeconds,
      // Số giây giữ đúng tư thế đã tích luỹ thật (không suy ra từ tỉ lệ frame).
      cleanSeconds: Math.round(current.cleanSeconds),
      formScore: demoSetScore != null ? Math.round(demoSetScore) : null,
      elapsedSeconds: current.setStartedAt != null
        ? Math.max(0, Math.round((Date.now() - current.setStartedAt) / 1000))
        : totalSeconds,
    };

    // Set number không vượt quá maxSets.
    const nextSetNumber = Math.min(current.setNumber + 1, maxSets);

    ref.current = {
      ...current,
      holdSeconds: 0,
      cleanSeconds: 0,
      dirtySeconds: 0,
      totalFrames: 0,
      setNumber: nextSetNumber,
      targetSeconds: newTargetSeconds ?? current.targetSeconds,
      completedSets: [...current.completedSets, finishedSet],
      // Set mới -> mở lại bộ đếm giây.
      setTargetDone: false,
      lastFeedback: "",
      lastFeedbackKey: "",
      feedbackTone: "good",
      lastTimestamp: null,
      cleanActive: false,
      cleanStartSeconds: 0,
      cleanDropSeconds: 0,
      setStartedAt: Date.now(),
    };
    setState({
      holdSeconds: 0,
      cleanSeconds: 0,
      dirtySeconds: 0,
      targetSeconds: ref.current.targetSeconds,
      setNumber: nextSetNumber,
      completedSetCount: ref.current.completedSets.length,
      formScore: null,
      lastFeedback: "",
      lastFeedbackKey: "",
      feedbackTone: "good",
      bodyAngle: current.bodyAngle,
      hipDeviation: current.hipDeviation,
      setComplete: false,
      overTime: false,
    });
  }, [maxSets]);

  /**
   * Khôi phục các set đã hoàn thành sau khi member quay lại từ màn nghỉ ngơi.
   * @param {Array} completedSets - các set đã xong (mỗi set 1 phần tử)
   * @param {number} [newSetNumber] - số thứ tự set tiếp theo (do màn
   *        tracking truyền xuống — không suy ra từ độ dài mảng vì member có
   *        thể bấm Continue nhiều lần mà hệ thống không nhận được lần tập nào)
   * @param {number} [redoSetNumber] - số thứ tự set đang được TẬP LẠI (nếu
   *        có). Lỗi form của lần tập cũ ở set này bị xoá để lần tập mới
   *        ghi đè hoàn toàn.
   * @param {Object} [issueSnapshot] - snapshot lỗi form theo từng set (xem
   *        `getIssueSnapshot`) -> nạp lại lỗi của các set trước đã qua màn nghỉ
   */
  const restore = useCallback((completedSets, newSetNumber, redoSetNumber, issueSnapshot) => {
    const sets = Array.isArray(completedSets) ? completedSets : [];
    const current = ref.current;
    // Set number không vượt quá maxSets.
    const setNumber = Math.min(newSetNumber ?? sets.length + 1, maxSets);

    // Member chọn "làm lại set" -> xoá lỗi form của lần tập cũ ở set đó.
    if (redoSetNumber != null) {
      current.setFormIssues.delete(redoSetNumber);
      current.setIssueStats.delete(redoSetNumber);
    }

    // Nap lai loi form cua cac set truoc (da di qua man nghi).
    //
    // Luon XOA map loi cu truoc do truoc khi nap: khi doi bai tap
    // (`restore([], ...)`) thi loi cua bai truoc khong duoc mang sang bai moi.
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

    // Reset phien cham diem theo demo (giai doan 7) — buffer frame cua lan giu
    // truoc phai duoc xoa, neu giu lai set moi se bi cong them frame cua set
    // truoc vao diem tu the.
    current.demoSession?.reset();

    ref.current = {
      ...current,
      holdSeconds: 0,
      cleanSeconds: 0,
      dirtySeconds: 0,
      totalFrames: 0,
      setNumber,
      completedSets: sets,
      setTargetDone: false,
      lastFeedback: "",
      lastFeedbackKey: "",
      feedbackTone: "good",
      lastTimestamp: null,
      cleanActive: false,
      cleanStartSeconds: 0,
      cleanDropSeconds: 0,
    };
    setState({
      holdSeconds: 0,
      cleanSeconds: 0,
      dirtySeconds: 0,
      targetSeconds: current.targetSeconds,
      setNumber,
      completedSetCount: sets.length,
      formScore: null,
      lastFeedback: "",
      lastFeedbackKey: "",
      feedbackTone: "good",
      bodyAngle: null,
    /** Lệch của hông so với đường thân vai -> cổ chân — phân biệt võng lưng / vồng hông. */
    hipDeviation: null,
      setComplete: false,
      overTime: false,
    });
  }, [maxSets]);

  /**
   * Lấy kết quả tất cả set đã hoàn thành (bao gồm set đang tập dở).
   * @returns {Array<{ totalReps: number, cleanReps: number, totalSeconds: number, cleanSeconds: number }>}
   */
  const getSetResults = useCallback(() => {
    const current = ref.current;
    const results = [...current.completedSets];
    // Điểm tư thế của set = điểm so sánh với demo (null khi chưa có demo).
    const demoSetScore = current.demoSession?.takeHoldPoseScore();
    results.push({
      // Số thứ tự set — dùng để ghi đè khi member chọn "làm lại set".
      setNumber: current.setNumber,
      totalReps: 0,
      cleanReps: 0,
      totalSeconds: Math.round(current.holdSeconds),
      // Số giây giữ đúng tư thế đã tích luỹ thật.
      cleanSeconds: Math.round(current.cleanSeconds),
      formScore: demoSetScore != null ? Math.round(demoSetScore) : null,
      elapsedSeconds: current.setStartedAt != null
        ? Math.max(0, Math.round((Date.now() - current.setStartedAt) / 1000))
        : Math.round(current.holdSeconds),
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
   * Số liệu đo chi tiết của lỗi form — dùng cho màn "Form correction".
   *
   * Gộp theo từng lỗi: giữ giá trị đo "xấu nhất" và cộng dồn số lần xảy ra.
   *
   * @returns {Array<{ key: string, label: string, joint: string, measured: number, target: number, occurrences: number, totalReps: number }>}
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
        totalReps: item.occurrences,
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
   * Xử lý một frame landmark.
   * @param {Array} landmarks - 33 điểm từ MediaPipe (2D)
   * @param {number} timestamp - thời điểm frame (performance.now())
   * @param {Array} worldLandmarks - 33 điểm 3D (mét) cho demo-based scoring
   */
  const onFrame = useCallback((landmarks, timestamp, worldLandmarks) => {
    const current = ref.current;

    // Gom quy dao 3D cho phien cham diem theo demo (giai doan 7).
    current.demoSession?.pushFrame(worldLandmarks);

    if (!landmarks || landmarks.length < 29) {
      // Không thấy người -> đồng hồ dừng, yêu cầu bước vào khung hình.
      current.lastTimestamp = null;
      current.cleanActive = false;
      current.cleanStartSeconds = 0;
      current.cleanDropSeconds = 0;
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

    const lm = landmarks;
    const leftShoulder = lm[POSE_LANDMARKS.LEFT_SHOULDER];
    const rightShoulder = lm[POSE_LANDMARKS.RIGHT_SHOULDER];
    const leftHip = lm[POSE_LANDMARKS.LEFT_HIP];
    const rightHip = lm[POSE_LANDMARKS.RIGHT_HIP];
    const leftKnee = lm[POSE_LANDMARKS.LEFT_KNEE];
    const rightKnee = lm[POSE_LANDMARKS.RIGHT_KNEE];
    const leftAnkle = lm[POSE_LANDMARKS.LEFT_ANKLE];
    const rightAnkle = lm[POSE_LANDMARKS.RIGHT_ANKLE];

    const hasBody =
      isVisible(leftShoulder) &&
      isVisible(rightShoulder) &&
      isVisible(leftHip) &&
      isVisible(rightHip) &&
      isVisible(leftKnee) &&
      isVisible(rightKnee);

    if (!hasBody) {
      current.lastTimestamp = null;
      current.cleanActive = false;
      current.cleanStartSeconds = 0;
      current.cleanDropSeconds = 0;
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

    // Góc thân tại hông: thân thẳng ~180° (plank, tay đứng).
    const shoulderMid = midpoint(leftShoulder, rightShoulder);
    const hipMid = midpoint(leftHip, rightHip);
    const kneeMid = midpoint(leftKnee, rightKnee);
    const ankleMid = midpoint(leftAnkle, rightAnkle);
    const bodyAngle = angleBetween(shoulderMid, hipMid, kneeMid);

    // Delta thời gian giữa 2 frame -> số giây vừa giữ.
    const previousTimestamp = current.lastTimestamp;
    current.lastTimestamp = typeof timestamp === "number" ? timestamp : null;
    if (previousTimestamp == null || current.lastTimestamp == null) return;

    const delta = Math.min(
      MAX_FRAME_DELTA,
      Math.max(0, (current.lastTimestamp - previousTimestamp) / 1000),
    );
    // Set cuối đã đạt mục tiêu -> đóng băng bộ đếm giây.
    // Trước đây mỗi frame vẫn cộng tiếp nên đồng hồ (và cả thời lượng lưu vào
    // kết quả) chạy vượt mốc trong lúc chờ sang màn nghỉ/kết quả.
    const frozenAtTarget = current.setTargetDone && current.setNumber >= current.maxSets;
    if (!frozenAtTarget) {
      current.holdSeconds += delta;
    }
    current.totalFrames += 1;

    // --- Cham diem frame so voi tu the cua demo ----------------------------
    // Bai HOLD khong co rep -> tung frame duoc so sanh truc tiep voi goc
    // cua demo. Khong co demo -> KHONG cham duoc (khong dung cong thuc thay
    // the) -> frame duoc coi la chua bi cham diem.
    const frameResult = current.demoSession?.scoreFrame(worldLandmarks);
    // Reset on missing scoring data; never award clean time without a demo score.
    if (!frameResult || !Number.isFinite(frameResult.score)) {
      current.cleanActive = false;
      current.cleanStartSeconds = 0;
      current.cleanDropSeconds = 0;
    } else if (!current.cleanActive) {
      current.cleanStartSeconds = frameResult.score >= HOLD_CLEAN_START_SCORE
        ? (current.cleanStartSeconds || 0) + delta : 0;
      if (current.cleanStartSeconds >= 0.3) current.cleanActive = true;
    } else {
      current.cleanDropSeconds = frameResult.score < CLEAN_FRAME_SCORE
        ? (current.cleanDropSeconds || 0) + delta : 0;
      if (current.cleanDropSeconds > HOLD_CLEAN_HYSTERESIS_SECONDS) {
        current.cleanActive = false;
        current.cleanStartSeconds = 0;
      }
    }
    const isCorrectForm = !!frameResult && current.cleanActive;

    // --- Tich luy thoi gian theo form --------------------------------------
    // Chi thoi gian giu DUNG tu the moi dem vao `cleanSeconds`.
    // Set HOLD đạt khi thời gian sạch đạt 70% mục tiêu; tổng thời gian vẫn
    // tiếp tục được theo dõi để giữ nguyên giới hạn timeout.
    if (frameResult && !frozenAtTarget) {
      if (isCorrectForm) {
        current.cleanSeconds += delta;
      } else {
        current.dirtySeconds += delta;
      }
    }

    current.bodyAngle = bodyAngle == null ? current.bodyAngle : Math.round(bodyAngle);
    // Lệch của hông so với đường thân vai -> cổ chân (dùng để phân biệt võng
    // lưng / vồng hông — góc thân không phân biệt được 2 lỗi này).
    const hipDeviation = hipDeviationFromBodyLine(shoulderMid, hipMid, ankleMid);
    if (hipDeviation) current.hipDeviation = hipDeviation;

    // --- Feedback -----------------------------------------------------------
    let feedbackKey = current.lastFeedbackKey;
    let tone = current.feedbackTone;

    if (frameResult && !isCorrectForm) {
      const deviation = current.hipDeviation;
      feedbackKey = bodyAngle == null
        ? "member:tracking.feedback.braceCore"
        : deviation?.horizontal === true
          ? (isHipSagging(deviation)
              ? "member:tracking.feedback.hipSag"
              : isHipPiked(deviation)
                ? "member:tracking.feedback.hipPike"
                : "member:tracking.feedback.braceCore")
          : "member:tracking.feedback.braceCore";
      tone = "warn";
    } else if (current.holdSeconds + 1e-6 < current.targetSeconds) {
      feedbackKey = "member:tracking.feedback.holdSteady";
      tone = "good";
    } else {
      feedbackKey = "member:tracking.feedback.holdComplete";
      tone = "good";
    }

    current.lastFeedbackKey = feedbackKey;
    current.lastFeedback = feedbackKey ? t(feedbackKey) : current.lastFeedback;
    current.feedbackTone = tone;

    // --- Ghi nhan loi form de hien thi o man ket qua ------------------------
    // Loi duoc suy ra tu do lech cua tung khớp so voi demo (khong dung nguong
    // goc hard-code cua tung bai tap).
    if (frameResult && !isCorrectForm) {
      recordDemoIssues(current, frameResult.details);
    }

    // Điểm tư thế của set = điểm so sánh với demo.
    // Chưa có demo -> null (chưa chấm được), KHÔNG dùng điểm giả định.
    const demoSetScore = current.demoSession?.peekHoldPoseScore();

    // Set coi là xONG ngay khi giữ đủ số giây mục tiêu (30/30s), không bắt
    // thêm 70% clean: phần sạch chỉ dùng để TÍNH ĐIỂM accuracy ở màn kết quả.
    // Nếu chặn bởi ngưỡng clean, member thấy 30/30 nhưng màn không tự chuyển.
    const setComplete = current.holdSeconds + 1e-6 >= current.targetSeconds;
    // Nhớ lại để các frame sau biết set đã xong mà không cộng giây nữa.
    current.setTargetDone = setComplete;

    // Canh bao khi da giu qua lau ma tu the van chua dung.
    const overTime = !setComplete
      && current.holdSeconds > current.targetSeconds * MAX_TIME_RATIO;

    setState({
      holdSeconds: current.holdSeconds,
      cleanSeconds: current.cleanSeconds,
      dirtySeconds: current.dirtySeconds,
      targetSeconds: current.targetSeconds,
      setNumber: current.setNumber,
      completedSetCount: current.completedSets.length,
      formScore: demoSetScore != null ? Math.round(demoSetScore) : null,
      lastFeedback: current.lastFeedback,
      lastFeedbackKey: current.lastFeedbackKey,
      feedbackTone: tone,
      bodyAngle: current.bodyAngle,
      hipDeviation: current.hipDeviation,
      setComplete,
      overTime,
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
  };
}
