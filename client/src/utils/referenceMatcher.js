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
 * Tim duong cong khop toi uu giua hai chuoi frame (DTW) va tra ve DANH SACH CAP.
 *
 * <p>Khac voi `dtwTwoRow` (chi tra ve tong chi phi), ham nay tra ve duong
 * cong khop de biet frame nao cua chuoi A tuong ung voi frame nao cua chuoi B.
 * Duong cong nay dung de CHAM DIEM THEO PHA: moi cap (i, j) cho phep so sanh
 * goc khop tai frame i cua nguoi tap voi goc khop tai frame j cua demo.
 *
 * <p>VI SAO CAN: nguoi tap cham hon demo thi cac moc khong trung nhau. So sanh
 * "goc trung binh cua ca rep" voi "goc trung binh cua demo" cho ket qua lech
 * lon (nguoi moi xuong sau) dù hinh dang thuc te giong het. Can chinh theo
 * duong cong cong la cach so sanh cong bang.
 *
 * @param {Array<number[]>} a - chuoi vector cua nguoi tap
 * @param {Array<number[]>} b - chuoi vector cua demo
 * @param {number[]} [weights] - trong so tung khop
 * @returns {Array<[number, number]>} danh sach cap `[indexA, indexB]`
 */
export function dtwAlignment(a, b, weights = null) {
  const n = Array.isArray(a) ? a.length : 0;
  const m = Array.isArray(b) ? b.length : 0;
  if (!n || !m) return [];

  const stride = m + 1;
  const dp = new Float64Array((n + 1) * stride).fill(Infinity);
  dp[0] = 0;
  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const cost = frameCost(a[i - 1], b[j - 1], weights);
      const idx = i * stride + j;
      dp[idx] = cost + Math.min(dp[idx - 1], dp[idx - stride], dp[idx - stride - 1]);
    }
  }

  // Truot nguoc de lay duong cong toi uu.
  //
  // Canh "diagonal" la dp[i-1][j-1], "up" la dp[i-1][j], "left" la dp[i][j-1].
  const path = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    path.push([i - 1, j - 1]);
    const diag = dp[(i - 1) * stride + (j - 1)];
    const up = dp[(i - 1) * stride + j];
    const left = dp[i * stride + (j - 1)];
    if (diag <= up && diag <= left) {
      i -= 1;
      j -= 1;
    } else if (up <= left) {
      i -= 1;
    } else {
      j -= 1;
    }
  }
  return path.reverse();
}

/**
 * Can chinh chuoi frame cua nguoi tap voi mot DOAN bat ky cua chuoi demo
 * (Subsequence DTW).
 *
 * <p>KHAC BIET QUAN TRONG so voi `alignFramesByDtw`:
 * <ul>
 *   <li>DTW thuong BAT BUOC khop ca hai dau cua hai chuoi. Chuoi cua nguoi tap
 *       do TRACKER tach theo chu ky DINH -&gt; DINH, trong khi chuoi demo duoc
 *       tach theo moc DAY ROM -&gt; DAY ROM. Hai chuoi lech nua chu ky nen DTW
 *       thuong khong khop duoc -&gt; do lech goc rat lon -&gt; diem rep rut xuong
 *       ~50 du nguoi tap y het.</li>
 *   <li>Subsequence DTW cho phep chuoi demo duoc cat theo bat ky doan nao.
 *       Nho vay nguoi tap cham hon hay nhanh hon demo deu duoc canh chinh dung
 *       pha, va diem phan anh DUNG hinh dang cua nguoi tap.</li>
 * </ul>
 *
 * @param {Array<number[]>} a - chuoi vector cua nguoi tap (phai duoc bao phu toan bo)
 * @param {Array<number[]>} b - chuoi vector cua demo (duoc cat tu do)
 * @param {number[]} [weights] - trong so tung khop
 * @returns {{path: Array<[number, number]>, cost: number}} duong cong va chi phi
 */
export function subsequenceAlignment(a, b, weights = null) {
  const n = Array.isArray(a) ? a.length : 0;
  const m = Array.isArray(b) ? b.length : 0;
  if (!n || !m) return { path: [], cost: Infinity };

  const stride = m + 1;
  const dp = new Float64Array((n + 1) * stride).fill(Infinity);

  // Demo co the bat dau o BAT KY frame nao -> khoi tao 0 cho ca hang 0.
  for (let j = 0; j <= m; j += 1) dp[j] = 0;
  // Nguoi tap phai duoc bao phu toan bo -> cot 0 cua cac hang sau la Infinity.
  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const cost = frameCost(a[i - 1], b[j - 1], weights);
      dp[i * stride + j] = cost + Math.min(
        dp[(i - 1) * stride + j],
        dp[i * stride + (j - 1)],
        dp[(i - 1) * stride + (j - 1)],
      );
    }
  }

  // Demo duoc ket thuc o bat ky frame nao -> chon diem tot nhat tren hang cuoi.
  let bestJ = 1;
  let best = Infinity;
  for (let j = 1; j <= m; j += 1) {
    const value = dp[n * stride + j];
    if (value < best) {
      best = value;
      bestJ = j;
    }
  }

  const path = [];
  let i = n;
  let j = bestJ;
  while (i > 0 && j > 0) {
    path.push([i - 1, j - 1]);
    const diag = dp[(i - 1) * stride + (j - 1)];
    const up = dp[(i - 1) * stride + j];
    const left = dp[i * stride + (j - 1)];
    if (diag <= up && diag <= left) {
      i -= 1;
      j -= 1;
    } else if (up <= left) {
      i -= 1;
    } else {
      j -= 1;
    }
  }
  path.reverse();
  return { path, cost: best };
}

/**
 * Can chinh hai danh sach frame theo duong cong SUBSEQUENCE DTW.
 *
 * @param {Array} userFrames - frame cua nguoi tap (`{ points }`)
 * @param {Array} demoFrames - frame cua demo (`{ points }`)
 * @param {object} [options]
 * @param {number[]} [options.indices] - chi so khop dung de tinh chi phi
 * @param {object} [options.weights] - trong so theo ten khop
 * @returns {Array<{userFrame: object, demoFrame: object}>} cac cap da can chinh
 */
export function alignFramesBySubsequenceDtw(userFrames, demoFrames, {
  indices = TRAJECTORY_JOINT_INDICES,
  weights = DEFAULT_JOINT_WEIGHTS,
} = {}) {
  const user = Array.isArray(userFrames) ? userFrames : [];
  const demo = Array.isArray(demoFrames) ? demoFrames : [];
  if (!user.length || !demo.length) return [];

  const userVectors = toVectorSeries(user, indices);
  const demoVectors = toVectorSeries(demo, indices);
  if (!userVectors.length || !demoVectors.length) return [];

  const jointWeights = buildJointWeights(weights);
  const { path } = subsequenceAlignment(userVectors, demoVectors, jointWeights);
  return path.map(([ui, di]) => ({
    userFrame: user[ui],
    demoFrame: demo[di],
  }));
}

/**
 * Can chinh hai danh sach frame theo duong cong DTW -> so sanh theo pha.
 *
 * @param {Array} userFrames - frame cua nguoi tap (`{ points }`)
 * @param {Array} demoFrames - frame cua demo (`{ points }`)
 * @param {object} [options]
 * @param {number[]} [options.indices] - chi so khop dung de tinh chi phi
 * @param {object} [options.weights] - trong so theo ten khop
 * @returns {Array<{userFrame: object, demoFrame: object}>} cac cap da can chinh
 */
export function alignFramesByDtw(userFrames, demoFrames, {
  indices = TRAJECTORY_JOINT_INDICES,
  weights = DEFAULT_JOINT_WEIGHTS,
} = {}) {
  const user = Array.isArray(userFrames) ? userFrames : [];
  const demo = Array.isArray(demoFrames) ? demoFrames : [];
  if (!user.length || !demo.length) return [];

  const userVectors = toVectorSeries(user, indices);
  const demoVectors = toVectorSeries(demo, indices);
  if (!userVectors.length || !demoVectors.length) return [];

  const jointWeights = buildJointWeights(weights);
  const path = dtwAlignment(userVectors, demoVectors, jointWeights);
  return path.map(([ui, di]) => ({
    userFrame: user[ui],
    demoFrame: demo[di],
  }));
}

/**
 * Chuan hoa PHA cua mot chuoi frame (giai doan 8).
 *
 * <p>VA SAO CAN: video demo cham hon nguoi tap (demo 12 frame, nguoi tap 6
 * frame cho CUNG mot chu ky). Neu so sanh truc tiep bang DTW subsequence, DTW
 * phai phu het 12 frame demo bang 6 frame cua nguoi tap -> chi phi cong don
 * o cac frame demo thua -> khoang cach DTW to -> diem rep sup (hien tuong
 * "0% chinh xac").
 *
 * <p>Giai phap: RESAMPLE ca hai chuoi ve CUNG so mau theo CHI SO (khong theo
 * thoi gian) -> hai chuoi luon cung do dai, cung hinh dang, nguoi tap nhanh
 * hay cham deu duoc so sanh dung pha. Chi can giu nguyen hinh dang (chu ky
 * dinh -> dinh) la dung.
 *
 * @param {Array} frames - chuoi frame (`{ points }`)
 * @param {number} count - so mau dich chuan hoa
 * @returns {Array} chuoi frame da resample
 */
export function resampleFramesByPhase(frames, count = 32) {
  const list = (Array.isArray(frames) ? frames : [])
    .filter((frame) => Array.isArray(frame?.points) && frame.points.length);
  const target = Math.max(2, Math.floor(count) || 2);
  if (!list.length) return [];
  if (list.length === 1) {
    return [{ points: list[0].points.map((point) => ({ ...point })) }];
  }
  const result = [];
  for (let i = 0; i < target; i += 1) {
    const pos = (i / (target - 1)) * (list.length - 1);
    const low = Math.floor(pos);
    const high = Math.min(list.length - 1, low + 1);
    const frac = pos - low;
    if (frac <= 1e-9) {
      result.push({ points: list[low].points.map((point) => ({ ...point })) });
      continue;
    }
    const a = list[low].points;
    const b = list[high].points;
    const points = [];
    const length = Math.min(a.length, b.length);
    for (let k = 0; k < length; k += 1) {
      const ax = Number(a[k]?.x ?? 0);
      const ay = Number(a[k]?.y ?? 0);
      const az = Number(a[k]?.z ?? 0);
      const bx = Number(b[k]?.x ?? 0);
      const by = Number(b[k]?.y ?? 0);
      const bz = Number(b[k]?.z ?? 0);
      points.push({
        x: ax + (bx - ax) * frac,
        y: ay + (by - ay) * frac,
        z: az + (bz - az) * frac,
        visibility: 1,
      });
    }
    result.push({ points });
  }
  return result;
}

/**
 * Canh chi PHA (khong phai thoi gian) hai chuoi frame.
 *
 * @param {Array} userFrames - chuoi frame cua nguoi tap
 * @param {Array} demoFrames - chuoi frame cua demo
 * @param {number} [count] - so mau chuan hoa
 * @returns {Array<{userFrame: object, demoFrame: object}>} cac cap da can chinh
 */
export function alignFramesByPhase(userFrames, demoFrames, count = 32) {
  const user = resampleFramesByPhase(userFrames, count);
  const demo = resampleFramesByPhase(demoFrames, count);
  const length = Math.min(user.length, demo.length);
  const pairs = [];
  for (let i = 0; i < length; i += 1) {
    pairs.push({ userFrame: user[i], demoFrame: demo[i] });
  }
  return pairs;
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
 * @param {boolean} options.subsequence - cho phep demo bi cat o bat ky doan
 *        (xem `subsequenceAlignment`). Dung khi hai chuoi tach rep theo
 *        hai moc khac nhau (vi du tracker tach theo dinh, demo tach theo day).
 * @param {boolean} options.normalizePhase - chuan hoa PHA (resample theo chi so)
 *        truoc khi so sanh. Dung cho so sanh REP: nguoi tap nhanh/cham hon
 *        demo deu duoc can chinh dung hinh dang (xem `resampleFramesByPhase`).
 * @param {number} options.phaseSamples - so mau sau khi chuan hoa pha
 * @returns {{distance: number, cost: number, userFrames: number, demoFrames: number}}
 */
export function compareTrajectories(userFrames, demoFrames, {
  indices = TRAJECTORY_JOINT_INDICES,
  weights = DEFAULT_JOINT_WEIGHTS,
  banded = true,
  subsequence = false,
  normalizePhase = false,
  phaseSamples = 32,
} = {}) {
  const userFramesIn = normalizePhase
    ? resampleFramesByPhase(userFrames, phaseSamples)
    : userFrames;
  const demoFramesIn = normalizePhase
    ? resampleFramesByPhase(demoFrames, phaseSamples)
    : demoFrames;
  const user = toVectorSeries(userFramesIn, indices);
  const demo = toVectorSeries(demoFramesIn, indices);
  if (!user.length || !demo.length) {
    return { distance: 1, cost: Infinity, userFrames: user.length, demoFrames: demo.length };
  }

  const jointWeights = buildJointWeights(weights);
  const n = user.length;
  const m = demo.length;

  if (subsequence) {
    // Demo duoc cat tu do -> chi phi chia cho SO CAP tren duong cong
    // (khong phai n*m) de khong phu thuoc do dai chuoi demo.
    const { path, cost } = subsequenceAlignment(user, demo, jointWeights);
    const steps = path.length || 1;
    return {
      distance: Math.sqrt(cost / steps),
      cost,
      userFrames: n,
      demoFrames: m,
    };
  }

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
