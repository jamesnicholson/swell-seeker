// Rasterises the skeleton and board straight to pixels at game resolution. Four tones per material (the last is the low sun
// catching an edge), outlines tinted by what they surround, and a real waterline: whatever is under the surface is seen through it.
const N = 208, C = N / 2;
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
  navy:   ['14204a', '23387a', '3b5ba8', '86a6dc', '0a1230'],
  gold:   ['b87a24', 'f0b23c', 'ffd468', 'fff0b0', '55301c'],
  pink:   ['a83a72', 'ee6a9c', 'ff9cbc', 'ffd2dc', '4c1838'],
  leash:  ['20304a', '35486a', '4f6688', '7f98ac', '10203c'],
  stripe: ['c08a5a', 'f0d6a4', 'fff1cc', 'fffbe8', '5a3a34'],
  eye:    ['2a1426', '2a1426', '2a1426', '2a1426', '43202a'],
};
const LINES = [0], SHADE = [0]; { let i = 1; for (const k in MAT) { const m = MAT[k].map(hex); LINES[i] = m[4]; SHADE[i] = m[0]; m.id = i++; MAT[k] = m; } }
export function tintSea(w) { for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) SEA[i][k] = w[(3 - i) * 3 + k]; } // what is under the surface takes the colour of today's water
const FLESH = new Set(['skin', 'vest', 'sleeve', 'short', 'stripe', 'hair'].map(m => MAT[m].id));
const SEA = [[14, 74, 116], [7, 50, 94], [5, 34, 74]], GLOW = hex('d8f6e6'), GLOW2 = hex('74cfc6'), FOAM = hex('ffffff');
const toSea = (c, d, k) => { const s = SEA[Math.min(2, d * 5 | 0)], f = (sh, v) => Math.round((c >> sh & 255) * (sh ? 1 : .72) * (1 - k) + (v + (sh ? 26 : 0)) * k) << sh; // red dies first under water
  return (255 << 24 | f(16, s[2]) | f(8, s[1]) | f(0, s[0])) >>> 0; };
export class SpriteRaster {
  constructor(key) { this.key = key; this.size = N; this.buf = new Uint32Array(N * N); this.id = new Uint8Array(N * N); this.out = new Uint32Array(N * N); this.img = new Uint8Array(this.out.buffer); this.zb = new Float32Array(N * N); this.sun = 1; }
  begin(sun = 1) { this.buf.fill(0); this.id.fill(0); this.zb.fill(-1e9); this.sun = sun; }
  capsule(a, b, ra, rb, mat, lift = 0, dim = 0) { // a,b = [px, py(down), depth toward viewer]; lift wins ties so small details stay on top; dim = a limb on the far side, out of the sun
    const M = MAT[mat], x0 = Math.max(0, Math.floor(Math.min(a[0] - ra, b[0] - rb) + C)), x1 = Math.min(N - 1, Math.ceil(Math.max(a[0] + ra, b[0] + rb) + C)), y0 = Math.max(0, Math.floor(Math.min(a[1] - ra, b[1] - rb) + C)), y1 = Math.min(N - 1, Math.ceil(Math.max(a[1] + ra, b[1] + rb) + C));
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-6, sun = this.sun;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5 - C - a[0], py = y + .5 - C - a[1]; let t = (px * dx + py * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const r = ra + (rb - ra) * t, ex = px - dx * t, ey = py - dy * t, d2 = ex * ex + ey * ey; if (d2 > r * r) continue;
      const h = Math.sqrt(r * r - d2), z = a[2] + (b[2] - a[2]) * t + h + lift, i = y * N + x; if (z < this.zb[i]) continue; this.zb[i] = z; const l = (ex * .5 * sun - ey * .7 + h * .3) / r - dim, rim = (ex * sun * .85 - ey * .5) / r; this.buf[i] = M[rim > .74 && r > 1.6 && !dim ? 3 : l > .42 ? 2 : l > -.26 ? 1 : 0]; this.id[i] = M.id; }
  }
  tri(a, b, c, mat, tone) { const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) + C)), x1 = Math.min(N - 1, Math.ceil(Math.max(a[0], b[0], c[0]) + C)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) + C)), y1 = Math.min(N - 1, Math.ceil(Math.max(a[1], b[1], c[1]) + C)), D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(D) < 1e-6) return;
    const M = MAT[mat]; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5 - C, py = y + .5 - C, u = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / D, v = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / D, w = 1 - u - v; if (u < -.02 || v < -.02 || w < -.02) continue; const z = u * a[2] + v * b[2] + w * c[2], i = y * N + x; if (z >= this.zb[i]) { this.zb[i] = z; this.buf[i] = M[tone]; this.id[i] = M.id; } } }
  board(f0, topFacing, B = {}) { const l = B.l || 1, wide = B.w || 1, A = B.a || 'teal', band = B.b || 'coral', f = (x, y, z) => f0(x * l, y, z * wide); // // f(x,y,z) board metres -> pixels
    const n = 18, W = t => .285 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t + .06), t > 0 ? (B.round ? 4 : 2.1) : 3.4)), .58), Y = t => (t > 0 ? .13 : .06) * Math.pow(Math.abs(t), 3), S = [-1, -.62, -.12, .12, .62, 1];
    const paint = (i, k) => !topFacing ? (k === 2 ? A : 'under') : i < 4 && i > 0 && k > 0 && k < 4 ? 'pad' : i === 12 || i === 13 ? band : i === 14 ? 'trim' : i > 14 ? A : k === 2 ? 'trim' : k === 0 || k === 4 ? 'deck' : 'deck';
    for (let i = 0; i < n; i++) { const t0 = i / n * 1.94 - 1, t1 = (i + 1) / n * 1.94 - 1; for (let k = 0; k < 5; k++) { const a = f(t0 * 1.02, Y(t0), W(t0) * S[k]), b = f(t1 * 1.02, Y(t1), W(t1) * S[k]), c = f(t1 * 1.02, Y(t1), W(t1) * S[k + 1]), d = f(t0 * 1.02, Y(t0), W(t0) * S[k + 1]), m = paint(i, k), tone = k === 2 && m === 'trim' && i < 14 ? 0 : k > 3 ? 2 : 1; this.tri(a, b, c, m, tone); this.tri(a, c, d, m, tone); }
      for (const s of [-1, 1]) this.capsule(f(t0 * 1.02, Y(t0) - .02, W(t0) * s), f(t1 * 1.02, Y(t1) - .02, W(t1) * s), .8, .8, i > 14 && topFacing ? A : 'deck'); }
    for (const z of [-.13, .13]) this.tri(f(-.86, 0, z), f(-.66, 0, z), f(-.88, -.16, z), 'pad', 1); // fins
  }
  body(j, f, k) { // k = pixels per metre
    const len = v => Math.hypot(...v) || 1, unit = v => { const l = len(v); return v.map(x => x / l); }, add = (a, ...bs) => bs.reduce((r, [v, s]) => r.map((x, i) => x + v[i] * s), a), Y = [0, 1, 0];
    const ik = (a, b, l1, l2, bend) => { const d = b.map((v, i) => v - a[i]), D = len(d), L = Math.min(l1 + l2 - .01, D), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = d.map(v => v / D), dt = bend.reduce((s, v, i) => s + v * n[i], 0), e = unit(bend.map((v, i) => v - n[i] * dt)); return a.map((v, i) => v + n[i] * x + e[i] * h); };
    const cap = (a, b, ra, rb, m, lift) => this.capsule(f(...a), f(...b), Math.max(1.05, ra * k), Math.max(1.05, rb * k), m, lift), mid = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const { pelvis: p, chest: c } = j, h = mid(c, j.head, .75), frame = (t, r = 0) => [[Math.sin(t), 0, Math.cos(t)], unit([Math.cos(t), r, -Math.sin(t)])], [ch, fr] = frame(j.turn, j.roll), ride = j.wade ? 0 : 1 - j.toe, [hc, hf] = frame(j.wade ? 1.57 + (j.turn - 1.57) * (.3 - .65 * j.toe) : j.turn + ((j.hips ?? .25 + .4 * j.turn) - j.turn) * ride), spine = unit(c.map((v, i) => v - p[i])), O = [0, 0, 0];
    const deep = f(...p)[2], far = v => f(...v)[2] < deep - 1.5 ? .34 : 0, toes = j.toe, limb = (d, ...r) => this.capsule(f(...r[0]), f(...r[1]), Math.max(.95, r[2] * k), Math.max(.95, r[3] * k), r[4], r[5], d);
    // riding, the feet stay planted: front one angled at the nose, both knees driving forward over the toes, the back one tucked in
    // legs: shorts to just above the knee with a pale hem, a real calf, bare feet
    for (const [foot, s] of [[j.footF, 1], [j.footB, -1]]) { const hip = add(p, [hf, .075 * s], [Y, -.02]), knee = ik(hip, foot, .44, .43, add(O, [hc, .9 * (1 - ride)], [Y, .3 - .7 * toes], [hf, (.42 - .3 * toes) * s * (1 - ride)], [s > 0 ? [.85, .1, .55] : [.4, .45, .8], ride])), hem = mid(hip, knee, .7), calf = mid(knee, foot, .35), d = far(knee);
      limb(d, knee, calf, .058, .062, 'skin'); limb(d, calf, foot, .062, .036, 'skin'); limb(d, hem, knee, .072, .06, 'skin'); limb(d, hip, hem, .104, .094, 'short'); limb(d, mid(hip, knee, .64), hem, .096, .098, 'stripe', -.4); const toe = unit(add(O, [hc, (1 - toes) * (1 - ride)], [s > 0 ? [.6, 0, .8] : [.15, 0, 1], ride], [spine, -toes], [Y, -.1])); limb(d, add(foot, [toe, -.02]), add(foot, [toe, .13]), .04, .032, 'skin'); }
    // torso: broad at the shoulders, narrow at the waist, flatter front to back than it is wide; the back rounds sitting and arches lying down
    const w = add(mid(p, c, .5), [ch, -.035 * (1 - toes)], [Y, -.025 * toes]); for (const s of [-1, 1]) { cap(add(p, [hf, .04 * s]), add(p, [hf, .035 * s], [spine, .07]), .1, .092, 'short'); cap(add(p, [hf, .03 * s], [spine, .09]), add(w, [fr, .035 * s]), .086, .088, 'vest'); cap(add(w, [fr, .035 * s]), add(c, [fr, .065 * s], [spine, -.02]), .09, .1, 'vest'); cap(add(c, [fr, .065 * s], [spine, -.02]), add(c, [fr, .12 * s], [spine, .045]), .098, .07, 'vest'); }
    cap(add(p, [hf, -.05], [spine, .085]), add(p, [hf, .05], [spine, .085]), .088, .088, 'stripe', -.2);
    for (const [hand, s] of [[j.handF, 1], [j.handB, -1]]) { const sh = add(c, [fr, .17 * s], [spine, .045]), up = s < 0 && j.lift > .3 ? 1 : j.elbow, el = ik(sh, hand, .29, .28, add(O, [Y, (.85 - .5 * toes) * up], [ch, up > 0 ? .1 : -.45], [fr, (.4 + .5 * toes) * s])), d = far(sh), palm = add(hand, [unit(hand.map((v, i) => v - el[i])), .05]);
      limb(d, sh, el, .056, .046, 'skin'); limb(d, sh, mid(sh, el, .62), .074, .062, 'sleeve'); limb(d, mid(sh, el, .56), mid(sh, el, .64), .063, .062, 'stripe', .1); limb(d, el, hand, .047, .034, 'skin'); limb(d, hand, palm, .042, .034, 'skin'); }
    // head: turned to where they are looking. Jaw, nose and ear give it a profile; the hair is short at the back, swept over at the front, and moves
    const L = unit(j.look), side = unit([L[2], 0, -L[0]]), sky = j.sky ? unit(Y.map((v, i) => v * .45 + j.sky[i] * .55)) : Y, lu = L[0] * sky[0] + L[1] * sky[1] + L[2] * sky[2], U = unit(sky.map((v, i) => v - L[i] * lu)), A = (l, u, z = 0, m = 0) => add(h, [L, l * 1.08], [U, u * 1.08 + .01], [side, z * 1.08], [j.hair || O, m], [Y, m * (j.flap || 0) * 2]);
    limb(.2, add(c, [spine, .04]), A(-.02, -.05), .056, .05, 'skin'); cap(A(.0, .02), A(.012, -.01), .106, .1, 'skin'); cap(A(.035, -.055), A(.05, -.07), .066, .05, 'skin'); cap(A(.1, -.005), A(.118, -.02), .022, .026, 'skin');
    cap(A(-.025, .055), A(-.045, .02), .112, .106, 'hair'); cap(A(-.055, -.02), A(-.07, -.06, 0, .3), .078, .05, 'hair'); cap(A(.05, .1, .05), A(.035, .115, -.05), .056, .062, 'hair'); // crown, nape, fringe
    for (const [l, u, z, dl, du, dz, r] of [[.05, .11, .04, .05, .015, .03, .034], [.04, .13, -.03, .035, .05, -.02, .036], [-.02, .15, .02, -.05, .05, .01, .042], [-.08, .11, -.04, -.075, .025, -.02, .044], [-.1, .04, .03, -.07, -.02, .02, .042], [-.085, -.04, 0, -.055, -.05, 0, .04]]) cap(A(l, u, z, .3), A(l + dl, u + du, z + dz, 1), r, .012, 'hair');
    for (const s of [-1, 1]) { cap(A(-.012, -.01, .1 * s), A(-.014, .008, .1 * s), .024, .026, 'skin', .8); const e = f(...A(.098, .012, .046 * s)); this.capsule(e, [e[0], e[1] + .9, e[2]], .56, .56, 'eye', .5); }
  }
  leash(a, b, f) { let p = f(...a); for (let i = 1; i <= 7; i++) { const t = i / 7, q = f(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * 3.14) * .05, a[2] + (b[2] - a[2]) * t + Math.sin(t * 3.14) * .16); this.capsule(p, q, .7, .7, 'leash'); p = q; } }
  // Planing: the face hides whatever part of the board is pressed into it, and white water piles along the line where it goes in.
  plane({ h, t, bite, speed }) {
    const O = this.out, I = this.id, Z = this.zb, D = this.hd || (this.hd = new Float32Array(N * N)), G = MAT.board || (MAT.board = new Set(['deck', 'coral', 'teal', 'pad', 'under', 'trim', 'navy', 'gold', 'pink'].map(m => MAT[m].id))); D.fill(9);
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
    // where one limb passes in front of another, the one behind gets a shadow line
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (!B[i] || !FLESH.has(I[i])) continue; for (const n of [i - N, i - 1, i + 1, i + N]) if (B[n] && FLESH.has(I[n]) && Z[n] - Z[i] > 2.6) { O[i] = SHADE[I[i]]; break; } }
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
