// Where the view sits. It floats on the beach side of the surfer. yaw > 0 looks back into the curl, yaw < 0 looks along the wave ahead.
// Upright is a narrow window, so there the view swings: behind the surfer on open wall, round to the curl beside it, in a barrel or on a cutback.
import { damp, lerp, clamp, smooth } from '../config.js'; import { S } from '../surfer/surfer.js'; import { pads } from '../ui/input.js'; import { ROWS, R_TOP, R_TIP } from '../wave/profile.js';
const VIEW_H = 270; // the pixel height that fov is measured over
export class Camera {
  constructor() { this.reset(); }
  reset() { this.q = null; this.swing = 0; this.kick = this.punch = 0; this.hold = 0; this.hid = this.day = this.out = this.round = 0; this.lift = this.push = 0; this.daylight = false; }
  hit(q) { this.kick = Math.min(1, q); } // a power turn landed: push in for a moment
  shift(m) { const c = this.q; if (!c) return; c.z += m.dz; if (m.flip) { c.x = 2 * m.x - c.x; c.yaw *= -1; } this.swing = 0; } // a new wave is a new frame of reference
  // 1 = look down the line, 0 = look at the curl
  wantSwing(s, w) {
    if (s.mode === 'air') return this.swing > .5 ? 1 : 0; if (!s.riding && s.mode !== 'floater' || s.covered || this.day > .5 || s.warned || this.since < 2.2) return 0;
    const h = w.hollowAt(s.x), ahead = smooth(lerp(-.2, -.9, h), lerp(-1.3, -2.3, h), s.age); return ahead * smooth(-.45, .1, Math.cos(s.heading)); }
  // The way out of a barrel: 0 = deep inside, 1 = at the mouth or just out. daylight is true for the one frame the surfer comes clear.
  mouth(s, dt) {
    const near = s.covered && s.tubeTime > .8 ? smooth(1.05, .55, s.age) : 0; this.day = s.riding ? Math.max(0, this.day - dt) : 0; this.daylight = false;
    if (s.covered) this.hid += dt; else if (!s.riding || !s.tubeTime) this.hid = 0; else if (this.hid > .5 && s.age < .43) { this.hid = 0; this.day = 1.5; this.daylight = true; }
    this.out = damp(this.out, s.covered ? near : Math.min(1, this.day / .5), 3.2, dt); }
  update(s, w, view, dt, tune) { // view: {w, h, tall}
    const m = s.mode, H = w.cfg.wave.height, kc = w.kind.cam || {}, tall = view.tall, wet = m === 'water' || m === 'recover', tube = s.tube, grand = smooth(4.2, 7, H), react = tune.react;
    const big = Math.max(.75, lerp(H / 4.2, Math.sqrt(H / 4.2), grand)) * (kc.d || 1); // backs off less than a wave grows, so big ones tower
    this.mouth(s, dt); this.since = s.state === S.CATCH ? 0 : (this.since ?? 9) + dt;
    { const to = damp(this.swing, this.wantSwing(s, w) * Math.min(1, tune.swing), 1.8, dt); this.swing += clamp(to - this.swing, -.6 * dt, .6 * dt); } // never whips round
    const sw = this.swing * tall, wide = Math.max(1, tune.swing);
    const passing = wet || m === 'tumble' ? smooth(2, -3, s.z) * smooth(-34, -20, s.z) : 0, far = s.z > 0 ? smooth(12, 34, s.z) : 0; let t; // far: nothing to do yet but watch the sets come in
    if (wet || m === 'tumble' && s.z < -1) t = { x: s.x, y: 1.4, z: s.z - 1.5, yaw: .22, d: 14.5, h: 2.1 + .66 * H * passing + .8 * far, pitch: -.05 - .24 * passing - .05 * far, fov: .62 };
    else if (m === 'tumble') t = { x: s.x, y: H * .5, z: lerp(s.z, 1.2, .45), yaw: .42, d: 15 * big, h: 3.2 + .25 * H, pitch: -.24, fov: .62 }; // up and back, to see over the whitewater
    else { const air = m === 'air'; t = { x: s.x + (s.riding ? Math.cos(s.heading) * .9 * smooth(.4, 2.2, this.since) : 0) + .6, y: lerp(H * lerp(.46, .36, grand), s.y, air ? .6 : .34) + .25, z: lerp(s.z, 1.2, .45), yaw: lerp(.46, .98, tube), d: lerp(13.6 * big, 8.6 * (1 + .45 * grand), tube) + (air ? 1.5 : 0), h: lerp(.3, -.35, tube), pitch: -.015 + .05 * grand * (1 - tube), fov: .62 }; }
    const high = m === 'air' ? Math.max(0, s.y - s.air0.y) : 0; if (high) { t.y = lerp(t.y, H * .46, .2); t.d += .4 * high; } // let them climb the picture, and give a big one room: that is how you see how high it is
    // Upright: come in close and low, so the wave fills the height instead of sky and flat water.
    if (tall > 0) { let u;
      if (wet || m === 'tumble' && s.z < -1) u = { ...t, yaw: .30, d: 12.4 - far, h: 1.0 + .84 * H * passing + 1.5 * far, pitch: .02 - .24 * passing - .17 * far };
      else if (m === 'tumble') { const sl = (s.slam || 0) * (1 - smooth(.5, 1.1, s.t - (s.loft || 0))); u = { ...t, d: lerp(14.5 * big, 9.5 * Math.sqrt(big), sl), y: lerp(t.y, s.y + 1.2, .7 * sl), h: lerp(t.h, .6, sl), pitch: lerp(t.pitch, .02, sl), yaw: t.yaw + .16 * sl }; } // in close and low for the flight, then back to see the mess
      else { const air = m === 'air' ? 1 : 0;
        u = { ...t, x: t.x - .3, y: lerp(H * lerp(.40, .32, grand), s.y, air ? .46 : .30), yaw: lerp(.74, lerp(.5, 1.05, smooth(.45, 1.1, s.age)), tube), d: lerp(11.2 * big * (1 - .16 * grand), lerp(8.8, 7.6, smooth(.45, 1.1, s.age)), tube) + air * 2.2 + .5 * high, h: lerp(-.35, -.55, tube) - air * .6, pitch: lerp(.10 + .03 * grand, .16, tube) + air * .02 };
        const v = { x: s.x + 1.7, y: lerp(H * .3, s.y, .3 + .16 * air), yaw: -.55 * wide, d: 11.8 * big * (1 - .16 * grand) + air * 2.2 + .5 * high, h: .9, pitch: .03 + .03 * grand, fov: .66 }; for (const k in v) u[k] = lerp(u[k], v[k], sw);
        const e = { x: s.x + .7, y: lerp(H * .42, s.y, .3), yaw: .34, d: 13.6 * big * (1 - .16 * grand), h: -.2, pitch: .06, fov: .66 }; for (const k in e) u[k] = lerp(u[k], e[k], this.out * (1 - air)); } // back off and open up, so the mouth and the wall ahead are both in the picture
      // The drop: as the wave lifts you the view climbs over the ledge to look down the face, hangs there while the ring closes, then plunges with you and bottoms out low.
      if (m === 'catch' && s.state === S.CATCH) { const up = smooth(0, .55, s.t); u.h += 4.3 * up; u.pitch -= .47 * up; u.yaw -= .22 * up; u.d -= 3 * up; u.fov += .05 * up; }
      else if (s.riding || m === 'catch') { const low = 1 - smooth(1, 2.6, this.since); u.h -= .55 * low; u.pitch += .07 * low; u.fov += .16 * low; }
      for (const k in t) t[k] = lerp(t[k], u[k], tall); }
    if (!wet && m !== 'tumble') { t.yaw += (kc.yaw || 0) * (1 - tube) * (1 - sw); t.y += kc.y || 0; t.x -= (kc.x || 0) * tall * (1 - sw); // a longboard needs room behind it upright
      t.fov += react * (1 - tube) * (.05 * smooth(8, 16, s.speed) + .04 * (s.flow?.v || 0)); } // speed and flow open the view out
    if (s.riding) this.within(t, s, w, dt); else this.round = 0;
    const plunge = tall && s.state !== S.CATCH && this.since < 1.4 ? .8 : 1; // fall with the surfer, not ahead of them
    const c = this.q; if (!c || Math.abs(c.x - t.x) > 40) this.q = { ...t }; else for (const k in t) c[k] = damp(c[k], t[k], k === 'x' ? 9 : k === 'z' ? (wet ? 30 : 5) : k === 'yaw' || k === 'd' ? 2.6 + 1.2 * Math.min(1, this.round) : 4 * plunge, dt);
    this.kick = damp(this.kick, 0, 4, dt); this.punch = damp(this.punch, this.kick, 16, dt);
    const q = this.q, d = q.d * (1 - .2 * react * this.punch), o = { x: q.x + Math.sin(q.yaw) * d, y: Math.max(.7, q.y + q.h), z: q.z + Math.cos(q.yaw) * d, yaw: q.yaw, pitch: q.pitch, fov: q.fov };
    return this.dry(this.frame(o, s, view, dt, wet || m === 'tumble' && s.z < -1 ? 0 : 1, tube), w, m === 'tumble', dt);
  }
  // While the wave is tearing them apart it also rolls over the view: stay out of the water, by rising over it or backing off in front, from where the whole curtain is in the picture, unless that is much further
  dry(o, w, on, dt) {
    let up = 0, out = 0; if (on) { const c = this.slice ||= { Z: new Float64Array(ROWS), Y: new Float64Array(ROWS), S: new Float64Array(ROWS) }; for (const dx of [-1.5, 0, 1.5]) { w.sample(o.x + dx, c); for (let r = 0; r < ROWS; r++) { if (Math.abs(c.Z[r] - o.z) < 1.8) up = Math.max(up, c.Y[r] + 1.5 - o.y); if (c.Y[r] > o.y - 1.2) out = Math.max(out, c.Z[r] + 1.7 - o.z); } } if (up <= 0) out = 0; else if (up <= out * .4) out = 0; else { up = 0; out += 3; } }
    const k = on ? 11 : 3; this.lift = damp(this.lift, up, k, dt); this.push = damp(this.push, out, k, dt); if (this.lift + this.push < .005) return o;
    o.y += this.lift; o.z += this.push; o.pitch -= .8 * Math.atan(this.lift / 10); return o; }
  // Does the falling lip hang between the view and the surfer? Walks the line of sight and looks for the curtain in each slice of wave it passes through
  hidden(o, s, w, room = 0) {
    const c = this.slice ||= { Z: new Float64Array(ROWS), Y: new Float64Array(ROWS), S: new Float64Array(ROWS) }, far = w.prof.closeAge + .5; for (let k = 1; k < 10; k++) { const u = k / 10, x = o.x + (s.x - o.x) * u, a = w.ageAt(x); if (a < .3 - room || a > far || w.hollowAt(x) < .45) continue;
      const y = o.y + (s.y + .8 - o.y) * u, z = o.z + (s.z - o.z) * u; w.sample(x, c); if (c.Y[R_TIP] > y + room) continue; for (let r = R_TIP; r > R_TOP; r--) if (c.Y[r - 1] >= y) { if (z > c.Z[r] * (1 - .25 * room)) return true; break; } }
    return false; }
  // Then come round inside with them, looking back up the tube, by no more than it takes
  within(t, s, w, dt) { const at = i => { const yaw = t.yaw + .1 * i, d = t.d * (1 - .035 * i); return { yaw, d, x: t.x + Math.sin(yaw) * d, y: Math.max(.7, t.y + t.h), z: t.z + Math.cos(yaw) * d }; }; let i = 0; if (s.covered) while (i < 7 && this.hidden(at(i), s, w, .6)) i++; const n = this.round || 0; this.round = n + clamp(i - n, -1.2 * dt, 5 * dt); if (this.round > .01) { const o = at(this.round); t.yaw = o.yaw; t.d = o.d; } } // eases in, and lingers rather than swinging to and fro
  // Slides the view sideways or up until the surfer is well inside the picture. Nothing happens while they already are.
  frame(o, s, view, dt, on, tube) {
    this.hold = damp(this.hold, on, 6, dt); if (this.hold < .001) return o; const ty = Math.tan(o.fov / 2) * view.h / VIEW_H, tx = ty * view.w / view.h, at = this.place(o, s, tx, ty), n = view.tall;
    const foot = 1.05 / (2 * ty * at.w), low = lerp(.74, Math.min(.74, (pads(view.w, view.h).a.y - pads(view.w, view.h).a.r) / view.h - foot), n);
    const x = clamp(at.x, lerp(.25, .24, n), lerp(.7, lerp(.62, .52, tube), n)), y = clamp(at.y, lerp(.2, .22, n), low), mx = (at.x - x) * 2 * tx * at.w * this.hold, my = (y - at.y) * 2 * ty * at.w * this.hold;
    o.x += Math.cos(o.yaw) * mx; o.z -= Math.sin(o.yaw) * mx; { const y1 = o.y + my; o.y = Math.max(.6, y1); o.pitch += (y1 - o.y) / at.w; } return o; } // as low as it can go: tip down instead
  place(o, s, tx, ty) { // where the surfer's body is in the picture: 0 to 1 across (1 = the way the wave runs) and down
    const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), x = s.x - o.x, y = s.y + .8 - o.y, z = s.z - o.z, w = Math.max(1, -sy * cp * x + sp * y - cy * cp * z);
    return { x: (cy * x - sy * z) / (w * tx) * .5 + .5, y: .5 - (sy * sp * x + cp * y + cy * sp * z) / (w * ty) * .5, w }; }
}
