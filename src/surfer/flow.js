// Flow: how well you are surfing right now, 0 to 1. It rises while you stay close to the breaking curl and link moves,
// and leaks away out on the flat shoulder. Just holding a good line fills half of it; the rest has to be earned with turns.
import { clamp, smooth } from '../config.js';
const MOVES = { bottom: .03, carve: .04, top: .06, snap: .09, cutback: .11, roundhouse: .16, reentry: .09, floater: .09, over: .1, power: .1, barrel: .14, spat: .22, nose: .1, five: .05, coffin: .1, dropknee: .1, tailslide: .13, layback: .12, spin: .13, pigdog: .17, backdoor: .25, air: .14, made: .04 };
export class Flow {
  constructor(s) { this.s = s; this.reset(); }
  reset() { this.v = 0; this.hot = false; this.near = 0; this.since = 9; this.best = 0; }
  get on() { return this.s.cfg.ride.flow; }
  pocket() { const s = this.s; return s.covered || s.nose > .7 ? 1 : smooth(-2.6, -1.1, s.age) * (1 - smooth(1, 1.7, s.age)); } // 1 right beside the curl
  move(key, name) { if (!this.on) return; const rep = this.s.combo.last.slice(0, -1).filter(n => n === name).length; this.since = 0; this.v = clamp(this.v + (MOVES[key] || 0) * this.on * Math.pow(.7, rep), 0, 1); }
  update(dt) {
    const s = this.s; if (!this.on) { this.v = this.near = 0; this.hot = false; return; } this.since += dt; const n = this.near = s.mode === 'ride' ? this.pocket() : s.mode === 'air' || s.mode === 'floater' ? .6 : 0;
    if (s.mode === 'ride') { if (n > .3 && (this.v < .5 || s.covered)) this.v += .085 * n * dt; else this.v -= (this.hot ? .1 : this.since > 2 ? .06 : 0) * dt; this.v -= .13 * (1 - n) * smooth(-2, -3.6, s.age) * dt; } this.v = clamp(this.v, 0, 1); // a full meter burns down while you enjoy it
    if (n > .3 && s.mode === 'ride') s.combo.trickle((25 + 75 * this.v) * n * dt); // surfing the good part of the wave always pays something
    if (!this.hot && this.v >= .97) { this.hot = true; s.emit('flow'); } else if (this.hot && this.v < .5) { this.hot = false; s.emit('flowOut'); }
    this.best = Math.max(this.best, this.v);
  }
}
