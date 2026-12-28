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
export function defaults() {
  const o = {};
  for (const g in SCHEMA) { o[g] = {}; for (const k in SCHEMA[g]) o[g][k] = SCHEMA[g][k][0]; }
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
