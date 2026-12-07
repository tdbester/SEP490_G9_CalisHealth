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
 * So moc tu the toi da cua demo (dung cho bai HOLD).
 *
 * <p>Video demo co the dai (hang tram frame). So sanh tung frame voi tat ca
 * moc se ton CPU -> gioi han so moc lai.
 */
const MAX_DEMO_POSE_MASKS = 120;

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
 * Tao moc tu the cua demo theo TUNG REP (fallback khi demo khong luu frame).
 *
 * <p>Moi rep trong demo co 1 goc trung binh cho moi khop -> moc tu the cua rep
 * do dung de so sanh khi khong co frame tho (chi co `reps`).
 *
 * @param {Array} demoReps - ket qua `groupRepsByIndex`
 * @returns {Array<object>} danh sach moc (`{ [joint]: { avgAngle } }`)
 */
export function buildDemoRepMasks(demoReps) {
  const masks = [];
  for (const rep of Array.isArray(demoReps) ? demoReps : []) {
    const mask = {};
    for (const [joint, entry] of Object.entries(rep?.joints || {})) {
      const angle = entry?.avgAngle;
      if (angle == null || !Number.isFinite(angle)) continue;
      mask[joint] = { avgAngle: angle };
    }
    if (Object.keys(mask).length) masks.push(mask);
  }
  return masks;
}

/**
 * Tao moc tu the cua demo theo TUNG FRAME (dung cho bai HOLD).
 *
 * <p>Moi frame demo duoc chuyen thanh bo goc 3D cua cac khop can theo doi, dung
 * lam "moc" de so sanh voi frame cua nguoi tap. Nguoi tap duoc coi la "dung
 * tu the" o BAT KY moc nao -> diem tot nhat trong tat ca moc.
 *
 * <p>Video demo cua bai CHUYEN DONG (arm circles, shoulder mobility...) co
 * nhieu rep, moi rep mot vi tri trong chu ky — day la ly do bai HOLD truoc day
 * khong dem duoc thoi gian (chi so voi rep 0).
 *
 * @param {Array} demoFrameGroups - ket qua `groupFramesByRepIndex`
 * @param {string[]} joints - cac khop can so sanh
 * @returns {Array<object>} danh sach moc (`{ [joint]: { avgAngle } }`)
 */
export function buildDemoPoseMasks(demoFrameGroups, joints = TRACKED_JOINTS) {
  const masks = [];
  for (const group of Array.isArray(demoFrameGroups) ? demoFrameGroups : []) {
    for (const frame of Array.isArray(group?.frames) ? group.frames : []) {
      const points = frame?.points;
      if (!Array.isArray(points) || points.length < 29) continue;
      const mask = {};
      for (const joint of joints) {
        const angle = jointAngle3D(points, joint);
        if (angle == null || !Number.isFinite(angle)) continue;
        mask[joint] = { avgAngle: angle };
      }
      // Can it nhat mot khop co gia tri moi so sanh duoc.
      if (!Object.keys(mask).length) continue;
      masks.push(mask);
      // Gioi han so moc -> tranh so sanh qua nhieu lan moi frame (video demo
      // dai co the co hang tram frame).
      if (masks.length >= MAX_DEMO_POSE_MASKS) return masks;
    }
  }
  return masks;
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
/**
 * Chon khop chinh cua bai: khop co bien do ROM trung binh LON NHAT qua cac
 * rep cua demo.
 *
 * Khop chinh la khop "di chuyen" cua bai (dau goi cho squat, khuỷu tay cho
 * push-up...). Noi dung nhieu hon cac khop phu -> khi cham diem, khop chinh
 * duoc nhan trong so lon hon (xem `SCORING_TUNING.primaryJointWeight`).
 *
 * @param {Array} demoReps - ket qua `groupRepsByIndex`
 * @returns {string|null} ten khop (KNEE | ELBOW | ...)
 */
export function pickPrimaryJointFromReps(demoReps) {
  const byJoint = new Map();
  for (const rep of Array.isArray(demoReps) ? demoReps : []) {
    for (const [joint, entry] of Object.entries(rep?.joints || {})) {
      const name = String(joint || "").toUpperCase();
      const top = Number(entry?.topAngle);
      const bottom = Number(entry?.bottomAngle);
      if (!name || !Number.isFinite(top) || !Number.isFinite(bottom)) continue;
      if (!byJoint.has(name)) byJoint.set(name, []);
      byJoint.get(name).push({ topAngle: top, bottomAngle: bottom });
    }
  }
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
  return primaryJoint;
}

/**
 * Tao phien cham diem theo demo.
 *
 * @param {object} options
 * @param {object} options.reference - du lieu tu server
 *        (`{ hasReference, demoScore, reps, frames }`)
 * @param {Array} options.rules - form rules tu server (lay `weight` + `tolerance`)
 * @param {string[]} options.joints - cac khop can so sanh
 * @param {string} [options.primaryJoint] - khop chinh cua bai. Neu bo trong ->
 *        suy ra tu `reference.reps` (khop co bien do ROM lon nhat).
 * @returns {object} phien cham diem
 */
export function createDemoScoringSession({
  reference,
  rules,
  joints = TRACKED_JOINTS,
  primaryJoint: primaryJointOption = null,
} = {}) {
  const demoReps = groupRepsByIndex(reference?.reps);
  // Frame tho cua demo (dung cho DTW) — server tra kèm theo `repIndex`.
  const demoFrameGroups = groupFramesByRepIndex(reference?.frames);
  const enabled = !!reference?.hasReference && demoReps.length > 0;
  const demoScore = reference?.demoScore ?? null;
  /**
   * Khop chinh cua bai — nhan trong so lon hon khi cham diem.
   *
   * Uu tien gia tri truyen vao (tracker da suy ra cung cach) -> tranh 2 noi
   * tinh khac nhau.
   */
  const primaryJoint = primaryJointOption
    || (enabled ? pickPrimaryJointFromReps(demoReps) : null);
  /** Co the so sanh duong cong khong (demo da luu frame tho chua?). */
  const hasTrajectory = demoFrameGroups.some((group) => group.frames.length > 1);

  /**
   * Moc tu the cua demo theo TUNG FRAME (dung cho bai HOLD).
   *
   * <p>Bai HOLD co thể co video demo la bai CHUYEN DONG (arm circles, shoulder
   * mobility flow...): chu ky cua video co nhieu rep, moi rep mot vi tri khac
   * nhau. Neu chi so voi goc TRUNG BINH cua rep 0, nguoi tap o vi tri khac se
   * lech > 15 do -> diem < nguong sach -> `cleanSeconds` KHONG BAO GIO tang ->
   * dong ho giu dung im (bug "Arm Circles & Shoulder Mobility Flow").
   *
   * <p>Dung muc tu the theo frame: nguoi tap duoc cham duoc o BAT KY pha nao
   * cua chu ky — dung nghĩa cua bai "giu co" la giu duoc o VI TRI nao cung
   * dung trong chu ky.
   *
   * <p>Neu demo khong luu frame tho -> khong co moc frame -> quay ve so voi
   * goc trung binh cua tung rep (phuong an A).
   */
  const demoPoseMasks = buildDemoPoseMasks(demoFrameGroups, joints);

  /**
   * So bo goc do cua nguoi tap voi TAT CA cac moc tu the cua demo -> diem tot nhat.
   *
   * @param {Array} userAngles - `[{ joint, angle }]`
   * @returns {{score: number, details: object[]}|null}
   */
  function scoreAgainstAngles(userAngles) {
    if (!Array.isArray(userAngles) || !userAngles.length) return null;
    // Uu tien moc theo FRAME (chinh xac nhat) -> fallback sang moc theo REP.
    const targets = demoPoseMasks.length ? demoPoseMasks : buildDemoRepMasks(demoReps);
    let best = null;
    for (const target of targets) {
      const result = scoreRepAgainstDemo({
        userAngles,
        demoRep: target,
        rules,
        phase: "avg",
        primaryJoint,
      });
      if (!result.details.length) continue;
      if (!best || result.score > best.score) best = result;
    }
    return best;
  }

  /**
   * Diem frame hien tai so voi TAT CA cac moc tu the cua demo -> diem tot nhat.
   *
   * @param {Array} points - diem 3D chuan hoa
   * @returns {{score: number, details: object[]}|null}
   */
  function scoreAgainstDemoPoses(points) {
    const userAngles = [];
    for (const joint of joints) {
      const angle = jointAngle3D(points, joint);
      if (angle == null || !Number.isFinite(angle)) continue;
      userAngles.push({ joint, angle });
    }
    return scoreAgainstAngles(userAngles);
  }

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
      primaryJoint,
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
   * frame duoc so sanh truc tiep voi tu the cua demo de biet frame do co
   * "dung tu the" khong.
   *
   * QUAN TRONG: so voi TAT CA cac moc tu the cua demo, lay diem tot nhat.
   *
   * <p>Bai HOLD co thể chứa video demo là bài CHUYEN DONG (arm circles,
   * shoulder mobility flow...): video co nhieu rep, moi rep mot vi tri
   * khuac nhau trong chu ky. Neu chi so voi rep 0, nguoi tap o vi tri nao
   * khac rep 0 se lech > 15 do -> diem < nguong sach -> `cleanSeconds` KHONG
   * BAO GIO tang -> dong ho giu dung im (bug: "Arm Circles & Shoulder
   * Mobility Flow" khong chay thoi gian).
   *
   * <p>Quy tac dung: giu duoc o BAT KY vi tri nao trong chu ky deu la "dung
   * tu the" -> so voi tung moc va lay diem cao nhat.
   *
   * @param {Array} worldLandmarks - 33 diem 3D tu MediaPipe
   * @returns {{score: number, details: object[]}|null} null khi khong cham duoc
   */
  function scoreFrame(worldLandmarks) {
    if (!enabled) return null;
    if (!demoReps.length) return null;
    const { points } = normalizeFrame(worldLandmarks);
    if (!points) return null;
    return scoreAgainstDemoPoses(points);
  }

  /**
   * Diem TU THE cua mot lan giu (bai HOLD).
   *
   * Khac voi bai REPS: bai HOLD khong co rep. Toan bo frame cua lan giu duoc
   * gom lai, goc 3D trung binh cua ca lan giu duoc so sanh voi goc cua demo.
   *
   * <p>So voi TAT CA cac moc tu the cua demo va lay diem tot nhat (xem `scoreFrame`).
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
    if (!demoReps.length) return null;

    const best = scoreAgainstAngles(userAngles);
    if (!best) return null;
    // Bai HOLD: so sanh TOAN BO duong cong cua lan giu voi duong cong demo.
    const distance = measureTrajectoryDistance(0, userFrames);
    return {
      ...best,
      score: combineScores({ angleScore: best.score, distance }),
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
    if (!demoReps.length) return null;

    // So voi tat ca moc tu the cua demo -> diem tot nhat.
    const best = scoreAgainstAngles(userAngles);
    if (!best) return null;
    // DTW tinh tren buffer hien tai (khong xoa buffer).
    const distance = measureTrajectoryDistance(0, buffer);
    return combineScores({ angleScore: best.score, distance });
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
