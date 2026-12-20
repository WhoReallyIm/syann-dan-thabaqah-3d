// Papan kamera: tipe shot dan evaluasi kamera per frame. Meter, y ke atas, maju = -z.
import { V3, lerp, ease, norm, sub, len, mix3 } from "./math";
import type { SceneName } from "./layout";
import type { PresetName } from "./lights";
import type { ActorId } from "./cast";

export type P = V3 | ((f: number) => V3);

export type Shot = {
  id: string;
  f0: number;
  f1: number; // eksklusif
  scene: SceneName;
  pos: [P, P];
  look: [P, P];
  fov: [number, number];
  roll?: [number, number];
  ease?: "io" | "lin";
  dof?: [number, number]; // piksel pada tinggi 1920; fokus di titik bidik
  xfade?: number; // frame dissolve dari shot sebelumnya
  shake?: number; // amplitudo meter (guncangan langkah)
  vignette?: number;
  subj?: ActorId[]; // tokoh yang wajahnya wajib di bingkai (cek)
  light?: PresetName;
  note?: string;
};

export type Cam = { pos: V3; look: V3; fov: number; roll: number };

const ev = (p: P, f: number): V3 => (typeof p === "function" ? p(f) : p);

export function camAt(s: Shot, f: number): Cam {
  const t = (f - s.f0) / Math.max(1, s.f1 - s.f0 - 1);
  const k = s.ease === "lin" ? Math.min(1, Math.max(0, t)) : ease(t);
  const pos = mix3(ev(s.pos[0], f), ev(s.pos[1], f), k);
  const look = mix3(ev(s.look[0], f), ev(s.look[1], f), k);
  if (s.shake) {
    const a = s.shake;
    const ph = f * 0.9;
    pos[0] += Math.sin(ph * 1.7) * a * 0.6;
    pos[1] += Math.abs(Math.sin(ph)) * a - a * 0.5;
    pos[2] += Math.cos(ph * 1.3) * a * 0.4;
  }
  return { pos, look, fov: lerp(s.fov[0], s.fov[1], k), roll: s.roll ? lerp(s.roll[0], s.roll[1], k) : 0 };
}

export const distTo = (a: V3, b: V3): number => len(sub(a, b));
export const dirTo = (a: V3, b: V3): V3 => norm(sub(b, a));

/** Titik bidik yang menaruh `head` pada ~70% tinggi layar: geser ke bawah sebesar k * tinggi pandang. */
export function fr(head: V3, cam: V3, fov: number, k = 0.2): V3 {
  const d = len(sub(head, cam));
  const vis = 2 * d * Math.tan((fov * Math.PI) / 360);
  return [head[0], head[1] - k * vis, head[2]];
}
