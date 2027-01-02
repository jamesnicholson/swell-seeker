// The band: electric piano, upright bass, brushed drums and a wet surf guitar, written bar by bar as it plays. No recordings, so nothing to download or license.
// bar() is the composer: numbers in, notes out, the same every time. Band is the player: it keeps a third of a second ahead of the clock and mixes the parts to the ride.
const TYPES = { maj9: [4, 7, 11, 14], min9: [3, 7, 10, 14], min7: [3, 7, 10, 12], six: [4, 7, 9, 14], dom13: [4, 10, 14, 21], alt: [4, 10, 15, 20] }; // no roots: the bass has those
const T = { I: [0, 'maj9'], I6: [0, 'six'], ii: [2, 'min9'], iii: [4, 'min7'], IV: [5, 'maj9'], iv: [5, 'min9'], V: [7, 'dom13'], vi: [9, 'min9'], III: [4, 'alt'], bVII: [10, 'dom13'] };
// key: semitones above C. a, b: four chords each, played a a b a. beat: how the drums sit. Each wave has its own
export const SONGS = {
  classic:  { bpm: 78, key: 5,  beat: 'lofi',  a: ['I', 'vi', 'ii', 'V'],     b: ['IV', 'iii', 'ii', 'I6'] },
  big:      { bpm: 82, key: 0,  beat: 'lofi',  a: ['vi', 'IV', 'ii', 'III'],  b: ['IV', 'V', 'iii', 'vi'] },
  small:    { bpm: 88, key: 7,  beat: 'bossa', a: ['I', 'I6', 'ii', 'V'],     b: ['IV', 'iv', 'iii', 'vi'] },
  onshore:  { bpm: 84, key: 10, beat: 'swing', a: ['ii', 'V', 'I', 'vi'],     b: ['IV', 'bVII', 'I6', 'V'] },
  mellow:   { bpm: 70, key: 3,  beat: 'brush', a: ['I', 'IV', 'I6', 'IV'],    b: ['ii', 'iii', 'IV', 'V'] },
  closeout: { bpm: 90, key: 2,  beat: 'bossa', a: ['ii', 'V', 'iii', 'vi'],   b: ['IV', 'iv', 'I6', 'I'] },
  point:    { bpm: 76, key: 8,  beat: 'brush', a: ['IV', 'iii', 'ii', 'I'],   b: ['vi', 'V', 'IV', 'iv'] },
  beach:    { bpm: 86, key: 4,  beat: 'swing', a: ['I', 'IV', 'ii', 'V'],     b: ['vi', 'iii', 'IV', 'V'] },
  shore:    { bpm: 92, key: 9,  beat: 'bossa', a: ['vi', 'V', 'IV', 'III'],   b: ['ii', 'V', 'I', 'bVII'] },
  double:   { bpm: 80, key: 6,  beat: 'lofi',  a: ['ii', 'vi', 'IV', 'V'],    b: ['iv', 'I', 'iii', 'III'] },
  surge:    { bpm: 72, key: 11, beat: 'brush', a: ['vi', 'IV', 'I', 'iii'],   b: ['IV', 'iv', 'I6', 'V'] },
  slab:     { bpm: 74, key: 1,  beat: 'lofi',  a: ['vi', 'ii', 'III', 'vi'],  b: ['IV', 'bVII', 'I', 'III'] },
};
const BEATS = { // sixteen steps: kick, snare (or rim), hat. A digit is how hard
  lofi:  { sw: .3,  k: '9.....5...8.....', s: '....7.......7..2', h: '4.3.5.3.4.3.5.33' },
  brush: { sw: .32, k: '7.........5.....', s: '....5..2....5...', h: '3...4.2.3...4.2.' },
  swing: { sw: .34, k: '8.....4.7.......', s: '....6.......6...', h: '5...4..35...4..3' },
  bossa: { sw: .12, k: '7..5....7..5....', s: '4..4..4...4..4..', h: '3.4.3.4.3.4.3.4.', rim: true },
};
const hash = n => { let x = Math.imul(n | 0, 374761393) ^ 0x5bd1e995; x = Math.imul(x ^ x >>> 13, 1274126177); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
const fold = (n, lo) => lo + (((n - lo) % 12) + 12) % 12; // the same note, in the octave that starts at lo
const LICKS = [[0, 3, 6, 10], [2, 4, 6, 12], [0, 6, 8, 11, 14], [4, 7, 10], [0, 2, 6], [3, 6, 8, 14]]; // where the guitar's notes fall
export function chord(song, n) { const line = [song.a, song.a, song.b, song.a][(n >> 2) % 4], [r, type] = T[line[n % 4]]; return { root: (song.key + r) % 12, notes: TYPES[type].map(i => (song.key + r + i) % 12), type }; }
export function bar(song, n) { // everything played in bar n: { at (steps, swung), part, note, v, len (steps) }
  const out = [], B = BEATS[song.beat], c = chord(song, n), next = chord(song, n + 1), r = i => hash(n * 64 + i + song.key * 7919), put = (step, part, note, v, len) => out.push({ at: step + (step % 2 ? B.sw : 0), part, note, v, len });
  for (const [k, part] of [['k', 'kick'], ['s', B.rim ? 'rim' : 'snare'], ['h', 'hat']]) for (let i = 0; i < 16; i++) { const v = +B[k][i] || 0; if (v && !(k === 'h' && r(i) < .12)) put(i, part, 0, v / 9 * (.85 + .3 * r(20 + i)), 1); }
  if (n % 8 === 7) for (const i of [13, 14, 15]) put(i, B.rim ? 'rim' : 'snare', 0, .18 + .06 * (i - 13), 1); // into the next eight
  const push = r(40) < .35, hits = song.beat === 'bossa' ? [[0, 5], [6, 4], [11, 5]] : push ? [[0, 6], [7, 8]] : r(41) < .5 ? [[0, 10], [10, 6]] : [[0, 15]];
  hits.forEach(([at, len], i) => c.notes.forEach((p, j) => put(at, 'keys', fold(p, 58), (i ? .55 : .75) * (j ? .85 : 1), len)));
  c.notes.forEach(p => put(0, 'pad', fold(p, 62), .8, 16)); // held right through, so there is never a hole for the sea to fall into
  const lo = fold(c.root, 31), to = fold(next.root, 31), five = c.root + 7; put(0, 'bass', lo, .9, song.beat === 'bossa' ? 5 : 7); put(song.beat === 'bossa' ? 6 : 8, 'bass', fold(five, 31), .65, 5); put(14, 'bass', to + (r(42) < .5 ? -1 : lo > to ? 2 : -2), .55, 2); // leans on the next root
  const say = n % 4, phrase = n >> 2; // two bars said, one answered, one left empty for the sea
  if (say < 3 && !(say === 2 && hash(phrase) < .4)) { const lick = LICKS[Math.floor(hash((phrase >> 1) * 31 + (say === 1 ? 1 : 0) + song.bpm) * LICKS.length)], home = [0, 2, 4, 7, 9].map(i => (song.key + i) % 12), odd = c.type === 'alt' || c.notes.some(p => ![0, 2, 4, 5, 7, 9, 11].includes((p - song.key + 12) % 12)); let at = 67 + Math.floor(7 * hash(phrase + 99));
    lick.forEach((s, i) => { const strong = s % 4 === 0 || i === lick.length - 1 || odd, pool = strong ? c.notes : home, dir = hash(phrase * 17 + i + say * 5) < .55 ? 1 : -1; let best = 0, d = 99; for (let m = 62; m <= 81; m++) if (pool.includes(m % 12)) { const e = Math.abs(m - at - dir * 2.5) + (m === at ? 3 : 0); if (e < d) { d = e; best = m; } } at = best; put(s, 'lead', best, strong ? .8 : .6, (lick[i + 1] ?? 16) - s); }); }
  return out;
}
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
export class Band {
  constructor(c, out, noise, tide) {
    this.c = c; this.noise = noise; this.tide = tide; /* the sea's own volume: it moves with the bars */ const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, F = (type, f, to) => { const q = c.createBiquadFilter(); q.type = type; q.frequency.value = f; q.connect(to); return q; };
    this.out = G(0, out); this.tone = F('lowpass', 4200, this.out); this.tone.Q.value = .3; // one warm filter over the lot: it closes under water and inside the barrel
    const n = Math.round(c.sampleRate * 1.5), room = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = room.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * .3; d[i] = l * Math.pow(1 - i / n, 3); } } const verb = c.createConvolver(); verb.buffer = room; verb.connect(this.tone); this.wet = G(.55, verb);
    this.bus = {}; for (const [k, wet] of [['keys', .5], ['bass', .04], ['drums', .16], ['lead', .9]]) { this.bus[k] = G(0, this.tone); this.bus[k].connect(G(wet, this.wet)); }
    const wob = (bus, rate, depth) => { const o = c.createOscillator(), g = c.createGain(), v = G(1, bus); o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(v.gain); o.start(); return v; }; this.keys = wob(this.bus.keys, 4.1, .14); this.lead = wob(this.bus.lead, 5.6, .28); // the amp's tremolo
    this.n = 0; this.song = null; this.next = null; this.lv = { keys: 0, bass: 0, drums: 0, lead: 0 };
  }
  play(at, end, freq, type, to) { const o = this.c.createOscillator(); o.type = type; o.frequency.value = freq; o.connect(to); o.start(at); o.stop(end); return o; }
  env(at, v, attack, end, to) { const g = this.c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + attack); g.gain.setTargetAtTime(0, at + attack, Math.max(.02, (end - at) / 4)); g.connect(to); return g; }
  hush(at, len, f, q, v, attack, to) { const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(this.env(at, v, attack, at + len, to)); s.start(at, Math.random() * 3); s.stop(at + len + .05); }
  note(e, at, len) { const { part, note, v } = e, b = this.bus, d = b.drums;
    if (part === 'keys') { const end = at + len + .5, f = hz(note), g = this.env(at, .2 * v, .012, end + .6, this.keys), o = this.play(at, end + .6, f, 'sine', g), m = this.c.createGain(); m.gain.setValueAtTime(f * 2 * v, at); m.gain.setTargetAtTime(f * .45, at, .3); m.connect(o.frequency); this.play(at, end + .6, f, 'sine', m); }
    else if (part === 'pad') { const q = this.c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = 1700; const g = this.c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.05 * v, at + .4); g.gain.setTargetAtTime(0, at + len - .15, .22); q.connect(g); g.connect(this.keys); this.play(at, at + len + 1.1, hz(note), 'triangle', q); }
    else if (part === 'bass') { const end = at + len, q = this.c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(900, at); q.frequency.setTargetAtTime(320, at, .1); q.connect(this.env(at, .21 * v, .014, end + .1, b.bass)); this.play(at, end + .15, hz(note), 'triangle', q); this.play(at, at + .5, hz(note + 12), 'triangle', this.env(at, .06 * v, .012, at + .4, b.bass)); /* so a phone speaker has a bass line too */ }
    else if (part === 'lead') { const end = at + len + .35, f = hz(note), q = this.c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(3000, at); q.frequency.setTargetAtTime(1300, at, .16); q.connect(this.env(at, .3 * v, .008, end, this.lead)); const o = this.play(at, end, f, 'triangle', q); o.frequency.setValueAtTime(f * .985, at); o.frequency.setTargetAtTime(f, at, .025); }
    else if (part === 'kick') { const g = this.env(at, .26 * v, .006, at + .3, d), o = this.play(at, at + .34, 105, 'sine', g); o.frequency.setValueAtTime(105, at); o.frequency.exponentialRampToValueAtTime(48, at + .09); }
    else if (part === 'snare') { this.hush(at, .2, 1700, .5, 1.05 * v, .012, d); this.play(at, at + .12, 190, 'sine', this.env(at, .1 * v, .004, at + .1, d)); }
    else if (part === 'rim') this.play(at, at + .07, 820, 'triangle', this.env(at, .16 * v, .002, at + .06, d));
    else this.hush(at, .07, 5200, .8, 1.3 * v, .004, d); }
  wash(at, len) { const t = this.tide; if (!t) return; const open = this.n % 4 === 3; t.setTargetAtTime(.62, at, .1); t.setTargetAtTime(open ? 1.7 : 1, at + len * (open ? .12 : .4), len * (open ? .22 : .16)); t.setTargetAtTime(.8, at + len * .82, len * .07); } // the sea tucks in under each chord and rolls up behind it, and has the bar the guitar leaves empty to itself
  fill(until) { // write ahead to this moment on the clock
    const c = this.c; if (!this.song) return; if (this.next == null || this.next < c.currentTime - .02) { this.next = c.currentTime + .08; this.todo = null; } // just started, or the page was held up: pick up from now, never play what was missed all at once
    while (this.next < until) { if (!this.todo) { if (this.wish && this.n % 4 === 0) { this.song = this.wish; this.n = 0; this.wish = null; } this.todo = bar(this.song, this.n).sort((a, b) => a.at - b.at); this.from = this.next; this.wash(this.from, 240 / this.song.bpm); } const step = 15 / this.song.bpm;
      while (this.todo.length) { const e = this.todo[0], at = this.from + e.at * step; if (at >= until) { this.next = at; return; } this.todo.shift(); const lay = this.bus[e.part] ? e.part : e.part === 'pad' ? 'keys' : 'drums'; if (this.lv[lay] > .03) this.note(e, at, e.len * step); }
      this.next = this.from + 16 * step; this.todo = null; this.n++; }
  }
  mix(o, vol, id) { // o: how the ride is going, see Audio.update
    const c = this.c, set = (p, v, t) => p.setTargetAtTime(v, c.currentTime, t), song = SONGS[id] || SONGS.classic; if (!this.song) this.song = song; else this.wish = song === this.song ? null : song; // a new wave's tune waits for the end of the line
    const on = vol > .01, lv = this.lv; this.vol = vol; lv.keys = 1; lv.bass = o.rest ? .5 : 1; lv.drums = o.rest ? 0 : o.ride ? 1 : .6; lv.lead = o.rest ? 0 : o.ride ? .35 + .65 * o.flow : .4;
    if (!o.air) this.held = 0; else if (!o.rest) { this.held ||= c.currentTime; lv.drums = lv.bass = lv.lead = 0; lv.keys = .55; } const hush = c.currentTime < (this.quiet || 0); if (hush) for (const k in lv) lv[k] = 0; // up in the air the band holds its breath; after a scratch it says nothing
    const back = c.currentTime < (this.back || 0); for (const k in lv) set(this.bus[k].gain, lv[k], hush ? .015 : o.air ? .09 : back ? .01 : .6);
    set(this.out.gain, on ? 1.15 * vol * (o.under ? .75 : 1) : 0, .35); set(this.tone.frequency, o.under ? 380 : o.tube ? 1300 : o.rest ? 1500 : 3600 + 1800 * o.flow, o.under ? .08 : .3); set(this.wet.gain, o.tube || this.held ? 1 : .55, .3);
    if (on) this.fill(c.currentTime + .35); else { this.next = null; if (this.tide) set(this.tide, 1, .4); }
  }
  drop(q, riding) { // stomped it: the bar starts again from the top, on the landing, with everybody in
    const c = this.c, t = c.currentTime; if (!this.held || t - this.held < .35 || !(this.vol > .01)) return; this.held = 0; this.back = t + .3; this.next = t + .02; this.todo = null; if (!riding) return; const d = this.bus.drums, v = .6 + .4 * q; d.gain.cancelScheduledValues(t); d.gain.setValueAtTime(1, t);
    this.note({ part: 'kick', v: 1.5 * v }, t + .02, .3); this.hush(t + .02, .8, 2700, .5, .42 * v, .02, d); this.lv.bass = this.lv.drums = 1; } // a soft cymbal over it
  scratch() { // and when it goes wrong: a hand on the record
    const c = this.c, t = c.currentTime; if (!this.held || !(this.vol > .01)) return; this.held = 0; this.quiet = t + .9; this.next = t + .95; this.todo = null; const q = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), s = c.createBufferSource(); s.buffer = this.noise; q.type = 'bandpass'; q.Q.value = 2.2; o.type = 'triangle';
    const F = q.frequency, W = o.frequency; F.setValueAtTime(500, t); W.setValueAtTime(140, t); for (const [at, f] of [[.09, 2300], [.17, 700], [.25, 2000], [.42, 260]]) { F.exponentialRampToValueAtTime(f, t + at); W.exponentialRampToValueAtTime(f * .3, t + at); } // zip, zip, down
    g.gain.setValueAtTime(0, t); for (const [at, v] of [[.012, .9], [.09, .5], [.11, .9], [.17, .4], [.2, .9], [.45, 0]]) g.gain.linearRampToValueAtTime(v, t + at); const k = c.createGain(); k.gain.value = .12; o.connect(k); k.connect(g); s.connect(q); q.connect(g); g.connect(this.out); s.start(t, Math.random() * 3); o.start(t); s.stop(t + .5); o.stop(t + .5); }
  get home() { return this.song ? this.song.key : 0; }
}
