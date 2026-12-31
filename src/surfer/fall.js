// Coming off, and getting back on. How they fall depends on what went wrong: thrown by the lip, feet gone from under them, a landing that did not stick.
// Then under, head covered; a hand up first, a breath, hands on the board, kick, belly over the deck, and round to sit.
// Cosmetic only: physics never reads this. Board space as in pose.js; in the air the body turns about its hips, and `at` says how high those are above the water.
import { S } from './surfer.js';
import { clamp, damp, lerp, smooth } from '../config.js';
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, add = (a, b, k) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), blend = (a, b, k) => a.map((p, i) => p.map((v, n) => v + (b[i][n] - v) * k));
const SPINE = .445, NECK = .315, ARM = .55, LEG = .86;
const THROWN = /LIP|NOSE|SWALLOWED|FALLS|WHITEWATER$/, BADLY = /LANDED|ROTATED|GRAB/, INSIDE = /INSIDE|DRAGGED/;
export const how = cause => /FLOPPED/.test(cause) ? 'slip' : BADLY.test(cause) ? 'slap' : INSIDE.test(cause) ? 'rolled' : THROWN.test(cause) ? 'thrown' : 'slip';
// over: head toward the nose; tilt: head toward the beach; by: seconds to get there; into: when they meet the water
const TURNS = { thrown: { over: 2.5, tilt: .5, by: .8, into: .54 }, slip: { over: -.4, tilt: -1.4, by: .6, into: .5 }, slap: { over: .75, tilt: 1.2, by: .55, into: .5 }, rolled: { over: -1.7, tilt: -.5, by: .8, into: .42 } };
const CLIMB = 1.75; // seconds from head up to belly on the board
export class Fall {
  constructor() { this.on = false; this.climb = 1; this.over = this.tilt = this.at = this.free = 0; this.wet = this.fromX = 0; this.into = .5; this.hit = false; }
  start(s, hips) { this.on = true; this.kind = how(s.cause || ''); this.slam = s.slam || 0; this.loft = s.loft || 0; this.into = TURNS[this.kind].into + this.loft; this.climb = 0; this.wet = 0; this.from = this.at = hips[1]; this.fromX = hips[0]; this.over = this.tilt = this.free = 0; const n = s.stats?.wipeouts || 0; this.odd = Math.sin(n * 12.9); this.left0 = s.left0 || [0, 0]; } // no two quite alike
  get busy() { return this.on || this.climb < 1; }
  step(s, dt, hips) {
    this.hit = false;
    if (s.state === S.WIPE) {
      if (!this.on || s.t < this.last) this.start(s, hips); this.last = s.t; const T = TURNS[this.kind], t = s.t, G = this.loft, k = smooth(0, T.by + G, t + .04), v = 1 + .16 * this.odd;
      if (!this.wet && (t > this.into || s.wet && t > .4 + G)) { this.wet = t; this.hit = true; }
      const under = t > 1.15 + G, flip = this.kind === 'thrown' && this.slam > .6 || this.kind === 'slap' && this.slam > .72 ? 6.283 * Math.sign(T.over) * smooth(.06, this.into + .1, t) : 0; // hard enough and they go right round again
      this.free = under ? 0 : smooth(0, .3, t); this.over = under ? 0 : T.over * k * v + flip + (this.wet ? (t - this.wet) * 2.2 * Math.sign(T.over) : 0); this.tilt = under ? 0 : T.tilt * k * (2 - v); this.left = 1 - smooth(0, .6, t);
      const up = smooth(1.72 + G, 2.12 + G, t); this.at = under ? lerp(-1.7, -.6, up) : this.wet ? damp(this.at, -1.5, 7, dt) : lerp(this.from, .12, smooth(.12, .62 + G, t)) + (this.kind === 'rolled' ? 0 : 1.9 * this.slam * this.slam * Math.sin(Math.PI * Math.min(1, t / this.into))); return; }
    if (this.on) { this.on = false; this.over = this.tilt = this.free = this.left = 0; this.climb = s.state === S.RECOVER ? 0 : 1; }
    if (this.climb < 1) this.climb = s.state === S.CATCH || s.riding ? 1 : Math.min(1, this.climb + dt / CLIMB * (s.state === S.PADDLE ? 1.8 : 1)); // in a hurry if you ask for it
  }
  // bones keep their length and hands hang from their own shoulders, whatever two poses are being mixed
  bones(q, turn, roll = 0) {
    q[1] = add(q[0], unit(sub(q[1], q[0])), SPINE); q[2] = add(q[1], unit(sub(q[2], q[1])), NECK); const fr = unit([Math.cos(turn), roll, -Math.sin(turn)]), sp = unit(sub(q[1], q[0]));
    for (const [i, sd] of [[3, 1], [4, -1]]) { const sh = add(add(q[1], fr, .17 * sd), sp, .045), d = sub(q[i], sh), l = Math.hypot(...d); if (l > ARM) q[i] = add(sh, d, ARM / l); }
    for (const i of [5, 6]) { const d = sub(q[i], q[0]), l = Math.hypot(...d); if (l > LEG) q[i] = add(q[0], d, LEG / l); } return q; }
  air(s, sea, w) {
    const t = s.t, k = this.kind, c = Math.sign(sea[2] || -1), a = t * 11, n = Math.sin, turn = .55, fr = [Math.cos(turn), 0, -Math.sin(turn)], y = this.from; // c: which side of the body the sea is
    const frame = (hip, lean, neck, F, B, fF, fB) => { const ch = add(hip, unit(lean), SPINE), o = (v, sd) => add(add(ch, fr, .17 * sd), v, 1); return [hip, ch, add(ch, unit(neck), NECK), o(F, 1), o(B, -1), add(hip, fF, 1), add(hip, fB, 1)]; };
    const save = frame([-.14, y, -.1], [.1, 1, .16 * -c], [.12, 1, 0], [.36 + .08 * n(a), .3 + .12 * Math.cos(a), .16], [-.36 - .08 * n(a + 1.4), .32 + .14 * Math.cos(a + 1.4), .12], [.38, -.52, .02], [-.32, -.54, .02]); // arms go up and round: nearly had it
    const open = { // on the way down
      thrown: frame([0, y, 0], [.3, 1, .1], [.35, 1, .1], [.26, .42, .12], [.12, .46, .14], [.1, -.7, .16 + .1 * n(a * .6)], [-.34, -.62, -.08]), // reaching for the water, legs trailing
      slip: frame([0, y, 0], [-.12, 1, -.1], [.16, 1, .12], [.44, .2, .16], [-.42, .26, .1], [.44, -.44, .3], [-.16, -.62, .34]), // sat down on nothing: arms wide, feet in the air
      slap: frame([0, y, 0], [.06, 1, .08], [-.02, 1, -.12], [.46, .16, .14], [-.4, .3, .1], [.32, -.68, -.06], [-.36, -.66, -.14]), // flat out like a starfish
      rolled: frame([0, y, 0], [.3, 1, .3], [.5, .8, .5], [.1, .3, .32], [.2, .3, .2], [.42, -.3, .3], [.2, -.4, .36]) }[k];
    { const E = this.slam * smooth(.1, .3, t) * (this.wet ? .3 : 1); for (const [i, r, p] of [[3, 13, 0], [4, 12, 2.1], [5, 9, .7], [6, 10, 3.3]]) { open[i] = add(open[i], [.2 * n(t * r + p), .2 * Math.cos(t * r + p), .12 * n(t * r * .8 + p)], E); } } // arms and legs going everywhere
    const ball = frame([0, y, 0], [.25, .8, .5], [.2, .6, .75], [-.02, .34, .3], [.22, .34, .26], [.28, -.3, .42], [.12, -.34, .46]); // knees up, arms round the head
    let q = k === 'rolled' ? open : blend(save, open, smooth(.14, .4, t)); q = blend(q, ball, k === 'rolled' ? smooth(.1, .5, t) : k === 'thrown' ? smooth(.42 + this.loft, .75 + this.loft, t) : this.wet ? smooth(0, .3, t - this.wet) : 0);
    const down = smooth(.12, .4, t); Object.assign(w, { turn, look: unit([.8, -.7 * down, .5 * (k === 'slip' ? c * -1 : 1) * down]), elbow: lerp(-1, .6, smooth(.4, .7, t)), toe: 0, roll: .1 * n(a * .7), tip: 0, yaw: 0, pitch: 0, sink: 0, wade: 0, lift: 0 }); return this.bones(q, turn);
  }
  // In the water beside the board, on the sea side of it so we see their face. u = 0 head just up, 1 = lying across the deck
  water(s, time, sea, w) {
    const c = Math.sign(sea[2] || -1), u = s.state === S.WIPE ? 0 : this.climb, sec = u * CLIMB, sin = Math.sin, up = s.state === S.WIPE ? 1 - smooth(1.9 + (s.loft || 0), 2.15 + (s.loft || 0), s.t) : 0, a = time * 5.2, bob = .025 * sin(time * 2.6);
    const at = (x, y, z) => [x, y, z * c], pair = (x, d, y, zF, zB) => [at(x - c * d, y, c > 0 ? zF : zB), at(x + c * d, y, c > 0 ? zB : zF)]; // facing the board, the front shoulder is toward the tail on one side and the nose on the other
    const key = (hip, ch, hd, hands, f1, f2) => [hip, ch, hd, ...hands, f1, f2], egg = o => at(.17 * Math.sign(o - 1) + .13 * sin(a + o), -1.36 + .08 * Math.cos(a + o), .66 + .14 * Math.cos(a + o));
    const tread = key(at(-.02, -.58 + bob, .62), at(0, -.14 + bob, .58), at(.02, .16 + bob, .55), [at(-c * (.42 + .1 * sin(a * .7)), -.1 + .03 * Math.cos(a), .42 + .1 * Math.cos(a * .7)), at(c * (.42 + .1 * sin(a * .7 + 1)), -.1 + .03 * sin(a), .42 + .1 * sin(a * .7))], egg(0), egg(2.4)); // sculling, legs going round
    const reach = key(at(0, -.62, .6), at(0, -.18, .58), at(0, .12, .56), [at(-c * .2, .42, .5), at(c * .22, -.1, .36)], egg(0), egg(2.4)); // a hand finds the air first
    const hold = key(at(-.02, -.5, .6), at(.02, -.06, .5), at(.05, .24, .42), pair(.04, .2, .12, .1, .16), egg(0), egg(2.4)), dunk = key(at(-.02, -.66, .64), at(.02, -.22, .56), at(.06, .08, .48), pair(.04, .22, .12, .1, .12), at(-.1, -1.45, .86), at(.12, -1.42, .84)); // sink a little to spring from
    const kick = sin(time * 17) * .08, press = key(at(-.1, -.1, .5), at(.04, .3, .24), at(.14, .56, .06), pair(.08, .24, .11, -.16, .08), at(-.4, -.42 + kick, 1.12), at(-.24, -.44 - kick, 1.16)); // up on straight arms, legs kicking behind
    const belly = key(at(-.16, .19, .12), at(.24, .33, .0), at(.45, .58, -.02), [at(.36, .1, c > 0 ? -.23 : .23), at(.34, .1, c > 0 ? .23 : -.23)], at(-.84, .02, c > 0 ? .02 : .5), at(-.86, .06, c > 0 ? .5 : .02)); // chest down, swinging round to face the nose, one leg still in the water
    let q = blend(tread, reach, up); for (const [k, t0, t1] of [[hold, .34, .62], [dunk, .66, .86], [press, .86, 1.12], [belly, 1.12, 1.5]]) q = blend(q, k, smooth(t0, t1, sec));
    const on = smooth(1.05, 1.5, sec), face = 1.57 + c * 1.35, turn = lerp(face, 1.57, on), shake = (1 - up) * (1 - smooth(.3, .6, sec)) * smooth(.05, .2, sec) * sin(sec * 26); // flicks the water out of their hair
    const gasp = 1 - smooth(.1, .4, sec), l = lerp(face + .5 * shake, 1.57, smooth(.95, 1.4, sec)); // ch = [sin, cos] of turn
    Object.assign(w, { turn, look: unit([Math.sin(l), .08 + .55 * gasp - .3 * smooth(.3, .5, sec) * (1 - on), Math.cos(l)]), elbow: lerp(-1, .5, smooth(.35, .6, sec) * (1 - on)), toe: .3 + .4 * on, roll: .12 * shake, tip: c * -.16 * smooth(.55, .95, sec) * (1 - smooth(1.2, 1.6, sec)), yaw: 0, pitch: .04, sink: .03 + .05 * smooth(.8, 1.05, sec) * (1 - on), wade: 1, lift: 0 });
    return this.bones(q, turn);
  }
}
