import { homeSky } from './weather.js';
// What you see is a place under a time of day. A place (one per kind of wave) owns the colour of its water, the
// bottom and the coast; the weather comes over it (weather.js). The clock owns the sky, the sun or moon, and the light that falls on everything. Both blend, never cut.
const rgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
const ramp = (keys, n) => { const k = keys.split(' ').map(rgb); return Array.from({ length: n }, (_, i) => { const t = i / (n - 1) * (k.length - 1), a = Math.min(k.length - 2, t | 0), f = t - a; return k[a].map((v, c) => v + (k[a + 1][c] - v) * f); }).flat(); };
const exact = keys => keys.split(' ').flatMap(rgb);
// water: 12 steps, trough to crest. cloud: a tint on every cloud here. bed: 1 = coral showing through, -1 = sand. land: -1 none, 0 palms and a headland, 1 mountains
const place = (water, o) => ({ water, bed: 0, land: 0, cloud: [1, 1, 1], foam: [1, 1, 1], ...o });
export const PLACES = {
  gold:   place(exact('04102a 051c40 062c58 083f70 095586 0c6e99 1489a8 26a4b4 4abebe 78d6c8 acead4 defae8'), {}),
  storm:  place(ramp('04070e 0a1826 12303f 235061 5d8b93 a9c4c4 e3ecea', 12), { land: -1, cloud: [.74, .78, .84], foam: [.90, .95, .98] }),
  lagoon: place(ramp('0b5674 1080a0 22aebb 5fd8cf a6f0dc e6fff0', 12), { bed: -1 }),
  grey:   place(ramp('0f1e1d 1c3835 33584f 577f70 92ac98 d6e0cc', 12), { cloud: [.95, .96, .96], foam: [.96, .97, .92] }),
  violet: place(ramp('10183c 22346a 3f5a9a 7090c4 aebce2 ece6f0', 12), {}), // slate blue by day; the low sun turns it violet
  haze:   place(ramp('1b2a20 2f4732 4f6a45 7f8d57 b9b77c f4eccb', 12), { bed: -.5, foam: [1, .98, .92] }),
  jade:   place(ramp('031d1c 063a34 0a5c4a 179070 5cc890 b4f0b4 ecffdc', 12), { land: 1 }),
  sand:   place(ramp('0a3a4c 0f6476 2a9a98 78c8ac c8e6bc f6f4d8', 12), { bed: -1 }),
  shore:  place(ramp('20424a 3a6e6c 6aa08a b4c698 e6d8a8 fbf0d0', 12), { bed: -1, foam: [1, .96, .87] }), // sand stirred up in it
  deep:   place(ramp('0c0a30 1a1c5a 2c3c8c 4a72b8 8ab8e0 e4f2fa', 12), { land: 1 }),
  rock:   place(ramp('08181e 12333c 1f5860 48868a 96bcb4 e6f0e4', 12), { land: 1, cloud: [.94, .96, .98] }),
  reef:   place(ramp('02083a 041a68 063c9e 0872d0 1fb8e8 8cecf6 e2ffff', 12), { bed: 1, land: -1 }),
};
// [hour, name, sky horizon to overhead (9 steps), sun strength, sun height, moon, light on people and land, sun on water, clouds, whitewater, water: dimmed by, its bright end pulled to, how far]
const T = (h, name, sky, sun, high, moon, amb, glow, cloud, foam, mul, hi, k) => ({ h, name, sky: ramp(sky, 9), sun, high, moon, amb, glow, cloud, foam, mul, hi: rgb(hi), k });
const NIGHT = ['NIGHT', '6f8fb4 48688f 2c4672 1b3058 122146 0c1838 08102c'], night = (h, high) => T(h, ...NIGHT, .62, high, 1, [.52, .62, .92], [.62, .85, 1.25], [.26, .33, .52], [.50, .86, .98], [.40, .48, .72], '8fd8f0', .40);
export const DAY = [
  night(0, 1.7), night(4.2, 1.0),
  T(5.2, 'FIRST LIGHT', 'f2a27c c98a92 8f7aa0 5e6496 3d4c80 283868 1a2850', 0, -.25, 0, [.70, .70, .90], [1, .8, .8], [.62, .52, .66], [.80, .84, .96], [.62, .62, .82], 'e8a898', .34),
  T(6.4, 'EARLY MORNING', 'fff0c0 ffd2a4 fbb4a8 dcacc4 b0a6d4 8a9ed6 6a90cc', .95, .55, 0, [1, .90, .90], [1.08, .92, .84], [1.02, .88, .88], [1, .94, .92], [.92, .88, .96], 'ffd9b8', .26),
  { ...T(8.5, 'MORNING', '000000 000000', 1, 1, 0, [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], 'ffffff', 0), sky: exact('ffe2b0 ffcea0 f6bea6 d6bebe acc4d4 82beda 5eaad4 4290c6 3076b4') },
  T(11.5, 'MIDDAY', 'eefcff bceaf8 86d2f4 50b2ea 2c90dc 1a72c8 125ab0', 1, 2, 0, [1.06, 1.05, 1.03], [.96, 1.22, 1.38], [.98, 1.06, 1.14], [1, 1, 1], [1.08, 1.10, 1.08], 'ffffff', .06),
  T(15, 'AFTERNOON', 'fff6d8 d8e8dc a4d2e4 70b8e2 4698d4 2e7cc0 2064a8', 1, 1.5, 0, [1.05, 1.02, .98], [1, 1.1, 1.1], [1, 1.02, 1.04], [1, 1, .98], [1.04, 1.04, 1.02], 'fff4d8', .08),
  T(17.6, 'GOLDEN HOUR', 'fff0a8 ffd884 fcc080 e8b49a bcb0b8 8aa4c4 5e8cbc', 1, .85, 0, [1.08, .97, .84], [1.1, 1, .78], [1.04, .92, .80], [1.02, .97, .88], [1.02, .95, .88], 'ffdc90', .26),
  T(19, 'SUNSET', 'ffe27c ffb45c ff855c ea6474 b65088 7e4690 503c88 362e70', 1, .42, 0, [1.04, .84, .84], [1.15, .86, .70], [1.02, .66, .72], [1, .86, .84], [.86, .70, .92], 'ff9e74', .46),
  T(20.2, 'DUSK', 'f08a6c c06a84 805a94 524c88 363c70 222c58 162044', 0, -.25, 0, [.72, .66, .90], [1, .7, .8], [.56, .44, .64], [.78, .80, .98], [.60, .56, .84], 'd890b0', .36),
  night(21.4, 1.0),
];
const lerp = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
export function timeAt(hour) { const h = ((hour % 24) + 24) % 24; let i = 0; while (i < DAY.length - 1 && DAY[i + 1].h <= h) i++; const a = DAY[i], b = DAY[(i + 1) % DAY.length], f = (h - a.h) / ((b.h || 24) - a.h), t = f * f * (3 - 2 * f), o = { name: f < .5 ? a.name : b.name };
  for (const k in a) if (k !== 'name' && k !== 'h') o[k] = lerp(a[k], b[k], t); return o; }
const lit = (p, d, w) => { // a place, under this light, in this weather
  const c = Math.max(0, w.cover, w.haze * .45), tint = p.cloud.map((v, i) => v * w.tint[i]), grey = d.sky.map((_, i) => { const j = i - i % 3, l = (d.sky[j] * .3 + d.sky[j + 1] * .55 + d.sky[j + 2] * .15); return l * tint[i % 3] * 1.12; }), mul = (a, b) => a.map((v, i) => v * b[i]);
  return { sun: w.sun * d.sun, high: d.high, moon: d.moon, cover: w.cover, bed: p.bed * (1 - .75 * d.moon), land: p.land, amb: mul(d.amb, [1, 1, 1].map((v, i) => 1 + (tint[i] - 1) * .4)), glow: d.glow, cloud: mul(d.cloud, tint), foam: mul(d.foam, p.foam),
    sky: d.sky.map((v, i) => v + (grey[i] - v) * c * .72), water: p.water.map((v, i) => { const s = i / 3 | 0, k = d.k * (s / 11) ** 1.4 * (1 - .45 * c); const u = Math.min(255, v * d.mul[i % 3] * (1 - k) + d.hi[i % 3] * (.35 + .65 * s / 11) * k), j = i - i % 3, l = (p.water[j] * .3 + p.water[j + 1] * .55 + p.water[j + 2] * .15) * d.mul[i % 3]; return (u + (l - u) * c * .30) * (1 + (w.tint[i % 3] - 1) * .2); }) /* under cloud the water loses some of its colour */ };
};
export class Light { // the light right now, on its way to where it should be
  constructor() { this.now = lit(PLACES.gold, timeAt(8.5), homeSky('gold')); }
  toward(name, hour, k, sky = homeSky(name)) { const d = timeAt(hour), to = lit(PLACES[name] || PLACES.gold, d, sky), o = this.now; this.phase = d.name; for (const n in to) o[n] = lerp(o[n], to[n], k); return o; }
}
