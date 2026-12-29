import { text } from './font.js'; import { S } from '../surfer/surfer.js'; import { WAVES, SECTIONS } from '../config.js'; import { ROWS, R_BASE, R_TOP, R_TIP } from '../wave/profile.js';
const INK = '#04102a', CREAM = '#fff6dc', GOLD = '#ffd27a', TEAL = '#74dfd6', CORAL = '#ff8058';
export class Hud {
  constructor(canvas) { this.c = canvas.getContext('2d'); this.canvas = canvas; this.pops = []; this.shown = 0; this.msg = null; }
  event(e) { const say = (t, col, life = 1.6, big = 2) => this.msg = { t, col, life, big, age: 0 };
    if (e.type === 'trick') { this.pops.unshift({ t: e.name, p: '+' + e.pts, age: 0 }); this.pops.length = Math.min(4, this.pops.length); }
    if (e.type === 'wipe') say(e.cause, CORAL, 2.2); if (e.type === 'closeout') say(this.finish ? 'CLOSING! HIT THE LIP AND FLY' : 'CLOSEOUT! GO UP AND OVER', GOLD, 3.2, 1); if (e.type === 'star') say(['', 'ONE STAR!', 'TWO STARS!', 'THREE STARS!'][e.n], GOLD, 1.6); if (e.type === 'exit') say(e.clean ? 'KICKED OUT CLEAN' : 'OFF THE SHOULDER', TEAL, 1.6, 1); if (e.type === 'catch') this.msg = null; if (e.type === 'miss') say(e.why, CORAL, 2.4, 1); if (e.type === 'pop') say(...{ perfect: ['PERFECT!', GOLD, 1.2], good: ['GOOD DROP', TEAL, 1, 1], early: ['TOO EARLY', CORAL, 1, 1], late: ['LATE DROP', CORAL, 1, 1], slow: ['SLOW TO YOUR FEET', CORAL, 1.2, 1] }[e.q]); if (e.type === 'barrelOut') say(e.t.toFixed(1) + 'S BARREL!', GOLD, 1.8); }
  kind() { this.named = 0; } // announce the kind of wave on its way
  star(x, y, col) { const c = this.c, put = (ox, oy, cl) => { c.fillStyle = cl; [[3, 0, 1], [3, 1, 1], [0, 2, 7], [1, 3, 5], [1, 4, 5], [1, 5, 2], [4, 5, 2]].forEach(([a, b, w]) => c.fillRect(x + a + ox, y + b + oy, w, 1)); }; if (col === GOLD) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) put(a, b, INK); put(0, 0, col); } // inked, so gold still reads against the sun
  goal(s, w, W) { // what this wave is asking for, and how it is going
    const g = s.goal, wet = s.mode === 'water', d = wet && !s.passed ? w.kind.goal : g.def; if (!d) return; const v = wet && !s.passed ? 0 : g.value, n = wet && !s.passed ? 0 : g.stars, next = d.steps[Math.min(2, n)], f = x => d.unit === 'S' ? x.toFixed(1) : Math.floor(x);
    text(this.c, d.label, W - 8, 28, TEAL, 1, 1); text(this.c, f(v) + '/' + next + (d.unit ? ' ' + d.unit : ''), W - 8, 39, CREAM, 1, 1); for (let i = 0; i < 3; i++) this.star(W - 8 - 27 + i * 10, 50, i < n ? GOLD : 'rgba(4,16,42,.55)');
  }
  sections(r, s, w, W, H, my) { // call the next stretch of wave before you get to it, and say what to do once you are there
    const go = s.riding && !s.warned, here = go && w.segAt(s.x + 3), next = go && w.segs.find(q => q.x0 > s.x + 3 && q.x0 < s.x + 34 && SECTIONS[q.type].ahead && q.x0 < w.end - 40);
    if (next) { const x = next.x0 + 3, q = r.project(x, w.heightAt(x) + .7, 0), px = Math.max(28, Math.min(W - 28, q.x)), py = Math.max(74, q.y - 12), c = this.c; if (q.w > .5) { text(c, SECTIONS[next.type].ahead, px, py - 10, GOLD, 1, .5); c.fillStyle = INK; for (let i = 0; i < 5; i++) c.fillRect(px - 5 + i, py - 1 + i, 10 - i * 2, 2); c.fillStyle = GOLD; for (let i = 0; i < 4; i++) c.fillRect(px - 4 + i, py + i, 8 - i * 2, 1); } }
    if (here && !here.made && SECTIONS[here.type].now && (here.type !== 'fat' || s.age < -.8) && /* cut back only when there is room to */ !s.covered && !(s.nose > .3) && !(this.msg && this.msg.age < this.msg.life)) text(this.c, SECTIONS[here.type].now, W / 2, my, GOLD, 1, .5);
  }
  btn(b, label, on) { const c = this.c; c.fillStyle = on ? 'rgba(255,210,122,.55)' : 'rgba(4,16,42,.38)'; for (let y = -b.r; y <= b.r; y++) { const w = Math.round(Math.sqrt(b.r * b.r - y * y)); c.fillRect(b.x - w, b.y + y, w * 2, 1); } c.fillStyle = on ? CREAM : 'rgba(255,246,220,.55)'; for (let a = 0; a < 120; a++) c.fillRect(Math.round(b.x + Math.cos(a / 19.1) * b.r), Math.round(b.y + Math.sin(a / 19.1) * b.r), 1, 1); text(c, label, b.x, b.y - 3, CREAM, 1, .5); }
  draw(app, dt) {
    const { game, r, input } = app, c = this.c, s = game.surfer, w = game.wave, W = r.w, H = r.h; if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; } c.clearRect(0, 0, W, H); this.menu = []; const tall = H > W, my = tall ? 100 : 42; const wet0 = s.mode === 'water';
    this.shown += (s.combo.total - this.shown) * Math.min(1, dt * 8); text(c, Math.round(this.shown).toLocaleString('en-US'), 10, 9, CREAM, 2);
    if (s.combo.mult) { text(c, s.combo.pts + ' X' + (1 + (s.combo.mult - 1) * .25).toFixed(2), 10, 28, GOLD); c.fillStyle = INK; c.fillRect(9, 38, 62, 4); c.fillStyle = GOLD; c.fillRect(10, 39, Math.round(60 * Math.min(1, s.combo.timer / 3.2)), 2); }
    this.pops = this.pops.filter(p => (p.age += dt) < 2.2); this.pops.forEach((p, i) => { const x = 10 - Math.max(0, .15 - p.age) * 200; const tw = text(c, p.t, x, 48 + i * 11, i ? TEAL : CREAM); text(c, p.p, x + tw + 6, 48 + i * 11, GOLD); });
    if (this.msg && (this.msg.age += dt) < this.msg.life) { const m = this.msg, big = m.t.length * 12 > W - 40 ? 1 : m.big; text(c, m.t, W / 2, my + (s.covered ? tall ? 10 : 46 : 0) - Math.round(Math.max(0, .12 - m.age) * 80), m.col, big, .5); }
    this.finish = w.kind.finish; this.goal(s, w, W); this.sections(r, s, w, W, H, my);
    if (this.named < 5 && s.mode === 'water' && WAVES[app.cfg.now]) { this.named += dt; if (!(this.msg && this.msg.age < this.msg.life)) { text(c, 'NEXT WAVE - ' + (r.phase || ''), W / 2, my - 2, TEAL, 1, .5); text(c, WAVES[app.cfg.now].name.toUpperCase(), W / 2, my + 10, GOLD, 2, .5); text(c, WAVES[app.cfg.now].tip || '', W / 2, my + 30, CREAM, 1, .5); } }
    if (s.covered && s.tubeTime > .2) text(c, s.tubeTime.toFixed(1), W / 2, tall ? 74 : 62, CREAM, 3, .5);
    if (s.riding || s.state === S.POPUP) { const v = Math.min(1, s.speed / (s.feel.drag < .6 ? 18 : 13)); c.fillStyle = INK; c.fillRect(W / 2 - 41, H - 13, 82, 6); c.fillStyle = s.speed > 9 ? GOLD : s.speed < 4 ? CORAL : TEAL; c.fillRect(W / 2 - 40, H - 12, Math.round(80 * v), 4); if (s.balance < .7) text(c, 'BALANCE!', W / 2, H - 24, CORAL, 1, .5); }
    if (s.mode === 'water') this.lineup(game, r, s, w, W, H);
    if (s.state === S.CATCH) this.popRing(r, s, W, H, input.touch);
    if (input.touch) { const B = input.layout(), air = s.mode === 'air', wet = s.mode === 'water'; this.btn(B.a, wet ? 'PADDLE' : s.state === S.CATCH ? 'POP UP' : 'PUMP', input.btn.a.size || s.state === S.CATCH && Math.abs(s.popOff) < s.perfect); this.btn(B.b, air ? 'GRAB' : wet ? 'DUCK' : w.kind.nose ? 'NOSE' : 'STALL', input.btn.b.size); const k = input.stick; if (k) { this.btn({ x: Math.round(k.ox), y: Math.round(k.oy), r: 26 }, '', 0); this.btn({ x: Math.round(k.ox + k.x * 26), y: Math.round(k.oy - k.y * 26), r: 9 }, '', 1); } }
    if (input.touch) { const now = performance.now(); for (const m of input.marks) { const a = (now - m.t) / 380; if (a < 1) { c.fillStyle = a < .5 ? CREAM : TEAL; const R = 5 + a * 15; for (let i = 0; i < 40; i++) c.fillRect(Math.round(m.x + Math.cos(i / 6.366) * R), Math.round(m.y + Math.sin(i / 6.366) * R), 1, 1); } } // every touch leaves a ring
      if (!app.shots) { this.taught ||= {}; const m = s.riding ? 'ride' : s.mode, tip = { water: 'SWIPE OR TAP ANYWHERE TO PADDLE', ride: (this.taught.ride || 0) < 5 ? 'DRAG TO STEER - TAP TO PUMP' : 'HOLD STALL + UP TO LEAVE THE WAVE', air: 'SWIPE TO SPIN - TAP TO GRAB' }[m]; if (tip && (this.taught[m] || 0) < (m === 'air' ? 4 : 9)) { this.taught[m] = (this.taught[m] || 0) + dt; text(c, tip, W / 2, H - 42, CREAM, 1, .5); } } }
    if (!input.touch && game.time < 20 && !app.shots) text(c, s.mode === 'air' || s.mode === 'catch' ? '' : wet0 ? 'ARROWS PADDLE   TAP SPACE TO PADDLE HARDER' : 'ARROWS STEER   SPACE PUMP   SHIFT STALL/GRAB', W / 2, H - 40, CREAM, 1, .5);
    for (const [i, t, f] of [[0, 'DEV', () => app.panel.toggle()], [1, app.paused ? 'PLAY' : 'PAUSE', () => { app.paused = !app.paused; }], [2, 'RESTART', () => app.game.restart()], ...(input.touch ? [[3, 'TURN', () => app.turn()]] : [])]) { const x = W - 8 - [0, 32, 74, 128][i], tw = text(c, t, x, 10, i === 1 && app.paused ? GOLD : 'rgba(255,246,220,.8)', 1, 1); this.menu.push({ x0: x - tw - 6, x1: x + 4, y1: tall ? 32 : 28, f }); }
    if (app.paused) text(c, 'PAUSED', W / 2, H / 2 - 20, CREAM, 3, .5); if (app.slow < 1) text(c, 'SLOW-MO', W - 8, 62, GOLD, 1, 1);
    if (app.debug) this.debug(app);
  }
  lineup(game, r, s, w, W, H) { // in the water: where to sit, when it arrives, and whether you are paddling hard enough
    const c = this.c, sx = w.peak + 6, dz = s.z, dx = sx - s.x, off = Math.abs(dx) > 3.5; let need = 0;
    if (dz > 0 && w.t > 0 && !s.passed) {
      if (off) { const q = r.project(sx, w.surfaceY(w.sample(sx), dz) + 1.3, dz), b = Math.round(Math.sin(game.time * 6) * 2), x = Math.max(32, Math.min(W - 32, q.x)), y = Math.max(70, Math.min(H - 60, q.y)); c.fillStyle = INK; for (let i = 0; i < 7; i++) c.fillRect(x - 7 + i, y + b - 1 + i, 14 - i * 2, 2); c.fillStyle = GOLD; for (let i = 0; i < 5; i++) c.fillRect(x - 5 + i, y + b + i, 10 - i * 2, 1); text(c, 'TAKE-OFF', x, y + b - 11, GOLD, 1, .5); w.sample(s.x); }
      const eta = (dz - 7) / w.speed, now = eta < 1.7; need = now ? s.need : 0; const right = dx * w.dir > 0;
      text(c, now ? s.momentum < need ? 'PADDLE HARDER!' : 'KEEP PADDLING!' : off ? (right ? 'PADDLE RIGHT >' : '< PADDLE LEFT') : 'GOOD SPOT - WAVE IN ' + Math.ceil(eta), W / 2, H - 28, now ? s.momentum < need ? CORAL : GOLD : off ? CREAM : TEAL, now ? 2 : 1, .5);
    }
    c.fillStyle = INK; c.fillRect(W / 2 - 31, H - 11, 62, 5); c.fillStyle = need && s.momentum < need ? CORAL : s.momentum > .5 ? GOLD : TEAL; c.fillRect(W / 2 - 30, H - 10, Math.round(60 * s.momentum), 3); if (need) { c.fillStyle = CREAM; c.fillRect(Math.round(W / 2 - 30 + 60 * need), H - 12, 1, 7); }
  }
  popRing(r, s, W, H, touch) { // a ring closes on the surfer: press as it meets the inner circle
    const c = this.c, q = r.project(s.x, s.y + .5, s.z), d = s.popOff, hot = Math.abs(d) <= s.perfect, R0 = 17, ring = (R, col, n) => { c.fillStyle = col; for (let a = 0; a < n; a++) c.fillRect(Math.round(q.x + Math.cos(a / n * 6.2832) * R), Math.round(q.y + Math.sin(a / n * 6.2832) * R), 1, 1); };
    ring(R0 + 1, INK, 130); ring(R0, hot ? GOLD : CREAM, 120); if (hot) ring(R0 - 1, GOLD, 120); if (d < 0) { const R = R0 - d * 46; ring(R + 1, INK, 420); ring(R, hot ? GOLD : TEAL, 420); }
    text(c, hot || d > 0 ? 'NOW!' : 'WAIT FOR THE RING', W / 2, H - 40, hot ? GOLD : d > 0 ? CORAL : CREAM, hot || d > 0 ? 2 : 1, .5); text(c, touch ? 'TAP ANYWHERE TO POP UP' : 'SPACE TO POP UP', W / 2, H - 18, CREAM, 1, .5);
  }
  tap(p) { const m = this.menu && this.menu.find(m => p.x >= m.x0 && p.x <= m.x1 && p.y <= m.y1); if (m) m.f(); return !!m; }
  debug({ game, r }) {
    const c = this.c, s = game.surfer, w = game.wave, dot = (x, y, z, col, n = 1) => { const q = r.project(x, y, z); if (q.w > .5) { c.fillStyle = col; c.fillRect(Math.round(q.x), Math.round(q.y), n, n); } }, seg = (a, b, col) => { for (let i = 0; i <= 24; i++) dot(...a.map((v, k) => v + (b[k] - v) * i / 24), col); };
    const cl = w.sample(s.x), a = {}, put = (i, col) => seg([s.x, cl.Y[i], cl.Z[i]], [s.x, cl.Y[i + 1], cl.Z[i + 1]], col); for (let i = R_BASE; i < R_TIP; i++) put(i, i < R_TOP ? '#ffe07c' : '#ff8058'); for (let i = R_TIP; i < ROWS - 8; i++) put(i, '#ff80ff');
    for (let x = s.x - 14; x < s.x + 14; x += .5) { const k = w.sample(x); w.pointOn(k, k.L, a); dot(x, a.y, a.z, '#fff', 1); if (k.hollow > .45 && k.age > .42 && k.age < w.prof.closeAge) for (const i of [R_TOP, R_TIP]) dot(x, k.Y[i], k.Z[i], '#ff4060', 2); }
    if (s.riding || s.mode === 'catch') { const k = w.sample(s.x), p = w.pointOn(k, s.f * k.L, a), v = s.speed * .3; seg([s.x, s.y, s.z], [s.x + Math.cos(s.heading) * v, s.y + Math.sin(s.heading) * p.ty * v, s.z + Math.sin(s.heading) * p.tz * v], '#7dff8a'); }
    if (s.mode === 'air') for (let t = 0; t < s.left; t += .05) dot(s.x + s.vx * t, s.y + s.vy * t - s.airG * t * t / 2, s.z, '#7dff8a', 2);
    dot(s.x, s.y, s.z, '#fff', 3); const f = (v, n = 1) => (+v || 0).toFixed(n);
    [['STATE', s.state], ['POS', f(s.x) + ' ' + f(s.y) + ' ' + f(s.z)], ['SPEED', f(s.speed) + ' M/S'], ['HEADING', f(s.heading * 57.3, 0)], ['FACE', f(s.f, 2)], ['SLOPE', f((s.slope || 0) * 57.3, 0)], ['SECTION AGE', f(s.age, 2) + ' S'], ['HOLLOW', f(cl.hollow, 2)], ['WAVE', f(cl.H) + ' M  ' + f(w.speed) + ' M/S'], ['PEEL', f(w.peelAt(s.x)) + ' M/S'], ['BALANCE', f(s.balance, 2)], ['FPS', f(game.fps || 0, 0)]].forEach(([k, v], i) => { text(c, k, 10, 96 + i * 10, TEAL); text(c, v, 84, 96 + i * 10, CREAM); });
  }
}
