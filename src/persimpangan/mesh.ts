// Pembangun mesh tanpa DOM: grid, kotak, tabung, elipsoid, bubut. Warna per titik (bisa dibakar dengan pengali cahaya).
import { V3, cross, sub, add, mul, norm, dot, len } from "./math";

export type Bake = (p: V3, n: V3) => V3;
export type ColFn = V3 | ((p: V3, n: V3) => V3);
export type MeshData = { pos: number[]; nrm: number[]; col: number[]; sway: number[]; idx: number[] };

export type Layer = {
  name: string;
  mesh: MeshData;
  inst: number[]; // 7 float per instans: x y z skala | rotY fase tint
  ink?: number; // >0: lambung terbalik (tebal garis)
  leaf?: boolean; // dua sisi + goyang
  ground?: boolean; // memakai shader tanah + peta
  noCull?: boolean;
};

export const ONE_INST = [0, 0, 0, 1, 0, 0, 0.5];

const colOf = (c: ColFn, p: V3, n: V3): V3 => (typeof c === "function" ? c(p, n) : c);

export class Mesh {
  d: MeshData = { pos: [], nrm: [], col: [], sway: [], idx: [] };

  get count(): number {
    return this.d.pos.length / 3;
  }

  vert(p: V3, n: V3, c: V3, sw = 0): number {
    this.d.pos.push(p[0], p[1], p[2]);
    this.d.nrm.push(n[0], n[1], n[2]);
    this.d.col.push(c[0], c[1], c[2]);
    this.d.sway.push(sw);
    return this.d.pos.length / 3 - 1;
  }

  private P(i: number): V3 {
    return [this.d.pos[i * 3], this.d.pos[i * 3 + 1], this.d.pos[i * 3 + 2]];
  }
  private N(i: number): V3 {
    return [this.d.nrm[i * 3], this.d.nrm[i * 3 + 1], this.d.nrm[i * 3 + 2]];
  }

  /** Segitiga; urutan otomatis dibalik bila bertentangan dengan normal titik. */
  tri(a: number, b: number, c: number): void {
    const pa = this.P(a), pb = this.P(b), pc = this.P(c);
    const g = cross(sub(pb, pa), sub(pc, pa));
    const n = add(add(this.N(a), this.N(b)), this.N(c));
    if (dot(g, n) < 0) this.d.idx.push(a, c, b);
    else this.d.idx.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /** Timpa normal semua titik mulai indeks `from` (untuk permukaan berpendar: normal = arah cahaya => selalu "terang"). */
  setNormals(n: V3, from = 0): void {
    for (let i = from; i < this.count; i++) {
      this.d.nrm[i * 3] = n[0];
      this.d.nrm[i * 3 + 1] = n[1];
      this.d.nrm[i * 3 + 2] = n[2];
    }
  }

  setSway(v: number, from = 0, to = this.count): void {
    for (let i = from; i < to; i++) this.d.sway[i] = v;
  }

  /** Tambah mesh lain (sudah di koordinat dunia). */
  append(o: Mesh): void {
    const base = this.count;
    this.d.pos.push(...o.d.pos);
    this.d.nrm.push(...o.d.nrm);
    this.d.col.push(...o.d.col);
    this.d.sway.push(...o.d.sway);
    for (const i of o.d.idx) this.d.idx.push(i + base);
  }

  /** Patch bidang: titik o, sumbu u dan v (vektor penuh), normal = u x v. */
  grid(
    o: V3, u: V3, v: V3, nu: number, nv: number, col: ColFn,
    opts: { bake?: Bake; skip?: (fu: number, fv: number, p: V3) => boolean; sway?: (fu: number, fv: number) => number; toward?: V3; nrm?: V3 } = {},
  ): void {
    let n = norm(cross(u, v));
    if (opts.toward) {
      // normal dipaksa menghadap titik `toward` (sisi yang terlihat)
      const mid: V3 = [o[0] + (u[0] + v[0]) / 2, o[1] + (u[1] + v[1]) / 2, o[2] + (u[2] + v[2]) / 2];
      if (dot(n, sub(opts.toward, mid)) < 0) n = mul(n, -1);
    }
    const vn: V3 = opts.nrm ?? n;
    nu = Math.max(1, Math.round(nu));
    nv = Math.max(1, Math.round(nv));
    const ids: number[] = [];
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const fu = i / nu, fv = j / nv;
        const p: V3 = [o[0] + u[0] * fu + v[0] * fv, o[1] + u[1] * fu + v[1] * fv, o[2] + u[2] * fu + v[2] * fv];
        let c = colOf(col, p, n);
        if (opts.bake) {
          const b = opts.bake(p, n);
          c = [c[0] * b[0], c[1] * b[1], c[2] * b[2]];
        }
        ids.push(this.vert(p, vn, c, opts.sway ? opts.sway(fu, fv) : 0));
      }
    }
    const W = nu + 1;
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        if (opts.skip) {
          const fu = (i + 0.5) / nu, fv = (j + 0.5) / nv;
          const p: V3 = [o[0] + u[0] * fu + v[0] * fv, o[1] + u[1] * fu + v[1] * fv, o[2] + u[2] * fu + v[2] * fv];
          if (opts.skip(fu, fv, p)) continue;
        }
        this.quad(ids[j * W + i], ids[j * W + i + 1], ids[(j + 1) * W + i + 1], ids[(j + 1) * W + i]);
      }
    }
  }

  /** Kotak min..max. res = ukuran sel maksimum (untuk pembakaran cahaya). faces: subset "+x -x +y -y +z -z". */
  box(min: V3, max: V3, col: ColFn, opts: { res?: number; bake?: Bake; faces?: string[] } = {}): void {
    const [x0, y0, z0] = min, [x1, y1, z1] = max;
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const res = opts.res ?? 0.25;
    const faces = opts.faces ?? ["+x", "-x", "+y", "-y", "+z", "-z"];
    const cnt = (l: number) => Math.max(1, Math.ceil(l / res));
    const F: Record<string, () => void> = {
      "+x": () => this.grid([x1, y0, z1], [0, 0, -dz], [0, dy, 0], cnt(dz), cnt(dy), col, opts),
      "-x": () => this.grid([x0, y0, z0], [0, 0, dz], [0, dy, 0], cnt(dz), cnt(dy), col, opts),
      "+y": () => this.grid([x0, y1, z1], [dx, 0, 0], [0, 0, -dz], cnt(dx), cnt(dz), col, opts),
      "-y": () => this.grid([x0, y0, z0], [dx, 0, 0], [0, 0, dz], cnt(dx), cnt(dz), col, opts),
      "+z": () => this.grid([x0, y0, z1], [dx, 0, 0], [0, dy, 0], cnt(dx), cnt(dy), col, opts),
      "-z": () => this.grid([x1, y0, z0], [-dx, 0, 0], [0, dy, 0], cnt(dx), cnt(dy), col, opts),
    };
    for (const f of faces) F[f]();
  }

  /** Tabung / kerucut terpancung dari a ke b dengan jari-jari r0 (di a) dan r1 (di b). */
  tube(a: V3, b: V3, r0: number, r1: number, seg: number, col: ColFn, opts: { cap?: boolean; bake?: Bake; rings?: number } = {}): void {
    const ax = norm(sub(b, a));
    let t = cross(ax, [0, 1, 0]);
    if (len(t) < 1e-4) t = cross(ax, [1, 0, 0]);
    t = norm(t);
    const s = norm(cross(ax, t));
    const rings = opts.rings ?? 1;
    const slope = (r0 - r1) / (len(sub(b, a)) || 1);
    const ids: number[][] = [];
    for (let k = 0; k <= rings; k++) {
      const f = k / rings;
      const c = add(a, mul(sub(b, a), f));
      const r = r0 + (r1 - r0) * f;
      const row: number[] = [];
      for (let i = 0; i <= seg; i++) {
        const th = (i / seg) * Math.PI * 2;
        const dir = add(mul(t, Math.cos(th)), mul(s, Math.sin(th)));
        const p = add(c, mul(dir, r));
        const n = norm(add(dir, mul(ax, slope)));
        let cc = colOf(col, p, n);
        if (opts.bake) {
          const bk = opts.bake(p, n);
          cc = [cc[0] * bk[0], cc[1] * bk[1], cc[2] * bk[2]];
        }
        row.push(this.vert(p, n, cc));
      }
      ids.push(row);
    }
    for (let k = 0; k < rings; k++) for (let i = 0; i < seg; i++) this.quad(ids[k][i], ids[k][i + 1], ids[k + 1][i + 1], ids[k + 1][i]);
    if (opts.cap) {
      [[a, mul(ax, -1), r0], [b, ax, r1]].forEach(([c, n, r]) => {
        const cp = c as V3, nn = n as V3, rr = r as number;
        let cc = colOf(col, cp, nn);
        if (opts.bake) {
          const bk = opts.bake(cp, nn);
          cc = [cc[0] * bk[0], cc[1] * bk[1], cc[2] * bk[2]];
        }
        const ci = this.vert(cp, nn, cc);
        const rim: number[] = [];
        for (let i = 0; i <= seg; i++) {
          const th = (i / seg) * Math.PI * 2;
          const p = add(cp, mul(add(mul(t, Math.cos(th)), mul(s, Math.sin(th))), rr));
          let c2 = colOf(col, p, nn);
          if (opts.bake) {
            const bk = opts.bake(p, nn);
            c2 = [c2[0] * bk[0], c2[1] * bk[1], c2[2] * bk[2]];
          }
          rim.push(this.vert(p, nn, c2));
        }
        for (let i = 0; i < seg; i++) this.tri(ci, rim[i], rim[i + 1]);
      });
    }
  }

  /** Elipsoid (atau separuh bawah/atas lewat y0..y1 dalam -1..1). */
  ellip(c: V3, r: V3, seg: number, rings: number, col: ColFn, opts: { bake?: Bake; sway?: (fy: number) => number; y0?: number; y1?: number } = {}): void {
    const y0 = opts.y0 ?? -1, y1 = opts.y1 ?? 1;
    const ids: number[][] = [];
    for (let k = 0; k <= rings; k++) {
      const fy = y0 + (y1 - y0) * (k / rings);
      const ph = Math.asin(Math.max(-1, Math.min(1, fy)));
      const row: number[] = [];
      for (let i = 0; i <= seg; i++) {
        const th = (i / seg) * Math.PI * 2;
        const dir: V3 = [Math.cos(ph) * Math.cos(th), Math.sin(ph), Math.cos(ph) * Math.sin(th)];
        const p: V3 = [c[0] + dir[0] * r[0], c[1] + dir[1] * r[1], c[2] + dir[2] * r[2]];
        const n = norm([dir[0] / r[0], dir[1] / r[1], dir[2] / r[2]]);
        let cc = colOf(col, p, n);
        if (opts.bake) {
          const bk = opts.bake(p, n);
          cc = [cc[0] * bk[0], cc[1] * bk[1], cc[2] * bk[2]];
        }
        row.push(this.vert(p, n, cc, opts.sway ? opts.sway(fy) : 0));
      }
      ids.push(row);
    }
    for (let k = 0; k < rings; k++) for (let i = 0; i < seg; i++) this.quad(ids[k][i], ids[k][i + 1], ids[k + 1][i + 1], ids[k + 1][i]);
  }

  /** Bubut: profil [r, y] dari bawah ke atas di sekitar sumbu y pada titik c. */
  lathe(c: V3, prof: [number, number][], seg: number, col: ColFn, opts: { bake?: Bake; scaleXZ?: V3 } = {}): void {
    const ids: number[][] = [];
    for (let k = 0; k < prof.length; k++) {
      const pa = prof[Math.max(0, k - 1)], pb = prof[Math.min(prof.length - 1, k + 1)];
      const dr = pb[0] - pa[0], dy = pb[1] - pa[1];
      const nl = Math.hypot(dr, dy) || 1;
      const nr = dy / nl, ny = -dr / nl;
      const row: number[] = [];
      for (let i = 0; i <= seg; i++) {
        const th = (i / seg) * Math.PI * 2;
        const cx = Math.cos(th), sz = Math.sin(th);
        const p: V3 = [c[0] + cx * prof[k][0], c[1] + prof[k][1], c[2] + sz * prof[k][0]];
        const n = norm([cx * nr, ny, sz * nr]);
        let cc = colOf(col, p, n);
        if (opts.bake) {
          const bk = opts.bake(p, n);
          cc = [cc[0] * bk[0], cc[1] * bk[1], cc[2] * bk[2]];
        }
        row.push(this.vert(p, n, cc));
      }
      ids.push(row);
    }
    for (let k = 0; k < prof.length - 1; k++) for (let i = 0; i < seg; i++) this.quad(ids[k][i], ids[k][i + 1], ids[k + 1][i + 1], ids[k + 1][i]);
  }
}
