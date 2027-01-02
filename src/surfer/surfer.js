// Surfer state machine and movement. No rendering, no DOM: tests drive it directly.
// While riding, position is x along the wave and f, the fraction of the way up the face (0 trough, 1 under the lip).
import { clamp, lerp, smooth, damp, wrap, noise1 } from '../config.js';
import { how } from './fall.js';
import { Goal } from './goal.js'; import { Flow } from './flow.js';
import { R_TIP, R_CREST } from '../wave/profile.js';
import { Weight } from './weight.js'; import { Soup } from './soup.js'; import { Combo, TRICKS, nameAir } from './tricks.js';
export const SIT = -.22; // waiting: side-on, turned a touch toward the beach so the face shows
const TEN = 1.3, w0 = s => s.wave.dir > 0; // seconds on the nose before the other foot comes up; backside, back to the wave
export const S = { FLOAT: 'Floating', PADDLE: 'Paddling', CATCH: 'Catching wave', POPUP: 'Pop-up', RIDE: 'Riding', TURN: 'Turning', PUMP: 'Pumping', BOTTOM: 'Bottom turn', TOP: 'Top turn', CUTBACK: 'Cutback', CARVE: 'Carving', BARREL: 'Barrel riding', FLOATER: 'Floater', AIR: 'Aerial', TRICK: 'Trick', LAND: 'Landing', WIPE: 'Wipeout', RECOVER: 'Recovery' };
const G = 9.8, LIFT = 9, DROP = .5; // LIFT: fastest the water carries a fallen surfer up (m/s). DROP: seconds to come down off a floater
// Catching: stick-only paddling effort; how early the pop-up opens and when the surfer stands up regardless (s); what each take-off gives you
const CRUISE = .8, POP_OPEN = .5, POP_AUTO = .42;
const DROPS = {
  perfect: { speed: 9, time: .34, balance: 1, score: 2.4, tag: ' (PERFECT!)' },
  good:    { speed: 7.8, time: .4, balance: 1, score: 1.4, tag: '' },
  early:   { speed: 6, time: .46, balance: .85, score: .8, tag: ' (EARLY)' },
  late:    { speed: 7.2, time: .42, balance: .7, score: 1.2, tag: ' (LATE)' },
  slow:    { speed: 7, time: .46, balance: .7, score: .6, tag: ' (SLOW)' },
};

export class Surfer {
  constructor(cfg, wave) {
    this.cfg = cfg; this.wave = wave; this.combo = new Combo(); this.events = []; this.p = {}; this.col = wave.col;
    this.x = 0; this.wz = 0; this.z = 0; this.y = 0; this.vx = 0; this.vz = 0; this.vy = 0; this.f = 0; this.speed = 0; this.heading = SIT; this.lean = 0; this.slope = 0; this.omega = 0;
    this.balance = 1; this.tube = 0; this.tubeTime = 0; this.t = 0; this.stroke = 0; this.momentum = 0; this.spin = 0; this.flip = 0; this.grab = null; this.rideTime = 0; this.crouch = 0; this.pump = 0; this.cause = '';
    this.duck = 0; this.board = null; this.slam = this.loft = 0; this.fade = 0; this.leaving = null; this.slide = null; this.gy = null; this.nose = 0; this.noseT = 0; this.weight = new Weight(); this.soup = new Soup(this); this.goal = new Goal(this); this.flow = new Flow(this); this.load = 0; this.whip = 0; this.spit = null; this.hand = 0; this.stats = { waves: 0, barrels: 0, bestBarrel: 0, airs: 0, wipeouts: 0 }; this.set(S.FLOAT);
  }
  set(s) { if (s !== this.state) { this.state = s; this.t = 0; } }
  emit(type, d = {}) { this.events.push({ type, ...d }); }
  get riding() { return this.mode === 'ride'; }
  get mode() { const s = this.state; return s === S.FLOAT || s === S.PADDLE ? 'water' : s === S.AIR || s === S.TRICK ? 'air' : s === S.WIPE ? 'tumble' : s === S.RECOVER ? 'recover' : s === S.CATCH || s === S.POPUP ? 'catch' : s === S.FLOATER ? 'floater' : 'ride'; }
  score(key, q = 1, extra = '') { const [n, p] = TRICKS[key], name = n + extra, pts = this.combo.add(name, p, q); this.emit('trick', { name, pts, mult: this.combo.mult }); this.goal.move(key, pts); this.flow.move(key, name); }
  get feel() { return this.wave.kind.feel || {}; }
  made(s) { if (!s || s.made) return; s.made = true; this.goal.run.made++; if (s.type === 'double') this.goal.run.jack++; this.score('made'); this.emit('made', { type: s.type }); } // did what this stretch of wave asks for

  update(dt, inp) { // inp: x (+ = down the line), y (+ = up), a/b held, aP/bP pressed this step
    this.t += dt; this.stick = [inp.x, inp.y]; if (this.slide && (this.slide.t += dt) > this.slide.T) this.slide = null; const c = this.wave.sample(this.x, this.col); this.age = c.age;
    const m = this.mode; this[m](dt, inp, c); if (!this.riding) this.soup.off(); if (!this.riding && this.mode !== 'catch') { this.weight.rest(dt); if (this.nose) this.nose = damp(this.nose, 0, 9, dt); }
    if (m !== 'water' && ['ride', 'air', 'floater', 'catch'].includes(this.mode)) { this.rideTime += dt; this.wz = this.wave.z + this.z; }
    this.flow.update(dt); this.goal.update(); if (m === 'ride' || m === 'floater') { const b = this.combo.update(dt); if (b) this.emit('bank', { pts: b }); }
    const inTube = m === 'ride' && this.covered; this.tube = damp(this.tube, inTube ? 1 : 0, inTube ? 4 : 5, dt); this.duck = Math.max(0, this.duck - dt);
  }

  // ---- in the water -------------------------------------------------------------------------
  water(dt, inp, c) {
    const P = this.cfg.surfer.paddle, mag = Math.min(1, Math.hypot(inp.x, inp.y)), w = this.wave; this.z = this.wz - w.z;
    const H = c.H, near = this.z > 0 && this.z < 3.4 * H && c.age > -5.5 && c.age < .4 && w.t > 2 && !this.letGo;
    this.power = Math.max(0, (this.power || 0) - dt); if (inp.aP) { this.powerStroke(); if (this.letGo && this.z > 14) this.letGo = false; } // changed your mind: paddle for it after all
    if (inp.bP && !this.passed && this.z > 5 && !this.letGo) { this.letGo = true; this.emit('letGo'); inp = { ...inp, bP: false }; } if (this.letGo && this.z > 0 && this.z < 1.2 * H && this.duck <= 0) { this.duck = 1.1; this.emit('duck'); }
    let dx = inp.x, dz = -inp.y; const gliding = this.passed && this.drop, going = !gliding && (mag > .15 || this.power > 0); // still on your feet for a moment as you go over the back
    this.turning = near && (going || this.momentum > .25);
    if (this.turning) { dx *= .55; dz = Math.abs(dz) + .6; } // swing the board round to go with it; momentum carries over
    if (going || this.turning) this.heading += wrap((mag > .15 || this.turning ? Math.atan2(-dz, dx) : this.heading) - this.heading) * (1 - Math.exp(-(this.turning ? 7 : 5) * dt));
    // the stick paddles steadily, tapping the button digs in harder, and the board glides when you stop
    const aim = mag > .15 ? mag * CRUISE : 0; this.momentum = damp(this.momentum, aim, aim > this.momentum ? 2.6 * P : this.power > 0 ? .15 : .4, dt);
    if (going) { this.set(S.PADDLE); this.stroke += dt * (5 + 4 * this.momentum + 5 * Math.min(1, this.power * 2)); } else if (this.t > .3) { this.set(S.FLOAT); if (!this.turning) this.heading += wrap(SIT - this.heading) * (1 - Math.exp(-1.3 * dt)); }
    const v = Math.min(this.momentum * 3.5 * P, this.turning ? w.speed * .47 : 99); this.vx = Math.cos(this.heading) * v; this.vz = -Math.sin(this.heading) * v; this.speed = v;
    if (this.vz < 0 && !this.passed) this.vz *= smooth(-5, -.5, this.wz - w.breakZ);  // the lineup holds you: paddling further out only meets the wave before it stands up
    this.x += this.vx * dt; this.wz += this.vz * dt; this.z = this.wz - w.z; { const y = this.letGo && !this.passed ? w.floorY(c, this.z, this.y) : w.surfaceY(c, this.z); /* diving under it: stay below the lip, not on top of it */ const from = gliding && this.gy !== null ? this.gy : this.y; this.y = this.gy = this.passed || this.letGo ? from + clamp(y - from, -LIFT * dt, LIFT * dt) : y; } if (this.passed) this.ease(dt); else this.drop = null;
    const slope = clamp((w.surfaceY(c, this.z - .3) - w.surfaceY(c, this.z + .3)) / .6, -1.2, 1.2); this.pitchTo = gliding ? .15 : slope;
    if (inp.bP && this.duck <= 0) { this.duck = 1.1; this.emit('duck'); }
    // how hard you must be paddling for the wave to pick you up: a steep wave takes anyone, a fat shoulder almost nobody
    this.need = clamp(lerp(1.05, .3, smooth(-3.6, -1.6, c.age)) - this.cfg.surfer.forgiving * .1, .15, 1);
    if (w.t < 2 || this.passed) return; // once it has gone by, or you have left it, this wave cannot touch you
    if (this.z < 0) { if (!this.passed) { this.passed = true; if (this.letGo) this.emit('let'); else this.emit('miss', { why: c.age < -2.4 ? 'TOO FAR OUT ON THE SHOULDER' : 'NOT ENOUGH PADDLE' }); } return; }
    if (this.z < 1.75 * H && c.age > -3.6 && c.age < .12 && this.turning && this.momentum * Math.sqrt(P) > this.need) { this.takeoff(c); return; }
    const broken = c.age > (c.hollow > .5 ? .35 : .9);
    if (broken && !this.letGo && this.z < 1.45 * H && c.H > 1 && this.duck <= 0) this.wipe('TOO DEEP! CAUGHT INSIDE');
  }
  powerStroke() { this.power = .45; this.momentum = Math.min(1, this.momentum + .24); this.stroke += .5; this.emit('stroke'); }
  takeoff(c) {
    let i = 12; while (i < 36 && c.Z[i] > this.z) i++; this.f = clamp(c.S[i] / c.L, .2, .85);
    const p = this.wave.pointOn(c, this.f * c.L, this.p); this.lag = this.z - p.z; // eased out, so the wave picks you up rather than snapping you onto it
    this.weight.reset(); this.soup.reset(); this.speed = 2 + this.momentum * 3; this.balance = 1; this.rideTime = 0; this.tubeTime = 0; this.combo.reset(); this.goal.reset(); this.flow.reset(); this.load = this.whip = 0; this.loading = false; this.nose = this.noseT = 0; this.seg = null; this.stats.waves++; this.turnDir = 0; this.turnAcc = 0; this.low = 0; this.warned = false; this.drop = null; this.outT = 0; this.lean = 0; this.skid = null; this.fade = 0; this.puff = 1; this.faded = false; this.driveT = this.pump = 0; this.leaving = null; this.slide = null; this.door = null; this.stepT = -9; this.above = 0; this.lay = this.coffin = this.coffinT = this.flat = this.pig = 0; this.backT = 0;
    this.popT = clamp(-.6 - c.age, .7, 1.5); this.popped = null; this.set(S.CATCH); this.emit('catch');  // popT: the moment to jump up, as the wave stands under you
  }
  // Prone on the wave: seconds from the perfect moment to stand (negative = still to come), and how wide "perfect" is
  get popOff() { return this.t - this.popT; }
  get perfect() { return .1 + .12 * this.cfg.surfer.forgiving; }
  catch(dt, inp, c) {
    const T = this.cfg.surfer.speed;
    if (this.state === S.CATCH) { // lifted up the face, still paddling
      this.stroke += dt * 11; this.heading = damp(this.heading, -1.15, 5, dt); this.speed = damp(this.speed, 5.2 * T, 1.6, dt);
      this.f = damp(this.f, .74, 1.9, dt); this.x += (Math.cos(this.heading) * this.speed + inp.x * 1.2) * dt; this.place(c, dt);
      if (c.age > .5) return this.wipe('TOO DEEP! PITCHED BY THE LIP');
      if (inp.aP && this.popOff > -POP_OPEN) this.pop(inp); else if (inp.aP) this.powerStroke(); else if (this.popOff > POP_AUTO) this.pop(inp);
      return;
    }
    const W = this.weight, k = this.cfg.ride.weight; W.step(dt, this, inp, true); if (W.under) return this.wipe('NOSE DIVE'); // you can lean on it from the moment your feet land
    const q = DROPS[this.popped]; if (this.t > q.time) { this.set(S.RIDE); this.first = 1; this.firstT = 0; this.balance = q.balance; this.score('drop', q.score, q.tag); }
    this.speed = damp(this.speed, q.speed * T * (this.feel.drop || 1), 4.5, dt);
    { const h = this.heading; this.heading = damp(h, this.f < .3 ? 0 : -.66 - (W.on ? .3 * k * Math.max(0, -inp.y) : 0), 5, dt); this.omega = (this.heading - h) / dt; } this.x += Math.cos(this.heading) * this.speed * dt; this.f = clamp(this.f + Math.sin(this.heading) * this.speed * dt / c.L * .75, .16, .9); this.place(c, dt);
  }
  pop(inp) { this.weight.hold(inp.x, inp.y); const d = this.popOff; this.popped = Math.abs(d) <= this.perfect ? 'perfect' : d >= POP_AUTO ? 'slow' : Math.abs(d) <= this.perfect + .16 ? 'good' : d < 0 ? 'early' : 'late'; this.set(S.POPUP); this.emit('pop', { q: this.popped }); }
  place(c, dt) { const p = this.wave.pointOn(c, this.f * c.L, this.p); this.z = p.z; this.y = p.y; if (this.lag) { this.lag = this.mode === 'catch' && Math.abs(this.lag) > .01 ? damp(this.lag, 0, 4, dt) : 0; if (this.lag) { this.z += this.lag; this.y = this.wave.nearY(c, this.z, p.y); /* under a lip that is already throwing they are on the face, not on top of it */ } } this.slope = clamp(Math.atan2(p.ty, -p.tz), 0, 1.45); }

  // ---- on the face --------------------------------------------------------------------------
  ride(dt, inp, c) {
    if (this.leaving) return this.leave(dt, inp, c);
    if (this.skid) { const k = Math.min(dt, this.skid.t); this.speed += this.skid.dv * k / .2; if ((this.skid.t -= dt) <= 0) this.skid = null; } // a rough landing scrubs the speed off through the skid
    const K = this.cfg.surfer, w = this.wave, F = this.feel, closeA = w.prof.closeAge, hollow = c.hollow > .45, seg = w.segAt(this.x), foam = w.foamAt(this.x), y0 = this.y, z0 = this.z, was = this.spot; this.place(c, dt); this.spot = { y: this.y, z: this.z, t: w.t }; /* a jump is from spot to spot: measured from a surfer still sliding, the slide would start over every frame and never end */ if ((this.t > dt || was && w.t - was.t < dt * 1.6) /* still riding, even if the pose has just changed */ && Math.hypot(this.y - (this.drop && was ? was.y : y0), this.z - (this.drop && was ? was.z : z0)) > .3) { const y = this.y, z = this.z; this.y = y0; this.z = z0; this.from(y, z, .25); this.y = y; this.z = z; } // where the wave folds over itself, slide, never pop
    this.seg = seg;
    const fz = this.z; this.ease(dt);
    const soup = this.soup.step(dt, inp, c), surge = this.soup.surge > 0; if (!this.riding || this.passed) return; if (soup) inp = { ...inp, a: false, aP: false, b: false }; // it has you: thumbs are for tapping out
    this.leaveUp = inp.y > .35 && (this.warned || !!inp.b && c.age < .95); // asked to go over the top and out
    this.covered = hollow && c.age > .42 && c.age < closeA + .3 && this.f < (this.cfg.ride.tube && this.covered && !this.leaveUp ? 1 : .82); // up by the lip is still inside it, unless they mean to leave over the top
    const bw = this.weight, wk = this.cfg.ride.weight; const falling = this.first > .5 && this.heading < -.2; bw.step(dt, this, inp, falling); if (bw.under && falling) return this.wipe('NOSE DIVE');
    this.ollie(dt, inp, c);
    // steering: the stick points where the board should go; let go and the surfer trims by themselves
    const mag = Math.hypot(inp.x, inp.y); let want, auto = mag < .22;
    if (auto) want = clamp(((this.covered ? .36 : .5) - this.f) * (this.covered ? lerp(2.6, .7, Math.min(1, this.cfg.ride.tube)) : 2.6), -.6, .55); else want = Math.atan2(inp.y, inp.x);
    // The first bottom turn: ride the drop down to the trough, then lean into one long arc out of it. The stick can call it early; it still starts as a lean, not a spin.
    const first = this.first > 0; if (first) { this.firstT += dt; if (this.f < .4 || !auto && this.firstT > .2 || c.age > .25 || this.firstT > 1.1) this.first = Math.min(this.first, .99); if (this.first < 1) this.first -= dt / 1.1; if (this.first === 1) want = Math.min(-.62 - (bw.on ? .3 * wk * Math.max(0, -inp.y) : 0), this.heading); else if (auto || inp.y > -.3 && this.f < .42) want = Math.max(auto ? .42 : want, .42); } // and it lifts you back up to mid-face
    if (soup) { want = clamp(want, -.7, .9) + .4 * (1 - this.soup.grip) * Math.sin(w.t * 9); auto = false; } else if (surge) { want = clamp(want, -.3, .35); auto = false; } // bucking about; then straight for daylight
    if (this.covered && !auto && !(this.warned && inp.y > .35)) want = clamp(want + (this.cfg.ride.tube && Math.abs(inp.y) < .3 && inp.x > .3 ? clamp((.42 - this.f) * .5, -.5, .5) : 0), -.8, .8); // pointing down the line only helps a little: holding the middle is up to them. As it shuts down you can punch out through the back
    // hold PUMP and the legs load up like a spring; let go at the lip and it all comes out through the fins
    const Pw = this.cfg.ride.power; if (inp.aP && Pw) this.loading = true; if (!Pw || this.covered || this.nose > .4) { this.loading = false; this.load = 0; }
    if (this.window) { this.late = .22; this.lateF = this.f; } else this.late = Math.max(0, (this.late || 0) - dt); // thumbs are a moment behind eyes
    this.lay = Math.max(0, (this.lay || 0) - dt); if (this.loading) this.backT = inp.x < -.35 && -inp.x > Math.abs(inp.y) * .8 ? .22 : Math.max(0, (this.backT || 0) - dt); this.lie(dt, inp, mag, w, c);
    if (this.loading) { if (inp.a) this.load = Math.min(1, this.load + dt / .55); else { this.loading = false; if (this.flat > .35) this.flat = 0; else if (this.load > .4) this.release(this.load, c, Pw, inp); this.load = 0; if (!this.riding) return; } }
    if (this.whip > 0) { this.whip -= dt; want = -1.05; auto = false; } else if (this.kick) { want = clamp(this.heading, .6, 1.35); auto = false; } // they have let go to pop: the board keeps running up at the lip
    this.aim = auto ? null : wrap(want - this.heading); // only the eyes and shoulders use this: they go first
    let d = wrap(want - this.heading); if (Math.abs(d) > 2.9 && this.turnDir) d = Math.abs(d) * this.turnDir; if (this.f < .2 && d < 0 && Math.abs(want) > 1.6 && this.heading < 1.5) d = -d; if (this.f < .2 && d > 0 && Math.abs(want) < 1.6 && this.heading < -1.6) d -= 2 * Math.PI; // no room to turn back through the trough: go round by way of the face, whichever way they are coming home
    if (w.segs.length && this.f > .9 && d > 0 && Math.abs(want) > 1.6 && this.heading < .6) d = -d; // nor up through the crest: come round by dropping down the face
    if (this.f > .8 && d < 0 && Math.abs(want) < 1.3 && Math.abs(this.heading) > 2.5) d = -d; // coming home from a cutback up by the lip: carve down and round, or the lip holds you there
    const hang = w.kind.nose && inp.b && inp.y <= .35 && c.age < .8; this.nose = damp(this.nose, hang ? 1 : 0, 4.5, dt); const maxW = (auto ? 2.6 : 4.9) * K.turn * (F.turn || 1) * (1 - .55 * this.nose) * (.55 + .45 * smooth(2, 7, this.speed)) * (this.whip > 0 ? 1.9 : 1) * (first ? lerp(1, .34, smooth(.3, 1, this.first)) : 1) * (wk ? lerp(1, .5 + .5 * bw.push, Math.min(1, wk)) : 1), om = clamp(d * 9 * K.turn, -maxW, maxW);
    this.omega = damp(this.omega || 0, om, first ? 7 : 13, dt); this.heading = wrap(this.heading + this.omega * dt); { const flat = this.omega / (first ? 3 : 4.5); this.lean = damp(this.lean, clamp(lerp(flat, Math.atan(this.omega * this.speed / 21) / 1.02, Math.min(1, wk)), -1, 1), 10, dt); } // over far enough to balance the turn: faster or tighter means further
    const up = Math.sin(this.heading), along = Math.cos(this.heading), sinS = Math.sin(this.slope), power = smooth(-4.6, -1, c.age) * (c.age > .6 && !hollow ? .6 : 1);
    // speed: wave power on the steep part, gravity up and down the face, drag, scrub from hard turns
    let acc = (1.7 + 5.6 * sinS * power) * K.speed - G * .42 * K.gravity * (F.fall || 1) * sinS * up - .078 * (F.drag || 1) * this.speed * this.speed / K.speed;
    const rise = w.rise; if (rise && !soup) acc += rise > 0 ? 2.4 * rise : .8 * rise; // a surging wave lifts and shoves, then lets you down
    const chop = w.cfg.wave.chop; if (chop) { acc -= chop * (.5 + 1.6 * Math.max(0, Math.sin(this.x * 1.5 - w.t * 2.7))); this.balance -= chop * .1 * Math.min(1, this.speed / 9) * dt; } // bumps knock the speed off
    if (w.segs.length) acc -= Math.max(0, this.speed * along - w.peelAt(this.x) * .8) * 1.6 * smooth(-2.4, -4.6, c.age); // out on the flat shoulder the board bogs, and the curl comes back to you
    acc -= Math.abs(this.omega) * this.speed * .045 * (1 + wk * (.8 * bw.slip - .1 * smooth(-2.6, -1.2, c.age))); if (wk) { const run = bw.set - .75; acc += wk * (1.3 * run * (run > 0 ? smooth(-2.6, -1.2, c.age) : 1) * Math.max(0, along) - bw.press * this.speed * .35); this.balance -= wk * bw.press * .45 * dt; } // weight in the right place runs; a buried nose is a brake
    if (along < 0) acc -= 1.2;
    if (this.f < .3 && this.omega > 1 && this.speed > 5) acc += 5 * K.speed;                          // driving off the bottom
    if (!soup && !surge && w.segs.length && !hollow && c.age > 1.1 && (inp.x > .5 || auto) && along > .5) acc += Math.max(0, Math.min(w.cfg.wave.peelSpeed, w.peelAt(this.x)) * (this.driveT > 0 ? 1.45 : 1.22) - this.speed) * 1.8; // whitewater shoves you along: point down the line, pump, and you can beat it back to the face
    this.stall = inp.b && !hang; if (hang) { acc = (this.run * (1 + .1 * clamp(c.age + .6, -1, 1)) / Math.max(.6, along) - this.speed) * 1.5; this.hang(dt, c); } else { if (this.noseT) this.hopOff(); } if (this.stall) acc -= (2.2 + this.speed * .55) * (inp.y > .35 && !this.covered ? .35 : 1); // stall and climb: enough left to get over the back
    if (this.warned && inp.y > .35 && up > .5) acc += Math.max(0, 5.2 - this.speed) * 6; // it is shutting down and you are doing as you were told: always enough to make it over
    this.pump = Math.max(0, this.pump - dt); this.driveT = Math.max(0, (this.driveT || 0) - dt); this.crouch = damp(this.crouch, inp.b || this.covered || this.load > .15 ? 1 : clamp(Math.abs(this.lean) * .8 + (this.pump > .16 ? .7 : 0), 0, 1), 11, dt);
    if (inp.aP && this.pump <= 0) { this.pump = .34; this.driveT = .75; const good = sinS * (this.covered ? .8 : 1); this.speed += (.5 + 1.0 * good) * K.speed * (F.pump || 1) * (1 + .9 * Math.max(0, rise)) * (this.speed > 11 * K.speed ? .25 : 1); if (this.fade > 0) { this.fade = Math.max(0, this.fade - .3 * this.puff); this.puff *= .93; } this.emit('pump', { good }); }
    if (this.flow.v) acc += this.flow.v * 1.15 * this.flow.on * smooth(-3.4, -1.6, c.age) * Math.max(0, along); // in the zone the board just goes
    this.hand = damp(this.hand, this.covered && inp.b && this.cfg.ride.tube ? 1 : 0, 8, dt);
    if (this.covered) acc += (Math.min(9, w.peelAt(this.x)) * (this.driveT > 0 ? 1.24 : inp.x > .5 ? (this.cfg.ride.tube ? .95 : .99) : this.cfg.ride.tube ? lerp(.83, .86 - .1 * closeA, Math.min(1, this.cfg.ride.tube)) : .83) + (inp.b ? -2.2 : 0) - this.speed) * 2.6;        // the tube carries you if you hold a line
    { const pl = Math.min(w.cfg.wave.peelSpeed * 1.3, w.peelAt(this.x)); if (soup) acc = (pl * (.78 + .26 * this.soup.grip) / Math.max(.5, along) - this.speed) * 3; else if (surge) acc = Math.max(acc, (Math.min(14.5, pl * 1.95) - this.speed) * 5); } // dragged back while it has you, fired out when you win
    if (this.door && !this.door.out && !soup && along > 0) acc = Math.max(acc, (Math.min(w.cfg.wave.peelSpeed, w.peelAt(this.x)) * (this.driveT > 0 ? 1.62 : 1.3) - this.speed) * 3); // under the peak the whole wave is behind you: pump and it fires you through
    this.speed = Math.max(this.covered && this.cfg.ride.tube ? 2.2 : .4, this.speed + acc * dt); /* the tube never lets you stop: hang back and you slide into the foam ball */ this.x += along * this.speed * dt; this.f += up * this.speed * dt / c.L * (this.covered && this.cfg.ride.tube && up > 0 && !this.leaveUp ? lerp(1, .5, smooth(.56, .72, this.f)) : 1); /* the wall overhangs up there: slow going, time to think again */ if (this.covered && !this.leaveUp) this.f += this.draw * dt;
    if (this.f < .1) { this.f = .1; if (up < 0) { this.heading = wrap(this.heading + wrap((along >= 0 ? 0 : Math.PI) - this.heading) * (1 - Math.exp(-9 * dt))); /* the short way round */ this.speed *= Math.exp(-.35 * dt); } }
    if (!this.warned && w.end - this.x < Math.max(34, this.speed * 3.8) * (w.kind.warn || 1)) { this.warned = true; this.emit('closeout'); }
    // the lip
    const over = inp.y > .35 && (this.warned || inp.b); // going up and over: any time once the closeout is called, or with stall held
    if (this.f > (over || foam && inp.y > .35 ? .93 : .985)) {
      const vy = up * this.speed;
      const ramp = seg?.type === 'ramp', last = w.kind.finish && this.warned && !inp.b;
      if (last && vy > .5 && c.age < 1) return this.launch(c, Math.max(vy, 4.6), true);
      if (foam && vy > .4 && c.age > -.4 && c.age < 3.9) { this.skate(); this.over = foam; this.topY = c.Y[R_CREST]; this.topZ = c.Z[R_CREST]; this.floatRow = R_CREST; this.from(this.topY + .1 + .07 * c.H, this.topZ + .25, .45); this.emit('spray', { big: 1 }); return; }
      if (over && (vy > .2 || this.pinned > .12) && c.age < (this.warned ? closeA + .25 : .95)) return this.exit(true);
      if (c.age < (ramp ? .7 : .22) && (vy > (ramp ? 1.8 : w.kind.nose ? 4.8 : 3.1) || ramp && this.pinned > .3 && this.speed > 3) && this.t > .02) return this.launch(c, ramp ? Math.max(3.4, vy) * 1.16 : vy);
      if (c.age >= .1 && c.age < 1 && vy > 2.2) { this.skate(); this.over = null; this.floatRow = R_CREST; this.from(c.Y[R_CREST] + .05, c.Z[R_CREST], .38); this.emit('spray', { big: 1 }); return; }
      if (!w.segs.length && c.age < -.5 && vy > 1 && this.speed < 5.5) return this.exit(true);
      this.f = .985; this.heading = wrap(this.heading + wrap((along >= 0 ? -.35 : Math.PI + .35) - this.heading) * (1 - Math.exp(-11 * dt))); this.hitLip = .4; this.pinned = inp.y > .35 ? (this.pinned || 0) + dt : 0; // sat on the lip still asking to go up
    } else this.pinned = 0;
    this.hitLip = Math.max(0, (this.hitLip || 0) - dt);
    this.turns(dt, c);
    if (w.kind.chase && !this.covered) { const L = w.ledge(c), side = L < 0 ? 0 : this.f > L + .03 ? 1 : this.f < L - .03 ? -1 : this.above; if (this.above > 0 && side < 0 && up < -.3 && this.speed > 5.5 && !this.drop && this.rideTime - (this.stepT || -9) > 2.5) { this.stepT = this.rideTime; this.drop = { y: 0, z: 0, t: 0, T: .36, hop: .42 }; this.balance -= .05; this.score('step', clamp(this.speed / 9, .6, 1.5)); this.emit('spray', { big: 1 }); } this.above = side; } // off the top wave onto the one beneath: the board leaves the water for a moment
    // barrel
    if (this.covered) { if (!this.tubeTime) { this.emit('barrelIn'); if (this.door && !this.door.out) this.turnAcc = this.back = 0; } this.inTube(dt, c, closeA); this.outT = 0; this.tubeTime += dt; this.goal.run.tube += dt; if (this.tubeTime > .8 && (seg?.type === 'barrel' || seg?.type === 'double')) this.made(seg); if (!this.cfg.ride.tube) this.balance -= Math.max(0, Math.abs(this.f - .4) - .24) * 3.2 * dt * (1.4 - K.forgiving); if (!this.riding) return; this.combo.timer = Math.max(this.combo.timer, 1.5); }
    else if (this.door && !this.door.out && this.tubeTime > .35 && this.x > w.peak + 4 && !foam && !soup && c.age < 1.2) { if ((this.outT += dt) > .12) this.barrelOut(true); } // daylight on the far side
    else if (this.tubeTime && c.age < .4 && ((this.outT += dt) > 1 || c.age < -.5)) this.barrelOut(true); // properly clear of the lip
    // danger
    if (hollow && c.age > closeA + .25) return this.wipe(this.warned && this.cfg.ride.tube ? 'SWALLOWED AS IT CLOSED OUT' : this.tubeTime ? 'SWALLOWED BY THE BARREL' : 'CAUGHT IN THE WHITEWATER');
    if (this.cfg.ride.foam && !hollow) { if (c.age > 4.4 && !soup && !surge && !this.soup.wet) return this.wipe('CAUGHT IN THE WHITEWATER'); } // soup.js does the rest
    else if (!hollow && c.age > (w.segs.length ? 1.25 : .9)) { this.balance -= dt * (foam ? .58 : w.segs.length ? .5 + .25 * (c.age - 1.25) : .55 + .5 * (c.age - .9)); this.speed *= Math.exp(-.5 * dt); if (c.age > (foam ? 4.4 : 3.4)) return this.wipe('CAUGHT IN THE WHITEWATER'); }
    if (!this.cfg.ride.tube && hollow && (!w.segs.length || c.hollow > .85) && c.age > .55 && fz > c.Z[R_TIP] - .25) return this.wipe('LIP ON THE HEAD');
    if (Math.abs(this.omega) > 3.6 * Math.max(1, F.turn || 1) && this.speed < 3.4) this.balance -= dt * 1.1;
    if (this.runningOut(dt, c, along)) return;
    this.low = this.speed < 1.6 ? this.low + dt : 0;
    if (this.low > .9) return c.age < -1.5 ? this.runOut() : this.wipe('RAN OUT OF SPEED');
    if (c.age < -6.5 || c.H < 1.2) return this.runOut();
    this.balance = Math.min(1, this.balance + (this.covered && this.cfg.ride.tube ? .2 : .38) * dt); if (this.balance <= 0) return this.wipe(this.covered && this.edge.k > .1 ? this.edge.cause : 'LOST BALANCE');
    // presentation state
    const w2 = Math.abs(this.omega); let s = S.RIDE;
    if (this.covered) s = S.BARREL; else if (this.pump > .05) s = S.PUMP; else if (w2 > 1.2) s = along < -.1 ? S.CUTBACK : this.f < .34 && this.omega > 0 ? S.BOTTOM : this.f > .66 && this.omega < 0 ? S.TOP : w2 < 2.4 ? S.CARVE : S.TURN;
    if (this.state === S.LAND && this.t < .3) s = S.LAND; if (s !== this.state) this.set(s);
    if (w2 > 1.4 && this.speed > 4) this.emit('spray', { k: w2 * this.speed / 40 });
  }
  // Past the end of the rideable wall there is nothing left to push you. It fades over a few seconds, with fair warning; turning back to the curl
  // brings it back, and pumping buys time, each pump a little less than the last.
  runningOut(dt, c, along) {
    const k = this.cfg.ride.runout, w = this.wave; if (!k || this.covered) { this.fade = 0; return false; }
    const weak = this.rideTime < 5 ? 0 : Math.max(smooth(-2.9, -4.3, c.age), smooth(.5, .28, c.H / (w.cfg.wave.height * w.size))), back = along < -.1 || c.age > this.ageWas + dt * .25; this.ageWas = c.age;
    if (weak < .1) { this.fade = Math.max(0, this.fade - dt); this.puff = Math.min(1, this.puff + .4 * dt); }
    else if (along < -.1) this.fade = Math.max(0, this.fade - .5 * dt); // heading home
    else if (this.driveT <= 0 || this.puff < .6) this.fade += .3 * k * (w.kind.runout || 1) * weak * (back ? .6 : 1) * dt;
    if (this.fade > .3 && !this.faded) { this.faded = true; this.emit('fading'); } else if (this.fade < .05) this.faded = false;
    if (this.fade < 1) return false; this.runOut(); return true;
  }
  runOut() { // how it lets you go depends on how you are riding: popped off with speed, dumped when you are barely moving or mid-wobble, otherwise it just slides away beneath you
    const v = this.speed, pk = this.run, how = this.balance < .5 || v < 2.6 || Math.abs(this.omega) > 2.6 && v < 5 ? 'flop' : v > Math.max(4.6, pk * 1.02) || this.stick[1] > .4 && v > 3.2 ? 'pop' : 'drift';
    this.hopOff(); this.load = 0; this.loading = false; this.whip = 0; this.leaving = { how, t: 0, f: this.f, T: (how === 'pop' ? .55 : how === 'flop' ? .5 : 1) + (1 - this.f) * (how === 'pop' ? .5 : .9), h: this.heading }; this.turnDir = 0; this.turnAcc = 0; this.emit('leaving', { how });
  }
  leave(dt, inp, c) { // the wave rolls on underneath: up the face you go, and over the back
    const L = this.leaving, k = Math.min(1, (L.t += dt) / L.T), up = L.how === 'pop' ? .95 : .55; this.covered = false; this.pump = 0; this.speed = damp(this.speed, L.how === 'pop' ? 5 : 1.6, 1.3, dt);
    this.f = lerp(L.f, .985, L.how === 'pop' ? k * k * (3 - 2 * k) : smooth(0, 1, k)); const h = this.heading; this.heading = damp(h, up, 5, dt); this.omega = damp(this.omega, (this.heading - h) / dt, 9, dt); this.lean = damp(this.lean, L.how === 'flop' ? .5 * Math.sin(L.t * 15) * k : clamp(this.omega / 5, -.4, .4), 9, dt); this.crouch = damp(this.crouch, L.how === 'pop' ? 1 - k : .35 + .3 * k, 9, dt);
    this.x += Math.cos(this.heading) * this.speed * dt; this.place(c, dt); this.ease(dt); if (this.state !== S.RIDE) this.set(S.RIDE);
    if (L.how === 'flop') this.balance = Math.min(this.balance, 1 - .9 * k); if (k < 1) return;
    if (L.how === 'flop') { this.leaving = null; return this.wipe('FLOPPED OFF THE SHOULDER'); } this.leaving = null; this.exit(false, L.how);
  }
  get run() { return Math.min(this.wave.peelAt(this.x), this.wave.cfg.wave.peelSpeed * 1.3); } // how fast the wave is moving along here, not counting the rush at the very end when it all folds at once
  get window() { return this.f > .7 || this.f < .3; } // where letting go of a loaded turn pays
  // A longboard has room to lie down on: wound up, hands still and nothing going on, they stretch out on their back until you let go
  lie(dt, inp, mag, w, c) {
    const ok = w.kind.nose && this.loading && inp.a && this.load >= 1 && mag < .22 && this.f > .22 && this.f < .72 && c.age < .6 && !this.soup.on && !this.warned && this.balance > .3; this.flat = ok ? (this.flat || 0) + dt : this.flat && inp.a ? 0 : this.flat; const on = ok && this.flat > .35;
    this.coffin = damp(this.coffin || 0, on ? 1 : 0, on ? 5 : 8, dt); if (on && this.coffin > .7) { this.coffinT += dt; this.combo.timer = Math.max(this.combo.timer, 1.5); this.balance -= (.43 + .07 * this.coffinT) * dt; } // cosy, but nobody is steering
    else if (!on && this.coffinT) { const t = this.coffinT; this.coffinT = 0; if (t > .5) this.score('coffin', .7 + t * .6, ' ' + t.toFixed(1) + 'S'); }
  }
  // Let go of a wound-up turn. Thumb forward it is power: a hit at the lip, a layback on the face. Thumb pulled back the fins let go: a tailslide at the lip, a flat spin on the face
  release(k, c, P, inp) {
    const f = this.window || !this.late ? this.f : this.lateF, back = this.backT > 0 && this.speed > 4.5; this.backT = 0; const turnT = Math.sign(this.omega || 0);
    if (back && f >= .3 && !(this.warned && inp.y > .35)) { const lip = f > .7, q = .55 + .5 * k + .25 * smooth(5, 10, this.speed); if (this.greedy(k * (lip ? 1 : .85), c)) return; this.slide = lip ? { a: 1.5, b: 0, t: 0, T: .7, out: true } : { a: 2 * Math.PI, b: 0, t: 0, T: .8 }; if (lip) this.whip = .3; this.speed *= lip ? .95 : .86; this.balance -= .12; this.score(lip ? 'tailslide' : 'spin', q); this.emit('hit', { q: .8 * q * P }); this.emit('spray', { big: 1 }); return; }
    if (f >= .3 && f <= .7) { if (Math.abs(this.omega || 0) < .8 || this.speed < 4.5) return; if (this.greedy(k * .7, c)) return; this.lay = .85; this.speed += .5 * P * k; this.score('layback', .6 + .45 * k + .25 * smooth(5, 10, this.speed)); this.emit('hit', { q: .7 * k * P }); this.emit('spray', { big: 1 }); return; } // leaning right back into the wall, mid-carve
    if (f > .7 && !(this.warned && inp.y > .35)) { const q = k * smooth(.66, .9, f) * (.6 + .4 * smooth(-3, -.8, c.age)) + .15; this.whip = .3; if (this.greedy(k, c)) return; this.speed += .9 * P * q; this.score('power', .5 + q, q > .85 ? ' (PERFECT!)' : ''); this.emit('hit', { q: Math.min(1.2, q) * P }); }
    else if (f < .3) { this.speed += 1.9 * k * P; this.driveT = .9; this.emit('drive', { q: k }); } // springing off the bottom: speed for the next hit
  }
  // Every big hit at the lip costs some balance, more where it is already throwing. One is always fine; hit after hit without settling and it throws you
  hitCost(k, age) { return this.cfg.ride.risk * k * lerp(.34, .72, smooth(-1.4, -.1, age)) * lerp(1.2, .8, this.cfg.surfer.forgiving); }
  get rash() { return this.f > .6 && this.hitCost(this.load, this.age) * 1.1 >= this.balance - .04; } // letting go now would throw you
  greedy(k, c) { if (!this.cfg.ride.risk) return false; this.balance -= this.hitCost(k, c.age); if (this.balance > 0) return false; this.wipe('TOO GREEDY! THROWN BY THE LIP'); return true; }
  // The tube is never still: the face sucks you up toward the lip, then the ceiling presses you down toward the trough, in slow swings you can feel coming.
  // Harder the longer you stay and the deeper you sit. A hand in the wall steadies you, at the price of sliding back
  get draw() { const T = this.cfg.ride.tube, t = this.tubeTime; if (!T || !this.covered || this.passed) return 0; return T * .21 * (this.wave.kind.tube || 1) * clamp(noise1(t * .62 + Math.abs(this.wave.seed) * 31 + this.stats.barrels * 7.7) * 1.7, -1, 1) * smooth(.1, .8, t) * (1 + .45 * smooth(1, 8, t) + .35 * this.depth) * (1 - .5 * this.hand); }
  get depth() { const e = this.wave.prof.closeAge; return smooth(.45, e + .1, this.age); } // 0 at the mouth of the tube, 1 with the foam ball at your heels
  inTube(dt, c, closeA) { // the deeper you sit the more it pays, the tighter the line, and every so often the tube breathes out
    const T = this.cfg.ride.tube; if (!T) return; const deep = this.depth; if (!this.tubeTime) { this.deep = this.deepT = this.sweetT = this.inT = 0; this.spit = { t: 2 + (Math.abs(this.wave.seed) * 7.3 + this.stats.barrels) % 1 * 1.2 }; }
    if (this.hand > .5 && w0(this)) this.pig = (this.pig || 0) + dt; this.deep = (this.deep || 0) + (deep + .25 * this.hand) * dt; this.balance += this.hand * .3 * dt; // fingers in the wall steady you
    const E = this.edge; this.inT = this.outT ? 0 : (this.inT || 0) + dt; const on = this.wave.kind.chase ? smooth(.35, 1.3, this.inT) : Math.min(1, this.inT * 2.5); /* a double-up throws out of nowhere: time to get down off the top wave */ if (E.k < .1) this.sweetT += dt; if (E.which === 'deep') this.deepT += dt; // a moment to settle in before any of it bites
    if (E.which === 'high' && this.f > .9 && this.inT > (this.wave.kind.chase ? .95 : .45)) return this.wipe(E.cause);
    this.balance -= T * on * E.k * { high: 1.95, low: 1.7, deep: this.driveT > 0 ? .5 : 1.8 }[E.which || 'low'] * lerp(1.25, .85, this.cfg.surfer.forgiving) * dt; // pumping for daylight is the way out of the deep end
    const p = this.spit; p.t -= dt; if (!p.warned && p.t < 1.5) { p.warned = true; this.emit('spitWarn'); }
    if (p.t <= 0) { const out = deep < .5; this.emit('spit', { out }); if (out) { this.speed += 2.5; this.score('spat', .7 + .3 * T); } else this.balance = Math.max(.12, this.balance - .35 * T); p.t = 3.6; p.warned = false; }
  }
  // Inside there is one place to sit: mid-face, clear of the foam ball. k: how far out of it they are, 0 in the sweet spot, 1 about to pay for it
  get edge() {
    const T = this.cfg.ride.tube; if (!T || !this.covered) return { k: 0, which: '', cause: '' };
    const q = .05 * Math.min(1, T) * smooth(2, 8, this.tubeTime), high = this.leaveUp ? 0 : smooth(.55 - q, .74 - q, this.f), low = smooth(.29 + q, .15 + q, this.f), deep = smooth(.52, .88, this.depth) /* and it closes in around you the longer you stay */, k = Math.max(high, low, deep);
    return k <= 0 ? { k: 0, which: '', cause: '' } : k === high ? { k, which: 'high', cause: 'TOO HIGH! OVER THE FALLS' } : k === deep ? { k, which: 'deep', cause: this.warned ? 'SWALLOWED AS IT CLOSED OUT' : 'TOO DEEP! SWALLOWED BY THE BARREL' } : { k, which: 'low', cause: 'TOO LOW! LIP ON THE HEAD' };
  }
  from(y, z, T) { this.drop = { y: this.y - y, z: this.z - z, t: 0, T }; } // about to be placed at y,z: glide there instead
  ease(dt) { const q = this.drop; if (!q) return; const k = 1 - smooth(0, q.T, q.t += dt); this.y += q.y * k; this.z += q.z * k; if (q.hop) this.y += q.hop * Math.sin(Math.PI * Math.min(1, q.t / q.T)); if (k <= 0) this.drop = null; }
  barrelOut(clean) { // clean: rode out of the end of it. From behind the foam ball that is a trick of its own
    const t = this.tubeTime, deep = t ? (this.deep || 0) / t : 0; this.tubeTime = 0; this.spit = null; if (t > .35) { this.stats.barrels++; this.stats.bestBarrel = Math.max(this.stats.bestBarrel, t); const door = clean && this.door && !this.door.out && this.x > this.wave.peak + 2; if (door) this.door.out = true; const pig = !door && this.pig > .5; this.pig = 0; this.score(door ? 'backdoor' : pig ? 'pigdog' : 'barrel', (1 + t * 1.4) * (this.cfg.ride.tube ? .7 + deep * this.cfg.ride.tube + .15 * Math.min(1, (this.sweetT || 0) / t) : 1), ' ' + t.toFixed(1) + 'S'); const far = clean && this.deepT > .35; if (far) this.score('escape', .8 + Math.min(1.2, this.deepT * .5)); if (door) { this.speed += 2; this.emit('spit', { out: true }); } this.emit('barrelOut', { t, deep, far, door }); } }
  hang(dt, c) { // up on the nose: glorious for as long as the pocket holds the tail down
    if (this.nose < .75) return; this.noseT += dt; this.goal.run.nose += dt; this.combo.timer = Math.max(this.combo.timer, 1.5); const out = Math.max(0, -1.9 - c.age) + Math.max(0, c.age - .1) * 1.5;
    this.balance -= dt * (.44 + .10 * Math.abs(this.omega) + .5 * out + .9 * Math.max(0, Math.abs(this.f - .55) - .25)); this.wobble = 1 - this.balance;
  }
  hopOff() { const t = this.noseT; this.noseT = 0; if (t > .5) this.score(t < TEN ? 'five' : 'nose', .6 + t * .7, ' ' + t.toFixed(1) + 'S'); }
  turns(dt, c) { // recognise a manoeuvre from the arc that was actually drawn
    const dir = Math.abs(this.omega) < .7 ? 0 : Math.sign(this.omega);
    if (dir && dir === this.turnDir) { this.turnAcc += Math.abs(this.omega) * dt; this.turnT += dt; this.turnMax = Math.max(this.turnMax, this.f); this.turnMin = Math.min(this.turnMin, this.f); this.back = Math.max(this.back, Math.abs(this.heading)); if (this.back > 2 && this.turnAcc > .9) for (const q of [this.seg, this.wave.segAt(this.x + 4)]) if (q?.type === 'fat') this.made(q); this.foam = this.foam || c.age > -.45 && this.f > .72; }
    else if (dir || (this.idle = (this.idle || 0) + dt) > .09) {
      if (this.turnDir && this.turnAcc > .75 && this.speed > 3 && !(this.door && !this.door.out && !this.tubeTime && this.rideTime < 3) /* the turn into a backdoor is part of it */) { const a = this.turnAcc, q = clamp(.6 + this.speed / 16 + a / 6, .7, 1.8), sharp = a / Math.max(.05, this.turnT);
        if (this.back > 1.95 && this.turnMax > .3) { if (this.wasBack && this.foam) this.score('roundhouse', q); else if (!this.wasBack) this.score(this.wave.kind.nose ? 'dropknee' : 'cutback', q); this.wasBack = Math.abs(this.heading) > 1.9; }
        else { this.wasBack = false; if (this.turnDir < 0 && this.turnMax > .62) this.score(this.foam && this.turnMax > .78 ? 'reentry' : sharp > 3.1 ? 'snap' : 'top', q); else if (this.turnDir > 0 && this.turnMin < .34) this.score('bottom', q); else if (a > 1.3) this.score('carve', q); } }
      this.turnDir = dir; this.turnAcc = 0; this.turnT = 0; this.turnMax = this.f; this.turnMin = this.f; this.back = 0; this.foam = false; this.idle = 0;
    }
  }
  skate() { this.set(S.FLOATER); this.omega = 0; this.whip = 0; this.load = 0; this.loading = false; this.turnDir = 0; this.turnAcc = 0; this.pump = 0; }
  floater(dt, inp, c) { // skating along the top of the breaking lip
    if (this.warned && inp.y > .35) return this.exit(true); // off the back from exactly where they stand
    if (this.over) { const g = this.over; let i = R_TIP; for (let r = R_TIP; r < R_CREST + 8; r++) if (c.Y[r] > c.Y[i]) i = r; this.topY = damp(this.topY, c.Y[i], 10, dt); this.topZ = damp(this.topZ, c.Z[i], 6, dt); this.y = this.topY + .1 + .07 * c.H; this.z = this.topZ + .25; this.ease(dt); this.slope = damp(this.slope, .1, 9, dt); this.heading = damp(this.heading, inp.y * .12 - .05, 8, dt); this.speed = damp(this.speed, Math.max(this.run * 1.12, 6.2), 1.5, dt); this.x += this.speed * dt; this.crouch = .6 + .3 * Math.sin(this.t * 13); this.lean = .12 * Math.sin(this.t * 7); this.emit('spray', { k: .6 });
      const past = this.x > g.x1 - 1.5 && c.age < .5, bail = inp.y < -.4 && this.t > .25; if (past || bail || this.t > 4) { if (past) { this.goal.run.foam++; this.score('over', .8 + this.t * .3); this.made(g); } this.over = null; this.f = .8; this.heading = -.7; this.wave.pointOn(c, .8 * c.L, this.p); this.from(this.p.y, this.p.z, DROP); this.set(S.LAND); this.emit('land', { q: 1 }); } return; }
    this.floatRow = damp(this.floatRow, R_CREST - 3, 3, dt); const i = Math.floor(this.floatRow), k = this.floatRow - i; this.y = lerp(c.Y[i], c.Y[i + 1], k) + .05; this.z = lerp(c.Z[i], c.Z[i + 1], k); this.ease(dt); this.slope = damp(this.slope, .1, 9, dt); this.heading = damp(this.heading, -.1, 8, dt); this.speed = Math.max(2, this.speed - 1.2 * dt); this.x += this.speed * dt * Math.cos(this.heading); this.crouch = .5; this.lean = 0; this.emit('spray', { k: .3 });
    const soft = c.hollow < .45; if (c.age < .12 || this.t > .85 || inp.y < -.4 && this.t > .2 || soft && c.age > 1.1) { if (c.age > .95 && !soft) return this.wipe('OVER THE FALLS'); this.score('floater', 1 + this.t); this.f = .8; this.heading = -.7; this.wave.pointOn(c, .8 * c.L, this.p); this.from(this.p.y, this.p.z, DROP); this.set(S.LAND); this.emit('land', { q: 1 }); }
    else if (c.age > 1.15) this.wipe('OVER THE FALLS');
  }

  // ---- in the air ---------------------------------------------------------------------------
  // A real air is popped: pull up the face, then let go (or tap) just as the board meets the lip. Nothing else takes you higher than a hop.
  // ripe: the moment is now. kick.q: how well it was timed, 1 = spot on
  get popOn() { return Math.min(1, this.cfg.ride.risk); }
  handsOff(inp) { return this.pulled && !inp.held && Math.abs(inp.y) < .2; } // hands off. Dragging from up to down is a top turn, not a pop
  ollie(dt, inp, c) {
    const up = Math.sin(this.heading), pull = inp.y > .35, in_ = up > .4 && this.f > .5 && !this.covered && !this.soup.on ? (.985 - this.f) * c.L / Math.max(.5, up * this.speed) : 9; this.toLip = in_; this.sinceTap = (this.sinceTap ?? 9) + dt;
    this.ripe = this.popOn > 0 && pull && in_ < .22 && this.speed > 4 && !inp.b; if (this.kick && (this.kick.t -= dt) <= 0) this.kick = null;
    const tap = inp.aP && this.sinceTap > .7; if (inp.aP) this.sinceTap = 0; // hammering it is not timing
    if (this.popOn && !this.kick && in_ < .26 && !(this.load > .4) && (this.handsOff(inp) || inp.lift || pull && tap)) this.kick = { q: 1 - smooth(.07, .25, in_), t: .45 };
    this.pulled = pull && !inp.soft; /* a quick swipe running out is not letting go */
  }
  // off balance: a pop that was nearly right throws the board round a little, and it is up to them to bring it back
  knock(q) { const a = this.air0; a.q = q; a.off = this.popOn * 1.15 * smooth(.05, .3, q) * (1 - smooth(.55, .85, q)) * (this.stats.airs % 2 ? 1 : -1); }
  launch(c, vy, over = false) { // over: off a lip that is closing, flying out over the back of the wave
    this.barrelOut(); this.hopOff(); this.rampSeg = this.wave.segAt(this.x); this.drop = null;
    const K = this.cfg.surfer; const R = Math.min(1, this.cfg.ride.risk); const full = this.lift(vy), q = this.kick?.q ?? 0; this.vy = Math.max(Math.min(full, 3.2), full * lerp(1, lerp(.5, 1.03, q), R)); this.vx = Math.cos(this.heading) * this.speed; if (this.wave.segs.length) this.vx = Math.max(this.vx, this.run * .95); /* the wave carries you along with it */ this.y = this.y + .05; this.air0 = { z: this.z, h: this.heading, y: this.y, sp: this.speed, over, k: +over, bal: this.balance, told: false, full, zip: R * smooth(4, 10, this.vy) }; const twist = R * clamp((this.omega || 0) * .7, -2.6, 2.6);
    this.held = this.stick; this.spin = 0; this.flip = 0; this.spinV = twist; /* the turn they left the lip with comes along; they bring it straight on the way */ this.flipV = 0; this.grab = null; this.grabbed = null; this.grabT = 0; this.apex = this.y; this.stats.airs++; this.knock(q); this.air0.done = !!this.kick; this.kick = null; this.ripe = false; this.turnDir = 0; this.turnAcc = 0; this.set(S.AIR); this.load = 0; this.loading = false; this.emit('launch', { k: clamp(this.vy / 9, .3, 1.2) });
  }
  // How hard the lip throws you. Height goes with the square of this, so a slow hit is a hop and a fast one is a flight; past about seven metres it tails off
  lift(vy) { const k = this.cfg.surfer.aerial * (this.feel.aerial || 1), v = Math.max(3, vy * (.62 + .05 * vy)) * k; return lerp((vy * .82 + 1.6) * k, v > 10 ? 10 + (v - 10) * .45 : v, Math.min(1, this.cfg.ride.risk)); }
  get airG() { return 7.4 * this.cfg.surfer.gravity; }
  landY(c) { const lp = this.lp || (this.lp = {}), k = this.air0.k; if (k < 1) this.wave.pointOn(c, .66 * c.L, lp); if (k > 0) { const z = (this.air0.pop ? -1.1 : -1.5) * c.H, y = this.wave.surfaceY(c, z), e = k * k * (3 - 2 * k); lp.z = k < 1 ? lerp(lp.z, z, e) : z; lp.y = k < 1 ? lerp(lp.y, y, e) : y; } return lp.y; }
  // Would it stick if they came down right now? The screen shows this, and land() goes by it
  get crash() {
    const r = this.cfg.ride.risk, K = this.cfg.surfer, side = Math.abs(wrap(this.spin * 2)) / 2, end = wrap(this.flip), R = Math.min(1, r), err = lerp(Math.max(side, Math.abs(end)), Math.hypot(side, end), R), rate = Math.max(Math.abs(this.spinV), Math.abs(this.flipV)), wild = r && rate > 3.5; // still going round as they touch
    const ok = (.55 + K.forgiving * .5) * (wild ? 1 - .4 * Math.min(1, r) : 1) * (r ? lerp(1, .75 + .25 * this.air0.bal, Math.min(1, r)) : 1) * (1 - R * (.2 + .3 * smooth(5, 10, this.impact))) + (this.air0.pop ? .2 : 0); /* the further you drop, the straighter the board has to be */ this.err = err / ok;
    if (err > ok || r && rate > 5) return !r || wild ? 'OVER-ROTATED' : Math.abs(end) < side ? 'LANDED SIDEWAYS' : Math.abs(end) > 2 ? 'LANDED UPSIDE DOWN' : end > 0 ? 'LANDED TAIL FIRST' : 'LANDED NOSE FIRST'; if (this.grab && this.grabT < .12) return 'LATE GRAB';
    return r && this.grab && this.grabT > .55 ? 'TOO COCKY! HELD THE GRAB' : ''; // a tap lets go by itself
  }
  get impact() { return Math.sqrt(Math.max(0, this.vy * this.vy + 2 * this.airG * (this.y - (this.lp?.y ?? this.y)))); } // how fast they will be falling when they touch
  air(dt, inp, c) {
    if (!this.air0.done && this.popOn) { if (this.t > .16) this.air0.done = true; else if (this.handsOff(inp) || inp.lift || inp.aP) { const q = 1 - smooth(.04, .17, this.t) * .8; this.air0.done = true; this.vy += this.air0.full * this.popOn * (lerp(.5, 1.03, q) - .5); this.air0.zip = this.popOn * smooth(4, 10, this.vy); this.knock(q); this.emit('popair', { q }); } this.pulled = inp.y > .35 && !inp.soft; } // a hair late still counts, for less
    if (inp.aP && this.t > .25 && this.cfg.ride.risk && !this.air0.over && (this.left ?? 1) > .4) { this.air0.over = this.air0.pop = true; this.vy += 1.6; this.air0.T = clamp(this.left + .1, .5, .9); this.emit('popoff'); } // enough of this wave: a kick, and out over the back. About to touch down it is too late: land it first
    if (this.air0.over) this.air0.k = Math.min(1, this.air0.k + dt / (this.air0.T || .4));
    if (this.held) { inp = { ...inp }; ['x', 'y'].forEach((k, i) => { if (this.held[i] === null) return; if (Math.abs(inp[k] - this.held[i]) > .4 || Math.abs(inp[k]) < .15) this.held[i] = null; else inp[k] = 0; }); } // the thumb that steered you off the lip is not asking for a spin: move it or let go first
    const K = this.cfg.surfer; this.vy -= this.airG * dt; this.y += this.vy * dt; this.x += this.vx * dt; this.apex = Math.max(this.apex, this.y);
    if (this.cfg.ride.risk && c.hollow > .45 && c.age > -.7) this.vx = damp(this.vx, Math.max(this.vx, this.run * 1.18), 2.5, dt); // come down ahead of a throwing lip, not under it
    const yl = this.landY(c), falling = this.vy < 0, prog = falling ? smooth(this.apex, yl, this.y) : 0; this.z = lerp(this.air0.z + .3 * Math.min(1, this.t * 2), this.lp.z + .1, prog);
    this.left = (this.vy + Math.sqrt(Math.max(0, this.vy * this.vy + 2 * this.airG * (this.y - yl)))) / this.airG;
    const T = 8.2 * K.turn, ax = Math.abs(inp.x) > .3 ? inp.x : 0, ay = Math.abs(inp.y) > .45 && Math.abs(inp.y) > Math.abs(inp.x) * .8 ? inp.y : 0;
    const dia = ay && Math.abs(inp.x) > .55 * Math.abs(inp.y); if (this.t > .1) { this.spinV = damp(this.spinV, -(ay ? dia ? inp.x * .8 : 0 : ax) * T, 7, dt); /* on the diagonal they go over and round at once */ this.flipV = damp(this.flipV, ay * T * (dia ? 1.45 : .95), 7, dt); }
    if (ax || ay) this.air0.off = damp(this.air0.off || 0, 0, 9, dt); // any nudge in the air straightens a crooked take-off
    if (!ax && !ay) { // let go of the stick and the surfer spots the landing, if it is nearly there: a turn stopped half way stays half way
      const k = (5 + 9 * K.forgiving) * lerp(1, .62, Math.min(1, this.cfg.ride.risk)) /* it takes a moment: let go in time */ * (this.grab && this.cfg.ride.risk ? .5 : 1), near = (a, m) => Math.round(a / m) * m, a = this.spin + this.spinV * .12, b = this.flip + this.flipV * .12, A = near(a, Math.PI), B = near(b, 2 * Math.PI), R = this.popOn, save = (e, lo, hi) => 1 - R * smooth(lo, hi, e); this.spin = damp(this.spin, A + (this.air0.off || 0), k * .6 * save(Math.abs(a - A), .4, .85), dt); this.flip = damp(this.flip, B, k * .6 * save(Math.abs(b - B), .8, 1.5), dt); }
    this.spin += this.spinV * dt; this.flip += this.flipV * dt;
    if (inp.b && !this.grab) this.grab = this.grabbed = inp.y > .4 ? 'superman' : inp.y < -.4 ? 'tail' : inp.x < -.4 ? 'method' : 'indy'; if (!inp.b) this.grab = null; else this.grabT += dt;
    if (ax || ay || this.grab) this.set(S.TRICK); this.crouch = damp(this.crouch, this.grab || ay ? 1 : .45, 9, dt); this.lean = damp(this.lean, 0, 6, dt); this.heading = damp(this.heading, lerp(this.air0.h > 1.6 ? 1.6 : this.air0.h * lerp(.55, .9, this.air0.zip * smooth(-1, 4, this.vy)), this.air0.pop ? 1.35 : -.75, prog), 5, dt); if (!this.air0.told && this.left < .7 && this.cfg.ride.risk && (this.grab || ax || ay)) { this.air0.told = true; this.emit('letgo'); }
    if (falling && this.y <= yl) this.land(c);
  }
  // A turn that ends the wrong way round lands that way, tail first, and slides back round under you
  comeRound() { const a = wrap(this.spin), b = wrap(this.flip), m = Math.max(Math.abs(a), Math.abs(b)); this.slide = m > .04 ? { a, b, t: 0, T: .14 + .16 * m } : null; }
  land(c) {
    const bad = this.crash, over = this.air0.over; if (!over && (c.age > (c.hollow > .45 ? 1.0 : this.wave.segs.length ? 3.2 : 2) || c.age < -7)) return this.wipe('LANDED IN THE WHITEWATER'); if (bad) return this.wipe(bad);
    const q = 1 - this.err, high = this.apex - this.air0.y, big = lerp(clamp(high / 2, .6, 1.8), clamp(high / 2.3, .2, 2.4), Math.min(1, this.cfg.ride.risk)), [n, p] = nameAir({ spin: this.spin, flip: this.flip, grab: this.grabT > .14 ? this.grabbed : null, side: this.wave.dir > 0 ? 'BACKSIDE' : 'FRONTSIDE' });
    const hop = this.popOn && !over && high <= 1 && p <= 350; /* a hop is not an air: it lands, and that is all */ if (!hop) { const pts = this.combo.add(n, p, big * (.65 + .5 * q) * (over ? this.air0.pop ? .75 : 1.4 : 1)); /* riding it out pays more than bailing out the back */ this.emit('trick', { name: (over ? 'FLY-OUT ' : q > .75 ? 'STOMPED ' : '') + n, pts, mult: this.combo.mult }); this.goal.move('air', pts); if (!this.popOn || high > 1) this.goal.run.air++; this.flow.move('air', n); if (this.rampSeg?.type === 'ramp') this.made(this.rampSeg); } this.emit('land', { q, k: clamp(this.impact / 9, .4, 1.4), hop });
    this.comeRound(); if (over) { this.spin = this.flip = 0; this.grab = null; return this.exit(true); }
    this.skid = { dv: Math.max(4.5, this.air0.sp * lerp(.6, 1.04, q)) - this.speed, t: .2 }; this.heading = clamp(this.heading, -.8, -.45); this.f = .66; this.omega = 0; this.whip = 0; this.wave.pointOn(c, .66 * c.L, this.p); this.from(this.p.y, this.p.z, .22); this.balance = Math.min(this.balance, .45 + .55 * q); this.spin = this.flip = 0; this.grab = null; this.set(S.LAND);
  }

  // ---- leaving the wave ---------------------------------------------------------------------
  exit(clean, how = '') { if (this.covered) { this.duck = .8; this.emit('duck'); } /* out of a shutting tube: punch through the back */ this.barrelOut(clean); this.hopOff(); this.drop = null; if (clean) this.score('kickout'); const s = this.combo.bank(); this.ended(clean); this.emit('exit', { clean, how, pts: s }); const z = Math.min(this.z, -.3); this.gy = this.y; this.from(this.y, z, how === 'pop' ? .8 : clamp(.4 + (this.z - z) * .12, .45, 1.1)); if (how) this.drop.hop = how === 'pop' ? 1.15 : .12; this.wz = this.wave.z + z; this.momentum = .3; this.heading = Math.PI / 2; this.tubeTime = 0; this.covered = false; this.lean = 0; this.passed = true; this.set(S.FLOAT); }
  ended(clean) { const pts = Math.round(this.combo.total - this.goal.t0); this.goal.run.pts = pts; this.goal.update(); this.emit('ride', { pts, clean, stars: this.goal.stars }); this.load = 0; this.loading = false; this.flow.reset(); }
  wipe(cause) {
    if (this.state === S.WIPE) return; // one fall at a time
    this.cause = cause; const kind = how(cause), hit = { thrown: .52, slap: .42, rolled: .4, slip: .16 }[kind]; this.slam = clamp(hit + (this.wave.kind.slam || 0) * (this.mode === 'water' ? 0 : 1) + .22 * (this.wave.sample(this.x).H - 3) / 4 + (this.mode === 'water' ? 0 : .28 * this.speed / 12), .1, 1); this.loft = kind === 'rolled' ? 0 : .34 * this.slam; /* how hard, and how much longer they are in the air */ this.drop = null; this.nose = this.noseT = 0; this.stats.wipeouts++; const s = this.combo.bank(.5); if (this.mode !== 'water') this.ended(false); this.emit('wipe', { cause, pts: s, slam: this.slam }); this.wz = this.wave.z + this.z; this.tubeTime = 0; this.covered = false; this.grab = null;
    const v = this.mode === 'water' ? 1 : this.speed; this.vy = 2.5; this.vx = Math.cos(this.heading) * v * .5; this.wet = false; this.left0 = [wrap(this.spin || 0), wrap(this.flip || 0)]; /* what is left of the spin, for the body to unwind */ this.spin = this.flip = 0; this.board = { x: this.x, y: this.y, z: this.z, vx: this.vx * 1.3 + 1, vy: 5 + 4 * this.slam, vz: 1.5, r: 0, vr: 7 + Math.random() * 5 }; this.set(S.WIPE);
  }
  fall(o, c, dt) { o.vy -= 9 * dt; o.y += o.vy * dt; const y = this.wave.floorY(c, o.z, o.y); if (o.y < y) { o.y = Math.min(y, o.y + (LIFT - o.vy) * dt); o.vy = Math.max(0, -o.vy * .35); o.wet = true; } }
  get under() { return this.state === S.WIPE && this.t > 1 + this.loft && this.t < 1.9 + this.loft; }
  tumble(dt, inp, c) {
    if (this.t < .9 + this.loft) this.wz += this.wave.speed * dt; this.z = this.wz - this.wave.z; // dragged along, then left behind
    if (this.under) this.heading = SIT; // out of sight: come up already facing the right way
    this.vx *= Math.exp(-1.2 * dt); this.x += this.vx * dt; this.fall(this, c, dt); this.speed = Math.abs(this.vx);
    const b = this.board; b.x += b.vx * dt; b.vx *= Math.exp(-.8 * dt); b.z = this.z + Math.sin(Math.min(1, b.r * .05)) * 1.2; b.r += b.vr * dt; if (b.wet) b.vr *= Math.exp(-3 * dt); this.fall(b, c, dt);
    if (this.t > 2 + this.loft && this.z < -2.5 || this.t > 4 + this.loft) { this.set(S.RECOVER); this.emit('surface'); this.passed = true; }
  }
  recover(dt, inp, c) { // the leash brings the board back
    this.z = this.wz - this.wave.z; { const y = this.wave.surfaceY(c, this.z); this.y += clamp(y - this.y, -LIFT * dt, LIFT * dt); } const b = this.board, k = 1 - Math.exp(-4 * dt);
    if (b) { b.x += (this.x - b.x) * k; b.z += (this.z - b.z) * k; b.y = this.wave.surfaceY(c, b.z); b.r += wrap(-b.r) * k; }
    this.speed = this.momentum = 0; this.lean = 0; this.heading = damp(this.heading, SIT, 4, dt); if (this.t > .5) this.board = null; if (this.t > 1.1) { this.board = null; this.set(S.FLOAT); }
  }
}
