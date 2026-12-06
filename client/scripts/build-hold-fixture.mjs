/**
 * Sinh fixture cho test hold-timer: goc do thuc te cua frame demo.
 *
 * Chay: node scripts/build-hold-fixture.mjs <reps.tsv> <frames.tsv> <out.json>
 *
 * Fixture chua goc do (6 khop) cua MOT frame dau tien cua moi rep + goc cua
 * rep 0 dem thoi gian. Nho vay test khong phai keo lai database ma van
 * phan anh dung du lieu thuc te cua video demo.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const load = (file) => import(pathToFileURL(path.join(root, file)).href);

const pose3d = await load("src/utils/pose3d.js");
const { TRACKED_JOINTS, jointAngle3D } = pose3d;

const [repsFile, framesFile, outFile] = process.argv.slice(2);

const demoReps = new Map();
for (const line of readFileSync(repsFile, "utf8").split(/\r?\n/).filter(Boolean)) {
  const [repIndex, joint, avgAngle, topAngle, bottomAngle] = line.split("\t");
  const idx = Number(repIndex);
  if (!demoReps.has(idx)) demoReps.set(idx, { repIndex: idx, joints: {} });
  demoReps.get(idx).joints[joint] = {
    avgAngle: Number(avgAngle), topAngle: Number(topAngle), bottomAngle: Number(bottomAngle),
  };
}

const framesByRep = new Map();
for (const line of readFileSync(framesFile, "utf8").split(/\r?\n/).filter(Boolean)) {
  const idx = line.indexOf("\t");
  const rest = line.slice(idx + 1);
  const idx2 = rest.indexOf("\t");
  const repIndex = Number(line.slice(0, idx));
  const frameIndex = Number(rest.slice(0, idx2));
  const points = JSON.parse(rest.slice(idx2 + 1));
  const measured = {};
  for (const j of TRACKED_JOINTS) {
    const a = jointAngle3D(points, j);
    measured[j] = a == null || !Number.isFinite(a) ? null : Math.round(a * 100) / 100;
  }
  if (!framesByRep.has(repIndex)) framesByRep.set(repIndex, []);
  framesByRep.get(repIndex).push({ frameIndex, measured, points });
}

const fixture = {
  reps: [...demoReps.values()].sort((a, b) => a.repIndex - b.repIndex),
  // Lay 3 frame dau cua moi rep -> du phu vi tri trong chu ky.
  frames: [...framesByRep.entries()]
    .sort((a, b) => a[0] - b[0])
    .flatMap(([repIndex, list]) => list.slice(0, 3).map((f) => ({ repIndex, ...f }))),
};
writeFileSync(outFile, JSON.stringify(fixture, null, 1));
console.log(`reps=${fixture.reps.length} frames=${fixture.frames.length} -> ${outFile}`);
