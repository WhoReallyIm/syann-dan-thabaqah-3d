// Halaman depan rumah (pagi): rumah bata lumpur dengan ambang pintu kayu berukir, jendela berterali, dinding halaman berlengkung gerbang, kurma, buyung.
import { V3, rng, fbm, smooth, norm } from "./math";
import { Mesh, Layer } from "./mesh";
import { PG, heightPagi } from "./layout";
import { World, hex, scale3, mix, layer, blade, rock, terrain, wallPlane, Emitter } from "./buildUtil";

const MUD = hex("#c79a6a");
const MUD_DARK = hex("#a07650");
const WOOD = hex("#5a3622");
const WOOD_LIGHT = hex("#7a4c2e");
const STONE = hex("#a8998a");
export const PAGI_EDGE = "#c4a070";

const mud = (base: V3, seed: number) => (p: V3): V3 => {
  const k = 0.86 + 0.3 * fbm(p[0] * 2.4 + seed, p[1] * 2.4, p[2] * 2.4 - seed, 4);
  const stain = 0.92 + 0.08 * Math.sin(p[0] * 5 + fbm(p[1], p[0], seed, 2) * 7);
  let c = scale3(base, k * stain);
  if (p[1] < 0.5) c = mix(c, MUD_DARK, 0.4 * smooth(0.5, 0.05, p[1]));
  return c;
};

function lathe(m: Mesh, c: V3, prof: [number, number][], col: V3, seg = 20): void {
  m.lathe(c, prof, seg, (p) => scale3(col, 0.88 + 0.24 * fbm(p[0] * 9, p[1] * 9, p[2] * 9, 2)));
}

const JAR: [number, number][] = [[0.0, 0], [0.16, 0.01], [0.3, 0.12], [0.36, 0.34], [0.3, 0.62], [0.2, 0.8], [0.15, 0.88], [0.19, 0.93], [0.14, 0.95]];

function palm(m: Mesh, at: V3, h: number, seed: number): void {
  const R = rng(seed);
  const trunk = (p: V3): V3 => scale3(hex("#6a4e36"), 0.75 + 0.5 * ((Math.floor(p[1] / 0.22) & 1) * 0.6 + 0.2 * fbm(p[0] * 9, p[1] * 3, p[2] * 9, 2)));
  const top: V3 = [at[0] + 0.3, at[1] + h, at[2] - 0.1];
  m.tube(at, top, 0.22, 0.13, 9, trunk, { rings: 8 });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + R() * 0.3;
    const d: V3 = [Math.cos(a), 0, Math.sin(a)];
    blade(m, top, d, 2.8 + R() * 0.7, 0.55, 1.4, 5, hex("#3c5a2a"), hex("#86a64a"), 0, 1);
  }
  for (let i = 0; i < 5; i++) m.ellip([top[0] + (R() - 0.5) * 0.3, top[1] - 0.2, top[2] + (R() - 0.5) * 0.3], [0.09, 0.14, 0.09], 8, 5, hex("#b8742a"));
}

/** Lengkung separuh elips pada dinding sepanjang z (x tetap), sama seperti sekat rumah malam tetapi dipakai sebagai gerbang halaman. */
function gateWall(m: Mesh, x: number, thick: number, z0: number, z1: number, h: number, gz: number, gw: number, spring: number, rise: number, col: (p: V3) => V3): void {
  const g0 = gz - gw / 2, g1 = gz + gw / 2;
  const archZ = (z: number): number => spring + rise * Math.sqrt(Math.max(0, 1 - ((z - gz) / (gw / 2)) ** 2));
  for (const [xf, nx] of [[x + thick / 2, 1], [x - thick / 2, -1]] as [number, number][]) {
    const toward: V3 = [xf + nx * 4, 1, gz];
    wallPlane(m, [xf, 0, z0], [0, 0, g0 - z0], [0, h, 0], [], col, 0.12, undefined, toward);
    wallPlane(m, [xf, 0, g1], [0, 0, z1 - g1], [0, h, 0], [], col, 0.12, undefined, toward);
    const NC = Math.ceil(gw / 0.08), NR = 6;
    const ids: number[][] = [];
    const n: V3 = [nx, 0, 0];
    for (let i = 0; i <= NC; i++) {
      const z = g0 + (gw * i) / NC;
      const yb = archZ(z);
      const row: number[] = [];
      for (let j = 0; j <= NR; j++) {
        const p: V3 = [xf, yb + ((h - yb) * j) / NR, z];
        row.push(m.vert(p, n, col(p)));
      }
      ids.push(row);
    }
    for (let i = 0; i < NC; i++) for (let j = 0; j < NR; j++) m.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
  }
  // tebal lubang
  m.grid([x - thick / 2, 0, g0], [thick, 0, 0], [0, spring, 0], 4, 12, col, { toward: [x, 1, gz] });
  m.grid([x - thick / 2, 0, g1], [thick, 0, 0], [0, spring, 0], 4, 12, col, { toward: [x, 1, gz] });
  const NC = Math.ceil(gw / 0.08);
  const ids: number[][] = [];
  for (let i = 0; i <= NC; i++) {
    const z = g0 + (gw * i) / NC;
    const z2 = Math.min(g1, z + 1e-3), z1b = Math.max(g0, z - 1e-3);
    const slope = (archZ(z2) - archZ(z1b)) / (z2 - z1b || 1);
    const n = norm([0, -1, slope]);
    ids.push([x - thick / 2, x + thick / 2].map((xx) => m.vert([xx, archZ(z), z], n, col([xx, archZ(z) + 0.01, z]))));
  }
  for (let i = 0; i < NC; i++) m.quad(ids[i][0], ids[i + 1][0], ids[i + 1][1], ids[i][1]);
}

export function buildPagi(): World {
  const emitters: Emitter[] = [];
  const R = rng(909);
  const solid = new Mesh();
  const props = new Mesh();
  const glow = new Mesh();
  const b = PG.house;
  const front = b.z;
  const toward: V3 = [0, 1.2, 8];

  // ───────── tanah + perbukitan ─────────
  const gMesh = new Mesh();
  terrain(gMesh, -14, -8, 14, 16, 2, heightPagi, () => [1, 1, 1]);
  const strata = [hex("#cfa56a"), hex("#dcb678"), hex("#b98a5c"), hex("#a38060")];
  const hMesh = new Mesh();
  terrain(
    hMesh, -150, -150, 150, 150, 2, heightPagi,
    (x, y, z, n) => {
      const t = y / 2.2 + 0.5 * fbm(x * 0.05, 0, z * 0.05, 2);
      const band = ((Math.floor(t) % 4) + 4) % 4;
      let c = scale3(mix(strata[band], strata[(band + 1) % 4], smooth(0.8, 1, t - Math.floor(t)) * 0.5), 0.88 + 0.22 * fbm(x * 0.15, y * 0.3, z * 0.15, 3));
      if (n[1] < 0.8) c = mix(c, hex("#6f5240"), smooth(0.8, 0.35, n[1]) * 0.8);
      return mix(hex(PAGI_EDGE), c, smooth(0.2, 4, y));
    },
    (xa, za, xb, zb) => xa >= -14 && xb <= 14 && za >= -8 && zb <= 16,
  );

  // ───────── rumah bata lumpur ─────────
  const wallH = 3.0;
  const W = b.x1 - b.x0;
  const dx0 = PG.door.x - PG.door.w / 2, dx1 = PG.door.x + PG.door.w / 2;
  const wx0 = PG.win.x - PG.win.w / 2, wx1 = PG.win.x + PG.win.w / 2;
  wallPlane(solid, [b.x0, 0, front], [W, 0, 0], [0, wallH, 0], [
    [(dx0 - b.x0) / W, (dx1 - b.x0) / W, 0, PG.door.h / wallH],
    [(wx0 - b.x0) / W, (wx1 - b.x0) / W, (PG.win.y - PG.win.h / 2) / wallH, (PG.win.y + PG.win.h / 2) / wallH],
  ], mud(MUD, 1), 0.09, undefined, toward);
  // rongga pintu: tebal dinding 0,45, lorong hangat
  const dd = 0.45;
  solid.grid([dx0, 0, front], [0, 0, -dd], [0, PG.door.h, 0], 6, 20, mud(MUD_DARK, 2), { toward: [PG.door.x, 1, front - 0.2] });
  solid.grid([dx1, 0, front], [0, 0, -dd], [0, PG.door.h, 0], 6, 20, mud(MUD_DARK, 3), { toward: [PG.door.x, 1, front - 0.2] });
  solid.grid([dx0, PG.door.h, front], [dx1 - dx0, 0, 0], [0, 0, -dd], 8, 6, mud(MUD_DARK, 4), { toward: [PG.door.x, 0.5, front - 0.2] });
  solid.grid([dx0, 0, front], [dx1 - dx0, 0, 0], [0, 0, -dd], 8, 6, mud(MUD_DARK, 5), { toward: [PG.door.x, 1, front - 0.2] });
  // ruang dalam berpendar hangat
  const zi = front - dd - 1.1;
  glow.grid([dx0 - dd * 0.2, 0, zi], [dx1 - dx0 + dd * 0.4, 0, 0], [0, PG.door.h + 0.2, 0], 2, 10, (p) => mix([2.1, 1.4, 0.66], [1.1, 0.62, 0.3], Math.min(1, p[1] / 2.2)), { toward: [0, 1, 4] });
  solid.grid([dx0 - 0.1, 0, front - dd], [0, 0, -1.1], [0, PG.door.h, 0], 4, 10, (p) => mix([1.5, 0.9, 0.45], [0.8, 0.45, 0.25], p[1] / 2.2), { toward: [PG.door.x, 1, front - 0.5] });
  solid.grid([dx1 + 0.1, 0, front - dd], [0, 0, -1.1], [0, PG.door.h, 0], 4, 10, (p) => mix([1.5, 0.9, 0.45], [0.8, 0.45, 0.25], p[1] / 2.2), { toward: [PG.door.x, 1, front - 0.5] });
  solid.grid([dx0 - 0.1, 0, front - dd], [dx1 - dx0 + 0.2, 0, 0], [0, 0, -1.1], 6, 6, () => [1.4, 0.82, 0.4], { toward: [PG.door.x, 1, front - 0.6] });
  // jendela berterali
  const wd = 0.3;
  solid.grid([wx0, PG.win.y - PG.win.h / 2, front], [0, 0, -wd], [0, PG.win.h, 0], 4, 8, mud(MUD_DARK, 6), { toward: [PG.win.x, PG.win.y, front - 0.1] });
  solid.grid([wx1, PG.win.y - PG.win.h / 2, front], [0, 0, -wd], [0, PG.win.h, 0], 4, 8, mud(MUD_DARK, 7), { toward: [PG.win.x, PG.win.y, front - 0.1] });
  solid.grid([wx0, PG.win.y + PG.win.h / 2, front], [wx1 - wx0, 0, 0], [0, 0, -wd], 5, 4, mud(MUD_DARK, 8), { toward: [PG.win.x, PG.win.y - 0.1, front - 0.1] });
  solid.grid([wx0, PG.win.y - PG.win.h / 2, front], [wx1 - wx0, 0, 0], [0, 0, -wd], 5, 4, mud(MUD_DARK, 9), { toward: [PG.win.x, PG.win.y + 0.1, front - 0.1] });
  glow.grid([wx0, PG.win.y - PG.win.h / 2, front - wd - 0.02], [wx1 - wx0, 0, 0], [0, PG.win.h, 0], 2, 2, () => [0.7, 0.46, 0.3], { toward: [0, 1, 5] });
  for (let i = 0; i < 5; i++) {
    const x = wx0 + ((i + 0.5) / 5) * (wx1 - wx0);
    props.box([x - 0.012, PG.win.y - PG.win.h / 2, front - 0.04], [x + 0.012, PG.win.y + PG.win.h / 2, front + 0.0], WOOD, { res: 0.12 });
  }
  for (let j = 0; j < 3; j++) {
    const y = PG.win.y - PG.win.h / 2 + ((j + 0.5) / 3) * PG.win.h;
    props.box([wx0, y - 0.012, front - 0.04], [wx1, y + 0.012, front + 0.0], WOOD, { res: 0.12 });
  }
  // kusen pintu kayu berukir sederhana
  const carve = (p: V3): V3 => scale3(WOOD_LIGHT, 0.8 + 0.4 * (Math.sin(p[1] * 30) * 0.5 + 0.5) * 0.5 + 0.2 * fbm(p[0] * 15, p[1] * 5, p[2] * 15, 2));
  props.box([dx0 - 0.1, 0, front], [dx0, PG.door.h + 0.02, front + 0.12], carve, { res: 0.07 });
  props.box([dx1, 0, front], [dx1 + 0.1, PG.door.h + 0.02, front + 0.12], carve, { res: 0.07 });
  props.box([dx0 - 0.14, PG.door.h, front], [dx1 + 0.14, PG.door.h + 0.2, front + 0.14], carve, { res: 0.06 });
  for (let i = 0; i < 9; i++) {
    const x = dx0 - 0.06 + ((i + 0.5) / 9) * (dx1 - dx0 + 0.12);
    props.box([x - 0.03, PG.door.h + 0.06, front + 0.14], [x + 0.03, PG.door.h + 0.14, front + 0.17], i & 1 ? hex("#2e1a10") : hex("#b8863a"), { res: 0.06 });
  }
  // daun pintu terbuka ke dalam
  props.box([dx0 + 0.01, 0.03, front - 0.5], [dx0 + 0.07, PG.door.h - 0.03, front - 0.5 - 0.82], (p) => scale3(WOOD_LIGHT, 0.8 + 0.35 * Math.abs(Math.sin(p[2] * 28))), { res: 0.08 });
  // ambang batu
  props.box([dx0 - 0.25, 0, front], [dx1 + 0.25, 0.1, front + 0.5], (p) => scale3(STONE, 0.85 + 0.3 * fbm(p[0] * 8, p[1] * 8, p[2] * 8, 2)), { res: 0.1 });
  props.box([dx0 - 0.12, 0.1, front], [dx1 + 0.12, 0.2, front + 0.22], (p) => scale3(STONE, 0.9 + 0.2 * fbm(p[0] * 8, p[1] * 8, p[2] * 8, 2)), { res: 0.1 });
  // plinth batu, pita, parapet, balok atap menonjol
  props.box([b.x0, 0, front], [b.x1, 0.32, front + 0.08], (p) => scale3(STONE, 0.8 + 0.35 * fbm(p[0] * 5, p[1] * 5, p[2] * 5, 2)), { res: 0.14, faces: ["+x", "-x", "+y", "+z"] });
  props.box([b.x0 - 0.05, wallH - 0.02, front - 0.08], [b.x1 + 0.05, wallH + 0.34, front + 0.16], mud(MUD, 12), { res: 0.12 });
  props.box([b.x0 - 0.05, wallH + 0.34, front - 0.08], [b.x1 + 0.05, wallH + 0.4, front + 0.2], mud(MUD_DARK, 13), { res: 0.12 });
  for (const x of [-5.0, -2.9, -0.8, 1.4, 3.1]) props.tube([x, wallH - 0.2, front + 0.02], [x, wallH - 0.2, front + 0.48], 0.075, 0.07, 10, (p) => scale3(WOOD, 0.9 + 0.2 * fbm(p[0] * 10, p[1] * 10, p[2] * 10, 2)), { cap: true });
  // sisi samping + atap rumah
  wallPlane(solid, [b.x0, 0, front], [0, 0, -b.depth], [0, wallH, 0], [], mud(MUD, 14), 0.14, undefined, [-8, 1.2, front - 1]);
  wallPlane(solid, [b.x1, 0, front], [0, 0, -b.depth], [0, wallH, 0], [], mud(MUD, 15), 0.14, undefined, [8, 1.2, front - 1]);
  solid.grid([b.x0, wallH, front], [W, 0, 0], [0, 0, -b.depth], 16, 8, mud(MUD, 16), { toward: [0, 10, front - 1] });

  // ───────── dinding halaman kiri berlengkung gerbang + dinding kanan rendah ─────────
  const WL = PG.wallL;
  gateWall(solid, WL.x, 0.45, WL.z0, WL.z1, WL.h, WL.gateZ, WL.gateW, 1.45, WL.gateH - 1.45, mud(MUD, 17));
  // tutup atas dinding kiri
  props.box([WL.x - 0.3, WL.h, WL.z0], [WL.x + 0.3, WL.h + 0.12, WL.gateZ - WL.gateW / 2 - 0.0], mud(MUD_DARK, 18), { res: 0.15 });
  props.box([WL.x - 0.3, WL.h, WL.gateZ + WL.gateW / 2], [WL.x + 0.3, WL.h + 0.12, WL.z1], mud(MUD_DARK, 19), { res: 0.15 });
  const WR = PG.wallR;
  props.box([WR.x - 0.22, 0, WR.z0], [WR.x + 0.22, WR.h, WR.z1], mud(MUD, 20), { res: 0.15 });
  props.box([WR.x - 0.3, WR.h, WR.z0], [WR.x + 0.3, WR.h + 0.1, WR.z1], mud(MUD_DARK, 21), { res: 0.15 });
  // pintu gerbang kayu terbuka ke luar
  props.box([WL.x - 0.12, 0.02, WL.gateZ - WL.gateW / 2 - 0.9], [WL.x - 0.06, 1.7, WL.gateZ - WL.gateW / 2], (p) => scale3(WOOD_LIGHT, 0.8 + 0.35 * Math.abs(Math.sin(p[2] * 24))), { res: 0.1 });

  // ───────── buyung, bangku lumpur, keranjang ─────────
  lathe(props, [PG.jar[0], 0, PG.jar[2]], JAR, hex("#9a5a3a"), 22);
  lathe(props, [PG.jar2[0], 0, PG.jar2[2]], JAR.map(([r, y]) => [r * 0.8, y * 0.8] as [number, number]), hex("#8a5238"), 22);
  props.box([-0.2, 0, front + 0.05], [2.2, 0.42, front + 0.55], mud(MUD, 22), { res: 0.12 });
  props.box([-0.1, 0.42, front + 0.1], [2.1, 0.5, front + 0.5], hex("#7a2f2a"), { res: 0.1 });
  lathe(props, [2.7, 0, front + 0.6], [[0.0, 0], [0.2, 0], [0.27, 0.14], [0.25, 0.3], [0.0, 0.32]], hex("#a88650"), 16);
  // pohon kurma bertinta
  palm(props, PG.palm, 6.6, 33);
  palm(props, [-12.5, 0, 5.0], 7.2, 34);

  // ───────── kerikil + semak kering ─────────
  const pebbles = new Mesh();
  const rc = [hex("#a8927a"), hex("#957f6a"), hex("#b8a287")];
  for (let i = 0; i < 120; i++) {
    const x = -9 + R() * 18, z = -3.8 + R() * 14;
    const s = 0.02 + R() * 0.05;
    rock(pebbles, [x, s * 0.2, z], [s * 1.3, s * 0.7, s], 1700 + i, rc[i % 3]);
  }
  for (let i = 0; i < 12; i++) {
    const x = -9.5 + R() * 18, z = -3.5 + R() * 12;
    if (Math.abs(x + 0.5) < 5 && z < 6) continue; // area adegan tetap bersih
    rock(props, [x, 0.08, z], [0.2 + R() * 0.2, 0.14, 0.2 + R() * 0.2], 1900 + i, rc[i % 3]);
  }
  const shrubM = new Mesh();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + R() * 0.3;
    blade(shrubM, [Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03], [Math.cos(a), 0, Math.sin(a)], 0.3 + R() * 0.2, 0.035, 1.0, 3, hex("#5a5a30"), hex("#a59a58"), 0, 1);
  }
  const shrubInst: number[] = [];
  for (let i = 0; i < 70; i++) {
    const side = R() < 0.5 ? -1 : 1;
    const x = side < 0 ? -10 + R() * 1.6 : 7.6 + R() * 6;
    const z = -4 + R() * 20;
    shrubInst.push(x, heightPagi(x, z), z, 0.7 + R() * 1.0, R() * 6.28, R() * 30, R());
  }

  const layers: Layer[] = [
    layer("pagi-hills", hMesh),
    layer("pagi-solid", solid),
    layer("pagi-shrub", shrubM, { inst: shrubInst, leaf: true, noCull: true }),
    layer("pagi-pebbles", pebbles),
    layer("pagi-props", props, { ink: 1 }),
    layer("pagi-glow", glow),
  ];
  emitters.push({ kind: "glow", pos: [PG.door.x, 1.1, front + 0.2], size: 2.8, color: [1.0, 0.6, 0.25, 0.1] });
  for (let i = 0; i < 40; i++) emitters.push({ kind: "mote", pos: [-8 + R() * 14, 0.3 + R() * 3, -3 + R() * 12], size: 0.015 + R() * 0.02, color: [1.6, 1.3, 0.8, 0.35 + R() * 0.3] });
  return {
    scene: "pagi",
    layers,
    ground: { layer: layer("pagi-ground", gMesh, { ground: true }), bounds: [PG.bounds.x0, PG.bounds.z0, PG.bounds.sx, PG.bounds.sz], hole: [9999, 9999, 0] },
    emitters,
  };
}
