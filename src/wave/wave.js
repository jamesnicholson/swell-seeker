// A single breaking wave with a life: swell -> stands up -> peels -> closes out -> dissipates.
// Frame: x along the crest (+x is the way it peels), y up, z toward shore, measured from the crest.
// The renderer and the surfer both read this object, so what you see is what you ride.
import { clamp, lerp, smooth, noise1, nextWave, WAVES, SECTIONS } from '../config.js';
import { Profile, ROWS, R_BASE, R_TOP, R_TIP, R_CREST } from './profile.js';
const DX = .5, PRE = 70;
export const COLS = 230, CDX = .34, STRIDE = 11;

export class Wave {
  constructor(cfg, rand = Math.random) {
    this.cfg = cfg; this.rand = rand; this.prof = new Profile(); this.dir = 1; this.count = 0;
    this.verts = new Float32Array(COLS * ROWS * STRIDE);
    this.col = { Z: new Float64Array(ROWS), Y: new Float64Array(ROWS), S: new Float64Array(ROWS), age: 0, H: 0, x: 0, hollow: 0 };
    this.spawn(0, 0);
  }
  spawn(nearX, breakZ, lead = 60) {
    nextWave(this.cfg, this.rand); const p = this.cfg.wave, d = p.direction;
    this.dir = d ? d : (this.count % 2 ? -1 : 1); this.count++;
    this.seed = this.rand() * 1000; this.t = 0; this.breakZ = breakZ;
    this.peak = nearX + (this.count === 1 ? -4 : lerp(-9, 6, this.rand()));
    this.size = 1 + (this.rand() - .5) * .3 * (1 - p.consistency);
    this.end = this.peak + p.length * lerp(.8, 1.1, this.rand());
    this.segs = []; const plan = this.kind.plan; if (plan) for (let x = this.peak + 18, i = 0; x < this.end - 34; i++) { const type = plan[i % plan.length], x1 = x + SECTIONS[type].len * lerp(.85, 1.15, this.rand()); this.segs.push({ type, x0: x, x1, made: false, melt: SECTIONS[plan[(i + plan.length - 1) % plan.length]].melt }); x = x1; } // melt: how long it takes to turn into this one
    this.startT = lead / p.speed; this.configure();
  }
  rate(k) { this.worth = k; this.size *= 1 + (k - 1) * (this.kind.setK ?? 1); } // where it stands in its set
  get kind() { return WAVES[this.cfg.now] || WAVES.classic; }
  segAt(x) { return this.segs.find(s => x >= s.x0 && x < s.x1); }
  blend(x, key, v) { for (const s of this.segs) { if (x < s.x0 - 6) break; const m = Math.max(SECTIONS[s.type].melt || 3, s.melt || 3); v = lerp(v, SECTIONS[s.type][key], smooth(s.x0 - m, s.x0 + m, x)); } return v; } // one section melts into the next
  fold(x) { if (!this.kind.split) return x; const d = x - this.peak; return this.peak + Math.sqrt(d * d + 1) - 1; } // an A-frame is the same wave on both sides of its peak
  get rise() { return this.kind.surge ? Math.cos(this.t * 1.25) * this.kind.surge : 0; } // a surging wave: 1 as it heaves up, -1 as it sinks away
  foamAt(x) { const s = this.segAt(x + 2.5) || this.segAt(x); return s && s.type === 'foam' ? s : null; }
  configure() { // re-run live when the dev panel changes a value
    const p = this.cfg.wave; this.prof.configure(p, this.kind.dredge); this.speed = p.speed;
    const n = Math.ceil((PRE + this.end - this.peak + 80) / DX); this.tb = new Float64Array(n);
    const i0 = PRE / DX; this.tb[i0] = 0;
    for (let i = i0 + 1; i < n; i++) this.tb[i] = this.tb[i - 1] + DX / this.peelAt(this.peak - PRE + i * DX);
    for (let i = i0 - 1; i >= 0; i--) this.tb[i] = this.tb[i + 1] - DX / 22;
    for (const s of this.segs) if (s.type === 'foam') { const at = x => this.tb[Math.min(n - 1, Math.round((x - this.peak + PRE) / DX))], early = at((s.x0 + s.x1) / 2) - at(s.x0 - 3) + .6; for (let i = 0; i < n; i++) { const x = this.peak - PRE + i * DX; this.tb[i] -= early * smooth(s.x0, s.x0 + 5, x) * (1 - smooth(s.x1 - 4, s.x1 + 1, x)); } } // these fold early, ahead of the curl
    this.endT = this.startT + this.tb[n - 1];
  }
  peelAt(x) { const p = this.cfg.wave, v = (1 - p.consistency) * .45;
    const run = p.sections ? 1 + 1.5 * p.sections * smooth(.3, .6, noise1(x * .075 + this.seed + 200)) * smooth(this.peak + 16, this.peak + 28, x) : 1; // fast sections: race them or go over the top
    return p.peelSpeed * run * this.blend(x, 'peel', 1) * (1 + v * noise1(x * .06 + this.seed)) * lerp(1, 7, smooth(this.end - 6, this.end + 6, x)); }
  hollowAt(x) { x = this.fold(x); const p = this.cfg.wave; if (this.segs.length) return p.barrels && Math.max(this.blend(x, 'hollow', this.kind.hollow || 0), this.kind.split ? 1 - smooth(6, 12, x - this.peak) : 0); /* the peak of an A-frame throws */ // sections: some throw, some crumble
    return p.barrels && smooth(-.35, .1, 1.4 * (p.barrels - 1) + noise1(x * .045 + this.seed + 50) * (1.1 - p.consistency * .6) + (p.intensity - .55) * 1.6 + (x < this.peak + 14 ? .1 : 0)); }
  get z() { return this.breakZ + (this.t - this.startT) * this.speed; }
  ageAt(x) { x = this.fold(x); const f = clamp((x - this.peak + PRE) / DX, 0, this.tb.length - 1.001), i = f | 0;
    return this.t - this.startT - lerp(this.tb[i], this.tb[i + 1], f - i); }
  heightAt(x) { x = this.fold(x); const p = this.cfg.wave, heave = this.kind.surge ? 1 + .16 * this.kind.surge * Math.sin(this.t * 1.25) : 1;
    const grow = lerp(.4, 1, smooth(-7, -.8, this.t - this.startT)) * smooth(0, 2.5, this.t), die = 1 - .85 * smooth(3, 9, this.t - this.endT);
    const env = smooth(this.peak - 85, this.peak - 25, x) * (1 - .8 * smooth(this.end + 30, this.end + 85, x));
    return Math.max(.05, p.height * this.size * this.blend(x, 'high', 1) * grow * die * env * heave * this.taper(x) * (this.kind.chase ? lerp(.8, 1.12, smooth(-5, -1.1, this.ageAt(x))) : 1) /* it stands up as the two become one */ * (1 + .1 * noise1(x * .05 + this.seed + 9) + .09 * p.chop * noise1(x * .17 + this.t * .3 + this.seed) + .025 * Math.sin(x * .3 - this.t * 1.1))); }
  // An A-frame is a triangle: highest where it breaks, the shoulder falling away evenly ahead of that, on both sides of the peak. x already folded
  taper(x) { if (!this.kind.split) return 1; const T = Math.min(0, this.t - this.startT), f = clamp((x - this.peak + PRE) / DX, 0, this.tb.length - 1.001), i = f | 0, a = Math.max(0, lerp(this.tb[i], this.tb[i + 1], f - i) - Math.max(0, this.t - this.startT)); return 1.32 - .76 * (1 - Math.exp(-a / 2.6)) * (T < 0 ? 1 : .92); }
  // A double-up is two waves, one climbing onto the back of the other. merge: 0 while there are still two crests, 1 once the second stands on the first and only a step in the face is left
  double(x, age, hollow) { const on = this.kind.chase; if (!on) return 0; const gone = 1 - smooth(hollow > .5 ? this.prof.closeAge - .2 : .8, hollow > .5 ? this.prof.closeAge + .7 : 2.4, age); return on * gone * (1 - .72 * smooth(-.5, .5, age) * hollow) /* sucked up into the lip as it throws */ * lerp(.6, 1, clamp((this.blend(x, 'high', 1) - 1) / .4, 0, 1)); }
  shape(x, age, hollow, H, Z, Y, E) { // one column: the wave, and for a double-up the step
    this.prof.column(age, hollow, H, Z, Y); const k = this.double(x, age, hollow); if (E) E.fill(0); if (k < .01) return;
    const m = smooth(-6.5, -2, age), top = Y[R_TOP] || 1, at = lerp(.84, .4, m), d = H * k * lerp(1.5, .55, m), b = .1; // where the step is up the face, and how deep
    for (let r = 0; r <= R_TOP; r++) { const u = Y[r] / top, e = (u - at) / b; if (E) E[r] = k * clamp(e + 4, 0, 8); Z[r] += d * (1 - smooth(at - b, at + b, u)) * (1 - smooth(3.6, 6.8, Z[r] / H)); Y[r] -= H * k * (.05 + .1 * (1 - m)) * Math.exp(-((e - .7) ** 2) * 1.6); } // a dip between them; the first wave stands out in front of the second
    const thick = .11 * H * k * m * smooth(-1, .3, age); if (thick > .01) for (let r = R_TIP + 1; r < R_CREST + 10; r++) Y[r] += thick * Math.sin(Math.PI * (r - R_TIP) / (R_CREST + 10 - R_TIP)); // two waves' worth of water in the lip
  }
  ledge(c) { const k = this.double(c.x, c.age, c.hollow); if (k < .3 || c.age < -3) return -1; const y = .4 * c.Y[R_TOP]; let i = R_BASE; while (i < R_TOP && c.Y[i] < y) i++; return c.S[i] / c.L; } // how far up the face the step is, or -1
  get dead() { return this.t > this.endT + 7; }
  update(dt) { this.t += dt; }

  sample(x, c = this.col) { // one column, with arc length S up the face from its base
    c.x = x; c.age = this.ageAt(x); c.H = this.heightAt(x); c.hollow = this.hollowAt(x);
    this.shape(x, c.age, c.hollow, c.H * (1 + this.breathe(x, c.age)), c.Z, c.Y);
    c.S[R_BASE] = 0;
    for (let i = R_BASE + 1; i < ROWS; i++) c.S[i] = c.S[i - 1] + Math.hypot(c.Z[i] - c.Z[i - 1], c.Y[i] - c.Y[i - 1]);
    for (let i = R_BASE - 1; i >= 0; i--) c.S[i] = c.S[i + 1] - Math.hypot(c.Z[i] - c.Z[i + 1], c.Y[i] - c.Y[i + 1]);
    c.L = c.S[R_TOP]; return c;
  }
  ripple(x, s) { const c = this.cfg.wave.chop; return (c ? c * (.085 * Math.sin(x * 1.5 + s * .8 - this.t * 2.7) + .07 * Math.sin(x * -.9 + s * 1.25 + this.t * 2.1) + .045 * Math.sin(x * 2.7 - s * .5 - this.t * 3.6)) : 0) + .035 * Math.sin(x * .9 + s * 1.7 - this.t * 2.2) + .03 * Math.sin(x * -.55 + (s - this.z) * .8); } // chop on the face, s = flow distance
  breathe(x, age) { return age > .3 && age < this.prof.closeAge ? .035 * Math.sin(this.t * 2.3 + x * .5) * smooth(.3, .9, age) : 0; }
  pointOn(c, s, out = {}) { // point, slope and shoreward normal at arc length s
    let i = 0; while (i < ROWS - 2 && c.S[i + 1] < s) i++;
    const f = clamp((s - c.S[i]) / (c.S[i + 1] - c.S[i] || 1), 0, 1), dz = c.Z[i + 1] - c.Z[i], dy = c.Y[i + 1] - c.Y[i], l = Math.hypot(dz, dy) || 1;
    out.z = lerp(c.Z[i], c.Z[i + 1], f); out.y = lerp(c.Y[i], c.Y[i + 1], f);
    out.tz = dz / l; out.ty = dy / l; out.row = i + f; return out;
  }
  under(c, z, y, out = {}) { // the spot on the face nearest to z,y: arc length there, and how far off it is. Someone sliding down to the face is not yet where they are heading
    let best = 1e9; for (let i = 0; i < R_TOP; i++) { const dz = c.Z[i + 1] - c.Z[i], dy = c.Y[i + 1] - c.Y[i], f = clamp(((z - c.Z[i]) * dz + (y - c.Y[i]) * dy) / (dz * dz + dy * dy || 1), 0, 1), d = Math.hypot(c.Z[i] + dz * f - z, c.Y[i] + dy * f - y); if (d < best) { best = d; out.s = lerp(c.S[i], c.S[i + 1], f); } } out.off = best; return out; }
  surfaceY(c, z) { let y = -9; for (let i = 0; i < ROWS - 1; i++) { const a = c.Z[i], b = c.Z[i + 1];
    if ((a - z) * (b - z) <= 0 && a !== b) y = Math.max(y, lerp(c.Y[i], c.Y[i + 1], (z - a) / (b - a))); } return y < -8 ? 0 : y; }

  nearY(c, z, y) { // where the wave folds over itself there are several surfaces above one spot: the one closest to height y
    let best = y, off = 99; for (let i = 0; i < ROWS - 1; i++) { const a = c.Z[i], b = c.Z[i + 1]; if ((a - z) * (b - z) <= 0 && a !== b) { const h = lerp(c.Y[i], c.Y[i + 1], (z - a) / (b - a)); if (Math.abs(h - y) < off) { off = Math.abs(h - y); best = h; } } } return best; }

  floorY(c, z, y) { // the water someone at height y would land on: the highest surface not above their head, else the lowest there is
    let best = -9, low = 99; for (let i = 0; i < ROWS - 1; i++) { const a = c.Z[i], b = c.Z[i + 1]; if ((a - z) * (b - z) <= 0 && a !== b) { const h = lerp(c.Y[i], c.Y[i + 1], (z - a) / (b - a)); low = Math.min(low, h); if (h <= y + .5) best = Math.max(best, h); } }
    return best > -8 ? best : low < 98 ? low : 0; }

  // Whole visible mesh. Per vertex: position3, normal3, flow distance, age, control row, hollowness
  build(centreX) {
    const V = this.verts, x0 = Math.floor((centreX - 50) / CDX) * CDX, Z = this.col.Z, Y = this.col.Y, E = this.step ||= new Float64Array(ROWS); this.x0 = x0;
    for (let c = 0; c < COLS; c++) {
      const x = x0 + c * CDX, age = this.ageAt(x), H = this.heightAt(x), hollow = this.hollowAt(x);
      this.shape(x, age, hollow, H * (1 + this.breathe(x, age)), Z, Y, E);
      const lump = smooth(this.prof.closeAge * hollow + .6, this.prof.closeAge * hollow + 1.8, age) * H;
      let s = 0; const o = c * ROWS * STRIDE;
      for (let r = 0; r < ROWS; r++) {
        const q = o + r * STRIDE; let y = Y[r], z = Z[r];
        if (r) s += Math.hypot(Z[r] - Z[r - 1], Y[r] - Y[r - 1]); else s = -Z[0];
        y += this.ripple(x, s);
        if (lump > .01 && r > 14 && r < 72) { const n = noise1(x * 1.3 + r * .31 + this.t * 3) + .6 * noise1(x * 2.9 - r * .5 - this.t * 4.5); y += lump * .05 * n; z += lump * .06 * n; }
        V[q] = x; V[q + 1] = y; V[q + 2] = z; V[q + 6] = s; V[q + 7] = age; V[q + 8] = r / 4; V[q + 9] = hollow; V[q + 10] = E[r];
      }
      const tip = V[o + R_TIP * STRIDE + 6]; // water runs up the face, along the ceiling and out of the tip; mirror it outside
      for (let r = R_TIP + 1; r < ROWS; r++) { const q = o + r * STRIDE + 6; V[q] = 2 * tip - V[q]; }
    }
    const row = ROWS * STRIDE;
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      const q = c * row + r * STRIDE, a = q - (c ? row : 0), b = q + (c < COLS - 1 ? row : 0), d = q - (r ? STRIDE : 0), e = q + (r < ROWS - 1 ? STRIDE : 0);
      const ax = V[b] - V[a], ay = V[b + 1] - V[a + 1], az = V[b + 2] - V[a + 2], bx = V[e] - V[d], by = V[e + 1] - V[d + 1], bz = V[e + 2] - V[d + 2];
      let nx = -(ay * bz - az * by), ny = -(az * bx - ax * bz), nz = -(ax * by - ay * bx); const l = Math.hypot(nx, ny, nz) || 1;
      V[q + 3] = -nx / l; V[q + 4] = -ny / l; V[q + 5] = -nz / l;
    }
  }
  locate(x, s, out) { // point of the built mesh at flow distance s; false once that water has gone over the lip
    const g = clamp((x - this.x0) / CDX, 0, COLS - 1.01), c = g | 0, V = this.verts; out.x = x; out.y = out.z = 0;
    for (const [i, k] of [[c, 1 - g + c], [c + 1, g - c]]) { const o = i * ROWS * STRIDE + 6; let a = 0, b = R_TOP; if (s < V[o] || s > V[o + b * STRIDE]) return false;
      while (b - a > 1) { const m = a + b >> 1; if (V[o + m * STRIDE] <= s) a = m; else b = m; }
      const p = o + a * STRIDE, q = o + b * STRIDE, f = (s - V[p]) / (V[q] - V[p] || 1); out.y += k * lerp(V[p - 5], V[q - 5], f); out.z += k * lerp(V[p - 4], V[q - 4], f); }
    return true;
  }
  bump(x, z) { // how far chop lifts the drawn surface at x,z off the smooth one, for things floating on it
    if (!this.cfg.wave.chop || this.x0 === undefined) return 0; const o = clamp(Math.round((x - this.x0) / CDX), 0, COLS - 1) * ROWS * STRIDE, V = this.verts; let y = -9, b = 0;
    for (let i = 0; i < ROWS - 1; i++) { const p = o + i * STRIDE, q = p + STRIDE, d = V[q + 2] - V[p + 2]; if ((V[p + 2] - z) * (V[q + 2] - z) > 0 || !d) continue; const f = (z - V[p + 2]) / d, h = lerp(V[p + 1], V[q + 1], f); if (h > y) { y = h; b = lerp(this.ripple(x, V[p + 6]), this.ripple(x, V[q + 6]), f); } } return b;
  }
  meshPoint(x, row, out) { // cheap lookup into the last built mesh, for foam stuck to the surface
    const c = clamp(Math.round((x - this.x0) / CDX), 0, COLS - 1), r = clamp(row, 0, ROWS - 1.01), i = r | 0, f = r - i, q = (c * ROWS + i) * STRIDE, V = this.verts;
    out.y = lerp(V[q + 1], V[q + STRIDE + 1], f); out.z = lerp(V[q + 2], V[q + STRIDE + 2], f);
    out.nx = V[q + 3]; out.ny = V[q + 4]; out.nz = V[q + 5]; return out;
  }
}
