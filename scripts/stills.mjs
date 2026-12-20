// node scripts/stills.mjs out/dir 0.5 f1 f2 f3 ...  (skala 0.5 => 540x960)
import { build } from "esbuild";
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_PATH || "playwright");
const [dir, sc, ...frames] = process.argv.slice(2);
const k = parseFloat(sc);
const W = Math.round(1080 * k), H = Math.round(1920 * k);
fs.mkdirSync(dir, { recursive: true });
await build({ entryPoints: ["src/stills.ts"], bundle: true, outfile: "out/stills.js", format: "iife", logLevel: "error" });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on("console", (m) => { const t = m.text(); if (!t.includes("GPU stall")) console.log("[page]", t); });
page.on("pageerror", (e) => console.log("[err]", e.message));
await page.setContent(`<html><body style="margin:0"><canvas id="c"></canvas></body></html>`);
await page.addScriptTag({ content: fs.readFileSync("out/stills.js", "utf8") });
for (const f of frames) {
  const ms = await page.evaluate(([f, w, h, s]) => window.drawFrame(+f, w, h, s), [f, W, H, k >= 0.99 ? 2 : 1]);
  await page.locator("#c").screenshot({ path: `${dir}/f${String(f).padStart(4, "0")}.png` });
  console.log("frame", f, Math.round(ms), "ms");
}
await browser.close();
