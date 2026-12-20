// Entri uji: render frame tertentu lewat Stage penuh (tokoh + dunia).
import { Stage } from "./persimpangan/stage";
let stage: Stage | null = null;
(window as any).drawFrame = (f: number, w: number, h: number, scale: 1 | 2) => {
  const cv = document.getElementById("c") as HTMLCanvasElement;
  if (!stage) stage = new Stage(cv, w, h, scale, 4);
  const t0 = performance.now();
  stage.draw(f);
  return performance.now() - t0;
};
