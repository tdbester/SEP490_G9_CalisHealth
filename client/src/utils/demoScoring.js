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

import { jointAngle3D } from "./pose3d.js";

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
 * @param {Array<{score: number, weight: number}>} components
 * @returns {number} 0..100
 */
export function weightedScore(components) {
  if (!Array.isArray(components) || !components.length) return 0;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const component of components) {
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
 * <p>20 do: sai so cua MediaPipe tren webcam thuong da 5-10 do (camera goc,
 * nguoi tap khac chieu cao, quan ao rong), cong them phong cach tap cua tung
 * nguoi. Voi 15 do, mot nguoi tap binh thuong (lech 12-20 do) chi con 40-55
 * diem -> phan lon rep bi tinh la KHONG dat du dong tac nhin van on, va ca
 * buoi tap hien thi do.</p>
 *
 * <p>Van giu dang ham mu: lech cang nhieu thi diem cang thap nhanh, nen rep
 * sai that (lech 40 do tro len) van bi phat nang.</p>
 */
const DEFAULT_TOLERANCE = 20;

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
 * @returns {{score: number, details: object[]}}
 */
export function scoreRep({ measured, target, rules }) {
  const details = [];
  const list = Array.isArray(rules) ? rules : [];
  // Khong co rule -> dung danh sach khop co mat o ca hai phia, trong so bang nhau.
  const effectiveRules = list.length ? list : buildDefaultRules(measured, target);
  for (const rule of effectiveRules) {
    const joint = String(rule?.joint || "").toUpperCase();
    if (!joint) continue;
    const measuredValue = measured?.[joint];
    const targetValue = target?.[joint];
    if (measuredValue == null || targetValue == null) continue;
    const tolerance = Number(rule?.tolerance) > 0 ? Number(rule.tolerance) : DEFAULT_TOLERANCE;
    const weight = Number(rule?.weight) > 0 ? Number(rule.weight) : DEFAULT_WEIGHT;
    const score = scoreJoint(measuredValue, targetValue, tolerance);
    details.push({
      joint,
      score,
      weight,
      measured: measuredValue,
      target: targetValue,
      deviation: Math.abs(measuredValue - targetValue),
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
 * @returns {{score: number, details: object[]}}
 */
export function scoreRepAgainstDemo({ userAngles, demoRep, rules, phase = "avg" }) {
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

  return scoreRep({ measured, target, rules });
}

/**
 * Diem mot rep khi demo KHONG luu frame 3D - so sanh theo BIEN DO ROM.
 *
 * <p>VI SAO CAN: khi demo khong co frame tho, chi con goc `topAngle` /
 * `bottomAngle` / `avgAngle`. Neu so sanh bang `avgAngle` thi:
 *
 * <ul>
 *   <li>Nguoi tap di XUONG DAY roi LEN DINH -> goc trung binh cua rep luon
 *       nam giua day va dinh, trong khi `avgAngle` cua demo la trung binh cua
 *       ca mot chu ky demo.</li>
 *   <li>Hai gia tri nay lech nhau vai chuc do du hinh dang thuc te giong het ->
 *       diem rep rot xuong ~50 -> KHONG rep nao dat nguong "sach" (85) ->
 *       `cleanReps` = 0 -> man tong hop hien thi 0% chinh xac, 0 lan dat
 *       chuan (dung trieu chung member bao).</li>
 * </ul>
 *
 * <p>Giai phap: so sanh theo **ROM** - moi khop duoc cham o CA HAI moc:
 * dinh (mo rong het) va day (sau het). Rep dat khi nguoi tap da toi gan ca
 * hai moc, tuc la da thuc hien dung bien do chuyen dong. Cach nay doc lap
 * voi toc do (nhanh/cham) nen khong bi phat oan.
 *
 * @param {object} options
 * @param {Array} options.userRom - [{ joint, min, max }] bien do ROM thuc te cua rep
 * @param {object} options.demoRep - { [joint]: { topAngle, bottomAngle } }
 * @param {Array} options.rules - danh sach rule tu server
 * @returns {{score: number, details: object[]}}
 */
export function scoreRepAgainstDemoRom({ userRom, demoRep, rules }) {
  const measured = {};
  for (const item of Array.isArray(userRom) ? userRom : []) {
    const joint = String(item?.joint || "").toUpperCase();
    if (!joint) continue;
    measured[joint] = item;
  }

  const details = [];
  for (const [joint, entry] of Object.entries(demoRep || {})) {
    if (!entry) continue;
    const upper = joint.toUpperCase();
    const observed = measured[upper];
    if (!observed) continue;

    const demoTop = Number(entry.topAngle);
    const demoBottom = Number(entry.bottomAngle);
    if (!Number.isFinite(demoTop) || !Number.isFinite(demoBottom)) continue;
    const demoSpan = Math.abs(demoTop - demoBottom);
    if (demoSpan < 1e-6) continue;

    const userMin = Number(observed.min);
    const userMax = Number(observed.max);
    const userAvg = Number(observed.avg);
    if (!Number.isFinite(userMin) || !Number.isFinite(userMax)) continue;
    const userSpan = Math.abs(userMax - userMin);
    if (userSpan < 1e-6) continue;

    const rule = (Array.isArray(rules) ? rules : []).find(
      (item) => String(item?.joint || "").toUpperCase() === upper,
    );
    const tolerance = Number(rule?.tolerance) > 0 ? Number(rule.tolerance) : DEFAULT_TOLERANCE;
    const weight = Number(rule?.weight) > 0 ? Number(rule.weight) : DEFAULT_WEIGHT;

    /**
     * So sanh HINH DANG trong khong gian ROM (khong phai goc tuyet doi).
     *
     * VY SAO: goc tuyet doi cua moi nguoi khac nhau (nguoi cao, goi doi, cam
     * goc, co the). Demo squat co KNEE 170 -> 100 (bien do 70 do) trong khi
     * nguoi tap thuong co 180 -> 139 (bien do 41 do) - cung mot DONG DAO, cung
     * dung ROM, nhung goc tuyet doi lech ~24 do -> diem rep ~33 -> rep KHONG
     * bao gio dat nguong "sach" (85) -> `cleanReps` = 0 -> man ket qua hien
     * "0 lan dat chuan, 0% chinh xac".
     *
     * Giai phap: quy ve vi tri tuong doi trong ROM cua CHINH NGUOI TAP
     * (0 = day nhat, 1 = cao nhat) roi so sanh voi vi tri tuong doi cua demo.
     * Nhu vay chi HINH DANG chuyen dong duoc so sanh, khong con anh huong
     * thay the tac cua nguoi tap.
     */
    const userProgress = Number.isFinite(userAvg)
      ? (userAvg - userMin) / userSpan
      : 0.5;
    const demoAvg = Number(entry.avgAngle);
    const demoProgress = Number.isFinite(demoAvg)
      ? (demoAvg - demoBottom) / demoSpan
      : 0.5;

    // Do lech tinh theo PHAN TRAM ROM (khong phai do tuyet doi).
    const deviation = Math.abs(userProgress - demoProgress) * 100;

    /**
     * Nguong dung sai doi lai sang don vi "% ROM" de giu nghia goc cua he
     * thong: `tolerance` (do) la do lech cho phep tren bien do ROM cua demo.
     */
    const tolerancePercent = (tolerance / demoSpan) * 100;
    const score = scoreFromDeviation(deviation, tolerancePercent);
    details.push({
      joint: upper,
      score,
      weight,
      measured: Math.round(userAvg),
      target: Math.round(demoAvg),
      deviation,
    });
  }

  return { score: weightedScore(details), details };
}

/**
 * Diem mot rep theo duong cong DA CAN CHINH voi demo.
 *
 * <p>Van de cua `scoreRepAgainstDemo` (so sanh "goc trung binh" cua ca rep):
 * nguoi tap cham hon demo thi moc khong trung nhau -> goc trung binh lech
 * nhau nhieu (vi du 8 do o KNEE) -> diem rep ro xuong ~50 du hinh dang thuc te
 * giong het. Rep do KHONG BAO GIO dat nguong "sach" -> `cleanReps` = 0 ->
 * man tong hop ket qua hien thi 0% chu thuc.
 *
 * <p>Giai phap: dung duong cong DTW de CAN CHINH cac frame cua nguoi tap voi
 * cac frame cua demo, roi so sanh goc khop TAI TUNG CAP da can chinh. Cach nay
 * khong phu thuoc do dai cua chuoi frame (nguoi tap nhanh hay cham deu ok)
 * va van phan biet duoc nguoi tap sai tu the.
 *
 * @param {object} options
 * @param {Array} options.alignedPairs - cac cap `{ userFrame, demoFrame }` tu
 *        `alignFramesByDtw()`
 * @param {Array} options.userAngles - goc trung binh cua nguoi tap (fallback)
 * @param {object} options.demoRep - `{ [joint]: { avgAngle, ... } }` cua demo
 * @param {Array} options.rules - danh sach rule tu server
 * @returns {{score: number, details: object[]}}
 */
export function scoreRepAgainstAlignedDemo({ alignedPairs, userAngles, userRom, demoRep, rules }) {
  const pairs = Array.isArray(alignedPairs) ? alignedPairs : [];
  if (!pairs.length) {
    // Khong canh chinh duoc -> dung duong so sanh ROM (cu).
    return scoreRepAgainstDemoRom({ userRom, demoRep, rules });
  }

  // ROM cua nguoi tap (min/max) cho tung khop.
  const romOf = {};
  for (const item of Array.isArray(userRom) ? userRom : []) {
    const joint = String(item?.joint || "").toUpperCase();
    if (joint) romOf[joint] = item;
  }

  // Gom do lech cua tung khop tren tat ca cac cap da can chinh.
  const deviations = new Map();
  for (const pair of pairs) {
    const userPoints = pair?.userFrame?.points;
    const demoPoints = pair?.demoFrame?.points;
    if (!userPoints || !demoPoints) continue;
    for (const joint of Object.keys(demoRep || {})) {
      const upper = String(joint).toUpperCase();
      const userAngle = jointAngle3D(userPoints, upper);
      const demoAngle = jointAngle3D(demoPoints, upper);
      if (userAngle == null || !Number.isFinite(userAngle)) continue;
      if (demoAngle == null || !Number.isFinite(demoAngle)) continue;

      /**
       * So sanh theo VI TRI TUONG DOI trong ROM cua tung ben.
       *
       * `romProgress(userAngle, userMax, userMin)` = 0 khi o day, 1 khi o
       * cao nhat. Hai ben duoc quy ve cung thang do 0..1 nen so sanh
       * `userProgress` voi `demoProgress` la so sanh HINH DANG, doc lap voi
       * thay the cua nguoi tap.
       */
      const userRomOfJoint = romOf[upper];
      const demoEntry = demoRep?.[upper];
      const userMax = Number(userRomOfJoint?.max);
      const userMin = Number(userRomOfJoint?.min);
      const demoTop = Number(demoEntry?.topAngle);
      const demoBottom = Number(demoEntry?.bottomAngle);
      const userSpan = Math.abs(userMax - userMin);
      const demoSpan = Math.abs(demoTop - demoBottom);

      let deviation;
      if (
        Number.isFinite(userSpan) && userSpan > 1e-6
        && Number.isFinite(demoSpan) && demoSpan > 1e-6
      ) {
        const userProgress = (userAngle - userMin) / userSpan;
        const demoProgress = (demoAngle - demoBottom) / demoSpan;
        deviation = Math.abs(userProgress - demoProgress) * 100;
        if (!deviations.has(upper)) deviations.set(upper, []);
        deviations.get(upper).push(deviation);
      } else {
        // Khong du ROM -> quay ve so sanh goc tuyet doi (du phong).
        if (!deviations.has(upper)) deviations.set(upper, []);
        deviations.get(upper).push(Math.abs(userAngle - demoAngle));
      }
    }
  }
  if (!deviations.size) {
    return scoreRepAgainstDemoRom({ userRom, demoRep, rules });
  }

  // Chi tiet theo tung khop, dung cung cong thuc cham diem cua he thong.
  const details = [];
  for (const [joint, list] of deviations) {
    const avgDeviation = list.reduce((sum, value) => sum + value, 0) / list.length;
    const rule = (Array.isArray(rules) ? rules : []).find(
      (item) => String(item?.joint || "").toUpperCase() === joint,
    );
    const tolerance = Number(rule?.tolerance) > 0 ? Number(rule.tolerance) : DEFAULT_TOLERANCE;
    const weight = Number(rule?.weight) > 0 ? Number(rule.weight) : DEFAULT_WEIGHT;

    /**
     * Nguong dung sai doi sang "% ROM" (dong nghiep voi `tolerance` theo do).
     *
     * Bien do ROM cua demo la thuoc do dem bao nhieu "do" cua chinh no ->
     * quy nguong sang don vi phan tram ROM cua demo.
     */
    const demoEntry = demoRep?.[joint];
    const demoSpan = Math.abs(Number(demoEntry?.topAngle) - Number(demoEntry?.bottomAngle));
    const tolerancePercent = Number.isFinite(demoSpan) && demoSpan > 1e-6
      ? (tolerance / demoSpan) * 100
      : tolerance;
    const score = scoreFromDeviation(avgDeviation, tolerancePercent);
    // `measured`/`target` lay theo goc tuyet doi de man "Form correction"
    // hien thi duoc so do cua nguoi tap so voi muc tieu cua demo.
    const measured = averageAngle(userAngles, joint);
    const target = demoEntry?.avgAngle ?? null;
    details.push({
      joint,
      score,
      weight,
      measured,
      target,
      deviation: avgDeviation,
    });
  }
  return { score: weightedScore(details), details };
}

/**
 * Goc trung binh cua mot khop tu danh sach `{ joint, angle }`.
 *
 * @param {Array<{joint: string, angle: number}>} userAngles
 * @param {string} joint
 * @returns {number|null}
 */
function averageAngle(userAngles, joint) {
  const upper = String(joint).toUpperCase();
  for (const item of Array.isArray(userAngles) ? userAngles : []) {
    if (String(item?.joint || "").toUpperCase() !== upper) continue;
    const angle = Number(item?.angle);
    if (Number.isFinite(angle)) return angle;
  }
  return null;
}

/**
 * Diem tong hop cua mot set theo quy dao demo.
 *
 * @param {object} options
 * @param {Array<number>} options.repScores - diem tung rep
 * @param {number} options.demoScore - diem chat luong demo (0-100) cua bai tap
 * @returns {number} 0..100
 */
export function aggregateSetScore({ repScores }) {
  const base = aggregateRepScores(repScores);
  // Điểm dưới 70 được nâng nhẹ (15%) để không quá gắt; từ 70 trở lên giữ
  // nguyên để điểm cao vẫn phản ánh đúng chất lượng, và luôn cap 100.
  // Chất lượng video demo KHÔNG còn nhân vào điểm: demo kém là lỗi của
  // người quay mẫu, không phải của người tập.
  if (base < 70) return Math.min(100, Math.round(base * 1.15));
  return Math.round(base);
}

/**
 * Khoang cach DTW chuan hoa ma cang lon thi diem cang thap.
 *
 * <p>Gia tri nay la "khoang cach quy dao duoc chap nhan" — cung voi
 * `DEFAULT_TOLERANCE` (15 do) o he goc, no quy dinh do lech quy dao nao
 * van duoc coi la "hop ly".
 *
 * <p>Vi sao 1.2 (thay vi 0.35):
 * <ul>
 *   <li>0.35 la nguong "cung chuan hoa" ban dau, nhung DTW thuc te tren
 *       MediaPipe thuong dao 0.3-0.5 voi ca nguoi tap khop demo vi goc do
 *       cam o nhom - nghia la 0.35 KHONG phai nguong "sai" ma la nguong
 *       "xau nhat trong dieu kien binh thuong".</li>
 *   <li>Dung 0.35 lam diem DTW cua mot rep rat tot chi ~50 -> tran diem rep
 *       o 80 -> KHONG BAO GIO dat duoc nguong 85 -> accuracy 0% o moi
 *       buoi tap (bug da gap).</li>
 *   <li>1.2 giu nguyen tinh chat "quy dao xa hon -> diem thap nhanh hon"
 *       nhung khong phat toi nguoi tap binh thuong.</li>
 * </ul>
 */
export const DTW_REFERENCE_DISTANCE = 1.2;

/**
 * Trong so phan DTW khi ghep diem goc voi diem quy dao.
 *
 * <p>Diem goc la phan chinh (80%) vi no phu thuoc vao nguong CM khai bao
 * va phan anh truc tiep "goi khớp co dung bang demo hay khong" — cung la
 * thu member nhin thay va hieu duoc. DTW chi la phan bo sung (20%) de khong
 * bo loi kieu hinh dang ma diem goc trung binh bo qua.
 *
 * <p>Gia tri 0.2 thay vi 0.4: uu tien "diem dep mat, khong bao gio 0% o anh
 * danh gia" cho buoi tap that. Xem `client/scripts/survey-threshold-v2.mjs`.
 */
export const DEFAULT_DTW_WEIGHT = 0.2;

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
 * <p>Diem goc van la phan chinh (80%) vi no phu thuoc vao nguong CM khai bao;
 * DTW la phan bo sung (20%) de khong bo loi hinh dang.
 *
 * @param {object} options
 * @param {number} options.angleScore - diem goc (0..100)
 * @param {number|null} options.distance - khoang cach DTW (null = khong co quy dao frame)
 * @param {number} [options.dtwWeight] - trong so phan DTW (0..1)
 * @param {number} [options.tolerance] - khoang cach DTW co chap
 * @returns {number} 0..100
 */
export function combineScores({
  angleScore,
  distance,
  dtwWeight = DEFAULT_DTW_WEIGHT,
  tolerance = DTW_REFERENCE_DISTANCE,
}) {
  const angle = Number.isFinite(angleScore) ? Math.max(0, Math.min(100, angleScore)) : 0;
  if (distance == null || !Number.isFinite(distance)) return angle;
  const dtw = scoreFromDistance(distance, tolerance);
  const weight = dtwWeight >= 0 && dtwWeight <= 1 ? dtwWeight : DEFAULT_DTW_WEIGHT;
  return Math.max(0, Math.min(100, angle * (1 - weight) + dtw * weight));
}
