// Every tunable lives here. The dev panel is generated from SCHEMA.
// [default, min, max, step, label]
export const SCHEMA = {
  wave: {
    height:      [4.2, 2, 7, 0.1, 'Wave height (m)'],
    speed:       [7.5, 4, 12, 0.1, 'Wave speed (m/s)'],
    period:      [5, 1, 15, 0.5, 'Wave period (s between)'],
    steepness:   [1, 0.6, 1.5, 0.05, 'Steepness'],
    curvature:   [1, 0, 2, 0.05, 'Face curvature'],
    intensity:   [0.8, 0, 1, 0.05, 'Breaking intensity'],
    barrelSize:  [1, 0.6, 1.4, 0.05, 'Barrel size'],
    barrelTime:  [1.7, 0.4, 4, 0.1, 'Barrel duration (s)'],
    peelSpeed:   [6.5, 3.5, 10, 0.1, 'Peel speed (m/s)'],
    consistency: [0.6, 0, 1, 0.05, 'Consistency'],
    whitewater:  [1, 0, 2, 0.05, 'Whitewater'],
    length:      [170, 40, 400, 10, 'Ride length (m)'],
    barrels:     [1, 0, 1, 0.05, 'Barrels (0 = never)'],
    sections:    [0, 0, 1, 0.05, 'Fast sections'],
    chop:        [0, 0, 1, 0.05, 'Onshore mess'],
  },
  surfer: {
    speed:     [1, 0.6, 1.6, 0.05, 'Surfer speed'],
    paddle:    [1, 0.5, 2, 0.05, 'Paddle speed'],
    turn:      [1, 0.4, 2, 0.05, 'Turn response'],
    aerial:    [1, 0.5, 2, 0.05, 'Aerial strength'],
    gravity:   [1, 0.4, 2, 0.05, 'Gravity'],
    forgiving: [0.5, 0, 1, 0.05, 'Forgiveness'],
  },
};
// Kinds of wave. Each is a set of wave values laid over the defaults; the sliders then fine-tune from there.
export const WAVES = {
  classic:  { name: 'Classic',        note: 'The all-rounder: turns, barrels and airs.' },
  big:      { name: 'Big waves',      note: 'Tall, fast and heavy. Get down the face early.', height: 6.8, speed: 9.5, peelSpeed: 6.8, period: 7, barrelTime: 2.2, barrels: .6, length: 220 },
  small:    { name: 'Small waves',    note: 'Waist high and forgiving. Pump to keep your speed.', height: 2.3, speed: 5.5, peelSpeed: 4.6, period: 3, steepness: 1.1, barrels: .25, length: 130, whitewater: .8 },
  onshore:  { name: 'Messy onshore',  note: 'Wind on it: bumpy, crumbling, sections everywhere.', height: 3.7, speed: 7, peelSpeed: 5.9, period: 3, barrels: .45, sections: .6, chop: .85, consistency: .1, whitewater: 1.5, length: 130, steepness: .9 },
  mellow:   { name: 'No barrels',     note: 'Soft open faces that never throw. Carve all day.', height: 3.8, speed: 7, peelSpeed: 5.6, barrels: 0, consistency: .85, steepness: .85, length: 230 },
  closeout: { name: 'Closeouts',      note: 'A few seconds of wall, then it all comes down. One big move and get out.', height: 4.2, speed: 8, peelSpeed: 7.5, period: 2, intensity: 1, length: 80, consistency: .8, steepness: 1.15 },
  point:    { name: 'Point break',    note: 'One long, lined-up wall, always peeling the same way.', height: 4, speed: 7, peelSpeed: 5.8, period: 6, barrels: .7, consistency: 1, length: 390, direction: 1 },
  slab:     { name: 'Barrel reef',    note: 'Short, thick and hollow from the first second.', height: 4.8, speed: 8.5, peelSpeed: 6.8, period: 6, intensity: 1, barrelSize: 1.25, barrelTime: 2.6, steepness: 1.25, consistency: .9, length: 110 },
  mixed:    { name: 'Mixed set',      note: 'A different kind of wave every time.' },
};
const MIX = Object.keys(WAVES).filter(k => k !== 'mixed');
export function setWave(cfg, kind) { cfg.kind = kind; cfg.now = kind; if (kind !== 'mixed') lay(cfg, kind); }
export function nextWave(cfg, rand) { if (cfg.kind !== 'mixed') return; const o = MIX.filter(k => k !== cfg.now); cfg.now = o[Math.min(o.length - 1, Math.floor(rand() * o.length))]; lay(cfg, cfg.now); } // never the same twice running
function lay(cfg, kind) { const { name, note, ...v } = WAVES[kind]; Object.assign(cfg.wave, defaults().wave, v); }
export function defaults() {
  const o = {};
  for (const g in SCHEMA) { o[g] = {}; for (const k in SCHEMA[g]) o[g][k] = SCHEMA[g][k][0]; }
  o.kind = o.now = 'classic'; // a key of WAVES, or 'custom' once a wave slider is moved
  o.wave.direction = 0; // 0 = alternate, 1 = right on screen, -1 = left on screen
  return o;
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
// smooth 1D noise, -1..1
const h1 = n => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
export function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u); }
