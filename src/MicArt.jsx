/**
 * Ilustrasi vektor tombol mikrofon yang menyesuaikan estetika tiap tema pernikahan:
 * - `red`        : Dua cincin kawin bertaut dengan aksen hati (menyatu saat merekam)
 * - `orange`     : Matahari senja di atas garis horizon dan riak air
 * - `elegant`    : Permata segi delapan berfaset dengan sapuan kilau
 * - `blue-night` : Gelombang equalizer melingkar dan taburan bintang
 * - `green`      : Karangan daun botanikal berlapis
 *
 * Seluruh warna mengikuti CSS custom properties tema aktif dan geometri dihitung sekali saat modul dimuat.
 */

const r2 = (n) => Math.round(n * 100) / 100;
const range = (n) => Array.from({ length: n }, (_, i) => i);

// Konversi koordinat polar (0° = atas) ke Kartesius berpusat di (50, 50)
const pt = (r, deg) => {
  const a = (deg * Math.PI) / 180;
  return [r2(50 + r * Math.sin(a)), r2(50 - r * Math.cos(a))];
};

// Tema Blue-Night: equalizer melingkar simetris + bintang berkelip
const BARS = 60;
const barLen = (k) =>
  Math.min(12.5, 3.2 + 7.6 * Math.abs(Math.sin(k * 0.93) * Math.cos(k * 0.37)) + 3.2 * Math.abs(Math.sin(k * 0.21 + 1)));
const SPARK = 'M0 -2.1Q.3 -.3 2.1 0Q.3 .3 0 2.1Q-.3 .3 -2.1 0Q-.3 -.3 0 -2.1Z';

const BLUE_ORNAMENT = (
  <>
    <g className="spin-a"><circle className="ln thin dash" cx="50" cy="50" r="31.2" /></g>
    <g className="spin-slow">
      {range(BARS).map((i) => {
        const k = i <= BARS / 2 ? i : BARS - i;
        const a = (i * 360) / BARS;
        const [x1, y1] = pt(33.5, a);
        const [x2, y2] = pt(33.5 + barLen(k), a);
        return (
          <line
            key={i}
            className="ln bar"
            x1={x1} y1={y1} x2={x2} y2={y2}
            pathLength="1"
            style={{ '--d': `${(0.8 + ((k * 37) % 10) * 0.09).toFixed(2)}s`, animationDelay: `-${(((k * 53) % 17) / 10).toFixed(1)}s` }}
          />
        );
      })}
    </g>
    <g className="spin-b">
      {range(8).map((i) => {
        const [x, y] = pt(49, i * 45 + 22.5);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path className="fl twinkle" d={SPARK} style={{ animationDelay: `-${((i * 7) % 5) * 0.5}s` }} />
          </g>
        );
      })}
    </g>
  </>
);

// Tema Green: karangan daun botanikal tiga lapis
const LEAF_L = 'M50 19C43.4 15.2 43 8 50 3C57 8 56.6 15.2 50 19Z';
const LEAF_S = 'M50 20C46.2 17.6 46.2 12.6 50 9.4C53.8 12.6 53.8 17.6 50 20Z';
const BUD = 'M50 6.6C47.7 4.6 47.7 2.2 50 0.8C52.3 2.2 52.3 4.6 50 6.6Z';

const GREEN_ORNAMENT = (
  <>
    <g className="spin-a">
      {range(10).map((i) => (
        <g key={i} transform={`rotate(${i * 36} 50 50)`}>
          <path className="ln" d={LEAF_L} transform="rotate(22 50 19)" />
          <path className="ln thin" d="M50 19L50 6" transform="rotate(22 50 19)" />
        </g>
      ))}
    </g>
    <g className="spin-b">
      {range(10).map((i) => (
        <path key={i} className="ln fl" d={LEAF_S} transform={`rotate(${i * 36 + 18} 50 50) rotate(-22 50 20)`} />
      ))}
    </g>
    <g className="spin-slow">
      {range(10).map((i) => (
        <path key={i} className="ln fl" d={BUD} transform={`rotate(${i * 36 + 25.5} 50 50)`} />
      ))}
      {range(10).map((i) => {
        const [x, y] = pt(46.4, i * 36 + 7.5);
        return <circle key={`b${i}`} className="fl" cx={x} cy={y} r="0.8" />;
      })}
    </g>
  </>
);

function MicCore({ cx = 50, cy = 50 }) {
  return (
    <>
      <g className="mic-glyph" transform={`translate(${cx - 12} ${cy - 12})`}>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" />
      </g>
      <rect className="mic-stop ma-stop" x={cx - 4.5} y={cy - 4.5} width="9" height="9" rx="2" />
    </>
  );
}

// Tema Red: dua cincin kawin saling mengunci menggunakan clipPath di titik potong atas
const HEART = 'M0 3.4C-5.2 -0.6 -3.8 -5.2 0 -2.4C3.8 -5.2 5.2 -0.6 0 3.4Z';

function RingsArt() {
  const R = 27;
  return (
    <svg className="mic-art" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <clipPath id="ma-x-top"><circle cx="50" cy="26.9" r="7.5" /></clipPath>
      </defs>
      <g className="mic-react">
        <g className="ma-pair">
          <g className="ma-ring ma-ring-a">
            <circle className="ln" cx="36" cy="50" r={R} strokeWidth="2.6" />
            <circle className="ln thin soft" cx="36" cy="50" r={R - 3.2} />
          </g>
          <g className="ma-ring ma-ring-b">
            <circle className="ln" cx="64" cy="50" r={R} strokeWidth="2.6" />
            <circle className="ln thin soft" cx="64" cy="50" r={R - 3.2} />
          </g>
          <g className="ma-weave" clipPath="url(#ma-x-top)">
            <circle className="ma-halo" cx="36" cy="50" r={R} />
            <circle className="ln" cx="36" cy="50" r={R} strokeWidth="2.6" />
            <circle className="ln thin soft" cx="36" cy="50" r={R - 3.2} />
          </g>
          <g transform="translate(50 14)"><path className="fl ma-heart" d={HEART} /></g>
          <g transform="translate(50 86) scale(.7)"><path className="fl ma-heart ma-heart-b" d={HEART} /></g>
        </g>
        <circle className="mic-disc" cx="50" cy="50" r="20.5" />
        <circle className="core-ring" cx="50" cy="50" r="20.5" strokeWidth="1" opacity=".5" />
      </g>
      <MicCore />
    </svg>
  );
}

// Tema Orange: matahari terbit/senja terpotong horizon beserta riak air
function SunsetArt() {
  const SX = 50;
  const SY = 42;
  const HZ = 60;
  const ripples = [
    { y: 65.5, x1: 24, x2: 76, dash: '9 4', p: 13, dir: 1, d: '0s' },
    { y: 71, x1: 14, x2: 86, dash: '16 5', p: 21, dir: -1, d: '-2s' },
    { y: 76.5, x1: 28, x2: 72, dash: '6 4', p: 10, dir: 1, d: '-1s' },
    { y: 82, x1: 18, x2: 82, dash: '12 6', p: 18, dir: -1, d: '-3s' },
  ];
  return (
    <svg className="mic-art" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <clipPath id="ma-sun-clip"><rect x="-10" y="-10" width="120" height={HZ + 10} /></clipPath>
      </defs>
      <g className="mic-react">
        <path className="ln dash ma-glow ma-glow-1" d="M24.8 60A31 31 0 1 1 75.2 60" />
        <path className="ln dash ma-glow ma-glow-2" d="M16.5 60A38 38 0 1 1 83.5 60" />
        <g clipPath="url(#ma-sun-clip)">
          <g className="ma-sun">
            <circle className="mic-disc" cx={SX} cy={SY} r="25" />
            <circle className="core-ring" cx={SX} cy={SY} r="25" strokeWidth="1" opacity=".5" />
            <MicCore cx={SX} cy={SY} />
          </g>
        </g>
        <line className="ln" x1="8" y1={HZ} x2="92" y2={HZ} strokeWidth="1.5" />
        {ripples.map((r, i) => (
          <line
            key={i}
            className="ln ma-ripple"
            x1={r.x1} y1={r.y} x2={r.x2} y2={r.y}
            strokeDasharray={r.dash}
            style={{ '--dir': r.dir, '--p': r.p, animationDelay: r.d, opacity: 0.95 - i * 0.14 }}
          />
        ))}
      </g>
    </svg>
  );
}

// Tema Elegant: geometri permata oktagonal (crown, girdle/mid-facet, dan table)
const oct = (r, rotDeg) =>
  Array.from({ length: 8 }, (_, k) => {
    const a = ((rotDeg + 45 * k) * Math.PI) / 180;
    return [50 + r * Math.sin(a), 50 - r * Math.cos(a)];
  });
const pts = (arr) => arr.map((p) => p.map((n) => n.toFixed(2)).join(',')).join(' ');
const fx = (p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;

const CROWN = oct(30, 22.5);
const TABLE = oct(15.5, 22.5);
const MID_FACET = oct(23.5, 0);
const SETTING = oct(37, 22.5);

function GemArt() {
  const facets = [];
  for (let k = 0; k < 8; k++) {
    const prevO = CROWN[(k + 7) % 8];
    const curO = CROWN[k];
    const prevT = TABLE[(k + 7) % 8];
    const curT = TABLE[k];
    facets.push(
      <polygon key={`o${k}`} className="ma-facet" style={{ '--fo': k % 2 ? 0.34 : 0.18 }} points={pts([prevO, MID_FACET[k], curO])} />,
      <polygon key={`i${k}`} className="ma-facet" style={{ '--fo': k % 2 ? 0.14 : 0.3 }} points={pts([MID_FACET[k], prevT, curT])} />,
      <polygon key={`s${k}`} className="ma-facet" style={{ '--fo': k % 2 ? 0.26 : 0.1 }} points={pts([curO, MID_FACET[(k + 1) % 8], curT])} />,
      <polygon key={`t${k}`} className="ma-facet" style={{ '--fo': k % 2 ? 0.1 : 0.26 }} points={pts([curO, MID_FACET[k], curT])} />
    );
  }
  const lines = [];
  for (let k = 0; k < 8; k++) {
    lines.push(
      <path key={`a${k}`} className="ln thin" d={`M${fx(MID_FACET[k])}L${fx(CROWN[(k + 7) % 8])}M${fx(MID_FACET[k])}L${fx(CROWN[k])}`} />,
      <path key={`b${k}`} className="ln thin" d={`M${fx(MID_FACET[k])}L${fx(TABLE[(k + 7) % 8])}M${fx(MID_FACET[k])}L${fx(TABLE[k])}`} />,
      <path key={`c${k}`} className="ln thin" d={`M${fx(CROWN[k])}L${fx(TABLE[k])}`} />
    );
  }
  const spark = 'M0 -4.2C.5 -1 1 -.5 4.2 0C1 .5 .5 1 0 4.2C-.5 1 -1 .5 -4.2 0C-1 -.5 -.5 -1 0 -4.2Z';
  return (
    <svg className="mic-art" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <clipPath id="ma-gem-clip"><polygon points={pts(CROWN)} /></clipPath>
      </defs>
      <g className="mic-react">
        <polygon className="ln beads soft" points={pts(SETTING)} />
        <polygon className="ln thin soft" points={pts(oct(33.5, 22.5))} />
        <polygon className="mic-disc" points={pts(CROWN)} />
        {facets}
        <polygon className="ma-table" points={pts(TABLE)} />
        {lines}
        <polygon className="ln" points={pts(CROWN)} strokeWidth="1.4" />
        <polygon className="ln thin" points={pts(TABLE)} />
        <g clipPath="url(#ma-gem-clip)">
          <g transform="rotate(24 50 50)">
            <rect className="ma-sweep" x="30" y="10" width="9" height="80" />
            <rect className="ma-sweep ma-sweep-2" x="42" y="10" width="3" height="80" />
          </g>
        </g>
      </g>
      <MicCore />
      {[[50, 7.5, 0], [92.5, 50, 0.65], [50, 92.5, 1.3], [7.5, 50, 1.95]].map(([x, y, d], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path className="fl twinkle" d={spark} style={{ animationDelay: `${d}s` }} />
        </g>
      ))}
    </svg>
  );
}

const CIRCULAR_ORNAMENTS = {
  'blue-night': BLUE_ORNAMENT,
  green: GREEN_ORNAMENT,
};

function CircularMicArt({ theme }) {
  return (
    <svg className="mic-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-art={theme}>
      <g className="mic-react">{CIRCULAR_ORNAMENTS[theme]}</g>
      <circle className="mic-disc" cx="50" cy="50" r="27.6" />
      <circle className="core-ring" cx="50" cy="50" r="29.2" />
      <g className="mic-glyph" transform="translate(37.4 37.4) scale(1.05)">
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" />
      </g>
      <rect className="mic-stop" x="40.5" y="40.5" width="19" height="19" rx="4.5" />
    </svg>
  );
}

export default function MicArt({ theme }) {
  if (theme === 'orange') return <SunsetArt />;
  if (theme === 'elegant') return <GemArt />;
  if (CIRCULAR_ORNAMENTS[theme]) return <CircularMicArt theme={theme} />;
  return <RingsArt />;
}
