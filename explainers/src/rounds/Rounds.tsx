import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Bench, Bin, HAIRS, Kiosk, Look, PANTS, Person, Pillar, Planter, Pose, SHIRTS, SKINS} from '../observe/art';

// FIND IT · 3 LEVELS (2026-12-01). Format copied from two hit "find it" reels
// (festival bomber 30.5K likes, piston grid): no narration, banners + a
// countdown. Level 1 easy (everyone wins, coordinates), level 2 medium with a
// replay reveal, level 3 "evil" with misdirection and the answer WITHHELD
// ("comment the square") for a part-2 reveal. 61+ s so TikTok Creator Rewards
// counts it. Everything is a pure function of the frame.
// reveal=true renders PART 2: level 3 only, with the answer replayed + ringed.
const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
const MONO = '"Courier New", Courier, monospace';

export const FPS = 30;
const W = 1080;
const H = 1920;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => {
  const k = clamp01(x);
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const pick = <T,>(arr: T[], r: number) => arr[Math.floor(r * arr.length) % arr.length];
const pop = (s: number, t0: number, d = 0.35) => (s < t0 ? 0 : 1 + 0.25 * Math.sin(clamp01((s - t0) / d) * Math.PI) * (1 - clamp01((s - t0) / d)));
const mod = (a: number, n: number) => ((a % n) + n) % n;

/* ───────────── timeline (seconds) ───────────── */
const L1_SEARCH = 8;
const L1_STOP = 8;
const L1_END = 11.0;
const L2_T0 = 11.0;
const L2_SEARCH = 14;
const L2_STOP = L2_T0 + L2_SEARCH; // 25.0
const L2_REPLAY = L2_STOP + 0.9; // camera dives + world rewinds
const L2_RW_FROM = 3.6; // world time the replay starts from
const L2_END = 30.4;
const L3_T0 = L2_END;
const L3_SEARCH = 25;
const L3_STOP = L3_T0 + L3_SEARCH; // 55.4
export const ROUNDS_END = L3_STOP + 6.6; // 62.0 s
// part 2 (reveal) runs level 3 alone, then replays the theft
const R_SEARCH = 25;
const R_REPLAY = R_SEARCH + 1.2;
const R_RW_FROM = 13.2;
export const REVEAL_END = R_REPLAY + 10.5;

const rand = (seed: number) => (k: number) => rnd(seed * 17.3 + k * 3.7);
const randomLook = (seed: number): Look => {
  const r = rand(seed);
  return {
    shirt: pick(SHIRTS, r(1)), pants: pick(PANTS, r(2)), skin: pick(SKINS, r(3)), hair: pick(HAIRS, r(4)),
    hairStyle: (Math.floor(r(5) * 4) % 4) as 0 | 1 | 2 | 3,
    hat: r(6) < 0.14 ? 'cap' : r(6) < 0.22 ? 'beanie' : null, hatCol: pick(['#1b1b22', '#c8504a', '#2f4a6a', '#e0a030'], r(7)),
    coat: r(8) < 0.22, hood: r(9) < 0.06, shades: r(10) < 0.07,
    bag: r(11) < 0.12 ? 'backpack' : r(11) < 0.18 ? 'tote' : null, bagCol: pick(['#5a3a24', '#3a3a44', '#2f4a6a', '#8a5a3a', '#c8504a'], r(12)),
  };
};

type Ent = {x: number; y: number; el: React.ReactNode; key: string};
const Ring: React.FC<{x: number; y: number; r: number; k: number; label: string}> = ({x, y, r, k, label}) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <circle r={r} fill="none" stroke="#1b1b22" strokeWidth={16} />
    <circle r={r} fill="none" stroke="#ffd23f" strokeWidth={9} />
    <g transform={`translate(0 ${-r - 34})`}>
      <rect x={-label.length * 15 - 22} y={-34} width={label.length * 30 + 44} height={58} rx={12} fill="#ffd23f" stroke="#1b1b22" strokeWidth={5} />
      <text y={8} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={40} fill="#1b1b22">{label}</text>
    </g>
  </g>
);

/* ═════════════ LEVEL 1 · the grid: who isn't cheering? ═════════════ */
const G_COLS = 6;
const G_ROWS = 8;
const gx = (c: number) => 175 + c * 146;
const gy = (r: number) => 740 + r * 126;
const ODD: [number, number] = [3, 4]; // D5
const Level1: React.FC<{s: number}> = ({s}) => {
  const frozen = s >= L1_STOP;
  const w = Math.min(s, L1_STOP);
  const people: React.ReactNode[] = [];
  for (let r = 0; r < G_ROWS; r++) {
    for (let c = 0; c < G_COLS; c++) {
      const i = r * G_COLS + c;
      const odd = c === ODD[0] && r === ODD[1];
      const p: Pose = odd ? {facing: 'front', bob: Math.sin(w * 1.4) * 0.5} : {facing: 'front', flail: w * (8 + rnd(i) * 3) + i * 1.7, mouthO: rnd(i + 9) < 0.5};
      people.push(<g key={i} transform={`translate(${gx(c)} ${gy(r)}) scale(1.75)`}><Person L={randomLook(i + 40)} p={p} /></g>);
    }
  }
  const ringK = ease((s - L1_STOP - 0.35) / 0.3);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}}>
      <rect width={W} height={H} fill="#f1e6cf" />
      {Array.from({length: G_ROWS}).map((_, r) => <rect key={r} x={0} y={gy(r) - 44} width={W} height={64} fill={r % 2 ? '#e6d6b6' : '#ead9b8'} />)}
      {Array.from({length: G_COLS}).map((_, c) => (
        <text key={c} x={gx(c)} y={636} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={46} fill="#5a4a3a">{'ABCDEF'[c]}</text>
      ))}
      {Array.from({length: G_ROWS}).map((_, r) => (
        <text key={r} x={78} y={gy(r) - 20} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={36} fill="#5a4a3a">{r + 1}</text>
      ))}
      {people}
      {frozen && ringK > 0 ? <Ring x={gx(ODD[0])} y={gy(ODD[1]) - 50} r={78} k={ringK} label="D5" /> : null}
    </svg>
  );
};

/* ═════════════ shared: crowd on a floor ═════════════ */
type CrowdMan = {look: Look; kind: 'stand' | 'walk' | 'cheer'; x: number; y: number; v: number; facing: 'front' | 'back' | 'side'; flip: boolean; phone: boolean; seed: number};
const makeCrowd = (n: number, seed: number, floorY: number, keep: (x: number, y: number) => boolean, pStand: number, pCheer: number, facingBack: number): CrowdMan[] => {
  const out: CrowdMan[] = [];
  for (let i = 0; i < n; i++) {
    const r = rand(seed + i * 1.31);
    const kr = r(20);
    const kind: CrowdMan['kind'] = kr < pStand ? 'stand' : kr < pStand + pCheer ? 'cheer' : 'walk';
    let x = 0;
    let y = 0;
    for (let tr = 0; tr < 40; tr++) {
      x = 20 + rnd(seed + i * 7.1 + tr * 13.9) * 1040;
      y = floorY + 40 + rnd(seed + i * 5.3 + tr * 11.7) * (H - floorY - 20);
      if (kind !== 'walk' && keep(x, y)) continue;
      if (kind === 'walk' && keep(540, y)) continue;
      break;
    }
    const fr = r(21);
    out.push({
      look: randomLook(seed + i), kind, x, y, v: (30 + r(22) * 45) * (r(23) < 0.5 ? -1 : 1),
      facing: fr < facingBack ? 'back' : fr < facingBack + (1 - facingBack) * 0.7 ? 'front' : 'side', flip: r(24) < 0.5, phone: r(25) < 0.2, seed: i,
    });
  }
  return out;
};
const crowdAt = (crowd: CrowdMan[], w: number, tag: string): Ent[] => crowd.map((c, i) => {
  if (c.kind === 'walk') {
    const x = mod(c.x + c.v * w, W + 160) - 80;
    return {x, y: c.y, key: `${tag}${i}`, el: <Person L={c.look} p={{facing: 'side', flip: c.v < 0, walk: w * (6 + Math.abs(c.v) / 9) + i}} />};
  }
  if (c.kind === 'cheer') {
    // cheers in bursts, so motion is everywhere (misdirection)
    const on = mod(w + rnd(i) * 9, 6) < 2.4;
    return {x: c.x, y: c.y, key: `${tag}${i}`, el: <Person L={c.look} p={on ? {facing: c.facing === 'side' ? 'front' : c.facing, flail: w * 9 + i} : {facing: c.facing, flip: c.flip, bob: Math.sin(w * 1.6 + i) * 0.5}} />};
  }
  const glance = rnd(i + 3) < 0.3 && mod(w + rnd(i + 5) * 20, 7) < 2;
  return {x: c.x, y: c.y, key: `${tag}${i}`, el: <Person L={c.look} p={{facing: glance ? 'side' : c.facing, flip: c.flip, phone: c.phone && c.facing !== 'back' ? 1 : 0, bob: Math.sin(w * 1.6 + i) * 0.5}} />};
});

/* ═════════════ LEVEL 2 · the plaza: who drops the banana peel? ═════════════ */
const F2 = 640;
const k2 = (y: number) => 1.15 + 0.6 * ((y - F2) / 1280);
const DROPPER: [number, number] = [420, 1010];
const PEEL: [number, number] = [520, 1046];
const SLIP_Y = 1046;
const SLIP_T = 11.2; // world time the slipper reaches the peel
const SLIP_V = 150;
const LOOK_DROP: Look = {shirt: '#2fb5a4', pants: '#3a3a44', skin: '#d9a47c', hair: '#2a1d16', hairStyle: 0, hat: 'cap', hatCol: '#e0a030'};
const LOOK_SLIP: Look = {shirt: '#ff6fd8', pants: '#2a3a5a', skin: '#f1c9a5', hair: '#c98f3a', hairStyle: 1};
const PROPS2 = [
  {x: 170, y: 820, r: 110, el: <Kiosk />, key: 'k'}, {x: 930, y: 880, r: 40, el: <Pillar />, key: 'p1'},
  {x: 250, y: 1320, r: 60, el: <Bench />, key: 'b1'}, {x: 820, y: 1420, r: 60, el: <Bench />, key: 'b2'},
  {x: 1000, y: 1200, r: 48, el: <Planter />, key: 'pl'}, {x: 640, y: 760, r: 22, el: <Bin />, key: 'bin'},
];
const keep2 = (x: number, y: number) => Math.hypot(x - DROPPER[0], (y - DROPPER[1]) * 1.5) < 80
  || (Math.abs(y - SLIP_Y) < 46 && x > 440) || PROPS2.some((p) => Math.hypot(p.x - x, (p.y - y) * 1.4) < p.r);
const CROWD2 = makeCrowd(120, 501, F2, keep2, 0.56, 0, 0.3);
const dropper = (w: number): Ent => {
  // phone until 3.4, peel in hand 3.8..5.6, toss 5.6..6.2, then just another back in the crowd
  let p: Pose;
  if (w < 3.4) p = {facing: 'front', phone: 1, bob: Math.sin(w * 1.3) * 0.4};
  else if (w < 3.8) p = {facing: 'side', bob: 0};
  else if (w < 5.6) p = {facing: 'side', banana: 1, bob: Math.sin(w * 2) * 0.4};
  else if (w < 6.2) p = {facing: 'side', banana: 1 + (w - 5.6) / 0.6};
  else if (w < 6.8) p = {facing: 'side'};
  else p = {facing: 'back', bob: Math.sin(w * 1.5) * 0.4};
  return {x: DROPPER[0], y: DROPPER[1], key: 'drop', el: <Person L={LOOK_DROP} p={p} />};
};
const slipper = (w: number): Ent | null => {
  const start = SLIP_T - (1150 - PEEL[0]) / SLIP_V;
  if (w < start) return null;
  if (w < SLIP_T) return {x: PEEL[0] + (SLIP_T - w) * SLIP_V, y: SLIP_Y, key: 'slip', el: <Person L={LOOK_SLIP} p={{facing: 'side', flip: true, walk: w * 11}} />};
  const fall = ease((w - SLIP_T) / 0.3);
  const up = ease((w - SLIP_T - 1.6) / 0.5);
  const rot = 82 * fall * (1 - up);
  return {x: PEEL[0] - 26 * fall, y: SLIP_Y, key: 'slip', el: <g transform={`rotate(${rot})`}><Person L={LOOK_SLIP} p={{facing: 'side', flip: true, flail: w * 14, mouthO: true}} /></g>};
};
const Peel: React.FC = () => (
  <g>
    <path d="M0 0 C-14 -4 -20 -14 -16 -20 C-8 -12 -2 -8 0 -6 C2 -8 8 -12 16 -20 C20 -14 14 -4 0 0 Z" fill="#ffd23f" stroke="#1b1b22" strokeWidth={2.2} />
    <path d="M-3 -4 L0 -18 L3 -4 Z" fill="#f2c230" stroke="#1b1b22" strokeWidth={1.8} />
  </g>
);
const peelAt = (w: number): Ent | null => {
  if (w < 6.0) return null;
  const k = clamp01((w - 6.0) / 0.5);
  const sx = DROPPER[0] + 14;
  const sy = DROPPER[1] - 70;
  let x = lerp(sx, PEEL[0], k);
  let y = lerp(sy, PEEL[1], k) - Math.sin(k * Math.PI) * 60;
  if (w > SLIP_T) x -= 40 * ease((w - SLIP_T) / 0.4);
  if (w > SLIP_T) y += 0;
  return {x, y: Math.max(y, 0), key: 'peel', el: <g transform={`rotate(${k < 1 ? w * 720 : 0})`}><Peel /></g>};
};
const Plaza: React.FC = () => (
  <g>
    <rect width={W} height={H} fill="#e9e3d6" />
    <rect width={W} height={F2} fill="#efe4cf" />
    {Array.from({length: 12}).map((_, i) => <rect key={i} x={i * 95 + 20} y={F2 - 300} width={60} height={200} rx={6} fill="#a8d8ff" opacity={0.7} />)}
    <rect y={F2 - 14} width={W} height={14} fill="#dccbab" />
    {Array.from({length: 16}).map((_, r) => <rect key={r} y={F2 + r * 84} width={W} height={42} fill="#ddd5c4" opacity={0.6} />)}
  </g>
);
const Level2: React.FC<{s: number}> = ({s}) => {
  const t = s - L2_T0;
  const stop = s >= L2_STOP;
  // world clock: search -> freeze -> rewind to the toss -> replay at 1x -> hold
  const w = !stop ? t : s < L2_REPLAY ? L2_SEARCH : Math.min(L2_RW_FROM + (s - L2_REPLAY), 7.2);
  const zoomK = ease((s - L2_REPLAY + 0.5) / 0.6);
  const cam = {x: lerp(540, DROPPER[0] + 40, zoomK), y: lerp(960, DROPPER[1] - 60, zoomK), z: lerp(1, 2.3, zoomK)};
  const ents: Ent[] = [...crowdAt(CROWD2, w, 'a'), dropper(w)];
  const sl = slipper(w);
  if (sl) ents.push(sl);
  const pe = peelAt(w);
  for (const p of PROPS2) ents.push({x: p.x, y: p.y, key: p.key, el: p.el});
  ents.sort((a, b) => a.y - b.y);
  const ringK = ease((s - (L2_REPLAY + 6.2 - L2_RW_FROM)) / 0.3);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}}>
      <g transform={`translate(${540 - cam.x * cam.z} ${960 - cam.y * cam.z}) scale(${cam.z})`}>
        <Plaza />
        {pe && pe.y >= PEEL[1] - 1 ? <g transform={`translate(${pe.x} ${pe.y}) scale(${k2(pe.y)})`}>{pe.el}</g> : null}
        {ents.map((e) => <g key={e.key} transform={`translate(${e.x} ${e.y}) scale(${k2(e.y)})`}>{e.el}</g>)}
        {pe && pe.y < PEEL[1] - 1 ? <g transform={`translate(${pe.x} ${pe.y}) scale(${k2(pe.y)})`}>{pe.el}</g> : null}
        {ringK > 0 ? <Ring x={DROPPER[0]} y={DROPPER[1] - 40} r={56} k={ringK * 0.7} label="HIM" /> : null}
      </g>
    </svg>
  );
};

/* ═════════════ LEVEL 3 · the festival: who steals the wallet? ═════════════ */
const F3 = 900;
const k3 = (y: number) => 0.95 + 0.6 * ((y - F3) / 1020);
const VICTIM: [number, number] = [544, 1190];
const THIEF: [number, number] = [600, 1208];
const DECOY: [number, number] = [818, 1110]; // pulls out his OWN wallet in plain sight
const SHADY: [number, number] = [300, 1070]; // hood + shades, glancing around
const STEAL = 15.4; // world time of the dip
const LOOK_VIC: Look = {shirt: '#e8505b', pants: '#2a3a5a', skin: '#f1c9a5', hair: '#5a3a24', hairStyle: 1, bag: 'tote', bagCol: '#e0a030'};
const LOOK_THIEF: Look = {shirt: '#556070', pants: '#1b1b22', skin: '#e2b48c', hair: '#1b1b22', hairStyle: 0, hat: 'beanie', hatCol: '#2f4a6a'};
const LOOK_DECOY: Look = {shirt: '#f4f1ea', pants: '#5a4a3a', skin: '#a86e45', hair: '#1b1b22', hairStyle: 2, coat: true};
const LOOK_SHADY: Look = {shirt: '#3a3a44', pants: '#2a3a5a', skin: '#f3d6bd', hair: '#1b1b22', hairStyle: 0, hood: true, shades: true};
const keep3 = (x: number, y: number) => [VICTIM, THIEF, DECOY, SHADY].some(([px, py]) => Math.hypot(px - x, (py - y) * 1.5) < 56);
const CROWD3 = makeCrowd(330, 907, F3, keep3, 0.6, 0.3, 0.72);
const victim = (w: number): Ent => ({x: VICTIM[0], y: VICTIM[1], key: 'vic', el: <Person L={LOOK_VIC} p={{facing: 'back', bob: Math.sin(w * 1.6) * 0.5}} />});
const thief = (w: number): Ent => {
  const reach = w < STEAL ? 0 : w < STEAL + 0.3 ? (w - STEAL) / 0.3 : w < STEAL + 0.55 ? 1 : w < STEAL + 0.85 ? 1 - (w - STEAL - 0.55) / 0.3 : 0;
  let p: Pose;
  if (w < STEAL - 0.6) p = {facing: 'back', bob: Math.sin(w * 1.5 + 1) * 0.5};
  else if (w < STEAL + 1.3) p = {facing: 'side', flip: true, reach, wallet: w >= STEAL + 0.45 && w < STEAL + 1.2};
  else p = {facing: 'back', bob: Math.sin(w * 1.5 + 1) * 0.5};
  return {x: THIEF[0], y: THIEF[1], key: 'thief', el: <Person L={LOOK_THIEF} p={p} />};
};
const decoy = (w: number): Ent => {
  const on = w >= 8.6 && w < 11.2;
  return {x: DECOY[0], y: DECOY[1], key: 'decoy', el: <Person L={LOOK_DECOY} p={on ? {facing: 'side', reach: 0.6, wallet: true} : {facing: 'back', bob: Math.sin(w * 1.4) * 0.5}} />};
};
const shady = (w: number): Ent => {
  const ph = mod(w, 3.2);
  return {x: SHADY[0], y: SHADY[1], key: 'shady', el: <Person L={LOOK_SHADY} p={{facing: ph < 1.1 ? 'side' : ph < 2.1 ? 'front' : 'side', flip: ph >= 2.1}} />};
};
const BURSTS: [number, number, number][] = [[3.5, 260, 990], [8.0, 900, 1360], [12.4, 180, 1510], [15.2, 880, 1010], [19.0, 420, 1410], [22.4, 760, 1610]];
const CONF = ['#ff6fd8', '#ffd23f', '#3fa7ff', '#7be07b', '#ff8a3a', '#b45cff'];
const Confetti: React.FC<{w: number}> = ({w}) => (
  <g>
    {BURSTS.map(([t0, cx, cy], b) => {
      const a = w - t0;
      if (a < 0 || a > 2.4) return null;
      return (
        <g key={b} opacity={1 - clamp01((a - 1.6) / 0.8)}>
          {Array.from({length: 34}).map((_, i) => {
            const ang = rnd(b * 50 + i) * Math.PI * 2;
            const sp = 160 + rnd(b * 50 + i + 7) * 260;
            const x = cx + Math.cos(ang) * sp * Math.min(a, 0.6) * 1.4;
            const y = cy + Math.sin(ang) * sp * Math.min(a, 0.6) * 1.1 + 160 * a * a;
            return <rect key={i} x={x} y={y} width={12} height={7} fill={CONF[i % CONF.length]} transform={`rotate(${a * 400 + i * 30} ${x} ${y})`} />;
          })}
        </g>
      );
    })}
  </g>
);
const SCREEN = ['FEST', 'LIVE', '2026', 'FEST', 'LIVE'];
const Stage: React.FC<{w: number}> = ({w}) => (
  <g>
    <rect width={W} height={H} fill="#e9e3d6" />
    <rect width={W} height={F3} fill="#9fd3f0" />
    {Array.from({length: 7}).map((_, i) => <rect key={i} x={i * 160 - 20} y={330 + (i % 3) * 40} width={130} height={600 - (i % 3) * 40} fill={['#c9b8a0', '#a8b8c8', '#d8b89a'][i % 3]} />)}
    <rect x={150} y={590} width={780} height={F3 - 560} fill="#1e2a44" />
    <rect x={300} y={612} width={480} height={150} rx={8} fill="#5b2a8a" />
    <text x={540} y={717} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={84} fill="#f4f1ea">{SCREEN[Math.floor(w / 3.3) % SCREEN.length]}</text>
    <rect x={150} y={F3 - 30} width={780} height={30} fill="#2a3a5a" />
    {[360, 540, 720].map((x, i) => <g key={i} transform={`translate(${x} ${F3 - 28}) scale(0.9)`}><Person L={randomLook(i + 900)} p={{facing: 'front', flail: w * 7 + i * 2}} /></g>)}
    {Array.from({length: 14}).map((_, r) => <rect key={r} y={F3 + r * 82} width={W} height={41} fill="#ddd5c4" opacity={0.55} />)}
  </g>
);
const GRID3 = {x0: 60, x1: 1020, y0: 950, y1: 1710, cols: 6, rows: 6};
const Grid3: React.FC = () => {
  const {x0, x1, y0, y1, cols, rows} = GRID3;
  const cw = (x1 - x0) / cols;
  const rh = (y1 - y0) / rows;
  return (
    <g>
      {Array.from({length: cols + 1}).map((_, c) => <line key={`c${c}`} x1={x0 + c * cw} y1={y0} x2={x0 + c * cw} y2={y1} stroke="#fff" strokeWidth={3} opacity={0.55} />)}
      {Array.from({length: rows + 1}).map((_, r) => <line key={`r${r}`} x1={x0} y1={y0 + r * rh} x2={x1} y2={y0 + r * rh} stroke="#fff" strokeWidth={3} opacity={0.55} />)}
      {Array.from({length: cols}).map((_, c) => (
        <text key={`l${c}`} x={x0 + c * cw + cw / 2} y={y0 - 10} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={34} fill="#fff" stroke="#1b1b22" strokeWidth={6} paintOrder="stroke">{'ABCDEF'[c]}</text>
      ))}
      {Array.from({length: rows}).map((_, r) => (
        <text key={`n${r}`} x={x0 - 30} y={y0 + r * rh + rh / 2 + 12} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={34} fill="#fff" stroke="#1b1b22" strokeWidth={6} paintOrder="stroke">{r + 1}</text>
      ))}
    </g>
  );
};
export const THIEF_SQUARE = (() => {
  const {x0, x1, y0, y1, cols, rows} = GRID3;
  return 'ABCDEF'[Math.floor((THIEF[0] - x0) / ((x1 - x0) / cols))] + String(Math.floor((THIEF[1] - 40 - y0) / ((y1 - y0) / rows)) + 1);
})();
const Level3: React.FC<{w: number; cam?: {x: number; y: number; z: number}; ring?: number}> = ({w, cam = {x: 540, y: 960, z: 1}, ring = 0}) => {
  const ents: Ent[] = [...crowdAt(CROWD3, w, 'f'), victim(w), thief(w), decoy(w), shady(w)];
  ents.sort((a, b) => a.y - b.y);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}}>
      <g transform={`translate(${540 - cam.x * cam.z} ${960 - cam.y * cam.z}) scale(${cam.z})`}>
        <Stage w={w} />
        {ents.map((e) => <g key={e.key} transform={`translate(${e.x} ${e.y}) scale(${k3(e.y)})`}>{e.el}</g>)}
        <Confetti w={w} />
        <Grid3 />
        {ring > 0 ? <Ring x={THIEF[0]} y={THIEF[1] - 40} r={52} k={ring * 0.7} label={THIEF_SQUARE} /> : null}
      </g>
    </svg>
  );
};

/* ═════════════ UI ═════════════ */
const Banner: React.FC<{top: number; text: string; size: number; rot: number; k: number; bg?: string}> = ({top, text, size, rot, k, bg = '#d6293a'}) => (
  <div style={{position: 'absolute', top, left: 0, width: W, display: 'flex', justifyContent: 'center'}}>
    <div style={{background: bg, color: '#fff', fontFamily: heavy, fontWeight: 900, fontSize: size, lineHeight: 1.08, padding: '10px 30px 12px', borderRadius: 14,
      border: '5px solid #fff', boxShadow: '0 6px 0 rgba(0,0,0,.25)', transform: `rotate(${rot}deg) scale(${k})`, textAlign: 'center', maxWidth: 820}}>{text}</div>
  </div>
);
const Timer: React.FC<{left: number; label: string}> = ({left, label}) => {
  const secs = Math.ceil(Math.max(0, left));
  const urgent = left <= 3 && left > 0;
  return (
    <div style={{position: 'absolute', top: 478, left: 0, width: W, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{background: '#111', color: '#fff', fontFamily: heavy, fontWeight: 900, fontSize: 22, letterSpacing: 3, padding: '3px 14px', borderRadius: 6}}>{label}</div>
      <div style={{marginTop: 6, background: '#111', border: '4px solid #d6293a', borderRadius: 12, padding: '0 22px', fontFamily: MONO, fontWeight: 900, fontSize: 76,
        color: '#ff3b3b', textShadow: '0 0 14px rgba(255,40,40,.8)', transform: `scale(${urgent ? 1 + 0.12 * Math.max(0, 1 - (left % 1) * 3) : 1})`}}>{`00:${String(secs).padStart(2, '0')}`}</div>
    </div>
  );
};
const Flash: React.FC<{s: number; t: number}> = ({s, t}) => {
  const a = 1 - clamp01(Math.abs(s - t) / 0.25);
  return a > 0 ? <AbsoluteFill style={{background: `rgba(255,255,255,${a})`}} /> : null;
};
const LevelCard: React.FC<{s: number; t0: number; n: number; word: string; col: string}> = ({s, t0, n, word, col}) => {
  const a = s - t0;
  if (a < 0 || a > 1.1) return null;
  const k = pop(s, t0, 0.3) * (1 - clamp01((a - 0.8) / 0.3));
  return (
    <div style={{position: 'absolute', top: 820, left: 0, width: W, textAlign: 'center', transform: `scale(${k})`}}>
      <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 130, color: '#fff', WebkitTextStroke: '12px #111', paintOrder: 'stroke fill'}}>{`LEVEL ${n}`}</div>
      <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 80, color: col, WebkitTextStroke: '10px #111', paintOrder: 'stroke fill', marginTop: -10}}>{word}</div>
    </div>
  );
};
const TimeUp: React.FC<{s: number; t0: number; dur?: number}> = ({s, t0, dur = 0.9}) => {
  const a = s - t0;
  if (a < 0 || a > dur) return null;
  return (
    <div style={{position: 'absolute', top: 860, left: 0, width: W, textAlign: 'center', transform: `scale(${pop(s, t0, 0.3) * (1 - clamp01((a - dur + 0.25) / 0.25))}) rotate(-4deg)`,
      fontFamily: heavy, fontWeight: 900, fontSize: 150, color: '#ffd23f', WebkitTextStroke: '14px #111', paintOrder: 'stroke fill'}}>TIME!</div>
  );
};

const sfx = (list: [number, string, number][]) => list.map(([t, f, v], i) => (
  <Sequence key={`x${i}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={75}><Audio src={staticFile(f)} volume={v} /></Sequence>
));
const ticks = (from: number, n: number) => Array.from({length: n}).map((_, k) => (
  <Sequence key={`t${from}-${k}`} from={Math.round((from + k) * FPS)} durationInFrames={20}><Audio src={staticFile('sfx/tick.wav')} volume={k >= n - 3 ? 0.8 : 0.4} /></Sequence>
));

export const FindRounds: React.FC<{reveal?: boolean}> = ({reveal = false}) => {
  const f = useCurrentFrame();
  const s = f / FPS;
  return reveal ? <Reveal s={s} /> : <Part1 s={s} />;
};

const Part1: React.FC<{s: number}> = ({s}) => {
  const lvl = s < L1_END ? 1 : s < L2_END ? 2 : 3;
  const w3 = Math.min(s - L3_T0, L3_SEARCH);
  const frozen3 = s >= L3_STOP;
  const endK = pop(s, L3_STOP + 0.5);
  return (
    <AbsoluteFill style={{background: '#e9e3d6'}}>
      {lvl === 1 ? <Level1 s={s} /> : null}
      {lvl === 2 ? <div style={{position: 'absolute', inset: 0, filter: s >= L2_STOP && s < L2_REPLAY ? 'saturate(0.4)' : undefined}}><Level2 s={s} /></div> : null}
      {lvl === 3 ? <div style={{position: 'absolute', inset: 0, filter: frozen3 ? 'grayscale(1) contrast(1.05)' : undefined}}><Level3 w={w3} /></div> : null}

      {/* banners */}
      {lvl === 1 ? <>
        <Banner top={250} text="LEVEL 1 OF 3 · EASY" size={40} rot={-1.5} k={1} bg="#2a8a4a" />
        <Banner top={330} text={s < L1_STOP ? "FIND WHO ISN'T CHEERING" : 'D5. TOO EASY?'} size={52} rot={1} k={s < L1_STOP ? 1 : pop(s, L1_STOP + 0.35)} />
      </> : null}
      {lvl === 2 ? <>
        <Banner top={250} text="LEVEL 2 OF 3 · MEDIUM" size={40} rot={-1.5} k={1} bg="#e07a1a" />
        <Banner top={330} text={s < L2_STOP ? 'WHO DROPPED THE BANANA PEEL?' : s < L2_REPLAY ? 'TIME!' : 'WATCH HIS HAND'} size={50} rot={1} k={s < L2_STOP ? 1 : pop(s, s < L2_REPLAY ? L2_STOP : L2_REPLAY)} />
      </> : null}
      {lvl === 3 && !frozen3 ? <>
        <Banner top={250} text="LEVEL 3 OF 3 · EVIL" size={40} rot={-1.5} k={1} bg="#1b1b22" />
        <Banner top={330} text="SOMEONE STEALS A WALLET. FIND WHO" size={48} rot={1} k={1} />
      </> : null}
      {frozen3 ? <>
        <Banner top={250} text="WHO STOLE IT?" size={56} rot={-1.5} k={pop(s, L3_STOP + 0.3)} />
        <Banner top={350} text="COMMENT THE SQUARE" size={48} rot={1} k={endK} />
        <Banner top={440} text="ANSWER IN PART 2" size={34} rot={-1} k={pop(s, L3_STOP + 1.2)} bg="#1b1b22" />
      </> : null}

      {/* timers */}
      {lvl === 1 ? <Timer left={L1_SEARCH - s} label="FIND HIM" /> : null}
      {lvl === 2 && s < L2_STOP + 0.9 ? <Timer left={L2_STOP - s} label="FIND WHO" /> : null}
      {lvl === 3 && !frozen3 ? <Timer left={L3_STOP - s} label="FIND THE THIEF" /> : null}

      <TimeUp s={s} t0={L1_STOP} dur={0.35} />
      <LevelCard s={s} t0={L2_T0} n={2} word="MEDIUM" col="#ff9a3a" />
      <LevelCard s={s} t0={L3_T0} n={3} word="EVIL" col="#ff4a4a" />
      <Flash s={s} t={L2_T0} />
      <Flash s={s} t={L3_T0} />

      <Audio src={staticFile('sfx/ambience.wav')} volume={0.22} loop />
      {ticks(0, L1_SEARCH)}
      {ticks(L2_T0, L2_SEARCH)}
      {ticks(L3_T0, L3_SEARCH)}
      {sfx([
        [L1_STOP, 'sfx/bell.wav', 0.5], [L1_STOP + 0.35, 'sfx/ding.wav', 0.6],
        [L2_T0 - 0.15, 'sfx/whoosh.wav', 0.5], [L2_T0, 'sfx/slam.wav', 0.45],
        [L2_T0 + SLIP_T, 'sfx/twang.wav', 0.45],
        [L2_STOP, 'sfx/bell.wav', 0.5], [L2_REPLAY - 0.1, 'sfx/scratch.wav', 0.5],
        [L2_REPLAY + 6.2 - L2_RW_FROM, 'sfx/ding.wav', 0.6],
        [L3_T0 - 0.15, 'sfx/whoosh.wav', 0.5], [L3_T0, 'sfx/slam.wav', 0.45],
        ...BURSTS.map(([t]) => [L3_T0 + t, 'sfx/pop.wav', 0.35] as [number, string, number]),
        [L3_STOP, 'sfx/slam.wav', 0.5], [L3_STOP + 0.05, 'sfx/shutter.wav', 0.5],
      ])}
    </AbsoluteFill>
  );
};

/* PART 2: the same level 3 (rewatch your chance), then the replay + answer */
const Reveal: React.FC<{s: number}> = ({s}) => {
  const searching = s < R_SEARCH;
  const w = searching ? s : s < R_REPLAY ? R_SEARCH : Math.min(R_RW_FROM + (s - R_REPLAY) * 0.5, STEAL + 1.6);
  const zoomK = ease((s - R_REPLAY + 0.6) / 0.7);
  const cam = {x: lerp(540, THIEF[0] - 20, zoomK), y: lerp(960, THIEF[1] - 60, zoomK), z: lerp(1, 2.6, zoomK)};
  const ringT = R_REPLAY + (STEAL + 0.5 - R_RW_FROM) / 0.5;
  const ring = ease((s - ringT) / 0.3);
  return (
    <AbsoluteFill style={{background: '#e9e3d6'}}>
      <div style={{position: 'absolute', inset: 0, filter: !searching && s < R_REPLAY ? 'grayscale(1)' : undefined}}><Level3 w={w} cam={cam} ring={ring} /></div>
      {searching ? <>
        <Banner top={250} text="PART 2 · LAST CHANCE" size={40} rot={-1.5} k={1} bg="#1b1b22" />
        <Banner top={330} text="SOMEONE STEALS A WALLET. FIND WHO" size={48} rot={1} k={1} />
        <Timer left={R_SEARCH - s} label="FIND THE THIEF" />
      </> : <>
        <Banner top={250} text={s < R_REPLAY ? 'TIME!' : 'SLOW MOTION'} size={52} rot={-1.5} k={pop(s, s < R_REPLAY ? R_SEARCH : R_REPLAY)} />
        {s >= ringT ? <Banner top={340} text={`IT WAS ${THIEF_SQUARE}. DID YOU GET IT?`} size={46} rot={1} k={pop(s, ringT)} /> : null}
      </>}
      <Audio src={staticFile('sfx/ambience.wav')} volume={0.22} loop />
      {ticks(0, R_SEARCH)}
      {sfx([
        ...BURSTS.map(([t]) => [t, 'sfx/pop.wav', 0.35] as [number, string, number]),
        [R_SEARCH, 'sfx/slam.wav', 0.5], [R_REPLAY - 0.1, 'sfx/scratch.wav', 0.5], [ringT, 'sfx/ding.wav', 0.6], [ringT + 0.1, 'sfx/slam.wav', 0.4],
      ])}
    </AbsoluteFill>
  );
};
