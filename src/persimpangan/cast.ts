// Papan aksi para tokoh: posisi, arah hadap, aksi, gestur, ekspresi per frame (30 FPS). Murni data + interpolasi, tanpa DOM (dipakai juga oleh cek.mjs).
import { V3, lerp, norm, sub, len } from "./math";
import { MAL, PG, SI } from "./layout";
import type { SceneName } from "./layout";
import type { Action, Face, Gesture, Prop, Who } from "./toon";

export type ActorId = "ayah" | "tobaqoh" | "syan" | "b0" | "b1" | "b2" | "b3" | "anak" | "keranda";

export type Seg = {
  f0: number;
  f1: number;
  scene: SceneName;
  a: V3;
  b?: V3; // tujuan; kosong = diam di a
  walk?: boolean;
  act?: Action;
  face?: Face;
  gest?: Gesture;
  prop?: Prop;
  to?: V3; // menghadap titik ini
  dir?: V3; // menghadap arah ini (vektor horizontal)
  talk?: boolean;
  bow?: number | [number, number]; // 0..1, atau [awal, akhir]
  lean?: number;
  look?: number;
  wind?: number;
  dirt?: number;
  rim?: string;
};

export type Track = { id: ActorId; who: Who; variant?: number; height: number; sit: number; segs: Seg[] };

export type ActorState = {
  id: ActorId;
  who: Who;
  variant: number;
  scene: SceneName;
  pos: V3;
  facing: V3;
  action: Action;
  gesture?: Gesture;
  prop?: Prop;
  face: Face;
  talk: number;
  phase: number;
  lean: number;
  bow: number;
  look: number;
  blink: boolean;
  wind: number;
  dirt: number;
  rim?: string;
  height: number; // tinggi kepala dari telapak (m) untuk bingkai dan cek jarak
  faceY: number; // tinggi pusat wajah (m)
  moving: boolean;
  speed: number; // m/frame
};

const Y0: V3 = [0, 0, 0];
const at = (x: number, z: number, y = 0): V3 => [x, y, z];

// ───────────────────────── posisi pokok ─────────────────────────
const M_AYAH = MAL.ayah;
const M_TOB = MAL.tobaqoh;
const M_SYAN = MAL.syan;
const L_AYAH_AIM: V3 = [0.62, 0, 0.75]; // ayah menghadap serong ke arah Tobaqoh sedikit ke kamera
const L_TOB_AIM: V3 = [-0.55, 0, 1.0];
const SYAN_AIM: V3 = [0.3, 0, 3.0]; // Syan menghadap ke depan (ke kamera)
const DOOR_N: V3 = [-2.4, 0, PG.house.z + 0.4];

// jalan siang: Syan di sisi ladang (x -0.45), ayah di sisi kanan (x 0.45)
const SX = -0.45, AX_ = 0.45;

const syan: Seg[] = [
  // malam: bersila di tikar tamu, merapikan lipatan jubah (muncul dari f 150; sebelumnya tersembunyi di balik sekat)
  { f0: 0, f1: 150, scene: "malam", a: M_SYAN, act: "bersila", face: "tenang", gest: "turun", to: SYAN_AIM },
  { f0: 150, f1: 300, scene: "malam", a: M_SYAN, act: "bersila", face: "tenang", gest: "tenang", to: SYAN_AIM },
  // siang: berjalan bersama ayah
  { f0: 300, f1: 420, scene: "siang", a: at(SX, 12.0), b: at(SX, 8.4), walk: true, face: "tenang", prop: "tongkat", dir: [0, 0, -1] },
  { f0: 420, f1: 510, scene: "siang", a: at(SX, 8.4), b: at(SX, 5.8), walk: true, face: "senyum", gest: "buka", prop: "tongkat", dir: [0.25, 0, -1], look: 0.6 },
  { f0: 510, f1: 630, scene: "siang", a: at(SX, 5.8), b: at(SX, 1.0), walk: true, face: "heran", gest: "tunjuk", talk: true, dir: [0.15, 0, -1] },
  { f0: 630, f1: 690, scene: "siang", a: at(SX, 1.0), b: at(SX, 0.5), walk: true, face: "tenang", dir: [0, 0, -1] },
  { f0: 690, f1: 810, scene: "siang", a: at(SX, 0.5), act: "berdiri", face: "tenang", gest: "turun", dir: [0, 0, -1] },
  { f0: 810, f1: 870, scene: "siang", a: at(SX, 0.5), b: at(SX, -1.4), walk: true, face: "tenang", dir: [0, 0, -1] },
  { f0: 870, f1: 930, scene: "siang", a: at(SX, -1.4), face: "kagum", gest: "buka", to: at(-6, -3.4) },
  { f0: 930, f1: 990, scene: "siang", a: at(SX, -1.4), face: "tenang", gest: "tunjuk", talk: true, to: at(-7, -2.6) },
  { f0: 990, f1: 1050, scene: "siang", a: at(SX, -1.4), face: "tenang", gest: "turun", talk: true, to: at(AX_, -0.7) },
  { f0: 1050, f1: 1170, scene: "siang", a: at(SX, -1.4), face: "tenang", gest: "turun", to: at(0.9, -5.6) },
  { f0: 1170, f1: 1230, scene: "siang", a: at(SX, -1.4), b: at(0.95, -1.4), walk: true, face: "tenang", dir: [1, 0, 0] },
  { f0: 1230, f1: 1320, scene: "siang", a: at(0.95, -1.4), face: "tenang", gest: "turun", to: at(-0.1, 3.4) },
  { f0: 1320, f1: 1470, scene: "siang", a: at(0.95, -1.4), face: "khidmat", gest: "buka", talk: true, to: at(-0.1, 6) },
  { f0: 1470, f1: 1560, scene: "siang", a: at(0.95, -1.4), face: "khidmat", gest: "turun", to: at(-0.1, 6) },
  // flashback 1: berbincang sambil melangkah
  { f0: 1830, f1: 1980, scene: "siang", a: at(SX, 9.5), b: at(SX, 5.0), walk: true, face: "senyum", gest: "jelaskan", talk: true, dir: [0.2, 0, -1], look: 0.5 },
  // pagi: bertemu ayah
  { f0: 2340, f1: 2460, scene: "pagi", a: at(-1.1, -0.95), act: "berdiri", face: "tenang", gest: "turun", to: at(-1.4, -2.1) },
  { f0: 2460, f1: 2520, scene: "pagi", a: at(-1.1, -0.95), face: "sadar", gest: "turun", to: at(-1.4, -2.1) },
  { f0: 2520, f1: 2640, scene: "pagi", a: at(-1.1, -0.95), b: at(-1.22, -1.3), face: "mantap", gest: "tautan", to: at(-1.4, -2.1) },
  { f0: 2640, f1: 2730, scene: "pagi", a: at(-1.22, -1.3), face: "mantap", gest: "tautan", to: DOOR_N },
  { f0: 2730, f1: 2850, scene: "pagi", a: at(-1.22, -1.3), face: "khidmat", gest: "tautan", bow: [0, 0.85], to: at(-1.4, -2.1) },
  { f0: 2850, f1: 2970, scene: "pagi", a: at(-1.22, -1.3), b: at(-0.55, -1.3), walk: true, face: "senyum", gest: "turun", dir: [0, 0, 1], wind: 0.3 },
  { f0: 2970, f1: 3180, scene: "pagi", a: at(-0.55, -1.3), face: "senyum", gest: "turun", dir: [0, 0, 1], wind: 0.5 },
];

const ayah: Seg[] = [
  // malam: duduk bersila, bahu menegang, mengeluh
  { f0: 0, f1: 30, scene: "malam", a: M_AYAH, act: "bersila", face: "kesal", gest: "turun", lean: 4, to: L_AYAH_AIM },
  { f0: 30, f1: 90, scene: "malam", a: M_AYAH, act: "bersila", face: "jengkel", gest: "tunjuk", talk: true, lean: 8, to: L_AYAH_AIM },
  { f0: 90, f1: 150, scene: "malam", a: M_AYAH, act: "bersila", face: "kesal", gest: "jelaskan", talk: true, lean: 10, to: L_AYAH_AIM },
  { f0: 150, f1: 230, scene: "malam", a: M_AYAH, act: "bersila", face: "jengkel", gest: "paha", talk: true, lean: 6, to: L_AYAH_AIM },
  { f0: 230, f1: 300, scene: "malam", a: M_AYAH, act: "bersila", face: "menahan", gest: "turun", lean: 4, to: L_AYAH_AIM },
  // siang
  { f0: 300, f1: 420, scene: "siang", a: at(AX_, 12.6), b: at(AX_, 8.9), walk: true, face: "tenang", dir: [0, 0, -1] },
  { f0: 420, f1: 510, scene: "siang", a: at(AX_, 8.9), b: at(AX_, 6.3), walk: true, face: "tenang", dir: [0, 0, -1] },
  { f0: 510, f1: 630, scene: "siang", a: at(AX_, 6.3), b: at(AX_, 1.6), walk: true, face: "heran", dir: [0, 0, -1] },
  { f0: 630, f1: 690, scene: "siang", a: at(AX_, 1.6), b: at(AX_, 1.3), walk: true, face: "tertegun", to: at(SX, 0.5) },
  { f0: 690, f1: 750, scene: "siang", a: at(AX_, 1.3), face: "heran", to: at(SX, 0.2), look: -0.4 },
  { f0: 750, f1: 810, scene: "siang", a: at(AX_, 1.3), face: "heran", bow: [0.1, 0.4], dir: [-0.2, 0, 1], look: -0.3 },
  { f0: 810, f1: 900, scene: "siang", a: at(AX_, 1.3), b: at(AX_, -0.7), walk: true, face: "jengkel", dir: [0, 0, -1] },
  { f0: 900, f1: 1050, scene: "siang", a: at(AX_, -0.7), face: "heran", gest: "turun", to: at(SX, -1.4) },
  { f0: 1050, f1: 1090, scene: "siang", a: at(AX_, -0.7), face: "jengkel", gest: "kibas", talk: true, to: at(-0.4, -0.6) },
  { f0: 1090, f1: 1140, scene: "siang", a: at(AX_, -0.7), b: at(0.9, -3.2), walk: true, face: "jengkel", gest: "kibas", talk: true, dir: [0.1, 0, -1] },
  { f0: 1140, f1: 1170, scene: "siang", a: at(0.9, -3.2), b: at(1.15, -5.6), walk: true, face: "jengkel", dir: [0.1, 0, -1] },
  { f0: 1170, f1: 1320, scene: "siang", a: at(1.15, -5.6), face: "heran", gest: "turun", to: at(-0.1, -1.4) },
  { f0: 1320, f1: 1470, scene: "siang", a: at(1.15, -5.6), face: "tertegun", gest: "turun", to: at(0.4, -1.4) },
  { f0: 1470, f1: 1560, scene: "siang", a: at(1.15, -5.6), face: "pasrah", gest: "kening", lean: 5, to: at(-0.8, -2.6) },
  // malam lagi: duduk mendengar putrinya
  { f0: 1560, f1: 1710, scene: "malam", a: M_AYAH, act: "bersila", face: "heran", gest: "turun", lean: 5, to: L_AYAH_AIM },
  { f0: 1710, f1: 1830, scene: "malam", a: M_AYAH, act: "bersila", face: "tertegun", gest: "turun", lean: 3, to: L_AYAH_AIM },
  // flashback 1
  { f0: 1830, f1: 1980, scene: "siang", a: at(AX_, 9.9), b: at(AX_, 5.4), walk: true, face: "senyum", gest: "buka", talk: true, dir: [-0.2, 0, -1], look: -0.5 },
  // pagi: menyampaikan jawaban
  { f0: 2340, f1: 2460, scene: "pagi", a: at(-1.4, -2.1), face: "tenang", gest: "jelaskan", talk: true, to: at(-1.1, -0.95) },
  { f0: 2460, f1: 2640, scene: "pagi", a: at(-1.4, -2.1), face: "heran", gest: "turun", to: at(-1.1, -0.95) },
  { f0: 2640, f1: 2730, scene: "pagi", a: at(-1.4, -2.1), face: "teduh", gest: "turun", to: DOOR_N },
  { f0: 2730, f1: 2850, scene: "pagi", a: at(-1.4, -2.1), face: "teduh", gest: "turun", to: at(-1.22, -1.3) },
  { f0: 2850, f1: 2970, scene: "pagi", a: at(-1.4, -2.1), b: at(-2.3, -2.7), walk: true, face: "teduh", dir: [-0.5, 0, -0.9], wind: 0.3 },
  { f0: 2970, f1: 3180, scene: "pagi", a: at(-2.3, -2.7), face: "teduh", gest: "turun", to: at(0, 1.5), wind: 0.5 },
];

const tobaqoh: Seg[] = [
  { f0: 0, f1: 300, scene: "malam", a: M_TOB, act: "bersimpuh", face: "tenang", gest: "tautan", to: L_TOB_AIM },
  { f0: 1560, f1: 1710, scene: "malam", a: M_TOB, act: "bersimpuh", face: "tenang", gest: "tautan", to: [-0.1, 0, 1.55] },
  { f0: 1710, f1: 1770, scene: "malam", a: M_TOB, act: "bersimpuh", face: "senyumTipis", gest: "tautan", to: [-0.1, 0, 1.55] },
  { f0: 1770, f1: 1830, scene: "malam", a: M_TOB, act: "bersimpuh", face: "teduh", gest: "tenang", talk: true, lean: 4, to: L_TOB_AIM },
  // pagi: berdiri di ambang pintu lalu mendekat
  { f0: 2730, f1: 2800, scene: "pagi", a: at(-2.4, PG.house.z - 0.35), act: "berdiri", face: "teduh", gest: "tautan", dir: [0, 0, 1] },
  { f0: 2800, f1: 2910, scene: "pagi", a: at(-2.4, PG.house.z - 0.35), b: at(0.55, -1.3), walk: true, face: "teduh", gest: "tautan", dir: [0.55, 0, 0.8], wind: 0.2 },
  { f0: 2910, f1: 3180, scene: "pagi", a: at(0.55, -1.3), face: "senyumTipis", gest: "tautan", dir: [0, 0, 1], wind: 0.5 },
];

// rombongan pembawa keranda berjalan menyusuri jalan (arah +z lalu menjauh)
const BS = 0.045; // m per frame
const zAt = (z0: number, f0: number, f: number): number => z0 + BS * (f - f0);
function bearerSegs(slot: 0 | 1 | 2 | 3): Seg[] {
  const along = slot < 2 ? 1.35 : -1.35; // depan (+z) atau belakang
  const lateral = slot % 2 === 0 ? 0.3 : -0.3;
  const mk = (f0: number, f1: number, z0: number, zf0: number, dirz: number): Seg => ({
    f0, f1, scene: "siang",
    a: at(-0.1 + lateral, z0 + along * dirz + BS * dirz * (f0 - zf0)),
    b: at(-0.1 + lateral, z0 + along * dirz + BS * dirz * (f1 - zf0)),
    walk: true, face: "menahan", prop: "keranda", dir: [0, 0, dirz],
  });
  return [mk(1110, 1560, -9.2, 1110, 1), mk(2160, 2340, -22, 2160, -1)];
}

const anak: Seg[] = [
  { f0: 2160, f1: 2340, scene: "siang", a: at(2.4, -3.4), b: at(-1.5, -3.4), walk: true, face: "senyum", dir: [-1, 0, 0], wind: 0.3 },
];

const H = { syan: 1.7, ayah: 1.65, tobaqoh: 1.51, pembawa: 1.66, anak: 1.05 };
const S_ = { syan: 0.86, ayah: 0.84, tobaqoh: 0.76, pembawa: 0.85, anak: 0.6 };

export const TRACKS: Track[] = [
  { id: "ayah", who: "ayah", height: H.ayah, sit: S_.ayah, segs: ayah },
  { id: "tobaqoh", who: "tobaqoh", height: H.tobaqoh, sit: S_.tobaqoh, segs: tobaqoh },
  { id: "syan", who: "syan", height: H.syan, sit: S_.syan, segs: syan },
  ...([0, 1, 2, 3] as const).map((i) => ({ id: `b${i}` as ActorId, who: "pembawa" as Who, variant: i, height: H.pembawa, sit: S_.pembawa, segs: bearerSegs(i) })),
  { id: "anak", who: "anak", height: H.anak, sit: S_.anak, segs: anak },
];

// jarak tempuh kumulatif per seg untuk fase langkah
const cum = new Map<Seg, number>();
for (const t of TRACKS) {
  let d = 0;
  for (const s of t.segs) {
    cum.set(s, d);
    if (s.walk && s.b) d += len(sub(s.b, s.a));
  }
}

const h1 = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const idNum = (id: string): number => id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);

const FACING_DEFAULT: V3 = [0, 0, 1];

function segFacing(t: Track, si: number, f: number, pos: V3, moveDir: V3 | null): V3 {
  const s = t.segs[si];
  if (s.walk && moveDir) return moveDir;
  if (s.to) {
    const d = sub(s.to, pos);
    d[1] = 0;
    return len(d) > 1e-4 ? norm(d) : FACING_DEFAULT;
  }
  if (s.dir) return norm([s.dir[0], 0, s.dir[2]]);
  // lanjutkan arah seg sebelumnya
  if (si > 0) {
    const p = t.segs[si - 1];
    const pp = p.b ?? p.a;
    return segFacing(t, si - 1, f, pp, p.walk && p.b ? norm(sub(p.b, p.a)) : null);
  }
  return FACING_DEFAULT;
}

export function actorsAt(f: number): ActorState[] {
  const out: ActorState[] = [];
  for (const t of TRACKS) {
    const si = t.segs.findIndex((s) => f >= s.f0 && f < s.f1);
    if (si < 0) continue;
    const s = t.segs[si];
    const k = (f - s.f0) / Math.max(1, s.f1 - s.f0);
    const b = s.b ?? s.a;
    const pos: V3 = [lerp(s.a[0], b[0], k), lerp(s.a[1], b[1], k), lerp(s.a[2], b[2], k)];
    const mv = s.b ? sub(s.b, s.a) : null;
    const moving = !!(s.walk && mv && len(mv) > 1e-4);
    const dirv = moving && mv ? norm([mv[0], 0, mv[2]]) : null;
    const facing = segFacing(t, si, f, pos, dirv);
    const speed = moving && mv ? len(mv) / (s.f1 - s.f0) : 0;
    const stride = t.who === "anak" ? 0.8 : t.who === "ayah" ? 1.15 : 1.3;
    const walked = (cum.get(s) ?? 0) + (moving && mv ? len(mv) * k : 0);
    const phase = moving ? (walked / stride) % 1 : 0;
    const bw = s.bow === undefined ? 0 : typeof s.bow === "number" ? s.bow : lerp(s.bow[0], s.bow[1], k);
    const n = idNum(t.id);
    const tk = s.talk ? [0, 0.5, 1, 0.5, 1, 0][Math.floor(h1(Math.floor(f / 3) + n) * 6) % 6] : 0;
    const seated = s.act === "bersila" || s.act === "bersimpuh";
    out.push({
      id: t.id,
      who: t.who,
      variant: t.variant ?? 0,
      scene: s.scene,
      pos,
      facing,
      action: moving ? "jalan" : s.act ?? "berdiri",
      gesture: s.gest,
      prop: s.prop,
      face: s.face ?? "netral",
      talk: tk,
      phase,
      lean: s.lean ?? 0,
      bow: bw,
      look: s.look ?? 0,
      blink: (f + n * 7) % 118 < 4,
      wind: s.wind ?? 0,
      dirt: s.dirt ?? 0,
      rim: s.rim,
      height: seated ? t.sit + 0.12 : t.height,
      faceY: seated ? t.sit - 0.1 : t.height - 0.2,
      moving,
      speed,
    });
  }
  // keranda mengikuti rata-rata keempat pembawa
  const bs = out.filter((a) => a.who === "pembawa");
  if (bs.length === 4) {
    const c: V3 = [0, 0, 0];
    bs.forEach((b) => { c[0] += b.pos[0] / 4; c[2] += b.pos[2] / 4; });
    out.push({
      id: "keranda", who: "pembawa", variant: 0, scene: "siang", pos: c, facing: bs[0].facing, action: "berdiri", face: "netral", talk: 0, phase: 0,
      lean: 0, bow: 0, look: 0, blink: false, wind: 0, dirt: 0, height: 1.4, faceY: 1.3, moving: true, speed: bs[0].speed,
    });
  }
  return out;
}

export const SCENE_OF_UNUSED = SI;
void Y0;
