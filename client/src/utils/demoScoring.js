/**
 * Cham diem theo demo (demo-based scoring).
 *
 * Giai doan 5 cua ke hoach. Video demo la nguon su that duy nhat: cham diem
 * theo do lech cua nguoi tap so voi quy dao demo, khong dung nguong goc
 * hard-code.
 *
 * CONG THUC
 *   score_k = 100 * e^(-lambda_k * deviation_k)
 *   lambda_k = ln(2) / tolerance_k
 *
 * Y nghia:
 *   - deviation_k = 0            -> 100 diem (giong het demo)
 *   - deviation_k = tolerance_k -> 50 diem ( lech 1 lan dung sai)
 *   - deviation_k = 2*tolerance  -> 25 diem
 *   - deviation_k -> vô cùng     -> tiem gan 0
 *
 * `tolerance_k` lay tu `form_rules.tolerance` (do CM khai bao) - cong thuc
 * nay thay the nguong chấm cua rule-based bang "do lech cho phep so voi demo".
 *
 * File nay thuan tuy ve toan, khong phu thuoc React nen script kiem thu
 * (`scripts/verify-demo-scoring.mjs`) nap duoc truc tiep.
 */

import { SCORING_TUNING } from "./trackingTuning.js";

/** Hang tuyet doi cua e. */
const LN2 = Math.LN2;

/**
 * Diem cua mot thanh phan theo do lech suy loi.
 *
 * @param {number|null} deviation - do lech (don vi do)
 * @param {number} tolerance - dung sai cho phep (do)
 * @returns {number} 0..100
 */
export function scoreFromDeviation(deviation, tolerance) {
  if (deviation == null || !Number.isFinite(deviation)) return 0;
  if (tolerance == null || !Number.isFinite(tolerance) || tolerance <= 0) {
    return deviation === 0 ? 100 : 0;
  }
  const lambda = LN2 / tolerance;
  const score = 100 * Math.exp(-lambda * Math.abs(deviation));
  return Math.max(0, Math.min(100, score));
}

/**
 * Diem cua mot khop: so sanh goc do cua nguoi tap voi goc cua demo.
 *
 * @param {number|null} measured - goc do cua nguoi tap
 * @param {number|null} target - goc do cua demo
 * @param {number} tolerance - dung sai (do)
 * @returns {number} 0..100
 */
export function scoreJoint(measured, target, tolerance) {
  if (measured == null || !Number.isFinite(measured)) return 0;
  if (target == null || !Number.isFinite(target)) return 0;
  return scoreFromDeviation(Math.abs(measured - target), tolerance);
}

/**
 * Gop diem cac thanh phan theo trong so.
 *
 * Thanh phan danh dau `isOutlier` (khớp lạc, lech qua 2 lan dung sai) bi
 * LOAI khoi phep tinh diem: 1 khớp lạc khong nen keo tut ca rep xuong 0. Van
 * ghi nhan de bao loi tu the.
 *
 * @param {Array<{score: number, weight: number, isOutlier?: boolean}>} components
 * @returns {number} 0..100
 */
export function weightedScore(components) {
  if (!Array.isArray(components) || !components.length) return 0;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const component of components) {
    if (component?.isOutlier) continue;
    const weight = Number(component?.weight);
    if (!Number.isFinite(weight) || weight <= 0) continue;
    const score = Number(component?.score);
    if (!Number.isFinite(score)) continue;
    weightedSum += score * weight;
    totalWeight += weight;
  }
  if (totalWeight <= 0) return 0;
  return Math.max(0, Math.min(100, weightedSum / totalWeight));
}

/**
 * Chuan hoa trong so ve tong = 1.
 *
 * @param {object} weights
 * @returns {object}
 */
export function normalizeWeights(weights) {
  const entries = Object.entries(weights || {}).filter(([, value]) => Number(value) > 0);
  const total = entries.reduce((sum, [, value]) => sum + value, 0);
  if (total <= 0) return {};
  const result = {};
  for (const [key, value] of entries) result[key] = value / total;
  return result;
}

/**
 * Dung sai mac dinh khi khong co `form_rules` (do lenh moi bo form rules).
 *
 * 15 do = nguong dung chung cua he thong: lech 15 do voi demo van duoc coi la
 * "dat" mot nua diem.
 *
 * Gia tri lay tu `SCORING_TUNING.defaultTolerance` (xem `utils/trackingTuning.js`)
 * de moi noi sua duoc ngay 1 cho tat ca bai.
 */
const DEFAULT_TOLERANCE = SCORING_TUNING.defaultTolerance;

/**
 * Trong so mac dinh khi khong co `form_rules`.
 *
 * He thong dang chuyen sang cham 100% theo video demo -> khong con bang trong so
 * do CM khai bao. Khi khong co rule, TAT CA khop co mat trong rep deu duoc
 * so sanh voi demo va co trong so BANG NHAU (1.0). Cach nay tranh tinh huong
 * chi 1 khop co gia tri thi rep duoc cham 100% du cac khop khac lech nang.
 */
const DEFAULT_WEIGHT = 1;

/**
 * Diem cua mot rep: gop diem cac khop theo trong so cua `form_rules`.
 *
 * @param {object} options
 * @param {object} options.measured - { KNEE: soDo, HIP: soDo, ... } goc do cua nguoi tap
 * @param {object} options.target - { KNEE: soDo, ... } goc do cua demo
 * @param {Array} options.rules - danh sach rule tu server ({ joint, weight, tolerance })
 *        Neu rong/bo qua -> tu dong dung rule mac dinh cho moi khop co mat.
 * @param {string} [options.primaryJoint] - khop chinh cua bai (biên độ ROM lớn
 *        nhất trong demo). Khớp này được nhân trọng số lớn hơn.
 * @returns {{score: number, details: object[]}}
 */
export function scoreRep({ measured, target, rules, primaryJoint }) {
  const details = [];
  const list = Array.isArray(rules) ? rules : [];
  // Khong co rule -> dung danh sach khop co mat o ca hai phia, trong so bang nhau.
  const effectiveRules = list.length ? list : buildDefaultRules(measured, target);
  const primary = primaryJoint ? String(primaryJoint).toUpperCase() : null;
  for (const rule of effectiveRules) {
    const joint = String(rule?.joint || "").toUpperCase();
    if (!joint) continue;
    const measuredValue = measured?.[joint];
    const targetValue = target?.[joint];
    if (measuredValue == null || targetValue == null) continue;
    const tolerance = Number(rule?.tolerance) > 0 ? Number(rule.tolerance) : DEFAULT_TOLERANCE;
    const baseWeight = Number(rule?.weight) > 0 ? Number(rule.weight) : DEFAULT_WEIGHT;
    // Khớp chính (khop "di chuyen" cua bai) quan trong nhat -> nhan them
    // trong so. Cac khop phu chi la thong tin bo sung.
    const weight = primary && joint === primary
      ? baseWeight * SCORING_TUNING.primaryJointWeight
      : baseWeight;
    const score = scoreJoint(measuredValue, targetValue, tolerance);
    const deviation = Math.abs(measuredValue - targetValue);
    // Khop "lac" (lech qua xa) khong nen keo tut ca rep -> lo khoi phep tinh
    // diem, van ghi nhan de bao loi tu the.
    // Chi ap dung khi biet khop chinh (khop phu lech qua xa thi bo; khop chinh
    // thi luon giu).
    const isOutlier = !!primary
      && joint !== primary
      && deviation > SCORING_TUNING.outlierFactor * tolerance;
    details.push({
      joint,
      score,
      weight,
      measured: measuredValue,
      target: targetValue,
      deviation,
      isOutlier,
    });
  }
  return { score: weightedScore(details), details };
}

/**
 * Tao danh sach rule mac dinh cho cac khop co mat trong ca rep.
 *
 * @param {object} measured - goc do cua nguoi tap
 * @param {object} target - goc do cua demo
 * @returns {Array<{joint: string, weight: number, tolerance: number}>}
 */
export function buildDefaultRules(measured, target) {
  const joints = new Set();
  for (const [joint, value] of Object.entries(measured || {})) {
    if (value == null) continue;
    joints.add(joint.toUpperCase());
  }
  for (const [joint, value] of Object.entries(target || {})) {
    if (value == null) continue;
    joints.add(joint.toUpperCase());
  }
  return [...joints].map((joint) => ({
    joint,
    weight: DEFAULT_WEIGHT,
    tolerance: DEFAULT_TOLERANCE,
  }));
}

/**
 * Diem cuo ca set: trung binh cac rep (bo qua rep khong co diem).
 *
 * @param {Array<number>} repScores
 * @returns {number} 0..100
 */
export function aggregateRepScores(repScores) {
  if (!Array.isArray(repScores)) return 0;
  const valid = repScores.filter((score) => Number.isFinite(score));
  if (!valid.length) return 0;
  return valid.reduce((sum, score) => sum + score, 0) / valid.length;
}

/**
 * Diem tong thiet ke cua mot rep so voi demo.
 *
 * @param {object} options
 * @param {Array} options.userAngles - [{ joint, angle }] do client do duoc
 * @param {Array} options.demoRep - { [joint]: { topAngle, bottomAngle, avgAngle } }
 * @param {Array} options.rules - danh sach rule tu server
 * @param {string} options.phase - "top" | "bottom" | "avg" (chon moc so sanh)
 * @param {string} [options.primaryJoint] - khop chinh cua bai (nhan trong so lon hon)
 * @returns {{score: number, details: object[]}}
 */
export function scoreRepAgainstDemo({ userAngles, demoRep, rules, phase = "avg", primaryJoint }) {
  const measured = {};
  for (const item of Array.isArray(userAngles) ? userAngles : []) {
    const joint = String(item?.joint || "").toUpperCase();
    if (!joint || item?.angle == null) continue;
    measured[joint] = item.angle;
  }

  const target = {};
  for (const [joint, entry] of Object.entries(demoRep || {})) {
    if (!entry) continue;
    const value = phase === "top"
      ? entry.topAngle
      : phase === "bottom"
        ? entry.bottomAngle
        : entry.avgAngle;
    if (value == null) continue;
    target[joint.toUpperCase()] = value;
  }

  return scoreRep({ measured, target, rules, primaryJoint });
}

/**
 * Diem tong hop cua mot set theo quy dao demo.
 *
 * @param {object} options
 * @param {Array<number>} options.repScores - diem tung rep
 * @param {number} options.demoScore - diem chat luong demo (0-100) cua bai tap
 * @returns {number} 0..100
 */
export function aggregateSetScore({ repScores, demoScore }) {
  const base = aggregateRepScores(repScores);
  if (demoScore == null || !Number.isFinite(demoScore)) return base;
  // Demo chat luong kem -> diem toi da co cap tren, nhung van phan biet
  // "nguoi tap sai" voi "demo khong tot".
  const qualityFactor = Math.max(0.5, Math.min(1, demoScore / 100));
  return Math.max(0, Math.min(100, base * qualityFactor));
}

/** Khoang cach DTW chuan hoa ma cang lon thi diem cang thap. */
export const DTW_REFERENCE_DISTANCE = SCORING_TUNING.dtwReferenceDistance;

/**
 * Diem cua MOT KHOANG CACH DTW (gia tri "distance" cua `compareTrajectories`).
 *
 * <p>Cung cong thuc `score = 100 * e^(-lambda * deviation)` nhung thay "do lech
 * goc" bang "do lech quy dao" (khoang cach DTW da chuan hoa theo so cap).
 *
 * <p>Vi sao can khoang cach chuan hoa:
 * <ul>
 *   <li>Demo 2.5s/rep, nguoi tap 1.5s/rep -> KHONG THE so frame i voi frame i.
 *       DTW tu tim duong cong khop toi uu giua hai chuoi khac nhau ve do dai.</li>
 *   <li>Khoang cach da chia cho (so frame user * so frame demo) nen doc lap
 *       voi thoi gian cua hai chuoi.</li>
 * </ul>
 *
 * @param {number|null} distance - khoang cach DTW (0 = giong het)
 * @param {number} tolerance - khoang cach co chap (gia tri mau)
 * @returns {number} 0..100
 */
export function scoreFromDistance(distance, tolerance = DTW_REFERENCE_DISTANCE) {
  if (distance == null || !Number.isFinite(distance)) return 0;
  const limit = tolerance > 0 ? tolerance : DTW_REFERENCE_DISTANCE;
  const lambda = LN2 / limit;
  const score = 100 * Math.exp(-lambda * Math.abs(distance));
  return Math.max(0, Math.min(100, score));
}

/**
 * Gop diem goc va diem quy dao (DTW) cua mot rep.
 *
 * <p>HAI THANH PHAN:
 * <ul>
 *   <li><b>Diem goc</b> — so sanh goc khop cua nguoi tap voi goc cua demo.
 *       Bat khoa dong vai phong nua, nhanh va de hieu.</li>
 *   <li><b>Diem quy dao (DTW)</b> — so sanh TOAN BO chuyen dong 3D.
 *       Phat hien loi kieu hinh dang, nhip sai, sai bien do ma goc trung binh
 *       bo qua (vi du: rep nhanh/giong nhung sai duong cong).</li>
 * </ul>
 *
 * <p>Diem goc van la phan chinh (60%) vi no phu thuoc vao nguong CM khai bao;
 * DTW la phan bo sung (40%) de khong bo loi hinh dang.
 *
 * @param {object} options
 * @param {number} options.angleScore - diem goc (0..100)
 * @param {number|null} options.distance - khoang cach DTW (null = khong co quy dao frame)
 * @param {number} options.dtwWeight - trong so phan DTW (0..1)
 * @param {number} options.tolerance - khoang cach DTW co chap
 * @returns {number} 0..100
 */
export function combineScores({ angleScore, distance, dtwWeight = SCORING_TUNING.dtwWeight, tolerance = DTW_REFERENCE_DISTANCE }) {
  const angle = Number.isFinite(angleScore) ? Math.max(0, Math.min(100, angleScore)) : 0;
  if (distance == null || !Number.isFinite(distance)) return angle;
  const dtw = scoreFromDistance(distance, tolerance);
  const weight = dtwWeight >= 0 && dtwWeight <= 1 ? dtwWeight : SCORING_TUNING.dtwWeight;
  return Math.max(0, Math.min(100, angle * (1 - weight) + dtw * weight));
}
