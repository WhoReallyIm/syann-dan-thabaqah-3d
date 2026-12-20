// Kartu karakter: gambar toon.ts ke Canvas2D, unggah sebagai tekstur (premultiplied), cache LRU. Resolusi kartu = 600x1000 * skala.
import { drawCharacter, drawBier, setRenderScale, CARD_W, CARD_H, BIER_W, BIER_H, Pose, View } from "./toon";
import type { Renderer, Tex } from "./gl";
import type { ActorState } from "./cast";

export type CardScale = 1 | 2;

export class CardCache {
  private map = new Map<string, Tex>();
  private cv: HTMLCanvasElement;
  private bier: Tex | null = null;
  private sil = new Map<string, Tex>();
  private silCv: HTMLCanvasElement | null = null;
  readonly scale: CardScale;
  constructor(private r: Renderer, scale: CardScale = 2, private max = 40) {
    this.scale = scale;
    setRenderScale(scale);
    this.cv = document.createElement("canvas");
    this.cv.width = CARD_W * scale;
    this.cv.height = CARD_H * scale;
  }

  poseOf(a: ActorState, view: View): Pose {
    const q = (v: number, k: number) => Math.round(v * k) / k;
    return {
      who: a.who,
      variant: a.variant,
      view,
      action: a.action,
      gesture: a.gesture,
      prop: a.prop,
      face: a.face,
      talk: q(a.talk, 2),
      phase: a.moving ? Math.round(a.phase * 12) / 12 : 0,
      lean: q(a.lean, 1),
      bow: q(a.bow, 10),
      look: q(a.look, 2),
      blink: a.blink,
      dirt: a.dirt ? q(a.dirt, 4) : undefined,
      wind: a.wind ? q(a.wind, 4) : undefined,
      rim: a.rim,
    };
  }

  /** Tekstur kartu untuk pose; flip dilakukan di geometri (lebar negatif), bukan di kanvas. */
  get(pose: Pose): Tex {
    const key = JSON.stringify(pose);
    const hit = this.map.get(key);
    if (hit) {
      this.map.delete(key);
      this.map.set(key, hit);
      return hit;
    }
    const ctx = this.cv.getContext("2d") as CanvasRenderingContext2D;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.cv.width, this.cv.height);
    drawCharacter(ctx, pose);
    const t = this.r.texFromCanvas(this.cv, { mips: true, premul: true });
    this.map.set(key, t);
    if (this.map.size > this.max) {
      const k = this.map.keys().next().value as string;
      const old = this.map.get(k);
      if (old) this.r.freeTex(old);
      this.map.delete(k);
    }
    return t;
  }

  /** Siluet putih datar (untuk bayangan): wajah dan lipatan hilang, hanya bentuk. Dicache terpisah, resolusi 1x. */
  getSil(pose: Pose): Tex {
    const p: Pose = { ...pose, face: "netral", talk: 0, blink: false, look: 0, rim: undefined };
    const key = JSON.stringify(p);
    const hit = this.sil.get(key);
    if (hit) {
      this.sil.delete(key);
      this.sil.set(key, hit);
      return hit;
    }
    const ctx = this.cv.getContext("2d") as CanvasRenderingContext2D;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.cv.width, this.cv.height);
    drawCharacter(ctx, p);
    if (!this.silCv) {
      this.silCv = document.createElement("canvas");
      this.silCv.width = CARD_W;
      this.silCv.height = CARD_H;
    }
    const c2 = this.silCv.getContext("2d") as CanvasRenderingContext2D;
    c2.globalCompositeOperation = "source-over";
    c2.clearRect(0, 0, CARD_W, CARD_H);
    c2.drawImage(this.cv, 0, 0, CARD_W, CARD_H);
    c2.globalCompositeOperation = "source-in";
    c2.fillStyle = "#ffffff";
    c2.fillRect(0, 0, CARD_W, CARD_H);
    c2.globalCompositeOperation = "source-over";
    const t = this.r.texFromCanvas(this.silCv, { mips: true, premul: true });
    this.sil.set(key, t);
    if (this.sil.size > 28) {
      const k = this.sil.keys().next().value as string;
      const old = this.sil.get(k);
      if (old) this.r.freeTex(old);
      this.sil.delete(k);
    }
    return t;
  }

  getBier(): Tex {
    if (this.bier) return this.bier;
    const s = this.scale;
    const c = document.createElement("canvas");
    c.width = BIER_W * s;
    c.height = BIER_H * s;
    const ctx = c.getContext("2d") as CanvasRenderingContext2D;
    ctx.scale(s, s);
    drawBier(ctx);
    this.bier = this.r.texFromCanvas(c, { mips: true, premul: true });
    return this.bier;
  }
}
