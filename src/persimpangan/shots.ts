// Tabel shot: 3.180 frame (106 dtk) mengikuti tabel ketukan. Setiap shot bergerak (creep/push-in), lensa >= 2 m dari tokoh, wajah di sepertiga atas layar.
import type { V3 } from "./math";
import { actorsAt, ActorId } from "./cast";
import { Shot, fr } from "./story";
import { MAL, SI } from "./layout";

// ───────── akses tokoh ─────────
let memoF = -1;
let memo: ReturnType<typeof actorsAt> = [];
function A(id: ActorId, f: number): V3 {
  if (f !== memoF) {
    memo = actorsAt(f);
    memoF = f;
  }
  const a = memo.find((x) => x.id === id);
  if (!a) {
    // tokoh belum/tidak ada di frame itu: cari frame terdekat yang ada
    for (let d = 1; d < 400; d++) {
      for (const g of [f - d, f + d]) {
        const b = actorsAt(g).find((x) => x.id === id);
        if (b) return b.pos;
      }
    }
    return [0, 0, 0];
  }
  return a.pos;
}
const up = (p: V3, y: number): V3 => [p[0], y, p[2]];
const off = (p: V3, d: V3): V3 => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
const mid = (a: ActorId, b: ActorId) => (f: number): V3 => {
  const p = A(a, f), q = A(b, f);
  return [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2];
};
const face = (id: ActorId, y: number) => (f: number): V3 => up(A(id, f), y);
/** kamera yang mengikuti tokoh dengan jarak tetap */
const follow = (id: ActorId, d: V3) => (f: number): V3 => off(A(id, f), d);
const followMid = (a: ActorId, b: ActorId, d: V3) => (f: number): V3 => off(mid(a, b)(f), d);
const bier = (f: number): V3 => A("keranda", f);

const FA = 1.45; // tinggi wajah ayah berdiri
const FS = 1.5; // Syan
// dalam shot: titik bidik menaruh wajah ~70% tinggi layar (fr dihitung dari kamera pada frame yang sama)
const frame = (id: ActorId, y: number, camP: (f: number) => V3, fov: (f: number) => number, k = 0.2) => (f: number): V3 =>
  fr(up(A(id, f), y), camP(f), fov(f), k);

const AH: V3 = [MAL.ayah[0], 0.74, MAL.ayah[2]];
const TH: V3 = [MAL.tobaqoh[0], 0.66, MAL.tobaqoh[2]];
const SH: V3 = [MAL.syan[0], 0.76, MAL.syan[2]];

const lin = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// kamera dengan bidik wajah: bantu menulis shot close-up yang bergerak
function closeShot(
  id: string, f0: number, f1: number, scene: Shot["scene"], who: ActorId, faceY: number,
  p0: (f: number) => V3, p1: (f: number) => V3, fov: [number, number], extra: Partial<Shot> = {},
): Shot {
  const n = Math.max(1, f1 - f0 - 1);
  const fovAt = (f: number) => fov[0] + (fov[1] - fov[0]) * Math.min(1, Math.max(0, (f - f0) / n));
  const camAt = (f: number) => lin(p0(f), p1(f), Math.min(1, Math.max(0, (f - f0) / n)));
  const look = frame(who, faceY, camAt, fovAt);
  return { id, f0, f1, scene, pos: [p0, p1], look: [look, look], fov, subj: [who], ...extra };
}

const C = (v: V3) => () => v;
const SACK = SI.sacks;

export const SHOTS: Shot[] = [
  // ───────── RUMAH MALAM (0-300) ─────────
  {
    id: "01 lentera dan bahu ayah", f0: 0, f1: 30, scene: "malam",
    pos: [[0.15, 0.78, 3.2], [0.1, 0.78, 3.05]], look: [[-0.2, 0.45, 0.2], [-0.25, 0.48, 0.2]], fov: [40, 38], subj: ["ayah"],
  },
  closeShot("02 sentakan ayah", 30, 90, "malam", "ayah", 0.72, C([0.05, 0.6, 2.62]), C([-0.15, 0.56, 2.3]), [30, 24], { roll: [0, 3] }),
  {
    id: "03 berputar halus berhadapan", f0: 90, f1: 150, scene: "malam",
    pos: [[1.25, 0.9, 3.35], [0.0, 0.9, 3.6]], look: [[0.0, 0.48, 0.2], [0.0, 0.48, 0.2]], fov: [44, 44], subj: ["ayah", "tobaqoh"],
  },
  {
    id: "04 mundur melewati bahu Tobaqoh ke Syan", f0: 150, f1: 300, scene: "malam",
    pos: [[0.6, 0.88, 3.25], [1.1, 1.02, 3.5]], look: [[0.0, 0.5, 0.2], [0.34, 0.66, -2.75]], fov: [44, 26], dof: [0, 10], subj: ["syan"],
  },

  // ───────── JALAN SIANG (300-1560) ─────────
  {
    id: "05 langkah di tanah berdebu", f0: 300, f1: 360, scene: "siang", xfade: 15,
    pos: [followMid("syan", "ayah", [2.85, 0.22, 1.4]), followMid("syan", "ayah", [2.85, 0.24, -0.9])],
    look: [followMid("syan", "ayah", [0, 0.2, 0.3]), followMid("syan", "ayah", [0, 0.25, -0.4])], fov: [38, 36],
  },
  {
    id: "06 irama langkah bersama", f0: 360, f1: 420, scene: "siang",
    pos: [followMid("syan", "ayah", [3.8, 1.2, 0.0]), followMid("syan", "ayah", [3.9, 1.25, -0.5])],
    look: [followMid("syan", "ayah", [0, 0.95, 0]), followMid("syan", "ayah", [0, 0.95, 0])], fov: [40, 38],
  },
  closeShot("07 miring kepala Syan", 420, 510, "siang", "syan", FS, follow("syan", [1.7, 1.35, -2.4]), follow("syan", [1.35, 1.3, -1.95]), [28, 24], { dof: [0, 7] }),
  closeShot("08 dari belakang bahu ayah", 510, 630, "siang", "syan", FS, follow("ayah", [2.6, 1.5, 2.4]), follow("ayah", [2.3, 1.5, 2.2]), [36, 32]),
  closeShot("09 ayah tertegun", 630, 690, "siang", "ayah", FA, follow("ayah", [1.9, 1.45, -1.55]), follow("ayah", [1.75, 1.45, -1.4]), [24, 22], { dof: [0, 8] }),
  {
    id: "10a ayah menunduk ke kaki", f0: 690, f1: 750, scene: "siang",
    pos: [follow("ayah", [2.4, 1.35, -1.5]), follow("ayah", [2.3, 1.3, -1.5])],
    look: [(f) => fr(up(A("ayah", f), FA), off(A("ayah", f), [2.4, 1.35, -1.5]), 32), (f) => up(A("ayah", f), 0.35)], fov: [32, 32],
  },
  {
    id: "10b naik kembali", f0: 750, f1: 810, scene: "siang",
    pos: [follow("ayah", [2.3, 1.3, -1.5]), follow("ayah", [2.2, 1.4, -1.6])],
    look: [(f) => up(A("ayah", f), 0.35), (f) => fr(up(A("ayah", f), FA), off(A("ayah", f), [2.2, 1.4, -1.6]), 32)], fov: [32, 32],
  },
  {
    id: "11 ladang gandum dan jeda", f0: 810, f1: 930, scene: "siang",
    pos: [[2.0, 0.45, 3.4], [3.5, 1.0, 2.8]],
    look: [[-3.0, 0.7, 0.2], (f) => off(mid("syan", "ayah")(f), [0, 1.05, 0])], fov: [54, 44],
  },
  closeShot("12 menunjuk ke ladang", 930, 1050, "siang", "syan", FS, follow("syan", [2.9, 1.38, -1.1]), follow("syan", [2.6, 1.36, -1.0]), [44, 38], { dof: [0, 6] }),
  {
    id: "13 kibasan tangan ayah", f0: 1050, f1: 1170, scene: "siang", shake: 0.012,
    pos: [follow("ayah", [2.4, 1.4, 2.1]), follow("ayah", [2.5, 1.4, 2.5])],
    look: [(f) => fr(up(A("ayah", f), FA), off(A("ayah", f), [2.4, 1.4, 2.1]), 34), (f) => fr(up(A("ayah", f), FA), off(A("ayah", f), [2.5, 1.4, 2.5]), 34)], fov: [34, 34], subj: ["ayah"],
  },
  {
    id: "14 iring-iringan mendekat", f0: 1170, f1: 1260, scene: "siang",
    pos: [[-0.5, 0.78, 2.55], [-0.4, 0.8, 2.05]], look: [(f) => off(bier(f), [0, 1.15, 0]), (f) => off(bier(f), [0, 1.15, 0])], fov: [40, 36],
  },
  closeShot("15 Syan menepi menoleh", 1260, 1320, "siang", "syan", FS, C([4.3, 1.32, -0.7]), C([4.0, 1.34, -0.8]), [36, 32]),
  {
    id: "16 melewati bahu Syan ke keranda", f0: 1320, f1: 1470, scene: "siang",
    pos: [[2.3, 1.45, -3.4], [2.1, 1.5, -3.5]],
    look: [(f) => off(bier(f), [0, 0.95, 0]), (f) => off(bier(f), [0, 0.95, 0])], fov: [34, 22], dof: [0, 5],
  },
  closeShot("17 ayah habis pikir", 1470, 1560, "siang", "ayah", FA, C([-0.85, 1.45, -3.1]), C([-0.75, 1.45, -3.0]), [26, 23], { dof: [0, 6] }),

  // ───────── MALAM KEMBALI: TOBAQOH (1560-1830) ─────────
  closeShot("18 wajah Tobaqoh", 1560, 1710, "malam", "tobaqoh", 0.64, C([0.1, 0.62, 2.55]), C([0.2, 0.64, 2.32]), [24, 21], { xfade: 15, dof: [0, 6] }),
  closeShot("19 senyum tipis", 1710, 1770, "malam", "tobaqoh", 0.64, C([0.25, 0.6, 2.34]), C([0.3, 0.6, 2.3]), [21, 19], { dof: [0, 5] }),
  {
    id: "20 tangan menenangkan", f0: 1770, f1: 1830, scene: "malam",
    pos: [[0.3, 0.62, 2.35], [0.7, 0.78, 3.0]], look: [[0.32, 0.5, 0.25], [0.0, 0.5, 0.2]], fov: [26, 38], subj: ["tobaqoh"],
  },

  // ───────── KILAS BALIK (1830-2340) ─────────
  {
    id: "21 makna teka-teki pertama", f0: 1830, f1: 1980, scene: "siang", xfade: 15,
    pos: [followMid("syan", "ayah", [3.6, 1.2, 0.6]), followMid("syan", "ayah", [3.4, 1.3, -0.4])],
    look: [followMid("syan", "ayah", [0, 1.0, 0]), followMid("syan", "ayah", [0, 1.0, 0])], fov: [38, 38], subj: ["syan", "ayah"],
  },
  {
    id: "22 ladang dan karung gandum", f0: 1980, f1: 2160, scene: "siang", xfade: 15,
    pos: [[-1.6, 1.3, 4.2], [-1.3, 0.95, -2.9]], look: [[-3.2, 0.6, 0.0], [SACK[0], 0.45, SACK[2]]], fov: [50, 40],
  },
  {
    id: "23 anak kecil di jalur", f0: 2160, f1: 2340, scene: "siang", xfade: 15,
    pos: [[0.2, 0.35, 1.2], [0.2, 0.6, 1.2]],
    look: [[0.0, 0.0, -2.2], (f) => off(A("anak", f), [0.0, 0.78, 0])], fov: [40, 36],
  },

  // ───────── HALAMAN PAGI (2340-3180) ─────────
  {
    id: "24 penyampaian jawaban", f0: 2340, f1: 2460, scene: "pagi", xfade: 15,
    pos: [[-4.5, 1.3, 0.0], [-4.3, 1.32, 0.1]], look: [[-1.25, 0.95, -1.5], [-1.25, 0.95, -1.5]], fov: [46, 44], subj: ["syan", "ayah"],
  },
  closeShot("25 senyum Syan", 2460, 2520, "pagi", "syan", FS, C([-3.45, 1.45, -0.65]), C([-3.2, 1.45, -0.7]), [24, 21], { dof: [0, 6] }),
  {
    id: "26 wibawa Syan", f0: 2520, f1: 2640, scene: "pagi",
    pos: [[-3.1, 0.55, 0.9], [-2.9, 0.62, 0.7]],
    look: [(f) => up(A("syan", f), 1.35), (f) => up(A("syan", f), 1.35)], fov: [36, 33], subj: ["syan"],
  },
  {
    id: "27 tatapan ke pintu", f0: 2640, f1: 2730, scene: "pagi",
    pos: [[-4.2, 1.4, 0.5], [-1.9, 1.38, 1.3]], look: [[-1.25, 1.35, -1.3], [-2.1, 1.3, -3.3]], fov: [38, 34],
  },
  {
    id: "28 satu garis pandang", f0: 2730, f1: 2850, scene: "pagi",
    pos: [[-1.5, 1.4, 2.0], [-0.9, 1.55, 4.6]], look: [[-1.8, 1.15, -3.0], [-1.8, 1.15, -3.0]], fov: [38, 42], subj: ["syan"],
  },
  {
    id: "29 komposisi seimbang", f0: 2850, f1: 2970, scene: "pagi",
    pos: [[0.0, 1.4, 4.8], [0.0, 1.5, 5.4]], look: [[0, 1.0, -1.3], [0, 1.0, -1.3]], fov: [46, 46], subj: ["syan", "tobaqoh"],
  },
  {
    id: "30 angin pagi", f0: 2970, f1: 3030, scene: "pagi",
    pos: [[0.0, 1.5, 5.4], [0.0, 1.5, 5.7]], look: [[0, 1.05, -1.3], [0, 1.05, -1.3]], fov: [46, 46], subj: ["syan", "tobaqoh"],
  },
  {
    id: "31 menjauh perlahan", f0: 3030, f1: 3150, scene: "pagi",
    pos: [[0.0, 1.5, 5.7], [0.0, 2.4, 11.5]], look: [[0, 1.0, -1.5], [0, 1.0, -1.5]], fov: [46, 44],
  },
  {
    id: "32 redup ke gelap", f0: 3150, f1: 3180, scene: "pagi",
    pos: [[0.0, 2.4, 11.5], [0.0, 2.45, 11.9]], look: [[0, 1.0, -1.5], [0, 1.0, -1.5]], fov: [44, 44],
  },
];

export const TOTAL_FRAMES = 3180;

export function shotIndexAt(f: number): number {
  for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i].f0 && f < SHOTS[i].f1) return i;
  return SHOTS.length - 1;
}

export const UNUSED = { AH, TH, SH };
