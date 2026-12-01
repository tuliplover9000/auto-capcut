import React from 'react';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {camAt, Shot} from '../fight/camera';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, at, buildPlan} from '../story/timeline';
import {Look, Person, Pose} from '../observe/art';

// UPGRADE LADDER 1: a cabin vs a volcano. One side-view scene, one cabin, one
// person. Every "But..." line breaks the cabin; every "So you..." line rebuilds
// it bigger (flat roof -> steep roof -> lava wall -> concrete shell -> sealed +
// filtered -> buried under rock). No music bed: voice + a few SFX only.
// Everything is a pure function of the clock s and the narration's word times.
const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;

const W = 1080;
const H = 1920;
const GY = 1060; // ground surface line
const CX = 380; // cabin centre
const SINK = 540;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const mix = (a: string, b: string, k: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(lerp(v, y[i], clamp01(k))).toString(16).padStart(2, '0')).join('');
};
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const mod = (a: number, n: number) => ((a % n) + n) % n;
const pop = (s: number, t0: number, d = 0.35) => (s < t0 ? 0 : 1 + 0.25 * Math.sin(clamp01((s - t0) / d) * Math.PI) * (1 - clamp01((s - t0) / d)));
const INK = '#1b1b22';
const LAVA = '#ff6a1f';
const LAVA_HOT = '#ffd23f';

const LOOK_ME: Look = {shirt: '#3fa7ff', pants: '#2a3a5a', skin: '#e2b48c', hair: '#5a3a24', hairStyle: 0};

/* ───────────── art ───────────── */
const Bomb: React.FC<{glow: number}> = ({glow}) => (
  <g>
    <circle r={24} fill="#3a2f2c" stroke={INK} strokeWidth={3} />
    <path d="M -14 -6 L -2 -2 L 6 -12 M -4 10 L 6 2 L 16 8" fill="none" stroke={LAVA_HOT} strokeWidth={4} strokeLinecap="round" opacity={glow} />
  </g>
);
const Flag: React.FC<{kind: 'is' | 'jp'}> = ({kind}) => (
  <g>
    <rect x={0} y={0} width={66} height={46} rx={4} fill={kind === 'is' ? '#02529c' : '#fff'} stroke={INK} strokeWidth={3} />
    {kind === 'is' ? (
      <>
        <rect x={18} y={0} width={14} height={46} fill="#fff" />
        <rect x={0} y={16} width={66} height={14} fill="#fff" />
        <rect x={21} y={0} width={8} height={46} fill="#dc1e35" />
        <rect x={0} y={19} width={66} height={8} fill="#dc1e35" />
      </>
    ) : <circle cx={33} cy={23} r={13} fill="#bc002d" />}
  </g>
);

/* ───────────── composition ───────────── */
export const VolcanoCabin: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const plan = buildPlan(ep, timing);
  const T = (k: string) => at(plan, k);
  const LS = plan.lineStarts;
  const since = (k: string, d = 0.5) => clamp01((s - T(k)) / d);
  const after = (k: string) => s >= T(k);

  // ── director: punch in on every "But", back out on every "So you"
  const shots: Shot[] = [];
  const shot = (t: number, blend: number, c: Partial<Shot>) => shots.push({t, blend, x: 540, y: 960, z: 1, r: 0, ...c});
  // WIDE frames the cabin + volcano with the ground at ~65% of the screen height
  const WIDE = {x: 560, y: 845, z: 1.35};
  shot(-1, 0.01, {x: 420, y: 900, z: 1.9});
  shot(T('volcano') - 0.15, 1.0, WIDE);
  shot(T('pile') - 0.3, 0.5, {x: 400, y: 880, z: 1.8});
  shot(T('steep') - 0.1, 0.5, {...WIDE, x: 520});
  shot(T('lava') - 0.1, 0.6, {x: 600, y: 920, z: 1.5});
  shot(T('wall') - 0.1, 0.5, {x: 560, y: 930, z: 1.5});
  shot(T('iceland') - 0.1, 0.5, WIDE);
  shot(T('bomb') - 0.5, 0.3, {x: 420, y: 800, z: 1.8});
  shot(T('shell') + 0.2, 0.6, WIDE);
  shot(T('gas') - 0.1, 0.5, {x: 430, y: 900, z: 1.75});
  shot(T('filter') - 0.2, 0.5, {...WIDE, x: 520});
  shot(T('collapse') - 0.25, 0.25, {x: 700, y: 820, z: 1.5, r: 3});
  shot(T('cloud') - 0.1, 0.6, {...WIDE, r: 0});
  shot(T('dig') - 0.1, 0.6, {x: 450, y: 1080, z: 1.45});
  shot(T('rock') - 0.1, 0.5, {x: 420, y: 1240, z: 1.6});
  shot(T('over') - 0.1, 0.5, {x: 480, y: 1150, z: 1.4});
  shot(T('safe') - 0.2, 0.4, {x: 410, y: 1330, z: 1.75});
  shots.sort((a, b) => a.t - b.t);
  const cam = camAt(shots, s);
  const kick = (k: string, amp: number, decay: number, off = 0) => (s >= T(k) + off ? amp * Math.exp(-(s - T(k) - off) * decay) : 0);
  const shake = kick('rumble', 10, 4) + kick('crush', 12, 7) + kick('bomb', 14, 7) + kick('collapse', 22, 2.5) + kick('rock', 10, 7) + kick('over', 8, 2);
  const shx = Math.sin(frame * 2.3) * shake;
  const shy = Math.cos(frame * 2.9) * shake;
  const camStyle: React.CSSProperties = {position: 'absolute', inset: 0, transformOrigin: `${cam.x}px ${cam.y}px`,
    transform: `translate(${540 - cam.x + shx}px, ${960 - cam.y + shy}px) scale(${cam.z}) rotate(${cam.r}deg)`};

  // ── world state
  const ashK = since('ash', 1.6);
  const glowK = since('lava', 1.5);
  const darkK = since('collapse', 1.0);
  const sinkK = ease(clamp01((s - T('sink')) / 1.3));
  const sinkY = SINK * sinkK;
  const roof: 'flat' | 'broken' | 'steep' = after('steep') ? 'steep' : after('crush') ? 'broken' : 'flat';
  const skyTop = mix(mix(mix('#4aa3e6', '#7b7d86', ashK), '#5a4048', glowK * 0.35), '#2e2228', darkK);
  const skyBot = mix(mix(mix('#a8dcff', '#a9a6a0', ashK), '#c86a4a', glowK * 0.45), '#6a3a2a', darkK);

  // ── ash fall
  const nAsh = Math.floor(160 * ashK * (after('cloud') ? 0.4 : 1));
  const ash = Array.from({length: nAsh}).map((_, i) => {
    const v = 120 + rnd(i * 3.3) * 120;
    const y = mod(rnd(i * 7.7) * 1150 + v * s, 1150) - 80;
    const x = rnd(i * 1.9) * 1100 - 10 + Math.sin(s * 1.3 + i) * 14;
    return <circle key={i} cx={x} cy={y} r={2.4 + rnd(i * 5.1) * 2.6} fill="#5a5a60" opacity={0.75} />;
  });

  // ── lava
  const lavaFront = !after('lava') ? 1150 : !after('wall')
    ? lerp(1100, 780, easeOut((s - T('lava')) / Math.max(0.5, LS[5] - T('lava') - 0.2)))
    : lerp(780, 726, easeOut((s - T('wall') - 0.3) / 0.8));
  const turnK = easeOut((s - T('turn') + 0.25) / 1.4);
  const crust = clamp01((s - T('turn') - 4) / 6);
  const lavaCol = mix(LAVA, '#5a2f22', crust * 0.8);
  const lavaBumps = Array.from({length: 18}).map((_, k) => {
    const x = lavaFront + k * 26;
    return `L ${x} ${1078 - 10 - 6 * Math.sin(k * 1.7 + s * 2)}`;
  }).join(' ');
  const lava = after('lava') ? (
    <g>
      <path d={`M ${lavaFront} 1100 Q ${lavaFront - 18} 1084 ${lavaFront} 1072 ${lavaBumps} L 1200 1080 L 1200 1104 Z`} fill={lavaCol} stroke={INK} strokeWidth={3} />
      {turnK > 0 ? <path d={`M 726 1094 Q ${730 - 6 * turnK} ${1100 + 50 * turnK} ${742} ${1100 + 86 * turnK} L ${830} ${1100 + 86 * turnK} Q ${800} ${1100 + 44 * turnK} 800 1094 Z`} fill={lavaCol} stroke={INK} strokeWidth={3} /> : null}
      {Array.from({length: 7}).map((_, k) => <circle key={k} cx={lavaFront + 40 + k * 55} cy={1088} r={5} fill={LAVA_HOT} opacity={(1 - crust) * (0.5 + 0.5 * Math.sin(s * 5 + k))} />)}
    </g>
  ) : null;
  const wallK = easeOut((s - T('wall')) / 0.5);
  const dirtWall = after('wall') ? (
    <g transform={`translate(0 ${1112}) scale(1 ${wallK}) translate(0 ${-1112})`}>
      <path d="M 612 1112 L 640 1004 L 716 1004 L 742 1112 Z" fill="#8a5a3a" stroke={INK} strokeWidth={3} />
      <path d="M 640 1004 L 670 984 L 742 984 L 716 1004 Z" fill="#a8744a" stroke={INK} strokeWidth={3} />
      <path d="M 716 1004 L 742 984 L 768 1092 L 742 1112 Z" fill="#6a4228" stroke={INK} strokeWidth={3} />
      {[650, 676, 702].map((x) => <path key={x} d={`M ${x} 1004 l 4 -10 l 4 10`} fill="#4f9a4a" />)}
    </g>
  ) : null;

  // ── bombs
  const CRATER: [number, number] = [880, 490];
  type B = {t0: number; t1: number; to: [number, number]; hit?: boolean; bounce?: boolean; h: number};
  const BOMBS: B[] = [
    {t0: T('throw') + 0.05, t1: T('bomb'), to: [CX, 668], hit: true, h: 300},
    {t0: T('throw') + 0.3, t1: T('throw') + 1.5, to: [130, 1078], h: 420},
    {t0: T('throw') + 0.6, t1: T('throw') + 1.7, to: [990, 1082], h: 260},
    {t0: T('throw') + 1.0, t1: T('throw') + 2.1, to: [560, 1086], h: 360},
    {t0: T('shell') + 0.5, t1: T('shell') + 1.4, to: [250, 640], bounce: true, h: 330},
    {t0: T('shell') + 1.1, t1: T('shell') + 2.0, to: [500, 630], bounce: true, h: 280},
  ];
  const bombs = BOMBS.map((b, i) => {
    if (s < b.t0 || s > T('dig')) return null;
    if (s < b.t1) {
      const u = (s - b.t0) / (b.t1 - b.t0);
      const x = lerp(CRATER[0], b.to[0], u);
      const y = lerp(CRATER[1], b.to[1], u) - Math.sin(u * Math.PI) * b.h;
      const trail = [0.05, 0.1, 0.15, 0.2].map((d, k) => {
        const uu = Math.max(0, u - d);
        return <circle key={k} cx={lerp(CRATER[0], b.to[0], uu)} cy={lerp(CRATER[1], b.to[1], uu) - Math.sin(uu * Math.PI) * b.h} r={16 - k * 3} fill="#6a6a70" opacity={0.5 - k * 0.1} />;
      });
      return <g key={i}>{trail}<g transform={`translate(${x} ${y}) rotate(${u * 400})`}><Bomb glow={1} /></g></g>;
    }
    if (b.bounce) {
      const v = (s - b.t1) / 0.9;
      if (v > 1) return null;
      const dir = b.to[0] < CX ? -1 : 1;
      return <g key={i} transform={`translate(${b.to[0] + dir * 320 * v} ${b.to[1] - 260 * v + 700 * v * v}) rotate(${v * 500})`}><Bomb glow={0.6} /></g>;
    }
    if (b.hit) return null;
    return <g key={i} transform={`translate(${b.to[0]} ${b.to[1] - 18})`}><Bomb glow={0.5 + 0.5 * Math.sin(s * 4 + i)} /></g>;
  });
  const bounceFx = BOMBS.filter((b) => b.bounce && s >= b.t1 && s < b.t1 + 0.35).map((b, i) => (
    <g key={i} transform={`translate(${b.to[0]} ${b.to[1]}) scale(${1 + (s - b.t1) * 3})`} opacity={1 - (s - b.t1) / 0.35}>
      <path d="M -30 0 L -10 -8 L 0 -30 L 10 -8 L 30 0 L 10 8 L 0 30 L -10 8 Z" fill="#fff" stroke={INK} strokeWidth={3} />
    </g>
  ));

  // ── the cabin (everything that sinks)
  const crushK = since('crush', 0.45);
  const pileK = clamp01((s - T('pile') + 0.6) / 1.2);
  const steepK = easeOut((s - T('steep')) / 0.45);
  const slideK = clamp01((s - T('slide') + 0.2) / 1.0);
  const shellK = easeOut((s - T('shell')) / 0.9);
  const sealK = since('seal', 0.4);
  const filterK = since('filter', 0.5);
  const gasIn = after('gas') && !(s > T('filter') + 0.8);
  const me: Pose = after('safe') ? {facing: 'front', ear: 1, bob: 0}
    : after('cloud') && !after('over') ? {facing: 'front', mouthO: true, alert: s < T('cloud') + 1.6 ? pop(s, T('cloud')) : 0}
      : gasIn && after('gas') ? {facing: 'front', wipe: s * 12, mouthO: true}
        : after('crush') && s < T('crush') + 1.3 ? {facing: 'front', flail: s * 14, mouthO: true}
          : after('bomb') && s < T('bomb') + 1.2 ? {facing: 'front', mouthO: true, alert: pop(s, T('bomb'))}
            : {facing: 'front', bob: Math.sin(s * 1.6) * 0.6};
  const roofSteep = (
    <g transform={`translate(0 ${-260 * (1 - steepK)})`}>
      <path d={`M 196 890 L ${CX} 652 L 564 890 Z`} fill="#c8504a" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      {[0.25, 0.5, 0.75].map((k) => <line key={k} x1={lerp(CX, 196, k)} y1={lerp(652, 890, k)} x2={lerp(CX, 564, k)} y2={lerp(652, 890, k)} stroke="#9a3a34" strokeWidth={4} />)}
      {after('bomb') ? (
        <g>
          <path d={`M ${CX - 34} 700 L ${CX - 10} 680 L ${CX + 18} 690 L ${CX + 40} 718 L ${CX + 6} 740 L ${CX - 30} 728 Z`} fill={INK} />
          {[0, 1, 2].map((k) => {
            const ph = mod(s * 0.8 + k / 3, 1);
            return <circle key={k} cx={CX + 4 + Math.sin(ph * 6) * 10} cy={680 - ph * 120} r={14 + ph * 18} fill="#5a5a60" opacity={(1 - ph) * 0.6 * (1 - shellK * 0.6)} />;
          })}
        </g>
      ) : null}
    </g>
  );
  const cabin = (
    <g>
      {/* interior (cutaway) */}
      <rect x={232} y={884} width={296} height={176} fill="#f6e7c8" />
      {[910, 940, 970, 1000, 1030].map((y) => <line key={y} x1={232} y1={y} x2={528} y2={y} stroke="#e4cfa6" strokeWidth={3} />)}
      <rect x={258} y={910} width={84} height={66} rx={4} fill={skyBot} stroke="#8a5a3a" strokeWidth={6} />
      <line x1={300} y1={910} x2={300} y2={976} stroke="#8a5a3a" strokeWidth={4} />
      <rect x={250} y={1022} width={96} height={22} rx={6} fill="#5fa8ff" />
      <rect x={250} y={1040} width={96} height={18} fill="#8a5a3a" />
      <rect x={474} y={1004} width={8} height={56} fill="#8a5a3a" />
      <ellipse cx={478} cy={1002} rx={26} ry={5} fill="#a86e3a" />
      <path d="M 466 990 L 490 990 L 484 972 L 472 972 Z" fill="#ffd23f" opacity={after('safe') || !after('ash') ? 0.6 : 1} />
      {/* the person */}
      <g transform={`translate(${CX + 38} ${GY}) scale(2.3)`}><Person L={LOOK_ME} p={me} /></g>
      {/* inside gas, cleared by the filter */}
      {after('gas') ? <rect x={232} y={884} width={296} height={176} fill="#c4d83a" opacity={0.35 * since('gas', 1.0) * (1 - clamp01((s - T('filter') - 0.2) / 0.8))} /> : null}
      {/* frame: posts, floor, door on the volcano side */}
      <rect x={220} y={878} width={16} height={184} fill="#8a5a3a" stroke={INK} strokeWidth={3} />
      <rect x={524} y={878} width={16} height={184} fill="#8a5a3a" stroke={INK} strokeWidth={3} />
      <rect x={212} y={1056} width={336} height={10} fill="#6a4228" />
      <rect x={526} y={950} width={44} height={110} rx={3} fill="#a86e3a" stroke={sealK > 0 ? INK : '#6a4228'} strokeWidth={4 + 6 * sealK * (1 + 0.3 * Math.sin(s * 9))} />
      <circle cx={560} cy={1008} r={4} fill="#ffd23f" />
      {/* roofs */}
      {roof === 'flat' ? (
        <g>
          <rect x={206} y={864} width={348} height={20} rx={4} fill="#8a5a3a" stroke={INK} strokeWidth={4} />
          {after('ash') ? <path d={`M 206 864 Q ${CX} ${864 - 46 * pileK - 4 * ashK} 554 864 Z`} fill="#8e8e92" stroke={INK} strokeWidth={2} /> : null}
        </g>
      ) : null}
      {roof === 'broken' ? (
        <g>
          <g transform={`rotate(${32 * easeOut(crushK)} 214 872)`}><rect x={206} y={864} width={176} height={20} rx={4} fill="#8a5a3a" stroke={INK} strokeWidth={4} /></g>
          <g transform={`rotate(${-36 * easeOut(crushK)} 546 872)`}><rect x={380} y={864} width={174} height={20} rx={4} fill="#8a5a3a" stroke={INK} strokeWidth={4} /></g>
          <path d={`M 236 1060 Q ${CX} ${1060 - 110 * easeOut(crushK)} 524 1060 Z`} fill="#8e8e92" stroke={INK} strokeWidth={2} />
        </g>
      ) : null}
      {roof === 'steep' ? roofSteep : null}
      {/* ash sliding off the steep roof into piles */}
      {roof === 'steep' && after('ash') ? (
        <g>
          {Array.from({length: 10}).map((_, k) => {
            const side = k % 2 ? 1 : -1;
            const u = clamp01(slideK * 1.4 - (k % 5) * 0.08);
            const along = lerp(0.15 + (k % 5) * 0.1, 1.05, u);
            const x = CX + side * along * 184;
            const y = 652 + along * 238 + (along > 1 ? (along - 1) * 2000 : 0);
            return u < 1 ? <ellipse key={k} cx={x} cy={Math.min(y, 1056) - 8} rx={16} ry={9} fill="#8e8e92" stroke={INK} strokeWidth={2} /> : null;
          })}
          <path d={`M 168 1062 Q 196 ${1062 - 34 * slideK} 226 1062 Z`} fill="#8e8e92" stroke={INK} strokeWidth={2} />
          <path d={`M 572 1062 Q 600 ${1062 - 30 * slideK} 630 1062 Z`} fill="#8e8e92" stroke={INK} strokeWidth={2} />
        </g>
      ) : null}
      {/* the concrete shell (poured on) */}
      {after('shell') ? (
        <g>
          <path d={`M 180 1066 L 180 770 Q 180 604 ${CX} 594 Q 580 604 580 770 L 580 1066`} fill="none" stroke="#9aa3ae" strokeWidth={34}
            strokeDasharray={`${1400 * shellK} 2000`} strokeLinecap="round" />
          <path d={`M 180 1066 L 180 770 Q 180 604 ${CX} 594 Q 580 604 580 770 L 580 1066`} fill="none" stroke={INK} strokeWidth={4}
            strokeDasharray={`${1400 * shellK} 2000`} transform="translate(-17 0)" opacity={0.8} />
          {[700, 820, 940].map((y) => shellK > 0.8 ? <g key={y}><line x1={166} y1={y} x2={194} y2={y} stroke="#7a828e" strokeWidth={3} /><line x1={566} y1={y} x2={594} y2={y} stroke="#7a828e" strokeWidth={3} /></g> : null)}
        </g>
      ) : null}
      {/* the filter + fresh-air arrows */}
      {after('filter') && !after('rock') ? (
        <g transform={`translate(560 640) scale(${pop(s, T('filter'))})`}>
          <rect x={-10} y={-38} width={92} height={64} rx={8} fill="#5fa8ff" stroke={INK} strokeWidth={4} />
          <circle cx={36} cy={-6} r={22} fill="#e8f4ff" stroke={INK} strokeWidth={3} />
          <g transform={`rotate(${s * 720} 36 -6)`}>{[0, 120, 240].map((a) => <path key={a} d="M 36 -6 L 36 -24 Q 46 -18 36 -6" fill={INK} transform={`rotate(${a} 36 -6)`} />)}</g>
        </g>
      ) : null}
      {after('filter') && filterK > 0 && !after('dig') ? Array.from({length: 3}).map((_, k) => {
        const ph = mod(s * 0.9 + k / 3, 1);
        return <path key={k} d={`M ${560 - ph * 120} ${700 + ph * 200} l -16 -10 l 0 20 Z`} fill="#3fa7ff" stroke={INK} strokeWidth={2} opacity={Math.sin(ph * Math.PI)} transform={`rotate(${30} ${560 - ph * 120} ${700 + ph * 200})`} />;
      }) : null}
    </g>
  );

  // ── volcano (flank slides away on "collapses")
  const colK = easeOut((s - T('collapse')) / 1.2);
  const plumeK = Math.max(since('rumble', 1.5) * 0.6, ashK);
  const volcano = (
    <g>
      <path d="M 560 1062 L 820 500 L 940 500 L 1200 1062 Z" fill="#7a5a4a" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <path d="M 820 500 Q 880 520 940 500 L 930 530 Q 880 548 830 530 Z" fill={after('lava') ? LAVA : '#5a4038'} />
      {after('lava') ? <path d="M 905 530 Q 960 700 1000 860 Q 1030 980 1080 1062 L 1130 1062 Q 1060 920 1030 800 Q 990 660 935 530 Z" fill={lavaCol} opacity={0.95} /> : null}
      {!after('collapse') || colK < 1 ? (
        <g transform={`translate(${-90 * colK} ${200 * colK}) rotate(${-10 * colK} 700 800)`} opacity={1 - colK}>
          <path d="M 560 1062 L 820 500 L 860 640 L 760 1062 Z" fill="#8a6a58" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        </g>
      ) : null}
      {after('collapse') ? <path d="M 600 1062 L 830 560 L 900 700 L 820 1062 Z" fill="#4a3a32" stroke={INK} strokeWidth={4} opacity={colK} /> : null}
      {/* plume */}
      {Array.from({length: 7}).map((_, k) => {
        const ph = mod(s * 0.15 + k / 7, 1);
        return <circle key={k} cx={880 + Math.sin(k * 2.1 + ph * 3) * 40 * ph} cy={480 - ph * 300 * plumeK} r={(30 + ph * 90) * plumeK} fill={mix('#9a9a9e', '#4a4448', darkK)} opacity={plumeK * (1 - ph * 0.5)} />;
      })}
    </g>
  );

  // ── pyroclastic cloud
  const cloudFront = !after('cloud') ? 1300 : s < T('dig')
    ? lerp(900, 640, easeOut((s - T('cloud')) / 3))
    : s < T('over') ? lerp(640, 600, clamp01((s - T('dig')) / 2)) : lerp(600, -300, easeOut((s - T('over')) / 2.0));
  const cloudFade = after('safe') ? 1 - 0.45 * since('safe', 1.2) : 1;
  // body = a rect whose front edge and top edge are lined with billows (so it reads as a cloud, not a slab)
  const CTOP = 560;
  const edge = [
    ...Array.from({length: 9}).map((_, k) => [cloudFront + 40 + rnd(k * 2.7) * 70, lerp(1010, CTOP + 40, k / 8), 70 + rnd(k * 6.3) * 40] as const),
    ...Array.from({length: 16}).map((_, k) => [cloudFront + 120 + k * 95 + rnd(k * 3.9) * 30, CTOP + rnd(k * 4.1) * 40, 80 + rnd(k * 7.7) * 40] as const),
    ...Array.from({length: 10}).map((_, k) => [cloudFront + 160 + rnd(k * 8.3) * 700, CTOP + 120 + rnd(k * 5.3) * 380, 60 + rnd(k * 2.2) * 50] as const),
  ];
  const cloud = after('cloud') ? (
    <g opacity={cloudFade}>
      <rect x={cloudFront + 90} y={CTOP} width={2000} height={GY - CTOP + 8} fill="#8a7a72" />
      {edge.map(([x, y, r], k) => (
        <circle key={k} cx={x + Math.sin(s * 1.5 + k) * 8} cy={y + Math.cos(s * 1.2 + k) * 6} r={r} fill={mix('#9a8a80', '#c8784a', rnd(k * 9.1) * 0.4)} stroke={k < 25 ? INK : 'none'} strokeWidth={3} />
      ))}
      <rect x={cloudFront + 90} y={CTOP + 30} width={2000} height={GY - CTOP - 22} fill="#8a7a72" opacity={0.5} />
      <ellipse cx={cloudFront + 600} cy={GY - 6} rx={700} ry={34} fill="#ff8a3a" opacity={0.45 + 0.2 * Math.sin(s * 6)} />
    </g>
  ) : null;

  // ── ground: surface band + cross-section; the hole the cabin sinks into
  const ashGround = mix('#d9c08a', '#9a9690', ashK);
  const ground = (
    <g>
      <rect x={-200} y={GY} width={W + 400} height={H} fill="#8a6a4a" />
      {[1240, 1380, 1520, 1700].map((y, k) => <rect key={y} x={-200} y={y} width={W + 400} height={60 + k * 20} fill={k % 2 ? '#7a5a3e' : '#9a7a56'} opacity={0.55} />)}
      {Array.from({length: 22}).map((_, k) => <ellipse key={k} cx={rnd(k * 3.3) * 1080} cy={1200 + rnd(k * 5.9) * 700} rx={10 + rnd(k) * 14} ry={7 + rnd(k * 2) * 8} fill="#6a5040" />)}
      <rect x={-200} y={GY} width={W + 400} height={130} fill={ashGround} />
      {Array.from({length: 14}).map((_, k) => <ellipse key={`p${k}`} cx={rnd(k * 4.7 + 9) * 1080} cy={GY + 20 + rnd(k * 8.1 + 9) * 100} rx={6 + rnd(k) * 6} ry={3} fill="#000" opacity={0.08} />)}
      <rect x={-200} y={GY + 126} width={W + 400} height={8} fill="#6a5040" opacity={0.6} />
    </g>
  );
  const rockK = easeOut((s - T('rock')) / 0.5);
  const rockSlab = after('rock') ? (
    <g transform={`translate(0 ${-200 * (1 - rockK)})`} opacity={rockK}>
      <rect x={150} y={GY} width={460} height={sinkY > 300 ? 116 : 0} fill="#6f6f78" stroke={INK} strokeWidth={4} />
      {Array.from({length: 14}).map((_, k) => <rect key={k} x={156 + (k % 7) * 64 + (Math.floor(k / 7) % 2) * 32} y={GY + 6 + Math.floor(k / 7) * 54} width={58} height={48} rx={8} fill={k % 3 ? '#8a8a94' : '#7a7a84'} stroke={INK} strokeWidth={2.5} />)}
      {/* 3 FT ruler */}
      <g transform="translate(630 0)">
        <rect x={0} y={GY} width={22} height={116} fill="#ffd23f" stroke={INK} strokeWidth={3} />
        {[0, 1, 2, 3].map((k) => <line key={k} x1={0} y1={GY + k * 38.6} x2={12} y2={GY + k * 38.6} stroke={INK} strokeWidth={3} />)}
        <text x={34} y={GY + 74} fontFamily={heavy} fontWeight={900} fontSize={40} fill="#ffd23f" stroke={INK} strokeWidth={8} paintOrder="stroke">3 FT</text>
      </g>
    </g>
  ) : null;
  const holeK = clamp01((s - T('dig')) / 0.6);
  const hole = after('dig') ? <rect x={170 - 10 * (1 - holeK)} y={GY} width={420 * holeK} height={SINK + 40} fill="#4a3628" /> : null;

  // ── badges (world-anchored stickers)
  const badge = (key: string, k0: string, x: number, y: number, body: React.ReactNode, until = Infinity) => {
    if (!after(k0) || s >= until) return null;
    return <g key={key} transform={`translate(${x} ${y}) scale(${pop(s, T(k0))})`}>{body}</g>;
  };
  const label = (txt: string, col = '#fff', fs = 34) => (
    <text x={0} y={0} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={fs} fill={col} stroke={INK} strokeWidth={fs * 0.22} paintOrder="stroke">{txt}</text>
  );
  const badges = [
    badge('heavy', 'pile', CX, 790,<g>{label('2× HEAVIER', '#ffd23f', 40)}</g>, T('steep')),
    badge('ice', 'iceland', 700, 900, (
      <g>
        <rect x={-150} y={-52} width={300} height={80} rx={14} fill="#f4f1ea" stroke={INK} strokeWidth={4} />
        <g transform="translate(-136 -40) scale(0.85)"><Flag kind="is" /></g>
        <text x={34} y={2} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={34} fill={INK}>ICELAND 2024</text>
      </g>
    ), LS[7]),
    badge('fridge', 'bomb', 520, 600, <g>{label('FRIDGE-SIZED', '#ffd23f', 38)}</g>, LS[8]),
    badge('jp', 'japan', 760, 640, (
      <g>
        <rect x={-150} y={-52} width={300} height={80} rx={14} fill="#f4f1ea" stroke={INK} strokeWidth={4} />
        <g transform="translate(-136 -40) scale(0.85)"><Flag kind="jp" /></g>
        <text x={34} y={2} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={30} fill={INK}>SAKURAJIMA</text>
      </g>
    ), LS[9]),
    badge('oven', 'oven', 720, 560, <g>{label('400°C+', '#ffd23f', 54)}</g>, LS[13]),
    badge('car', 'car', 720, 640, <g>{label('100+ KM/H', '#fff', 46)}</g>, LS[13]),
  ];

  // ── 1902 inset card (screen space)
  const insetOn = s >= T('y1902') - 0.1 && s < LS[14];
  const insetK = pop(s, T('y1902') - 0.1, 0.4);
  const inset = insetOn ? (
    <div style={{position: 'absolute', left: 140, top: 560, width: 800, height: 520, transform: `scale(${insetK})`, borderRadius: 18, overflow: 'hidden', border: `8px solid ${INK}`, boxShadow: '0 14px 0 rgba(0,0,0,.35)', background: '#3a3430'}}>
      <svg width={784} height={504} style={{position: 'absolute', left: 0, top: 0}}>
        {Array.from({length: 7}).map((_, r) => Array.from({length: 6}).map((__, c) => (
          <rect key={`${r}-${c}`} x={c * 140 - (r % 2) * 70} y={70 + r * 66} width={134} height={60} rx={8} fill={(r + c) % 3 ? '#6a625a' : '#5a524a'} stroke="#2a2420" strokeWidth={3} />
        )))}
        <rect x={500} y={110} width={120} height={70} rx={6} fill={mix('#ff8a3a', '#ffd23f', 0.5 + 0.5 * Math.sin(s * 8))} stroke={INK} strokeWidth={5} />
        {[525, 560, 595].map((x) => <rect key={x} x={x - 5} y={110} width={10} height={70} fill="#2a2a2e" />)}
        <g transform="translate(300 500) scale(5)"><Person L={{shirt: '#e8e2d4', pants: '#5a4a3a', skin: '#7a4a2a', hair: '#1b1b22', hairStyle: 0}} p={{facing: 'front', mouthO: s > T('y1902') + 0.6}} /></g>
        <rect x={0} y={0} width={784} height={62} fill="#1e2a44" />
        <text x={392} y={44} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={34} letterSpacing={3} fill="#f4f1ea">1902 · MARTINIQUE</text>
        {after('cell') ? <g transform={`translate(392 300) scale(${pop(s, T('cell'))}) rotate(-6)`}>
          <rect x={-250} y={-44} width={500} height={78} rx={10} fill="#ffd23f" stroke={INK} strokeWidth={5} />
          <text x={0} y={10} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={36} fill={INK}>UNDERGROUND JAIL CELL</text>
        </g> : null}
      </svg>
    </div>
  ) : null;

  // ── captions: short keyword pulses in the sky band
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const capIdx = caps.findIndex((c) => s >= c.start && s < c.end);
  const cap = capIdx >= 0 && !insetOn ? caps[capIdx] : null;
  let capSize = 0;
  let capWrap = false;
  if (cap) {
    const one = 820 / (cap.text.length * 0.78);
    const longest = Math.max(...cap.text.split(' ').map((x) => x.length));
    capWrap = one < 100 && cap.n > 1;
    capSize = Math.min(cap.hot ? 120 : 104, capWrap ? 820 / (longest * 0.78) : one);
  }
  const capPop = cap ? 0.55 + 0.45 * spring({frame: frame - Math.round(cap.start * fps), fps, config: {damping: 9, stiffness: 240}}) : 1;

  return (
    <AbsoluteFill style={{background: skyTop, overflow: 'hidden'}}>
      <div style={camStyle}>
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={skyTop} /><stop offset="1" stopColor={skyBot} /></linearGradient>
          </defs>
          <rect x={-300} y={-300} width={W + 600} height={GY + 300} fill="url(#sky)" />
          <g opacity={1 - ashK}>
            <circle cx={190} cy={360} r={64} fill="#ffe27a" />
            <circle cx={190} cy={360} r={84} fill="#ffe27a" opacity={0.3} />
            {[[600, 380], [300, 520]].map(([x, y], k) => <g key={k}><ellipse cx={x + Math.sin(s * 0.3 + k) * 20} cy={y} rx={90} ry={26} fill="#fff" opacity={0.9} /><ellipse cx={x + 40 + Math.sin(s * 0.3 + k) * 20} cy={y - 16} rx={50} ry={24} fill="#fff" opacity={0.9} /></g>)}
          </g>
          {volcano}
          {ground}
          {hole}
          {lava}
          {dirtWall}
          {after('gas') ? <rect x={-300} y={-300} width={W + 600} height={GY + 300} fill="#c4d83a" opacity={0.28 * since('gas', 1.2) * (1 - darkK)} /> : null}
          <g transform={`translate(0 ${sinkY})`}>{cabin}</g>
          {rockSlab}
          {bombs}
          {bounceFx}
          {cloud}
          {ash}
        </svg>
      </div>
      {badges.some(Boolean) ? (
        <div style={camStyle}>
          <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>{badges}</svg>
        </div>
      ) : null}
      {insetOn ? <AbsoluteFill style={{background: `rgba(0,0,0,${0.45 * clamp01((s - T('y1902') + 0.1) / 0.3)})`}} /> : null}
      {inset}
      {cap ? (
        <div style={{position: 'absolute', top: 300, left: 120, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900,
          fontSize: capSize, lineHeight: 1.0, color: cap.hot ? '#ffd23f' : '#ffffff', WebkitTextStroke: `${Math.round(capSize * 0.11)}px #111`,
          paintOrder: 'stroke fill', textShadow: '0 8px 0 rgba(0,0,0,.35)', whiteSpace: capWrap ? 'normal' : 'nowrap',
          transform: `scale(${capPop}) rotate(${capIdx % 2 ? 2 : -2}deg)`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}

      {/* audio: voice + a few SFX. NO music bed. */}
      {timing.lines.map((ln, i) => (
        <Sequence key={i} from={Math.round(plan.lineStarts[i] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>
      ))}
      {([
        ['rumble', 'sfx/thunder.wav', 0.45], ['crush', 'sfx/crack.wav', 0.4], ['steep', 'sfx/slam.wav', 0.5], ['slide', 'sfx/whoosh.wav', 0.4],
        ['lava', 'sfx/boom.wav', 0.35], ['wall', 'sfx/slam.wav', 0.55], ['iceland', 'sfx/ding.wav', 0.45],
        ['throw', 'sfx/boom.wav', 0.5], ['bomb', 'sfx/crack.wav', 0.38], ['shell', 'sfx/slam.wav', 0.6], ['japan', 'sfx/ding.wav', 0.45],
        ['gas', 'sfx/powerdown.wav', 0.35], ['seal', 'sfx/clank.wav', 0.55], ['filter', 'sfx/powerup.wav', 0.4],
        ['collapse', 'sfx/thunder.wav', 0.55], ['collapse', 'sfx/boom.wav', 0.35], ['cloud', 'sfx/wind.wav', 0.5],
        ['y1902', 'sfx/shutter.wav', 0.55], ['dig', 'sfx/punch.wav', 0.5], ['rock', 'sfx/slam.wav', 0.75], ['over', 'sfx/wind.wav', 0.7], ['safe', 'sfx/bell.wav', 0.55],
      ] as Array<[string, string, number]>).map(([k, f, v], i) => (
        <Sequence key={`f${i}`} from={Math.max(0, Math.round(T(k) * FPS))} durationInFrames={75}><Audio src={staticFile(f)} volume={v} /></Sequence>
      ))}
      {BOMBS.filter((b) => b.bounce).map((b, i) => (
        <Sequence key={`bb${i}`} from={Math.round(b.t1 * FPS)} durationInFrames={30}><Audio src={staticFile('sfx/clank.wav')} volume={0.5} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
