// Alat bangun dunia bersama: warna, dinding berlubang, batu, bubut, instans, dan tipe World.
import { V3, rng, fbm, lerp, clamp, norm, cross, sub, add, mul, len, dot } from "./math";
import { Mesh, Layer, Bake, ColFn, ONE_INST } from "./mesh";
import type { SceneName } from "./layout";

export type Emitter = { kind: "flame" | "mote" | "dust" | "glow"; pos: V3; size: number; color: [number, number, number, number] };

export type World = {
  scene: SceneName;
  layers: Layer[];
  ground?: { layer: Layer; bounds: [number, number, number, number]; hole: [number, number, number] };
  emitters: Emitter[];
};

export const hex = (h: string): V3 => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const scale3 = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];
export const mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Warna dengan variasi noise halus (tanah liat, kayu, anyaman). */
export function noisy(base: V3, amp = 0.12, freq = 3.2, seed = 0): ColFn {
  return (p) => {
    const n = fbm(p[0] * freq + seed, p[1] * freq + seed * 0.7, p[2] * freq - seed, 3) - 0.5;
    const k = 1 + n * amp * 2;
    return [base[0] * k, base[1] * k, base[2] * k];
  };
}

export function layer(name: string, mesh: Mesh, o: Partial<Layer> = {}): Layer {
  return { name, mesh: mesh.d, inst: [...ONE_INST], ...o };
}

/** Dinding dengan lubang persegi: pecah di tepi lubang agar tepi bersih. holes = [u0,u1,v0,v1] dalam 0..1. */
export function wallPlane(
  m: Mesh, o: V3, u: V3, v: V3, holes: [number, number, number, number][], col: ColFn, res: number, bake?: Bake, toward?: V3,
): void {
  const us = new Set<number>([0, 1]);
  const vs = new Set<number>([0, 1]);
  for (const h of holes) {
    us.add(h[0]); us.add(h[1]); vs.add(h[2]); vs.add(h[3]);
  }
  const U = [...us].filter((x) => x >= 0 && x <= 1).sort((a, b) => a - b);
  const V = [...vs].filter((x) => x >= 0 && x <= 1).sort((a, b) => a - b);
  const lu = len(u), lv = len(v);
  for (let i = 0; i < U.length - 1; i++) {
    for (let j = 0; j < V.length - 1; j++) {
      const cu = (U[i] + U[i + 1]) / 2, cv = (V[j] + V[j + 1]) / 2;
      if (holes.some((h) => cu > h[0] && cu < h[1] && cv > h[2] && cv < h[3])) continue;
      const oo = add(add(o, mul(u, U[i])), mul(v, V[j]));
      const uu = mul(u, U[i + 1] - U[i]);
      const vv = mul(v, V[j + 1] - V[j]);
      m.grid(oo, uu, vv, Math.ceil(((U[i + 1] - U[i]) * lu) / res), Math.ceil(((V[j + 1] - V[j]) * lv) / res), col, { bake, toward });
    }
  }
}

/** Batu: elipsoid dengan benjolan noise (tidak bulat sempurna). */
export function rock(m: Mesh, c: V3, r: V3, seed: number, col: V3, bake?: Bake): void {
  const seg = 12, rings = 7;
  const ids: number[][] = [];
  const R = rng(seed);
  const ph = R() * 10;
  const pos = (th: number, fy: number): { p: V3; d: V3 } => {
    const phi = Math.asin(clamp(fy, -1, 1));
    const d: V3 = [Math.cos(phi) * Math.cos(th), Math.sin(phi), Math.cos(phi) * Math.sin(th)];
    const bump = 0.78 + 0.4 * fbm(d[0] * 1.7 + ph, d[1] * 1.7 + ph, d[2] * 1.7, 2);
    const flat = fy < -0.2 ? 0.7 : 1;
    return { p: [c[0] + d[0] * r[0] * bump, c[1] + d[1] * r[1] * bump * flat, c[2] + d[2] * r[2] * bump], d };
  };
  for (let k = 0; k <= rings; k++) {
    const fy = -0.35 + 1.35 * (k / rings);
    const row: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const { p, d } = pos((i / seg) * Math.PI * 2, fy);
      const n = norm([d[0] / r[0], d[1] / r[1], d[2] / r[2]]);
      const shade = 0.88 + 0.24 * fbm(p[0] * 5, p[1] * 5, p[2] * 5, 2);
      let cc: V3 = [col[0] * shade, col[1] * shade, col[2] * shade];
      if (bake) {
        const b = bake(p, n);
        cc = [cc[0] * b[0], cc[1] * b[1], cc[2] * b[2]];
      }
      row.push(m.vert(p, n, cc));
    }
    ids.push(row);
  }
  for (let k = 0; k < rings; k++) for (let i = 0; i < seg; i++) m.quad(ids[k][i], ids[k][i + 1], ids[k + 1][i + 1], ids[k + 1][i]);
}

/** Satu bilah rumput/gandum melengkung: strip n segmen, lebar menyempit ke ujung, bobot goyang = tinggi relatif. */
export function blade(
  m: Mesh, base: V3, dir: V3, h: number, w: number, bend: number, segs: number, c0: V3, c1: V3, swayBase = 0, swayScale = 1,
): V3 {
  // dir: arah horizontal condong (satuan). Mengembalikan posisi ujung.
  const side: V3 = norm(cross(dir, [0, 1, 0]).map((x) => x) as V3);
  let prev: [number, number] | null = null;
  let tip: V3 = base;
  const N: V3 = norm(cross(side, [0, 1, 0]));
  for (let s = 0; s <= segs; s++) {
    const f = s / segs;
    const bx = dir[0] * bend * f * f * h, bz = dir[2] * bend * f * f * h;
    const y = h * f * (1 - 0.12 * f * bend);
    const cx = base[0] + bx, cy = base[1] + y, cz = base[2] + bz;
    const hw = w * 0.5 * (1 - f * 0.92);
    const col = mix(c0, c1, f);
    const sw = swayBase + f * swayScale;
    const a = m.vert([cx - side[0] * hw, cy, cz - side[2] * hw], N, col, sw);
    const b = m.vert([cx + side[0] * hw, cy, cz + side[2] * hw], N, col, sw);
    if (prev) m.quad(prev[0], prev[1], b, a);
    prev = [a, b];
    tip = [cx, cy, cz];
  }
  return tip;
}

/** Tambah salinan mesh sumber ke tujuan di posisi/rotasi-Y/skala tertentu (membakar instans untuk objek tunggal). */
export function place(dst: Mesh, src: Mesh, at: V3, rotY = 0, sc = 1): void {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const base = dst.count;
  const S = src.d;
  for (let i = 0; i < S.pos.length / 3; i++) {
    const x = S.pos[i * 3] * sc, y = S.pos[i * 3 + 1] * sc, z = S.pos[i * 3 + 2] * sc;
    const nx = S.nrm[i * 3], ny = S.nrm[i * 3 + 1], nz = S.nrm[i * 3 + 2];
    dst.vert(
      [c * x + s * z + at[0], y + at[1], -s * x + c * z + at[2]],
      [c * nx + s * nz, ny, -s * nx + c * nz],
      [S.col[i * 3], S.col[i * 3 + 1], S.col[i * 3 + 2]],
      S.sway[i],
    );
  }
  for (const i of S.idx) dst.d.idx.push(i + base);
}

/** Bidang tegak 4 sisi untuk kain bergelombang: dua sisi terpisah (depan dan belakang) dibuat oleh pemanggil. */
export function clothGrid(
  m: Mesh, x0: number, x1: number, yBottom: number, yTop: (x: number) => number, z: number, flip: boolean,
  nx: number, ny: number, col: (fu: number, fv: number, p: V3) => V3, wave: number, swayMax: number, bake?: Bake,
): void {
  const ids: number[][] = [];
  const nrm: V3 = flip ? [0, 0, -1] : [0, 0, 1];
  for (let i = 0; i <= nx; i++) {
    const fx = i / nx;
    const x = lerp(x0, x1, fx);
    const yt = yTop(x);
    const col_: number[] = [];
    for (let j = 0; j <= ny; j++) {
      const fv = j / ny;
      const y = lerp(yBottom, yt, fv);
      const zz = z + Math.sin(fx * Math.PI * 7 + fv * 0.6) * wave * (0.35 + 0.65 * (1 - fv));
      const p: V3 = [x, y, zz];
      let c = col(fx, fv, p);
      if (bake) {
        const b = bake(p, nrm);
        c = [c[0] * b[0], c[1] * b[1], c[2] * b[2]];
      }
      col_.push(m.vert(p, nrm, c, swayMax * (1 - fv)));
    }
    ids.push(col_);
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) m.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
}

export { len, sub, dot };

/** Medan dari fungsi tinggi: normal lewat selisih hingga, warna per titik, sel bisa dilewati (untuk lubang tengah). */
export function terrain(
  m: Mesh, x0: number, z0: number, x1: number, z1: number, step: number,
  hf: (x: number, z: number) => number, cf: (x: number, y: number, z: number, n: V3) => V3, skip?: (xa: number, za: number, xb: number, zb: number) => boolean,
): void {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
  const ids: number[] = new Array((nx + 1) * (nz + 1)).fill(-1);
  const vid = (i: number, j: number): number => {
    const k = j * (nx + 1) + i;
    if (ids[k] >= 0) return ids[k];
    const x = x0 + i * step, z = z0 + j * step;
    const y = hf(x, z);
    const e = step * 0.5;
    const n = norm([hf(x - e, z) - hf(x + e, z), 2 * e, hf(x, z - e) - hf(x, z + e)]);
    ids[k] = m.vert([x, y, z], n, cf(x, y, z, n));
    return ids[k];
  };
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const xa = x0 + i * step, za = z0 + j * step;
      if (skip && skip(xa, za, xa + step, za + step)) continue;
      m.quad(vid(i, j), vid(i + 1, j), vid(i + 1, j + 1), vid(i, j + 1));
    }
  }
}

export const SIANG_EDGE = "#b88f58"; // warna tepi peta tanah siang = warna dasar perbukitan di sambungan
