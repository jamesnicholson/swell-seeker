// The weather. It wanders between neighbouring kinds of sky on its own, or holds still when one is picked. Looks and sound only: the waves never feel it.
import { damp, lerp, smooth } from '../config.js';
// cover: cloud (-1 none, 1 a full lid). sun: how much gets through. tint: colour of the cloud. rain, haze, wind: 0 to 1. bolt: lightning
const sky = (name, o) => ({ name, cover: 0, sun: 1, tint: [1, 1, 1], rain: 0, haze: 0, wind: .1, bolt: 0, ...o });
export const SKIES = {
  clear:    sky('Clear', { cover: -.8, wind: 0 }),
  fair:     sky('Fair', { cover: -.05 }),
  cloudy:   sky('Cloudy', { cover: .4, sun: .75, tint: [.95, .96, .98], wind: .35 }),
  overcast: sky('Overcast', { cover: .9, sun: .22, tint: [.78, .82, .86], haze: .12, wind: .3 }),
  shower:   sky('Shower', { cover: .8, sun: .3, tint: [.68, .74, .82], rain: .55, haze: .32, wind: .5 }),
  storm:    sky('Storm', { cover: 1, sun: .12, tint: [.52, .58, .67], rain: 1, haze: .42, wind: 1, bolt: 1 }),
  mist:     sky('Mist', { cover: .1, sun: .5, tint: [.96, .97, 1], haze: 1, wind: 0 }),
};
// What each place gets, in order: the weather only ever steps to the one beside it. The one with a star is where it starts
const CLIMATE = Object.fromEntries(Object.entries({ gold: 'clear fair* cloudy shower', storm: 'cloudy overcast* storm shower', lagoon: 'clear* fair cloudy', grey: 'mist overcast* shower overcast cloudy', violet: 'mist fair* cloudy', haze: 'mist clear* fair', jade: 'mist fair* cloudy shower', sand: 'clear fair* cloudy', shore: 'clear* fair cloudy mist', deep: 'fair* cloudy overcast shower', rock: 'mist fair cloudy* overcast', reef: 'clear* fair cloudy shower' })
  .map(([k, v]) => { const l = v.split(' '); return [k, { list: l.map(s => s.replace('*', '')), home: l.findIndex(s => s.endsWith('*')) }]; }));
export const homeSky = place => SKIES[(CLIMATE[place] || CLIMATE.gold).list[(CLIMATE[place] || CLIMATE.gold).home]];
const HOLD = [28, 60]; // seconds a sky stays before it moves on
export class Weather {
  constructor(rand = Math.random) { this.rand = rand; this.place = null; this.at = 0; this.kind = 'fair'; this.left = 0; this.drift = 0; this.flash = 0; this.next = 9; this.boom = 0; this.now = { ...SKIES.fair, tint: [1, 1, 1] }; }
  hold() { this.left = lerp(HOLD[0], HOLD[1], this.rand()); }
  // fixed: the kind picked in the dev menu, or null. cut: the picture has jumped, so arrive at once. Returns true on the frame thunder is heard
  step(dt, place, fixed = null, cut = false) {
    const c = CLIMATE[place] || CLIMATE.gold, n = this.now;
    if (place !== this.place) { const stay = c.list.indexOf(this.kind); this.at = this.place === null || stay < 0 ? c.home : stay; this.place = place; this.hold(); }
    else if (!fixed && (this.left -= dt) <= 0) { const up = this.at <= 0 ? 1 : this.at >= c.list.length - 1 ? -1 : this.rand() < .5 ? -1 : 1; this.at += up; this.hold(); }
    this.kind = fixed in SKIES ? fixed : c.list[this.at]; if (fixed !== this.picked) { if (fixed) this.soon = 3; this.picked = fixed; } this.soon = Math.max(0, (this.soon || 0) - dt); // chosen by hand: it comes over in a couple of seconds
    const to = SKIES[this.kind], fast = this.soon > 0 ? 6 : 1, go = (a, b, r) => cut ? b : damp(a, b, r * fast, dt);
    n.name = to.name; for (const k of ['cover', 'sun', 'haze', 'wind', 'bolt']) n[k] = go(n[k], to[k], .3); n.tint = n.tint.map((v, i) => go(v, to.tint[i], .3));
    n.rain = go(n.rain, to.rain * smooth(.45, .72, n.cover), to.rain ? .5 : .9); // the cloud comes over first, and the rain stops before it goes
    this.drift = (this.drift + dt * (.0022 + .006 * n.wind)) % 4096; this.flash = damp(this.flash, 0, 4.5, dt);
    if (n.bolt > .6 && (this.next -= dt) <= 0) { this.next = 11 + 14 * this.rand(); this.flash = 1; this.boom = .9 + 2 * this.rand(); } // far off: one soft glow in the cloud, never a strobe
    if (this.boom > 0 && (this.boom -= dt) <= 0) { this.boom = 0; return true; } return false;
  }
}
