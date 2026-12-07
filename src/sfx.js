/**
 * Sintesis efek suara UI ringan berbasis Web Audio API (tanpa aset audio eksternal).
 * Volume dijaga rendah dengan kompresor dinamis agar nyaman digunakan di area resepsi.
 */
let ctx = null;
let master = null;
let muted = false;

try {
  muted = localStorage.getItem('vw-muted') === '1';
} catch {
  // Abaikan apabila penyimpanan lokal diblokir browser (mis. mode privat ketat)
}

const getCtx = () => {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
};

const tone = (freq, at, dur, vol, type = 'sine') => {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  // Ramp eksponensial singkat di awal & akhir mencegah bunyi "klik" saat osilator aktif/berhenti
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
};

const buzz = (ms) => {
  try {
    if (!muted) navigator.vibrate?.(ms);
  } catch {
    // Abaikan pada perangkat yang tidak mendukung Vibration API
  }
};

export const sfx = {
  tap()     { tone(880, 0, 0.07, 0.05, 'triangle'); buzz(8); },
  start()   { tone(523, 0, 0.12, 0.07); tone(784, 0.09, 0.16, 0.07); buzz(15); },
  stop()    { tone(784, 0, 0.12, 0.06); tone(523, 0.09, 0.16, 0.06); buzz(15); },
  success() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.45, 0.07)); buzz([20, 40, 20]); },
  error()   { tone(330, 0, 0.14, 0.06, 'triangle'); tone(247, 0.12, 0.22, 0.06, 'triangle'); buzz(40); },
  isMuted() { return muted; },
  setMuted(v) {
    muted = v;
    try {
      localStorage.setItem('vw-muted', v ? '1' : '0');
    } catch {
      // Abaikan bila localStorage tidak tersedia
    }
  },
};
