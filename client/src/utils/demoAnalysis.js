/**
 * Phan tich video demo thanh du lieu tham chieu (giai doan 6).
 *
 * Video demo la "guoc chuan" 100 diem. Tu video nay trich xuat:
 *   - moc cua tung rep (dung de tach rep)
 *   - goc trung binh / tren / day cua tung khop trong tung rep
 *   - chuoi diem 3D chuan hoa (dung cho so sanh DTW)
 *
 * QUY TRINH:
 *   1) Client quet video bang MediaPipe (`useVideoPoseScan`) -> lay frame 2D + 3D.
 *   2) `analyzeDemoFrames` tach rep + tinh goc.
 *   3) Client gui payload len server (`POST /content/exercises/{code}/demo-analysis`).
 *   4) Content Manager bam "Ap dung" -> server bat co `has_reference`.
 *
 * File nay thuan tuy ve toan nen script kiem thu nap duoc truc tiep.
 */

import { jointAngle3D, normalizeFrame, TRACKED_JOINTS } from "./pose3d.js";
import { smoothSavitzkyGolay } from "./trajectoryFilter.js";

/**
 * Lam muot mot chuoi so (median 3 diem + truong hop keo dai).
 *
 * @param {number[]} values
 * @returns {number[]}
 */
function smoothSeries(values) {
  const list = Array.isArray(values) ? values : [];
  if (list.length < 3) return [...list];
  const smoothed = list.map((value, index) => {
    const prev = list[index - 1] ?? value;
    const next = list[index + 1] ?? value;
    return (prev + value + next) / 3;
  });
  return smoothed;
}

/**
 * Tim cac diem cuc bo nho (day cua rep) cua chuoi goc.
 *
 * @param {number[]} values - chuoi goc da lam muot
 * @param {object} options
 * @param {number} options.depthRatio - ngan su du lam moc (0..1)
 * @returns {number[]} chi so cac diem cuc bo nho
 */
export function findRepMinima(values, { depthRatio = 0.35 } = {}) {
  const list = Array.isArray(values) ? values : [];
  if (list.length < 3) return [];

  let min = Infinity;
  let max = -Infinity;
  for (const value of list) {
    if (!Number.isFinite(value)) continue;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max) || max - min < 1e-6) return [];

  // Moc chi duoc chap nhan khi "day" du so voi bien do tong the.
  const threshold = min + (max - min) * depthRatio;
  const minima = [];
  for (let i = 1; i < list.length - 1; i += 1) {
    const value = list[i];
    if (!Number.isFinite(value)) continue;
    if (value > threshold) continue;
    const prev = list[i - 1];
    const next = list[i + 1];
    if (value <= prev && value <= next) {
      // Bo moc sat nhau (gia tri gan nhau) -> giu moc sau cung.
      if (minima.length && i - minima[minima.length - 1] < 2) {
        if (value < list[minima[minima.length - 1]]) minima[minima.length - 1] = i;
        continue;
      }
      minima.push(i);
    }
  }
  return minima;
}

/**
 * Chon khop "chinh" cua bai tap: khop co bien do goc lon nhat trong video.
 *
 * Neu moi khop deu dang (bai HOLD giu tu the, khong co bien do) -> lay khop
 * dau tien co du lieu de van luu dung tham chieu.
 *
 * @param {Array<number[]>} angleSeries - `{ [joint]: number[] }`
 * @returns {string|null}
 */
export function pickPrimaryJoint(angleSeries) {
  let best = null;
  let bestRange = 0;
  let fallback = null;
  for (const joint of Object.keys(angleSeries || {})) {
    const values = angleSeries[joint];
    let min = Infinity;
    let max = -Infinity;
    let valid = false;
    for (const value of values) {
      if (!Number.isFinite(value)) continue;
      valid = true;
      if (value < min) min = value;
      if (value > max) max = value;
    }
    if (!valid) continue;
    if (!fallback) fallback = joint;
    const range = max - min;
    if (Number.isFinite(range) && range > bestRange) {
      bestRange = range;
      best = joint;
    }
  }
  return best || fallback;
}

/**
 * Tinh goc cua moi khop cho moi frame (theo toa do 3D chuan hoa).
 *
 * @param {Array} frames - `{ t, worldLandmarks }`
 * @returns {object} `{ [joint]: number[] }`
 */
export function computeAngleSeries(frames) {
  const series = {};
  for (const joint of TRACKED_JOINTS) series[joint] = [];
  const list = Array.isArray(frames) ? frames : [];

  for (const frame of list) {
    const { points } = normalizeFrame(frame?.worldLandmarks);
    for (const joint of TRACKED_JOINTS) {
      const angle = points ? jointAngle3D(points, joint) : null;
      series[joint].push(Number.isFinite(angle) ? angle : NaN);
    }
  }
  return series;
}

/**
 * Bien do tung rep: tu moc nay den moc tiep theo (ranh giot giua hai dinh).
 *
 * @param {number[]} minima - chi so cac diem cuc bo nho
 * @param {number} length - do dai chuoi frame
 * @returns {Array<[number, number]>}
 */
function buildBoundaries(minima, length) {
  const boundaries = [];
  for (let k = 0; k < minima.length; k += 1) {
    const start = k === 0 ? 0 : Math.floor((minima[k - 1] + minima[k]) / 2);
    const end = k === minima.length - 1
      ? length - 1
      : Math.floor((minima[k] + minima[k + 1]) / 2);
    boundaries.push([start, end]);
  }
  return boundaries;
}

/**
 * Phan tich toan bo frame cua video demo.
 * @param {Array} frames - `[{ t, worldLandmarks }]`
 * @param {object} options
 * @param {number} options.depthRatio - ngan su du lam moc rep
 * @param {number} options.maxFramesPerRep - gioi han frame gui len server
 * @returns {{reps: Array, frames: Array, demoScore: number, primaryJoint: string|null}}
 */
export function analyzeDemoFrames(frames, { depthRatio = 0.35, maxFramesPerRep = 300 } = {}) {
  const list = Array.isArray(frames) ? frames : [];
  const empty = { reps: [], frames: [], demoScore: 100, primaryJoint: null };
  if (list.length < 5) return empty;

  // Bo frame khong co nguoi (MediaPipe tra `landmarks` rong): goc cua cac frame
  // do la NaN -> lam nhieu chuoi goc va lam sai moc rep. Frame hop le duoc
  // giu nguyen thu tu va gia tri `t` nen moc thoi gian van dung.
  const valid = list.filter((frame) => normalizeFrame(frame?.worldLandmarks).points);
  if (valid.length < 5) return empty;

  const rawSeries = computeAngleSeries(valid);
  // Lam muot chuoi goc bang bo loc Savitzky-Golay (dung lai pipeline giai doan 3).
  const smoothed = {};
  for (const joint of Object.keys(rawSeries)) {
    const fake = rawSeries[joint].map((value) => ({
      t: 0,
      points: [{ x: Number.isFinite(value) ? value : 0, y: 0, z: 0 }],
    }));
    const result = smoothSavitzkyGolay(fake, { windowSize: 5, polyOrder: 2 });
    // Savitzky-Golay co the overshoot ra ngoai mien gia tri goc -> goc sau lam
    // muot co the vuot 180 (bat kha thi ve hinh hoc) va bi API tu choi
    // (@DecimalMax("180")). Kep lai trong mien goc hop le.
    smoothed[joint] = result.map((frame) => Math.min(180, Math.max(0, frame.points[0].x)));
  }

  const primaryJoint = pickPrimaryJoint(smoothed);
  if (!primaryJoint) return empty;

  const minima = findRepMinima(smoothed[primaryJoint], { depthRatio });

  // Khong tim duoc moc nao -> co the la bai HOLD (giu tu the) hoac video ngan.
  // Khi do coi toan bo video la mot "rep" de van luu du lieu tham chieu.
  const boundaries = minima.length
    ? buildBoundaries(minima, valid.length)
    : [[0, valid.length - 1]];

  const reps = [];
  const framePayloads = [];

  boundaries.forEach(([start, end], repIndex) => {
    if (end - start < 2) return;
    const startMs = Math.max(0, Math.round(valid[start]?.t ?? 0));
    const endMs = Math.max(startMs, Math.round(valid[end]?.t ?? 0));

    for (const joint of TRACKED_JOINTS) {
      const values = smoothed[joint].slice(start, end + 1)
        .filter((value) => Number.isFinite(value));
      if (!values.length) continue;
      const avg = values.reduce((sum, value) => sum + value, 0) / values.length;
      const top = Math.max(...values);
      const bottom = Math.min(...values);
      reps.push({
        repIndex,
        joint,
        topAngle: round(top),
        bottomAngle: round(bottom),
        avgAngle: round(avg),
        startMs,
        endMs,
      });
    }

    // Luu chuoi diem 3D chuan hoa cho so sanh DTW.
    let frameIndex = 0;
    for (let i = start; i <= end; i += 1) {
      if (frameIndex >= maxFramesPerRep) break;
      const { points } = normalizeFrame(valid[i]?.worldLandmarks);
      if (!points) continue;
      framePayloads.push({
        repIndex,
        frameIndex,
        landmarksJson: JSON.stringify(points.map((point) => ({
          x: round(point.x, 4),
          y: round(point.y, 4),
          z: round(point.z, 4),
        }))),
      });
      frameIndex += 1;
    }
  });

  if (!reps.length) return { ...empty, primaryJoint };
  return { reps, frames: framePayloads, demoScore: 100, primaryJoint };
}

/**
 * Lam tron gia tri goc de payload gon nhe.
 *
 * @param {number} value
 * @param {number} [digits]
 * @returns {number}
 */
function round(value, digits = 2) {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
