// Tata letak tiga lokasi (satuan meter, y ke atas, maju = -z). Tanpa DOM: dipakai build, paint, cast, shots, dan cek.
import { V3, norm, smooth, fbm, lerp, clamp, dot, sub, len, vnoise } from "./math";

export type SceneName = "malam" | "siang" | "pagi";

// arah ke sumber cahaya (bukan arah sinar)
export const SUN_MALAM: V3 = norm([0.26, 0.92, 0.3]); // "matahari" malam = cahaya lentera dari atas rendah
export const SUN_SIANG: V3 = norm([0.62, 0.78, -0.2]); // terik, tinggi ~50 derajat, dari kanan jalan (sisi kamera), bayangan jatuh ke ladang
export const SUN_PAGI: V3 = norm([-0.72, 0.36, 0.12]); // rendah di kiri, bayangan panjang ke kanan
export const SUN: V3 = SUN_SIANG; // dipakai preset lama di lights.ts
export const DESERT_SUN: V3 = norm([-0.3, 0.08, -0.95]);

export const sunOf = (s: SceneName): V3 => (s === "malam" ? SUN_MALAM : s === "siang" ? SUN_SIANG : SUN_PAGI);

/** Vektor bayangan per 1 m tinggi: arah horizontal menjauhi matahari, panjang = 1 / tan(elevasi). */
export function shadowVec(sun: V3): V3 {
  const h = Math.hypot(sun[0], sun[2]) || 1e-6;
  const k = h / Math.max(sun[1], 0.05);
  return [(-sun[0] / h) * k, 0, (-sun[2] / h) * k];
}

// ═════════════════════════════ MALAM: dua ruang ═════════════════════════════
export const MAT_TOP = 0.02; // permukaan tikar (Y = 0,02; tebal 0,02)
export const PILLOW_BASE = MAT_TOP + 0.02; // alas bantal >= tikar + 0,02 (anti z-fighting)
export const Z_PART = -0.85; // bidang sekat lumpur (sisi ruang dalam)
export const PART_T = 0.3; // tebal sekat

export const MAL = {
  inner: { x0: -1.5, x1: 1.5, z0: Z_PART, z1: 3.6, h: 2.3 }, // ruang dalam 3,0 m lebar; sisi depan (z1) terbuka untuk kamera
  outer: { x0: -1.5, x1: 1.5, z0: -4.3, z1: Z_PART - 0.3, h: 2.3 }, // ruang tamu luar
  archX0: -0.7, // lengkung di sekat
  archX1: 0.7,
  archSpring: 1.45,
  archTop: 1.97,
  gapX0: -0.1, // celah tirai ~0,8 m (tirai tersibak ke kiri)
  gapX1: 0.7,
  lantern: [0, MAT_TOP, 0.12] as V3,
  flameY: 0.3,
  ayah: [-0.42, MAT_TOP, 0.2] as V3,
  tobaqoh: [0.42, MAT_TOP, 0.25] as V3,
  syan: [0.3, MAT_TOP, -2.75] as V3,
  door: { x: 0.78, w: 0.72, h: 1.85 }, // ambang pintu malam di dinding belakang luar
  doorZ: -4.3,
};

export type Lm = V3;
const A_TIER: Lm = [1.22, 1.16, 1.1];
const B_TIER: Lm = [0.82, 0.74, 0.74];
const C_TIER: Lm = [0.5, 0.48, 0.66];
const SWEEP_A: Lm = [0.78, 0.66, 0.6];
const SWEEP_B: Lm = [0.5, 0.45, 0.62];
const OUT_DARK: Lm = [0.28, 0.3, 0.55];

const mixL = (a: Lm, b: Lm, t: number): Lm => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Pengali cahaya lentera di titik p dengan normal n: kolam cahaya bertepi tegas 2 tingkat + sapuan lewat celah tirai. */
export function malamLight(p: V3, n: V3 = [0, 1, 0]): Lm {
  const L = MAL.lantern;
  const lp: V3 = [L[0], MAL.flameY, L[2]];
  const v = sub(p, lp);
  const d = len(v);
  if (p[2] > Z_PART - 0.001) {
    const ndl = d > 1e-4 ? dot(n, [-v[0] / d, -v[1] / d, -v[2] / d]) : 1;
    const face = 0.62 + 0.38 * smooth(-0.35, 0.3, ndl);
    const kA = smooth(1.05 - 0.035, 1.05 + 0.035, d);
    const kB = smooth(2.05 - 0.035, 2.05 + 0.035, d);
    let c = mixL(A_TIER, B_TIER, kA);
    c = mixL(c, C_TIER, kB);
    const f = lerp(face, 1, kA);
    return [c[0] * f, c[1] * f, c[2] * f];
  }
  // ruang tamu luar: hanya sapuan hangat yang menembus celah tirai
  const t = (Z_PART - lp[2]) / (p[2] - lp[2]);
  const xi = lp[0] + t * (p[0] - lp[0]);
  const yi = lp[1] + t * (p[1] - lp[1]);
  const inGap = xi > MAL.gapX0 + 0.03 && xi < MAL.gapX1 - 0.03 && yi < MAL.archSpring + 0.3 && yi > 0.05;
  if (!inGap) return OUT_DARK;
  const k = smooth(3.4, 3.5, d);
  const nf = 0.8 + 0.2 * smooth(-0.3, 0.3, d > 1e-4 ? dot(n, [-v[0] / d, -v[1] / d, -v[2] / d]) : 1);
  const c = mixL(SWEEP_A, SWEEP_B, k);
  return [c[0] * nf, c[1] * nf, c[2] * nf];
}

// ═════════════════════════════ SIANG: jalan + ladang ═════════════════════════════
export const SI = {
  roadHalf: 1.7,
  fieldEdge: -2.15, // tepi ladang (kiri jalan), bergelombang kecil
  fieldZ0: -38,
  fieldZ1: 2.0,
  bounds: { x0: -32, z0: -32, sx: 64, sz: 64 }, // cakupan tekstur tanah
  sacks: [-2.45, 0, -6.4] as V3, // tumpukan karung di tepi ladang
  tugu: [3.2, 0, 21] as V3,
  akasia: [4.6, 0, -9.5] as V3,
  akasia2: [-4.0, 0, 12.5] as V3,
};

export function fieldEdgeX(z: number): number {
  return SI.fieldEdge + 0.18 * Math.sin(z * 0.83) + 0.1 * Math.sin(z * 2.1 + 1.3);
}

/** Tinggi tanah siang: jalan & ladang datar, perbukitan bertingkat menjauh. */
export function heightSiang(x: number, z: number): number {
  const r = Math.hypot(x * 0.85, (z + 4) * 0.7);
  const m = smooth(30, 62, r);
  if (m <= 0) return 0;
  const raw = (fbm(x * 0.018 + 4, 0, z * 0.018 + 9, 3) * 22 - 4) * m + m * m * 10;
  const step = 2.4;
  const t = raw / step;
  const f = t - Math.floor(t);
  return (Math.floor(t) + smooth(0.62, 0.95, f)) * step * m + 0.0;
}

export function heightPagi(x: number, z: number): number {
  const r = Math.hypot(x * 0.8, (z - 2) * 0.62);
  const m = smooth(24, 60, r);
  if (m <= 0) return 0;
  const raw = (fbm(x * 0.02 + 11, 0, z * 0.02 + 3, 3) * 20 - 3) * m + m * m * 9;
  const step = 2.2;
  const t = raw / step;
  const f = t - Math.floor(t);
  return (Math.floor(t) + smooth(0.6, 0.95, f)) * step * m;
}

// ═════════════════════════════ PAGI: halaman ═════════════════════════════
export const PG = {
  house: { x0: -5.8, x1: 3.6, z: -4.5, h: 3.3, depth: 3.2 },
  door: { x: -2.4, w: 1.1, h: 2.15, spring: 1.75 },
  win: { x: 1.2, y: 1.45, w: 0.62, h: 0.78 },
  wallL: { x: -10.5, z0: -4.5, z1: 9, h: 2.2, gateZ: 2.6, gateW: 2.1, gateH: 2.0 },
  wallR: { x: 8.5, z0: -4.5, z1: 9, h: 1.0 },
  palm: [6.6, 0, -1.4] as V3,
  jar: [-3.6, 0, -3.7] as V3,
  jar2: [0.4, 0, -3.95] as V3,
  bounds: { x0: -14, z0: -8, sx: 28, sz: 24 },
  ayah: [-1.0, 0, -0.5] as V3,
  syan: [0.75, 0, -0.5] as V3,
  tobaqohDoor: [-2.4, 0, -5.3] as V3,
};

/** Seberapa terang cahaya hangat dari dalam pintu rumah pagi (kolam di ambang). */
export function doorSpill(x: number, z: number): number {
  const dx = x - PG.door.x;
  const dz = z - PG.house.z;
  if (dz < 0 || dz > 3.0) return 0;
  const half = PG.door.w * 0.5 + dz * 0.42;
  return Math.abs(dx) < half ? (dz < 1.5 ? 2 : 1) : 0;
}

/** Bayangan wilayah bidang: persegi panjang tinggi h di (x0..x1, z0..z1) diproyeksikan; true bila (x,z) tertutup. */
export function inShadowRect(x: number, z: number, x0: number, x1: number, z0: number, z1: number, h: number, sv: V3): boolean {
  // titik (x,z) tertutup jika menelusuri ke arah matahari (-sv) mengenai persegi pada jarak <= h
  for (let s = 0; s <= 1.0001; s += 0.05) {
    const px = x - sv[0] * h * s;
    const pz = z - sv[2] * h * s;
    if (px >= x0 && px <= x1 && pz >= z0 && pz <= z1) return true;
  }
  return false;
}

/** Spot di dunia: siang & pagi pakai matahari; malam pakai lentera. */
export function tintAt(scene: SceneName, p: V3): V3 {
  if (scene === "malam") {
    const m = malamLight([p[0], 1.0, p[2]], [0, 0, 1]);
    return [m[0] * 1.08, m[1] * 1.04, m[2] * 1.02];
  }
  if (scene === "pagi") {
    const sv = shadowVec(SUN_PAGI);
    const h = PG.house;
    if (inShadowRect(p[0], p[2], h.x0, h.x1, h.z - 0.3, h.z, h.h, sv)) return [0.78, 0.74, 1.0];
    const d = doorSpill(p[0], p[2]);
    return d > 0 ? [1.2, 1.02, 0.78] : [1.18, 1.0, 0.78];
  }
  return [1.12, 1.0, 0.82];
}

// ═════════════════════════════ pengganggu pandang ═════════════════════════════
/** Apakah titik di dunia siang tertutup ilalang tinggi (untuk cek kamera). Kamera di ladang di atas 1,2 m aman. */
export function wheatBlocks(p: V3): boolean {
  if (p[1] > 1.25) return false;
  return p[0] < fieldEdgeX(p[2]) && p[2] < SI.fieldZ1 && p[2] > SI.fieldZ0;
}

export const noiseAt = (x: number, z: number): number => vnoise(x * 3.1, 0.5, z * 3.1);
export const clampTo = clamp;
export const Z_PART_EXPORT = Z_PART;
