// Session rules: spawns waves around the surfer and steps everything at a fixed rate. DOM-free.
import { Wave } from './wave/wave.js'; import { Surfer, S, SIT } from './surfer/surfer.js';
export const STEP = 1 / 120;
export class Game {
  constructor(cfg, rand) { this.cfg = cfg; this.time = 0; this.wave = new Wave(cfg, rand); this.surfer = new Surfer(cfg, this.wave); this.gap = 0; this.acc = 0; this.cuts = 0; this.newWave(48); }
  newWave(lead = 66) { const s = this.surfer, idle = s.mode === 'water' || s.mode === 'recover'; if (!idle) return this.restart(); const w = this.wave, d0 = w.dir, z0 = w.z; w.spawn(s.x, s.wz + 1, lead); s.z = s.wz - w.z;
    // The frame has moved: x runs the way the new wave peels, z is measured from its crest. Whoever draws the scene carries everything across, so nothing on screen jumps.
    const flip = w.dir !== d0; if (flip) { s.heading = Math.PI - s.heading; if (s.board) { s.board.x = 2 * s.x - s.board.x; s.board.vx *= -1; } } if (s.board) s.board.z += z0 - w.z; this.shift = { flip, x: s.x, dz: z0 - w.z }; s.passed = this.missed = false; this.gap = 0; }
  restart() { const s = this.surfer; this.cuts++; s.board = null; s.momentum = 0; s.speed = 0; s.heading = SIT; s.tube = 0; s.tubeTime = 0; s.covered = false; s.lean = 0; s.spin = s.flip = 0; s.grab = null; s.combo.reset(); s.set(S.FLOAT); this.newWave(48); s.heading = SIT; }
  step(inp) { this.time += STEP; this.wave.update(STEP); this.surfer.update(STEP, inp); const s = this.surfer; if (s.events.some(e => e.type === 'miss')) this.missed = true;
    if (s.mode === 'water' && s.z < -24 || this.wave.dead && s.mode === 'water') { this.gap += STEP; if (this.gap > this.cfg.wave.period * (this.missed ? .15 : .4)) this.newWave(this.missed ? 50 : 66); } }
}
