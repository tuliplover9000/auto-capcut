import React from 'react';
import {INK, L3, No, Yes, heavy, lerp, pop, prog} from '../slime/art';

// Art + physics for WHICH ROW LAUNCHES HIM (src/domino/Domino.tsx).
// A domino pivots about its front bottom corner, so it can only touch the next
// one while gap < height. Every fall and every stop below comes from that.
export type Row = {floor: number; h: number; t: number; xs: number[]; col: string; hi: string; dead: number};
export const BTN = {x0: 716, x1: 790};
export const ROW: Record<L3, Row> = {
  // the decoy: perfectly even, but every gap (104) beats the height (72): stops at once
  A: {floor: 690, h: 72, t: 20, xs: [150, 274, 398, 522, 646], col: '#ffab1f', hi: '#ffe0a0', dead: 0},
  // a gap of 215 against 140: stops
  B: {floor: 915, h: 140, t: 24, xs: [150, 222, 290, 529, 600, 662], col: '#4d8dff', hi: '#b7d2ff', dead: 2},
  // looks broken (one gap of 175), but 210 tall: goes all the way
  C: {floor: 1180, h: 210, t: 28, xs: [150, 238, 441, 535, 630], col: '#ff5d8f', hi: '#ffc0d4', dead: -1},
};
const DEG = 180 / Math.PI;
export const gapAfter = (r: Row, i: number) => (i + 1 < r.xs.length ? r.xs[i + 1] : BTN.x0) - r.xs[i] - r.t;

/** Angles (deg) of a row. hits[i] = time domino i starts to fall; hits[i+1] = when it touches the next. */
export const angles = (r: Row, s: number, hits: number[]): number[] => {
  const n = r.dead >= 0 ? r.dead + 1 : r.xs.length;
  const out = r.xs.map(() => 0);
  let lead = -1;
  for (let i = 0; i < n; i++) if (s >= hits[i]) lead = i;
  if (lead < 0) return out;
  const last = lead === n - 1;
  const lim = last ? (r.dead >= 0 ? 90 : 82) : Math.asin(Math.min(1, gapAfter(r, lead) / r.h)) * DEG;
  const u = prog(s, hits[lead], hits[lead + 1]);
  out[lead] = lim * u * u;
  for (let i = lead - 1; i >= 0; i--) {
    const ph = out[i + 1] / DEG;
    const gi = gapAfter(r, i);
    const a = (ph + Math.asin(Math.max(-1, Math.min(1, ((gi + r.t) * Math.cos(ph) - r.t) / r.h)))) * DEG;
    out[i] = Math.min(90, a);
  }
  return out;
};

export const Slab: React.FC<{x: number; floor: number; h: number; t: number; a?: number; col: string; hi: string; glow?: boolean}> = ({x, floor, h, t, a = 0, col, hi, glow}) => (
  <g transform={`translate(${x + t} ${floor}) rotate(${a})`}>
    {glow ? <rect x={-t - 9} y={-h - 9} width={t + 18} height={h + 18} rx={10} fill="#fff" /> : null}
    <rect x={-t} y={-h} width={t} height={h} rx={Math.min(6, t / 4)} fill={col} stroke={INK} strokeWidth={6} />
    <rect x={-t + 5} y={-h + 7} width={t * 0.24} height={h - 14} rx={2} fill={hi} />
    <line x1={-t + 3} x2={-3} y1={-h / 2} y2={-h / 2} stroke={INK} strokeWidth={4} />
  </g>
);

/** Swinging ball that starts a row. */
export const Ball: React.FC<{r: Row; s: number; i: number; tHit: number}> = ({r, s, i, tHit}) => {
  const L = r.h * 0.62 + 34;
  const py = r.floor - r.h * 0.72 - L + 4;
  const idle = 34 + 9 * Math.sin(s * 5 + i * 2);
  const k = prog(s, tHit - 0.22, tHit);
  const a = s < tHit ? lerp(idle, 0, k * k) : 8 * Math.sin((s - tHit) * 7) * Math.exp(-(s - tHit) * 2);
  return (
    <g>
      <line x1={70} x2={126} y1={py} y2={py} stroke={INK} strokeWidth={14} strokeLinecap="round" />
      <g transform={`translate(126 ${py}) rotate(${a})`}>
        <line y2={L} stroke={INK} strokeWidth={6} />
        <circle cy={L} r={22} fill="#e8413c" stroke={INK} strokeWidth={6} />
        <circle cx={-7} cy={L - 8} r={5} fill="#fff" />
        <circle r={10} fill="#ffd23f" stroke={INK} strokeWidth={5} />
      </g>
    </g>
  );
};

export const Shelf: React.FC<{r: Row; press: number}> = ({r, press}) => (
  <g>
    <rect x={BTN.x0 + 6} y={r.floor - 34 + 22 * press} width={BTN.x1 - BTN.x0 - 12} height={40} rx={16} fill={press > 0.5 ? '#ff8a80' : '#e0262f'} stroke={INK} strokeWidth={6} />
    <rect x={BTN.x0 - 6} y={r.floor - 10} width={BTN.x1 - BTN.x0 + 12} height={16} rx={5} fill="#55586a" stroke={INK} strokeWidth={5} />
    <rect x={40} y={r.floor} width={762} height={26} rx={6} fill="#c98a4b" stroke={INK} strokeWidth={6} />
    <rect x={48} y={r.floor + 5} width={746} height={6} rx={3} fill="#e6b47c" />
  </g>
);
export const Frame: React.FC = () => (
  <g fill="#a86c35" stroke={INK} strokeWidth={6}>
    <path d="M 82 1240 L 764 1530 L 764 1500 L 82 1210 Z" />
    {[56, 764].map((x) => <rect key={x} x={x} y={550} width={26} height={1010} rx={4} />)}
  </g>
);

/* ── the passenger */
export type Mood = 'worry' | 'panic' | 'joy';
export const Head: React.FC<{s: number; mood: Mood}> = ({s, mood}) => {
  const blink = mood === 'worry' && (s + 0.7) % 2.4 < 0.12 ? 0.1 : 1;
  const wide = mood === 'panic' ? 1.25 : 1;
  const look = mood === 'worry' ? -9 : 0;
  return (
    <g>
      {[-1, 1].map((d) => <circle key={d} cx={d * 60} cy={6} r={14} fill="#f2c29b" stroke={INK} strokeWidth={6} />)}
      <rect x={-58} y={-60} width={116} height={128} rx={50} fill="#f2c29b" stroke={INK} strokeWidth={6} />
      <path d="M -62 -14 Q -76 -78 -22 -74 Q 4 -92 34 -74 Q 74 -64 62 -14 Q 44 -42 6 -36 Q -34 -32 -62 -14 Z" fill="#7a3f1d" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      {[-1, 1].map((d) => (
        <g key={`e${d}`} transform={`translate(${d * 25} 0) scale(${wide} ${blink * wide})`}>
          {mood === 'joy' ? <path d="M -14 5 Q 0 -14 14 5" fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />
            : <><circle r={17} fill="#fff" stroke={INK} strokeWidth={4} /><circle cx={look} r={8} fill={INK} /></>}
        </g>
      ))}
      {mood === 'worry' ? <path d="M -20 40 Q -10 30 0 40 Q 10 50 20 40" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
        : mood === 'panic' ? <ellipse cy={44} rx={16} ry={15} fill="#7a2222" stroke={INK} strokeWidth={5} />
        : <path d="M -24 30 Q 0 62 24 30 Z" fill="#7a2222" stroke={INK} strokeWidth={5} strokeLinejoin="round" />}
    </g>
  );
};

export const RX = 878;
export const WIN_Y = 800; // passenger window: above the right-hand button rail
export const Rocket: React.FC<{s: number; mood: Mood; dy: number; fire: number}> = ({s, mood, dy, fire}) => {
  const j = fire > 0 ? Math.sin(s * 70) * 4 : Math.sin(s * 34) * 1.6;
  const f = fire * (1 + 0.16 * Math.sin(s * 60));
  return (
    <g transform={`translate(${RX + j} ${-dy})`}>
      {fire > 0 ? <>
        <path d={`M -62 1440 Q -84 ${1440 + 190 * f} 0 ${1440 + 400 * f} Q 84 ${1440 + 190 * f} 62 1440 Z`} fill="#ff8a1f" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d={`M -34 1440 Q -44 ${1440 + 110 * f} 0 ${1440 + 250 * f} Q 44 ${1440 + 110 * f} 34 1440 Z`} fill="#ffe45c" />
      </> : null}
      <path d="M -82 1190 Q -120 1330 -104 1562 L -82 1562 L -66 1390 Z" fill="#e8413c" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
      <path d="M 82 1190 Q 150 1330 130 1562 L 104 1562 L 66 1390 Z" fill="#e8413c" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
      <rect x={-56} y={1392} width={112} height={50} rx={8} fill="#55586a" stroke={INK} strokeWidth={7} />
      <path d="M 0 610 Q 80 740 80 960 L 84 1400 L -84 1400 L -80 960 Q -80 740 0 610 Z" fill="#fbfaf6" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
      <path d="M 0 610 Q 34 655 52 716 L -52 716 Q -34 655 0 610 Z" fill="#e8413c" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
      <path d="M -60 1190 L -60 1380" stroke="#d9d5cb" strokeWidth={14} strokeLinecap="round" />
      <rect x={-83} y={1130} width={166} height={36} fill="#4d8dff" stroke={INK} strokeWidth={6} />
      <circle cy={WIN_Y} r={88} fill="#ffd23f" stroke={INK} strokeWidth={8} />
      <circle cy={WIN_Y} r={73} fill="#bfe8ff" stroke={INK} strokeWidth={6} />
      <clipPath id="dom-win"><circle cy={WIN_Y} r={70} /></clipPath>
      <g clipPath="url(#dom-win)"><g transform={`translate(${mood === 'panic' ? Math.sin(s * 44) * 4 : 0} ${WIN_Y + 8 + 3 * Math.sin(s * 5)}) scale(0.88)`}><Head s={s} mood={mood} /></g></g>
      <path d="M -52 765 Q -38 740 -14 732" fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" opacity={0.9} />
    </g>
  );
};

/** Puffs at the base: idle wisps, then a big cloud. */
export const Smoke: React.FC<{s: number; t0: number}> = ({s, t0}) => {
  const big = s >= t0;
  return (
    <g>
      {Array.from({length: big ? 16 : 5}).map((_, i) => {
        const u = (s * (big ? 1.3 : 0.7) + i * 0.37) % 1;
        const d = i % 2 ? 1 : -1;
        const spread = big ? 420 : 150;
        return <circle key={i} cx={RX + d * (30 + spread * u * (0.5 + (i % 3) * 0.25))} cy={1545 - u * (big ? 130 : 40) + (i % 3) * 14} r={(big ? 60 : 18) * (0.5 + u)} fill="#fff" opacity={(1 - u) * (big ? 1 : 0.85)} />;
      })}
    </g>
  );
};

export const Chip: React.FC<{L: L3; k: number; state: 'q' | 'no' | 'yes'}> = ({L, k, state}) => (
  <g transform={`translate(752 ${ROW[L].floor - 84}) scale(${k})`}>
    <circle r={44} fill={state === 'yes' ? '#7be07b' : state === 'no' ? '#c9c4ba' : '#ffd23f'} stroke={INK} strokeWidth={7} />
    <text y={20} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={58} fill={INK}>{L}</text>
  </g>
);

/** The area a falling domino sweeps: proof of how far it reaches. */
export const Reach: React.FC<{r: Row; i: number; k: number; ok: boolean}> = ({r, i, k, ok}) => {
  if (k <= 0) return null;
  const px = r.xs[i] + r.t;
  const a = (Math.PI / 2) * Math.min(1, k);
  const ex = px + r.h * Math.sin(a);
  const ey = r.floor - r.h * Math.cos(a);
  return (
    <g>
      <path d={`M ${px} ${r.floor} L ${px} ${r.floor - r.h} A ${r.h} ${r.h} 0 0 1 ${ex} ${ey} Z`} fill={ok ? '#57d657' : '#ff3b4b'} opacity={0.38} />
      <path d={`M ${px} ${r.floor - r.h} A ${r.h} ${r.h} 0 0 1 ${ex} ${ey}`} fill="none" stroke={ok ? '#1f9d3a' : '#d6182b'} strokeWidth={7} strokeDasharray="14 10" />
    </g>
  );
};
/** the stretch of floor the domino never covers */
export const Short: React.FC<{r: Row; i: number; k: number}> = ({r, i, k}) => {
  if (k <= 0) return null;
  const x0 = r.xs[i] + r.t + r.h;
  const x1 = r.xs[i + 1];
  return <rect x={x0 + 2} y={r.floor - r.h} width={(x1 - x0 - 5) * Math.min(1, k)} height={r.h - 3} fill="#ff3b4b" opacity={0.75} />;
};

/* ── teach panel: the same domino, near and far */
export const Demo: React.FC<{n: 0 | 1; x: number; s: number; t0: number}> = ({n, x, s, t0}) => {
  const k = pop(s, t0 - 0.35);
  if (k <= 0) return null;
  const h = 170;
  const t = 28;
  const g = n ? 215 : 105;
  const xs = [30, 30 + t + g];
  const c = Math.asin(Math.min(1, g / h)) * DEG;
  const u = prog(s, t0, t0 + 0.4);
  const v = prog(s, t0 + 0.4, t0 + 0.75);
  const b = n ? 0 : 88 * v * v;
  const ph = b / DEG;
  const a = n ? 90 * u * u : u < 1 ? c * u * u : Math.min(88, (ph + Math.asin(Math.max(-1, ((g + t) * Math.cos(ph) - t) / h))) * DEG);
  return (
    <g transform={`translate(${x} 700) translate(180 200) scale(${k}) translate(-180 -200)`}>
      <rect x={0} y={300} width={360} height={18} rx={6} fill="#c98a4b" stroke={INK} strokeWidth={5} />
      <Slab x={xs[1]} floor={300} h={h} t={t} a={b} col="#8f6be8" hi="#d8c8ff" />
      <Slab x={xs[0]} floor={300} h={h} t={t} a={a} col="#8f6be8" hi="#d8c8ff" />
      {n ? <No x={170} y={60} k={pop(s, t0 + 0.4)} r={40} /> : <Yes x={290} y={60} k={pop(s, t0 + 0.45)} r={40} />}
      <text x={180} y={408} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={62} fill={INK}>{['REACHES', 'STOPS'][n]}</text>
    </g>
  );
};

/* ── the moon */
export const MoonScene: React.FC<{s: number; t0: number}> = ({s, t0}) => {
  const land = prog(s, t0, t0 + 0.45);
  const hop = Math.abs(Math.sin(Math.max(0, s - t0 - 0.45) * 3.2)) * 46;
  const y = lerp(300, 1130, land * land) - (land >= 1 ? hop : 0);
  const wave = Math.sin(s * 11) * 22;
  const armR = `M 62 60 Q 130 30 ${140 + wave} -50`;
  const armL = 'M -62 60 Q -120 100 -104 150';
  return (
    <g>
      <rect x={-300} y={-300} width={1700} height={2500} fill="#7c8cf0" />
      {Array.from({length: 34}).map((_, i) => <circle key={i} cx={(i * 197) % 1080} cy={430 + ((i * 331) % 900)} r={3 + (i % 3) * 2} fill="#fff" opacity={0.6 + 0.4 * Math.sin(s * 4 + i)} />)}
      <g transform="translate(250 740)">
        <circle r={128} fill="#3fa7f5" stroke={INK} strokeWidth={8} />
        <path d="M -90 -60 Q -30 -110 10 -70 Q 40 -30 -10 0 Q -60 10 -70 50 Q -118 10 -90 -60 Z M 40 20 Q 100 -10 112 30 Q 90 96 40 100 Q 10 60 40 20 Z" fill="#57c75a" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      </g>
      <ellipse cx={540} cy={1980} rx={980} ry={660} fill="#f3efe2" stroke={INK} strokeWidth={9} />
      {([[200, 1560, 90], [820, 1600, 120], [480, 1760, 80], [930, 1440, 46], [330, 1410, 40]] as const).map(([cx, cy, r], i) => <ellipse key={i} cx={cx} cy={cy} rx={r} ry={r * 0.42} fill="#d3cdb9" stroke={INK} strokeWidth={6} />)}
      {/* the winning domino came along */}
      <Slab x={748} floor={1352} h={330} t={46} a={7} col="#ff5d8f" hi="#ffc0d4" />
      <g transform={`translate(520 ${y})`}>
        {[armR, armL].map((d, i) => (
          <g key={i} fill="none" strokeLinecap="round"><path d={d} stroke={INK} strokeWidth={54} /><path d={d} stroke="#fff" strokeWidth={40} /></g>
        ))}
        {[-1, 1].map((d) => <rect key={d} x={d * 38 - 30} y={150} width={60} height={76} rx={18} fill="#fff" stroke={INK} strokeWidth={7} />)}
        <rect x={-82} y={24} width={164} height={160} rx={44} fill="#fff" stroke={INK} strokeWidth={7} />
        <rect x={-34} y={88} width={68} height={44} rx={8} fill="#e8413c" stroke={INK} strokeWidth={5} />
        <circle cy={-50} r={108} fill="#dff4ff" stroke={INK} strokeWidth={8} />
        <g transform="translate(0 -46)"><Head s={s} mood="joy" /></g>
        <path d="M -78 -84 Q -62 -126 -22 -138" fill="none" stroke="#fff" strokeWidth={12} strokeLinecap="round" />
      </g>
    </g>
  );
};
