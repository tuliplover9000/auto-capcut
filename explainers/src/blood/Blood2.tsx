import React from 'react';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Slam} from '../fight/Fight';
import {camAt, Shot} from '../fight/camera';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, at, buildPlan, lineAt} from '../story/timeline';

// BLOOD SPATTER 102. Same teach-then-test format as 101 (Dexter hook, five patterns,
// 6 s A/B/C quiz, proof on the wall, TV-vs-real kicker) with a NEW answer and a trap:
// the test wall has a gunshot mist cloud at head height (the key) and big round drips on
// the floor (the decoy that reads as "heavy blow"). Lesson 4 (drips) is what defuses it.
// Stylised flat stains only: no bodies, no wounds, no gore.
const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
const MONO = '"Courier New", Courier, monospace';

const W = 1080;
const H = 1920;
const PX0 = 50;
const PX1 = 1030;
const PY0 = 640;
const BASE = 1400;
const PY1 = 1660;
const TEST_SECS = 6;
const BLOOD = '#b3101f';
const BLOOD_D = '#7a0913';
const WALL = '#efe8d8';
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const pop = (s: number, t0: number, d = 0.35) => (s < t0 ? 0 : 1 + 0.25 * Math.sin(clamp01((s - t0) / d) * Math.PI) * (1 - clamp01((s - t0) / d)));
const DEG = 180 / Math.PI;

/* ───────────── a stain: base at (x,y), travelling toward `dir` degrees ───────────── */
type St = {x: number; y: number; r: number; dir: number; e: number; t: number; sx?: number; sy?: number; fly?: number; run?: number; id: number};
const Stain: React.FC<{st: St; s: number}> = ({st, s}) => {
  const fly = st.fly ?? 0;
  if (s < st.t - fly) return null;
  if (s < st.t) {
    const u = (s - (st.t - fly)) / fly;
    return <circle cx={lerp(st.sx ?? st.x, st.x, u)} cy={lerp(st.sy ?? st.y, st.y, u)} r={Math.max(1.4, st.r * 0.7)} fill={BLOOD} />;
  }
  const k = 0.55 + 0.45 * clamp01((s - st.t) / 0.1);
  const {r, e} = st;
  const L = r * e;
  const long = e > 1.3;
  const runLen = st.run ? Math.min(st.run, (s - st.t) * 160) : 0;
  return (
    <g transform={`translate(${st.x} ${st.y})`}>
      {runLen > 0 ? (
        <g>
          <rect x={-r * 0.32} y={0} width={r * 0.64} height={runLen} fill={BLOOD} />
          <ellipse cx={0} cy={runLen} rx={r * 0.42} ry={r * 0.5} fill={BLOOD} />
        </g>
      ) : null}
      <g transform={`rotate(${st.dir}) scale(${k})`}>
        <ellipse cx={0} cy={0} rx={L} ry={r} fill={BLOOD} />
        {long ? (
          <>
            <path d={`M ${L * 0.6} ${-r * 0.55} Q ${L + r * 1.4} 0 ${L * 0.6} ${r * 0.55} Z`} fill={BLOOD} />
            <circle cx={L + r * 1.9} cy={0} r={Math.max(0.9, r * 0.32)} fill={BLOOD} />
          </>
        ) : r >= 9 ? (
          Array.from({length: 9}).map((_, j) => {
            const a = (j / 9) * Math.PI * 2 + rnd(st.id + j) * 0.5;
            return <circle key={j} cx={Math.cos(a) * r * 1.02} cy={Math.sin(a) * r * 1.02} r={r * (0.16 + rnd(st.id * 3 + j) * 0.1)} fill={BLOOD} />;
          })
        ) : null}
        {r >= 6 ? <ellipse cx={-L * 0.25} cy={-r * 0.3} rx={L * 0.35} ry={r * 0.22} fill={BLOOD_D} opacity={0.35} /> : null}
      </g>
    </g>
  );
};
const Stains: React.FC<{list: St[]; s: number}> = ({list, s}) => <>{list.map((st) => <Stain key={st.id} st={st} s={s} />)}</>;

/* ───────────── the test wall: a gunshot mist cloud at head height + floor drips (the decoy) ───────────── */
const O: [number, number] = [540, 930];
const FLOOR_Y = 1478;
const TEST_MIST: St[] = (() => {
  const out: St[] = [];
  for (let i = 0; i < 2300; i++) {
    const a = rnd(i * 2.13 + 7) * Math.PI * 2;
    const d = 18 + Math.pow(rnd(i * 3.31 + 1), 1.25) * (300 + 40 * Math.cos(a * 2));
    out.push({x: O[0] + Math.cos(a) * d, y: O[1] + Math.sin(a) * d * 0.92, r: 0.8 + rnd(i * 5.1) * 1.1, dir: a * DEG, e: 1 + d / 420, t: 0, id: 5000 + i});
  }
  // a few slightly bigger mist dots out at the rim: the anchors the strings come back from
  for (let j = 0; j < 42; j++) {
    const a = (j / 42) * Math.PI * 2 + rnd(j * 9.7) * 0.12;
    const d = 230 + rnd(j * 4.4) * 90;
    out.push({x: O[0] + Math.cos(a) * d, y: O[1] + Math.sin(a) * d * 0.92, r: 1.9 + rnd(j * 6.1) * 0.5, dir: a * DEG, e: 1.8, t: 0, id: 7000 + j});
  }
  return out;
})();
// strings: one rim dot per angle bin, joined back to the source
const STRINGS = (() => {
  const rim = TEST_MIST.filter((st) => st.id >= 7000);
  const picks: St[] = [];
  for (let b = 0; b < 14; b++) {
    const lo = -Math.PI + (b / 14) * Math.PI * 2;
    const hi = lo + (Math.PI * 2) / 14;
    const inBin = rim.filter((st) => {
      const a = Math.atan2(st.y - O[1], st.x - O[0]);
      return a >= lo && a < hi;
    });
    if (inBin.length) picks.push(inBin[0]);
  }
  return picks;
})();
type Drip = {x: number; y: number; r: number; id: number};
const FLOOR_DRIPS: Drip[] = [
  {x: 640, y: 1470, r: 30, id: 1}, {x: 745, y: 1515, r: 26, id: 2}, {x: 850, y: 1462, r: 36, id: 3},
  {x: 950, y: 1505, r: 27, id: 4}, {x: 800, y: 1568, r: 32, id: 5}, {x: 560, y: 1540, r: 24, id: 6}, {x: 905, y: 1600, r: 22, id: 7},
];
const HOOK_LAND: Record<number, number> = {3: 0.45, 5: 0.8};

/* a round drip on the floor, seen at a low angle (squashed), with its little satellite spines */
const FloorDrip: React.FC<{d: Drip; t: number; s: number; fall?: boolean}> = ({d, t, s, fall}) => {
  if (fall && s < t && s >= t - 0.35) {
    const u = (s - (t - 0.35)) / 0.35;
    return <path transform={`translate(${d.x} ${lerp(PY0 + 40, d.y - 10, u * u)})`} d="M 0 -26 Q 15 -2 0 10 Q -15 -2 0 -26 Z" fill={BLOOD} />;
  }
  if (s < t) return null;
  const k = 0.55 + 0.45 * clamp01((s - t) / 0.1);
  return (
    <g transform={`translate(${d.x} ${d.y}) scale(${k})`}>
      {Array.from({length: 10}).map((_, j) => {
        const a = (j / 10) * Math.PI * 2 + rnd(d.id * 7 + j) * 0.4;
        const rr = d.r * (1.18 + rnd(d.id * 3 + j) * 0.35);
        return <ellipse key={j} cx={Math.cos(a) * rr} cy={Math.sin(a) * rr * 0.45} rx={d.r * 0.13} ry={d.r * 0.07} fill={BLOOD} />;
      })}
      <ellipse rx={d.r} ry={d.r * 0.45} fill={BLOOD} />
      <ellipse cx={-d.r * 0.25} cy={-d.r * 0.12} rx={d.r * 0.4} ry={d.r * 0.13} fill={BLOOD_D} opacity={0.4} />
    </g>
  );
};

/* the standing person the strings point to (only ever drawn as a dashed ghost) */
const VX = O[0];
const VHY = O[1];
const halfW = (y: number) => {
  if (y < VHY + 40) return 0;
  if (y < VHY + 52) return 24;
  if (y < VHY + 110) return lerp(26, 74, (y - VHY - 52) / 58);
  return 74 - (y - VHY - 110) * 0.025;
};
const PERSON_PATH = (() => {
  const ys: number[] = [];
  for (let y = VHY + 40; y <= BASE; y += 10) ys.push(y);
  const right = ys.map((y) => `${VX + halfW(y)} ${y}`).join(' L ');
  const left = [...ys].reverse().map((y) => `${VX - halfW(y)} ${y}`).join(' L ');
  return `M ${right} L ${left} Z M ${VX - 46} ${VHY} a 46 46 0 1 0 92 0 a 46 46 0 1 0 -92 0 Z`;
})();

/* a coughed-out mist, drawn big for the lens: drops with tiny air bubbles inside */
const COUGH_C: [number, number] = [280, 1150];
const COUGH = Array.from({length: 34}).map((_, i) => {
  const a = rnd(i * 3.7 + 1) * Math.PI * 2;
  const d = Math.sqrt(rnd(i * 5.3 + 2)) * 135;
  return {x: COUGH_C[0] + Math.cos(a) * d, y: COUGH_C[1] + Math.sin(a) * d, r: 7 + rnd(i * 2.2) * 9, b: rnd(i * 8.1) < 0.7};
});

/* ───────────── the lessons ───────────── */
const M_SRC: [number, number] = [180, 1040];
const mistAt = (t0: number): St[] => Array.from({length: 430}).map((_, i) => {
  const g = (rnd(i * 1.3) + rnd(i * 2.7) + rnd(i * 4.1)) / 3 - 0.5;
  const a = g * 1.3;
  const d = 40 + Math.pow(rnd(i * 6.7 + 2), 0.85) * 700;
  return {x: M_SRC[0] + Math.cos(a) * d, y: M_SRC[1] + Math.sin(a) * d, r: 1.2 + rnd(i * 8.9) * 2.0, dir: a * DEG, e: 1 + d / 700, t: t0 + d / 2600, id: 10000 + i};
});
const S_SRC: [number, number] = [540, 1000];
const sprayAt = (t0: number): St[] => Array.from({length: 120}).map((_, i) => {
  const a = rnd(i * 2.9 + 3) * Math.PI * 2;
  const d = 30 + Math.pow(rnd(i * 4.3 + 9), 1.2) * 330;
  const x = S_SRC[0] + Math.cos(a) * d;
  const y = S_SRC[1] + Math.sin(a) * d * 0.95;
  return {x, y, r: 3.6 + rnd(i * 7.7) * 5, dir: a * DEG, e: 1 + d / 220, t: t0 + d / 1500, sx: S_SRC[0], sy: S_SRC[1], fly: d / 1500, id: 20000 + i};
}).filter((st) => st.y < BASE - 8);
const LESSON_DRIPS: Drip[] = [
  {x: 290, y: 1475, r: 36, id: 11}, {x: 470, y: 1520, r: 32, id: 12}, {x: 650, y: 1468, r: 38, id: 13}, {x: 830, y: 1510, r: 34, id: 14},
];
const ZIG_X0 = 110;
const ZIG_WAVE = 172;
const zigAt = (beats: number[]): St[] => beats.flatMap((tb, i) => Array.from({length: 15}).map((_, j) => {
  const u = j / 14;
  const A = 240 - i * 28;
  const x = ZIG_X0 + (i + u) * ZIG_WAVE;
  const y = 1120 - A * Math.sin(Math.PI * u) + (rnd(i * 31 + j) - 0.5) * 10;
  const r = 6 + 9 * Math.sin(Math.PI * u) + rnd(i * 13 + j) * 2;
  return {x, y, r, dir: (rnd(i * 7 + j) - 0.5) * 30, e: 1.15, t: tb + u * 0.42, run: r > 12.5 ? 60 + rnd(i * 17 + j) * 110 : 0, id: 30000 + i * 100 + j};
}));

/* ───────────── props ───────────── */
const Wall: React.FC = () => {
  const tiles: React.ReactNode[] = [];
  for (let y = PY0; y < BASE; y += 82) tiles.push(<rect key={`h${y}`} x={PX0} y={y} width={PX1 - PX0} height={3} fill="#d9d0bc" />);
  for (let x = PX0 + 82; x < PX1; x += 82) tiles.push(<rect key={`v${x}`} x={x} y={PY0} width={3} height={BASE - PY0} fill="#d9d0bc" />);
  return (
    <>
      <rect x={PX0 - 14} y={PY0 - 14} width={PX1 - PX0 + 28} height={PY1 - PY0 + 28} rx={18} fill="#0b0c11" />
      <rect x={PX0} y={PY0} width={PX1 - PX0} height={BASE - PY0} fill={WALL} />
      {tiles}
      <rect x={PX0} y={BASE} width={PX1 - PX0} height={34} fill="#cfc4ad" />
      <rect x={PX0} y={BASE + 34} width={PX1 - PX0} height={PY1 - BASE - 34} fill="#8a8172" />
      {Array.from({length: 7}).map((_, k) => <rect key={k} x={PX0 + k * 150} y={BASE + 34} width={4} height={PY1 - BASE - 34} fill="#7a7264" />)}
    </>
  );
};
/* forensic L-scale in the corner */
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
const Heart: React.FC<{k: number}> = ({k}) => (
  <g transform={`scale(${1 + 0.28 * k})`}>
    <path d="M 0 22 C -40 -6 -30 -38 0 -22 C 30 -38 40 -6 0 22 Z" fill="#ff4f5e" stroke="#1b1b22" strokeWidth={5} />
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

/* a magnifier: re-draws `children` scaled about (cx,cy) inside a circle */
const Lens: React.FC<{id: string; cx: number; cy: number; r: number; z: number; k: number; label: string; children: React.ReactNode}> = ({id, cx, cy, r, z, k, label, children}) => {
  if (k <= 0) return null;
  return (
    <g transform={`translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})`}>
      <defs><clipPath id={id}><circle cx={cx} cy={cy} r={r} /></clipPath></defs>
      <line x1={cx + r * 0.7} y1={cy + r * 0.7} x2={cx + r * 1.25} y2={cy + r * 1.25} stroke="#1b1b22" strokeWidth={30} strokeLinecap="round" />
      <g clipPath={`url(#${id})`}>
        <circle cx={cx} cy={cy} r={r} fill={WALL} />
        <g transform={`translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})`}>{children}</g>
      </g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1b1b22" strokeWidth={14} />
      <circle cx={cx} cy={cy} r={r - 9} fill="none" stroke="#fff" strokeWidth={3} opacity={0.6} />
      <g transform={`translate(${cx} ${cy + r + 48})`}>
        <rect x={-110} y={-34} width={220} height={52} rx={10} fill="#1b1b22" />
        <text x={0} y={4} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={34} fill="#ffd23f">{label}</text>
      </g>
    </g>
  );
};

/* ───────────── composition ───────────── */
const chip = (x: number, y: number, k: number, txt: string, w: number, bg = '#1b1b22', fg = '#ffd23f', fs = 36) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <rect x={-w / 2} y={-36} width={w} height={60} rx={12} fill={bg} stroke="#1b1b22" strokeWidth={5} />
    <text y={8} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={fs} fill={fg}>{txt}</text>
  </g>
);

export const Blood2: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const plan = buildPlan(ep, timing);
  const T = (k: string) => at(plan, k);
  const LS = plan.lineStarts;
  const LE = plan.lineEnds;
  const li = lineAt(plan, s);
  const tTest = LE[6] + 0.05;
  const tWipe = T('wipe');

  // ── director
  const shots: Shot[] = [];
  const shot = (t: number, blend: number, c: Partial<Shot>) => shots.push({t, blend, x: 540, y: 960, z: 1, r: 0, ...c});
  shot(0, 0.01, {x: 560, y: 1060, z: 1.08});
  shot(0.05, 3.4, {x: 540, y: 1060, z: 1.0});
  shot(LS[1], 0.4, {x: 540, y: 1060, z: 1.0});
  shot(T('test') - 0.1, 0.4, {x: 540, y: 1080, z: 1.0});
  shot(T('lens') - 0.25, 0.6, {x: O[0] + 70, y: O[1] + 90, z: 1.1});
  shot(LS[8], 0.6, {x: 800, y: 1290, z: 1.28});
  shot(LS[9], 0.6, {x: 540, y: 1040, z: 1.0});
  shot(LS[10], 0.7, {x: 540, y: 1060, z: 1.0});
  shots.sort((a, b) => a.t - b.t);
  const cam = camAt(shots, s);
  const kick = (t0: number, amp: number, decay: number) => (s >= t0 ? amp * Math.exp(-(s - t0) * decay) : 0);
  const shake = kick(T('test'), 10, 7) + kick(T('answer'), 8, 7) + kick(T('drips'), 7, 7) + kick(T('none'), 10, 6) + kick(T('blow'), 6, 8) + kick(T('mist'), 5, 8) + kick(0.25, 6, 8);
  const shx = Math.sin(frame * 2.3) * shake;
  const shy = Math.cos(frame * 2.9) * shake;
  const camStyle: React.CSSProperties = {position: 'absolute', inset: 0, transformOrigin: `${cam.x}px ${cam.y}px`,
    transform: `translate(${540 - cam.x + shx}px, ${960 - cam.y + shy}px) scale(${cam.z})`};

  // ── which stains are on the wall
  const lessonFade = (i: number) => (li === i ? 1 : li === i + 1 ? 1 - clamp01((s - LS[i + 1]) / 0.25) : 0);
  const testOn = s < tWipe + 0.6 || s >= T('test');
  const testStamp = (st: St) => (s < T('test') ? -1 : T('test') + rnd(st.id * 0.37) * 0.35);
  const dripT = (d: Drip) => (s < T('test') ? HOOK_LAND[d.id] ?? -1 : T('test') + 0.25 + d.id * 0.06);
  const wipeX = s < tWipe ? -1 : lerp(PX0 - 60, PX1 + 60, ease(clamp01((s - tWipe) / 0.55)));
  const mist = mistAt(T('mist'));
  const spray = sprayAt(T('spray'));
  const beats = Array.from({length: 5}).map((_, i) => LS[5] + 0.2 + i * 0.62);
  const zig = zigAt(beats);
  const heartK = beats.reduce((m, tb) => Math.max(m, s >= tb && s < tb + 0.35 ? 1 - (s - tb) / 0.35 : 0), 0);
  const dripLand = (k: number) => T('drip') + 0.15 + k * 0.32;

  // shape lesson (side view + what you see)
  const roundU = clamp01((s - T('round')) / 0.38);
  const longU = clamp01((s - T('long')) / 0.38);
  const shapeLesson = lessonFade(1) > 0 ? (
    <g opacity={lessonFade(1)}>
      <rect x={100} y={700} width={880} height={640} rx={22} fill="#fff" stroke="#1b1b22" strokeWidth={6} />
      <text x={130} y={752} fontFamily={MONO} fontWeight={900} fontSize={28} fill="#7a7264">SIDE VIEW</text>
      <rect x={130} y={960} width={820} height={14} fill="#8a8172" />
      <text x={130} y={1040} fontFamily={MONO} fontWeight={900} fontSize={28} fill="#7a7264">THE STAIN IT LEAVES</text>
      {s >= T('round') ? <line x1={330} y1={760} x2={330} y2={958} stroke="#9aa3ae" strokeWidth={4} strokeDasharray="10 10" /> : null}
      {s >= T('round') && roundU < 1 ? <path transform={`translate(330 ${lerp(770, 950, roundU)})`} d="M 0 -26 Q 15 -2 0 10 Q -15 -2 0 -26 Z" fill={BLOOD} /> : null}
      {roundU >= 1 ? (
        <g>
          <ellipse cx={330} cy={958} rx={30} ry={6} fill={BLOOD} />
          <Stain st={{x: 330, y: 1180, r: 50, dir: 0, e: 1, t: T('round') + 0.38, id: 1}} s={s} />
          <text x={330} y={1300} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={54} fill="#1b1b22" transform={`translate(330 1280) scale(${pop(s, T('round') + 0.4)}) translate(-330 -1280)`}>90°</text>
        </g>
      ) : null}
      {s >= T('long') ? <line x1={480} y1={770} x2={720} y2={958} stroke="#9aa3ae" strokeWidth={4} strokeDasharray="10 10" /> : null}
      {s >= T('long') && longU < 1 ? <path transform={`translate(${lerp(490, 712, longU)} ${lerp(778, 952, longU)}) rotate(-52)`} d="M 0 -26 Q 15 -2 0 10 Q -15 -2 0 -26 Z" fill={BLOOD} /> : null}
      {longU >= 1 ? (
        <g>
          <ellipse cx={740} cy={958} rx={56} ry={6} fill={BLOOD} />
          <path d="M 790 958 A 70 70 0 0 0 776 916" fill="none" stroke="#1b1b22" strokeWidth={4} />
          <Stain st={{x: 700, y: 1180, r: 38, dir: 0, e: 2.2, t: T('long') + 0.38, id: 2}} s={s} />
          <text x={700} y={1300} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={54} fill="#1b1b22" transform={`translate(700 1280) scale(${pop(s, T('long') + 0.4)}) translate(-700 -1280)`}>27°</text>
        </g>
      ) : null}
      {s >= T('tail') ? (
        <g transform={`translate(700 1100) scale(${pop(s, T('tail'))}) translate(-700 -1100)`}>
          <path d="M 600 1100 L 860 1100 L 860 1082 L 900 1110 L 860 1138 L 860 1120 L 600 1120 Z" fill="#ffd23f" stroke="#1b1b22" strokeWidth={5} />
          <text x={740} y={1080} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={30} fill="#1b1b22">FLYING THIS WAY</text>
        </g>
      ) : null}
    </g>
  ) : null;

  const mistLensK = li === 2 ? clamp01((s - (T('mist') + 0.75)) / 0.25) * lessonFade(2) : 0;
  const ansLensK = li === 7 && s >= T('lens') ? clamp01((s - T('lens')) / 0.25) : li === 8 ? 1 - clamp01((s - LS[8]) / 0.2) : 0;
  const coughK = li === 10 && s >= T('cough') ? clamp01((s - T('cough')) / 0.25) : 0;
  const wallLensK = li === 10 && s >= T('none') ? clamp01((s - T('none')) / 0.25) : 0;
  const LENS_A: [number, number] = [O[0] + 110, O[1] + 40];
  const LENS_W: [number, number] = [770, 860];

  // ── proof overlays
  const trapK = li === 8 && s >= T('drips') ? clamp01((s - T('drips')) / 0.35) : 0;
  const trap = trapK > 0 ? (
    <g>
      {FLOOR_DRIPS.map((d, i) => {
        const k = clamp01((s - (T('drips') + i * 0.07)) / 0.3);
        return (
          <g key={d.id} opacity={k}>
            <ellipse cx={d.x} cy={d.y} rx={d.r * 1.7} ry={d.r * 1.05} fill="none" stroke="#ffd23f" strokeWidth={6} strokeDasharray="14 9" />
            {s >= T('ran') ? (
              <g opacity={clamp01((s - T('ran') - i * 0.06) / 0.3)}>
                <line x1={d.x} y1={d.y - 210} x2={d.x} y2={d.y - d.r - 14} stroke="#1b1b22" strokeWidth={9} />
                <line x1={d.x} y1={d.y - 210} x2={d.x} y2={d.y - d.r - 14} stroke="#ffd23f" strokeWidth={4} strokeDasharray="12 8" />
                <path transform={`translate(${d.x} ${d.y - d.r - 6})`} d="M -14 -16 L 0 4 L 14 -16 Z" fill="#ffd23f" stroke="#1b1b22" strokeWidth={3} />
              </g>
            ) : null}
          </g>
        );
      })}
      {chip(760, 1170, pop(s, T('drips')), 'DRIPS', 190, '#ffd23f', '#1b1b22', 40)}
    </g>
  ) : null;
  const strK = (i: number) => clamp01((s - (T('strings') + i * 0.08)) / 0.7);
  const showStrings = s >= T('strings') && li === 9;
  const strings = showStrings ? (
    <g>
      {STRINGS.map((st, i) => {
        const k = ease(strK(i));
        if (k <= 0) return null;
        const ex = lerp(st.x, O[0], k);
        const ey = lerp(st.y, O[1], k);
        return (
          <g key={i}>
            <line x1={st.x} y1={st.y} x2={ex} y2={ey} stroke="#1b1b22" strokeWidth={8} strokeLinecap="round" />
            <line x1={st.x} y1={st.y} x2={ex} y2={ey} stroke="#ff2e47" strokeWidth={4} strokeLinecap="round" />
            <circle cx={st.x} cy={st.y} r={7} fill="#fff" stroke="#1b1b22" strokeWidth={3} />
          </g>
        );
      })}
      {s >= T('origin') ? (
        <g transform={`translate(${O[0]} ${O[1]}) scale(${pop(s, T('origin'))})`}>
          <circle r={34 + 6 * Math.sin(s * 8)} fill="none" stroke="#ffd23f" strokeWidth={8} />
          <circle r={10} fill="#ffd23f" stroke="#1b1b22" strokeWidth={4} />
        </g>
      ) : null}
      {s >= T('head') ? (
        <g opacity={clamp01((s - T('head')) / 0.3)}>
          <line x1={PX0} y1={O[1]} x2={PX1} y2={O[1]} stroke="#1b1b22" strokeWidth={8} strokeDasharray="22 12" />
          <line x1={PX0} y1={O[1]} x2={PX1} y2={O[1]} stroke="#ffd23f" strokeWidth={4} strokeDasharray="22 12" />
          <line x1={PX0 + 60} y1={O[1] + 14} x2={PX0 + 60} y2={BASE - 6} stroke="#ffd23f" strokeWidth={6} />
          <path transform={`translate(${PX0 + 60} ${O[1] + 10})`} d="M -16 18 L 0 -4 L 16 18 Z" fill="#ffd23f" stroke="#1b1b22" strokeWidth={3} />
          {chip(PX0 + 160, O[1] + 250, pop(s, T('head')), '1.6 m', 160)}
        </g>
      ) : null}
      {s >= T('stood') ? (
        <g opacity={clamp01((s - T('stood')) / 0.5)}>
          <path d={PERSON_PATH} fill="#ffd23f" opacity={0.14 + 0.06 * Math.sin(s * 7)} />
          <path d={PERSON_PATH} fill="none" stroke="#ffd23f" strokeWidth={7} strokeDasharray="18 12" />
          {chip(VX + 230, VHY + 160, pop(s, T('stood')), 'STANDING', 250, '#ffd23f', '#1b1b22')}
        </g>
      ) : null}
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
    ['SHAPE', 'ROUND = STRAIGHT DOWN', 'LONG = ANGLED · TAIL = DIRECTION'],
    ['MIST', 'UNDER 1 mm', 'UNDER 1 mm → GUNSHOT'],
    ['SPRAY', '1–4 mm, ONE SPOT', '1–4 mm, ONE SPOT → BLOW'],
    ['DRIPS', 'BIG + ROUND, ON THE FLOOR', 'DRIPS → AFTER THE ATTACK'],
    ['ZIGZAG', 'WAVES', '1 WAVE = 1 HEARTBEAT → ARTERY'],
  ];
  const LESSON_CUE = ['tail', 'gun', 'blow', 'after', 'beat'];
  const OPTS: Array<[string, string]> = [['A', 'GUNSHOT'], ['B', 'HEAVY BLOW'], ['C', 'CUT ARTERY']];
  const RIGHT = 0;
  const header = li === 0 ? 'BLOOD SPATTER 102' : li <= 5 ? `THE CODE · ${li}/5` : li <= 7 ? (answered ? 'THE ANSWER' : 'YOUR TURN') : li === 8 ? 'THE TRAP' : li === 9 ? 'WHERE WERE THEY?' : 'TV VS REAL';
  const bigText = (t: string, col = '#1b1b22', sz = 52) => <div style={{position: 'absolute', left: 26, top: 60, width: 790, fontFamily: heavy, fontWeight: 900, fontSize: sz, lineHeight: 1.05, color: col, whiteSpace: 'nowrap'}}>{t}</div>;
  const subText = (t: string) => <div style={{position: 'absolute', left: 28, top: 126, width: 790, fontFamily: MONO, fontWeight: 900, fontSize: 27, color: '#5a6070', whiteSpace: 'nowrap'}}>{t}</div>;
  let body: React.ReactNode = null;
  if (li === 0) body = <>{bigText('HOW DID THEY DIE?', '#b3101f', 58)}{subText('LEARN THE CODE, THEN YOU TRY')}</>;
  else if (li <= 5) {
    const [name, a, b] = LESSONS[li - 1];
    const done = s >= T(LESSON_CUE[li - 1]);
    body = (
      <>
        {bigText(name)}
        {subText(done ? b : a)}
        {Array.from({length: 5}).map((_, k) => (
          <div key={k} style={{position: 'absolute', left: 560 + k * 54, top: 70, width: 40, height: 40, borderRadius: 20, border: '5px solid #1b1b22', boxSizing: 'border-box',
            background: k < li ? '#b3101f' : '#e2ddd2', transform: `scale(${k === li - 1 ? pop(s, LS[li]) : 1})`}} />
        ))}
      </>
    );
  } else if (li <= 7) {
    body = (
      <>
        {OPTS.map(([L, txt], k) => {
          const right = k === RIGHT;
          const col = answered ? (right ? '#7be07b' : '#e2ddd2') : '#fff';
          return (
            <div key={L} style={{position: 'absolute', left: 20 + k * 214, top: 62, width: 200, height: 98, borderRadius: 12, background: col, border: '5px solid #1b1b22', boxSizing: 'border-box',
              transform: `scale(${answered && right ? pop(s, T('answer')) : s >= T('ask') ? pop(s, T('ask') + k * 0.08) : 0.0001})`, opacity: answered && !right ? 0.5 : 1}}>
              <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 40, textAlign: 'center', lineHeight: '46px', color: '#1b1b22'}}>{answered && right ? '✓ ' : ''}{L}</div>
              <div style={{fontFamily: MONO, fontWeight: 900, fontSize: 22, textAlign: 'center', color: '#1b1b22', textDecoration: answered && !right ? 'line-through' : 'none'}}>{txt}</div>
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
  } else if (li === 8) body = <>{bigText(s >= T('drips') ? 'JUST DRIPS' : 'PICKED B?', s >= T('drips') ? '#1b1b22' : '#b3101f')}{subText(s >= T('ran') ? 'THEY FELL AFTER THE SHOT' : 'BIG DROPS ≠ HEAVY BLOW')}</>;
  else if (li === 9) body = <>{bigText(s >= T('stood') ? 'THEY WERE STANDING' : s >= T('head') ? 'HEAD HEIGHT' : 'ONE SPOT')}{subText('EVERY TAIL POINTS BACK')}</>;
  else body = <>{bigText(s >= T('none') ? 'NO BUBBLES = GUN' : s >= T('cough') ? 'REAL: OR A COUGH' : 'TV: MIST = GUN', s >= T('none') ? '#2a8a5a' : s >= T('cough') ? '#b3101f' : '#1b1b22')}{subText(s >= T('bubbles') ? 'COUGHED BLOOD HAS AIR BUBBLES' : 'REAL LIFE?')}</>;
  const card = (
    <div style={{position: 'absolute', left: 120, top: 236, width: 840, height: 176, background: '#f4f1ea', borderRadius: 14, boxShadow: '0 10px 0 rgba(0,0,0,.3)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 840, height: 46, background: '#2a0d12', display: 'flex', alignItems: 'center', padding: '0 18px', boxSizing: 'border-box', gap: 12}}>
        <div style={{width: 16, height: 16, borderRadius: 8, background: '#ff4f5e'}} />
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 26, letterSpacing: 4, color: '#f4f1ea'}}>{header}</span>
      </div>
      {body}
    </div>
  );
  const note = li === 2 || li === 3 ? '* RULES OF THUMB, NOT LAWS' : li === 10 && s >= T('bubbles') ? 'JAMES, KISH & SUTTON · BLOODSTAIN PATTERN ANALYSIS' : '';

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

  const slam = s >= T('answer') && s < T('answer') + 0.9 ? <Slam k={(s - T('answer')) / 0.9} text="A!" color="#7be07b" size={190} top={1120} />
    : s >= T('drips') && s < T('drips') + 1.0 ? <Slam k={(s - T('drips')) / 1.0} text="TRAP" color="#ff4f5e" size={150} top={1130} />
    : null;
  const late = s >= tTest + TEST_SECS && s < T('answer');
  const ticks = Array.from({length: TEST_SECS}).map((_, k) => tTest + k);
  const finalDim = s >= T('tv') && s < T('none') ? clamp01((s - T('tv')) / 0.6) : 0;

  return (
    <AbsoluteFill style={{background: '#101219', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 58%, #2a1418 0%, #101219 70%)'}} />
      <div style={{position: 'absolute', inset: 0, filter: finalDim ? `saturate(${1 - 0.4 * finalDim})` : undefined}}>
        <div style={camStyle}>
          <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            <Wall />
            <Scale x={PX0 + 30} y={BASE - 20} />
            {/* the test wall (hook + test) */}
            {testOn ? (
              <g>
                <defs><clipPath id="wipeclip"><rect x={wipeX} y={0} width={W * 2} height={H} /></clipPath></defs>
                <g clipPath={wipeX > -1 && s < T('test') ? 'url(#wipeclip)' : undefined}>
                  {TEST_MIST.map((st) => <Stain key={st.id} st={{...st, t: testStamp(st)}} s={s} />)}
                  {FLOOR_DRIPS.map((d) => <FloorDrip key={d.id} d={d} t={dripT(d)} s={s} fall={s < T('test')} />)}
                </g>
                {s < 0.6 ? <g transform={`translate(${O[0]} ${O[1]})`}><Burst k={clamp01((s - 0.15) / 0.4)} col="#fff4c8" r={80} /></g> : null}
                {wipeX > -1 && s < tWipe + 0.6 ? <rect x={wipeX - 16} y={PY0 - 10} width={32} height={PY1 - PY0 + 20} rx={10} fill="#ffd23f" stroke="#1b1b22" strokeWidth={5} /> : null}
              </g>
            ) : null}
            {/* lessons */}
            {shapeLesson}
            {lessonFade(2) > 0 ? (
              <g opacity={lessonFade(2)}>
                <Stains list={mist} s={s} />
                <g transform={`translate(${M_SRC[0]} ${M_SRC[1]})`}><Burst k={clamp01((s - T('mist')) / 0.4)} col="#fff4c8" r={70} /></g>
                {s >= T('gun') ? chip(M_SRC[0], M_SRC[1] - 110, pop(s, T('gun')), 'GUNSHOT', 180) : null}
              </g>
            ) : null}
            {lessonFade(3) > 0 ? (
              <g opacity={lessonFade(3)}>
                <Stains list={spray} s={s} />
                <g transform={`translate(${S_SRC[0]} ${S_SRC[1]})`}><Burst k={clamp01((s - T('spray')) / 0.35)} col="#ffd23f" r={60} /></g>
                {s >= T('blow') ? chip(S_SRC[0], S_SRC[1] + 380, pop(s, T('blow')), 'HEAVY BLOW', 260) : null}
              </g>
            ) : null}
            {lessonFade(4) > 0 ? (
              <g opacity={lessonFade(4)}>
                {LESSON_DRIPS.map((d, k) => (
                  <g key={d.id}>
                    {s >= dripLand(k) - 0.35 ? <line x1={d.x} y1={PY0 + 30} x2={d.x} y2={d.y - d.r} stroke="#9aa3ae" strokeWidth={4} strokeDasharray="10 10" /> : null}
                    <FloorDrip d={d} t={dripLand(k)} s={s} fall />
                  </g>
                ))}
                {s >= T('dripname') ? chip(560, 1060, pop(s, T('dripname')), 'DRIPS', 200, '#ffd23f', '#1b1b22', 44) : null}
                {s >= T('after') ? chip(560, 1160, pop(s, T('after')), 'AFTER THE ATTACK', 380) : null}
              </g>
            ) : null}
            {lessonFade(5) > 0 ? (
              <g opacity={lessonFade(5)}>
                <Stains list={zig} s={s} />
                <g transform="translate(900 760)"><Heart k={heartK} /></g>
                {s >= T('beat') ? chip(540, 1330, pop(s, T('beat')), '1 WAVE = 1 BEAT', 300, '#1b1b22', '#ffd23f', 34) : null}
              </g>
            ) : null}
            {/* the answer, proved on the wall */}
            {trap}
            {strings}
            {/* lenses */}
            <Lens id="mistlens" cx={680} cy={1000} r={150} z={4} k={mistLensK} label="< 1 mm">
              <Stains list={mist} s={s} />
            </Lens>
            <Lens id="anslens" cx={LENS_A[0]} cy={LENS_A[1]} r={165} z={4} k={ansLensK} label="< 1 mm">
              {TEST_MIST.map((st) => <Stain key={st.id} st={st} s={s} />)}
            </Lens>
            <Lens id="coughlens" cx={COUGH_C[0]} cy={COUGH_C[1]} r={165} z={1} k={coughK} label="COUGH">
              {COUGH.map((c, i) => (
                <g key={i}>
                  <circle cx={c.x} cy={c.y} r={c.r} fill={BLOOD} />
                  {c.b ? (
                    <g opacity={s >= T('bubbles') ? 1 : 0.5}>
                      <circle cx={c.x + c.r * 0.15} cy={c.y - c.r * 0.1} r={c.r * 0.42 * (s >= T('bubbles') ? pop(s, T('bubbles') + i * 0.01) : 1)} fill="#f6e7dc" stroke={BLOOD_D} strokeWidth={2} />
                      <circle cx={c.x + c.r * 0.05} cy={c.y - c.r * 0.22} r={c.r * 0.12} fill="#fff" />
                    </g>
                  ) : null}
                </g>
              ))}
            </Lens>
            {wallLensK > 0 ? chip(LENS_W[0], LENS_W[1] + 300, pop(s, T('none') + 0.15), 'GUNSHOT ✓', 330, '#7be07b', '#1b1b22', 42) : null}
            <Lens id="walllens" cx={LENS_W[0]} cy={LENS_W[1]} r={165} z={4} k={wallLensK} label="THIS WALL">
              {TEST_MIST.map((st) => <Stain key={st.id} st={st} s={s} />)}
            </Lens>
          </svg>
        </div>
      </div>
      {late ? <div style={{position: 'absolute', left: 0, top: 1150, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 110, color: '#fff', WebkitTextStroke: '10px #111', paintOrder: 'stroke fill', transform: `rotate(-3deg) scale(${pop(s, tTest + TEST_SECS)})`}}>TIME!</div> : null}
      {s < T('answer') && li >= 6 ? <div style={{position: 'absolute', left: 120, top: 420, width: 840 * ringK, height: 10, borderRadius: 5, background: urgent ? '#ff4f5e' : '#ffd23f'}} /> : null}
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
      {beats.map((t, k) => (
        <Sequence key={`b${k}`} from={Math.round(t * FPS)} durationInFrames={30}><Audio src={staticFile('sfx/punch.wav')} volume={0.35} /></Sequence>
      ))}
      {([
        [0.2, 'sfx/crack.wav', 0.5], [0.45, 'sfx/pop.wav', 0.5], [0.8, 'sfx/pop.wav', 0.5], [tWipe, 'sfx/whoosh.wav', 0.6],
        [T('round') + 0.38, 'sfx/pop.wav', 0.7], [T('long') + 0.38, 'sfx/pop.wav', 0.7], [T('tail'), 'sfx/ding.wav', 0.45],
        [T('mist'), 'sfx/crack.wav', 0.55], [T('mist') + 0.75, 'sfx/shine.wav', 0.4], [T('gun'), 'sfx/ding.wav', 0.5],
        [T('spray'), 'sfx/punch.wav', 0.75], [T('blow'), 'sfx/ding.wav', 0.5],
        [dripLand(0), 'sfx/pop.wav', 0.55], [dripLand(1), 'sfx/pop.wav', 0.5], [dripLand(2), 'sfx/pop.wav', 0.55], [dripLand(3), 'sfx/pop.wav', 0.5], [T('after'), 'sfx/ding.wav', 0.45],
        [T('test'), 'sfx/slam.wav', 0.8], [tTest + TEST_SECS, 'sfx/fail.wav', 0.5], [T('answer'), 'sfx/ding.wav', 0.8], [T('answer'), 'sfx/shine.wav', 0.6],
        [T('lens'), 'sfx/shine.wav', 0.45], [T('drips'), 'sfx/slam.wav', 0.7], [T('ran'), 'sfx/whoosh.wav', 0.45],
        [T('strings'), 'sfx/whoosh.wav', 0.5], [T('origin'), 'sfx/pop.wav', 0.7], [T('head'), 'sfx/ding.wav', 0.55], [T('stood'), 'sfx/boom.wav', 0.5],
        [T('cough'), 'sfx/shine.wav', 0.45], [T('bubbles'), 'sfx/pop.wav', 0.5], [T('none'), 'sfx/slam.wav', 0.85], [T('none') + 0.1, 'sfx/ding.wav', 0.6],
      ] as Array<[number, string, number]>).map(([t, f, v], i) => (
        <Sequence key={`f${i}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={90}><Audio src={staticFile(f)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
