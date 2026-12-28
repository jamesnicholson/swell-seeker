// Left thumb: floating stick. Right thumb: two buttons. Keyboard: arrows/WASD, J or space, K or shift.
export class Input {
  constructor(el, r) {
    this.keys = {}; this.stick = null; this.btn = { a: new Set(), b: new Set() }; this.r = r; this.touch = matchMedia('(pointer: coarse)').matches; this.onTap = () => false; this.prev = {}; this.any = false; this.q = {};
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' && !e.key.startsWith('Esc')) return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault(); if (!e.repeat) { this.keys[e.code] = 1; this.any = true; this.onKey && this.onKey(e.code); if (e.code === 'KeyJ' || e.code === 'Space') this.q.a = 1; if (e.code === 'KeyK' || e.code.startsWith('Shift')) this.q.b = 1; } });
    addEventListener('keyup', e => { delete this.keys[e.code]; }); addEventListener('blur', () => { this.keys = {}; this.stick = null; this.btn.a.clear(); this.btn.b.clear(); });
    const pos = e => { const b = el.getBoundingClientRect(), k = Math.min(b.width / r.w, b.height / r.h); return { x: (e.clientX - b.left - (b.width - r.w * k) / 2) / k, y: (e.clientY - b.top - (b.height - r.h * k) / 2) / k }; };
    el.addEventListener('pointerdown', e => { e.preventDefault(); const p = pos(e); if (e.pointerType === 'touch') this.touch = true; this.any = true; if (this.onTap(p)) return; try { el.setPointerCapture(e.pointerId); } catch {}
      const B = this.layout(), hit = Math.hypot(p.x - B.a.x, p.y - B.a.y) < Math.hypot(p.x - B.b.x, p.y - B.b.y) ? 'a' : 'b'; if (p.x > r.w * .55) { this.btn[hit].add(e.pointerId); this.q[hit] = 1; } else if (!this.stick) this.stick = { id: e.pointerId, ox: p.x, oy: p.y, x: 0, y: 0 }; });
    el.addEventListener('pointermove', e => { const s = this.stick; if (!s || s.id !== e.pointerId) return; const p = pos(e), R = 26; let dx = p.x - s.ox, dy = p.y - s.oy; const l = Math.hypot(dx, dy); if (l > R) { s.ox += dx * (1 - R / l); s.oy += dy * (1 - R / l); dx *= R / l; dy *= R / l; } s.x = dx / R; s.y = -dy / R; });
    const up = e => { if (this.stick && this.stick.id === e.pointerId) this.stick = null; this.btn.a.delete(e.pointerId); this.btn.b.delete(e.pointerId); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  layout() { const { w, h } = this.r; return { a: { x: w - 34, y: h - 66, r: 22 }, b: { x: w - 84, y: h - 36, r: 22 } }; }
  read(dir) { const k = this.keys, s = this.stick; let x = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), y = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0); if (s) { x = s.x; y = s.y; } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.sx = x; this.sy = y;
    const o = { x: x * dir, y, a: !!(k.KeyJ || k.Space || this.btn.a.size), b: !!(k.KeyK || k.ShiftLeft || k.ShiftRight || this.btn.b.size), aP: !!this.q.a, bP: !!this.q.b }; this.q = {}; return o; }
}
