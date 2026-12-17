import React from 'react';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Slam} from '../fight/Fight';
import {camAt, Shot} from '../fight/camera';
import {camTransform, composeCam, flash, parallax, whipBlurStd} from '../lib/rig';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, at, buildPlan, lineAt} from '../story/timeline';
import {INK, L3, No, Yes, clamp01, heavy, pop, prog} from '../slime/art';
import {Ball, Chip, Demo, Frame, MoonScene, ROW, RX, Reach, Rocket, Shelf, Short, Slab, Smoke, WIN_Y, angles} from './art';

// WHICH ROW LAUNCHES HIM. One taught rule: a falling domino must reach the next.
// Decoy A: a perfectly even row, but every domino is shorter than its gap.
// B: gap far too wide. C: looks broken (one huge gap), but it is tall enough.
const W = 1080;
const H = 1920;
const TEST_SECS = 6;
const ALL: L3[] = ['A', 'B', 'C'];

export const Domino: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const plan = buildPlan(ep, timing);
  const T = (k: string) => at(plan, k);
  const LS = plan.lineStarts;
  const LE = plan.lineEnds;
  const li = lineAt(plan, s);
  const tTest = LE[3] + 0.05;
  const launch = T('launch');
  const answered = s >= launch - 0.05;

  // ── falls: hits[i] = domino i is struck; the last entry = it lands
  const a0 = T('perfect') + 0.25;
  const hitsA = [a0, a0 + 0.55];
  const b0 = T('runB') - 0.35;
  const hitsB = [b0, b0 + 0.2, b0 + 0.4, b0 + 0.85];
  const c0 = T('runC') + 0.1;
  const cEnd = launch - 0.08;
  const hitsC = [0, 0.14, 0.56, 0.7, 0.84, 1].map((k) => c0 + (cEnd - c0) * k);
  const hits = {A: hitsA, B: hitsB, C: hitsC};
  const stopA = hitsA[1];
  const stopB = hitsB[3];
  const ang = {A: angles(ROW.A, s, hitsA), B: angles(ROW.B, s, hitsB), C: angles(ROW.C, s, hitsC)};

  // ── director
  const tMoon = LS[8] - 0.3;
  const moon = s >= tMoon;
  const shots: Shot[] = [];
  const shot = (t: number, blend: number, c: Partial<Shot>) => shots.push({t, blend, x: 540, y: 960, z: 1, r: 0, ...c});
  shot(-1, 0.01, {z: 1.02});
  shot(T('test') - 0.1, 0.4, {});
  shot(tTest, TEST_SECS, {y: 940, z: 1.04});
  shot(T('runA') - 0.05, 0.5, {x: 400, y: 720, z: 1.38});
  shot(stopA - 0.5, 0.5, {x: 300, y: 720, z: 1.9});
  shot(T('runB') - 0.5, 0.35, {x: 420, y: 830, z: 1.5});
  shot(T('runC') - 0.15, 0.4, {x: 430, y: 960, z: 1.3});
  shot(T('bigC'), 1.6, {x: 590, y: 980, z: 1.38});
  shot(T('answer') - 0.05, 0.3, {});
  shot(tMoon, 0.01, {z: 1.04});
  shots.sort((a, b) => a.t - b.t);
  const cam = composeCam(camAt(shots, s), s, {
    breathe: 1,
    readWindows: [[tTest, tTest + TEST_SECS]],
    kicks: [T('moon'), T('test'), {t: stopA, shake: 8}, {t: stopB, shake: 10}, ...hitsC.slice(1, 5).map((t) => ({t, amp: 0.025, shake: 6})), {t: launch, amp: 0.06, shake: 16}],
    whips: [{t: tMoon, dir: [0, -1]}],
    kenBurns: [{t0: 0, t1: LE[1], dir: 1}],
  });
  const flashK = flash(s, launch);

  const fly = Math.max(0, s - launch - 0.25);
  const dy = 1500 * fly * fly;
  const fire = prog(s, launch, launch + 0.15);

  // ── teach panel
  const pk = Math.min(clamp01((s - T('teach') + 0.2) / 0.15), clamp01((T('test') - 0.02 - s) / 0.07));
  const panel = pk > 0 ? (
    <g opacity={pk}>
      <rect x={-400} y={-400} width={W + 800} height={H + 800} fill={INK} opacity={0.3} />
      <rect x={124} y={640} width={832} height={520} rx={26} fill="#fff8e8" stroke={INK} strokeWidth={7} />
      <Demo n={0} x={154} s={s} t0={T('r1')} />
      <Demo n={1} x={566} s={s} t0={T('r2')} />
      <line x1={540} x2={540} y1={680} y2={1120} stroke={INK} strokeWidth={4} strokeDasharray="4 16" strokeLinecap="round" opacity={0.5} />
    </g>
  ) : null;

  // ── card
  const left = Math.max(0, TEST_SECS - Math.max(0, s - tTest));
  const secs = Math.ceil(left - 1e-6);
  const inTest = s >= tTest && s < tTest + TEST_SECS;
  const urgent = inTest && secs <= 2;
  const ringK = s < tTest ? 1 : left / TEST_SECS;
  const out = (L: L3) => (L === 'A' && s >= stopA) || (L === 'B' && s >= stopB);
  // a dead row steps back once the next one runs
  const dim = (L: L3) => (L === 'A' ? 1 - 0.7 * prog(s, b0 - 0.2, b0 + 0.1) : L === 'B' ? 1 - 0.7 * prog(s, c0 - 0.2, c0 + 0.1) : 1);
  const header = li <= 1 ? 'DOMINO PUZZLE' : li === 2 ? 'THE RULE' : s < tTest + TEST_SECS ? 'YOUR TURN' : li <= 7 ? 'THE ANSWER' : 'THE TRICK';
  const bigText = (t: string, sz = 60) => <div style={{position: 'absolute', left: 26, top: 72, width: 790, fontFamily: heavy, fontWeight: 900, fontSize: sz, lineHeight: 1.1, color: INK, whiteSpace: 'nowrap'}}>{t}</div>;
  const timer = (
    <svg width={150} height={150} style={{position: 'absolute', left: 676, top: 36}}>
      <circle cx={75} cy={75} r={56} fill={urgent ? '#ffe0e0' : '#fff'} stroke="#d8d2c4" strokeWidth={12} />
      <circle cx={75} cy={75} r={56} fill="none" stroke={urgent ? '#ff4f5e' : '#2a8a5a'} strokeWidth={12} strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 56 * ringK} 999`} transform="rotate(-90 75 75)" />
      <text x={75} y={93} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={54} fill={urgent ? '#d6293a' : INK}>{answered ? '✓' : s < tTest ? TEST_SECS : secs}</text>
    </svg>
  );
  let body: React.ReactNode;
  if (li <= 1) body = <>{bigText('WHICH ROW?', 86)}{timer}</>;
  else if (li === 2) body = bigText('IT MUST REACH', 82);
  else if (!moon) body = (
    <>
      {ALL.map((L, k) => {
        const yes = answered && L === 'C';
        const no = out(L);
        return (
          <div key={L} style={{position: 'absolute', left: 20 + k * 214, top: 62, width: 200, height: 98, borderRadius: 12, background: yes ? '#7be07b' : no ? '#e2ddd2' : '#fff', border: `5px solid ${INK}`, boxSizing: 'border-box',
            fontFamily: heavy, fontWeight: 900, fontSize: 68, lineHeight: '88px', textAlign: 'center', color: INK, opacity: no ? 0.5 : 1, textDecoration: no ? 'line-through' : 'none',
            transform: `scale(${yes ? pop(s, launch - 0.05) : 1})`}}>{yes ? '✓' : ''}{L}</div>
        );
      })}
      {timer}
    </>
  );
  else body = bigText('TALLER THAN THE GAP', 64);
  const card = (
    <div style={{position: 'absolute', left: 120, top: 240, width: 840, height: 176, background: '#f4f1ea', borderRadius: 14, boxShadow: '0 10px 0 rgba(0,0,0,.25)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 840, height: 46, background: '#26408b', display: 'flex', alignItems: 'center', padding: '0 18px', boxSizing: 'border-box', gap: 12}}>
        <div style={{width: 16, height: 16, borderRadius: 8, background: '#ffd23f'}} />
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 28, letterSpacing: 4, color: '#f4f1ea'}}>{header}</span>
      </div>
      {body}
    </div>
  );

  // ── captions
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const capIdx = caps.findIndex((c) => s >= c.start && s < c.end);
  const slam = s >= launch && s < tMoon;
  const cap = capIdx >= 0 && !slam && !(s >= tTest - 0.05 && s < tTest + TEST_SECS) ? caps[capIdx] : null;
  const capSize = cap ? Math.min(cap.hot ? 124 : 116, 820 / (cap.text.length * 0.74)) : 0;
  const capPop = cap ? capIdx === 0 ? 1 : 0.75 + 0.25 * spring({frame: frame - Math.round(cap.start * fps), fps, config: {damping: 9, stiffness: 240}}) : 1;
  const late = s >= tTest + TEST_SECS && s < T('runA') - 0.02;
  const ticks = Array.from({length: TEST_SECS}).map((_, k) => tTest + k);
  const mood = s >= launch - 1.2 ? 'panic' : 'worry';

  // the look: each row lights up in turn, all three alike
  const ping = (L: L3) => {
    const q = ALL.indexOf(L);
    const look = [0, 1].map((n) => Math.sin(clamp01((s - tTest - 0.15 - q - n * 3) / 0.9) * Math.PI));
    const hook = Math.sin(clamp01((s - T('rows') - q * 0.28) / 0.5) * Math.PI);
    return Math.max(0, hook, ...look);
  };

  return (
    <AbsoluteFill style={{background: '#8fd6ff', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: -160, ...parallax(cam, 0.3)}}>
        <svg width={1400} height={2240} style={{position: 'absolute'}}>
          <rect width={1400} height={2240} fill="#8fd6ff" />
          <circle cx={1010} cy={260} r={96} fill="#fffbe8" /><circle cx={980} cy={235} r={18} fill="#e9e2c4" /><circle cx={1035} cy={290} r={26} fill="#e9e2c4" />
          {[[200, 320, 1], [620, 200, 0.7], [1180, 720, 0.9], [120, 900, 0.8]].map(([x, y, k], i) => (
            <g key={i} transform={`translate(${x + Math.sin(s * 0.5 + i) * 18} ${y}) scale(${k})`} fill="#fff" opacity={0.85}><ellipse rx={120} ry={40} /><circle cx={-40} cy={-30} r={46} /><circle cx={30} cy={-40} r={58} /></g>
          ))}
        </svg>
      </div>
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <filter id="rig-whip" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={whipBlurStd(cam)} /></filter>
      </svg>
      <div style={camTransform(cam, 'rig-whip')}>
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          {moon ? <MoonScene s={s} t0={tMoon} /> : (
            <g>
              <path d="M -300 1470 Q 200 1400 600 1460 T 1400 1440 V 2300 H -300 Z" fill="#8ed16a" />
              <rect x={-300} y={1560} width={1700} height={740} fill="#6fb94e" stroke={INK} strokeWidth={7} />
              <ellipse cx={RX} cy={1568} rx={210} ry={30} fill="#8a8d9b" stroke={INK} strokeWidth={7} />
              <Frame />
              {/* every button is wired to the rocket */}
              {ALL.map((L) => {
                const y = ROW[L].floor + 12;
                const d = `M 800 ${y} Q 822 ${y} 822 ${y + 60} T 884 ${Math.max(y + 130, 1300)}`;
                const on = L === 'C' && s >= cEnd;
                return <g key={L} fill="none" strokeLinecap="round"><path d={d} stroke={INK} strokeWidth={20} /><path d={d} stroke={on ? '#ffe45c' : '#e8413c'} strokeWidth={9} /></g>;
              })}
              <Smoke s={s} t0={launch} />
              <Rocket s={s} mood={mood} dy={dy} fire={fire} />
              {ALL.map((L, i) => {
                const r = ROW[L];
                const p = ping(L);
                return (
                  <g key={L} opacity={dim(L)}>
                    {p > 0 ? <rect x={92} y={r.floor - r.h - 26} width={704} height={r.h + 24} rx={18} fill="#fff" opacity={0.55 * p} /> : null}
                    <Shelf r={r} press={L === 'C' ? prog(s, cEnd - 0.05, cEnd + 0.05) : 0} />
                    {L === 'A' ? <><Reach r={r} i={0} k={prog(s, a0, stopA)} ok={false} /><Short r={r} i={0} k={prog(s, stopA + 0.1, stopA + 0.4)} /></> : null}
                    {L === 'B' ? <><Reach r={r} i={2} k={prog(s, hitsB[2], stopB)} ok={false} /><Short r={r} i={2} k={prog(s, stopB, stopB + 0.3)} /></> : null}
                    {L === 'C' ? r.xs.map((_, q) => <Reach key={q} r={r} i={q} k={q === 1 && s < launch ? prog(s, hitsC[1], hitsC[2]) : 0} ok />) : null}
                    {r.xs.map((x, q) => <Slab key={q} x={x} floor={r.floor} h={r.h} t={r.t} a={ang[L][q]} col={r.col} hi={r.hi} glow={L === 'A' && q === 0 && s >= T('shortA') - 0.15 && s < LE[4] + 0.2} />)}
                    <Ball r={r} s={s} i={i} tHit={hits[L][0]} />
                    <Chip L={L} k={L === 'C' && answered ? pop(s, launch - 0.05) : 1 + 0.12 * p} state={L === 'C' && answered ? 'yes' : out(L) ? 'no' : 'q'} />
                  </g>
                );
              })}
              <g opacity={dim('A')}><No x={222} y={572} k={pop(s, stopA)} r={30} /></g>
              <g opacity={dim('B')}><No x={420} y={752} k={pop(s, stopB)} r={40} /></g>
              {/* C's huge gap, crossed */}
              <Yes x={352} y={1010} k={pop(s, hitsC[2])} r={44} />
              {/* hook: a ring on the passenger */}
              {s < LE[1] + 0.1 ? <circle cx={RX} cy={WIN_Y} r={106 + 8 * Math.sin(s * 9)} fill="none" stroke="#ff3b4b" strokeWidth={14} strokeDasharray="30 16" strokeDashoffset={-s * 70} /> : null}
              {panel}
            </g>
          )}
        </svg>
      </div>
      {flashK > 0 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flashK}} /> : null}
      {late ? <div style={{position: 'absolute', left: 0, top: 440, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 120, color: '#fff', WebkitTextStroke: '11px #111', paintOrder: 'stroke fill', transform: `rotate(-3deg) scale(${pop(s, tTest + TEST_SECS)})`}}>TIME!</div> : null}
      {s >= T('test') && s < T('runA') ? <div style={{position: 'absolute', left: 120, top: 424, width: 840 * ringK, height: 12, borderRadius: 6, background: urgent ? '#ff4f5e' : '#ffd23f'}} /> : null}
      {card}
      {cap ? (
        <div style={{position: 'absolute', top: 440, left: 120, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 1.0, color: cap.hot ? '#ffd23f' : '#ffffff',
          WebkitTextStroke: `${Math.round(capSize * 0.13)}px #111`, paintOrder: 'stroke fill', textShadow: '0 8px 0 rgba(0,0,0,.35)', whiteSpace: 'nowrap', transform: `scale(${capPop}) rotate(${capIdx % 2 ? 2 : -2}deg)`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {slam ? <Slam k={s - launch} text="LIFTOFF!" color="#ffd23f" size={150} top={440} /> : null}

      {/* audio */}
      <Audio src={staticFile(`music/${ep.id}.wav`)} volume={0.62} />
      {timing.lines.map((ln, i) => <Sequence key={i} from={Math.round(plan.lineStarts[i] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {ticks.map((t, k) => <Sequence key={`t${k}`} from={Math.round(t * FPS)} durationInFrames={20}><Audio src={staticFile('sfx/tick.wav')} volume={k >= TEST_SECS - 2 ? 0.8 : 0.4} /></Sequence>)}
      {([
        [T('test'), 'sfx/slam.wav', 0.6], [tTest + TEST_SECS, 'sfx/fail.wav', 0.4], [stopA, 'sfx/clank.wav', 0.5], [stopB, 'sfx/clank.wav', 0.5],
        [hitsC[1], 'sfx/knock.wav', 0.5], [hitsC[2], 'sfx/knock.wav', 0.8], [hitsC[4], 'sfx/knock.wav', 0.6], [launch, 'sfx/boom.wav', 0.8], [launch + 0.1, 'sfx/ding.wav', 0.6],
      ] as Array<[number, string, number]>).map(([t, f, v], i) => <Sequence key={`f${i}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={90}><Audio src={staticFile(f)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
