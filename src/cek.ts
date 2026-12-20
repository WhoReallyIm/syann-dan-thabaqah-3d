// Pemeriksaan logika semua frame: kontinuitas shot, kamera tidak diam, jarak lensa >= 2 m, wajah di bingkai, ilalang, kemiringan, ruangan.
import { SHOTS, TOTAL_FRAMES } from "./persimpangan/shots";
import { camAt } from "./persimpangan/story";
import { actorsAt } from "./persimpangan/cast";
import { camBasis, viewMatrix, perspective, mat4Mul, project, sub, len, V3 } from "./persimpangan/math";
import { wheatBlocks, MAL } from "./persimpangan/layout";

type Issue = { f: number; shot: string; msg: string };
const issues: Issue[] = [];
const warn = (f: number, shot: string, msg: string) => issues.push({ f, shot, msg });

// 1. kontinuitas
let expect = 0;
for (const s of SHOTS) {
  if (s.f0 !== expect) warn(s.f0, s.id, `celah/tumpang tindih: seharusnya mulai ${expect}`);
  expect = s.f1;
}
if (expect !== TOTAL_FRAMES) warn(expect, "-", `total frame ${expect} != ${TOTAL_FRAMES}`);

const dSeg = (p: V3, a: V3, h: number): number => {
  const y = Math.max(0, Math.min(h, p[1]));
  return len([p[0] - a[0], p[1] - y, p[2] - a[2]]);
};

let minLens = 99;
let minLensAt = 0;
const hist: number[] = [];
let prev: ReturnType<typeof camAt> | null = null;
let stillRun = 0;
for (const s of SHOTS) {
  prev = null;
  stillRun = 0;
  for (let f = s.f0; f < s.f1; f++) {
    const c = camAt(s, f);
    if ([...c.pos, ...c.look, c.fov].some((x) => !Number.isFinite(x))) { warn(f, s.id, "kamera NaN"); continue; }
    // 2. tidak diam
    if (prev) {
      const mv = len(sub(c.pos, prev.pos)) + len(sub(c.look, prev.look)) * 0.3 + Math.abs(c.fov - prev.fov) * 0.002;
      if (mv < 2.5e-5) stillRun++;
      else stillRun = 0;
      if (stillRun === 6) warn(f, s.id, "kamera diam >= 4 frame");
    }
    prev = c;
    // 3. jarak lensa
    const as = actorsAt(f).filter((a) => a.scene === s.scene);
    for (const a of as) {
      if (a.id === "keranda") continue;
      const d = dSeg(c.pos, a.pos, a.height);
      if (d < minLens) { minLens = d; minLensAt = f; }
      if (d < 2.0) warn(f, s.id, `lensa ${d.toFixed(2)} m dari ${a.id}`);
    }
    // 5. ilalang
    if (s.scene === "siang" && wheatBlocks(c.pos)) warn(f, s.id, "kamera di dalam ilalang");
    // 6. kemiringan
    const dv = sub(c.look, c.pos);
    const pitch = (Math.asin(dv[1] / (len(dv) || 1)) * 180) / Math.PI;
    if (pitch < -30) warn(f, s.id, `miring ke bawah ${pitch.toFixed(1)} derajat`);
    if (pitch > 30) warn(f, s.id, `mendongak ${pitch.toFixed(1)} derajat`);
    // 7. ruangan malam
    if (s.scene === "malam") {
      const inner = Math.abs(c.pos[0]) < 1.45 && c.pos[2] > -0.8 && c.pos[2] < 3.7;
      if (!inner) warn(f, s.id, "kamera di luar ruang dalam malam");
    }
    // 4. wajah dalam bingkai (tiap 10 frame)
    if (s.subj && f % 10 === 0) {
      const b = camBasis(c.pos, c.look, c.roll);
      const vp = mat4Mul(perspective(c.fov, 1080 / 1920, 0.1, 400), viewMatrix(c.pos, b));
      for (const id of s.subj) {
        const a = as.find((x) => x.id === id);
        if (!a) continue;
        const p = project(vp, [a.pos[0], a.faceY, a.pos[2]]);
        const yy = p[1] * 0.5 + 0.5, xx = p[0];
        if (p[2] <= 0 || yy > 0.93 || yy < 0.4 || Math.abs(xx) > 0.95) warn(f, s.id, `wajah ${id} di luar bingkai aman (x=${xx.toFixed(2)}, y=${yy.toFixed(2)})`);
        hist.push(yy);
      }
    }
  }
}

const byShot = new Map<string, Issue[]>();
for (const i of issues) byShot.set(i.shot, [...(byShot.get(i.shot) ?? []), i]);
console.log(`Shot: ${SHOTS.length}  Frame: ${TOTAL_FRAMES}  Jarak lensa minimum: ${minLens.toFixed(2)} m (frame ${minLensAt})`);
if (hist.length) console.log(`Tinggi wajah di layar (0=bawah): rata-rata ${(hist.reduce((a, b) => a + b, 0) / hist.length).toFixed(2)}`);
if (!issues.length) console.log("SEMUA LOLOS");
for (const [shot, list] of byShot) {
  const first = list[0], last = list[list.length - 1];
  console.log(`✗ ${shot}: ${list.length} temuan, frame ${first.f}-${last.f}: ${first.msg}`);
}
process.exit(issues.length ? 1 : 0);
void MAL;
