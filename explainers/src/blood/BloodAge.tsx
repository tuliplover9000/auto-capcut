import React from 'react';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Slam} from '../fight/Fight';
import {camAt, Shot} from '../fight/camera';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, at, buildPlan, lineAt} from '../story/timeline';

// HOW OLD IS THE BLOOD? Dexter teach-then-test (same card/timer/caption language as
// Blood Spatter 101/102), top-down floor. Code: 1 colour (red -> dark red -> brown),
// 2 it dries from the edge in, 3 a tiny drop dries in minutes, a big pool takes hours.
// Test: a BIG pool with a thick dry dark rim around a wet red middle -> B, hours.
// Decoys: the red wet middle reads "minutes" (A); the dark rim reads "days" (C).
// Bonus: a half-dry pool wiped by a rag leaves its rim = a skeleton stain.
// Stylised flat stains only: no bodies, no wounds, no gore.
const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
const MONO = '"Courier New", Courier, monospace';

const W = 1080;
const H = 1920;
const PX0 = 50;
const PX1 = 1030;
const PY0 = 640;
const PY1 = 1660;
const TEST_SECS = 6;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const pop = (s: number, t0: number, d = 0.35) => (s < t0 ? 0 : 1 + 0.25 * Math.sin(clamp01((s - t0) / d) * Math.PI) * (1 - clamp01((s - t0) / d)));

/* ───────────── colour of blood by age: 0 fresh, 0.5 dark red, 1 brown ───────────── */
const hex = (h: string) => (h.startsWith('rgb') ? h.slice(4, -1).split(',').map(Number) : [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const mix = (a: string, b: string, k: number) => {
  const A = hex(a);
  const B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], clamp01(k)))).join(',')})`;
};
const FRESH = '#d8142a';
const DARK = '#7c0d16';
const BROWN = '#5a2d1b';
const ageCol = (u: number) => (u <= 0.5 ? mix(FRESH, DARK, u / 0.5) : mix(DARK, BROWN, (u - 0.5) / 0.5));
const rimCol = (u: number) => mix(ageCol(u), '#2b1209', 0.28);
const FLOOR = '#d9d3c6';

/* ───────────── an organic pool outline; k < 1 gives the same shape shrunk (the wet middle) ───────────── */
const rAt = (R: number, seed: number, a: number) => R * (1 + 0.09 * Math.sin(3 * a + seed) + 0.055 * Math.sin(5 * a + seed * 2.1) + 0.03 * Math.sin(9 * a + seed * 1.3));
const blobPt = (cx: number, cy: number, R: number, seed: number, a: number, k = 1): [number, number] => {
  const r = rAt(R, seed, a) * k;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9];
};
const blobPath = (cx: number, cy: number, R: number, seed: number, k = 1) => {
  const pts = Array.from({length: 72}).map((_, i) => blobPt(cx, cy, R, seed, (i / 72) * Math.PI * 2, k));
  return 'M ' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ') + ' Z';
};

type PoolP = {cx: number; cy: number; R: number; seed: number; rim: number; age: number; rimAge?: number; k?: number; wetClip?: string};
const Pool: React.FC<PoolP> = ({cx, cy, R, seed, rim, age, rimAge = 0.8, k = 1}) => {
  const RR = R * k;
  const wet = ageCol(age);
  const shine = clamp01(1 - age * 1.6);
  const dryAll = rim >= 0.995;
  const wetOp = clamp01((1 - rim) / 0.35);
  const kin = 1 - rim;
  return (
    <g>
      <path d={blobPath(cx, cy, RR, seed)} fill={rim > 0.01 ? rimCol(rimAge) : wet} stroke="#2a0709" strokeWidth={3} />
      {rim > 0.04
        ? Array.from({length: 20}).map((_, j) => {
            const a = (j / 20) * Math.PI * 2 + rnd(j + seed * 10) * 0.2;
            const p1 = blobPt(cx, cy, RR, seed, a, 1 - Math.min(rim, 0.36) * 0.92);
            const pm = blobPt(cx, cy, RR, seed, a + (rnd(j * 7.1) - 0.5) * 0.06, 1 - Math.min(rim, 0.36) * 0.45);
            const p2 = blobPt(cx, cy, RR, seed, a, 0.975);
            return <path key={j} d={`M ${p1[0]} ${p1[1]} L ${pm[0]} ${pm[1]} L ${p2[0]} ${p2[1]}`} fill="none" stroke="#1d0905" strokeWidth={3.4} strokeLinecap="round" opacity={0.55} />;
          })
        : null}
      {!dryAll ? (
        <g opacity={wetOp}>
          <path d={blobPath(cx, cy, RR, seed, kin)} fill={wet} />
          {rim > 0.01 ? <path d={blobPath(cx, cy, RR, seed, kin)} fill="none" stroke={mix(FRESH, '#ff9a9a', 0.35)} strokeWidth={4} opacity={0.55 * shine} /> : null}
          <ellipse cx={cx - RR * kin * 0.28} cy={cy - RR * kin * 0.3} rx={RR * kin * 0.4} ry={RR * kin * 0.1} transform={`rotate(-16 ${cx - RR * kin * 0.28} ${cy - RR * kin * 0.3})`} fill="#fff" opacity={0.36 * shine} />
          <ellipse cx={cx + RR * kin * 0.32} cy={cy + RR * kin * 0.24} rx={RR * kin * 0.13} ry={RR * kin * 0.04} transform={`rotate(-16 ${cx + RR * kin * 0.32} ${cy + RR * kin * 0.24})`} fill="#fff" opacity={0.24 * shine} />
        </g>
      ) : null}
    </g>
  );
};
const Drop: React.FC<{x: number; y: number; r: number; age: number; k?: number}> = ({x, y, r, age, k = 1}) => (
  <g>
    <ellipse cx={x} cy={y} rx={r * k} ry={r * k * 0.9} fill={ageCol(age)} stroke="#2a0709" strokeWidth={2} />
    {age < 0.4 ? <ellipse cx={x - r * 0.3 * k} cy={y - r * 0.32 * k} rx={r * 0.32 * k} ry={r * 0.12 * k} fill="#fff" opacity={0.4 * (1 - age * 2.5)} /> : null}
  </g>
);
const Falling: React.FC<{x: number; y0: number; y1: number; u: number}> = ({x, y0, y1, u}) => (
  <path transform={`translate(${x} ${lerp(y0, y1, u * u)})`} d="M 0 -30 Q 17 -2 0 12 Q -17 -2 0 -30 Z" fill={FRESH} />
);
const Clock: React.FC<{x: number; y: number; ang: number; k: number}> = ({x, y, ang, k}) => (k <= 0 ? null : (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <circle r={50} fill="#fff" stroke="#1b1b22" strokeWidth={7} />
    {Array.from({length: 12}).map((_, j) => <rect key={j} x={-2} y={-44} width={4} height={9} fill="#1b1b22" transform={`rotate(${j * 30})`} />)}
    <rect x={-3} y={-24} width={6} height={26} rx={3} fill="#1b1b22" transform={`rotate(${ang / 12})`} />
    <rect x={-2.5} y={-38} width={5} height={40} rx={2.5} fill="#d8142a" transform={`rotate(${ang})`} />
    <circle r={6} fill="#1b1b22" />
  </g>
));

/* ───────────── the test floor: a BIG pool, thick dry rim, wet red middle, darkening tiny drops ───────────── */
const TP = {cx: 540, cy: 1010, R: 262, seed: 1.7};
const TEST_RIM = 0.34;
const TEST_DROPS = (() => {
  const out: Array<{x: number; y: number; r: number}> = [];
  for (let i = 0; i < 40 && out.length < 15; i++) {
    const a = rnd(i * 3.1 + 2) * Math.PI * 2;
    const d = 330 + rnd(i * 5.7) * 140;
    const x = TP.cx + Math.cos(a) * d;
    const y = TP.cy + Math.sin(a) * d * 0.95;
    if (x < PX0 + 40 || x > PX1 - 40 || y < PY0 + 40 || y > PY1 - 40) continue;
    if (x < 360 && y > 1390) continue; // keep the scale clear
    out.push({x, y, r: 9 + rnd(i * 2.3) * 9});
  }
  [[830, 1330, 15], [880, 1420, 13], [930, 1505, 14], [965, 1590, 12]].forEach(([x, y, r]) => out.push({x, y, r}));
  return out;
})();
const LENS: {cx: number; cy: number; r: number; a: number} = {cx: 800, cy: 1100, r: 135, a: 0.42};

/* ───────────── lesson + bonus geometry ───────────── */
const L1 = {x: 540, y: 1040, r: 170};
const L2 = {cx: 540, cy: 1060, R: 250, seed: 3.1};
const L3T = {x: 290, y: 1060, r: 40};
const L3P = {cx: 700, cy: 1060, R: 215, seed: 4.4};
const SK = {cx: 540, cy: 1030, R: 250, seed: 5.3};
const SK_RIM = 0.34;

/* ───────────── props ───────────── */
const Floor: React.FC = () => (
  <>
    <rect x={PX0 - 14} y={PY0 - 14} width={PX1 - PX0 + 28} height={PY1 - PY0 + 28} rx={18} fill="#0b0c11" />
    <rect x={PX0} y={PY0} width={PX1 - PX0} height={PY1 - PY0} fill={FLOOR} />
    {Array.from({length: 9}).map((_, k) => <rect key={`v${k}`} x={PX0 + (k + 1) * 122 - 2} y={PY0} width={4} height={PY1 - PY0} fill="#c6bead" />)}
    {Array.from({length: 8}).map((_, k) => <rect key={`h${k}`} x={PX0} y={PY0 + (k + 1) * 122 - 2} width={PX1 - PX0} height={4} fill="#c6bead" />)}
    {Array.from({length: 90}).map((_, k) => <circle key={`s${k}`} cx={PX0 + rnd(k * 1.7) * (PX1 - PX0)} cy={PY0 + rnd(k * 2.9) * (PY1 - PY0)} r={1.5 + rnd(k * 4.1) * 2} fill="#b9b09d" opacity={0.6} />)}
  </>
);
const Scale: React.FC<{x: number; y: number}> = ({x, y}) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={0} y={-26} width={230} height={26} fill="#fff" stroke="#1b1b22" strokeWidth={2} />
    <rect x={0} y={-230} width={26} height={230} fill="#fff" stroke="#1b1b22" strokeWidth={2} />
    {Array.from({length: 23}).map((_, k) => <rect key={k} x={k * 10} y={-26} width={2} height={k % 5 ? 8 : 14} fill="#1b1b22" />)}
    {Array.from({length: 23}).map((_, k) => <rect key={`v${k}`} x={0} y={-k * 10 - 2} width={k % 5 ? 8 : 14} height={2} fill="#1b1b22" />)}
    <rect x={150} y={-22} width={70} height={18} fill="#ffd23f" />
    <text x={185} y={-8} textAnchor="middle" fontFamily={MONO} fontWeight={900} fontSize={14} fill="#1b1b22">CM</text>
  </g>
);
const Tent: React.FC<{x: number; y: number; n: string}> = ({x, y, n}) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M -40 30 L 0 -40 L 40 30 Z" fill="#ffd23f" stroke="#1b1b22" strokeWidth={5} strokeLinejoin="round" />
    <text y={22} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={40} fill="#1b1b22">{n}</text>
  </g>
);
const Rag: React.FC<{x: number; y: number; red: number; op: number}> = ({x, y, red, op}) => (
  <g transform={`translate(${x} ${y}) rotate(-8)`} opacity={op}>
    <rect x={-85} y={-110} width={170} height={220} rx={26} fill="#f1ece2" stroke="#1b1b22" strokeWidth={6} />
    <path d="M -60 -70 Q 0 -50 60 -76 M -64 -10 Q 0 8 62 -16 M -58 50 Q 0 70 60 44" fill="none" stroke="#cfc6b4" strokeWidth={5} />
    <path d="M -85 -40 Q -40 -60 -20 -20 Q 10 30 -40 70 Q -70 90 -85 60 Z" fill={FRESH} opacity={0.85 * red} />
  </g>
);
const Burst: React.FC<{k: number; col: string; r: number}> = ({k, col, r}) => {
  if (k <= 0 || k >= 1) return null;
  const pts = Array.from({length: 20}).map((_, j) => {
    const a = (j / 20) * Math.PI * 2;
    const rr = (j % 2 ? 0.45 : 1) * r * (0.6 + 0.4 * k);
    return `${Math.cos(a) * rr},${Math.sin(a) * rr}`;
  }).join(' ');
  return <polygon points={pts} fill={col} stroke="#1b1b22" strokeWidth={5} opacity={1 - k * k} />;
};
/* magnifier: shows the point (fx,fy) zoomed z times at its centre */
const Lens: React.FC<{id: string; cx: number; cy: number; r: number; fx: number; fy: number; z: number; k: number; label: string; children: React.ReactNode}> = ({id, cx, cy, r, fx, fy, z, k, label, children}) => {
  if (k <= 0) return null;
  return (
    <g transform={`translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})`}>
      <defs><clipPath id={id}><circle cx={cx} cy={cy} r={r} /></clipPath></defs>
      <line x1={cx - r * 0.72} y1={cy + r * 0.72} x2={cx - r * 1.2} y2={cy + r * 1.2} stroke="#1b1b22" strokeWidth={30} strokeLinecap="round" />
      <g clipPath={`url(#${id})`}>
        <circle cx={cx} cy={cy} r={r} fill={FLOOR} />
        <g transform={`translate(${cx} ${cy}) scale(${z}) translate(${-fx} ${-fy})`}>{children}</g>
      </g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1b1b22" strokeWidth={14} />
      <circle cx={cx} cy={cy} r={r - 9} fill="none" stroke="#fff" strokeWidth={3} opacity={0.6} />
      <g transform={`translate(${cx} ${cy - r - 44})`}>
        <rect x={-120} y={-34} width={240} height={52} rx={10} fill="#1b1b22" />
        <text x={0} y={4} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={34} fill="#ffd23f">{label}</text>
      </g>
    </g>
  );
};
const chip = (x: number, y: number, k: number, txt: string, w: number, bg = '#1b1b22', fg = '#ffd23f', fs = 36) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <rect x={-w / 2} y={-36} width={w} height={60} rx={12} fill={bg} stroke="#1b1b22" strokeWidth={5} />
    <text y={8} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={fs} fill={fg}>{txt}</text>
  </g>
);
const dashedBand = (cx: number, cy: number, R: number, seed: number, rim: number, op: number) => (
  <g opacity={op}>
    {[1, 1 - rim].map((k, i) => (
      <g key={i}>
        <path d={blobPath(cx, cy, R, seed, k)} fill="none" stroke="#1b1b22" strokeWidth={10} strokeDasharray="22 12" />
        <path d={blobPath(cx, cy, R, seed, k)} fill="none" stroke="#ffd23f" strokeWidth={5} strokeDasharray="22 12" />
      </g>
    ))}
  </g>
);
const arrowIn = (p: [number, number], q: [number, number], key: string, op: number) => {
  const a = Math.atan2(q[1] - p[1], q[0] - p[0]) * (180 / Math.PI);
  return (
    <g key={key} opacity={op}>
      <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="#1b1b22" strokeWidth={14} strokeLinecap="round" />
      <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="#ffd23f" strokeWidth={7} strokeLinecap="round" />
      <path transform={`translate(${q[0]} ${q[1]}) rotate(${a})`} d="M 6 0 L -22 -17 L -22 17 Z" fill="#ffd23f" stroke="#1b1b22" strokeWidth={4} strokeLinejoin="round" />
    </g>
  );
};

/* ───────────── composition ───────────── */
export const BloodAge: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const plan = buildPlan(ep, timing);
  const T = (k: string) => at(plan, k);
  const LS = plan.lineStarts;
  const LE = plan.lineEnds;
  const li = lineAt(plan, s);
  const tTest = LE[4] + 0.05;
  const tWipe = T('wipe');

  // ── director
  const shots: Shot[] = [];
  const shot = (t: number, blend: number, c: Partial<Shot>) => shots.push({t, blend, x: 540, y: 960, z: 1, r: 0, ...c});
  shot(0, 0.01, {x: 560, y: 1060, z: 1.1});
  shot(0.05, 3.6, {x: 540, y: 1080, z: 1.0});
  shot(LS[1], 0.4, {x: 540, y: 1080, z: 1.0});
  shot(T('test') - 0.1, 0.4, {x: 540, y: 1100, z: 1.0});
  shot(T('lens') - 0.25, 0.6, {x: 640, y: 1000, z: 1.1});
  shot(LS[6], 0.6, {x: 540, y: 1060, z: 1.06});
  shot(LS[7], 0.6, {x: 540, y: 1090, z: 1.0});
  shot(LS[8], 0.6, {x: 540, y: 1080, z: 1.0});
  shot(T('skel') - 0.1, 0.8, {x: 540, y: 1060, z: 1.08});
  shots.sort((a, b) => a.t - b.t);
  const cam = camAt(shots, s);
  const kick = (t0: number, amp: number, decay: number) => (s >= t0 ? amp * Math.exp(-(s - t0) * decay) : 0);
  const shake = kick(0.3, 6, 8) + kick(T('test'), 10, 7) + kick(T('answer'), 8, 7) + kick(T('a'), 7, 7) + kick(T('c'), 7, 7) + kick(T('skel'), 10, 6);
  const shx = Math.sin(frame * 2.3) * shake;
  const shy = Math.cos(frame * 2.9) * shake;
  const camStyle: React.CSSProperties = {position: 'absolute', inset: 0, transformOrigin: `${cam.x}px ${cam.y}px`,
    transform: `translate(${540 - cam.x + shx}px, ${960 - cam.y + shy}px) scale(${cam.z})`};

  const lessonFade = (i: number) => (li === i || (i === 1 && li === 0 && s >= tWipe) ? 1 : li === i + 1 ? 1 - clamp01((s - LS[i + 1]) / 0.25) : 0);
  const testOn = s < tWipe + 0.6 || (s >= T('test') && li <= 7) || (li === 8 && s < LS[8] + 0.3);
  const testOp = li === 8 ? 1 - clamp01((s - LS[8]) / 0.3) : 1;
  const wipeX = s < tWipe ? -1 : lerp(PX0 - 60, PX1 + 60, ease(clamp01((s - tWipe) / 0.55)));

  // ── the test pool's state (it "fast-forwards days" during the C trap)
  const daysK = li >= 7 && s >= T('days') ? ease(clamp01((s - T('days')) / 1.6)) : 0;
  const tRim = lerp(TEST_RIM, 0.62, daysK);
  const tAge = lerp(0, 0.95, daysK);
  const tRimAge = lerp(0.72, 1, daysK);
  const dropAge = lerp(0.72, 1, daysK);
  const hookDrop = s < 0.3 ? clamp01(s / 0.3) : 1;
  const ripple = clamp01((s - 0.3) / 0.9);
  const testScene = (
    <g>
      <Pool cx={TP.cx} cy={TP.cy} R={TP.R} seed={TP.seed} rim={tRim} age={tAge} rimAge={tRimAge} />
      {TEST_DROPS.map((d, i) => <Drop key={i} x={d.x} y={d.y} r={d.r} age={dropAge} />)}
    </g>
  );

  // ── lesson 1: one drop, red -> dark red -> brown
  const l1Land = tWipe + 0.75;
  const l1u = 0.5 * clamp01((s - T('dark')) / 0.5) + 0.5 * clamp01((s - T('brown')) / 0.5);
  const l1Spin = s < T('dark') ? 0 : (clamp01((s - T('dark')) / 0.5) + clamp01((s - T('brown')) / 0.5)) * 720;
  const lesson1 = lessonFade(1) > 0 ? (
    <g opacity={lessonFade(1)}>
      {s < l1Land && s >= l1Land - 0.35 ? <Falling x={L1.x} y0={PY0 + 40} y1={L1.y} u={(s - (l1Land - 0.35)) / 0.35} /> : null}
      {s >= l1Land ? (
        <g>
          <Pool cx={L1.x} cy={L1.y} R={L1.r} seed={0.6} rim={0} age={l1u} k={0.55 + 0.45 * clamp01((s - l1Land) / 0.15)} />
          <g transform={`translate(${L1.x} ${L1.y})`}><Burst k={clamp01((s - l1Land) / 0.35)} col="#fff4c8" r={80} /></g>
        </g>
      ) : null}
      <Clock x={880} y={760} ang={l1Spin} k={s >= T('dark') ? pop(s, T('dark')) : 0} />
      {/* the colour strip */}
      {s >= T('fresh') ? (
        <g opacity={clamp01((s - T('fresh')) / 0.3)}>
          <defs>
            <linearGradient id="agegrad" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor={FRESH} /><stop offset="0.5" stopColor={DARK} /><stop offset="1" stopColor={BROWN} />
            </linearGradient>
          </defs>
          <rect x={170} y={1290} width={740} height={56} rx={28} fill="url(#agegrad)" stroke="#1b1b22" strokeWidth={6} />
          <path transform={`translate(${lerp(198, 882, l1u)} 1282)`} d="M -22 -34 L 22 -34 L 0 0 Z" fill="#ffd23f" stroke="#1b1b22" strokeWidth={5} strokeLinejoin="round" />
          {chip(250, 1420, pop(s, T('fresh')), 'FRESH', 170, FRESH, '#fff', 34)}
          {s >= T('dark') ? chip(540, 1420, pop(s, T('dark')), 'DARK RED', 220, DARK, '#fff', 34) : null}
          {s >= T('brown') ? chip(830, 1420, pop(s, T('brown')), 'BROWN', 170, BROWN, '#fff', 34) : null}
        </g>
      ) : null}
    </g>
  ) : null;

  // ── lesson 2: the edge dries first
  const l2Rim = 0.42 * ease(clamp01((s - T('ring')) / 2.4));
  const lesson2 = lessonFade(2) > 0 ? (
    <g opacity={lessonFade(2)}>
      <Pool cx={L2.cx} cy={L2.cy} R={L2.R} seed={L2.seed} rim={l2Rim} age={0} rimAge={0.72} k={li === 2 ? 0.6 + 0.4 * ease(clamp01((s - LS[2]) / 0.35)) : 1} />
      {s >= T('ring') + 0.2 ? [0, 1, 2, 3, 4, 5].map((j) => {
        const a = (j / 6) * Math.PI * 2 + 0.4;
        return arrowIn(blobPt(L2.cx, L2.cy, L2.R, L2.seed, a, 1.32), blobPt(L2.cx, L2.cy, L2.R, L2.seed, a, 0.78), `ar${j}`, clamp01((s - T('ring') - 0.2 - j * 0.06) / 0.25));
      }) : null}
      {s >= T('first') ? chip(L2.cx, L2.cy, pop(s, T('first')), 'WET', 130, '#fff', '#1b1b22', 36) : null}
      {s >= T('first') ? chip(L2.cx, 1410, pop(s, T('first') + 0.1), 'EDGE DRIES FIRST', 360) : null}
    </g>
  ) : null;

  // ── lesson 3: tiny drop = minutes, big pool = hours
  const tinyLand = T('tiny') + 0.05;
  const poolLand = T('pool') + 0.05;
  const lesson3 = lessonFade(3) > 0 ? (
    <g opacity={lessonFade(3)}>
      {s < tinyLand && s >= tinyLand - 0.3 ? <Falling x={L3T.x} y0={PY0 + 40} y1={L3T.y} u={(s - (tinyLand - 0.3)) / 0.3} /> : null}
      {s >= tinyLand ? <Drop x={L3T.x} y={L3T.y} r={L3T.r} age={0.72 * ease(clamp01((s - T('min')) / 0.6))} k={0.6 + 0.4 * clamp01((s - tinyLand) / 0.12)} /> : null}
      {s >= T('min') ? <Clock x={L3T.x} y={1250} ang={ease(clamp01((s - T('min')) / 0.6)) * 180} k={pop(s, T('min'))} /> : null}
      {s >= T('min') ? chip(L3T.x, 1370, pop(s, T('min') + 0.1), 'MINUTES', 210, '#1b1b22', '#ffd23f', 34) : null}
      {s >= poolLand ? <Pool cx={L3P.cx} cy={L3P.cy} R={L3P.R} seed={L3P.seed} rim={0.12 * ease(clamp01((s - T('hrs')) / 1.6))} age={0} rimAge={0.6} k={0.3 + 0.7 * ease(clamp01((s - poolLand) / 0.5))} /> : null}
      {s >= T('hrs') ? <Clock x={L3P.cx} y={1350} ang={ease(clamp01((s - T('hrs')) / 1.6)) * 1440} k={pop(s, T('hrs'))} /> : null}
      {s >= T('hrs') ? chip(L3P.cx + 180, 1350, pop(s, T('hrs') + 0.1), 'HOURS', 170, '#1b1b22', '#ffd23f', 34) : null}
    </g>
  ) : null;

  // ── proof overlays on the test pool
  const lensFocus = blobPt(TP.cx, TP.cy, TP.R, TP.seed, LENS.a, 1 - TEST_RIM / 2);
  const ansLensK = li === 5 && s >= T('lens') ? clamp01((s - T('lens')) / 0.25) : li === 6 ? 1 - clamp01((s - LS[6]) / 0.2) : 0;
  const bandOp = li === 5 && s >= T('lens') - 0.15 ? clamp01((s - T('lens') + 0.15) / 0.3) : 0;
  const midOp = li === 6 && s >= T('mid') ? clamp01((s - T('mid')) / 0.3) : 0;
  const bigOp = li === 6 && s >= T('big') ? clamp01((s - T('big')) / 0.3) : 0;
  const barY = TP.cy + TP.R * 0.9 + 70;
  const proof = (
    <g>
      {bandOp > 0 ? dashedBand(TP.cx, TP.cy, TP.R, TP.seed, TEST_RIM, bandOp) : null}
      {midOp > 0 ? (
        <g opacity={midOp}>
          <path d={blobPath(TP.cx, TP.cy, TP.R, TP.seed, 1 - TEST_RIM)} fill="none" stroke="#1b1b22" strokeWidth={10} strokeDasharray="22 12" />
          <path d={blobPath(TP.cx, TP.cy, TP.R, TP.seed, 1 - TEST_RIM)} fill="none" stroke="#fff" strokeWidth={5} strokeDasharray="22 12" />
          {chip(TP.cx, TP.cy + 10, pop(s, T('mid')), 'STILL WET', 250, '#fff', '#1b1b22', 38)}
        </g>
      ) : null}
      {bigOp > 0 ? (
        <g opacity={bigOp}>
          {arrowIn([TP.cx, barY], [TP.cx - TP.R - 30, barY], 'bl', 1)}
          {arrowIn([TP.cx, barY], [TP.cx + TP.R + 30, barY], 'br', 1)}
          {chip(TP.cx, barY + 80, pop(s, T('big')), 'BIG POOL = WET FOR HOURS', 520, '#ffd23f', '#1b1b22', 34)}
        </g>
      ) : null}
      {li === 7 && s >= T('days') ? (
        <g>
          <Clock x={880} y={760} ang={daysK * 4320} k={pop(s, T('days'))} />
          {chip(TP.cx, 740, pop(s, T('days')), 'DAYS LATER…', 290)}
          {s >= T('allbrown') ? chip(TP.cx, TP.cy + 10, pop(s, T('allbrown')), 'ALL DRY + BROWN', 360, '#fff', '#1b1b22', 36) : null}
        </g>
      ) : null}
    </g>
  );

  // ── bonus: the skeleton stain
  const ragU = s < T('cloth') ? 0 : ease(clamp01((s - T('cloth')) / 1.3));
  const ragX = lerp(SK.cx - SK.R - 170, SK.cx + SK.R + 190, ragU);
  const ragOp = li === 8 ? clamp01((s - LS[8] - 0.2) / 0.3) * (1 - clamp01((s - T('cloth') - 1.3) / 0.4)) : 0;
  const bonus = li === 8 ? (
    <g opacity={clamp01((s - LS[8] - 0.15) / 0.3)}>
      <defs>
        <clipPath id="wetclip"><rect x={ragX - 20} y={0} width={W * 2} height={H} /></clipPath>
        <clipPath id="smearclip"><rect x={0} y={0} width={Math.max(0, ragX - 20)} height={H} /></clipPath>
      </defs>
      <Pool cx={SK.cx} cy={SK.cy} R={SK.R} seed={SK.seed} rim={SK_RIM} age={0.1} rimAge={0.75} />
      {/* wiped floor where the rag passed: the wet middle is gone, faint smears left behind */}
      <g clipPath="url(#smearclip)">
        <path d={blobPath(SK.cx, SK.cy, SK.R, SK.seed, 1 - SK_RIM)} fill={FLOOR} />
        {Array.from({length: 7}).map((_, j) => {
          const y = SK.cy - SK.R * 0.5 + j * SK.R * 0.16;
          return <path key={j} d={`M ${SK.cx - SK.R * 0.62} ${y} Q ${SK.cx} ${y + 10 * Math.sin(j)} ${SK.cx + SK.R * 0.62} ${y + 6}`} fill="none" stroke="#c98d84" strokeWidth={10 + rnd(j * 2.2) * 8} strokeLinecap="round" opacity={0.42} />;
        })}
      </g>
      <Rag x={ragX} y={SK.cy} red={ragU} op={ragOp} />
      {s >= T('ring2') ? dashedBand(SK.cx, SK.cy, SK.R, SK.seed, SK_RIM, clamp01((s - T('ring2')) / 0.3)) : null}
      {s >= T('ring2') && s < T('skel') ? chip(SK.cx, SK.cy, pop(s, T('ring2')), 'EDGE STAYS', 270) : null}
      {s >= T('skel') ? chip(SK.cx, SK.cy, pop(s, T('skel')), 'SKELETON STAIN', 380, '#ffd23f', '#1b1b22', 40) : null}
      {s >= T('clean') ? chip(SK.cx, SK.cy + 90, pop(s, T('clean')), 'SOMEONE CAME BACK', 400) : null}
    </g>
  ) : null;

  // ── UI: the card
  const answered = s >= T('answer');
  const left = Math.max(0, TEST_SECS - Math.max(0, s - tTest));
  const secs = Math.ceil(left - 1e-6);
  const counting = s >= tTest && s < tTest + TEST_SECS;
  const urgent = counting && secs <= 2;
  const ringK = s < tTest ? 1 : left / TEST_SECS;
  const LESSONS: Array<[string, string, string]> = [
    ['COLOR', 'BRIGHT RED = FRESH', 'RED → DARK RED → BROWN'],
    ['EDGE', 'IT DRIES FROM THE EDGE IN', 'THE EDGE GOES DARK FIRST'],
    ['SIZE', 'TINY DROP = MINUTES', 'TINY = MINUTES · BIG POOL = HOURS'],
  ];
  const LESSON_CUE = ['brown', 'first', 'hrs'];
  const OPTS: Array<[string, string]> = [['A', 'MINUTES'], ['B', 'HOURS'], ['C', 'DAYS']];
  const RIGHT = 1;
  const header = li === 0 ? 'DEXTER · BLOOD 103' : li <= 3 ? `THE CODE · ${li}/3` : li <= 5 ? (answered ? 'THE ANSWER' : 'YOUR TURN') : li === 6 ? 'THE TRAP' : li === 7 ? 'WHY NOT DAYS?' : 'BONUS';
  const bigText = (t: string, col = '#1b1b22', sz = 52) => <div style={{position: 'absolute', left: 26, top: 60, width: 790, fontFamily: heavy, fontWeight: 900, fontSize: sz, lineHeight: 1.05, color: col, whiteSpace: 'nowrap'}}>{t}</div>;
  const subText = (t: string) => <div style={{position: 'absolute', left: 28, top: 126, width: 790, fontFamily: MONO, fontWeight: 900, fontSize: 27, color: '#5a6070', whiteSpace: 'nowrap'}}>{t}</div>;
  let body: React.ReactNode = null;
  if (li === 0) body = <>{bigText('HOW OLD IS THE BLOOD?', '#b3101f', 50)}{subText('LEARN THE CODE, THEN YOU TRY')}</>;
  else if (li <= 3) {
    const [name, a, b] = LESSONS[li - 1];
    const done = s >= T(LESSON_CUE[li - 1]);
    body = (
      <>
        {bigText(name)}
        {subText(done ? b : a)}
        {Array.from({length: 3}).map((_, k) => (
          <div key={k} style={{position: 'absolute', left: 660 + k * 54, top: 70, width: 40, height: 40, borderRadius: 20, border: '5px solid #1b1b22', boxSizing: 'border-box',
            background: k < li ? '#b3101f' : '#e2ddd2', transform: `scale(${k === li - 1 ? pop(s, LS[li]) : 1})`}} />
        ))}
      </>
    );
  } else if (li <= 5) {
    body = (
      <>
        {OPTS.map(([L, txt], k) => {
          const right = k === RIGHT;
          const col = answered ? (right ? '#7be07b' : '#e2ddd2') : '#fff';
          return (
            <div key={L} style={{position: 'absolute', left: 20 + k * 214, top: 62, width: 200, height: 98, borderRadius: 12, background: col, border: '5px solid #1b1b22', boxSizing: 'border-box',
              transform: `scale(${answered && right ? pop(s, T('answer')) : s >= T('ask') ? pop(s, T('ask') + k * 0.08) : 0.0001})`, opacity: answered && !right ? 0.5 : 1}}>
              <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 40, textAlign: 'center', lineHeight: '46px', color: '#1b1b22'}}>{answered && right ? '✓ ' : ''}{L}</div>
              <div style={{fontFamily: MONO, fontWeight: 900, fontSize: 24, textAlign: 'center', color: '#1b1b22', textDecoration: answered && !right ? 'line-through' : 'none'}}>{txt}</div>
            </div>
          );
        })}
        <svg width={150} height={150} style={{position: 'absolute', left: 676, top: 36}}>
          <circle cx={75} cy={75} r={56} fill={urgent ? '#ffe0e0' : '#fff'} stroke="#d8d2c4" strokeWidth={12} />
          <circle cx={75} cy={75} r={56} fill="none" stroke={urgent ? '#ff4f5e' : '#2a8a5a'} strokeWidth={12} strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 56 * ringK} 999`} transform="rotate(-90 75 75)" />
          <text x={75} y={93} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={54} fill={urgent ? '#d6293a' : '#1b1b22'}>{answered ? '✓' : s < tTest ? TEST_SECS : secs}</text>
        </svg>
      </>
    );
  } else if (li === 6) body = <>{bigText(s >= T('mid') ? 'STILL WET' : 'PICKED A?', s >= T('mid') ? '#1b1b22' : '#b3101f')}{subText(s >= T('big') ? 'BIG POOLS STAY WET FOR HOURS' : 'RED MIDDLE ≠ MINUTES')}</>;
  else if (li === 7) body = <>{bigText(s >= T('days') ? 'DAYS = ALL BROWN' : 'PICKED C?', s >= T('days') ? '#1b1b22' : '#b3101f')}{subText(s >= T('allbrown') ? 'THIS ONE WAS STILL WET' : 'DARK EDGE ≠ DAYS')}</>;
  else body = <>{bigText(s >= T('skel') ? 'SKELETON STAIN' : 'BONUS', s >= T('skel') ? '#b3101f' : '#1b1b22')}{subText(s >= T('clean') ? 'SOMEONE CAME BACK TO CLEAN' : 'WIPE IT HALF DRY…')}</>;
  const card = (
    <div style={{position: 'absolute', left: 120, top: 236, width: 840, height: 176, background: '#f4f1ea', borderRadius: 14, boxShadow: '0 10px 0 rgba(0,0,0,.3)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 840, height: 46, background: '#2a0d12', display: 'flex', alignItems: 'center', padding: '0 18px', boxSizing: 'border-box', gap: 12}}>
        <div style={{width: 16, height: 16, borderRadius: 8, background: '#ff4f5e'}} />
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 26, letterSpacing: 4, color: '#f4f1ea'}}>{header}</span>
      </div>
      {body}
    </div>
  );
  const note = li >= 1 && li <= 3 ? '* ROUGH GUIDE: HEAT AND WIND CHANGE IT' : li === 8 && s >= T('skel') ? 'REAL TERM: "SKELETONIZED" BLOODSTAIN' : '';

  // ── captions
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const capIdx = caps.findIndex((c) => s >= c.start && s < c.end);
  const cap = capIdx >= 0 ? caps[capIdx] : null;
  let capSize = 0;
  let capWrap = false;
  if (cap) {
    const one = 820 / (cap.text.length * 0.78);
    const longest = Math.max(...cap.text.split(' ').map((x) => x.length));
    capWrap = one < 100 && cap.n > 1;
    capSize = Math.min(cap.hot ? 120 : 104, capWrap ? 820 / (longest * 0.78) : one);
  }
  const capPop = cap ? 0.55 + 0.45 * spring({frame: frame - Math.round(cap.start * fps), fps, config: {damping: 9, stiffness: 240}}) : 1;

  const slam = s >= T('answer') && s < T('answer') + 0.9 ? <Slam k={(s - T('answer')) / 0.9} text="B!" color="#7be07b" size={190} top={1120} />
    : s >= T('a') && s < T('a') + 1.0 ? <Slam k={(s - T('a')) / 1.0} text="TRAP" color="#ff4f5e" size={150} top={1130} />
    : null;
  const late = s >= tTest + TEST_SECS && s < T('answer');
  const ticks = Array.from({length: TEST_SECS}).map((_, k) => tTest + k);

  return (
    <AbsoluteFill style={{background: '#101219', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 58%, #2a1418 0%, #101219 70%)'}} />
      <div style={camStyle}>
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          <Floor />
          <Scale x={PX0 + 30} y={PY1 - 24} />
          {testOn ? (
            <g opacity={testOp}>
              <defs><clipPath id="wipeclip"><rect x={wipeX} y={0} width={W * 2} height={H} /></clipPath></defs>
              <g clipPath={wipeX > -1 && s < T('test') ? 'url(#wipeclip)' : undefined}>
                {testScene}
                <Tent x={240} y={1330} n="1" />
                {s < 0.3 ? <Falling x={TP.cx + 20} y0={PY0 + 20} y1={TP.cy} u={hookDrop} /> : null}
                {s >= 0.3 && ripple < 1 ? (
                  <ellipse cx={TP.cx + 20} cy={TP.cy} rx={30 + ripple * 150} ry={(30 + ripple * 150) * 0.9} fill="none" stroke="#fff" strokeWidth={6} opacity={0.7 * (1 - ripple)} />
                ) : null}
              </g>
              {wipeX > -1 && s < tWipe + 0.6 ? <rect x={wipeX - 16} y={PY0 - 10} width={32} height={PY1 - PY0 + 20} rx={10} fill="#ffd23f" stroke="#1b1b22" strokeWidth={5} /> : null}
            </g>
          ) : null}
          {lesson1}
          {lesson2}
          {lesson3}
          {li >= 5 && li <= 7 ? proof : null}
          <Lens id="anslens" cx={LENS.cx} cy={LENS.cy} r={LENS.r} fx={lensFocus[0]} fy={lensFocus[1]} z={2.6} k={ansLensK} label="DRY EDGE">
            {testScene}
          </Lens>
          {bonus}
        </svg>
      </div>
      {late ? <div style={{position: 'absolute', left: 0, top: 1150, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 110, color: '#fff', WebkitTextStroke: '10px #111', paintOrder: 'stroke fill', transform: `rotate(-3deg) scale(${pop(s, tTest + TEST_SECS)})`}}>TIME!</div> : null}
      {s < T('answer') && li >= 4 ? <div style={{position: 'absolute', left: 120, top: 420, width: 840 * ringK, height: 10, borderRadius: 5, background: urgent ? '#ff4f5e' : '#ffd23f'}} /> : null}
      {card}
      {note ? <div style={{position: 'absolute', left: 120, top: 432, width: 840, textAlign: 'center', fontFamily: MONO, fontWeight: 900, fontSize: 24, color: '#d8d2c4'}}>{note}</div> : null}
      {cap ? (
        <div style={{position: 'absolute', top: 486, left: 120, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900,
          fontSize: capSize, lineHeight: 1.0, color: cap.hot ? '#ff4f5e' : '#ffffff', WebkitTextStroke: `${Math.round(capSize * 0.11)}px #111`,
          paintOrder: 'stroke fill', textShadow: '0 8px 0 rgba(0,0,0,.35)', whiteSpace: capWrap ? 'normal' : 'nowrap',
          transform: `scale(${capPop}) rotate(${capIdx % 2 ? 2 : -2}deg)`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {slam}

      {/* audio */}
      <Audio src={staticFile(`music/${ep.id}.wav`)} volume={0.55} />
      {timing.lines.map((ln, i) => (
        <Sequence key={i} from={Math.round(plan.lineStarts[i] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>
      ))}
      {ticks.map((t, k) => (
        <Sequence key={`t${k}`} from={Math.round(t * FPS)} durationInFrames={20}><Audio src={staticFile('sfx/tick.wav')} volume={k >= TEST_SECS - 2 ? 0.8 : 0.4} /></Sequence>
      ))}
      {([
        [0.3, 'sfx/crime-splat.wav', 0.6], [tWipe, 'sfx/whoosh.wav', 0.6],
        [l1Land, 'sfx/crime-splat.wav', 0.6], [T('dark'), 'sfx/crime-tick.wav', 0.5], [T('brown'), 'sfx/crime-tick.wav', 0.5],
        [T('ring'), 'sfx/shine.wav', 0.35], [T('first'), 'sfx/ding.wav', 0.5],
        [tinyLand, 'sfx/pop.wav', 0.6], [T('min'), 'sfx/ding.wav', 0.45], [poolLand, 'sfx/crime-splat.wav', 0.6], [T('hrs'), 'sfx/ding.wav', 0.5],
        [T('test'), 'sfx/slam.wav', 0.8], [tTest + TEST_SECS, 'sfx/fail.wav', 0.5], [T('answer'), 'sfx/ding.wav', 0.8], [T('answer'), 'sfx/shine.wav', 0.6],
        [T('lens'), 'sfx/shine.wav', 0.45], [T('a'), 'sfx/slam.wav', 0.7], [T('mid'), 'sfx/pop.wav', 0.55], [T('big'), 'sfx/whoosh.wav', 0.45],
        [T('c'), 'sfx/slam.wav', 0.6], [T('days'), 'sfx/crime-tick.wav', 0.55], [T('allbrown'), 'sfx/ding.wav', 0.5],
        [T('cloth'), 'sfx/crime-swish.wav', 0.7], [T('ring2'), 'sfx/shine.wav', 0.45], [T('skel'), 'sfx/slam.wav', 0.85], [T('skel') + 0.1, 'sfx/ding.wav', 0.6], [T('clean'), 'sfx/boom.wav', 0.45],
      ] as Array<[number, string, number]>).map(([t, f, v], i) => (
        <Sequence key={`f${i}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={90}><Audio src={staticFile(f)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
