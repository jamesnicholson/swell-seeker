// Filtered noise only: rumble of the wave, hiss of spray, muffled inside the barrel.
export class Audio {
  start() { try { this.open(); } catch { this.c = null; } } // sound must never be able to block a touch
  open() { if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(), b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .86 + (Math.random() * 2 - 1) * .3; d[i] = l; }
    const ch = (type, f) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const q = c.createBiquadFilter(); q.type = type; q.frequency.value = f; const g = c.createGain(); g.gain.value = 0; s.connect(q); q.connect(g); g.connect(this.out); s.start(0, Math.random() * 3); return { q, g }; };
    this.out = c.createGain(); this.out.gain.value = .5; this.out.connect(c.destination); this.sea = ch('lowpass', 500); this.roar = ch('lowpass', 900); this.hiss = ch('highpass', 2200); }
  set(p, v, t = .1) { p.setTargetAtTime(v, this.c.currentTime, t); }
  update(s, w, muted) { if (!this.c) return; this.set(this.out.gain, muted ? 0 : .5); const near = Math.exp(-Math.abs(s.z) * .05), live = w.t > w.startT - .5 && !w.dead ? 1 : .15; this.set(this.sea.g.gain, .22); this.set(this.roar.g.gain, .1 + .75 * near * live); this.set(this.roar.q.frequency, s.under ? 180 : s.tube > .5 ? 420 : 1100); this.set(this.hiss.g.gain, s.riding ? .05 + .035 * Math.abs(s.omega || 0) * Math.min(1, s.speed / 9) : .015); }
  splash(v = .6) { if (!this.c) return; const g = this.hiss.g.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.setTargetAtTime(.02, t + .05, .25); }
}
