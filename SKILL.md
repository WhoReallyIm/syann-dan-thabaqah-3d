---
name: cartoon-3d-persimpangan
description: Buat video cerita vertikal kartun 2D di dunia 3D (gaya Persimpangan Pagi): karakter bertinta plum dengan mulut ekspresif, cahaya kabut ke golden hour, WebGL2 + Remotion, tanpa teks di layar.
---

# Cartoon 3D story short (gaya Persimpangan Pagi)

Video 1080x1920, 30 fps, durasi mengikuti audio (contoh: 83 dtk = 2.490 frame). Karakter 2D (kartu billboard) di dunia 3D yang dirender WebGL2 langsung (BUKAN three.js), dibungkus Remotion.
Skill ini menggantikan skill gaya jembatan lama: di sini karakter PUNYA mulut, bahasa mengikuti audio pengguna, dan durasi mengikuti audio.

## Aturan pengguna (wajib)
- Layar 100% bersih: tanpa subtitel, judul, label, atau teks apa pun.
- Durasi presisi mengikuti file audio pengguna. Minta audionya sebelum menyetel timing. Tanpa audio, timing hanya perkiraan dan harus dikatakan terus terang.
- Kerjakan bertahap: (1) desain karakter + papan kamera, minta persetujuan; (2) baru tulis dunia 3D. Jangan menulis kode dunia sebelum desain disetujui.
- Jujur soal yang belum diuji. Remotion belum pernah dijalankan di sandbox (hanya cek tipe); pratinjau dirender lewat skrip Playwright.

## File inti (src/persimpangan/)
TETAP (jangan diubah antar tema): toon.ts, shade.ts, gl.ts, math.ts, story.ts, cast.ts, world.ts, scripts/{cek,stills,sheet,video}.mjs, tsconfig.stills.json.
GANTI PER TEMA: shots.ts (tabel shot), layout.ts (tempat, jalur, sebaran), build.ts + paint.ts (isi dunia, tekstur), lights.ts (palet), OUTFITS di toon.ts (pakaian tokoh).
Pembungkus: Persimpangan.tsx, Root.tsx, index.ts, remotion.config.ts (angle GL wajib), package.json.

## Alur
1. Naskah + storyboard (frame per kalimat). Cocokkan dengan audio asli.
2. Karakter: edit OUTFITS di toon.ts. Render lembar pose + 14 ekspresi, periksa.
3. Papan kamera 2D skematik semua shot (angka meter, FOV, tinggi subjek %, laju %/frame). Setujui dulu.
4. Tulis shots.ts dan layout.ts; sesuaikan lights.ts, build.ts, paint.ts.
5. node scripts/cek.mjs (logika semua frame), lalu node scripts/sheet.mjs (lembar kontak), lalu perbaiki.
6. node scripts/video.mjs out/pratinjau.mp4 0.5 (sekitar 0,65 dtk/frame di skala 0.5 dengan GPU perangkat lunak, total ~27 menit untuk 2.490 frame; jalankan di background dengan nohup).
7. QA: ffprobe jumlah frame, blackdetect/freezedetect, sampel frame transisi.
8. Render akhir lewat Remotion: --scale 1.3333 (1440x2560), mux audio.

## Karakter (toon.ts)
- Kanvas 600x1000, telapak kaki y=975, dewasa 800 px = 1,7 m, tinggi 3,5 kepala, kepala bean h/w .94, tungkai tongkat (~0,06 lebar kepala), tangan titik tinta.
- Cel-shaded: siluet tinta plum #241726 digeser (3,4) px, satu bidang bayangan bertepi keras, bayangan digeser ke ungu-biru (tidak pernah cokelat).
- 14 ekspresi, tiap ekspresi = mata + alis + mulut (MOUTHS). Empat sudut: depan, serong, samping, belakang. Aksi: berdiri, jalan, jatuh, duduk, napas.
- Pembeda tokoh dari jauh: warna jaket + aksesori (tas selempang, syal). Wajib saat tokoh kecil atau dari belakang.
- Cahaya tepi (rim) hanya DALAM (kepala + badan, lewat massOnly), tidak pernah salinan luar yang offset.
- Tidak ada garis tepi putih ala stiker.

## Cahaya (lights.ts): nilai yang disukai pengguna
- Preset per suasana: kabut (biru-abu lembut, kabut 9-125 m), dingin, bahaya, lembut, jernih, emas (golden hour: matahari el. 11, sun [1.3,.94,.58], horizon persik, fog 14-175 m, motes 1), pagi.
- Bayangan (amb) selalu ungu-biru. Tanpa filter sepia; hangatkan lewat lampu + uSplit (sisi dunia yang makin hangat).
- Transisi cahaya di dalam satu shot lewat mixPreset (lightAt).
- Matahari dibekukan per shot, relatif arah kamera awal shot.
- Lapisan atmosfer: kabut tanah, sprite kabut mengambang, partikel cahaya melayang, sinar volumetrik tipis di post, bloom threshold ~.97, DOF berbasis kedalaman, vignette ringan (naik saat sakit/benturan).
- Pencahayaan karakter: tint dari sun+amb, bayangan kontak sprite + ekor bayangan menjauhi matahari.

## Kamera (story.ts / shots.ts)
- Tiap shot: pos/look awal-akhir, fov awal-akhir, roll, dof (px di tinggi 1920), preset, aktor. Meter, y ke atas, maju = -z.
- Tidak pernah diam: setiap shot bergerak (creep/push-in); cek.mjs menggagalkan kamera diam >= 4 frame.
- Jarak aman: lensa minimal 2 m dari titik mana pun pada karakter (cek.mjs memverifikasi). Properti/ilalang yang menutup subjek disaring oleh blocks() di layout.ts.
- Cross-dissolve 15 frame hanya pada pergantian waktu/tempat; selainnya potong keras atau glide.
- Guncangan benturan: balik arah tiap frame, meluruh 7 frame, mendarat 2 frame sebelum kata.
- Miring ke bawah paling banyak ~28 derajat agar kartu 2D tidak gepeng. Roll 3-5 derajat pada momen tegang.
- Pandangan jauh/atas: karakter diperbesar 1,9x (kartu) agar terbaca.
- DOF pada sekitar sepertiga waktu layar (close-up, insert), fokus pada mata; shot lebar tajam.
- Wajah dijaga di atas 76% tinggi layar, karena platform sering menaruh UI di bawah.

## Dunia (build/paint/layout)
- Medan dari fungsi height(); jalur setapak dilukis di peta tanah (paint.ts) dengan tepi gelap, butiran, kerikil, alur kaki.
- Ilalang: rumpun bilah melengkung dengan bobot goyang (aSway) + gust di vertex shader; lapisan pendek, tinggi, dan tepi jalur. Pucuk benih kecil (jangan besar: terbaca seperti kristal).
- Batu besar, pohon, dan tugu punya tinta inverted-hull; kerikil kecil TANPA tinta.
- Lubang jebakan: discard di shader tanah + dinding berlapis gelap + bibir tanah; penutup berupa kepingan rumput kering yang ambrol saat diinjak (COVER_BREAK).
- Fog = warna horizon; di sisi hangat dicampur persik.

## Jebakan yang sudah ditemui
- Lepas ikatan tekstur setelah post agar tidak terjadi feedback loop.
- Resolve MSAA lewat blit (warna + depth) sebelum bloom/DOF.
- Render dengan Chromium: --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader; butuh EXT_color_buffer_float.
- Parameter piksel harus diskalakan dengan tinggi output / 1920.
- Di Remotion, devicePixelRatio mengikuti --scale; ukuran buffer kanvas = WIDTH * dpr.
- Efek acak (debu, daun, partikel) harus deterministik: pakai rng(seed), bukan Math.random.
- Tokoh dekat lensa (<2 m) jadi raksasa terpotong: keluarkan dari shot atau jauhkan kamera (kasus shot 2A).
- Pohon/ilalang yang menutup subjek: saring dengan blocks() memakai sampel kiri-tengah-kanan badan dan banyak titik di sepanjang gerak kamera.
- Close-up kaki (insert) masih kasar: penutup lubang datar dan dinding lubang bersegi. Perbaiki bila dipakai lagi.

## Belum ada
SFX, musik, shadow map, garis tinta untuk seluruh lingkungan. Mulai dari ini kalau pengguna meminta peningkatan.
