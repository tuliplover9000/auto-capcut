import React from 'react';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Slam} from '../fight/Fight';
import {camAt, Shot} from '../fight/camera';
import {camTransform, composeCam, flash, parallax, whipBlurStd} from '../lib/rig';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, at, buildPlan, lineAt} from '../story/timeline';
import {Arrow, Chip, Demo, Drip, GUY, Guy, INK, L3, MAIN, MOUTH, Mood, Mouth, No, P, PIPE, PLUG, PipeBack, PipeShine, PipeSlime, Plug, SIDE, SLIME, SLIME_HI, SPILL_MAIN, SPILL_SIDE, Tank, TankRim, clamp01, cut, dOf, heavy, len, lerp, pop, prog} from './art';

// WHO GETS SLIMED. A pipe puzzle, teach-then-test. Two rules, one picture.
// Decoy C: its pipe drains the tank floor, then climbs a hump that is higher
// than the left exit, so the slime spills left first. B: a block in the pipe.
// A: the only path that stays low and open.
const W = 1080;
const H = 1920;
const TEST_SECS = 6;
const ALL: L3[] = ['A', 'B', 'C'];
// the winning path, traced under the kicker
const WIN: P[] = [[540, 720], [430, 708], [350, 708], [350, 920], [195, 920], [195, 1060]];

export const Slime: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const plan = buildPlan(ep, timing);
  const T = (k: string) => at(plan, k);
  const LS = plan.lineStarts;
  const LE = plan.lineEnds;
  const li = lineAt(plan, s);
  const tTest = LE[3] + 0.05;
  const answered = s >= T('answer');
  const splat = T('splat');

  // ── the flow, every level from the geometry
  const tPour = T('pour') - 0.1;
  const tSpill = T('climbs') + 0.55; // main tank reaches the left lip
  const tDrop = T('left') + 0.15; // slime lands in the side tank
  const tSide = splat - 0.5; // side tank reaches A's lip
  const pouring = s >= tPour;
  const tU = tPour + 1.5; // C's U-bend is full, the tank starts to rise
  const mainY = lerp(MAIN.y1, SPILL_MAIN, prog(s, tU, tSpill));
  const sideY = lerp(SIDE.y1, SPILL_SIDE, prog(s, tDrop, tSide));
  const cRun = 250 * prog(s, tPour + 0.2, tU) + (MAIN.y1 - mainY); // level with the tank, never over the hump
  const lRun = prog(s, tSpill, tDrop) * len(PIPE.L);
  const bRun = prog(s, tDrop + 0.1, T('blocked')) * (PLUG.x0 - 428);
  const aRun = prog(s, tSide, splat) * len(PIPE.A);
  const cover = s < splat ? 0 : 0.4 + 0.6 * prog(s, splat, splat + 0.5);

  // ── director
  const shots: Shot[] = [];
  const shot = (t: number, blend: number, c: Partial<Shot>) => shots.push({t, blend, x: 540, y: 960, z: 1, r: 0, ...c});
  const tWhip = T('left') - 0.35;
  shot(-1, 0.01, {z: 1.02});
  shot(T('test') - 0.1, 0.4, {});
  shot(tTest, TEST_SECS, {y: 930, z: 1.05});
  shot(T('decoyC'), 0.7, {x: 690, y: 800, z: 1.42});
  shot(tWhip, 0.01, {x: 400, y: 900, z: 1.42});
  shot(T('answer') - 0.3, 0.35, {x: 330, y: 1090, z: 1.42});
  shot(LS[7] - 0.1, 0.5, {});
  shots.sort((a, b) => a.t - b.t);
  const cam = composeCam(camAt(shots, s), s, {
    breathe: 1,
    readWindows: [[tTest, tTest + TEST_SECS]],
    kicks: [T('hookSlime'), T('test'), {t: T('climbs'), shake: 6}, {t: T('blocked'), shake: 10}, {t: splat, amp: 0.06, shake: 14}],
    whips: [{t: tWhip, dir: -1}],
    kenBurns: [{t0: 0, t1: LE[1], dir: 1}],
  });
  const flashK = flash(s, splat);

  // ── teach panel
  const pk = Math.min(clamp01((s - T('teach') + 0.2) / 0.15), clamp01((T('test') - 0.02 - s) / 0.07));
  const panel = pk > 0 ? (
    <g opacity={pk}>
      <rect x={-400} y={-400} width={W + 800} height={H + 800} fill={INK} opacity={0.3} />
      <rect x={124} y={630} width={832} height={560} rx={26} fill="#fff8e8" stroke={INK} strokeWidth={7} />
      <Demo n={0} x={197} s={s} t0={T('r1') - 0.45} />
      <Demo n={1} x={613} s={s} t0={T('r2') - 0.3} />
      <line x1={540} x2={540} y1={670} y2={1150} stroke={INK} strokeWidth={4} strokeDasharray="4 16" strokeLinecap="round" opacity={0.5} />
    </g>
  ) : null;

  // ── card
  const left = Math.max(0, TEST_SECS - Math.max(0, s - tTest));
  const secs = Math.ceil(left - 1e-6);
  const urgent = s >= tTest && s < tTest + TEST_SECS && secs <= 2;
  const ringK = s < tTest ? 1 : left / TEST_SECS;
  const outC = s >= T('climbs') + 0.4;
  const outB = s >= T('blocked');
  const out = (L: L3) => (L === 'C' && outC) || (L === 'B' && outB);
  const header = li <= 1 ? 'PIPE PUZZLE' : li === 2 ? 'THE RULES' : s < tTest + TEST_SECS ? 'YOUR TURN' : li <= 6 ? 'THE ANSWER' : 'THE TRICK';
  const bigText = (t: string, sz = 60) => <div style={{position: 'absolute', left: 26, top: 72, width: 790, fontFamily: heavy, fontWeight: 900, fontSize: sz, lineHeight: 1.1, color: INK, whiteSpace: 'nowrap'}}>{t}</div>;
  const timer = (
    <svg width={150} height={150} style={{position: 'absolute', left: 676, top: 36}}>
      <circle cx={75} cy={75} r={56} fill={urgent ? '#ffe0e0' : '#fff'} stroke="#d8d2c4" strokeWidth={12} />
      <circle cx={75} cy={75} r={56} fill="none" stroke={urgent ? '#ff4f5e' : '#2a8a5a'} strokeWidth={12} strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 56 * ringK} 999`} transform="rotate(-90 75 75)" />
      <text x={75} y={93} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={54} fill={urgent ? '#d6293a' : INK}>{answered ? '✓' : s < tTest ? TEST_SECS : secs}</text>
    </svg>
  );
  let body: React.ReactNode;
  if (li <= 1) body = <>{bigText('WHO GETS SLIMED?', 60)}{timer}</>;
  else if (li === 2) body = bigText('LOWEST WAY OUT', 72);
  else if (li <= 6) body = (
    <>
      {ALL.map((L, k) => {
        const yes = answered && L === 'A';
        const no = out(L);
        return (
          <div key={L} style={{position: 'absolute', left: 20 + k * 214, top: 62, width: 200, height: 98, borderRadius: 12, background: yes ? '#7be07b' : no ? '#e2ddd2' : '#fff', border: `5px solid ${INK}`, boxSizing: 'border-box',
            fontFamily: heavy, fontWeight: 900, fontSize: 68, lineHeight: '88px', textAlign: 'center', color: INK, opacity: no ? 0.5 : 1, textDecoration: no ? 'line-through' : 'none',
            transform: `scale(${yes ? pop(s, T('answer')) : 1})`}}>{yes ? '✓' : ''}{L}</div>
        );
      })}
      {timer}
    </>
  );
  else body = bigText('LOWEST PATH WINS', 68);
  const card = (
    <div style={{position: 'absolute', left: 120, top: 240, width: 840, height: 176, background: '#f4f1ea', borderRadius: 14, boxShadow: '0 10px 0 rgba(0,0,0,.25)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 840, height: 46, background: '#2b5a1c', display: 'flex', alignItems: 'center', padding: '0 18px', boxSizing: 'border-box', gap: 12}}>
        <div style={{width: 16, height: 16, borderRadius: 8, background: SLIME_HI}} />
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 28, letterSpacing: 4, color: '#f4f1ea'}}>{header}</span>
      </div>
      {body}
    </div>
  );

  // ── captions (none inside the look: no line is spoken there)
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const capIdx = caps.findIndex((c) => s >= c.start && s < c.end);
  const slam = s >= splat && s < splat + 1.0;
  const cap = capIdx >= 0 && !slam && !(s >= tTest - 0.05 && s < tTest + TEST_SECS) ? caps[capIdx] : null;
  const capSize = cap ? Math.min(cap.hot ? 116 : 104, 820 / (cap.text.length * 0.74)) : 0;
  const capPop = cap ? capIdx === 0 ? 1 : 0.75 + 0.25 * spring({frame: frame - Math.round(cap.start * fps), fps, config: {damping: 9, stiffness: 240}}) : 1;

  const late = s >= tTest + TEST_SECS && s < T('pour') - 0.02;
  const ticks = Array.from({length: TEST_SECS}).map((_, k) => tTest + k);
  // the 6 s look: one guy hops every second (S2), all three alike
  const jump = (L: L3) => {
    const ts = [T('guys') + ALL.indexOf(L) * 0.14, ...[0, 1].map((n) => tTest + 0.5 + 'CAB'.indexOf(L) + n * 3)];
    if (L !== 'A') ts.push(splat + 0.1, splat + 0.6);
    return Math.max(0, ...ts.map((t) => Math.sin(clamp01((s - t) / 0.4) * Math.PI)));
  };
  const mood = (L: L3): Mood => (L === 'A' ? (s >= splat ? 'slimed' : s >= T('answer') - 0.4 ? 'panic' : 'nervous') : out(L) ? 'phew' : 'nervous');
  const drip = (s * 1.1 + 0.35) % 1; // the tap drips until it opens: frame 0 is already moving
  const traceK = prog(s, T('path') - 0.5, T('path') + 0.4);

  return (
    <AbsoluteFill style={{background: '#9d84e2', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: -160, ...parallax(cam, 0.3)}}>
        <svg width={1400} height={2240} style={{position: 'absolute'}}>
          <rect width={1400} height={2240} fill="#9d84e2" />
          {Array.from({length: 12}).map((_, i) => <path key={i} d="M 700 900 L 2300 690 L 2300 1110 Z" fill="#aa93e9" transform={`rotate(${i * 30 + s * 2} 700 900)`} />)}
        </svg>
      </div>
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <filter id="rig-whip" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={whipBlurStd(cam)} /></filter>
      </svg>
      <div style={camTransform(cam, 'rig-whip')}>
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          <rect x={-300} y={1640} width={1700} height={700} fill="#7a60c4" />
          {ALL.map((L) => <Guy key={L} L={L} s={s} mood={mood(L)} jump={jump(L)} cover={L === 'A' ? cover : 0} />)}
          {(['L', 'C', 'A', 'B'] as const).map((k) => <PipeBack key={k} p={PIPE[k]} />)}
          <PipeSlime p={PIPE.L} d={lRun} hi s={s} />
          <PipeSlime p={PIPE.C} d={cRun} s={s} />
          <PipeSlime p={PIPE.A} d={aRun} hi s={s} />
          <PipeSlime p={PIPE.B} d={bRun} s={s} />
          <Tank b={MAIN} level={mainY} s={s} pouring={pouring} />
          <Tank b={SIDE} level={sideY} s={s} pouring={s >= tDrop} />
          {/* what falls: from the tap, and from the left pipe into the side tank */}
          {pouring ? <rect x={518} y={500} width={44} height={lerp(500, mainY, prog(s, tPour, tPour + 0.2)) - 496} fill={SLIME} /> : <Drip u={drip} />}
          {s >= tDrop - 0.05 ? <rect x={325} y={832} width={50} height={Math.max(0, sideY - 826)} fill={SLIME} /> : null}
          <rect x={482} y={-300} width={116} height={790} fill="#f4fbff" stroke={INK} strokeWidth={8} />
          <rect x={491} y={-300} width={98} height={786} fill={SLIME} />
          {Array.from({length: 9}).map((_, i) => <circle key={i} cx={512 + (i * 37) % 60} cy={480 - ((s * 90 + i * 87) % 780)} r={8 + (i % 3) * 3} fill={SLIME_HI} />)}
          <rect x={498} y={-300} width={9} height={770} fill="#fff" opacity={0.6} />
          <rect x={480} y={470} width={120} height={44} rx={10} fill="#ffd23f" stroke={INK} strokeWidth={7} />
          <TankRim b={MAIN} gaps={[['l', 708]]} drain={600} />
          <TankRim b={SIDE} gaps={[['l', 920], ['r', 1000]]} />
          {(['L', 'C', 'A', 'B'] as const).map((k) => <PipeShine key={k} p={PIPE[k]} />)}
          <Plug x0={PLUG.x0} x1={PLUG.x1} y={1000} k={outB ? pop(s, T('blocked')) : 1} />
          {ALL.map((L) => <Mouth key={L} x={GUY[L].x} />)}
          {/* slime lands on A */}
          {s >= splat - 0.06 ? <rect x={171} y={MOUTH + 8} width={48} height={26} fill={SLIME} /> : null}
          {slam ? Array.from({length: 12}).map((_, i) => {
            const t = s - splat;
            const a = -Math.PI * (0.08 + (i / 11) * 0.84);
            const v = 360 + (i % 3) * 130;
            return <circle key={i} cx={195 + Math.cos(a) * v * t} cy={1120 + Math.sin(a) * v * t + 900 * t * t} r={(16 - (i % 3) * 4) * (1 - t * 0.8)} fill={SLIME} stroke={INK} strokeWidth={4} />;
          }) : null}
          {/* hook: red rings hunt over the three heads, then hold on all of them */}
          {s < LE[1] + 0.1 ? ALL.map((L, i) => {
            const on = s >= T('guys') || Math.floor(s * 4) % 3 === i;
            return <circle key={L} cx={GUY[L].x} cy={1204} r={98 + 6 * Math.sin(s * 9 + i)} fill="none" stroke={on ? '#ff3b4b' : '#fff'} strokeWidth={on ? 13 : 7} strokeDasharray="26 15" strokeDashoffset={-s * 60} />;
          }) : null}
          {/* the look: each head pings in turn */}
          {(['C', 'A', 'B', 'C', 'A'] as const).map((L, i) => {
            const v = (s - tTest - 0.3 - i * 1.15) / 0.9;
            return v > 0 && v < 1 ? <circle key={i} cx={GUY[L].x} cy={1204} r={80 + 50 * v} fill="none" stroke="#ff3b4b" strokeWidth={12 * (1 - v) + 2} opacity={1 - v * v} /> : null;
          })}
          {/* answer marks */}
          {s < tWhip ? <Arrow x={661} y={958 + 6 * Math.sin(s * 10)} dir={-90} k={pop(s, T('startsLow') - 0.1)} sc={1.15} col="#ffd23f" /> : null}
          {s >= T('climbs') - 0.1 && s < tWhip ? <Arrow x={722} y={lerp(730, 650, (s * 1.8) % 1)} dir={-90} k={1} /> : null}
          <No x={781} y={600} k={pop(s, T('climbs') + 0.35)} r={40} />
          <No x={549} y={1006} k={pop(s, T('blocked'))} r={38} />
          {traceK > 0 ? <path d={dOf(cut(WIN, traceK * len(WIN)))} fill="none" stroke="#fff" strokeWidth={18} strokeDasharray="2 32" strokeLinecap="round" strokeLinejoin="round" strokeDashoffset={-s * 90} /> : null}
          {ALL.map((L) => <Chip key={L} L={L} k={L === 'A' && answered ? pop(s, T('answer')) : 1} state={L === 'A' && answered ? 'yes' : out(L) ? 'no' : 'q'} />)}
          {panel}
        </svg>
      </div>
      {flashK > 0 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flashK}} /> : null}
      {late ? <div style={{position: 'absolute', left: 0, top: 440, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 120, color: '#fff', WebkitTextStroke: '11px #111', paintOrder: 'stroke fill', transform: `rotate(-3deg) scale(${pop(s, tTest + TEST_SECS)})`}}>TIME!</div> : null}
      {s >= T('test') && s < T('answer') ? <div style={{position: 'absolute', left: 120, top: 424, width: 840 * ringK, height: 12, borderRadius: 6, background: urgent ? '#ff4f5e' : '#ffd23f'}} /> : null}
      {card}
      {cap ? (
        <div style={{position: 'absolute', top: 452, left: 120, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 1.0, color: cap.hot ? '#ffd23f' : '#ffffff',
          WebkitTextStroke: `${Math.round(capSize * 0.13)}px #111`, paintOrder: 'stroke fill', textShadow: '0 8px 0 rgba(0,0,0,.35)', whiteSpace: 'nowrap', transform: `scale(${capPop}) rotate(${capIdx % 2 ? 2 : -2}deg)`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {slam ? <Slam k={s - splat} text="SLIMED!" color="#7be07b" size={150} top={440} /> : null}

      {/* audio */}
      <Audio src={staticFile(`music/${ep.id}.wav`)} volume={0.62} />
      {timing.lines.map((ln, i) => <Sequence key={i} from={Math.round(plan.lineStarts[i] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {ticks.map((t, k) => <Sequence key={`t${k}`} from={Math.round(t * FPS)} durationInFrames={20}><Audio src={staticFile('sfx/tick.wav')} volume={k >= TEST_SECS - 2 ? 0.8 : 0.4} /></Sequence>)}
      {([
        [T('test'), 'sfx/slam.wav', 0.6], [tTest + TEST_SECS, 'sfx/fail.wav', 0.4], [tPour, 'sfx/splash.wav', 0.5],
        [T('climbs') + 0.35, 'sfx/knock.wav', 0.6], [T('blocked'), 'sfx/clank.wav', 0.6], [splat, 'sfx/splash.wav', 0.9], [splat + 0.1, 'sfx/ding.wav', 0.6],
      ] as Array<[number, string, number]>).map(([t, f, v], i) => <Sequence key={`f${i}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={90}><Audio src={staticFile(f)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
