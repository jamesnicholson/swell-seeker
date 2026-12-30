// Places the surfer and board in the world and hands the renderer sprites.
import { SpriteRaster } from './sprite.js'; import { Pose } from '../surfer/pose.js'; import { S } from '../surfer/surfer.js'; import { smooth } from '../config.js';
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rot = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
export class Actor {
  constructor() { this.main = new SpriteRaster('surfer'); this.loose = new SpriteRaster('board'); this.pose = new Pose(); this.fwd = [1, 0, 0]; this.up = [0, 1, 0]; this.dip = 0; this.dipV = 0; this.con = { on: false }; }
  mirror() { this.fwd = [-this.fwd[0], this.fwd[1], this.fwd[2]]; this.up = [-this.up[0], this.up[1], this.up[2]]; }
  face(s) { this.fwd = [Math.cos(s.heading), 0, -Math.sin(s.heading)]; this.up = [0, 1, 0]; this.pose = new Pose(); } // a fresh start: already settled, no swinging round
  update(s, r, wave, dt, time) {
    const st = s.state, air = s.mode === 'air', wipe = st === S.WIPE, water = s.mode === 'water' || s.mode === 'recover', o = this.pose.out; let sl = s.riding || s.mode === 'catch' ? s.slope : s.mode === 'water' ? Math.atan(s.pitchTo || 0) : air ? .5 : .05;
    const plan = !s.under && (s.riding || s.mode === 'catch'), sw = Math.min(1.5, sl), con = this.contact(s, wave, dt, plan, sw); if (s.riding && s.f > .8) sl *= 1 - (s.f - .8) * .8;
    const T = plan ? con.T : [0, Math.sin(sl), -Math.cos(sl)], Nw = [0, Math.cos(sl), Math.sin(sl)], h = s.heading; let f = norm([Math.cos(h), Math.sin(h) * T[1], Math.sin(h) * T[2]]), u = norm(add(Nw, [0, 1, 0], .42));
    if (air) f = norm([Math.cos(h), Math.sin(h) * .9, -.15 * Math.sin(h)]);
    if (o.pitch) f = norm(add(f, Nw, Math.tan(o.pitch))); if (plan) f = norm(add(f, con.N, con.trim)); if (water || st === S.CATCH) { const sd = cross(f, u); if (o.yaw) f = norm(add(f, sd, o.yaw)); u = norm(add(u, sd, o.tip)); } // nose lifts, board rolls on the swell and rocks with every stroke
    const k = 1 - Math.exp(-(air ? 9 : water ? 6 : 14) * dt); this.fwd = norm(add(this.fwd, add(f, this.fwd, -1), k)); this.up = norm(add(this.up, add(u, this.up, -1), k)); f = this.fwd; u = this.up; u = norm(add(u, f, -dot(u, f)));
    const F = this.pose.fall; u = rot(u, f, -(s.lean || 0) * .5 * (wipe ? 1 - smooth(0, .4, s.t) : 1)); if (air) { const ax = u; f = rot(f, ax, s.spin); const side = cross(f, u); f = rot(f, side, s.flip); u = rot(u, side, s.flip);
      if (o.tr || o.ty || o.tp) { const c = wave.dir < 0 ? -1 : 1; u = rot(u, f, o.tr * c); f = rot(f, u, -o.ty * c); const sd = cross(f, u); f = rot(f, sd, o.tp); u = rot(u, sd, o.tp); } } // a grab pulls the board into its own shape: rail up, nose round, nose up
    if (s.slide) { const q = s.slide, k = 1 - smooth(0, 1, q.t / q.T); if (q.a) f = rot(f, u, q.a * k); if (q.b) { const sd = cross(f, u); f = rot(f, sd, q.b * k); u = rot(u, sd, q.b * k); } } // landed the wrong way round: sliding back
    // The board lies on the water and rolls onto its inside rail; the body above it balances for itself.
    let ub = u; if (plan) { ub = norm(add(con.N, [0, 1, 0], .10)); ub = norm(add(ub, f, -dot(ub, f))); ub = rot(ub, f, -(s.lean || 0) * .62); } this.ub = norm(add(this.ub || ub, add(ub, this.ub || ub, -1), plan ? 1 - Math.exp(-22 * dt) : 1)); ub = norm(add(this.ub, f, -dot(this.ub, f)));
    const u0 = u, f0 = f; const deepAt = 1.15 + (s.loft || 0); if (wipe && s.t < deepAt) { // falling: what is left of a spin unwinds while the body turns about its hips
      const [sp, fl] = s.left0 || [0, 0], k = 1 - smooth(0, .6, s.t); if (sp || fl) { f = rot(f, u, sp * k); const sd = cross(f, u); f = rot(f, sd, fl * k); u = rot(u, sd, fl * k); }
      const nose = norm([f[0], 0, f[2]]), beach = [0, 0, 1]; const ax = norm(cross(nose, [0, 1, 0])), a2 = cross([0, 1, 0], beach); f = rot(f, ax, -F.over); u = rot(u, ax, -F.over); f = rot(f, a2, F.tilt); u = rot(u, a2, F.tilt); }
    let side = cross(f, u); if (wave.dir < 0) side = side.map(v => -v);                                   // regular foot: chest to the beach one way, to the wave the other
    const j = this.pose.update(s, dt, time, [-f[2], 0, -side[2]], plan ? con.rip : 0, [f[1], u[1], side[1]]), y0 = this.level(s, wave, wipe, F) + (plan ? con.rip : water ? wave.bump(s.x, s.z) : 0) - (s.duck > 0 ? Math.sin(Math.min(1, s.duck / 1.1) * Math.PI) * .75 : 0);
    const low = this.settle(s, wave, wipe, F, j.pelvis, f, u, side, u0, f0);
    this.y0 = y0; const long = wave.kind.board?.l || 1, sprites = [], w = Math.max(4, -(dot(r.F, [r.cam.x - s.x, r.cam.y - s.y, r.cam.z - s.z]))), ppm = r.px / w;
    const mk = (f, u, side) => (x, y, z) => { const v = [f[0] * x + u[0] * y + side[0] * z, f[1] * x + u[1] * y + side[1] * z, f[2] * x + u[2] * y + side[2] * z]; return [dot(v, r.R) * ppm * r.dir, -dot(v, r.U) * ppm, -dot(v, r.F) * ppm]; };
    const put = (R, x, y, z, ghost, bias) => { const q = r.project(x, y, z), q2 = r.project(x + r.U[0] * 0 - r.F[0] * bias, y - r.F[1] * bias, z - r.F[2] * bias); if (q.w > .5) sprites.push({ key: R.key, img: R.img, size: R.size, px: q.x, py: q.y, depth: q2.d, ghost }); return q; };
    if (!s.under) { const R = this.main; R.begin(r.dir * .8 + .2 * r.dir); const proj = mk(f, u, side), onb = plan ? mk(f, ub, cross(f, ub)) : proj, lift = plan ? .035 + this.dip + .8 * Math.max(0, con.trim - .05) : .06 - o.sink - (water ? .05 : 0), by = water ? lift : plan ? lift - .05 : 0; if (!wipe && !s.board) R.board((x, y, z) => onb(x, y + lift, z), dot(plan ? ub : u, r.F) < .1, wave.kind.board); const deck = dot(plan ? ub : u, r.F) < .1; R.body(j, (x, y, z) => { const v = proj(x, y + by, z); if (plan && !deck) v[2] -= 5; return v; }, ppm); if (!s.board && !wipe && !(F.busy && F.climb < .75)) R.leash(j.footB, [-.96 * long, .04 + lift, 0], proj);
      const D = y0 - s.y, cx = dot(r.R, Nw) * r.dir / ppm, cy = -dot(r.U, Nw) / ppm, cz = -dot(r.F, Nw) / ppm; const ax = (v, i) => i === 0 ? dot(r.R, v) * r.dir / ppm : -dot(i === 1 ? r.U : r.F, v) / ppm, n = [0, 1, 2].map(i => ax(con.N || Nw, i)), q = [0, 1, 2].map(i => ax(con.T || T, i));
      R.end(plan && !s.board ? { ride: true, t: time, bite: con.bite, speed: s.speed, h: (px, py, d) => { const c = px * q[0] + py * q[1] + d * q[2]; return px * n[0] + py * n[1] + d * n[2] - .5 * con.bend * c * c; } } : wipe ? this.sea(s, wave, r, ppm, low) : water && o.wade ? { t: time, h: (px, py, d) => D + .05 + px * cx + py * cy + d * cz } : null); this.at = put(R, s.x + low[0], y0 + (wipe ? low[1] : plan ? 0 : .05), s.z + low[2], s.covered || s.riding || s.mode === 'floater', water || wipe ? 3.2 : .75); }
    if (!s.board) this.bf = null; else { const b = s.board, R = this.loose, home = s.state === S.RECOVER ? smooth(.08, .42, s.t) : 0, e = 1 - Math.exp(-(home ? 22 : 13) * dt); let bf = rot([Math.cos(b.r * .4), 0, Math.sin(b.r * .4)], norm([-Math.sin(b.r * .4), 0, Math.cos(b.r * .4)]), b.wet ? .05 : b.r), bu = norm(add([0, 1, 0], bf, -bf[1]));
      const stood = wipe && b.wet ? smooth(1 + (s.loft || 0), 1.3 + (s.loft || 0), s.t) * (1 - smooth(1.75 + (s.loft || 0), 2.05 + (s.loft || 0), s.t)) : 0; if (stood) { const a = .3 * Math.sin(time * 4.2); bf = norm(add(bf.map(v => v * (1 - stood)), [Math.sin(a), 1, .25 * Math.cos(time * 3)], stood)); bu = norm(add([0, 0, 1], bf, -bf[2])); } // held under, the leash goes tight and the board stands on its tail
      if (home) { bf = norm(add(bf.map(v => v * (1 - home)), f, home)); bu = u; } if (!this.bf) { this.bf = this.fwd; this.bu = this.ub; } bf = this.bf = norm(add(this.bf, add(bf, this.bf, -1), e)); bu = norm(add(this.bu, add(bu, this.bu, -1), e)); bu = this.bu = norm(add(bu, bf, -dot(bu, bf))); // it leaves from under the feet, and swings in on the leash to lie beside them
      const bx = b.x + (s.x - b.x) * home, by = b.y + (y0 - b.y) * home, bz = b.z + (s.z - b.z) * home; R.begin(); R.board(mk(bf, bu, cross(bf, bu)), true, wave.kind.board); R.end(); put(R, bx, by + .1 - .05 * home + .5 * stood, bz, false, home > .5 ? 3.4 : .6); }
    this.tail = [s.x - f[0] * .95 * long, s.y - f[1] * .95 * long + .08, s.z - f[2] * .95 * long]; this.f = f; this.hands = [j.handF, j.handB].map(h => [0, 1, 2].map(i => [s.x, y0, s.z][i] + f[i] * h[0] + u[i] * h[1] + side[i] * h[2])); return sprites;
  }
  // The wave can drop away faster than anyone falls: by the time they go in, and when they come up, they are where the water is.
  level(s, w, wipe, F) { if (!wipe && s.state !== S.RECOVER) return s.y; const c = w.sample(s.x), k = wipe ? smooth(F.into - .35, F.into, s.t) : 1; return s.y + ((wipe && s.t < 1.15 + (s.loft || 0) ? w.floorY(c, s.z, s.y) : w.surfaceY(c, s.z)) - s.y) * k; }
  // Where a falling body hangs: about its hips, which start where they stood and end under the water.
  settle(s, w, wipe, F, p, f, u, side, u0, f0) {
    if (!wipe) return [0, 0, 0]; const M = (f, u, side) => [0, 1, 2].map(i => f[i] * p[0] + u[i] * p[1] + side[i] * p[2]), here = M(f, u, side); if (s.t >= 1.15 + (s.loft || 0)) return [0, F.at - p[1] + .05, 0];
    const k = F.free, from = [0, 1, 2].map(i => u0[i] * p[1] + f0[i] * F.fromX + (i === 1 ? .05 : 0)); return [0, 1, 2].map(i => (from[i] * (1 - k) + (i === 1 ? F.at : 0) * k) - here[i]); }
  // The water as a plane through the point below them, tipped the way the face is, seen from the sprite's side.
  sea(s, w, r, ppm, low) {
    const c = w.sample(s.x), h = z => w.floorY(c, z, s.y), y = h(s.z), m = Math.max(-2.5, Math.min(2.5, (h(s.z + .25) - h(s.z - .25)) / .5)), n = norm([0, 1, -m]), D = (this.y0 + low[1] - y) * n[1] + low[2] * n[2];
    const a = dot(r.R, n) * r.dir / ppm, b = -dot(r.U, n) / ppm, d = -dot(r.F, n) / ppm; return { t: s.t, h: (px, py, z) => D + px * a + py * b + z * d }; }
  // Where the board meets the wave: the local plane, how the face curves, the chop under it, and how hard the rail is biting.
  contact(s, w, dt, on, sl) {
    const o = this.con; o.on = on; if (!on) { this.dip = this.dipV = 0; return o; }
    const c = w.sample(s.x), s0 = s.f * c.L, a = {}, b = {}, ang = p => Math.atan2(p.ty, -p.tz), h = s.heading, T = [0, Math.sin(sl), -Math.cos(sl)], N = [0, Math.cos(sl), Math.sin(sl)], ch = Math.cos(h), sh = Math.sin(h), L = s.lean || 0;
    w.pointOn(c, Math.max(0, s0 - .5), a); w.pointOn(c, s0 + .5, b); let k = ang(b) - ang(a); if (k > Math.PI) k -= 2 * Math.PI; if (k < -Math.PI) k += 2 * Math.PI; k = Math.max(-.5, Math.min(.7, k)); o.bend = o.bend === undefined ? k : o.bend + (k - o.bend) * (1 - Math.exp(-10 * dt));
    const flow = s0 - c.S[0] - c.Z[0], r = d => w.ripple(s.x + ch * d, flow + sh * d); o.rip = r(0); o.bite = Math.min(1, Math.abs(L) * 1.15); o.side = Math.sign(L);
    // nose rides clear of the curve and the chop; standing on the tail to stall lifts it more
    o.trim = .055 + .42 * Math.max(0, o.bend) * sh * sh + (r(.6) - r(-.6)) / 1.2 * .8 + (s.stall ? .10 : 0) - (s.pump > .16 ? .05 : 0) - (s.weight ? .07 * s.weight.fore + .2 * Math.min(1, s.weight.press) : 0); // over the tail lifts the nose, over the front foot sets it down, too far and it goes under
    const want = -.035 * o.bite - (s.pump > .16 ? .05 : s.pump > 0 ? -.05 : 0) - (s.stall ? .02 : 0); if (s.state === S.LAND && this.was !== S.LAND) this.dipV = -2.2; this.was = s.state;
    for (let left = Math.min(dt, .1); left > 1e-6; left -= 1 / 120) { const q = Math.min(left, 1 / 120); this.dipV += ((want - this.dip) * 260 - this.dipV * 17) * q; this.dip = Math.max(-.16, Math.min(.12, this.dip + this.dipV * q)); }
    return Object.assign(o, { x: s.x, y: s.y + o.rip, z: s.z, s: flow, T, N, f: [ch, sh * T[1], sh * T[2]], fs: sh, left: [-sh, ch * T[1], ch * T[2]], lx: -sh, ls: ch, rail: .2 * Math.max(-1, Math.min(1, L * 1.2)) });
  }
}
