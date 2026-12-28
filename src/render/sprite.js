// Rasterises the skeleton and board straight to pixels at game resolution: three tones per material, one-pixel outline.
const N = 144, C = N / 2;
const MAT = { skin: ['8a4a34', 'c47a52', 'f0ac78'], vest: ['8c2338', 'd8433f', 'ff8058'], short: ['b26a24', 'f0ae34', 'ffe07c'], hair: ['8a5a2a', 'dba04a', 'ffe29a'], deck: ['b7a792', 'f1e4c6', 'fffaea'], stripe: ['a83a3a', 'f0644c', 'ff9068'], under: ['5f93a4', '9fd0d2', 'd6f2ea'] };
for (const k in MAT) MAT[k] = MAT[k].map(h => (255 << 24 | parseInt(h.slice(4), 16) << 16 | parseInt(h.slice(2, 4), 16) << 8 | parseInt(h.slice(0, 2), 16)) >>> 0);
const LINE = (255 << 24 | 0x34 << 16 | 0x14 << 8 | 0x0c) >>> 0;
export class SpriteRaster {
  constructor(key) { this.key = key; this.size = N; this.buf = new Uint32Array(N * N); this.out = new Uint32Array(N * N); this.img = new Uint8Array(this.out.buffer); this.zb = new Float32Array(N * N); }
  begin() { this.buf.fill(0); this.zb.fill(-1e9); }
  capsule(a, b, ra, rb, mat) { // a,b = [px, py(down), depth toward viewer]
    const M = MAT[mat], x0 = Math.max(0, Math.floor(Math.min(a[0] - ra, b[0] - rb) + C)), x1 = Math.min(N - 1, Math.ceil(Math.max(a[0] + ra, b[0] + rb) + C)), y0 = Math.max(0, Math.floor(Math.min(a[1] - ra, b[1] - rb) + C)), y1 = Math.min(N - 1, Math.ceil(Math.max(a[1] + ra, b[1] + rb) + C));
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-6;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5 - C - a[0], py = y + .5 - C - a[1]; let t = (px * dx + py * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const r = ra + (rb - ra) * t, ex = px - dx * t, ey = py - dy * t, d2 = ex * ex + ey * ey; if (d2 > r * r) continue;
      const h = Math.sqrt(r * r - d2), z = a[2] + (b[2] - a[2]) * t + h, i = y * N + x; if (z < this.zb[i]) continue; this.zb[i] = z; const l = (ex * .5 - ey * .75 + h * .35) / r; this.buf[i] = M[l > .5 ? 2 : l > -.22 ? 1 : 0]; }
  }
  tri(a, b, c, col) { const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) + C)), x1 = Math.min(N - 1, Math.ceil(Math.max(a[0], b[0], c[0]) + C)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) + C)), y1 = Math.min(N - 1, Math.ceil(Math.max(a[1], b[1], c[1]) + C)), D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(D) < 1e-6) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5 - C, py = y + .5 - C, u = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / D, v = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / D, w = 1 - u - v; if (u < -.02 || v < -.02 || w < -.02) continue; const z = u * a[2] + v * b[2] + w * c[2], i = y * N + x; if (z >= this.zb[i]) { this.zb[i] = z; this.buf[i] = col; } } }
  board(f, topFacing) { // f(x,y,z) board metres -> pixels
    const n = 14, W = t => .27 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t + .06), t > 0 ? 2.1 : 3.2)), .6), Y = t => .10 * Math.pow(Math.abs(t), 3), S = [-1, -.42, .42, 1], M = topFacing ? ['deck', 'stripe', 'deck'] : ['under', 'stripe', 'under'];
    for (let i = 0; i < n; i++) { const t0 = i / n * 1.94 - 1, t1 = (i + 1) / n * 1.94 - 1; for (let k = 0; k < 3; k++) { const a = f(t0 * 1.02, Y(t0), W(t0) * S[k]), b = f(t1 * 1.02, Y(t1), W(t1) * S[k]), c = f(t1 * 1.02, Y(t1), W(t1) * S[k + 1]), d = f(t0 * 1.02, Y(t0), W(t0) * S[k + 1]), col = MAT[M[k]][k === 0 ? 1 : k === 1 ? (i === 4 || i === 9 ? 2 : 1) : 2]; this.tri(a, b, c, col); this.tri(a, c, d, col); }
      for (const s of [-1, 1]) this.capsule(f(t0 * 1.02, Y(t0), W(t0) * s), f(t1 * 1.02, Y(t1), W(t1) * s), .75, .75, 'deck'); } }
  body(j, f, k) { // k = pixels per metre
    const ik = (a, b, l1, l2, bend) => { const d = b.map((v, i) => v - a[i]), L = Math.min(l1 + l2 - .01, Math.hypot(...d)) || .01, x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = d.map(v => v / (Math.hypot(...d) || 1)), dot = bend.reduce((s, v, i) => s + v * n[i], 0), e = bend.map((v, i) => v - n[i] * dot), el = Math.hypot(...e) || 1; return a.map((v, i) => v + n[i] * x + e[i] / el * h); };
    const F = p => f(p[0], p[1], p[2]), cap = (a, b, ra, rb, m) => this.capsule(F(a), F(b), Math.max(1.05, ra * k), Math.max(1.05, rb * k), m), off = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z];
    const { pelvis: p, chest: c, head: h } = j;
    for (const [foot, s] of [[j.footF, 1], [j.footB, -1]]) { const hip = off(p, .07 * s, -.03, 0), knee = ik(hip, foot, .43, .43, [.45 * s, .25, .9]), mid = knee.map((v, i) => hip[i] + (v - hip[i]) * .72); cap(hip, knee, .085, .066, 'skin'); cap(hip, mid, .105, .098, 'short'); cap(knee, foot, .062, .044, 'skin'); cap(foot, off(foot, .03, 0, .12), .042, .036, 'skin'); }
    cap(p, off(p, 0, .06, 0), .12, .125, 'short'); cap(off(p, 0, .1, 0), c, .115, .145, 'vest');
    for (const [hand, s] of [[j.handF, 1], [j.handB, -1]]) { const sh = off(c, .15 * s, .07, 0), el = ik(sh, hand, .29, .29, [.2 * s, -.8, -.4]), m = el.map((v, i) => sh[i] + (v - sh[i]) * .5); cap(sh, el, .055, .046, 'skin'); cap(sh, m, .066, .06, 'vest'); cap(el, hand, .046, .04, 'skin'); }
    cap(c, h, .05, .05, 'skin'); cap(h, off(h, .01, .03, .015), .1, .1, 'skin'); cap(off(h, -.02, .07, -.03), off(h, -.05, .0, -.05), .105, .09, 'hair');
  }
  end() { const B = this.buf, O = this.out; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; O[i] = B[i] || (B[i - 1] || B[i + 1] || B[i - N] || B[i + N] ? LINE : 0); } }
}
