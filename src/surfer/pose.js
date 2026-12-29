// The surfer is a small posed skeleton. Joints are in board space: x toward the nose, y up off the deck, z to the surfer's
// chest side when standing. Joints ride on springs, so hands and head trail the body and settle. Cosmetic only: physics never reads this.
// Extra channels: turn = how far the chest faces the nose (0 side-on stance, PI/2 square on), elbow = +1 up / -1 down,
// pitch = nose lift, sink = metres the board sits below the surface, look = where the face points,
// toe = 1 when the feet trail behind, roll = shoulders tipping side to side.
import { S } from './surfer.js';
import { clamp, lerp, smooth } from '../config.js';
const J = ['pelvis', 'chest', 'head', 'handF', 'handB', 'footF', 'footB'];
const W0 = [15, 14, 13, 10.5, 10.5, 17, 17], Z0 = [.72, .68, .62, .5, .5, .85, .85]; // spring rate and damping per joint
const FF = [.29, .08, -.04], FB = [-.47, .08, -.03]; // planted feet: front one by the wide point, back one on the tail pad
const P = {
  //        pelvis          chest            head             handF            handB            footF            footB
  sit:    [[-.24,.2,0],    [-.13,.63,0],    [.0,.93,0],      [.16,.27,-.2],   [.1,.28,.2],     [.2,-.38,-.36],  [.12,-.4,.36]],
  prone:  [[-.17,.16,0],   [.27,.27,0],     [.52,.46,0],     [.5,.05,-.36],   [.5,.05,.36],    [-1.03,.1,-.07], [-1.03,.1,.07]],
  cling:  [[-.06,-.34,.4], [.02,.08,.3],    [.08,.36,.24],   [.3,.12,-.1],    [-.22,.12,-.08], [.12,-.95,.62],  [-.2,-1,.52]],
  popup:  [[-.16,.5,-.04],  [.14,.68,.02],   [.38,.88,.04],   [.34,.1,-.2],    [.26,.1,.24],    FF,              FB],
  stand:  [[-.12,.6,-.15],  [.02,1.0,.05],   [.15,1.29,.12],  [.56,.8,.06],    [-.42,.8,.28],  FF,              FB],
  crouch: [[-.16,.43,-.2],  [.05,.79,.08],   [.21,1.05,.17],  [.6,.62,.1],     [-.44,.68,.28],  FF,              FB],
  pump:   [[-.05,.66,-.1],  [.1,1.07,.07],   [.22,1.36,.12],  [.54,1.0,.08],   [-.32,1.02,.3],  FF,              FB],
  tube:   [[-.22,.36,-.17], [.04,.69,.08],   [.21,.93,.16],   [.58,.54,.14],   [-.42,.74,-.3],  FF,              FB],
  carveF: [[-.14,.42,-.2],  [.07,.76,.1],    [.24,1.0,.2],    [.5,.38,.34],    [-.42,.92,.04],  FF,              FB],
  carveB: [[-.1,.46,.04],   [-.03,.86,-.08], [.08,1.15,-.05], [.36,.98,-.2],   [-.4,.7,-.22],   FF,              FB],
  indy:   [[-.1,.4,-.12],  [.05,.74,.12],   [.2,1.0,.14],    [.66,1.08,.0],   [-.06,.08,.26],  FF, FB],
  method: [[-.1,.42,.16],  [.06,.8,.08],    [.14,1.08,.12],  [.16,.08,-.24],  [-.6,1.36,.2],  FF, FB],
  tail:   [[-.24,.4,-.12], [-.12,.74,.08],  [.02,1.0,.1],    [.56,1.12,.2],   [-.84,.12,.06],  FF, FB],
  superman: [[-.34,.62,0], [.1,.56,0],      [.36,.7,0],      [.42,.1,-.24],   [.38,.1,.24],    [-1.16,.88,-.12],[-1.16,.78,.12]],
  nose:   [[.93,.76,-.06],  [.86,1.16,0],    [.92,1.46,.04],  [1.3,1.0,.24],   [.5,1.16,-.3], [1.12,.1,-.05],  [.93,.1,.05]],
  land:   [[-.18,.34,-.2],  [.08,.68,.1],    [.25,.92,.18],   [.58,.76,.22],   [-.46,.86,-.04], FF,              FB],
};
const mix = (a, b, t) => a.map((p, i) => p.map((v, k) => v + (b[i][k] - v) * t));
const copy = p => p.map(v => [...v]), bump = (t, a, b, e = .35) => smooth(a, a + e, t) * (1 - smooth(b - e, b, t)); // 1 between a and b, eased
export class Pose {
  constructor() { this.j = copy(P.sit); this.v = P.sit.map(() => [0, 0, 0]); this.out = { turn: 1.57, elbow: -1, pitch: .12, sink: .08, toe: 0, roll: 0, hair: [0, 0, 0], look: [1, 0, 0], wade: 1 }; this.w = { turn: 1.57, elbow: -1, pitch: .12, sink: .08, toe: 0, roll: 0, look: [1, 0, 0], wade: 1 }; }
  // Sitting astride the board, waiting. Small things keep happening; when a wave comes he sits up and watches it.
  sit(s, time, sea) {
    const q = copy(P.sit), w = this.w, T = time * .9, sin = Math.sin, near = s.z > 0 && !s.passed ? 1 - smooth(20, 34, s.z) : 0, calm = 1 - near, c = s.t % 17;
    const br = sin(time * 1.9) * .012, sway = sin(T * .8) * .03; q[1][1] += br * 1.2; q[2][1] += br * 1.6; q[1][2] += sway; q[2][2] += sway * 1.5; q[1][0] += sin(T * .53) * .015;
    for (const [i, o] of [[5, 0], [6, 2.4]]) { q[i][0] += .12 * sin(time * 1.55 + o); q[i][1] += .04 * sin(time * 1.55 + o + 1.3); q[i][2] += .05 * Math.cos(time * 1.1 + o) * (i === 5 ? -1 : 1); } // legs treading slowly
    const b = -Math.sign(sea[2] || -1); let look = [1, .02, .12 * b]; const turnTo = (d, k) => look = look.map((v, i) => lerp(v, d[i], k));
    turnTo([.55, 0, .85 * b], .9 * calm * bump(c, 2.2, 4.4)); turnTo([.6, 0, -.8 * b], .9 * calm * bump(c, 5, 6.8));
    const hair = calm * bump(c, 8, 9.9, .4), dip = calm * bump(c, 11.4, 14.6, .5); // push the hair back; trail a hand in the water
    if (hair) { const k = smooth(8.4, 9.5, c), to = [q[2][0] + lerp(.1, -.13, k), q[2][1] + .1 - k * .03, .06]; q[4] = q[4].map((v, i) => lerp(v, to[i], hair)); q[2][1] += .02 * hair; look[1] += .22 * hair; q[1][0] -= .03 * hair; w.lift = hair; } else w.lift = 0;
    if (dip) { const a = time * 2.6, to = [.2 + .2 * sin(a), -.05 + .05 * Math.cos(a), .5]; to[2] *= b; const n = b > 0 ? 4 : 3; q[n] = q[n].map((v, i) => lerp(v, to[i], dip)); q[1][2] += .09 * dip * b; q[2][2] += .13 * dip * b; turnTo([.75, -.45, .5 * b], dip * .8); }
    if (near) { turnTo([sea[0] * .9 + .25, .1, sea[2]], near); q[1][1] += .035 * near; q[2][1] += .055 * near; q[1][0] += .05 * near; q[2][0] += .06 * near; // taller, hands to the rails, ready
      q[3] = q[3].map((v, i) => lerp(v, [.2, .12, -.26][i], near)); q[4] = q[4].map((v, i) => lerp(v, [.16, .12, .26][i], near)); }
    const open = Math.sign(sea[2] || -1) * (.42 + .1 * sin(T * .37)) * (1 - near * .5); // chest opens toward the beach, where we are
    Object.assign(w, { turn: 1.57 + open, toe: 0, roll: .06 * sin(T * .8), elbow: -1, pitch: .15 + .025 * sin(T) + .03 * near, sink: .1 + .018 * sin(T + 1), look, wade: 1 }); return q;
  }
  paddle(s, time) { // front crawl: reach, bury the hand, pull it down the outside of the rail to the hip, swing it forward again elbow high
    const q = copy(P.prone), sin = Math.sin, cos = Math.cos, a0 = s.stroke + .3, e = .72 + .28 * Math.min(1, s.momentum || 1), dig = Math.min(1, (s.power || 0) * 2.4);
    for (const [i, o, sd] of [[3, 0, -1], [4, Math.PI, 1]]) { const a = a0 + o, up = sin(a), fwd = -cos(a); // up > 0: through the air, rear to front; up < 0: through the water, front to rear
      q[i][0] = .3 + .5 * fwd * e; q[i][1] = up > 0 ? .1 + .13 * Math.pow(up, .8) : .1 - (.3 + .07 * dig) * Math.pow(-up, .7); q[i][2] = sd * (.31 + (up > 0 ? .17 : .08) * Math.abs(up) - .05 * fwd); }
    const r = sin(a0), beat = cos(a0 * 2), kick = sin(time * 9) * .025; q[1][2] = -.035 * r; q[1][1] += .015 * beat; q[1][0] += .02 * beat; q[2][1] += .015 * beat - .03 * dig; q[2][0] += .025 * beat; q[2][2] = -.02 * r; q[5][1] += .015 + kick; q[6][1] += .015 - kick; // legs lie long and together, feet just past the tail
    Object.assign(this.w, { turn: 1.57 - .2 * r, roll: .42 * r, toe: 1, elbow: 1, pitch: .05 + .02 * beat + .03 * dig, sink: .015, look: [1, .1, -.08 * r], wade: 1, lift: 0 }); return q;
  }
  target(s, time, sea) {
    const st = s.state, w = this.w, c = Math.min(1, s.crouch), set = (turn, look = [1, .02, .12], elbow = -1) => Object.assign(w, { turn, look, elbow, toe: 0, roll: 0, pitch: 0, sink: 0, wade: 0, lift: 0 });
    switch (st) {
      case S.FLOAT: if (s.passed && s.drop) { set(.4, [.9, -.15, .2]); return P.land; } return this.sit(s, time, sea);
      case S.PADDLE: case S.CATCH: { const q = this.paddle(s, time); if (st === S.CATCH) w.wade = 0; return q; }
      case S.RECOVER: { if (s.t > .65) return this.sit(s, time, sea); const q = copy(P.cling); q[5][0] += .15 * Math.sin(time * 6); q[6][0] -= .15 * Math.sin(time * 6); Object.assign(w, { turn: .6, toe: 1, roll: 0, elbow: 1, pitch: .04, sink: .06, look: [.5, .25, -.8], wade: 1, lift: 0 }); return q; }
      case S.POPUP: { if (s.t < .2) { set(1.2, [1, .05, 0]); return P.popup; } set(.7); return P.crouch; }
      case S.BARREL: { set(.62, [1, .08, .05]); const q = copy(P.tube); if (s.hand > .05) { const k = s.hand; q[4][0] += (-.5 - q[4][0]) * k; q[4][1] += (.72 - q[4][1]) * k; q[4][2] += (-.62 - q[4][2]) * k; } q[4][1] += Math.sin(s.t * 7) * .06; q[4][2] += Math.sin(s.t * 4.3) * .05; q[3][1] += Math.sin(s.t * 5) * .05; return q; }
      case S.LAND: set(.4, [.9, -.15, .2]); return P.land;
      case S.AIR: case S.TRICK: set(s.grab === 'superman' ? 1.57 : .35, [.8, -.35, .3]); w.toe = s.grab === 'superman' ? 1 : 0; return s.grab ? P[s.grab] : mix(P.stand, P.crouch, Math.min(1, .5 + Math.abs(s.flipV || 0) * .08));
      case S.WIPE: { set(.3, [Math.cos(s.t * 9), 0, Math.sin(s.t * 9)], 1); const a = s.t * 17, n = Math.sin; return [[0,.5,0],[.12*n(a*.4),1,0],[.2*n(a*.4),1.3,0],[.5*n(a),1.45+.2*n(a*1.3),.35],[-.5*n(a*.8+1),1.4+.2*n(a),-.35],[.42*n(a*.9),-.2,.25],[-.45*n(a*.7+2),-.15,-.2]]; }
    }
    // standing: look where the turn is going, open the shoulders into it, sink and rise with the face of the wave
    const L = clamp(s.lean, -1, 1), a = Math.min(1, Math.abs(L) * 1.15), sin = Math.sin, lead = clamp((s.omega || 0) * .12, -.35, .35); set(.78 + .4 * L + lead * .5, [1, .02 - .1 * Math.abs(L), .14 + .75 * L + lead]); w.roll = -.08 - .24 * L; // eyes first, then shoulders, then hips
    let q = mix(P.stand, P.crouch, Math.min(1, c * .9 + .42 + .1 * sin(time * 1.3))); if (s.pump > .16) q = mix(q, P.crouch, .8); else if (s.pump > 0) q = mix(q, P.pump, .9);
    if (a > .08) q = mix(q, L > 0 ? P.carveF : P.carveB, a * .92);
    if (s.stall) { for (const [i, k] of [[0, .16], [1, .15], [2, .11]]) q[i][0] -= k; q[3][1] += .08; q[4][1] -= .2; w.pitch = .1; }
    if (s.nose > .02) { const n = smooth(0, 1, s.nose), step = n * (1 - n) * 4, wob = (s.wobble || 0) * sin(time * 9) * .1; q = mix(q, P.nose, n); q[5][1] += .1 * step; q[3][1] += wob; q[4][1] -= wob; q[1][0] -= .05 * (s.wobble || 0); w.turn = lerp(w.turn, 1.1, n); w.pitch -= .05 * n; } // cross-step up, ten over
    // never quite still: weight rolls between the feet, hips and shoulders answer each other, hands float
    const v = Math.min(1, s.speed / 9), loose = 1 - .6 * a, sway = sin(time * 1.7) * .028 * loose, bob = sin(time * 2.6 + .6) * .014 * loose, chat = sin(time * 19) * .007 * v;
    q[0][0] += sway; q[1][0] += sway * .5; q[0][2] += sin(time * 1.1) * .018 * loose; q[1][2] -= sin(time * 1.1) * .014 * loose; q[0][1] += bob + chat; q[1][1] += bob * .8 + chat * .5; q[2][1] += bob * .5;
    q[3][0] += sin(time * 1.9) * .03; q[3][1] += sin(time * 2.3 + 1) * .04; q[4][1] += Math.cos(time * 2.0) * .045; q[4][0] -= sway * .8; return q;
  }
  update(s, dt, time, sea = [0, 0, -1]) {
    const T = this.target(s, time, sea), wild = s.state === S.WIPE, water = s.mode === 'water' || s.mode === 'recover', slow = s.state === S.FLOAT || s.state === S.RECOVER ? .62 : 1; let left = Math.min(dt, .1);
    while (left > 1e-6) { const h = Math.min(left, 1 / 120); left -= h; // damped springs, small fixed steps
      for (let i = 0; i < 7; i++) { const w = W0[i] * (wild ? 1.8 : slow) * (s.state === S.PADDLE || s.state === S.CATCH ? (i === 3 || i === 4 ? 1.7 + 1.5 * Math.min(1, s.t * 3) : 1.7) : 1), z = Z0[i]; for (let a = 0; a < 3; a++) { const v = this.v[i]; v[a] += ((T[i][a] - this.j[i][a]) * w * w - 2 * z * w * v[a]) * h; this.j[i][a] += v[a] * h; } } }
    // the legs soak up bumps: a sudden drop leaves the body high, a landing folds it down
    const o = this.out, vy = s.y; if (dt > 0) { const vel = (vy - (this.py ?? vy)) / dt, acc = clamp((vel - (this.pv ?? vel)) / dt, -40, 40); this.py = vy; this.pv = vel; if (s.riding) for (const i of [0, 1, 2, 3, 4]) this.v[i][1] -= clamp(acc, -25, 25) * dt * [.3, .34, .36, .42, .42][i]; }
    const k = 1 - Math.exp(-(water ? 5 : 11) * dt), W = this.w; for (const n of ['turn', 'elbow', 'pitch', 'sink', 'toe', 'roll']) o[n] += (W[n] - o[n]) * k; o.lift = W.lift || 0; o.wade = W.wade; for (let a = 0; a < 3; a++) o.look[a] += (W.look[a] - o.look[a]) * (1 - Math.exp(-(water ? 6 : 10) * dt));
    for (let a = 0; a < 3; a++) { const blow = a ? 0 : -.012 * Math.min(12, s.speed || 0), to = clamp(blow - this.v[2][a] * .05, -.14, .14); o.hair[a] += (to - o.hair[a]) * (1 - Math.exp(-9 * dt)); } o.flap = Math.sin(time * (3 + (s.speed || 0))) * (.008 + .0016 * (s.speed || 0)); // hair trails the head and the wind of riding
    J.forEach((n, i) => o[n] = this.j[i]); return o;
  }
}
