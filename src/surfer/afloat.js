// The surfer off their feet: sitting astride, paddling, and the moves between. Sitting, the hips go with the board while a loose spine keeps
// the shoulders over them, always a moment late. Paddling, each arm reaches, waits, pulls long and flicks forward, and everything else answers it.
// Cosmetic only: physics never reads this. Board space as in pose.js: x to the nose, y up, z to the chest side; handF works the -z rail, handB the +z one.
import { S } from './surfer.js';
import { clamp, damp, lerp, smooth } from '../config.js';
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, add = (a, b, k) => a.map((v, i) => v + b[i] * k), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const bump = (t, a, b, e = .5) => smooth(a, a + e, t) * (1 - smooth(b - e, b, t)); // 1 between a and b, eased
const SPRINGS = { lx: [4.6, .34], lz: [4.2, .32], slump: [6, .4], yaw: [4.5, .7], face: [8, .8] }; // spine fore-aft and sideways, how folded, chest and eyes round
const IDLE = 31; // seconds before the waiting habits come round again
export class Afloat {
  constructor() { this.p = { lx: 0, lz: 0, slump: .4, yaw: 0, face: 0 }; this.v = { lx: 0, lz: 0, slump: 0, yaw: 0, face: 0 }; this.lie = null; this.idle = 1.5; this.tread = 0; this.spin = 0; this.busy = 0; }
  kick(v) { this.v.slump += v; }
  step(s, dt, time, sea, sky) {
    const down = s.state === S.PADDLE || s.state === S.CATCH; this.lie = this.lie === null ? +down : clamp(this.lie + dt * (s.state === S.CATCH ? 5 : down ? 3.2 : -1.9), 0, 1);
    const h = s.heading || 0, om = this.h === undefined || dt <= 0 ? 0 : clamp(Math.atan2(Math.sin(h - this.h), Math.cos(h - this.h)) / dt, -4, 4); this.h = h; this.spin = damp(this.spin, om, 6, dt); // how fast the board is swinging round
    const near = this.near = s.state === S.FLOAT && s.z > 0 && !s.passed ? 1 - smooth(20, 34, s.z) : 0, calm = 1 - near, turn = Math.min(1, Math.abs(this.spin) * .8); this.calm = this.lie > .02 ? 0 : damp(this.calm || 0, calm * (1 - turn), 2.5, dt);
    if (this.calm > .5) this.idle = (this.idle + dt) % IDLE; this.tread += dt * (1.5 + 1.2 * near + 6 * turn);
    const c = this.idle, k = this.calm, b = -Math.sign(sea[2] || -1), T = time, slow = (r, o) => (Math.sin(T * r + o) + Math.sin(T * r * 1.61 + o * 2)) / 2;
    const A = this.act = { left: k * bump(c, 2, 5), right: k * bump(c, 5.2, 7.6), hair: k * bump(c, 9, 11.4), dip: k * bump(c, 13.5, 17.6, .7), back: k * bump(c, 19.5, 26, .9), roll: k * bump(c, 27.3, 29.8) };
    // eyes go first, the chest follows some of the way, late
    let look = .12 * b + .3 * slow(.31, 1) * k; look = lerp(look, 1.05 * b, A.left); look = lerp(look, -1 * b, A.right); look = lerp(look, .7 * b, A.dip * .8); const wave = Math.atan2(sea[2], sea[0] * .9 + .25); look = lerp(look, clamp(wave, -1.75, 1.75), near); look -= clamp(this.spin * .35, -.7, .7) * (b || 1);
    const open = -b * (.36 + .1 * slow(.33, 0)) * (1 - near * .6), w = { // balance: the spine wants to stand up in the world, not on the board
      lx: sky[0] * .95 - .3 * A.back + .1 * near + .07 * turn * -1 + .08 * slow(.7, 2) - .04 * A.hair, lz: sky[2] * .95 + .22 * A.dip * b + .085 * slow(.9, 4) - .06 * this.spin * b,
      slump: lerp(.55, .12, Math.max(near, A.hair, A.back * .7)) + .06 * Math.sin(T * 1.8) - .25 * A.roll * Math.sin((c - 27.3) * 2.6), yaw: open + look * .28, face: look };
    for (let left = Math.min(dt, .1); left > 1e-6; left -= 1 / 120) { const q = Math.min(left, 1 / 120); for (const n in SPRINGS) { const [r, z] = SPRINGS[n]; this.v[n] += ((w[n] - this.p[n]) * r * r - 2 * z * r * this.v[n]) * q; this.p[n] += this.v[n] * q; } }
    this.p.lx = clamp(this.p.lx, -.7, .7); this.p.lz = clamp(this.p.lz, -.55, .55); this.p.slump = clamp(this.p.slump, -.3, 1.2);
    this.busy = damp(this.busy, Math.min(1, (s.power || 0) * 2.4), 8, dt); this.back = s.state === S.PADDLE && s.z > 0 && s.z < 20 && !s.passed && sea[0] < -.1 ? bump(s.t % 2.6, .55, 1.35, .3) : 0; // paddling for one: a look over the shoulder to see it coming
  }
  sit(s, time, sea, w) {
    const { p, act: A, near } = this, b = -Math.sign(sea[2] || -1), breathe = Math.sin(time * 1.8), hip = [-.24 - .03 * A.back - .03 * near, .2, clamp(-p.lz * .12, -.05, .05)];
    const chest = add(hip, unit([p.lx + .14 + .28 * p.slump, 1, p.lz]), .435 + .008 * breathe), head = add(chest, unit([p.lx * .55 + .34 + .2 * p.slump, 1 + .1 * near, p.lz * .3]), .315);
    const leg = (o, sd) => { const a = this.tread + o, big = Math.min(1, .55 + .5 * near + Math.abs(this.spin) * .6); return [.16 + .15 * big * Math.sin(a) + .06 * A.back, -.38 + .05 * big * Math.cos(a), sd * (.36 + .1 * big * Math.cos(a))]; }; // treading: each leg stirs its own slow circle, the two never together
    const float = .012 * Math.sin(time * 1.3), rest = (sd, l) => [lerp(-.02 + .1 * p.lx + (l ? .05 : 0), .1, near), lerp(.245, .2, near) + (l ? float : -float), sd * lerp(.2, .25, near)]; // loose on the thighs; to the rails when a wave comes
    let F = rest(-1, 0), B = rest(1, 1), lift = 0; const behind = sd => [-.58, .12, sd * .19]; F = mix(F, behind(-1), A.back); B = mix(B, behind(1), A.back); // leaning back on both hands
    if (A.hair) { const k = smooth(9.3, 10.9, this.idle); B = mix(B, [head[0] + lerp(.12, -.14, k), head[1] + .11 - k * .04, head[2] + .07], A.hair); lift = A.hair; }
    if (A.dip) { const a = time * 2.4, to = [.12 + .24 * Math.sin(a), -.07 + .07 * Math.cos(a), .47 * b]; if (b > 0) B = mix(B, to, A.dip); else F = mix(F, to, A.dip); } // trailing a hand
    const steer = clamp(Math.abs(this.spin) - .25, 0, 1); if (steer) { const a = this.tread * .8, r = sd => [.16 + .16 * Math.sin(a), -.06 + .08 * Math.cos(a), sd * .44]; if (this.spin * b > 0) B = mix(B, r(1), steer); else F = mix(F, r(-1), steer); } // and scooping with it to bring the board round
    const l = p.face; Object.assign(w, { turn: 1.57 - p.yaw, toe: 0, roll: .5 * p.lz + .05 * breathe * .3 + .16 * A.roll * Math.sin((this.idle - 27.3) * 5), elbow: -1, sink: .1 + .012 * Math.sin(time * .9 + 1) + .02 * near, wade: 1, lift,
      pitch: .15 + .035 * Math.sin(time * .8) + .018 * Math.sin(time * 1.37) + .06 * near + .1 * Math.min(1, Math.abs(this.spin)) - .02 * A.dip, tip: .075 * Math.sin(time * .95) + .04 * Math.sin(time * 1.51 + 1) + .07 * A.dip * b, yaw: 0,
      look: [Math.cos(l), .03 + .24 * A.hair + .12 * A.back - .5 * A.dip + .07 * near, Math.sin(l)] });
    return [hip, chest, head, F, B, leg(0, -1), leg(2.5, 1)];
  }
  paddle(s, time, w, sea) {
    const a0 = s.stroke + .3, dig = this.busy, e = .78 + .22 * Math.min(1, s.momentum || 1), TAU = 2 * Math.PI;
    const arm = (o, sd) => { const a = ((a0 + o) % TAU + TAU) % TAU, air = a < Math.PI, u = (air ? a : a - Math.PI) / Math.PI; // the first half goes forward through the air, the second back through the water
      if (air) { const f = lerp(-1, 1, smooth(0, .86, u)), up = Math.sin(Math.PI * Math.pow(u, .85)); return [.27 + .51 * f * e, .1 + .17 * up, sd * (.3 + .17 * up - .05 * f)]; } // elbow out first, hand hanging under it
      const f = lerp(1, -1, smooth(.1, 1, u)), deep = Math.sin(Math.PI * Math.pow(u, .8)); return [.27 + .51 * f * e, .1 - (.34 + .07 * dig) * Math.pow(deep, .75), sd * (.27 + .07 * deep - .02 * f)]; }; // reach, hang there a moment, then a long pull to the hip
    const r = Math.sin(a0 + .45), reach = Math.cos(a0 + .1), surge = Math.cos(a0 * 2 + .6), kick = Math.sin(time * 11) * (.02 + .05 * dig), up = .03 * dig;
    const hip = [-.17 + .012 * surge, .16, .022 * r], chest = add(hip, unit([1, .25 + .07 * dig + .035 * surge + up, -.06 * r]), .4536), head = add(chest, unit([1, .74 + .1 * dig, .04 * r]), .315); // the head stays still while the shoulders roll under it
    const bend = .05 + .1 * dig, foot = (sd, k) => [-1.03 + bend * .3, .11 + Math.max(0, k) + bend * .25, sd * .06 - .025 * r], back = this.back || 0, bs = Math.sign(sea[2]) || 1;
    Object.assign(w, { turn: 1.57 + .27 * reach + .25 * back * -bs, roll: .5 * r, toe: 1, elbow: 1, pitch: .05 + .022 * surge + .03 * dig, sink: .015, wade: 1, lift: 0, tip: .085 * Math.sin(a0 - .2), yaw: .045 * Math.cos(a0), look: unit([lerp(1, -.25, back), .12 + .04 * dig, lerp(-.05 * r, .95 * bs, back)]) });
    return [hip, chest, head, arm(0, -1), arm(Math.PI, 1), foot(-1, kick), foot(1, -kick)];
  }
  // 0 = sitting, 1 = flat out. Going down: chest first with the hands catching it on the deck, legs swinging up behind. Coming up is the same in reverse.
  pose(s, time, sea, w) {
    const k = this.lie; if (k <= 0) return this.sit(s, time, sea, w); const Q = this.paddle(s, time, w, sea); if (k >= 1) return Q;
    const a = { ...w }, q = this.sit(s, time, sea, w), t = smooth(0, .75, k), legs = smooth(.25, 1, k), hands = smooth(0, .3, k), stroke = smooth(.62, 1, k), hip = mix(q[0], Q[0], t), bone = (i, j) => add(i ? null : hip, unit(mix(unit(q[1].map((v, n) => v - q[0][n])), unit(Q[1].map((v, n) => v - Q[0][n])), t)), j);
    hip[1] += .09 * Math.sin(Math.PI * t); const chest = bone(0, .445), nod = unit(mix(unit(q[2].map((v, n) => v - q[1][n])), unit(Q[2].map((v, n) => v - Q[1][n])), t)), head = add(chest, nod, .315), deck = sd => [.33, .1, sd * .2];
    const hand = i => mix(mix(q[i], deck(i === 3 ? -1 : 1), hands), Q[i], stroke), foot = i => { const m = mix(q[i], Q[i], legs), h = Math.sin(Math.PI * legs); m[2] += (i === 5 ? -1 : 1) * .16 * h; m[1] += .06 * h; return m; };
    for (const n of ['turn', 'roll', 'pitch', 'sink', 'tip', 'yaw']) w[n] = lerp(w[n], a[n], t); w.toe = legs; w.elbow = lerp(-1, 1, stroke); w.lift = 0; w.look = unit(mix(w.look, a.look, t));
    return [hip, chest, head, hand(3), hand(4), foot(5), foot(6)];
  }
}
