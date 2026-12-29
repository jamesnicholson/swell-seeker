// Cross-section of the wave, as a function of a section's AGE: seconds since its lip began to pitch.
// Each keyframe is 22 control points [z toward shore, y up] in units of wave height, running from the
// flat water in front, up the face, round the tube ceiling, down the inside of the lip to its tip,
// back up the outside of the lip, over the crest and down the back.
import { clamp } from '../config.js';
export const CTRL = 22, SUB = 4, ROWS = (CTRL - 1) * SUB + 1;
export const R_BASE = 3 * SUB, R_TOP = 9 * SUB, R_TIP = 13 * SUB, R_CREST = 17 * SUB;

const back = [[-.9, .68], [-1.8, .34], [-3, .1], [-7, 0]];
const K = {
  swell: [[7,0],[4.6,0],[3.3,.02],[2.5,.075],[1.9,.17],[1.38,.32],[.96,.48],[.62,.62],[.36,.72],[.2,.765],[.12,.782],[.08,.79],[.05,.794],[.02,.797],[-.01,.798],[-.05,.797],[-.12,.792],[-.25,.775],[-.9,.6],[-1.9,.3],[-3.2,.09],[-7,0]],
  steep: [[7,0],[4,0],[2.6,-.02],[1.8,-.01],[1.2,.055],[.76,.19],[.44,.39],[.24,.6],[.12,.77],[.06,.865],[.035,.905],[.02,.93],[.01,.945],[0,.955],[-.02,.96],[-.06,.961],[-.14,.955],[-.28,.93],...back],
  pitch: [[7,0],[3.7,0],[2.2,-.035],[1.42,-.04],[.86,.01],[.44,.13],[.16,.34],[.03,.57],[.0,.77],[.05,.885],[.12,.93],[.19,.948],[.24,.95],[.28,.945],[.275,.972],[.2,.998],[.08,1.01],[-.12,.99],[-.8,.74],[-1.7,.36],[-2.9,.1],[-7,0]],
  throw: [[7,0],[3.5,0],[2,-.045],[1.27,-.055],[.72,-.01],[.29,.11],[.0,.32],[-.13,.56],[-.1,.77],[.09,.895],[.36,.945],[.64,.915],[.86,.81],[1.0,.68],[1.03,.77],[.87,.93],[.5,1.03],[.02,1.04],[-.76,.76],[-1.65,.37],[-2.9,.1],[-7,0]],
  tube:  [[7,0],[3.5,0],[2.1,-.04],[1.3,-.065],[.68,-.04],[.2,.08],[-.11,.3],[-.25,.55],[-.18,.77],[.09,.9],[.46,.93],[.84,.82],[1.13,.52],[1.3,-.04],[1.36,.3],[1.2,.72],[.7,1.0],[.08,1.05],[-.72,.78],[-1.6,.38],[-2.9,.1],[-7,0]],
  shut:  [[7,0],[3.6,0],[2.2,-.02],[1.5,-.02],[1,.03],[.62,.1],[.38,.21],[.28,.34],[.32,.45],[.44,.51],[.58,.51],[.76,.43],[.98,.27],[1.25,.0],[1.27,.25],[1.02,.52],[.56,.72],[.05,.79],[-.7,.64],[-1.6,.33],[-2.9,.09],[-7,0]],
  bore:  [[7,0],[3.8,0],[2.7,0],[2,.0],[1.68,.04],[1.56,.13],[1.45,.23],[1.32,.32],[1.14,.39],[.98,.435],[.84,.465],[.7,.49],[.55,.51],[.4,.525],[.24,.53],[.05,.53],[-.2,.515],[-.5,.47],[-1.1,.33],[-1.9,.16],[-3,.05],[-7,0]],
};
const flat = K.bore.map(([z, y]) => [z * 1.15, y * .22]);

function track(times, frames) { // cubic Hermite knots with finite-difference tangents: no creases along the lip
  const n = times.length, V = frames.map(f => Float64Array.from(f.flat())), M = V.map(v => new Float64Array(v.length));
  for (let i = 1; i < n - 1; i++) for (let j = 0; j < V[0].length; j++) {
    const a = (V[i][j] - V[i - 1][j]) / (times[i] - times[i - 1]), b = (V[i + 1][j] - V[i][j]) / (times[i + 1] - times[i]);
    M[i][j] = a * b <= 0 ? 0 : 2 * a * b / (a + b); // monotone: control points never overshoot
  }
  return { times, V, M };
}
function evalTrack(tr, t, out) {
  const T = tr.times, n = T.length; t = clamp(t, T[0], T[n - 1]);
  let i = 0; while (i < n - 2 && t > T[i + 1]) i++;
  const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u;
  const a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * h, c = -2 * u3 + 3 * u2, d = (u3 - u2) * h;
  const V0 = tr.V[i], V1 = tr.V[i + 1], M0 = tr.M[i], M1 = tr.M[i + 1];
  for (let j = 0; j < out.length; j++) out[j] = a * V0[j] + b * M0[j] + c * V1[j] + d * M1[j];
}
const W = []; for (let k = 0; k < SUB; k++) { const t = k / SUB, t2 = t * t, t3 = t2 * t;
  W.push([(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2]); }

export class Profile {
  constructor() { this.a = new Float64Array(CTRL * 2); this.b = new Float64Array(CTRL * 2); }
  configure(p, dredge = 0) { // dredge: how far the trough is sucked out below sea level
    const D = this.D = p.barrelTime, s = p.steepness, c = p.curvature, bs = p.barrelSize;
    const shape = (f, stage) => f.map(([z, y], i) => {
      if (stage < 2 && i > 0 && i < 9) z = z / (stage === 0 ? s : Math.sqrt(s));
      if (i >= 4 && i <= 8 && stage < 6) z -= (c - 1) * .13 * Math.sin((i - 3) / 6 * Math.PI) * (stage < 1 ? .4 : 1);
      if (stage >= 3 && stage < 5) { if (i >= 9 && i <= 16) z *= bs; else if (i >= 5 && i < 9) z -= (bs - 1) * .3; }
      if (dredge && stage > 0 && stage < 5 && i > 0 && i < 6) y -= dredge * Math.sin(i / 6 * Math.PI) * (stage < 2 ? .6 : 1);
      return [z, y];
    });
    this.closeAge = .8 + D;
    const S = [shape(K.swell, 0), shape(K.steep, 1), shape(K.pitch, 2), shape(K.throw, 3), shape(K.tube, 4), shape(K.shut, 5), K.bore, flat];
    this.barrel = track([-4.8 / s, -1.5, 0, .32, .7, .8 + D, 1.45 + D, 2.5 + D, 11 + D], [S[0], S[1], S[2], S[3], S[4], S[4], S[5], S[6], S[7]]);
    this.spill = track([-4.8 / s, -1.5, 0, 2.4, 10], [S[0], S[1], S[2], S[6], S[7]]);
  }
  // Fills Z,Y (length ROWS, metres) for one column. hollow: 0 = crumbling section, 1 = throwing barrel.
  column(age, hollow, H, Z, Y, o = 0, stride = 1) {
    const A = this.a, B = this.b;
    evalTrack(this.barrel, age, A);
    if (hollow < 1 && age > -1.5) { evalTrack(this.spill, age, B); for (let j = 0; j < A.length; j++) A[j] = B[j] + (A[j] - B[j]) * hollow; }
    for (let i = 0; i < CTRL - 1; i++) {
      const p0 = i ? i - 1 : 0, p3 = i + 2 < CTRL ? i + 2 : CTRL - 1;
      for (let k = 0; k < SUB; k++) {
        const w = W[k], q = o + (i * SUB + k) * stride;
        Z[q] = H * (w[0] * A[p0 * 2] + w[1] * A[i * 2] + w[2] * A[i * 2 + 2] + w[3] * A[p3 * 2]);
        Y[q] = H * (w[0] * A[p0 * 2 + 1] + w[1] * A[i * 2 + 1] + w[2] * A[i * 2 + 3] + w[3] * A[p3 * 2 + 1]);
      }
    }
    const q = o + (ROWS - 1) * stride; Z[q] = H * A[CTRL * 2 - 2]; Y[q] = H * A[CTRL * 2 - 1];
  }
}
