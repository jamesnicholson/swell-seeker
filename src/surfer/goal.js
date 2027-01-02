// What this wave is asking for, measured over one ride. Three stars; no DOM, no drawing.
const BIG = new Set(['top', 'snap', 'reentry', 'cutback', 'roundhouse', 'power', 'tailslide', 'layback', 'spin', 'dropknee']); // turns worth counting
export class Goal {
  constructor(s) { this.s = s; this.reset(); }
  reset() { this.run = { top: 0, tube: 0, nose: 0, air: 0, foam: 0, made: 0, move: 0, pts: 0, turns: 0, jack: 0, len: 0 }; this.x0 = null; this.stars = 0; this.t0 = this.s.combo.total; this.def = this.s.wave.kind.goal; }
  move(key, pts) { if (BIG.has(key)) this.run.turns++; if (key !== 'drop' && key !== 'kickout' && key !== 'made') this.run.move = Math.max(this.run.move, pts); }
  get value() { return this.def ? this.run[this.def.key] : 0; }
  update() {
    const s = this.s, r = this.run, c = s.combo; if (!this.def) return; if (s.riding) { r.top = Math.max(r.top, s.speed * 3.6); this.x0 ??= s.x; r.len = Math.max(r.len, s.x - this.x0); }
    if (s.mode === 'ride' || s.mode === 'air' || s.mode === 'floater') r.pts = Math.round(c.total - this.t0 + c.pts * c.x * c.scale);
    while (this.stars < 3 && this.value >= this.def.steps[this.stars]) { this.stars++; s.emit('star', { n: this.stars }); }
  }
}
