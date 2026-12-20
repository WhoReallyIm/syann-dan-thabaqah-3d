// node scripts/probe.mjs <scene> px py pz lx ly lz fov out.png
import { build } from "esbuild";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_PATH || "playwright");
import fs from "node:fs";
const [scene, px, py, pz, lx, ly, lz, fov, out] = process.argv.slice(2);
await build({ entryPoints: ["src/probe.ts"], bundle: true, outfile: "out/probe.js", format: "iife", logLevel: "error" });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
page.on("console", (m) => console.log("[page]", m.text()));
page.on("pageerror", (e) => console.log("[err]", e.message));
await page.setContent('<html><body style="margin:0"><canvas id="c"></canvas></body></html>');
await page.addScriptTag({ content: fs.readFileSync("out/probe.js", "utf8") });
const t0 = Date.now();
await page.evaluate(([s, a, b, c, d, e, f, g]) => window.probe(s, [+a, +b, +c], [+d, +e, +f], +g), [scene, px, py, pz, lx, ly, lz, fov]);
console.log("ms", Date.now() - t0);
await page.locator("#c").screenshot({ path: out });
await browser.close();
