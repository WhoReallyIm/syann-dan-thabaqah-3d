// Penyaji WebGL2 langsung (bukan three.js): MSAA HDR, resolve lewat blit, bloom, DOF + pasca. Memakai shader dari shade.ts apa adanya.
import {
  WORLD_VS, WORLD_FS, GROUND_FS, CARD_VS, CARD_FS, SOFT_FS, QUAD_VS, SKY_FS, BRIGHT_FS, BLUR_FS, POST_FS,
} from "./shade";
import { V3, M4, perspective, camBasis, viewMatrix, mat4Mul, norm, dot, project } from "./math";
import type { Preset } from "./lights";
import type { Layer } from "./mesh";

const HEADER = "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n";

export type Tex = { tex: WebGLTexture; w: number; h: number };

export type GpuLayer = {
  name: string;
  vao: WebGLVertexArrayObject;
  n: number;
  inst: number;
  ink: number;
  leaf: boolean;
  ground: boolean;
  noCull: boolean;
};

export type Cam = { pos: V3; look: V3; fov: number; roll: number };

export type CardDraw = {
  tex: Tex;
  origin: V3;
  right: V3;
  up: V3;
  size: [number, number]; // meter; lebar negatif = cermin
  anchor: [number, number];
  rot: number;
  tint: V3;
};

export type SoftDraw = {
  tex: Tex;
  origin: V3;
  right: V3;
  up: V3;
  size: [number, number];
  anchor: [number, number];
  color: [number, number, number, number];
};

export type GroundDraw = { layer: GpuLayer; tex: Tex; bounds: [number, number, number, number]; hole: [number, number, number] };

export type RenderState = {
  cam: Cam;
  preset: Preset;
  time: number;
  layers: GpuLayer[];
  ground?: GroundDraw;
  cards: CardDraw[];
  softs: SoftDraw[];
  dof: number; // piksel pada tinggi 1920
  focus: number; // meter
  fade: number; // 0..1 menuju gelap
  alpha: number; // 1 = tutup penuh; <1 = lapis dissolve
  vignetteBoost: number;
  sunVisible: number; // 0..1 pengali pendar di pasca
  exposure: number;
};

export type Renderer = {
  gl: WebGL2RenderingContext;
  w: number;
  h: number;
  upload(l: Layer): GpuLayer;
  texFromCanvas(c: HTMLCanvasElement | OffscreenCanvas, opts?: { mips?: boolean; repeat?: boolean; premul?: boolean }): Tex;
  texFromRGBA(data: Uint8Array, w: number, h: number, mips?: boolean): Tex;
  freeTex(t: Tex): void;
  softTex: Tex;
  render(s: RenderState, clear: boolean): void;
  viewProj(cam: Cam): M4;
  dispose(): void;
};

export function createRenderer(canvas: HTMLCanvasElement, W: number, H: number, samples = 4): Renderer {
  canvas.width = W;
  canvas.height = H;
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" }) as WebGL2RenderingContext | null;
  if (!gl) throw new Error("WebGL2 tidak tersedia");
  const hasFloat = !!gl.getExtension("EXT_color_buffer_float");
  gl.getExtension("EXT_color_buffer_half_float");
  gl.getExtension("OES_texture_float_linear");
  const hdrInternal = hasFloat ? gl.RGBA16F : gl.RGBA8;
  const hdrType = hasFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const pxScale = H / 1920;

  // ───────── program ─────────
  const compile = (type: number, src: string): WebGLShader => {
    const sh = gl.createShader(type) as WebGLShader;
    gl.shaderSource(sh, HEADER + src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      const lines = (HEADER + src).split("\n").map((l, i) => `${i + 1}: ${l}`).join("\n");
      throw new Error(`Shader gagal: ${log}\n${lines}`);
    }
    return sh;
  };
  type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
  const makeProg = (vs: string, fs: string): Prog => {
    const p = gl.createProgram() as WebGLProgram;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("Link gagal: " + gl.getProgramInfoLog(p));
    const cache = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      u: (n: string) => {
        if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n));
        return cache.get(n) ?? null;
      },
    };
  };
  const world = makeProg(WORLD_VS, WORLD_FS);
  const ground = makeProg(WORLD_VS, GROUND_FS);
  const card = makeProg(CARD_VS, CARD_FS);
  const soft = makeProg(CARD_VS, SOFT_FS);
  const sky = makeProg(QUAD_VS, SKY_FS);
  const bright = makeProg(QUAD_VS, BRIGHT_FS);
  const blur = makeProg(QUAD_VS, BLUR_FS);
  const post = makeProg(QUAD_VS, POST_FS);

  const NEAR = 0.1, FAR = 420;

  // ───────── geometri ─────────
  const quadVao = gl.createVertexArray() as WebGLVertexArrayObject;
  gl.bindVertexArray(quadVao);
  const qb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const upload = (l: Layer): GpuLayer => {
    const vao = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(vao);
    const buf = (data: ArrayBufferView, loc: number, size: number, div = 0, stride = 0, offset = 0) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
      if (div) gl.vertexAttribDivisor(loc, div);
    };
    buf(new Float32Array(l.mesh.pos), 0, 3);
    buf(new Float32Array(l.mesh.nrm), 1, 3);
    buf(new Float32Array(l.mesh.col), 2, 3);
    buf(new Float32Array(l.mesh.sway), 3, 1);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(l.mesh.idx), gl.STATIC_DRAW);
    const inst = new Float32Array(l.inst);
    const ibuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ibuf);
    gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 28, 0);
    gl.vertexAttribDivisor(4, 1);
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 3, gl.FLOAT, false, 28, 16);
    gl.vertexAttribDivisor(5, 1);
    gl.bindVertexArray(null);
    return {
      name: l.name, vao, n: l.mesh.idx.length, inst: inst.length / 7,
      ink: l.ink ?? 0, leaf: !!l.leaf, ground: !!l.ground, noCull: !!l.noCull,
    };
  };

  // ───────── tekstur ─────────
  const texFromCanvas = (c: HTMLCanvasElement | OffscreenCanvas, opts: { mips?: boolean; repeat?: boolean; premul?: boolean } = {}): Tex => {
    const t = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, opts.premul ? 1 : 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c as TexImageSource);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    const wrap = opts.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (opts.mips) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return { tex: t, w: c.width, h: c.height };
  };
  const texFromRGBA = (data: Uint8Array, w: number, h: number, mips = true): Tex => {
    const t = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mips) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return { tex: t, w, h };
  };
  const freeTex = (t: Tex) => gl.deleteTexture(t.tex);

  // sprite lunak: gradien radial, alpha dengan tepi halus
  const sc = document.createElement("canvas");
  sc.width = 128;
  sc.height = 128;
  const sg = sc.getContext("2d") as CanvasRenderingContext2D;
  const grad = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.7)");
  grad.addColorStop(0.7, "rgba(255,255,255,0.2)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 128, 128);
  const softTex = texFromCanvas(sc, { mips: true, premul: false });

  // ───────── target render ─────────
  const mkTex = (w: number, h: number, internal: number, format: number, type: number, filter: number = gl.LINEAR): WebGLTexture => {
    const t = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const maxSamples = gl.getParameter(gl.MAX_SAMPLES) as number;
  const ns = Math.min(samples, maxSamples);

  const msFb = gl.createFramebuffer() as WebGLFramebuffer;
  const msColor = gl.createRenderbuffer() as WebGLRenderbuffer;
  const msDepth = gl.createRenderbuffer() as WebGLRenderbuffer;
  gl.bindRenderbuffer(gl.RENDERBUFFER, msColor);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ns, hdrInternal, W, H);
  gl.bindRenderbuffer(gl.RENDERBUFFER, msDepth);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ns, gl.DEPTH_COMPONENT24, W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msColor);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msDepth);

  const resFb = gl.createFramebuffer() as WebGLFramebuffer;
  const resColor = mkTex(W, H, hdrInternal, gl.RGBA, hdrType);
  const resDepth = mkTex(W, H, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, resFb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, resColor, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, resDepth, 0);

  const BW = Math.max(2, W >> 1), BH = Math.max(2, H >> 1);
  const mkBloom = () => {
    const fb = gl.createFramebuffer() as WebGLFramebuffer;
    const t = mkTex(BW, BH, hdrInternal, gl.RGBA, hdrType);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { fb, t };
  };
  const bA = mkBloom(), bB = mkBloom();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // ───────── util uniform ─────────
  const u1 = (p: Prog, n: string, v: number) => gl.uniform1f(p.u(n), v);
  const u3 = (p: Prog, n: string, v: V3) => gl.uniform3f(p.u(n), v[0], v[1], v[2]);
  const u2 = (p: Prog, n: string, a: number, b: number) => gl.uniform2f(p.u(n), a, b);
  const bindTex = (unit: number, t: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
  };

  const viewProj = (cam: Cam): M4 => {
    const b = camBasis(cam.pos, cam.look, cam.roll);
    const v = viewMatrix(cam.pos, b);
    const pr = perspective(cam.fov, W / H, NEAR, FAR);
    return mat4Mul(pr, v);
  };

  const setFog = (p: Prog, s: RenderState) => {
    const pr = s.preset;
    u3(p, "uFog", pr.fog);
    u3(p, "uSunCol", pr.sunCol);
    u3(p, "uAmb", pr.amb);
    u3(p, "uSunDir", norm(pr.sunDir));
    u3(p, "uCam", s.cam.pos);
    u1(p, "uFogNear", pr.fogNear);
    u1(p, "uFogFar", pr.fogFar);
    u1(p, "uSplit", pr.split);
    u1(p, "uGlow", pr.glow);
    u1(p, "uMist", pr.mist);
  };

  const drawLayer = (l: GpuLayer) => {
    gl.bindVertexArray(l.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, l.n, gl.UNSIGNED_INT, 0, l.inst);
  };

  const render = (s: RenderState, clear: boolean) => {
    const b = camBasis(s.cam.pos, s.cam.look, s.cam.roll);
    const vp = viewProj(s.cam);
    const tanY = Math.tan((s.cam.fov * Math.PI) / 360);
    const sunDir = norm(s.preset.sunDir);

    // ───── pass 1: dunia ke MSAA ─────
    gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, 1);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // langit
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(sky.p);
    u3(sky, "uRight", b.right);
    u3(sky, "uUp", b.up);
    u3(sky, "uFwd", b.fwd);
    u3(sky, "uSkyTop", s.preset.skyTop);
    u3(sky, "uSkyHor", s.preset.skyHor);
    u3(sky, "uSunDir", sunDir);
    u3(sky, "uSunCol", s.preset.sunCol);
    u3(sky, "uFog", s.preset.fog);
    u2(sky, "uTan", tanY * (W / H), tanY);
    u1(sky, "uGlow", s.preset.glow);
    u1(sky, "uTime", s.time);
    gl.bindVertexArray(quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.DEPTH_TEST);

    // tinta (lambung terbalik)
    gl.useProgram(world.p);
    gl.uniformMatrix4fv(world.u("uVP"), false, vp);
    u1(world, "uTime", s.time);
    u3(world, "uCam", s.cam.pos);
    setFog(world, s);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    u1(world, "uLeaf", 0);
    for (const l of s.layers) {
      if (l.ink > 0) {
        u1(world, "uInk", l.ink * 2.2 * pxScale);
        drawLayer(l);
      }
    }
    u1(world, "uInk", 0);

    // padat
    gl.cullFace(gl.BACK);
    for (const l of s.layers) {
      if (l.noCull || l.leaf) gl.disable(gl.CULL_FACE);
      else gl.enable(gl.CULL_FACE);
      u1(world, "uLeaf", l.leaf ? 1 : 0);
      drawLayer(l);
    }

    // tanah
    if (s.ground) {
      const g = s.ground;
      gl.useProgram(ground.p);
      gl.uniformMatrix4fv(ground.u("uVP"), false, vp);
      u1(ground, "uTime", s.time);
      u1(ground, "uInk", 0);
      u3(ground, "uCam", s.cam.pos);
      setFog(ground, s);
      bindTex(0, g.tex.tex);
      gl.uniform1i(ground.u("uMap"), 0);
      gl.uniform4f(ground.u("uBounds"), g.bounds[0], g.bounds[1], g.bounds[2], g.bounds[3]);
      gl.uniform3f(ground.u("uHole"), g.hole[0], g.hole[1], g.hole[2]);
      gl.enable(gl.CULL_FACE);
      drawLayer(g.layer);
    }

    // kartu karakter (alpha-test + tepi lunak)
    gl.disable(gl.CULL_FACE);
    gl.useProgram(card.p);
    gl.uniformMatrix4fv(card.u("uVP"), false, vp);
    setFog(card, s);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(quadVao);
    const camPos = s.cam.pos;
    const sorted = [...s.cards].sort((a, c) => {
      const da = (a.origin[0] - camPos[0]) ** 2 + (a.origin[2] - camPos[2]) ** 2;
      const dc = (c.origin[0] - camPos[0]) ** 2 + (c.origin[2] - camPos[2]) ** 2;
      return dc - da;
    });
    for (const c of sorted) {
      bindTex(0, c.tex.tex);
      gl.uniform1i(card.u("uMap"), 0);
      u3(card, "uOrigin", c.origin);
      u3(card, "uRight", c.right);
      u3(card, "uUp", c.up);
      u2(card, "uSize", c.size[0], c.size[1]);
      u2(card, "uAnchor", c.anchor[0], c.anchor[1]);
      u1(card, "uRot", c.rot);
      u3(card, "uTint", c.tint);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // sprite lunak (debu, partikel cahaya, bayangan kontak), jauh ke dekat, tanpa tulis depth
    gl.useProgram(soft.p);
    gl.uniformMatrix4fv(soft.u("uVP"), false, vp);
    setFog(soft, s);
    u3(soft, "uCam", s.cam.pos);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    const sortedS = [...s.softs].sort((a, c) => {
      const da = (a.origin[0] - camPos[0]) ** 2 + (a.origin[1] - camPos[1]) ** 2 + (a.origin[2] - camPos[2]) ** 2;
      const dc = (c.origin[0] - camPos[0]) ** 2 + (c.origin[1] - camPos[1]) ** 2 + (c.origin[2] - camPos[2]) ** 2;
      return dc - da;
    });
    for (const sp of sortedS) {
      bindTex(0, sp.tex.tex);
      gl.uniform1i(soft.u("uMap"), 0);
      u3(soft, "uOrigin", sp.origin);
      u3(soft, "uRight", sp.right);
      u3(soft, "uUp", sp.up);
      u2(soft, "uSize", sp.size[0], sp.size[1]);
      u2(soft, "uAnchor", sp.anchor[0], sp.anchor[1]);
      u1(soft, "uRot", 0);
      gl.uniform4f(soft.u("uColor"), sp.color[0], sp.color[1], sp.color[2], sp.color[3]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // ───── resolve MSAA (warna + depth) ─────
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msFb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resFb);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);

    // ───── bloom ─────
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(quadVao);
    gl.viewport(0, 0, BW, BH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bA.fb);
    gl.useProgram(bright.p);
    bindTex(0, resColor);
    gl.uniform1i(bright.u("uMap"), 0);
    u2(bright, "uStep", 1 / W, 1 / H);
    u1(bright, "uThreshold", s.preset.bloomThr * 0.9);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.useProgram(blur.p);
    gl.uniform1i(blur.u("uMap"), 0);
    for (let pass = 0; pass < 2; pass++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, bB.fb);
      bindTex(0, bA.t);
      u2(blur, "uStep", 1.6 / BW, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindFramebuffer(gl.FRAMEBUFFER, bA.fb);
      bindTex(0, bB.t);
      u2(blur, "uStep", 0, 1.6 / BH);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // ───── pasca ke kanvas ─────
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    if (clear) {
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    if (s.alpha < 0.999) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    } else gl.disable(gl.BLEND);
    gl.useProgram(post.p);
    bindTex(0, resColor);
    bindTex(1, resDepth);
    bindTex(2, bA.t);
    gl.uniform1i(post.u("uMap"), 0);
    gl.uniform1i(post.u("uDepth"), 1);
    gl.uniform1i(post.u("uBloom"), 2);
    u2(post, "uPx", 1 / W, 1 / H);
    const sp = project(vp, [s.cam.pos[0] + sunDir[0] * 800, s.cam.pos[1] + sunDir[1] * 800, s.cam.pos[2] + sunDir[2] * 800]);
    u2(post, "uSun", sp[0] * 0.5 + 0.5, sp[1] * 0.5 + 0.5);
    u3(post, "uSunCol", s.preset.sunCol);
    u1(post, "uNear", NEAR);
    u1(post, "uFar", FAR);
    u1(post, "uFocus", s.focus);
    u1(post, "uDof", s.dof * pxScale);
    u1(post, "uSat", s.preset.sat);
    const facing = Math.max(0, dot(b.fwd, sunDir));
    u1(post, "uGlow", s.preset.glow * s.sunVisible * facing * facing);
    u1(post, "uVignette", Math.min(0.95, s.preset.vignette + s.vignetteBoost));
    u1(post, "uFade", s.fade);
    u1(post, "uAlpha", s.alpha);
    gl.bindVertexArray(quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disable(gl.BLEND);
    // lepas ikatan tekstur agar tidak terjadi feedback loop pada frame berikut
    for (let i = 2; i >= 0; i--) bindTex(i, null as unknown as WebGLTexture);
    gl.activeTexture(gl.TEXTURE0);
  };

  const dispose = () => {
    const ext = gl.getExtension("WEBGL_lose_context");
    if (ext) ext.loseContext();
  };

  return { gl, w: W, h: H, upload, texFromCanvas, texFromRGBA, freeTex, softTex, render, viewProj, dispose };
}
