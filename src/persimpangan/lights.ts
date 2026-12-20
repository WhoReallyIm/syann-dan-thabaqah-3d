// Palet cahaya per suasana. Bayangan (amb) selalu ungu-biru; hangat lewat lampu, bukan filter sepia.
import { V3, mix3, lerp, norm } from "./math";
import { SUN, DESERT_SUN, SUN_MALAM, SUN_SIANG, SUN_PAGI } from "./layout";

export type Preset = {
  skyTop: V3; skyHor: V3; fog: V3; fogNear: number; fogFar: number;
  sunCol: V3; amb: V3; sunDir: V3; glow: number; mist: number; split: number;
  sat: number; vignette: number; bloomThr: number;
  tintLit: V3; tintShade: V3;
  inFog: V3; // kabut ringan interior (warna debu hangat)
  sunR: number; // jari-jari piringan matahari (derajat, bergaya)
};

export type PresetName = "majelis" | "luar" | "gurun" | "malam" | "siang" | "pagi";

export const PRESETS: Record<PresetName, Preset> = {
  // interior serambi: pekat, emas-merah hangat, bayangan ungu-biru
  majelis: {
    skyTop: [0.20, 0.34, 0.70], skyHor: [1.0, 0.72, 0.42], fog: [1.0, 0.72, 0.44], fogNear: 55, fogFar: 330,
    sunCol: [1.5, 1.08, 0.62], amb: [0.5, 0.44, 0.68], sunDir: SUN, glow: 0.9, mist: 0.0, split: 0.0,
    sat: 1.16, vignette: 0.34, bloomThr: 1.3,
    tintLit: [1.28, 1.06, 0.8], tintShade: [0.74, 0.68, 0.94],
    inFog: [0.34, 0.2, 0.17], sunR: 1.4,
  },
  // jalanan luar: pasir emas terang, langit senja biru-peach
  luar: {
    skyTop: [0.17, 0.33, 0.72], skyHor: [1.0, 0.7, 0.4], fog: [1.0, 0.72, 0.44], fogNear: 60, fogFar: 340,
    sunCol: [1.35, 0.98, 0.58], amb: [0.5, 0.46, 0.72], sunDir: SUN, glow: 1.0, mist: 0.0, split: 0.0,
    sat: 1.18, vignette: 0.28, bloomThr: 1.3,
    tintLit: [1.3, 1.07, 0.8], tintShade: [0.72, 0.68, 0.96],
    inFog: [0.34, 0.2, 0.17], sunR: 1.4,
  },
  // gurun senja: matahari besar jingga pekat
  gurun: {
    skyTop: [0.22, 0.2, 0.52], skyHor: [1.0, 0.5, 0.24], fog: [0.98, 0.52, 0.28], fogNear: 160, fogFar: 800,
    sunCol: [1.7, 0.92, 0.42], amb: [0.42, 0.34, 0.64], sunDir: DESERT_SUN, glow: 1.15, mist: 0.0, split: 0.0,
    sat: 1.2, vignette: 0.36, bloomThr: 1.15,
    tintLit: [1.35, 0.98, 0.7], tintShade: [0.66, 0.58, 0.92],
    inFog: [0.3, 0.18, 0.2], sunR: 3.8,
  },
  // ── Syan dan Tobaqoh ─────────────────────────────────────────────
  // malam (ruang dalam): lentera emas pekat. Seluruh cahaya lentera (kolam 2 tingkat, sapuan celah tirai, bayangan ungu-biru) DIBAKAR ke warna titik di build.ts,
  // jadi sunCol dan amb dibuat netral agar tidak terjadi cahaya ganda.
  malam: {
    skyTop: [0.05, 0.08, 0.22], skyHor: [0.12, 0.14, 0.38], fog: [0.1, 0.11, 0.26], fogNear: 120, fogFar: 700,
    sunCol: [1.0, 1.0, 1.0], amb: [1.0, 1.0, 1.0], sunDir: SUN_MALAM, glow: 0.0, mist: 0.0, split: 0.0,
    sat: 1.22, vignette: 0.6, bloomThr: 1.05,
    tintLit: [1.45, 1.1, 0.72], tintShade: [0.5, 0.46, 0.82],
    inFog: [0.2, 0.12, 0.14], sunR: 1.0,
  },
  // siang: matahari terik kental, bayangan ungu-biru tajam, tanpa kabut tebal
  siang: {
    skyTop: [0.17, 0.36, 0.76], skyHor: [1.0, 0.8, 0.58], fog: [1.0, 0.8, 0.58], fogNear: 90, fogFar: 520,
    sunCol: [1.35, 0.98, 0.58], amb: [0.5, 0.46, 0.72], sunDir: SUN_SIANG, glow: 0.8, mist: 0.0, split: 0.0,
    sat: 1.2, vignette: 0.3, bloomThr: 1.25,
    tintLit: [1.18, 1.02, 0.8], tintShade: [0.72, 0.68, 0.96],
    inFog: [0.34, 0.2, 0.17], sunR: 1.6,
  },
  // pagi: matahari rendah di kiri, keemasan bersih dan teduh
  pagi: {
    skyTop: [0.3, 0.52, 0.86], skyHor: [1.0, 0.86, 0.64], fog: [1.0, 0.86, 0.66], fogNear: 80, fogFar: 460,
    sunCol: [1.2, 1.03, 0.8], amb: [0.56, 0.54, 0.8], sunDir: SUN_PAGI, glow: 1.0, mist: 0.0, split: 0.0,
    sat: 1.18, vignette: 0.3, bloomThr: 1.2,
    tintLit: [1.2, 1.02, 0.8], tintShade: [0.74, 0.7, 0.98],
    inFog: [0.34, 0.22, 0.18], sunR: 2.0,
  },
};

const m = (a: V3, b: V3, t: number): V3 => mix3(a, b, t);

export function mixPreset(a: Preset, b: Preset, t: number): Preset {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return {
    skyTop: m(a.skyTop, b.skyTop, t), skyHor: m(a.skyHor, b.skyHor, t), fog: m(a.fog, b.fog, t),
    fogNear: lerp(a.fogNear, b.fogNear, t), fogFar: lerp(a.fogFar, b.fogFar, t),
    sunCol: m(a.sunCol, b.sunCol, t), amb: m(a.amb, b.amb, t), sunDir: norm(m(a.sunDir, b.sunDir, t)),
    glow: lerp(a.glow, b.glow, t), mist: lerp(a.mist, b.mist, t), split: lerp(a.split, b.split, t),
    sat: lerp(a.sat, b.sat, t), vignette: lerp(a.vignette, b.vignette, t), bloomThr: lerp(a.bloomThr, b.bloomThr, t),
    tintLit: m(a.tintLit, b.tintLit, t), tintShade: m(a.tintShade, b.tintShade, t), inFog: m(a.inFog, b.inFog, t), sunR: lerp(a.sunR, b.sunR, t),
  };
}

export function lightAt(name: PresetName, name2: PresetName | undefined, k: number): Preset {
  const a = PRESETS[name];
  if (!name2) return a;
  return mixPreset(a, PRESETS[name2], k);
}
