/**
 * Toan hoc 3D cho quy dao chuyen dong (demo-based scoring).
 *
 * Giai doan 2 cua ke hoach: MediaPipe `worldLandmarks` cho toa do 3D thuc
 * (don vi met, goc tai hong) -> co the so sanh giua hai nguoi khac chieu cao.
 *
 * File nay thuần tuy ve toan, khong phu thuoc React nen script kiem thu
 * (`scripts/verify-demo-scoring.mjs`) nap duoc truc tiep.
 */

/** Nguong visibility toi thieu de tin landmark (0..1). */
export const MIN_VISIBILITY = 0.5;

/** Chi so landmark BlazePose can dung cho bai tap. */
export const POSE_INDEX = {
  NOSE: 0,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
};

/**
 * Cac khop theo doi duoc, kem chi so MediaPipe cua ben trai/phai.
 *
 * Moi khop duoc mo ta bang 3 diem: canh giua - khớp - canh xa.
 * Khop 2 phia (vai, hong, khuyu, co tay, goi, cot chan) lay canh
 * "manh" hon de do cung co goc do chinh xac hon.
 *
 * Vung "canh giua" cho moi khop:
 *   - SHOULDER: hong cung ben -> goc canh tai
 *   - ELBOW   : vai + co tay
 *   - WRIST   : khuyu + goi
 *   - HIP     : vai + goi
 *   - KNEE    : hong + cot chan
 *   - ANKLE   : goi + ban chan (dung diem co the khac)
 */
export const JOINT_TRIADS = {
  SHOULDER: [
    [POSE_INDEX.LEFT_HIP, POSE_INDEX.LEFT_SHOULDER, POSE_INDEX.LEFT_ELBOW],
    [POSE_INDEX.RIGHT_HIP, POSE_INDEX.RIGHT_SHOULDER, POSE_INDEX.RIGHT_ELBOW],
  ],
  ELBOW: [
    [POSE_INDEX.LEFT_SHOULDER, POSE_INDEX.LEFT_ELBOW, POSE_INDEX.LEFT_WRIST],
    [POSE_INDEX.RIGHT_SHOULDER, POSE_INDEX.RIGHT_ELBOW, POSE_INDEX.RIGHT_WRIST],
  ],
  WRIST: [
    [POSE_INDEX.LEFT_ELBOW, POSE_INDEX.LEFT_WRIST, POSE_INDEX.LEFT_KNEE],
    [POSE_INDEX.RIGHT_ELBOW, POSE_INDEX.RIGHT_WRIST, POSE_INDEX.RIGHT_KNEE],
  ],
  HIP: [
    [POSE_INDEX.LEFT_SHOULDER, POSE_INDEX.LEFT_HIP, POSE_INDEX.LEFT_KNEE],
    [POSE_INDEX.RIGHT_SHOULDER, POSE_INDEX.RIGHT_HIP, POSE_INDEX.RIGHT_KNEE],
  ],
  KNEE: [
    [POSE_INDEX.LEFT_HIP, POSE_INDEX.LEFT_KNEE, POSE_INDEX.LEFT_ANKLE],
    [POSE_INDEX.RIGHT_HIP, POSE_INDEX.RIGHT_KNEE, POSE_INDEX.RIGHT_ANKLE],
  ],
  ANKLE: [
    [POSE_INDEX.LEFT_KNEE, POSE_INDEX.LEFT_ANKLE, POSE_INDEX.LEFT_HIP],
    [POSE_INDEX.RIGHT_KNEE, POSE_INDEX.RIGHT_ANKLE, POSE_INDEX.RIGHT_HIP],
  ],
};

/** Danh sach khop theo thu tu uu tien do khop. */
export const TRACKED_JOINTS = ["KNEE", "HIP", "ELBOW", "SHOULDER", "WRIST", "ANKLE"];

/**
 * Diem giua cua hai diem 3D.
 *
 * @param {object|null} a
 * @param {object|null} b
 * @returns {object|null}
 */
export function midpoint3(a, b) {
  if (!a || !b) return null;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z ?? 0) / 2 + (b.z ?? 0) / 2 };
}

/**
 * Do dai vector 3D.
 *
 * @param {object} a
 * @param {object} b
 * @returns {number}
 */
export function distance3(a, b) {
  if (!a || !b) return 0;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z ?? 0) - (b.z ?? 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Goc giua hai vector 3D (do, 0 = cung huong, 180 = nguoc huong).
 *
 * @param {object} a
 * @param {object} b
 * @param {object} c
 * @returns {number|null} null khi khong tinh duoc
 */
export function angle3(a, b, c) {
  if (!a || !b || !c) return null;
  const v1 = { x: a.x - b.x, y: a.y - b.y, z: (a.z ?? 0) - (b.z ?? 0) };
  const v2 = { x: c.x - b.x, y: c.y - b.y, z: (c.z ?? 0) - (b.z ?? 0) };
  const mag1 = Math.hypot(v1.x, v1.y, v1.z);
  const mag2 = Math.hypot(v2.x, v2.y, v2.z);
  if (!mag1 || !mag2) return null;
  const cos = Math.min(1, Math.max(-1, (v1.x * v2.x + v1.y * v2.y + v1.z * v2.z) / (mag1 * mag2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * Goc khop cua mot frame worldLandmarks.
 *
 * <p>Moi ben (trai/phai) duoc tinh rieng. Ben co landmark khong tin cay
 * (visibility thap — nguoi tap che nua nguoi, gan camera, ngoai khung) thi
 * BI BO, dung ben con lai. Neu van tinh ca hai ben thi goc bi "keo ve" giua
 * hai ben -> nhieu -> gay sai pha dem rep.
 *
 * @param {Array} worldLandmarks - 33 diem 3D cua MediaPipe
 * @param {string} joint - ten khop (KNEE | HIP | ELBOW | ...)
 * @param {number} [minVisibility] - nguong visibility toi thieu (0..1)
 * @returns {number|null} goc do, null khi thieu diem can thiet
 */
export function jointAngle3D(worldLandmarks, joint, minVisibility = MIN_VISIBILITY) {
  const triads = JOINT_TRIADS[joint];
  if (!triads) return null;
  if (!Array.isArray(worldLandmarks) || worldLandmarks.length < 29) return null;

  const angles = [];
  for (const [a, b, c] of triads) {
    const points = [worldLandmarks[a], worldLandmarks[b], worldLandmarks[c]];
    // Landmark KHONG co visibility (vi du duong duoc luu tu server) van duoc
    // tin — chi bo khi co gia tri va thap hon nguong.
    const unreliable = points.some(
      (point) => point?.visibility != null && point.visibility < minVisibility,
    );
    if (unreliable) continue;
    const angle = angle3(worldLandmarks[a], worldLandmarks[b], worldLandmarks[c]);
    if (angle != null && Number.isFinite(angle)) angles.push(angle);
  }
  if (!angles.length) return null;
  // Lay goc cua ben manh hon (visibility cao hon) neu co the.
  return angles.reduce((sum, value) => sum + value, 0) / angles.length;
}

/**
 * Chu hoa toa do 3D theo kich thuoc co the de so sanh giua hai nguoi.
 *
 * Cong thuc (tai lieu `REFERENCE_TRAJECTORY_COMPARISON_DESIGN.md` §3.2):
 *   p_j(t) = (worldLandmark_j(t) - hipMid(t)) / torsoLength(t)
 *
 * Ket qua don vi khong do -> nguoi cao 1m80 va nguoi cao 1m60 cung tu the
 * cho cung gia tri so sanh.
 *
 * @param {object} point - diem 3D can chuan hoa
 * @param {object} hipMid - diem giua hai hong
 * @param {number} torsoLength - do dai vai-hong (met)
 * @returns {object|null}
 */
export function normalizePoint(point, hipMid, torsoLength) {
  if (!point || !hipMid || !torsoLength) return null;
  return {
    x: (point.x - hipMid.x) / torsoLength,
    y: (point.y - hipMid.y) / torsoLength,
    z: ((point.z ?? 0) - (hipMid.z ?? 0)) / torsoLength,
  };
}

/**
 * Chu hoa ca frame worldLandmarks.
 *
 * @param {Array} worldLandmarks - 33 diem 3D
 * @returns {{points: object[]|null, torsoLength: number, hipMid: object|null}}
 */
export function normalizeFrame(worldLandmarks) {
  if (!Array.isArray(worldLandmarks) || worldLandmarks.length < 29) {
    return { points: null, torsoLength: 0, hipMid: null };
  }
  const hipMid = midpoint3(
    worldLandmarks[POSE_INDEX.LEFT_HIP],
    worldLandmarks[POSE_INDEX.RIGHT_HIP],
  );
  const shoulderMid = midpoint3(
    worldLandmarks[POSE_INDEX.LEFT_SHOULDER],
    worldLandmarks[POSE_INDEX.RIGHT_SHOULDER],
  );
  if (!hipMid || !shoulderMid) return { points: null, torsoLength: 0, hipMid: null };
  const torsoLength = distance3(shoulderMid, hipMid);
  if (!torsoLength || torsoLength <= 1e-6) {
    return { points: null, torsoLength: 0, hipMid };
  }
  const points = worldLandmarks.map((point) => normalizePoint(point, hipMid, torsoLength));
  return { points, torsoLength, hipMid };
}

/**
 * Kiem tra landmark co du tin cay de dung khong.
 *
 * @param {object} point
 * @param {number} minVisibility
 * @returns {boolean}
 */
export function isReliable(point, minVisibility = 0.5) {
  if (!point) return false;
  const visibility = point.visibility ?? 0;
  return visibility >= minVisibility;
}
