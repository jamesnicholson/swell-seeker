// Where the surfer's weight is on the board. The thumb is read from the board's point of view: push toward the nose and it goes over the front
// foot, pull back and it goes over the tail, push across and it goes onto that rail. The surfer knows roughly where it belongs and does part of
// the work (ride.assist); doing the rest yourself is what makes the board run. ride.weight = 0 switches all of it off.
import { clamp, lerp, smooth, damp } from '../config.js';
export class Weight {
  constructor() { this.reset(); }
  reset() { this.fore = 0; /* -1 over the tail, 1 over the front foot */ this.ideal = 0; /* where the wave wants it */ this.set = .75; /* how well the two agree, 0..1 */ this.press = 0; /* nose being driven under */ this.dig = 0; /* 1 = it goes */ this.slip = 0; /* fins letting go */ this.push = 1; /* how hard the thumb leans */ this.held = null; this.rail = 0; this.digging = false; this.on = false; this.sweet = false; }
  get under() { return this.dig >= 1 && this.warnT > .55 && this.press > .5; } // the nose has gone, and there was time to do something about it
  rest(dt) { this.digging = this.on = this.sweet = false; this.dig = this.warnT = 0; for (const k of ['fore', 'ideal', 'press', 'slip']) this[k] = damp(this[k], 0, 9, dt); } // not standing on the wave: nothing to lean on
  hold(x, y) { this.held = Math.hypot(x, y) > .15 ? [x, y] : null; } // the thumb that was paddling is not asking for anything until it moves
  step(dt, s, inp, drop = false) {
    const R = s.cfg.ride, k = R.weight; if (!k) { this.reset(); return; }
    let { x, y } = inp; if (this.held) { if (Math.hypot(x - this.held[0], y - this.held[1]) > .4 || Math.hypot(x, y) < .15) this.held = null; else x = y = 0; }
    const mag = Math.min(1, Math.hypot(x, y)), hands = mag > .22, v = s.speed, sinS = Math.sin(s.slope), up = Math.sin(s.heading), along = Math.cos(s.heading), down = Math.max(0, -up), need = Math.abs(s.omega) * v, turn = Math.min(1, need / 32); this.on = hands;
    // Dropping down a steep face it belongs over the tail; running along, over the front foot; in a hard turn, back over the fins
    let to = .4 * Math.max(0, along) * (1 - down) * (1 - turn) * smooth(2.5, 7, v) - .95 * sinS * down * (drop ? 1 : .7) - .4 * turn - .12 * Math.max(0, up); if (s.covered) to = lerp(to, .15, .7); if (s.stall) to = -.9; this.ideal = damp(this.ideal, clamp(to, -1, 1), 12, dt);
    const ask = drop ? .15 * x - y : mag * Math.cos(Math.atan2(y, x) - s.heading), /* dropping, only down the face is nose first: angling along it is good surfing */ help = drop ? R.assist * (1 - .6 * mag * mag) : .45 + .55 * R.assist, want = s.stall ? -.9 : hands ? lerp(ask * (drop ? .9 : .6), this.ideal, clamp(help, 0, 1)) : lerp(0, this.ideal, .55 + .45 * R.assist); // the drop is yours to get right; after that they mostly look after themselves
    this.fore = damp(this.fore, want, 9, dt); const off = this.fore - this.ideal; this.set = damp(this.set, hands || s.stall ? 1 - smooth(.12, .85, Math.abs(off)) : .75, 5, dt); // hands off is fine, never better than fine
    this.push = damp(this.push, hands ? smooth(.2, .9, mag) : 1, 14, dt);
    // too far forward with the nose pointing downhill: it goes under
    this.press = damp(this.press, Math.max(0, off - (drop ? .42 : .2)) * sinS * smooth(.3, .8, down) * Math.min(1.5, v / 7) * (drop ? 3.6 : 3 * smooth(.36, .2, s.f)), 12, dt); this.dig = Math.max(0, this.dig + (this.press > .12 ? this.press * (drop ? 1.7 : .8) : -1.4) * dt);
    if (this.dig > .2 && !this.digging) { this.digging = true; s.emit('nose'); } else if (this.dig < .05) this.digging = false; this.warnT = this.digging ? (this.warnT || 0) + dt : 0;
    // asking for more turn than the rail can hold: weight in the right place holds more
    const grip = 27 * (.8 + .4 * this.set) * (s.feel.turn || 1); this.slip = damp(this.slip, smooth(grip, grip * 1.6, need), 9, dt);
    const side = Math.abs(s.lean) > .35 ? Math.sign(s.lean) : 0; if (side && side !== this.rail) { if (this.rail) s.emit('rail'); this.rail = side; }
    if (hands && this.set > .93 && !this.sweet) { this.sweet = true; s.emit('sweet'); } else if (this.set < .7) this.sweet = false;
  }
}
