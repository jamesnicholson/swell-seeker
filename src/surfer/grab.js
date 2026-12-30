// Holding on in the air. The knees bring the board up, the body folds only as far as the hand needs, fingers close on the real edge of this board,
// then the grab is pushed into its own shape, held loose, and let go in time to land. Cosmetic only: physics never reads this.
// Board space as in pose.js: x to the nose, y up, z to the chest side (so +z is the toe rail, -z the heel rail).
//   indy: back hand, toe rail between the feet.  method: front hand, heel rail, board pulled up behind an arched back.
//   tail: back hand on the tail, front leg pushed out straight.  superman: both rails, legs kicked out behind and brought back.
import { lerp, smooth } from '../config.js';
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const SPINE = .465, NECK = .31, REACH = .53, LEG = .86;
// Half the board's width at t (-1 tail, 1 nose), and how far that is in metres on a given board. The drawing uses the same line, so hands meet it.
export const outline = (t, round) => .285 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t + .06), t > 0 ? (round ? 4 : 2.1) : 3.4)), .58);
export const rail = (B = {}, x, sd) => { const t = x / (1.02 * (B.l || 1)); return [x, .05 + (t > 0 ? .13 : .06) * Math.abs(t) ** 3, sd * outline(t, B.round) * (B.w || 1)]; };
const QUICK = { indy: 6.2, method: 5.6, tail: 5.8, superman: 4.4 }; // how fast each is reached for
export class Grab {
  constructor() { this.k = this.push = 0; this.kind = null; this.held = 0; this.sway = 0; this.f = [0, 0, 0]; }
  get on() { return this.k > .001; }
  step(s, dt) {
    const want = s.mode === 'air' && s.grab, near = s.mode === 'air' ? smooth(this.kind === 'superman' ? .2 : .08, this.kind === 'superman' ? .55 : .3, s.left ?? 1) : 0; // hands off, feet back, before the water
    if (want && this.kind !== s.grab && this.k < .05) { this.kind = s.grab; this.held = 0; this.push = 0; }
    const hold = !!want && want === this.kind && near > .35; this.held += dt; this.k = Math.max(0, Math.min(1, this.k + dt * (hold ? QUICK[this.kind] * (this.k > .55 ? .72 : 1) : s.mode === 'air' ? -4.5 : -7)));
    const p = hold && this.k > .7 ? Math.min(1, near * 1.2) : 0; this.push += (p - this.push) * (1 - Math.exp(-(p > this.push ? 4.2 : 9) * dt)); this.sway += ((s.spinV || 0) - this.sway) * (1 - Math.exp(-5 * dt)); // the free arm trails a spin
    if (!this.k) this.kind = null;
  }
  at(f, L) { return Math.max(-.9 * L, f.back - .17); } // the tail, or as near to it as an arm can get on a long board
  // Fold at the hips toward `to` until the shoulder is close enough for the hand to reach
  body(hip, to, turn, roll, sd, hand, neck, bend = 0) {
    const fr = unit([Math.cos(turn), roll, -Math.sin(turn)]), d = unit([to[0], 0, to[1]]); let ch, sp, sh;
    for (let a = bend; a < 1.75; a += .05) { sp = [d[0] * Math.sin(a), Math.cos(a), d[2] * Math.sin(a)]; ch = add(hip, sp, SPINE); sh = add(add(ch, fr, .17 * sd), sp, .045); if (Math.hypot(...sub(hand, sh)) <= REACH) break; }
    return { ch, sp, fr, head: add(ch, unit(add(sp, neck)), NECK), arm: (o, side = -sd) => add(add(add(ch, fr, .17 * side), sp, .045), o) };
  }
  wave(o) { return this.push * (.5 + .5 * Math.sin(this.held * 4.4 + o)); } // pushed out, eased a little, pushed again: nobody holds a grab dead still
  shape(at, board, time, w) {
    const p = this.push * (1 - .22 * this.wave(0)), L = board?.l || 1, n = (r, o) => (Math.sin(time * r + o) + Math.sin(time * r * 1.7 + o * 2)) / 2, lag = Math.max(-1, Math.min(1, this.sway * .16)), ff = [at.front, .08, -.04], fb = [at.back, .08, -.03], live = .03 * n(3.1, 1) + .02 * this.wave(1.2);
    if (this.kind === 'indy') { // squat over the back foot, chest over the toes; then the front knee opens and the free arm rides high
      const H = rail(board, at.mid + .03, 1), hip = [at.mid - .1 - .04 * p, .4 - .03 * p + live, -.17], b = this.body(hip, [.25, 1], .72 + .25 * p, .12, -1, H, [.25, .1, -.35 * p]);
      Object.assign(w, { turn: .72 + .25 * p, hips: .5, roll: .12, tr: -.3 * p, ty: .22 * p, look: [.9, -.25 - .1 * p, .4] });
      return [hip, b.ch, b.head, b.arm([.22 + .1 * p, .36 + .1 * p + .1 * n(2.9, 0), -.2 * p + .16 * lag + .1 * n(2.2, 3)]), H, ff, fb]; }
    if (this.kind === 'method') { // knees drop, heels come up behind, chest and hips push out the other way
      const H = rail(board, at.front - .11, -1), hip = [at.mid - .02, .36 + .05 * p + live, .05 + .13 * p], turn = 1.05 + .2 * p, b = this.body(hip, [.2, -1], turn, -.2, 1, H, [.1, .1, .35 * p]);
      Object.assign(w, { turn, hips: .8, roll: -.2 - .15 * p, tr: .55 * p, ty: -.2 * p, look: [.95, -.15, .25 - .35 * p] });
      return [hip, b.ch, b.head, H, b.arm([-.3 - .06 * p, .3 + .14 * p + .1 * n(2.7, 2), .16 - .16 * lag + .1 * n(2, 4)]), ff, fb]; }
    if (this.kind === 'tail') { // sit down onto the back foot, push the nose away with the front one
      const H = rail(board, this.at(at, L), 1), hip = [at.back + .13 - .07 * p, .35 + live, -.13], turn = .42 + .2 * p, b = this.body(hip, [-.1, 1], turn, .35, -1, H, [.45, .35, -.1]);
      Object.assign(w, { turn, hips: .45, roll: .3, tr: -.1 * p, ty: .16 * p, tp: .06 * p, look: [.95, -.2, .25] });
      return [hip, b.ch, b.head, b.arm([.38, .3 + .1 * p + .1 * n(2.8, 1), .06 + .16 * lag + .1 * n(2.1, 5)]), H, ff, fb]; }
    // superman: crouch with both hands on the rails, shoot the legs out, pull them back through the same crouch
    const x = at.front + .44, F = rail(board, x, -1), K = rail(board, x, 1), out = smooth(.05, .85, p), fl = .09 * n(5.5, 0) * out, hip = mix([at.front - .22, .38, 0], [x - .86, .5 + live, 0], out), sp = unit(mix([.92, .3, 0], [.98, .04, 0], out)), ch = add(hip, sp, SPINE), hd = add(ch, unit([.8, .62, 0]), NECK), hop = .22 * Math.sin(Math.PI * out);
    const back = sd => add(hip, unit([-1, .1 + sd * fl * 2, sd * (.14 + .1 * out)]), .84), foot = (a, sd) => add(mix(a, back(sd), out), [0, hop, 0]); // the feet lift clear before they shoot back
    Object.assign(w, { turn: lerp(1.35, 1.57, out), hips: 1.4, roll: .04 * n(2, 1), toe: out, tr: .05 * n(1.7, 3) * out, ty: 0, tp: -.16 * out, look: [1, .05 - .2 * (1 - out), 0] });
    return [hip, ch, hd, F, K, foot(ff, -1), foot(fb, 1)];
  }
  // Lay the grab over whatever the body was doing
  over(q, at, board, time, w) {
    const k = smooth(0, 1, this.k), a = { turn: w.turn, hips: w.hips, roll: w.roll, look: w.look }, G = this.shape(at, board, time, w);
    for (const n of ['turn', 'hips', 'roll']) w[n] = lerp(a[n], w[n], k); w.look = mix(a.look, w.look, k); w.toe = (w.toe || 0) * k; for (const n of ['tr', 'ty', 'tp']) w[n] = (w[n] || 0) * k; return q.map((v, i) => mix(v, G[i], k)); }
  // After the springs: fingers stay shut on the rail, and no arm, leg or back is longer than it is
  close(j, at, board, turn, roll, dt = 1 / 60) {
    const k = smooth(.45, .95, this.k), far = 5.5 * dt, sup = this.kind === 'superman', x = this.kind === 'indy' ? at.mid + .03 : this.kind === 'method' ? at.front - .11 : sup ? at.front + .44 : this.at(at, board?.l || 1);
    const grip = this.kind === 'method' ? [[3, -1]] : sup ? [[3, -1], [4, 1]] : [[4, 1]], fr = unit([Math.cos(turn), roll, -Math.sin(turn)]);
    for (const [i, sd] of grip) { const d = sub(rail(board, x, sd), j[i]), m = Math.min(k, far / (Math.hypot(...d) || 1)); for (let a = 0; a < 3; a++) j[i][a] += d[a] * m; } // the last of the reach is quick, never a jump
    for (let r = 0; r < 4; r++) { const sp = unit(sub(j[1], j[0])); for (const [i] of grip) { const sh = add(add(j[1], fr, .17 * (i === 3 ? 1 : -1)), sp, .045), d = sub(j[i], sh), l = Math.hypot(...d); if (l > .56) { const m = Math.min((1 - .56 / l) * k, far / 5 / l); for (let a = 0; a < 3; a++) { j[1][a] += d[a] * m; j[2][a] += d[a] * m; } } }
      const s2 = unit(sub(j[1], j[0])), c = add(j[0], s2, SPINE), e = sub(c, j[1]); for (let a = 0; a < 3; a++) { j[1][a] += e[a]; j[2][a] += e[a]; } }
    if (sup) for (const i of [5, 6]) { const d = sub(j[i], j[0]), l = Math.hypot(...d); if (l > LEG) j[i].splice(0, 3, ...add(j[0], d, LEG / l)); }
  }
}
