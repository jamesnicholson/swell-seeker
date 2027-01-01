// Touch, one thumb, no buttons: swipe or drag anywhere to steer, tap for the main action, press and hold still for the other one. Keyboard: arrows/WASD, J or space, K or shift.
//   riding: tap = pump, hold still = stall (hand in the barrel, walk to the nose), tap then hold = load a power turn    water: tap = paddle, swipe down = let this one go
//   air: tap or hold = grab, two taps = bail out over the back    a second finger is the main action, or the grab in the air
// Fingers use touch events, which the page can claim outright; pointer events can be cancelled by whatever page the game is embedded in.
const R = 26, FLICK = .28, HOLD = .32, GRAB = .16, AGAIN = 300, STILL = .22; // stick radius in game pixels; seconds that still count as a tap or a swipe; seconds of rest that make a hold, riding and in the air; ms between taps that belong together; how far a resting thumb may creep
const kind = m => m === 'floater' ? 'ride' : m;
// Screen offset from the centre of the stage -> offset on the stage, which may be turned a quarter clockwise.
export const unturn = (dx, dy, turned) => turned ? [dy, -dx] : [dx, dy];
// Where the thumb rests on a stage of this size: nothing is drawn there, but the camera keeps the surfer above it.
export function pads(w, h) { const up = h > w ? Math.min(70, h * .1) : 0; return up ? { a: { x: w - 36, y: h - 68 - up, r: 26 }, b: { x: w - 94, y: h - 40 - up, r: 23 } } : { a: { x: w - 34, y: h - 66, r: 22 }, b: { x: w - 84, y: h - 36, r: 22 } }; }
export class Input {
  constructor(el, r) {
    this.keys = {}; this.stick = null; this.btn = { a: new Set(), b: new Set() }; this.r = r; this.el = el; this.touch = matchMedia('(pointer: coarse)').matches; this.onTap = () => false; this.any = false; this.q = {}; this.flick = null;
    this.mode = () => 'water'; this.marks = []; this.grabUntil = 0; this.taps = { n: 0, t: -1e9, m: '' }; // mode is set by the app: what a tap means depends on what the surfer is doing
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' && !e.key.startsWith('Esc')) return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault(); if (!e.repeat) { this.keys[e.code] = 1; this.any = true; this.onKey && this.onKey(e.code); if (e.code === 'KeyJ' || e.code === 'Space') this.q.a = 1; if (e.code === 'KeyK' || e.code.startsWith('Shift')) this.q.b = 1; } });
    addEventListener('keyup', e => { delete this.keys[e.code]; }); addEventListener('blur', () => { this.keys = {}; this.clear(); });
    // Listen on the whole window so nothing laid over the game can swallow a finger; the dev panel keeps its own.
    const own = e => !(e.target.closest && e.target.closest('#dev')), o = { passive: false }, finger = 'ontouchstart' in window;
    const each = f => e => { if (!own(e)) return; if (e.cancelable) e.preventDefault(); this.touch = true; for (let n = 0; n < e.changedTouches.length; n++) { const t = e.changedTouches[n]; f(t.identifier, this.pos(t)); } };
    addEventListener('touchstart', e => { if (e.touches.length === e.changedTouches.length) this.clear(); each((i, p) => this.down(i, p))(e); }, o); // first finger down: nothing can still be held
    addEventListener('touchmove', each((i, p) => this.move(i, p)), o); addEventListener('touchend', each(i => this.up(i, true)), o); addEventListener('touchcancel', each(i => this.up(i, false)), o);
    const ptr = f => e => { if (own(e) && !(finger && e.pointerType === 'touch')) { if (e.pointerType === 'touch') this.touch = true; f('p' + e.pointerId, this.pos(e), e); } }; // mouse and pen, and fingers where touch events are missing
    addEventListener('pointerdown', ptr((i, p, e) => { this.down(i, p); try { el.setPointerCapture(e.pointerId); } catch {} })); addEventListener('pointermove', ptr((i, p) => this.move(i, p))); addEventListener('pointerup', ptr(i => this.up(i, true))); addEventListener('pointercancel', ptr(i => this.up(i, false)));
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  clear() { this.stick = null; this.btn.a.clear(); this.btn.b.clear(); }
  pos(e) { const b = this.el.getBoundingClientRect(), { w, h } = this.r, k = Math.min(this.el.clientWidth / w, this.el.clientHeight / h) || 1, [x, y] = unturn(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2, this.turned); return { x: x / k + w / 2, y: y / k + h / 2 }; }
  // The first finger steers if it moves, is a tap if it does not, and a hold if it stays.
  down(id, p) {
    this.any = true; this.mark(p); if (this.onTap(p)) return; const now = performance.now(), m = kind(this.mode());
    if (!this.stick) this.stick = { id, ox: p.x, oy: p.y, x: 0, y: 0, far: 0, t: now, m, hold: '', again: now - this.taps.t < AGAIN && this.taps.m === m }; else if (this.mode() === 'air') { this.btn.b.add(id); this.q.b = 1; } else { this.btn.a.add(id); this.q.a = 1; } // a second finger anywhere: the main action, tapped or held. In the air that is the grab
  }
  mark(p) { this.marks.push({ x: p.x, y: p.y, t: performance.now() }); if (this.marks.length > 6) this.marks.shift(); }
  move(id, p) { const s = this.stick; if (!s || s.id !== id) return; let dx = p.x - s.ox, dy = p.y - s.oy; const l = Math.hypot(dx, dy); if (l > R) { s.ox += dx * (1 - R / l); s.oy += dy * (1 - R / l); dx *= R / l; dy *= R / l; } s.x = dx / R; s.y = -dy / R; s.far = Math.max(s.far, Math.hypot(s.x, s.y)); }
  up(id, clean) {
    if (clean) this.onLift && this.onLift();
    const s = this.stick; if (s && s.id === id) { this.stick = null; if (clean && s.y > .35 && s.m === 'ride') this.q.lift = 1; /* letting go of a pull up the face: that is the pop */ const now = performance.now(); if (clean && (now - s.t) / 1000 < FLICK) {
      const mode = this.mode(); if (s.hold === 'a' || s.hold === 'b' && mode !== 'air') { /* that was a hold */ } else if (mode === 'water' && s.y < -.6 && -s.y > Math.abs(s.x) * 1.7) this.q.b = 1; /* down and under: not this one */ else if (s.far > .3) { const l = Math.hypot(s.x, s.y) || 1; if (mode !== 'soup') this.flick = { x: s.x / l, y: s.y / l, until: now + (mode === 'water' ? 450 : 320) }; if (mode === 'water' || mode === 'soup') this.q.a = 1; } // a quick swipe carries on after the finger lifts
      else { const T = this.taps; if (s.t - T.t < AGAIN) T.n++; else { T.n = 1; T.m = kind(mode); } T.t = now; // taps in a hurry belong together: two that began in the air bail out, pumping that runs on off the lip does not
        if (mode !== 'air') this.q.a = 1; else if (T.n === 2 && T.m === 'air') this.q.a = 1; else this.grabUntil = now + 450; } } } // tap: paddle, pop up, pump, or grab in the air
    this.btn.a.delete(id); this.btn.b.delete(id);
  }
  // A thumb that came down and has not moved since. It only counts for what the surfer was doing when it landed, so one left over from paddling or from the ride asks for nothing
  rest() {
    const s = this.stick; if (!s || !s.m) return; const m = kind(this.mode()), now = performance.now(), secs = (now - s.t) / 1000; if (m !== s.m) { s.m = ''; s.hold = ''; return; }
    if (!s.hold) { if ((m === 'ride' || m === 'air') && s.far < STILL && secs > (m === 'air' ? GRAB : HOLD)) { s.hold = m === 'ride' && s.again ? 'a' : 'b'; this.q[s.hold] = 1; } }
    else if (m === 'ride' && s.hold === 'b' && Math.hypot(s.x, s.y) > .35) { if (!(s.y > .3 && s.y > Math.abs(s.x) && (s.up || secs > HOLD * 2))) { s.hold = ''; s.m = ''; } else s.up = true; } // steering ends the stall, except a pull straight up after a real one: that is up and over the back
  }
  read(dir) { this.rest(); const k = this.keys, s = this.stick; let x = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), y = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0); if (s && s.hold && Math.hypot(s.x, s.y) < .35) this.flick = null; /* a hold is not a nudge */ else if (s && s.far > .15) { x = s.x; y = s.y; this.flick = null; } else if (this.flick) { if (performance.now() < this.flick.until) { x = this.flick.x; y = this.flick.y; } else this.flick = null; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    const o = { x: x * dir, y, a: !!(k.KeyJ || k.Space || this.btn.a.size || s && s.hold === 'a'), b: !!(k.KeyK || k.ShiftLeft || k.ShiftRight || this.btn.b.size || s && s.hold === 'b' || performance.now() < this.grabUntil), aP: !!this.q.a, bP: !!this.q.b, lift: !!this.q.lift, soft: !!this.flick, held: !!s }; this.q = {}; return o; }
}
