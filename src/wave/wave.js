// A single breaking wave with a life: swell -> stands up -> peels -> closes out -> dissipates.
// Frame: x along the crest (+x is the way it peels), y up, z toward shore, measured from the crest.
// The renderer and the surfer both read this object, so what you see is what you ride.
import { clamp, lerp, smooth, noise1 } from '../config.js';
import { Profile, ROWS, R_BASE, R_TOP, R_TIP } from './profile.js';
const DX = .5, PRE = 70;
export const COLS = 230, CDX = .34, STRIDE = 10;

export class Wave {
  constructor(cfg, rand = Math.random) {
    this.cfg = cfg; this.rand = rand; this.prof = new Profile(); this.dir = 1; this.count = 0;
    this.verts = new Float32Array(COLS * ROWS * STRIDE);
    this.col = { Z: new Float64Array(ROWS), Y: new Float64Array(ROWS), S: new Float64Array(ROWS), age: 0, H: 0, x: 0, hollow: 0 };
    this.spawn(0, 0);
  }
  spawn(nearX, breakZ, lead = 60) {
    const p = this.cfg.wave, d = p.direction;
    this.dir = d ? d : (this.count % 2 ? -1 : 1); this.count++;
    this.seed = this.rand() * 1000; this.t = 0; this.breakZ = breakZ;
    this.peak = nearX + (this.count === 1 ? -4 : lerp(-9, 6, this.rand()));
    this.size = 1 + (this.rand() - .5) * .3 * (1 - p.consistency);
    this.end = this.peak + p.length * lerp(.8, 1.1, this.rand());
    this.startT = lead / p.speed; this.configure();
  }
  configure() { // re-run live when the dev panel changes a value
    const p = this.cfg.wave; this.prof.configure(p); this.speed = p.speed;
    const n = Math.ceil((PRE + this.end - this.peak + 80) / DX); this.tb = new Float64Array(n);
    const i0 = PRE / DX; this.tb[i0] = 0;
    for (let i = i0 + 1; i < n; i++) this.tb[i] = this.tb[i - 1] + DX / this.peelAt(this.peak - PRE + i * DX);
    for (let i = i0 - 1; i >= 0; i--) this.tb[i] = this.tb[i + 1] - DX / 22;
    this.endT = this.startT + this.tb[n - 1];
  }
  peelAt(x) { const p = this.cfg.wave, v = (1 - p.consistency) * .45;
    return p.peelSpeed * (1 + v * noise1(x * .06 + this.seed)) * lerp(1, 7, smooth(this.end - 6, this.end + 6, x)); }
  hollowAt(x) { const p = this.cfg.wave; // sections: some throw, some crumble
    return smooth(-.35, .1, noise1(x * .045 + this.seed + 50) * (1.1 - p.consistency * .6) + (p.intensity - .55) * 1.6 + (x < this.peak + 14 ? .1 : 0)); }
  get z() { return this.breakZ + (this.t - this.startT) * this.speed; }
  ageAt(x) { const f = clamp((x - this.peak + PRE) / DX, 0, this.tb.length - 1.001), i = f | 0;
    return this.t - this.startT - lerp(this.tb[i], this.tb[i + 1], f - i); }
  heightAt(x) { const p = this.cfg.wave;
    const grow = lerp(.4, 1, smooth(-7, -.8, this.t - this.startT)) * smooth(0, 2.5, this.t), die = 1 - .85 * smooth(3, 9, this.t - this.endT);
    const env = smooth(this.peak - 85, this.peak - 25, x) * (1 - .8 * smooth(this.end + 30, this.end + 85, x));
    return Math.max(.05, p.height * this.size * grow * die * env * (1 + .1 * noise1(x * .05 + this.seed + 9) + .025 * Math.sin(x * .3 - this.t * 1.1))); }
  get dead() { return this.t > this.endT + 7; }
  update(dt) { this.t += dt; }

  sample(x, c = this.col) { // one column, with arc length S up the face from its base
    c.x = x; c.age = this.ageAt(x); c.H = this.heightAt(x); c.hollow = this.hollowAt(x);
    this.prof.column(c.age, c.hollow, c.H * (1 + this.breathe(x, c.age)), c.Z, c.Y);
    c.S[R_BASE] = 0;
    for (let i = R_BASE + 1; i < ROWS; i++) c.S[i] = c.S[i - 1] + Math.hypot(c.Z[i] - c.Z[i - 1], c.Y[i] - c.Y[i - 1]);
    for (let i = R_BASE - 1; i >= 0; i--) c.S[i] = c.S[i + 1] - Math.hypot(c.Z[i] - c.Z[i + 1], c.Y[i] - c.Y[i + 1]);
    c.L = c.S[R_TOP]; return c;
  }
  ripple(x, s) { return .035 * Math.sin(x * .9 + s * 1.7 - this.t * 2.2) + .03 * Math.sin(x * -.55 + (s - this.z) * .8); } // chop on the face, s = flow distance
  breathe(x, age) { return age > .3 && age < this.prof.closeAge ? .035 * Math.sin(this.t * 2.3 + x * .5) * smooth(.3, .9, age) : 0; }
  pointOn(c, s, out = {}) { // point, slope and shoreward normal at arc length s
    let i = 0; while (i < ROWS - 2 && c.S[i + 1] < s) i++;
    const f = clamp((s - c.S[i]) / (c.S[i + 1] - c.S[i] || 1), 0, 1), dz = c.Z[i + 1] - c.Z[i], dy = c.Y[i + 1] - c.Y[i], l = Math.hypot(dz, dy) || 1;
    out.z = lerp(c.Z[i], c.Z[i + 1], f); out.y = lerp(c.Y[i], c.Y[i + 1], f);
    out.tz = dz / l; out.ty = dy / l; out.row = i + f; return out;
  }
  surfaceY(c, z) { let y = -9; for (let i = 0; i < ROWS - 1; i++) { const a = c.Z[i], b = c.Z[i + 1];
    if ((a - z) * (b - z) <= 0 && a !== b) y = Math.max(y, lerp(c.Y[i], c.Y[i + 1], (z - a) / (b - a))); } return y < -8 ? 0 : y; }

  floorY(c, z, y) { // the water someone at height y would land on: the highest surface not above their head, else the lowest there is
    let best = -9, low = 99; for (let i = 0; i < ROWS - 1; i++) { const a = c.Z[i], b = c.Z[i + 1]; if ((a - z) * (b - z) <= 0 && a !== b) { const h = lerp(c.Y[i], c.Y[i + 1], (z - a) / (b - a)); low = Math.min(low, h); if (h <= y + .5) best = Math.max(best, h); } }
    return best > -8 ? best : low < 98 ? low : 0; }

  // Whole visible mesh. Per vertex: position3, normal3, flow distance, age, control row, hollowness
  build(centreX) {
    const V = this.verts, x0 = Math.floor((centreX - 50) / CDX) * CDX, Z = this.col.Z, Y = this.col.Y; this.x0 = x0;
    for (let c = 0; c < COLS; c++) {
      const x = x0 + c * CDX, age = this.ageAt(x), H = this.heightAt(x), hollow = this.hollowAt(x);
      this.prof.column(age, hollow, H * (1 + this.breathe(x, age)), Z, Y);
      const lump = smooth(this.prof.closeAge * hollow + .6, this.prof.closeAge * hollow + 1.8, age) * H;
      let s = 0; const o = c * ROWS * STRIDE;
      for (let r = 0; r < ROWS; r++) {
        const q = o + r * STRIDE; let y = Y[r], z = Z[r];
        if (r) s += Math.hypot(Z[r] - Z[r - 1], Y[r] - Y[r - 1]); else s = -Z[0];
        y += this.ripple(x, s);
        if (lump > .01 && r > 14 && r < 72) { const n = noise1(x * 1.3 + r * .31 + this.t * 3) + .6 * noise1(x * 2.9 - r * .5 - this.t * 4.5); y += lump * .05 * n; z += lump * .06 * n; }
        V[q] = x; V[q + 1] = y; V[q + 2] = z; V[q + 6] = s; V[q + 7] = age; V[q + 8] = r / 4; V[q + 9] = hollow;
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
  meshPoint(x, row, out) { // cheap lookup into the last built mesh, for foam stuck to the surface
    const c = clamp(Math.round((x - this.x0) / CDX), 0, COLS - 1), r = clamp(row, 0, ROWS - 1.01), i = r | 0, f = r - i, q = (c * ROWS + i) * STRIDE, V = this.verts;
    out.y = lerp(V[q + 1], V[q + STRIDE + 1], f); out.z = lerp(V[q + 2], V[q + STRIDE + 2], f);
    out.nx = V[q + 3]; out.ny = V[q + 4]; out.nz = V[q + 5]; return out;
  }
}
