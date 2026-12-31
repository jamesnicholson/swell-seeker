// How it is going, for everything that shows it: the glowing spray, the surfer's arms and what they shout, and the band.
// load: legs winding up for the lip. good: let go now, or this will land. bad: it will throw you. hang: still holding on with the water coming up
export function mood(s) {
  if (s.mode === 'air') { const left = s.left ?? 9, near = s.t >= .25 && left < .85, spin = Math.max(Math.abs(s.spinV || 0), Math.abs(s.flipV || 0)) > 3.5; const hang = near && left < .7 && !!s.cfg?.ride.risk && !!(s.crash || s.grab || spin);
    return { k: hang || near && s.crash ? 'bad' : 'good', v: 1, hang, near: near && left < .55 }; }
  if (s.riding && s.load > .1 && !s.soup.on) return { k: s.load > .4 && s.rash ? 'bad' : s.load > .4 && s.window ? 'good' : 'load', v: s.load, hang: false, near: false };
  return null;
}
