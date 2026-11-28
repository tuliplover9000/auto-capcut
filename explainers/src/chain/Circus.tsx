import React from 'react';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Slam} from '../fight/Fight';
import {camAt, Shot} from '../fight/camera';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, at, buildPlan, lineAt} from '../story/timeline';
import {HAIRS, Look, PANTS, Person, Pose, SHIRTS, SKINS} from '../observe/art';
import {Gorilla, Rabbit} from '../horde/art';
import {Balloon} from '../lift/art';
import {Seesaw} from './party-art';
import {BalancePole, Barbell, CANNON_MOUTH, Cannon, HAT_TOP, HighStriker, MagicTable, Mallet, Plunger, ROPE_H, Ramp, RopePole, STRIKER_H, Smoke, Sparkle, Tent, Trampoline, UNI_SEAT, Unicycle} from './circus-art';

// CHAIN REACTION #7: the circus (2026-11-28). Back to the 2D engine of the hits (Paint,
// Fountain, Sandcastle), and LUDICROUS on purpose (user ask). Hook: "in 15 s a gorilla lands
// on this guy, find what starts it".
// Chain: magic trick -> rabbit -> trampoline -> tightrope walker -> seesaw -> barbell ->
// cannon -> human cannonball -> gorilla's unicycle -> ramp -> balloons -> THIS GUY.
// DECOY (S4): the clown slams the high-striker (loud DING) the instant the rabbit lands on the
// trampoline right next to him. The real start, 0.9 s earlier, is a SILENT magic trick.
// Pure function of world clock w (w = 0 when the countdown starts; negative during the hook).
const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
const MONO = '"Courier New", Courier, monospace';

const W = 1080;
const H = 1920;
const FLOOR = 470;
const SEARCH = 15;
const N_EXTRAS = 40;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const outQ = (x: number) => 1 - (1 - x) * (1 - x);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const pick = <T,>(arr: T[], r: number) => arr[Math.floor(r * arr.length) % arr.length];
const pop = (s: number, t0: number, d = 0.35) => (s < t0 ? 0 : 1 + 0.25 * Math.sin(clamp01((s - t0) / d) * Math.PI) * (1 - clamp01((s - t0) / d)));
const kAt = (y: number) => 1.35 + 0.8 * ((y - FLOOR) / 1100);
const mod = (a: number, n: number) => ((a % n) + n) % n;
type P = [number, number];
const arc = (a: P, b: P, u: number, h: number): P => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(clamp01(u) * Math.PI) * h];

/* ───────────── the chain (world-time) ───────────── */
const MAG: P = [150, 668];
const TABLE: P = [222, 674];
const TRAMP: P = [330, 628];
const CLOWN: P = [420, 664];
const STRIKER: P = [470, 652];
const POLE_L: P = [584, 782];
const POLE_R: P = [930, 782];
const ROPE_Y = POLE_L[1] - ROPE_H * kAt(POLE_L[1]);
const WALK: P = [740, ROPE_Y];
const SAW: P = [690, 846];
const SAW_K = 1.6;
const SAW_TILT0 = -18;
const SAW_TILT1 = 18;
const STRONG: P = [905, 880];
const CANNON: P = [930, 960];
const PLUNGE: P = [990, 972];
const UNI0: P = [380, 1020];
const RAMP: P = [800, 1120];
const VEND: P = [128, 1236];
const GRAB: P = [185, 1095]; // where the gorilla grabs the balloon bunch
const BUNCH: P = GRAB;
const GUY: P = [560, 1232];

const T_TRICK = 1.0;
const T_TRAMP = 2.1;
const T_DING = 2.35;
const T_HEAD = 3.2;
const T_FALL = 3.75;
const T_SAW = 4.15;
const T_PLUNGE = 5.15;
const T_FIRE = 5.45;
const T_RAM = 6.55;
const T_RAMP = 9.3;
const T_LAUNCH = 9.7;
const T_GRAB = 10.9;
const T_LOOK = 14.55;
const T_LAND = 15.0;

const kT = kAt(TABLE[1]) * 1.35;
const HAT_OPEN: P = [TABLE[0], TABLE[1] + HAT_TOP * kT];
const kTr = kAt(TRAMP[1]);
const TRAMP_BED: P = [TRAMP[0], TRAMP[1] - 18 * kTr];
const kW = kAt(POLE_L[1]);
const HEAD_W: P = [WALK[0], WALK[1] - 62 * kW];
const kS = kAt(SAW[1]);
const sawEnd = (tilt: number, d: -1 | 1): P => {
  const a = (tilt * Math.PI) / 180;
  const half = 70 * SAW_K * kS;
  const py = SAW[1] - 16 * SAW_K * kS;
  return [SAW[0] + Math.cos(a) * half * d, py + Math.sin(a) * half * d];
};
const kC = kAt(CANNON[1]);
const MOUTH: P = [CANNON[0] + CANNON_MOUTH[0] * kC, CANNON[1] + CANNON_MOUTH[1] * kC];
const kR = kAt(RAMP[1]);
const RAMP_TOP: P = [RAMP[0] + 56 * kR, RAMP[1] - 40 * kR];
const RAMP_FOOT: P = [RAMP[0] - 56 * kR, RAMP[1]];

const sawTilt = (w: number) => (w < T_SAW ? SAW_TILT0 : lerp(SAW_TILT0, SAW_TILT1, outQ(clamp01((w - T_SAW) / 0.12))) - Math.sin((w - T_SAW) * 30) * 3 * Math.exp(-(w - T_SAW) * 5));
/** the rabbit: in the hat -> pops out -> two hops -> trampoline -> sky-high -> walker's head -> jumps down, sits */
const rabbitAt = (w: number): {x: number; y: number; hop: number; show: boolean; face: 'happy' | 'shock'; spin: number} => {
  const b = {hop: 0, show: true, face: 'happy' as const, spin: 0};
  if (w < T_TRICK) return {...b, x: HAT_OPEN[0], y: HAT_OPEN[1] + 30, show: false};
  if (w < T_TRICK + 0.4) { const u = (w - T_TRICK) / 0.4; const [x, y] = arc(HAT_OPEN, [HAT_OPEN[0] + 40, HAT_OPEN[1] - 8], u, 90); return {...b, x, y}; }
  if (w < T_TRAMP) {
    const u = (w - T_TRICK - 0.4) / (T_TRAMP - T_TRICK - 0.4);
    const from: P = [HAT_OPEN[0] + 40, TABLE[1] + 6];
    const [x, y] = arc(from, TRAMP_BED, u, 0);
    return {...b, x, y: y - Math.abs(Math.sin(u * Math.PI * 2)) * 40, hop: (u * 2) % 1};
  }
  if (w < T_HEAD) { const u = (w - T_TRAMP) / (T_HEAD - T_TRAMP); const [x, y] = arc(TRAMP_BED, HEAD_W, u, 40); return {...b, x, y, face: 'shock' as never, spin: u * 360}; }
  if (w < T_FALL + 0.3) return {...b, x: HEAD_W[0] + Math.sin(w * 20) * 6 * clamp01((w - T_HEAD) / 0.3), y: HEAD_W[1] - 2, face: 'shock' as never};
  if (w < T_FALL + 1.0) { const u = (w - T_FALL - 0.3) / 0.7; const [x, y] = arc(HEAD_W, [800, 800], u, 40); return {...b, x, y, hop: u}; }
  return {...b, x: 800, y: 800};
};
/** tightrope walker: balancing -> rabbit on her head -> wobble -> falls onto the seesaw -> sits there dazed */
const walkerAt = (w: number): {x: number; y: number; rot: number; tilt: number; pose: Pose} => {
  const bal = Math.sin(w * 1.8) * 6;
  if (w < T_HEAD) return {x: WALK[0] + Math.sin(w * 0.5) * 20, y: WALK[1], rot: 0, tilt: bal, pose: {facing: 'front', bob: Math.sin(w * 2) * 0.6}};
  if (w < T_FALL) { const u = (w - T_HEAD) / (T_FALL - T_HEAD); return {x: WALK[0], y: WALK[1], rot: Math.sin(w * 14) * 14 * u, tilt: Math.sin(w * 14) * 30, pose: {facing: 'front', mouthO: true, alert: pop(w, T_HEAD)}}; }
  const land = sawEnd(SAW_TILT0, -1);
  if (w < T_SAW) { const u = (w - T_FALL) / (T_SAW - T_FALL); return {x: lerp(WALK[0], land[0] + 6, u), y: lerp(WALK[1], land[1] + 2, u * u), rot: -40 * u, tilt: 60 * u, pose: {facing: 'front', flail: w * 20, mouthO: true}}; }
  const e = sawEnd(sawTilt(w), -1);
  return {x: e[0] + 6, y: e[1] + 2, rot: 0, tilt: 0, pose: {facing: 'front', mouthO: true, flail: w < T_SAW + 0.8 ? w * 18 : undefined}};
};
/** barbell: on the seesaw's right end -> flies -> slams the plunger -> rests */
const barbellAt = (w: number): {x: number; y: number; spin: number} => {
  const rest = sawEnd(SAW_TILT0, 1);
  if (w < T_SAW + 0.05) { const e = sawEnd(sawTilt(w), 1); return {x: e[0] - 6, y: e[1] - 10, spin: sawTilt(w)}; }
  const top: P = [PLUNGE[0], PLUNGE[1] - 34 * kAt(PLUNGE[1])];
  if (w < T_PLUNGE) { const u = (w - T_SAW - 0.05) / (T_PLUNGE - T_SAW - 0.05); const [x, y] = arc([rest[0] - 6, rest[1] - 10], top, u, 260); return {x, y, spin: u * 720}; }
  return {x: top[0], y: top[1] + 10 * clamp01((w - T_PLUNGE) / 0.15), spin: 0};
};
/** human cannonball: helmet peeking out of the cannon -> BOOM -> flies -> rams the unicycle -> dazed */
const cannonballAt = (w: number): {x: number; y: number; rot: number; inside: boolean} => {
  if (w < T_FIRE) return {x: MOUTH[0] + 6, y: MOUTH[1] + 6, rot: -64, inside: true};
  const hit: P = [gorillaAt(T_RAM).x + 26, UNI0[1] - 10];
  if (w < T_RAM) { const u = (w - T_FIRE) / (T_RAM - T_FIRE); const [x, y] = arc(MOUTH, hit, u, 220); return {x, y, rot: -64 - u * 40, inside: false}; }
  const u = clamp01((w - T_RAM) / 0.5);
  return {x: lerp(hit[0], hit[0] + 60, outQ(u)), y: lerp(hit[1], UNI0[1] + 14, u), rot: lerp(-104, -90, u), inside: false};
};
/** gorilla on a unicycle: little circles -> rammed -> wild zig-zag -> up the ramp -> launched -> grabs the balloons -> floats down onto the guy */
function gorillaAt(w: number): {x: number; y: number; rot: number; uni: boolean; spin: number; face: 'happy' | 'angry' | 'hurt'; balloons: boolean; sit: number} {
  const base = {rot: 0, uni: true, spin: 0, face: 'happy' as const, balloons: false, sit: 0};
  if (w < T_RAM) return {...base, x: UNI0[0] + Math.sin(w * 1.1) * 28, y: UNI0[1] + Math.cos(w * 1.1) * 8, spin: w * 2, rot: Math.sin(w * 2.2) * 5};
  const z0: P = [UNI0[0] + Math.sin(T_RAM * 1.1) * 28, UNI0[1] + Math.cos(T_RAM * 1.1) * 8];
  if (w < T_RAMP) {
    const u = (w - T_RAM) / (T_RAMP - T_RAM);
    return {...base, x: lerp(z0[0], RAMP_FOOT[0], u) + Math.sin(u * Math.PI * 3) * 70 * (1 - u), y: lerp(z0[1], RAMP_FOOT[1], u) + Math.sin(u * Math.PI * 4) * 22, spin: w * 9, rot: Math.sin(w * 9) * 14, face: 'hurt' as never};
  }
  if (w < T_LAUNCH) { const u = (w - T_RAMP) / (T_LAUNCH - T_RAMP); return {...base, x: lerp(RAMP_FOOT[0], RAMP_TOP[0], u), y: lerp(RAMP_FOOT[1], RAMP_TOP[1], u), spin: w * 12, rot: -18 * u, face: 'hurt' as never}; }
  const grab: P = GRAB;
  if (w < T_GRAB) { const u = (w - T_LAUNCH) / (T_GRAB - T_LAUNCH); const [x, y] = arc(RAMP_TOP, grab, u, 480); return {...base, x, y, uni: false, rot: -18 - u * 340, face: 'hurt' as never}; }
  const land: P = [GUY[0] + 4, GUY[1] - 6];
  if (w < T_LAND) { const u = (w - T_GRAB) / (T_LAND - T_GRAB); return {...base, x: lerp(grab[0], land[0], u) + Math.sin(u * Math.PI * 3) * 26, y: lerp(grab[1], land[1], u * u * 0.6 + u * 0.4), uni: false, rot: Math.sin(w * 3) * 8, balloons: true}; }
  return {...base, x: land[0], y: land[1], uni: false, face: 'happy' as never, sit: 1, balloons: w < T_LAND + 0.6};
}
const plungerDown = (w: number) => clamp01((w - T_PLUNGE) / 0.12);

const LOOK_MAG: Look = {shirt: '#1b1b22', pants: '#1b1b22', skin: '#f1c9a5', hair: '#1b1b22', hairStyle: 0};
const LOOK_CLOWN: Look = {shirt: '#ffd23f', pants: '#3fa7ff', skin: '#f6e2d0', hair: '#ff6a1f', hairStyle: 1};
const LOOK_WALK: Look = {shirt: '#ff6fd8', pants: '#ff6fd8', skin: '#d9a47c', hair: '#5a3a24', hairStyle: 3};
const LOOK_STRONG: Look = {shirt: '#d6293a', pants: '#1b1b22', skin: '#c98e64', hair: '#1b1b22', hairStyle: 2};
const LOOK_BALL: Look = {shirt: '#f4f1ea', pants: '#d6293a', skin: '#e2b48c', hair: '#5a3a24', hairStyle: 0, hat: 'cap', hatCol: '#d6293a'};
const LOOK_VEND: Look = {shirt: '#2fb5a4', pants: '#2a3a5a', skin: '#a86e45', hair: '#1b1b22', hairStyle: 3};
const LOOK_GUY: Look = {shirt: '#7be07b', pants: '#2a3a5a', skin: '#f3d6bd', hair: '#c98f3a', hairStyle: 0};
const LOOK_JUG: Look = {shirt: '#b45cff', pants: '#1b1b22', skin: '#f1c9a5', hair: '#1b1b22', hairStyle: 0};
const BCOLS = ['#ff4f5e', '#ffd23f', '#3fa7ff', '#7be07b', '#ff9fc8', '#b45cff', '#ff9a1f', '#2fd5a4', '#ff4f5e'];

type Ent = {x: number; y: number; key: string; el: React.ReactNode; sc?: number};

/* ───────────── crowd ───────────── */
const KEEP_OUT: [number, number, number][] = (() => {
  const k: [number, number, number][] = [
    [MAG[0], MAG[1], 50], [TABLE[0], TABLE[1], 45], [TRAMP[0], TRAMP[1], 70], [CLOWN[0], CLOWN[1], 45], [STRIKER[0], STRIKER[1], 40], [POLE_L[0], POLE_L[1], 30], [POLE_R[0], POLE_R[1], 30],
    [SAW[0], SAW[1], 140], [STRONG[0], STRONG[1], 45], [CANNON[0], CANNON[1], 80], [PLUNGE[0], PLUNGE[1], 40], [UNI0[0], UNI0[1], 90], [RAMP[0], RAMP[1], 100],
    [VEND[0], VEND[1], 50], [GUY[0], GUY[1], 70], [470, 760, 60], [1000, 1190, 50],
  ];
  for (let u = 0; u <= 1; u += 0.1) { const g = gorillaAt(lerp(T_RAM, T_RAMP, u)); k.push([g.x, g.y, 70]); }
  for (let u = 0; u <= 1; u += 0.1) { const g = gorillaAt(lerp(T_GRAB, T_LAND, u)); k.push([g.x, g.y + 60, 70]); }
  for (let u = 0; u <= 1; u += 0.1) { const c = cannonballAt(lerp(T_FIRE, T_RAM, u)); k.push([c.x, c.y + 120, 40]); }
  return k;
})();
type Extra = {look: Look; x: number; y: number; facing: 'front' | 'back' | 'side'; flip: boolean; phone: boolean; kid: boolean};
const EXTRAS: Extra[] = (() => {
  const out: Extra[] = [];
  for (let c = 0; c < 8000 && out.length < N_EXTRAS; c++) {
    const x = 30 + rnd(c * 7.13 + 900) * 1020;
    const y = FLOOR + 30 + rnd(c * 3.71 + 900.5) * 1150;
    const k = kAt(y);
    const i = out.length;
    const r = (j: number) => rnd(i * 19.3 + j * 3.7 + 700);
    if (KEEP_OUT.some(([px, py, rr]) => Math.hypot(px - x, (py - y) * 1.3) < rr + 10 * k)) continue;
    if (out.some((o) => Math.hypot(o.x - x, (o.y - y) * 1.6) < 58 * k)) continue;
    const look: Look = {shirt: pick(SHIRTS, r(1)), pants: pick(PANTS, r(2)), skin: pick(SKINS, r(3)), hair: pick(HAIRS, r(4)), hairStyle: (Math.floor(r(5) * 4) % 4) as 0 | 1 | 2 | 3,
      hat: r(6) < 0.2 ? 'cap' : null, hatCol: pick(['#f4f1ea', '#ff4f5e', '#2f4a6a', '#ffd23f'], r(7)), shades: r(10) < 0.2, bag: r(13) < 0.15 ? 'tote' : null, bagCol: pick(['#5a3a24', '#2f4a6a'], r(11))};
    const fr = r(14);
    out.push({look, x, y, facing: fr < 0.6 ? 'front' : fr < 0.8 ? 'back' : 'side', flip: r(17) < 0.5, phone: r(18) < 0.2, kid: r(19) < 0.25});
  }
  return out;
})();
const extrasAt = (w: number): Ent[] => EXTRAS.map((e, i): Ent => {
  const shocked = w >= T_LAND + 0.1 + (i % 5) * 0.06 && Math.hypot(e.x - GUY[0], e.y - GUY[1]) < 520;
  const cheer = w >= T_FIRE && w < T_FIRE + 1.2 && (i % 3 === 0);
  const p: Pose = shocked ? {facing: 'front', mouthO: true} : cheer ? {facing: 'front', flail: w * 14 + i, mouthO: true}
    : {facing: e.facing, flip: e.flip, phone: e.phone && e.facing !== 'back' ? 1 : 0, bob: Math.sin(w * 1.6 + i) * 0.5};
  return {x: e.x, y: e.y, key: `e${i}`, sc: e.kid ? 0.72 : 1, el: <Person L={e.look} p={p} />};
});

/* ───────────── the circus set ───────────── */
const Set: React.FC<{w: number}> = ({w}) => (
  <>
    <defs>
      <linearGradient id="circ-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6ec6ff" /><stop offset="1" stopColor="#d4f0ff" /></linearGradient>
      <filter id="ink-outline" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="16" result="d" /><feFlood floodColor="#1b1b22" /><feComposite in2="d" operator="in" result="o" /><feMerge><feMergeNode in="o" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      <radialGradient id="circ-ring" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stopColor="#f0d49a" /><stop offset="1" stopColor="#d9b06a" /></radialGradient>
    </defs>
    <rect x={-400} y={0} width={W + 800} height={FLOOR + 10} fill="url(#circ-sky)" />
    {[[860, 300, 1.1], [200, 380, 0.8]].map(([x, y, s], k) => (
      <g key={k} transform={`translate(${x + Math.sin(w * 0.05 + k) * 6} ${y}) scale(${s})`} opacity={0.92}>
        <ellipse cx={0} cy={0} rx={60} ry={20} fill="#fff" /><ellipse cx={-26} cy={-12} rx={30} ry={18} fill="#fff" /><ellipse cx={22} cy={-14} rx={34} ry={22} fill="#fff" />
      </g>
    ))}
    <Tent x={540} y={FLOOR + 8} w={1180} h={330} flag={w} />
    {/* grass + the sawdust ring */}
    <rect x={-400} y={FLOOR + 8} width={W + 800} height={H} fill="#7cc26a" />
    {Array.from({length: 90}).map((_, k) => <rect key={k} x={rnd(k * 5.1) * W} y={FLOOR + 20 + rnd(k * 2.3 + 1) * (H - FLOOR)} width={3} height={8} fill="#5fa84f" opacity={0.6} />)}
    <ellipse cx={540} cy={890} rx={580} ry={420} fill="url(#circ-ring)" />
    <ellipse cx={540} cy={890} rx={580} ry={420} fill="none" stroke="#d6293a" strokeWidth={14} />
    <ellipse cx={540} cy={890} rx={580} ry={420} fill="none" stroke="#f4f1ea" strokeWidth={14} strokeDasharray="40 40" />
    {Array.from({length: 60}).map((_, k) => <ellipse key={k} cx={100 + rnd(k * 3.3) * 880} cy={540 + rnd(k * 1.7) * 700} rx={3} ry={1.2} fill="#c49a58" opacity={0.6} />)}
  </>
);

/* ───────────── composition ───────────── */
export const ChainCircus: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const plan = buildPlan(ep, timing);
  const T = (k: string) => at(plan, k);
  const LS = plan.lineStarts;
  const li = lineAt(plan, s);

  // ── s -> world clock
  const tGo = plan.lineEnds[0] + 0.05;
  const tLate = T('late');
  const tRw = T('rewind');
  const AFTER = 15.6;
  const W2 = 11.0;
  const wAt = (t: number): number => {
    if (t < tRw) return Math.min(SEARCH + (t - tGo - SEARCH) * 0.3, t - tGo);
    if (t < LS[2]) return lerp(SEARCH + 0.3, W2, ease(clamp01((t - tRw) / (LS[2] - tRw))));
    const seg = (t0: number, w0: number, rate: number, blendFrom?: number) => {
      const v = w0 + (t - t0) * rate;
      return blendFrom === undefined || t > t0 + 0.35 ? v : lerp(blendFrom, v, ease((t - t0) / 0.35));
    };
    if (li === 2) return t < T('l9') - 0.2 ? seg(LS[2], W2, 1.0) : seg(T('l9') - 0.2, 9.2, 0.75, W2 + (T('l9') - 0.2 - LS[2]));
    if (li === 3) return seg(LS[3], 5.75, 0.62, 9.2 + (LS[3] - T('l9') + 0.2) * 0.75);
    if (li === 4) return seg(LS[4], 4.6, 0.55, 5.75 + (LS[4] - LS[3]) * 0.62);
    if (li === 5) return seg(LS[5], 3.45, 0.5, 4.6 + (LS[5] - LS[4]) * 0.55);
    if (li === 6) return seg(LS[6], 1.75, 0.6, 3.45 + (LS[6] - LS[5]) * 0.5);
    if (li === 7) return t < T('nope') ? seg(LS[7], 1.95, 0.22, 1.75 + (LS[7] - LS[6]) * 0.6) : 1.95 + (T('nope') - LS[7]) * 0.22;
    if (li === 8) return seg(LS[8], 0.55, 0.42, 1.95 + (T('nope') - LS[7]) * 0.22);
    if (li === 9) return t < LS[9] + 0.5 ? lerp(0.55 + (LS[9] - LS[8]) * 0.42, AFTER, ease((t - LS[9]) / 0.5)) : AFTER;
    return AFTER;
  };
  const w = wAt(s);
  const searching = s >= tGo && s < tGo + SEARCH;
  const frozen = (s >= tGo + SEARCH && s < tRw) || li === 9;
  const rewinding = (s >= tRw && s < LS[2]) || (li === 9 && s < LS[9] + 0.5);
  const gag = li === 10 ? s - T('abra') : -1; // "Abracadabra": he does it AGAIN

  // ── director (the search is ONE static wide shot)
  const shots: Shot[] = [];
  const shot = (t: number, blend: number, c: Partial<Shot>) => shots.push({t, blend, x: 540, y: 960, z: 1, r: 0, ...c});
  shot(0, 0.01, {x: 540, y: 1000, z: 1.05});
  shot(tGo - 0.3, 0.6, {x: 540, y: 960, z: 1.0});
  shot(tGo + T_LAND - 0.1, 0.12, {x: GUY[0], y: GUY[1] - 120, z: 1.6});
  shot(tLate, 0.5, {x: 540, y: 960, z: 1.0});
  const foc = (t: number, blend: number, x: number, y: number, z: number) => shot(t, blend, {x, y, z});
  foc(LS[2], 0.6, 470, 1010, 1.25);
  foc(T('l9') - 0.2, 0.5, 700, 1060, 1.5);
  foc(LS[3] - 0.1, 0.6, 640, 1020, 1.35);
  foc(LS[4] - 0.1, 0.6, 900, 980, 1.6);
  foc(LS[5] - 0.1, 0.6, 720, 790, 1.5);
  foc(LS[6] - 0.1, 0.6, 480, 680, 1.45);
  foc(LS[7] - 0.1, 0.6, 400, 690, 1.9);
  foc(LS[8] - 0.1, 0.5, 190, 700, 2.4);
  foc(LS[9] - 0.1, 0.8, 540, 960, 1.0);
  foc(LS[10] - 0.05, 0.45, 180, 700, 2.4);
  shots.sort((a, b) => a.t - b.t);
  const cam = camAt(shots, s);
  const kick = (t0: number, amp: number, decay: number) => (s >= t0 ? amp * Math.exp(-(s - t0) * decay) : 0);
  const shake = kick(tGo + T_LAND, 18, 6) + kick(tGo + T_FIRE, 6, 8) + kick(T('ten'), 6, 8) + kick(T('nope'), 5, 9);
  const shx = Math.sin(frame * 2.3) * shake;
  const shy = Math.cos(frame * 2.9) * shake;
  const camStyle: React.CSSProperties = {position: 'absolute', inset: 0, transformOrigin: `${cam.x}px ${cam.y}px`,
    transform: `translate(${540 - cam.x + shx}px, ${960 - cam.y + shy}px) scale(${cam.z})`};
  const toScreen = (x: number, y: number): P => [540 + (x - cam.x) * cam.z + shx, 960 + (y - cam.y) * cam.z + shy];

  // ── the chain actors
  const trick = w >= T_TRICK - 0.25 && w < T_TRICK + 0.35;
  const magician: Ent = {x: MAG[0], y: MAG[1], key: 'mag', el: (
    <g>
      <Person L={LOOK_MAG} p={{facing: 'side', reach: trick ? 1 : 0.15, bob: Math.sin(w * 2) * 0.5}} />
      <rect x={-8} y={-74} width={16} height={14} fill="#1b1b22" /><rect x={-12} y={-61} width={24} height={3} rx={1} fill="#1b1b22" />
      <g transform={`translate(${trick ? 30 : 12} ${trick ? -36 : -24}) rotate(${trick ? -10 : 40})`}><rect x={0} y={-1.6} width={20} height={3.2} fill="#1b1b22" /><rect x={16} y={-1.6} width={4} height={3.2} fill="#fff" /></g>
    </g>
  )};
  const table: Ent = {x: TABLE[0], y: TABLE[1], key: 'table', sc: 1.35, el: <MagicTable wobble={w >= T_TRICK && w < T_TRICK + 0.6 ? Math.sin(w * 40) * (T_TRICK + 0.6 - w) * 2 : 0} />};
  const rb = rabbitAt(w);
  const kRb = kAt(Math.max(rb.y, 700)) * 0.24;
  const rabbitEl = rb.show ? (
    <g filter="url(#ink-outline)" transform={`translate(${rb.x} ${rb.y}) rotate(${rb.spin}) scale(${kRb}) translate(-200 -380)`}><Rabbit i={2} hop={rb.hop} face={rb.face as never} /></g>
  ) : null;
  const trampDip = w >= T_TRAMP - 0.08 && w < T_TRAMP + 0.45 ? Math.sin(clamp01((w - T_TRAMP + 0.08) / 0.53) * Math.PI) * 1.6 : 0;
  const tramp: Ent = {x: TRAMP[0], y: TRAMP[1], key: 'tramp', el: <Trampoline dip={trampDip} />};
  // decoy: the clown smashes the high-striker as the rabbit lands next door
  const swing = w < T_TRAMP - 0.35 ? -150 + Math.sin(w * 2) * 6 : w < T_TRAMP - 0.05 ? lerp(-150, 40, ease((w - T_TRAMP + 0.35) / 0.3)) : w < T_TRAMP + 1.1 ? 40 : lerp(40, -150, clamp01((w - T_TRAMP - 1.1) / 0.8));
  const puck = w < T_TRAMP - 0.02 ? 0 : w < T_DING ? outQ((w - T_TRAMP + 0.02) / (T_DING - T_TRAMP + 0.02)) : w < T_DING + 1.0 ? 1 - clamp01((w - T_DING - 0.6) / 0.4) : 0;
  const clown: Ent = {x: CLOWN[0], y: CLOWN[1], key: 'clown', el: (
    <g>
      <Person L={LOOK_CLOWN} p={{facing: 'side', reach: 0.6, mouthO: w > T_DING && w < 2.8, bob: Math.sin(w * 3) * 0.8}} />
      <circle cx={10} cy={-46} r={3.2} fill="#ff2a3a" />
      <g transform="translate(16 -34)"><Mallet swing={swing} /></g>
    </g>
  )};
  const striker: Ent = {x: STRIKER[0], y: STRIKER[1], key: 'strk', el: <HighStriker puck={puck} ring={w >= T_DING && w < T_DING + 0.5 ? (w - T_DING) / 0.5 : 0} />};
  const wk = walkerAt(w);
  const walker: Ent = {x: wk.x, y: wk.y, key: 'walk', el: (
    <g transform={`rotate(${wk.rot})`}>
      <Person L={LOOK_WALK} p={wk.pose} />
      {w < T_SAW ? <g transform="translate(0 -30)"><BalancePole tilt={wk.tilt} /></g> : null}
    </g>
  )};
  const tilt = sawTilt(w);
  const seesaw: Ent = {x: SAW[0], y: SAW[1], key: 'saw', sc: SAW_K, el: <Seesaw tilt={tilt} />};
  const bb = barbellAt(w);
  const strong: Ent = {x: STRONG[0], y: STRONG[1], key: 'strong', el: (
    <Person L={LOOK_STRONG} p={w < T_SAW ? {facing: 'front', reach: 0, bob: Math.sin(w * 2) * 0.5} : {facing: 'front', mouthO: true, flail: w < T_SAW + 1.4 ? w * 16 : undefined, alert: pop(w, T_SAW + 0.1)}} />
  )};
  const cannon: Ent = {x: CANNON[0], y: CANNON[1], key: 'cannon', el: <Cannon recoil={w >= T_FIRE ? Math.exp(-(w - T_FIRE) * 6) : 0} />};
  const plunger: Ent = {x: PLUNGE[0], y: PLUNGE[1], key: 'plunge', el: <Plunger down={plungerDown(w)} />};
  const cb = cannonballAt(w);
  const g = gorillaAt(w);
  const kG = kAt(Math.max(g.y, 900));
  const gorillaEl = (
    <g transform={`translate(${g.x} ${g.y}) scale(${kG})`}>
      {g.balloons ? (
        <g>
          {BCOLS.map((c, i) => {
            const a = (i / BCOLS.length) * Math.PI * 2;
            const bx = Math.cos(a) * 22 + Math.sin(w * 2 + i) * 2;
            const by = -150 - (i % 3) * 14 + Math.sin(a) * 10 - (g.sit ? (w - T_LAND) * 300 : 0);
            return <g key={i}><line x1={6} y1={-60} x2={bx} y2={by + 14} stroke="#fff" strokeWidth={0.8} /><Balloon x={bx} y={by} r={12} color={c} /></g>;
          })}
        </g>
      ) : null}
      <g transform={`rotate(${g.rot} 0 -20)`}>
        {g.uni ? <Unicycle spin={g.spin} /> : null}
        <g transform={`translate(${-200 * 0.2} ${(g.uni ? UNI_SEAT : 0) - 378 * 0.2 + (g.sit ? 18 : 0)}) scale(0.2)`}>
          <Gorilla face={g.face as never} t={w} beat={g.sit ? 1 : 0} />
        </g>
      </g>
    </g>
  );
  const vendor: Ent = {x: VEND[0], y: VEND[1], key: 'vend', el: (
    <Person L={LOOK_VEND} p={w < T_GRAB ? {facing: 'front', reach: 0.3, bob: Math.sin(w * 1.5) * 0.4} : {facing: 'front', mouthO: true, flail: w < T_GRAB + 1.5 ? w * 16 : undefined, alert: pop(w, T_GRAB)}} />
  )};
  const bunchEl = w < T_GRAB ? (() => {
    const gk = kAt(Math.max(GRAB[1], 900));
    const hand: P = [VEND[0] + 10, VEND[1] - 40 * kAt(VEND[1])];
    return (
      <g>
        {BCOLS.map((c, i) => {
          const a = (i / BCOLS.length) * Math.PI * 2;
          const bx = GRAB[0] + (Math.cos(a) * 22 + Math.sin(w * 1.8 + i) * 2) * gk;
          const by = GRAB[1] + (-150 - (i % 3) * 14 + Math.sin(a) * 10) * gk;
          return <g key={i}><line x1={hand[0]} y1={hand[1]} x2={bx} y2={by + 14 * gk} stroke="#fff" strokeWidth={1.2} /><Balloon x={bx} y={by} r={12 * gk} color={c} /></g>;
        })}
      </g>
    );
  })() : null;
  const squashed = w >= T_LAND;
  const guy: Ent = {x: GUY[0], y: GUY[1], key: 'guy', el: squashed ? (
    <g transform="rotate(90) translate(0 6)"><Person L={LOOK_GUY} p={{facing: 'front', mouthO: true}} /></g>
  ) : (
    <Person L={LOOK_GUY} p={w < T_LOOK ? {facing: 'front', phone: 1, bob: Math.sin(w * 1.4) * 0.4} : {facing: 'front', mouthO: true, alert: pop(w, T_LOOK)}} />
  )};
  // decoy 2: a juggler who never stops
  const juggler: Ent = {x: 1000, y: 1190, key: 'jug', el: (
    <g>
      <Person L={LOOK_JUG} p={{facing: 'front', reach: 0.5, bob: Math.sin(w * 6) * 0.6}} />
      {[0, 1, 2].map((i) => { const u = mod(w * 1.4 + i / 3, 1); return <circle key={i} cx={-18 + u * 36} cy={-40 - Math.sin(u * Math.PI) * 50} r={4} fill={['#ff4f5e', '#ffd23f', '#3fa7ff'][i]} stroke="#1b1b22" strokeWidth={1} />; })}
    </g>
  )};

  const hw = 540 / cam.z + 200;
  const hh = 960 / cam.z + 200;
  const ents: Ent[] = [...extrasAt(w), magician, table, tramp, clown, striker, walker, seesaw, strong, cannon, plunger, vendor, guy, juggler,
    {x: POLE_L[0], y: POLE_L[1], key: 'pl', el: <RopePole />}, {x: POLE_R[0], y: POLE_R[1], key: 'pr', el: <RopePole />}, {x: RAMP[0], y: RAMP[1], key: 'ramp', el: <Ramp />}]
    .filter((e) => Math.abs(e.x - cam.x) < hw && e.y > cam.y - hh && e.y - 400 < cam.y + hh)
    .sort((a, b) => a.y - b.y);

  // ── labelled boxes (world rect -> screen)
  const box = (r: [number, number, number, number], label: string, col: string, t0: number, t1: number, key: string, x?: boolean) => {
    if (s < t0 || s >= t1) return null;
    const [sx0, sy0] = toScreen(r[0], r[1]);
    const [sx1, sy1] = toScreen(r[2], r[3]);
    const fs = Math.max(28, Math.min(44, 16 * cam.z));
    return (
      <div key={key} style={{position: 'absolute', left: sx0, top: sy0, width: sx1 - sx0, height: sy1 - sy0, border: `${Math.max(5, cam.z * 2.4)}px solid ${col}`,
        borderRadius: 10, transform: `scale(${pop(s, t0, 0.3)})`, boxShadow: '0 0 0 3px rgba(0,0,0,.35)'}}>
        <div style={{position: 'absolute', left: '50%', bottom: '100%', transform: 'translate(-50%, -6px)', background: col, color: '#111', fontFamily: heavy, fontWeight: 900,
          fontSize: fs, padding: '2px 12px', borderRadius: 6, whiteSpace: 'nowrap', textDecoration: x ? 'line-through' : undefined}}>{label}</div>
        {x ? <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          <path d="M 8 8 L 92 92 M 92 8 L 8 92" stroke="#ff2a3a" strokeWidth={14} strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{strokeWidth: 14}} />
        </svg> : null}
      </div>
    );
  };
  const LINKS: Array<[string, string, string]> = [
    ['MAGIC TRICK', 'l1', '#b45cff'], ['TRAMPOLINE', 'l2', '#3fa7ff'], ['TIGHTROPE', 'l3', '#ff6fd8'], ['SEESAW', 'l4', '#ffd23f'], ['BARBELL', 'l5', '#c9ced8'],
    ['CANNON', 'l6', '#ff4f5e'], ['CANNONBALL', 'l7', '#f4f1ea'], ['UNICYCLE', 'l8', '#ff9a1f'], ['RAMP', 'l9', '#e0a86a'], ['BALLOONS', 'l10', '#7be07b'],
  ];
  const ends: Record<string, number> = {l10: T('l9'), l9: LS[3], l8: LS[4], l7: LS[4], l6: LS[5], l5: LS[5], l4: LS[6], l3: LS[6], l2: LS[7], l1: LS[9]};
  const R = (c: P, rx: number, ry: number, dy = 0): [number, number, number, number] => [c[0] - rx, c[1] - ry + dy, c[0] + rx, c[1] + ry + dy];
  const kGx = kG;
  const rects: Record<string, [number, number, number, number]> = {
    l10: R([g.x, g.y], 50 * kGx, 70 * kGx, -110 * kGx),
    l9: R([RAMP[0], RAMP[1]], 70 * kR, 34 * kR, -20 * kR),
    l8: R([g.x, g.y], 34 * kGx, 54 * kGx, -50 * kGx),
    l7: R([cb.x, cb.y], 38, 38, -20),
    l6: R([CANNON[0] - 20, CANNON[1]], 64 * kC, 40 * kC, -34 * kC),
    l5: R([bb.x, bb.y], 40, 26),
    l4: R([SAW[0], SAW[1]], 120 * kS, 36 * kS, -26 * kS),
    l3: R([wk.x, wk.y], 30, 50, -30),
    l2: R([TRAMP[0], TRAMP[1]], 48 * kTr, 26 * kTr, -14 * kTr),
    l1: R([TABLE[0] - 20, TABLE[1]], 54 * kT, 50 * kT, -40 * kT),
  };
  const tNope = T('nope');
  const boxes = [
    ...LINKS.map(([name, kind, col], i) => box(rects[kind], `${i + 1} · ${name}`, col, T(kind), ends[kind], kind)),
    box(R([rb.x, rb.y], 30, 30, -24), 'RABBIT', '#f4f1ea', T('rab'), LS[7], 'rab'),
    box(R([CLOWN[0] + 14, CLOWN[1]], 44, 80, -60), 'CLOWN?', '#ffd23f', T('clown'), tNope, 'clown'),
    box(R([CLOWN[0] + 14, CLOWN[1]], 44, 80, -60), 'CLOWN', '#ffd23f', tNope, LS[8], 'clownx', true),
    box(R([TABLE[0] - 20, TABLE[1]], 60 * kT, 56 * kT, -40 * kT), 'IT STARTED HERE', '#b45cff', T('here'), LS[9], 'here'),
  ];

  // ── the chain map: 10 numbered stops trick -> guy
  const STOPS: P[] = [[TABLE[0], TABLE[1] - 60], [TRAMP[0], TRAMP[1] - 20], [WALK[0], WALK[1] - 40], sawEnd(SAW_TILT1, -1), [PLUNGE[0], PLUNGE[1] - 50], [MOUTH[0], MOUTH[1]],
    [UNI0[0] + 40, UNI0[1] - 50], [RAMP_TOP[0], RAMP_TOP[1]], [BUNCH[0] + 20, BUNCH[1]], [GUY[0], GUY[1] - 40]];
  const MAPD = 1.5;
  const mapK = li === 9 ? clamp01((s - T('map')) / MAPD) : 0;
  const ringK = li === 9 ? clamp01((s - T('map') - MAPD - 0.05) / 0.4) : 0;
  const chainMap = mapK > 0 ? (() => {
    const pts = STOPS.map(([x, y]) => toScreen(x, y));
    const segs = pts.slice(1).map((p, i) => [pts[i], p] as const);
    const lens = segs.map(([a, c]) => Math.hypot(c[0] - a[0], c[1] - a[1]));
    const total = lens.reduce((a, c) => a + c, 0);
    let left = total * mapK;
    const a1 = pts[0];
    return (
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {segs.map(([a, c], i) => {
          const f = clamp01(left / lens[i]);
          left -= lens[i];
          return f > 0 ? <line key={i} x1={a[0]} y1={a[1]} x2={lerp(a[0], c[0], f)} y2={lerp(a[1], c[1], f)} stroke="#fff" strokeWidth={9} strokeDasharray="20 13" strokeLinecap="round" /> : null;
        })}
        {ringK > 0 ? <circle cx={a1[0]} cy={a1[1]} r={30 + 26 * ringK + 6 * Math.sin(s * 9)} fill="none" stroke="#ff4f5e" strokeWidth={8} opacity={0.9} /> : null}
        {pts.map(([x, y], i) => (mapK * 9 >= i - 0.01 ? (
          <g key={i} transform={`translate(${x} ${y}) scale(${pop(s, T('map') + (i / 9) * MAPD, 0.3)})`}>
            <circle r={30} fill={LINKS[i][2]} stroke="#111" strokeWidth={6} />
            <text y={12} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={i === 9 ? 30 : 36} fill="#111">{i + 1}</text>
          </g>
        ) : null))}
      </svg>
    );
  })() : null;

  // ── UI card
  const left = Math.max(0, SEARCH - Math.max(0, s - tGo));
  const secs = Math.ceil(left - 1e-6);
  const urgent = searching && secs <= 3;
  const timerK = searching ? left / SEARCH : s < tGo ? 1 : 0;
  const before = s < tGo + SEARCH;
  const latest = LINKS.map(([n, k, c], i) => ({n, k, c, i, t: T(k)})).filter((x) => s >= x.t).sort((a, b) => b.t - a.t)[0];
  const found = LINKS.filter(([, k]) => s >= T(k)).length;
  const header = before ? 'CHAIN REACTION · 10 LINKS' : rewinding && li < 2 ? '◀◀ REWINDING' : li < 2 ? 'TIME’S UP' : li >= 2 && li <= 6 ? `TRACING IT BACK · ${found}/10` : li === 7 ? 'THE TWIST' : li === 8 ? 'IT STARTED HERE' : 'THE WHOLE CHAIN';
  const bottom = li === 7 ? (s >= tNope ? <span style={{color: '#d6293a'}}>NOT THE CLOWN</span> : <span>THE CLOWN?</span>)
    : li === 8 ? <span style={{color: '#7a3ab0'}}>1 · MAGIC TRICK</span>
      : li >= 9 ? <span>MAGIC TRICK → THIS GUY</span> : latest ? `${latest.i + 1} · ${latest.n}` : '???';
  const card = (
    <div style={{position: 'absolute', left: 120, top: 236, width: 840, height: 176, background: '#f4f1ea', borderRadius: 14, boxShadow: '0 10px 0 rgba(0,0,0,.3)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 840, height: 46, background: before ? '#5a1e2a' : '#1e2a44', display: 'flex', alignItems: 'center', padding: '0 18px', boxSizing: 'border-box', gap: 12}}>
        <div style={{width: 16, height: 16, borderRadius: 8, background: before ? '#ff4f5e' : '#ffd23f'}} />
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 26, letterSpacing: 4, color: '#f4f1ea'}}>{header}</span>
      </div>
      {li < 2 ? (
        <>
          <div style={{position: 'absolute', left: 26, top: 62, width: 640, fontFamily: heavy, fontWeight: 900, fontSize: 50, lineHeight: 1.05, color: before ? '#1b1b22' : '#d6293a'}}>
            {before ? 'WHAT STARTS IT?' : 'TOO LATE!'}
          </div>
          <div style={{position: 'absolute', left: 28, top: 126, fontFamily: MONO, fontWeight: 900, fontSize: 28, color: '#5a6070'}}>{before ? 'DON’T BLINK' : 'LET’S RUN IT BACKWARDS'}</div>
          <svg width={150} height={150} style={{position: 'absolute', left: 676, top: 36}}>
            <circle cx={75} cy={75} r={56} fill={urgent ? '#ffe0e0' : '#fff'} stroke="#d8d2c4" strokeWidth={12} />
            <circle cx={75} cy={75} r={56} fill="none" stroke={urgent ? '#ff4f5e' : '#2a8a5a'} strokeWidth={12} strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 56 * timerK} 999`} transform="rotate(-90 75 75)" />
            <text x={75} y={93} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={before ? 54 : 34} fill={urgent ? '#d6293a' : '#1b1b22'}>{before ? secs : '0'}</text>
          </svg>
        </>
      ) : (
        <>
          {LINKS.map(([, kind, col], i) => {
            const on = s >= T(kind);
            const nextOn = i < 9 && s >= T(LINKS[i + 1][1]);
            return (
              <div key={kind} style={{position: 'absolute', left: 16 + i * 82, top: 58, width: 66, height: 56}}>
                {i < 9 ? <div style={{position: 'absolute', left: 48, top: 23, width: 52, height: 6, background: on && nextOn ? '#1b1b22' : '#d8d2c4'}} /> : null}
                <div style={{position: 'absolute', left: 6, top: 0, width: 54, height: 54, borderRadius: 27, background: on ? col : '#e2ddd2', border: '5px solid #1b1b22', boxSizing: 'border-box',
                  fontFamily: heavy, fontWeight: 900, fontSize: i === 9 ? 24 : 28, lineHeight: '44px', textAlign: 'center', color: on ? '#111' : '#aaa39a', transform: `scale(${on ? pop(s, T(kind)) : 1})`}}>{i + 1}</div>
              </div>
            );
          })}
          <div style={{position: 'absolute', left: 0, top: 122, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 38, color: '#1b1b22',
            transform: latest ? `scale(${pop(s, li === 7 && s >= tNope ? tNope : latest.t, 0.3)})` : undefined}}>{bottom}</div>
        </>
      )}
    </div>
  );

  // ── captions (never inside the find window)
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const capIdx = caps.findIndex((c) => s >= c.start && s < c.end);
  const cap = capIdx >= 0 && !searching ? caps[capIdx] : null;
  let capSize = 0;
  let capWrap = false;
  if (cap) {
    const one = 820 / (cap.text.length * 0.78);
    const longest = Math.max(...cap.text.split(' ').map((x) => x.length));
    capWrap = one < 100 && cap.n > 1;
    capSize = Math.min(cap.hot ? 130 : 112, capWrap ? Math.min(100, 820 / (longest * 0.78)) : one);
  }
  const capPop = cap ? 0.55 + 0.45 * spring({frame: frame - Math.round(cap.start * fps), fps, config: {damping: 9, stiffness: 240}}) : 1;

  // hook arrow on the guy, through the whole search
  const [ax, ay] = toScreen(GUY[0], GUY[1] - 70 * kAt(GUY[1]));
  const arrow = s >= T('arrow') - 0.15 && s < tGo + SEARCH ? (
    <div style={{position: 'absolute', left: ax - 60, top: ay - 170 + Math.sin(s * 7) * 10, width: 120, textAlign: 'center', transform: `scale(${pop(s, T('arrow') - 0.15)})`}}>
      <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 38, color: '#fff', WebkitTextStroke: '7px #111', paintOrder: 'stroke fill', whiteSpace: 'nowrap', marginLeft: -140, width: 400}}>THIS GUY</div>
      <svg width={120} height={90} viewBox="0 0 120 90"><path d="M 35 0 L 85 0 L 85 40 L 110 40 L 60 88 L 10 40 L 35 40 Z" fill="#ff4f5e" stroke="#111" strokeWidth={7} /></svg>
    </div>
  ) : null;

  const landT = tGo + T_LAND;
  const slam = s >= landT && s < landT + 1.0 ? <Slam k={(s - landT) / 1.0} text="SQUASHED!" color="#7be07b" size={150} top={1330} />
    : s >= tNope && s < tNope + 0.8 ? <Slam k={(s - tNope) / 0.8} text="NOPE" color="#ff4f5e" size={160} top={1330} />
      : s >= T('ten') && s < T('ten') + 1.1 ? <Slam k={(s - T('ten')) / 1.1} text="10 DISASTERS" color="#ffd23f" size={118} top={1330} />
        : s >= T('abra') - 0.05 ? <Slam k={Math.min(0.85, (s - T('abra') + 0.05) / 1.4)} text="ABRACADABRA" color="#b45cff" size={104} top={1330} /> : null;
  const ticks = Array.from({length: SEARCH}).map((_, k) => tGo + k);

  // the "abracadabra" gag: sparkle + a SECOND rabbit pops out
  const gagRabbit = gag >= 0 ? (() => {
    const u = clamp01((gag - 0.2) / 0.4);
    const [x, y] = arc(HAT_OPEN, [HAT_OPEN[0] + 40, HAT_OPEN[1] - 6], u, 60);
    return u > 0 ? <g transform={`translate(${x} ${y}) scale(${kT * 0.15}) translate(-200 -380)`}><Rabbit i={1} hop={0} face="happy" /></g> : null;
  })() : null;

  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, filter: li === 9 ? 'saturate(0.35) brightness(0.62)' : frozen || rewinding ? 'saturate(0.45) brightness(0.95)' : undefined}}>
        <div style={camStyle}>
          <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            <Set w={w} />
            {/* the rope */}
            <path d={`M ${POLE_L[0]} ${ROPE_Y} Q ${WALK[0]} ${ROPE_Y + (w < T_SAW ? 14 : 4)} ${POLE_R[0]} ${ROPE_Y}`} fill="none" stroke="#3a3346" strokeWidth={3} />
            {bunchEl}
            {ents.map((e) => <g key={e.key} transform={`translate(${e.x} ${e.y}) scale(${kAt(e.y) * (e.sc ?? 1)})`}>{e.el}</g>)}
            {/* flying things over everyone */}
            <g transform={`translate(${TABLE[0]} ${HAT_OPEN[1] - 10}) scale(${kT * 1.9})`}><Sparkle k={w >= T_TRICK - 0.05 && w < T_TRICK + 1.0 ? (w - T_TRICK + 0.05) / 1.05 : gag >= 0 && gag < 0.75 ? gag / 0.75 : 0} /></g>
            {rabbitEl}
            {gagRabbit}
            <g transform={`translate(${bb.x} ${bb.y}) scale(${kAt(Math.max(bb.y, 860))})`}><Barbell spin={bb.spin} /></g>
            <g transform={`translate(${MOUTH[0]} ${MOUTH[1]}) scale(${kC})`}><Smoke k={w >= T_FIRE && w < T_FIRE + 1.0 ? (w - T_FIRE) / 1.0 : 0} /></g>
            {cb.inside ? (
              <g transform={`translate(${MOUTH[0] + 4} ${MOUTH[1] + 4}) scale(${kC})`}><circle r={9} fill="#d6293a" stroke="#1b1b22" strokeWidth={1.4} /><rect x={-9} y={-2} width={18} height={4} fill="#f4f1ea" /></g>
            ) : (
              <g transform={`translate(${cb.x} ${cb.y}) scale(${kAt(Math.max(cb.y, 900))}) rotate(${cb.rot})`}><Person L={LOOK_BALL} p={{facing: 'side', mouthO: true, reach: 1}} /></g>
            )}
            {gorillaEl}
          </svg>
        </div>
      </div>
      {rewinding ? (
        <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 3px, transparent 3px 7px)'}}>
          <div style={{position: 'absolute', left: 0, top: mod(s * 2600, H), width: W, height: 70, background: 'rgba(255,255,255,.18)', filter: 'blur(4px)'}} />
          <div style={{position: 'absolute', left: 0, top: 1300, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 120, color: '#fff', WebkitTextStroke: '10px #111', paintOrder: 'stroke fill'}}>◀◀</div>
        </AbsoluteFill>
      ) : null}
      {arrow}
      {boxes}
      {chainMap}
      {s < tGo + SEARCH ? <div style={{position: 'absolute', left: 120, top: 420, width: 840 * timerK, height: 10, borderRadius: 5, background: urgent ? '#ff4f5e' : '#ffd23f'}} /> : null}
      {card}
      {cap ? (
        <div style={{position: 'absolute', top: 500, left: 120, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900,
          fontSize: capSize, lineHeight: 1.0, color: cap.hot ? '#ffd23f' : '#ffffff', WebkitTextStroke: `${Math.round(capSize * 0.11)}px #111`,
          paintOrder: 'stroke fill', textShadow: '0 8px 0 rgba(0,0,0,.35)', whiteSpace: capWrap ? 'normal' : 'nowrap',
          transform: `scale(${capPop}) rotate(${capIdx % 2 ? 2 : -2}deg)`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {slam}

      {/* audio */}
      <Audio src={staticFile(`music/${ep.id}.wav`)} volume={0.5} />
      {timing.lines.map((ln, i) => <Sequence key={i} from={Math.round(plan.lineStarts[i] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {ticks.map((t, k) => (
        <Sequence key={`t${k}`} from={Math.round(t * FPS)} durationInFrames={20}><Audio src={staticFile('sfx/tick.wav')} volume={k >= SEARCH - 3 ? 0.55 : 0.35} /></Sequence>
      ))}
      {([
        // the decoy gets the noise; the magic trick is silent
        [tGo + T_TRAMP - 0.05, 'sfx/punch.wav', 0.6], [tGo + T_DING, 'sfx/bell.wav', 0.7],
        [tGo + T_FIRE, 'sfx/boom.wav', 0.4],
        [landT, 'sfx/slam.wav', 0.5], [landT + 0.05, 'sfx/boom.wav', 0.3],
        [tLate, 'sfx/fail.wav', 0.4], [tRw, 'sfx/scratch.wav', 0.4], [tRw + 0.1, 'sfx/whoosh.wav', 0.35],
        ...LINKS.map(([, k], i) => [T(k), 'sfx/ding.wav', 0.42 + i * 0.015] as [number, string, number]),
        [tNope, 'sfx/fail.wav', 0.4], [T('here'), 'sfx/whoosh.wav', 0.5], [T('map'), 'sfx/whoosh.wav', 0.5],
        [T('ten'), 'sfx/slam.wav', 0.5], [T('abra'), 'sfx/shine.wav', 0.6], [T('abra') + 0.25, 'sfx/pop.wav', 0.5],
      ] as Array<[number, string, number]>).map(([t, f, v], i) => (
        <Sequence key={`f${i}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={90}><Audio src={staticFile(f)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
