import React from 'react';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Slam} from '../fight/Fight';
import {camAt, Shot} from '../fight/camera';
import {camTransform, composeCam, flash, parallax, whipBlurStd} from '../lib/rig';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, at, buildPlan, lineAt} from '../story/timeline';
import {Animal, Badge, Board, CELL, Piece, RED, TrapTile} from './art';

// ANIMAL CHESS (Dou Shou Qi). Teach-then-test in the Blood Spatter mould:
// three real rules (bigger eats smaller; the rat eats the elephant but never
// from the water; anything standing in an enemy trap can be eaten by anyone),
// then one board with three elephants. A: a rat beside it, but SWIMMING (the
// decoy the hook primes). B: a lion (smaller). C: a tiny cat, but the elephant
// stands in the enemy trap -> the cat eats it. Kicker: the elephant can never
// eat the rat. Rules match the site's own engine (js/games/dou-shou-qi.js).
const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
const MONO = '"Courier New", Courier, monospace';
const W = 1080;
const H = 1920;
const TEST_SECS = 6;
const BX = (W - 7 * CELL) / 2;
const BY = 690;
const PS = 0.74; // board piece scale
const cx = (c: number) => BX + CELL / 2 + c * CELL;
const cy = (r: number) => BY + CELL / 2 + r * CELL;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const pop = (s: number, t0: number, d = 0.35) => (s < t0 ? 0 : 1 + 0.25 * Math.sin(clamp01((s - t0) / d) * Math.PI) * (1 - clamp01((s - t0) / d)));

// the puzzle position
const A_ELE: [number, number] = [cx(3), cy(4)];
const A_RAT: [number, number] = [cx(2), cy(4)];
const B_ELE: [number, number] = [cx(0), cy(2)];
const B_LION: [number, number] = [cx(0), cy(1)];
const C_ELE: [number, number] = [cx(4), cy(0)];
const C_CAT: [number, number] = [cx(5), cy(0)];
const CHIP: Record<string, [number, number]> = {A: [A_ELE[0], A_ELE[1] + 80], B: [B_ELE[0], B_ELE[1] + 80], C: [C_ELE[0], C_ELE[1] + 80]};

/** lunge toward a target and bounce back: returns 0..1..0 */
const lungeK = (s: number, t0: number) => {
  if (s < t0) return 0;
  const u = s - t0;
  if (u < 0.16) return ease(u / 0.16);
  if (u < 0.5) return 1 - ease((u - 0.16) / 0.34);
  return 0;
};
const Burst: React.FC<{k: number; col: string; r: number; x: number; y: number}> = ({k, col, r, x, y}) => {
  if (k <= 0 || k >= 1) return null;
  const pts = Array.from({length: 20}).map((_, j) => {
    const a = (j / 20) * Math.PI * 2;
    const rr = (j % 2 ? 0.45 : 1) * r * (0.6 + 0.4 * k);
    return `${Math.cos(a) * rr},${Math.sin(a) * rr}`;
  }).join(' ');
  return <polygon transform={`translate(${x} ${y})`} points={pts} fill={col} stroke="#1b1b22" strokeWidth={5} opacity={1 - k * k} />;
};
const Cross: React.FC<{x: number; y: number; k: number; r?: number}> = ({x, y, k, r = 60}) => (k <= 0 ? null : (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    {[45, -45].map((a) => <rect key={a} x={-r} y={-13} width={r * 2} height={26} rx={13} fill="#ff4f5e" stroke="#1b1b22" strokeWidth={5} transform={`rotate(${a})`} />)}
  </g>
));
const Tick: React.FC<{x: number; y: number; k: number}> = ({x, y, k}) => (k <= 0 ? null : (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M -46 0 L -14 32 L 50 -38" fill="none" stroke="#1b1b22" strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M -46 0 L -14 32 L 50 -38" fill="none" stroke="#7be07b" strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />
  </g>
));
const Splash: React.FC<{x: number; y: number; s: number; t0: number}> = ({x, y, s, t0}) => {
  if (s < t0 || s > t0 + 1.4) return null;
  return (
    <g>
      {[0, 0.35, 0.7].map((d) => {
        const u = clamp01((s - t0 - d) / 0.7);
        if (u <= 0 || u >= 1) return null;
        return <ellipse key={d} cx={x} cy={y + 8} rx={50 + u * 50} ry={(50 + u * 50) * 0.55} fill="none" stroke="#fff" strokeWidth={7 * (1 - u)} opacity={1 - u} />;
      })}
    </g>
  );
};
const Chip: React.FC<{L: string; x: number; y: number; k: number; state: 'q' | 'no' | 'yes'}> = ({L, x, y, k, state}) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <circle r={27} fill={state === 'yes' ? '#7be07b' : state === 'no' ? '#c9c4ba' : '#ffd23f'} stroke="#1b1b22" strokeWidth={6} />
    <text y={12} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={34} fill="#1b1b22">{L}</text>
  </g>
);

/* teach / kicker panel: a big two-cell demo above a dimmed board */
const Cell: React.FC<{x: number; y: number; size: number; kind: 'land' | 'water'}> = ({x, y, size, kind}) => (
  <g>
    <rect x={x - size / 2} y={y - size / 2} width={size} height={size} rx={14} fill={kind === 'water' ? '#46a9e3' : '#8fd16a'} stroke="#1b1b22" strokeWidth={5} />
    {kind === 'water' ? [0, 1].map((j) => <path key={j} d={`M ${x - size * 0.32} ${y - size * 0.12 + j * size * 0.3} q ${size * 0.16} -12 ${size * 0.32} 0 t ${size * 0.32} 0`} fill="none" stroke="#bfe6fb" strokeWidth={5} strokeLinecap="round" />) : null}
  </g>
);
const Label: React.FC<{x: number; y: number; text: string; k: number; col?: string; size?: number}> = ({x, y, text, k, col = '#1b1b22', size = 46}) => (k <= 0 ? null : (
  <text x={x} y={y} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={size} fill={col} transform={`translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})`}>{text}</text>
));

export const Jungle: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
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
  const SHOT_A = {x: (A_ELE[0] + A_RAT[0]) / 2, y: A_ELE[1] - 60};
  const SHOT_B = {x: B_ELE[0] + 170, y: (B_ELE[1] + B_LION[1]) / 2 + 60};
  const SHOT_C = {x: (C_ELE[0] + C_CAT[0]) / 2 - 40, y: C_ELE[1] + 90};
  const tWhipB = T('decoyB') - 0.15;
  const tWhipC = T('answer') - 0.15;
  shot(-1, 0.01, {x: 540, y: BY + 3 * CELL, z: 1.12}); // hook: board big from frame 0 (critic H1); the rig's Ken Burns does the push
  shot(T('test') - 0.1, 0.5, {x: 540, y: BY + 3 * CELL + 20, z: 1.16}); // push in for the 6 s look
  shot(T('decoyA') - 0.15, 0.5, {...SHOT_A, z: 1.6});
  shot(tWhipB, 0.01, {...SHOT_B, z: 1.6}); // hard cut hidden by a whip pan
  shot(tWhipC, 0.01, {...SHOT_C, z: 1.6}); // hard cut hidden by a whip pan
  shot(T('eatC') + 0.6, 0.6, {x: C_ELE[0], y: C_ELE[1] + 100, z: 1.35});
  shot(LS[9], 0.5, {x: 540, y: 1000, z: 1.0});
  shots.sort((a, b) => a.t - b.t);
  const cam = composeCam(camAt(shots, s), s, {
    breathe: 1,
    readWindows: [[tTest, tTest + TEST_SECS]],
    kicks: [T('test'), T('answer'), {t: T('eatC'), amp: 0.04, shake: 12}, {t: T('r1eat'), shake: 5}, {t: T('r2eat'), shake: 5}],
    whips: [
      {t: tWhipB, dir: [SHOT_B.x - SHOT_A.x, SHOT_B.y - SHOT_A.y]},
      {t: tWhipC, dir: [SHOT_C.x - SHOT_B.x, SHOT_C.y - SHOT_B.y]},
    ],
    kenBurns: [{t0: 0, t1: LE[1], dir: 1}, {t0: LS[9], t1: plan.end, dir: -1}],
  });
  const camStyle = camTransform(cam, 'rig-whip');
  const flashK = flash(s, T('answer')) + flash(s, T('eatC'));

  // ── board pieces through the reveal
  const ratA = lungeK(s, T('biteA'));
  const lionB = lungeK(s, T('biteB'));
  const pounce = clamp01((s - T('eatC')) / 0.28);
  const catPos: [number, number] = [lerp(C_CAT[0], C_ELE[0], ease(pounce)), C_CAT[1] - Math.sin(pounce * Math.PI) * 60];
  const eleGone = clamp01((s - (T('eatC') + 0.22)) / 0.25);
  const crouch = s >= T('catC') && s < T('eatC') ? Math.sin((s - T('catC')) * 30) * 4 : 0;
  const trapGlow = s >= T('trapC') && li <= 8 ? 0.55 + 0.45 * Math.sin((s - T('trapC')) * 9) : 0;
  const cRank: number | string = s >= T('trapC') ? 0 : 8;

  // hook rings: all three elephants, then the rat (the primed decoy)
  const ringOn = s < LE[1];
  const ring = (x: number, y: number, t0: number, col = '#ffd23f') => (s < t0 || !ringOn ? null : (
    <circle cx={x} cy={y} r={60 + 5 * Math.sin((s - t0) * 8)} fill="none" stroke={col} strokeWidth={9} strokeDasharray="20 12" opacity={clamp01((s - t0) / 0.2)} />
  ));

  // ── teach panels
  const panelOn = (li >= 2 && li <= 4) || li === 9;
  const panelK = panelOn ? clamp01((s - LS[li]) / 0.22) : 0;
  const dim = (li >= 2 && li <= 4 ? 1 : li === 9 ? clamp01((s - LS[9]) / 0.3) : li === 5 ? 1 - clamp01((s - LS[5]) / 0.3) : 0) * 0.32;
  let panel: React.ReactNode = null;
  if (panelK > 0) {
    const P1: [number, number] = [380, 960];
    const P2: [number, number] = [700, 960];
    if (li === 2) {
      const u = clamp01((s - T('r1eat')) / 0.3);
      panel = (
        <g>
          <Cell x={P1[0]} y={P1[1]} size={230} kind="land" />
          <Cell x={P2[0]} y={P2[1]} size={230} kind="land" />
          {u < 1 || s < T('r1eat') + 0.25 ? <Piece a="cat" team="blue" x={P2[0]} y={P2[1]} s={1.55 * (1 - clamp01((s - T('r1eat') - 0.2) / 0.15))} /> : null}
          <Burst k={clamp01((s - T('r1eat') - 0.25) / 0.45)} col="#ffd23f" r={120} x={P2[0]} y={P2[1]} />
          <Piece a="lion" team="red" x={lerp(P1[0], P2[0], ease(u))} y={P1[1] - Math.sin(u * Math.PI) * 50} s={1.55} />
          <Label x={540} y={1180} text="7 BEATS 2" k={pop(s, T('r1eat') + 0.3)} />
        </g>
      );
    } else if (li === 3) {
      const R1 = 850;
      const R2 = 1110;
      const u = clamp01((s - T('r2eat')) / 0.3);
      const w = lungeK(s, T('r2water'));
      panel = (
        <g>
          <Cell x={P1[0]} y={R1} size={210} kind="land" />
          <Cell x={P2[0]} y={R1} size={210} kind="land" />
          {s < T('r2eat') + 0.25 ? <Piece a="elephant" team="blue" x={P2[0]} y={R1} s={1.4 * (1 - clamp01((s - T('r2eat') - 0.2) / 0.15))} /> : null}
          <Burst k={clamp01((s - T('r2eat') - 0.25) / 0.45)} col="#ffd23f" r={110} x={P2[0]} y={R1} />
          <Piece a="rat" team="red" x={lerp(P1[0], P2[0], ease(u))} y={R1 - Math.sin(u * Math.PI) * 40} s={1.4} />
          {s >= T('r2water') - 0.4 ? (
            <g opacity={clamp01((s - T('r2water') + 0.4) / 0.25)}>
              <Cell x={P1[0]} y={R2} size={210} kind="water" />
              <Cell x={P2[0]} y={R2} size={210} kind="land" />
              <Piece a="elephant" team="blue" x={P2[0]} y={R2} s={1.4} />
              <Piece a="rat" team="red" x={lerp(P1[0], P1[0] + 120, w)} y={R2} s={1.4} />
              <Splash x={P1[0]} y={R2} s={s} t0={T('r2water')} />
              <Cross x={540} y={R2} k={pop(s, T('r2water') + 0.2)} r={54} />
            </g>
          ) : null}
        </g>
      );
    } else if (li === 4) {
      const u = clamp01((s - T('r3')) / 0.45);
      const z = s >= T('r3zero');
      const arrows = z ? clamp01((s - T('r3zero')) / 0.4) : 0;
      panel = (
        <g>
          <Cell x={300} y={960} size={230} kind="land" />
          <TrapTile x={600 - 115} y={960 - 115} size={230} glow={z ? 0.6 + 0.4 * Math.sin(s * 10) : 0} />
          <Piece a="lion" team="blue" x={lerp(300, 600, ease(u))} y={960 - Math.sin(u * Math.PI) * 50} s={1.55} rank={z ? 0 : 7} badgeK={z ? 1.6 * pop(s, T('r3zero')) : 1} badgeCol={z ? RED : undefined} />
          {arrows > 0 ? [[-1, 0], [0, -1], [0, 1], [1, 0]].map(([dx, dy], j) => {
            const d = lerp(260, 175, ease(arrows));
            const x = 600 + dx * d;
            const y = 960 + dy * d;
            const rot = Math.atan2(-dy, -dx) * 180 / Math.PI;
            return (
              <g key={j} transform={`translate(${x} ${y}) rotate(${rot})`} opacity={arrows}>
                <path d="M -34 -12 L 8 -12 L 8 -28 L 38 0 L 8 28 L 8 12 L -34 12 Z" fill={RED} stroke="#1b1b22" strokeWidth={5} strokeLinejoin="round" />
              </g>
            );
          }) : null}
          <Label x={540} y={1210} text="RANK 7 → 0" k={pop(s, T('r3zero') + 0.15)} col={RED} />
        </g>
      );
    } else if (li === 9) {
      const w = lungeK(s, T('kickNo'));
      panel = (
        <g>
          <Cell x={P1[0]} y={P1[1]} size={230} kind="land" />
          <Cell x={P2[0]} y={P2[1]} size={230} kind="land" />
          <Piece a="rat" team="red" x={P2[0]} y={P2[1]} s={1.55} />
          <Piece a="elephant" team="blue" x={lerp(P1[0], P1[0] + 130, w)} y={P1[1]} s={1.55} />
          <Cross x={540} y={P1[1]} k={pop(s, T('kickNo') + 0.25)} r={60} />
          <Label x={540} y={1180} text="NEVER" k={pop(s, T('kickNo') + 0.3)} col={RED} size={64} />
        </g>
      );
    }
    panel = (
      <g opacity={panelK} transform={`translate(540 980) scale(${0.92 + 0.08 * panelK}) translate(-540 -980)`}>
        <rect x={130} y={700} width={820} height={560} rx={26} fill="#fff8e8" stroke="#1b1b22" strokeWidth={7} />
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
  const OPTS: Array<[string, string]> = [['A', 'RAT'], ['B', 'LION'], ['C', 'CAT']];
  const header = li <= 1 ? 'CHINESE ANIMAL CHESS' : li <= 4 ? `RULE ${li - 1} OF 3` : li <= 8 ? (answered ? 'THE ANSWER' : 'YOUR TURN') : 'BONUS';
  const bigText = (t: string, col = '#1b1b22', sz = 52) => <div style={{position: 'absolute', left: 26, top: 60, width: 790, fontFamily: heavy, fontWeight: 900, fontSize: sz, lineHeight: 1.05, color: col, whiteSpace: 'nowrap'}}>{t}</div>;
  const subText = (t: string) => <div style={{position: 'absolute', left: 28, top: 126, width: 790, fontFamily: MONO, fontWeight: 900, fontSize: 27, color: '#5a6070', whiteSpace: 'nowrap'}}>{t}</div>;
  const timer = (
    <svg width={150} height={150} style={{position: 'absolute', left: 676, top: 36}}>
      <circle cx={75} cy={75} r={56} fill={urgent ? '#ffe0e0' : '#fff'} stroke="#d8d2c4" strokeWidth={12} />
      <circle cx={75} cy={75} r={56} fill="none" stroke={urgent ? '#ff4f5e' : '#2a8a5a'} strokeWidth={12} strokeLinecap="round"
        strokeDasharray={`${2 * Math.PI * 56 * ringK} 999`} transform="rotate(-90 75 75)" />
      <text x={75} y={93} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={54} fill={urgent ? '#d6293a' : '#1b1b22'}>{answered ? '✓' : s < tTest ? TEST_SECS : secs}</text>
    </svg>
  );
  let body: React.ReactNode = null;
  if (li <= 1) body = <>{bigText('WHICH ELEPHANT', '#1b1b22', 56)}{subText('GETS EATEN?')}{timer}</>;
  else if (li === 2) body = <>{bigText('BIGGER EATS SMALLER')}{subText('ELEPHANT 8 · LION 7 ··· CAT 2 · RAT 1')}</>;
  else if (li === 3) body = <>{bigText('RAT EATS ELEPHANT')}{subText(s >= T('r2water') ? 'BUT NEVER FROM THE WATER' : 'THE ONE UPSET')}</>;
  else if (li === 4) body = <>{bigText('ENEMY TRAP', RED)}{subText(s >= T('r3zero') ? 'ANYONE CAN EAT YOU' : 'STEP IN AND...')}</>;
  else if (li <= 8) {
    body = (
      <>
        {OPTS.map(([L, txt], k) => {
          const right = k === 2;
          const wrongDone = (k === 0 && s >= T('biteA')) || (k === 1 && s >= T('biteB'));
          const col = answered && right ? '#7be07b' : wrongDone ? '#e2ddd2' : '#fff';
          return (
            <div key={L} style={{position: 'absolute', left: 20 + k * 214, top: 62, width: 200, height: 98, borderRadius: 12, background: col, border: '5px solid #1b1b22', boxSizing: 'border-box',
              transform: `scale(${answered && right ? pop(s, T('answer')) : s >= T('ask') ? pop(s, T('ask') + k * 0.08) : s >= T('test') ? 1 : 0.0001})`, opacity: wrongDone ? 0.5 : 1}}>
              <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 40, textAlign: 'center', lineHeight: '46px', color: '#1b1b22'}}>{answered && right ? '✓ ' : ''}{L}</div>
              <div style={{fontFamily: MONO, fontWeight: 900, fontSize: 24, textAlign: 'center', color: '#1b1b22', textDecoration: wrongDone ? 'line-through' : 'none'}}>{txt}</div>
            </div>
          );
        })}
        {timer}
      </>
    );
  } else body = <>{bigText('ELEPHANT vs RAT')}{subText(s >= T('kickNo') ? 'THE ELEPHANT CAN NEVER WIN' : 'THE ONE RULE THAT FLIPS')}</>;
  const card = (
    <div style={{position: 'absolute', left: 120, top: 236, width: 840, height: 176, background: '#f4f1ea', borderRadius: 14, boxShadow: '0 10px 0 rgba(0,0,0,.25)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 840, height: 46, background: '#1f3a1a', display: 'flex', alignItems: 'center', padding: '0 18px', boxSizing: 'border-box', gap: 12}}>
        <div style={{width: 16, height: 16, borderRadius: 8, background: '#7be07b'}} />
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 26, letterSpacing: 4, color: '#f4f1ea'}}>{header}</span>
        {li >= 2 && li <= 4 ? Array.from({length: 3}).map((_, k) => (
          <div key={k} style={{marginLeft: k === 0 ? 'auto' : 0, width: 26, height: 26, borderRadius: 13, border: '4px solid #f4f1ea', boxSizing: 'border-box', background: k < li - 1 ? '#7be07b' : 'transparent'}} />
        )) : null}
      </div>
      {body}
    </div>
  );

  // ── captions (never inside the 6 s find window: there is no line there)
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

  const slam = s >= T('answer') && s < T('answer') + 0.9 ? <Slam k={(s - T('answer')) / 0.9} text="C!" color="#7be07b" size={200} top={1010} />
    : s >= T('eatC') + 0.25 && s < T('eatC') + 0.9 ? <Slam k={(s - T('eatC') - 0.25) / 0.65} text="CHOMP" color="#ffd23f" size={150} top={1060} /> : null;
  const late = s >= tTest + TEST_SECS && s < T('decoyA');
  const ticks = Array.from({length: TEST_SECS}).map((_, k) => tTest + k);
  const chipState = (L: string): 'q' | 'no' | 'yes' => (L === 'A' && s >= T('biteA') ? 'no' : L === 'B' && s >= T('biteB') ? 'no' : L === 'C' && answered ? 'yes' : 'q');
  // countdown: each chip pulses in turn (A, B, C) so the 6 s still has an event every 1.5 s (critic S2)
  const tick3 = (L: string) => tTest + 1.5 * (1 + ['A', 'B', 'C'].indexOf(L));
  const chipK = (L: string) => (L === 'C' && answered ? pop(s, T('answer')) : s >= tTest && s < tTest + TEST_SECS ? pop(s, tick3(L), 0.45) : 1);

  return (
    <AbsoluteFill style={{background: '#f3e6c4', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: -160, background: 'radial-gradient(circle at 50% 55%, #fff6dc 0%, #ead7a8 75%)', ...parallax(cam, 0.3)}} />
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <filter id="rig-whip" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation={whipBlurStd(cam)} />
        </filter>
      </svg>
      <div style={camStyle}>
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          <Board x0={BX} y0={BY} t={s} trapGlow={trapGlow} />
          {/* A: rat swimming beside the elephant - a wake so 'in the water' reads at phone size */}
          <ellipse cx={A_RAT[0]} cy={A_RAT[1] + 6} rx={50} ry={47} fill="#bfe6fb" opacity={0.9} />
          {[0, 0.5].map((d) => { const u = (s * 0.8 + d) % 1; return <ellipse key={d} cx={A_RAT[0]} cy={A_RAT[1] + 6} rx={46 + u * 14} ry={43 + u * 12} fill="none" stroke="#fff" strokeWidth={5 * (1 - u)} opacity={1 - u} />; })}
          <Piece a="elephant" team="blue" x={A_ELE[0]} y={A_ELE[1]} s={PS} />
          <Piece a="rat" team="red" x={lerp(A_RAT[0], A_RAT[0] + 70, ratA)} y={A_RAT[1]} s={PS} />
          <Splash x={A_RAT[0]} y={A_RAT[1]} s={s} t0={T('swim')} />
          <Splash x={A_RAT[0]} y={A_RAT[1]} s={s} t0={0.25} />
          {/* B: lion beside the elephant */}
          <Piece a="elephant" team="blue" x={B_ELE[0]} y={B_ELE[1]} s={PS} />
          <Piece a="lion" team="red" x={B_LION[0]} y={lerp(B_LION[1], B_LION[1] + 60, lionB)} s={PS} />
          {/* C: elephant in the red trap, a cat beside it */}
          {eleGone < 1 ? <Piece a="elephant" team="blue" x={C_ELE[0]} y={C_ELE[1]} s={PS * (1 - eleGone)} rank={cRank}
            badgeCol={s >= T('trapC') ? RED : undefined} badgeK={s >= T('trapC') ? 1.5 * pop(s, T('trapC')) : 1} /> : null}
          <Burst k={clamp01((s - T('eatC') - 0.22) / 0.5)} col="#ffd23f" r={110} x={C_ELE[0]} y={C_ELE[1]} />
          <Piece a="cat" team="red" x={catPos[0] + crouch} y={catPos[1]} s={PS} />
          {/* hook rings */}
          {ring(A_ELE[0], A_ELE[1], 0.3)}
          {ring(B_ELE[0], B_ELE[1], 0.42)}
          {ring(C_ELE[0], C_ELE[1], 0.54)}
          {ring(A_RAT[0], A_RAT[1], T('hookRat'), '#ff4f5e')}
          {/* A / B / C chips + verdict marks */}
          {(['A', 'B', 'C'] as const).map((L) => <Chip key={L} L={L} x={CHIP[L][0]} y={CHIP[L][1]} k={chipK(L)} state={chipState(L)} />)}
          <Cross x={(A_ELE[0] + A_RAT[0]) / 2} y={A_ELE[1]} k={pop(s, T('biteA') + 0.15)} r={50} />
          <Cross x={B_LION[0]} y={(B_ELE[1] + B_LION[1]) / 2} k={pop(s, T('biteB') + 0.15)} r={50} />
          <Tick x={C_ELE[0]} y={C_ELE[1] - 4} k={s >= T('eatC') + 0.6 ? pop(s, T('eatC') + 0.6) : 0} />
          {/* teach overlay */}
          {dim > 0 ? <rect x={-400} y={-400} width={W + 800} height={H + 800} fill="#1b1b22" opacity={dim} /> : null}
          {panel}
        </svg>
      </div>
      {flashK > 0 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flashK}} /> : null}
      {late ? <div style={{position: 'absolute', left: 0, top: 1060, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 120, color: '#fff', WebkitTextStroke: '11px #111', paintOrder: 'stroke fill', transform: `rotate(-3deg) scale(${pop(s, tTest + TEST_SECS)})`}}>TIME!</div> : null}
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
        [0.25, 'sfx/pop.wav', 0.5], [T('r1eat') + 0.25, 'sfx/chomp.wav', 0.8], [T('r2eat') + 0.25, 'sfx/chomp.wav', 0.8],
        [T('r2water'), 'sfx/surf.wav', 0.5], [T('r2water') + 0.2, 'sfx/fail.wav', 0.35], [T('r3'), 'sfx/clank.wav', 0.6], [T('r3zero'), 'sfx/powerdown.wav', 0.5],
        [T('test'), 'sfx/slam.wav', 0.8], [tTest + TEST_SECS, 'sfx/fail.wav', 0.45],
        [T('swim'), 'sfx/surf.wav', 0.45], [T('biteA') + 0.15, 'sfx/knock.wav', 0.6], [T('biteB') + 0.15, 'sfx/knock.wav', 0.6],
        [T('answer'), 'sfx/ding.wav', 0.8], [T('answer'), 'sfx/shine.wav', 0.5], [T('trapC'), 'sfx/powerdown.wav', 0.5],
        [T('eatC') + 0.22, 'sfx/chomp.wav', 0.9], [T('kickNo') + 0.25, 'sfx/knock.wav', 0.6],
      ] as Array<[number, string, number]>).map(([t, f, v], i) => (
        <Sequence key={`f${i}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={90}><Audio src={staticFile(f)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
