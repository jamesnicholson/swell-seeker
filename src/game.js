// Session rules: spawns waves around the surfer and steps everything at a fixed rate. DOM-free.
import { Wave } from './wave/wave.js'; import { Session } from './session.js'; import { Surfer, S, SIT } from './surfer/surfer.js';
export const STEP = 1 / 120;
const SETS = [[1, .84, 1.18], [.84, 1, 1.18], [1, 1.18, .84], [.84, 1.18, 1]], LINE = 95; // waves come in threes, and one of them is the one to wait for. LINE: metres between swells
export class Game {
  constructor(cfg, rand) { this.cfg = cfg; this.time = 0; this.wave = new Wave(cfg, rand); this.surfer = new Surfer(cfg, this.wave); this.gap = 0; this.acc = 0; this.cuts = 0; this.queue = []; this.session = null; this.newWave(48); }
  // Letting a wave go, or watching the last one roll away, does not have to happen in real time
  get hurry() { const s = this.surfer; if (s.mode !== 'water') return 1; const w = this.wave; if (s.passed && !s.drop || s.letGo) return 2.4; return s.state === S.FLOAT && s.t > .8 && s.z > 30 && w.t > 2 && Math.abs(w.peak + 6 - s.x) < 3.5 ? 1.8 : 1; }
  get lines() { const k = this.cfg.ride.sets, w = this.wave; if (w.kind.chase) { let near = 9; for (const q of w.segs) if (q.type === 'double') near = Math.min(near, Math.max(0, (q.x0 - this.surfer.x) / 12, (this.surfer.x - q.x1) / 12)); return [{ z: -(7 + 19 * Math.min(1, near)), k: 1, h: w.cfg.wave.height * (1.75 - .8 * Math.min(1, near)) }, ...(k && this.queue[1] ? [{ z: -LINE, k: this.queue[1] }] : [])]; } /* the one right behind closes in where the two meet */ return k ? this.queue.slice(1, 3).map((v, i) => ({ z: -LINE * (i + 1), k: v })) : []; } // the swells you can see behind this one
  heat() { this.session = new Session(); this.surfer.combo.total = 0; this.surfer.events.length = 0; this.restart(); }
  freeSurf() { this.session = null; this.restart(); }
  nextInSet() { const k = this.cfg.ride.sets, h = Math.abs(this.wave.seed); this.queue.shift(); if (this.queue.length < 3) this.queue.push(...SETS[this.wave.count < 2 ? 0 : Math.floor(h * 13) % SETS.length]); const v = 1 + (this.queue[0] - 1) * k; this.wave.rate(v); this.surfer.combo.scale = v > 1 ? 1 + (v - 1) * 2.2 : v; }
  newWave(lead = 66) { const s = this.surfer, idle = s.mode === 'water' || s.mode === 'recover'; if (!idle) return this.restart(); const w = this.wave, d0 = w.dir, z0 = w.z; w.spawn(s.x, s.wz + 1, lead); this.nextInSet(); s.goal.reset(); s.letGo = false; s.z = s.wz - w.z;
    // The frame has moved: x runs the way the new wave peels, z is measured from its crest. Whoever draws the scene carries everything across, so nothing on screen jumps.
    const flip = w.dir !== d0; if (flip) { s.heading = Math.PI - s.heading; if (s.board) { s.board.x = 2 * s.x - s.board.x; s.board.vx *= -1; } } if (s.board) s.board.z += z0 - w.z; this.shift = { flip, x: s.x, dz: z0 - w.z }; s.passed = this.missed = false; this.gap = 0; }
  // An A-frame breaks both ways. Whichever side of the peak they paddle to is the way it will peel for them: the frame turns round, nothing on screen moves
  side() { const s = this.surfer, w = this.wave; if (!w.kind.split || w.cfg.wave.direction || s.mode !== 'water' || s.passed || s.letGo || s.z < 4 || w.t < .3 || s.x > w.peak - .6) return; this.turnRound(); }
  turnRound() { const s = this.surfer, w = this.wave; w.dir *= -1; s.x = 2 * w.peak - s.x; s.heading = Math.PI - s.heading; if (s.board) { s.board.x = 2 * w.peak - s.board.x; s.board.vx *= -1; } this.shift = { flip: true, x: w.peak, dz: 0 }; }
  // Backdoor: take off, then pull back toward the peak. They turn and go the other way, under the peak as it throws, for the shoulder beyond it
  backdoor(inp) { const s = this.surfer, w = this.wave; if (!w.kind.split || s.door || !(s.state === S.POPUP || s.mode === 'ride' && s.rideTime < .6) || s.covered || s.soup.on || s.weight.held || s.x - w.peak > 12) { this.pull = 0; return; }
    this.pull = inp.x < -.5 ? (this.pull || 0) + STEP : 0; if (this.pull < .1) return; this.pull = 0; this.turnRound(); s.omega *= -1; s.lean *= -1; s.turnDir = 0; s.turnAcc = 0; s.door = { t: 0 }; s.emit('door'); }
  restart() { const s = this.surfer; this.cuts++; s.board = null; s.momentum = 0; s.speed = 0; s.heading = SIT; s.tube = 0; s.tubeTime = 0; s.covered = false; s.lean = 0; s.spin = s.flip = 0; s.grab = null; s.combo.reset(); s.flow.reset(); s.load = 0; s.drop = null; s.duck = 0; s.set(S.FLOAT); this.newWave(48); s.heading = SIT; }
  step(inp, rush = 1) { const h = this.session; if (h && h.done) inp = { x: 0, y: 0, a: 0, b: 0 }; this.time += STEP; this.wave.update(STEP); this.surfer.update(STEP, inp); const s = this.surfer; this.side(); this.backdoor(inp);
    if (h) { for (const e of s.events) if (e.type === 'ride' && !e.seen) { e.seen = true; h.ride(e.pts, { stars: e.stars, kind: this.cfg.now, clean: e.clean }); } if (h.step(STEP / rush, !['water', 'recover', 'tumble'].includes(s.mode))) s.emit('heatOver'); } if (s.events.some(e => e.type === 'miss')) this.missed = true;
    if (s.mode === 'water' && s.z < -24 || this.wave.dead && s.mode === 'water') { this.gap += STEP; if (this.gap > this.cfg.wave.period * (this.missed ? .15 : .4)) this.newWave(this.missed ? 50 : 66); } }
}
