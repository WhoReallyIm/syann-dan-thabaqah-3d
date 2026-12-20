// Dunia di sisi GPU: unggah mesh + tekstur tanah sekali per lokasi, lalu ubah emitter (api, debu, partikel cahaya) menjadi sprite lunak tiap frame.
import { V3, rng, camBasis, mul, add, norm } from "./math";
import type { Renderer, GpuLayer, GroundDraw, SoftDraw, Tex } from "./gl";
import { buildWorld } from "./build";
import { paintGround } from "./paint";
import type { SceneName } from "./layout";
import type { Emitter } from "./buildUtil";

export type GpuWorld = { scene: SceneName; layers: GpuLayer[]; ground?: GroundDraw; emitters: Emitter[] };

const cache = new WeakMap<Renderer, Map<SceneName, GpuWorld>>();

export function loadWorld(r: Renderer, scene: SceneName): GpuWorld {
  let m = cache.get(r);
  if (!m) {
    m = new Map();
    cache.set(r, m);
  }
  const hit = m.get(scene);
  if (hit) return hit;
  const w = buildWorld(scene);
  const gw: GpuWorld = { scene, layers: w.layers.map((l) => r.upload(l)), emitters: w.emitters };
  if (w.ground) {
    const cv = paintGround(scene);
    if (cv) {
      const tex: Tex = r.texFromCanvas(cv, { mips: true });
      gw.ground = { layer: r.upload(w.ground.layer), tex, bounds: w.ground.bounds, hole: w.ground.hole };
    }
  }
  m.set(scene, gw);
  return gw;
}

const h1 = (n: number): number => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Sprite lunak dari emitter. Semua gerak deterministik terhadap waktu (detik). */
export function emitterSofts(w: GpuWorld, tex: Tex, time: number, camPos: V3, camLook: V3): SoftDraw[] {
  const b = camBasis(camPos, camLook, 0);
  const out: SoftDraw[] = [];
  w.emitters.forEach((e, i) => {
    if (e.kind === "flame") {
      const fl = 1 + 0.12 * Math.sin(time * 11 + i) + 0.07 * Math.sin(time * 23.7 + i * 2) + 0.05 * Math.sin(time * 5.3);
      out.push({ tex, origin: e.pos, right: b.right, up: b.up, size: [e.size * 0.22 * fl, e.size * 0.34 * fl], anchor: [0.5, 0.5], color: [e.color[0] * 3, e.color[1] * 2.6, e.color[2] * 2, 0.6] });
      out.push({ tex, origin: e.pos, right: b.right, up: b.up, size: [e.size * fl, e.size * fl], anchor: [0.5, 0.5], color: e.color });
    } else if (e.kind === "glow") {
      const fl = 1 + 0.05 * Math.sin(time * 7 + i) + 0.03 * Math.sin(time * 17);
      out.push({ tex, origin: e.pos, right: b.right, up: b.up, size: [e.size * fl, e.size * fl], anchor: [0.5, 0.5], color: e.color });
    } else {
      const ph = h1(i + 1) * 6.283;
      const p: V3 = [
        e.pos[0] + 0.08 * Math.sin(time * 0.35 + ph) + 0.03 * Math.sin(time * 0.9 + ph * 2),
        e.pos[1] + 0.07 * Math.sin(time * 0.28 + ph * 1.7) + time * 0.0,
        e.pos[2] + 0.08 * Math.cos(time * 0.31 + ph),
      ];
      const tw = 0.6 + 0.4 * Math.sin(time * 1.3 + ph * 3);
      out.push({ tex, origin: p, right: b.right, up: b.up, size: [e.size, e.size], anchor: [0.5, 0.5], color: [e.color[0], e.color[1], e.color[2], e.color[3] * tw] });
    }
  });
  void rng; void mul; void add; void norm;
  return out;
}
