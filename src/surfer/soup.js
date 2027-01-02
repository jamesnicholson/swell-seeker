// Caught in the soup: once the broken water has you, pointing down the line is not enough. It drags you back, bucks the board and pulls you under,
// and only tapping fast gets you out. grip goes 0 (it has you) to 1 (you burst clear). cfg.ride.foam scales how hard it pulls; 0 = off.
import { clamp, lerp } from '../config.js';
const START = .4, TAP = .14, PULL = .37, BREATH = .6; // where the fight starts, what a tap is worth, what the foam takes back per second, and the moment before it starts pulling
export class Soup {
  constructor(s) { this.s = s; this.reset(); }
  reset() { this.off(); this.n = 0; } // n: fights won on this wave. Each one leaves you a bit more tired
  off() { this.on = false; this.grip = 0; this.t = 0; this.wet = 0; this.surge = 0; this.beat = 9; }
  // true while it has you. Ends in a burst for the clean face, out over the back when there is no face left, or a wipeout
  step(dt, inp, c) {
    const s = this.s, k = s.cfg.ride.foam, segs = s.wave.segs.length; if (!k) { if (this.on || this.surge) this.off(); return false; }
    this.beat += dt; if (this.surge > 0) { this.surge = c.age < .6 ? 0 : Math.max(0, this.surge - dt); if (!this.surge) this.wet = dt; /* still in it: it gets hold of you again, it does not just finish you off */ return false; }
    const deep = c.hollow <= .45 && c.age > (segs ? 1.25 : .9);
    if (!this.on) { this.wet = deep ? this.wet + dt : 0; if (this.wet < .12) return false; this.on = true; this.t = 0; this.grip = START; s.load = s.whip = 0; s.loading = false; s.emit('soup'); const b = s.combo.bank(); if (b) s.emit('bank', { pts: b }); } // the run of tricks ends here
    else if (c.age < (segs ? 1.05 : .75)) { this.free(); return false; } // the curl came back to you by itself
    this.t += dt; if (inp.aP && this.beat > .05) { this.beat = 0; this.grip += TAP; s.pump = .3; s.emit('soupTap', { v: Math.min(1, this.grip) }); }
    if (this.t > BREATH) this.grip -= dt * this.pull(c);
    s.balance = Math.min(s.balance, .3 + .6 * clamp(this.grip, 0, 1)); // it shows in how they stand
    if (this.grip >= 1) { this.n++; if (this.n < 4) s.score('broke', clamp(1.5 - this.t * .2, .7, 1.4) * Math.pow(.5, this.n - 1)); /* an escape, not a way to make a living */ s.emit('soupOut'); const done = s.warned; this.free(); if (done) s.exit(true); else this.surge = 1.9; return false; }
    if (this.grip <= 0) { s.wipe('DRAGGED UNDER BY THE FOAM'); return false; }
    return true;
  }
  pull(c) { return PULL * (1 + .45 * Math.max(0, -this.s.wave.rise)) /* a surge sucks back as it sinks: tap hardest then */ * this.s.cfg.ride.foam * (1 + .14 * Math.min(3, this.n)) * lerp(1.15, .85, this.s.cfg.surfer.forgiving) * clamp(.6 + c.H / 10, .8, 1.06) * (1 + .05 * this.t); } // bigger waves hold on harder, and nobody can fight for ever
  free() { this.off(); this.s.balance = Math.max(this.s.balance, .75); }
}
