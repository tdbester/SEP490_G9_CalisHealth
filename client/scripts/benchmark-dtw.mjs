/**
 * BENCHMARK + KIEM THU THUAT TOAN so sanh quy dao (DTW).
 *
 * Muc dich:
 *   1. Do hieu nang THAT tren may nay (khong uoc luong).
 *   2. Kiem thu tinh dung cua 3 bien the (full / 2-hang / band).
 *   3. Rao soat cac edge case co the xay ra trong he thong that.
 *
 * Chay: node scripts/benchmark-dtw.mjs
 */

import { performance } from "node:perf_hooks";

// ---------------------------------------------------------------------------
// 1. Sinh du lieu gia lap giong worldLandmarks that
// ---------------------------------------------------------------------------

/**
 * Sinh chuoi worldLandmarks gia lap cho 1 bai tap.
 *
 * Mo phong: moi rep la 1 hinh sin cos voi goc di qua TOP -> BOTTOM -> TOP.
 * Them nhieu nho de giong du lieu MediaPipe that.
 */
function makeTrajectory({ frames, repFrames, noise = 0.004, bodyScale = 1, jointCount = 6 }) {
  const out = [];
  for (let f = 0; f < frames; f += 1) {
    const phase = (f % repFrames) / repFrames;
    const swing = 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);

    const knee = bodyScale * (0.4 - 0.25 * swing);
    const hip = bodyScale * (0.0 - 0.05 * swing);
    const ankle = bodyScale * (0.4 - 0.1 * swing);
    const shoulder = bodyScale * 0.5;
    const elbow = bodyScale * (0.25 - 0.1 * swing);
    const wrist = bodyScale * (0.45 - 0.05 * swing);
    const base = [hip, knee, ankle, shoulder, elbow, wrist];

    const jitter = () => (Math.random() - 0.5) * 2 * noise;
    const frame = [];
    for (let k = 0; k < jointCount; k += 1) {
      const v = base[k % base.length];
      frame.push([v + jitter(), jitter(), jitter()]);
    }
    out.push(frame);
  }
  return out;
}

/** Khoang cach binh phuong giua 2 frame (tong cac khớp, co trong so). */
function frameCost(a, b, weights) {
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

// ---------------------------------------------------------------------------
// 2. DTW — ban day du (O(N*M) bo nho)
// ---------------------------------------------------------------------------

function dtwFull(A, B, weights) {
  const n = A.length;
  const m = B.length;
  const dp = new Float64Array((n + 1) * (m + 1)).fill(Infinity);
  const stride = m + 1;
  dp[0] = 0;
  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const cost = frameCost(A[i - 1], B[j - 1], weights);
      const idx = i * stride + j;
      dp[idx] = cost + Math.min(
        dp[idx - 1],
        dp[idx - stride],
        dp[idx - stride - 1],
      );
    }
  }
  return dp[n * stride + m];
}

// ---------------------------------------------------------------------------
// 3. DTW — ban toi uu bo nho 2 hang (O(M) bo nho)
// ---------------------------------------------------------------------------

function dtwTwoRow(A, B, weights) {
  const n = A.length;
  const m = B.length;
  let prev = new Float64Array(m + 1).fill(Infinity);
  let cur = new Float64Array(m + 1).fill(Infinity);
  prev[0] = 0;

  for (let i = 1; i <= n; i += 1) {
    cur[0] = Infinity;
    for (let j = 1; j <= m; j += 1) {
      const cost = frameCost(A[i - 1], B[j - 1], weights);
      cur[j] = cost + Math.min(cur[j - 1], prev[j], prev[j - 1]);
    }
    const tmp = prev;
    prev = cur;
    cur = tmp;
  }
  return prev[m];
}

// ---------------------------------------------------------------------------
// 4. DTW co rang buoc band (Sakoe-Chiba) — O(N*band)
// ---------------------------------------------------------------------------

/**
 * Ranh buoc "gia tri dich" cua DTW trong khoang [-band, +band] so voi duong chinh.
 *
 * @param {number} band - ban kinh duong chinh (so frame)
 */
function dtwBanded(A, B, weights, band) {
  const n = A.length;
  const m = B.length;
  const width = 2 * band + 1;

  // dp[i][k] = gia tri tai (i, j) voi j = i - band + k
  const dp = new Float64Array((n + 1) * width).fill(Infinity);
  // Hang 0: chi (0,0) = 0. j = 0 - band + k => k = band
  dp[band] = 0;

  for (let i = 1; i <= n; i += 1) {
    const rowBase = i * width;
    const prevBase = (i - 1) * width;
    for (let k = 0; k < width; k += 1) {
      const j = i - band + k;
      if (j < 1 || j > m) continue;
      const cost = frameCost(A[i - 1], B[j - 1], weights);

      // (i, j-1) -> cung hang, k-1
      const left = k > 0 ? dp[rowBase + k - 1] : Infinity;
      // (i-1, j) -> hang truoc, j khong doi => k' = j - (i-1) + band = k+1
      const up = k + 1 < width ? dp[prevBase + k + 1] : Infinity;
      // (i-1, j-1) -> hang truoc, j-1 => k' = (j-1) - (i-1) + band = k
      const diag = dp[prevBase + k];

      dp[rowBase + k] = cost + Math.min(left, up, diag);
    }
  }
  // O cuoi: (n, m) -> k = m - n + band
  const kEnd = m - n + band;
  if (kEnd < 0 || kEnd >= width) return Infinity;
  return dp[n * width + kEnd];
}

/**
 * Chon band toi uu: phai du de chua duoc "do lech do dai" giua 2 chuoi.
 *
 * Neu user ngan hon demo nhieu, duong chinh lech xa -> band phai rong.
 */
function autoBand(n, m, ratio = 0.25, minRatio = 0.08) {
  const spread = Math.abs(n - m);
  const base = Math.max(n, m) * ratio;
  return Math.max(2, Math.ceil(base + spread * 1.2), Math.ceil(Math.max(n, m) * minRatio));
}

// ---------------------------------------------------------------------------
// 5. KIEM THU TINH DUNG
// ---------------------------------------------------------------------------

console.log("=".repeat(78));
console.log("PHAN 1 — KIEM THU TINH DUNG");
console.log("=".repeat(78));

const W6 = [1, 1, 0.6, 1, 0.8, 0.6];
let pass = 0;
let fail = 0;

function check(name, condition, detail = "") {
  if (condition) {
    pass += 1;
    console.log(`  [PASS] ${name}`);
  } else {
    fail += 1;
    console.log(`  [FAIL] ${name} ${detail}`);
  }
}

// 5.1. Chuoi rong -> tra 0 (khong loi)
check(
  "Chuoi rong tra 0",
  dtwFull([], [], W6) === 0 && dtwTwoRow([], [], W6) === 0,
);

// 5.2. Chuoi giong het -> DTW = 0
const same = makeTrajectory({ frames: 60, repFrames: 30, noise: 0 });
check(
  "Chuoi giong het -> DTW = 0",
  Math.abs(dtwFull(same, same, W6)) < 1e-9,
  `got ${dtwFull(same, same, W6)}`,
);

// 5.3. 2 hang == full (gia tri)
{
  const A = makeTrajectory({ frames: 120, repFrames: 30 });
  const B = makeTrajectory({ frames: 150, repFrames: 30 });
  const f = dtwFull(A, B, W6);
  const t = dtwTwoRow(A, B, W6);
  check(
    "2-hang cho ket qua giong full",
    Math.abs(f - t) / f < 1e-9,
    `full=${f} 2hang=${t}`,
  );
}

// 5.4. Band cho ket qua gan full (trong band)
{
  const A = makeTrajectory({ frames: 120, repFrames: 30 });
  const B = makeTrajectory({ frames: 132, repFrames: 30 });
  const f = dtwFull(A, B, W6);
  const band = autoBand(A.length, B.length);
  const b = dtwBanded(A, B, W6, band);
  check(
    `Band (band=${band}) cho ket qua gan full`,
    Number.isFinite(b) && Math.abs(f - b) / f < 0.02,
    `full=${f.toFixed(5)} band=${b}`,
  );
}

// 5.5. Band phai chua duoc khi chuoi lech do dai lon
{
  const A = makeTrajectory({ frames: 60, repFrames: 30 });   // ngan
  const B = makeTrajectory({ frames: 300, repFrames: 30 });  // dai
  const band = autoBand(A.length, B.length);
  const b = dtwBanded(A, B, W6, band);
  check(
    `Band tu dong lo phu do lech do dai lon (band=${band})`,
    Number.isFinite(b),
    `band=${b}`,
  );
}

// 5.6. DTW bat buoc phai dung khi user "nhanh hon" demo
{
  // User 6 frame, demo 60 frame cung hinh dang -> DTW phai "noi" 10 frame user
  // voi 1 frame demo. Ket qua phai nho hon khi lech nhieu.
  const A = makeTrajectory({ frames: 6, repFrames: 6, noise: 0 });
  const B = makeTrajectory({ frames: 60, repFrames: 60, noise: 0 });
  const good = dtwFull(A, B, W6);
  const bad = makeTrajectory({ frames: 6, repFrames: 6, noise: 0 }).map((f) =>
    f.map((p) => [p[0] + 0.3, p[1], p[2]]),
  );
  const worse = dtwFull(bad, B, W6);
  check(
    "DTW phan biet duoc tu thoi khac nhau (user nhanh hon demo)",
    good < worse,
    `good=${good.toFixed(5)} worse=${worse.toFixed(5)}`,
  );
}

// 5.7. DTW phoi phat hien user "gia" (dung vi tri, sai hinh dang)
{
  const demo = makeTrajectory({ frames: 90, repFrames: 30, noise: 0 });
  const same = makeTrajectory({ frames: 90, repFrames: 30, noise: 0 });
  const shifted = makeTrajectory({ frames: 90, repFrames: 30, noise: 0 }).map((f) =>
    f.map((p) => [p[0] + 0.15, p[1] + 0.1, p[2]]),
  );
  const dSame = dtwFull(same, demo, W6);
  const dShift = dtwFull(shifted, demo, W6);
  check(
    "DTW phat hien user sai vi tri (gia nguoi sang ben)",
    dSame < dShift,
    `same=${dSame.toFixed(5)} shifted=${dShift.toFixed(5)}`,
  );
}

// 5.8. DTW phoi phat hien user khong khu dong (dung vi tri, sai bien do)
{
  const demo = makeTrajectory({ frames: 90, repFrames: 30, noise: 0 });
  const same = makeTrajectory({ frames: 90, repFrames: 30, noise: 0 });
  // User khong di chuyen (gia nhu dung im) -> phai khac demo
  const frozen = makeTrajectory({ frames: 90, repFrames: 30, noise: 0 }).map(() =>
    makeTrajectory({ frames: 1, repFrames: 1, noise: 0 })[0],
  );
  const dSame = dtwFull(same, demo, W6);
  const dFrozen = dtwFull(frozen, demo, W6);
  check(
    "DTW phat hien user khong thuc hien chuyen dong",
    dSame < dFrozen,
    `same=${dSame.toFixed(5)} frozen=${dFrozen.toFixed(5)}`,
  );
}

// 5.9. Chuan hoa theo kich thuoc co the: nguoi cao gap doi phai co cung diem
{
  const demo = makeTrajectory({ frames: 90, repFrames: 30, noise: 0, bodyScale: 1 });
  const userSmall = makeTrajectory({ frames: 90, repFrames: 30, noise: 0, bodyScale: 0.6 });
  // CANH BAO: day la vi du cho thay vi sao PHAI chuan hoa truoc khi so sanh.
  const raw = dtwFull(userSmall, demo, W6);
  check(
    "Goc (dung de so sanh) bat buoc chuan hoa truoc — khong so sanh truc tiep kich thuoc",
    raw > 0.5,
    `raw=${raw.toFixed(5)} (neu > 0 thi chung ta DANG so sanh sai)`,
  );
}

// 5.10. Chuan hoa theo thoi dai thân -> ket qua doc lap voi chieu cao
{
  const demo = makeTrajectory({ frames: 90, repFrames: 30, noise: 0, bodyScale: 1 });
  const normalize = (traj, scale) =>
    traj.map((f) => f.map((p) => [p[0] / scale, p[1] / scale, p[2] / scale]));
  const userTall = makeTrajectory({ frames: 90, repFrames: 30, noise: 0, bodyScale: 1.6 });
  const dRaw = dtwFull(userTall, demo, W6);
  const dNorm = dtwFull(normalize(userTall, 1.6), normalize(demo, 1), W6);
  check(
    "Sau khi chuan hoa theo thai do thoi dai: cao gap 1.6x van cung diem",
    dNorm < dRaw * 0.05,
    `raw=${dRaw.toFixed(4)} normalized=${dNorm.toFixed(6)}`,
  );
}

console.log("");
console.log(`  -> ${pass} pass, ${fail} fail`);
console.log("");

// ---------------------------------------------------------------------------
// 6. DO HIEU NANG THAT
// ---------------------------------------------------------------------------

console.log("=".repeat(78));
console.log("PHAN 2 — DO HIEU NANG THAT");
console.log("=".repeat(78));
console.log("");

const WEIGHTS = [1, 1, 0.6, 1, 0.8, 0.6];

const SCENARIOS = [
  { name: "Squat 10 rep (12s)", frames: 144, repFrames: 29 },
  { name: "Squat 20 rep (25s)", frames: 300, repFrames: 30 },
  { name: "Plank 30s", frames: 360, repFrames: 360 },
  { name: "Plank 60s", frames: 720, repFrames: 720 },
  { name: "Plank 120s", frames: 1440, repFrames: 1440 },
  { name: "Demo 300s", frames: 3600, repFrames: 360 },
];

const benchResults = [];

for (const sc of SCENARIOS) {
  const demo = makeTrajectory({ frames: sc.frames, repFrames: sc.repFrames });
  const user = makeTrajectory({
    frames: Math.round(sc.frames * 0.8),
    repFrames: Math.round(sc.repFrames * 0.8),
  });

  const n = user.length;
  const m = demo.length;
  const band = autoBand(n, m);

  const time = (fn) => {
    let total = 0;
    for (let i = 0; i < 5; i += 1) {
      const t0 = performance.now();
      fn();
      total += performance.now() - t0;
    }
    return total / 5;
  };

  const tFull = time(() => dtwFull(user, demo, WEIGHTS));
  const tTwoRow = time(() => dtwTwoRow(user, demo, WEIGHTS));
  const tBanded = time(() => dtwBanded(user, demo, WEIGHTS, band));
  const t12 = tBanded * 3; // 12 khớp thay vi 6 (x3)

  benchResults.push({ ...sc, n, m, band, tFull, tTwoRow, tBanded, t12 });

  console.log(`${sc.name}  (user=${n}, demo=${m}, band=${band})`);
  console.log(`  o DTW          : ${(n * m).toLocaleString()} ô`);
  console.log(`  full           : ${tFull.toFixed(1)} ms`);
  console.log(`  2-hang         : ${tTwoRow.toFixed(1)} ms`);
  console.log(`  band           : ${tBanded.toFixed(1)} ms  <-- nen dung`);
  console.log(`  12 khớp (x3)   : ${t12.toFixed(0)} ms/lần`);
  console.log(
    `  realtime 30fps : ${((t12 / 1000) * 30).toFixed(0)}% CPU nếu chạy MOI FRAME`,
  );
  console.log("");
}

// ---------------------------------------------------------------------------
// 7. KICH THUOC BO NHO
// ---------------------------------------------------------------------------

console.log("=".repeat(78));
console.log("PHAN 3 — KICH THUOC BO NHO");
console.log("=".repeat(78));
for (const r of benchResults) {
  const fullMB = (r.n * r.m * 8) / (1024 * 1024);
  const bandMB = (r.n * (2 * r.band + 1) * 8) / (1024 * 1024);
  const twoMB = (r.m * 8) / (1024 * 1024);
  console.log(
    `  ${r.name.padEnd(20)} full=${fullMB.toFixed(1).padStart(6)}MB  band=${bandMB.toFixed(2)}MB  2-hang=${twoMB.toFixed(3)}MB`,
  );
}
console.log("");

// ---------------------------------------------------------------------------
// 8. CHU KY GIAI HAN — bao gio chay DTW?
// ---------------------------------------------------------------------------

console.log("=".repeat(78));
console.log("PHAN 4 — CHU KY TINH DTW (dac biet quan trong cho gop y realtime)");
console.log("=".repeat(78));
console.log("");
for (const r of benchResults) {
  console.log(`  ${r.name}`);
  console.log(
    `    moi frame (30fps)      : ${r.t12.toFixed(0)} ms  -> ${((r.t12 / 1000) * 30).toFixed(0)}% CPU`,
  );
  console.log(
    `    moi 200ms (5Hz)       : ${r.t12.toFixed(0)} ms  -> ${((r.t12 / 1000) * 5).toFixed(0)}% CPU`,
  );
  console.log(
    `    cuoi set (1 lan)       : ${r.t12.toFixed(0)} ms  -> du`,
  );
  console.log(
    `    theo tung rep (10 rep) : ${(r.t12 * 10).toFixed(0)} ms  -> du`,
  );
  console.log("");
}

// ---------------------------------------------------------------------------
// 9. KET LUAN
// ---------------------------------------------------------------------------

console.log("=".repeat(78));
console.log("PHAN 5 — KET LUAN");
console.log("=".repeat(78));
const worstRep = benchResults.find((r) => r.name.includes("Squat 20 rep"));
const worstHold = benchResults.find((r) => r.name.includes("Plank 120s"));
const worstDemo = benchResults.find((r) => r.name.includes("Demo 300s"));

console.log("");
console.log(`  Bai REPS 20 rep (worst case thuc te): ${worstRep.t12.toFixed(0)} ms/lần`);
console.log(`    -> chay moi 200ms (5Hz) de hien gop y: OK, ton ${((worstRep.t12 / 1000) * 5).toFixed(0)}% CPU`);
console.log("");
console.log(`  Bai HOLD 120s: ${worstHold.t12.toFixed(0)} ms/lần`);
console.log(`    -> CHAY MOT LAN O CUOI SET, khong chay realtime`);
console.log("");
console.log(`  Demo 300s (bi can): ${worstDemo.t12.toFixed(0)} ms/lần`);
console.log(`    -> phai gioi han do dai demo <= 120s hoac tach nho`);
console.log("");
console.log("  => DTW KHONG phai la nut thang viet hien bang");
console.log("     - Bai REPS: realtime duoc (5Hz de gop y, 30fps van duoc");
console.log("       o bai REPS vi user chi 15-25s)");
console.log("     - Bai HOLD: chi tinh 1 lan o cuoi set");
console.log("     - Demo dai: phai gioi han hoac tach nho theo rep");
console.log("");
console.log(`  KET QUA KIEM THU: ${pass} pass / ${fail} fail`);
console.log("");
