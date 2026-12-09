/**
 * VI DU SO: giai thich bang so cua thay doi "tuyet doi" -> "tuong doi trong ROM".
 *
 * Chay: node scripts/explain-rep-example.mjs
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

// demoScoring.js chi import pose3d.js -> nap duoc truc tiep bang ESM.
const scoring = await import(pathToFileURL(path.join(root, "src/utils/demoScoring.js")).href);

/**
 * Lay nguyen ham `romProgress` tu useRepsTracker.js (file nay import React +
 * i18n nen khong nap duoc bang ESM -> cat ham ra va chay trong sandbox).
 */
function extractFunction(source, name) {
  const start = source.indexOf("export function " + name);
  if (start < 0) throw new Error("khong tim thay ham " + name);
  const braceStart = source.indexOf("{", start);
  let depth = 0;
  for (let i = braceStart; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error("khong dong duoc ham " + name);
}

const trackerSource = readFileSync(path.join(root, "src/hooks/useRepsTracker.js"), "utf8");
const romProgressCode = extractFunction(trackerSource, "romProgress")
  .replace("export function romProgress", "globalThis.romProgress = function");
const context = vm.createContext({ console, Math, Number, globalThis: null });
context.globalThis = context;
vm.runInContext(romProgressCode, context);
const romProgress = vm.runInContext("globalThis.romProgress", context);

// --- Du lieu vi du: demo squat vs nguoi tap co ROM hep hon --------------------
const DEMO = { topAngle: 170, bottomAngle: 100, avgAngle: 135 }; // demo: bien do 70 do
const USER = { min: 139, max: 180, avg: 159.5 }; // nguoi tap: bien do 41 do

const demoSpan = Math.abs(DEMO.topAngle - DEMO.bottomAngle);
const userSpan = Math.abs(USER.max - USER.min);
const rules = [{ joint: "KNEE", weight: 1, tolerance: 15 }];

console.log("=".repeat(66));
console.log("DEMO : top 170 do -> bottom 100 do   (bien do ROM = " + demoSpan + " do)");
console.log("USER : top 180 do -> bottom 139 do   (bien do ROM = " + userSpan + " do)");
console.log("=".repeat(66));

// ---------- 1) CACH CU: so goc tuyet doi --------------------------------
console.log("\n[1] CACH CU - so goc TUYET DOI (truoc khi sua)");
const old = scoring.scoreRep({
  measured: { KNEE: USER.avg },
  target: { KNEE: DEMO.avgAngle },
  rules,
});
console.log("   lech tuyet doi = |" + USER.avg + " - " + DEMO.avgAngle + "| = "
  + Math.abs(USER.avg - DEMO.avgAngle).toFixed(1) + " do");
console.log("   dung sai cho phep 15 do -> diem = " + old.score.toFixed(1)
  + "   (nguong dat chuan 85 -> KHONG dat)");
console.log("   => cleanReps = 0 -> man ket qua: 0 lan dat chuan, 0% chinh xac");

// ---------- 2) CACH MOI: so vi tri tuong doi trong ROM --------------------
console.log("\n[2] CACH MOI - so VI TRI TUONG DOI trong ROM (sau khi sua)");
const newScore = scoring.scoreRepAgainstDemoRom({
  userRom: [{ joint: "KNEE", min: USER.min, max: USER.max, avg: USER.avg }],
  demoRep: { KNEE: DEMO },
  rules,
});
const userProgress = (USER.avg - USER.min) / userSpan;
const demoProgress = (DEMO.avgAngle - DEMO.bottomAngle) / demoSpan;
console.log("   vi tri user trong ROM cua user = (" + USER.avg + " - " + USER.min + ") / " + userSpan
  + " = " + userProgress.toFixed(3));
console.log("   vi tri demo trong ROM cua demo = (" + DEMO.avgAngle + " - " + DEMO.bottomAngle + ") / " + demoSpan
  + " = " + demoProgress.toFixed(3));
console.log("   lech = |" + userProgress.toFixed(3) + " - " + demoProgress.toFixed(3)
  + "| = " + (Math.abs(userProgress - demoProgress) * 100).toFixed(1) + "% ROM");
console.log("   dung sai quy doi = (15 do / " + demoSpan + " do) = "
  + ((15 / demoSpan) * 100).toFixed(1) + "% ROM");
console.log("   => diem = " + newScore.score.toFixed(1) + "   (>= 85 -> DAT CHUAN)");

// ---------- 3) romProgress: moc demo vs moc thich ung --------------------
console.log("\n[3] romProgress - moc DEMO vs moc THICH UNG");
const angle = 139; // goc goi luc thap nhat cua nguoi tap
const pDemo = romProgress(angle, DEMO.topAngle, DEMO.bottomAngle, null);
const pAdapt = romProgress(angle, DEMO.topAngle, DEMO.bottomAngle,
  { min: USER.min, max: USER.max });
console.log("   goc goi = 139 do (day cua nguoi tap)");
console.log("   theo moc demo       : (" + angle + " - 100) / 70 = " + pDemo.toFixed(3)
  + "  -> nguong day 0.2 -> " + (pDemo <= 0.2 ? "DAY  OK" : "KHONG day  X"));
console.log("   theo moc thich ung : (" + angle + " - 139) / 41 = " + pAdapt.toFixed(3)
  + "  -> nguong day 0.2 -> " + (pAdapt <= 0.2 ? "DAY  OK" : "KHONG day  X"));

// ---------- 4) depthRatio: dem rep & dat chuan ---------------------------
console.log("\n[4] depthRatio - quyet dinh 'dem rep' va 'dat chuan'");
const cases = [
  { name: "tap dung, ROM hep hon demo", depth: 41 },
  { name: "tap dung, ROM rong hon demo", depth: 95 },
  { name: "ha goi nong (1/3 bien do)", depth: 20 },
  { name: "chi rung tay / doi tu the", depth: 5 },
];
for (const c of cases) {
  const ratio = c.depth / demoSpan;
  const counts = ratio >= 0.35;
  const clean = ratio >= 0.5;
  console.log("   " + c.name.padEnd(32) + " depthRatio = " + ratio.toFixed(2)
    + "  -> dem rep: " + (counts ? "CO" : "KHONG")
    + " | dat chuan: " + (clean ? "CO" : "KHONG"));
}
console.log("=".repeat(66));
