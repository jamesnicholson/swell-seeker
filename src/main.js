import { defaults, WAVES, setWave, damp, lerp, clamp, smooth } from './config.js'; import { Game, STEP } from './game.js'; import { S } from './surfer/surfer.js'; import { how } from './surfer/fall.js';
import { Renderer } from './render/renderer.js'; import { Particles } from './render/particles.js'; import { Camera } from './render/camera.js'; import { Track } from './render/track.js'; import { Actor } from './render/actor.js'; import { Weather, SKIES } from './render/weather.js';
import { Input } from './ui/input.js'; import { Hud } from './ui/hud.js'; import { DevPanel } from './ui/devpanel.js'; import { Audio } from './ui/audio.js'; import { keepFresh } from './fresh.js';
const $ = id => document.getElementById(id), KEY = 'swellseeker.tuning.v1', STARS = 'swellseeker.stars.v1', HEATS = 'swellseeker.heats.v1';
class App {
  constructor() {
    this.cfg = defaults(); try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); if (o.wave) { this.cfg.kind = o.kind in WAVES ? o.kind : 'custom'; this.cfg.now = o.now in WAVES && o.now !== 'mixed' ? o.now : 'classic'; } else setWave(this.cfg, 'mixed'); /* first visit: show them all */ this.cfg.clock = Number.isFinite(o.clock) ? o.clock : null; this.cfg.sky = Object.hasOwn(SKIES, o.sky) ? o.sky : null; for (const g of ['wave', 'surfer', 'ride', 'camera', 'day']) for (const k in o[g]) if (k in this.cfg[g] && Number.isFinite(o[g][k])) this.cfg[g][k] = o[g][k]; if (o.kind in WAVES) setWave(this.cfg, o.kind); } catch {}
    this.r = new Renderer($('gl')); this.game = new Game(this.cfg); this.fx = new Particles(); this.actor = new Actor(); this.track = new Track(); this.audio = new Audio(); this.input = new Input($('hud'), this.r); this.hud = new Hud($('hud')); this.slow = 1; this.paused = false; this.acc = 0; this.shake = 0; this.flash = 0; this.eye = new Camera(); this.sky = new Weather(); this.v = { wave: this.game.wave, sprites: [] };
    this.hour = 6; this.stars = {}; try { this.stars = JSON.parse(localStorage.getItem(STARS) || '{}') || {}; } catch {} this.heats = {}; try { this.heats = JSON.parse(localStorage.getItem(HEATS) || '{}') || {}; } catch {} this.hud.kind(); this.panel = new DevPanel($('dev'), this); this.input.mode = () => this.game.surfer.mode; this.input.onTap = p => this.hud.tap(p);
    this.input.onKey = k => { this.audio.start(); if (k === 'KeyP') this.paused = !this.paused; if (k === 'KeyR') this.game.restart(); if (k === 'KeyN') this.game.restart(); if (k === 'KeyM') this.muted = !this.muted; if (k === 'KeyB') this.debug = !this.debug; if (k === 'KeyT') this.slow = this.slow < 1 ? 1 : .25; if (k === 'Backquote' || k === 'Tab') this.panel.toggle(); };
    this.input.onLift = () => { this.audio.start(); if (this.fill) { this.fill = false; this.fillScreen(); } }; // on the lift, never the touch: Safari blocks sound for good if it is first opened as a finger lands
    document.addEventListener('visibilitychange', () => { this.last = 0; this.input.clear(); this.audio.rest(document.hidden); });
  }
  // TURN lays the game out the other way round, for phones with rotation locked. Turning the phone itself always wins.
  turn(on = !this.input.turned) { this.input.turned = on; $('stage').classList.toggle('turned', on); }
  orient() { // called every frame: notices either kind of turn
    const up = innerHeight >= innerWidth; if (this.up !== undefined && up !== this.up) this.turn(false); this.up = up; this.r.resize(); if (!((this.looks = (this.looks || 0) + 1) % 30) || this.r.cw !== this.sawW || this.r.ch !== this.sawH) { this.sawW = this.r.cw; this.sawH = this.r.ch; /* the notch can be reported after the first frames, so keep looking */ this.r.inset = this.input.turned ? 0 : Math.round((parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--notch')) || 0) * this.r.h / this.r.ch); }
    const tall = this.r.h > this.r.w; if (this.wasTall !== undefined && tall !== this.wasTall) { this.input.clear(); this.input.flick = null; this.eye.reset(); this.settle = 0; } this.wasTall = tall;
  }
  canFill() { return !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false; } // not on iPhones: there, Add to Home Screen does it
  fillScreen() { try { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }))?.catch?.(() => {}); } catch {} }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.cfg)); } catch {} }
  star(n) { const k = this.cfg.now; if (this.cfg.kind === 'custom' || n <= (this.stars[k] || 0)) return; this.stars[k] = n; try { localStorage.setItem(STARS, JSON.stringify(this.stars)); } catch {} } // sliders moved: no stars kept
  heat() { this.record = 0; this.paused = false; this.panel.toggle(false); this.game.heat(); this.hud.kind(); }
  heatOver() { const h = this.game.session, k = this.cfg.kind, old = this.heats[k] || 0; this.record = h.total > old ? 1 : 0; this.best = Math.max(old, h.total); if (this.record) { this.heats[k] = h.total; try { localStorage.setItem(HEATS, JSON.stringify(this.heats)); } catch {} } this.audio.chime(3); this.input.clear(); }
  buzz(ms) { try { if (navigator.vibrate && this.input.any) navigator.vibrate(ms); } catch {} } // Android only: iPhones have no web vibration
  resetWave() { const s = this.game.surfer; this.game.restart(); this.game.wave.peak = s.x - 6; this.game.wave.configure(); }
  dropIn() { const g = this.game, s = g.surfer; g.restart(); g.wave.t = g.wave.startT - .2; g.wave.peak = s.x - 6; g.wave.configure(); s.momentum = .9; s.f = .7; s.wz = g.wave.z + 3; s.z = 3; s.takeoff(g.wave.sample(s.x)); }
  camera(dt) { // render/camera.js decides the view; the shake goes on top
    const o = this.eye.update(this.game.surfer, this.game.wave, this.r, dt, this.cfg.camera), sh = this.shake * .16; this.shake = damp(this.shake, 0, 5, dt);
    o.x += (Math.random() - .5) * sh; o.y += (Math.random() - .5) * sh; this.r.camera(o, this.game.wave.dir);
  }
  effects(dt) {
    const s = this.game.surfer, w = this.game.wave, fx = this.fx, [tx, ty, tz] = this.actor.tail || [s.x, s.y, s.z], R = Math.random;
    for (const e of s.events) { this.hud.event(e);
      if (e.type === 'spray') this.sprayK = Math.max(this.sprayK || 0, e.k || 1);
      if (e.type === 'stroke') { fx.burst(tx, ty, tz, 8, 2); this.audio.splash(.12); } if (e.type === 'pop' && e.q === 'perfect') { fx.burst(s.x, s.y, s.z, 24, 3); this.audio.splash(.35); }
      if (e.type === 'star') { this.star(e.n); this.flash = .2; this.audio.chime(e.n); } if (e.type === 'made') this.audio.chime(0);
      if (e.type === 'heatOver') this.heatOver(); if (e.type === 'flow') { this.flash = .16; this.audio.chime(3); this.buzz(15); } if (e.type === 'spitWarn') this.audio.splash(.3);
      if (e.type === 'spit') { fx.spit(w, s.x - 5); fx.spit(w, s.x - 2); this.flash = e.out ? .3 : .6; this.shake = e.out ? .5 : 1.2; this.audio.splash(.9); }
      if (e.type === 'drive') fx.burst(tx, ty, tz, 16 * e.q, 2.4);
      if (e.type === 'hit') { this.beat = .13 * Math.min(1.2, e.q); this.shake = .45 * e.q; this.eye.hit(e.q); this.buzz(12 + 14 * e.q); this.audio.splash(.35 + .4 * e.q); // the whole tail lets go: a fan of water off the top of the wave
        for (let n = 230 * e.q; n-- > 0;) { const a = -.5 + R() * 1.5, v = (3.5 + 8 * R()) * (.6 + .5 * e.q); fx.add({ x: tx + (R() - .5) * .5, y: ty + .1, z: tz + .1, vx: Math.cos(a) * v * -.35 + s.speed * .35, vy: 1.6 + Math.abs(Math.sin(a + .7)) * v * .85, vz: -.6 + R() * 3.4, size: .04 + R() * R() * .34, life: .55 + R() * .8, g: 8, drag: .7, bias: 2 }); } }
      if (e.type === 'pump') fx.burst(tx, ty, tz, 5, 1.6);
      if (e.type === 'land') { fx.burst(s.x, s.y, s.z, 26, 3.6); this.shake = .8; this.audio.splash(.4); }
      if (e.type === 'launch') fx.burst(s.x, s.y, s.z, 22, 3.4, { dy: 2 });
      if (e.type === 'wipe') { const big = ['thrown', 'rolled'].includes(how(e.cause)) ? 1 : .3; fx.burst(s.x, s.y + .2, s.z, 60 * big, 5.5, { set: undefined }); for (let i = 0; i < 18 * big; i++) fx.add({ x: s.x + (R() - .5), y: s.y, z: s.z + R(), vx: (R() - .5) * 5, vy: 2 + R() * 5, vz: R() * 3, size: .25 + R() * .6, life: .5 + R() * .6, grow: .6 }); this.shake = .5 + 1.1 * big; this.audio.splash(.25 + .65 * big); }
      if (e.type === 'surface') fx.burst(s.x, s.y, s.z, 24, 2);  if (e.type === 'duck') fx.burst(s.x, s.y, s.z, 20, 2);
      if (e.type === 'catch') { fx.burst(s.x, s.y, s.z, 18, 2); this.buzz(20); } }
    if (this.eye.daylight) { if (this.hud.msg?.t.startsWith('SPIT COMING')) this.hud.msg = null; fx.spit(w, s.x - 4); this.flash = .22; this.shake = .5; this.audio.splash(.7); this.buzz(18); } // out of the barrel: right as it happens, not when it is scored
    s.events.length = 0;
    { const F = this.actor.pose.fall; if (F.hit) { fx.burst(s.x, s.y + .1, s.z, 80, 4.2, { dy: 1.6 }); for (let i = 0; i < 12; i++) fx.add({ x: s.x + (R() - .5) * .9, y: s.y, z: s.z + (R() - .5) * .6, vx: (R() - .5) * 3, vy: 1.5 + R() * 3, vz: R() * 2, size: .15 + R() * .35, life: .4 + R() * .5, grow: .6 }); this.shake = Math.max(this.shake || 0, .8); this.audio.splash(.7); F.hit = false; } // the body going in
      if (s.state === S.WIPE && s.t > 1.4) for (let n = fx.rate('boil', 26, dt); n--;) fx.burst(s.x + (R() - .5) * .9, s.y + .03, s.z + (R() - .5) * .5, 1, .5, { dy: .5, set: { size: .05 + R() * .09, life: .25 + R() * .3 } }); // bubbles, then a hand
      if (F.busy && !F.on && F.climb > .46 && F.climb < .8) for (let n = fx.rate('kick', 55, dt); n--;) fx.burst(s.x - .3 + (R() - .5) * .5, s.y + .05, s.z - .9 + (R() - .5) * .3, 1, 1.3, { dy: 1 }); } // kicking up onto the board
    if (s.riding || s.mode === 'floater') { const k = this.sprayK || 0, sg = Math.sign(s.omega || 0), h = s.heading, up = Math.sin(h - sg * 1.3), al = Math.cos(h - sg * 1.3);
      const c = this.actor.con;
      if (c.on && c.f) { // a sheet peels off the whole buried rail and is thrown wide of the turn; in trim a fine wash runs off both sides
        const throwOff = (a, sd, v, lift, size, life) => { const j = () => R() - .5, o = sd * .2, out = v * (.55 + .6 * R()); fx.add({ x: c.x + c.f[0] * a + c.left[0] * o, y: c.y + c.f[1] * a + c.left[1] * o + .04, z: c.z + c.f[2] * a + c.left[2] * o + .04, vx: -c.left[0] * sd * out + c.f[0] * s.speed * .28 + j(), vy: -c.left[1] * sd * out + c.N[1] * lift * (.5 + R()) + c.f[1] * s.speed * .2, vz: -c.left[2] * sd * out + c.N[2] * lift * (.5 + R()) + j(), size, life, g: 8.5, drag: .9, bias: 2 }); };
        const bite = Math.min(1.3, k + c.bite * .35); for (let n = fx.rate('fan', bite > .15 ? bite * 330 * (1 + s.flow.v * .9) : 0, dt); n--;) { const b = R(); throwOff(-.95 + b * b * 1.1, sg || 1, (2.2 + 4.6 * bite) * (1 - b * .45), 1.1 + 2 * bite, .03 + R() * R() * .17, .3 + R() * .5); }
        for (let n = fx.rate('wash', s.speed * 7 * (1 - c.bite * .7), dt); n--;) { const sd = R() < .5 ? 1 : -1; throwOff(-.9 + R() * .9, sd, -1.1, .7, .03 + R() * .06, .16 + R() * .22); }
        (this.actor.hands || []).forEach(h => { const d = (h[1] - c.y) * c.N[1] + (h[2] - c.z) * c.N[2]; if (d < .14 && R() < dt * 70) fx.add({ x: h[0], y: h[1] + .05, z: h[2] + .08, vx: s.vx * .3 || 1, vy: .8 + R() * 1.6, vz: .4 + R(), size: .03 + R() * .06, life: .2 + R() * .3, bias: 3 }); }); }
      else for (let n = fx.rate('fan', k * 170, dt); n--;) { const v = (2.5 + R() * 5) * Math.min(1.3, .4 + k); fx.add({ x: tx, y: ty, z: tz + .1, vx: al * v + (R() - .5) * 1.5, vy: Math.abs(up) * v * .9 + 1 + R() * 2, vz: .4 + R() * 1.4, size: .04 + R() * R() * .2, life: .35 + R() * .5, g: 8, bias: 2 }); }
      const row = s.p.row || 24; for (let n = fx.rate('wake', c.on ? 8 : 26 + s.speed * 4, dt); n--;) fx.trail(tx + (R() - .5) * .3, row + (R() - .5), .07 + R() * .1, .35 + R() * .5); }
    if (s.state === S.PADDLE || s.state === S.CATCH) { for (let n = fx.rate('kick', 14 + s.momentum * 20, dt); n--;) fx.burst(tx, ty, tz, 1, 1, { dy: .4 });
      (this.actor.hands || []).forEach((h, i) => { const down = Math.sin(s.stroke + i * Math.PI) < 0; if (down && !this.dipped?.[i]) { fx.burst(h[0], s.y + .05, h[2], 7, 1.1, { dy: .7, set: { size: .04 + R() * .05, life: .3 + R() * .3 } }); } (this.dipped ||= [])[i] = down; }); } // each hand going in
    if (s.covered && R() < dt * 26) fx.add({ x: s.x - 2 + R() * 5, y: s.y + .5 + R() * 1.6, z: s.z + R() * .8, vx: 2 + R() * 4, vy: -R(), size: .03 + R() * .06, life: .5, g: 3, bias: 3 });
    this.sprayK = Math.max(0, (this.sprayK || 0) - dt * 9); this.flash = Math.max(0, this.flash - dt * 1.4); fx.emitWave(w, s.x, dt, this.r.tall); fx.update(dt, w);
  }
  carry(g, dt) { // the wave's frame moves when a new wave is born: bring camera, foam and sea along with it
    const r = this.r; if (this.cuts !== g.cuts) { this.cuts = g.cuts; this.eye.reset(); this.sky.step(0, g.wave.kind.look, this.cfg.sky, this.sky.place !== g.wave.kind.look); r.weather(g.wave.kind.look, this.hour, 1, this.sky); this.actor.face(g.surfer); this.fx.clear(); this.track.clear(); r.sunSide = g.wave.dir; g.shift = null; }
    const m = g.shift; g.shift = null; if (m) { this.fx.shift(m); this.track.clear(); this.eye.shift(m); if (m.flip) { r.ox = (r.ox || 0) - g.wave.dir * 2 * m.x; this.actor.mirror(); } }
    if (this.cfg.clock === null) this.hour = (this.hour + dt * 24 / (this.cfg.day.length * 60) * (this.hour > 21.4 || this.hour < 4.2 ? 1.6 : 1)) % 24; else this.hour = this.cfg.clock; // nights go by a little quicker
    if (this.sky.step(dt, g.wave.kind.look, this.cfg.sky)) this.audio.thunder(); r.weather(g.wave.kind.look, this.hour, 1 - Math.exp(-1.5 * dt), this.sky); r.sunSide = damp(r.sunSide, g.wave.dir, 1.6, dt);
  }
  tick(real, inp) { // advance by real seconds and draw; after a turn the sea holds still, then eases back to speed; the last wave's foam fizzes out before the next is born
    this.orient(); this.settle = Math.min(9, (this.settle ?? 9) + real); const g = this.game; let dt = this.paused ? (this.stepOnce ? 1 / 60 : 0) : Math.min(.05, real) * this.slow * smooth(.5, 1.5, this.settle); this.stepOnce = false; if (this.beat > 0) { this.beat -= real; dt *= .3; } this.rush = damp(this.rush || 1, g.hurry, 5, real); dt *= this.rush; inp = inp || this.input.read(g.wave.dir); if (this.held) { inp.aP ||= this.held.aP; inp.bP ||= this.held.bP; this.held = null; }
    this.acc += dt; let n = 0; while (this.acc >= STEP) { g.step(inp, this.rush); inp.aP = inp.bP = false; this.acc -= STEP; n++; } if (!n && (inp.aP || inp.bP)) this.held = inp;
    g.fps = damp(g.fps || 60, 1 / Math.max(.001, real), 2, real);
    if (this.waves !== g.wave.count) { if (this.waves !== undefined && this.cfg.kind === 'mixed') this.hud.kind(); this.waves = g.wave.count; }
    this.carry(g, dt); g.wave.build(g.surfer.x); if (dt) this.effects(dt); this.camera(dt || 1e-6); const v = this.v; v.time = g.time; { const s = g.surfer; v.foam = s.mode === 'water' || s.mode === 'recover' ? smooth(-23, -11, s.z) : 1; } v.tube = g.surfer.tube; { const L = g.lines; v.swell = [0, 1].flatMap(i => L[i] ? [L[i].z, Math.max(.7, 2.3 + (L[i].k - 1) * 8)] : [0, 0]); } v.flash = this.flash; { const s = g.surfer, wet = s.mode === 'water' || s.mode === 'recover'; this.rip = damp(this.rip || 0, wet ? (s.state === S.FLOAT ? 1 : .7) : 0, 3, real); v.surf = [s.x, s.z, this.rip, wet ? 1 : 0]; } v.sprites = this.actor.update(g.surfer, this.r, g.wave, dt, g.time); this.track.update(dt, this.actor.con, g.wave); v.track = this.track; v.partData = this.fx.data; v.partCount = this.fx.count; this.r.draw(v); this.hud.draw(this, real); this.audio.update(g.surfer, g.wave, this.muted || this.paused, this.sky.now);
  }
  run() { const f = t => { const d = this.last ? (t - this.last) / 1000 : 1 / 60; this.last = t; requestAnimationFrame(f); if (!this.manual) this.tick(d); }; requestAnimationFrame(f); }
}
try { const app = window.app = new App(); app.run(); keepFresh(back => { const g = app.game; return back ? g.surfer.mode === 'water' && !g.session : !app.input.any; }); } catch (e) { document.body.innerHTML = '<p style="color:#fff;font:16px sans-serif;padding:24px">This game needs WebGL2, which this browser did not provide.<br>' + String(e.message).replace(/</g, '&lt;') + '</p>'; console.error(e); }
// Scripted play for screenshots: app.manual = true, then drive(seconds, brain)
window.drive = (secs, brain, stop) => { const a = window.app; a.manual = true; for (let i = 0; i < secs * 60; i++) { const inp = { x: 0, y: 0, a: false, b: false }; const s = a.game.surfer; if (brain) brain(s, inp, a.game); inp.aP = inp.a && !a._a; inp.bP = inp.b && !a._b; a._a = inp.a; a._b = inp.b; a.tick(1 / 60, inp); if (stop && stop(s)) break; } const s = a.game.surfer; return [s.state, +s.age.toFixed(2), +s.f.toFixed(2), +s.speed.toFixed(1), +s.x.toFixed(1), +s.z.toFixed(1), s.cause]; };
