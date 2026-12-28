// Rasterises the skeleton and board straight to pixels at game resolution. Four tones per material (the last is the low sun
// catching an edge), outlines tinted by what they surround, and a real waterline: whatever is under the surface is seen through it.
const N = 160, C = N / 2;
const hex = h => (255 << 24 | parseInt(h.slice(4), 16) << 16 | parseInt(h.slice(2, 4), 16) << 8 | parseInt(h.slice(0, 2), 16)) >>> 0;
//        shadow    body      light     sun edge  outline
const MAT = {
  skin:   ['8b4636', 'bf7350', 'e39a69', 'ffcf94', '43202a'],
  vest:   ['7c1f3c', 'c33540', 'ec5b46', 'ff9f63', '3c1029'],
  sleeve: ['1d3a5c', '2b5a80', '3f82a2', '8fcac4', '10203c'],
  short:  ['1c5563', '2a8587', '55b7a4', 'b5ecc4', '0f2d41'],
  trim:   ['c08a5a', 'f0d6a4', 'fff1cc', 'fffbe8', '5a3a34'],
  hair:   ['8a5426', 'cf8f3c', 'f2c265', 'ffeba6', '4a2820'],
  deck:   ['bfa68e', 'eedfc0', 'fdf4dc', 'fffdf2', '4a3b4a'],
  coral:  ['b23f45', 'ec6a4d', 'ff9468', 'ffc48c', '4f1c30'],
  teal:   ['1f7280', '35a3a0', '72d0bb', 'c2f3d8', '12384c'],
  pad:    ['2a3148', '3f4a66', '5a6886', '8f9db0', '161b30'],
  under:  ['5f93a4', '94c6cc', 'cdebe4', 'f4fff4', '22425c'],
  leash:  ['20304a', '35486a', '4f6688', '7f98ac', '10203c'],
  eye:    ['2a1426', '2a1426', '2a1426', '2a1426', '43202a'],
};
const LINES = [0]; { let i = 1; for (const k in MAT) { const m = MAT[k].map(hex); LINES[i] = m[4]; m.id = i++; MAT[k] = m; } }
const SEA = [[14, 74, 116], [7, 50, 94], [5, 34, 74]], GLOW = hex('d8f6e6'), GLOW2 = hex('74cfc6'), FOAM = hex('ffffff');
const toSea = (c, d, k) => { const s = SEA[Math.min(2, d * 5 | 0)], f = (sh, v) => Math.round((c >> sh & 255) * (sh ? 1 : .72) * (1 - k) + (v + (sh ? 26 : 0)) * k) << sh; // red dies first under water
  return (255 << 24 | f(16, s[2]) | f(8, s[1]) | f(0, s[0])) >>> 0; };
export class SpriteRaster {
  constructor(key) { this.key = key; this.size = N; this.buf = new Uint32Array(N * N); this.id = new Uint8Array(N * N); this.out = new Uint32Array(N * N); this.img = new Uint8Array(this.out.buffer); this.zb = new Float32Array(N * N); this.sun = 1; }
  begin(sun = 1) { this.buf.fill(0); this.id.fill(0); this.zb.fill(-1e9); this.sun = sun; }
  capsule(a, b, ra, rb, mat, lift = 0) { // a,b = [px, py(down), depth toward viewer]; lift wins ties so small details stay on top
    const M = MAT[mat], x0 = Math.max(0, Math.floor(Math.min(a[0] - ra, b[0] - rb) + C)), x1 = Math.min(N - 1, Math.ceil(Math.max(a[0] + ra, b[0] + rb) + C)), y0 = Math.max(0, Math.floor(Math.min(a[1] - ra, b[1] - rb) + C)), y1 = Math.min(N - 1, Math.ceil(Math.max(a[1] + ra, b[1] + rb) + C));
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-6, sun = this.sun;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5 - C - a[0], py = y + .5 - C - a[1]; let t = (px * dx + py * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const r = ra + (rb - ra) * t, ex = px - dx * t, ey = py - dy * t, d2 = ex * ex + ey * ey; if (d2 > r * r) continue;
      const h = Math.sqrt(r * r - d2), z = a[2] + (b[2] - a[2]) * t + h + lift, i = y * N + x; if (z < this.zb[i]) continue; this.zb[i] = z; const l = (ex * .5 * sun - ey * .7 + h * .3) / r, rim = (ex * sun * .85 - ey * .5) / r; this.buf[i] = M[rim > .74 && r > 1.6 ? 3 : l > .42 ? 2 : l > -.26 ? 1 : 0]; this.id[i] = M.id; }
  }
  tri(a, b, c, mat, tone) { const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) + C)), x1 = Math.min(N - 1, Math.ceil(Math.max(a[0], b[0], c[0]) + C)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) + C)), y1 = Math.min(N - 1, Math.ceil(Math.max(a[1], b[1], c[1]) + C)), D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(D) < 1e-6) return;
    const M = MAT[mat]; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5 - C, py = y + .5 - C, u = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / D, v = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / D, w = 1 - u - v; if (u < -.02 || v < -.02 || w < -.02) continue; const z = u * a[2] + v * b[2] + w * c[2], i = y * N + x; if (z >= this.zb[i]) { this.zb[i] = z; this.buf[i] = M[tone]; this.id[i] = M.id; } } }
  board(f, topFacing) { // f(x,y,z) board metres -> pixels
    const n = 18, W = t => .285 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t + .06), t > 0 ? 2.1 : 3.4)), .58), Y = t => (t > 0 ? .13 : .06) * Math.pow(Math.abs(t), 3), S = [-1, -.62, -.12, .12, .62, 1];
    const paint = (i, k) => !topFacing ? (k === 2 ? 'teal' : 'under') : i < 4 && i > 0 && k > 0 && k < 4 ? 'pad' : i === 12 || i === 13 ? 'coral' : i === 14 ? 'trim' : i > 14 ? 'teal' : k === 2 ? 'trim' : k === 0 || k === 4 ? 'deck' : 'deck';
    for (let i = 0; i < n; i++) { const t0 = i / n * 1.94 - 1, t1 = (i + 1) / n * 1.94 - 1; for (let k = 0; k < 5; k++) { const a = f(t0 * 1.02, Y(t0), W(t0) * S[k]), b = f(t1 * 1.02, Y(t1), W(t1) * S[k]), c = f(t1 * 1.02, Y(t1), W(t1) * S[k + 1]), d = f(t0 * 1.02, Y(t0), W(t0) * S[k + 1]), m = paint(i, k), tone = k === 2 && m === 'trim' && i < 14 ? 0 : k > 3 ? 2 : 1; this.tri(a, b, c, m, tone); this.tri(a, c, d, m, tone); }
      for (const s of [-1, 1]) this.capsule(f(t0 * 1.02, Y(t0) - .02, W(t0) * s), f(t1 * 1.02, Y(t1) - .02, W(t1) * s), .8, .8, i > 14 && topFacing ? 'teal' : 'deck'); }
    for (const z of [-.13, .13]) this.tri(f(-.86, 0, z), f(-.66, 0, z), f(-.88, -.16, z), 'pad', 1); // fins
  }
  body(j, f, k) { // k = pixels per metre
    const len = v => Math.hypot(...v) || 1, unit = v => { const l = len(v); return v.map(x => x / l); }, add = (a, ...bs) => bs.reduce((r, [v, s]) => r.map((x, i) => x + v[i] * s), a), Y = [0, 1, 0];
    const ik = (a, b, l1, l2, bend) => { const d = b.map((v, i) => v - a[i]), D = len(d), L = Math.min(l1 + l2 - .01, D), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = d.map(v => v / D), dt = bend.reduce((s, v, i) => s + v * n[i], 0), e = unit(bend.map((v, i) => v - n[i] * dt)); return a.map((v, i) => v + n[i] * x + e[i] * h); };
    const cap = (a, b, ra, rb, m, lift) => this.capsule(f(...a), f(...b), Math.max(1.05, ra * k), Math.max(1.05, rb * k), m, lift), mid = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const { pelvis: p, chest: c, head: h } = j, ch = [Math.sin(j.turn), 0, Math.cos(j.turn)], fr = [Math.cos(j.turn), 0, -Math.sin(j.turn)], spine = unit(c.map((v, i) => v - p[i]));
    const lie = 1 - Math.min(1, Math.max(0, spine[1]) * 1.4);
    // legs: baggy boardshorts to the knee, pale side stripe
    for (const [foot, s] of [[j.footF, 1], [j.footB, -1]]) { const hip = add(p, [fr, .08 * s], [Y, -.02]), knee = ik(hip, foot, .44, .43, add([0, 0, 0], [ch, .9], [Y, .3], [fr, .42 * s])), hem = mid(hip, knee, .8);
      cap(knee, foot, .066, .046, 'skin'); cap(hem, knee, .074, .068, 'skin'); cap(hip, hem, .108, .106, 'short'); cap(mid(hip, knee, .7), hem, .108, .11, 'trim', -.4); const toe = unit(add([0, 0, 0], [ch, 1 - lie], [spine, -lie], [Y, -.1])); cap(foot, add(foot, [toe, .13]), .043, .036, 'skin'); }
    // torso: hips, waist, chest that is widest at the shoulders
    cap(p, add(p, [spine, .07]), .118, .118, 'short'); cap(add(p, [spine, .1]), mid(p, c, .6), .108, .12, 'vest'); cap(mid(p, c, .55), c, .122, .135, 'vest'); cap(add(c, [fr, -.1], [spine, .02]), add(c, [fr, .1], [spine, .02]), .102, .102, 'vest');
    for (const [hand, s] of [[j.handF, 1], [j.handB, -1]]) { const sh = add(c, [fr, .165 * s], [spine, .05]), up = s < 0 && j.lift > .3 ? 1 : j.elbow, el = ik(sh, hand, .29, .28, add([0, 0, 0], [Y, .85 * up], [ch, up > 0 ? .1 : -.45], [fr, .4 * s]));
      cap(sh, el, .06, .05, 'skin'); cap(sh, mid(sh, el, .62), .074, .064, 'sleeve'); cap(el, hand, .049, .04, 'skin'); cap(hand, hand, .05, .05, 'skin'); }
    // head: turned to where he is looking; sun-bleached mop at the back, face at the front
    const L = unit(j.look), side = unit([L[2], 0, -L[0]]); cap(c, h, .052, .052, 'skin'); cap(h, add(h, [Y, .035]), .112, .108, 'skin'); cap(add(h, [L, .1], [Y, -.02]), add(h, [L, .1], [Y, -.02]), .034, .034, 'skin');
    cap(add(h, [Y, .085], [L, -.015]), add(h, [Y, .0], [L, -.07]), .122, .108, 'hair'); cap(add(h, [Y, .0], [L, -.075]), add(h, [Y, -.09], [L, -.085]), .1, .07, 'hair'); cap(add(h, [Y, .125], [L, .05]), add(h, [Y, .14], [L, -.05]), .068, .085, 'hair');
    for (const s of [-1, 1]) { const e = f(...add(h, [L, .108], [side, .048 * s], [Y, .012])); this.capsule(e, e, .62, .62, 'eye', .5); }
  }
  leash(a, b, f) { let p = f(...a); for (let i = 1; i <= 7; i++) { const t = i / 7, q = f(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * 3.14) * .05, a[2] + (b[2] - a[2]) * t + Math.sin(t * 3.14) * .16); this.capsule(p, q, .7, .7, 'leash'); p = q; } }
  // Planing: the face hides whatever part of the board is pressed into it, and white water piles along the line where it goes in.
  plane({ h, t, bite, speed }) {
    const O = this.out, I = this.id, Z = this.zb, D = this.hd || (this.hd = new Float32Array(N * N)), G = MAT.board || (MAT.board = new Set(['deck', 'coral', 'teal', 'pad', 'under', 'trim'].map(m => MAT[m].id))); D.fill(9);
    for (let y = 1; y < N - 1; y++) for (let x = 2; x < N - 2; x++) { const i = y * N + x; if (!O[i]) continue; const own = I[i] || I[i - N] || I[i - 1] || I[i + 1] || I[i + N]; if (!G.has(own)) continue; D[i] = h(x + .5 - C, y + .5 - C, Z[i]) + .012 * Math.sin(x * .7 + t * 9) + .01 * Math.sin(x * .31 - t * 13); }
    const lip = .02 + .035 * Math.min(1, speed / 9) + .03 * bite;
    for (let y = 1; y < N - 1; y++) for (let x = 2; x < N - 2; x++) { const i = y * N + x, d = D[i]; if (d < -.045) { O[i] = 0; D[i] = -9; } }
    // foam only along the waterline: where the board meets open water, never across the deck
    for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) { const i = y * N + x, d = D[i]; if (d > lip || d < -8) continue; let rim = 0; for (const n of [N, 1, -1, -N]) if (!O[i + n]) rim = 2; else if (!O[i + 2 * n]) rim ||= 1;
      if (!rim || rim < 2 && Math.sin(x * .8 + t * 11) + bite < .5) { if (d < -.01) O[i] = toSea(O[i], .05, .3); continue; } const g = Math.sin(x * 1.1 + t * 23) + Math.sin(x * .47 + y * .9 - t * 17); O[i] = g > .75 - bite * .9 ? FOAM : g > -.35 - bite * .6 ? GLOW : d < 0 ? toSea(O[i], .1, .6) : GLOW2; }
  }
  // sea: null, or { h(px,py,depth) -> metres above the surface, t }
  end(sea) {
    const B = this.buf, I = this.id, O = this.out, Z = this.zb; O.fill(0);
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (B[i]) { O[i] = B[i]; continue; } let b = 0; for (const n of [i - N, i - 1, i + 1, i + N]) if (B[n] && (!b || Z[n] > Z[b])) b = n; if (b) { O[i] = LINES[I[b]]; Z[i] = Z[b]; } }
    if (sea && sea.ride) return this.plane(sea); if (!sea) return; const wet = this.wet || (this.wet = new Uint32Array(N * N)), { h, t } = sea; wet.fill(0);
    let low = -1; const H = (x, i, y) => h(x + .5 - C, y + .5 - C, Z[i]) + .018 * Math.sin(x * .55 + t * 2.4);
    // under the surface: bent sideways by the ripples, sinking into the blue
    for (let y = 1; y < N - 1; y++) { const shift = Math.round(Math.sin(y * .7 + t * 2.6) * .8); for (let x = 2; x < N - 2; x++) { const i = y * N + x; if (!O[i]) continue; const d = -H(x, i, y); if (d <= 0) { wet[i] = O[i]; if (y > low) low = y; continue; }
      const q = i + shift; if (d > .62 || d > .34 && (x + y & 1) || I[i] === 0) continue; if (!wet[q]) wet[q] = toSea(O[i], d, Math.min(.88, .5 + d * .8)); } }
    // broken reflection of what is above it, in horizontal slivers
    if (low > 0) for (let d = 1; d < 30 && low + d < N - 1; d++) { const y = low + d, sy = low - Math.round(d * 1.25), w = Math.round(Math.sin(d * .9 - t * 3) * (1 + d * .06)); if (sy < 1 || Math.sin(d * 1.7 + t * 2.1) < -.45 + d * .035) continue; for (let x = 4; x < N - 4; x++) { const s = sy * N + x + w, i = y * N + x; if (!wet[i] && B[s] && H(x, s, sy) > 0) wet[i] = toSea(B[s], .1, .56 + d * .011); } }
    // bright lip of water where it meets him
    for (let y = 1; y < N - 1; y++) for (let x = 2; x < N - 2; x++) { const i = y * N + x; if (!O[i]) continue; const d = H(x, i, y), e = O[i + N] ? H(x, i + N, y + 1) : -1; if (d > 0 && d < .07 && e <= 0) { const g = Math.sin(x * .8 + t * 3.1) + Math.sin(x * .33 - t * 1.7); if (g > -.5) wet[i + (O[i + N] ? N : 0)] = g > .7 ? GLOW : GLOW2; } }
    O.set(wet);
  }
}
