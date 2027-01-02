// How it is going, for everything that shows it: the water off the tail, the surfer's arms and what they shout, and the band.
// load: legs winding up for the lip. good: let go now, or this will land. bad: it will throw you. sweet: sat just right in the barrel. hang: still holding on with the water coming up
export function mood(s) {
  if (s.mode === 'air') { const left = s.left ?? 9, near = s.t >= .25 && left < .85, spin = Math.max(Math.abs(s.spinV || 0), Math.abs(s.flipV || 0)) > 3.5; const hang = near && left < .7 && !!s.cfg?.ride.risk && !!(s.crash || s.grab || spin);
    return { k: hang || near && s.crash ? 'bad' : 'good', v: 1, hang, near: near && left < .55 && !(s.apex - s.air0?.y < 1) }; }
  if (s.covered && s.cfg?.ride.tube && s.tubeTime > .15) { const k = s.edge?.k || 0; return { k: k > .22 || s.balance < .4 && k > .05 ? 'bad' : 'sweet', v: 1 - k, hang: false, near: false }; } // in the barrel: white in the sweet spot, coral out of it
  if (s.soup?.on && s.riding) return { k: s.soup.grip < .3 ? 'bad' : 'load', v: s.soup.grip, hang: false, near: false }; // fighting the foam: pale green as you win, coral as it wins
  if (s.riding && s.ripe && !(s.load > .1)) return { k: 'good', v: 1, hang: false, near: false }; // let go now and it pops
  if (s.riding && s.load > .1 && !s.soup.on) return { k: s.load > .4 && s.rash ? 'bad' : s.load > .4 && s.window ? 'good' : 'load', v: s.load, hang: false, near: false };
  return null;
}
