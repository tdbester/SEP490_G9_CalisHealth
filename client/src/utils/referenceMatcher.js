/**
 * So sanh quy dao chuyen dong bang DTW (Dynamic Time Warping).
 *
 * Giai doan 4 cua ke hoach. Port truc tiep tu `scripts/benchmark-dtw.mjs`
 * (da kiem thu tinh dung o do) sang code production.
 *
 * VET DTW: demo quay cham 2.5s/rep, nguoi tap nhanh 1.5s/rep -> khong the
 * so frame i voi frame i. DTW tu tim duong cong khop toi uu giua hai chuoi
 * khac nhau ve do dai.
 *
 * THUAT TOAN: 3 phien ban
 *   - `dtwFull`   : O(N*M) bo nho (chi dung de kiem thu).
 *   - `dtwTwoRow` : O(M) bo nho - phien ban dung trong production.
 *   - `dtwBanded` : O(N*band) - them rang buoc Sakoe-Chiba, nhanh nhat.
 */

import { POSE_INDEX } from "./pose3d.js";

/** Chi so khop dua vao quy dao (theo thu tu dinh nghia). */
export const TRAJECTORY_JOINT_INDICES = [
  POSE_INDEX.LEFT_SHOULDER,
  POSE_INDEX.RIGHT_SHOULDER,
  POSE_INDEX.LEFT_ELBOW,
  POSE_INDEX.RIGHT_ELBOW,
  POSE_INDEX.LEFT_WRIST,
  POSE_INDEX.RIGHT_WRIST,
  POSE_INDEX.LEFT_HIP,
  POSE_INDEX.RIGHT_HIP,
  POSE_INDEX.LEFT_KNEE,
  POSE_INDEX.RIGHT_KNEE,
  POSE_INDEX.LEFT_ANKLE,
  POSE_INDEX.RIGHT_ANKLE,
];

/**
 * Trong so mac dinh cho 12 khop.
 *
 * Khớp ha (KNE / ANKLE) va khuyu co gia tri thay doi lon nhat khi chuyen dong
 * -> trong so cao. Vai/co tay it thay doi -> trong so thap.
 */
export const DEFAULT_JOINT_WEIGHTS = {
  shoulder: 0.8,
  elbow: 1.0,
  wrist: 0.6,
  hip: 1.0,
  knee: 1.0,
  ankle: 0.8,
};

/**
 * Trong so cho tung chi so landmark trong `TRAJECTORY_JOINT_INDICES`.
 *
 * @param {object} weights - theo ten khop
 * @returns {number[]}
 */
export function buildJointWeights(weights = DEFAULT_JOINT_WEIGHTS) {
  const order = [
    "shoulder", "shoulder",
    "elbow", "elbow",
    "wrist", "wrist",
    "hip", "hip",
    "knee", "knee",
    "ankle", "ankle",
  ];
  return order.map((name) => weights[name] ?? 1);
}

/**
 * Chi phi giua hai frame (tong binh phuong co trong so).
 *
 * @param {Array<number[]>} a
 * @param {Array<number[]>} b
 * @param {number[]} weights
 * @returns {number}
 */
export function frameCost(a, b, weights) {
  let sum = 0;
  for (let k = 0; k < a.length; k += 1) {
    const w = weights[k] ?? 1;
    const dx = a[k][0] - b[k][0];
    const dy = a[k][1] - b[k][1];
    const dz = a[k][2] - b[k][2];
    sum += w * (dx * dx + dy * dy + dz * dz);
  }
  return sum;
}

/**
 * DTW day du (O(N*M) bo nho) - dung de kiem thu so voi phien ban toi uu.
 *
 * @param {Array} a
 * @param {Array} b
 * @param {number[]} weights
 * @returns {number}
 */
export function dtwFull(a, b, weights) {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return 0;
  const dp = new Float64Array((n + 1) * (m + 1)).fill(Infinity);
  const stride = m + 1;
  dp[0] = 0;
  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const cost = frameCost(a[i - 1], b[j - 1], weights);
      const idx = i * stride + j;
      dp[idx] = cost + Math.min(dp[idx - 1], dp[idx - stride], dp[idx - stride - 1]);
    }
  }
  return dp[n * stride + m];
}

/**
 * DTW toi uu bo nho 2 hang (O(M) bo nho) - phien ban dung trong production.
 *
 * @param {Array} a
 * @param {Array} b
 * @param {number[]} weights
 * @returns {number}
 */
export function dtwTwoRow(a, b, weights) {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return 0;
  let prev = new Float64Array(m + 1).fill(Infinity);
  let cur = new Float64Array(m + 1).fill(Infinity);
  prev[0] = 0;

  for (let i = 1; i <= n; i += 1) {
    cur[0] = Infinity;
    for (let j = 1; j <= m; j += 1) {
      const cost = frameCost(a[i - 1], b[j - 1], weights);
      cur[j] = cost + Math.min(cur[j - 1], prev[j], prev[j - 1]);
    }
    const tmp = prev;
    prev = cur;
    cur = tmp;
  }
  return prev[m];
}

/**
 * DTW co rang buoc band (Sakoe-Chiba) - O(N * band).
 *
 * @param {Array} a
 * @param {Array} b
 * @param {number[]} weights
 * @param {number} band
 * @returns {number}
 */
export function dtwBanded(a, b, weights, band) {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return 0;
  const width = 2 * band + 1;
  const dp = new Float64Array((n + 1) * width).fill(Infinity);
  dp[band] = 0;

  for (let i = 1; i <= n; i += 1) {
    const rowBase = i * width;
    const prevBase = (i - 1) * width;
    for (let k = 0; k < width; k += 1) {
      const j = i - band + k;
      if (j < 1 || j > m) continue;
      const cost = frameCost(a[i - 1], b[j - 1], weights);
      const left = k > 0 ? dp[rowBase + k - 1] : Infinity;
      const up = k + 1 < width ? dp[prevBase + k + 1] : Infinity;
      const diag = dp[prevBase + k];
      dp[rowBase + k] = cost + Math.min(left, up, diag);
    }
  }
  const kEnd = m - n + band;
  if (kEnd < 0 || kEnd >= width) return Infinity;
  return dp[n * width + kEnd];
}

/**
 * Chon band toi uu: phai du rong de chua duoc do lech do dai giua hai chuoi.
 *
 * @param {number} n
 * @param {number} m
 * @param {number} ratio
 * @param {number} minRatio
 * @returns {number}
 */
export function autoBand(n, m, ratio = 0.25, minRatio = 0.08) {
  const spread = Math.abs(n - m);
  const base = Math.max(n, m) * ratio;
  return Math.max(2, Math.ceil(base + spread * 1.2), Math.ceil(Math.max(n, m) * minRatio));
}

/**
 * Chuyen mot frame `{ points }` thanh vector toa do cho cac khop theo doi.
 *
 * @param {object} frame
 * @param {Array<number>} indices
 * @returns {number[]|null}
 */
export function frameVector(frame, indices = TRAJECTORY_JOINT_INDICES) {
  if (!frame || !Array.isArray(frame.points)) return null;
  const vector = [];
  for (const index of indices) {
    const point = frame.points[index];
    if (!point) return null;
    vector.push([point.x ?? 0, point.y ?? 0, point.z ?? 0]);
  }
  return vector;
}

/**
 * Chuyen danh sach frame thanh ma tran vector cho DTW.
 *
 * @param {Array} frames
 * @param {Array<number>} indices
 * @returns {Array}
 */
export function toVectorSeries(frames, indices = TRAJECTORY_JOINT_INDICES) {
  if (!Array.isArray(frames)) return [];
  return frames
    .map((frame) => frameVector(frame, indices))
    .filter((vector) => vector !== null);
}

/**
 * Parse chuoi JSON landmark cua server thanh danh sach diem 3D.
 *
 * <p>Server luu `landmarks_json` lai CHOI (dang string) de tiet kiem dung luong.
 * Client phai parse ra moi so sanh duoc voi quy dao cua nguoi tap.
 *
 * @param {string|Array} landmarksJson
 * @returns {Array<{x: number, y: number, z: number}>}
 */
export function parseLandmarksJson(landmarksJson) {
  if (Array.isArray(landmarksJson)) return landmarksJson;
  if (typeof landmarksJson !== "string" || !landmarksJson.trim()) return [];
  try {
    const parsed = JSON.parse(landmarksJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    // JSON hong -> coi nhu khong co frame (khong nem loi ra ngoai).
    return [];
  }
}

/**
 * Gom cac frame tham chieu theo `repIndex` va tra ve theo thu tu.
 *
 * <p>Moi rep cua demo co bo frame rieng; DTW so sanh TUNG REP mot (rep cua nguoi
 * tap voi rep cung chi so cua demo) chu khong so ca bai voi ca bai.
 *
 * @param {Array} frames - dong tu server (`{ repIndex, frameIndex, landmarksJson }`)
 * @returns {Array<{repIndex: number, frames: Array}>}
 */
export function groupFramesByRepIndex(frames) {
  const grouped = new Map();
  for (const row of Array.isArray(frames) ? frames : []) {
    const repIndex = Number(row?.repIndex);
    if (!Number.isFinite(repIndex)) continue;
    const points = parseLandmarksJson(row?.landmarksJson);
    if (!points.length) continue;
    if (!grouped.has(repIndex)) grouped.set(repIndex, { repIndex, frames: [] });
    // GIU `frameIndex` de sap xep dung thu tu frame trong 1 rep.
    grouped.get(repIndex).frames.push({ points, frameIndex: Number(row?.frameIndex) });
  }
  return [...grouped.values()]
    .sort((a, b) => a.repIndex - b.repIndex)
    .map((entry) => ({
      repIndex: entry.repIndex,
      frames: entry.frames.sort((a, b) => frameOrder(a) - frameOrder(b)),
    }));
}

/**
 * Thu tu frame trong 1 rep (frame index neu co, duoi la thu tu vao).
 *
 * @param {object} frame
 * @param {number} fallback
 * @returns {number}
 */
function frameOrder(frame, fallback = 0) {
  const index = Number(frame?.frameIndex);
  return Number.isFinite(index) ? index : fallback;
}
/**
 * So sanh hai quy dao va tra ve khoang cach chuan hoa (0 = giong het).
 *
 * @param {Array} userFrames
 * @param {Array} demoFrames
 * @param {object} options
 * @param {number[]} options.indices - chi so khop
 * @param {object} options.weights - trong so theo ten khop
 * @param {boolean} options.banded - dung DTW co band (nhanh hon)
 * @returns {{distance: number, cost: number, userFrames: number, demoFrames: number}}
 */
export function compareTrajectories(userFrames, demoFrames, {
  indices = TRAJECTORY_JOINT_INDICES,
  weights = DEFAULT_JOINT_WEIGHTS,
  banded = true,
} = {}) {
  const user = toVectorSeries(userFrames, indices);
  const demo = toVectorSeries(demoFrames, indices);
  if (!user.length || !demo.length) {
    return { distance: 1, cost: Infinity, userFrames: user.length, demoFrames: demo.length };
  }

  const jointWeights = buildJointWeights(weights);
  const n = user.length;
  const m = demo.length;

  let cost;
  if (banded) {
    const band = autoBand(n, m);
    cost = dtwBanded(user, demo, jointWeights, band);
    // Band co the khong chua duoc duong toi uu -> thu lai bang 2 hang.
    if (!Number.isFinite(cost)) {
      cost = dtwTwoRow(user, demo, jointWeights);
    }
  } else {
    cost = dtwTwoRow(user, demo, jointWeights);
  }

  // Chu hoa theo so cap (n*m) de quy doi giua 2 nguoi khac chieu cao.
  // Cong thuc trong tai lieu: distance = sqrt(DTW_final / (S_user * S_demo)).
  const normalized = cost / (n * m);
  return {
    distance: Math.sqrt(normalized),
    cost,
    userFrames: n,
    demoFrames: m,
  };
}
