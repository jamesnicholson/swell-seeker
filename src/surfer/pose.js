// The surfer is a small posed skeleton. Joints are in board space: x toward the nose, y up off the deck,
// z out of the surfer's chest. Every joint eases toward its pose, so all states blend.
import { S } from './surfer.js';
const J = ['pelvis', 'chest', 'head', 'handF', 'handB', 'footF', 'footB'];
const P = {
  float:  [[-.12,.2,0],[-.06,.72,.02],[-.02,1.02,.03],[.22,.2,.2],[-.02,.18,-.24],[.2,-.38,.34],[.16,-.4,-.34]],
  prone:  [[-.12,.18,0],[.36,.3,0],[.62,.46,0],[.5,.05,.42],[.5,.05,-.42],[-.98,.16,.1],[-.98,.16,-.1]],
  popup:  [[-.12,.5,0],[.22,.66,.06],[.44,.82,.06],[.36,.1,.26],[.3,.1,-.24],[.16,.08,.04],[-.62,.08,0]],
  stand:  [[-.06,.74,-.08],[.03,1.17,.04],[.13,1.47,.05],[.62,1.02,.22],[-.58,1.12,.12],[.36,.08,.03],[-.4,.08,-.02]],
  crouch: [[-.1,.42,-.14],[.1,.78,.12],[.26,1.04,.14],[.68,.66,.26],[-.52,.8,.1],[.42,.08,.03],[-.46,.08,-.02]],
  tube:   [[-.16,.36,-.12],[.1,.68,.1],[.28,.92,.12],[.7,.62,.2],[-.5,.72,-.46],[.44,.08,.03],[-.48,.08,-.02]],
  carveF: [[-.08,.5,-.2],[.08,.88,.0],[.22,1.14,.06],[.56,.5,.5],[-.5,1.2,-.1],[.4,.08,.03],[-.44,.08,-.02]],
  carveB: [[-.06,.52,.1],[.0,.9,-.08],[.1,1.18,-.06],[.5,1.16,-.22],[-.62,.86,-.36],[.4,.08,.03],[-.44,.08,-.02]],
  indy:   [[-.1,.4,-.12],[.05,.74,.12],[.2,1.0,.14],[.66,1.08,.0],[-.06,.08,.26],[.38,.08,.03],[-.42,.08,-.02]],
  method: [[-.1,.42,.16],[.06,.8,.08],[.14,1.08,.12],[.16,.08,-.24],[-.6,1.36,.2],[.34,.08,.03],[-.44,.08,-.02]],
  tail:   [[-.24,.4,-.12],[-.12,.74,.08],[.02,1.0,.1],[.56,1.12,.2],[-.84,.12,.06],[.36,.08,.03],[-.42,.08,-.02]],
  superman: [[-.34,.62,0],[.1,.56,0],[.36,.7,0],[.42,.1,.24],[.38,.1,-.24],[-1.16,.88,.12],[-1.16,.78,-.12]],
  land:   [[-.14,.34,-.16],[.12,.66,.12],[.3,.9,.14],[.7,.8,.42],[-.56,.9,-.3],[.44,.08,.03],[-.48,.08,-.02]],
};
const mix = (a, b, t) => a.map((p, i) => p.map((v, k) => v + (b[i][k] - v) * t));
export class Pose {
  constructor() { this.j = P.float.map(p => [...p]); this.out = {}; }
  target(s, inp) {
    const st = s.state, c = Math.min(1, s.crouch);
    switch (st) {
      case S.FLOAT: case S.RECOVER: return P.float;
      case S.PADDLE: case S.CATCH: { const q = P.prone.map(p => [...p]); for (const [i, o] of [[3, 0], [4, Math.PI]]) { const a = s.stroke + o; q[i][0] = .42 + .46 * Math.cos(a); q[i][1] = .1 + .34 * Math.sin(a); } q[1][2] = .06 * Math.sin(s.stroke); return q; }
      case S.POPUP: return s.t < .24 ? P.popup : P.crouch;
      case S.BARREL: { const q = mix(P.tube, P.tube, 0); q[4][1] += Math.sin(s.t * 7) * .06; q[3][1] += Math.sin(s.t * 5) * .05; return q; }
      case S.LAND: return P.land;
      case S.AIR: case S.TRICK: return s.grab ? P[s.grab] : mix(P.stand, P.crouch, Math.min(1, .5 + Math.abs(s.flipV || 0) * .08));
      case S.WIPE: { const a = s.t * 17, w = Math.sin; return [[0,.5,0],[.12*w(a*.4),1,0],[.2*w(a*.4),1.3,0],[.5*w(a),1.45+.2*w(a*1.3),.35],[-.5*w(a*.8+1),1.4+.2*w(a),-.35],[.42*w(a*.9),-.2,.25],[-.45*w(a*.7+2),-.15,-.2]]; }
    }
    const L = s.lean, base = mix(P.stand, P.crouch, Math.min(1, c * .9 + .12));
    return Math.abs(L) > .08 ? mix(base, L > 0 ? P.carveF : P.carveB, Math.min(1, Math.abs(L) * 1.15)) : base;
  }
  update(s, dt, sway) {
    const T = this.target(s), k = 1 - Math.exp(-(s.state === S.WIPE ? 20 : s.state === S.PADDLE ? 16 : 12.5) * dt);
    for (let i = 0; i < 7; i++) for (let a = 0; a < 3; a++) this.j[i][a] += (T[i][a] - this.j[i][a]) * k;
    if (s.riding) { this.j[1][1] += Math.sin(sway * 5) * .0012; this.j[3][1] += Math.sin(sway * 3.1) * .003; this.j[4][1] += Math.cos(sway * 2.7) * .003; }
    J.forEach((n, i) => this.out[n] = this.j[i]); return this.out;
  }
}
