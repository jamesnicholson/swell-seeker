// Names, points and combo chaining. Add a manoeuvre by adding a row.
export const TRICKS = {
  bottom: ['BOTTOM TURN', 60], top: ['TOP TURN', 120], snap: ['SNAP', 220], carve: ['CARVE', 90], cutback: ['CUTBACK', 240],
  roundhouse: ['ROUNDHOUSE CUTBACK', 420], reentry: ['RE-ENTRY', 300], floater: ['FLOATER', 260], step: ['STEP DROP', 220], air: ['STRAIGHT AIR', 350],
  drop: ['TAKE-OFF', 100], barrel: ['BARREL', 500], backdoor: ['BACKDOOR BARREL', 1300], kickout: ['CLEAN KICK-OUT', 150], nose: ['HANG TEN', 170], five: ['HANG FIVE', 150], coffin: ['COFFIN RIDE', 260], dropknee: ['DROP-KNEE TURN', 260], tailslide: ['TAILSLIDE', 360], layback: ['LAYBACK', 300], spin: ['SURFACE 360', 400], pigdog: ['PIG-DOG BARREL', 620], over: ['OVER THE FOAM', 320], broke: ['BROKE FREE', 260], made: ['SECTION MADE', 200], power: ['POWER HIT', 240], spat: ['SPAT OUT', 600], escape: ['BACK FROM THE DEEP', 800],
};
export const GRABS = { indy: ['INDY', 180], method: ['METHOD', 240], tail: ['TAIL GRAB', 200], superman: ['SUPERMAN', 350] };
export function nameAir({ spin, flip, grab, side }) {
  const deg = Math.round(Math.abs(spin) / Math.PI) * 180, flips = Math.round(Math.abs(flip) / (2 * Math.PI)); let pts = 350, n = [];
  const trick = (name, p) => { n.push(name); pts += p; grab = null; };
  if (flips === 1 && deg >= 180) { if (grab === 'superman') trick('SUSHI ROLL', 1500); else { const g = grab; trick('RODEO FLIP', 950 + (deg - 180) * 1.6); grab = g; } if (grab) { n.push(GRABS[grab][0]); pts += GRABS[grab][1]; } return [n.join(' '), Math.round(pts)]; } // off axis: over and round at once
  if (!flips && deg === 360 && spin > 0) { if (grab === 'indy' || grab === 'method') trick('KERRUPT FLIP', 1150); else { const g = grab; trick('ALLEY-OOP', 700); grab = g; } if (grab) { n.push(GRABS[grab][0]); pts += GRABS[grab][1]; } return [n.join(' '), Math.round(pts)]; } // round toward the breaking lip, against the way they were going
  if (flips) { n.push((flips > 1 ? 'DOUBLE ' : '') + (flip > 0 ? 'BACKFLIP' : 'FRONT FLIP')); pts += 600 * flips; }
  if (spin < 0 && (deg === 180 || deg === 360 && !flips)) { n.push(deg === 360 ? 'FULL AIR REVERSE' : 'AIR REVERSE'); pts += deg === 360 ? 580 : 220; } else if (deg) { n.push(deg + ''); pts += deg * 1.6; }
  if (grab) { n.push(GRABS[grab][0]); pts += GRABS[grab][1]; }
  if (!n.length) n.push(side + ' AIR'); else if (!flips) n.unshift(side);
  return [n.join(' '), Math.round(pts)];
}
export class Combo {
  constructor() { this.scale = 1; this.reset(); this.total = 0; this.best = 0; } // scale: bigger waves in a set are worth more
  reset() { this.pts = 0; this.mult = 0; this.timer = 0; this.last = []; }
  add(name, pts, quality = 1) { const rep = this.last.filter(n => n === name).length; pts = Math.round(pts * quality * Math.pow(.6, rep)); // repeats are worth less
    this.last.push(name); if (this.last.length > 6) this.last.shift(); this.pts += pts; this.mult++; this.timer = 3.2; return pts; }
  update(dt) { if (this.mult && (this.timer -= dt) <= 0) return this.bank(); return 0; }
  get x() { return Math.min(5, 1 + Math.max(0, this.mult - 1) * .25); } // the multiplier tops out at five
  trickle(v) { this.total += v * this.scale; }
  bank(f = 1) { const s = Math.round(this.pts * this.x * f * this.scale); this.total += s; this.best = Math.max(this.best, s); this.reset(); return s; }
}
