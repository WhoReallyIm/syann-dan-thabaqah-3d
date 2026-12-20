// WebGL2 di CPU (GitHub Actions ubuntu-latest, tanpa GPU).
// "swangle" di Remotion = --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader (+ --disable-vulkan),
// yaitu persis tiga flag wajib proyek ini. Alur lokal tanpa Remotion (scripts/stills.mjs, scripts/video.mjs) memakai flag itu secara eksplisit.
import { Config } from "@remotion/cli/config";

Config.setChromiumOpenGlRenderer("swangle");
Config.setMuted(true); // video murni visual, tanpa jalur audio
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);
Config.setCodec("h264");
Config.setCrf(16);
Config.setPixelFormat("yuv420p");
Config.setConcurrency(2);
Config.setDelayRenderTimeoutInMilliseconds(240000);
Config.setOverwriteOutput(true);
