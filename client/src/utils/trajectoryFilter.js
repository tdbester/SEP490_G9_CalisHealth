/**
 * Pipeline loc quy dao chuyen dong cho demo-based scoring.
 *
 * Giai doan 3 cua ke hoach. Chuoi xu ly (theo thu tu, khong the bo qua):
 *
 *   1) LOC VISIBILITY  - frame khong thay het khop thi bo (MediaPipe hay
 *                         "hallucinate" diem ao khi khung hinh khong co nguoi).
 *   2) LOI DIEM BAT THUONG (outlier) - frame lech dot ngat so voi median
 *                         cua tung khop -> bo.
 *   3) LAM MượT (Savitzky-Golay) - loai nhieu cam bienh ma giu shape
 *                         cua duong cong (khac voi moving average lam mau tet).
 *   4) LAY MAU DONG NHO (resample) - dua moi quy dao ve cung tan so 12 fps
 *                         de so sanh giua demo (quet video) va user (camera).
 *
 * File nay thuan tuy ve toan, khong phu thuoc React nen script kiem thu
 * (`scripts/verify-demo-scoring.mjs`) nap duoc truc tiep.
 */

/** Tan so lay mau chuan cho moi quy dao. */
export const TARGET_FPS = 12;

/** Nguong visibility toi thieu de tin landmark. */
export const MIN_VISIBILITY = 0.5;

/**
 * Loc frame theo visibility cua cac khop can theo doi.
 *
 * @param {Array} frames - moi frame la `{ t, points: [{x,y,z,visibility}] }`
 * @param {object} options
 * @param {number} options.minVisibility
 * @param {Array<number>} options.indices - chi so khop can co trong frame
 * @returns {Array} cac frame con lai
 */
export function filterByVisibility(frames, { minVisibility = MIN_VISIBILITY, indices } = {}) {
  if (!Array.isArray(frames)) return [];
  const needed = Array.isArray(indices) && indices.length ? indices : null;
  return frames.filter((frame) => {
    if (!frame || !Array.isArray(frame.points)) return false;
    if (needed) {
      for (const index of needed) {
        const point = frame.points[index];
        if (!point || (point.visibility ?? 0) < minVisibility) return false;
      }
      return true;
    }
    // Khong chi dinh khop: can it nhat mot diem du tin cay.
    return frame.points.some((point) => point && (point.visibility ?? 0) >= minVisibility);
  });
}

/**
 * Gia tri median cua mot mang so.
 *
 * @param {number[]} values
 * @returns {number|null}
 */
export function median(values) {
  const list = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (!list.length) return null;
  const mid = Math.floor(list.length / 2);
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
}

/**
 * Loai frame co diem bat thuong (dot ngat) so voi median CUA LAN XUNG QUAN.
 *
 * Ly do: mot frame MediaPipe sai (nhiem mau nhay) tao ra diem lech rat xa,
 * day vao DTW se pha hong ket qua so sanh.
 *
 * Dung median "cua so lan" chu khong dung median toan cục: neu chi co 1
 * trong 20 frame bi lech dot ngat, median toan cục bi keo theo -> khong lo
 * duoc frame do. Median cục bộ so voi cac frame lan can giup phat hien
 * frame dot ngat ma van giu nhung bien dong binh thuong.
 *
 * @param {Array} frames
 * @param {object} options
 * @param {number} options.threshold - nguong lech (don vi khong do)
 * @param {Array<number>} options.indices
 * @param {number} options.window - so frame lan can xem xet (le)
 * @returns {Array}
 */
export function rejectOutliers(frames, { threshold = 0.15, indices, window = 5 } = {}) {
  if (!Array.isArray(frames) || frames.length < 3) return Array.isArray(frames) ? frames : [];

  const half = Math.max(1, Math.floor((window || 5) / 2));
  const jointIndices = Array.isArray(indices) && indices.length
    ? indices
    : frames[0].points.map((_, index) => index);

  return frames.filter((frame, position) => {
    for (const index of jointIndices) {
      const point = frame.points[index];
      if (!point) continue;
      const neighbors = [];
      for (let offset = -half; offset <= half; offset += 1) {
        const neighbor = frames[position + offset];
        if (!neighbor) continue;
        const other = neighbor.points[index];
        if (!other) continue;
        neighbors.push(other);
      }
      if (neighbors.length < 3) continue;
      const mx = median(neighbors.map((item) => item.x).filter(Number.isFinite));
      const my = median(neighbors.map((item) => item.y).filter(Number.isFinite));
      const mz = median(neighbors.map((item) => item.z ?? 0).filter(Number.isFinite));
      if (mx == null || my == null) continue;
      const dx = (point.x ?? 0) - mx;
      const dy = (point.y ?? 0) - my;
      const dz = (point.z ?? 0) - (mz ?? 0);
      if (Math.hypot(dx, dy, dz) > threshold) return false;
    }
    return true;
  });
}

/**
 * He so Savitzky-Golay cho cua so `windowSize` va bac `polyOrder`.
 *
 * Cong thuc: bo loc la mot to hop trong bien dich, trong do
 *   y_smooth[i] = sum_{j=-half}^{half} c[j] * y[i+j]
 *
 * Ma tran thiet ke A (size x (order+1)) voi A[j][k] = (j - half)^k. He so
 * nam giua cua bo loc la
 *   c = A * (A^T A)^-1 * e_0
 * nen goc 0 cua da thuc noi suy duoc uu tien khi bong so loc trung tinh.
 *
 * @param {number} windowSize
 * @param {number} polyOrder
 * @returns {number[]}
 */
export function savitzkyGolayCoefficients(windowSize, polyOrder) {
  const size = Math.max(3, windowSize | 1);
  const order = Math.min(polyOrder, size - 1);
  const half = Math.floor(size / 2);

  // A[j][k] = (j - half)^k
  const a = [];
  for (let j = 0; j < size; j += 1) {
    const row = new Array(order + 1);
    for (let k = 0; k <= order; k += 1) row[k] = (j - half) ** k;
    a.push(row);
  }

  // M = (A^T A)^-1  ((order+1) x (order+1))
  const ata = [];
  for (let r = 0; r <= order; r += 1) {
    const row = new Array(order + 1);
    for (let c = 0; c <= order; c += 1) {
      let sum = 0;
      for (let j = 0; j < size; j += 1) sum += a[j][r] * a[j][c];
      row[c] = sum;
    }
    ata.push(row);
  }
  const inverse = invertMatrix(ata);

  // Ma tran lam muot S = A * M * A^T. Hang GIUA cua S la bong so loc:
  //   c[j] = sum_{k,l} A[half][k] * M[k][l] * A[j][l]
  const coeffs = [];
  for (let j = 0; j < size; j += 1) {
    let sum = 0;
    for (let k = 0; k <= order; k += 1) {
      let inner = 0;
      for (let l = 0; l <= order; l += 1) inner += inverse[k][l] * a[j][l];
      sum += a[half][k] * inner;
    }
    coeffs.push(sum);
  }
  return coeffs;
}

/**
 * Giai ma ma tran vuong bang khu phai (co bien hoa du phong).
 *
 * @param {number[][]} matrix
 * @returns {number[][]} ma tran nghich dao
 */
function invertMatrix(matrix) {
  const n = matrix.length;
  const a = matrix.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let col = 0; col < n; col += 1) {
    // Tim pivot lon nhat trong cot.
    let pivotRow = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivotRow][col])) pivotRow = row;
    }
    if (Math.abs(a[pivotRow][col]) < 1e-12) continue;
    if (pivotRow !== col) {
      const tmp = a[col];
      a[col] = a[pivotRow];
      a[pivotRow] = tmp;
    }
    const pivot = a[col][col];
    for (let j = 0; j < 2 * n; j += 1) a[col][j] /= pivot;
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = a[row][col];
      if (!factor) continue;
      for (let j = 0; j < 2 * n; j += 1) a[row][j] -= factor * a[col][j];
    }
  }
  // Sau Gauss-Jordan: [M | I] -> [I | M^-1] -> phan BEN PHAI la ma tran nghich dao.
  return a.map((row) => row.slice(n, 2 * n));
}
/**
 * Lam muot duong cong bang bo loc Savitzky-Golay.
 *
 * @param {Array} frames - moi frame `{ t, points: [{x,y,z}] }`
 * @param {object} options
 * @param {number} options.windowSize - so diem cua so (so le)
 * @param {number} options.polyOrder - bac da thuc
 * @returns {Array} frame moi (khong sua doi `t`)
 */
export function smoothSavitzkyGolay(frames, { windowSize = 5, polyOrder = 2 } = {}) {
  if (!Array.isArray(frames) || frames.length < 3) return Array.isArray(frames) ? frames : [];
  const size = Math.min(Math.max(3, windowSize | 1), frames.length % 2 === 0 ? frames.length - 1 : frames.length);
  if (size < 3) return frames;
  const coeffs = savitzkyGolayCoefficients(size, polyOrder);
  const half = Math.floor(size / 2);

  return frames.map((frame, index) => {
    const pointCount = frame.points.length;
    const smoothed = frame.points.map((point) => ({ ...point }));
    for (let k = 0; k < pointCount; k += 1) {
      for (const axis of ["x", "y", "z"]) {
        let sum = 0;
        for (let offset = -half; offset <= half; offset += 1) {
          const sourceIndex = Math.min(frames.length - 1, Math.max(0, index + offset));
          const value = frames[sourceIndex].points[k]?.[axis];
          if (!Number.isFinite(value)) continue;
          sum += value * coeffs[offset + half];
        }
        if (sum !== 0) smoothed[k][axis] = sum;
      }
    }
    return { ...frame, points: smoothed };
  });
}

/**
 * Lay mau lai theo tan so thong nhat (12 fps).
 *
 * @param {Array} frames - moi frame co `t` (ms)
 * @param {object} options
 * @param {number} options.targetFps
 * @returns {Array}
 */
export function resampleUniform(frames, { targetFps = TARGET_FPS } = {}) {
  if (!Array.isArray(frames) || frames.length < 2) return Array.isArray(frames) ? frames : [];
  const step = 1000 / targetFps;
  const start = frames[0].t;
  const end = frames[frames.length - 1].t;
  if (!(end > start)) return [frames[0]];

  const result = [];
  for (let time = start; time <= end + 1e-6; time += step) {
    const point = interpolateAt(frames, time);
    if (point) result.push(point);
  }
  return result;
}

/**
 * Noi suy frame tai moc thoi gian `time` (ms).
 *
 * @param {Array} frames
 * @param {number} time
 * @returns {object|null}
 */
function interpolateAt(frames, time) {
  let low = 0;
  let high = frames.length - 1;
  if (time <= frames[0].t) return frames[0];
  if (time >= frames[high].t) return frames[high];

  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (frames[mid].t <= time) low = mid;
    else high = mid;
  }
  const a = frames[low];
  const b = frames[high];
  const span = b.t - a.t;
  const ratio = span > 0 ? (time - a.t) / span : 0;
  const points = a.points.map((point, index) => {
    const other = b.points[index] || point;
    return {
      ...point,
      x: (point.x ?? 0) + ((other.x ?? 0) - (point.x ?? 0)) * ratio,
      y: (point.y ?? 0) + ((other.y ?? 0) - (point.y ?? 0)) * ratio,
      z: (point.z ?? 0) + ((other.z ?? 0) - (point.z ?? 0)) * ratio,
    };
  });
  return { t: time, points };
}

/**
 * Chay day du pipeline loc quy dao.
 *
 * @param {Array} frames - `{ t, points }`
 * @param {object} options
 * @param {Array<number>} options.indices - chi so khop can theo doi
 * @param {number} options.minVisibility
 * @param {number} options.outlierThreshold
 * @param {number} options.windowSize
 * @param {number} options.polyOrder
 * @param {number} options.targetFps
 * @returns {Array}
 */
export function buildTrajectory(frames, {
  indices,
  minVisibility = MIN_VISIBILITY,
  outlierThreshold = 0.15,
  windowSize = 5,
  polyOrder = 2,
  targetFps = TARGET_FPS,
} = {}) {
  const visible = filterByVisibility(frames, { minVisibility, indices });
  const clean = rejectOutliers(visible, { threshold: outlierThreshold, indices });
  const smoothed = smoothSavitzkyGolay(clean, { windowSize, polyOrder });
  return resampleUniform(smoothed, { targetFps });
}
