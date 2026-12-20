// Peta tanah (tekstur 2D yang dilukis lewat Canvas2D): jalan berdebu beralur roda, tepi gelap, kerikil, bayangan ungu-biru bertepi tegas.
import { vnoise, fbm, rng, smooth, V3, clamp } from "./math";
import { SI, PG, fieldEdgeX, SUN_SIANG, SUN_PAGI, shadowVec } from "./layout";
import { SIANG_EDGE } from "./buildUtil";
import { PAGI_EDGE } from "./buildPagi";
import type { SceneName } from "./layout";

const rgb = (h: string): V3 => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mixc = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

type Poly = [number, number][];
const SHADOW_FILL = "rgba(58,50,128,0.5)";

function mk(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D];
}

/** Hull sederhana bayangan: kaki objek (poligon) + kaki yang digeser oleh vektor bayangan; diisi sebagai gabungan sapuan. */
function sweepShadow(ctx: CanvasRenderingContext2D, foot: Poly, off: [number, number], tx: (p: [number, number]) => [number, number]): void {
  const steps = 10;
  ctx.fillStyle = SHADOW_FILL;
  for (let s = 0; s <= steps; s++) {
    const k = s / steps;
    ctx.beginPath();
    foot.forEach((p, i) => {
      const q = tx([p[0] + off[0] * k, p[1] + off[1] * k]);
      if (i === 0) ctx.moveTo(q[0], q[1]);
      else ctx.lineTo(q[0], q[1]);
    });
    ctx.closePath();
    ctx.fill();
  }
}

function ellipse(ctx: CanvasRenderingContext2D, cx: number, cz: number, rx: number, rz: number, tx: (p: [number, number]) => [number, number], sx: number, sz: number, fill = SHADOW_FILL): void {
  const [px, pz] = tx([cx, cz]);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(px, pz, rx * sx, rz * sz, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function paintSiang(S = 2048): HTMLCanvasElement {
  const { x0, z0, sx, sz } = SI.bounds;
  const [cv, ctx] = mk(S, S);
  const pxm = S / sx;
  const tx = (p: [number, number]): [number, number] => [(p[0] - x0) * pxm, (p[1] - z0) * pxm];
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const SAND = rgb("#dcb277"), SAND2 = rgb("#c99a5c"), EDGE = rgb(SIANG_EDGE), SOIL = rgb("#a9733f"), SOIL2 = rgb("#8a5a32"), SCRUB = rgb("#c1965a"), DARK = rgb("#7a5835");
  for (let j = 0; j < S; j++) {
    const z = z0 + j / pxm;
    for (let i = 0; i < S; i++) {
      const x = x0 + i / pxm;
      const n1 = fbm(x * 0.7, 0, z * 0.7, 3);
      const n2 = vnoise(x * 8, 0, z * 8);
      const ex = SI.roadHalf + (n1 - 0.5) * 0.9;
      const fe = fieldEdgeX(z);
      let c: V3;
      const road = smooth(ex + 0.12, ex - 0.1, Math.abs(x));
      // ladang: tanah kecokelatan beralur memanjang
      const furrow = 0.5 + 0.5 * Math.sin(z * 14 + n1 * 3);
      const inField = x < fe && z < SI.fieldZ1 + 0.3 && z > SI.fieldZ0 ? 1 : 0;
      const soil = mixc(SOIL, SOIL2, furrow * 0.6 + n2 * 0.2);
      const scrub = mixc(SCRUB, EDGE, smooth(2, 9, Math.abs(x)) * 0.5 + n1 * 0.2);
      const outer = mixc(scrub, soil, inField);
      const roadC = mixc(SAND, SAND2, n1 * 0.6 + n2 * 0.25);
      c = mixc(outer, roadC, road);
      // tepi jalan gelap (tanah terinjak) dan butiran
      const edgeDark = smooth(0.0, 0.18, 1 - Math.abs(Math.abs(x) - ex) / 0.28) * (road > 0.02 && road < 0.98 ? 1 : 0.25);
      c = mixc(c, DARK, edgeDark * 0.35);
      const grain = (n2 - 0.5) * 22;
      const border = smooth(0, 4, Math.min(x - x0, x0 + sx - x, z - z0, z0 + sz - z));
      c = mixc(EDGE, c, border);
      const o = (j * S + i) * 4;
      d[o] = clamp(c[0] + grain, 0, 255);
      d[o + 1] = clamp(c[1] + grain * 0.9, 0, 255);
      d[o + 2] = clamp(c[2] + grain * 0.8, 0, 255);
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const R = rng(321);
  // alur roda dua jalur + jejak gerobak
  for (const rx of [-0.62, 0.62]) {
    ctx.strokeStyle = "rgba(120,86,48,0.42)";
    ctx.lineWidth = 0.17 * pxm;
    ctx.beginPath();
    for (let z = z0; z <= z0 + sz; z += 0.5) {
      const [px, pz] = tx([rx + 0.05 * Math.sin(z * 0.4 + rx), z]);
      if (z === z0) ctx.moveTo(px, pz);
      else ctx.lineTo(px, pz);
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(240,210,150,0.22)";
    ctx.lineWidth = 0.05 * pxm;
    ctx.beginPath();
    for (let z = z0; z <= z0 + sz; z += 0.5) {
      const [px, pz] = tx([rx + 0.14 + 0.05 * Math.sin(z * 0.4 + rx), z]);
      if (z === z0) ctx.moveTo(px, pz);
      else ctx.lineTo(px, pz);
    }
    ctx.stroke();
  }
  // kerikil dan butiran kecil
  for (let i = 0; i < 7000; i++) {
    const x = (R() - 0.5) * 7.6, z = z0 + R() * sz;
    const [px, pz] = tx([x, z]);
    const r = (0.012 + R() * R() * 0.035) * pxm;
    ctx.fillStyle = R() < 0.5 ? "rgba(246,226,184,0.55)" : "rgba(98,72,46,0.5)";
    ctx.beginPath();
    ctx.ellipse(px, pz, r * 1.3, r, R() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // jejak langkah samar di awal jalur
  for (let i = 0; i < 60; i++) {
    const z = 16 - i * 0.55;
    for (const fx of [-0.5, 0.5]) {
      const [px, pz] = tx([fx + (R() - 0.5) * 0.2, z + (i & 1 ? 0.2 : -0.2)]);
      ctx.fillStyle = "rgba(110,80,48,0.22)";
      ctx.beginPath();
      ctx.ellipse(px, pz, 0.07 * pxm, 0.16 * pxm, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // bayangan: kanvas terpisah agar bisa dikomposit dengan multiply
  const [sc, sctx] = mk(S, S);
  const sv = shadowVec(SUN_SIANG);
  const at = (p: V3, h: number, r: number, k = 1): void => {
    ellipse(sctx, p[0] + sv[0] * h, p[2] + sv[2] * h, r * 1.05 * k, r * 0.85 * k, tx, pxm, pxm);
  };
  at(SI.akasia, 3.4, 2.0);
  at(SI.akasia, 3.0, 1.7);
  at(SI.akasia2, 3.1, 1.8);
  at([9.5, 0, -22], 3.4, 2.0);
  // batang akasia
  sctx.strokeStyle = SHADOW_FILL;
  sctx.lineWidth = 0.3 * pxm;
  for (const a of [SI.akasia, SI.akasia2]) {
    sctx.beginPath();
    const [ax, az] = tx([a[0], a[2]]);
    const [bx, bz] = tx([a[0] + sv[0] * 2.7, a[2] + sv[2] * 2.7]);
    sctx.moveTo(ax, az);
    sctx.lineTo(bx, bz);
    sctx.stroke();
  }
  // tugu
  const tg = SI.tugu;
  sweepShadow(sctx, [[tg[0] - 0.3, tg[2] - 0.3], [tg[0] + 0.3, tg[2] - 0.3], [tg[0] + 0.3, tg[2] + 0.3], [tg[0] - 0.3, tg[2] + 0.3]], [sv[0] * 1.5, sv[2] * 1.5], tx);
  // karung
  const sk = SI.sacks;
  sweepShadow(sctx, [[sk[0] - 0.4, sk[2] - 0.7], [sk[0] + 0.4, sk[2] - 0.7], [sk[0] + 0.4, sk[2] + 0.7], [sk[0] - 0.4, sk[2] + 0.7]], [sv[0] * 0.9, sv[2] * 0.9], tx);
  // gandum: bayangan bergerigi jatuh ke arah ladang (menjauhi matahari)
  sctx.fillStyle = "rgba(58,50,128,0.28)";
  sctx.beginPath();
  const [fx0, fz0] = tx([fieldEdgeX(SI.fieldZ1), SI.fieldZ1]);
  sctx.moveTo(fx0, fz0);
  for (let z = SI.fieldZ1; z > SI.fieldZ0; z -= 0.25) {
    const [px, pz] = tx([fieldEdgeX(z) + sv[0] * (0.9 + 0.12 * Math.sin(z * 9)), z]);
    sctx.lineTo(px, pz);
  }
  const [fx1, fz1] = tx([fieldEdgeX(SI.fieldZ0), SI.fieldZ0]);
  sctx.lineTo(fx1, fz1);
  sctx.closePath();
  sctx.fill();
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(sc, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  return cv;
}

export function paintPagi(S = 2048): HTMLCanvasElement {
  const { x0, z0, sx, sz } = PG.bounds;
  const W = S, Hh = Math.round((S * sz) / sx);
  const [cv, ctx] = mk(W, Hh);
  const pxm = W / sx;
  const tx = (p: [number, number]): [number, number] => [(p[0] - x0) * pxm, (p[1] - z0) * pxm];
  const img = ctx.createImageData(W, Hh);
  const d = img.data;
  const EARTH = rgb("#d4b07a"), EARTH2 = rgb("#bf9460"), EDGE = rgb(PAGI_EDGE), DARK = rgb("#9a7248");
  for (let j = 0; j < Hh; j++) {
    const z = z0 + j / pxm;
    for (let i = 0; i < W; i++) {
      const x = x0 + i / pxm;
      const n1 = fbm(x * 0.6, 0, z * 0.6, 3);
      const n2 = vnoise(x * 10, 0, z * 10);
      let c = mixc(EARTH, EARTH2, n1 * 0.8 + n2 * 0.2);
      c = mixc(c, DARK, smooth(0.5, 0.0, Math.abs(z - PG.house.z - 0.1)) * 0.0);
      const border = smooth(0, 3, Math.min(x - x0, x0 + sx - x, z - z0, z0 + sz - z));
      c = mixc(EDGE, c, border);
      const grain = (n2 - 0.5) * 18;
      const o = (j * W + i) * 4;
      d[o] = clamp(c[0] + grain, 0, 255);
      d[o + 1] = clamp(c[1] + grain * 0.9, 0, 255);
      d[o + 2] = clamp(c[2] + grain * 0.8, 0, 255);
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const R = rng(654);
  // bekas sapuan: busur tipis terang-gelap
  for (let i = 0; i < 260; i++) {
    const cx = -9 + R() * 18, cz = -3.5 + R() * 13, r = 0.5 + R() * 1.4, a0 = R() * 6.28;
    const [px, pz] = tx([cx, cz]);
    ctx.strokeStyle = R() < 0.5 ? "rgba(246,222,170,0.22)" : "rgba(130,96,60,0.22)";
    ctx.lineWidth = 0.025 * pxm;
    ctx.beginPath();
    ctx.arc(px, pz, r * pxm, a0, a0 + 0.8 + R() * 0.8);
    ctx.stroke();
  }
  // jalur batu pipih dari pintu ke halaman
  for (let i = 0; i < 22; i++) {
    const z = PG.house.z + 0.9 + i * 0.36;
    const x = PG.door.x + Math.sin(i * 0.7) * 0.18 + (R() - 0.5) * 0.3;
    const [px, pz] = tx([x, z]);
    const w = (0.34 + R() * 0.2) * pxm, h = (0.22 + R() * 0.12) * pxm;
    ctx.fillStyle = `rgba(${150 + (R() * 30) | 0},${130 + (R() * 20) | 0},${108 + (R() * 20) | 0},0.95)`;
    ctx.beginPath();
    ctx.ellipse(px, pz, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(70,52,40,0.5)";
    ctx.lineWidth = 0.02 * pxm;
    ctx.stroke();
  }
  for (let i = 0; i < 5000; i++) {
    const x = x0 + R() * sx, z = z0 + R() * sz;
    const [px, pz] = tx([x, z]);
    const r = (0.01 + R() * R() * 0.03) * pxm;
    ctx.fillStyle = R() < 0.5 ? "rgba(248,230,190,0.5)" : "rgba(104,76,50,0.5)";
    ctx.beginPath();
    ctx.ellipse(px, pz, r * 1.3, r, R() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // pendar hangat dari pintu
  const [dx, dz] = tx([PG.door.x, PG.house.z + 1.2]);
  const g = ctx.createRadialGradient(dx, dz, 0, dx, dz, 2.6 * pxm);
  g.addColorStop(0, "rgba(150,80,30,0.45)");
  g.addColorStop(1, "rgba(150,80,30,0)");
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, Hh);
  ctx.globalCompositeOperation = "source-over";

  // bayangan matahari pagi (rendah di kiri): panjang ke kanan
  const [sc, sctx] = mk(W, Hh);
  const sv = shadowVec(SUN_PAGI);
  const WL = PG.wallL;
  const gz0 = WL.gateZ - WL.gateW / 2, gz1 = WL.gateZ + WL.gateW / 2;
  const foot = (xa: number, xb: number, za: number, zb: number): Poly => [[xa, za], [xb, za], [xb, zb], [xa, zb]];
  sweepShadow(sctx, foot(WL.x - 0.225, WL.x + 0.225, WL.z0, gz0), [sv[0] * WL.h, sv[2] * WL.h], tx);
  sweepShadow(sctx, foot(WL.x - 0.225, WL.x + 0.225, gz1, WL.z1), [sv[0] * WL.h, sv[2] * WL.h], tx);
  // di atas lengkung gerbang bayangan lebih pendek
  sweepShadow(sctx, foot(WL.x - 0.225, WL.x + 0.225, gz0, gz1), [sv[0] * 0.55, sv[2] * 0.55], tx);
  const WR = PG.wallR;
  sweepShadow(sctx, foot(WR.x - 0.22, WR.x + 0.22, WR.z0, WR.z1), [sv[0] * WR.h, sv[2] * WR.h], tx);
  const pm = PG.palm;
  sctx.strokeStyle = SHADOW_FILL;
  sctx.lineWidth = 0.35 * pxm;
  sctx.beginPath();
  const [p0x, p0z] = tx([pm[0], pm[2]]);
  const [p1x, p1z] = tx([pm[0] + sv[0] * 6.6, pm[2] + sv[2] * 6.6]);
  sctx.moveTo(p0x, p0z);
  sctx.lineTo(p1x, p1z);
  sctx.stroke();
  ellipse(sctx, pm[0] + sv[0] * 6.6, pm[2] + sv[2] * 6.6, 2.4, 1.9, tx, pxm, pxm);
  for (const j of [PG.jar, PG.jar2]) sweepShadow(sctx, [[j[0] - 0.25, j[2] - 0.25], [j[0] + 0.25, j[2] - 0.25], [j[0] + 0.25, j[2] + 0.25], [j[0] - 0.25, j[2] + 0.25]], [sv[0] * 0.8, sv[2] * 0.8], tx);
  // sinar yang menembus gerbang menerangi halaman (hapus bayangan di jajaran jajar-genjang)
  sctx.globalCompositeOperation = "destination-out";
  sctx.fillStyle = "rgba(0,0,0,1)";
  sctx.beginPath();
  const lx = WL.x + 0.225;
  const q: Poly = [[lx, gz0 + 0.05], [lx, gz1 - 0.05], [lx + sv[0] * 1.4, gz1 - 0.05 + sv[2] * 1.4], [lx + sv[0] * 1.4, gz0 + 0.05 + sv[2] * 1.4]];
  q.forEach((p, i) => {
    const [px, pz] = tx(p);
    if (i === 0) sctx.moveTo(px, pz);
    else sctx.lineTo(px, pz);
  });
  sctx.closePath();
  sctx.fill();
  sctx.globalCompositeOperation = "source-over";
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(sc, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  return cv;
}

export function paintGround(scene: SceneName): HTMLCanvasElement | null {
  if (scene === "siang") return paintSiang();
  if (scene === "pagi") return paintPagi();
  return null;
}
