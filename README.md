# Syan dan Tobaqoh (Wafaqo Syanun Tobaqoh)

Video vertikal 1080x1920, 30 FPS, 3.180 frame (106 dtk). WebGL2 langsung (bukan three.js) di dalam Remotion. Layar bersih: tanpa teks, tanpa audio.

## Perintah
- `npm ci` lalu `npm run tsc` (tipe) dan `npm run cek` (logika semua frame: kontinuitas shot, kamera tidak diam, lensa >= 2 m, wajah di bingkai, ilalang, kemiringan).
- `npm run studio` untuk pratinjau; `npx remotion still src/index.ts Persimpangan out/a.png --frame=290 --gl=swangle`.
- Uji cepat tanpa Remotion: `node scripts/stills.mjs out/dir 0.5 15 290 1290` (butuh Playwright + Chromium; set `PW_PATH` bila Playwright terpasang global). `scripts/probe.mjs` merender dunia saja dengan kamera bebas.
- GitHub Actions: `render.yml` (12 job paralel x 265 frame, lalu job gabung dengan `apt-get install ffmpeg`), `still.yml` (uji gambar cepat).

## Peta berkas (src/persimpangan)
toon.ts (tokoh, dari toon_baru.ts + satu patch RENDER_SCALE), shade.ts, lights.ts (+3 preset: malam, siang, pagi), gl.ts, math.ts, mesh.ts, layout.ts, paint.ts, build*.ts (dunia), world.ts, cards.ts, cast.ts (papan aksi), story.ts + shots.ts (33 shot), stage.ts.
