// The line a board cuts in the water. Points are stored in the water itself, not in the wave's frame, so the track is
// drawn up the face and over the crest exactly as the painted water is.
const MAX = 110, LIFE = 2.3;
export const TV = 8; // floats per vertex: position 3, across -1..1, age 0..1, bite 0..1, length along, how far the water there has broken 0..1
const broken = (w, x) => { const c = 1 + (w.prof.closeAge - 1) * w.hollowAt(x), k = (w.ageAt(x) - c + .9) / .7; return k < 0 ? 0 : k > 1 ? 1 : k; };
export class Track {
  constructor() { this.p = []; this.data = new Float32Array((MAX + 8) * 2 * TV); this.runs = []; this.len = 0; this.cut = true; }
  clear() { this.p.length = 0; this.runs.length = 0; this.cut = true; }
  update(dt, con, w) {
    for (const q of this.p) q.t += dt; while (this.p.length && (this.p[0].t > LIFE || this.p.length > MAX)) this.p.shift();
    const head = []; if (con && con.on && con.wet !== false) { // clear of the water there is nothing to cut
      const at = a => ({ x: con.x + con.f[0] * a + con.lx * con.rail, s: con.s + con.fs * a + con.ls * con.rail - w.z, t: 0, k: con.bite, side: con.side, cut: false });
      const tail = at(-.75), last = this.p[this.p.length - 1], d = last ? Math.hypot(tail.x - last.x, tail.s - last.s) : 9;
      if (this.cut || d > .16) { this.len += Math.min(d, 1); tail.len = this.len; tail.cut = this.cut || d > 3; this.p.push(tail); this.cut = false; }
      for (const [a, wd] of [[-.45, .2], [-.05, .15], [.3 + .25 * (1 - con.bite), .03]]) { const q = at(a); q.len = this.len + a + .75; q.wd = wd; head.push(q); }
    } else this.cut = true;
    const P = this.p.concat(head), D = this.data, m = {}; let n = 0, run = null; this.runs = [];
    for (let i = 0; i < P.length; i++) { const q = P[i], a = P[i - 1] && !q.cut ? P[i - 1] : q, b = P[i + 1] && !P[i + 1].cut ? P[i + 1] : q, dx = b.x - a.x, ds = b.s - a.s, l = Math.hypot(dx, ds);
      const hw = q.wd ?? .22 + .1 * q.k + q.t * (.16 + .12 * q.k), nx = l ? -ds / l : 0, ns = l ? dx / l : 1, br = broken(w, q.x); let ok = true; const o = n;
      for (const e of [-1, 1]) { if (!w.locate(q.x + nx * hw * e, q.s + ns * hw * e + w.z, m)) { ok = false; break; } D.set([m.x, m.y, m.z, e, q.t / LIFE, q.k, q.len, br], n++ * TV); }
      if (!ok) { n = o; run = null; continue; } if (!run || q.cut) { run = [o, 0]; this.runs.push(run); } run[1] += 2; }
    this.count = n;
  }
}
