// Spray, foam puffs and surface trails. Everything lives in the wave's frame.
import { ROWS } from '../wave/profile.js';
const MAX = 2900, ROOM = 2300; export const PARTS = 3000; // the wave may only fill ROOM: the surfer's own spray always gets in
export class Particles {
  constructor() { this.p = []; this.data = new Float32Array(PARTS * 8); this.count = 0; this.acc = {}; this.jets = []; }
  add(o) { if (this.p.length < MAX) this.p.push(Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, size: .1, kind: 0, g: 9, drag: .4, grow: 0, seed: Math.random(), bias: 1 }, o)); }
  rate(key, perSec, dt) { const a = (this.acc[key] || 0) + perSec * dt, n = Math.floor(a); this.acc[key] = a - n; return n; }
  burst(x, y, z, n, v, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * v; this.add({ x, y, z, vx: Math.cos(a) * r + (o.dx || 0), vz: Math.sin(a) * r * .7 + (o.dz || 0), vy: Math.random() * v * 1.3 + (o.dy || 0), life: .5 + Math.random() * .7, size: .05 + Math.random() * .1, ...o.set }); } }
  crash(x, y, z, k, dir = 1) { // a body going in hard: a crown thrown outward, a column up the middle, mist hanging after it
    const R = Math.random, T = 6.2832; for (let i = 0; i < 230 * k; i++) { const a = R() * T, v = (2.2 + 3.4 * R()) * (.55 + .7 * k); this.add({ x: x + Math.cos(a) * .4, y: y + .05, z: z + Math.sin(a) * .3, vx: Math.cos(a) * v, vz: Math.sin(a) * v * .8, vy: (3.2 + 4.2 * R()) * (.5 + .65 * k), size: .04 + R() * R() * .30, life: .7 + R() * .8, g: 9, drag: .5, bias: 2 }); }
    for (let i = 0; i < 170 * k; i++) { const f = R(); this.add({ x: x + (R() - .5) * .7, y: y + .1, z: z + (R() - .5) * .5, vx: (R() - .5) * 2 + dir * .8, vz: (R() - .5) * 1.6, vy: (4 + 9.5 * f) * (.45 + .65 * k), size: .05 + (1 - f) * R() * .42, life: .9 + R() * .9, g: 9.5, drag: .35, bias: 2 }); }
    for (let i = 0; i < 34 * k; i++) this.add({ x: x + (R() - .5) * 2.6, y: y + .3 + R() * 1.6, z: z + (R() - .5), vx: (R() - .5) * 4.4, vy: .8 + R() * 3.4, vz: R() * 1.2, size: .16 + R() * R() * .62, life: .7 + R() * .9, g: .8, drag: 1.6, kind: 1, grow: 1.4 }); }
  emitWave(w, cx, dt, tall = 0) { // lip impact, rolling whitewater, spindrift, barrel spit
    const amt = w.cfg.wave.whitewater, m = {}, R = Math.random, cl = w.prof.closeAge, H = w.cfg.wave.height; if (this.p.length > ROOM) return; this.crest(w, cx, dt, amt, tall);
    for (let n = this.rate('fall', 800 * amt, dt); n--;) { const x = cx - 45 + R() * 62, a = w.ageAt(x), h = w.hollowAt(x);
      if (a > .72 && a < cl * h + (1 - h) + .3 && h > .4) { const k = Math.exp(-(a - .8) * 1.1); w.meshPoint(x, 13, m); this.add({ x, y: m.y + .05, z: m.z + .15 + R() * .5, vx: (R() - .5) * 2.5, vy: (1.2 + 4.5 * R()) * (.35 + k), vz: .5 + R() * 2.4 * (.4 + k), size: .12 + R() * R() * .55 * (.5 + k), life: .55 + R() * .6, g: 8, kind: 0, grow: .5 }); }
      if (a > -.1 && a < .6 && R() < .35) { w.meshPoint(x, 13 * 4, m); this.add({ x, y: m.y, z: m.z, vx: (R() - .5), vy: R() * .8, vz: R() * 1.6, size: .05 + R() * .1, life: .5 + R() * .4 }); } }
    for (let n = this.rate('roll', 760 * amt, dt); n--;) { const x = cx - 45 + R() * 62, a = w.ageAt(x), h = w.hollowAt(x), c = cl * h + (1 - h) * .9;
      if (a > c - .1 && a < c + 6 && R() < Math.exp(-(a - c) * .33)) { w.meshPoint(x, 12 + R() * 52, m); const k = Math.exp(-Math.max(0, a - c) * .8);
        this.add({ x, y: m.y, z: m.z + .1, vx: (R() - .5) * 1.5, ...this.lump(R() * R(), (.5 + .5 * k) * Math.min(1.6, H / 4.2), 1 + 2.6 * k), vz: .6 + R() * 1.4, g: 7 }); } }
    for (let n = this.rate('drift', 170 * (1 - w.cfg.wave.chop), dt); n--;) { const x = cx - 30 + R() * 45, a = w.ageAt(x); if (a > -1.1 && a < .7) { w.meshPoint(x, 62 + R() * 6, m); this.add({ x, y: m.y + .05, z: m.z, vx: -.6, vy: 1 + R() * 2.4, vz: -2.5 - R() * 3, size: .03 + R() * .09, life: .5 + R() * .8, g: 4, drag: 1 }); } }
    const gust = w.cfg.wave.chop; for (let n = this.rate('gust', 240 * gust, dt); n--;) { const x = cx - 26 + R() * 40; if (w.heightAt(x) < 1.5 || w.ageAt(x) < -3.5) continue; w.meshPoint(x, 58 + R() * 8, m); this.add({ x, y: m.y + .05, z: m.z, vx: (R() - .5) * 2, vy: .4 + R() * 1.6, vz: 3 + R() * 4, size: .03 + R() * .1, life: .4 + R() * .6, g: 5, drag: .6 }); } // onshore wind blows the crest down the face
    for (let n = this.rate('plume', 210 * tall * (1 - gust), dt); n--;) { const x = cx - 14 + R() * 24, a = w.ageAt(x), k = Math.exp(-Math.pow((a + .1) / .8, 2)); if (R() < k) { w.meshPoint(x, 60 + R() * 6, m); const f = R(); this.add({ x, y: m.y + .05, z: m.z, vx: -1.2 - R() * 1.6, vy: 2.4 + f * 4.6, vz: -1.5 - R() * 2.5, size: .03 + (1 - f) * R() * .13, life: .8 + R() * 1.1, g: 3.6, drag: .9 }); } } // upright: the wind throws the crest high into the sky
  }
  lump(big, scale, v) { const R = Math.random; return { size: (.1 + big * .8) * scale, vy: (.5 + R() * v) * (1.15 - .8 * big), life: .75 - .3 * big + R() * .45, grow: .35 }; } // heavy lumps roll along the top, only small ones fly
  // The top of the wave where it breaks. In order: the lip feathers, it lands and throws a second splash up over the crest, the crest boils over in heaps, and mist hangs behind it all
  crest(w, cx, dt, amt, tall) {
    const m = {}, R = Math.random, cl = w.prof.closeAge, big = Math.min(1.5, Math.sqrt(w.cfg.wave.height / 4.2)), gust = w.cfg.wave.chop, wide = tall ? 30 : 44, at = () => cx - wide * .55 + R() * wide;
    const start = h => h > .4 ? .7 : .05, T = {}, top = x => { m.y = -9; for (let r = 50; r < 71; r += 3) { w.meshPoint(x, r, T); if (T.y > m.y) { m.y = T.y; m.z = T.z; } } m.z += (R() - .4) * .5; return m; }; // the very edge we see against the sky
    let curl = cx + wide * .6; while (curl > cx - wide * .6 && w.ageAt(curl) < 0) curl -= .5;
    const near0 = () => R() < .5 ? at() : curl + 1 - R() * 10, seen = x => Math.abs(x - cx) < wide * .6; // half of it where the wave is breaking right now
    for (let n = this.rate('heaps', 780 * amt * wide / 30, dt); n--;) { const x = near0(), h = w.hollowAt(x), a = w.ageAt(x) - (h > .4 ? cl - .5 : 0); if (!seen(x) || a < 0 || R() > Math.exp(-a * .34)) continue; top(x); // heaps of foam tumbling over the edge, packed close enough to read as one ragged mass
      const near = Math.abs(x - cx) < 1.4, b = R() * R() * (near ? .4 : 1); const q = this.lump(b, .95 * big * big * Math.min(1, .45 + a * .8), 2.4); this.add({ x, y: m.y + q.size * .22, z: m.z + .05, vx: (R() - .5) * 1.2, vz: near ? -.5 : R() * 1.1, ...q, g: 6 }); }
    for (let n = this.rate('jets', 22 * amt * wide / 30, dt); n--;) { const x = near0(), h = w.hollowAt(x), a = w.ageAt(x) - start(h); if (seen(x) && a > 0 && a < 3 && R() < Math.exp(-a * .7)) this.jets.push({ x, t: 0, len: .12 + R() * .2, v: (3 + 4.6 * R() * R()) * big * Math.exp(-a * .22) * (1 + .15 * tall), lean: (R() - .62) * 2.4, back: -R() * 2.2 + gust * 2 }); }
    this.jets = this.jets.filter(j => { j.t += dt; const f = 1 - j.t / j.len; if (f <= 0) return false; for (let n = this.rate('jet', 190, dt); n--;) { const q = R(), x = j.x + (R() - .5) * .5; top(x); // a spout: it opens tall and thin, then the foot of it thickens
      this.add({ x, y: m.y, z: m.z, vx: j.lean + (R() - .5) * (.6 + 1.5 * q), vz: j.back + (R() - .5) * .8, vy: j.v * (.35 + .65 * q) * (.55 + .45 * f), size: (.05 + (1 - q) * R() * .42) * big, life: .55 + R() * .6 + .2 * q, g: 8.5, drag: .3, grow: .3 }); } return true; });
    for (let n = this.rate('beads', 420 * amt * wide / 30, dt); n--;) { const x = near0(), h = w.hollowAt(x), a = w.ageAt(x) - start(h); if (!seen(x) || a < (h > .4 ? -.75 : -.2) || R() > Math.exp(-Math.max(0, a) * .55)) continue; top(x); const q = R(); this.add({ x, y: m.y + .05, z: m.z, vx: -.6 + (R() - .5) * 2.4, vz: (R() - .7) * 2.4 + gust * 2.5, vy: (1.6 + 4.6 * q * q) * big, size: .03 + R() * .07, life: .5 + R() * .7, g: 7.5, drag: .5 }); } // beads flicked off the top
    for (let n = this.rate('veil', 120 * Math.min(1.3, amt) * wide / 30, dt); n--;) { const x = near0(), h = w.hollowAt(x), a = w.ageAt(x), c = start(h); if (!seen(x) || a < c - (h > .4 ? .9 : .5) || R() > Math.exp(-Math.max(0, a - c) * .45)) continue; top(x); this.add({ x, y: m.y + R() * .5 * big, z: m.z - .3 - R() * .6, vx: -.5 - R() * .9, vy: .5 + R() * 1.7 * big, vz: -1.1 - R() * 1.5 + gust * 2.2, size: (.6 + R() * 1.1) * big, life: .9 + R() * 1.1, g: .5, drag: .8, kind: 2, grow: 1.1 }); } // fine mist, blown off the back
  }
  shift({ flip, x, dz }) { this.jets.length = 0; this.p = this.p.filter(q => !q.trail); for (const q of this.p) { q.z += dz; if (flip) { q.x = 2 * x - q.x; q.vx *= -1; } } }
  // Water running off the tail: a fine pale thread. white = it is on, a soft coral and broken up = it is not, pale green = winding up. Kept thin: it should read as water, never as a flame. from, to: where the tail was and is, so the ribbon has no gaps
  glow(m, from, to, dt, f = [1, 0, 0]) {
    const R = Math.random, bad = m.k === 'bad', load = m.k === 'load', j = v => (R() - .5) * v; if (bad) { this.sput = (this.sput || 0) - dt; if (this.sput < -.07) this.sput = .05 + R() * .06; if (this.sput < 0) return; }
    for (let n = this.rate('glow', bad ? 150 : load ? 30 + 60 * m.v : m.k === 'sweet' ? 70 : 130, dt); n--;) { const t = R(), a = R() < .8 ? 0 : R() * .4, x = from[0] + (to[0] - from[0]) * t + f[0] * a, y = from[1] + (to[1] - from[1]) * t + f[1] * a, z = from[2] + (to[2] - from[2]) * t + f[2] * a;
      this.add({ x: x + j(.05), y: y + j(.05), z: z + j(.05), vx: -f[0] * (load ? 2.4 : .5) + j(bad ? 2 : .35), vy: -f[1] * .5 + (bad ? j(1.8) : load ? .6 + R() * 1.2 : j(.3)), vz: j(bad ? 1.6 : .35), size: .025 + R() * R() * R() * .07, life: bad ? .2 + R() * .3 : load ? .25 + R() * .3 : .25 + R() * .35, g: bad ? 7 : load ? 4 : 3.5, drag: 1.2, kind: bad ? 4 : load ? 5 : 3, bias: 2, grow: -.5 }); }
  }
  clear() { this.p.length = this.jets.length = 0; }
  spit(w, x) { const m = w.meshPoint(x, 28, {}); for (let i = 0; i < 46; i++) this.add({ x: x + Math.random() * 1.5, y: m.y * (.5 + Math.random() * .7), z: m.z + .5 + Math.random() * 1.6, vx: 9 + Math.random() * 8, vy: Math.random() * 2, vz: Math.random() * 1.4, size: .15 + Math.random() * .5, life: .4 + Math.random() * .5, g: 1, drag: 1.4, kind: 1, grow: 1.2 }); }
  trail(x, row, size, life = .9) { this.add({ x, row, size, life, kind: 0, bias: 5, trail: 9 }); }
  update(dt, w) {
    const m = {}; let k = 0; const P = this.p, D = this.data;
    for (const q of P) { q.t += dt; if (q.t >= q.life) continue;
      if (q.trail) { q.row = Math.min(ROWS - 1, q.row + q.trail * dt); w.meshPoint(q.x, q.row, m); q.y = m.y + m.ny * .05; q.z = m.z + m.nz * .05; }
      else { q.vy -= q.g * dt; const d = Math.exp(-q.drag * dt); q.vx *= d; q.vz *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < -.1) { q.vy = 0; q.y = -.1; q.g = 0; } }
      P[k++] = q; }
    P.length = k; k = 0;
    for (const q of P) { const f = q.t / q.life; D[k] = q.x; D[k + 1] = q.y; D[k + 2] = q.z; D[k + 3] = q.size * (1 + q.grow * f); D[k + 4] = q.kind; D[k + 5] = f; D[k + 6] = q.seed; D[k + 7] = q.bias; k += 8; }
    this.count = k / 8;
  }
}
