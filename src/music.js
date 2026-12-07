/**
 * Mesin musik latar prosedural berbasis Web Audio API.
 * Menghasilkan komposisi orisinal tanpa berkas audio eksternal, disesuaikan per tema:
 * - `red`        : Kroncong (flute, gitar, cuk & cak, cello pizzicato)
 * - `orange`     : Gamelan Jawa gaya ketawang (saron, bonang, kenong, gong, kendang, suling)
 * - `green`      : Kecapi suling Sunda berlaras degung
 * - `blue-night` : Gamelan Bali gaya semar pegulingan (kotekan, ombak, gong, suling)
 * - `elegant`    : Piano akustik & angklung bambu
 */

const LS_KEY = 'vowelle.music.wanted';
const FLOOR = 0.0001;

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// PRNG deterministik ringan untuk variasi humanisasi timing & velocity
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Menghitung frekuensi nada ke-i pada tangga pentatonik berbasis sen (mendukung lintas oktaf)
function scaleF(f0, base, i) {
  const L = base.length;
  const o = Math.floor(i / L);
  return f0 * Math.pow(2, (base[((i % L) + L) % L] + 1200 * o) / 1200);
}

function makeNoise(ctx, r) {
  const n = Math.floor(ctx.sampleRate * 2);
  const b = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = r() * 2 - 1;
  return b;
}

// Impulse response sintetis teredam untuk efek ruang (convolution reverb)
function makeIR(ctx, sec, pow, r) {
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * sec);
  const b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let y = 0;
    for (let i = 0; i < n; i++) {
      const x = i / n;
      y += ((r() * 2 - 1) - y) * 0.42;
      d[i] = y * Math.pow(1 - x, pow) * Math.min(1, i / (sr * 0.012));
    }
  }
  return b;
}

class Engine {
  constructor(ctx, out, rand, wet = 0.2) {
    this.ctx = ctx;
    this.r = rand;
    this.bus = ctx.createGain();
    const dry = ctx.createGain();
    const wetG = ctx.createGain();
    wetG.gain.value = wet;
    const conv = ctx.createConvolver();
    conv.buffer = makeIR(ctx, 2.4, 2.8, rand);
    this.bus.connect(dry);
    dry.connect(out);
    this.bus.connect(conv);
    conv.connect(wetG);
    wetG.connect(out);
    this.noise = makeNoise(ctx, rand);
    this.waves = {};
  }
}

function envGain(ctx, dest, t, a, peak, d) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(FLOOR, t);
  g.gain.linearRampToValueAtTime(Math.max(peak, FLOOR * 2), t + a);
  g.gain.exponentialRampToValueAtTime(FLOOR, t + a + d);
  g.connect(dest);
  return g;
}

function partial(ctx, dest, type, f, t, a, peak, d, detune = 0) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (detune) o.detune.value = detune;
  const g = envGain(ctx, dest, t, a, peak, d);
  o.connect(g);
  o.start(t);
  o.stop(t + a + d + 0.05);
  return o;
}

function noiseBurst(e, t, { f = 2000, q = 1, type = 'bandpass', a = 0.002, peak = 0.2, d = 0.05 } = {}) {
  const ctx = e.ctx;
  const s = ctx.createBufferSource();
  s.buffer = e.noise;
  const filt = ctx.createBiquadFilter();
  filt.type = type;
  filt.frequency.value = f;
  filt.Q.value = q;
  const g = envGain(ctx, e.bus, t, a, peak, d);
  s.connect(filt);
  filt.connect(g);
  s.start(t, e.r() * 1.5);
  s.stop(t + a + d + 0.05);
}

// Sintesis instrumen bilah/pencu logam dengan peluruhan parsial inharmonik
function metal(e, f, t, v, { parts, decay = 1.5, a = 0.003, damp = 0.7 }) {
  for (let i = 0; i < parts.length; i++) {
    const pf = f * parts[i][0];
    if (pf > 11000) continue;
    partial(e.ctx, e.bus, 'sine', pf, t, a, v * parts[i][1], decay / (1 + i * damp));
  }
}

const SARON = [[1, 1], [2.4, 0.3], [4.15, 0.12]];
const GENDER = [[1, 1], [2, 0.22], [3.01, 0.08]];
const BONANG = [[1, 1], [2.05, 0.5], [3.1, 0.25], [4.4, 0.12]];
const POT = [[1, 1], [1.98, 0.35], [2.9, 0.12]];
const GONG = [[1, 1], [1.006, 0.7], [2.01, 0.45], [2.99, 0.22], [4.2, 0.1]];
const KETHUK = [[1, 1], [2.7, 0.4]];

function pluck(e, f, t, v, { n = 6, decay = 1.2, rolloff = 1.1, damp = 0.6, click = 0.15, lp = 0 } = {}) {
  const ctx = e.ctx;
  let dest = e.bus;
  if (lp) {
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = lp;
    flt.connect(e.bus);
    dest = flt;
  }
  for (let h = 1; h <= n; h++) {
    const pf = f * h * (1 + 0.0004 * h * h);
    if (pf > 11000) break;
    partial(ctx, dest, 'sine', pf, t, 0.002, v / Math.pow(h, rolloff), decay / (1 + (h - 1) * damp));
  }
  if (click) noiseBurst(e, t, { f: 3500, q: 0.7, type: 'highpass', peak: v * click * 0.2, d: 0.02 });
}

function piano(e, f, t, v, { decay = 2.2 } = {}) {
  const amps = [1, 0.55, 0.32, 0.2, 0.12, 0.07];
  for (let h = 1; h <= 6; h++) {
    const pf = f * h * Math.sqrt(1 + 0.0003 * h * h);
    if (pf > 11000) break;
    const d = decay / (1 + (h - 1) * 0.7);
    partial(e.ctx, e.bus, 'sine', pf, t, 0.003, v * amps[h - 1], d, h === 1 ? 2 : 0);
    if (h === 1) partial(e.ctx, e.bus, 'sine', pf, t, 0.003, v * amps[0] * 0.6, d, -3);
  }
  noiseBurst(e, t, { f: 2500, q: 1, peak: v * 0.06, d: 0.03 });
}

function wave(e, key, imag) {
  if (!e.waves[key]) {
    e.waves[key] = e.ctx.createPeriodicWave(new Float32Array(imag.length), new Float32Array(imag));
  }
  return e.waves[key];
}

function flute(e, f, t, dur, v, { vib = 5.2, depth = 7, breath = 0.05, attack = 0.07, rel = 0.18, glide = 0, harm = [0, 1, 0.28, 0.1, 0.05] } = {}) {
  const ctx = e.ctx;
  dur = Math.max(dur, attack + 0.08);
  const o = ctx.createOscillator();
  o.setPeriodicWave(wave(e, 'flute' + harm.join(), harm));
  o.frequency.setValueAtTime(glide ? f * (1 - glide) : f, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = vib;
  const lg = ctx.createGain();
  lg.gain.setValueAtTime(0, t);
  lg.gain.linearRampToValueAtTime(depth, t + Math.min(0.4, dur * 0.6));
  lfo.connect(lg);
  lg.connect(o.detune);
  const g = ctx.createGain();
  g.gain.setValueAtTime(FLOOR, t);
  g.gain.linearRampToValueAtTime(v, t + attack);
  g.gain.setValueAtTime(v * 0.92, t + dur);
  g.gain.exponentialRampToValueAtTime(FLOOR, t + dur + rel);
  o.connect(g);
  g.connect(e.bus);
  o.start(t);
  lfo.start(t);
  o.stop(t + dur + rel + 0.05);
  lfo.stop(t + dur + rel + 0.05);
  if (breath) {
    const s = ctx.createBufferSource();
    s.buffer = e.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.min(f * 2, 9000);
    bp.Q.value = 5;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(FLOOR, t);
    ng.gain.linearRampToValueAtTime(v * breath, t + attack);
    ng.gain.setValueAtTime(v * breath * 0.9, t + dur);
    ng.gain.exponentialRampToValueAtTime(FLOOR, t + dur + rel);
    s.connect(bp);
    bp.connect(ng);
    ng.connect(e.bus);
    s.start(t, e.r() * 1.5);
    s.stop(t + dur + rel + 0.05);
  }
}

function pad(e, f, t, dur, v, { cut = 1100, a = 0.7, rel = 1.4 } = {}) {
  const ctx = e.ctx;
  const flt = ctx.createBiquadFilter();
  flt.type = 'lowpass';
  flt.frequency.value = cut;
  flt.Q.value = 0.4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(FLOOR, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.setValueAtTime(v, t + dur);
  g.gain.exponentialRampToValueAtTime(FLOOR, t + dur + rel);
  flt.connect(g);
  g.connect(e.bus);
  [-7, 7].forEach((dt) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = dt;
    o.connect(flt);
    o.start(t);
    o.stop(t + dur + rel + 0.05);
  });
}

function angklung(e, f, t, dur, v) {
  const ctx = e.ctx;
  const am = ctx.createGain();
  am.gain.value = 0.55;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 11 + e.r() * 2;
  const lg = ctx.createGain();
  lg.gain.value = 0.45;
  lfo.connect(lg);
  lg.connect(am.gain);
  const g = ctx.createGain();
  g.gain.setValueAtTime(FLOOR, t);
  g.gain.linearRampToValueAtTime(v, t + 0.025);
  g.gain.setValueAtTime(v * 0.9, t + dur);
  g.gain.exponentialRampToValueAtTime(FLOOR, t + dur + 0.3);
  g.connect(am);
  am.connect(e.bus);
  [[1, 1, 0], [2, 0.5, 4], [3, 0.2, 0]].forEach(([r, a, dt]) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f * r;
    o.detune.value = dt;
    const og = ctx.createGain();
    og.gain.value = a;
    o.connect(og);
    og.connect(g);
    o.start(t);
    o.stop(t + dur + 0.35);
  });
  lfo.start(t);
  lfo.stop(t + dur + 0.35);
}

function kendang(e, t, kind, v) {
  const ctx = e.ctx;
  const sweep = (f1, f2, d, peak) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + d * 0.7);
    const g = envGain(ctx, e.bus, t, 0.002, peak, d);
    o.connect(g);
    o.start(t);
    o.stop(t + d + 0.06);
  };
  if (kind === 'dung') {
    sweep(115, 68, 0.3, v * 0.9);
    noiseBurst(e, t, { f: 400, type: 'lowpass', peak: v * 0.25, d: 0.08 });
  } else if (kind === 'tung') {
    sweep(190, 140, 0.22, v * 0.6);
    noiseBurst(e, t, { f: 900, q: 1, peak: v * 0.12, d: 0.05 });
  } else {
    noiseBurst(e, t, { f: 2200, q: 2.5, peak: v * 0.5, d: 0.07 });
    sweep(330, 240, 0.07, v * 0.2);
  }
}

// Efek ombak gamelan Bali dari pelayangan dua bilah berfrekuensi berdekatan
function shimmer(e, f, t, v, { decay = 0.5, beat = 3 } = {}) {
  metal(e, f - beat, t, v * 0.6, { parts: SARON, decay });
  metal(e, f + beat, t, v * 0.6, { parts: SARON, decay });
}

function strum(e, freqs, t, v, { dir = 1, spread = 0.011, decay = 0.28 } = {}) {
  const list = dir > 0 ? freqs : freqs.slice().reverse();
  list.forEach((f, i) => pluck(e, f, t + i * spread, v, { n: 4, decay, damp: 0.9, click: 0.1 }));
}

const jit = (e, x) => x * (0.9 + e.r() * 0.2);
const late = (e, ms = 8) => (e.r() - 0.5) * (ms / 1000);

// Komposisi Red: Kroncong (C mayor, 76 BPM, siklus 8 birama)
const KC = {
  C: { r: 48, f: 55, tri: [60, 64, 67], cuk: [72, 76, 79] },
  Am: { r: 45, f: 52, tri: [57, 60, 64], cuk: [69, 72, 76] },
  F: { r: 41, f: 48, tri: [57, 60, 65], cuk: [69, 72, 77] },
  G7: { r: 43, f: 50, tri: [59, 62, 65], cuk: [71, 74, 77] },
  E7: { r: 40, f: 47, tri: [56, 59, 62], cuk: [68, 71, 74] },
  Dm: { r: 50, f: 57, tri: [57, 62, 65], cuk: [69, 74, 77] },
};
const KC_PROG = [KC.C, KC.C, KC.Am, KC.Am, KC.F, KC.F, KC.G7, KC.G7, KC.C, KC.C, KC.E7, KC.E7, KC.Am, KC.Am, KC.Dm, KC.G7];
const KC_MEL = [
  [0, 76, 3], [3, 79, 1], [4, 84, 4],
  [8, 81, 2], [10, 79, 2], [12, 76, 4],
  [16, 77, 3], [19, 81, 1], [20, 84, 2], [22, 81, 2],
  [24, 79, 4], [28, 74, 2], [30, 77, 2],
  [32, 76, 2], [34, 79, 2], [36, 84, 3], [39, 83, 1],
  [40, 80, 3], [43, 83, 1], [44, 81, 2], [46, 80, 2],
  [48, 81, 3], [51, 76, 1], [52, 72, 4],
  [56, 74, 2], [58, 77, 2], [60, 79, 3],
];
const KC_MEL_AT = {};
KC_MEL.forEach((n) => { KC_MEL_AT[n[0]] = n; });

const red = {
  bpm: 76,
  sub: 2,
  wet: 0.2,
  gain: 0.139,
  step(e, i, t, sd) {
    const c = i % 64;
    const cyc = Math.floor(i / 64);
    const s = c % 8;
    const ch = KC_PROG[Math.floor(c / 4)];
    if (s === 0 || s === 4) {
      pluck(e, mtof(s === 0 ? ch.r : ch.f), t + late(e, 5), jit(e, 0.5), { n: 4, decay: 0.75, lp: 900, click: 0.05 });
    }
    if (s % 2 === 0) {
      const idx = [0, 1, 2, 1][s / 2];
      pluck(e, mtof(ch.tri[idx] + (cyc % 2 ? 12 : 0)), t + late(e), jit(e, 0.3), { n: 5, decay: 0.55, click: 0.12 });
    }
    if (s % 2 === 1) strum(e, ch.cuk.map(mtof), t + late(e, 6), jit(e, 0.2), { dir: (s % 4 === 1) ? 1 : -1, decay: 0.2 });
    if (s === 2 || s === 6) strum(e, ch.tri.map(mtof), t + late(e, 6), jit(e, 0.22), { dir: 1, decay: 0.16 });
    if (s === 0 && c % 8 === 0 && cyc % 2 === 1) {
      ch.tri.forEach((m) => pad(e, mtof(m), t, sd.stepDur * 8, 0.035, { cut: 1300 }));
    }
    const n = KC_MEL_AT[c];
    if (n && !(cyc % 4 === 3 && c < 16)) {
      flute(e, mtof(n[1]), t, sd.stepDur * n[2] * 0.96, jit(e, 0.5), { vib: 5.4, depth: 8, breath: 0.04, glide: n[2] >= 3 ? 0.02 : 0 });
    }
  },
};

// Komposisi Orange: Gamelan Jawa ketawang (16 ketukan per gongan)
const PEL = [0, 120, 270, 670, 800];
const BAL_A = [4, 3, 2, 3, 4, 3, 2, 1, 2, 3, 4, 3, 2, 1, 3, 4];
const BAL_B = [4, 5, 6, 5, 4, 3, 2, 3, 2, 3, 4, 5, 4, 3, 1, 4];

const orange = {
  bpm: 58,
  sub: 2,
  wet: 0.22,
  gain: 0.162,
  step(e, i, t, sd) {
    const f0 = 293.66;
    const beat = Math.floor(i / 2);
    const h = i % 2;
    const cyc = Math.floor(beat / 16);
    const b = beat % 16;
    const bal = cyc % 2 ? BAL_B : BAL_A;
    const x = bal[b];
    const nx = bal[(b + 1) % 16];
    const sb = i % 8;
    const dt = late(e, 6);
    if (h === 0) {
      metal(e, scaleF(f0, PEL, x), t + dt, jit(e, 0.42), { parts: SARON, decay: 0.9 });
      metal(e, scaleF(f0 / 2, PEL, x), t + dt, jit(e, 0.4), { parts: SARON, decay: 1.5 });
      metal(e, scaleF(f0, PEL, x + 5), t + dt, jit(e, 0.28), { parts: BONANG, decay: 1.0 });
      metal(e, scaleF(f0, PEL, x + 5), t + dt, jit(e, 0.2), { parts: SARON, decay: 0.35 });
      if (b % 4 === 3) metal(e, scaleF(f0 / 2, PEL, x), t, jit(e, 0.36), { parts: POT, decay: 1.9 });
      if (b === 5 || b === 13) metal(e, scaleF(f0 / 4, PEL, x), t, jit(e, 0.3), { parts: POT, decay: 3.0 });
      if (b === 15) metal(e, f0 / 4, t, 0.55, { parts: GONG, decay: 7, a: 0.02, damp: 0.35 });
      if (b % 4 === 1) metal(e, 880, t, jit(e, 0.14), { parts: KETHUK, decay: 0.13 });
      if (b % 2 === 1) {
        flute(e, scaleF(f0, PEL, x + 5), t, sd.stepDur * 3.7, jit(e, 0.34), { vib: 4.8, depth: 9, breath: 0.07, glide: 0.025 });
      }
    } else {
      metal(e, scaleF(f0, PEL, nx + 5), t + dt, jit(e, 0.18), { parts: BONANG, decay: 0.8 });
      metal(e, scaleF(f0, PEL, x + 5), t + dt, jit(e, 0.14), { parts: SARON, decay: 0.3 });
      metal(e, scaleF(f0, PEL, (b % 2 ? bal[(b + 2) % 16] : x)), t + dt, jit(e, 0.2), { parts: GENDER, decay: 2.2, a: 0.006 });
    }
    if (sb === 0) kendang(e, t, 'dung', b === 15 ? 0.4 : 0.26);
    if (sb === 3 || sb === 7) kendang(e, t, 'tak', jit(e, 0.12));
    if (sb === 4) kendang(e, t, 'tung', 0.18);
  },
};

// Komposisi Green: Kecapi suling Sunda berlaras degung
const DEG = [0, 150, 390, 690, 840];
const G_CH = [[0, 2, 3], [1, 3, 4], [0, 2, 4], [1, 3, 5], [0, 2, 3], [4, 2, 1], [3, 2, 0], [0, 2, 5]];
const G_MEL = [
  [0, 4, 3], [3, 3, 1], [4, 2, 4],
  [8, 3, 2], [10, 4, 2], [12, 5, 4],
  [16, 6, 3], [19, 5, 1], [20, 4, 2], [22, 3, 2],
  [24, 4, 4], [28, 3, 2], [30, 2, 2],
  [32, 2, 3], [35, 3, 1], [36, 4, 4],
  [40, 5, 2], [42, 6, 2], [44, 7, 4],
  [48, 6, 3], [51, 5, 1], [52, 4, 2], [54, 3, 2],
  [56, 2, 4], [60, 0, 4],
];
const G_MEL_AT = {};
G_MEL.forEach((n) => { G_MEL_AT[n[0]] = n; });

const green = {
  bpm: 62,
  sub: 2,
  wet: 0.3,
  gain: 0.14,
  step(e, i, t, sd) {
    const f0 = 220;
    const c = i % 64;
    const bar = Math.floor(c / 8);
    const s = c % 8;
    const ch = G_CH[bar];
    const dt = late(e, 10);
    if (s % 2 === 0) {
      const idx = ch[[0, 1, 2, 1][s / 2]];
      pluck(e, scaleF(f0, DEG, idx), t + dt, jit(e, 0.4), { n: 5, decay: 1.7, rolloff: 1.2, click: 0.1 });
    } else {
      const idx = ch[[2, 0, 1, 2][(s - 1) / 2]] + 5;
      pluck(e, scaleF(f0, DEG, idx), t + dt, jit(e, 0.27), { n: 4, decay: 1.0, rolloff: 1.2, click: 0.08 });
    }
    const n = G_MEL_AT[c];
    if (n) {
      flute(e, scaleF(f0, DEG, n[1] + 5), t, sd.stepDur * n[2] * 0.97, jit(e, 0.5), { vib: 4.8, depth: 10, breath: 0.09, glide: 0.03, attack: 0.09 });
    }
    if (s === 0 && bar % 2 === 0) kendang(e, t, 'dung', 0.2);
    if (s === 6 && bar % 2 === 1) kendang(e, t, 'tak', 0.1);
    if (c === 0) metal(e, f0 / 2, t, 0.3, { parts: GONG, decay: 6, a: 0.02, damp: 0.35 });
  },
};

// Komposisi Blue-Night: Gamelan Bali semar pegulingan (interlocking kotekan polos/sangsih)
const BAL5 = [0, 120, 270, 680, 820];
const POKOK_A = [3, 2, 1, 2, 3, 4, 3, 2];
const POKOK_B = [4, 3, 1, 2, 3, 2, 1, 0];

const blue = {
  bpm: 84,
  sub: 4,
  wet: 0.26,
  gain: 0.178,
  step(e, i, t, sd) {
    const f0 = 293.66;
    const c = i % 64;
    const cyc = Math.floor(i / 64);
    const pok = cyc % 2 ? POKOK_B : POKOK_A;
    const p = pok[Math.floor(c / 8)];
    const s8 = c % 8;
    const dt = late(e, 5);
    if (s8 === 0) {
      metal(e, scaleF(f0 / 2, BAL5, p), t, jit(e, 0.4), { parts: GENDER, decay: 2.6, a: 0.005 });
      if (Math.floor(c / 8) % 2 === 0) {
        metal(e, scaleF(f0 / 4, BAL5, p), t, jit(e, 0.34), { parts: [[1, 1], [2, 0.3]], decay: 3.5, a: 0.008 });
      }
    }
    const a = p + 5;
    const nn = p + 6;
    const polos = [a, a, nn, a];
    const sangsih = [nn, nn, a, nn];
    const idx = s8 % 2 === 0 ? polos[s8 >> 1] : sangsih[s8 >> 1];
    shimmer(e, scaleF(f0, BAL5, idx), t + dt, jit(e, 0.2), { decay: 0.42 });
    if (c % 4 === 0) metal(e, 1046, t, 0.07, { parts: KETHUK, decay: 0.1 });
    if (c === 0 && cyc % 2 === 0) metal(e, f0 / 4, t, 0.55, { parts: GONG, decay: 7, a: 0.02, damp: 0.35 });
    if (c === 32) metal(e, f0 / 3, t, 0.38, { parts: GONG, decay: 4.5, a: 0.015, damp: 0.4 });
    if (c % 16 === 0 && (cyc % 2 === 1 || c >= 32)) {
      flute(e, scaleF(f0, BAL5, p + 5), t, sd.stepDur * 14, jit(e, 0.36), { vib: 5.5, depth: 12, breath: 0.1, glide: 0.04, attack: 0.1 });
    }
    if (c % 16 === 0) kendang(e, t, 'dung', 0.24);
    if (c % 16 === 8 || c % 16 === 11) kendang(e, t, 'tak', 0.12);
    if (c % 4 === 2 && e.r() < 0.18) metal(e, scaleF(f0, BAL5, p + 10), t + dt, jit(e, 0.1), { parts: BONANG, decay: 1.4 });
  },
};

// Komposisi Elegant: Piano akustik & angklung bambu (D mayor, 66 BPM)
const EL = {
  D: { b: 38, tri: [62, 66, 69], top: [74, 78, 81] },
  A: { b: 45, tri: [61, 64, 69], top: [73, 76, 81] },
  Bm: { b: 47, tri: [62, 66, 71], top: [74, 78, 83] },
  Fs: { b: 42, tri: [61, 66, 69], top: [73, 78, 81] },
  G: { b: 43, tri: [62, 67, 71], top: [74, 79, 83] },
};
const EL_PROG = [EL.D, EL.A, EL.Bm, EL.Fs, EL.G, EL.D, EL.G, EL.A];
const EL_MEL = [
  [0, 78, 4], [4, 81, 2], [6, 78, 2],
  [8, 76, 4], [12, 73, 2], [14, 76, 2],
  [16, 74, 3], [19, 78, 1], [20, 83, 4],
  [24, 81, 3], [27, 78, 1], [28, 73, 4],
  [32, 74, 2], [34, 79, 2], [36, 83, 4],
  [40, 81, 3], [43, 78, 1], [44, 74, 4],
  [48, 79, 3], [51, 83, 1], [52, 86, 2], [54, 83, 2],
  [56, 85, 4], [60, 81, 4],
];
const EL_MEL_AT = {};
EL_MEL.forEach((n) => { EL_MEL_AT[n[0]] = n; });

const elegant = {
  bpm: 66,
  sub: 2,
  wet: 0.28,
  gain: 0.199,
  step(e, i, t, sd) {
    const c = i % 64;
    const cyc = Math.floor(i / 64);
    const bar = Math.floor(c / 8);
    const s = c % 8;
    const ch = EL_PROG[bar];
    const dt = late(e, 7);
    if (s === 0) piano(e, mtof(ch.b), t, jit(e, 0.5), { decay: 2.8 });
    if (s === 4) piano(e, mtof(ch.b + 7), t + dt, jit(e, 0.34), { decay: 2.2 });
    if (s !== 0 && s !== 4) piano(e, mtof(ch.tri[(s % 4) - 1]), t + dt, jit(e, 0.24), { decay: 1.7 });
    const n = EL_MEL_AT[c];
    if (n) piano(e, mtof(n[1]), t + dt, jit(e, 0.42), { decay: 2.6 });
    const ang = { 0: 1, 3: 0, 4: 2, 7: 1 }[s];
    if (ang !== undefined) angklung(e, mtof(ch.top[ang]), t + dt, sd.stepDur * 1.8, jit(e, 0.14));
    if (cyc % 2 === 1 && n && c >= 32) angklung(e, mtof(n[1] - 12), t + dt, sd.stepDur * n[2] * 0.9, 0.1);
    if (s === 0) ch.tri.forEach((m) => pad(e, mtof(m), t, sd.stepDur * 8, 0.03, { cut: 1500, a: 0.9 }));
  },
};

const THEMES = { red, orange, green, 'blue-night': blue, elegant };
const DEFAULT_THEME = 'red';

const stepDur = (th) => 60 / th.bpm / th.sub;

function scheduleSteps(th, e, st, until) {
  const sd = { stepDur: stepDur(th) };
  while (st.t < until) {
    if (st.t >= st.floor) th.step(e, st.i, st.t, sd);
    st.i += 1;
    st.t = st.t0 + st.i * sd.stepDur;
  }
}

function createMasterChain(ctx, base = 0.9) {
  const masterGain = ctx.createGain();
  masterGain.gain.value = base;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 9500;
  lp.Q.value = 0.5;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20;
  comp.knee.value = 12;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  masterGain.connect(lp);
  lp.connect(comp);
  comp.connect(ctx.destination);
  return masterGain;
}

const BASE_VOL = 0.9;
const DUCK_LEVEL = { rec: 0, preview: 0.2 };

let ctx = null;
let master = null;
let player = null;
let theme = DEFAULT_THEME;
let wanted = false;
const ducks = new Set();
let listening = false;

try {
  wanted = localStorage.getItem(LS_KEY) === '1';
} catch {
  // Abaikan pada mode privat
}

function persist() {
  try {
    localStorage.setItem(LS_KEY, wanted ? '1' : '0');
  } catch {
    // Abaikan bila localStorage tidak tersedia
  }
}

function ensureCtx() {
  if (ctx) return ctx;
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  try {
    ctx = new AC({ latencyHint: 'playback' });
  } catch {
    ctx = null;
    return null;
  }
  master = createMasterChain(ctx, BASE_VOL);
  applyDuck();
  if (!listening && typeof document !== 'undefined') {
    listening = true;
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend().catch(() => {});
      else if (wanted && player) ctx.resume().catch(() => {});
    });
  }
  return ctx;
}

// Deteksi tema aktif dari class `.theme-*` pada `.app-wrapper` untuk sinkronisasi otomatis
function domTheme() {
  if (typeof document === 'undefined' || !document.querySelector) return null;
  const el = document.querySelector('.app-wrapper');
  if (!el) return null;
  const m = /(?:^|\s)theme-([a-z-]+)/.exec(typeof el.className === 'string' ? el.className : '');
  return m && THEMES[m[1]] ? m[1] : null;
}

function duckFactor() {
  let f = 1;
  ducks.forEach((k) => {
    f = Math.min(f, DUCK_LEVEL[k] != null ? DUCK_LEVEL[k] : 0.3);
  });
  return f;
}

function applyDuck() {
  if (!ctx || !master) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  // Redam cepat sebelum mikrofon aktif agar suara latar tidak bocor ke rekaman, lalu pulihkan perlahan
  master.gain.setTargetAtTime(BASE_VOL * duckFactor(), ctx.currentTime, ducks.size ? 0.06 : 0.25);
}

function makePlayer(key) {
  const th = THEMES[key] || THEMES[DEFAULT_THEME];
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(master);
  const rand = mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  const e = new Engine(ctx, out, rand, th.wet);
  const t0 = ctx.currentTime + 0.2;
  const st = { i: 0, t: t0, t0, floor: 0 };
  out.gain.setTargetAtTime(th.gain, ctx.currentTime, 0.9);
  let tick = 0;
  const timer = setInterval(() => {
    const now = ctx.currentTime;
    st.floor = now + 0.02;
    scheduleSteps(th, e, st, now + 0.7);
    if (++tick % 6 === 0) {
      const d = domTheme();
      if (d && d !== theme) music.setTheme(d);
    }
  }, 160);
  return {
    stop(fade = 1.2) {
      clearInterval(timer);
      const now = ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setTargetAtTime(0, now, fade / 3);
      setTimeout(() => {
        try {
          out.disconnect();
        } catch {
          // Node sudah dilepas
        }
      }, (fade + 1.5) * 1000);
    },
  };
}

function start() {
  if (!wanted) return;
  if (!ensureCtx()) return;
  ctx.resume().catch(() => {});
  if (!player) {
    const d = domTheme();
    if (d) theme = d;
    player = makePlayer(theme);
  }
}

function stop() {
  if (player) {
    player.stop();
    player = null;
  }
}

export const music = {
  isWanted: () => wanted,

  setWanted(v) {
    wanted = !!v;
    persist();
    if (wanted) start();
    else stop();
  },

  armOnGesture() {
    if (player) return undefined;
    const evts = ['pointerdown', 'keydown', 'touchend'];
    const handler = () => {
      cleanup();
      start();
    };
    const cleanup = () => evts.forEach((n) => window.removeEventListener(n, handler, true));
    evts.forEach((n) => window.addEventListener(n, handler, true));
    return cleanup;
  },

  duck(key, on) {
    if (on) ducks.add(key);
    else ducks.delete(key);
    applyDuck();
  },

  setTheme(key) {
    const next = THEMES[key] ? key : DEFAULT_THEME;
    if (next === theme) return;
    theme = next;
    if (player && ctx) {
      player.stop(1.4);
      player = makePlayer(theme);
    }
  },
};
