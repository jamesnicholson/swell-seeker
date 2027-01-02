// The surfer does the talking: one bubble at a time, never two. Something urgent cuts in, everything else waits its turn, and whatever is said stays up long enough to read.
// Tips are taught a few times and then dropped for good. Only words and timing live here; hud.js draws the bubble.
import { S } from '../surfer/surfer.js'; import { mood } from '../surfer/mood.js';
export const TIP = 1, CHEER = 2, CUE = 3, DANGER = 4; // who may interrupt whom
const LESSONS = [[/HELD THE GRAB/, 'Held that grab too long!'], [/OVER-ROTATED/, 'Stop spinning a bit sooner!'], [/SIDEWAYS/, 'Landed sideways! Straighten up.'], [/UPSIDE DOWN/, 'Landed on my head!'], [/TAIL FIRST/, 'Nose down before you land!'], [/NOSE FIRST/, 'Nose up before you land!'], [/LATE GRAB/, 'Grabbed it too late!'], [/GREEDY/, 'Too many big hits in a row!'], [/TOO HIGH/, 'Too high in the barrel!'], [/TOO LOW|ON THE HEAD/, 'Too low, the lip got me!'], [/CLOSED OUT/, 'Go up and over when it closes!'], [/CAUGHT INSIDE/, 'Got caught by the breaking wave!'], [/PITCHED/, 'Took off too late!'], [/TOO DEEP|SWALLOWED/, 'Too deep! Pump out sooner.'], [/DRAGGED/, 'Tap faster in the foam!'], [/NOSE/, 'Pull up as you drop in!'], [/BALANCE/, 'Lost my balance!'], [/SPEED/, 'Pump to keep your speed!'], [/FLOPPED/, 'Ran out of wave!'], [/FALLS/, 'Over the falls!'], [/WHITEWATER/, 'The white water got me!']];
export const lesson = cause => (LESSONS.find(([re]) => re.test(cause)) || [0, 'Whoa, what a slam!'])[1];
export const readFor = t => Math.max(1.6, .8 + t.length * .07); // seconds to take it in without hurrying
const where = s => s.covered ? 'tube' : s.mode;
const calm = s => s.riding && !s.covered && !s.tubeTime /* in and out of the curtain is still the barrel */ && !s.soup.on && !s.leaving && !s.weight.digging && s.balance > .6 && s.load < .1;
// id, what to say (touch, keys), when it helps, how many times. The first that fits is taught
const TIPS = [
  ['buoy', 'Paddle over to the buoy', 0, (s, w, g) => s.mode === 'water' && !s.passed && s.z > 24 && g.off, 2],
  ['paddle', 'Tap or swipe to paddle', 'Arrows to paddle, space to dig in', (s, w, g) => s.mode === 'water' && !s.passed && s.z > 20 && !g.off, 2],
  ['pass', 'Swipe down to let a wave go', 'Shift to let a wave go', s => s.mode === 'water' && !s.passed && !s.letGo && s.z > 24 && s.stats.waves > 2, 1],
  ['drop', 'Pull up to lift the nose', 0, s => s.riding && s.first > .5 && s.heading < -.2, 2],
  ['steer', 'Drag to steer', 'Arrows to steer', s => calm(s) && s.rideTime > 1.6 && Math.hypot(...s.stick) < .2, 2],
  ['nose2', 'Hold still to walk to the nose!', 'Hold shift and walk to the front!', (s, w) => calm(s) && w.kind.nose && s.rideTime > 5, 2],
  ['pump', 'Tap to pump for speed', 'Space to pump for speed', s => calm(s) && s.rideTime > 5 && s.speed < 8.5 && !(s.driveT > 0), 2],
  ['tube2', 'Hold still, let it cover you', 'Hold shift and let it cover you', (s, w, g) => s.riding && !s.covered && g.next === 'barrel', 2],
  ['side', 'Left or right? Pick a side!', 0, (s, w) => s.mode === 'water' && !s.passed && s.z > 20 && !!w.kind.split, 2],
  ['door', 'Backdoor: drop in, then drag back at the peak', 'Backdoor: drop in, then steer back at the peak', (s, w) => s.mode === 'water' && !s.passed && s.z > 24 && !!w.kind.split && s.stats.waves > 1, 2],
  ['two', 'Two waves in one! Watch the step', 0, (s, w) => s.mode === 'water' && !s.passed && s.z > 20 && !!w.kind.chase, 2],
  ['jack', 'It jumps up here, get ready!', 0, (s, w, g) => calm(s) && g.next === 'double', 2],
  ['surge', 'Pump as it lifts you!', 0, (s, w) => calm(s) && w.rise > .3 && s.rideTime > 3, 2],
  ['inside', 'Stay in the middle...', 0, s => s.covered && s.tubeTime > .5 && s.edge.k < .1, 2],
  ['out', 'Tap to pump for daylight!', 'Space to pump for daylight!', s => s.covered && s.tubeTime > 1.8 && s.edge.k < .1 && !(s.driveT > 0), 3],
  ['ollie', 'Pull up, let go at the lip!', 0, s => calm(s) && s.rideTime > 3 && s.speed > 6 && s.f < .6, 3],
  ['ramp', 'Ramp coming, hit the lip!', 0, (s, w, g) => calm(s) && g.next === 'ramp', 2],
  ['fat', 'Slow water, turn back to the foam', 0, (s, w, g) => calm(s) && g.here === 'fat' && s.age < -.8, 2],
  ['foam', 'Broken bit, go up and over it', 0, (s, w, g) => calm(s) && g.next === 'foam', 2],
  ['lip2', 'Tap, then hold. Let go at the lip', 'Hold space, let go at the lip', s => calm(s) && s.rideTime > 9, 2],
  ['air', 'In the air: swipe to spin, tap to grab', 'In the air: arrows to spin, shift to grab', s => s.mode === 'water' && !s.passed && s.z > 20 && s.stats.airs > 0, 2], // up there is no time to read: told between waves
  ['turns', 'Tap, then hold: let go mid-wave to lay back', 'Hold space, let go mid-wave to lay back', (s, w) => s.mode === 'water' && !s.passed && s.z > 24 && s.stats.waves > 2 && !w.kind.nose, 2],
  ['fins', 'Pull back as you let go, and the fins slide', 'Steer back as you let go, and the fins slide', (s, w) => s.mode === 'water' && !s.passed && s.z > 24 && s.stats.waves > 3 && !w.kind.nose, 2],
  ['coffin', 'Tap, then keep holding to lie down', 'Keep holding space to lie down', (s, w) => s.mode === 'water' && !s.passed && s.z > 24 && !!w.kind.nose && s.stats.waves > 1, 2],
  ['alley', 'In the air: swipe back for an alley-oop', 'In the air: steer back for an alley-oop', s => s.mode === 'water' && !s.passed && s.z > 24 && s.stats.airs > 2, 2],
  ['rodeo', 'In the air: swipe corner to corner to flip', 'In the air: steer up and across to flip', s => s.mode === 'water' && !s.passed && s.z > 24 && s.stats.airs > 5, 2],
  ['bail', 'In the air: tap twice to bail out', 'In the air: space to bail out', s => s.mode === 'water' && !s.passed && s.z > 20 && s.stats.airs > 3 && !!s.cfg.ride.risk, 1],
];
const SURE = { uhoh: .15, wobble: .15, losing: .15, over: .1 }; // seconds it has to stay true before it is worth saying
export class Voice {
  constructor(taught = {}) { this.taught = taught; this.seen = {}; this.warn = 0; this.now = null; this.next = null; this.rest = 1; this.on = true; }
  clear() { this.now = this.next = this.soon = null; }
  cheerSoon(text, o) { this.soon = { text, o, wait: .2 }; } // a cheer waits a beat, and is swallowed if something urgent comes up first
  say(text, p = CHEER, o = {}) { const m = { text, p, age: 0, hold: o.hold ?? readFor(text), col: o.col || '', id: o.id || text, live: false, fill: null, wait: 0 }; if (!this.now || p > this.now.p || this.now.live && p >= this.now.p) this.now = m; else if (!this.next || p >= this.next.p) this.next = m; }
  cheer(s) { return ['Wooo!', 'Yeah!', 'Wooo!', 'Yew!'][(s.stats?.airs || 0) % 4]; }
  // What has to be said right now, for as long as it is true
  live(s, w, g, touch) {
    const L = (id, text, p, fill = null, col = '') => ({ id, text, p, fill, col });
    if (s.soup.on) return L('foam', 'Tap fast!', DANGER, Math.max(0, Math.min(1, s.soup.grip)), s.soup.grip < .3 ? 'bad' : '');
    if (s.state === S.CATCH) { const d = s.popOff, hot = Math.abs(d) <= s.perfect || d > 0; return L(hot ? 'now' : 'wait', hot ? touch ? 'Tap now!' : 'Now!' : 'Wait...', DANGER, hot ? 1 : Math.max(0, Math.min(.94, 1 + d / 1.1)), hot ? 'good' : ''); } // it fills to the brim: stand up as it gets there
    if (s.mode === 'water' && !s.passed && !s.letGo && s.z > 0 && g.near) return L('dig', 'Paddle!', CUE, Math.min(1, s.momentum / Math.max(.01, s.need)), s.need > s.momentum ? 'bad' : 'good'); // full and golden: that is enough, keep at it
    if (s.weight.digging && (s.riding || s.mode === 'catch')) return L('dig-nose', 'Lean back!', DANGER, null, 'bad');
    if (s.covered && s.cfg.ride.tube && s.edge.k > .22) return s.warned ? L('over', 'Up and over!', DANGER, null, 'good') : L(s.edge.which, { high: 'Too high!', low: 'Too low!', deep: 'Too deep, pump!' }[s.edge.which], DANGER, null, 'bad');
    if (s.riding && s.warned && !s.leaving && (this.warn < 2.6 || w.end - s.x < 12 && this.warn % 4 < 2)) return L('over', g.finish ? 'Hit the lip and fly!' : 'Up and over!', CUE, null, 'good');
    if (s.riding && s.nose > .7 && s.balance < .45) return L('back', 'Steer to step back!', CUE, null, 'bad');
    const m = mood(s); if (m && m.k === 'bad') return L('uhoh', 'Uh oh!', DANGER, null, 'bad'); // the cheer waits until it is landed
    if (s.riding && !s.leaving && s.fade > .3) return L('losing', 'Losing it, turn back!', CUE, Math.max(0, 1 - s.fade), 'bad');
    if (s.riding && !s.leaving && s.balance < .4) return L('wobble', 'Whoa!', CUE, null, 'bad');
    return null;
  }
  tip(s, w, g, touch) { if (s.mode === 'water' ? !(g.eta > 4.8) : s.riding && (s.warned || w.end - s.x < 60 || s.fade > .05)) return; // no time to read it now
    for (const [id, t, k, when, n] of TIPS) if ((this.taught[id] || 0) < n && this.seen[id] !== s.stats.waves && when(s, w, g)) { this.seen[id] = s.stats.waves; // never twice on one wave
      this.taught[id] = (this.taught[id] || 0) + 1; this.fresh = true; this.say(!touch && k || t, TIP, { id }); if (this.now) this.now.mode = where(s); return; } }
  update(dt, s, w, g, touch) {
    this.warn = s.riding && s.warned ? (this.warn || 0) + dt : 0; let want = this.live(s, w, g, touch); const n = this.now; if (want?.id !== this.due) { this.due = want?.id; this.dueT = 0; } else this.dueT += dt; if (want && this.dueT < (SURE[want.id] || 0) && !(n && n.live && n.id === want.id)) want = null;
    if (this.soon) { if (want && want.p >= CUE) this.soon = null; else if ((this.soon.wait -= dt) <= 0) { const q = this.soon; this.soon = null; this.say(q.text, CHEER, q.o); } }
    /* up and over: said when it is called, and again when it is nearly on you */ if (n) n.age += dt; if (this.next && (this.next.wait += dt) > 4) this.next = null; const was = n; // too late to matter
    if (want) { if (n && n.live && n.id === want.id) Object.assign(n, want, { gone: 0 }); else if (!n || want.p > n.p || (n.live ? n.age > .6 || n.gone && want.p === n.p : n.age > n.hold)) this.now = { ...want, live: true, age: 0, gone: 0, hold: .5 }; }
    else if (n && n.live) { n.gone = (n.gone || 0) + dt; if (n.age > .6 && n.gone > .25) this.now = null; }
    if (this.now && !this.now.live && (this.now.age > this.now.hold || this.now.p === TIP && this.now.age > 1.2 && this.now.mode !== where(s))) this.now = null; // read, or no longer the moment for it
    if (was && was.p === TIP && !was.live && this.now !== was && was.age < 1.4) { this.taught[was.id] = Math.max(0, (this.taught[was.id] || 0) - 1); this.fresh = true; } // cut off before it could be read: that does not count
    if (!this.now) { this.rest += dt; if (this.next) { const q = this.next; this.next = null; this.now = q; this.rest = 0; } else if (this.on && this.rest > 1.4 && s.mode !== 'tumble') this.tip(s, w, g, touch); } else this.rest = 0;
    return this.now;
  }
  event(e, s) { const pts = v => '+' + Math.round(v || 0).toLocaleString('en-US');
    if (e.type === 'wipe') { this.clear(); this.after = /SIDEWAYS/.test(e.cause) && Math.abs(s?.air0?.off || 0) > .3 ? 'Let go right at the lip!' : lesson(e.cause); } // let the slam speak, explain once they are up
    if (e.type === 'surface' && this.after) { this.say(this.after, CHEER); this.after = ''; }
    if (e.type === 'ride') this.last = e.pts; if (e.type === 'exit') { this.clear(); this.say((e.clean ? 'Nice one! ' : e.how === 'pop' ? 'Popped off! ' : 'That\'s the end of it. ') + pts(this.last), CHEER, { col: e.clean ? 'good' : '' }); }
    if (e.type === 'pop' && this.now?.live) this.now = null; if (e.type === 'pop') this.say({ perfect: 'Perfect!', good: 'Good drop!', early: 'A bit early!', late: 'A bit late!', slow: 'Bit slow!' }[e.q], CHEER, { hold: 1.3, col: e.q === 'perfect' ? 'good' : '' });
    if (e.type === 'miss') this.say(/SHOULDER/.test(e.why) ? 'Too far out, sit by the buoy' : 'Needed to paddle harder!', CHEER); if (e.type === 'letGo') { this.clear(); this.say('Not this one...', CHEER); }
    if (e.type === 'barrelOut') this.say(e.door ? 'Backdoored it!' : e.far ? 'Back from the deep!' : e.t > 1 ? e.t.toFixed(1) + ' seconds in there!' : 'In and out!', CHEER, { col: 'good' }); if (e.type === 'soupOut') this.cheerSoon('Phew, free!', { hold: 1.3, col: 'good' }); if (e.type === 'land' && s.riding && !e.hop) e.q < .4 ? this.cheerSoon('Just hung on!', { hold: 1.4 }) : this.cheerSoon(this.cheer(s), { hold: 1.2, col: 'good', id: 'woo' });
  }
}
