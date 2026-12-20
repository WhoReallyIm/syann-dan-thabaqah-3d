// Siang: jalan berpasir keemasan, perbukitan kering bertingkat, ladang gandum (instans), batu, semak, akasia, tugu, karung, desa di cakrawala.
import { V3, rng, fbm, smooth, norm, lerp, dist } from "./math";
import { Mesh, Layer } from "./mesh";
import { SI, heightSiang, fieldEdgeX } from "./layout";
import { World, hex, scale3, mix, layer, blade, place, rock, terrain, Emitter, SIANG_EDGE } from "./buildUtil";

const WHEAT_LOW = hex("#7d6a2a");
const WHEAT_HIGH = hex("#f0c04a");
const EAR_LOW = hex("#c8962c");
const EAR_HIGH = hex("#f6cf5a");

function wheatClump(seed: number): Mesh {
  const m = new Mesh();
  const R = rng(seed);
  const stalks = 10;
  for (let i = 0; i < stalks; i++) {
    const a = R() * Math.PI * 2;
    const r = Math.sqrt(R()) * 0.16;
    const base: V3 = [Math.cos(a) * r, 0, Math.sin(a) * r];
    const lean = a + (R() - 0.5) * 1.2;
    const dir: V3 = [Math.cos(lean), 0, Math.sin(lean)];
    const h = 0.82 + R() * 0.3;
    const bend = 0.1 + R() * 0.2;
    const tip = blade(m, base, dir, h, 0.016, bend, 3, WHEAT_LOW, WHEAT_HIGH, 0, 0.8);
    // bulir kecil: dua bilah silang di pucuk
    const d2: V3 = [-dir[2], 0, dir[0]];
    blade(m, tip, dir, 0.07, 0.02, 0.25, 2, EAR_LOW, EAR_HIGH, 0.8, 0.2);
    blade(m, tip, d2, 0.07, 0.02, 0.25, 2, EAR_LOW, EAR_HIGH, 0.8, 0.2);
  }
  // daun panjang
  for (let i = 0; i < 3; i++) {
    const a = R() * Math.PI * 2;
    blade(m, [Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06], [Math.cos(a), 0, Math.sin(a)], 0.55 + R() * 0.2, 0.04, 0.8, 3, hex("#6e6a2c"), hex("#c9a640"), 0, 0.8);
  }
  return m;
}

function shrubClump(seed: number): Mesh {
  const m = new Mesh();
  const R = rng(seed);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + R() * 0.4;
    const h = 0.28 + R() * 0.22;
    blade(m, [Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03], [Math.cos(a), 0, Math.sin(a)], h, 0.035, 1.0, 3, hex("#4d5230"), hex("#8c8a4c"), 0, 1);
  }
  return m;
}

function acacia(m: Mesh, at: V3, h: number, seed: number, bake?: undefined): void {
  const R = rng(seed);
  const bark = (p: V3): V3 => scale3(hex("#4a3426"), 0.85 + 0.3 * fbm(p[0] * 12, p[1] * 6, p[2] * 12, 2));
  const t0: V3 = [at[0], at[1], at[2]];
  const t1: V3 = [at[0] + 0.15, at[1] + h * 0.45, at[2] - 0.08];
  const t2: V3 = [at[0] + 0.05, at[1] + h * 0.8, at[2] + 0.1];
  m.tube(t0, t1, 0.17, 0.11, 9, bark, { cap: false });
  m.tube(t1, t2, 0.11, 0.07, 9, bark);
  const arms: V3[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + R();
    const end: V3 = [t2[0] + Math.cos(a) * 1.1, t2[1] + 0.35 + R() * 0.3, t2[2] + Math.sin(a) * 1.1];
    m.tube(t2, end, 0.06, 0.035, 7, bark);
    arms.push(end);
  }
  const leaf = (p: V3): V3 => {
    const k = 0.85 + 0.3 * fbm(p[0] * 3, p[1] * 3, p[2] * 3, 2);
    return scale3(mix(hex("#3c4a22"), hex("#7c8a3a"), smooth(h * 0.7, h * 1.15, p[1])), k);
  };
  for (const e of arms) m.ellip([e[0], e[1] + 0.12, e[2]], [1.15 + R() * 0.4, 0.38 + R() * 0.1, 1.15 + R() * 0.4], 12, 6, leaf, { y0: -0.4, y1: 1 });
  m.ellip([t2[0], t2[1] + 0.5, t2[2]], [1.5, 0.45, 1.5], 14, 6, leaf, { y0: -0.4, y1: 1 });
}

function palm(m: Mesh, at: V3, h: number, seed: number): void {
  const R = rng(seed);
  const trunk = (p: V3): V3 => scale3(hex("#6a4e36"), 0.8 + 0.4 * ((Math.floor(p[1] / 0.2) & 1) * 0.5));
  const top: V3 = [at[0] + 0.2, at[1] + h, at[2]];
  m.tube(at, top, 0.2, 0.12, 8, trunk, { rings: 6 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + R() * 0.3;
    const d: V3 = [Math.cos(a), 0, Math.sin(a)];
    blade(m, top, d, 2.4 + R() * 0.5, 0.45, 1.3, 4, hex("#3c5a2a"), hex("#7c9a44"), 0, 1);
  }
}

function sack(m: Mesh, at: V3, rot: number, seed: number): void {
  const R = rng(seed);
  const s = 0.9 + R() * 0.2;
  const tmp = new Mesh();
  const burlap = (p: V3): V3 => {
    const w = 0.85 + 0.2 * ((Math.floor(p[1] / 0.025) + Math.floor((p[0] + p[2]) / 0.03)) & 1);
    return scale3(hex("#b7975c"), w * (0.9 + 0.2 * fbm(p[0] * 9, p[1] * 9, p[2] * 9, 2)));
  };
  tmp.lathe([0, 0, 0], [[0, 0], [0.16, 0.0], [0.23, 0.08], [0.26, 0.24], [0.22, 0.42], [0.12, 0.54], [0.07, 0.6], [0.1, 0.66], [0.06, 0.74], [0.0, 0.78]], 14, burlap);
  tmp.tube([0, 0.6, 0], [0, 0.605, 0], 0.095, 0.095, 10, hex("#4a3a24"), { cap: false });
  place(m, tmp, at, rot, s);
}

export function buildSiang(): World {
  const emitters: Emitter[] = [];
  const R = rng(2024);

  // ───────── tanah tengah (bertekstur lewat peta) + perbukitan bertingkat ─────────
  const gMesh = new Mesh();
  terrain(gMesh, -32, -32, 32, 32, 2, heightSiang, () => [1, 1, 1]);
  const strata = [hex("#c49a5e"), hex("#d3aa6c"), hex("#b0825a"), hex("#9a7452")];
  const hMesh = new Mesh();
  terrain(
    hMesh, -150, -150, 150, 150, 2, heightSiang,
    (x, y, z, n) => {
      const edge = hex(SIANG_EDGE);
      const t = y / 2.4 + 0.5 * fbm(x * 0.05, 0, z * 0.05, 2);
      const band = ((Math.floor(t) % 4) + 4) % 4;
      let c = mix(strata[band], strata[(band + 1) % 4], smooth(0.8, 1, t - Math.floor(t)) * 0.5);
      c = scale3(c, 0.88 + 0.22 * fbm(x * 0.15, y * 0.3, z * 0.15, 3));
      if (n[1] < 0.8) c = mix(c, hex("#6f5240"), smooth(0.8, 0.35, n[1]) * 0.8);
      return mix(edge, c, smooth(0.2, 4, y));
    },
    (xa, za, xb, zb) => xa >= -32 && xb <= 32 && za >= -32 && zb <= 32,
  );

  // ───────── ladang gandum (instans) ─────────
  const wheatInst: number[] = [];
  const sacks = SI.sacks;
  const clearOf = (x: number, z: number): boolean => dist([x, 0, z], [sacks[0] - 0.3, 0, sacks[2]]) < 1.2;
  const addField = (spacing: number, d0: number, d1: number, sc: number) => {
    for (let z = SI.fieldZ1 + 0.4; z > SI.fieldZ0; z -= spacing) {
      const ex = fieldEdgeX(z) - 0.15;
      for (let x = ex; x > -44; x -= spacing) {
        const jx = x + (R() - 0.5) * spacing * 0.85, jz = z + (R() - 0.5) * spacing * 0.85;
        if (jx > fieldEdgeX(jz) - 0.1) continue;
        const d = Math.hypot(jx, jz + 6);
        if (d < d0 || d >= d1) continue;
        if (clearOf(jx, jz)) continue;
        const h = heightSiang(jx, jz);
        wheatInst.push(jx, h, jz, sc * (0.88 + R() * 0.3), R() * 6.283, R() * 40, R());
      }
    }
  };
  addField(0.3, 0, 15, 1.0);
  addField(0.55, 15, 28, 1.15);
  addField(1.0, 28, 70, 1.6);
  const wheat = layer("siang-wheat", wheatClump(5), { inst: wheatInst, leaf: true, noCull: true });

  // semak gurun rendah
  const shrubInst: number[] = [];
  for (let i = 0; i < 360; i++) {
    const side = R() < 0.8 ? 1 : -1;
    const x = side > 0 ? 2.6 + R() * R() * 34 : -1.2 - R() * 0.6;
    const z = 22 - R() * 70;
    if (side < 0 && z < SI.fieldZ1 + 1) continue;
    const y = heightSiang(x, z);
    shrubInst.push(x, y, z, 0.7 + R() * 1.0, R() * 6.28, R() * 30, R());
  }
  const shrubs = layer("siang-shrub", shrubClump(9), { inst: shrubInst, leaf: true, noCull: true });

  // ───────── batu, kerikil, tugu, akasia, karung (bertinta) ─────────
  const props = new Mesh();
  const rockCol = [hex("#a8927a"), hex("#957f6a"), hex("#b8a287")];
  for (let i = 0; i < 70; i++) {
    const side = R() < 0.7 ? 1 : -1;
    const z = 20 - R() * 60;
    const near = z > -8 && z < 16;
    const x = side * (side > 0 ? (near ? 5.2 : 2.6) + R() * 13 : 2.0 + R() * 0.8);
    if (side < 0 && z < SI.fieldZ1 + 0.5) continue;
    const s = 0.18 + R() * R() * 0.9;
    rock(props, [x, heightSiang(x, z) + s * 0.25, z], [s * (1 + R() * 0.5), s * 0.7, s * (1 + R() * 0.5)], 100 + i, rockCol[i % 3]);
  }
  // tugu batu penunjuk jalan
  const tg = SI.tugu;
  props.box([tg[0] - 0.42, 0, tg[2] - 0.42], [tg[0] + 0.42, 0.3, tg[2] + 0.42], (p) => scale3(hex("#a89886"), 0.85 + 0.3 * fbm(p[0] * 7, p[1] * 7, p[2] * 7, 2)), { res: 0.1 });
  props.box([tg[0] - 0.26, 0.3, tg[2] - 0.26], [tg[0] + 0.26, 1.35, tg[2] + 0.26], (p) => scale3(hex("#b5a590"), 0.85 + 0.3 * fbm(p[0] * 7, p[1] * 5, p[2] * 7, 2)), { res: 0.1 });
  props.box([tg[0] - 0.31, 1.35, tg[2] - 0.31], [tg[0] + 0.31, 1.5, tg[2] + 0.31], hex("#9a8a76"), { res: 0.1 });
  rock(props, [tg[0] + 0.7, 0.1, tg[2] + 0.4], [0.3, 0.18, 0.26], 311, rockCol[1]);
  rock(props, [tg[0] - 0.8, 0.08, tg[2] - 0.5], [0.22, 0.14, 0.2], 312, rockCol[0]);
  acacia(props, SI.akasia, 3.3, 41);
  acacia(props, SI.akasia2, 3.0, 42);
  acacia(props, [9.5, heightSiang(9.5, -22), -22], 3.4, 43);
  // karung gandum terisi di tepi ladang
  const SK: [number, number, number, number][] = [
    [-0.1, 0, -0.5, 0.3], [0.0, 0, 0.0, 1.1], [0.1, 0, 0.5, 2.1], [-0.05, 0.5, -0.25, 0.6], [0.05, 0.5, 0.25, 1.6], [0.0, 1.0, 0.0, 0.2],
  ];
  SK.forEach(([dx, dy, dz, rot], i) => sack(props, [sacks[0] + dx, dy * 0.92, sacks[2] + dz], rot, 500 + i));

  // ───────── kerikil kecil tanpa tinta ─────────
  const pebbles = new Mesh();
  for (let i = 0; i < 160; i++) {
    const x = (R() - 0.5) * 6.4;
    const z = 16 - R() * 40;
    const s = 0.025 + R() * 0.055;
    rock(pebbles, [x, s * 0.2, z], [s * 1.3, s * 0.7, s], 700 + i, rockCol[i % 3]);
  }

  // ───────── desa bata + kurma di cakrawala ─────────
  const far = new Mesh();
  const brick = [hex("#c9a878"), hex("#b8966a"), hex("#d4b588")];
  const spots: [number, number][] = [[-40, -118], [-52, -126], [-30, -134], [20, -140], [34, -128], [-120, -50], [-128, -34], [-112, -20]];
  spots.forEach(([cx, cz], k) => {
    const g = heightSiang(cx, cz);
    for (let i = 0; i < 5; i++) {
      const bx = cx + (R() - 0.5) * 22, bz = cz + (R() - 0.5) * 14;
      const by = heightSiang(bx, bz);
      const w = 3 + R() * 4, d = 3 + R() * 3, hh = 2.6 + R() * 2.4;
      far.box([bx - w / 2, by - 0.4, bz - d / 2], [bx + w / 2, by + hh, bz + d / 2], (p) => scale3(brick[(k + i) % 3], 0.9 + 0.2 * fbm(p[0] * 0.8, p[1] * 0.8, p[2] * 0.8, 2)), { res: 2 });
    }
    for (let i = 0; i < 3; i++) {
      const px = cx + (R() - 0.5) * 24, pz = cz + (R() - 0.5) * 16;
      palm(far, [px, heightSiang(px, pz), pz], 6 + R() * 2, 800 + k * 10 + i);
    }
    void g;
  });

  const layers: Layer[] = [
    layer("siang-hills", hMesh),
    wheat,
    shrubs,
    layer("siang-pebbles", pebbles),
    layer("siang-props", props, { ink: 1 }),
    layer("siang-far", far, { noCull: true }),
  ];
  // debu melayang tipis di jalan
  for (let i = 0; i < 40; i++) emitters.push({ kind: "dust", pos: [(R() - 0.5) * 6, 0.2 + R() * 2.2, 14 - R() * 36], size: 0.03 + R() * 0.05, color: [1.5, 1.2, 0.8, 0.25] });
  void lerp; void norm;
  return {
    scene: "siang",
    layers,
    ground: { layer: layer("siang-ground", gMesh, { ground: true }), bounds: [-32, -32, 64, 64], hole: [9999, 9999, 0] },
    emitters,
  };
}
