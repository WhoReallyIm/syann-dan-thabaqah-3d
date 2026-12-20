// Pemeriksaan logika semua frame (tanpa GPU). Memakai esbuild untuk menjalankan TS apa adanya.
import { build } from "esbuild";
import { pathToFileURL } from "node:url";
import path from "node:path";
await build({ entryPoints: ["src/cek.ts"], bundle: true, outfile: "out/cek.mjs", format: "esm", platform: "node", logLevel: "error" });
await import(pathToFileURL(path.resolve("out/cek.mjs")).href);
