// "Syan dan Tobaqoh" (Wafaqa Syannun Tobaqah): toon.ts baru, 2D di Canvas2D, cel-shaded bertinta plum.
// Tokoh: syan, ayah, tobaqoh, pembawa (4 variasi, wajah diredam), anak. API sama dengan toon.ts lama (drawCharacter, Pose, Look, OUTFITS).
// Kanvas kartu 600x1000, telapak kaki di y = 975, 1 unit = 470 px (dewasa 1,7 = 800 px).
// Tinggi tiap tokoh dikunci ke angka naskah oleh fitScale(): syan 1,70 | ayah 1,65 | tobaqoh 1,51 | pembawa 1,62-1,70 | anak 1,05.
//
// ── CATATAN TAHAP 2 (spesifikasi lokasi hasil persetujuan desain; bukan kode dunia) ──────────────────────────────
// Palet pratinjau (pakai mekanika lights.ts: bayangan amb selalu ungu-biru, hangat lewat lampu, tanpa sepia):
//   malam (ruang dalam): amb [.30,.26,.50]  sunCol/lentera [1.2,.86,.50]  mist 0  vignette ~.5-.7  (kolam cahaya bertepi tegas 2 tingkat)
//   siang (jalan+gandum): amb [.50,.46,.72]  sunCol [1.35,.98,.58]  skyTop [.17,.36,.76]  skyHor [1,.80,.58]  mist 0 (tanpa kabut tebal)
//   pagi (halaman):       amb [.52,.50,.76]  sunCol [1.30,1.0,.64]  skyTop [.30,.52,.86]  skyHor [1,.86,.64]  matahari rendah kiri
// Ruang dalam (REVISI tata letak): DUA ruang terpisah oleh sekat dinding lumpur + tirai kain tenun setengah terbuka (celah ~0,8 m,
//   tirai tersibak ke kiri, tepi bawah bergoyang pelan). RUANG DALAM (kecil, ~3,0 x 2,4 m, kamera 0,9 m) berisi lentera di lantai:
//   Ayah dan Tobaqoh duduk berhadapan dekat lentera, berbisik. RUANG TAMU LUAR (di balik sekat, lebih redup, cahaya lentera hanya
//   menembus celah tirai sebagai sapuan hangat): Syan bersila sendiri di tikar tamu, merapikan lipatan jubah, tanpa ikut lingkaran
//   obrolan. Kamera 150-300 mundur dari bahu Tobaqoh, melewati celah tirai, ke Syan: sekat + tirai jadi bingkai depan, jarak 2,5-3 m
//   antara kedua ruang. Aturan bantal/tikar di bawah berlaku di kedua ruang. (Pratinjau lembar 5 memakai satu ruang; abaikan, ikuti catatan ini.)
// Ruang dalam: dimensi dasar 3,0 x 2,4 m, kamera 0,9 m. Tikar anyaman Y=0,02 (tebal 0,02, tepi bertinta). BANTAL SANDARAN: kotak tenun
//   tebal 0,16-0,20 m, alas di Y >= tikar + 0,02 (anti Z-fighting), tinggi 0,17-0,20, tepi bertinta. Lentera minyak di lantai di antara
//   ayah & Tobaqoh (api bergoyang pelan). Ambang pintu malam biru + bulan di dinding belakang kanan; relung + buyung di kiri;
//   3 balok palem di langit-langit. Bayangan raksasa tokoh jatuh di dinding belakang.
// Jalan & ladang: ladang gandum kiri (tinggi ~1,1 m, tanpa tinta, aSway + gust, bulir kecil), jalan berdebu di kanan dengan alur roda,
//   bayangan gandum jatuh ke jalan ungu-biru bertepi tegas, kerikil TANPA tinta, tugu batu & akasia BERTINTA, desa bata + kurma di cakrawala.
// Halaman pagi: rumah bata lumpur (parapet + 4 balok atap, pintu kayu sedikit terbuka berpendar hangat, jendela berterali, ambang batu),
//   buyung tanah liat, dinding rendah + kurma bertinta, tanah padat tersapu; bayangan tokoh panjang ke kanan-depan.
// Keranda: drawBier() = kartu terpisah; galah di BIER_POLE_Y harus tepat di atas bahu pembawa (pose prop:"keranda", view:"samping").
// Pembawa diredam (L.mute: dua titik mata). Gestur baru: kening, kibas, tenang, tautan. Aksi baru: bersila. Pose.bow untuk hormat.
// Catatan kompatibilitas: Who berganti (syan|ayah|tobaqoh|pembawa|anak); drawElephant* dihapus; cast.ts lama perlu disesuaikan.
export const CARD_W = 600;
export const CARD_H = 1000;
export const SOLE_Y = 975;
export const PX_PER_UNIT = 470;
export const ADULT_PX = 800;
export const INK = "#241726";

const HEAD_H = 229; // 3,5 tinggi kepala
const HEAD_W = HEAD_H / 0.94; // kepala bean
const LEG = HEAD_H * 1.4;
const LIMB = 15;
const LINE = 8;
const CX = 300;

export type View = "depan" | "serong" | "samping" | "belakang"; // serong & samping menghadap KANAN
export type Face =
  | "netral" | "tenang" | "senyum" | "fokus" | "terburu" | "yakin" | "kaget"
  | "takut" | "sakit" | "menyesal" | "sadar" | "sedih" | "berpikir" | "lega"
  | "khidmat" | "heran" | "menahan" | "mantap" | "kagum"
  | "kesal" | "jengkel" | "pasrah" | "tertegun" | "teduh" | "senyumTipis";
export type Action = "berdiri" | "jalan" | "lari" | "bersimpuh" | "bersila";
export type Who = "syan" | "ayah" | "tobaqoh" | "pembawa" | "anak";
export type Gesture = "turun" | "paha" | "jelaskan" | "buka" | "dada" | "tunjuk" | "kitab" | "kening" | "kibas" | "tenang" | "tautan";
export type Prop = "tongkat" | "tongkatBungkus" | "ankus" | "kitab" | "keranda"; // keranda: bahu terangkat memikul galah

export type Pose = {
  who: Who;
  variant?: number; // murid / warga: 0..7
  view: View;
  head?: View; // arah kepala bila beda dari badan (menoleh)
  action: Action;
  gesture?: Gesture;
  prop?: Prop;
  face: Face;
  talk?: number; // 0..1 bukaan mulut saat bicara
  flip?: boolean; // cermin: menghadap kiri
  phase?: number; // 0..1 siklus jalan / lari
  lean?: number; // derajat condong ke depan
  bow?: number; // 0..1 membungkuk hormat (dari depan: badan memendek + kepala turun)
  look?: number; // -1..1 lirikan
  blink?: boolean;
  dirt?: number; // 0..1 debu
  wind?: number; // -1..1 angin: ekor sorban & ujung jubah
  rim?: string; // cahaya tepi dalam, mis. "#ffcf9e"
};

export type Hat = "polos" | "imamah" | "lilit" | "taqiyah" | "kerudung" | "kain";
export type Look = {
  skin: string; hair: string; robe: string; inner: string; pants: string; shoes: string; accent: string;
  hat: Hat; hatColor: string; hatTrim: string;
  beard: 0 | 1 | 2 | 3; // tanpa, bayangan tipis, pendek, panjang
  beardColor: string;
  age: 0 | 1 | 2;
  hem: number; // panjang jubah dari pinggul (px)
  mute?: boolean; // wajah diredam: dua titik mata, tanpa alis & mulut (pembawa keranda)
  bag?: string; // tas selempang kulit (warna)
  hunch?: number; // 0..1 bahu membungkuk: kepala turun & condong
  veil?: number; // panjang tambahan kerudung ke dada (px)
  hatThick?: number; hatLow?: number; // sorban: tambah tebal lilitan (px) & turun ke alis (px); negatif = ramping
  fem?: boolean; // wajah lebih tirus & lembut: rahang sempit, bulu mata, alis ramping, bibir halus
  tail?: number; // panjang ujung kain sorban di tengkuk (0 = terselip, 1 = panjang)
  legK?: number; torsoK?: number; // proporsi anak: tungkai & badan lebih pendek
  longPants?: boolean; // celana panjang terlihat di bawah baju (musafir)
  cloak?: string; // selendang diagonal
  sash?: string; // ikat pinggang
  build: number;
  stand: number; sit: number; // tinggi dalam unit
  stride: number; bob: number;
  lean: { berdiri: number; jalan: number; lari: number; bersimpuh: number };
};

const base = (o: Partial<Look>): Look => ({
  skin: "#e0a77c", hair: "#2a1d24", robe: "#b5563a", inner: "#e9d3a8", pants: "#7b5a43", shoes: "#4c3426", accent: "#8c2d3a",
  hat: "polos", hatColor: "#efe6d2", hatTrim: "#c9a55a", beard: 0, beardColor: "#2a1d24", age: 0,
  hem: 250, build: 1, stand: 1.72, sit: 0.88, stride: 80, bob: 14,
  lean: { berdiri: 2, jalan: 4, lari: 15, bersimpuh: 3 },
  ...o,
});

export const OUTFITS: Record<Who, Look> = {
  // Syan: musafir cerdas, jubah indigo tua + sorban krem pasir + tas kulit selempang
  syan: base({
    skin: "#c9956a", hair: "#2a1d24", robe: "#27346e", inner: "#e8d6aa", pants: "#6b4a38", shoes: "#4a3022", accent: "#a8742c",
    hat: "lilit", hatColor: "#ead9ae", hatTrim: "#a8742c", beard: 1, beardColor: "#2a1d24", age: 0,
    hem: 252, sash: "#6e4326", bag: "#8a5430", hatThick: -7, tail: 0.5, build: 1.0, stand: 1.7, sit: 0.86, stride: 84, bob: 16,
    lean: { berdiri: 2, jalan: 4, lari: 14, bersimpuh: 3 },
  }),
  // Sang ayah: bahu bidang agak bungkuk, janggut kelabu, jubah terakota redup + sorban gelap
  ayah: base({
    skin: "#bf8a5e", hair: "#8d8691", robe: "#a45a3e", inner: "#d9c49a", pants: "#6b4a38", shoes: "#46301f", accent: "#5a3a2c",
    hat: "lilit", hatColor: "#3a303c", hatTrim: "#8a6a44", beard: 3, beardColor: "#aaa3ad", age: 2,
    hem: 246, sash: "#4a3326", build: 1.14, hunch: 1, hatThick: 13, hatLow: 2, tail: 0, stand: 1.65, sit: 0.84, stride: 66, bob: 11,
    lean: { berdiri: 7, jalan: 10, lari: 15, bersimpuh: 6 },
  }),
  // Tobaqoh: gamis hijau zaitun gelap, kerudung marun redup panjang sampai dada
  tobaqoh: base({
    skin: "#dcae82", hair: "#2a1d24", robe: "#4d5a2b", inner: "#cdbf94", pants: "#6b4a38", shoes: "#4a3022", accent: "#7b3340",
    hat: "kerudung", hatColor: "#7b3340", hatTrim: "#c4a362", beard: 0, age: 0, veil: 96, fem: true,
    hem: 300, build: 0.92, stand: 1.51, sit: 0.76, stride: 58, bob: 9,
    lean: { berdiri: 0, jalan: 2, lari: 10, bersimpuh: 0 },
  }),
  pembawa: base({ mute: true }),
  // anak kecil (kilas balik): kepala relatif besar, tunik mustar
  anak: base({
    skin: "#cf9a6c", hair: "#2a1d24", robe: "#c08a34", inner: "#efe2bd", pants: "#7b5a43", shoes: "#4c3426", accent: "#8c2d3a",
    hat: "taqiyah", hatColor: "#efe6d2", hatTrim: "#c9a55a", beard: 0, age: 0,
    hem: 168, build: 0.82, legK: 0.72, torsoK: 0.8, stand: 1.05, sit: 0.6, stride: 50, bob: 9,
    lean: { berdiri: 1, jalan: 3, lari: 12, bersimpuh: 2 },
  }),
};

// Empat pembawa keranda: jubah gelap redup, penutup kepala kusam, tinggi 95%-100% Syan, wajah diredam.
export const PEMBAWA_LOOKS: Look[] = [
  base({ mute: true, robe: "#3b3f55", hat: "lilit", hatColor: "#cfc6ae", hatTrim: "#a89c80", skin: "#c68f66", stand: 1.62, sit: 0.84, hem: 250 }),
  base({ mute: true, robe: "#4a4036", hat: "taqiyah", hatColor: "#d8cfb6", hatTrim: "#a89c80", skin: "#b57d58", beard: 1, beardColor: "#2a1d24", stand: 1.7, sit: 0.86, hem: 250, build: 1.04 }),
  base({ mute: true, robe: "#3f4c48", hat: "lilit", hatColor: "#c4bba4", hatTrim: "#988c72", skin: "#d49a70", beard: 2, beardColor: "#3a2a26", stand: 1.66, sit: 0.85, hem: 250 }),
  base({ mute: true, robe: "#524258", hat: "taqiyah", hatColor: "#cfc6ae", hatTrim: "#a89c80", skin: "#c28a63", stand: 1.68, sit: 0.85, hem: 250, build: 1.02 }),
];

export function lookOf(pose: Pose): Look {
  if (pose.who === "pembawa") return PEMBAWA_LOOKS[(pose.variant ?? 0) % PEMBAWA_LOOKS.length];
  return OUTFITS[pose.who];
}

type P = [number, number];
type Ctx = CanvasRenderingContext2D;

function shade(hex: string, k = 0.66): string {
  const n = parseInt(hex.slice(1), 16);
  // bayangan selalu digeser ke ungu-biru, tidak pernah ke cokelat
  const r = Math.round((n >> 16) * k * 0.94);
  const g = Math.round(((n >> 8) & 255) * k * 0.92);
  const b = Math.round(Math.min(255, (n & 255) * k * 1.1 + 16));
  return `rgb(${r},${g},${b})`;
}

/** Bentuk cel-shaded: siluet tinta digeser (3,4) px, warna dasar, satu bidang bayangan bertepi keras, garis tinta. */
export function cel(c: Ctx, color: string, path: (p: Path2D) => void, shadow?: (p: Path2D) => void, width = LINE, k = 0.66): void {
  const body = new Path2D();
  path(body);
  body.closePath();
  c.save();
  c.translate(3, 4);
  c.fillStyle = INK;
  c.strokeStyle = INK;
  c.lineWidth = width;
  c.fill(body);
  c.stroke(body);
  c.restore();
  c.fillStyle = color;
  c.fill(body);
  if (shadow) {
    const s = new Path2D();
    shadow(s);
    s.closePath();
    c.save();
    c.clip(body);
    c.fillStyle = shade(color, k);
    c.fill(s);
    c.restore();
  }
  c.strokeStyle = INK;
  c.lineWidth = width;
  c.stroke(body);
}

export function curve(c: Ctx, pts: P[], width: number, color = INK): void {
  c.beginPath();
  c.moveTo(...pts[0]);
  if (pts.length === 3) c.quadraticCurveTo(...pts[1], ...pts[2]);
  else pts.slice(1).forEach((p) => c.lineTo(...p));
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function dot(c: Ctx, [x, y]: P, r: number, color = INK): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

export const poly = (pts: P[]) => (p: Path2D) => {
  p.moveTo(...pts[0]);
  pts.slice(1).forEach((q) => p.lineTo(...q));
};

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

// ───────────────────────── wajah (mata + alis) ─────────────────────────

type Eye = "buka" | "tutup" | "senang" | "pejam"; // tutup = lengkung turun, pejam = > <
type FaceDef = {
  eye: Eye;
  lid: number; // 0..1 bukaan kelopak atas
  r?: number;
  pupil: number;
  look: [number, number];
  brow: [number, number]; // [ujung luar, ujung dalam] relatif pusat mata; negatif = naik
  browR?: [number, number]; // alis kanan layar (beda sisi = alis naik sebelah)
  sweat?: boolean;
};

export const FACES: Record<Face, FaceDef> = {
  netral: { eye: "buka", lid: 1, pupil: 9, look: [0.2, 0], brow: [-46, -46] },
  tenang: { eye: "buka", lid: 0.7, pupil: 9, look: [0.2, 0.1], brow: [-48, -55] },
  senyum: { eye: "senang", lid: 1, pupil: 9, look: [0, 0], brow: [-46, -54] },
  fokus: { eye: "buka", lid: 0.72, pupil: 8, look: [0.6, 0], brow: [-47, -32] },
  terburu: { eye: "buka", lid: 0.9, pupil: 7, look: [0.9, 0], brow: [-52, -30], sweat: true },
  yakin: { eye: "buka", lid: 0.7, pupil: 9, look: [0.5, -0.1], brow: [-52, -40], browR: [-62, -50] },
  kaget: { eye: "buka", lid: 1, r: 1.16, pupil: 5, look: [0, 0.2], brow: [-60, -68] },
  takut: { eye: "buka", lid: 1, r: 1.1, pupil: 5, look: [0, 0.8], brow: [-42, -70], sweat: true },
  sakit: { eye: "pejam", lid: 1, pupil: 9, look: [0, 0], brow: [-36, -58] },
  menyesal: { eye: "buka", lid: 0.55, pupil: 8, look: [0.1, 0.8], brow: [-34, -60] },
  sadar: { eye: "buka", lid: 1, pupil: 8, look: [0.3, 0.2], brow: [-44, -60] },
  sedih: { eye: "tutup", lid: 1, pupil: 9, look: [0, 0], brow: [-34, -58] },
  berpikir: { eye: "buka", lid: 0.85, pupil: 9, look: [-0.8, -0.7], brow: [-44, -44], browR: [-62, -56] },
  lega: { eye: "tutup", lid: 1, pupil: 9, look: [0, 0], brow: [-50, -56] },
  // baru untuk kisah ini
  khidmat: { eye: "buka", lid: 0.64, pupil: 8, look: [0.1, 0.8], brow: [-44, -58] }, // tatapan turun, tenang
  heran: { eye: "buka", lid: 1, r: 1.06, pupil: 8, look: [0.6, -0.15], brow: [-46, -38], browR: [-74, -62] }, // alis naik sebelah
  menahan: { eye: "buka", lid: 0.84, pupil: 8, look: [0.95, 0.05], brow: [-40, -56] }, // melirik ke gerbang, bibir ditekan
  mantap: { eye: "buka", lid: 0.8, pupil: 9, look: [0.4, 0], brow: [-50, -44], browR: [-52, -44] }, // lurus, berwibawa
  kagum: { eye: "senang", lid: 1, pupil: 9, look: [0, 0], brow: [-56, -66] }, // mata melengkung, alis terangkat lembut
  // baru: sang ayah & Tobaqoh
  kesal: { eye: "buka", lid: 0.78, pupil: 8, look: [0.7, 0], brow: [-62, -18] }, // alis bertaut rapat, rahang mengeras
  jengkel: { eye: "buka", lid: 0.86, pupil: 8, look: [0.8, -0.1], brow: [-68, -44], browR: [-80, -58] }, // alis naik tinggi, sudut bibir turun
  pasrah: { eye: "buka", lid: 0.5, pupil: 8, look: [0, 0.85], brow: [-30, -66] }, // bahu turun, napas panjang
  tertegun: { eye: "buka", lid: 0.6, pupil: 7, look: [0.7, 0], brow: [-44, -34] }, // mata menyipit kaku, bibir terkatup
  teduh: { eye: "buka", lid: 0.7, pupil: 9, look: [0.15, 0.15], brow: [-48, -60] },
  senyumTipis: { eye: "buka", lid: 0.72, pupil: 9, look: [0.2, 0.1], brow: [-49, -60], browR: [-52, -62] },
};

function drawEyes(c: Ctx, pose: Pose, L: Look, cy: number, view: View): void {
  const d = FACES[pose.face];
  const gap = HEAD_W * 0.26;
  const mid = CX + (view === "serong" ? 34 : 0);
  const y = cy + 12;
  const eyes: { x: number; side: number; sx: number }[] =
    view === "samping"
      ? [{ x: CX + 66, side: 1, sx: 0.8 }]
      : [
          { x: mid - gap / 2, side: -1, sx: 1 },
          { x: mid + gap / 2, side: 1, sx: view === "serong" ? 0.86 : 1 },
        ];
  if (L.mute) {
    for (const e of eyes) dot(c, [e.x + 4, y + 6], 7);
    return;
  }
  for (const e of eyes) {
    const R = 27 * (d.r ?? 1);
    const kind: Eye = pose.blink ? "tutup" : d.eye;
    if (kind === "buka") {
      const white = new Path2D();
      white.ellipse(e.x, y, R * e.sx, R, 0, 0, Math.PI * 2);
      const top = y + R - 2 * R * d.lid;
      c.save();
      c.beginPath();
      c.rect(e.x - 60, top, 120, 120);
      c.clip();
      c.fillStyle = "#fffaf2";
      c.fill(white);
      const lx = pose.look ?? d.look[0];
      dot(c, [e.x + lx * 10 * e.sx, y + d.look[1] * 10 + (1 - d.lid) * 8], d.pupil);
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.stroke(white);
      c.restore();
      if (d.lid < 1) {
        const half = Math.sqrt(Math.max(0, R * R - (top - y) ** 2)) * e.sx;
        curve(c, [[e.x - half - 2, top], [e.x + half + 2, top]], 8);
      }
    } else if (kind === "pejam") {
      curve(c, [[e.x + e.side * 22, y - 15], [e.x - e.side * 14, y], [e.x + e.side * 22, y + 15]], 9);
    } else {
      const k = kind === "senang" ? -1 : 1;
      curve(c, [[e.x - 23 * e.sx, y - k * 5], [e.x, y + k * 19], [e.x + 23 * e.sx, y - k * 5]], 9);
    }
    // kantung mata tipis untuk usia matang
    if (L.age >= 1) curve(c, [[e.x - 20 * e.sx, y + 36], [e.x, y + 42], [e.x + 20 * e.sx, y + 36]], 3.5);
    const [outer, inner] = e.side > 0 && d.browR ? d.browR : d.brow;
    if (L.fem) {
      // bulu mata lentik di sudut luar kelopak atas
      const topY = kind === "buka" ? y + R - 2 * R * d.lid : y - 4;
      const ox = e.x + e.side * R * e.sx * 0.78;
      curve(c, [[ox, topY + 4], [ox + e.side * 8, topY - 2], [ox + e.side * 15, topY - 11]], 5);
      curve(c, [[ox - e.side * 8, topY + 1], [ox + e.side * 1, topY - 6], [ox + e.side * 7, topY - 15]], 3.6);
      // alis ramping melengkung lembut
      curve(c, [[e.x + e.side * 24 * e.sx, y + outer + 2], [e.x + e.side * 2 * e.sx, y + (outer + inner) / 2 - 7], [e.x - e.side * 24 * e.sx, y + inner]], 6);
    } else
    cel(
      c,
      INK,
      poly([
        [e.x + e.side * 25 * e.sx, y + outer],
        [e.x - e.side * 24 * e.sx, y + inner - 6],
        [e.x - e.side * 26 * e.sx, y + inner + 6],
      ]),
      undefined,
      4,
    );
  }
  if (d.sweat) {
    const x = view === "samping" ? CX + 8 : mid - 88;
    cel(c, "#bfe6ff", (p) => {
      p.moveTo(x, y - 62);
      p.bezierCurveTo(x + 24, y - 30, x + 14, y - 14, x, y - 14);
      p.bezierCurveTo(x - 14, y - 14, x - 24, y - 30, x, y - 62);
    }, undefined, 5);
  }
}

// ───────────────────────── mulut ─────────────────────────

type Mouth =
  | "datar" | "tipis" | "lebar" | "tegas" | "gigit" | "miring" | "menganga" | "gemetar" | "meringis" | "turun" | "o"
  | "sedih" | "mikir" | "lega" | "kecil" | "tanya" | "tekan" | "mantap" | "hangat"
  | "geram" | "cemberut" | "hembus" | "senyumtipis";
export const MOUTHS: Record<Face, Mouth> = {
  netral: "datar", tenang: "tipis", senyum: "lebar", fokus: "tegas", terburu: "gigit", yakin: "miring", kaget: "menganga",
  takut: "gemetar", sakit: "meringis", menyesal: "turun", sadar: "o", sedih: "sedih", berpikir: "mikir", lega: "lega",
  khidmat: "kecil", heran: "tanya", menahan: "tekan", mantap: "mantap", kagum: "hangat",
  kesal: "geram", jengkel: "cemberut", pasrah: "hembus", tertegun: "tekan", teduh: "tipis", senyumTipis: "senyumtipis",
};
const MOUTH_IN = "#6a2436";
const TONGUE = "#d9696b";

function drawMouth(c: Ctx, pose: Pose, cy: number, view: View): void {
  const x = CX + (view === "samping" ? 72 : view === "serong" ? 38 : 0);
  const y = cy + 70;
  c.save();
  c.translate(x, y);
  c.scale(view === "samping" ? 0.78 : view === "serong" ? 0.92 : 1, 1);
  const soft = pose.who === "tobaqoh"; // garis bibir lebih halus
  const q = (a: P, b: P, d: P, w = 7) => curve(c, [a, b, d], soft ? w * 0.7 : w);
  const fill = (path: (p: Path2D) => void, inner: (() => void) | null = null) => {
    const m = new Path2D();
    path(m);
    m.closePath();
    c.fillStyle = MOUTH_IN;
    c.fill(m);
    if (inner) {
      c.save();
      c.clip(m);
      inner();
      c.restore();
    }
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.stroke(m);
  };
  const teeth = (top: number, h: number) => {
    c.fillStyle = "#fffaf2";
    c.fillRect(-50, top, 100, h);
  };
  const tongue = (ty: number) => {
    c.fillStyle = TONGUE;
    c.beginPath();
    c.ellipse(4, ty, 18, 11, 0, 0, Math.PI * 2);
    c.fill();
  };
  const kind = MOUTHS[pose.face];
  const talk = clamp(pose.talk ?? 0, 0, 1);
  const talkable = !["menganga", "o", "meringis", "gemetar", "gigit"].includes(kind);
  if (talk > 0.04 && talkable) {
    // bicara: celah mulut membuka sesuai talk, sudut mulut ikut suasana wajah
    const h = 6 + 30 * talk;
    const w = kind === "lebar" || kind === "hangat" ? 38 : 30;
    fill((p) => p.roundRect(-w / 2, -4, w, h, Math.min(14, h / 2 + 2)), () => { teeth(-6, Math.min(12, h * 0.45)); if (h > 20) tongue(h - 8); });
    if (kind === "lebar" || kind === "hangat") {
      q([-w / 2 - 8, -10], [-w / 2 - 4, -4], [-w / 2, 2], 4);
      q([w / 2 + 8, -10], [w / 2 + 4, -4], [w / 2, 2], 4);
    }
    c.restore();
    return;
  }
  switch (kind) {
    case "datar": q([-17, 0], [0, 4], [17, 0]); break;
    case "tipis": q([-21, -2], [0, 11], [21, -2]); break;
    case "kecil": q([-14, 1], [0, 8], [14, 1], 6); break;
    case "lebar":
      fill((p) => { p.moveTo(-33, -7); p.quadraticCurveTo(0, -1, 33, -7); p.bezierCurveTo(22, 30, -22, 30, -33, -7); }, () => { teeth(-12, 15); tongue(21); });
      break;
    case "hangat":
      // senyum tertutup hangat dengan lesung pipi
      q([-30, -6], [0, 19], [30, -6], 8);
      q([-36, -12], [-32, -8], [-31, -2], 4);
      q([36, -12], [32, -8], [31, -2], 4);
      break;
    case "tegas": q([-20, 3], [2, 6], [24, -5], 8); break;
    case "mantap":
      // bibir terbuka sedikit, sudut naik tipis: bicara mantap
      fill((p) => p.roundRect(-22, -4, 44, 17, 8), () => teeth(-6, 8));
      q([-30, -4], [-26, -2], [-22, 2], 4);
      q([30, -6], [26, -3], [22, 2], 4);
      break;
    case "tekan":
      // bibir ditekan rapat menahan diri, sudut turun, dagu berkerut
      q([-23, 3], [0, -1], [23, 3], 8);
      q([-27, 8], [-25, 4], [-23, 3], 4);
      q([27, 8], [25, 4], [23, 3], 4);
      curve(c, [[-9, 20], [0, 17], [9, 20]], 3.5);
      break;
    case "tanya":
      // heran bertanya: bibir terbuka kecil, miring ke satu sisi
      fill((p) => p.ellipse(7, 7, 13, 11, -0.25, 0, Math.PI * 2), () => teeth(-6, 6));
      q([-24, 2], [-14, -1], [-6, 3], 5);
      break;
    case "gigit":
      fill((p) => p.roundRect(-24, -8, 50, 21, 8), () => teeth(-12, 30));
      curve(c, [[-22, 3], [24, 2]], 4);
      break;
    case "miring": q([-23, 5], [8, 15], [27, -9], 8); q([24, -15], [31, -10], [33, -3], 5); break;
    case "menganga":
      fill((p) => p.ellipse(2, 8, 20, 27, 0.08, 0, Math.PI * 2), () => { teeth(-22, 12); tongue(31); });
      break;
    case "gemetar":
      fill((p) => { p.moveTo(-28, 9); p.quadraticCurveTo(-14, -12, 0, -2); p.quadraticCurveTo(14, -12, 28, 7); p.quadraticCurveTo(0, 24, -28, 9); }, () => tongue(19));
      break;
    case "meringis":
      fill((p) => { p.moveTo(-33, -3); p.quadraticCurveTo(0, -14, 33, -5); p.lineTo(27, 18); p.quadraticCurveTo(0, 9, -29, 20); }, () => teeth(-20, 45));
      q([-31, 8], [0, -1], [30, 7], 4);
      [-11, 11].forEach((dx) => curve(c, [[dx, -8], [dx, 12]], 3));
      break;
    case "turun": q([-20, 7], [0, -7], [20, 6]); break;
    case "geram":
      // gigi terkatup, rahang mengeras
      fill((p) => p.roundRect(-26, -5, 52, 20, 8), () => { teeth(-8, 22); [-13, 0, 13].forEach((dx) => curve(c, [[dx, -8], [dx, 16]], 2.5)); });
      q([-30, 6], [-27, 0], [-24, -4], 4);
      q([30, 6], [27, 0], [24, -4], 4);
      break;
    case "cemberut":
      // sudut bibir turun, bibir bawah maju
      q([-24, 9], [0, -8], [24, 9], 8);
      curve(c, [[-10, 20], [0, 24], [10, 20]], 3.5);
      break;
    case "hembus":
      // membuang napas: bibir membulat kecil
      fill((p) => p.ellipse(2, 6, 14, 9, 0, 0, Math.PI * 2));
      break;
    case "senyumtipis":
      q([-22, 1], [2, 11], [22, -5], 7);
      q([25, -9], [29, -6], [28, 0], 4);
      break;
    case "o": fill((p) => p.ellipse(0, 4, 10, 12, 0, 0, Math.PI * 2)); break;
    case "sedih": q([-24, 11], [0, -11], [24, 11]); break;
    case "mikir": q([-6, 4], [10, -3], [26, 1]); break;
    case "lega": q([-26, -4], [0, 17], [26, -4], 8); q([-31, -8], [-27, -5], [-26, 0], 4); q([31, -8], [27, -5], [26, 0], 4); break;
  }
  c.restore();
}

// ───────────────────────── kepala, rambut, janggut, penutup kepala ─────────────────────────

function headPath(cy: number, fem = false) {
  const jw = fem ? 0.93 : 1; // rahang/pipi lebih sempit
  const rx = HEAD_W / 2;
  const ry = HEAD_H / 2;
  return (p: Path2D) => {
    p.moveTo(CX, cy - ry);
    p.bezierCurveTo(CX + rx * 0.86, cy - ry, CX + rx * 1.13 * jw, cy + ry * 0.12, CX + rx * 0.74 * jw, cy + ry * 0.72);
    p.bezierCurveTo(CX + rx * 0.4 * jw, cy + ry * 1.09, CX - rx * 0.4 * jw, cy + ry * 1.09, CX - rx * 0.74 * jw, cy + ry * 0.72);
    p.bezierCurveTo(CX - rx * 1.13 * jw, cy + ry * 0.12, CX - rx * 0.86, cy - ry, CX, cy - ry);
  };
}

/** Rambut rapi bulat: terlihat di bawah penutup kepala (pelipis, tengkuk) atau saat tanpa penutup. */
function drawHair(c: Ctx, L: Look, view: View, cy: number): void {
  const t = cy - HEAD_H / 2;
  const Lx = CX - HEAD_W / 2;
  const R = CX + HEAD_W / 2;
  const shadowSide = poly([[CX + 30, t - 60], [R + 60, t - 40], [R + 60, cy + 130], [CX + 76, cy + 90]]);
  const crown = (p: Path2D, endY: number) => {
    p.moveTo(Lx + 2, endY);
    p.bezierCurveTo(Lx - 12, t - 8, CX - 55, t - 26, CX, t - 18);
    p.bezierCurveTo(CX + 70, t - 26, R + 12, t - 4, R - 2, endY);
  };
  if (view === "belakang") {
    cel(c, L.hair, (p) => {
      crown(p, cy + 22);
      p.bezierCurveTo(R - 18, cy + 92, CX + 40, cy + 92, CX, cy + 84);
      p.bezierCurveTo(CX - 40, cy + 92, Lx + 18, cy + 92, Lx + 2, cy + 22);
    }, shadowSide);
    curve(c, [[CX - 12, t + 26], [CX + 16, t + 14], [CX + 20, t + 46]], 6);
    return;
  }
  const shift = view === "serong" ? 26 : 0;
  if (view === "samping") {
    cel(c, L.hair, (p) => {
      p.moveTo(R - 12, t + 62);
      p.bezierCurveTo(R - 24, t - 6, CX + 20, t - 28, CX - 20, t - 16);
      p.bezierCurveTo(Lx - 4, t - 4, Lx - 14, cy + 30, Lx + 22, cy + 76);
      p.quadraticCurveTo(CX - 52, cy + 74, CX - 42, cy + 26);
      p.quadraticCurveTo(CX - 34, cy - 40, CX + 22, cy - 52);
      p.quadraticCurveTo(CX + 78, cy - 58, R - 12, t + 62);
    }, poly([[Lx - 30, t - 30], [CX - 52, t - 30], [CX - 66, cy + 100], [Lx - 30, cy + 100]]));
    return;
  }
  cel(c, L.hair, (p) => {
    crown(p, cy + 2);
    p.lineTo(R - 20, cy - 20);
    p.quadraticCurveTo(R - 24, t + 38, CX + 36 + shift, t + 34);
    p.quadraticCurveTo(CX + shift, t + 56, CX - 40 + shift, t + 38);
    p.quadraticCurveTo(Lx + 26, t + 52, Lx + 22, cy - 20);
  }, shadowSide);
}

/** Janggut: bayangan tipis (1), pendek (2), panjang sepanjang dada (3). Bercak kulit di mulut menjaga mulut terbaca. */
function drawBeard(c: Ctx, L: Look, view: View, cy: number): void {
  if (L.beard === 0 || view === "belakang") return;
  const t = view === "samping" ? 1 : view === "serong" ? 0.5 : 0;
  const rx = HEAD_W / 2;
  const sh = 74 * t;
  const X = (x: number) => Math.min(x + sh * Math.pow(clamp((x - (CX - rx)) / (2 * rx), 0, 1), 0.6), CX + rx * 0.9);
  if (L.beard === 1) {
    c.save();
    const clipP = new Path2D();
    headPath(cy, L.fem)(clipP);
    clipP.closePath();
    c.clip(clipP);
    c.globalAlpha = 0.42;
    c.fillStyle = L.beardColor;
    c.beginPath();
    c.moveTo(X(CX - rx - 10), cy + 14);
    c.quadraticCurveTo(X(CX), cy + 70, X(CX + rx + 10), cy + 14);
    c.lineTo(X(CX + rx + 10), cy + 200);
    c.lineTo(X(CX - rx - 10), cy + 200);
    c.closePath();
    c.fill();
    c.restore();
    return;
  }
  const len = L.beard === 3 ? 96 : 14;
  const wide = L.beard === 3 ? 12 : 2;
  const chin = L.beard === 2; // janggut pendek: hanya rahang & dagu, mulut tetap di atas kulit
  cel(c, L.beardColor, (p) => {
    p.moveTo(X(CX - rx + 8), cy + 2);
    p.bezierCurveTo(X(CX - rx + 0), cy + 44, X(CX - rx * 0.74 - wide), cy + 80, X(CX - rx * 0.7 - wide), cy + 96);
    p.bezierCurveTo(X(CX - rx * 0.62 - wide), cy + 118 + len * 0.6, X(CX - 34), cy + 128 + len, X(CX), cy + 126 + len);
    p.bezierCurveTo(X(CX + 34), cy + 128 + len, X(CX + rx * 0.62 + wide), cy + 118 + len * 0.6, X(CX + rx * 0.7 + wide), cy + 96);
    p.bezierCurveTo(X(CX + rx * 0.74 + wide), cy + 80, X(CX + rx - 0), cy + 44, X(CX + rx - 8), cy + 2);
    if (chin) {
      p.bezierCurveTo(X(CX + rx * 0.82), cy + 44, X(CX + 70), cy + 88, X(CX + 36), cy + 108);
      p.quadraticCurveTo(X(CX), cy + 100, X(CX - 36), cy + 108);
      p.bezierCurveTo(X(CX - 70), cy + 88, X(CX - rx * 0.82), cy + 44, X(CX - rx + 8), cy + 2);
    } else {
      p.bezierCurveTo(X(CX + rx * 0.78), cy + 46, X(CX + 46), cy + 54, X(CX + 22), cy + 62);
      p.quadraticCurveTo(X(CX), cy + 54, X(CX - 22), cy + 62);
      p.bezierCurveTo(X(CX - 46), cy + 54, X(CX - rx * 0.78), cy + 46, X(CX - rx + 8), cy + 2);
    }
  }, poly([[CX + 40, cy - 20], [CX + 220, cy - 20], [CX + 220, cy + 300], [CX + 62, cy + 300]]), 7, 0.62);
}

type HatCtx = { c: Ctx; L: Look; view: View; cy: number; wind: number };

const hatBox = (cy: number) => ({ t: cy - HEAD_H / 2, Lx: CX - HEAD_W / 2, R: CX + HEAD_W / 2, torsoTop: cy + HEAD_H / 2 - 20 });

/** Bagian yang jatuh di belakang kepala: ekor sorban. Digambar sebelum kepala (kecuali dari belakang). */
function drawHatTail(h: HatCtx, after: boolean): void {
  const { c, L, view, cy, wind } = h;
  if (L.hat !== "imamah" && L.hat !== "lilit" && L.hat !== "kain") return;
  const tk = L.tail ?? 1;
  if (tk <= 0) return;
  const { t, Lx, R, torsoTop } = hatBox(cy);
  const back = view === "belakang";
  if (back !== after) return;
  const trim = L.hatTrim;
  if (back) {
    const sway = wind * 26;
    const wd = L.hat === "imamah" ? 44 : 30;
    cel(c, L.hatColor, (p) => {
      p.moveTo(CX - wd / 2 + 6, t + 70);
      p.quadraticCurveTo(CX - wd / 2 - 4 + sway * 0.4, torsoTop + 10, CX - wd / 2 + sway, torsoTop + 10 + 100 * tk);
      p.lineTo(CX + wd / 2 + sway, torsoTop + 4 + 100 * tk);
      p.quadraticCurveTo(CX + wd / 2 + 6 + sway * 0.4, torsoTop + 10, CX + wd / 2 - 4, t + 70);
    }, poly([[CX + 4, t], [CX + 100, t], [CX + 100, torsoTop + 200], [CX + 8, torsoTop + 200]]), 7, 0.7);
    curve(c, [[CX - wd / 2 + sway + 2, torsoTop + 2 + 90 * tk], [CX + wd / 2 + sway - 2, torsoTop - 2 + 90 * tk]], 5, trim);
    return;
  }
  const off = view === "samping" ? 30 : view === "serong" ? 12 : 0;
  const tipX = Lx - 16 - wind * 70 + off * 0.4;
  const tipY = torsoTop + 96 * tk;
  cel(c, L.hatColor, (p) => {
    p.moveTo(Lx + 22, t + 40);
    p.quadraticCurveTo(Lx - 40 - wind * 30, t + 120, tipX - 6, tipY - 8);
    p.lineTo(tipX + 40, tipY + 4);
    p.quadraticCurveTo(Lx + 6, t + 140, Lx + 54, t + 76);
  }, undefined, 7);
}

function drawHat(h: HatCtx): void {
  const { c, L, view, cy } = h;
  if (L.hat === "polos") return;
  const { t, Lx, R } = hatBox(cy);
  const sh = view === "samping" ? 12 : view === "serong" ? 8 : 0;
  const back = view === "belakang";
  c.save();
  c.translate(sh, 0);
  const ext = L.veil ?? 0;
  const rightShade = (x0 = CX + 6) => poly([[x0, t - 80], [R + 90, t - 80], [R + 90, cy + 220 + ext], [x0 + 24, cy + 220 + ext]]);
  if (L.hat === "imamah") {
    cel(c, L.hatColor, (p) => {
      p.moveTo(Lx - 6, t + 66);
      p.bezierCurveTo(Lx - 40, t + 6, CX - 92, t - 72, CX + 4, t - 68);
      p.bezierCurveTo(CX + 98, t - 72, R + 40, t + 6, R + 6, t + 66);
      p.bezierCurveTo(R - 6, t + 82, CX + 60, t + 70, CX, t + 56);
      p.bezierCurveTo(CX - 60, t + 70, Lx + 6, t + 82, Lx - 6, t + 66);
    }, rightShade(), 9, 0.8);
    // lilitan melingkar
    curve(c, [[Lx - 10, t + 40], [CX - 6, t - 24], [R + 10, t + 36]], 5);
    curve(c, [[Lx + 4, t + 56], [CX, t + 4], [R - 2, t + 54]], 5);
    curve(c, [[Lx + 30, t + 4], [CX - 20, t - 40], [CX + 40, t - 62]], 4.5);
    curve(c, [[CX + 30, t - 50], [CX + 70, t - 6], [R + 6, t + 18]], 4.5);
    // pita pinggir bawah
    curve(c, [[Lx - 2, t + 62], [CX, t + 52], [R + 2, t + 62]], 7, L.hatTrim);
  } else if (L.hat === "lilit" || L.hat === "kain") {
    const tall = L.hat === "lilit" ? 44 : 30;
    const th = L.hatThick ?? 0, lo = L.hatLow ?? 0;
    cel(c, L.hatColor, (p) => {
      p.moveTo(Lx + 2 - th, t + 60 + lo);
      p.bezierCurveTo(Lx - 18 - th, t + 6, CX - 74 - th, t - tall - 4 - th * 0.5, CX + 6, t - tall - th * 0.5);
      p.bezierCurveTo(CX + 82 + th, t - tall - 4 - th * 0.5, R + 18 + th, t + 6, R - 2 + th, t + 60 + lo);
      p.bezierCurveTo(R - 14 + th, t + 76 + lo, CX + 50, t + 66 + lo, CX, t + 58 + lo);
      p.bezierCurveTo(CX - 50, t + 66 + lo, Lx + 14 - th, t + 76 + lo, Lx + 2 - th, t + 60 + lo);
    }, (p) => {
      // lipatan lilitan sebagai bidang bayangan miring + sisi kanan
      [[-90, 40], [-20, 70], [50, 100]].forEach(([x0, w]) => {
        p.moveTo(CX + x0, t + 80);
        p.lineTo(CX + x0 + w, t + 80);
        p.lineTo(CX + x0 + w + 70, t - 70);
        p.lineTo(CX + x0 + 70, t - 70);
        p.closePath();
      });
    }, 8, 0.86);
    curve(c, [[Lx + 6 - th, t + 52 + lo], [CX, t + 38 + lo], [R - 6 + th, t + 52 + lo]], 5);
    if (th > 6) {
      // lilitan tebal: dua lapis tambahan yang membulat
      curve(c, [[Lx - th, t + 30], [CX - 10, t - tall - th * 0.3 + 18], [R + th, t + 30]], 5);
      curve(c, [[Lx + 2 - th, t + 44 + lo * 0.5], [CX, t + 14], [R - 2 + th, t + 44 + lo * 0.5]], 4.5);
    }
    curve(c, [[Lx + 22, t + 22], [CX - 10, t - tall + 12], [CX + 50, t - tall + 4]], 4.5);
    curve(c, [[Lx - 2 - th, t + 64 + lo], [CX, t + 54 + lo], [R + 2 + th, t + 64 + lo]], 6, L.hatTrim);
    if (L.hat === "kain" && !back) {
      // simpul kain di pelipis
      cel(c, L.hatColor, (p) => p.ellipse(CX + 70, t + 50, 22, 17, -0.5, 0, Math.PI * 2), undefined, 6);
      cel(c, L.hatColor, poly([[CX + 78, t + 58], [CX + 104, t + 96], [CX + 84, t + 100], [CX + 66, t + 64]]), undefined, 5);
    }
  } else if (L.hat === "taqiyah") {
    cel(c, L.hatColor, (p) => {
      p.moveTo(Lx + 12, t + 60);
      p.bezierCurveTo(Lx + 4, t - 4, CX - 64, t - 30, CX, t - 26);
      p.bezierCurveTo(CX + 64, t - 30, R - 4, t - 4, R - 12, t + 60);
      p.quadraticCurveTo(CX, t + 76, Lx + 12, t + 60);
    }, rightShade(CX + 16), 8, 0.8);
    [-1, 0, 1].forEach((k) => curve(c, [[CX + k * 46, t - 14 + Math.abs(k) * 12], [CX + k * 58, t + 22], [CX + k * 60, t + 60 - Math.abs(k) * 2]], 3.5, L.hatTrim));
    curve(c, [[Lx + 12, t + 58], [CX, t + 72], [R - 12, t + 58]], 7, L.hatTrim);
  } else if (L.hat === "kerudung" && view === "samping") {
    // profil: kain menutup telinga & belakang kepala, tepi depan jatuh di depan telinga; wajah terbuka penuh
    cel(c, L.hatColor, (p) => {
      p.moveTo(CX + 94, t + 42);
      p.bezierCurveTo(CX + 90, t - 20, CX + 30, t - 34, CX - 30, t - 30);
      p.bezierCurveTo(CX - 104, t - 26, CX - 140, cy + 10, CX - 126, cy + 100);
      p.bezierCurveTo(CX - 122, cy + 126, CX - 112, cy + 146 + ext, CX - 108, cy + 150 + ext);
      p.quadraticCurveTo(CX - 20, cy + 186 + ext, CX + 62, cy + 150 + ext);
      p.bezierCurveTo(CX + 66, cy + 132, CX + 56, cy + 126, CX + 36, cy + 112);
      p.bezierCurveTo(CX - 26, cy + 92, CX - 36, cy + 30, CX - 14, cy - 34);
      p.bezierCurveTo(CX + 8, t + 56, CX + 60, t + 42, CX + 94, t + 42);
    }, rightShade(CX + 30), 8, 0.7);
    // lipatan kain jatuh dari belakang kepala ke bahu (searah gravitasi, tidak melingkar)
    curve(c, [[CX - 70, cy - 10], [CX - 92, cy + 70], [CX - 84, cy + 144 + ext * 0.5]], 4.5);
    curve(c, [[CX - 30, cy + 50], [CX - 40, cy + 110], [CX - 22, cy + 160 + ext * 0.6]], 4);
    curve(c, [[CX - 104, cy + 146 + ext], [CX - 20, cy + 176 + ext], [CX + 58, cy + 146 + ext]], 7, L.hatTrim);
  } else if (L.hat === "kerudung") {
    const open = !back;
    const hs = view === "samping" ? 24 : view === "serong" ? 12 : 0;
    const n = L.fem ? 11 : 0; // bingkai wajah lebih sempit
    cel(c, L.hatColor, (p) => {
      p.moveTo(CX, t - 26);
      p.bezierCurveTo(R + 30, t - 28, R + 54, cy + 30, R + 14 - ext * 0.12, cy + 150 + ext);
      p.quadraticCurveTo(CX, cy + 186 + ext, Lx - 14 + ext * 0.12, cy + 150 + ext);
      p.bezierCurveTo(Lx - 54, cy + 30, Lx - 30, t - 28, CX, t - 26);
      if (open) {
        // lubang wajah, arah putar berlawanan agar berlubang
        p.moveTo(CX + hs, t + 44);
        p.bezierCurveTo(Lx + 18 + n + hs, t + 46, Lx + 8 + n + hs, cy + 26, Lx + 42 + n + hs, cy + 90);
        p.bezierCurveTo(Lx + 70 + n + hs, cy + 124, CX - 22 + hs, cy + 127, CX + hs, cy + 127);
        p.bezierCurveTo(CX + 22 + hs, cy + 127, R - 70 - n + hs, cy + 124, R - 42 - n + hs, cy + 90);
        p.bezierCurveTo(R - 8 - n + hs, cy + 26, R - 18 - n + hs, t + 46, CX + hs, t + 44);
      }
    }, rightShade(CX + 30), 8, 0.7);
    curve(c, [[Lx - 22, cy + 120], [CX, cy + 158], [R + 22, cy + 120]], 5);
    // kain jatuh lembut dari bingkai wajah ke bahu
    curve(c, [[Lx - 4, cy + 36], [Lx - 18, cy + 96], [Lx + 2, cy + 146 + ext * 0.3]], 4);
    curve(c, [[R + 4, cy + 36], [R + 18, cy + 96], [R - 2, cy + 146 + ext * 0.3]], 4);
    if (ext > 0) {
      // lipatan kain panjang di dada + tepi bawah berpita
      curve(c, [[CX - 40, cy + 150], [CX - 56, cy + 150 + ext * 0.7]], 4.5);
      curve(c, [[CX + 46, cy + 150], [CX + 62, cy + 150 + ext * 0.7]], 4.5);
      curve(c, [[Lx + 4 + ext * 0.12, cy + 138 + ext], [CX, cy + 176 + ext], [R - 4 - ext * 0.12, cy + 138 + ext]], 7, L.hatTrim);
    }
    curve(c, [[CX - 120, t - 4], [CX - 60, t + 10], [CX - 20, t + 40]], 4.5);
    // tampak belakang: hanya kain kerudung (tanpa wajah), dengan sambungan lipatan di tengah
    if (!open) curve(c, [[CX + 2, t + 4], [CX + 6, cy + 100], [CX + 2, cy + 140 + ext * 0.7]], 4.5);
  }
  c.restore();
}

function drawHead(c: Ctx, pose: Pose, L: Look, cy: number, view: View): void {
  const back = view === "belakang";
  const wind = pose.wind ?? 0;
  const hc: HatCtx = { c, L, view, cy, wind };
  drawHatTail(hc, false);
  const ear = (x: number) => cel(c, L.skin, (p) => p.ellipse(x, cy + 24, 17, 23, 0, 0, Math.PI * 2), undefined, 6);
  if (view === "depan" || back) [-1, 1].forEach((s) => ear(CX + s * (HEAD_W / 2 - 4)));
  if (view === "serong") ear(CX - HEAD_W / 2 + 6);
  const shadow = (p: Path2D) => {
    p.moveTo(CX + 74, cy - 130);
    p.bezierCurveTo(CX + 112, cy - 20, CX + 74, cy + 92, CX - 36, cy + 128);
    p.lineTo(CX + 170, cy + 140);
    p.lineTo(CX + 170, cy - 130);
  };
  cel(c, L.skin, headPath(cy, L.fem), shadow, 9);
  if (!back) {
    drawBeard(c, L, view, cy);
    drawEyes(c, pose, L, cy, view);
    if (!L.mute) drawMouth(c, pose, cy, view);
  }
  if (L.hat === "polos" || L.hat === "taqiyah" || L.hat === "lilit" || L.hat === "kain" || L.hat === "imamah" || back) drawHair(c, L, view, cy);
  drawHat(hc);
  drawHatTail(hc, true);
  if (view === "samping" && L.hat !== "kerudung") ear(CX - 28);
  const dirt = pose.dirt ?? 0;
  if (dirt > 0 && !back) {
    c.save();
    c.globalAlpha = Math.min(1, dirt) * 0.6;
    c.fillStyle = "#8a6a4c";
    const x = view === "samping" ? CX + 38 : CX - 66;
    c.beginPath();
    c.ellipse(x, cy + 44, 22, 11, -0.4, 0, Math.PI * 2);
    c.fill();
    dot(c, [x + 26, cy + 58], 5, "#8a6a4c");
    c.restore();
  }
}

// ───────────────────────── badan ─────────────────────────

let curView: View = "depan"; // dipakai sepatu: tampak belakang menggambar tumit
let massOnly = false; // true saat membuat masker cahaya tepi (kepala + badan saja)

function limb(c: Ctx, a: P, joint: P, b: P, width = LIMB, color = INK): void {
  curve(c, [a, [2 * joint[0] - (a[0] + b[0]) / 2, 2 * joint[1] - (a[1] + b[1]) / 2], b], width, color);
}

function shoe(c: Ctx, L: Look, x: number, y: number, dir: number, angle = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  if (dir === 0 && curView === "belakang") {
    // tumit & sisi belakang sepatu (bukan ujung depan)
    cel(c, L.shoes, (p) => p.ellipse(0, -13, 25, 15, 0, 0, Math.PI * 2), undefined, 7);
    curve(c, [[-19, -4], [0, -1], [19, -4]], 5, "#8a6a4c");
  } else if (dir === 0) {
    cel(c, L.shoes, (p) => p.ellipse(0, -13, 29, 15, 0, 0, Math.PI * 2), undefined, 7);
  } else {
    c.scale(dir, 1);
    cel(c, L.shoes, (p) => {
      p.moveTo(-20, -2);
      p.quadraticCurveTo(-24, -30, 2, -29);
      p.quadraticCurveTo(48, -24, 46, -8);
      p.quadraticCurveTo(44, 0, 30, 0);
      p.lineTo(-14, 0);
    }, undefined, 7);
  }
  c.restore();
}

/** Tungkai tongkat bertinta; musafir & pawang memakai celana panjang tipis terlihat di bawah baju. */
function leg(c: Ctx, L: Look, hip: P, knee: P, foot: P, dir: number): void {
  if (massOnly) return;
  const ankle: P = [foot[0], foot[1] - 20];
  if (L.longPants) {
    limb(c, hip, knee, ankle, 40, INK);
    limb(c, hip, knee, ankle, 27, L.pants);
    curve(c, [[ankle[0] - 3, ankle[1] - 24], [ankle[0], ankle[1] - 2]], 33, INK);
    curve(c, [[ankle[0] - 3, ankle[1] - 24], [ankle[0], ankle[1] - 2]], 22, L.hatTrim);
  } else limb(c, hip, knee, ankle);
  shoe(c, L, foot[0], foot[1], dir);
}

type Arm = { from: P; elbow: P; hand: P; front: boolean };

/** Lengan berjubah: lengan baju menutup hampir seluruh lengan, tangan titik tinta. */
function arm(c: Ctx, L: Look, a: Arm): void {
  if (massOnly) return;
  const end: P = [a.elbow[0] + (a.hand[0] - a.elbow[0]) * 0.66, a.elbow[1] + (a.hand[1] - a.elbow[1]) * 0.66];
  limb(c, a.from, a.elbow, a.hand);
  limb(c, a.from, a.elbow, end, 46, INK);
  limb(c, a.from, a.elbow, end, 31, L.robe);
  dot(c, a.hand, 17);
}

type Skirt = { front: number; back: number; hemY: number };

function drawRobe(c: Ctx, pose: Pose, L: Look, hip: number, tl: number, sk: Skirt | null, view: View): void {
  const top = hip - tl;
  const narrow = view === "samping" ? 0.7 : view === "serong" ? 0.9 : 1;
  const w = 76 * narrow * L.build;
  const ww = w * 0.98;
  const hemW = (84 + L.hem * 0.14) * narrow * L.build;
  const hemY = sk ? sk.hemY : hip + 14;
  const jacket = (p: Path2D) => {
    p.moveTo(CX - w + 12, top + 6);
    p.quadraticCurveTo(CX, top - 16, CX + w - 12, top + 6);
    p.quadraticCurveTo(CX + w + 6, top + 22, CX + w + 2, top + 74);
    if (sk) {
      const hr = CX + hemW + sk.front;
      const hl = CX - hemW + sk.back;
      p.quadraticCurveTo(CX + ww + 8, hip + 20, hr, hemY);
      p.quadraticCurveTo((hr + hl) / 2, hemY + 16, hl, hemY);
      p.quadraticCurveTo(CX - ww - 8, hip + 20, CX - w - 2, top + 74);
    } else {
      p.quadraticCurveTo(CX + ww + 6, hip - 30, CX + ww + 8, hemY);
      p.quadraticCurveTo(CX, hemY + 12, CX - ww - 8, hemY);
      p.quadraticCurveTo(CX - ww - 6, hip - 30, CX - w - 2, top + 74);
    }
    p.quadraticCurveTo(CX - w - 6, top + 22, CX - w + 12, top + 6);
  };
  cel(c, L.robe, jacket, poly([[CX + w * 0.38, top - 20], [CX + 200, top - 20], [CX + 200, hemY + 40], [CX + w * 0.62 + (sk ? hemW * 0.18 : 0), hemY + 40]]), 9);

  const mid = CX + (view === "serong" ? 22 : view === "samping" ? w - 12 : 0);
  if (view === "belakang") {
    curve(c, [[CX - 44, top + 26], [CX, top + 40], [CX + 44, top + 26]], 6); // lengkung bahu belakang, tanpa belahan depan
  } else if (view !== "samping") {
    cel(c, L.inner, poly([[mid - 32, top + 2], [mid + 32, top + 2], [mid + 3, top + 90]]), undefined, 6);
    curve(c, [[mid + 3, top + 88], [mid + 1, hemY - 4]], 15);
    curve(c, [[mid + 3, top + 88], [mid + 1, hemY - 4]], 7, L.hat === "polos" || L.hat === "kerudung" ? L.inner : L.hatTrim);
    curve(c, [[mid - 32, top + 2], [mid - 26, top + 54], [mid + 3, top + 90]], 6);
    curve(c, [[mid + 32, top + 2], [mid + 26, top + 54], [mid + 3, top + 90]], 6);
  } else {
    curve(c, [[mid - 4, top + 14], [mid + 4, top + 80], [CX + hemW * 0.7, hemY - 4]], 5);
  }
  if (sk) {
    // lipatan kain dan pita hiasan pinggir bawah
    curve(c, [[CX - hemW * 0.28, hip + 26], [CX - hemW * 0.42 + sk.back * 0.3, hemY - 10]], 5);
    curve(c, [[CX + hemW * 0.34, hip + 30], [CX + hemW * 0.5 + sk.front * 0.3, hemY - 8]], 5);
    const hr = CX + hemW + sk.front, hl = CX - hemW + sk.back;
    curve(c, [[hl + 6, hemY - 20], [(hr + hl) / 2, hemY - 6], [hr - 6, hemY - 20]], 8, L.hat === "polos" || L.hat === "kerudung" ? shade(L.robe, 0.82) : L.hatTrim);
  }
  if (L.sash) {
    curve(c, [[CX - ww - 6, hip - 22], [CX, hip - 8], [CX + ww + 6, hip - 22]], 30);
    curve(c, [[CX - ww - 4, hip - 22], [CX, hip - 8], [CX + ww + 4, hip - 22]], 21, L.sash);
    if (view !== "belakang") {
      const kx = CX + ww * 0.45;
      cel(c, L.sash, poly([[kx - 6, hip - 8], [kx + 24, hip + 46], [kx + 4, hip + 52], [kx - 18, hip + 4]]), undefined, 5);
      cel(c, L.sash, (p) => p.ellipse(kx, hip - 8, 17, 14, 0.3, 0, Math.PI * 2), undefined, 5);
    }
  }
}

/** Tas kulit selempang (Syan): tali diagonal + kantong di pinggul. */
function drawBag(c: Ctx, L: Look, hip: number, tl: number, view: View, sit = false): void {
  if (!L.bag) return;
  const dy = sit ? -62 : 0; // duduk: kantong bertumpu di atas gundukan jubah
  const top = hip - tl;
  const narrow = view === "samping" ? 0.7 : view === "serong" ? 0.9 : 1;
  const w = 76 * narrow * L.build;
  const col = L.bag;
  const strap = (pts: P[]) => { curve(c, pts, 17, INK); curve(c, pts, 9, col); };
  const pouch = (x: number, y: number, flip = 1) => {
    cel(c, col, (p) => { p.roundRect(x - 34, y, 68, 60, 10); }, poly([[x + 6 * flip, y - 10], [x + 90, y - 10], [x + 90, y + 80], [x + 6 * flip, y + 80]]), 7, 0.7);
    curve(c, [[x - 32, y + 16], [x, y + 28 + 6], [x + 32, y + 16]], 4);
    dot(c, [x, y + 34], 6, "#d8b24a");
  };
  if (view === "samping") {
    strap([[CX - 4, top + 6], [CX - 18, top + 90], [CX - 8, hip + 30 + dy]]);
    pouch(CX - 6, hip + 20 + dy);
  } else if (view === "belakang") {
    strap([[CX + w - 10, top + 6], [CX, top + 90], [CX - w + 4, hip + 36 + dy]]);
    pouch(CX - w + 6, hip + 34 + dy, -1);
  } else {
    strap([[CX - w + 18, top + 4], [CX + 4, top + 96], [CX + w - 6, hip + 36 + dy]]);
    pouch(CX + w - 14, hip + 34 + dy);
  }
}

/** Selendang diagonal. */
function drawCloak(c: Ctx, L: Look, hip: number, tl: number, view: View): void {
  if (!L.cloak) return;
  const top = hip - tl;
  const narrow = view === "samping" ? 0.7 : view === "serong" ? 0.9 : 1;
  const w = 76 * narrow * L.build;
  const col = L.cloak;
  const sh = poly([[CX + w * 0.2, top - 30], [CX + 200, top - 30], [CX + 200, top + 260], [CX + w * 0.5, top + 260]]);
  if (view === "belakang") {
    cel(c, col, (p) => {
      p.moveTo(CX - w + 6, top + 4);
      p.quadraticCurveTo(CX, top - 14, CX + w - 6, top + 4);
      p.lineTo(CX + w + 4, top + 150);
      p.quadraticCurveTo(CX + w * 0.5, top + 176, CX, top + 156);
      p.quadraticCurveTo(CX - w * 0.5, top + 140, CX - w - 4, top + 156);
    }, sh, 8, 0.7);
    curve(c, [[CX - 20, top + 30], [CX - 14, top + 140]], 4.5);
    curve(c, [[CX + 30, top + 30], [CX + 36, top + 150]], 4.5);
  } else if (view === "samping") {
    cel(c, col, (p) => {
      p.moveTo(CX - w + 2, top + 2);
      p.quadraticCurveTo(CX - 10, top - 12, CX + 16, top + 10);
      p.lineTo(CX + 6, top + 142);
      p.quadraticCurveTo(CX - w * 0.5, top + 170, CX - w - 8, top + 150);
    }, undefined, 8, 0.7);
    curve(c, [[CX - 12, top + 30], [CX - 6, top + 128]], 4.5);
  } else {
    cel(c, col, (p) => {
      p.moveTo(CX - w + 4, top + 6);
      p.quadraticCurveTo(CX - w + 40, top - 12, CX - w + 82, top - 2);
      p.lineTo(CX + w + 6, top + 128);
      p.lineTo(CX + w - 6, top + 186);
      p.quadraticCurveTo(CX + w * 0.2, top + 150, CX - w * 0.4, top + 84);
      p.quadraticCurveTo(CX - w - 2, top + 62, CX - w + 4, top + 6);
    }, sh, 8, 0.7);
    // rumbai ujung selendang
    [-14, -4, 6, 16].forEach((d, i) => curve(c, [[CX + w - 18 + d, top + 180], [CX + w - 20 + d * 1.3, top + 206 - i]], 4.5, INK));
    curve(c, [[CX - w + 50, top + 22], [CX + w * 0.1, top + 102]], 4.5);
  }
}

/** Gundukan jubah bersimpuh yang menutup kaki; duduk di atas tumit. */
function drawMound(c: Ctx, L: Look, hip: number, view: View, cross = false): void {
  const base2 = SOLE_Y - 2;
  const col = L.robe;
  const bd = L.build;
  const sh = (x0: number) => poly([[x0, hip - 40], [CX + 260, hip - 40], [CX + 260, base2 + 20], [x0 + 20, base2 + 20]]);
  if (view === "samping") {
    cel(c, col, (p) => {
      p.moveTo(CX - 82 * bd, hip - 14);
      p.bezierCurveTo(CX - 128 * bd, hip + 6, CX - 134 * bd, base2 - 26, CX - 118 * bd, base2);
      p.lineTo(CX + 154, base2);
      p.bezierCurveTo(CX + 184, base2 - 4, CX + 192, base2 - 56, CX + 156, base2 - 64);
      p.bezierCurveTo(CX + 116, hip + 26, CX + 56, hip + 2, CX + 44, hip - 34);
    }, sh(CX + 70), 9);
    curve(c, [[CX - 30, hip + 6], [CX + 20, hip + 40], [CX + 110, base2 - 52]], 5);
    curve(c, [[CX - 96 * bd, base2 - 40], [CX - 70, base2 - 28], [CX - 40, base2 - 34]], 5);
  } else if (view === "serong") {
    cel(c, col, (p) => {
      p.moveTo(CX - 74 * bd, hip - 14);
      p.bezierCurveTo(CX - 120 * bd, hip + 8, CX - 126 * bd, base2 - 26, CX - 104 * bd, base2);
      p.lineTo(CX + 150, base2);
      p.bezierCurveTo(CX + 182, base2 - 6, CX + 190, base2 - 60, CX + 150, base2 - 70);
      p.bezierCurveTo(CX + 120, hip + 18, CX + 80 * bd, hip - 2, CX + 74 * bd, hip - 18);
    }, sh(CX + 60), 9);
    curve(c, [[CX + 10, hip + 4], [CX + 50, hip + 44], [CX + 120, base2 - 52]], 5);
    curve(c, [[CX - 60, hip + 20], [CX - 70, base2 - 40]], 5);
  } else if (view === "belakang") {
    cel(c, col, (p) => {
      p.moveTo(CX - 80 * bd, hip - 14);
      p.bezierCurveTo(CX - 140 * bd, hip + 6, CX - 150 * bd, base2 - 30, CX - 124 * bd, base2);
      p.lineTo(CX + 124 * bd, base2);
      p.bezierCurveTo(CX + 150 * bd, base2 - 30, CX + 140 * bd, hip + 6, CX + 80 * bd, hip - 14);
    }, sh(CX + 24), 9);
    curve(c, [[CX, hip + 8], [CX + 4, base2 - 8]], 5);
    curve(c, [[CX - 70 * bd, hip + 24], [CX - 96 * bd, base2 - 22]], 5);
    curve(c, [[CX + 60 * bd, hip + 24], [CX + 90 * bd, base2 - 22]], 5);
  } else {
    const half = 150 * bd * (cross ? 1.2 : 1);
    cel(c, col, (p) => {
      p.moveTo(CX - 80 * bd, hip - 14);
      p.bezierCurveTo(CX - half - 20, hip + 6, CX - half - 10, base2 - 40, CX - half + 2, base2 - 10);
      p.quadraticCurveTo(CX - half + 8, base2 + 2, CX - half + 40, base2);
      p.lineTo(CX + half - 40, base2);
      p.quadraticCurveTo(CX + half - 8, base2 + 2, CX + half - 2, base2 - 10);
      p.bezierCurveTo(CX + half + 10, base2 - 40, CX + half + 20, hip + 6, CX + 80 * bd, hip - 14);
    }, sh(CX + 38), 9);
    // lutut menonjol dan lipatan paha
    curve(c, [[CX - half + 30, base2 - 70], [CX - half * 0.6, base2 - 94], [CX - half * 0.2, base2 - 64]], 5);
    curve(c, [[CX + half - 30, base2 - 70], [CX + half * 0.6, base2 - 94], [CX + half * 0.2, base2 - 64]], 5);
    curve(c, [[CX - 24, hip + 10], [CX - 40, base2 - 10]], 5);
    curve(c, [[CX + 24, hip + 10], [CX + 44, base2 - 10]], 5);
  }
}

function drawBook(c: Ctx, hip: number, view: View): void {
  const y = hip + 14;
  if (view === "samping" || view === "serong") {
    const x = CX + (view === "samping" ? 46 : 20);
    cel(c, "#6b3a2c", poly([[x - 16, y + 6], [x + 70, y - 6], [x + 70, y + 52], [x - 22, y + 62]]), undefined, 6);
    cel(c, "#f2e6c8", poly([[x - 10, y + 2], [x + 64, y - 8], [x + 64, y + 40], [x - 14, y + 50]]), poly([[x + 30, y - 20], [x + 90, y - 20], [x + 90, y + 70], [x + 30, y + 70]]), 5);
    curve(c, [[x + 4, y + 14], [x + 52, y + 6]], 3);
    curve(c, [[x + 2, y + 28], [x + 52, y + 20]], 3);
  } else {
    cel(c, "#6b3a2c", poly([[CX - 100, y + 10], [CX + 100, y + 10], [CX + 112, y + 74], [CX - 112, y + 74]]), undefined, 6);
    cel(c, "#f2e6c8", poly([[CX - 92, y + 2], [CX - 3, y - 4], [CX - 3, y + 62], [CX - 100, y + 70]]), undefined, 5);
    cel(c, "#e6d8b6", poly([[CX + 3, y - 4], [CX + 92, y + 2], [CX + 100, y + 70], [CX + 3, y + 62]]), undefined, 5);
    [-1, 1].forEach((s) => [14, 30, 46].forEach((dy) => curve(c, [[CX + s * 14, y + dy - 6], [CX + s * 76, y + dy - 2 + 2 * s]], 3)));
  }
}

// ───────────────────────── pose ─────────────────────────

function drawFigure(c: Ctx, pose: Pose): void {
  curView = pose.view;
  const L = lookOf(pose);
  const a = pose.action;
  const kneel = a === "bersimpuh" || a === "bersila";
  const run = a === "lari";
  const ph = (pose.phase ?? 0) * Math.PI * 2;
  const v = pose.view;
  const hv = pose.head ?? v;
  const profile = v === "samping" || v === "serong";
  const dir = profile ? 1 : 0;
  const bob = a === "jalan" ? Math.abs(Math.cos(ph)) * L.bob : run ? Math.abs(Math.cos(ph)) * L.bob * 2.2 : 0;
  const tl = (kneel ? 198 : 220) * (L.torsoK ?? 1);
  const legLen = LEG * (L.legK ?? 1);
  const bow = clamp(pose.bow ?? 0, 0, 1);
  const hip = kneel ? SOLE_Y - 58 : SOLE_Y - legLen - bob + (a === "jalan" ? L.bob * 0.5 : run ? 34 : 0);
  const top = hip - tl;
  const headY = top - HEAD_H / 2 + 20 + (L.hunch ?? 0) * 16 + bow * (profile ? 24 : 34);
  const lean = ((pose.lean ?? L.lean[a === "bersila" ? "bersimpuh" : a]) * Math.PI) / 180;
  const hipW = (v === "samping" ? 8 : v === "serong" ? 26 : 38) * L.build;
  const shW = (v === "samping" ? 6 : v === "serong" ? 60 : 68) * L.build;
  const sy = top + 40;
  const gest: Gesture = pose.gesture ?? (kneel ? "paha" : "turun");
  const wind = pose.wind ?? 0;
  // kerudung atau janggut panjang menutupi pangkal bahu & lengan atas: lengan digambar SEBELUM kepala, hanya lengan bawah/tangan yang keluar dari tepi
  const veilBehind = (L.veil ?? 0) > 0 || (L.beard ?? 0) >= 3;
  const so = v === "serong" && a === "berdiri" ? 12 : 0; // serong: rok & kaki ikut arah hadap badan

  const upper = (fn: () => void) => {
    c.save();
    c.translate(CX, hip);
    c.rotate(profile ? lean : 0);
    if (!profile && bow > 0) c.scale(1, 1 - 0.07 * bow);
    c.translate(-CX, -hip);
    fn();
    c.restore();
  };

  // kaki
  type Lg = { hip: P; knee: P; foot: P };
  const legs: Lg[] = kneel
    ? []
    : ([-1, 1] as const).map((s) => {
        const h: P = [CX + s * hipW, hip];
        if (a === "jalan" || run) {
          const sw = Math.sin(ph) * s;
          const up = Math.max(0, Math.cos(ph) * s) * (run ? 74 : 40);
          const str = run ? L.stride * 1.2 : L.stride;
          const x = h[0] + (profile ? sw * str : sw * 6);
          const kx = (h[0] + x) / 2 + (profile ? (run ? (sw > 0 ? 26 + up * 0.7 : -14) : 12 + up * 0.5) : 0);
          const ky = (hip + SOLE_Y) / 2 - up * (run ? 0.95 : 0.4);
          return { hip: h, knee: [kx, ky] as P, foot: [x, SOLE_Y - up] as P };
        }
        return { hip: h, knee: [h[0] + s * 4 + so, (hip + SOLE_Y) / 2] as P, foot: [CX + s * (hipW + 8) + so, SOLE_Y] as P };
      });

  // rok jubah mengikuti ayunan kaki
  let sk: Skirt | null = null;
  if (!kneel) {
    const dx = legs.map((l) => l.foot[0] - CX);
    const fr = profile ? clamp(Math.max(...dx) * 0.5, 0, 56) : 0;
    const bk = profile ? clamp(Math.min(...dx) * 0.5, -56, 0) : 0;
    const flare = run ? -30 - wind * 20 : -wind * 26;
    const hemLen = run ? L.hem * 0.84 : L.hem;
    sk = { front: fr + (run ? 14 : 0) + so * 0.8, back: bk + flare + so * 0.8, hemY: hip + hemLen };
  }

  // lengan: dari bahu, siku, tangan
  const arms: Arm[] = ([-1, 1] as const).map((s) => {
    const from: P = [CX + s * shW, sy];
    const hang = (): Arm => {
      const x = v === "samping" ? CX + s * 12 - 4 : v === "serong" ? CX + s * 90 : CX + s * 104;
      return { from, elbow: [v === "samping" ? x - 8 : v === "serong" ? CX + s * 86 : CX + s * 100, sy + 94], hand: [x + (v === "samping" ? 6 : 0), sy + 182], front: v === "samping" && s > 0 };
    };
    if (run) {
      const sw = -Math.sin(ph) * s;
      const fx = from[0];
      return profile
        ? { from, elbow: [fx + sw * 52 - 8, sy + 84], hand: [fx + sw * 112 + 14, sy + 118 - Math.max(0, sw) * 112 + Math.min(0, sw) * 24], front: s > 0 }
        : { from, elbow: [CX + s * 112, sy + 84], hand: [CX + s * (96 + sw * 10), sy + 70 - Math.max(0, sw) * 26], front: false };
    }
    if (a === "jalan" && !pose.gesture && pose.prop !== "keranda") {
      const sw = -Math.sin(ph) * s;
      const fast = L.stride > 80 ? 1.2 : 0.8;
      if (pose.prop === "tongkat" || pose.prop === "tongkatBungkus") {
        if (s > 0) return { from, elbow: [from[0] + 26, sy + 96], hand: [from[0] + (profile ? 78 : 64), sy + 152], front: true };
      }
      return profile
        ? { from, elbow: [from[0] + sw * 46 * fast - 10, sy + 90], hand: [from[0] + sw * 100 * fast, sy + 164 - Math.abs(sw) * 24], front: s > 0 }
        : { from, elbow: [CX + s * 112, sy + 88], hand: [CX + s * (118 + sw * 10), sy + 172 - Math.max(0, sw) * 24], front: false };
    }
    // gestur baru (berlaku berdiri / jalan / duduk)
    if (pose.prop === "keranda") return { from, elbow: [from[0] + (s > 0 ? 30 : 22), sy + 54], hand: [from[0] + (s > 0 ? 46 : 32), sy - 22], front: s > 0 };
    if (gest === "kening" && s > 0) return { from, elbow: [CX + 60, sy - 80], hand: [CX + 74, sy - 160], front: false } // lengan penuh tersembunyi di balik kepala & janggut;
    if (gest === "kibas" && s > 0) return { from, elbow: [CX + 150, sy + 56], hand: [CX + 252, sy + 112], front: true };
    if (gest === "tenang" && s > 0) return { from, elbow: [CX + 124, sy + 84], hand: [CX + 184, sy + 116], front: true };
    if (gest === "tautan") {
      const f = profile ? bow : 0; // membungkuk: tangan bertaut maju ke depan
      return { from, elbow: [CX + s * 76 * (1 - 0.5 * f) + f * 54, sy + 104], hand: [CX + s * 12 * (1 - f) + f * (84 + s * 6), sy + 152 - f * 8], front: true };
    }
    if (kneel) {
      const lap = (hx: number, hy: number, front = true): Arm => ({ from, elbow: [(from[0] + hx) / 2 + s * 18 * (profile ? 0.4 : 1), (from[1] + hy) / 2 + 6], hand: [hx, hy], front });
      const hy = hip + (profile ? 6 : 28);
      if (gest === "kitab") return profile ? lap(CX + (s > 0 ? 84 : 36), hip + 34) : lap(CX + s * 98, hip + 52);
      if (gest === "jelaskan" && s > 0) return { from, elbow: [CX + 120, sy + 64], hand: [CX + 150, sy - 26], front: true };
      if (gest === "buka" && s > 0) return { from, elbow: [CX + 140, sy + 66], hand: [CX + 250, sy + 24], front: true };
      if (gest === "tunjuk" && s > 0) return { from, elbow: [CX + 140, sy + 70], hand: [CX + 238, sy + 54], front: true };
      if (gest === "dada" && s > 0) return { from, elbow: [CX + 116, sy + 92], hand: [CX + 22, sy + 80], front: true };
      if (profile) return lap(CX + (s > 0 ? 96 : 60), hy + (s > 0 ? 0 : 4), s > 0);
      return lap(CX + s * 92, hy);
    }
    // berdiri
    if (gest === "dada" && s > 0) return { from, elbow: [CX + 116, sy + 92], hand: [CX + 22, sy + 80], front: true };
    if (gest === "jelaskan" && s > 0) return { from, elbow: [CX + 122, sy + 66], hand: [CX + 152, sy - 20], front: true };
    if (gest === "buka" && s > 0) return { from, elbow: [CX + 140, sy + 70], hand: [CX + 240, sy + 28], front: true };
    if (gest === "tunjuk") {
      if (s > 0) return { from, elbow: [CX + 134, sy + 58], hand: [CX + 234, sy + 38], front: true };
      return { from, elbow: [CX - 116, sy + 92], hand: [CX - 22, sy + 80], front: true };
    }
    if (pose.prop === "ankus" && s > 0) return { from, elbow: [CX + 112, sy + 92], hand: [CX + 124, sy + 168], front: true };
    return hang();
  });

  // lapisan: lengan jauh → kaki → badan → kepala → lengan dekat
  upper(() => arms.filter((m) => !m.front).forEach((m) => arm(c, L, m)));
  legs.forEach((l) => leg(c, L, l.hip, l.knee, l.foot, dir));
  upper(() => {
    // bungkusan di bahu (musafir) di belakang badan
    if (pose.prop === "tongkatBungkus" && !massOnly) {
      const bx = v === "samping" ? CX - 56 : v === "belakang" ? CX - 40 : CX - 96;
      curve(c, [[CX + 28, top + 6], [bx + 20, top + 60], [bx, sy + 40]], 10);
      curve(c, [[CX + 28, top + 6], [bx + 20, top + 60], [bx, sy + 40]], 5, "#cdb88a");
    }
    drawRobe(c, pose, L, hip, tl, sk, v);
    if (pose.prop === "tongkatBungkus" && !massOnly) {
      const bx = v === "samping" ? CX - 56 : v === "belakang" ? CX - 40 : CX - 96;
      cel(c, "#e9dcc0", (p) => {
        p.moveTo(bx - 40, sy + 40);
        p.bezierCurveTo(bx - 56, sy + 100, bx - 20, sy + 130, bx + 12, sy + 118);
        p.bezierCurveTo(bx + 54, sy + 108, bx + 52, sy + 50, bx + 22, sy + 38);
        p.quadraticCurveTo(bx - 8, sy + 28, bx - 40, sy + 40);
      }, poly([[bx + 8, sy + 20], [bx + 80, sy + 20], [bx + 80, sy + 150], [bx - 4, sy + 150]]), 7, 0.68);
      cel(c, "#cdb88a", (p) => p.ellipse(bx - 6, sy + 34, 18, 12, -0.4, 0, Math.PI * 2), undefined, 5);
      curve(c, [[bx - 24, sy + 70], [bx - 4, sy + 90], [bx + 24, sy + 76]], 3.5);
    }
  });
  if (kneel) {
    drawMound(c, L, hip, v, a === "bersila");
    if (gest === "kitab" || pose.prop === "kitab") drawBook(c, hip, v);
    if (a === "bersila" && v !== "belakang") {
      // ujung telapak kaki bersilang mengintip di depan gundukan jubah
      const feet: P[] = profile ? [[CX + 126, SOLE_Y - 24], [CX + 92, SOLE_Y - 34]] : [[CX - 54, SOLE_Y - 24], [CX + 40, SOLE_Y - 32]];
      feet.forEach(([fx, fy]) => cel(c, L.skin, (p) => p.ellipse(fx, fy, 38, 17, profile ? 0.05 : -0.1, 0, Math.PI * 2), undefined, 6));
    }
    // ikat pinggang menutup sambungan
    upper(() => {
      if (L.sash) {
        const ww = 76 * (v === "samping" ? 0.7 : v === "serong" ? 0.9 : 1) * L.build;
        curve(c, [[CX - ww - 6, hip - 14], [CX, hip - 2], [CX + ww + 6, hip - 14]], 30);
        curve(c, [[CX - ww - 4, hip - 14], [CX, hip - 2], [CX + ww + 4, hip - 14]], 21, L.sash);
      }
    });
  }
  upper(() => {
    drawBag(c, L, hip, tl, v, kneel);
    drawCloak(c, L, hip, tl, v);
    // kerudung menutup pangkal lengan: lengan digambar sebelum kepala/kerudung
    if (veilBehind) arms.filter((m) => m.front).forEach((m) => arm(c, L, m));
    if (profile && bow > 0) {
      // kepala menunduk lebih dalam daripada punggung (engsel di leher)
      c.save();
      c.translate(CX, headY + 100);
      c.rotate(bow * 0.4);
      c.translate(-CX, -(headY + 100));
      drawHead(c, pose, L, headY, hv);
      c.restore();
    } else drawHead(c, pose, L, headY, hv);
    // tongkat: tangan dekat memegang, ujung di tanah
    if ((pose.prop === "tongkat" || pose.prop === "tongkatBungkus") && !massOnly) {
      const m = arms[1];
      const sx = m.hand[0];
      const ex = sx + (profile ? 30 : 12);
      curve(c, [[sx - 6, m.hand[1] - 150], [ex, SOLE_Y + 6]], 22);
      curve(c, [[sx - 6, m.hand[1] - 150], [ex, SOLE_Y + 6]], 11, "#8a5a34");
      dot(c, [sx - 6, m.hand[1] - 152], 14, "#8a5a34");
    }
    if (pose.prop === "ankus" && !massOnly) {
      const m = arms[1];
      const sx = m.hand[0];
      curve(c, [[sx, m.hand[1] + 70], [sx + 4, m.hand[1] - 240]], 16);
      curve(c, [[sx, m.hand[1] + 70], [sx + 4, m.hand[1] - 240]], 8, "#7a4f2e");
      c.beginPath();
      c.moveTo(sx + 4, m.hand[1] - 240);
      c.quadraticCurveTo(sx + 40, m.hand[1] - 250, sx + 36, m.hand[1] - 206);
      c.strokeStyle = INK;
      c.lineWidth = 13;
      c.stroke();
      c.strokeStyle = "#d9d3d8";
      c.lineWidth = 6;
      c.stroke();
    }
    if (gest === "kening" && !massOnly) {
      // hanya pergelangan + telapak yang tampak menyentuh pelipis/kening
      curve(c, [[CX + 98, sy - 128], [CX + 72, sy - 164]], 42, INK);
      curve(c, [[CX + 98, sy - 128], [CX + 72, sy - 164]], 29, L.robe);
      dot(c, [CX + 68, sy - 170], 19);
    }
    if (!veilBehind) arms.filter((m) => m.front).forEach((m) => arm(c, L, m));
  });

  // debu di jubah
  const dirt = pose.dirt ?? 0;
  if (dirt > 0) {
    c.save();
    c.globalCompositeOperation = "source-atop";
    c.globalAlpha = 0.5 * Math.min(1, dirt);
    c.fillStyle = "#b59a76";
    [[-60, 120, 34], [40, 170, 26], [70, 70, 28], [-20, 200, 22], [-70, 20, 18], [30, -80, 22]].forEach(([dx, dy, r]) => {
      c.beginPath();
      c.ellipse(CX + dx, hip + dy * (kneel ? 0.25 : 1), r, r * 0.65, 0.5, 0, Math.PI * 2);
      c.fill();
    });
    c.restore();
  }
}

// ───────────────────────── skala tinggi & kartu ─────────────────────────

let scratch: HTMLCanvasElement | null = null;
let probeCv: HTMLCanvasElement | null = null;
const scaleCache = new Map<string, number>();

/** Skala agar tinggi total (termasuk penutup kepala) sama dengan angka naskah. Pivot di telapak kaki. */
function fitScale(pose: Pose, L: Look): number {
  const kind = pose.action === "bersimpuh" || pose.action === "bersila" ? "sit" : "stand";
  const key = `${pose.who}|${pose.variant ?? 0}|${kind}`;
  const hit = scaleCache.get(key);
  if (hit) return hit;
  probeCv ??= document.createElement("canvas");
  probeCv.width = CARD_W;
  probeCv.height = CARD_H;
  const p = probeCv.getContext("2d", { willReadFrequently: true }) as Ctx;
  p.clearRect(0, 0, CARD_W, CARD_H);
  p.lineCap = "round";
  p.lineJoin = "round";
  drawFigure(p, { who: pose.who, variant: pose.variant, view: "depan", action: kind === "sit" ? "bersimpuh" : "berdiri", face: "netral", lean: 0 });
  const d = p.getImageData(0, 0, CARD_W, CARD_H).data;
  let topY = CARD_H;
  for (let y = 0; y < CARD_H && topY === CARD_H; y++) for (let x = 0; x < CARD_W; x++) if (d[(y * CARD_W + x) * 4 + 3] > 40) { topY = y; break; }
  // tinta tebal ~5 px di atas kepala bukan bagian tinggi tokoh
  const natural = SOLE_Y - (topY + 5);
  const k = ((kind === "sit" ? L.sit : L.stand) * PX_PER_UNIT) / natural;
  scaleCache.set(key, k);
  return k;
}

/** [PATCH RENDER_SCALE] Resolusi kartu = 600x1000 * RS. Desain tokoh tidak diubah; hanya kanvas yang diperbesar agar close-up tajam. */
let RS = 1;
export function setRenderScale(k: number): void {
  RS = Math.max(1, Math.round(k));
}
export function getRenderScale(): number {
  return RS;
}

/** Gambar satu karakter ke konteks (600*RS)x(1000*RS) (kartu billboard). */
export function drawCharacter(c: Ctx, pose: Pose): void {
  scratch ??= document.createElement("canvas");
  scratch.width = CARD_W * RS;
  scratch.height = CARD_H * RS;
  const s = scratch.getContext("2d") as Ctx;
  s.lineCap = "round";
  s.lineJoin = "round";
  const k = fitScale(pose, lookOf(pose));
  s.scale(RS, RS);
  s.translate(CX, SOLE_Y);
  s.scale(k, k);
  s.translate(-CX, -SOLE_Y);
  drawFigure(s, pose);

  if (pose.rim) {
    // cahaya tepi DALAM saja: kiri-atas, kepala & badan, garis tinta tetap utuh
    const mass = document.createElement("canvas");
    mass.width = CARD_W * RS;
    mass.height = CARD_H * RS;
    const m = mass.getContext("2d") as Ctx;
    m.lineCap = "round";
    m.lineJoin = "round";
    m.setTransform(s.getTransform());
    massOnly = true;
    drawFigure(m, pose);
    massOnly = false;
    const r = document.createElement("canvas");
    r.width = CARD_W * RS;
    r.height = CARD_H * RS;
    const kc = r.getContext("2d") as Ctx;
    kc.drawImage(mass, 0, 0);
    kc.globalCompositeOperation = "source-in";
    kc.fillStyle = pose.rim;
    kc.fillRect(0, 0, CARD_W * RS, CARD_H * RS);
    kc.globalCompositeOperation = "destination-out";
    kc.drawImage(mass, 15 * RS, 10 * RS);
    kc.globalCompositeOperation = "destination-in";
    kc.drawImage(mass, 7 * RS, 6 * RS);
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.globalCompositeOperation = "source-atop";
    s.drawImage(r, 0, 0);
    s.globalCompositeOperation = "source-over";
  }

  c.clearRect(0, 0, CARD_W * RS, CARD_H * RS);
  c.save();
  if (pose.flip) {
    c.translate(CARD_W * RS, 0);
    c.scale(-1, 1);
  }
  c.drawImage(scratch, 0, 0);
  c.restore();
}

// ───────────────────────── keranda ─────────────────────────
// Kartu lebar terpisah (tampak samping): 2 galah pikul, papan jenazah berbalut kain hijau tua, tali pengikat.
// Skala sama dengan tokoh: 1 unit = 470 px. Galah berada di y = BIER_POLE_Y (letakkan tepat di atas bahu pembawa).
export const BIER_W = 1500;
export const BIER_H = 420;
export const BIER_POLE_Y = 372;

export function drawBier(c: Ctx): void {
  c.clearRect(0, 0, BIER_W, BIER_H);
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  const WOOD = "#8a5a34";
  const CLOTH = "#2f5a4a";
  // galah jauh + dekat
  cel(c, "#6f4727", (p) => p.roundRect(40, BIER_POLE_Y - 36, 1420, 22, 10), undefined, 6, 0.7);
  // kaki penyangga papan
  [300, 760, 1200].forEach((x) => cel(c, WOOD, poly([[x - 18, BIER_POLE_Y - 18], [x + 18, BIER_POLE_Y - 18], [x + 14, BIER_POLE_Y - 66], [x - 14, BIER_POLE_Y - 66]]), undefined, 6, 0.7));
  // papan
  cel(c, WOOD, (p) => p.roundRect(110, BIER_POLE_Y - 96, 1280, 32, 8), poly([[0, BIER_POLE_Y - 74], [1500, BIER_POLE_Y - 74], [1500, 420], [0, 420]]), 8, 0.74);
  // jenazah terbungkus kain (gundukan memanjang) + sehelai kain menjuntai
  cel(c, CLOTH, (p) => {
    p.moveTo(150, BIER_POLE_Y - 94);
    p.bezierCurveTo(150, BIER_POLE_Y - 190, 300, BIER_POLE_Y - 214, 460, BIER_POLE_Y - 206);
    p.bezierCurveTo(720, BIER_POLE_Y - 200, 960, BIER_POLE_Y - 214, 1180, BIER_POLE_Y - 196);
    p.bezierCurveTo(1330, BIER_POLE_Y - 186, 1356, BIER_POLE_Y - 130, 1348, BIER_POLE_Y - 94);
    p.lineTo(1330, BIER_POLE_Y - 62);
    for (let i = 0; i < 9; i++) { const x = 1330 - i * 140; p.lineTo(x - 70, BIER_POLE_Y - 40 + (i % 2) * 8); p.lineTo(x - 140, BIER_POLE_Y - 62); }
    p.lineTo(150, BIER_POLE_Y - 94);
  }, poly([[600, BIER_POLE_Y - 260], [1500, BIER_POLE_Y - 260], [1500, BIER_POLE_Y - 20], [480, BIER_POLE_Y - 20]]), 9, 0.72);
  // lipatan & tali
  curve(c, [[200, BIER_POLE_Y - 150], [300, BIER_POLE_Y - 168], [420, BIER_POLE_Y - 150]], 4);
  curve(c, [[860, BIER_POLE_Y - 176], [980, BIER_POLE_Y - 190], [1100, BIER_POLE_Y - 172]], 4);
  [330, 700, 1060, 1270].forEach((x) => {
    curve(c, [[x, BIER_POLE_Y - 205], [x + 8, BIER_POLE_Y - 150], [x, BIER_POLE_Y - 92]], 12, INK);
    curve(c, [[x, BIER_POLE_Y - 205], [x + 8, BIER_POLE_Y - 150], [x, BIER_POLE_Y - 92]], 6, "#d9c49a");
  });
  c.restore();
}
