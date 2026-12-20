// Entri uji: render satu dunia dengan kamera bebas (tanpa tokoh) untuk memeriksa tampilan.
import { createRenderer } from "./persimpangan/gl";
import { loadWorld, emitterSofts } from "./persimpangan/world";
import { PRESETS } from "./persimpangan/lights";
import type { SceneName } from "./persimpangan/layout";
import type { V3 } from "./persimpangan/math";

(window as any).probe = (scene: SceneName, pos: V3, look: V3, fov: number, w = 540, h = 960) => {
  const cv = document.getElementById("c") as HTMLCanvasElement;
  const r = createRenderer(cv, w, h, 4);
  const world = loadWorld(r, scene);
  r.render({
    cam: { pos, look, fov, roll: 0 }, preset: PRESETS[scene], time: 1.0, layers: world.layers, ground: world.ground,
    cards: [], softs: emitterSofts(world, r.softTex, 1.0, pos, look), dof: 0, focus: 3, fade: 0, alpha: 1, vignetteBoost: 0, sunVisible: 1, exposure: 1,
  }, true);
  return true;
};
