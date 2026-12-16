import React from 'react';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';

// Art + geometry for WHO GETS SLIMED (src/slime/Slime.tsx). Every exit starts
// to run when the slime reaches the lip of that pipe's highest point.
export const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
export const INK = '#1b1b22';
export const SLIME = '#4fcf2a';
export const SLIME_HI = '#a6f06a';
export const PW = 60; // inner pipe width
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const prog = (s: number, a: number, b: number) => clamp01((s - a) / Math.max(0.01, b - a));
export const pop = (s: number, t0: number, d = 0.35) => (s < t0 ? 0 : 1 + 0.25 * Math.sin(clamp01((s - t0) / d) * Math.PI) * (1 - clamp01((s - t0) / d)));

/* ── geometry */
export type P = [number, number];
export type Box = {x0: number; x1: number; y0: number; y1: number};
export type L3 = 'A' | 'B' | 'C';
export const MAIN: Box = {x0: 430, x1: 650, y0: 560, y1: 808};
export const SIDE: Box = {x0: 272, x1: 428, y0: 850, y1: 1030};
export const MOUTH = 1088;
export const PIPE: Record<'L' | L3, P[]> = {
  L: [[430, 708], [350, 708], [350, 836]],
  C: [[600, 808], [600, 872], [722, 872], [722, 600], [840, 600], [840, MOUTH]],
  A: [[272, 920], [195, 920], [195, MOUTH]],
  B: [[428, 1000], [548, 1000], [548, MOUTH]],
};
export const SPILL_MAIN = 708 + PW / 2; // lip of the left exit
export const SPILL_SIDE = 920 + PW / 2; // lip of A's exit
export const PLUG = {x0: 438, x1: 520};
export const len = (p: P[]) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
export const cut = (p: P[], d: number): P[] => {
  const out: P[] = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (d >= l) { out.push(p[i]); d -= l; continue; }
    out.push([lerp(p[i - 1][0], p[i][0], d / l), lerp(p[i - 1][1], p[i][1], d / l)]);
    break;
  }
  return out;
};
export const dOf = (p: P[]) => p.map((q, i) => `${i ? 'L' : 'M'} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');

/* ── pipes and tanks */
export const PipeBack: React.FC<{p: P[]}> = ({p}) => (
  <g fill="none" strokeLinejoin="round">
    <path d={dOf(p)} stroke={INK} strokeWidth={PW + 16} />
    <path d={dOf(p)} stroke="#f4fbff" strokeWidth={PW} />
  </g>
);
export const PipeSlime: React.FC<{p: P[]; d: number; hi?: boolean; s: number}> = ({p, d, hi, s}) => (d <= 1 ? null : (
  <g fill="none" strokeLinejoin="round">
    <path d={dOf(cut(p, d))} stroke={SLIME} strokeWidth={PW - 6} />
    {hi ? <path d={dOf(cut(p, d))} stroke={SLIME_HI} strokeWidth={10} strokeDasharray="36 48" strokeDashoffset={-s * 260} strokeLinecap="round" /> : null}
  </g>
));
export const PipeShine: React.FC<{p: P[]}> = ({p}) => (
  <path d={dOf(p)} transform="translate(-15 -15)" fill="none" stroke="#fff" strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" opacity={0.75} />
);
export const Mouth: React.FC<{x: number}> = ({x}) => <rect x={x - 47} y={MOUTH - 18} width={94} height={28} rx={8} fill="#ffd23f" stroke={INK} strokeWidth={7} />;
export const Drip: React.FC<{u: number}> = ({u}) => <path d={`M 540 ${lerp(520, 770, u * u)} q 20 26 14 38 q -14 14 -28 0 q -6 -12 14 -38 Z`} fill={SLIME} stroke={INK} strokeWidth={4} />;

export const Tank: React.FC<{b: Box; level: number; s: number; pouring: boolean}> = ({b, level, s, pouring}) => {
  const w = b.x1 - b.x0;
  const n = 12;
  const amp = pouring ? 5 : 2.5;
  const top = Array.from({length: n + 1}).map((_, i) => `L ${(b.x0 + (i / n) * w).toFixed(1)} ${(level + amp * Math.sin(i * 1.1 + s * 7)).toFixed(1)}`).join(' ');
  return (
    <g>
      <rect x={b.x0} y={b.y0} width={w} height={b.y1 - b.y0} fill="#f4fbff" />
      {level < b.y1 - 2 ? <path d={`M ${b.x0} ${b.y1} ${top} L ${b.x1} ${b.y1} Z`} fill={SLIME} /> : null}
      {b.y1 - level > 34 ? [0.2, 0.5, 0.78].map((f, i) => (
        <circle key={i} cx={b.x0 + f * w} cy={lerp(b.y1 - 12, level + 16, (s * 0.6 + i * 0.37) % 1)} r={7 + i * 2} fill={SLIME_HI} />
      )) : null}
    </g>
  );
};
export const TankRim: React.FC<{b: Box; gaps: Array<['l' | 'r', number]>; drain?: number}> = ({b, gaps, drain}) => {
  const wall = (side: 'l' | 'r') => {
    const x = side === 'l' ? b.x0 : b.x1;
    const segs: P[] = [];
    let y = b.y0;
    for (const c of gaps.filter((q) => q[0] === side).map((q) => q[1])) { segs.push([y, c - PW / 2]); y = c + PW / 2; }
    segs.push([y, b.y1]);
    return segs.filter(([m, n]) => n > m).map(([m, n], i) => <line key={`${side}${i}`} x1={x} x2={x} y1={m} y2={n} stroke={INK} strokeWidth={10} strokeLinecap="round" />);
  };
  return (
    <g>
      {wall('l')}{wall('r')}
      {(drain ? [[b.x0, drain - PW / 2], [drain + PW / 2, b.x1]] : [[b.x0, b.x1]]).map(([m, n]) => <line key={m} x1={m} x2={n} y1={b.y1} y2={b.y1} stroke={INK} strokeWidth={10} strokeLinecap="round" />)}
      <rect x={b.x0 + 16} y={b.y0 + 14} width={12} height={(b.y1 - b.y0) * 0.3} rx={6} fill="#fff" opacity={0.85} />
    </g>
  );
};
export const Plug: React.FC<{x0: number; x1: number; y: number; k?: number}> = ({x0, x1, y, k = 1}) => {
  const w = x1 - x0;
  return (
    <g transform={`translate(${(x0 + x1) / 2} ${y}) scale(${k})`} stroke="#ffd9c7" strokeWidth={5}>
      <rect x={-w / 2} y={-PW / 2} width={w} height={PW} rx={6} fill="#c8452f" stroke={INK} strokeWidth={6} />
      <line x1={-w / 2 + 4} x2={w / 2 - 4} y1={0} y2={0} />
      <line x1={0} x2={0} y1={-PW / 2 + 4} y2={0} />
      <line x1={-w / 4} x2={-w / 4} y1={0} y2={PW / 2 - 4} />
      <line x1={w / 4} x2={w / 4} y1={0} y2={PW / 2 - 4} />
    </g>
  );
};

/* ── the three contestants */
export const GUY = {
  A: {x: 195, skin: '#f2c29b', hair: '#6a3d22', shirt: '#ff7a3d', w: 0.94},
  B: {x: 548, skin: '#a96f48', hair: '#22191a', shirt: '#3f7df0', w: 1},
  C: {x: 840, skin: '#ecb48c', hair: '#e3b23a', shirt: '#e0558f', w: 0.98},
} as const;
const HAIR: Record<L3, string> = {
  A: 'M -74 -18 Q -86 -92 -20 -88 Q 10 -104 44 -84 Q 84 -76 74 -18 Q 50 -52 8 -44 Q -40 -36 -74 -18 Z',
  B: 'M -74 -10 Q -92 -54 -58 -70 Q -44 -98 -10 -88 Q 24 -102 48 -78 Q 88 -64 74 -10 Q 62 -44 0 -46 Q -62 -44 -74 -10 Z',
  C: 'M -74 -10 L -78 -62 L -50 -54 L -38 -92 L -10 -62 L 14 -96 L 32 -62 L 62 -84 L 74 -10 Q 40 -46 0 -42 Q -44 -44 -74 -10 Z',
};
export type Mood = 'nervous' | 'phew' | 'slimed' | 'panic';
export const Guy: React.FC<{L: L3; s: number; mood: Mood; jump: number; cover: number}> = ({L, s, mood, jump, cover}) => {
  const g = GUY[L];
  const i = 'ABC'.indexOf(L);
  const bob = Math.sin(s * 5 + i * 2) * 4;
  const shake = mood === 'panic' ? Math.sin(s * 46) * 5 : 0;
  const blink = (s + 0.6 + i * 0.8) % 2.5 < 0.12 ? 0.1 : 1;
  const up = mood === 'slimed' ? 0 : -8;
  const c = (y0: number, y1: number) => lerp(y0, y1, cover);
  const arm = (d: number) => `M ${d * 110} 190 Q ${d * 128} 330 ${d * 60} 372`;
  return (
    <g transform={`translate(${g.x + shake} ${1204 + bob - jump * 26})`}>
      <g transform={`scale(${g.w} 1)`}>
        <path d="M -112 760 L -112 168 Q -106 96 -44 88 L 44 88 Q 106 96 112 168 L 112 760 Z" fill={g.shirt} stroke={INK} strokeWidth={7} />
        <rect x={-28} y={60} width={56} height={44} fill={g.skin} stroke={INK} strokeWidth={6} />
        {[-1, 1].map((d) => (
          <g key={d} fill="none" strokeLinecap="round">
            <path d={arm(d)} stroke={INK} strokeWidth={46} /><path d={arm(d)} stroke={g.skin} strokeWidth={32} />
          </g>
        ))}
        <rect x={-66} y={196} width={132} height={132} rx={14} fill="#fffdf4" stroke={INK} strokeWidth={7} />
        <text y={296} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={100} fill={INK}>{L}</text>
        {[-1, 1].map((d) => <circle key={`h${d}`} cx={d * 62} cy={334} r={24} fill={g.skin} stroke={INK} strokeWidth={6} />)}
      </g>
      {[-1, 1].map((d) => <circle key={d} cx={d * 72} cy={6} r={16} fill={g.skin} stroke={INK} strokeWidth={6} />)}
      <rect x={-70} y={-72} width={140} height={150} rx={60} fill={g.skin} stroke={INK} strokeWidth={7} />
      <path d={HAIR[L]} fill={g.hair} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
      {cover > 0.5 ? <path d={`M -104 170 Q -90 92 -40 90 L 40 90 Q 90 92 104 170 Q 92 ${c(130, 220)} 74 176 Q 50 ${c(100, 262)} 30 166 Q 0 ${c(150, 206)} -30 170 Q -54 ${c(90, 280)} -74 172 Q -90 ${c(130, 224)} -104 170 Z`} fill={SLIME} stroke={INK} strokeWidth={6} strokeLinejoin="round" /> : null}
      {cover > 0 ? (
        <g>
          <path d={`M -82 ${c(-60, 30)} Q -96 -96 0 -104 Q 96 -96 82 ${c(-60, 30)} Q 78 ${c(-40, 74)} 62 ${c(-50, 34)} Q 48 ${c(-50, 12)} 34 ${c(-44, 60)} Q 20 ${c(-50, 96)} 4 ${c(-50, 46)} Q -12 ${c(-50, 20)} -28 ${c(-44, 70)} Q -44 ${c(-50, 104)} -56 ${c(-50, 40)} Q -74 ${c(-40, 80)} -82 ${c(-60, 30)} Z`} fill={SLIME} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <path d="M -50 -70 Q -20 -90 20 -86" fill="none" stroke={SLIME_HI} strokeWidth={12} strokeLinecap="round" />
        </g>
      ) : null}
      {[-1, 1].map((d) => (
        <g key={`e${d}`} transform={`translate(${d * 30} -4) scale(1 ${mood === 'nervous' ? blink : 1.2})`}>
          {mood === 'phew' ? <path d="M -16 4 Q 0 -16 16 4" fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" /> : (
            <><ellipse rx={20} ry={20} fill="#fff" stroke={INK} strokeWidth={4} /><circle cy={up} r={9} fill={INK} /></>
          )}
        </g>
      ))}
      {mood === 'phew' ? <path d="M -26 34 Q 0 68 26 34 Z" fill="#7a2222" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        : mood === 'nervous' ? <path d="M -24 46 Q -12 34 0 46 Q 12 58 24 46" fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />
        : <ellipse cy={48} rx={18} ry={17} fill="#7a2222" stroke={INK} strokeWidth={6} />}
    </g>
  );
};

/* ── marks */
const CHIP: Record<L3, P> = {A: [282, 1084], B: [634, 1060], C: [754, 1060]};
export const Chip: React.FC<{L: L3; k: number; state: 'q' | 'no' | 'yes'}> = ({L, k, state}) => (
  <g transform={`translate(${CHIP[L][0]} ${CHIP[L][1]}) scale(${k})`}>
    <circle r={40} fill={state === 'yes' ? '#7be07b' : state === 'no' ? '#c9c4ba' : '#ffd23f'} stroke={INK} strokeWidth={7} />
    <text y={18} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={52} fill={INK}>{L}</text>
  </g>
);
export const No: React.FC<{x: number; y: number; k: number; r?: number}> = ({x, y, k, r = 34}) => (k <= 0 ? null : (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <circle r={r} fill="#ff3b4b" stroke={INK} strokeWidth={6} />
    {[45, -45].map((a) => <rect key={a} x={-r * 0.62} y={-r * 0.16} width={r * 1.24} height={r * 0.32} rx={3} fill="#fff" transform={`rotate(${a})`} />)}
  </g>
));
export const Yes: React.FC<{x: number; y: number; k: number; r?: number}> = ({x, y, k, r = 34}) => (k <= 0 ? null : (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <circle r={r} fill="#37b24d" stroke={INK} strokeWidth={6} />
    <path d={`M ${-r * 0.48} ${r * 0.02} L ${-r * 0.12} ${r * 0.4} L ${r * 0.5} ${-r * 0.36}`} fill="none" stroke="#fff" strokeWidth={r * 0.28} strokeLinecap="round" strokeLinejoin="round" />
  </g>
));
export const Arrow: React.FC<{x: number; y: number; dir: number; k: number; col?: string; sc?: number}> = ({x, y, dir, k, col = '#ff4f5e', sc = 1}) => (k <= 0 ? null : (
  <g transform={`translate(${x} ${y}) rotate(${dir}) scale(${k * sc})`}>
    <path d="M -34 -12 L 8 -12 L 8 -28 L 38 0 L 8 28 L 8 12 L -34 12 Z" fill={col} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
  </g>
));

/* ── teach: one small tank per rule, each with its own little flow */
export const Demo: React.FC<{n: 0 | 1; x: number; s: number; t0: number}> = ({n, x, s, t0}) => {
  const k = pop(s, t0);
  if (k <= 0) return null;
  const f = prog(s, t0 + 0.05, t0 + 0.75);
  const low: P[] = [[168, 220], [222, 220], [222, 330]];
  const high: P[] = [[92, 110], [44, 110], [44, 330]];
  const lowL: P[] = [[92, 220], [38, 220], [38, 330]];
  const up: P[] = [[168, 150], [222, 150], [222, 20]];
  const pipe = (p: P[], d: number, key: string) => (
    <g key={key} fill="none" strokeLinejoin="round">
      <path d={dOf(p)} stroke={INK} strokeWidth={40} /><path d={dOf(p)} stroke="#f4fbff" strokeWidth={28} />
      {d > 1 ? <path d={dOf(cut(p, d))} stroke={SLIME} strokeWidth={26} /> : null}
    </g>
  );
  const lv = lerp(200, 190, f);
  return (
    <g transform={`translate(${x} 690) translate(135 200) scale(${k * 1.08}) translate(-135 -200)`}>
      {n === 0 ? [pipe(high, 0, 'h'), pipe(low, f * len(low), 'l')] : [pipe(up, 0, 'u'), pipe(lowL, f * len(lowL), 'p')]}
      <rect x={92} y={40} width={76} height={210} fill="#f4fbff" />
      <rect x={92} y={lv} width={76} height={250 - lv} fill={SLIME} />
      <path d="M 92 40 V 250 H 168 V 40" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={n ? 163 : 87} y={n ? 137 : 97} width={10} height={26} fill="#f4fbff" />
      <rect x={n ? 87 : 163} y={207} width={10} height={26} fill={SLIME} />
      {n === 0 ? <Yes x={222} y={336} k={pop(s, t0 + 0.7)} /> : <><No x={222} y={24} k={pop(s, t0 + 0.4)} /><Yes x={38} y={336} k={pop(s, t0 + 0.7)} /></>}
      <text x={135} y={456} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={66} fill={INK}>{['GO LOW', 'NOT UP'][n]}</text>
    </g>
  );
};
