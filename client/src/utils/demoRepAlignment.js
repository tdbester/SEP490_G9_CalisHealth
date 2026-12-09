/**
 * Dong bo pha rep giua demo va tracker.
 *
 * VAN DE GOC (goc re "0%" / "khong co rep sach"):
 *   - Video demo duoc tach rep tai MOC DAY ROM (diem cuc bo nho cua goc khop
 *     chinh) trong `utils/demoAnalysis.js`.
 *   - Tracker cua member dem rep theo CHU KY DINH -> DINH (gia tri ROM quay
 *     ve dinh -> xuong day ROM -> quay lai dinh moi ket thuc rep).
 *   => Hai he thong tach rep o HAI moc khac nhau -> lech NUA CHU KY.
 *
 *   Hau qua: khi so sanh "gom goc cua rep nguoi tap" voi "gom goc cua rep
 *   demo", cac goc khong cung pha -> lech lon (vi du 30-40 do o KNEE/HIP) ->
 *   diem rep chi ~50 -> KHONG rep nao dat nguong "sach" (85) -> `cleanReps` = 0
 *   -> man tong hop ket qua hien thi "0% chinh xac, 0 lan dat chuan".
 *
 * GIAI PHAP:
 *   Tach lai chuoi frame cua demo theo CUNG kieu moc ma tracker dung (dinh),
 *   roi dung chuoi da tach do de so sanh. Cach nay khong can quet lai video
 *   demo va khong can sua du lieu trong DB.
 *
 * File nay thuan tuy ve toan (khong phu thuoc React) nen script kiem thu
 * nap duoc truc tiep.
 */

import { jointAngle3D, normalizeFrame, TRACKED_JOINTS } from "./pose3d.js";
import { smoothSavitzkyGolay } from "./trajectoryFilter.js";

/**
 * Ty le nguong phat hien dinh so voi bien do tong the.
 *
 * <p>Dinh phai "noi bat" hon muc trung binh cua chuoi goc moi duoc nhan la
 * dinh cua mot chu ky rep. Gia tri 0.35 dung chung voi `findRepMinima`.
 */
const PEAK_DEPTH_RATIO = 0.35;

/**
 * Ty le dung sai cho DIEM DAU/CUOI khi xet la dinh.
 *
 * <p>Video demo thuong BAT DAU o tu the DINH (nguoi tap dung) -> frame dau
 * cung la mot dinh. Neu bo qua diem dau/cuoi thi chu ky DAU cua demo bi
 * mat -> nguoi tap phai doi chieu so voi demo -> lech pha -> diem rep suy.
 */
const ENDPOINT_PEAK_RATIO = 0.08;

/**
 * Khoang cach toi thieu giua hai dinh (theo so frame).
 *
 * <p>Tranh chon trung gian giua hai dinh qua sat nhau (nhieu khuc co the tao
 * ra "din" lien tiep trong khi chua sang rep moi).
 */
const MIN_PEAK_GAP = 2;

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

/**
 * Lam muot chuoi so bang bo loc Savitzky-Golay (giai doan 3).
 *
 * <p>Dung de loai "dinh gi" do cam bienh nhap nhay gay ra (chuoi goc cua
 * video demo thuong co plateau o vung dinh -> nhieu cuc bo nho lien tiep).
 *
 * @param {number[]} values
 * @param {number} [windowSize]
 * @param {number} [polyOrder]
 * @returns {number[]}
 */
function smoothSeries(values, windowSize = 5, polyOrder = 2) {
  const list = Array.isArray(values) ? values : [];
  if (list.length < 3) return [...list];
  const fake = list.map((value) => ({
    t: 0,
    points: [{ x: Number.isFinite(value) ? value : 0, y: 0, z: 0 }],
  }));
  const smoothed = smoothSavitzkyGolay(fake, { windowSize, polyOrder });
  return smoothed.map((frame) => frame.points[0].x);
}

/**
 * Tim cac vi tri DINH (diem cuc bo lon) cua chuoi goc.
 *
 * <p>Chuoi goc cua video demo thuong co "plateau" o vung dinh (gia tri giong
 * nhau o nhieu frame lien tiep) -> nhieu cuc bo nho lien tiep. Cac dinh gi do
 * tao ra chu ky rep sai -> tracker khong dem duoc rep.
 *
 * <p>Vi vay ham nay:
 * <ul>
 *   <li>Lam muot chuoi goc truoc (Savitzky-Golay).</li>
 *   <li>Chi giu dinh co "prominence" du lon — dinh phai noi bat hon hang ro
 *       sau bang MOT khoang doc bien lao.</li>
 * </ul>
 *
 * @param {number[]} values - chuoi goc da lam muot
 * @param {object} [options]
 * @param {number} [options.depthRatio] - ngan su du lam moc
 * @param {number} [options.prominenceRatio] - dinh phai noi bat hon bang ty le
 *        bien do tong the
 * @returns {number[]} chi so cac diem cuc lo lon
 */
export function findRepMaxima(values, {
  depthRatio = PEAK_DEPTH_RATIO,
  prominenceRatio = 0.25,
} = {}) {
  const raw = Array.isArray(values) ? values : [];
  if (raw.length < 3) return [];

  // Lam muot de loai dinh gi do nhap nhay.
  const list = smoothSeries(raw);

  let min = Infinity;
  let max = -Infinity;
  for (const value of list) {
    if (!Number.isFinite(value)) continue;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max) || max - min < 1e-6) return [];

  const range = max - min;
  // Dinh phai "noi bat" hon nguong nay.
  const threshold = max - range * depthRatio;
  // Khoang cach doc bien lao toi thieu de coi la dinh that.
  const minProminence = range * prominenceRatio;

  // Tim cac cuc bo lon cu (theo chuoi da lam muot).
  const candidates = [];
  for (let i = 1; i < list.length - 1; i += 1) {
    const value = list[i];
    if (!Number.isFinite(value)) continue;
    if (value < threshold) continue;
    if (value >= list[i - 1] && value > list[i + 1]) {
      candidates.push(i);
    }
  }

  // DIEM DAU / CUOI: video demo thuong BAT DAU o tu the DINH (nguoi tap dung)
  // -> frame dau cung la mot dinh. Neu bo qua diem dau/cuoi thi chu ky DAU
  // cua demo bi mat -> nguoi tap phai doi chieu voi demo o mot doan lech pha ->
  // diem rep giam sai (hien tuong "0% chinh xac, 0 rep sach").
  //
  // Diem dau/cuoi chi duoc dung khi NO TOT TU THE DINH: gia tri tai dau/cuoi
  // phai sat voi dinh lon nhat (trong nguong `ENDPOINT_PEAK_RATIO`).
  const endpointTolerance = range * ENDPOINT_PEAK_RATIO;
  const lastIndex = list.length - 1;
  const startIsPeak = Number.isFinite(list[0]) && list[0] >= max - endpointTolerance;
  const endIsPeak = Number.isFinite(list[lastIndex]) && list[lastIndex] >= max - endpointTolerance;
  if (startIsPeak) candidates.unshift(0);
  if (endIsPeak) candidates.push(lastIndex);

  // Tinh prominence cua tung dinh: do cao cua dinh so voi "thoai lui" cao nhat
  // giua no va cac dinh lan can.
  //
  // DIEM DAU/CUOI chi co MOT phia -> prominence duoc tinh MOT CHIEU (do lech
  // so voi diem thap nhat ben canh). Neu tinh hai chieu, prominence = 0 ->
  // dinh bi lo -> mat chu ky dau/cuoi cua demo.
  const peaks = [];
  for (const index of candidates) {
    const value = list[index];
    const isEndpoint = index === 0 || index === lastIndex;
    let leftMin = value;
    for (let k = index - 1; k >= 0; k -= 1) {
      if (!Number.isFinite(list[k])) continue;
      leftMin = Math.min(leftMin, list[k]);
      if (list[k] > value) break;
    }
    let rightMin = value;
    for (let k = index + 1; k < list.length; k += 1) {
      if (!Number.isFinite(list[k])) continue;
      rightMin = Math.min(rightMin, list[k]);
      if (list[k] > value) break;
    }
    const prominence = isEndpoint
      ? value - (index === 0 ? rightMin : leftMin)
      : value - Math.max(leftMin, rightMin);
    if (prominence < minProminence) continue;
    peaks.push(index);
  }

  // Gom cac dinh qua sat nhau -> giu dinh cao hon.
  const result = [];
  for (const index of peaks) {
    if (result.length && index - result[result.length - 1] < MIN_PEAK_GAP) {
      if (list[index] > list[result[result.length - 1]]) result[result.length - 1] = index;
      continue;
    }
    result.push(index);
  }
  return result;
}

/**
 * Gom cac frame cua demo theo `repIndex`, giu nguyEN thu tu thoi gian.
 *
 * @param {Array} frames - dong tu server (`{ repIndex, frameIndex, landmarksJson }`)
 * @returns {Array<{repIndex: number, frames: Array}>}
 */
function collectFramesInOrder(frames) {
  const grouped = new Map();
  for (const row of Array.isArray(frames) ? frames : []) {
    const repIndex = Number(row?.repIndex);
    if (!Number.isFinite(repIndex)) continue;
    if (!grouped.has(repIndex)) grouped.set(repIndex, []);
    grouped.get(repIndex).push(row);
  }
  const result = [];
  for (const [repIndex, rows] of [...grouped.entries()].sort((a, b) => a[0] - b[0])) {
    rows.sort((a, b) => Number(a?.frameIndex) - Number(b?.frameIndex));
    result.push({ repIndex, frames: rows });
  }
  return result;
}

/**
 * Parse chuoi JSON landmark cua server thanh danh sach diem 3D.
 *
 * @param {string|Array} landmarksJson
 * @returns {Array<{x: number, y: number, z: number}>}
 */
function parsePoints(landmarksJson) {
  if (Array.isArray(landmarksJson)) return landmarksJson;
  if (typeof landmarksJson !== "string" || !landmarksJson.trim()) return [];
  try {
    const parsed = JSON.parse(landmarksJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Chuan hoa diem 3D cua frame demo (server luu san diem da chuan hoa theo
 * kich thuoc co the -> dung truc tiep).
 *
 * @param {object} row
 * @returns {Array|null}
 */
function pointsOf(row) {
  const points = parsePoints(row?.landmarksJson);
  if (!points.length) return null;
  return points;
}

/**
 * Tach chuoi frame demo thanh cac CHU KY DINH -> DINH (khớp tracker).
 *
 * @param {Array} frames - dong tu server
 * @param {string} primaryJoint - khop chinh (dung de tim dinh)
 * @returns {Array<Array<object>>} danh sach chu ky, moi chu ky la mang frame
 */
export function splitDemoFramesByPeaks(frames, primaryJoint) {
  const groups = collectFramesInOrder(frames);
  const flat = [];
  for (const group of groups) {
    for (const row of group.frames) flat.push(row);
  }
  if (flat.length < 3) return [];

  const angles = flat.map((row) => {
    const points = pointsOf(row);
    if (!points) return NaN;
    const angle = jointAngle3D(points, primaryJoint);
    return Number.isFinite(angle) ? angle : NaN;
  });

  const maxima = findRepMaxima(angles);
  if (!maxima.length) return [];

  // Chu ky cua tracker la "Dinh -> Day ROM -> Dinh" (bat dau o dinh, ket thuc
  // khi quay lai dinh). => Moi chu ky cua demo phai bat dau TAI MOT DINH.
  //
  // Video demo thuong BAT DAU o tu the DAY ROM truoc khi len dinh dau tien
  // (doan [0 .. maxima[0]]) -> doan nay khong phai mot chu ky hoan chinh ->
  // bo qua, chi dung cac chu ky bat dau tai dinh.
  const cycles = [];
  for (let k = 0; k + 1 < maxima.length; k += 1) {
    const start = maxima[k];
    const end = maxima[k + 1];
    if (end - start < 2) continue;
    cycles.push(flat.slice(start, end + 1));
  }

  // Chu ky CUOI: tu dinh cuoi cung den het video (video demo thuong ket thuc
  // ngay sau khi xuong day ROM) -> dung khi nguoi tap nhieu rep hon demo.
  const lastPeak = maxima[maxima.length - 1];
  if (flat.length - 1 - lastPeak >= 2) {
    cycles.push(flat.slice(lastPeak));
  }
  return cycles;
}

/**
 * Tinh thong so goc cho mot chu ky frame (theo tung khop).
 *
 * @param {Array} cycleFrames - cac frame cua chu ky
 * @returns {object} `{ [joint]: { topAngle, bottomAngle, avgAngle } }`
 */
export function computeCycleStats(cycleFrames) {
  const stats = {};
  for (const joint of TRACKED_JOINTS) {
    const values = [];
    for (const row of cycleFrames) {
      const points = pointsOf(row);
      if (!points) continue;
      const angle = jointAngle3D(points, joint);
      if (Number.isFinite(angle)) values.push(angle);
    }
    if (!values.length) continue;
    stats[joint] = {
      topAngle: round(Math.max(...values)),
      bottomAngle: round(Math.min(...values)),
      avgAngle: round(values.reduce((sum, value) => sum + value, 0) / values.length),
    };
  }
  return stats;
}

/**
 * Tach lai quy dao demo THEO DINH de khop voi cach tracker dem rep.
 *
 * <p>Ham nay KHONG sua du lieu trong DB — chi bien doi truc tiep tren may
 * client, dung de cham diem. Neu khong tach duoc (khong tim thay dinh nao,
 * video ngan...) thi tra ve `null` va nguoi goi dung du lieu cu.
 *
 * @param {object} reference - du lieu demo tu server
 *        (`{ hasReference, reps, frames, demoScore }`)
 * @param {string} primaryJoint - khop chinh suy ra tu demo
 * @returns {object|null} reference moi, hoac null neu khong tach duoc
 */
export function alignDemoRepsToTracker(reference, primaryJoint) {
  if (!reference?.hasReference) return null;
  const joint = String(primaryJoint || "").toUpperCase();
  if (!joint) return null;

  const cycles = splitDemoFramesByPeaks(reference.frames, joint);
  if (!cycles.length) return null;

  const reps = [];
  const framesOut = [];
  cycles.forEach((cycle, repIndex) => {
    const stats = computeCycleStats(cycle);
    for (const [jointName, entry] of Object.entries(stats)) {
      reps.push({
        repIndex,
        joint: jointName,
        topAngle: entry.topAngle,
        bottomAngle: entry.bottomAngle,
        avgAngle: entry.avgAngle,
      });
    }
    cycle.forEach((row, frameIndex) => {
      framesOut.push({
        repIndex,
        frameIndex,
        landmarksJson: row.landmarksJson,
      });
    });
  });

  if (!reps.length || !framesOut.length) return null;
  return {
    ...reference,
    reps,
    frames: framesOut,
  };
}

/**
 * Chuan hoa diem 3D cua frame demo de dung chung quy uoc voi tracker.
 *
 * <p>Server luu diem da chuan hoa theo kich thuoc co the (de so sanh giua
 * hai nguoi khac chieu cao). Tracker cung chuan hoa theo cung quy uoc ->
 * hai chuoi cung he toa do -> so sanh DTW co y nghia.
 *
 * @param {object} row - dong frame tu server
 * @returns {object|null}
 */
export function framePoints(row) {
  return pointsOf(row);
}

/**
 * Kiem tra frame co diem hop le khong.
 *
 * @param {object} row
 * @returns {boolean}
 */
export function isUsableFrame(row) {
  const points = pointsOf(row);
  if (!points) return false;
  const { points: normalized } = normalizeFrame(points);
  return !!normalized;
}
