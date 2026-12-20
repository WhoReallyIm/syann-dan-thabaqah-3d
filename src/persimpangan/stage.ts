// Panggung: merakit satu frame (kamera, dunia, kartu karakter, bayangan, debu) dan menyerahkannya ke renderer.
import { V3, camBasis, norm, cross, mul, add, sub, len, lerp, ease, clamp } from "./math";
import { createRenderer, Renderer, CardDraw, SoftDraw, RenderState } from "./gl";
import { CardCache, CardScale } from "./cards";
import { loadWorld, emitterSofts } from "./world";
import { PRESETS } from "./lights";
import { SHOTS, shotIndexAt, TOTAL_FRAMES } from "./shots";
import { camAt, Shot } from "./story";
import { actorsAt, ActorState } from "./cast";
import { MAL, Z_PART_EXPORT, sunOf, shadowVec, tintAt } from "./layout";
import { CARD_W, CARD_H, PX_PER_UNIT, BIER_W, BIER_H, View } from "./toon";

const CW = CARD_W / PX_PER_UNIT;
const CH = CARD_H / PX_PER_UNIT;
const ANCHOR: [number, number] = [0.5, (CARD_H - 975) / CARD_H];
const BIER_SHOULDER = 1.04; // tinggi bahu pembawa (m): galah ditaruh di atasnya
const BIER_POLE_FROM_BOTTOM = 0.1;

const idn = (id: string): number => id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);

export class Stage {
  r: Renderer;
  cards: CardCache;
  constructor(canvas: HTMLCanvasElement, public W: number, public H: number, scale: CardScale = 2, samples = 4) {
    this.r = createRenderer(canvas, W, H, samples);
    this.cards = new CardCache(this.r, scale);
  }

  private viewOf(a: ActorState, camPos: V3, right: V3): { view: View; flip: boolean } {
    if (a.prop === "keranda") return { view: "samping", flip: a.facing[0] * right[0] + a.facing[2] * right[2] < 0 };
    const toCam = norm([camPos[0] - a.pos[0], 0, camPos[2] - a.pos[2]]);
    const cosPhi = a.facing[0] * toCam[0] + a.facing[2] * toCam[2];
    const s = a.facing[0] * right[0] + a.facing[2] * right[2];
    let view: View;
    if (cosPhi > 0.82) view = "depan";
    else if (cosPhi < -0.82) view = "belakang";
    else if (Math.abs(s) > 0.84) view = "samping";
    else view = "serong";
    return { view, flip: s < 0 && view !== "depan" && view !== "belakang" };
  }

  /** Kartu karakter + bayangan untuk satu frame. */
  private actorDraws(shot: Shot, f: number, cam: { pos: V3; look: V3 }, time: number, softs: SoftDraw[]): CardDraw[] {
    const out: CardDraw[] = [];
    const b = camBasis(cam.pos, cam.look, 0);
    const right = norm([b.right[0], 0, b.right[2]]);
    const actors = actorsAt(f).filter((a) => a.scene === shot.scene);
    const sun = sunOf(shot.scene);
    const sv = shadowVec(sun);
    const sl = len(sv);
    const sdir = norm(sv);
    const lat: V3 = [-sdir[2], 0, sdir[0]];
    for (const a of actors) {
      if (a.id === "keranda") {
        const axis = norm([a.facing[0], 0, a.facing[2]]);
        const rot = 0;
        out.push({
          tex: this.cards.getBier(), origin: [a.pos[0], BIER_SHOULDER - 0.02 - BIER_POLE_FROM_BOTTOM + 0.12 * 0, a.pos[2]], right: axis, up: [0, 1, 0],
          size: [BIER_W / PX_PER_UNIT, BIER_H / PX_PER_UNIT], anchor: [0.5, 0], rot, tint: tintAt(shot.scene, a.pos),
        });
        if (shot.scene !== "malam") {
          out.push({
            tex: this.cards.getBier(), origin: [a.pos[0], 0.012, a.pos[2]], right: axis, up: mul(sdir, sl * 0.9),
            size: [BIER_W / PX_PER_UNIT, BIER_H / PX_PER_UNIT], anchor: [0.5, 0], rot: 0, tint: [0.22, 0.17, 0.4],
          });
        }
        continue;
      }
      const { view, flip } = this.viewOf(a, cam.pos, right);
      const tex = this.cards.get(this.cards.poseOf(a, view));
      const sw = flip ? -CW : CW;
      const sil = this.cards.getSil(this.cards.poseOf(a, view));
      const idle = a.moving ? 0.022 * Math.sin(a.phase * Math.PI * 4) : 0.012 * Math.sin(time * 1.9 + idn(a.id));
      out.push({
        tex, origin: [a.pos[0], a.pos[1], a.pos[2]], right, up: [0, 1, 0], size: [sw, CH], anchor: ANCHOR, rot: idle, tint: tintAt(shot.scene, a.pos),
      });
      if (shot.scene === "malam") {
        // bayangan kontak lembut di tikar
        softs.push({
          tex: this.r.softTex, origin: [a.pos[0], a.pos[1] + 0.012, a.pos[2]], right: [1, 0, 0], up: [0, 0, -1],
          size: [0.95, 0.62], anchor: [0.5, 0.5], color: [0.06, 0.03, 0.14, 0.6],
        });
        // bayangan raksasa di dinding sekat (hanya Ayah dan Tobaqoh yang dekat lentera)
        if (a.id === "ayah" || a.id === "tobaqoh") {
          const sx = a.pos[0] < 0 ? -1.08 : 1.08;
          out.push({
            tex: sil, origin: [sx, 0.0, Z_PART_EXPORT + 0.015], right: [1, 0, 0], up: [0, 1, 0], size: [sw * 1.35, CH * 1.35], anchor: ANCHOR, rot: 0.04 * (a.pos[0] < 0 ? -1 : 1), tint: [0.2, 0.11, 0.34],
          });
        }
      } else {
        // bayangan bertepi tegas ungu-biru, memanjang menjauhi matahari
        out.push({
          tex: sil, origin: [a.pos[0], 0.014, a.pos[2]], right: lat, up: mul(sdir, sl), size: [sw, CH], anchor: ANCHOR, rot: 0, tint: [0.24, 0.19, 0.44],
        });
        if (a.moving && shot.scene === "siang") {
          for (let k = 0; k < 7; k++) {
            const age = k / 7;
            const jitter = Math.sin(idn(a.id) + k * 3.1 + Math.floor(f / 2) * 0.7);
            const back = mul(a.facing, -(0.25 + age * 1.3));
            softs.push({
              tex: this.r.softTex,
              origin: [a.pos[0] + back[0] + jitter * 0.12, 0.05 + age * 0.35, a.pos[2] + back[2] + Math.cos(k * 2.3) * 0.12],
              right: b.right, up: b.up, size: [0.22 + age * 0.55, 0.16 + age * 0.4], anchor: [0.5, 0.5], color: [0.92, 0.76, 0.5, 0.2 * (1 - age)],
            });
          }
        }
      }
    }
    return out;
  }

  private shotState(shot: Shot, fCam: number, fAct: number, alpha: number): RenderState {
    const cam = camAt(shot, fCam);
    const time = fAct / 30;
    const world = loadWorld(this.r, shot.scene);
    const softs = emitterSofts(world, this.r.softTex, time, cam.pos, cam.look);
    const cards = this.actorDraws(shot, fAct, cam, time, softs);
    const preset = PRESETS[shot.light ?? shot.scene];
    const k = clamp((fCam - shot.f0) / Math.max(1, shot.f1 - shot.f0 - 1), 0, 1);
    const dof = shot.dof ? lerp(shot.dof[0], shot.dof[1], ease(k)) : 0;
    const focus = len(sub(cam.look, cam.pos));
    return {
      cam, preset, time, layers: world.layers, ground: world.ground, cards, softs, dof, focus, fade: 0, alpha,
      vignetteBoost: shot.vignette ?? 0, sunVisible: shot.scene === "malam" ? 0 : 1, exposure: 1,
    };
  }

  draw(f: number): void {
    const i = shotIndexAt(f);
    const shot = SHOTS[i];
    let fade = 0;
    if (f < 12) fade = 1 - f / 12;
    if (f >= 3150) fade = clamp((f - 3150) / 29, 0, 1);
    const xf = shot.xfade ?? 0;
    if (xf > 0 && f < shot.f0 + xf && i > 0) {
      const prev = SHOTS[i - 1];
      const a = this.shotState(prev, prev.f1 - 1, prev.f1 - 1, 1);
      a.fade = fade;
      this.r.render(a, true);
      const k = (f - shot.f0 + 1) / (xf + 1);
      const b = this.shotState(shot, f, f, ease(k));
      b.fade = fade;
      this.r.render(b, false);
    } else {
      const s = this.shotState(shot, f, f, 1);
      s.fade = fade;
      this.r.render(s, true);
    }
  }
}

export const TOTAL = TOTAL_FRAMES;
void cross; void add; void MAL;
