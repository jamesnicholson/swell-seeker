import * as SH from './shaders.js'; import { Light } from './looks.js'; import { tintSea } from './sprite.js';
import { ROWS } from '../wave/profile.js';
import { TV } from './track.js'; import { PARTS } from './particles.js';
import { COLS, STRIDE } from '../wave/wave.js';
export const VIEW_H = 270, VIEW_W = 300;
// Sideways: 270 pixels high, as wide as the screen. Upright: 300 wide and as tall as the screen, same pixel scale, more sky and sea.
export function viewSize(cw, ch) { const a = cw > 0 && ch > 0 ? cw / ch : 16 / 9; return a >= VIEW_W / VIEW_H ? { w: Math.round(VIEW_H * Math.min(2.4, a) / 2) * 2, h: VIEW_H } : { w: VIEW_W, h: Math.round(VIEW_W / Math.max(.42, a) / 2) * 2 }; }

function noiseTexture(gl) { // R streaky fbm, G finer fbm, B foam cell walls, A soft cloud. All tile.
  const N = 256, out = new Uint8Array(N * N * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lattice = n => { const g = Float32Array.from({ length: n * n }, rnd); return (x, y) => { x *= n / N; y *= n / N; const i = x | 0, j = y | 0; let f = x - i, h = y - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h);
    const a = g[(j % n) * n + i % n], b = g[(j % n) * n + (i + 1) % n], c = g[((j + 1) % n) * n + i % n], d = g[((j + 1) % n) * n + (i + 1) % n]; return a + (b - a) * f + (c - a) * h + (a - b - c + d) * f * h; }; };
  const mk = f => { const L = f.map(lattice); return (x, y) => { let v = 0, a = 1, t = 0; for (const l of L) { v += l(x, y) * a; t += a; a *= .55; } return v / t; }; };
  const A = mk([16, 32, 64]), B = mk([32, 64, 128]), C = mk([8, 16, 32, 64]);
  const G = 14, pts = Array.from({ length: G * G }, () => [rnd(), rnd()]);
  const f = [[], [], [], []];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const wx = x + (C(x, y) - .5) * 22 + N, wy = y + (C(y, x) - .5) * 22 + N, gx = wx / N * G, gy = wy / N * G, i = gx | 0, j = gy | 0; let d1 = 9, d2 = 9;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const p = pts[((j + b) % G) * G + (i + a) % G], d = Math.hypot(i + a + p[0] - gx, j + b + p[1] - gy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    f[0].push(A(x, y)); f[1].push(B(x, y)); f[2].push(1 - Math.min(1, (d2 - d1) * 1.7)); f[3].push(C(x, y));
  }
  for (const c of [0, 1, 3]) { const lo = Math.min(...f[c]), hi = Math.max(...f[c]); f[c] = f[c].map(v => (v - lo) / (hi - lo)); }
  for (let i = 0; i < N * N; i++) for (let c = 0; c < 4; c++) out[i * 4 + c] = f[c][i] * 255;
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
}

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true }); this.canvas = canvas;
    if (!gl) throw new Error('WebGL2 is not available on this device');
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } return { p, u }; };
    this.P = { mesh: prog(SH.MESH_VS, SH.MESH_FS), sky: prog(SH.SKY_VS, SH.SKY_FS), part: prog(SH.PART_VS, SH.PART_FS), spr: prog(SH.SPR_VS, SH.SPR_FS), trk: prog(SH.TRK_VS, SH.TRK_FS), post: prog(SH.SKY_VS, SH.POST_FS) };
    this.noise = noiseTexture(gl);
    const attr = (list, stride) => { let o = 0; list.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o); o += n * 4; }); };
    const vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
    this.quad = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); attr([2], 2); });
    this.mesh = vao(() => { this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, COLS * ROWS * STRIDE * 4, gl.DYNAMIC_DRAW); attr([3, 3, 4, 1], STRIDE);
      const ix = new Uint16Array((COLS - 1) * (ROWS - 1) * 6); let k = 0; for (let c = 0; c < COLS - 1; c++) for (let r = 0; r < ROWS - 1; r++) { const a = c * ROWS + r, b = a + ROWS; ix.set([a, b, a + 1, b, b + 1, a + 1], k); k += 6; }
      this.n = k; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); });
    this.parts = vao(() => { this.pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.bufferData(gl.ARRAY_BUFFER, PARTS * 32, gl.DYNAMIC_DRAW); attr([4, 4], 8); });
    this.trk = vao(() => { this.tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.tb); gl.bufferData(gl.ARRAY_BUFFER, 240 * TV * 4, gl.DYNAMIC_DRAW); attr([4, 4], TV); });
    this.light = new Light(); this.lit = this.light.now; this.tex = {}; this.cam = { x: 0, y: 2, z: 12, yaw: .4, pitch: 0 }; this.vp = new Float32Array(16); this.resize();
  }
  // Called every frame: an embedded page can start at 0x0 and grow without ever sending a resize event.
  resize() {
    const cw = this.canvas.clientWidth || innerWidth || 0, ch = this.canvas.clientHeight || innerHeight || 0; if (this.w && (!cw || !ch || cw === this.cw && ch === this.ch)) return;
    this.cw = cw; this.ch = ch; const { w, h } = viewSize(cw, ch); this.w = w; this.h = h; this.tall = Math.max(0, Math.min(1, (1.15 - w / h) / .4)); this.canvas.width = w; this.canvas.height = h;
  }
  camera(c, dir) { // right-handed view, mirrored on x when the wave peels the other way
    this.cam = c; this.dir = dir; const tanY = this.tanY = Math.tan(c.fov / 2) * this.h / VIEW_H, asp = this.w / this.h, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    const R = [cy, 0, -sy], F = [-sy * cp, sp, -cy * cp], U = [sy * sp, cp, cy * sp]; Object.assign(this, { R, F, U });
    const n = .3, f = 1200, d = v => v[0] * c.x + v[1] * c.y + v[2] * c.z, X = dir / (tanY * asp), Y = 1 / tanY, A = (f + n) / (f - n), B = -2 * f * n / (f - n), V = this.vp;
    for (let i = 0; i < 3; i++) { V[i * 4] = R[i] * X; V[i * 4 + 1] = U[i] * Y; V[i * 4 + 2] = F[i] * A; V[i * 4 + 3] = F[i]; }
    V[12] = -d(R) * X; V[13] = -d(U) * Y; V[14] = -d(F) * A + B; V[15] = -d(F); this.px = this.h / 2 / tanY;
  }
  project(x, y, z) { const V = this.vp, w = V[3] * x + V[7] * y + V[11] * z + V[15]; return { x: ((V[0] * x + V[4] * y + V[8] * z + V[12]) / w * .5 + .5) * this.w, y: (.5 - (V[1] * x + V[5] * y + V[9] * z + V[13]) / w * .5) * this.h, w, d: (V[2] * x + V[6] * y + V[10] * z + V[14]) / w }; }
  weather(name, hour, k, sky) { this.lit = this.light.toward(name, hour, k, sky?.now); this.sky = sky; this.phase = this.light.phase; tintSea(this.lit.water); }
  // Upright: higher, and behind the breaking lip. When the next wave peels the other way the sun drifts across with the camera.
  sun() { const k = this.tall, az = (this.sunSide ?? 1) * (.06 + .46 * k) * -this.dir, el = (.154 + .15 * k) * this.lit.high, c = Math.cos(el); return [Math.sin(az) * c, Math.sin(el), -Math.cos(az) * c]; }
  use(P, g) { const gl = this.gl, u = P.u; gl.useProgram(P.p); const f = (k, v) => u[k] && gl.uniform1f(u[k], v);
    f('uT', g.time); f('uOX', this.ox || 0); f('uScroll', g.wave.z); f('uTube', g.tube); f('uH', g.wave.cfg.wave.height * g.wave.size); f('uClose', g.wave.prof.closeAge); f('uDir', this.dir); f('uTall', this.tall); f('uFoam', g.foam ?? 1); if (u.uSun) gl.uniform3f(u.uSun, ...this.sun()); f('uPx', this.px); f('uWhite', Math.min(1.25, g.wave.cfg.wave.whitewater)); f('uFlash', g.flash || 0); f('uLens', g.lens || 0); const X = this.sky, N = X?.now; f('uChop', Math.max(g.wave.cfg.wave.chop, N ? N.wind * .32 : 0)); if (N) { f('uRain', N.rain); f('uHaze', N.haze); f('uWind', N.wind); f('uDrift', X.drift); f('uBolt', X.flash); }
    const L = this.lit; if (u['uW[0]']) gl.uniform3fv(u['uW[0]'], L.water); if (u['uS[0]']) gl.uniform3fv(u['uS[0]'], L.sky); for (const [n, v] of [['uGlow', L.glow], ['uFoamT', L.foam], ['uAmb', L.amb], ['uCloudT', L.cloud]]) if (u[n]) gl.uniform3f(u[n], ...v); f('uSunny', L.sun); f('uMoon', L.moon); f('uBed', L.bed); f('uCover', L.cover); f('uLand', L.land);
    if (u.uSwell) gl.uniform4f(u.uSwell, ...(g.swell || [0, 0, 0, 0])); if (u.uSurf) gl.uniform4f(u.uSurf, ...(g.surf || [0, 0, 0, 0])); if (u.uCam) gl.uniform3f(u.uCam, this.cam.x, this.cam.y, this.cam.z); if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, this.vp); if (u.uNoise) gl.uniform1i(u.uNoise, 0); }
  draw(g) {
    const gl = this.gl, P = this.P; gl.viewport(0, 0, this.w, this.h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    this.use(P.mesh, g); gl.bindVertexArray(this.mesh); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.wave.verts); gl.drawElements(gl.TRIANGLES, this.n, gl.UNSIGNED_SHORT, 0);
    this.use(P.sky, g); gl.uniformMatrix3fv(P.sky.u.uRay, false, [...this.R, ...this.U, ...this.F.map(v => -v)]); gl.uniform2f(P.sky.u.uFoc, this.tanY * this.w / this.h, this.tanY); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const tk = g.track; if (tk && tk.count) { this.use(P.trk, g); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.trk); gl.bindBuffer(gl.ARRAY_BUFFER, this.tb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, tk.data, 0, tk.count * TV);
      for (const [o, n] of tk.runs) if (n > 2) gl.drawArrays(gl.TRIANGLE_STRIP, o, n); gl.depthMask(true); gl.disable(gl.BLEND); }
    for (const s of g.sprites || []) this.sprite(s, g, false);
    for (const s of g.sprites || []) if (s.ghost) this.sprite(s, g, true); // seen through the wave, but never through spray
    if (g.partCount) { this.use(P.part, g); gl.bindVertexArray(this.parts); gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.partData, 0, g.partCount * 8); gl.drawArrays(gl.POINTS, 0, g.partCount); }
    gl.disable(gl.DEPTH_TEST);
    if (g.tube > .02 || g.flash > .02 || g.lens > .02 || this.sky?.now.rain > .02) { this.use(P.post, g); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.bindVertexArray(null);
  }
  sprite(s, g, ghost) { // s: {key, img, size, px, py, depth, dirty} px,py = screen pixel of the anchor (centre)
    const gl = this.gl; gl.activeTexture(gl.TEXTURE1); let t = this.tex[s.key];
    if (!t) { t = this.tex[s.key] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); }
    gl.bindTexture(gl.TEXTURE_2D, t); if (!ghost) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, s.size, s.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, s.img);
    this.use(this.P.spr, g); const u = this.P.spr.u; gl.uniform1i(u.uTex, 1); gl.uniform1f(u.uGhost, ghost ? 1 : 0); gl.uniform1f(u.uZ, s.depth);
    gl.uniform4f(u.uR, Math.round(s.px) / this.w * 2 - 1, 1 - Math.round(s.py) / this.h * 2, s.size / this.w, s.size / this.h);
    if (ghost) { gl.depthFunc(gl.GREATER); gl.depthMask(false); } gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0);
  }
}
