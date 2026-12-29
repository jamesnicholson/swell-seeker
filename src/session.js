// A heat: three minutes on the clock, as many waves as you like, best two count. A wave you are already riding when time runs out still counts.
export const HEAT = 180;
export class Session {
  constructor(secs = HEAT) { this.left = secs; this.rides = []; this.done = false; }
  ride(pts, info) { if (!this.done && pts > 0) this.rides.push({ pts: Math.round(pts), ...info }); }
  get best() { return [...this.rides].sort((a, b) => b.pts - a.pts).slice(0, 2); }
  get total() { return this.best.reduce((a, r) => a + r.pts, 0); }
  get needs() { const b = this.best; return b.length < 2 ? 0 : b[1].pts; } // what the next wave has to beat to count
  step(dt, busy) { if (this.done) return false; this.left = Math.max(0, this.left - dt); if (this.left > 0 || busy) return false; return this.done = true; }
}
