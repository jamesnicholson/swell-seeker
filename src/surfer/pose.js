// The surfer is a small posed skeleton. Joints are in board space: x toward the nose, y up off the deck, z to the surfer's
// chest side when standing. Joints ride on springs, so hands and head trail the body and settle. Cosmetic only: physics never reads this.
// Extra channels: turn = how far the chest faces the nose (0 side-on stance, PI/2 square on), elbow = +1 up / -1 down,
// pitch = nose lift, sink = metres the board sits below the surface, look = where the face points,
// toe = 1 when the feet trail behind, roll = shoulders tipping side to side.
import { S } from './surfer.js'; import { Stance, footing } from './stance.js'; import { Afloat } from './afloat.js'; import { Fall } from './fall.js';
import { clamp, lerp, smooth } from '../config.js';
const J = ['pelvis', 'chest', 'head', 'handF', 'handB', 'footF', 'footB'];
const W0 = [15, 14, 13, 10.5, 10.5, 17, 17], Z0 = [.72, .68, .62, .5, .5, .85, .85]; // spring rate and damping per joint
const FF = [.25, .08, -.04], FB = [-.43, .08, -.03], MID = -.09; // the set poses below are drawn round these feet, then slid along to where the feet go on this board
const P = {
  //        pelvis          chest            head             handF            handB            footF            footB
  sit:    [[-.24,.2,0],    [-.13,.63,0],    [.0,.93,0],      [.16,.27,-.2],   [.1,.28,.2],     [.2,-.38,-.36],  [.12,-.4,.36]],
  popup:  [[-.2,.46,-.04],  [.2,.64,.02],    [.45,.83,.04],   [.5,.1,-.2],     [.42,.1,.24],    FF,              FB],
  stand:  [[-.12,.6,-.15],  [.02,1.0,.05],   [.15,1.29,.12],  [.56,.8,.06],    [-.42,.8,.28],  FF,              FB],
  indy:   [[-.1,.4,-.12],  [.05,.74,.12],   [.2,1.0,.14],    [.66,1.08,.0],   [-.06,.08,.26],  FF, FB],
  method: [[-.1,.42,.16],  [.06,.8,.08],    [.14,1.08,.12],  [.16,.08,-.24],  [-.6,1.36,.2],  FF, FB],
  tail:   [[-.24,.4,-.12], [-.12,.74,.08],  [.02,1.0,.1],    [.56,1.12,.2],   [-.84,.12,.06],  FF, FB],
  superman: [[-.34,.62,0], [.1,.56,0],      [.36,.7,0],      [.42,.1,-.24],   [.38,.1,.24],    [-1.16,.88,-.12],[-1.16,.78,.12]],
  nose:   [[.93,.76,-.06],  [.86,1.16,0],    [.92,1.46,.04],  [1.28,1.0,.26],  [.42,1.06,.2], [1.12,.1,-.05],  [.93,.1,.05]],
  land:   [[-.18,.34,-.2],  [.08,.68,.1],    [.25,.92,.18],   [.58,.76,.22],   [-.46,.86,-.04], FF,              FB],
};
const mix = (a, b, t) => a.map((p, i) => p.map((v, k) => v + (b[i][k] - v) * t));
const copy = p => p.map(v => [...v]), slide = (p, d) => p.map(v => [v[0] + d, v[1], v[2]]);
export class Pose {
  constructor() { this.stance = new Stance(); this.afloat = new Afloat(); this.fall = new Fall(); this.j = copy(P.sit); this.v = P.sit.map(() => [0, 0, 0]); this.out = { turn: 1.57, hips: .88, elbow: -1, pitch: .12, sink: .08, toe: 0, roll: 0, tip: 0, yaw: 0, hair: [0, 0, 0], look: [1, 0, 0], wade: 1 }; this.w = { turn: 1.57, hips: .88, elbow: -1, pitch: .12, sink: .08, toe: 0, roll: 0, tip: 0, yaw: 0, look: [1, 0, 0], wade: 1 }; }
  target(s, time, sea) {
    const st = s.state, w = this.w, at = footing(s.wave?.kind?.board), off = at.mid - MID, ff = [at.front, FF[1], FF[2]], fb = [at.back, FB[1], FB[2]], c = Math.min(1, s.crouch), set = (turn, look = [1, .02, .12], elbow = -1) => Object.assign(w, { turn, look, elbow, toe: 0, roll: 0, tip: 0, yaw: 0, pitch: 0, sink: 0, wade: 0, lift: 0 });
    if (this.fall.busy) { const F = this.fall; if (F.on && s.t <= 1.15) return F.air(s, sea, w); const q = F.water(s, time, sea, w), k = smooth(.84, 1, F.climb); if (!k) return q; // off the board, or climbing back on
      const a = { ...w }, Q = this.afloat.pose(s, time, sea, w); for (const n of ['turn', 'elbow', 'toe', 'roll', 'pitch', 'sink', 'tip', 'yaw']) w[n] = lerp(a[n], w[n], k); w.look = w.look.map((v, i) => lerp(a.look[i], v, k)); return F.bones(mix(q, Q, k), w.turn); }
    switch (st) {
      case S.FLOAT: if (s.passed && s.drop) { set(.4, [.9, -.15, .2]); return slide(P.land, off); } return this.afloat.pose(s, time, sea, w);
      case S.PADDLE: case S.CATCH: { const q = this.afloat.pose(s, time, sea, w); if (st === S.CATCH) w.wade = 0; return q; }
      case S.POPUP: if (s.t < .16) { set(1.2, [1, .05, 0]); return slide(P.popup, off); } break; // hands down, feet under, then rise into the stance
      case S.AIR: case S.TRICK: set(s.grab === 'superman' ? 1.57 : .35, [.8, -.35, .3]); w.toe = s.grab === 'superman' ? 1 : 0; if (s.grab) return slide(P[s.grab], s.grab === 'superman' ? 0 : off); break;
    }
    // on their feet: stance.js moves the body; walking to the nose is the one set piece on top of it
    const t = this.stance, B = t.B; w.hips = t.p.hips; w.wade = w.lift = w.toe = w.sink = w.tip = w.yaw = 0; w.turn = t.p.turn; w.roll = t.p.roll; w.elbow = -1; w.look = t.look || w.look; w.pitch = s.stall && s.riding ? .1 : 0; let q = t.build(s, B, ff, fb);
    if (s.nose > .02) { const n = smooth(.1, 1, s.nose), wob = (s.wobble || 0) * Math.sin(time * 9) * .1, a = smooth(0, .42, s.nose), b = smooth(.3, .8, s.nose), c = smooth(.7, 1, s.nose), hop = k => 4 * k * (1 - k); const N = copy(P.nose), z = Math.sin(time * 1.5), y = Math.sin(time * 2.3 + 1), dip = .05 + .04 * Math.sin(time * 1.1); // up there: knees give, hips sway, the arms do the balancing
      N[0][1] -= dip; N[1][1] -= dip * .9; N[2][1] -= dip * .8; N[0][2] += .04 * z; N[1][2] -= .03 * z; N[1][0] -= .05 + .02 * y; N[3][1] += .1 * z - dip; N[4][1] -= .12 * z + dip; N[3][2] += .06 * y; N[4][2] += .08 * y; q = mix(q, N, n); // cross-step: back foot over, front foot past it, back foot up beside it
      q[6] = [lerp(lerp(at.back, .6, a), .93, c), .08 + .1 * (hop(a) + hop(c)), .05 * n + .13 * hop(a)]; q[5] = [lerp(at.front, 1.12, b), .08 + .1 * hop(b), -.05]; q[3][1] += wob; q[4][1] -= wob; q[1][0] -= .05 * (s.wobble || 0); w.turn = lerp(w.turn, 1.1, n); w.pitch -= .05 * n; }
    return q;
  }
  update(s, dt, time, sea = [0, 0, -1], rip = 0, sky = null) {
    const feet = s.riding || s.mode === 'floater' || s.mode === 'air' && !s.grab || s.state === S.POPUP && s.t >= .16, st = this.stance; st.B = s.wave && s.wave.dir < 0 ? 1 : -1; if (feet && dt > 0) st.step(s, st.B, dt, time, rip); else if (!feet) st.on = 0; this.out.sky = feet ? sky : null; const quick = feet ? lerp(1, 2.1, smooth(0, .4, st.on)) : 1;
    this.fall.step(s, dt, this.j[0]); const climbing = this.fall.busy && !this.fall.on;
    const wet = s.mode === 'water' || s.mode === 'recover' || s.state === S.CATCH; if (wet) { this.afloat.step(s, dt, time, sea, sky || [0, 1, 0]); this.out.sky = sky; if (climbing) this.afloat.lie = .62; } else this.afloat.lie = null; // they arrive on their belly, and sit up from there
    const T = this.target(s, time, sea), wild = s.state === S.WIPE, water = s.mode === 'water' || s.mode === 'recover', slow = s.state === S.FLOAT || s.state === S.RECOVER ? 1.25 : 1; let left = Math.min(dt, .1);
    while (left > 1e-6) { const h = Math.min(left, 1 / 120); left -= h; // damped springs, small fixed steps
      for (let i = 0; i < 7; i++) { const w = W0[i] * quick * (i > 2 && i < 5 && quick > 1 ? 1.15 : 1) * (wild ? 1.5 : slow) * (climbing ? 1.25 : s.state === S.PADDLE || s.state === S.CATCH ? (i === 3 || i === 4 ? 1.7 + 1.5 * Math.min(1, s.t * 3) : 1.7) : 1), z = Z0[i]; for (let a = 0; a < 3; a++) { const v = this.v[i]; v[a] += ((T[i][a] - this.j[i][a]) * w * w - 2 * z * w * v[a]) * h; this.j[i][a] += v[a] * h; } } }
    // the legs soak up bumps: a sudden drop leaves the body high, a landing folds it down
    const o = this.out, vy = s.y; if (dt > 0) { const vel = (vy - (this.py ?? vy)) / dt, acc = clamp((vel - (this.pv ?? vel)) / dt, -40, 40); this.py = vy; this.pv = vel; if (s.riding) st.kick(clamp(acc, -25, 25) * dt * .3); else if (wet) this.afloat.kick(clamp(acc, -12, 12) * dt * .5); }
    const k = 1 - Math.exp(-(water ? 12 : feet ? 11 + 24 * smooth(0, .4, st.on) : 11) * dt), W = this.w; W.hips = feet ? W.hips : .25 + .4 * W.turn; for (const n of ['turn', 'hips', 'elbow', 'pitch', 'sink', 'toe', 'roll', 'tip', 'yaw']) o[n] += (W[n] - o[n]) * k; o.lift = W.lift || 0; o.wade = W.wade; for (let a = 0; a < 3; a++) o.look[a] += (W.look[a] - o.look[a]) * (1 - Math.exp(-(water ? 14 : feet ? 15 : 10) * dt));
    for (let a = 0; a < 3; a++) { const blow = a ? 0 : -.012 * Math.min(12, s.speed || 0), to = clamp(blow - this.v[2][a] * .05, -.14, .14); o.hair[a] += (to - o.hair[a]) * (1 - Math.exp(-9 * dt)); } o.flap = Math.sin(time * (3 + (s.speed || 0))) * (.008 + .0016 * (s.speed || 0)); // hair trails the head and the wind of riding
    J.forEach((n, i) => o[n] = this.j[i]); return o;
  }
}
