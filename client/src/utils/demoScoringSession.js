/**
 * Phien cham diem theo demo (demo-based scoring) cho mot bai tap.
 *
 * Giai doan 7 cua ke hoach: noi quy dao demo vao tracker de tinh diem.
 *
 * LUONG:
 *   1) Tracker goi `pushFrame(worldLandmarks)` moi frame -> buffer gom quy dao.
 *   2) Khi 1 rep hoan thanh, tracker goi `endRep()` -> tinh goc 3D trung binh
 *      cua rep do, so sanh voi rep tuong ung cua demo -> diem rep.
 *   3) Khi ket thuc set, tracker goi `takeSetScore()` -> diem trung binh cac rep.
 *
 * AN TOAN:
 *   - Khong co demo (`hasReference = false`) -> moi ham deu tra `null`, he thong
 *     giu nguyen hanh vi cham theo rule. Khong duoc nem loi.
 *   - Demo co loi -> phien cham diem tra `null`, tracker bo qua.
 *
 * File nay thuan tuy ve toan (khong phu thuoc React) nen script kiem thu
 * nap duoc truc tiep.
 */

import { jointAngle3D, normalizeFrame, TRACKED_JOINTS } from "./pose3d.js";
import { aggregateSetScore, combineScores, scoreRepAgainstDemo } from "./demoScoring.js";
import { compareTrajectories, groupFramesByRepIndex } from "./referenceMatcher.js";

/**
 * Gom cac dong rep cua server theo `repIndex`.
 *
 * @param {Array} reps - dong tu API (`{ repIndex, joint, topAngle, bottomAngle, avgAngle }`)
 * @returns {Array<{repIndex: number, joints: object}>}
 */
export function groupRepsByIndex(reps) {
  const grouped = new Map();
  for (const row of Array.isArray(reps) ? reps : []) {
    const repIndex = Number(row?.repIndex);
    if (!Number.isFinite(repIndex)) continue;
    const joint = String(row?.joint || "").toUpperCase();
    if (!joint) continue;
    if (!grouped.has(repIndex)) grouped.set(repIndex, { repIndex, joints: {} });
    grouped.get(repIndex).joints[joint] = {
      topAngle: row.topAngle ?? null,
      bottomAngle: row.bottomAngle ?? null,
      avgAngle: row.avgAngle ?? null,
    };
  }
  return [...grouped.values()].sort((a, b) => a.repIndex - b.repIndex);
}

/**
 * Lay rep demo tuong ung cho rep thu `repIndex` cua nguoi tap.
 *
 * @param {Array} demoReps - ket qua `groupRepsByIndex`
 * @param {number} repIndex
 * @returns {object|null}
 */
export function pickDemoRep(demoReps, repIndex) {
  if (!Array.isArray(demoReps) || !demoReps.length) return null;
  if (repIndex < demoReps.length) return demoReps[repIndex];
  // Nguoi tap nhieu rep hon demo -> dung rep gan nhat cua demo.
  return demoReps[demoReps.length - 1];
}

/**
 * Lay bo frame tho cua demo tuong ung cho rep thu `repIndex`.
 *
 * @param {Array} demoFrameGroups - ket qua `groupFramesByRepIndex`
 * @param {number} repIndex
 * @returns {Array} danh sach frame (rỗng khi demo khong luu frame)
 */
export function pickDemoFrames(demoFrameGroups, repIndex) {
  if (!Array.isArray(demoFrameGroups) || !demoFrameGroups.length) return [];
  const group = demoFrameGroups.find((entry) => entry.repIndex === repIndex);
  if (group) return group.frames;
  // Nguoi tap nhieu rep hon demo -> dung frame cua rep gan nhat.
  const last = demoFrameGroups[demoFrameGroups.length - 1];
  return last ? last.frames : [];
}

/**
 * Tao phien cham diem theo demo.
 *
 * @param {object} options
 * @param {object} options.reference - du lieu tu server
 *        (`{ hasReference, demoScore, reps, frames }`)
 * @param {Array} options.rules - form rules tu server (lay `weight` + `tolerance`)
 * @param {string[]} options.joints - cac khop can so sanh
 * @returns {object} phien cham diem
 */
export function createDemoScoringSession({
  reference,
  rules,
  joints = TRACKED_JOINTS,
} = {}) {
  const demoReps = groupRepsByIndex(reference?.reps);
  // Frame tho cua demo (dung cho DTW) — server tra kèm theo `repIndex`.
  const demoFrameGroups = groupFramesByRepIndex(reference?.frames);
  const enabled = !!reference?.hasReference && demoReps.length > 0;
  const demoScore = reference?.demoScore ?? null;
  /** Co the so sanh duong cong khong (demo da luu frame tho chua?). */
  const hasTrajectory = demoFrameGroups.some((group) => group.frames.length > 1);

  /** Buffer frame cua rep dang chay. */
  let buffer = [];
  /** Diem cac rep da hoan thanh trong set hien tai. */
  let repScores = [];
  /** So rep da hoan thanh (0-based) -> chi so rep demo tuong ung. */
  let repCounter = 0;
  /** Chi tiet (do lech) cua rep vua hoan thanh — dung phat hien loi tu the. */
  let lastRepDetails = null;

  /**
   * Gom 1 frame vao buffer cua rep dang chay.
   *
   * @param {Array} worldLandmarks - 33 diem 3D tu MediaPipe
   */
  function pushFrame(worldLandmarks) {
    if (!enabled) return;
    if (!Array.isArray(worldLandmarks) || worldLandmarks.length < 29) return;
    const { points, torsoLength } = normalizeFrame(worldLandmarks);
    if (!points || !torsoLength) return;
    buffer.push({ points, t: Date.now() });
  }

  /**
   * Tinh goc 3D trung binh cua cac khop trong buffer hien tai.
   *
   * @returns {Array<{joint: string, angle: number}>}
   */
  function measureRepAngles() {
    if (!buffer.length) return [];
    const sums = new Map();
    for (const frame of buffer) {
      for (const joint of joints) {
        const angle = jointAngle3D(frame.points, joint);
        if (angle == null || !Number.isFinite(angle)) continue;
        if (!sums.has(joint)) sums.set(joint, { sum: 0, count: 0 });
        const entry = sums.get(joint);
        entry.sum += angle;
        entry.count += 1;
      }
    }
    return [...sums.entries()].map(([joint, entry]) => ({
      joint,
      angle: entry.sum / entry.count,
    }));
  }

  /**
   * Tinh khoang cach DTW giua quy dao nguoi tap va quy dao demo cua cung rep.
   *
   * @param {number} repIndex - chi so rep thu tu 0-based
   * @param {Array} userFrames - buffer frame cua rep vua ket thuc
   * @returns {number|null} null khi khong co du lieu de so sanh
   */
  function measureTrajectoryDistance(repIndex, userFrames) {
    if (!hasTrajectory || !userFrames.length) return null;
    const demoFrames = pickDemoFrames(demoFrameGroups, repIndex);
    if (!demoFrames.length) return null;
    const comparison = compareTrajectories(userFrames, demoFrames);
    if (!Number.isFinite(comparison.distance)) return null;
    return comparison.distance;
  }

  /**
   * Ket thuc 1 rep -> tinh diem so voi rep demo tuong ung.
   *
   * @returns {{score: number, details: object[]}|null} null khi khong cham duoc
   */
  function endRep() {
    if (!enabled) {
      buffer = [];
      lastRepDetails = null;
      return null;
    }
    const userAngles = measureRepAngles();
    // Buffer duoc giu lai de so sanh duong cong (DTW) truoc khi xoa.
    const userFrames = buffer;
    buffer = [];
    if (!userAngles.length) {
      lastRepDetails = null;
      return null;
    }

    const demoRep = pickDemoRep(demoReps, repCounter);
    const repIndex = repCounter;
    repCounter += 1;
    if (!demoRep) {
      lastRepDetails = null;
      return null;
    }

    const result = scoreRepAgainstDemo({
      userAngles,
      demoRep: demoRep.joints,
      rules,
      phase: "avg",
    });
    if (!result.details.length) {
      lastRepDetails = null;
      return null;
    }

    // Diem goc + diem quy dao (DTW) -> diem cua rep.
    const distance = measureTrajectoryDistance(repIndex, userFrames);
    const score = combineScores({ angleScore: result.score, distance });
    repScores.push(score);
    // Luu chi tiet do lech theo tung khop -> tracker dung de ghi loi tu the.
    lastRepDetails = result.details.map((detail) => ({
      joint: detail.joint,
      score: detail.score,
      measured: detail.measured,
      target: detail.target,
      deviation: detail.deviation,
    }));
    return { ...result, score, trajectoryDistance: distance };
  }

  /**
   * Diem cua set hien tai va reset bo dem rep (set moi).
   *
   * @returns {number|null} null khi khong cham duoc
   */
  function takeSetScore() {
    if (!enabled || !repScores.length) {
      repScores = [];
      repCounter = 0;
      lastRepDetails = null;
      return null;
    }
    const score = aggregateSetScore({ repScores, demoScore });
    repScores = [];
    repCounter = 0;
    lastRepDetails = null;
    return score;
  }

  /**
   * Cham diem MOT FRAME hien tai so voi tu the cua demo (bai HOLD).
   *
   * Bai HOLD khong co rep -> khong the dung `endRep()`. Thay vao do, tung
   * frame duoc so sanh truc tiep voi goc trung binh cua demo (rep 0) de
   * biet frame do co "dung tu the" khong.
   *
   * @param {Array} worldLandmarks - 33 diem 3D tu MediaPipe
   * @returns {{score: number, details: object[]}|null} null khi khong cham duoc
   */
  function scoreFrame(worldLandmarks) {
    if (!enabled) return null;
    const demoRep = pickDemoRep(demoReps, 0);
    if (!demoRep) return null;
    const { points } = normalizeFrame(worldLandmarks);
    if (!points) return null;

    const userAngles = [];
    for (const joint of joints) {
      const angle = jointAngle3D(points, joint);
      if (angle == null || !Number.isFinite(angle)) continue;
      userAngles.push({ joint, angle });
    }
    if (!userAngles.length) return null;

    const result = scoreRepAgainstDemo({
      userAngles,
      demoRep: demoRep.joints,
      rules,
      phase: "avg",
    });
    if (!result.details.length) return null;
    return result;
  }

  /**
   * Diem TU THE cua mot lan giu (bai HOLD).
   *
   * Khac voi bai REPS: bai HOLD khong co rep. Toan bo frame cua lan giu duoc
   * gom lai, goc 3D trung binh cua ca lan giu duoc so sanh voi goc cua demo.
   *
   * @returns {{score: number, details: object[], trajectoryDistance: number|null}|null}
   *          null khi khong cham duoc
   */
  function takeHoldPoseResult() {
    if (!enabled) {
      buffer = [];
      return null;
    }
    const userAngles = measureRepAngles();
    const userFrames = buffer;
    buffer = [];
    if (!userAngles.length) return null;

    const demoRep = pickDemoRep(demoReps, 0);
    if (!demoRep) return null;

    const result = scoreRepAgainstDemo({
      userAngles,
      demoRep: demoRep.joints,
      rules,
      phase: "avg",
    });
    if (!result.details.length) return null;
    // Bai HOLD: so sanh TOAN BO duong cong cua lan giu voi duong cong demo.
    const distance = measureTrajectoryDistance(0, userFrames);
    return {
      ...result,
      score: combineScores({ angleScore: result.score, distance }),
      trajectoryDistance: distance,
    };
  }

  /**
   * Diem TU THE cua mot lan giu (bai HOLD) — dang so.
   *
   * @returns {number|null} null khi khong cham duoc
   */
  function takeHoldPoseScore() {
    const result = takeHoldPoseResult();
    return result ? result.score : null;
  }

  /**
   * Diem trung binh cua set hien tai (khong reset).
   *
   * @returns {number|null}
   */
  function peekSetScore() {
    if (!enabled || !repScores.length) return null;
    return aggregateSetScore({ repScores, demoScore });
  }

  /**
   * Diem TU THE cua lan giu hien tai (bai HOLD) — dang so, KHONG reset buffer.
   *
   * Dung de hien thi diem dang so tren man tracking. Buffer frame duoc giu nguyen
   * de lan giu chua ket thuc van dung duoc de cham diem khi ket thuc set.
   *
   * @returns {number|null} null khi khong cham duoc
   */
  function peekHoldPoseScore() {
    if (!enabled) return null;
    const userAngles = measureRepAngles();
    if (!userAngles.length) return null;

    const demoRep = pickDemoRep(demoReps, 0);
    if (!demoRep) return null;

    const result = scoreRepAgainstDemo({
      userAngles,
      demoRep: demoRep.joints,
      rules,
      phase: "avg",
    });
    if (!result.details.length) return null;
    // DTW tinh tren buffer hien tai (khong xoa buffer).
    const distance = measureTrajectoryDistance(0, buffer);
    return combineScores({ angleScore: result.score, distance });
  }

  /** Xoá toan bo trang thai (dung khi reset tracker). */
  function reset() {
    buffer = [];
    repScores = [];
    repCounter = 0;
    lastRepDetails = null;
  }

  return {
    enabled,
    demoRepCount: demoReps.length,
    /** Demo co luu frame tho (du so sanh duong cong bang DTW khong)? */
    hasTrajectory,
    demoScore,
    pushFrame,
    endRep,
    takeSetScore,
    takeHoldPoseScore,
    takeHoldPoseResult,
    peekHoldPoseScore,
    scoreFrame,
    peekSetScore,
    reset,
    getRepScores: () => [...repScores],
    /**
     * Diem chi tiet cua rep vua hoan thanh (gia tri goc do + muc tieu demo).
     *
     * Dung de phat hien loi tu the theo do lech so voi demo — xem
     * `utils/demoFormIssues.js`.
     *
     * @returns {Array<{joint: string, score: number, measured: number, target: number, deviation: number}>|null}
     */
    getLastRepDetails: () => lastRepDetails,
  };
}
