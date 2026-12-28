// Left thumb: floating stick. Right thumb: two buttons. Keyboard: arrows/WASD, J or space, K or shift.
// Fingers use touch events, which the page can claim outright; pointer events can be cancelled by whatever page the game is embedded in.
const R = 26, FLICK = .28; // stick radius in game pixels; seconds that still count as a tap or a swipe
export class Input {
  constructor(el, r) {
    this.keys = {}; this.stick = null; this.btn = { a: new Set(), b: new Set() }; this.r = r; this.el = el; this.touch = matchMedia('(pointer: coarse)').matches; this.onTap = () => false; this.any = false; this.q = {}; this.flick = null;
    this.swimming = () => false; // set by the app: in the water, taps and quick swipes on the left are paddle strokes too
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' && !e.key.startsWith('Esc')) return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault(); if (!e.repeat) { this.keys[e.code] = 1; this.any = true; this.onKey && this.onKey(e.code); if (e.code === 'KeyJ' || e.code === 'Space') this.q.a = 1; if (e.code === 'KeyK' || e.code.startsWith('Shift')) this.q.b = 1; } });
    addEventListener('keyup', e => { delete this.keys[e.code]; }); addEventListener('blur', () => { this.keys = {}; this.clear(); });
    const o = { passive: false }, each = f => e => { e.preventDefault(); this.touch = true; for (const t of e.changedTouches) f(t.identifier, this.pos(t)); };
    el.addEventListener('touchstart', e => { if (e.touches.length === e.changedTouches.length) this.clear(); each((i, p) => this.down(i, p))(e); }, o); // first finger down: nothing can still be held
    el.addEventListener('touchmove', each((i, p) => this.move(i, p)), o); el.addEventListener('touchend', each(i => this.up(i, true)), o); el.addEventListener('touchcancel', each(i => this.up(i, false)), o);
    const mouse = f => e => { if (e.pointerType !== 'touch') f('m' + e.pointerId, this.pos(e), e); };
    el.addEventListener('pointerdown', mouse((i, p, e) => { e.preventDefault(); this.down(i, p); try { el.setPointerCapture(e.pointerId); } catch {} })); el.addEventListener('pointermove', mouse((i, p) => this.move(i, p))); el.addEventListener('pointerup', mouse(i => this.up(i, true))); el.addEventListener('pointercancel', mouse(i => this.up(i, false)));
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  clear() { this.stick = null; this.btn.a.clear(); this.btn.b.clear(); }
  pos(e) { const b = this.el.getBoundingClientRect(), { w, h } = this.r, k = Math.min(b.width / w, b.height / h) || 1; return { x: (e.clientX - b.left - (b.width - w * k) / 2) / k, y: (e.clientY - b.top - (b.height - h * k) / 2) / k }; }
  down(id, p) {
    this.any = true; if (this.onTap(p)) return; const B = this.layout(), dA = Math.hypot(p.x - B.a.x, p.y - B.a.y), dB = Math.hypot(p.x - B.b.x, p.y - B.b.y), hit = dA < dB ? 'a' : 'b';
    if (p.x > this.r.w * .55 || Math.min(dA, dB) < B.a.r + 6) { this.btn[hit].add(id); this.q[hit] = 1; } else if (!this.stick) this.stick = { id, ox: p.x, oy: p.y, x: 0, y: 0, far: 0, t: performance.now() };
  }
  move(id, p) { const s = this.stick; if (!s || s.id !== id) return; let dx = p.x - s.ox, dy = p.y - s.oy; const l = Math.hypot(dx, dy); if (l > R) { s.ox += dx * (1 - R / l); s.oy += dy * (1 - R / l); dx *= R / l; dy *= R / l; } s.x = dx / R; s.y = -dy / R; s.far = Math.max(s.far, Math.hypot(s.x, s.y)); }
  up(id, clean) {
    const s = this.stick; if (s && s.id === id) { this.stick = null; const now = performance.now(); if (clean && (now - s.t) / 1000 < FLICK && this.swimming()) { this.q.a = 1; if (s.far > .3) { const l = Math.hypot(s.x, s.y) || 1; this.flick = { x: s.x / l, y: s.y / l, until: now + 450 }; } } }
    this.btn.a.delete(id); this.btn.b.delete(id);
  }
  layout() { const { w, h } = this.r, up = h > w ? Math.min(70, h * .1) : 0; return { a: { x: w - 34, y: h - 66 - up, r: 22 }, b: { x: w - 84, y: h - 36 - up, r: 22 } }; }
  read(dir) { const k = this.keys, s = this.stick; let x = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), y = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0); if (s && s.far > .1) { x = s.x; y = s.y; this.flick = null; } else if (this.flick) { if (performance.now() < this.flick.until && this.swimming()) { x = this.flick.x; y = this.flick.y; } else this.flick = null; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    const o = { x: x * dir, y, a: !!(k.KeyJ || k.Space || this.btn.a.size), b: !!(k.KeyK || k.ShiftLeft || k.ShiftRight || this.btn.b.size), aP: !!this.q.a, bP: !!this.q.b }; this.q = {}; return o; }
}
