import test from 'node:test'; import assert from 'node:assert/strict';
import { defaults } from '../src/config.js'; import { Game, STEP } from '../src/game.js'; import { S } from '../src/surfer/surfer.js'; import { COLS, STRIDE } from '../src/wave/wave.js'; import { ROWS } from '../src/wave/profile.js';
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// Bot: plays through the same stick and buttons a thumb would use
export function play(seed, secs, brain, tweak = () => {}) {
  const cfg = defaults(); tweak(cfg); const g = new Game(cfg, rng(seed)), s = g.surfer, log = { states: new Set(), tricks: [], wipes: [], rides: [], dirs: new Set() }; let ride = 0, a0 = 0, b0 = 0;
  for (let i = 0; i < secs / STEP; i++) {
    const inp = { x: 0, y: 0, a: 0, b: 0 }; if (s.mode === 'water') { const d = g.wave.peak + 6 - s.x; if (Math.abs(d) > 1.5) inp.x = Math.sign(d); else inp.y = g.wave.z > s.wz - 26 && s.z > 0 ? 1 : 0; if (s.z > 0 && s.z < 14) { inp.y = 1; inp.x = 0; } } else brain(s, inp, g);
    inp.aP = inp.a && !a0; inp.bP = inp.b && !b0; a0 = inp.a; b0 = inp.b; const was = s.riding || s.mode === 'air' || s.mode === 'floater'; g.step(inp); log.states.add(s.state);
    if (was) ride += STEP; else if (ride) { log.rides.push(+ride.toFixed(1)); ride = 0; } if (s.riding) log.dirs.add(g.wave.dir);
    for (const e of s.events) { if (e.type === 'trick') log.tricks.push(e.name); if (e.type === 'wipe') log.wipes.push(e.cause); } s.events.length = 0;
    assert.ok(Number.isFinite(s.x + s.y + s.z + s.speed + s.heading), 'state stays finite in ' + s.state);
  } log.stats = s.stats; log.total = s.combo.total; return log;
}
const trim = () => {};
const carve = (s, i) => { if (s.f < .3) s.goUp = 1; if (s.f > .8) s.goUp = 0; i.x = .75; i.y = s.goUp ? .8 : -.8; };
const air = (s, i) => { if (s.mode === 'air') { i.x = s.t < s.want ? 1 : 0; i.b = s.t > .15 && s.left > .3; return; } s.want = .45; if (s.age > .1) { i.x = 1; i.a = Math.floor(s.t * 6) % 2; return; } if (s.f < .25) s.goUp = 1; if (s.state === S.LAND) s.goUp = 0; i.x = .5; i.y = s.goUp ? 1 : -.8; };
const tube = (s, i) => { if (s.covered) { i.b = s.age < .7 && s.tubeTime < .8; if (s.tubeTime > 1) i.a = Math.floor(s.t * 5) % 2; } else if (s.age < 0 && s.rideTime > 1 && s.tubeTime === 0 && !s.done) { i.b = 1; } };
const report = (n, l) => console.log(n, { rides: l.rides, wipes: l.wipes, ...l.stats, total: l.total, tricks: [...new Set(l.tricks)].join(', ') });

test('wave geometry is finite, breaks, and mesh is well formed', () => { const g = new Game(defaults(), rng(3)); for (let i = 0; i < 120 * 16; i++) g.wave.update(STEP); g.wave.build(g.wave.peak + 30); for (const v of g.wave.verts) assert.ok(Number.isFinite(v)); assert.equal(g.wave.verts.length, COLS * ROWS * STRIDE); });
test('a hands-off surfer is caught by the bot and trims for a good while', () => { const l = play(5, 120, trim); report('trim', l); assert.ok(l.stats.waves >= 2); assert.ok(Math.max(...l.rides) > 8); });
test('carving links turns', () => { const l = play(6, 150, carve); report('carve', l); assert.ok(Math.max(...l.rides) > 8); assert.ok(l.tricks.some(t => /BOTTOM/.test(t))); assert.ok(l.tricks.some(t => /TOP|SNAP|RE-ENTRY/.test(t))); });
test('airs launch, rotate, grab and land', () => { const l = play(7, 150, air); report('air', l); assert.ok(l.stats.airs >= 3); assert.ok(l.tricks.some(t => /180|360|REVERSE|INDY|METHOD/.test(t))); });
test('stalling gets barrelled and comes out', () => { const l = play(8, 200, tube); report('tube', l); assert.ok(l.stats.barrels >= 1, 'made a barrel'); });
test('barrel depth is under the player\'s control', () => { // coast = deeper, point down the line = hold, pump = drive out
  const run = act => { const c = defaults(); c.wave.consistency = 1; c.wave.intensity = 1; const g = new Game(c, rng(2)), s = g.surfer; g.wave.dir = 1; let a0 = 0, t0 = 0, age0 = 0; for (let i = 0; i < 120 * 40; i++) { const inp = { x: 0, y: 0, a: 0, b: 0 }; if (s.mode === 'water') { const d = g.wave.peak + 6 - s.x; if (s.z < 14) inp.y = 1; else if (Math.abs(d) > 1) inp.x = Math.sign(d); } else if (!t0) { inp.b = s.age < .75; if (s.covered && s.age > .75) { t0 = i; age0 = s.age; } } else { act(inp, i - t0); if (i - t0 > 150) return s.age - age0; } inp.aP = inp.a && !a0; a0 = inp.a; g.step(inp); } throw Error('never got barrelled'); };
  const coast = run(() => {}), hold = run(i => { i.x = 1; }), pump = run((i, n) => { i.x = 1; i.a = n % 40 < 10; }); console.log('depth change over 1.25s', { coast, hold, pump }); assert.ok(coast > hold && hold > pump && pump < 0); });
test('both directions are ridden and wipeouts recover', () => { const l = play(9, 200, carve); report('dirs', l); assert.equal(l.dirs.size, 2); });
test('not paddling means the wave goes by or gets you', () => { const cfg = defaults(), g = new Game(cfg, rng(4)); for (let i = 0; i < 120 * 14; i++) g.step({ x: 0, y: 0 }); assert.equal(g.surfer.stats.waves, 0); });
test('every slider extreme keeps the simulation sane', async () => { const { SCHEMA } = await import('../src/config.js'); for (const gr in SCHEMA) for (const k in SCHEMA[gr]) for (const e of [1, 2]) play(11, 25, carve, c => { c[gr][k] = SCHEMA[gr][k][e]; }); });

// ---- catching a wave ----------------------------------------------------------------------
// One attempt. water(s, g, dx) returns the inputs while paddling; press = seconds from the perfect moment, 'mash', or null for never
function attempt(seed, water, press, tweak = () => {}) {
  const cfg = defaults(); tweak(cfg); const g = new Game(cfg, rng(seed)), s = g.surfer, o = { jump: 0, rode: 0, miss: null, q: null, wipe: null }; let a0 = 0, pz = s.z, py = s.y;
  for (let i = 0; i < 120 * 24; i++) {
    const inp = { x: 0, y: 0, a: 0, b: 0 }; if (s.mode === 'water') Object.assign(inp, water(s, g, g.wave.peak + 6 - s.x)); else if (s.state === S.CATCH) inp.a = press === 'mash' ? Math.floor(g.time * 6) % 2 : press !== null && s.popOff >= press ? 1 : 0;
    inp.aP = inp.a && !a0; a0 = inp.a; g.step(inp); if (s.mode === 'catch') { o.caught = true; o.jump = Math.max(o.jump, Math.hypot(s.z - pz, s.y - py)); } pz = s.z; py = s.y;
    for (const e of s.events) { if (e.type === 'miss') o.miss = e.why; if (e.type === 'pop') o.q = e.q; if (e.type === 'wipe') o.wipe = e.cause; } s.events.length = 0;
    if (s.riding) { o.speed ??= s.speed; o.rode += STEP; if (o.rode > 4) break; } if (o.miss || o.wipe) break;
  } return o;
}
const line = (s, g, dx) => Math.abs(dx) > 2 && s.z > 12 ? { x: Math.sign(dx) } : { y: 1 }, many = (...a) => Array.from({ length: 40 }, (_, k) => attempt(k * 77 + 5, ...a)), rate = (l, f) => l.filter(f).length / l.length;
test('the timing of the pop-up decides the take-off', () => {
  const by = {}; for (const [p, q] of [[-.4, 'early'], [-.25, 'good'], [0, 'perfect'], [.25, 'good'], [.39, 'late'], [null, 'slow'], ['mash', 'early']]) { const l = many(line, p); assert.ok(rate(l, o => o.q === q || p === 'mash' && o.q === 'good') > .9, `${p} should be ${q}: ${l.map(o => o.q)}`); by[p] = l; }
  const mean = l => l.reduce((a, o) => a + (o.speed || 0), 0) / l.length; console.log('stood and still riding after 4 s', Object.fromEntries(Object.entries(by).map(([k, l]) => [k, rate(l, o => o.rode > 4) + ' at ' + mean(l).toFixed(1) + ' m/s']))); assert.ok(mean(by[0]) > mean(by[-.25]) && mean(by[-.25]) > mean(by[-.4])); for (const k in by) assert.ok(rate(by[k], o => o.rode > 4) > .85, k + ' can be ridden');
});
test('stick only, or button only, both catch waves', () => { assert.ok(rate(many(line, 0), o => o.caught) > .95); assert.ok(rate(many((s, g, dx) => Math.abs(dx) > 2 && s.z > 12 ? { x: Math.sign(dx) } : s.z < 16 ? { a: Math.floor(g.time * 5) % 2 } : {}, 0), o => o.caught) > .95); });
test('the wave picks you up without a jump', () => { assert.ok(Math.max(...many(line, 0).map(o => o.jump)) < .2); });
test('a miss says why, and the next wave comes soon', () => { const l = many(s => s.z < 9 ? { y: .3 } : {}, 0); console.log('barely paddling', { caught: rate(l, o => o.caught), why: [...new Set(l.map(o => o.miss || o.wipe))] }); assert.ok(rate(l, o => o.caught) < .7); assert.ok(l.filter(o => !o.caught).every(o => o.miss || o.wipe)); });
test('catching works across wave and paddle sliders', async () => { const { SCHEMA } = await import('../src/config.js'); const bad = []; for (const [gr, ks] of [['wave', ['height', 'speed', 'steepness', 'intensity', 'peelSpeed', 'curvature', 'barrelSize']], ['surfer', ['paddle', 'speed', 'forgiving']]]) for (const k of ks) for (const e of [1, 2]) { const l = many(line, 0, c => { c[gr][k] = SCHEMA[gr][k][e]; }), r = rate(l, o => o.rode > 1), j = Math.max(...l.map(o => o.jump)); if (r < .8 || j > .35) bad.push([gr + '.' + k, SCHEMA[gr][k][e], r, j.toFixed(2)]); } console.log('sliders where catching is hard', bad); assert.ok(bad.length === 0); });

// ---- animation ----------------------------------------------------------------------------
test('the surfer is always drawable: from the first frame, in every state, on a phone frame rate', async () => {
  const { Actor } = await import('../src/render/actor.js'), seen = new Set(), cam = { x: 0, y: 3, z: 14 }, r = { dir: 1, px: 420, cam, R: [1, 0, 0], U: [0, 1, 0], F: [0, 0, -1], project: () => ({ x: 0, y: 0, w: 14, d: .5 }) };
  for (const brain of [carve, air, tube]) for (const offset of [0, 1]) { const g = new Game(defaults(), rng(7)), s = g.surfer, a = new Actor(); let a0 = 0, b0 = 0;
    for (let i = 0; i < 120 * 90; i++) { const inp = { x: 0, y: 0, a: 0, b: 0 }; if (s.mode === 'water') { if (g.time % 40 > 12) Object.assign(inp, line(s, g, g.wave.peak + 6 - s.x)); } else brain(s, inp, g); inp.aP = inp.a && !a0; inp.bP = inp.b && !b0; a0 = inp.a; b0 = inp.b; g.step(inp); s.events.length = 0; seen.add(s.state);
      if (i % 4 === offset || s.t < .01) { cam.x = s.x; cam.z = s.z + 14; a.update(s, r, g.wave, i % 4 === offset ? 1 / 30 : 1e-4, g.time); for (const v of [...a.fwd, ...a.up, ...a.pose.j.flat(), ...a.pose.out.look]) assert.ok(Number.isFinite(v) && Math.abs(v) < 6, 'pose is sane in ' + s.state); if (i % 40 === offset && !(s.state === S.WIPE && s.t > .4)) /* after that they are under water */ assert.ok(a.main.out.some(v => v), 'something is drawn in ' + s.state); } } }
  for (const st of [S.FLOAT, S.PADDLE, S.CATCH, S.POPUP, S.BARREL, S.AIR, S.WIPE, S.RECOVER]) assert.ok(seen.has(st), 'covered ' + st); });

test('the picture always has a real size, even in a frame that starts at 0x0', async () => { const { viewSize } = await import('../src/render/renderer.js'); for (const [w, h] of [[0, 0], [0, 500], [NaN, NaN], [360, 740], [740, 360], [1280, 720], [3000, 400], [300, 2000]]) { const v = viewSize(w, h); assert.ok(v.w >= 270 && v.w <= 650 && v.h >= 270 && v.h <= 720, `${w}x${h} -> ${v.w}x${v.h}`); } });

test('a touch lands on the same spot of the game when the picture is turned sideways', async () => { const { unturn } = await import('../src/ui/input.js'); const turn = ([x, y]) => [-y, x]; for (const p of [[0, 0], [120, -40], [-150, 260]]) { const q = unturn(...turn(p), true); assert.ok(q[0] === p[0] && q[1] === p[1]); assert.deepEqual(unturn(...p, false), p); } });

const carver = (s, i) => { if (s.f < .3) s.u = 1; if (s.f > .8) s.u = 0; i.x = .75; i.y = s.u ? .8 : -.8; };
function session(seed, secs, brain) { // bot catches, brain rides; collects endings, barrels and the biggest visible jump
  const g = new Game(defaults(), rng(seed)), s = g.surfer, L = { ends: [], closed: [], barrels: 0, rides: 0, jump: 0 }; let a0 = false, p = null, n = 0;
  for (let k = 0; k < secs * 120; k++) { const i = { x: 0, y: 0, a: false, b: false }, dx = g.wave.peak + 6 - s.x;
    if (s.mode === 'water') { if (s.z > 0) { if (Math.abs(dx) > 2 && s.z > 12) i.x = Math.sign(dx); else i.y = 1; } } else if (s.state === S.CATCH) i.a = s.popOff > -.02; else if (s.mode !== 'tumble' && s.mode !== 'recover' && s.state !== S.POPUP) brain(s, i, g);
    i.aP = i.a && !a0; a0 = i.a; g.step(i); for (const e of s.events) { if (e.type === 'exit' || e.type === 'wipe') { const ok = e.type === 'exit' && e.clean; L.ends.push(ok); if (s.warned) L.closed.push(ok); } if (e.type === 'barrelOut') L.barrels++; if (e.type === 'pop') L.rides++; } s.events.length = 0;
    if (p && n === g.wave.count && !s.under) L.jump = Math.max(L.jump, Math.hypot(s.x - p[0], s.y - p[1], s.z - p[2])); p = [s.x, s.y, s.z]; n = g.wave.count; }
  return L; }
test('going up when the closeout is called gets you off the wave', () => { const e = [3, 34, 65, 96, 127, 158].flatMap(k => session(k, 120, (s, i) => { if (s.warned) i.y = 1; else carver(s, i); }).closed); console.log('closeout exits', e.filter(Boolean).length, 'of', e.length); assert.ok(e.filter(Boolean).length / e.length > .75); });
test('stall and up leaves the wave whenever you like', () => { const e = [3, 34, 65, 96].flatMap(k => session(k, 90, (s, i) => { if (s.rideTime > 5) { i.y = 1; i.b = true; } else carver(s, i); }).ends); assert.ok(e.length > 6 && e.filter(Boolean).length / e.length > .8, e.join()); });
test('the surfer never teleports, and one tube is one barrel', () => { let b = 0, r = 0; for (const k of [9, 26, 43]) for (const f of [carver, (s, i) => { if (s.mode === 'air') return; if (s.state === S.LAND) s.u = 0; if (s.f < .25) s.u = 1; if (s.f > .99) s.u = 0; i.x = .5; i.y = s.u ? 1 : -.8; }, (s, i) => { if (s.covered) i.x = .6; else if (!s.tubeTime && s.age < .5) i.b = true; else i.x = 1; }]) { const L = session(k, 120, f); assert.ok(L.jump < .45, 'jump ' + L.jump); b += L.barrels; r += L.rides; } assert.ok(b / r < 5, b + ' barrels in ' + r + ' rides'); });
test('a new wave from the other side keeps the surfer where they are on screen', () => { const g = new Game(defaults(), rng(5)), s = g.surfer; let flips = 0; for (let k = 0; k < 120 * 90 && flips < 2; k++) { const d = g.wave.dir, x = s.x, wz = s.wz, h = Math.cos(s.heading) * d, n = g.wave.count, c = g.cuts; g.step({ x: 0, y: 0, a: false, b: false, aP: false, bP: true }); s.events.length = 0; if (g.wave.count !== n && g.cuts === c && g.wave.dir !== d) { flips++; assert.ok(Math.abs(s.x - x) < .2 && Math.abs(s.wz - wz) < .2 && Math.abs(Math.cos(s.heading) * g.wave.dir - h) < .1); assert.ok(g.shift.flip); } } assert.ok(flips > 0); });
test('the track a board leaves is stuck to the water and never stretches into sheets', async () => {
  const { Track, TV } = await import('../src/render/track.js'), { Actor } = await import('../src/render/actor.js'); const g = new Game(defaults(), rng(34)), s = g.surfer, A = new Actor(), t = new Track(); let a0 = false, seen = 0;
  for (let k = 0; k < 120 * 60; k++) { const i = { x: 0, y: 0, a: false, b: false }, dx = g.wave.peak + 6 - s.x; if (s.mode === 'water') { if (s.z > 0) { if (Math.abs(dx) > 2 && s.z > 12) i.x = Math.sign(dx); else i.y = 1; } } else if (s.state === S.CATCH) i.a = s.popOff > -.02; else if (s.riding) carver(s, i);
    i.aP = i.a && !a0; a0 = i.a; const n = g.wave.count; g.step(i); s.events.length = 0; if (n !== g.wave.count) t.clear(); if (k % 4) continue; g.wave.build(s.x); const on = s.riding || s.mode === 'catch', c = A.contact(s, g.wave, 1 / 30, on, Math.min(1.5, s.slope)); t.update(1 / 30, c, g.wave);
    for (const [o, m] of t.runs) for (let v = o; v < o + m - 2; v++) { const p = v * TV, q = p + 2 * TV, d = Math.hypot(t.data[p] - t.data[q], t.data[p + 1] - t.data[q + 1], t.data[p + 2] - t.data[q + 2]); assert.ok(Number.isFinite(d) && d < 2, 'gap ' + d); seen++; }
    if (on) { assert.ok(Math.abs(c.trim) < .6 && Math.abs(A.dip) < .17); } } assert.ok(seen > 2000 && t.p.length <= 111); });
test('paddling hands go forward through the air and back through the water', async () => {
  const { Pose } = await import('../src/surfer/pose.js'); const p = new Pose(), s = { state: S.PADDLE, mode: 'water', stroke: 0, momentum: 1, power: 0, speed: 3, t: 0, y: 0 }; let air = 0, wet = 0, last;
  for (let i = 0; i < 600; i++) { s.t += 1 / 120; s.stroke += 9 / 120; p.update(s, 1 / 120, i / 120); const h = [...p.out.handF]; if (i > 200) { const d = h[0] - last[0]; if (h[1] > .14) air += d; if (h[1] < .02) wet += d; } last = h; }
  assert.ok(air > .5, `through the air ${air}`); assert.ok(wet < -.5, `through the water ${wet}`);
});

test('on their feet: looks into every turn both ways, folds and rises, keeps bones their length, and never locks up', async () => {
  const { Actor } = await import('../src/render/actor.js'), cam = { x: 0, y: 3, z: 14 }, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (const dir of [1, -1]) { const c = defaults(); setWave(c, 'point'); c.wave.direction = dir; const g = new Game(c, rng(34)), s = g.surfer, A = new Actor(), hips = [], twist = []; A.main.body = A.main.end = () => {}; let a0 = 0, into = 0, turns = 0, still = 0, n = 0, last = null, eyes = 0;
    for (let k = 0; k < 120 * 60; k++) { const i = { x: 0, y: 0, a: false, b: false }, dx = g.wave.peak + 6 - s.x; if (s.mode === 'water') { if (Math.abs(dx) > 2 && s.z > 12) i.x = Math.sign(dx); else if (s.z > 0) i.y = 1; } else if (s.state === S.CATCH) i.a = s.popOff > -.02; else if (s.riding) { if (s.warned) i.y = 1; else carver(s, i); }
      i.aP = i.a && !a0; a0 = i.a; g.step(i); s.events.length = 0; if (k % 2) continue; cam.x = s.x; cam.z = s.z + 14; A.update(s, { dir: g.wave.dir, px: 420, cam, R: [1, 0, 0], U: [0, 1, 0], F: [0, 0, -1], project: () => ({ x: 0, y: 0, w: 14, d: .5 }) }, g.wave, 1 / 60, g.time);
      if (!s.riding || s.rideTime < 1) { last = null; continue; } const o = A.pose.out, B = g.wave.dir < 0 ? 1 : -1; n++; hips.push(o.pelvis[1]); twist.push(Math.abs(o.turn - o.hips)); if (Math.abs(s.lean) > .4) { turns++; into += o.look[2] * s.lean * B > 0; }
      assert.ok(Math.abs(dist(o.pelvis, o.chest) - .465) < .06, 'back ' + dist(o.pelvis, o.chest)); for (const h of [o.handF, o.handB]) assert.ok(dist(h, o.chest) < .85, 'arm ' + dist(h, o.chest)); if (last) still += dist(last, o.handF) * 60 < .05; last = [...o.handF]; }
    const p = (a, q) => a.sort((x, y) => x - y)[a.length * q | 0]; assert.ok(into / turns > .9, `dir ${dir} looks into ${into}/${turns}`); assert.ok(p(hips, .95) - p(hips, .05) > .2, 'legs work'); assert.ok(p(twist, .95) > .7, 'shoulders lead hips'); assert.ok(still / n < .05, 'hands never freeze'); } });

test('standing well back: rear foot on the tail pad, front foot behind the middle, weight between them, on every board', async () => {
  const { Pose } = await import('../src/surfer/pose.js'), { WAVES } = await import('../src/config.js');
  for (const [name, kind] of Object.entries(WAVES)) for (const dir of [1, -1]) { const l = kind.board?.l || 1, p = new Pose(), s = { state: S.RIDE, mode: 'ride', riding: true, t: 1, y: 0, speed: 8, lean: 0, heading: .2, f: .5, balance: 1, crouch: 0, nose: 0, wave: { dir, kind } }; let hip = 0, head = 0, n = 0;
    for (let i = 0; i < 600; i++) { s.t += 1 / 60; p.update(s, 1 / 60, i / 60, [0, 0, -1], 0, [0, 1, 0]); if (i < 120) continue; const o = p.out; n++; hip += o.pelvis[0]; head += o.head[0];
      assert.ok(o.footB[0] > -1.02 * l + .12 && (kind.board?.round || o.footB[0] < -.55 * l), `${name} back foot ${o.footB[0]}`); assert.ok(o.footF[0] < .08 && o.footF[0] > -.4, `${name} front foot ${o.footF[0]}`); }
    hip /= n; head /= n; const o = p.out, mid = (o.footF[0] + o.footB[0]) / 2; assert.ok(hip < mid + .03 && hip > o.footB[0] + .1, `${name} hips ${hip}, middle ${mid}`); assert.ok(head < o.footF[0] + .02 && head > o.footB[0], `${name} head ${head}`); } });

test('sitting: the shoulders stay over the hips when the board tips, late but never folding', async () => {
  const { Pose } = await import('../src/surfer/pose.js'), p = new Pose(), s = { state: S.FLOAT, mode: 'water', heading: 1.5, z: 60, speed: 0, t: 0, y: 0 }; let most = 0, late = 0;
  for (let i = 0; i < 120 * 40; i++) { s.t += 1 / 120; const tip = i > 1200 ? .35 : 0, sky = [Math.sin(tip), Math.cos(tip), 0]; p.update(s, 1 / 120, i / 120, [0, 0, -1], 0, sky); const o = p.out, d = o.chest.map((v, k) => v - o.pelvis[k]), l = Math.hypot(...d); assert.ok(l > .38 && l < .5, 'spine ' + l);
    const lean = Math.atan2(d[0], d[1]); if (i === 1190) late = -lean; if (i === 1203) late += lean; if (i > 1200) most = Math.max(most, lean); }
  assert.ok(late < .12, 'late ' + late); assert.ok(most > .35 && most < 1.1, 'leans back into the slope ' + most); });
test('paddling: arms wait out in front, the board rocks, and a look back finds the wave', async () => {
  const { Pose } = await import('../src/surfer/pose.js'), p = new Pose(), s = { state: S.PADDLE, mode: 'water', stroke: 0, momentum: 1, power: 0, heading: -1.5, speed: 3, z: 14, t: 0, y: 0 }; let front = 0, rear = 0, back = 1, tip = 0;
  for (let i = 0; i < 1200; i++) { s.t += 1 / 120; s.stroke += 9 / 120; p.update(s, 1 / 120, i / 120, [-1, 0, -.1], 0, [0, 1, 0]); const o = p.out; if (i < 240) continue; front += o.handF[0] > .6; rear += o.handF[0] < -.06; back = Math.min(back, o.look[0]); tip = Math.max(tip, Math.abs(o.tip)); }
  assert.ok(front > rear, `front ${front} rear ${rear}`); assert.ok(back < .2, 'looked round ' + back); assert.ok(tip > .05); });
test('lying down and sitting up are one smooth move', async () => {
  const { Pose } = await import('../src/surfer/pose.js'), p = new Pose(), s = { state: S.FLOAT, mode: 'water', stroke: 0, momentum: .5, power: 0, heading: 1.5, speed: 1, z: 60, t: 0, y: 0 }; let last = null, top = 0;
  for (let i = 0; i < 120 * 12; i++) { const st = i % 480 < 240 ? S.FLOAT : S.PADDLE; if (st !== s.state) { s.state = st; s.t = 0; } s.t += 1 / 120; if (st === S.PADDLE) s.stroke += 7 / 120; p.update(s, 1 / 120, i / 120, [0, 0, -1], 0, [0, 1, 0]); const b = [p.out.pelvis, p.out.chest, p.out.head].flat(); if (last && i > 200) top = Math.max(top, ...b.map((v, k) => Math.abs(v - last[k]) * 120)); last = [...b]; if (i % 480 === 470) assert.ok(p.out.head[1] < .7, 'down'); if (i % 480 === 230) assert.ok(p.out.head[1] > .75, 'up'); }
  assert.ok(top < 4, 'no snapping: ' + top); });

const fallen = async (cause, dir, each, after = S.FLOAT) => { // one fall and the climb back on, a frame at a time
  const { Pose } = await import('../src/surfer/pose.js'), p = new Pose(), s = { state: S.RIDE, mode: 'ride', riding: true, cause, wave: { dir }, heading: -.3, lean: .3, speed: 7, omega: 0, f: .5, crouch: .4, nose: 0, stick: [0, 0], tube: 0, load: 0, z: 2, y: 1, t: 0, stroke: 0, momentum: .5, power: 0, stats: { wipeouts: 3 }, left0: [0, 0] }, sea = [0, 0, dir > 0 ? -1 : 1]; let last = null, time = 0;
  const go = (state, mode, secs) => { Object.assign(s, { state, mode, riding: mode === 'ride', t: 0 }); for (let i = 0; i < secs * 60; i++) { s.t += 1 / 60; time += 1 / 60; if (state === S.PADDLE) s.stroke += .12; p.update(s, 1 / 60, time, sea, 0, [0, 1, 0]); each(s, p.out, p.fall, last, time); last = [p.out.pelvis, p.out.chest, p.out.head, p.out.handF, p.out.handB].map(v => [...v]); } };
  go(S.RIDE, 'ride', 1); go(S.WIPE, 'tumble', 2.05); go(S.RECOVER, 'recover', 1.1); go(after, 'water', 2.5); return p; };
const FALLS = ['LOST BALANCE', 'LIP ON THE HEAD', 'OVER-ROTATED', 'TOO DEEP! CAUGHT INSIDE'], gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
test('falling: what went wrong decides how, and the body stays in one piece', async () => {
  const shapes = new Set(); for (const dir of [1, -1]) for (const cause of FALLS) { let hits = 0, deep = 0, end = ''; await fallen(cause, dir, (s, o, F, last) => {
    assert.ok([o.pelvis, o.chest, o.head, o.handF, o.handB].flat().every(Number.isFinite)); const back = gap(o.pelvis, o.chest); assert.ok(back > .33 && back < .56, `${cause} back ${back} at ${s.state} ${s.t}`);
    for (const h of [o.handF, o.handB]) assert.ok(gap(h, o.chest) < .95, `${cause} arm ${gap(h, o.chest)} at ${s.state} ${s.t}`);
    if (s.state === S.WIPE) { hits += F.hit; deep = Math.min(deep, F.at); if (Math.abs(s.t - .45) < .01) end = [F.over, F.tilt].map(v => v.toFixed(1)).join(); } }); assert.equal(hits, 1, 'goes in once'); assert.ok(deep < -1, 'goes under'); shapes.add(end); }
  assert.ok(shapes.size >= 4, [...shapes].join(' ')); });
test('coming up: the surfer is at the surface, never in the air above it, on every wave', async () => {
  const { Actor } = await import('../src/render/actor.js'), cam = { x: 0, y: 3, z: 14 }, r = { dir: 1, px: 420, cam, R: [1, 0, 0], U: [0, 1, 0], F: [0, 0, -1], project: () => ({ x: 0, y: 0, w: 14, d: .5 }) }; let looked = 0;
  for (const kind of KINDS) { const c = defaults(); setWave(c, kind); const g = new Game(c, rng(34)), s = g.surfer, a = new Actor(); let t = 0; for (let i = 0; i < 120 * 40 && !(s.state === S.FLOAT && t); i++) { const inp = { x: 0, y: 0, a: 0, b: 0 }; if (s.mode === 'water') Object.assign(inp, line(s, g, g.wave.peak + 6 - s.x)); else if (s.state === S.CATCH) inp.aP = s.popOff > -.02; if (s.riding && s.rideTime > 2) s.wipe('LOST BALANCE'); g.step(inp); s.events.length = 0; if (i % 2) continue; cam.x = s.x; cam.z = s.z + 14; a.update(s, r, g.wave, 1 / 60, g.time);
      if (s.state === S.RECOVER || s.state === S.WIPE && s.t > 1.9) { t++; looked++; const up = a.y0 - g.wave.surfaceY(g.wave.sample(s.x), s.z); assert.ok(Math.abs(up) < .15, `${kind} ${s.state} ${up}`); } } assert.ok(t > 20, kind + ' came up ' + t); } });
test('climbing back on: head up, belly on the board, then sat up, with no snapping', async () => {
  for (const dir of [1, -1]) for (const after of [S.FLOAT, S.PADDLE]) { let fast = 0, beside = 0, on = null; const p = await fallen('LOST BALANCE', dir, (s, o, F, last) => { if (s.state === S.WIPE || s.state === S.RIDE) return; if (s.state === S.RECOVER && s.t < .5) beside = Math.max(beside, Math.abs(o.pelvis[2])); fast = Math.max(fast, ...[o.pelvis, o.chest, o.head].map((v, i) => gap(v, last[i]) * 60)); if (!F.busy) on ??= s.t; }, after);
    assert.ok(beside > .4, 'starts beside the board ' + beside); assert.ok(fast < 4.5, `${dir} ${after} fastest ${fast}`); assert.ok(on < 1.2, 'on in ' + on); if (after === S.FLOAT) assert.ok(p.out.head[1] > .75, 'sat up'); else assert.ok(p.out.head[1] < .75 && p.out.toe > .8, 'straight into paddling'); } });

// ---- kinds of wave ------------------------------------------------------------------------
const { WAVES, setWave } = await import('../src/config.js'), kinds = Object.keys(WAVES);
const rideKind = (kind, secs, seed = 34) => { let g; const l = play(seed, secs, (s, i) => { if (s.state === S.CATCH) i.a = s.popOff > -.02; else if (s.warned) i.y = 1; else carve(s, i); }, c => setWave(c, kind)); return l; };
for (const k of kinds) test('kind of wave: ' + k + ' can be caught and ridden', () => { const l = rideKind(k, 90); report(k, l); assert.ok(l.stats.waves >= 1 && Math.max(...l.rides) > 2); });
test('kinds of wave are what they say', () => {
  const make = (k, seed = 5) => { const c = defaults(); setWave(c, k); return new Game(c, rng(seed)).wave; }, len = w => w.end - w.peak;
  for (let s = 1; s < 30; s++) { const w = make('mellow', s); for (let x = w.peak - 40; x < w.end + 60; x += 2) assert.equal(w.hollowAt(x), 0, 'no barrels means none'); }
  assert.ok(make('big').cfg.wave.height > 2.5 * make('small').cfg.wave.height); assert.ok(len(make('point')) > 3 * len(make('closeout')));
  const c = defaults(); setWave(c, 'onshore'); setWave(c, 'classic'); assert.deepEqual(c, defaults(), 'going back to classic leaves nothing behind');
  const m = defaults(); setWave(m, 'mixed'); const g = new Game(m, rng(8)), seen = [m.now]; for (let i = 0; i < 40; i++) { g.newWave(); assert.notEqual(m.now, seen.at(-1)); seen.push(m.now); } assert.equal(new Set(seen).size, kinds.length - 1, 'a mixed set gets round to every kind');
});

// ---- what makes each wave its own ---------------------------------------------------------
const weave=(s,i)=>{if(s.f<.3)s.u=1;if(s.f>.8)s.u=0;i.x=.75;i.y=s.u?.8:-.8},hitLip=(s,i)=>{if(s.f<.22)s.u=1;if(s.state===S.LAND)s.u=0;i.x=.55;i.y=s.u?1:-.8;if(!s.u)i.a=(s.t*5|0)%2};
const smart=(s,i,g)=>{const w=g.wave,k=w.kind,q=w.segAt(s.x+4),ty=q&&!q.made?q.type:'';
 if(s.mode==='air'){i.x=s.t>.1&&s.t<.42?1:0;return} if(s.mode==='floater')return; if(!s.riding)return;
 if(s.warned){i.y=1;if(!k.finish)i.b=1;return}
 if(k.nose){if(s.balance<.45)s.rest=1;if(s.balance>.95)s.rest=0;if(s.rest)i.x=1;else i.b=1;return}
 if(ty==='foam'){i.x=.45;i.y=1;return}
 if(ty==='ramp')return hitLip(s,i);
 if(ty==='barrel'){if(s.covered){i.x=1;i.a=s.age>1.6&&(s.t*5|0)%2}else if(s.age<.6){i.b=1;i.x=.8;i.y=(.42-s.f)*2}else i.x=1;return}
 if(ty==='fat'){if(s.age<-1.2)s.cut=1;if(s.age>-.4)s.cut=0;if(s.cut){i.x=-1;i.y=.15}else i.x=1;return}
 if(s.age>.35&&!s.covered){i.x=1;i.a=(s.t*5|0)%2;return}
 if(k.name==='Big waves'&&s.age<-.6){if(s.f>.86)s.dn=1;if(s.f<.16)s.dn=0;i.x=s.dn?.35:.8;i.y=s.dn?-1:.8;return}
 weave(s,i)};

function chase(kind, secs, seeds = [3, 34, 65]) { let best = 0, clean = 0, n = 0; for (const seed of seeds) { const c = defaults(); setWave(c, kind); const g = new Game(c, rng(seed)), s = g.surfer; let a0 = 0;
  for (let q = 0; q < 120 * secs; q++) { const i = { x: 0, y: 0, a: 0, b: 0 }; if (s.mode === 'water') { if (s.z > 0) Object.assign(i, line(s, g, g.wave.peak + 6 - s.x)); } else if (s.state === S.CATCH) i.a = s.popOff > -.02; else smart(s, i, g);
    i.aP = i.a && !a0; a0 = i.a; g.step(i); assert.ok(Number.isFinite(s.x + s.y + s.z + s.speed)); for (const e of s.events) { if (e.type === 'exit' || e.type === 'wipe') { n++; clean += e.type === 'exit'; best = Math.max(best, s.goal.stars); } } s.events.length = 0; } } return { best, clean, n }; }
for (const k of kinds.filter(k => k !== 'mixed')) test('goal: doing what ' + k + ' asks for earns stars', () => { const r = chase(k, 90); console.log(k, r); assert.ok(r.best >= 2, 'stars ' + r.best); assert.ok(r.clean / r.n > .25, 'survivable'); });
test('sections: a folding section breaks before the curl gets there, and the wave is clean again after it', () => { const c = defaults(); setWave(c, 'onshore'); const w = new Game(c, rng(4)).wave, q = w.segs.find(s => s.type === 'foam'), mid = (q.x0 + q.x1) / 2; w.t = w.startT + w.tb[Math.round((q.x0 - 3 - w.peak + 70) / .5)]; assert.ok(w.ageAt(mid) > .3, 'broken ahead'); assert.ok(w.ageAt(q.x0 - 3) < .1); assert.ok(w.ageAt(q.x1 + 4) < -.5, 'open water beyond'); });
test('the light is always a sane colour, at every hour, in every place, and midnight joins up', async () => { const { Light, PLACES, timeAt } = await import('../src/render/looks.js'); for (const p in PLACES) for (let h = 0; h < 24; h += .5) { const L = new Light(), o = L.toward(p, h, 1); assert.ok(L.phase); assert.equal(o.water.length, 36); assert.equal(o.sky.length, 27); for (const v of [...o.water, ...o.sky]) assert.ok(v >= 0 && v <= 300, p + h + ' ' + v); const lum = i => o.water[i * 3] * .3 + o.water[i * 3 + 1] * .6 + o.water[i * 3 + 2] * .1; assert.ok(lum(11) > lum(1) + 45, 'the wave stays readable: ' + p + ' at ' + h); } const a = timeAt(23.99), b = timeAt(0); a.sky.forEach((v, i) => assert.ok(Math.abs(v - b.sky[i]) < 2)); for (const k in WAVES) if (k !== 'mixed') assert.ok(PLACES[WAVES[k].look], k); });

// ---- playing every wave the way real thumbs do -------------------------------------------------
const literal = (s, i, g) => { // does exactly what the words on the screen say
  if (!s.riding) return; const q = g.wave.segAt(s.x + 3), t = q && !q.made ? q.type : ''; if (s.warned) i.y = 1; else if (t === 'foam' || t === 'ramp') { i.x = .5; i.y = 1; } else if (t === 'fat' && s.age < -.8) i.x = -1; else if (t === 'barrel' && !s.covered) i.b = 1; else i.x = 1; };
const surfKind = (kind, seed, secs, brain, watch) => { const c = defaults(); setWave(c, kind); const g = new Game(c, rng(seed)), s = g.surfer; let a0 = 0, b0 = 0; for (let n = 0; n < 120 * secs; n++) { const i = { x: 0, y: 0, a: 0, b: 0 }, dx = g.wave.peak + 6 - s.x; if (s.mode === 'water') { if (Math.abs(dx) > 2 && s.z > 12) i.x = Math.sign(dx); else if (s.z > 0) i.y = 1; } else if (s.state === S.CATCH) i.a = s.popOff > -.02; else brain(s, i, g); i.aP = i.a && !a0; i.bP = i.b && !b0; a0 = i.a; b0 = i.b; g.step(i); watch(s, g, i); s.events.length = 0; } };
const KINDS = ['classic', 'big', 'small', 'onshore', 'mellow', 'closeout', 'point', 'slab'];
test('every wave: doing what the screen says gets you home, and the board never sticks', () => { for (const k of KINDS) { let clean = 0, all = 0, last = '', same = 0; for (const seed of [3, 65]) surfKind(k, seed, 70, literal, s => { same = s.state === last ? same + STEP : 0; last = s.state; if (/Turn|Carv|Cutback/.test(last)) assert.ok(same < 4, k + ' stuck ' + last); for (const e of s.events) { if (e.type === 'exit') { all++; clean += e.clean; } if (e.type === 'wipe') all++; } }); assert.ok(all && clean / all >= .75, `${k} clean ${clean}/${all}`); } });
test('every wave: one you have finished with cannot knock you off', () => { for (const k of KINDS) for (const seed of k === 'big' ? [3, 34, 65, 96, 127] : [34]) surfKind(k, seed, 75, literal, s => { for (const e of s.events) if (e.type === 'wipe') assert.ok(!(s.passed && /INSIDE/.test(e.cause)), k + ' ' + e.cause); }); });
test('the thumb that steered you off the lip does not spin you', () => { let airs = 0, spun = 0; for (const seed of [3, 34, 65]) surfKind('small', seed, 60, (s, i) => { i.x = .5; if (s.mode !== 'air') s.up = s.f < .3 || s.up && s.state !== S.LAND; i.y = s.up ? 1 : -.8; }, s => { for (const e of s.events) { if (e.type === 'launch') airs++; if (e.type === 'wipe' && /ROTATED/.test(e.cause)) spun++; } }); assert.ok(airs > 2, 'airs ' + airs); assert.equal(spun, 0); });

// ---- flow, power, sets, deep barrels and heats ---------------------------------------------------
const { Session } = await import('../src/session.js');
const riding = (seed, tweak = () => {}) => { const c = defaults(); setWave(c, 'classic'); tweak(c); const g = new Game(c, rng(seed)), s = g.surfer; for (let i = 0; i < 120 * 40 && !(s.riding && s.rideTime > .6); i++) { const inp = { x: 0, y: 0, a: 0, b: 0 }; const d = g.wave.peak + 6 - s.x; if (s.mode === 'water') { if (Math.abs(d) > 2 && s.z > 12) inp.x = Math.sign(d); else if (s.z > 0) inp.y = 1; } else if (s.state === S.CATCH) inp.a = inp.aP = s.popOff > -.02; g.step(inp); s.events.length = 0; } assert.ok(s.riding, 'caught one'); return { g, s }; };
test('flow builds by the curl and leaks away on the shoulder', () => { const { s } = riding(3); const at = (age, v) => { Object.defineProperty(s, 'age', { value: age, configurable: true, writable: true }); s.flow.v = v; s.flow.since = 9; for (let i = 0; i < 240; i++) s.flow.update(STEP); return s.flow.v; }; assert.ok(at(-.3, .2) > .3); assert.ok(at(-5, .6) < .4); });
test('a loaded turn let go at the lip is a power hit, and one let go in mid-face is not', () => { const { s } = riding(3); const go = f => { s.events.length = 0; s.late = 0; s.f = f; s.warned = false; s.release(1, s.c || { age: -1 }, 1, { x: 0, y: 0 }); return s.events.map(e => e.type); }; assert.ok(go(.9).includes('hit')); assert.ok(go(.1).includes('drive')); assert.deepEqual(go(.5), []); s.late = .15; s.lateF = .85; s.f = .5; s.events.length = 0; s.release(1, { age: -1 }, 1, { x: 0, y: 0 }); assert.ok(s.events.some(e => e.type === 'hit'), 'a slightly late thumb still counts'); });
test('a turn loaded before an air does not go off by itself on landing', () => { const { s } = riding(3); s.load = 1; s.loading = true; s.launch(s.wave.sample(s.x)); assert.equal(s.load, 0); assert.equal(s.loading, false); });
test('letting a wave go never costs you, and the set moves on', () => { for (const seed of [3, 34, 65]) { const g = new Game(defaults(), rng(seed)), s = g.surfer, seen = new Set(); let let_ = 0, prev = false; for (let i = 0; i < 120 * 60; i++) { const b = s.mode === 'water' && s.z > 5 && s.z < 30 && !s.letGo; g.step({ x: 0, y: 0, a: 0, b, bP: b && !prev, aP: false }); prev = b; seen.add(+g.wave.size.toFixed(2)); for (const e of s.events) { if (e.type === 'let') let_++; assert.notEqual(e.type, 'wipe'); } s.events.length = 0; } assert.ok(let_ >= 3, 'let go ' + let_); assert.ok(seen.size >= 2, 'different sizes ' + [...seen]); } });
test('the deeper you sit the more a barrel pays', () => { const pay = age => { const { s } = riding(3); s.wave.prof.closeAge = 2; Object.defineProperty(s, 'age', { value: age, configurable: true, writable: true }); return s.depth; }; assert.ok(pay(1.8) > pay(1) && pay(1) > pay(.4)); assert.equal(pay(.2), 0); });
test('a heat counts your best two and waits for the last wave', () => { const h = new Session(1); h.ride(100, {}); h.ride(900, {}); h.ride(400, {}); assert.equal(h.total, 1300); assert.equal(h.needs, 400); assert.equal(h.step(2, true), false); h.ride(1000, {}); assert.equal(h.step(.1, false), true); h.ride(9999, {}); assert.equal(h.total, 1900); });
test('with the ride sliders at zero none of it happens', () => { const g = new Game(defaults(), rng(3)), s = g.surfer; for (const k in g.cfg.ride) g.cfg.ride[k] = 0; const types = new Set(); for (let i = 0; i < 120 * 90; i++) { const a = Math.floor(g.time * 1.2) % 2; g.step({ x: .7, y: Math.sin(g.time * 2), a: s.mode === 'water' ? 0 : a, aP: s.state === S.CATCH && s.popOff > -.02, b: 0 }); for (const e of s.events) types.add(e.type); s.events.length = 0; assert.equal(s.flow.v, 0); } for (const t of ['flow', 'hit', 'drive', 'spit']) assert.ok(!types.has(t), t); });

// The camera never touches the riding; these watch it film real rides
const UP = { w: 300, h: 584, tall: 1 }, SIDE = { w: 600, h: 270, tall: 0 };
async function film(kind, dir, view, tune, each, secs = 45) {
  const { Camera } = await import('../src/render/camera.js'), c = defaults(); setWave(c, kind); c.wave.direction = dir; const g = new Game(c, rng(34)), s = g.surfer, cam = new Camera(); let a0 = 0, cuts = g.cuts, t = 0;
  for (let n = 0; n < secs * 120; n++) { const i = { x: 0, y: 0, a: 0, b: 0 }, d = g.wave.peak + 6 - s.x; if (s.mode === 'water') { if (s.z > 12 && Math.abs(d) > 2) i.x = Math.sign(d); else i.y = 1; } else if (s.state === S.CATCH) i.a = s.popOff > -.02; else if (s.riding) { if (s.warned) i.y = 1; else carve(s, i); }
    i.aP = i.a && !a0; i.bP = 0; a0 = i.a; g.step(i); for (const e of s.events) if (e.type === 'hit') cam.hit(e.q); s.events.length = 0;
    if (n % 2) continue; if (cuts !== g.cuts) { cuts = g.cuts; cam.reset(); g.shift = null; } if (g.shift) { cam.shift(g.shift); g.shift = null; }
    t = s.riding ? t + 1 / 60 : 0; const yaw = cam.q?.yaw, o = cam.update(s, g.wave, view, 1 / 60, tune); assert.ok(Object.values(o).every(Number.isFinite), 'the view stays finite'); const ty = Math.tan(o.fov / 2) * view.h / 270; each({ s, g, cam, o, t, at: cam.place(o, s, ty * view.w / view.h, ty), turn: t > 1 && yaw !== undefined ? Math.abs(cam.q.yaw - yaw) * 60 : 0 }); }
}
for (const [name, view] of [['upright', UP], ['sideways', SIDE]]) test('camera, ' + name + ': the surfer stays well inside the picture on every wave, both ways', async () => {
  for (const k of KINDS) for (const dir of [1, -1]) { let n = 0; await film(k, dir, view, { swing: 1, react: 1 }, ({ s, t, at }) => { if (t < 1) return; n++; assert.ok(at.x > .18 && at.x < .76 && at.y > .16 && at.y < .8, `${k} ${s.state} at ${at.x.toFixed(2)},${at.y.toFixed(2)}`); }, 30); assert.ok(n > 60, k + ' was ridden'); } });
test('camera: upright it swings to look down the line on open wall, gently, and at 0 it never does', async () => {
  let ahead = 0, back = 0, most = 0; await film('point', 1, UP, { swing: 1, react: 1 }, ({ o, t, turn }) => { if (t > 1) { ahead += o.yaw < -.2; back += o.yaw > .4; most = Math.max(most, turn); } }); assert.ok(ahead > 60 && back > 60, `ahead ${ahead} back ${back}`); assert.ok(most < 1.2, 'never whips round: ' + most.toFixed(2));
  await film('point', 1, UP, { swing: 0, react: 1 }, ({ o, t }) => { if (t > 1) assert.ok(o.yaw > .2); }); });
test('camera: sideways keeps looking at the curl', async () => { await film('classic', 1, SIDE, { swing: 1, react: 1 }, ({ o, t }) => { if (t > 1) assert.ok(o.yaw > .3); }); });
test('camera: a power hit pushes in, and with react at 0 nothing does', async () => { const { Camera } = await import('../src/render/camera.js');
  const run = react => { const g = new Game(defaults(), rng(3)), s = g.surfer, c = new Camera(), dist = o => Math.hypot(o.x - s.x, o.z - s.z); for (let i = 0; i < 300; i++) c.update(s, g.wave, UP, 1 / 60, { swing: 1, react }); const a = dist(c.update(s, g.wave, UP, 1 / 60, { swing: 1, react })); c.hit(1); let b = a; for (let i = 0; i < 20; i++) b = Math.min(b, dist(c.update(s, g.wave, UP, 1 / 60, { swing: 1, react }))); return a - b; };
  assert.ok(run(1) > .5); assert.ok(Math.abs(run(0)) < .05); });

test('camera: upright the surfer never sinks behind the thumb buttons, on any wave, either way, on short and tall phones', async () => { const { pads } = await import('../src/ui/input.js');
  for (const h of [510, 584, 640]) { const v = { w: 300, h, tall: 1 }, B = pads(300, h), top = B.a.y - B.a.r; for (const k of KINDS) for (const dir of [1, -1]) await film(k, dir, v, { swing: 1, react: 1 }, ({ s, t, at, o }) => { if (t < 1) return; const feet = at.y * h + 135 / Math.tan(o.fov / 2) / at.w * .9; assert.ok(feet < top + 3, `${k} ${s.state}: feet at ${feet | 0}, buttons from ${top | 0}`); }, 20); } });
test('camera: upright a barrel exit opens the view and calls daylight once, at the moment the surfer comes out', async () => { const { Camera } = await import('../src/render/camera.js');
  const g = new Game(defaults(), rng(3)), s = { mode: 'ride', state: S.BARREL, riding: true, x: 0, y: 1.5, z: 1, heading: 0, speed: 7, tube: 1, t: 1, flow: { v: 0 } }, c = new Camera(), run = (n, set) => { let day = 0; Object.assign(s, set); for (let i = 0; i < n; i++) { if (s.covered) s.tubeTime += 1 / 60; c.update(s, g.wave, UP, 1 / 60, { swing: 1, react: 1 }); day += c.daylight; } return day; };
  assert.equal(run(120, { covered: true, tubeTime: 0, age: 1.5 }), 0); const deep = c.q.d, yaw = c.q.yaw; assert.equal(run(1, { covered: false, age: .4 }), 1, 'on the very frame'); assert.equal(run(45, {}), 0); assert.ok(c.q.d > deep + 2.5, 'backs off'); assert.ok(c.q.yaw < yaw - .3, 'turns toward the way out');
  assert.equal(run(20, { covered: true, tubeTime: 0, age: .6 }) + run(20, { covered: false, age: .4 }), 0, 'a brush with the lip is not a barrel'); });

// ---- the upright layout ---------------------------------------------------------------------------
const { Hud } = await import('../src/ui/hud.js');
function hudRig(W, H, kind, inset = 0) {
  const c = defaults(); setWave(c, kind); const g = new Game(c, rng(34)), rects = [], ctx = { fillStyle: '', clearRect() {}, fillRect(x, y, w, h) { rects.push([x, y, w, h]); } }, hud = new Hud({ getContext: () => ctx, width: W, height: H });
  const up = Math.min(70, H * .1), input = { touch: true, marks: [], stick: null, btn: { a: new Set(), b: new Set() }, layout: () => ({ a: { x: W - 36, y: H - 68 - up, r: 26 }, b: { x: W - 94, y: H - 40 - up, r: 23 } }) };
  const app = { game: g, cfg: c, input, r: { w: W, h: H, inset, phase: 'EARLY MORNING', project: () => ({ x: W * .4, y: H * .55, w: 10 }) }, shots: true, canFill: () => true, paused: false, slow: 1, turn() {}, heat() { g.heat(); }, panel: { toggle() {} } }; hud.kind(); return { g, hud, app, rects };
}
test('upright: nothing runs off the sides or under the notch, and only buttons sit in the thumb zone, on every wave', () => {
  for (const [W, H] of [[300, 510], [300, 640]]) for (const k of KINDS) { const { g, hud, app, rects } = hudRig(W, H, k, 30), s = g.surfer; app.input.touch = false; let a0 = 0;
    for (let n = 0; n < 120 * 40; n++) { const i = { x: 0, y: 0, a: 0, b: 0 }, d = g.wave.peak + 6 - s.x; if (s.mode === 'water') { if (s.z > 12 && Math.abs(d) > 2) i.x = Math.sign(d); else i.y = 1; } else if (s.state === S.CATCH) i.a = s.popOff > -.02; else literal(s, i, g); i.aP = i.a && !a0; i.bP = 0; a0 = i.a; g.step(i); for (const e of s.events) hud.event(e); s.events.length = 0; if (n % 12) continue;
      rects.length = 0; app.shots = true; hud.draw(app, .1); for (const [x, y, w, h] of rects) { assert.ok(x >= -1 && x + w <= W + 1, `${k} ${s.state}: ${x},${y} ${w}x${h} off the side`); assert.ok(y >= 25, `${k} ${s.state}: ${y} under the notch`); assert.ok(y + h < H * .74, `${k} ${s.state}: ${y} in the thumb zone`); } } } });
test('upright: pausing opens one menu whose rows do not overlap, and swallows stray taps', () => { const { hud, app } = hudRig(300, 510, 'classic'); hud.draw(app, .1); const pause = hud.menu[0]; assert.ok(hud.tap({ x: (pause.x0 + pause.x1) / 2, y: 10 }) && app.paused); app.shots = false; globalThis.document ??= {}; hud.draw(app, .1); const m = [...hud.menu]; assert.equal(m.length, 7);
  m.forEach((a, i) => { assert.ok(a.y1 - a.y0 >= 33 && a.y0 >= 0 && a.y1 <= 510); if (i) assert.ok(a.y0 >= m[i - 1].y1); }); assert.ok(hud.tap({ x: 5, y: 500 }) && app.paused); hud.tap({ x: 150, y: (m[0].y0 + m[0].y1) / 2 }); assert.equal(app.paused, false); });
