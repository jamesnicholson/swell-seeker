// What the board is doing, through the hand. Android browsers can only switch the motor on and off, so strength is made from how long each tick lasts
// and how close together they come. iPhones have no web vibration; older versions tick when a hidden switch is flipped, and where that does nothing the
// sound cues (audio.tap) stand in. One motor: a big moment owns it until it is over, the texture of the ride fills in the rest.
export class Haptics {
  constructor(cfg, live) {
    this.cfg = cfg; this.live = live; this.t = 0; this.busy = 0; this.next = 0; this.log = null; this.motor = typeof navigator !== 'undefined' && !!navigator.vibrate;
    if (!this.motor && typeof HTMLInputElement !== 'undefined' && 'switch' in HTMLInputElement.prototype && navigator.maxTouchPoints > 0) try { const l = this.flip = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.style.display = 'none'; l.setAttribute('aria-hidden', 'true'); l.append(i); document.body.append(l); } catch { this.flip = null; }
  }
  get can() { return this.motor || !!this.flip; }
  get k() { return this.cfg.touch.haptics; }
  fire(p) { this.log?.push([this.t, p]); try { if (this.motor) navigator.vibrate(p); else if (this.flip) this.flip.click(); } catch {} }
  hit(ms, gap = 0, again = 0) { if (!this.k || !this.live()) return; const n = v => Math.round(Math.max(8, Math.min(120, v * this.k))), p = again ? [n(ms), gap, n(again)] : n(ms); this.busy = this.t + (again ? ms + gap + again : ms) / 1000 + .06; this.next = Math.max(this.next, this.busy); this.fire(p); } // a moment
  stop() { this.busy = this.next = 0; if (this.motor && this.live()) try { navigator.vibrate(0); } catch {} }
  update(dt, s) { // the texture: how hard the rail is working, the fins letting go, the nose going under
    this.t += dt; const w = s.weight; if (!this.k || !this.live() || this.t < this.next || !w || !(s.riding || s.mode === 'catch')) return;
    const nose = w.press > .12 ? Math.min(1, w.press) : 0, bite = Math.max(0, Math.abs(s.lean) - .45) / .55 * Math.min(1, s.speed / 8); let ms = 0, gap = 0;
    if (nose) { ms = 16 + 20 * nose; gap = .15 - .05 * nose; } // heavy and quickening: ease off
    else if (w.slip > .35) { ms = 9 + 5 * w.slip; gap = .07 + .03 * Math.sin(this.t * 40); } // a rough chatter
    else if (bite > .1) { ms = 8 + 5 * bite; gap = .19 - .1 * bite; } // a fine purr that tightens with the turn
    else if (s.covered) { ms = 8; gap = .34 - .16 * (s.depth || 0); }
    if (!ms) return; this.next = this.t + gap; this.fire(Math.round(Math.max(8, ms * Math.min(1.5, this.k))));
  }
}
