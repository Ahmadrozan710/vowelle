import { useState, useRef, useEffect, useMemo, Fragment } from 'react';
import { sfx } from './sfx';
import { music } from './music';
import MicArt from './MicArt';
import { supabase } from './lib/supabase';
import './styles/wedding-state.css';

const DEFAULT_LANG = 'id';

const STRINGS = {
  en: {
    heroLine1: 'Leave a Message',
    forWord: (custom) => (custom ? 'for' : 'for the'),
    generic: 'Newlyweds',
    recipientGeneric: 'the Newlyweds',
    weddingLoading: 'Opening the guestbook…',
    weddingInvalid: 'This guestbook link was not found. Please scan the QR code again.',
    weddingFailed: 'Could not load the guestbook. Check your connection and refresh.',
    weddingClosed: 'This guestbook has been closed. Thank you!',
    subtitle1: 'Your words, your voice, your wishes —',
    subtitle2: 'a special message that they’ll keep forever.',
    namePlaceholder: 'Enter your name',
    nameFirst: 'Enter your name first',
    tapToRecord: 'Tap and whisper something lovely',
    tapToStop: 'Tap again to stop',
    upTo: '(up to 60 seconds)',
    waitingMic: 'Waiting for microphone…',
    writeInstead: 'Or write a message',
    previewLabel: (r) => `Message for ${r}`,
    from: (n) => `from ${n}`,
    retake: 'Retake',
    send: 'Send message',
    yourName: 'Your name...',
    textPlaceholder: 'Type your beautiful message here...',
    ideaBtn: 'Need an idea?',
    ideaMore: 'Another idea',
    ideas: [
      'Share the first moment you realized how special they are together...',
      'Tell them your favorite memory with the couple...',
      'Give them one wish for the first year of marriage...',
      'Write a tiny piece of advice you wish someone had told you...',
      'Describe what you love most about the two of them...',
    ],
    back: 'Back',
    sending: 'Sending your message...',
    success: (r) => `Your message has reached ${r}. Thank you.`,
    writeToo: 'Write a message too',
    recordToo: 'Record a voice message too',
    recordAnother: 'Record another',
    writeAnother: 'Write another',
    tryAgain: 'Try again',
    slow: 'Slow connection, please wait a moment…',
    music: 'Music',
    musicOn: 'Turn music off',
    musicOff: 'Turn music on',
    sfxOn: 'Turn sound effects off',
    sfxOff: 'Turn sound effects on',
    play: 'Play preview',
    pause: 'Pause preview',
    previewHint: 'Listen first before sending',
    seek: 'Seek',
    startRec: 'Start recording',
    stopRec: 'Stop recording',
    errors: {
      save: 'Your message was uploaded but could not be saved to the guestbook. Please try again.',
      config: 'Upload settings are incomplete (check the .env file).',
      offline: 'No internet connection. Check your network and try again.',
      failed: 'Your message could not be sent. Please try again.',
      timeout: 'The connection is too slow. Please try again.',
      network: 'A network error occurred. Please try again.',
    },
    mic: {
      short: 'Recording too short. Try again and speak for a moment.',
      denied: 'Microphone access was denied. Allow it in your browser settings, then try again.',
      notFound: 'No microphone found on this device.',
      unsupported: 'This browser can’t record audio. Use “Or write a message” instead.',
      other: 'The microphone can’t be used. Please try again.',
    },
    footer: 'Thank you for being part of our special day ♡',
    flip: 'Flip the card',
    flipBack: 'Back to the front',
    sendLove: 'Send love',
  },
  id: {
    heroLine1: 'Tinggalkan Pesan',
    forWord: () => 'untuk',
    generic: 'Kedua Mempelai',
    recipientGeneric: 'kedua mempelai',
    weddingLoading: 'Membuka buku tamu…',
    weddingInvalid: 'Tautan buku tamu tidak ditemukan. Silakan pindai ulang kode QR.',
    weddingFailed: 'Buku tamu belum bisa dimuat. Periksa koneksi lalu muat ulang halaman.',
    weddingClosed: 'Buku tamu ini sudah ditutup. Terima kasih!',
    subtitle1: 'Kata-kata, suara, dan doamu —',
    subtitle2: 'pesan istimewa yang akan mereka simpan selamanya.',
    namePlaceholder: 'Tulis namamu',
    nameFirst: 'Isi namamu dulu',
    tapToRecord: 'Ketuk lalu bisikkan sesuatu',
    tapToStop: 'Ketuk lagi untuk berhenti',
    upTo: '(maksimal 60 detik)',
    waitingMic: 'Menunggu izin mikrofon…',
    writeInstead: 'Atau tulis pesan',
    previewLabel: (r) => `Pesan untuk ${r}`,
    from: (n) => `dari ${n}`,
    retake: 'Rekam ulang',
    send: 'Kirim pesan',
    yourName: 'Namamu...',
    textPlaceholder: 'Tulis pesan indahmu di sini...',
    ideaBtn: 'Butuh ide?',
    ideaMore: 'Ide lain',
    ideas: [
      'Ceritakan momen saat kamu sadar betapa serasinya mereka berdua...',
      'Tulis kenangan favoritmu bersama kedua mempelai...',
      'Berikan satu doa untuk tahun pertama pernikahan mereka...',
      'Tulis nasihat singkat yang kamu harap pernah kamu dengar dulu...',
      'Ceritakan hal yang paling kamu sukai dari mereka berdua...',
    ],
    back: 'Kembali',
    sending: 'Mengirim pesanmu...',
    success: (r) => `Pesanmu sudah sampai ke ${r}. Terima kasih.`,
    writeToo: 'Tulis pesan juga',
    recordToo: 'Rekam pesan suara juga',
    recordAnother: 'Rekam lagi',
    writeAnother: 'Tulis lagi',
    tryAgain: 'Coba lagi',
    slow: 'Koneksi lambat, mohon tunggu sebentar…',
    music: 'Musik',
    musicOn: 'Matikan musik',
    musicOff: 'Nyalakan musik',
    sfxOn: 'Matikan efek suara',
    sfxOff: 'Nyalakan efek suara',
    play: 'Putar pratinjau',
    pause: 'Jeda pratinjau',
    previewHint: 'Dengarkan dulu sebelum dikirim',
    seek: 'Geser posisi',
    startRec: 'Mulai merekam',
    stopRec: 'Berhenti merekam',
    errors: {
      save: 'Pesanmu terunggah, tetapi belum tercatat di buku tamu. Silakan coba kirim lagi.',
      config: 'Pengaturan upload belum lengkap (cek file .env).',
      offline: 'Tidak ada koneksi internet. Periksa jaringan lalu coba lagi.',
      failed: 'Pesanmu belum terkirim. Silakan coba lagi.',
      timeout: 'Koneksi terlalu lambat. Silakan coba lagi.',
      network: 'Terjadi kesalahan jaringan. Silakan coba lagi.',
    },
    mic: {
      short: 'Rekaman terlalu singkat. Coba lagi dan bicara sebentar.',
      denied: 'Akses mikrofon ditolak. Izinkan di pengaturan browser, lalu coba lagi.',
      notFound: 'Mikrofon tidak ditemukan di perangkat ini.',
      unsupported: 'Browser ini belum mendukung rekaman suara. Gunakan “Atau tulis pesan”.',
      other: 'Mikrofon tidak bisa dipakai. Silakan coba lagi.',
    },
    footer: 'Terima kasih sudah menjadi bagian dari hari istimewa kami ♡',
    flip: 'Putar kartu',
    flipBack: 'Kembali ke sisi depan',
    sendLove: 'Kirim cinta',
  },
};

const DIM_STARS = [[30, 98], [64, 62], [104, 86], [152, 44], [198, 74], [214, 112]];

const f1 = (n) => Math.round(n * 10) / 10;
const bezPt = (p, t) => {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]);
};
const bezAng = (p, t) => {
  const u = 1 - t;
  const d = [0, 1].map((i) => 3 * u * u * (p[1][i] - p[0][i]) + 6 * u * t * (p[2][i] - p[1][i]) + 3 * t * t * (p[3][i] - p[2][i]));
  return (Math.atan2(d[1], d[0]) * 180) / Math.PI;
};
const STAR4 = 'M0 -11C1.1 -4 4 -1.1 11 0C4 1.1 1.1 4 0 11C-1.1 4 -4 1.1 -11 0C-4 -1.1 -1.1 -4 0 -11Z';
const HEART = 'M0 29C-40 3 -36 -29 -14 -29C-6 -29 0 -23 0 -17C0 -23 6 -29 14 -29C36 -29 40 3 0 29Z';
const LEAF = 'M0 0C3 -5.5 11 -5.5 16 0C11 5.5 3 5.5 0 0Z';

const BRANCH_L = [[34, 108], [48, 80], [74, 54], [110, 42]];
const BRANCH_LEAVES = [0.12, 0.3, 0.48, 0.66, 0.84, 1].flatMap((t, k) => {
  const [x, y] = bezPt(BRANCH_L, t);
  const a = bezAng(BRANCH_L, t) + (t === 1 ? 0 : (k % 2 ? 42 : -42));
  const sc = f1(1.1 - t * 0.3);
  return [
    { k, tr: `translate(${f1(x)} ${f1(y)}) rotate(${f1(a)}) scale(${sc})` },
    { k, tr: `translate(${f1(240 - x)} ${f1(y)}) rotate(${f1(180 - a)}) scale(${sc})` },
  ];
});

const SUN_RAYS = Array.from({ length: 9 }, (_, k) => {
  const a = ((20 + k * 17.5) * Math.PI) / 180;
  return `M${f1(120 + 27 * Math.cos(a))} ${f1(96 - 27 * Math.sin(a))}L${f1(120 + 38 * Math.cos(a))} ${f1(96 - 38 * Math.sin(a))}`;
});

// Ilustrasi animasi layar konfirmasi sukses per tema
function SuccessScene({ theme }) {
  const svgProps = { viewBox: '0 0 240 130', 'aria-hidden': true, fill: 'none' };

  if (theme === 'green') {
    return (
      <svg className="stars-scene scene-green" {...svgProps}>
        <path className="c-line strong" pathLength="100" d="M34 108C48 80 74 54 110 42" />
        <path className="c-line strong" pathLength="100" d="M206 108C192 80 166 54 130 42" />
        {BRANCH_LEAVES.map(({ k, tr }, i) => (
          <g key={i} transform={tr}><path className="c-dot" d={LEAF} style={{ '--i': k }} /></g>
        ))}
        {[[84, 30, 1.4], [156, 30, 1.4], [120, 9, 1.8], [34, 108, 2.2], [206, 108, 2.2]].map(([x, y, r], i) => (
          <circle key={i} className="c-dot" cx={x} cy={y} r={r} style={{ '--i': i + 3 }} />
        ))}
        <g transform="translate(120 34)">
          <g className="nova bloom">
            <circle className="nova-halo" r="17" />
            <g className="nova-star">
              {[0, 72, 144, 216, 288].map((a) => (
                <ellipse key={a} cy="-6.5" rx="3.8" ry="6.5" transform={`rotate(${a})`} />
              ))}
            </g>
            <circle r="2.6" style={{ fill: 'var(--field-bg)' }} />
          </g>
        </g>
      </svg>
    );
  }

  if (theme === 'red') {
    return (
      <svg className="stars-scene scene-red" {...svgProps}>
        <path className="c-line" pathLength="100" d="M40 110C78 98 98 114 120 104C142 94 162 112 200 106" />
        <g transform="translate(120 62)">
          <path className="c-line strong" pathLength="100" d={HEART} />
        </g>
        {[[64, 80, 0.2], [180, 54, 0.26], [52, 44, 0.14], [196, 92, 0.16]].map(([x, y, sc], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${sc})`}>
            <path className="c-dot" d={HEART} style={{ '--i': i + 2 }} />
          </g>
        ))}
        <g transform="translate(120 62)">
          <g className="nova bloom">
            <circle className="nova-halo" r="22" />
            <path className="nova-star" d={HEART} transform="scale(0.45)" />
          </g>
        </g>
      </svg>
    );
  }

  if (theme === 'orange') {
    return (
      <svg className="stars-scene scene-orange" {...svgProps}>
        <path className="c-line strong" pathLength="100" d="M44 96H196" />
        <path className="c-line" pathLength="100" d="M30 114C70 104 100 118 140 108S200 106 214 112" />
        {SUN_RAYS.map((d, i) => (
          <path key={i} className="c-line mid" pathLength="100" d={d} style={{ animationDelay: `${1.1 + i * 0.07}s` }} />
        ))}
        <path className="c-line mid" pathLength="100" d="M58 52q6-6 12 0q6-6 12 0" style={{ animationDelay: '1.6s' }} />
        <path className="c-line mid" pathLength="100" d="M166 38q4-4 8 0q4-4 8 0" style={{ animationDelay: '1.8s' }} />
        {[[40, 70], [202, 70], [92, 22], [150, 18]].map(([x, y], i) => (
          <circle key={i} className="c-dot" cx={x} cy={y} r={i % 2 ? 2 : 1.5} style={{ '--i': i }} />
        ))}
        <g className="nova bloom" style={{ transformOrigin: '50% 100%' }}>
          <path className="nova-halo" d="M90 96A30 30 0 0 1 150 96Z" style={{ transformOrigin: '50% 100%' }} />
          <path className="nova-star" d="M100 96A20 20 0 0 1 140 96Z" />
        </g>
      </svg>
    );
  }

  if (theme === 'elegant') {
    return (
      <svg className="stars-scene scene-elegant" {...svgProps}>
        <path className="c-line" pathLength="100" d="M26 84H60" />
        <path className="c-line" pathLength="100" d="M180 84H214" />
        <circle className="c-line strong" pathLength="100" cx="106" cy="84" r="24" />
        <circle className="c-line strong" pathLength="100" cx="134" cy="84" r="24" style={{ animationDelay: '0.45s' }} />
        {[[22, 84, 1.8], [218, 84, 1.8], [120, 116, 1.5]].map(([x, y, r], i) => (
          <circle key={i} className="c-dot" cx={x} cy={y} r={r} style={{ '--i': i }} />
        ))}
        {[[148, 42, 0.38], [94, 36, 0.26], [160, 70, 0.2]].map(([x, y, sc], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${sc})`}>
            <path className="c-dot" d={STAR4} style={{ '--i': i + 4 }} />
          </g>
        ))}
        <g transform="translate(120 52)">
          <g className="nova bloom">
            <circle className="nova-halo" r="15" />
            <path className="gem" d="M-10 -3L-6 -10H6L10 -3L0 10Z" />
            <path className="gem facets" d="M-10 -3H10M-6 -10L-3 -3L0 10M6 -10L3 -3L0 10M-3 -3L0 -10L3 -3" />
          </g>
        </g>
      </svg>
    );
  }

  return (
    <svg className="stars-scene" {...svgProps}>
      <path className="c-line" pathLength="100" d="M30 98L64 62L104 86L152 44L198 74L214 112" />
      {DIM_STARS.map(([x, y], i) => (
        <circle key={i} className="c-dot" cx={x} cy={y} r={i % 2 ? 2.3 : 1.8} style={{ '--i': i }} />
      ))}
      <path className="c-line new" pathLength="100" d="M118 26L152 44" />
      <path className="c-line new" pathLength="100" d="M118 26L64 62" />
      <g transform="translate(118 26)">
        <g className="nova">
          <circle className="nova-halo" r="15" />
          <path className="nova-star" d={STAR4} />
        </g>
      </g>
    </svg>
  );
}

// Guard `userActivation` mencegah warning intervensi Chrome saat event pointerdown awal
const buzz = (pattern) => {
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { navigator.vibrate?.(pattern); } catch { /* Vibration API tidak didukung */ }
};

const rnd = (min, max) => min + Math.random() * (max - min);
const PETAL = 'M0 0C-12 -14 -10 -34 0 -42C10 -34 12 -14 0 0Z';

const SHAPES = {
  heart: { d: HEART, vb: '-42 -32 84 64', w: 20 },
  star: { d: STAR4, vb: '-12 -12 24 24', w: 15 },
  petal: { d: 'M0 0C-6 -7 -5 -17 0 -21C5 -17 6 -7 0 0Z', vb: '-8 -22 16 24', w: 12 },
  leaf: { d: LEAF, vb: '-1 -6 18 12', w: 17 },
  dot: { d: 'M0 -4A4 4 0 1 1 0 4A4 4 0 1 1 0 -4Z', vb: '-5 -5 10 10', w: 8 },
  shard: { d: 'M0 -10L7 -2L0 10L-7 -2Z', vb: '-8 -11 16 22', w: 11 },
  ray: { d: 'M-1.6 -8H1.6V8H-1.6Z', vb: '-3 -9 6 18', w: 5 },
  moon: { d: 'M5 -9A9.5 9.5 0 1 0 9 5A7.5 7.5 0 0 1 5 -9Z', vb: '-10 -10 20 20', w: 13 },
};

const THEME_FX = {
  red: ['heart', 'heart', 'heart', 'star'],
  green: ['petal', 'petal', 'leaf', 'leaf', 'dot'],
  orange: ['ray', 'ray', 'star', 'dot', 'star'],
  elegant: ['shard', 'shard', 'star', 'dot'],
  'blue-night': ['star', 'star', 'star', 'dot', 'moon'],
};

const makeBurst = (id, x, y, theme, mode) => {
  const kinds = THEME_FX[theme] || THEME_FX['blue-night'];
  const boom = mode === 'boom';
  const n = boom ? 30 : mode === 1 ? 5 : 8;
  return {
    id,
    x,
    y,
    boom,
    items: Array.from({ length: n }, (_, i) => {
      const ang = boom ? rnd(0, Math.PI * 2) : rnd(-Math.PI * 0.85, -Math.PI * 0.15);
      const dist = boom ? rnd(90, 210) : rnd(60, 130);
      return {
        i,
        kind: kinds[Math.floor(Math.random() * kinds.length)],
        c: 1 + Math.floor(Math.random() * 3),
        dx: Math.round(Math.cos(ang) * dist),
        dy: Math.round(Math.sin(ang) * dist),
        rot: Math.round(boom ? rnd(-200, 200) : rnd(-40, 40)),
        sc: rnd(0.7, boom ? 1.5 : 1.2).toFixed(2),
        dur: (boom ? rnd(1.1, 1.9) : rnd(1.0, 1.7)).toFixed(2),
        delay: (i * (boom ? 0.008 : 0.03)).toFixed(2),
      };
    }),
  };
};

// Ornamen interaktif pada sisi belakang kartu buku tamu
function LoveObject({ theme }) {
  if (theme === 'green') {
    return (
      <>
        <g className="obj-spin">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <g key={a} transform={`rotate(${a})`}>
              <path className="love-fill" d={PETAL} />
              <path className="love-line" d={PETAL} />
            </g>
          ))}
        </g>
        <g transform="scale(0.55) rotate(22.5)">
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <path key={a} className="love-line thin" d={PETAL} transform={`rotate(${a})`} />
          ))}
        </g>
        <circle className="love-core" r="7" />
      </>
    );
  }
  if (theme === 'orange') {
    return (
      <>
        <g className="obj-spin">
          {Array.from({ length: 12 }, (_, k) => (
            <path key={k} className="love-line" transform={`rotate(${k * 30})`} d={k % 2 ? 'M0 -32V-41' : 'M0 -32V-48'} />
          ))}
        </g>
        <circle className="love-fill" r="23" />
        <circle className="love-line" r="23" />
        <circle className="love-line thin" r="29" />
        <circle className="love-core" r="12" />
      </>
    );
  }
  if (theme === 'elegant') {
    const GEM = 'M-36 -10L-22 -34H22L36 -10L0 40Z';
    const FACETS = [
      ['M-22 -34H22L11 -10H-11Z', 0.14],
      ['M-36 -10L-22 -34L-11 -10Z', 0.3],
      ['M36 -10L22 -34L11 -10Z', 0.3],
      ['M-36 -10H-11L0 40Z', 0.46],
      ['M-11 -10H11L0 40Z', 0.22],
      ['M36 -10H11L0 40Z', 0.46],
    ];
    return (
      <>
        <defs>
          <clipPath id="vw-gem-clip"><path d={GEM} /></clipPath>
        </defs>
        <g transform="translate(0 -3) scale(0.95)">
          {FACETS.map(([d, fo], k) => (
            <path key={k} className="gem-f" d={d} style={{ '--fo': fo }} />
          ))}
          <path className="love-line" d={GEM} />
          <path className="love-line thin" d="M-36 -10H36M-22 -34L-11 -10L0 40M22 -34L11 -10L0 40M-11 -10L0 -34L11 -10" />
          <g clipPath="url(#vw-gem-clip)">
            <g className="gem-shine-move">
              <rect className="gem-shine" x="-11" y="-45" width="22" height="100" transform="skewX(-20)" />
            </g>
          </g>
          {[[-13, -22, 0.55, 0], [25, -26, 0.4, 1], [18, 14, 0.34, 2]].map(([x, y, sc, i]) => (
            <g key={i} transform={`translate(${x} ${y}) scale(${sc})`}>
              <path className="glint" style={{ '--i': i }} d={STAR4} />
            </g>
          ))}
        </g>
      </>
    );
  }
  if (theme === 'red') {
    return (
      <>
        {[0, 1].map((k) => (
          <g key={k} className="ripple" style={{ '--i': k }}>
            <path className="love-line thin" d={HEART} transform="scale(0.85)" />
          </g>
        ))}
        <g transform="scale(0.85)">
          <path className="love-fill" d={HEART} />
          <path className="love-line" d={HEART} />
        </g>
        <path className="love-shine" d="M-26 -8C-29 -15 -26 -21 -19 -21" />
        <g transform="translate(0 -3)">
          {[[-14, 9], [-7, 17], [0, 25], [7, 17], [14, 9]].map(([x, h], i) => (
            <path key={x} className="eq-bar" style={{ '--i': i }} d={`M${x} ${-h / 2}V${h / 2}`} />
          ))}
        </g>
      </>
    );
  }
  const MOON = 'M1.9 -25.9A26 26 0 1 0 24.3 9.3A21 21 0 1 1 1.9 -25.9Z';
  return (
    <>
      <g className="obj-spin">
        {Array.from({ length: 8 }, (_, k) => (
          <path key={k} className="love-core" transform={`rotate(${k * 45}) translate(0 -46) scale(${k % 2 ? 0.28 : 0.4})`} d={STAR4} />
        ))}
      </g>
      <g className="obj-spin rev">
        <circle className="love-line thin" r="36" style={{ strokeDasharray: '1.5 5' }} />
      </g>
      <g transform="translate(5 2)">
        <path className="love-fill" d={MOON} />
        <path className="love-line" d={MOON} />
      </g>
      <g transform="translate(18 -17) scale(0.5)">
        <path className="love-spark" style={{ '--i': 0 }} d={STAR4} />
      </g>
    </>
  );
}

function CatPerch() {
  return (
      <svg className="cat-perch" viewBox="0 0 84 92" aria-hidden="true" fill="none">
        <g className="cat-tail">
          <path className="cat-tail-edge" d="M52 58C68 60 75 70 69 80C66 85 60 85 59 81" />
          <path className="cat-tail-fill" d="M52 58C68 60 75 70 69 80C66 85 60 85 59 81" />
        </g>
        <path className="cat-body" d="M16 14L15 3L23 9Q26 8 29 9L36 3L36 15Q38 22 34 28Q43 33 49 43Q57 54 56 62L23 62Q18 62 18 56Q17 48 21 40Q17 33 16 26Q12 20 16 14Z" />
        <path className="cat-line" d="M22 62L22 50" />
        <path className="cat-line eye" d="M18.5 19.5Q20.5 17.5 22.5 19.5" />
        <circle className="cat-nose" cx="15.2" cy="21.5" r="1" />
        <path className="cat-line whisk" d="M14 23.5L5 22M14 25L6 27.5" />
        <path className="cat-spark" d="M5 4L6 7L9 8L6 9L5 12L4 9L1 8L4 7Z" />
      </svg>
  );
}

function detectLang() {
  const q = new URLSearchParams(window.location.search).get('lang')?.toLowerCase();
  return q === 'id' || q === 'en' ? q : DEFAULT_LANG;
}

function parseInitialLocationState() {
  const path = window.location.pathname.toLowerCase();
  const searchParams = new URLSearchParams(window.location.search);
  const themeQuery = searchParams.get('theme')?.toLowerCase() || '';
  const weddingQuery = searchParams.get('wedding');
  const dateQuery = searchParams.get('date');

  let theme = 'red';
  if (path.includes('green') || themeQuery.includes('green') || themeQuery.includes('botanical')) {
    theme = 'green';
  } else if (path.includes('blue') || themeQuery.includes('blue')) {
    theme = 'blue-night';
  } else if (path.includes('red') || themeQuery.includes('red')) {
    theme = 'red';
  } else if (path.includes('orange') || themeQuery.includes('orange')) {
    theme = 'orange';
  } else if (path.includes('white') || themeQuery.includes('white') || themeQuery.includes('elegant')) {
    theme = 'elegant';
  }

  const sanitizedWeddingId = weddingQuery
    ? weddingQuery
        .trim()
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 50) || 'Demo_Wedding'
    : 'Demo_Wedding';

  const explicitTheme =
    Boolean(themeQuery) || ['green', 'blue', 'red', 'orange', 'white'].some((k) => path.includes(k));

  return {
    theme,
    explicitTheme,
    slug: weddingQuery ? weddingQuery.trim() : '',
    weddingId: sanitizedWeddingId,
    weddingDate: dateQuery ? dateQuery.trim().slice(0, 40) : '',
  };
}

const WAVE_BARS = 40;
const placeholderPeaks = () =>
  Array.from({ length: WAVE_BARS }, (_, i) => 0.3 + 0.5 * Math.abs(Math.sin(i * 0.7 + 1) * Math.cos(i * 0.29 + 0.4)));

function AudioPreview({ src, fallbackDuration, t }) {
  const audioRef = useRef(null);
  const waveRef = useRef(null);
  const draggingRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [decoded, setDecoded] = useState(0);
  const [peaks, setPeaks] = useState(placeholderPeaks);
  const [real, setReal] = useState(false);
  useEffect(() => () => music.duck('preview', false), []);

  // Blob hasil MediaRecorder kerap melaporkan duration === Infinity; utamakan durasi hasil decode PCM
  const total = decoded > 0 ? decoded : (Number.isFinite(duration) && duration > 0 ? duration : fallbackDuration);
  const pct = total ? Math.min(100, (current / total) * 100) : 0;
  const filled = (pct / 100) * WAVE_BARS;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  // Ekstraksi amplitudo RMS per segmen via OfflineAudioContext untuk visualisasi gelombang suara asli
  useEffect(() => {
    if (!src) return undefined;
    let dead = false;
    (async () => {
      try {
        const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!OAC) return;
        const raw = await (await fetch(src)).arrayBuffer();
        const ctx = new OAC(1, 1, 44100);
        const audio = await new Promise((resolve, reject) => {
          const p = ctx.decodeAudioData(raw, resolve, reject);
          if (p && p.catch) p.catch(reject);
        });
        if (dead) return;
        const ch = audio.getChannelData(0);
        const size = Math.max(1, Math.floor(ch.length / WAVE_BARS));
        const rms = Array.from({ length: WAVE_BARS }, (_, i) => {
          let sum = 0; let n = 0;
          const end = Math.min(ch.length, (i + 1) * size);
          const hop = Math.max(1, Math.floor(size / 300));
          for (let j = i * size; j < end; j += hop) { sum += ch[j] * ch[j]; n += 1; }
          return n ? Math.sqrt(sum / n) : 0;
        });
        const max = Math.max(...rms, 1e-4);
        setPeaks(rms.map((v) => 0.14 + 0.86 * Math.pow(v / max, 0.65)));
        setDecoded(audio.duration);
        setReal(true);
      } catch { /* Pertahankan kurva gelombang placeholder */ }
    })();
    return () => { dead = true; };
  }, [src]);

  useEffect(() => {
    if (!playing) return undefined;
    let raf = 0;
    const loop = () => {
      const a = audioRef.current;
      if (a && !draggingRef.current) setCurrent(a.currentTime);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  };

  const seekTo = (frac) => {
    const a = audioRef.current;
    if (!a || !total) return;
    const f = Math.min(1, Math.max(0, frac));
    a.currentTime = f * total;
    setCurrent(f * total);
  };
  const fracFromEvent = (e) => {
    const r = waveRef.current?.getBoundingClientRect();
    return r && r.width ? (e.clientX - r.left) / r.width : 0;
  };
  const onKeyDown = (e) => {
    const step = total ? Math.max(0.03, 1 / total) : 0.05; // kira-kira 1 detik
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); seekTo(pct / 100 + step); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); seekTo(pct / 100 - step); }
    else if (e.key === 'Home') { e.preventDefault(); seekTo(0); }
    else if (e.key === 'End') { e.preventDefault(); seekTo(1); }
  };

  return (
    <div className="player-wrap">
      <p className="player-hint">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 14v-2a8 8 0 0116 0v2" />
          <path d="M4 14a2 2 0 012-2h1v7H6a2 2 0 01-2-2v-3zM20 14a2 2 0 00-2-2h-1v7h1a2 2 0 002-2v-3z" />
        </svg>
        {t.previewHint}
      </p>
      <div className="player">
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onLoadedMetadata={(e) => {
            // Workaround bug Chromium di mana Blob WebM tanpa header durasi mengembalikan Infinity
            const a = e.currentTarget;
            if (a.duration === Infinity) {
              a.currentTime = 1e101;
              a.addEventListener('timeupdate', () => { a.currentTime = 0; }, { once: true });
            }
          }}
          onPlay={() => { setPlaying(true); music.duck('preview', true); }}
          onPause={() => { setPlaying(false); music.duck('preview', false); }}
          onEnded={() => { setPlaying(false); setCurrent(0); music.duck('preview', false); }}
          onTimeUpdate={(e) => { if (!playing) setCurrent(e.target.currentTime); }}
          onDurationChange={(e) => setDuration(e.target.duration)}
        />
        <button type="button" className="player-btn" onClick={toggle} aria-label={playing ? t.pause : t.play}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/> : <path d="M8 5.5v13a.8.8 0 001.2.7l10.4-6.5a.8.8 0 000-1.4L9.2 4.8A.8.8 0 008 5.5z"/>}
          </svg>
        </button>
        <div className="player-body">
          <div
            ref={waveRef}
            className={`wave${real ? ' real' : ''}`}
            role="slider"
            tabIndex={0}
            aria-label={t.seek}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
            aria-valuetext={`${fmt(current)} / ${fmt(total)}`}
            onPointerDown={(e) => { draggingRef.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); seekTo(fracFromEvent(e)); }}
            onPointerMove={(e) => { if (draggingRef.current) seekTo(fracFromEvent(e)); }}
            onPointerUp={() => { draggingRef.current = false; }}
            onPointerCancel={() => { draggingRef.current = false; }}
            onKeyDown={onKeyDown}
          >
            {peaks.map((h, i) => (
              <i key={i} className={i + 1 <= filled ? 'on' : i < filled ? 'now' : ''} style={{ '--h': h.toFixed(3) }} />
            ))}
          </div>
          <div className="player-time"><span>{fmt(current)}</span><span>{fmt(total)}</span></div>
        </div>
      </div>
    </div>
  );
}

export default function GuestBook() {
  const [initialLocation] = useState(parseInitialLocationState);
  const isRegisteredMode = Boolean(supabase && initialLocation.slug);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [guestName, setGuestName] = useState('');

  const [lang] = useState(detectLang);
  const t = STRINGS[lang];
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // Pada mode demo animasi pembuka langsung diputar; pada mode terdaftar menunggu data pernikahan siap
  const [intro, setIntro] = useState(!isRegisteredMode);
  useEffect(() => {
    if (isRegisteredMode) return undefined;
    const id = setTimeout(() => setIntro(false), 2800);
    return () => clearTimeout(id);
  }, [isRegisteredMode]);

  useEffect(() => {
    const targets = '.write-btn,.retake-btn,.send-btn,.mode-switch-btn,.ctl-btn,.player-btn,.mic-button';
    const onDown = (e) => {
      const el = e.target.closest?.(targets);
      if (!el || el.disabled || el.classList.contains('disabled')) return;
      buzz(8);
      const r = el.getBoundingClientRect();
      const d = Math.max(r.width, r.height) * 2;
      const dot = document.createElement('span');
      dot.className = 'tap-ripple';
      dot.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
      el.appendChild(dot);
      dot.addEventListener('animationend', () => dot.remove());
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

  const [currentTheme, setCurrentTheme] = useState(initialLocation.theme);
  const [weddingId, setWeddingId] = useState(initialLocation.weddingId);
  const [weddingDate] = useState(initialLocation.weddingDate);
  const [weddingRecord, setWeddingRecord] = useState(null);
  const [weddingStatus, setWeddingStatus] = useState(isRegisteredMode ? 'loading' : 'demo');

  const isCustomWedding = weddingId !== 'Demo_Wedding';
  const displayWeddingName = weddingRecord?.couple_name || (isCustomWedding ? weddingId.replace(/_/g, ' & ') : t.generic);
  const recordDate = weddingRecord?.wedding_date
    ? new Date(`${weddingRecord.wedding_date}T00:00:00`).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';
  const dateText = weddingDate || recordDate;
  const recipient = isCustomWedding ? displayWeddingName : t.recipientGeneric;

  useEffect(() => {
    const { slug, explicitTheme } = initialLocation;
    if (!supabase || !slug) return undefined;

    let active = true;
    let introTimer = 0;

    supabase
      .from('weddings')
      .select('id, slug, couple_name, wedding_date, default_theme, is_active')
      .eq('slug', slug)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error('Error fetching wedding:', error);
          setWeddingStatus('failed');
          return;
        }
        if (!data) {
          setWeddingStatus('invalid');
          return;
        }
        setWeddingRecord(data);
        setWeddingId(data.slug);
        if (!explicitTheme && data.default_theme) {
          setCurrentTheme(data.default_theme);
        }
        if (data.is_active) {
          setWeddingStatus('ready');
          setIntro(true);
          introTimer = setTimeout(() => {
            if (active) setIntro(false);
          }, 2800);
        } else {
          setWeddingStatus('closed');
        }
      });

    return () => {
      active = false;
      clearTimeout(introTimer);
    };
  }, [initialLocation]);

  const [inputMode, setInputMode] = useState('audio');
  const [textMessage, setTextMessage] = useState('');
  const [ideaIdx, setIdeaIdx] = useState(-1);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);
  const startedAtRef = useRef(0);
  const micWrapRef = useRef(null);
  const meterRafRef = useRef(0);
  const audioCtxRef = useRef(null);

  const [isRequestingMic, setIsRequestingMic] = useState(false);
  const [micError, setMicError] = useState('');
  const [progress, setProgress] = useState(0);
  const [isSlow, setIsSlow] = useState(false);
  const [muted, setMuted] = useState(sfx.isMuted());
  const [musicOn, setMusicOn] = useState(music.isWanted());
  const [angle, setAngle] = useState(0);
  const [dragging, setDragging] = useState(false);
  const flipped = Math.abs(Math.round(angle / 180)) % 2 === 1;
  const sceneRef = useRef(null);
  const cardRef = useRef(null);
  const frontRef = useRef(null);
  const backFaceRef = useRef(null);
  const drag = useRef({ id: null, x0: 0, y0: 0, a0: 0, cur: 0, w: 1, v: 0, lastX: 0, lastT: 0, active: false, moved: false });
  const [stage, setStage] = useState(0);
  const [phase, setPhase] = useState('idle');
  const [tapKey, setTapKey] = useState(0);
  const [bursts, setBursts] = useState([]);
  const burstId = useRef(0);
  const backRef = useRef(null);
  const objRef = useRef(null);
  const timers = useRef([]);
  const idleTimer = useRef(null);
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [lastMode, setLastMode] = useState('audio');
  const [lastGuestName, setLastGuestName] = useState('');
  const uploadingRef = useRef(false);

  const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

  const audioUrl = useMemo(() => (audioBlob ? URL.createObjectURL(audioBlob) : null), [audioBlob]);
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);

  // Pengukur amplitudo real-time untuk menggerakkan indikator cahaya pada tombol mikrofon
  const stopMeter = () => {
    cancelAnimationFrame(meterRafRef.current);
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    micWrapRef.current?.style.setProperty('--level', '0');
  };
  const startMeter = (stream) => {
    try {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      ctx.resume?.().catch(() => {});
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);
      audioCtxRef.current = ctx;
      const data = new Uint8Array(analyser.fftSize);
      let smooth = 0;
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const target = Math.min(1, Math.sqrt(sum / data.length) * 4);
        smooth += (target - smooth) * 0.25;
        micWrapRef.current?.style.setProperty('--level', smooth.toFixed(3));
        meterRafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Abaikan bila Web Audio API dibatasi perangkat; perekaman tetap berjalan normal
    }
  };

  useEffect(() => () => {
    clearInterval(timerRef.current);
    mediaRecorderRef.current?.stream?.getTracks().forEach((tr) => tr.stop());
    cancelAnimationFrame(meterRafRef.current);
    audioCtxRef.current?.close().catch(() => {});
    music.duck('rec', false);
  }, []);

  useEffect(() => {
    if (!(isUploading || audioBlob || textMessage.trim() !== '')) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isUploading, audioBlob, textMessage]);

  const handleRetake = () => {
    sfx.tap();
    setAudioBlob(null);
  };

  const continueAs = (mode) => {
    sfx.tap();
    setGuestName(lastGuestName);
    setInputMode(mode);
    setMicError('');
    setUploadStatus('');
  };

  useEffect(() => (music.isWanted() ? music.armOnGesture() : undefined), []);

  const toggleMusic = () => {
    const next = !musicOn;
    music.setWanted(next);
    setMusicOn(next);
    sfx.tap();
  };

  const later = (fn, ms) => {
    const h = setTimeout(fn, ms);
    timers.current.push(h);
    return h;
  };
  useEffect(() => () => { timers.current.forEach(clearTimeout); clearTimeout(idleTimer.current); }, []);

  // Nonaktifkan fokus keyboard dan pembaca layar pada sisi kartu 3D yang sedang menghadap belakang
  useEffect(() => {
    if (frontRef.current) frontRef.current.inert = flipped;
    if (backFaceRef.current) backFaceRef.current.inert = !flipped;
  }, [flipped]);

  const canDrag = !(isRecording || isUploading);
  const toggleFlip = () => {
    sfx.tap();
    setAngle((a) => (Math.abs(Math.round(a / 180)) % 2 === 1 ? 0 : 180));
  };

  const onScenePointerDown = (e) => {
    if (!canDrag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const d = drag.current;
    d.id = e.pointerId;
    d.x0 = e.clientX;
    d.y0 = e.clientY;
    d.a0 = angle;
    d.cur = angle;
    d.v = 0;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    d.active = false;
    d.moved = false;
    d.w = sceneRef.current?.getBoundingClientRect().width || 1;
  };
  const onScenePointerMove = (e) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.active) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      d.active = true;
      d.moved = true;
      try { sceneRef.current.setPointerCapture(e.pointerId); } catch { /* abaikan */ }
      setDragging(true);
    }
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = 0.8 * d.v + 0.2 * ((e.clientX - d.lastX) / dt);
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    d.cur = d.a0 + (dx / d.w) * 200;
    if (cardRef.current) cardRef.current.style.transform = `rotateY(${d.cur}deg)`;
  };
  const onScenePointerEnd = (e) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    d.id = null;
    if (!d.active) return;
    d.active = false;
    const predicted = d.cur + ((d.v * 160) / d.w) * 200;
    let target = Math.round(predicted / 180) * 180;
    target = Math.max(d.a0 - 180, Math.min(d.a0 + 180, target));
    if (cardRef.current) cardRef.current.style.transform = `rotateY(${target}deg)`;
    if (target !== d.a0) sfx.tap();
    setAngle(target);
    setDragging(false);
  };
  const onSceneClickCapture = (e) => {
    if (drag.current.moved) {
      e.stopPropagation();
      e.preventDefault();
      drag.current.moved = false;
    }
  };

  const sendLove = () => {
    if (phase !== 'idle') return;
    const box = backRef.current?.getBoundingClientRect();
    const obj = objRef.current?.getBoundingClientRect();
    if (!box || !obj) return;
    const x = Math.round(obj.left + obj.width / 2 - box.left);
    const y = Math.round(obj.top + obj.height / 2 - box.top);
    const id = ++burstId.current;
    const addBurst = (mode) => {
      setBursts((prev) => [...prev.slice(-5), makeBurst(id, x, y, currentTheme, mode)]);
      later(() => setBursts((prev) => prev.filter((b) => b.id !== id)), 3000);
    };
    clearTimeout(idleTimer.current);
    setTapKey((k) => k + 1);
    if (stage < 2) {
      const next = stage + 1;
      sfx.tap();
      buzz(10 + next * 8);
      setStage(next);
      addBurst(next);
      idleTimer.current = setTimeout(() => setStage(0), 3200);
      return;
    }
    sfx.success();
    buzz([30, 40, 60]);
    setPhase('boom');
    addBurst('boom');
    later(() => { setStage(0); setPhase('back'); }, 1000);
    later(() => setPhase('idle'), 1800);
  };

  const toggleSound = () => {
    const next = !muted;
    sfx.setMuted(next);
    setMuted(next);
    if (!next) sfx.tap();
  };

  const startRecording = async () => {
    if (isRequestingMic || isRecording) return;
    setMicError('');
    setUploadStatus('');
    // Kecilkan musik latar dan putar efek suara sebelum stream mikrofon mulai direkam agar tidak bocor ke audio
    music.duck('rec', true);
    setIsRequestingMic(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('unsupported');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type });
        if (Date.now() - startedAtRef.current < 1000 || blob.size === 0) {
          setMicError('short');
          sfx.error();
          return;
        }
        setRecordedSeconds(Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)));
        setAudioBlob(blob);
      };

      sfx.start();
      await new Promise((r) => setTimeout(r, 260));
      startedAtRef.current = Date.now();
      recorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      buzz(14);
      startMeter(stream);
      timerRef.current = setInterval(() => setRecordingTime((prev) => prev + 1), 1000);
    } catch (error) {
      console.error('Mic error:', error);
      music.duck('rec', false);
      sfx.error();
      if (error.name === 'NotAllowedError') setMicError('denied');
      else if (error.name === 'NotFoundError') setMicError('notFound');
      else if (error.message === 'unsupported') setMicError('unsupported');
      else setMicError('other');
    } finally {
      setIsRequestingMic(false);
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'recording') {
      clearInterval(timerRef.current);
      recorder.stop();
      recorder.stream.getTracks().forEach((track) => track.stop());
      stopMeter();
      buzz([10, 30, 10]);
      setIsRecording(false);
      sfx.stop();
      music.duck('rec', false);
    }
  };

  useEffect(() => {
    if (isRecording && recordingTime >= 60) stopRecording();
  });

  const handleRecordClick = () => {
    if (guestName.trim() === '' || isRequestingMic) return;
    if (isRecording) stopRecording();
    else startRecording();
  };

  const uploadToCloudinary = (cloudName, resourceType, formData) => new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`);
    xhr.timeout = 60000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      try { resolve(JSON.parse(xhr.responseText)); } catch { reject(new Error('bad-response')); }
    };
    xhr.onerror = () => reject(new Error('network'));
    xhr.ontimeout = () => reject(new Error('timeout'));
    xhr.send(formData);
  });

  const requestUploadSignature = async (publicId) => {
    try {
      const res = await fetch('/api/sign-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publicId }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) return null;
      const data = await res.json();
      return data?.signed ? data : null;
    } catch {
      return null;
    }
  };

  const handleUpload = async () => {
    if (isUploading || uploadingRef.current) return;
    if (inputMode === 'audio' && !audioBlob) return;
    if (inputMode === 'text' && textMessage.trim() === '') return;
    sfx.tap();

    if (!navigator.onLine) {
      setUploadStatus('error:offline');
      sfx.error();
      return;
    }

    uploadingRef.current = true;
    setIsUploading(true);
    setProgress(0);
    setIsSlow(false);
    setUploadStatus('sending');
    const slowTimer = setTimeout(() => setIsSlow(true), 8000);

    const safeName = guestName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9 ]/g, '').trim().replace(/\s+/g, '_').slice(0, 40) || 'Guest';
    const timestamp = new Date().getTime();
    const uniqueFileName = `${weddingId}-${safeName}_${timestamp}`;
    const resourceType = inputMode === 'audio' ? 'video' : 'raw';

    try {
      const signedAuth = await requestUploadSignature(uniqueFileName);
      if (!signedAuth && (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET)) {
        setUploadStatus('error:config');
        sfx.error();
        return;
      }

      const targetCloudName = signedAuth ? signedAuth.cloudName : CLOUDINARY_CLOUD_NAME;
      const formData = new FormData();
      formData.append('public_id', uniqueFileName);

      if (signedAuth) {
        if (signedAuth.assetFolder) {
          formData.append('asset_folder', signedAuth.assetFolder);
        }
        formData.append('overwrite', 'false');
        formData.append('timestamp', String(signedAuth.timestamp));
        formData.append('api_key', signedAuth.apiKey);
        formData.append('signature', signedAuth.signature);
      } else {
        formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
      }

      if (inputMode === 'audio') {
        const ext = audioBlob.type.includes('mp4') ? 'm4a' : audioBlob.type.includes('ogg') ? 'ogg' : 'webm';
        formData.append('file', audioBlob, `${uniqueFileName}.${ext}`);
      } else {
        const textBlob = new Blob([textMessage], { type: 'text/plain' });
        formData.append('file', textBlob, `${uniqueFileName}.txt`);
      }

      const data = await uploadToCloudinary(targetCloudName, resourceType, formData);
      if (data.secure_url) {
        if (weddingRecord) {
          const { error: dbError } = await supabase.from('messages').insert({
            wedding_id: weddingRecord.id,
            wedding_slug: weddingRecord.slug,
            guest_name: guestName.trim(),
            message_type: inputMode,
            file_url: data.secure_url,
            cloudinary_public_id: data.public_id || uniqueFileName,
            text_content: inputMode === 'text' ? textMessage.trim() : null,
            duration_seconds: inputMode === 'audio' ? recordedSeconds : null,
          });
          if (dbError) {
            console.error('Supabase insert error:', dbError);
            setUploadStatus('error:save');
            sfx.error();
            return;
          }
        }
        setUploadStatus('success');
        sfx.success();
        buzz([20, 50, 20, 90]);
        setLastGuestName(guestName);
        setLastMode(inputMode);
        setAudioBlob(null);
        setTextMessage('');
        setGuestName('');
        setInputMode('audio');
      } else {
        console.error('Cloudinary Error:', data?.error?.message || data);
        setUploadStatus('error:failed');
        sfx.error();
      }
    } catch (error) {
      console.error('Upload Error:', error);
      setUploadStatus(error.message === 'timeout' ? 'error:timeout' : 'error:network');
      sfx.error();
    } finally {
      clearTimeout(slowTimer);
      uploadingRef.current = false;
      setIsUploading(false);
      setIsSlow(false);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const isSuccess = uploadStatus === 'success';
  const isError = uploadStatus.startsWith('error:');
  const statusMessage = isUploading || uploadStatus === 'sending'
    ? t.sending
    : isSuccess ? t.success(recipient)
    : isError ? t.errors[uploadStatus.slice(6)]
    : '';
  const isPreview = inputMode === 'audio' && !!audioBlob && !isUploading && uploadStatus === '';
  const micReady = guestName.trim() !== '' && !isRequestingMic && !isRecording;

  const screen = isUploading || uploadStatus === 'sending' ? 'sending'
    : isSuccess ? 'success'
    : isError ? 'error'
    : isPreview ? 'preview'
    : inputMode === 'text' ? 'text'
    : 'record';
  const [screenGen, setScreenGen] = useState({ screen, n: 0 });
  if (screenGen.screen !== screen) setScreenGen({ screen, n: screenGen.n + 1 });

  if (['loading', 'invalid', 'failed', 'closed'].includes(weddingStatus)) {
    const msg = { loading: t.weddingLoading, invalid: t.weddingInvalid, failed: t.weddingFailed, closed: t.weddingClosed }[weddingStatus];
    return (
      <div className={`app-wrapper theme-${currentTheme}`}>
        <div className="wedding-state" role="status">
          <span className="wedding-state-logo">Vowelle</span>
          <p>{msg}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`app-wrapper theme-${currentTheme}${intro ? ' intro' : ''}`}>
      <header className="top-nav">
        <div className="logo-placeholder">
          <svg className="logo-mark" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 27.5C7 20.5 3.5 15.5 3.5 10.8 3.5 7.4 6.1 5 9.2 5c2.8 0 5.1 1.6 6.8 4 1.7-2.4 4-4 6.8-4 3.1 0 5.7 2.4 5.7 5.8 0 4.7-3.5 9.7-12.5 16.7z"/>
            <path d="M10.5 13v3M13.25 11.5v6M16 10v9M18.75 11.5v6M21.5 13v3" strokeWidth="1.7"/>
          </svg>
          <span>Vowelle</span>
        </div>
        <div className="audio-controls">
          <button type="button" className="ctl-btn flip-btn" onClick={toggleFlip} disabled={isRecording || isUploading} aria-pressed={flipped} aria-label={flipped ? t.flipBack : t.flip}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20.5C5.5 15.7 3 12.2 3 8.9C3 6.5 4.8 4.8 7 4.8C9 4.8 10.7 5.9 12 7.8C13.3 5.9 15 4.8 17 4.8C19.2 4.8 21 6.5 21 8.9C21 12.2 18.5 15.7 12 20.5Z"/>
            </svg>
          </button>
          <button type="button" className={`ctl-btn music-btn${musicOn ? ' on' : ''}`} onClick={toggleMusic} aria-pressed={musicOn} aria-label={musicOn ? t.musicOn : t.musicOff}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              {!musicOn && (
                <mask id="music-off-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
                  <rect width="24" height="24" fill="#fff"/>
                  <path d="M3.5 3.5L20.5 20.5" stroke="#000" strokeWidth="4.4" strokeLinecap="round"/>
                </mask>
              )}
              <g mask={musicOn ? undefined : 'url(#music-off-mask)'}>
                <path d="M9 18V6.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>
              </g>
              {!musicOn && <path d="M3.5 3.5L20.5 20.5"/>}
            </svg>
            <span>{t.music}</span>
            {musicOn && <span className="eq" aria-hidden="true"><i/><i/><i/></span>}
          </button>
          <button type="button" className="ctl-btn sound-toggle" onClick={toggleSound} aria-pressed={!muted} aria-label={muted ? t.sfxOff : t.sfxOn}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/>
              {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5"/> : <path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>}
            </svg>
          </button>
        </div>
      </header>

      <div
        ref={sceneRef}
        className={`flip-scene${flipped ? ' flipped' : ''}${dragging ? ' dragging' : ''}`}
        onPointerDown={onScenePointerDown}
        onPointerMove={onScenePointerMove}
        onPointerUp={onScenePointerEnd}
        onPointerCancel={onScenePointerEnd}
        onClickCapture={onSceneClickCapture}
      >
      <div className="flip-card" ref={cardRef} style={{ transform: `rotateY(${angle}deg)` }}>
      <div className="card-frame flip-face flip-front" ref={frontRef}>
      <span className="inner-frame" aria-hidden="true"><i/><i/><i/><i/></span>
      <main className={`main-content${(isUploading || uploadStatus !== '') ? ' show-result' : ''}${isPreview ? ' show-preview' : ''}${screen === 'text' ? ' show-text' : ''}`}>
        <div key={screenGen.n} className={`screen${screenGen.n > 0 ? ' enter' : ''}`}>
        <div className="title-section">
          <div className="ribbon-icon" aria-hidden="true">
            <svg viewBox="0 0 120 16" width="92" height="12" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round">
              <path d="M2 8h44M74 8h44" opacity="0.7"/>
              <path d="M60 12.5C54 8.6 52 6 52 4.2 52 2.6 53.2 1.6 54.7 1.6c1.2 0 2.4.7 3.3 1.9l2-1.5 2 1.5c.9-1.2 2.1-1.9 3.3-1.9 1.5 0 2.7 1 2.7 2.6 0 1.8-2 4.4-8 8.3z" fill="currentColor" stroke="none" transform="translate(0 1.5)"/>
            </svg>
          </div>
          {dateText && <p className="wedding-date">{dateText}</p>}
          <h1>{t.heroLine1} <br/> <span className="for-word">{t.forWord(isCustomWedding)}</span> <span className="script-text" style={{ '--name-scale': Math.min(1, 9 / Math.max(displayWeddingName.length, 1)) }}>{displayWeddingName}</span></h1>
          <p className="subtitle">
            {t.subtitle1} <br/>
            {t.subtitle2}
          </p>
        </div>

        {!audioBlob && uploadStatus === '' && inputMode === 'audio' && (
          <div className="input-section">
            <input
              type="text"
              className="name-input" maxLength={40}
              placeholder={t.namePlaceholder}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              disabled={isRecording}
              autoComplete="given-name"
            />
          </div>
        )}

        {inputMode === 'audio' && !audioBlob && uploadStatus === '' && (
          <>
            <div className="record-section">
              <div ref={micWrapRef} className={`mic-wrap${micReady ? ' ready' : ''}${isRecording ? ' recording' : ''}`}>
                <svg className="mic-ring" viewBox="0 0 100 100" aria-hidden="true" fill="none">
                  <circle className="ring-track" cx="50" cy="50" r="48" />
                  <circle className="ring-fill" cx="50" cy="50" r="48" pathLength="100" style={{ strokeDashoffset: 100 - Math.min(100, (recordingTime / 60) * 100) }} />
                </svg>
                <button
                  className={`mic-button ${isRecording ? 'recording' : ''} ${guestName.trim() === '' || isRequestingMic ? 'disabled' : ''} ${isRequestingMic ? 'requesting' : ''}`}
                  aria-label={isRecording ? t.stopRec : t.startRec}
                  onClick={handleRecordClick}
                  disabled={guestName.trim() === '' || isRequestingMic}
                >
                  <MicArt theme={currentTheme} />
                </button>
              </div>

              <p className="record-instruction" aria-live="polite">
                {isRecording ? (
                  <span className={`rec-time${recordingTime >= 50 ? ' warn' : ''}`}>{formatTime(recordingTime)} / 01:00</span>
                ) : isRequestingMic ? t.waitingMic
                  : guestName.trim() === '' ? t.nameFirst
                  : t.tapToRecord}
                <br/>
                <span className="small-text">{isRecording ? t.tapToStop : t.upTo}</span>
              </p>
              {micError && <p className="inline-note" role="alert">{t.mic[micError]}</p>}
            </div>

            <button className="write-btn" onClick={() => { sfx.tap(); setInputMode('text'); }}>
              <svg className="btn-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20l1-4L16.5 4.5a2 2 0 012.8 0l.2.2a2 2 0 010 2.8L8 19l-4 1z"/><path d="M14 7l3 3"/></svg>
              {t.writeInstead}
            </button>
          </>
        )}

        {inputMode === 'audio' && audioBlob && !isUploading && uploadStatus === '' && (
          <div className="preview-section">
            <div className="preview-head">
              <p className="preview-label">{t.previewLabel(recipient)}</p>
              <h2 className="preview-name">{t.from(guestName)}</h2>
            </div>
            <AudioPreview src={audioUrl} fallbackDuration={recordedSeconds} t={t} />
            <div className="action-buttons">
              <button className="retake-btn" onClick={handleRetake}>
                <svg className="btn-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12a8 8 0 108-8H8"/><path d="M11 1.5L7.5 4 11 6.5"/></svg>
                {t.retake}
              </button>
              <button className="send-btn" onClick={handleUpload}>
                <svg className="btn-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M21 3L10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3z"/></svg>
                {t.send}
              </button>
            </div>
          </div>
        )}

        {inputMode === 'text' && uploadStatus === '' && (
          <div className="text-mode-section">
            <input
              type="text"
              className="name-input" maxLength={40}
              placeholder={t.yourName}
              autoFocus={guestName.trim() === ''}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              autoComplete="given-name"
            />
            <textarea
              className="text-message-input"
              placeholder={ideaIdx >= 0 ? t.ideas[ideaIdx] : t.textPlaceholder}
              value={textMessage}
              onChange={(e) => setTextMessage(e.target.value)}
              rows={6}
              maxLength={300}
              autoFocus={guestName.trim() !== ''}
            />
            <div className="idea-row">
              {textMessage.length === 0 ? (
                <button type="button" className="idea-btn" onClick={() => { sfx.tap(); setIdeaIdx((i) => (i + 1) % t.ideas.length); }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z"/><path d="M19 15v4M17 17h4"/></svg>
                  {ideaIdx >= 0 ? t.ideaMore : t.ideaBtn}
                </button>
              ) : <span />}
              <p className={`char-counter${textMessage.length >= 270 ? ' warn' : ''}`}>{textMessage.length}/300</p>
            </div>

            <div className="action-buttons">
              <button className="retake-btn" onClick={() => { sfx.tap(); setInputMode('audio'); }}>{t.back}</button>
              <button className="send-btn" onClick={handleUpload} disabled={textMessage.trim() === '' || guestName.trim() === ''}>
                {t.send}
              </button>
            </div>
          </div>
        )}

        {(isUploading || uploadStatus !== '') && (
          <div className={`upload-status ${isUploading ? 'is-sending' : isSuccess ? 'is-success' : 'is-error'}`} role="status" aria-live="polite">
            {isSuccess && (
              <div className="celebrate" aria-hidden="true">
                {Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--i': i }} />)}
              </div>
            )}
            <div className={`status-icon-wrap${isSuccess ? ' is-scene' : ''}`}>
              {isUploading ? (
                <svg className="status-icon status-spinner" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="24" cy="24" r="20" opacity="0.2"/>
                  <path d="M24 4a20 20 0 0 1 20 20"/>
                </svg>
              ) : isSuccess ? (
                <>
                  <SuccessScene theme={currentTheme} />
                  {lastGuestName && <p className="star-name">{lastGuestName}</p>}
                </>
              ) : (
                <svg className="status-icon" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="24" cy="24" r="20"/>
                  <path d="M24 14v13M24 33.5v.5"/>
                </svg>
              )}
            </div>
            <p className="status-message">{statusMessage}</p>
            {isUploading && (
              <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                <span style={{ width: `${Math.max(progress, 4)}%` }} />
              </div>
            )}
            {isUploading && isSlow && <p className="slow-hint">{t.slow}</p>}
            {isSuccess && (
              <div className="success-actions">
                <button className="mode-switch-btn" onClick={() => continueAs(lastMode === 'audio' ? 'text' : 'audio')}>
                  {lastMode === 'audio' ? t.writeToo : t.recordToo}
                </button>
                <button className="mode-switch-btn" onClick={() => continueAs(lastMode)}>
                  {lastMode === 'audio' ? t.recordAnother : t.writeAnother}
                </button>
              </div>
            )}
            {!isUploading && isError && (
              <button className="send-btn" onClick={() => { sfx.tap(); setUploadStatus(''); }}>
                {t.tryAgain}
              </button>
            )}
          </div>
        )}
        </div>
      </main>
      <CatPerch />
      </div>

      <div className="card-frame flip-face flip-back" ref={backFaceRef}>
      <span className="inner-frame" aria-hidden="true"><i/><i/><i/><i/></span>
      <div className="main-content back-content" ref={backRef}>
        <div className={`love-wrap${phase !== 'idle' ? ` ${phase}` : ''}`} data-stage={stage}>
          <button type="button" className="love-btn" ref={objRef} onClick={sendLove} aria-label={t.sendLove}>
            <span className="love-squash" key={tapKey}>
              <svg className={`love-heart obj-${currentTheme}`} viewBox="-56 -56 112 112" aria-hidden="true">
                <LoveObject theme={currentTheme} />
                {[[-50, -32, 0.4], [50, -26, 0.3], [46, 36, 0.36]].map(([x, y, sc], i) => (
                  <g key={i} transform={`translate(${x} ${y}) scale(${sc})`}>
                    <path className="love-spark" d={STAR4} style={{ '--i': i }} />
                  </g>
                ))}
              </svg>
            </span>
          </button>
          <div className="love-pips" aria-hidden="true">
            {[0, 1, 2].map((k) => <i key={k} className={k < stage || phase === 'boom' ? 'on' : ''} />)}
          </div>
        </div>
        <button type="button" className="flip-return" onClick={toggleFlip} aria-label={t.flipBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12a8 8 0 108-8H8"/><path d="M11 1.5L7.5 4 11 6.5"/></svg>
        </button>
        {bursts.map((b) => (
          <Fragment key={b.id}>
            {b.boom && (
              <span
                className="boom-flash"
                style={{ background: `radial-gradient(circle at ${b.x}px ${b.y}px, color-mix(in srgb, var(--accent) 40%, transparent), transparent 62%)` }}
              />
            )}
            {b.boom && <span className="shock" style={{ left: b.x, top: b.y }} />}
            {b.items.map((it) => {
              const sh = SHAPES[it.kind];
              return (
                <svg
                  key={it.i}
                  className="fly"
                  viewBox={sh.vb}
                  aria-hidden="true"
                  style={{
                    left: b.x,
                    top: b.y,
                    color: `var(--fly-${it.c})`,
                    width: sh.w,
                    '--dx': `${it.dx}px`,
                    '--dy': `${it.dy}px`,
                    '--rot': `${it.rot}deg`,
                    '--sc': it.sc,
                    animationDuration: `${it.dur}s`,
                    animationDelay: `${it.delay}s`,
                  }}
                >
                  <path d={sh.d} />
                </svg>
              );
            })}
          </Fragment>
        ))}
      </div>
      <CatPerch />
      </div>
      </div>
      </div>

      <footer className="footer">
        {t.footer}
      </footer>
    </div>
  );
}