// Rumah malam: DUA ruang dipisah dinding sekat lumpur berlengkung + tirai tenun setengah terbuka.
// Semua cahaya lentera (kolam 2 tingkat, bayangan ungu-biru, sapuan lewat celah tirai) dibakar ke warna titik.
import { V3, smooth, fbm, rng, norm } from "./math";
import { Mesh, Bake } from "./mesh";
import { MAL, MAT_TOP, PILLOW_BASE, Z_PART, PART_T, malamLight } from "./layout";
import { World, hex, scale3, mix, noisy, layer, wallPlane, clothGrid, Emitter } from "./buildUtil";

export const Z_BACK = Z_PART - PART_T; // sisi belakang sekat (-1.15)
const H = 2.3;
const AX = 0.7; // setengah lebar lengkung
const SPR = MAL.archSpring; // 1.45
const RISE = MAL.archTop - MAL.archSpring; // 0.52
const Z_END = MAL.doorZ; // dinding belakang ruang luar (-4.3)
const Z_FRONT = MAL.inner.z1; // sisi terbuka ruang dalam

/** y bawah dari lengkung (separuh elips) pada x. */
export const archY = (x: number): number => SPR + RISE * Math.sqrt(Math.max(0, 1 - (x / AX) ** 2));

// cahaya bulan dari ambang pintu: bercak biru dingin di lantai ruang luar
function moonPatch(p: V3): V3 {
  if (p[2] > Z_PART - 0.2 || p[1] > 0.12) return [0, 0, 0];
  const dx = Math.max(0, Math.abs(p[0] - MAL.door.x) - MAL.door.w * 0.5);
  const dz = p[2] - Z_END;
  if (dz < 0 || dz > 1.3) return [0, 0, 0];
  const k = smooth(0.45, 0.0, dx) * smooth(1.3, 0.2, dz);
  return [0.1 * k, 0.17 * k, 0.4 * k];
}

export const bakeMalam: Bake = (p, n) => {
  const c = malamLight(p, n);
  const m = moonPatch(p);
  return [c[0] + m[0], c[1] + m[1], c[2] + m[2]];
};

const CLAY = hex("#b08462");
const CLAY_DARK = hex("#8a6347");
const WOOD = hex("#4a2e20");
const WOOD_LIGHT = hex("#6a4530");
const STRAW = hex("#a8864f");
const STONE = hex("#8d7f72");
const BRASS = hex("#b98a3a");

const jitter = (col: V3, f = 9) => (p: V3): V3 => {
  const k = 0.9 + 0.2 * fbm(p[0] * f, p[1] * f, p[2] * f, 2);
  return [col[0] * k, col[1] * k, col[2] * k];
};

export function buildMalam(): World {
  const emitters: Emitter[] = [];
  const solid = new Mesh();
  const props = new Mesh();
  const glow = new Mesh();
  const bk = bakeMalam;

  const inToward: V3 = [0, 1.1, 1.5];
  const outToward: V3 = [0, 1.1, -2.7];
  const iLen = Z_FRONT - Z_PART;
  const oLen = Z_BACK - Z_END;

  // ───────── lantai (tanah liat padat) ─────────
  const floorCol = (p: V3): V3 => {
    const k = 0.86 + 0.28 * fbm(p[0] * 4.2, 0, p[2] * 4.2, 3);
    const stain = 0.9 + 0.1 * fbm(p[0] * 1.3 + 7, 0, p[2] * 1.3, 2);
    return scale3(mix(CLAY_DARK, CLAY, 0.5), k * stain);
  };
  solid.grid([-1.5, 0, Z_FRONT], [3, 0, 0], [0, 0, -iLen], 3 / 0.07, iLen / 0.07, floorCol, { bake: bk, toward: [0, 1, 0] });
  solid.grid([-1.5, 0, Z_BACK], [3, 0, 0], [0, 0, -oLen], 3 / 0.06, oLen / 0.06, floorCol, { bake: bk, toward: [0, 1, 0] });
  // ambang sekat (batu rendah)
  props.box([-AX, 0, Z_BACK], [AX, 0.05, Z_PART], noisy(STONE, 0.14, 6, 3), { res: 0.1, bake: bk, faces: ["+y", "+z", "-z"] });

  // ───────── tikar & bantal ─────────
  const weave = (base: V3, alt: V3, edge: V3, x0: number, x1: number, z0: number, z1: number) => (p: V3): V3 => {
    const t = (Math.floor(p[0] / 0.05) + Math.floor(p[2] / 0.05)) & 1;
    const d = Math.min(p[0] - x0, x1 - p[0], p[2] - z0, z1 - p[2]);
    if (d < 0.07) return edge;
    const band = Math.floor((p[2] - z0) / 0.32) & 1;
    return mix(base, alt, t * 0.5 + band * 0.18);
  };
  const MIx0 = -1.2, MIx1 = 1.2, MIz0 = -0.45, MIz1 = 1.3;
  props.box([MIx0, 0, MIz0], [MIx1, MAT_TOP, MIz1], weave(hex("#b99560"), hex("#9c7a48"), hex("#5a2a24"), MIx0, MIx1, MIz0, MIz1), { res: 0.05, bake: bk, faces: ["+y", "+x", "-x", "+z", "-z"] });
  const MOx0 = -0.8, MOx1 = 1.4, MOz0 = -3.75, MOz1 = -1.8;
  props.box([MOx0, 0, MOz0], [MOx1, MAT_TOP, MOz1], weave(hex("#7a4a3a"), hex("#a8763c"), hex("#2e3350"), MOx0, MOx1, MOz0, MOz1), { res: 0.05, bake: bk, faces: ["+y", "+x", "-x", "+z", "-z"] });

  const pillowCol = (a: V3, b: V3) => (p: V3): V3 => mix(a, b, (Math.floor(p[0] / 0.06) + Math.floor(p[2] / 0.06)) & 1 ? 0.8 : 0.1);
  const pillow = (x0: number, x1: number, z0: number, z1: number, a: V3, b: V3, th: number) =>
    props.box([x0, PILLOW_BASE, z0], [x1, PILLOW_BASE + th, z1], pillowCol(a, b), { res: 0.06, bake: bk, faces: ["+y", "+x", "-x", "+z", "-z"] });
  pillow(-1.18, -0.84, -0.05, 0.62, hex("#6e2f2a"), hex("#c19a5a"), 0.19); // sandaran ayah
  pillow(0.86, 1.2, 0.0, 0.58, hex("#355064"), hex("#c9a45e"), 0.17); // sandaran Tobaqoh
  pillow(-0.05, 0.65, -3.62, -3.3, hex("#7a3a2e"), hex("#d0a860"), 0.2); // sandaran Syan
  pillow(0.85, 1.25, -3.2, -2.7, hex("#2e4a55"), hex("#c4a05c"), 0.17);

  // ───────── dinding tanah liat ─────────
  const wallCol = (base: V3, seed: number) => (p: V3): V3 => {
    const k = 0.84 + 0.32 * fbm(p[0] * 2.6 + seed, p[1] * 2.6, p[2] * 2.6 - seed, 4);
    const trowel = 0.96 + 0.08 * Math.sin(p[1] * 13 + fbm(p[0] * 3, p[2] * 3, seed, 2) * 6);
    let c = scale3(base, k * trowel);
    if (p[1] < 0.55) c = mix(c, CLAY_DARK, 0.45 * smooth(0.55, 0.05, p[1]));
    if (p[1] > 1.1 && p[1] < 1.17) c = mix(c, hex("#8a4a34"), 0.55);
    return c;
  };

  // dinding kiri dalam, ceruk berisi kendi
  const nz0 = 1.0, nz1 = 1.5, ny0 = 1.0, ny1 = 1.55;
  wallPlane(solid, [-1.5, 0, Z_PART], [0, 0, iLen], [0, H, 0], [[(nz0 - Z_PART) / iLen, (nz1 - Z_PART) / iLen, ny0 / H, ny1 / H]], wallCol(CLAY, 1), 0.08, bk, inToward);
  const nd = 0.28;
  solid.grid([-1.5 - nd, ny0, nz0], [0, 0, nz1 - nz0], [0, ny1 - ny0, 0], 8, 8, wallCol(CLAY_DARK, 2), { bake: bk, toward: [0, 1.2, 1.2] });
  solid.grid([-1.5, ny0, nz0], [-nd, 0, 0], [0, 0, nz1 - nz0], 6, 8, wallCol(CLAY_DARK, 3), { bake: bk, toward: [-1.0, 3, 1.25] });
  solid.grid([-1.5, ny1, nz0], [-nd, 0, 0], [0, 0, nz1 - nz0], 6, 8, wallCol(CLAY_DARK, 4), { bake: bk, toward: [-1.0, 0, 1.25] });
  solid.grid([-1.5, ny0, nz0], [-nd, 0, 0], [0, ny1 - ny0, 0], 6, 8, wallCol(CLAY_DARK, 5), { bake: bk, toward: [-1.0, 1.2, 1.5] });
  solid.grid([-1.5, ny0, nz1], [-nd, 0, 0], [0, ny1 - ny0, 0], 6, 8, wallCol(CLAY_DARK, 6), { bake: bk, toward: [-1.0, 1.2, 1.0] });
  props.lathe([-1.62, ny0, 1.25], [[0.0, 0], [0.07, 0.01], [0.115, 0.08], [0.12, 0.15], [0.085, 0.24], [0.05, 0.28], [0.06, 0.31], [0.045, 0.31]], 18, jitter(hex("#9a5a3a")), { bake: bk });
  props.lathe([-1.55, ny0, 1.4], [[0.0, 0], [0.05, 0.01], [0.07, 0.06], [0.05, 0.12], [0.04, 0.15]], 16, jitter(hex("#7f4a36")), { bake: bk });

  // dinding kanan dalam, jendela kecil berterali menghadap malam biru
  const wz0 = 2.1, wz1 = 2.5, wy0 = 1.25, wy1 = 1.8;
  wallPlane(solid, [1.5, 0, Z_PART], [0, 0, iLen], [0, H, 0], [[(wz0 - Z_PART) / iLen, (wz1 - Z_PART) / iLen, wy0 / H, wy1 / H]], wallCol(CLAY, 7), 0.08, bk, inToward);
  const wd = 0.25;
  solid.grid([1.5, wy0, wz0], [wd, 0, 0], [0, 0, wz1 - wz0], 5, 5, wallCol(CLAY_DARK, 8), { bake: bk, toward: [1.2, 3, 2.3] });
  solid.grid([1.5, wy1, wz0], [wd, 0, 0], [0, 0, wz1 - wz0], 5, 5, wallCol(CLAY_DARK, 8), { bake: bk, toward: [1.2, 0, 2.3] });
  solid.grid([1.5, wy0, wz0], [wd, 0, 0], [0, wy1 - wy0, 0], 5, 5, wallCol(CLAY_DARK, 8), { bake: bk, toward: [1.2, 1.5, 3] });
  solid.grid([1.5, wy0, wz1], [wd, 0, 0], [0, wy1 - wy0, 0], 5, 5, wallCol(CLAY_DARK, 8), { bake: bk, toward: [1.2, 1.5, 1.5] });
  glow.grid([1.5 + wd, wy0, wz0], [0, 0, wz1 - wz0], [0, wy1 - wy0, 0], 2, 2, (p) => mix([0.12, 0.2, 0.55], [0.22, 0.32, 0.78], (p[1] - wy0) / (wy1 - wy0)), { toward: [0, 1.5, 2.3] });
  for (let i = 0; i < 4; i++) {
    const z = wz0 + ((i + 0.5) / 4) * (wz1 - wz0);
    props.box([1.5 - 0.005, wy0, z - 0.012], [1.5 + 0.1, wy1, z + 0.012], WOOD, { res: 0.1, bake: bk });
  }

  // ───────── sekat lumpur berlengkung ─────────
  const partCol = (p: V3): V3 => {
    const ya = archY(p[0]);
    const nearArch = Math.abs(p[0]) <= AX + 0.001 && p[1] - ya < 0.1 && p[1] >= ya - 0.001;
    const nearJamb = Math.abs(p[0]) >= AX - 0.001 && Math.abs(p[0]) < AX + 0.1 && p[1] < SPR + 0.001;
    if (nearArch || nearJamb) return scale3(WOOD_LIGHT, 0.85 + 0.3 * fbm(p[0] * 20, p[1] * 20, p[2], 2));
    return wallCol(CLAY, 9)(p);
  };
  const NCOL = Math.ceil((2 * AX) / 0.05);
  const NROW = Math.ceil((H - SPR) / 0.07);
  for (const [z, nz, toward] of [[Z_PART, 1, inToward], [Z_BACK, -1, outToward]] as [number, number, V3][]) {
    solid.grid([-1.5, 0, z], [1.5 - AX, 0, 0], [0, H, 0], Math.ceil((1.5 - AX) / 0.07), Math.ceil(H / 0.07), partCol, { bake: bk, toward });
    solid.grid([AX, 0, z], [1.5 - AX, 0, 0], [0, H, 0], Math.ceil((1.5 - AX) / 0.07), Math.ceil(H / 0.07), partCol, { bake: bk, toward });
    // blok atas lengkung: kolom dengan dasar mengikuti kurva
    const ids: number[][] = [];
    const n: V3 = [0, 0, nz];
    for (let i = 0; i <= NCOL; i++) {
      const x = -AX + (2 * AX * i) / NCOL;
      const yb = archY(x);
      const col: number[] = [];
      for (let j = 0; j <= NROW; j++) {
        const p: V3 = [x, yb + ((H - yb) * j) / NROW, z];
        const c = partCol(p);
        const b = bk(p, n);
        col.push(solid.vert(p, n, [c[0] * b[0], c[1] * b[1], c[2] * b[2]]));
      }
      ids.push(col);
    }
    for (let i = 0; i < NCOL; i++) for (let j = 0; j < NROW; j++) solid.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
  }
  // tebal lubang: tiang kiri/kanan dan langit-langit lengkung (kayu)
  solid.grid([-AX, 0, Z_BACK], [0, 0, PART_T], [0, SPR, 0], 4, 14, partCol, { bake: bk, toward: [0, 0.7, -1] });
  solid.grid([AX, 0, Z_BACK], [0, 0, PART_T], [0, SPR, 0], 4, 14, partCol, { bake: bk, toward: [0, 0.7, -1] });
  {
    const ids: number[][] = [];
    for (let i = 0; i <= NCOL; i++) {
      const x = -AX + (2 * AX * i) / NCOL;
      const x2 = Math.min(AX, x + 1e-3), x1 = Math.max(-AX, x - 1e-3);
      const slope = (archY(x2) - archY(x1)) / (x2 - x1 || 1);
      const n = norm([slope, -1, 0]);
      const row: number[] = [];
      for (const z of [Z_PART, Z_BACK]) {
        const p: V3 = [x, archY(x), z];
        const c = partCol([x, archY(x) + 0.01, z]);
        const b = bk(p, n);
        row.push(solid.vert(p, n, [c[0] * b[0], c[1] * b[1], c[2] * b[2]]));
      }
      ids.push(row);
    }
    for (let i = 0; i < NCOL; i++) solid.quad(ids[i][0], ids[i + 1][0], ids[i + 1][1], ids[i][1]);
  }

  // ───────── tirai tenun (setengah terbuka, tersibak ke kiri; celah ~0,8 m) ─────────
  const stripe = (fu: number, fv: number, p: V3): V3 => {
    const b = Math.floor((p[0] + 1) / 0.065) % 4;
    const base = b === 0 ? hex("#9c3a2a") : b === 1 ? hex("#d2a050") : b === 2 ? hex("#2c2f55") : hex("#c27a38");
    const hem = fv < 0.06 ? 0.55 : 1;
    const fold = 0.82 + 0.3 * (0.5 + 0.5 * Math.sin(p[0] * 38));
    return scale3(base, hem * fold);
  };
  const curtainTop = (x: number): number => archY(x) + 0.02;
  const frontBake: Bake = (p, n) => malamLight([p[0], p[1], Z_PART + 0.01], n);
  const backBake: Bake = (p, n) => malamLight([p[0], p[1], Z_BACK - 0.05], n);
  clothGrid(solid, -AX + 0.02, MAL.gapX0, 0.05, curtainTop, Z_PART - 0.14, false, 34, 22, stripe, 0.035, 0.38, frontBake);
  clothGrid(solid, -AX + 0.02, MAL.gapX0, 0.05, curtainTop, Z_PART - 0.16, true, 34, 22, stripe, 0.035, 0.38, backBake);
  // palang gantung & ikat
  props.box([-AX - 0.03, SPR + 0.34, Z_PART - 0.2], [MAL.gapX0 + 0.03, SPR + 0.38, Z_PART - 0.1], WOOD, { res: 0.1, bake: bk });

  // permadani tenun tergantung di dinding sekat (sisi dalam)
  clothGrid(solid, -1.33, -0.9, 0.85, () => 1.85, Z_PART + 0.02, false, 18, 30, (fu, fv, p) => {
    const s = Math.floor((p[0] + 2) / 0.05) & 1;
    const diamond = (Math.abs(fu - 0.5) + Math.abs(fv - 0.5)) % 0.3 < 0.08;
    const base = diamond ? hex("#d4a75a") : s ? hex("#7a2e2a") : hex("#3a3f66");
    return base;
  }, 0.0, 0, bk);
  props.box([-1.37, 1.85, Z_PART + 0.005], [-0.86, 1.89, Z_PART + 0.05], WOOD, { res: 0.1, bake: bk });

  // ───────── ruang luar (tamu): dinding & pintu bulan ─────────
  wallPlane(solid, [-1.5, 0, Z_END], [0, 0, oLen], [0, H, 0], [], wallCol(CLAY, 11), 0.08, bk, outToward);
  wallPlane(solid, [1.5, 0, Z_END], [0, 0, oLen], [0, H, 0], [], wallCol(CLAY, 12), 0.08, bk, outToward);
  const dx0 = MAL.door.x - MAL.door.w / 2, dx1 = MAL.door.x + MAL.door.w / 2, dh = MAL.door.h;
  wallPlane(solid, [-1.5, 0, Z_END], [3, 0, 0], [0, H, 0], [[(dx0 + 1.5) / 3, (dx1 + 1.5) / 3, 0, dh / H]], wallCol(CLAY, 13), 0.08, bk, outToward);
  const dd = 0.4;
  solid.grid([dx0, 0, Z_END], [0, 0, -dd], [0, dh, 0], 6, 14, wallCol(CLAY_DARK, 14), { bake: bk, toward: [MAL.door.x, 1, Z_END - 0.2] });
  solid.grid([dx1, 0, Z_END], [0, 0, -dd], [0, dh, 0], 6, 14, wallCol(CLAY_DARK, 15), { bake: bk, toward: [MAL.door.x, 1, Z_END - 0.2] });
  solid.grid([dx0, dh, Z_END], [dx1 - dx0, 0, 0], [0, 0, -dd], 8, 6, wallCol(CLAY_DARK, 16), { bake: bk, toward: [MAL.door.x, 0.5, Z_END - 0.2] });
  solid.grid([dx0, 0, Z_END], [dx1 - dx0, 0, 0], [0, 0, -dd], 8, 6, wallCol(STONE, 17), { bake: bk, toward: [MAL.door.x, 1, Z_END - 0.2] });
  // malam di luar pintu: panel biru + bulan + bintang
  const zp = Z_END - dd - 0.02;
  glow.grid([dx0 - 0.02, 0, zp], [dx1 - dx0 + 0.04, 0, 0], [0, dh + 0.1, 0], 2, 8, (p) => mix([0.2, 0.3, 0.68], [0.06, 0.1, 0.36], p[1] / (dh + 0.1)), { toward: [0, 1, 0.5] });
  glow.ellip([MAL.door.x + 0.1, 1.42, zp + 0.01], [0.1, 0.1, 0.02], 20, 10, [2.8, 2.7, 2.2]);
  const R = rng(77);
  for (let i = 0; i < 9; i++) {
    glow.ellip([dx0 + 0.06 + R() * (dx1 - dx0 - 0.12), 1.05 + R() * 0.75, zp + 0.01], [0.007, 0.007, 0.004], 6, 4, [2.6, 2.6, 2.2]);
  }
  // kusen kayu pintu
  props.box([dx0 - 0.05, 0, Z_END], [dx0, dh + 0.08, Z_END + 0.07], WOOD, { res: 0.1, bake: bk });
  props.box([dx1, 0, Z_END], [dx1 + 0.05, dh + 0.08, Z_END + 0.07], WOOD, { res: 0.1, bake: bk });
  props.box([dx0 - 0.05, dh, Z_END], [dx1 + 0.05, dh + 0.09, Z_END + 0.07], WOOD, { res: 0.1, bake: bk });

  // ───────── langit-langit: rusuk pelepah + balok kayu ─────────
  const ribCol = (p: V3): V3 => scale3(mix(STRAW, hex("#6a4a2a"), (Math.floor(p[2] / 0.11) & 1) * 0.45), 0.8 + 0.4 * fbm(p[0] * 6, 0, p[2] * 2, 2));
  solid.grid([-1.5, H, Z_PART], [3, 0, 0], [0, 0, iLen], 3 / 0.1, iLen / 0.06, ribCol, { bake: bk, toward: [0, 0, 1] });
  solid.grid([-1.5, H, Z_END], [3, 0, 0], [0, 0, oLen], 3 / 0.1, oLen / 0.06, ribCol, { bake: bk, toward: [0, 0, -1] });
  const beamCol = (p: V3): V3 => scale3(WOOD, 0.75 + 0.5 * fbm(p[0] * 0.8, p[1] * 6, p[2] * 14, 3));
  for (const z of [-0.45, 0.95, 2.35, 3.5, -1.8, -3.0, -4.1]) {
    props.box([-1.5, H - 0.26, z - 0.1], [1.5, H, z + 0.1], beamCol, { res: 0.08, bake: bk, faces: ["-y", "+z", "-z"] });
  }

  // ───────── perabot & benda ─────────
  props.box([-1.45, 0, 2.5], [-0.8, 0.46, 3.15], beamCol, { res: 0.07, bake: bk }); // peti kayu ruang dalam
  props.box([-1.46, 0.3, 2.49], [-0.79, 0.34, 3.16], hex("#2d2523"), { res: 0.1, bake: bk });
  props.lathe([1.2, 0, 1.78], [[0.0, 0], [0.12, 0.01], [0.2, 0.1], [0.24, 0.26], [0.2, 0.46], [0.13, 0.6], [0.11, 0.68], [0.14, 0.72], [0.11, 0.74]], 22, jitter(hex("#9a5a3a")), { bake: bk }); // buyung
  props.lathe([-1.1, 0, -1.6], [[0.0, 0], [0.18, 0], [0.24, 0.12], [0.22, 0.26], [0.2, 0.3], [0.0, 0.32]], 18, (p) => mix(STRAW, hex("#7a5a30"), (Math.floor(p[1] / 0.04) & 1) * 0.5), { bake: bk }); // keranjang
  props.box([-1.45, 0, -3.95], [-0.85, 0.5, -3.1], beamCol, { res: 0.07, bake: bk }); // peti ruang luar
  props.box([-1.4, 0.5, -3.85], [-0.9, 0.56, -3.4], hex("#8a3a2e"), { res: 0.06, bake: bk });
  props.box([-1.38, 0.56, -3.82], [-0.92, 0.62, -3.42], hex("#d0a85a"), { res: 0.06, bake: bk });
  // palang pasak + kirbah di dinding kanan ruang luar
  props.box([1.44, 1.45, -3.0], [1.5, 1.52, -2.2], WOOD, { res: 0.08, bake: bk });
  for (const z of [-2.9, -2.6, -2.3]) props.tube([1.44, 1.48, z], [1.3, 1.48, z], 0.015, 0.012, 6, WOOD, { cap: true, bake: bk });
  props.ellip([1.3, 1.25, -2.6], [0.1, 0.22, 0.09], 14, 10, jitter(hex("#7a4a2c")), { bake: bk });
  // nampan kuningan, teko, cangkir di dekat Syan
  props.lathe([0.95, MAT_TOP, -2.9], [[0.0, 0], [0.24, 0], [0.26, 0.015], [0.24, 0.03], [0.0, 0.025]], 24, jitter(BRASS), { bake: bk });
  props.lathe([0.95, MAT_TOP + 0.025, -2.9], [[0.0, 0], [0.06, 0], [0.08, 0.07], [0.06, 0.16], [0.035, 0.2], [0.05, 0.22]], 16, jitter(BRASS), { bake: bk });
  props.lathe([1.1, MAT_TOP + 0.025, -2.82], [[0.0, 0], [0.025, 0], [0.032, 0.05], [0.036, 0.055]], 12, jitter(BRASS), { bake: bk });
  props.lathe([0.84, MAT_TOP + 0.025, -3.0], [[0.0, 0], [0.025, 0], [0.032, 0.05], [0.036, 0.055]], 12, jitter(BRASS), { bake: bk });
  // kain terlipat di atas peti
  props.box([-1.4, 0.62, -3.84], [-0.94, 0.7, -3.44], hex("#3e5a52"), { res: 0.06, bake: bk });

  // ───────── lentera minyak di lantai (di antara ayah dan Tobaqoh) ─────────
  const [lx, ly, lz] = MAL.lantern;
  props.lathe([lx, ly, lz], [[0.0, 0], [0.085, 0], [0.095, 0.012], [0.075, 0.03], [0.06, 0.06], [0.052, 0.078]], 20, jitter(BRASS, 14), { bake: bk });
  props.ellip([lx, ly + 0.085, lz], [0.066, 0.038, 0.066], 16, 8, jitter(BRASS, 14), { bake: bk });
  props.lathe([lx, ly + 0.3, lz], [[0.05, 0], [0.04, 0.025], [0.014, 0.05], [0.0, 0.058]], 16, jitter(BRASS, 14), { bake: bk });
  glow.tube([lx, ly + 0.1, lz], [lx, ly + 0.3, lz], 0.044, 0.038, 18, [1.7, 1.15, 0.5]);
  glow.ellip([lx, ly + 0.2, lz], [0.017, 0.045, 0.017], 12, 8, [3.4, 2.5, 1.15]);
  const hp: V3[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    hp.push([lx + Math.cos(a) * 0.05, ly + 0.34 + Math.sin(a) * 0.09, lz]);
  }
  for (let i = 0; i < 8; i++) props.tube(hp[i], hp[i + 1], 0.004, 0.004, 5, hex("#3a2a1a"), { bake: bk });
  emitters.push({ kind: "flame", pos: [lx, ly + 0.2, lz], size: 0.6, color: [1.0, 0.62, 0.26, 0.34] });
  emitters.push({ kind: "glow", pos: [lx, ly + 0.2, lz], size: 2.6, color: [1.0, 0.55, 0.2, 0.1] });

  // partikel debu hangat di berkas cahaya
  const Rm = rng(31);
  for (let i = 0; i < 46; i++) {
    emitters.push({
      kind: "mote",
      pos: [-1.2 + Rm() * 2.4, 0.25 + Rm() * 1.65, -0.5 + Rm() * 2.1],
      size: 0.012 + Rm() * 0.02,
      color: [1.7, 1.15, 0.55, 0.5 + Rm() * 0.4],
    });
  }

  return {
    scene: "malam",
    layers: [layer("malam-solid", solid), layer("malam-props", props, { ink: 1 }), layer("malam-glow", glow)],
    emitters,
  };
}
