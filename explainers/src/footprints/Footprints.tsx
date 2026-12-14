import React from 'react';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Slam} from '../fight/Fight';
import {camAt, Shot} from '../fight/camera';
import {camTransform, composeCam, flash, parallax, whipBlurStd} from '../lib/rig';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, at, buildPlan, lineAt} from '../story/timeline';

// FOOTPRINTS IN THE SNOW (forensics teach-then-test, cloned from src/trail).
// Three footprint rules (steps far apart = running; deep prints = carrying a
// load; the toes point the way the walker went), then one top-down snowfield
// in front of a gold shop. A: far apart but shallow and the toes point AT the
// shop (someone ran IN: the decoy, primed by rule 1). B: deep but close
// together (walked). C: far apart, deep, toes away = ran off with the gold.
// Sources: W. J. Bodziak, Footwear Impression Evidence (2nd ed., CRC 2000):
// stride length grows with speed, load increases impression depth; Robbins,
// Footprints: Collection, Analysis and Interpretation (1985): walking line and
// direction of travel from the toe/heel orientation.
const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
const MONO = '"Courier New", Courier, monospace';
const W = 1080;
const H = 1920;
const TEST_SECS = 6;
const INK = '#1b1b22';
const DEEP = '#4a5f80';
const DEEP_D = '#25324a';
const SHALLOW = '#cfdbe8';
const SHALLOW_S = '#647b98';
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const pop = (s: number, t0: number, d = 0.35) => (s < t0 ? 0 : 1 + 0.25 * Math.sin(clamp01((s - t0) / d) * Math.PI) * (1 - clamp01((s - t0) / d)));
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const DEG = 180 / Math.PI;

/* ── scene geometry: everything that matters sits in the V1 safe box (x 120-960, y 240-1260) */
const SX0 = 150;
const SX1 = 930;
const SHOP_Y0 = 520;
const SHOP_Y1 = 700;
const DOOR_X = 540;
const WIN: [number, number, number, number] = [220, 560, 190, 120]; // x, y, w, h of the smashed window

/* ── a footprint: heel at -x, toe at +x, rotated to `dir` degrees */
type Pr = {x: number; y: number; dir: number; deep: boolean; side: number; id: number};
const Print: React.FC<{p: Pr; k?: number; sc?: number}> = ({p, k = 1, sc = 1}) => {
  if (k <= 0) return null;
  const fill = p.deep ? DEEP : SHALLOW;
  const stroke = p.deep ? DEEP_D : SHALLOW_S;
  const shape = (
    <>
      <path d="M -18 -14 Q 10 -30 40 -22 Q 62 -10 60 2 Q 58 18 38 26 Q 8 32 -18 14 Q -26 0 -18 -14 Z" />
      <ellipse cx={-44} cy={p.side * 2} rx={14} ry={14} />
    </>
  );
  return (
    <g transform={`translate(${p.x} ${p.y}) rotate(${p.dir}) scale(${k * sc})`}>
      {/* snow pushed up round a deep print */}
      {p.deep ? <g fill="#ffffff" stroke="#ffffff" strokeWidth={14} strokeLinejoin="round">{shape}</g> : null}
      <g fill={fill} stroke={stroke} strokeWidth={p.deep ? 5 : 4} strokeLinejoin="round">{shape}</g>
      {p.deep ? (
        <g fill={DEEP_D} opacity={0.55}>
          <ellipse cx={24} cy={5} rx={24} ry={14} />
          <ellipse cx={-44} cy={4 + p.side * 2} rx={8} ry={8} />
        </g>
      ) : null}
      {/* tread bars on the toe: they read as "front" */}
      {[0, 1, 2].map((j) => (
        <rect key={j} x={30 + j * 9 - 4} y={-16} width={5} height={32} rx={2} fill={p.deep ? '#a9b9cf' : SHALLOW_S} opacity={p.deep ? 0.6 : 0.5} />
      ))}
    </g>
  );
};

// a trail of n prints from p0 to p1; `toward0` = the walker was heading to p0 (toes point back to p0)
const trail = (p0: [number, number], p1: [number, number], n: number, deep: boolean, toward0: boolean, id: number, lat = 26): Pr[] => {
  const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  return Array.from({length: n}).map((_, i) => {
    const u = (i + 0.5) / n;
    const side = i % 2 ? 1 : -1;
    const x = lerp(p0[0], p1[0], u) + nx * side * lat;
    const y = lerp(p0[1], p1[1], u) + ny * side * lat;
    return {x, y, dir: ang * DEG + (toward0 ? 180 : 0) + (rnd(id + i) - 0.5) * 8, deep, side, id: id + i};
  });
};
const A0: [number, number] = [460, 770];
const A1: [number, number] = [195, 1240];
const B0: [number, number] = [540, 770];
const B1: [number, number] = [540, 1225];
const C0: [number, number] = [620, 770];
const C1: [number, number] = [845, 1225];
const PS = 1.2; // print scale in the scene
const TA = trail(A0, A1, 4, true, true, 100, 30); // far apart, DEEP, toes to the shop (ran IN): only rule 3 kills it
const TB = trail(B0, B1, 6, false, false, 200, 40); // close together, shallow, away (walked)
const TC = trail(C0, C1, 4, true, false, 300, 30); // far apart, deep, away (ran off with the gold)
const CHIP: Record<string, [number, number]> = {A: [A1[0] - 30, A1[1] + 20], B: [B1[0] + 95, B1[1] + 10], C: [C1[0] - 10, C1[1] + 25]};

/* ── art */
const Snow: React.FC = () => (
  <g>
    <rect x={SX0 - 400} y={SHOP_Y1} width={SX1 - SX0 + 800} height={H} fill="#f2f6fb" />
    {Array.from({length: 26}).map((_, i) => (
      <ellipse key={i} cx={SX0 - 100 + rnd(i) * 980} cy={SHOP_Y1 + 60 + rnd(i + 50) * 1000} rx={40 + rnd(i + 9) * 70} ry={8 + rnd(i + 3) * 8} fill="#dfe8f2" />
    ))}
  </g>
);
const Shop: React.FC<{s: number}> = ({s}) => {
  const glint = 0.5 + 0.5 * Math.sin(s * 5);
  const [wx, wy, ww, wh] = WIN;
  return (
    <g>
      <rect x={SX0 - 400} y={SHOP_Y0 - 400} width={SX1 - SX0 + 800} height={400} fill="#c9d8e6" />
      <rect x={SX0} y={SHOP_Y0} width={SX1 - SX0} height={SHOP_Y1 - SHOP_Y0} fill="#9c3b2e" stroke={INK} strokeWidth={6} />
      {/* bricks */}
      {Array.from({length: 4}).map((_, r) => (
        <line key={r} x1={SX0} x2={SX1} y1={SHOP_Y0 + 40 * (r + 1)} y2={SHOP_Y0 + 40 * (r + 1)} stroke="#7d2d22" strokeWidth={3} />
      ))}
      {/* snow on the roof edge */}
      <path d={`M ${SX0 - 10} ${SHOP_Y0 + 4} Q ${(SX0 + SX1) / 2} ${SHOP_Y0 - 30} ${SX1 + 10} ${SHOP_Y0 + 4} L ${SX1 + 10} ${SHOP_Y0 + 18} L ${SX0 - 10} ${SHOP_Y0 + 18} Z`} fill="#ffffff" stroke={INK} strokeWidth={4} />
      {/* sign */}
      <rect x={DOOR_X - 110} y={SHOP_Y0 + 26} width={220} height={60} rx={10} fill="#ffd23f" stroke={INK} strokeWidth={5} />
      <text x={DOOR_X} y={SHOP_Y0 + 72} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={44} fill={INK}>GOLD</text>
      {/* door, swung open */}
      <rect x={DOOR_X - 45} y={SHOP_Y0 + 96} width={90} height={SHOP_Y1 - SHOP_Y0 - 96} fill="#2a2030" stroke={INK} strokeWidth={5} />
      <path d={`M ${DOOR_X + 45} ${SHOP_Y0 + 96} L ${DOOR_X + 80} ${SHOP_Y0 + 110} L ${DOOR_X + 80} ${SHOP_Y1 + 10} L ${DOOR_X + 45} ${SHOP_Y1}`} fill="#8a5a2b" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      {/* smashed window */}
      <rect x={wx} y={wy} width={ww} height={wh} fill="#bfe6fb" stroke={INK} strokeWidth={6} />
      <path d={`M ${wx + 80} ${wy + 55} L ${wx + 20} ${wy + 10} M ${wx + 80} ${wy + 55} L ${wx + 160} ${wy + 18} M ${wx + 80} ${wy + 55} L ${wx + 30} ${wy + 110} M ${wx + 80} ${wy + 55} L ${wx + 175} ${wy + 95} M ${wx + 80} ${wy + 55} L ${wx + 110} ${wy + 118}`}
        stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
      <path d={`M ${wx + 55} ${wy + 40} L ${wx + 105} ${wy + 38} L ${wx + 110} ${wy + 78} L ${wx + 60} ${wy + 82} Z`} fill="#1b1b22" opacity={0.85} />
      {/* right window, intact */}
      <rect x={SX1 - 260} y={wy} width={190} height={wh} fill="#bfe6fb" stroke={INK} strokeWidth={6} />
      <line x1={SX1 - 165} x2={SX1 - 165} y1={wy} y2={wy + wh} stroke={INK} strokeWidth={5} />
      {/* glass shards in the snow */}
      {[[-30, 30, 20], [40, 50, -30], [110, 40, 50], [160, 70, 10], [10, 75, 70]].map(([dx, dy, a], i) => (
        <path key={i} d="M 0 -16 L 12 8 L -10 12 Z" transform={`translate(${wx + 40 + dx} ${SHOP_Y1 + dy}) rotate(${a})`} fill="#d9f2ff" stroke="#7fb6d6" strokeWidth={3} opacity={0.75 + 0.25 * glint} />
      ))}
    </g>
  );
};
const Flakes: React.FC<{s: number}> = ({s}) => (
  <g>
    {Array.from({length: 22}).map((_, i) => {
      const x0 = rnd(i + 70) * W;
      const sp = 60 + rnd(i + 90) * 60;
      const y = ((rnd(i + 30) * H + s * sp) % (H + 40)) - 20;
      return <circle key={i} cx={x0 + 18 * Math.sin(s * 1.3 + i)} cy={y} r={4 + rnd(i + 11) * 4} fill="#ffffff" opacity={0.85} />;
    })}
  </g>
);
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
const GoldBag: React.FC<{x: number; y: number; k: number}> = ({x, y, k}) => (k <= 0 ? null : (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M -46 -10 Q -52 50 0 54 Q 52 50 46 -10 Q 30 -30 14 -36 L 22 -52 L -22 -52 L -14 -36 Q -30 -30 -46 -10 Z" fill="#c8963e" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    <rect x={-20} y={-42} width={40} height={10} rx={4} fill="#7a5520" stroke={INK} strokeWidth={4} />
    <text y={30} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={38} fill="#ffd23f" stroke={INK} strokeWidth={5} paintOrder="stroke fill">$</text>
  </g>
));

export const Footprints: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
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
  const SHOT_A = {x: 360, y: 990};
  const SHOT_B = {x: 560, y: 1000};
  const SHOT_C = {x: 720, y: 1000};
  const tWhipB = T('decoyB') - 0.15;
  const tWhipC = T('answer') - 0.15;
  shot(-1, 0.01, {x: 540, y: 975, z: 1.1}); // the whole scene from frame 0 (H1)
  shot(T('test') - 0.1, 0.5, {x: 540, y: 975, z: 1.1}); // the 6 s look: everything stays on screen
  shot(T('decoyA') - 0.15, 0.5, {...SHOT_A, z: 1.55});
  shot(tWhipB, 0.01, {...SHOT_B, z: 1.55});
  shot(tWhipC, 0.01, {...SHOT_C, z: 1.45});
  shot(LS[9], 0.5, {x: 680, y: 1000, z: 1.2});
  shots.sort((a, b) => a.t - b.t);
  const cam = composeCam(camAt(shots, s), s, {
    breathe: 1,
    readWindows: [[tTest, tTest + TEST_SECS]],
    kicks: [T('test'), T('answer'), {t: T('ranC'), amp: 0.04, shake: 10}, {t: T('r1run'), shake: 4}, {t: T('r2heavy'), shake: 4}],
    whips: [
      {t: tWhipB, dir: [SHOT_B.x - SHOT_A.x, SHOT_B.y - SHOT_A.y]},
      {t: tWhipC, dir: [SHOT_C.x - SHOT_B.x, SHOT_C.y - SHOT_B.y]},
    ],
    kenBurns: [{t0: 0, t1: LE[1], dir: 1}, {t0: LS[9], t1: plan.end, dir: -1}],
  });
  const camStyle = camTransform(cam, 'rig-whip');
  const flashK = flash(s, T('answer')) + flash(s, T('ranC'));

  // ── reveal state
  const inAnswer = li >= 6 && li <= 8;
  const toeArrowsA = (i: number) => (s >= T('toesA') && li === 6 ? pop(s, T('toesA') + i * 0.18) : 0);
  const ringA = s >= T('inA') && li === 6;
  const closeK = s >= T('closeB') && li === 7 ? clamp01((s - T('closeB')) / 0.8) : 0;
  const gapK = s >= T('farC') && li >= 8 ? clamp01((s - T('farC')) / 0.7) : 0;
  const deepRing = (i: number) => (s >= T('deepC') && li === 8 ? pop(s, T('deepC') + i * 0.12) : 0);
  const awayArrows = (i: number) => (s >= T('awayC') && li === 8 ? pop(s, T('awayC') + i * 0.14) : 0);
  const strideK = li >= 9 ? pop(s, T('kickStride') - 0.3) : 0;

  // hook marks: ring the smashed window, an arrow points at it by 2 s (H4)
  const hookOn = s < LE[1];
  const [wx, wy, ww, wh] = WIN;
  const winRing = hookOn ? <ellipse cx={wx + ww / 2} cy={wy + wh / 2} rx={ww * 0.72 + 6 * Math.sin(s * 8)} ry={wh * 0.85 + 6 * Math.sin(s * 8)} fill="none" stroke="#ffd23f" strokeWidth={10} strokeDasharray="22 14" opacity={clamp01((s - 0.1) / 0.2)} /> : null;
  const winArrow = hookOn ? <Arrow x={wx + ww + 80 + 10 * Math.sin(s * 9)} y={wy + wh + 120} dir={-135} k={pop(s, 0.15)} col="#ff4f5e" sc={1.5} /> : null;
  const printsRing = s >= T('hookPrints') && hookOn ? <ellipse cx={530} cy={1010} rx={390 + 6 * Math.sin(s * 7)} ry={270} fill="none" stroke="#ff4f5e" strokeWidth={8} strokeDasharray="18 14" opacity={clamp01((s - T('hookPrints')) / 0.25)} /> : null;
  const trailRings = s >= T('pick') && hookOn
    ? (['A', 'B', 'C'] as const).map((L, i) => <circle key={L} cx={CHIP[L][0]} cy={CHIP[L][1]} r={62 + 4 * Math.sin(s * 9)} fill="none" stroke="#ffd23f" strokeWidth={8} opacity={clamp01((s - T('pick') - i * 0.12) / 0.2)} />)
    : null;

  // ── teach panels
  const panelOn = li >= 2 && li <= 4;
  const panelK = panelOn ? clamp01((s - LS[li]) / 0.22) : 0;
  const dim = (li >= 2 && li <= 4 ? 1 : li === 5 ? 1 - clamp01((s - LS[5]) / 0.3) : 0) * 0.32;
  let panel: React.ReactNode = null;
  if (panelK > 0) {
    if (li === 2) {
      const walk = [0, 1, 2, 3, 4, 5];
      const run = [0, 1, 2];
      panel = (
        <g>
          <text x={160} y={850} fontFamily={heavy} fontWeight={900} fontSize={38} fill={INK}>WALK</text>
          {walk.map((i) => <Print key={`w${i}`} p={{x: 350 + i * 92, y: 840 + (i % 2 ? 26 : -26), dir: 0, deep: false, side: i % 2 ? 1 : -1, id: 20 + i}} sc={0.85} k={s >= LS[2] + 0.1 + i * 0.1 ? pop(s, LS[2] + 0.1 + i * 0.1, 0.2) : 0} />)}
          <text x={160} y={1085} fontFamily={heavy} fontWeight={900} fontSize={38} fill="#d6293a">RUN</text>
          {run.map((i) => <Print key={`r${i}`} p={{x: 350 + i * 230, y: 1070 + (i % 2 ? 26 : -26), dir: 0, deep: false, side: i % 2 ? 1 : -1, id: 40 + i}} sc={0.85} k={s >= T('r1') + i * 0.12 ? pop(s, T('r1') + i * 0.12, 0.2) : 0} />)}
          <Label x={540} y={1210} text="FAR APART = RUNNING" k={pop(s, T('r1run'))} col="#d6293a" size={44} />
        </g>
      );
    } else if (li === 3) {
      const t0 = T('r2') - 0.2;
      const drop = clamp01((s - (T('r2heavy') - 0.35)) / 0.3);
      panel = (
        <g>
          <Print p={{x: 340, y: 1010, dir: -90, deep: false, side: 1, id: 50}} sc={1.5} k={pop(s, LS[3] + 0.1)} />
          <text x={340} y={800} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={40} fill={INK} opacity={clamp01((s - LS[3] - 0.2) / 0.2)}>LIGHT</text>
          <Print p={{x: 740, y: 1010, dir: -90, deep: true, side: 1, id: 51}} sc={1.5} k={pop(s, t0)} />
          <GoldBag x={740} y={lerp(760, 905, drop * drop)} k={s >= T('r2') ? pop(s, T('r2')) : 0} />
          <Label x={540} y={1210} text="DEEP = HEAVY" k={pop(s, T('r2heavy'))} col="#ffd23f" size={52} />
        </g>
      );
    } else if (li === 4) {
      panel = (
        <g>
          <Print p={{x: 440, y: 960, dir: 0, deep: true, side: 1, id: 60}} sc={2.0} k={pop(s, LS[4] + 0.1)} />
          <Label x={440} y={845} text="TOES" k={pop(s, T('r3'))} size={42} />
          <Arrow x={760} y={960} dir={0} k={pop(s, T('r3went'))} sc={1.7} />
          <Label x={540} y={1210} text="TOES = THIS WAY →" k={pop(s, T('r3went') + 0.1)} />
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
  const OPTS: Array<[string, string]> = [['A', 'TRAIL A'], ['B', 'TRAIL B'], ['C', 'TRAIL C']];
  const header = li <= 1 ? 'FOOTPRINTS' : li <= 4 ? `RULE ${li - 1} OF 3` : li <= 8 ? (answered ? 'THE ANSWER' : 'YOUR TURN') : 'BONUS';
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
  if (li <= 1) body = <>{bigText('WHICH TRAIL', INK, 56)}{subText("IS THE THIEF'S?")}{timer}</>;
  else if (li === 2) body = <>{bigText('FAR APART', '#d6293a')}{subText(s >= T('r1run') ? 'HE WAS RUNNING' : 'CLOSE = WALKING')}</>;
  else if (li === 3) body = <>{bigText('DEEP PRINTS')}{subText(s >= T('r2heavy') ? 'HE CARRIED SOMETHING HEAVY' : 'LOOK HOW DARK THEY ARE')}</>;
  else if (li === 4) body = <>{bigText('TOES POINT')}{subText(s >= T('r3went') ? 'THE WAY HE WENT' : 'THE WIDE END IS THE FRONT')}</>;
  else if (li <= 8) {
    body = (
      <>
        {OPTS.map(([L, txt], k) => {
          const right = k === 2;
          const wrongDone = (k === 0 && s >= T('inA')) || (k === 1 && s >= T('walkB'));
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
  } else body = <>{bigText('STRIDE')}{subText('GAP = SPEED · DEPTH = WEIGHT · TOE = WAY')}</>;
  const card = (
    <div style={{position: 'absolute', left: 120, top: 236, width: 840, height: 176, background: '#f4f1ea', borderRadius: 14, boxShadow: '0 10px 0 rgba(0,0,0,.25)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 840, height: 46, background: '#1d3557', display: 'flex', alignItems: 'center', padding: '0 18px', boxSizing: 'border-box', gap: 12}}>
        <div style={{width: 16, height: 16, borderRadius: 8, background: '#8fd3ff'}} />
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 26, letterSpacing: 4, color: '#f4f1ea'}}>{header}</span>
        {li >= 2 && li <= 4 ? Array.from({length: 3}).map((_, k) => (
          <div key={k} style={{marginLeft: k === 0 ? 'auto' : 0, width: 26, height: 26, borderRadius: 13, border: '4px solid #f4f1ea', boxSizing: 'border-box', background: k < li - 1 ? '#8fd3ff' : 'transparent'}} />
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

  const slam = s >= T('answer') && s < T('answer') + 0.9 ? <Slam k={(s - T('answer')) / 0.9} text="C!" color="#7be07b" size={180} top={1120} />
    : s >= T('ranC') && s < T('ranC') + 0.75 ? <Slam k={(s - T('ranC')) / 0.75} text="HE RAN" color="#ffd23f" size={140} top={1140} /> : null;
  const late = s >= tTest + TEST_SECS && s < T('decoyA');
  const ticks = Array.from({length: TEST_SECS}).map((_, k) => tTest + k);
  const chipState = (L: string): 'q' | 'no' | 'yes' => (L === 'A' && s >= T('inA') ? 'no' : L === 'B' && s >= T('walkB') ? 'no' : L === 'C' && answered ? 'yes' : 'q');
  // countdown: each trail chip pulses in turn so the 6 s look has an event every 1.5 s (S2)
  const tick3 = (L: string) => tTest + 1.5 * (1 + ['A', 'B', 'C'].indexOf(L));
  const chipK = (L: string) => (L === 'C' && answered ? pop(s, T('answer')) : counting && s >= tick3(L) ? pop(s, tick3(L), 0.45) : 1);
  const offset = (p: Pr, d: number): [number, number] => [p.x - Math.sin(p.dir / DEG) * d, p.y + Math.cos(p.dir / DEG) * d];

  return (
    <AbsoluteFill style={{background: '#dfe8f2', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: -160, background: 'radial-gradient(circle at 50% 45%, #f7fbff 0%, #c9d8e6 75%)', ...parallax(cam, 0.3)}} />
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <filter id="rig-whip" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation={whipBlurStd(cam)} />
        </filter>
      </svg>
      <div style={camStyle}>
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          <Snow />
          <Shop s={s} />
          {/* the prints: present from frame 0, static (drawing them in would give the order away) */}
          {TA.map((p) => <Print key={p.id} p={p} sc={PS} />)}
          {TB.map((p) => <Print key={p.id} p={p} sc={PS} />)}
          {TC.map((p) => <Print key={p.id} p={p} sc={PS} />)}
          {/* A: toes point back to the shop */}
          {TA.map((p, i) => {
            const [x, y] = offset(p, 80 * (p.side > 0 ? 1 : -1));
            return <Arrow key={`aa${i}`} x={x} y={y} dir={p.dir} k={toeArrowsA(i)} sc={0.85} />;
          })}
          {ringA ? <ellipse cx={(A0[0] + A1[0]) / 2} cy={(A0[1] + A1[1]) / 2} rx={150} ry={240} transform={`rotate(${Math.atan2(A1[1] - A0[1], A1[0] - A0[0]) * DEG - 90} ${(A0[0] + A1[0]) / 2} ${(A0[1] + A1[1]) / 2})`} fill="none" stroke="#ffd23f" strokeWidth={9} strokeDasharray="20 12" opacity={clamp01((s - T('inA')) / 0.2)} /> : null}
          {ringA ? <Label x={250} y={870} text="RAN IN" k={pop(s, T('inA') + 0.1)} col="#ffd23f" size={60} /> : null}
          {/* B: the gaps are short */}
          {closeK > 0 ? TB.slice(1).map((p, i) => {
            const a = TB[i];
            const k = clamp01(closeK * 7 - i);
            return k > 0 ? <line key={`b${i}`} x1={625} y1={a.y} x2={625} y2={lerp(a.y, p.y, k)} stroke="#ffd23f" strokeWidth={10} strokeLinecap="round" /> : null;
          }) : null}
          {s >= T('walkB') && li === 7 ? <Label x={400} y={1180} text="WALKED" k={pop(s, T('walkB'))} col="#ffd23f" size={52} /> : null}
          {/* C: long gaps, deep rings, toes away */}
          {gapK > 0 ? TC.slice(1).map((p, i) => {
            const a = TC[i];
            const k = clamp01(gapK * 3 - i);
            return k > 0 ? <line key={`g${i}`} x1={a.x + 70} y1={a.y - 40} x2={lerp(a.x, p.x, k) + 70} y2={lerp(a.y, p.y, k) - 40} stroke="#ffd23f" strokeWidth={12} strokeLinecap="round" /> : null;
          }) : null}
          {TC.map((p, i) => (deepRing(i) > 0 ? <circle key={`dr${i}`} cx={p.x} cy={p.y} r={70 * deepRing(i)} fill="none" stroke="#ff4f5e" strokeWidth={8} /> : null))}
          {TC.map((p, i) => {
            const [x, y] = offset(p, -84 * (p.side > 0 ? 1 : -1));
            return <Arrow key={`ca${i}`} x={x} y={y} dir={p.dir} k={awayArrows(i)} sc={0.85} />;
          })}
          {/* bonus: the stride */}
          {strideK > 0 ? (
            <g>
              <line x1={TC[1].x + 80} y1={TC[1].y - 50} x2={TC[2].x + 80} y2={TC[2].y - 50} stroke={INK} strokeWidth={20} strokeLinecap="round" />
              <line x1={TC[1].x + 80} y1={TC[1].y - 50} x2={TC[2].x + 80} y2={TC[2].y - 50} stroke="#ffd23f" strokeWidth={10} strokeLinecap="round" />
              <Label x={(TC[1].x + TC[2].x) / 2 + 40} y={(TC[1].y + TC[2].y) / 2 - 110} text="STRIDE" k={strideK} col="#ffd23f" size={70} />
            </g>
          ) : null}
          {/* hook marks */}
          {winRing}
          {winArrow}
          {printsRing}
          {trailRings}
          {/* trail chips + verdict marks */}
          {(['A', 'B', 'C'] as const).map((L) => <Chip key={L} L={L} x={CHIP[L][0]} y={CHIP[L][1]} k={chipK(L)} state={chipState(L)} />)}
          <Cross x={CHIP.A[0]} y={CHIP.A[1]} k={pop(s, T('inA') + 0.15)} r={46} />
          <Cross x={CHIP.B[0]} y={CHIP.B[1]} k={pop(s, T('walkB') + 0.15)} r={46} />
          <Tick x={CHIP.C[0]} y={CHIP.C[1] - 80} k={s >= T('ranC') + 0.3 ? pop(s, T('ranC') + 0.3) : 0} />
          {s >= T('ranC') && inAnswer ? <GoldBag x={C1[0] - 10} y={C1[1] - 190} k={pop(s, T('ranC'))} /> : null}
          {/* teach overlay */}
          {dim > 0 ? <rect x={-400} y={-400} width={W + 800} height={H + 800} fill={INK} opacity={dim} /> : null}
          {panel}
        </svg>
      </div>
      {/* falling snow: motion from frame 1 (H6), above the camera so it never hides a print for long */}
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: counting ? 0.5 : 1}}><Flakes s={s} /></svg>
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
        [0.2, 'sfx/crack.wav', 0.6], [T('r1'), 'sfx/whoosh.wav', 0.4], [T('r2heavy') - 0.1, 'sfx/knock.wav', 0.6], [T('r3went'), 'sfx/pop.wav', 0.6],
        [T('test'), 'sfx/slam.wav', 0.8], [tTest + TEST_SECS, 'sfx/fail.wav', 0.45],
        [T('toesA'), 'sfx/pop.wav', 0.5], [T('inA'), 'sfx/knock.wav', 0.6], [T('walkB') + 0.15, 'sfx/knock.wav', 0.6],
        [T('answer'), 'sfx/ding.wav', 0.8], [T('answer'), 'sfx/shine.wav', 0.5], [T('awayC'), 'sfx/pop.wav', 0.5],
        [T('ranC') + 0.1, 'sfx/whoosh.wav', 0.6], [T('kickStride'), 'sfx/knock.wav', 0.5],
      ] as Array<[number, string, number]>).map(([t, f, v], i) => (
        <Sequence key={`f${i}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={90}><Audio src={staticFile(f)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
