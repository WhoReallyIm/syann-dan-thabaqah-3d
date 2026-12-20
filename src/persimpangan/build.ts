// Pintu masuk pembangun dunia: satu fungsi per lokasi, hasil dipakai ulang (tanpa DOM, deterministik).
import type { SceneName } from "./layout";
import type { World } from "./buildUtil";
import { buildMalam } from "./buildMalam";
import { buildSiang } from "./buildSiang";
import { buildPagi } from "./buildPagi";

const cache = new Map<SceneName, World>();

export function buildWorld(scene: SceneName): World {
  const hit = cache.get(scene);
  if (hit) return hit;
  const w = scene === "malam" ? buildMalam() : scene === "siang" ? buildSiang() : buildPagi();
  cache.set(scene, w);
  return w;
}

export type { World } from "./buildUtil";
