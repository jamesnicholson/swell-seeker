// Places the surfer and board in the world and hands the renderer sprites.
import { SpriteRaster } from './sprite.js'; import { Pose } from '../surfer/pose.js'; import { S } from '../surfer/surfer.js';
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rot = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
export class Actor {
  constructor() { this.main = new SpriteRaster('surfer'); this.loose = new SpriteRaster('board'); this.pose = new Pose(); this.fwd = [1, 0, 0]; this.up = [0, 1, 0]; }
  update(s, r, wave, dt, time) {
    const st = s.state, j = this.pose.update(s, dt, time), air = s.mode === 'air', wipe = st === S.WIPE; let sl = s.riding || s.mode === 'catch' ? s.slope : s.mode === 'water' ? Math.atan(s.pitchTo || 0) : air ? .5 : .05;
    if (s.riding && s.f > .8) sl *= 1 - (s.f - .8) * .8;
    const T = [0, Math.sin(sl), -Math.cos(sl)], Nw = [0, Math.cos(sl), Math.sin(sl)], h = s.heading; let f = norm([Math.cos(h), Math.sin(h) * T[1], Math.sin(h) * T[2]]), u = norm(add(Nw, [0, 1, 0], .42));
    if (air) f = norm([Math.cos(h), Math.sin(h) * .9, -.15 * Math.sin(h)]);
    const k = 1 - Math.exp(-(air ? 9 : 16) * dt); this.fwd = norm(add(this.fwd, add(f, this.fwd, -1), k)); this.up = norm(add(this.up, add(u, this.up, -1), k)); f = this.fwd; u = this.up; u = norm(add(u, f, -dot(u, f)));
    u = rot(u, f, -(s.lean || 0) * .5); if (air) { const ax = u; f = rot(f, ax, s.spin); const side = cross(f, u); f = rot(f, side, s.flip); u = rot(u, side, s.flip); } if (wipe) { const side = cross(f, u); f = rot(f, side, -s.roll); u = rot(u, side, -s.roll); }
    let side = cross(f, u); if (wave.dir < 0) side = side.map(v => -v);                                   // regular foot: chest to the beach one way, to the wave the other
    const sprites = [], w = Math.max(4, -(dot(r.F, [r.cam.x - s.x, r.cam.y - s.y, r.cam.z - s.z]))), ppm = r.px / w;
    const mk = (f, u, side) => (x, y, z) => { const v = [f[0] * x + u[0] * y + side[0] * z, f[1] * x + u[1] * y + side[1] * z, f[2] * x + u[2] * y + side[2] * z]; return [dot(v, r.R) * ppm * r.dir, -dot(v, r.U) * ppm, -dot(v, r.F) * ppm]; };
    const put = (R, x, y, z, ghost, bias) => { const q = r.project(x, y, z), q2 = r.project(x + r.U[0] * 0 - r.F[0] * bias, y - r.F[1] * bias, z - r.F[2] * bias); if (q.w > .5) sprites.push({ key: R.key, img: R.img, size: R.size, px: q.x, py: q.y, depth: q2.d, ghost }); return q; };
    if (!s.under) { const R = this.main; R.begin(); const proj = mk(f, u, side), lift = s.mode === 'water' ? .02 : .06; if (!wipe && !s.board) R.board((x, y, z) => proj(x, y + lift, z), dot(u, r.F) < .1); R.body(j, proj, ppm); R.end(); this.at = put(R, s.x, s.y + (wipe ? .1 : .05), s.z, s.covered || s.riding, .75); }
    if (s.board) { const b = s.board, R = this.loose, bf = rot([Math.cos(b.r * .4), 0, Math.sin(b.r * .4)], norm([-Math.sin(b.r * .4), 0, Math.cos(b.r * .4)]), b.wet ? .05 : b.r), bu = norm(add([0, 1, 0], bf, -bf[1])); R.begin(); R.board(mk(bf, bu, cross(bf, bu)), true); R.end(); put(R, b.x, b.y + .1, b.z, false, .6); }
    this.tail = [s.x - f[0] * .95, s.y - f[1] * .95 + .08, s.z - f[2] * .95]; this.f = f; return sprites;
  }
}
