/**
 * Phat hien loi tu the & cham diem theo DO LECH SO VOI DEMO (demo-based).
 *
 * He thong KHONG con cong thuc/nguong hard-code de cham diem. Video demo la
 * nguon su that duy nhat:
 *
 *   deviation_joint = |measured_joint - demo_joint|
 *   score_joint     = 100 * e^(-ln2 * deviation_joint / tolerance_joint)
 *
 * (cong thuc tren nam trong `utils/demoScoring.js`).
 *
 * Mot khop bi coi la "lech qua xa" khi diem cua khop do nho hon
 * `CLEAN_JOINT_SCORE`; mot rep duoc coi la "sach" khi diem rep >= CLEAN_REP_SCORE.
 *
 * File nay thuan tuy ve toan (khong phu thuoc React nen script kiem thu nap
 * duoc truc tiep).
 */

import { SCORING_TUNING } from "./trackingTuning.js";

/**
 * Diem toi thieu de mot khop duoc coi la "dat" (khong bi ghi loi).
 *
 * 60 = con trong vung dung chap nhan duoc so voi demo.
 *
 * Gia tri lay tu `SCORING_TUNING.cleanJointScore` (xem `utils/trackingTuning.js`)
 * -> sua 1 cho cho ca he thong.
 */
export const CLEAN_JOINT_SCORE = SCORING_TUNING.cleanJointScore;

/**
 * Diem toi thieu de mot REP duoc coi la "sach".
 *
 * 85 = rep khop demo sat -> dung nguong cua he thong chung.
 *
 * Gia tri lay tu `SCORING_TUNING.cleanRepScore` (xem `utils/trackingTuning.js`).
 */
export const CLEAN_REP_SCORE = SCORING_TUNING.cleanRepScore;

/**
 * Khoa i18n cua nhan loi cho tung khớp.
 *
 * Chi tiet loi luon lay theo khớp (khong theo cong thuc rieng cua bai tap) ->
 * nhan cung duoc chung cho squat / push-up / hold.
 */
export const JOINT_LABEL_KEYS = {
  KNEE: "member:tracking.formIssues.jointKnee",
  HIP: "member:tracking.formIssues.jointHip",
  ELBOW: "member:tracking.formIssues.jointElbow",
  SHOULDER: "member:tracking.formIssues.jointShoulder",
  WRIST: "member:tracking.formIssues.jointWrist",
  ANKLE: "member:tracking.formIssues.jointAnkle",
};

/**
 * Chu hoa ten khop de so sanh va lam key (KNEE/Elbow/... -> KNEE).
 *
 * @param {string} joint
 * @returns {string}
 */
export function normalizeJoint(joint) {
  return String(joint || "").toUpperCase();
}

/**
 * Key cua loi form theo khop — dung lam khoa gop tren man "Form correction".
 *
 * @param {string} joint
 * @returns {string}
 */
export function issueKeyOf(joint) {
  return normalizeJoint(joint).toLowerCase();
}

/**
 * Khoa i18n cua nhan loi theo khop.
 *
 * @param {string} joint
 * @returns {string}
 */
export function issueLabelKeyOf(joint) {
  return JOINT_LABEL_KEYS[normalizeJoint(joint)] || "member:tracking.formIssues.jointOther";
}

/**
 * Loc cac khop lech qua xa so voi demo tu chi tiet rep.
 *
 * @param {Array<{joint: string, score: number}>} details - ket qua `endRep()`
 * @param {number} [cleanScore] - nguong diem duoi day bi ghi loi
 * @returns {Array<object>} cac chi tiet bi ghi loi
 */
export function findIssuesFromDetails(details, cleanScore = CLEAN_JOINT_SCORE) {
  if (!Array.isArray(details)) return [];
  return details.filter((item) => {
    const score = Number(item?.score);
    return Number.isFinite(score) && score < cleanScore;
  });
}

/**
 * Chieu lech cua 1 loi -> nhanh de hien thi ("lon hon" hay "nho hon" muc tieu).
 *
 * @param {object} detail - `{ measured, target }`
 * @returns {"max"|"min"}
 */
export function deviationDirection(detail) {
  const measured = Number(detail?.measured);
  const target = Number(detail?.target);
  if (!Number.isFinite(measured) || !Number.isFinite(target)) return "max";
  return measured > target ? "max" : "min";
}

/**
 * Rep coi la "sach" khi nao?
 *
 * - Co demo: chi khi diem rep (so voi demo) >= `CLEAN_REP_SCORE`.
 * - Khong co demo: KHONG phan xiet (khong co du lieu de so sanh) -> khong
 *   ghi nhan loi, khong tru diem. Diem cua set khi do = `null` (chua cham duoc)
 *   chu khong phai mot diem gia dinh.
 *
 * @param {number|null} repScore - diem rep tu `demoSession.endRep()`
 * @returns {boolean}
 */
export function isCleanRep(repScore) {
  if (repScore == null || !Number.isFinite(repScore)) return true;
  return repScore >= CLEAN_REP_SCORE;
}

/**
 * Tao so lieu do cua 1 loi (dung cho man "Form correction") tu chi tiet demo.
 *
 * @param {object} detail - `{ joint, measured, target }` tu `endRep()`
 * @returns {{key: string, joint: string, measured: number, target: number, direction: "max"|"min"}}
 */
export function buildIssueStat(detail) {
  const joint = normalizeJoint(detail?.joint);
  const measured = Number(detail?.measured);
  const target = Number(detail?.target);
  return {
    key: issueKeyOf(joint),
    joint,
    measured: Number.isFinite(measured) ? Math.round(measured) : null,
    target: Number.isFinite(target) ? Math.round(target) : null,
    direction: deviationDirection(detail),
  };
}

/**
 * Gop so lieu do cua 1 loi vao map (giu gia tri "xau nhat" cua set).
 *
 * @param {Map} stats - map key -> so lieu do
 * @param {object} stat - ket qua `buildIssueStat`
 */
export function mergeIssueStat(stats, stat) {
  if (!stat?.key || stat.measured == null) return;
  const existing = stats.get(stat.key);
  if (!existing) {
    stats.set(stat.key, { ...stat, occurrences: 1 });
    return;
  }
  existing.measured = stat.direction === "min"
    ? Math.min(existing.measured, stat.measured)
    : Math.max(existing.measured, stat.measured);
  existing.target = stat.target;
  existing.occurrences += 1;
}
