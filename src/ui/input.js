// Touch: swipe or drag anywhere to steer, tap anywhere for the main action, two buttons for the right thumb. Keyboard: arrows/WASD, J or space, K or shift.
// Fingers use touch events, which the page can claim outright; pointer events can be cancelled by whatever page the game is embedded in.
const R = 26, FLICK = .28; // stick radius in game pixels; seconds that still count as a tap or a swipe
// Screen offset from the centre of the stage -> offset on the stage, which may be turned a quarter clockwise.
export const unturn = (dx, dy, turned) => turned ? [dy, -dx] : [dx, dy];
// The two thumb buttons for a stage of this size. Upright they are bigger and sit higher; the camera keeps the surfer above them.
export function pads(w, h) { const up = h > w ? Math.min(70, h * .1) : 0; return up ? { a: { x: w - 36, y: h - 68 - up, r: 26 }, b: { x: w - 94, y: h - 40 - up, r: 23 } } : { a: { x: w - 34, y: h - 66, r: 22 }, b: { x: w - 84, y: h - 36, r: 22 } }; }
export class Input {
  constructor(el, r) {
    this.keys = {}; this.stick = null; this.btn = { a: new Set(), b: new Set() }; this.r = r; this.el = el; this.touch = matchMedia('(pointer: coarse)').matches; this.onTap = () => false; this.any = false; this.q = {}; this.flick = null;
    this.mode = () => 'water'; this.marks = []; this.grabUntil = 0; // mode is set by the app: what a tap means depends on what the surfer is doing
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
  // A finger on a button presses it. Anywhere else, left or right, it steers if it moves and is a tap if it does not.
  down(id, p) {
    this.any = true; this.mark(p); if (this.onTap(p)) return; const B = this.layout(), near = b => Math.hypot(p.x - b.x, p.y - b.y) < b.r + 5, hit = near(B.a) ? 'a' : near(B.b) ? 'b' : null;
    if (hit) { this.btn[hit].add(id); this.q[hit] = 1; } else if (!this.stick) this.stick = { id, ox: p.x, oy: p.y, x: 0, y: 0, far: 0, t: performance.now() }; else if (this.mode() === 'air') { this.btn.b.add(id); this.q.b = 1; } else { this.btn.a.add(id); this.q.a = 1; } // a second finger anywhere: the main action, tapped or held. In the air that is the grab
  }
  mark(p) { this.marks.push({ x: p.x, y: p.y, t: performance.now() }); if (this.marks.length > 6) this.marks.shift(); }
  move(id, p) { const s = this.stick; if (!s || s.id !== id) return; let dx = p.x - s.ox, dy = p.y - s.oy; const l = Math.hypot(dx, dy); if (l > R) { s.ox += dx * (1 - R / l); s.oy += dy * (1 - R / l); dx *= R / l; dy *= R / l; } s.x = dx / R; s.y = -dy / R; s.far = Math.max(s.far, Math.hypot(s.x, s.y)); }
  up(id, clean) {
    if (clean) this.onLift && this.onLift();
    const s = this.stick; if (s && s.id === id) { this.stick = null; const now = performance.now(); if (clean && (now - s.t) / 1000 < FLICK) {
      const mode = this.mode(); if (s.far > .3) { const l = Math.hypot(s.x, s.y) || 1; if (mode !== 'soup') this.flick = { x: s.x / l, y: s.y / l, until: now + (mode === 'water' ? 450 : 320) }; if (mode === 'water' || mode === 'soup') this.q.a = 1; } // a quick swipe carries on after the finger lifts
      else if (mode === 'air') this.grabUntil = now + 450; else this.q.a = 1; } } // tap: paddle, pop up, pump, or grab in the air
    this.btn.a.delete(id); this.btn.b.delete(id);
  }
  layout() { return pads(this.r.w, this.r.h); }
  read(dir) { const k = this.keys, s = this.stick; let x = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), y = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0); if (s && s.far > .15) { x = s.x; y = s.y; this.flick = null; } else if (this.flick) { if (performance.now() < this.flick.until) { x = this.flick.x; y = this.flick.y; } else this.flick = null; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    const o = { x: x * dir, y, a: !!(k.KeyJ || k.Space || this.btn.a.size), b: !!(k.KeyK || k.ShiftLeft || k.ShiftRight || this.btn.b.size || performance.now() < this.grabUntil), aP: !!this.q.a, bP: !!this.q.b }; this.q = {}; return o; }
}
