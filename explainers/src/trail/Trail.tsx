import React from 'react';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Slam} from '../fight/Fight';
import {camAt, Shot} from '../fight/camera';
import {camTransform, composeCam, flash, parallax, whipBlurStd} from '../lib/rig';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, at, buildPlan, lineAt} from '../story/timeline';

// BLOOD TRAIL (Blood Spatter part 2). Teach-then-test in the Jungle mould:
// three drip-trail rules (round drops = standing still; the tail points the
// way the source was moving; drops far apart = moving fast), then one top-down
// room. A bleeding thief stood at door A picking the lock (round pool: the
// decoy, "most blood"), walked to the case (tails point AWAY from A), then ran
// to door C (tails point to C, gaps grow). Door B has no blood. Stylised flat stains only: no body, no
// wound, no gore. Sources: SWGSTAIN / OSAC terminology ("drip trail"); Bevel &
// Gardner, Bloodstain Pattern Analysis (directionality of passive drops).
const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
const MONO = '"Courier New", Courier, monospace';
const W = 1080;
const H = 1920;
const TEST_SECS = 6;
const BLOOD = '#b3101f';
const BLOOD_D = '#7a0913';
const INK = '#1b1b22';
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const pop = (s: number, t0: number, d = 0.35) => (s < t0 ? 0 : 1 + 0.25 * Math.sin(clamp01((s - t0) / d) * Math.PI) * (1 - clamp01((s - t0) / d)));
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const DEG = 180 / Math.PI;

/* ── room geometry */
// walls, doors and every drop sit inside the V1 safe box (x 120-960, y 240-1260);
// only empty floor runs on below it so the room fills the frame (H1)
const RX0 = 168;
const RX1 = 912;
const RY0 = 610;
const RY1 = 1700;
const WALL = 22;
const DOOR = 140;
const DA: [number, number] = [RX0, 770]; // left wall
const DB: [number, number] = [RX0, 1160]; // left wall, below A
const DC: [number, number] = [RX1, 1080]; // right wall
const CASE: [number, number] = [640, 800];
const CHIP: Record<string, [number, number]> = {A: [DA[0] + 70, DA[1] - 105], B: [DB[0] + 75, DB[1]], C: [DC[0] - 65, DC[1] - 110]};

/* ── a stain: base at (x,y), travelling toward `dir` degrees (tail on +x side) */
type St = {x: number; y: number; r: number; dir: number; e: number; id: number};
const Stain: React.FC<{st: St; k?: number}> = ({st, k = 1}) => {
  const {r, e} = st;
  const L = r * e;
  const long = e > 1.3;
  if (k <= 0) return null;
  return (
    <g transform={`translate(${st.x} ${st.y}) rotate(${st.dir}) scale(${k})`}>
      <ellipse cx={0} cy={0} rx={L} ry={r} fill={BLOOD} />
      {long ? (
        <>
          <path d={`M ${L * 0.2} ${-r * 0.92} Q ${L * 0.9} ${-r * 0.55} ${L + r * 1.9} 0 Q ${L * 0.9} ${r * 0.55} ${L * 0.2} ${r * 0.92} Z`} fill={BLOOD} />
        </>
      ) : (
        Array.from({length: 10}).map((_, j) => {
          const a = (j / 10) * Math.PI * 2 + rnd(st.id + j) * 0.5;
          return <circle key={j} cx={Math.cos(a) * r * 1.03} cy={Math.sin(a) * r * 1.03} r={r * (0.15 + rnd(st.id * 3 + j) * 0.1)} fill={BLOOD} />;
        })
      )}
      <ellipse cx={-L * 0.25} cy={-r * 0.3} rx={L * 0.35} ry={r * 0.22} fill={BLOOD_D} opacity={0.35} />
    </g>
  );
};

/* ── the trail */
const along = (p0: [number, number], p1: [number, number], p2: [number, number], u: number): [number, number] => [
  (1 - u) * (1 - u) * p0[0] + 2 * (1 - u) * u * p1[0] + u * u * p2[0],
  (1 - u) * (1 - u) * p0[1] + 2 * (1 - u) * u * p1[1] + u * u * p2[1],
];
// walk: door A -> case (he came IN through A): tails point to the case, close together
const W0: [number, number] = [DA[0] + 150, DA[1] + 20];
const W1: [number, number] = [CASE[0] - 95, CASE[1] + 20];
const WALK: St[] = [0, 1, 2].map((i) => {
  const u = (i + 0.3) / 3;
  const x = lerp(W0[0], W1[0], u);
  const y = lerp(W0[1], W1[1], u) + (rnd(i + 3) - 0.5) * 12;
  return {x, y, r: 14, e: 1.4, dir: Math.atan2(W1[1] - W0[1], W1[0] - W0[0]) * DEG + (rnd(i) - 0.5) * 8, id: 100 + i};
});
// pool at door A: the most blood in the room, all round (he stood there picking the lock)
const POOL: St[] = [[0, 0, 22], [-30, -32, 14], [32, -34, 12], [40, 22, 16], [-26, 36, 13], [8, 54, 11], [-44, 4, 10], [6, -58, 10], [58, -6, 9]].map(([dx, dy, r], i) => ({
  x: DA[0] + 72 + dx, y: DA[1] + 10 + dy, r, e: 1, dir: rnd(i) * 360, id: 200 + i,
}));
// round drops under the case (he stood there too)
const CASEPOOL: St[] = [[-30, 0, 11], [10, 14, 13], [44, -4, 9]].map(([dx, dy, r], i) => ({x: CASE[0] + dx, y: CASE[1] + 112 + dy, r, e: 1, dir: rnd(i + 9) * 360, id: 250 + i}));
// run: case -> door C along a curve; gaps grow (he speeds up), drops stretch
const RP0: [number, number] = [CASE[0] - 40, CASE[1] + 150];
const RP1: [number, number] = [470, 1200];
const RP2: [number, number] = [DC[0] - 60, DC[1]];
const RUN: St[] = (() => {
  const samples: Array<[number, number]> = [];
  for (let k = 0; k <= 400; k++) samples.push(along(RP0, RP1, RP2, k / 400));
  const len = [0];
  for (let k = 1; k < samples.length; k++) len.push(len[k - 1] + Math.hypot(samples[k][0] - samples[k - 1][0], samples[k][1] - samples[k - 1][1]));
  const gaps = [0, 100, 125, 150, 170, 185];
  const out: St[] = [];
  let d = 0;
  gaps.forEach((g, i) => {
    d += g;
    let k = len.findIndex((v) => v >= d);
    if (k < 0) k = len.length - 1;
    const [x, y] = samples[k];
    const [x2, y2] = samples[Math.min(k + 2, samples.length - 1)];
    const [x1, y1] = samples[Math.max(k - 2, 0)];
    out.push({x, y, r: 16, e: 1.6 + i * 0.12, dir: Math.atan2(y2 - y1, x2 - x1) * DEG + (rnd(i + 40) - 0.5) * 6, id: 300 + i});
  });
  return out;
})();

/* ── art */
const Floor: React.FC = () => (
  <g>
    <rect x={RX0} y={RY0} width={RX1 - RX0} height={RY1 - RY0} fill="#e9d6b0" />
    {Array.from({length: Math.floor((RY1 - RY0) / 85)}).map((_, i) => (
      <line key={i} x1={RX0} x2={RX1} y1={RY0 + 85 * (i + 1)} y2={RY0 + 85 * (i + 1)} stroke="#d6bf93" strokeWidth={4} />
    ))}
    {Array.from({length: Math.floor((RY1 - RY0) / 85) + 1}).map((_, i) => (
      <line key={`v${i}`} x1={RX0 + ((i * 263) % (RX1 - RX0))} x2={RX0 + ((i * 263) % (RX1 - RX0))} y1={RY0 + 85 * i} y2={Math.min(RY1, RY0 + 85 * (i + 1))} stroke="#d6bf93" strokeWidth={4} />
    ))}
  </g>
);
const Walls: React.FC<{openC: number; lockA: number}> = ({openC, lockA}) => {
  const h = DOOR / 2;
  return (
    <g>
      {/* wall segments with gaps for doors */}
      <rect x={RX0 - WALL} y={RY0 - WALL} width={RX1 - RX0 + 2 * WALL} height={WALL} fill="#3a3340" />
      <rect x={RX0 - WALL} y={RY0 - WALL} width={WALL} height={DA[1] - h - RY0 + WALL} fill="#3a3340" />
      <rect x={RX0 - WALL} y={DA[1] + h} width={WALL} height={DB[1] - h - DA[1] - h} fill="#3a3340" />
      <rect x={RX0 - WALL} y={DB[1] + h} width={WALL} height={RY1 + WALL - DB[1] - h} fill="#3a3340" />
      <rect x={RX1} y={RY0 - WALL} width={WALL} height={DC[1] - h - RY0 + WALL} fill="#3a3340" />
      <rect x={RX1} y={DC[1] + h} width={WALL} height={RY1 + WALL - DC[1] - h} fill="#3a3340" />
      <rect x={RX0 - WALL} y={RY1} width={RX1 - RX0 + 2 * WALL} height={WALL} fill="#3a3340" />
      {/* doors: A and B closed slabs; C swings open on the reveal */}
      <rect x={DA[0] - WALL} y={DA[1] - h} width={WALL} height={DOOR} fill="#8a5a2b" stroke={INK} strokeWidth={4} />
      <rect x={DB[0] - WALL} y={DB[1] - h} width={WALL} height={DOOR} fill="#8a5a2b" stroke={INK} strokeWidth={4} />
      <g transform={`rotate(${-80 * openC} ${DC[0] + WALL / 2} ${DC[1] - h})`}>
        <rect x={DC[0]} y={DC[1] - h} width={WALL} height={DOOR} fill="#8a5a2b" stroke={INK} strokeWidth={4} />
      </g>
      {openC > 0 ? <rect x={DC[0] + WALL} y={DC[1] - h} width={60 * openC} height={DOOR} fill="#fff6d0" opacity={0.7 * openC} /> : null}
      {/* padlock on door A */}
      {lockA > 0 ? (
        <g transform={`translate(${DA[0] + 40} ${DA[1]}) scale(${lockA})`}>
          <path d="M -26 -10 L -26 -34 A 26 26 0 0 1 26 -34 L 26 -10" fill="none" stroke={INK} strokeWidth={12} />
          <path d="M -26 -10 L -26 -34 A 26 26 0 0 1 26 -34 L 26 -10" fill="none" stroke="#c9c4ba" strokeWidth={6} />
          <rect x={-40} y={-12} width={80} height={64} rx={10} fill="#ffd23f" stroke={INK} strokeWidth={6} />
          <circle cx={0} cy={16} r={8} fill={INK} />
        </g>
      ) : null}
    </g>
  );
};
const GlassCase: React.FC<{s: number}> = ({s}) => {
  const [x, y] = CASE;
  const glint = 0.5 + 0.5 * Math.sin(s * 5);
  return (
    <g transform={`translate(${x} ${y}) scale(0.78) translate(${-x} ${-y})`}>
      <rect x={x - 95} y={y - 95} width={190} height={190} rx={10} fill="#6b4a2e" stroke={INK} strokeWidth={6} />
      <rect x={x - 70} y={y - 70} width={140} height={140} rx={8} fill="#9c2f3f" stroke={INK} strokeWidth={5} />
      <ellipse cx={x} cy={y} rx={34} ry={22} fill="#7a2030" />
      {/* jagged glass rim */}
      <path d={`M ${x - 95} ${y - 95} L ${x - 40} ${y - 70} L ${x - 10} ${y - 100} L ${x + 30} ${y - 66} L ${x + 95} ${y - 95} L ${x + 70} ${y - 30} L ${x + 100} ${y + 20} L ${x + 95} ${y + 95}`}
        fill="none" stroke="#bfe6fb" strokeWidth={8} strokeLinejoin="round" opacity={0.95} />
      {/* shards on the floor */}
      {[[-150, -40, 20], [-130, 60, -30], [130, 120, 50], [150, -120, 10], [-60, 150, 70], [40, -150, -40], [170, 40, 80]].map(([dx, dy, a], i) => (
        <path key={i} d="M 0 -20 L 14 10 L -12 14 Z" transform={`translate(${x + dx} ${y + dy}) rotate(${a}) scale(${1 + (i % 3) * 0.3})`} fill="#d9f2ff" stroke="#7fb6d6" strokeWidth={3} opacity={0.75 + 0.25 * glint} />
      ))}
    </g>
  );
};
const Chip: React.FC<{L: string; x: number; y: number; k: number; state: 'q' | 'no' | 'yes'}> = ({L, x, y, k, state}) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <circle r={42} fill={state === 'yes' ? '#7be07b' : state === 'no' ? '#c9c4ba' : '#ffd23f'} stroke={INK} strokeWidth={7} />
    <text y={18} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={52} fill={INK}>{L}</text>
  </g>
);
const Cross: React.FC<{x: number; y: number; k: number; r?: number}> = ({x, y, k, r = 60}) => (k <= 0 ? null : (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    {[45, -45].map((a) => <rect key={a} x={-r} y={-13} width={r * 2} height={26} rx={13} fill="#ff4f5e" stroke={INK} strokeWidth={5} transform={`rotate(${a})`} />)}
  </g>
));
const Tick: React.FC<{x: number; y: number; k: number}> = ({x, y, k}) => (k <= 0 ? null : (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M -46 0 L -14 32 L 50 -38" fill="none" stroke={INK} strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M -46 0 L -14 32 L 50 -38" fill="none" stroke="#7be07b" strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />
  </g>
));
const Arrow: React.FC<{x: number; y: number; dir: number; k: number; col?: string; sc?: number}> = ({x, y, dir, k, col = '#ffd23f', sc = 1}) => (k <= 0 ? null : (
  <g transform={`translate(${x} ${y}) rotate(${dir}) scale(${k * sc})`}>
    <path d="M -34 -12 L 8 -12 L 8 -28 L 38 0 L 8 28 L 8 12 L -34 12 Z" fill={col} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
  </g>
));
const Label: React.FC<{x: number; y: number; text: string; k: number; col?: string; size?: number}> = ({x, y, text, k, col = INK, size = 46}) => (k <= 0 ? null : (
  <text x={x} y={y} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={size} fill={col} stroke={col === INK ? 'none' : INK} strokeWidth={col === INK ? 0 : size * 0.16} paintOrder="stroke fill" strokeLinejoin="round" transform={`translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})`}>{text}</text>
));

export const Trail: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const plan = buildPlan(ep, timing);
  const T = (k: string) => at(plan, k);
  const LS = plan.lineStarts;
  const LE = plan.lineEnds;
  const li = lineAt(plan, s);
  const tTest = LE[5] + 0.05;
  const answered = s >= T('answer');

  // ── director
  const shots: Shot[] = [];
  const shot = (t: number, blend: number, c: Partial<Shot>) => shots.push({t, blend, x: 540, y: 960, z: 1, r: 0, ...c});
  const MID = {x: 540, y: 960};
  const SHOT_A = {x: DA[0] + 250, y: DA[1] + 40};
  const SHOT_B = {x: DB[0] + 260, y: DB[1] - 40};
  const SHOT_C = {x: 680, y: 1010};
  const tWhipB = T('decoyB') - 0.15;
  const tWhipC = T('answer') - 0.15;
  shot(-1, 0.01, {...MID, z: 1.02}); // the whole room from frame 0 (H1)
  shot(T('test') - 0.1, 0.5, {...MID, z: 1.04}); // the 6 s look: the whole room stays on screen
  shot(T('decoyA') - 0.15, 0.5, {...SHOT_A, z: 1.6});
  shot(tWhipB, 0.01, {...SHOT_B, z: 1.6}); // hard cut hidden by a whip pan
  shot(tWhipC, 0.01, {...SHOT_C, z: 1.3}); // hard cut hidden by a whip pan
  shot(T('ranC') - 0.2, 0.5, {x: DC[0] - 170, y: DC[1] - 20, z: 1.5});
  shot(LS[9], 0.5, {...MID, z: 1.0});
  shots.sort((a, b) => a.t - b.t);
  const cam = composeCam(camAt(shots, s), s, {
    breathe: 1,
    readWindows: [[tTest, tTest + TEST_SECS]],
    kicks: [T('test'), T('answer'), {t: T('ranC'), amp: 0.04, shake: 10}, {t: T('r1still'), shake: 4}, {t: T('r3run'), shake: 4}],
    whips: [
      {t: tWhipB, dir: [SHOT_B.x - SHOT_A.x, SHOT_B.y - SHOT_A.y]},
      {t: tWhipC, dir: [SHOT_C.x - SHOT_B.x, SHOT_C.y - SHOT_B.y]},
    ],
    kenBurns: [{t0: 0, t1: LE[1], dir: 1}, {t0: LS[9], t1: plan.end, dir: -1}],
  });
  const camStyle = camTransform(cam, 'rig-whip');
  const flashK = flash(s, T('answer')) + flash(s, T('ranC'));

  // ── reveal state
  const lockA = 0;
  const walkArrows = (i: number) => (s >= T('tailsA') && li >= 6 && li <= 7 ? pop(s, T('tailsA') + i * 0.18) : 0);
  const openC = clamp01((s - T('ranC')) / 0.35);
  const poolRing = s >= T('inA') && li <= 6;
  const bZone = s >= T('noB') && li <= 7 ? clamp01((s - T('noB')) / 0.3) : 0;
  const tailArrows = (i: number) => (s >= T('tailsC') && li >= 8 ? pop(s, T('tailsC') + i * 0.16) : 0);
  const spreadK = s >= T('spreadC') && li >= 8 ? clamp01((s - T('spreadC')) / 0.8) : 0;
  const hl = li >= 9 ? 0.5 + 0.5 * Math.sin((s - LS[9]) * 7) : 0;

  // hook marks: ring the case, an arrow points at it by 2 s (H4)
  const hookOn = s < LE[1];
  const caseRing = hookOn ? <circle cx={CASE[0]} cy={CASE[1]} r={115 + 6 * Math.sin(s * 8)} fill="none" stroke="#ffd23f" strokeWidth={10} strokeDasharray="22 14" opacity={clamp01((s - 0.1) / 0.2)} /> : null;
  const caseArrow = hookOn ? <Arrow x={CASE[0] + 190 + 10 * Math.sin(s * 9)} y={CASE[1] - 120} dir={145} k={pop(s, 0.15)} col="#ff4f5e" sc={1.5} /> : null;
  const doorRings = s >= T('pick') && hookOn
    ? (['A', 'B', 'C'] as const).map((L, i) => <circle key={L} cx={CHIP[L][0]} cy={CHIP[L][1]} r={62 + 4 * Math.sin(s * 9)} fill="none" stroke="#ffd23f" strokeWidth={8} opacity={clamp01((s - T('pick') - i * 0.12) / 0.2)} />)
    : null;

  // ── teach panels
  const panelOn = li >= 2 && li <= 4;
  const panelK = panelOn ? clamp01((s - LS[li]) / 0.22) : 0;
  const dim = (li >= 2 && li <= 4 ? 1 : li === 5 ? 1 - clamp01((s - LS[5]) / 0.3) : 0) * 0.32;
  let panel: React.ReactNode = null;
  if (panelK > 0) {
    if (li === 2) {
      const t0 = T('r1') - 0.25;
      const u = clamp01((s - t0) / 0.3);
      panel = (
        <g>
          {u < 1 ? <ellipse cx={540} cy={lerp(760, 980, u * u)} rx={22} ry={30} fill={BLOOD} /> : null}
          {u < 1 ? <path d="M 540 760 L 540 950" stroke={INK} strokeWidth={6} strokeDasharray="14 12" opacity={0.5} /> : null}
          <Stain st={{x: 540, y: 980, r: 62, e: 1, dir: 20, id: 7}} k={u >= 1 ? pop(s, t0 + 0.3) : 0} />
          <Label x={540} y={1190} text="STILL = ROUND" k={pop(s, T('r1still'))} />
        </g>
      );
    } else if (li === 3) {
      const t0 = T('r2') - 0.25;
      const u = clamp01((s - t0) / 0.35);
      panel = (
        <g>
          {u < 1 ? <ellipse cx={lerp(330, 470, u)} cy={lerp(760, 960, u * u)} rx={20} ry={26} fill={BLOOD} /> : null}
          <Stain st={{x: 470, y: 960, r: 44, e: 2.2, dir: 0, id: 8}} k={u >= 1 ? pop(s, t0 + 0.35) : 0} />
          <Arrow x={790} y={960} dir={0} k={pop(s, T('r2move'))} sc={1.6} />
          <Label x={540} y={1190} text="TAIL = THIS WAY →" k={pop(s, T('r2move') + 0.1)} />
        </g>
      );
    } else if (li === 4) {
      const walk = [0, 1, 2, 3, 4, 5, 6];
      const run = [0, 1, 2, 3];
      panel = (
        <g>
          <text x={175} y={845} fontFamily={heavy} fontWeight={900} fontSize={38} fill={INK}>WALK</text>
          {walk.map((i) => <Stain key={`w${i}`} st={{x: 330 + i * 92, y: 832, r: 15, e: 1.5, dir: 0, id: 20 + i}} k={s >= LS[4] + 0.1 + i * 0.12 ? pop(s, LS[4] + 0.1 + i * 0.12, 0.2) : 0} />)}
          <text x={175} y={1085} fontFamily={heavy} fontWeight={900} fontSize={38} fill="#d6293a">RUN</text>
          {run.map((i) => <Stain key={`r${i}`} st={{x: 330 + i * 195, y: 1072, r: 15, e: 2.3, dir: 0, id: 40 + i}} k={s >= T('r3') + i * 0.12 ? pop(s, T('r3') + i * 0.12, 0.2) : 0} />)}
          <Label x={540} y={1210} text="FAR APART = RUNNING" k={pop(s, T('r3run'))} col="#d6293a" size={44} />
        </g>
      );
    }
    panel = (
      <g opacity={panelK} transform={`translate(540 980) scale(${0.92 + 0.08 * panelK}) translate(-540 -980)`}>
        <rect x={130} y={700} width={820} height={560} rx={26} fill="#fff8e8" stroke={INK} strokeWidth={7} />
        {panel}
      </g>
    );
  }

  // ── card
  const left = Math.max(0, TEST_SECS - Math.max(0, s - tTest));
  const secs = Math.ceil(left - 1e-6);
  const counting = s >= tTest && s < tTest + TEST_SECS;
  const urgent = counting && secs <= 2;
  const ringK = s < tTest ? 1 : left / TEST_SECS;
  const OPTS: Array<[string, string]> = [['A', 'DOOR A'], ['B', 'DOOR B'], ['C', 'DOOR C']];
  const header = li <= 1 ? 'BLOOD TRAIL' : li <= 4 ? `RULE ${li - 1} OF 3` : li <= 8 ? (answered ? 'THE ANSWER' : 'YOUR TURN') : 'BONUS';
  const bigText = (t: string, col = INK, sz = 52) => <div style={{position: 'absolute', left: 26, top: 60, width: 790, fontFamily: heavy, fontWeight: 900, fontSize: sz, lineHeight: 1.05, color: col, whiteSpace: 'nowrap'}}>{t}</div>;
  const subText = (t: string) => <div style={{position: 'absolute', left: 28, top: 126, width: 790, fontFamily: MONO, fontWeight: 900, fontSize: 27, color: '#5a6070', whiteSpace: 'nowrap'}}>{t}</div>;
  const timer = (
    <svg width={150} height={150} style={{position: 'absolute', left: 676, top: 36}}>
      <circle cx={75} cy={75} r={56} fill={urgent ? '#ffe0e0' : '#fff'} stroke="#d8d2c4" strokeWidth={12} />
      <circle cx={75} cy={75} r={56} fill="none" stroke={urgent ? '#ff4f5e' : '#2a8a5a'} strokeWidth={12} strokeLinecap="round"
        strokeDasharray={`${2 * Math.PI * 56 * ringK} 999`} transform="rotate(-90 75 75)" />
      <text x={75} y={93} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={54} fill={urgent ? '#d6293a' : INK}>{answered ? '✓' : s < tTest ? TEST_SECS : secs}</text>
    </svg>
  );
  let body: React.ReactNode = null;
  if (li <= 1) body = <>{bigText('WHICH DOOR', INK, 56)}{subText('DID THE THIEF ESCAPE THROUGH?')}{timer}</>;
  else if (li === 2) body = <>{bigText('ROUND DROPS')}{subText(s >= T('r1still') ? 'HE WAS STANDING STILL' : 'FELL STRAIGHT DOWN')}</>;
  else if (li === 3) body = <>{bigText('THE TAIL POINTS')}{subText(s >= T('r2move') ? 'THE WAY HE WAS MOVING' : 'LOOK AT THE THIN END')}</>;
  else if (li === 4) body = <>{bigText('FAR APART', '#d6293a')}{subText(s >= T('r3run') ? 'HE WAS RUNNING' : 'CLOSE = WALKING')}</>;
  else if (li <= 8) {
    body = (
      <>
        {OPTS.map(([L, txt], k) => {
          const right = k === 2;
          const wrongDone = (k === 0 && s >= T('inA')) || (k === 1 && s >= T('noB'));
          const col = answered && right ? '#7be07b' : wrongDone ? '#e2ddd2' : '#fff';
          return (
            <div key={L} style={{position: 'absolute', left: 20 + k * 214, top: 62, width: 200, height: 98, borderRadius: 12, background: col, border: `5px solid ${INK}`, boxSizing: 'border-box',
              transform: `scale(${answered && right ? pop(s, T('answer')) : s >= T('ask') ? pop(s, T('ask') + k * 0.08) : s >= T('test') ? 1 : 0.0001})`, opacity: wrongDone ? 0.5 : 1}}>
              <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 40, textAlign: 'center', lineHeight: '46px', color: INK}}>{answered && right ? '✓ ' : ''}{L}</div>
              <div style={{fontFamily: MONO, fontWeight: 900, fontSize: 24, textAlign: 'center', color: INK, textDecoration: wrongDone ? 'line-through' : 'none'}}>{txt}</div>
            </div>
          );
        })}
        {timer}
      </>
    );
  } else body = <>{bigText('DRIP TRAIL')}{subText('ROUND = STOOD · TAIL = WAY · GAP = SPEED')}</>;
  const card = (
    <div style={{position: 'absolute', left: 120, top: 236, width: 840, height: 176, background: '#f4f1ea', borderRadius: 14, boxShadow: '0 10px 0 rgba(0,0,0,.25)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 840, height: 46, background: '#4a1018', display: 'flex', alignItems: 'center', padding: '0 18px', boxSizing: 'border-box', gap: 12}}>
        <div style={{width: 16, height: 16, borderRadius: 8, background: '#ff4f5e'}} />
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 26, letterSpacing: 4, color: '#f4f1ea'}}>{header}</span>
        {li >= 2 && li <= 4 ? Array.from({length: 3}).map((_, k) => (
          <div key={k} style={{marginLeft: k === 0 ? 'auto' : 0, width: 26, height: 26, borderRadius: 13, border: '4px solid #f4f1ea', boxSizing: 'border-box', background: k < li - 1 ? '#ff4f5e' : 'transparent'}} />
        )) : null}
      </div>
      {body}
    </div>
  );

  // ── captions (never inside the 6 s look: there is no line there)
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const capIdx = caps.findIndex((c) => s >= c.start && s < c.end);
  const cap = capIdx >= 0 ? caps[capIdx] : null;
  let capSize = 0;
  let capWrap = false;
  if (cap) {
    const one = 820 / (cap.text.length * 0.78);
    const longest = Math.max(...cap.text.split(' ').map((x) => x.length));
    capWrap = one < 100 && cap.n > 1;
    capSize = Math.min(cap.hot ? 104 : 92, capWrap ? 820 / (longest * 0.78) : one);
  }
  const capPop = cap ? 0.55 + 0.45 * spring({frame: frame - Math.round(cap.start * fps), fps, config: {damping: 9, stiffness: 240}}) : 1;

  const slam = s >= T('answer') && s < T('answer') + 0.9 ? <Slam k={(s - T('answer')) / 0.9} text="C!" color="#7be07b" size={200} top={1290} />
    : s >= T('ranC') && s < T('ranC') + 0.75 ? <Slam k={(s - T('ranC')) / 0.75} text="HE RAN" color="#ffd23f" size={150} top={1310} /> : null;
  const late = s >= tTest + TEST_SECS && s < T('decoyA');
  const ticks = Array.from({length: TEST_SECS}).map((_, k) => tTest + k);
  const chipState = (L: string): 'q' | 'no' | 'yes' => (L === 'A' && s >= T('inA') ? 'no' : L === 'B' && s >= T('noB') ? 'no' : L === 'C' && answered ? 'yes' : 'q');
  // countdown: each door chip pulses in turn so the 6 s look has an event every 1.5 s (S2)
  const tick3 = (L: string) => tTest + 1.5 * (1 + ['A', 'B', 'C'].indexOf(L));
  const chipK = (L: string) => (L === 'C' && answered ? pop(s, T('answer')) : counting && s >= tick3(L) ? pop(s, tick3(L), 0.45) : 1);

  return (
    <AbsoluteFill style={{background: '#d8cfc0', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: -160, background: 'radial-gradient(circle at 50% 45%, #f3ead8 0%, #cbbfa9 75%)', ...parallax(cam, 0.3)}} />
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <filter id="rig-whip" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation={whipBlurStd(cam)} />
        </filter>
      </svg>
      <div style={camStyle}>
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          <Floor />
          {/* empty zone around B */}
          {bZone > 0 ? <circle cx={DB[0]} cy={DB[1]} r={170 * bZone} fill="#7be07b" opacity={0.18} stroke="#2a8a5a" strokeWidth={6} strokeDasharray="18 12" /> : null}
          <GlassCase s={s} />
          {/* the blood: present from frame 0, static (drawing it in would give the order away) */}
          {hl > 0 ? <path d={`M ${RP0[0]} ${RP0[1]} Q ${RP1[0]} ${RP1[1]} ${RP2[0]} ${RP2[1]}`} fill="none" stroke="#ffd23f" strokeWidth={12} strokeDasharray="4 26" strokeLinecap="round" opacity={0.4 + 0.4 * hl} /> : null}
          {WALK.map((st) => <Stain key={st.id} st={st} />)}
          {POOL.map((st) => <Stain key={st.id} st={st} />)}
          {CASEPOOL.map((st) => <Stain key={st.id} st={st} />)}
          {RUN.map((st) => <Stain key={st.id} st={st} />)}
          {/* A: round pool + padlock */}
          {poolRing ? <circle cx={DA[0] + 72} cy={DA[1] + 10} r={100 + 5 * Math.sin(s * 9)} fill="none" stroke="#ffd23f" strokeWidth={9} strokeDasharray="20 12" opacity={clamp01((s - T('inA')) / 0.2)} /> : null}
          {poolRing ? <Label x={DA[0] + 80} y={DA[1] + 150} text="IN →" k={pop(s, T('inA') + 0.1)} col="#ffd23f" size={60} /> : null}
          {WALK.map((st, i) => <Arrow key={`wa${i}`} x={st.x + Math.sin(st.dir / DEG) * 52} y={st.y - Math.cos(st.dir / DEG) * 52} dir={st.dir} k={walkArrows(i)} sc={0.8} />)}
          <Walls openC={openC} lockA={lockA} />
          {/* C: an arrow on every tail, then the growing gaps */}
          {RUN.map((st, i) => <Arrow key={`ta${i}`} x={st.x + Math.cos(st.dir / DEG) * 10 + Math.sin(st.dir / DEG) * 58} y={st.y + Math.sin(st.dir / DEG) * 10 - Math.cos(st.dir / DEG) * 58} dir={st.dir} k={tailArrows(i)} sc={0.85} />)}
          {spreadK > 0 ? RUN.slice(1).map((st, i) => {
            const a = RUN[i];
            const k = clamp01(spreadK * 6 - i);
            return k > 0 ? <line key={`g${i}`} x1={a.x} y1={a.y + 42} x2={lerp(a.x, st.x, k)} y2={lerp(a.y, st.y, k) + 42} stroke="#ffd23f" strokeWidth={8 + i * 2} strokeLinecap="round" /> : null;
          }) : null}
          {/* hook marks */}
          {caseRing}
          {caseArrow}
          {doorRings}
          {/* door chips + verdict marks */}
          {(['A', 'B', 'C'] as const).map((L) => <Chip key={L} L={L} x={CHIP[L][0]} y={CHIP[L][1]} k={chipK(L)} state={chipState(L)} />)}
          <Cross x={CHIP.A[0]} y={CHIP.A[1]} k={pop(s, T('inA') + 0.15)} r={46} />
          <Cross x={CHIP.B[0]} y={CHIP.B[1]} k={pop(s, T('noB') + 0.15)} r={46} />
          <Tick x={CHIP.C[0]} y={CHIP.C[1] - 70} k={s >= T('ranC') + 0.4 ? pop(s, T('ranC') + 0.4) : 0} />
          {li >= 9 ? <Label x={540} y={RY0 + 110} text="DRIP TRAIL" k={pop(s, T('kickDrip'))} col="#ffd23f" size={76} /> : null}
          {/* teach overlay */}
          {dim > 0 ? <rect x={-400} y={-400} width={W + 800} height={H + 800} fill={INK} opacity={dim} /> : null}
          {panel}
        </svg>
      </div>
      {flashK > 0 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flashK}} /> : null}
      {late ? <div style={{position: 'absolute', left: 0, top: 1300, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 120, color: '#fff', WebkitTextStroke: '11px #111', paintOrder: 'stroke fill', transform: `rotate(-3deg) scale(${pop(s, tTest + TEST_SECS)})`}}>TIME!</div> : null}
      {s >= T('test') && s < T('answer') ? <div style={{position: 'absolute', left: 120, top: 420, width: 840 * ringK, height: 10, borderRadius: 5, background: urgent ? '#ff4f5e' : '#ffd23f'}} /> : null}
      {card}
      {cap ? (
        <div style={{position: 'absolute', top: 470, left: 120, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900,
          fontSize: capSize, lineHeight: 1.0, color: cap.hot ? '#ff4f5e' : '#ffffff', WebkitTextStroke: `${Math.round(capSize * 0.11)}px #111`,
          paintOrder: 'stroke fill', textShadow: '0 8px 0 rgba(0,0,0,.35)', whiteSpace: capWrap ? 'normal' : 'nowrap',
          transform: `scale(${capPop}) rotate(${capIdx % 2 ? 2 : -2}deg)`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {slam}

      {/* audio */}
      <Audio src={staticFile(`music/${ep.id}.wav`)} volume={0.62} />
      {timing.lines.map((ln, i) => (
        <Sequence key={i} from={Math.round(plan.lineStarts[i] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>
      ))}
      {ticks.map((t, k) => (
        <Sequence key={`t${k}`} from={Math.round(t * FPS)} durationInFrames={20}><Audio src={staticFile('sfx/tick.wav')} volume={k >= TEST_SECS - 2 ? 0.8 : 0.4} /></Sequence>
      ))}
      {([
        [0.2, 'sfx/crack.wav', 0.6], [T('r1') + 0.05, 'sfx/pop.wav', 0.6], [T('r2') + 0.1, 'sfx/pop.wav', 0.6],
        [T('r3'), 'sfx/whoosh.wav', 0.4], [T('test'), 'sfx/slam.wav', 0.8], [tTest + TEST_SECS, 'sfx/fail.wav', 0.45],
        [T('tailsA'), 'sfx/pop.wav', 0.5], [T('inA'), 'sfx/knock.wav', 0.6], [T('noB') + 0.15, 'sfx/knock.wav', 0.6],
        [T('answer'), 'sfx/ding.wav', 0.8], [T('answer'), 'sfx/shine.wav', 0.5], [T('tailsC'), 'sfx/pop.wav', 0.5],
        [T('ranC'), 'sfx/creak.wav', 0.6], [T('ranC') + 0.1, 'sfx/whoosh.wav', 0.6], [T('kickDrip'), 'sfx/knock.wav', 0.5],
      ] as Array<[number, string, number]>).map(([t, f, v], i) => (
        <Sequence key={`f${i}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={90}><Audio src={staticFile(f)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
