// How the body moves on its feet. Nothing here is a fixed pose: a few loose springs are pushed around by what the ride is doing, and the
// skeleton is built from them, so bones keep their length and arms hang from shoulders. The order is a real surfer's:
// eyes, then the front arm and chest, then the hips, with the back arm swinging through last; legs fold under load and push back out of it.
// Cosmetic only: physics never reads this. T > 0 = turning toward the chest (toes), T < 0 = toward the back (heels).
import { mood } from './mood.js';
import { S } from './surfer.js';
import { clamp, lerp, smooth } from '../config.js';
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, add = (a, b, k) => a.map((v, i) => v + b[i] * k);
const SPRINGS = { // how quick each part is, and how much it overshoots before it settles
  ext: [10, .5], fore: [7.5, .62], side: [8, .6], fold: [8.5, .6], nose: [7.5, .62], turn: [10.5, .58], hips: [6.6, .66], roll: [8, .55],
  fo: [9.5, .5], ff: [9.5, .5], fu: [8.8, .42], bo: [6.8, .5], bf: [6.8, .5], bu: [6.6, .42] }; // arms, front and back: out from the shoulder, forward of the chest, up
const REST = { ext: .5, fore: -.07, side: -.13, fold: .4, nose: .13, turn: .75, hips: .5, roll: 0, fo: .78, ff: .42, fu: -.4, bo: .8, bf: .34, bu: -.34 };
const ARMS = { //  front: out  fwd   up     back: out  fwd   up
  toes:  [.72, .5, .22,   .62, .55, -.78], // chest open to the wave: front hand points up the line, back hand trails over the water
  heels: [.74, .06, -.62, .42, .86, -.1],  // inside hand low, back arm comes round across the chest
  throw: [.62, .2, -.5,   .34, .92, .42],  // off the top: the back arm is thrown through the turn and the front one gives way
  air:   [.86, .2, .42,   .88, .1, .52],
  tube:  [.86, .42, -.3,  .7, .2, -.3] };
// Where the feet go on this board, along its length: back foot on the tail pad over the fins, front foot just behind the middle, a bit over shoulder
// width between them. A longer board is stood on a little further from its tail, a longboard further still. mid = halfway between the feet.
export const WIDE = .68;
export function footing(board = {}) { const l = board.l || 1, back = board.round ? -.62 : -.73 - .45 * (l - 1), front = back + WIDE; return { back, front, mid: (back + front) / 2 }; }
export class Stance {
  constructor() { this.p = { ...REST }; this.v = {}; for (const k in REST) this.v[k] = 0; this.on = 0; }
  // Where everything would like to be right now
  want(s, B, time, rip) {
    const n = (r, o) => (Math.sin(time * r + o) + Math.sin(time * r * 1.73 + o * 2.1) + Math.sin(time * r * .47 + o * .7)) / 3; // never quite still, never quite the same
    const air = s.mode === 'air', tube = s.covered ? 1 : 0, L = clamp(s.lean || 0, -1, 1), sp = Math.min(1, (s.speed || 0) / 10), up = Math.sin(s.heading || 0), climb = air ? 0 : Math.max(0, up), fall = air ? 0 : Math.max(0, -up);
    const mean = air ? clamp((s.spinV || 0) * -.18, -1, 1) : s.aim == null ? L : clamp(s.aim * 1.1, -1, 1); // what the surfer means to do next
    const T = L * B, M = mean * B, lead = M * .6 + T * .4, a = Math.abs(lead), press = Math.min(1, Math.abs(s.omega || 0) * (s.speed || 0) / 26), top = L < 0 ? smooth(.5, .8, s.f || 0) : 0, thrown = Math.max(top * Math.min(1, -L * 1.3), s.whip > 0 ? 1 : 0), load = s.load || 0, shaky = clamp((.75 - (s.balance ?? 1)) * 2, 0, 1);
    const w = { ...REST };
    // legs: sink into the bottom turn, stand up out of it as the board climbs, go light at the lip, soak up the drop
    w.ext = .68 - .07 * sp - press * lerp(.5, .2, top) + .34 * climb * (1 - .6 * press) - .1 * fall + .22 * thrown - .6 * load - rip * 1.6 + .05 * n(1.6, 0);
    if (s.pump > .16) w.ext -= .4; else if (s.pump > 0) w.ext += .45;
    if (s.stall) w.ext -= .16; if (tube) w.ext = .1 + .05 * n(2.3, 1) - .06 * (s.depth || 0); if (s.state === S.LAND) w.ext = .12; if (s.mode === 'floater') w.ext = .22 + .08 * n(3.1, 0);
    const prog = air ? s.t / Math.max(.2, s.t + (s.left || 0)) : 0, tuck = air ? smooth(.08, .4, prog) * (1 - smooth(.62, .95, prog)) : 0; if (air) { w.ext = lerp(.72, -.02, tuck) + .06 * n(2.2, 1); w.fold += .22 * tuck; w.nose += .12 * tuck; } // tuck over the top, reach for the landing
    // weight, from halfway between the feet: a little toward the back one, evening out to run, well over it to turn, stall and hit the lip
    w.fore = -.07 + .06 * sp * (1 - a) - .09 * press - .07 * thrown - (s.stall ? .13 : 0) + (s.pump > 0 && s.pump < .16 ? .07 : 0) + .1 * climb - .03 * fall + .018 * n(1.1, 2);
    w.side = -.13 + (T > 0 ? .06 * T : .09 * T) + .014 * n(1.3, 4); // hips press forward over the toes, or sit back over the heels
    w.fold = .26 + .42 * (1 - clamp(w.ext, 0, 1)) + (T > 0 ? -.12 * T : -.14 * T); w.nose = .13 + .1 * sp * (1 - a) - .1 * fall + .4 * climb - (s.stall ? .14 : 0) + (tube ? .12 : 0);
    // where the surfer has put their weight: hips slide over that foot, the back tips with them and the free leg straightens
    const W = !air && !tube && s.weight || null; if (W) { const g = W.fore, bad = Math.min(1, W.press); w.fore += .13 * g; w.nose += .12 * g - .3 * bad; w.fold += .06 * Math.abs(g); w.ext -= .1 * Math.max(0, -g) + .12 * bad; w.fu += .25 * bad; w.bu += .4 * bad; }
    // chest leads the hips into the turn
    w.turn = .75 - (lead > 0 ? .72 : .86) * lead - .3 * thrown * Math.sign(T || 1) + .05 * n(.9, 1); w.hips = .5 - .26 * T; if (tube) { w.turn = .72; w.hips = .55; }
    w.roll = .16 * climb - .12 * fall - .05 + .04 * n(1.2, 3);
    // arms
    const set = (A, k) => { w.fo = lerp(w.fo, A[0], k); w.ff = lerp(w.ff, A[1], k); w.fu = lerp(w.fu, A[2], k); }, back = (A, k) => { w.bo = lerp(w.bo, A[3], k); w.bf = lerp(w.bf, A[4], k); w.bu = lerp(w.bu, A[5], k); };
    const side = v => v > 0 ? ARMS.toes : ARMS.heels; set(side(lead), Math.min(1, a * 1.1)); back(side(T), Math.min(1, Math.abs(T) * 1.1)); set(ARMS.throw, thrown * .6); back(ARMS.throw, thrown * .85);
    w.fu += .34 * fall - .24 * climb; w.bu += .34 * climb - .04 * fall; // arms balance against the horizon, not the board
    if (load) { w.bu -= .3 * load; w.bf -= .3 * load; w.fu += .12 * load; } // wind up
    if (air) { set(ARMS.air, .9); back(ARMS.air, .9); const q = s.t * 4.2; w.fu += .34 * Math.sin(q) - .55 * tuck; w.ff += .4 * Math.cos(q) + .25 * tuck; w.bu += .34 * Math.sin(q + 2.4) - .2 * tuck; w.bf += .4 * Math.cos(q + 2.4); // arms circle to keep the board under them
      const m = mood(s), P = this.panic = (this.panic || 0) + ((m.k === 'bad' ? 1 : 0) - (this.panic || 0)) * .12, G = this.glad = (this.glad || 0) + ((m.k !== 'bad' && m.near ? 1 : 0) - (this.glad || 0)) * .1, z = time * 21; w.fu += P * (.35 + 1.1 * Math.sin(z)) + G * .75; w.bu += P * (.35 - 1.1 * Math.sin(z + .4)) + G * .8; w.ff += P * .8 * Math.cos(z * .8); w.bf -= P * .8 * Math.cos(z * .8); w.fo += .12 * G; w.bo += .12 * G; } else this.panic = this.glad = 0; // windmilling when it has gone wrong, both arms up and out when it is on
    if (tube) { set(ARMS.tube, .9); back(ARMS.tube, .9); }
    if (shaky) { const q = time * 9; w.fu += shaky * (.3 + .45 * Math.sin(q)); w.bu += shaky * (.3 - .45 * Math.sin(q + .5)); w.fold += .1 * shaky * Math.sin(q * .6); } // fighting for it
    w.fu += .07 * n(1.9, 2); w.ff += .06 * n(1.4, 5); w.bu += .08 * n(1.7, 6); w.bf += .07 * n(1.2, 3);
    // arms have weight: they trail the shoulders round, lift as the body drops and hang as it rises
    const yaw = this.v.turn, rise = this.v.ext; w.ff -= yaw * .02; w.bf += yaw * .035; w.fu -= clamp(rise * .1, -.4, .4); w.bu -= clamp(rise * .12, -.45, .45);
    // eyes: straight to where the board is about to go
    const far = clamp(air ? 0 : s.aim == null ? L * .5 : s.aim, -1.25, 1.25) * .85 + (s.omega || 0) * .06, rest = .1 * n(.6, 0); this.look = air ? [.85, lerp(.1, -.55, smooth(.3, .7, prog)), .3] : [Math.cos(far), .04 + .22 * climb + .16 * Math.max(0, mean) * (1 - climb) - .22 * fall - (s.state === S.LAND ? .15 : 0), Math.sin(far) * B + rest]; if (tube) this.look = [1, .06, .06 + rest];
    return w;
  }
  step(s, B, dt, time, rip = 0) {
    if (!this.on) { this.p.ext = s.state === S.POPUP || s.state === S.LAND ? .05 : .45; } this.on += dt; const w = this.want(s, B, time, rip);
    for (let left = Math.min(dt, .1); left > 1e-6; left -= 1 / 120) { const h = Math.min(left, 1 / 120); for (const k in SPRINGS) { const [q, z] = SPRINGS[k]; this.v[k] += ((w[k] - this.p[k]) * q * q - 2 * z * q * this.v[k]) * h; this.p[k] += this.v[k] * h; } }
    if (this.p.ext < -.08) { this.p.ext = -.08; this.v.ext = Math.max(0, this.v.ext); } if (this.p.ext > 1.05) { this.p.ext = 1.05; this.v.ext = Math.min(0, this.v.ext); }
  }
  kick(v) { this.v.ext -= v; }
  // Bones: hips over the feet, back, head, then each arm from its own shoulder
  build(s, B, FF, FB) { // going up the face they lean into the hill, going down they stay back over the tail: upright in the world, not square to the board
    const p = this.p, hip = [(FF[0] + FB[0]) / 2 + p.fore, lerp(.43, .7, p.ext), p.side], spine = unit([p.nose, 1, p.fold]), chest = add(hip, spine, .465), head = add(chest, unit([p.nose * .8 + .2, 1, p.fold * .35]), .31);
    const c = Math.cos(p.turn), q = Math.sin(p.turn), across = unit([c, p.roll, -q]), out = [q, 0, c], soft = (a, b, u) => .4 + .1 * smooth(1, 5, Math.hypot(a, b)) + .05 * smooth(0, .5, u), /* elbows stay bent and open as the arm swings */ arm = (sd, o, f, u, r) => add(add(add(chest, across, .17 * sd), spine, .045), unit([0, 1, 2].map(i => across[i] * o * sd + out[i] * f + (i === 1 ? u : 0))), r);
    let F = arm(1, p.fo, p.ff, p.fu, soft(this.v.fu, this.v.ff, p.fu)), K = arm(-1, p.bo, p.bf, p.bu, soft(this.v.bu, this.v.bf, p.bu));
    if (s.covered && s.hand > .01) { const wall = [-.3, .72, .62 * B], sh = add(chest, across, B > 0 ? .17 : -.17), d = wall.map((v, i) => v - sh[i]), l = Math.hypot(...d), at = add(sh, d, Math.min(1, .54 / l)); if (B > 0) F = F.map((v, i) => lerp(v, at[i], s.hand)); else K = K.map((v, i) => lerp(v, at[i], s.hand)); } // fingers in the wall, with the arm that is nearest it
    return [hip, chest, head, F, K, [...FF], [...FB]];
  }
}
