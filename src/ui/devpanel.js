import { SCHEMA, WAVES, TIMES, defaults, setWave } from '../config.js';
import { SKIES } from '../render/weather.js';
export class DevPanel {
  constructor(el, app) {
    this.el = el; this.app = app; const { cfg } = app; el.innerHTML = ''; const row = (title) => { const h = document.createElement('h3'); h.textContent = title; el.append(h); };
    const btn = (t, f, on) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { f(); this.sync(); }; b._on = on; el.append(b); return b; };
    this.btns = [btn('Close', () => this.toggle(false)), btn('Pause', () => app.paused = !app.paused, () => app.paused), btn('Slow-mo', () => app.slow = app.slow < 1 ? 1 : .25, () => app.slow < 1), btn('Step', () => { app.paused = true; app.stepOnce = true; }), btn('New wave', () => app.game.restart()), btn('Reset wave', () => app.resetWave()), btn('Drop in now', () => app.dropIn()), btn('Start a heat', () => app.heat()), btn('Free surf', () => { app.game.freeSurf(); this.toggle(false); }, () => !app.game.session), btn('Debug view', () => app.debug = !app.debug, () => app.debug), btn('Mute', () => app.muted = !app.muted, () => app.muted)];
    row('Wave type'); for (const k in WAVES) this.btns.push(btn(WAVES[k].name, () => { setWave(cfg, k); app.save(); app.game.restart(); app.hud.kind(); this.toggle(false); }, () => cfg.kind === k)), this.btns.at(-1)._kind = k; this.note = document.createElement('p'); el.append(this.note);
    row('Time of day'); for (const [t, h] of TIMES) this.btns.push(btn(t, () => { cfg.clock = h; if (h !== null) app.hour = h; app.save(); }, () => cfg.clock === h));
    row('Weather'); for (const [t, k] of [['Changing', null], ...Object.entries(SKIES).map(([k, v]) => [v.name, k])]) this.btns.push(btn(t, () => { cfg.sky = k; app.save(); }, () => cfg.sky === k));
    row('Breaking direction'); this.btns.push(...[['Left', -1], ['Alternate', 0], ['Right', 1]].map(([t, v]) => btn(t, () => { cfg.wave.direction = v; if (v) app.game.wave.dir = v; }, () => cfg.wave.direction === v)));
    this.in = []; for (const g in SCHEMA) { row(g[0].toUpperCase() + g.slice(1)); for (const k in SCHEMA[g]) { const [, a, b, st, t] = SCHEMA[g][k], l = document.createElement('label'), sp = document.createElement('span'), i = document.createElement('input'), o = document.createElement('output'); sp.textContent = t; Object.assign(i, { type: 'range', min: a, max: b, step: st }); i.oninput = () => { cfg[g][k] = +i.value; o.textContent = i.value; if (g === 'wave') { cfg.kind = 'custom'; app.game.wave.configure(); this.sync(); } app.save(); }; l.append(sp, o, i); el.append(l); this.in.push(() => { i.value = cfg[g][k]; o.textContent = cfg[g][k]; }); } }
    btn('Reset all values', () => { const d = defaults(); for (const g in SCHEMA) Object.assign(cfg[g], d[g]); cfg.kind = cfg.now = d.kind; cfg.clock = cfg.sky = null; app.game.wave.configure(); app.save(); }); this.sync();
  }
  sync() { this.in.forEach(f => f()); this.btns.forEach(b => b._on && b.classList.toggle('on', b._on())); this.btns.forEach(b => { if (b._kind) b.textContent = WAVES[b._kind].name + ' ' + '★'.repeat(this.app.stars?.[b._kind] || 0); }); const k = WAVES[this.app.cfg.kind]; this.note.textContent = k ? k.note : 'Your own mix, from the sliders below.'; }
  toggle(v = !this.el.classList.contains('on')) { this.el.classList.toggle('on', v); this.sync(); }
}
