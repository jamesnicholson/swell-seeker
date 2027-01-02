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
  ride: { // the fun on top of the riding. All at 0 = plain surfing
    flow:  [1, 0, 2, 0.1, 'Flow (reward for staying near the curl)'],
    power: [1, 0, 2, 0.1, 'Power turns'],
    tube:  [1, 0, 2, 0.1, 'Barrel depth, hand and spit'],
    sets:  [1, 0, 2, 0.1, 'Set waves (difference in size)'],
    weight: [1, 0, 1.5, 0.1, 'Body weight on the board (0 = off)'],
    assist: [0.5, 0, 1, 0.05, 'Help with weight (1 = surfer does it all)'],
    runout: [1, 0, 2, 0.1, 'Running out of wave (0 = never)'],
    foam: [1, 0, 2, 0.1, 'Fight out of the foam (0 = off)'],
    risk: [1, 0, 2, 0.1, 'Getting cocky: airs and lip (0 = off)'],
  },
  camera: {
    swing: [1, 0, 1.5, 0.1, 'Upright: swing to look ahead (0 = off)'],
    react: [1, 0, 2, 0.1, 'React to speed, flow and power hits'],
  },
  sound: { music: [1, 0, 2, 0.1, 'Music (0 = off)'], sea: [0.8, 0, 2, 0.1, 'Waves and weather'], moves: [0.8, 0, 2, 0.1, 'Splashes and moves'] },
  touch: { haptics: [1, 0, 2, 0.1, 'Vibration (0 = off)'] },
  day: { length: [6, 1, 30, 1, 'Length of a day (min)'] },
};
// Kinds of wave. Slider values are laid over the defaults; the rest is what makes each one its own place to surf:
// plan: the sections it is built from, in order (see SECTIONS). feel: multipliers on how the board rides. look: light and water (render/looks.js)
// split: it peels both ways from the peak. chase: a second swell runs close behind. surge: the whole wave swells and sinks. slam: extra weight in a wipeout. warn: how early the closeout is called
// board: what they ride. cam: how it is framed. goal: what to chase on it, with three stars. tip: the one thing to know
export const WAVES = {
  classic:  { name: 'Classic',        note: 'The all-rounder: turns, barrels and airs.', tip: 'DO A BIT OF EVERYTHING', look: 'gold',
    goal: { key: 'pts', label: 'WAVE SCORE', steps: [800, 6000, 14000] } },
  big:      { name: 'Big waves',      note: 'A moving mountain. Drop hard, draw long lines and hang on to the speed.', tip: 'DROP DOWN THE FACE FOR SPEED', look: 'storm',
    height: 7, speed: 9.5, peelSpeed: 8, period: 7, barrelTime: 2.4, length: 260, consistency: .8, steepness: 1.05, plan: ['wall', 'wall', 'barrel'], tube: 1.5, feel: { drag: .42, turn: .74, fall: 2, drop: 1.4, pump: .8 },
    board: { l: 1.3, w: .86, a: 'coral', b: 'gold' }, cam: { d: 1, yaw: -.10 }, sound: 1.5, goal: { key: 'top', label: 'TOP SPEED', unit: 'KM/H', steps: [40, 50, 55] } },
  small:    { name: 'Small waves',    note: 'Waist high and playful. Pump for speed, then hit the ramps.', tip: 'PUMP FOR SPEED, LAUNCH OFF THE RAMPS', look: 'lagoon',
    height: 2.3, speed: 5.5, peelSpeed: 4.2, period: 3, steepness: 1.2, barrels: 0, length: 170, whitewater: .7, consistency: .8, plan: ['ramp', 'fat', 'ramp', 'wall'], feel: { turn: 1.3, pump: 1.45, aerial: 1.22 },
    board: { l: .88, w: 1.14, a: 'gold', b: 'pink' }, cam: { d: 1.12, y: -.1 }, sound: .5, goal: { key: 'air', label: 'AIRS LANDED', steps: [1, 2, 4] } },
  onshore:  { name: 'Messy onshore',  note: 'Wind on it. Chunks fold in front of you: go up and skate over the foam.', tip: 'GO UP AND OVER THE BROKEN SECTIONS', look: 'grey',
    height: 3.7, speed: 7, peelSpeed: 5.2, period: 3, barrels: 0, chop: .75, consistency: .3, whitewater: 1.5, length: 190, steepness: .9, plan: ['foam', 'wall', 'foam', 'ramp'], feel: { turn: 1.1 },
    board: { l: .95, w: 1.08, a: 'pad', b: 'coral' }, cam: { d: 1.04, y: .1 }, sound: 1.1, goal: { key: 'foam', label: 'SECTIONS CROSSED', steps: [1, 2, 4] } },
  mellow:   { name: 'No barrels',     note: 'Soft slow wall on a longboard. Hold STALL to walk up and hang ten.', tip: 'HOLD STALL TO WALK TO THE NOSE', look: 'violet',
    height: 3.2, speed: 6, peelSpeed: 5, barrels: 0, consistency: .95, steepness: .7, curvature: .3, length: 230, whitewater: .7, plan: ['wall', 'fat', 'wall'], nose: true, feel: { turn: .74, drag: .95, pump: .7 },
    board: { l: 1.46, w: 1.12, round: true, a: 'trim', b: 'coral' }, cam: { d: 1.06, yaw: -.16, x: .5 }, sound: .6, goal: { key: 'nose', label: 'NOSE RIDE', unit: 'S', steps: [4, 10, 18] } },
  closeout: { name: 'Closeouts',      note: 'A few seconds of wall, then it all comes down. Launch off the last lip and fly out the back.', tip: 'ONE BIG MOVE: HIT THE LIP AS IT CLOSES', look: 'haze',
    height: 4.2, speed: 8, peelSpeed: 7.2, period: 2, intensity: 1, length: 80, consistency: .8, steepness: 1.2, plan: ['wall'], finish: true, feel: { aerial: 1.12, pump: 1.2 },
    board: { l: .96, w: 1, a: 'navy', b: 'gold' }, cam: { d: 1 }, sound: 1.1, goal: { key: 'move', label: 'BIGGEST MOVE', steps: [350, 1000, 1600] } },
  point:    { name: 'Point break',    note: 'One endless wall with every kind of section on it. Read what is coming.', tip: 'READ EACH SECTION AND MAKE IT', look: 'jade',
    height: 4, speed: 7, peelSpeed: 5.8, period: 6, consistency: 1, length: 390, direction: 1, tube: 1.5, runout: 1.8, plan: ['wall', 'barrel', 'fat', 'ramp', 'foam'],
    board: { l: 1.06, w: .98, a: 'gold', b: 'teal' }, cam: { d: 1.04, yaw: .08 }, goal: { key: 'made', label: 'SECTIONS MADE', steps: [2, 5, 8] } },
  slab:     { name: 'Barrel reef',    note: 'The sea drops away and it throws from the first second. Get in and stay in.', tip: 'STALL TO GET IN, POINT DOWN THE LINE TO STAY', look: 'reef',
    height: 4.8, speed: 8.5, peelSpeed: 6.6, period: 6, intensity: 1, barrelSize: 1.35, barrelTime: 3, steepness: 1.4, curvature: 1.7, consistency: .95, length: 130, plan: ['barrel'], dredge: .11, hollow: 1,
    board: { l: 1.08, w: .9, a: 'pink', b: 'navy' }, cam: { d: .92, yaw: .10, y: -.1 }, sound: 1.4, goal: { key: 'tube', label: 'TUBE TIME', unit: 'S', steps: [3.5, 6, 9] } },
  beach:    { name: 'Beach break',    note: 'A-frames over a sandbar: the peak splits and peels both ways. Sit on the side you want to ride.', tip: 'LEFT OR RIGHT? PICK A SIDE', look: 'sand',
    height: 3.3, speed: 7.2, peelSpeed: 6, period: 2.5, consistency: .6, steepness: 1.15, length: 105, split: true, plan: ['wall', 'ramp', 'barrel'], feel: { turn: 1.18, pump: 1.2 },
    board: { l: .92, w: 1.04, a: 'teal', b: 'gold' }, cam: { d: 1.08 }, sound: .8, goal: { key: 'turns', label: 'BIG TURNS', steps: [2, 5, 9] } },
  shore:    { name: 'Shore dump',     note: 'It heaves straight onto the sand. Race a short, fast barrel and get out before it lands on you.', tip: 'RACE IT, THEN GET OUT OVER THE TOP', look: 'shore',
    height: 3, speed: 7.6, peelSpeed: 7.4, period: 1.5, intensity: 1, barrelSize: 1.1, barrelTime: 1.1, steepness: 1.5, curvature: 1.4, consistency: .6, length: 88, plan: ['barrel'], dredge: .13, hollow: 1, tube: 1.25, slam: .3, warn: .85, feel: { turn: 1.15, pump: 1.25 },
    board: { l: .84, w: 1.1, a: 'pink', b: 'gold' }, cam: { d: 1.06, y: -.1 }, sound: 1.3, goal: { key: 'tube', label: 'TUBE TIME', unit: 'S', steps: [1.5, 4, 7] } },
  double:   { name: 'Double-up',      note: 'Two waves in one: the second climbs onto the first, leaves a step in the face, then jumps up and throws.', tip: 'BE READY WHEN IT JUMPS UP', look: 'deep',
    height: 3.4, speed: 8, peelSpeed: 6.4, period: 5, consistency: .85, steepness: 1.1, curvature: 1.2, barrelTime: 2, length: 210, chase: true, plan: ['wall', 'double', 'wall', 'double'], feel: { pump: 1.1 },
    board: { l: 1.04, w: .94, a: 'navy', b: 'coral' }, cam: { d: .98 }, sound: 1.2, goal: { key: 'jack', label: 'DOUBLE-UPS MADE', steps: [1, 2, 3] } },
  surge:    { name: 'Surge',          note: 'Deep water heaving at the rocks. It hardly breaks, it breathes: pump as it lifts you, glide as it drops.', tip: 'PUMP AS IT LIFTS YOU', look: 'rock',
    height: 4.6, speed: 7.8, peelSpeed: 5.6, period: 5, barrels: 0, intensity: .2, steepness: .85, curvature: .5, consistency: .9, whitewater: .6, length: 250, surge: 1, runout: 1.3, plan: ['wall', 'wall', 'fat'], feel: { turn: .9, pump: .75, drag: 1.15 },
    board: { l: 1.2, w: 1, a: 'coral', b: 'teal' }, cam: { d: 1.02, yaw: -.06 }, sound: 1.2, goal: { key: 'len', label: 'RIDE LENGTH', unit: 'M', steps: [70, 130, 200] } },
  mixed:    { name: 'Mixed set',      note: 'A different kind of wave every time.' },
};
// What a stretch of wave can be. peel: how fast it runs, high: height, hollow: 0 crumbles, 1 throws. ahead/now: how the game calls it
export const SECTIONS = {
  wall:   { len: 26, peel: 1.05, high: 1,    hollow: 0 },
  barrel: { len: 34, peel: 1,    high: 1.04, hollow: 1, ahead: 'BARREL',  now: 'BARREL! STALL, THEN POINT DOWN THE LINE' },
  double: { len: 30, peel: 1.02, high: 1.55, hollow: 1, melt: 6, ahead: 'DOUBLE-UP', now: 'IT JUMPS UP! STALL, THEN POINT DOWN THE LINE' },
  fat:    { len: 26, peel: .72, high: .8,   hollow: 0, ahead: 'SLOW',    now: 'SLOW WATER! CUT BACK TO THE FOAM' },
  ramp:   { len: 16, peel: .95,  high: 1.14, hollow: 0, ahead: 'RAMP',    now: 'RAMP! HIT THE LIP' },
  foam:   { len: 14, peel: 1,    high: .92,  hollow: 0, ahead: 'SECTION', now: 'SECTION! GO UP AND OVER' },
};
const MIX = Object.keys(WAVES).filter(k => k !== 'mixed');
export function setWave(cfg, kind) { cfg.kind = kind; cfg.now = kind; if (kind !== 'mixed') lay(cfg, kind); }
export function nextWave(cfg, rand) { if (cfg.kind !== 'mixed') return; const o = cfg.now === 'mixed' ? ['classic'] : MIX.filter(k => k !== cfg.now); cfg.now = o[Math.min(o.length - 1, Math.floor(rand() * o.length))]; lay(cfg, cfg.now); } // never the same twice running
function lay(cfg, kind) { const d = defaults().wave, w = WAVES[kind]; for (const k in d) cfg.wave[k] = w[k] ?? d[k]; }
export function defaults() {
  const o = {};
  for (const g in SCHEMA) { o[g] = {}; for (const k in SCHEMA[g]) o[g][k] = SCHEMA[g][k][0]; }
  o.kind = o.now = 'classic'; // kind: a key of WAVES, or 'custom' once a wave slider is moved. now: the wave out there, whose character sliders keep
  o.clock = null; // an hour to hold the sun at, or null to let the day go by
  o.sky = null; // a weather to hold (render/weather.js), or null to let it change
  o.wave.direction = 0; // 0 = alternate, 1 = right on screen, -1 = left on screen
  return o;
}
export const TIMES = [['Full day', null], ['Early morning', 6.4], ['Midday', 11.5], ['Golden hour', 17.6], ['Sunset', 19], ['Night', 23]];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
// smooth 1D noise, -1..1
const h1 = n => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
export function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u); }
