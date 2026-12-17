// "How Many Hits?" - case 1 of the crime-scene series, Sunny 3D look, NO music (owner's call 2026-12-17).
// Teach (cast-off) -> test (two lines: how many hits?) -> the trap (n lines = n+1 hits) -> twist
// (a clean, hat-wearing silhouette on the opposite wall). The last shot matches the first, so it loops.
import React from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Cam, CamRig, Grade, H, Hero, NIGHT, Pose, SunnyPost, V, W, clamp01, hash, lerp, smoother, useHeroKit, useSkyEnv} from './engine';
import {Candlestick, Flying, Study, Torch} from './crime';
import {DETECTIVE, SUSPECT, handW} from './CrimeLook';
import {cam, heavy, push} from './Rules';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, buildPlan} from '../story/timeline';

const HOLD = 0.7;
type Ctx = {s: number; i: number; u: number; d: number; L: (k: number) => number; w: (line: number, word: string, nth?: number) => number; askEnd: number; sw: Swings};
const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
/** 1 at the hit, dying away: camera kicks and flashes */
const kick = (x: number, at: number, rate = 9) => (x < at ? 0 : Math.exp(-(x - at) * rate));

// ───────────────────────── the swings (all times are seconds into their line) ─────────────────────────
type Swing = {n: number; x: number; from: number; back: [number, number]; hit: number; cast: [number, number]; clean?: boolean};
type Swings = {DEMO: Swing; FIRST: Swing; SECOND: Swing; THIRD: Swing};
/** every swing hangs on the narrator's own words, so a new voice re-times the fight by itself */
const makeSwings = (on: (line: number, word: string, nth?: number) => number, len: (line: number) => number): Swings => {
  const third = on(7, 'Third');
  const l1 = on(7, 'line'), l2 = on(7, 'line', 1);
  return {
    DEMO: {n: 0, x: -0.1, from: 0, back: [on(3, 'every') - 0.15, on(3, 'line') + 0.1], hit: 99, cast: [on(3, 'swing') + 0.1, on(3, 'line') + 0.3]},
    FIRST: {n: 0, x: -0.1, from: 0, back: [0, on(6, 'flings')], hit: len(6) + 0.1, cast: [99, 100], clean: true},
    SECOND: {n: 0, x: -0.1, from: 0, back: [0, on(7, 'first') + 0.1], hit: Math.min(l1 + 0.42, third - 0.25), cast: [on(7, 'hit') - 0.1, l1 + 0.15]},
    THIRD: {n: 1, x: 1.1, from: third - 0.08, back: [third - 0.02, on(7, 'second', 0) > third ? on(7, 'second', 0) + 0.1 : on(7, 'second', 1) + 0.1], hit: Math.max(l2 + 0.36, len(7)), cast: [on(7, 'hit', 1) - 0.1, l2 + 0.15]},
  };
};
const swingOf = (c: Ctx): Swing | null => (c.i === 3 ? c.sw.DEMO : c.i === 6 ? c.sw.FIRST : c.i === 7 ? (c.u < c.sw.THIRD.from ? c.sw.SECOND : c.sw.THIRD) : null);
const LOW = -0.25, HIGH = 2.15;
const armAngle = (g: Swing, u: number) => {
  const up = lerp(LOW, HIGH, ramp(u, g.back[0], g.back[1]));
  return u < g.hit - 0.13 ? up : lerp(HIGH, LOW - 0.1, clamp01((u - g.hit + 0.13) / 0.13));
};

// ───────────────────────── cameras ─────────────────────────
const OPEN = cam(V(0.35, 1.35, 3.0), V(0.12, 1.3, -0.9), 43, 2.75, 4);
const CLOSE = cam(V(0.22, 1.4, 2.1), V(0.06, 1.36, -0.6), 40, 1.9, 6);
const CEIL = cam(V(0.25, 0.55, 3.35), V(0.02, 2.2, 0.1), 60, 3.1, 3);
const VOID = cam(V(0.0, 1.25, -2.3), V(0.2, 1.32, 3.6), 41, 5.5, 2);
const camera = (c: Ctx): Cam => {
  const {i, u, d, w, L} = c;
  const on = (line: number, word: string, nth = 0) => w(line, word, nth) - L(line);
  let k: Cam;
  if (i === 0) k = push(OPEN, CLOSE, 0.75 * smoother(u / d));
  else if (i === 1) k = push(cam(V(0.4, 1.48, 2.9), V(-0.05, 1.38, -0.2), 41, 2.4, 6), cam(V(0.62, 1.5, 3.3), V(0.32, 1.38, -1.2), 42, 3.2, 4), ramp(u, on(1, 'The') - 0.2, on(1, 'blood')));
  else if (i === 2) k = push(cam(V(0.2, 1.1, 2.5), V(0, 1.45, 0.35), 40, 2.1, 7), CEIL, ramp(u, on(2, 'up') - 0.1, on(2, 'lines') + 0.1));
  else if (i === 3 || i === 6 || i === 7) {
    const g = swingOf(c)!;
    const o = g.n ? -0.85 : 0; // the third hit is framed so BOTH lines stay in view
    const a = cam(V(g.x + 0.45 + o, 0.62, -2.75), V(g.x - 0.28 + o * 0.4, 1.75, 0.0), 62, 2.5, 3);
    const b = cam(V(g.x + 0.5 + o, 0.5, -2.5), V(g.x - 0.3 + o * 0.4, 2.05, 0.2), 66, 2.6, 3);
    k = push(a, b, ramp(u, g.back[0], g.back[1]));
    if (i === 6) k = push(k, cam(V(-0.25, 1.15, -1.95), V(-0.5, 1.72, 0.0), 44, 1.75, 6), ramp(u, on(6, 'The', 1) - 0.2, on(6, 'weapon') + 0.25) * (1 - ramp(u, g.hit - 0.3, g.hit - 0.1)));
  } else if (i === 4 || i === 5) k = push(CEIL, cam(V(0.1, 0.62, 3.05), V(0.02, 2.28, 0.1), 60, 2.9, 3), smoother((c.s - L(4)) / (c.askEnd - L(4) + 3)));
  else if (i === 8) k = push(cam(V(0.1, 1.42, 2.15), V(-0.02, 1.38, 0.2), 36, 1.9, 8), cam(V(0.06, 1.42, 1.95), V(-0.05, 1.34, 0.2), 35, 1.7, 8), ramp(u, on(8, 'He') - 0.15, on(8, 'lied') + 0.15));
  else if (i === 9 && u < on(9, 'One') - 0.2) { // we turn around with the detective
    const a = ramp(u, 0.2, on(9, 'One') - 0.25) * Math.PI;
    const p = V(0.1, 1.45, lerp(0.6, -1.2, a / Math.PI));
    k = cam(p, p.clone().add(V(-Math.sin(a) * 3, 0.0, -Math.cos(a) * 3)), 52, 3, 3);
  } else if (i === 9) k = push(VOID, cam(V(0.02, 1.25, -2.0), V(0.2, 1.3, 3.6), 41, 5.3, 2), clamp01((u - on(9, 'One') + 0.2) / 1.5));
  else if (i === 10) k = push(cam(V(0.02, 1.25, -2.0), V(0.2, 1.3, 3.6), 41, 5.3, 2), cam(V(0.0, 1.5, -0.2), V(0.0, 1.62, 3.6), 34, 3.8, 2), ramp(u, on(10, 'person'), on(10, 'hat') + 0.1));
  else k = push(cam(V(0.28, 1.36, 2.8), V(0.14, 1.32, -0.9), 43, 2.6, 4), OPEN, smoother(u / (d + HOLD)));
  // handheld breathing + a kick on every impact
  const g = swingOf(c);
  const q = g ? kick(u, g.hit) * 0.09 : 0;
  const t = c.s;
  const calm = i === 4 && c.s > c.w(4, 'three') ? 0.4 : 1;
  const off = V(Math.sin(t * 1.1) * 0.012 * calm + Math.sin(t * 90) * q, Math.sin(t * 1.7 + 1) * 0.01 * calm + Math.cos(t * 70) * q, 0);
  return {...k, pos: k.pos.clone().add(off), look: k.look.clone().add(off.clone().multiplyScalar(0.6))};
};

// ───────────────────────── scene ─────────────────────────
const Scene: React.FC<{c: Ctx; shot: Cam; f: number}> = ({c, shot, f}) => {
  useSkyEnv(NIGHT, 0.3);
  const pip = useHeroKit(DETECTIVE);
  const sus = useHeroKit(SUSPECT);
  const moonT = React.useMemo(() => new THREE.Object3D(), []);
  moonT.position.set(0.4, 0.2, 0.2);
  const {s, i, u, w, L} = c;
  const on = (line: number, word: string, nth = 0) => w(line, word, nth) - L(line);
  const g = swingOf(c);
  const blinkAt = (seed: number) => (s + seed) % 2.9 < 0.1;
  // the lamp stutters like it has a bad wire, and dies when we turn around
  const stutter = (from: number, len: number) => (u > from && u < from + len ? 0.35 + 0.65 * hash(Math.floor(u * 15), 5 + i) : 1);
  const lamp = i === 0 ? stutter(0.0, 0.45) * stutter(1.35, 0.25) : i === 11 ? stutter(on(11, 'alone') - 0.05, 0.4) : i === 9 ? (u < 0.5 ? stutter(0, 0.5) * 0.8 : 0.1) : i === 10 ? 0.1 : g ? (g.n ? 0.25 : 0.9) : 0.85;

  // ceiling lines drawn so far
  let cast: [number, number] = [1, 1];
  if (g) {
    const r = clamp01((u - g.cast[0]) / (g.cast[1] - g.cast[0]));
    cast = g.n === 0 ? [r, 0] : [1, r];
  }
  // suspect
  let susPose: Pose | null = null;
  let susAt = V(-0.12, 0, 0.2);
  let susR = 0.14;
  let weapon: {at: THREE.Vector3; dir: THREE.Vector3} | null = null;
  if (g) {
    const a = armAngle(g, u);
    const dir = V(0.2, Math.sin(a), Math.cos(a)).normalize();
    const hand = V(0.3, 1.0, 0.05).addScaledVector(dir, 0.43);
    susAt = V(g.x, 0, -0.5);
    susR = Math.PI;
    const strike = kick(u, g.hit, 4);
    susPose = {mood: 'angry', handR: hand, handL: V(-0.4, 0.85, 0.3), lean: 0.05 - 0.12 * Math.sin(Math.max(0, a)) + 0.22 * strike, look: -0.1};
    weapon = {at: handW(susAt, susR, hand), dir: dir.clone().applyAxisAngle(V(0, 1, 0), susR)};
  } else if (i === 0 || i === 11) {
    const k = i === 0 ? spring({frame: Math.round(s * 30) + 4, fps: 30, config: {damping: 12}}) : 1;
    const shrug = i === 0 ? 1 - 0.55 * ramp(u, on(0, 'alone') + 0.25, on(0, 'only')) + 0.0 : 0.5 + 0.5 * ramp(u, on(11, 'he') - 0.1, on(11, 'alone'));
    const one = i === 0 ? ramp(u, on(0, 'only'), on(0, 'hit')) : 0;
    const y = lerp(0.95, 1.25, k * shrug);
    susPose = {mood: 'smug', blink: blinkAt(1.2), look: 0.1 * Math.sin(s * 1.4), lean: 0.02 * Math.sin(s * 2), handL: V(-0.42, y, 0.3), handR: V(0.42, lerp(y, 1.5, one) + Math.sin(s * 9) * 0.02 * one, 0.3)};
  } else if (i === 8) {
    const lied = u > on(8, 'He') - 0.1;
    susPose = {mood: lied ? 'shock' : 'worried', blink: !lied && blinkAt(0.4), look: lied ? 0 : 0.28 * Math.sin(u * 4), handL: V(-0.36, 0.95, 0.3), handR: V(0.36, 0.95, 0.3), tear: 0};
    susAt = V(-0.05, 0, 0.2);
  }
  // detective + flashlight
  let pipAt: THREE.Vector3 | null = null;
  let pipR = 0;
  let pipPose: Pose = {};
  let torch: {at: THREE.Vector3; to: THREE.Vector3; k: number; angle: number} | null = null;
  if (i === 1) {
    const walk = ramp(u, 0, 0.45);
    pipAt = V(lerp(-0.6, -0.22, walk), 0, 0.6);
    pipR = 1.9;
    const hand = V(0.32, 1.12, 0.34);
    const turn = 1 - ramp(u, on(1, 'The') - 0.25, on(1, 'The') + 0.2);
    pipPose = {walk: u * 9, walkAmt: 1 - ramp(u, 0.3, 0.5), look: lerp(0.5, -1.25, turn), mood: turn > 0.5 ? 'grin' : 'worried', blink: blinkAt(2.2), handR: hand};
    torch = {at: handW(pipAt, pipR, hand), to: V(lerp(-0.4, 0.85, ramp(u, on(1, 'The') - 0.1, on(1, 'blood'))), 1.4 + 0.2 * Math.sin(u * 2), -3.2), k: 5, angle: 0.36};
  } else if (i === 2 || i === 4 || i === 5) {
    pipAt = V(0, 0, 0.35);
    pipR = 0.1;
    const up = i === 2 ? ramp(u, on(2, 'Look'), on(2, 'up') + 0.35) : 1;
    const ask = s > w(4, 'One') - 0.1 && s < c.askEnd;
    const side = i === 2 ? (u < on(2, 'lines') ? -1 : u < on(2, 'blood') + 0.2 ? lerp(-1, 1, ramp(u, on(2, 'lines') + 0.1, on(2, 'blood') + 0.2)) : lerp(1, 0, ramp(u, on(2, 'on'), on(2, 'ceiling')))) : ask ? Math.sin((s - w(4, 'One')) * 2.5) : 0;
    const hand = V(0.36, lerp(1.0, 1.3, up), 0.28);
    const trap = i === 5 && u > on(5, "That's");
    pipPose = {mood: trap ? 'smug' : 'worried', nod: lerp(0, -0.5, up) * (trap ? 0.15 : 1), look: trap ? 0 : side * 0.28, blink: blinkAt(0.9), handR: hand};
    torch = {at: handW(pipAt, pipR, hand), to: V(lerp(1.3, side * 0.75, up), lerp(1.9, 3.1, up), lerp(-1.6, -0.3, up)), k: 6, angle: lerp(0.7, 0.85, ask ? 0 : 1)};
  } else if (i === 8) {
    torch = {at: V(0.75, 1.1, 2.6), to: V(-0.05, 1.35, 0.2), k: 5 * (u > 0.12 ? 1 : 0.02), angle: 0.22};
  } else if ((i === 9 && u >= on(9, 'One') - 0.2) || i === 10) {
    pipAt = V(0.86, 0, 2.35);
    pipR = -0.55;
    const lit = i === 10 || u > on(9, 'One') - 0.02;
    const hand = V(-0.2, 1.08, 0.46);
    pipPose = {mood: lit ? 'shock' : 'worried', look: -1.75, handL: hand};
    const sw = i === 10 ? 1 : ramp(u, on(9, 'One'), on(9, 'patch'));
    const hat = i === 10 ? ramp(u, on(10, 'person') + 0.3, on(10, 'hat')) : 0;
    torch = {at: handW(pipAt, pipR, hand), to: V(lerp(-0.95, 0, sw), lerp(lerp(1.7, 1.05, sw), 1.55, hat), 3.6), k: lit ? lerp(4.2, 3.2, hat) : 0, angle: 0.8};
  }
  const shadowK = i === 11 ? ramp(u, on(11, 'he', 1) - 0.1, on(11, 'alone') + 0.25) : 0;
  const red = g ? kick(u, g.hit, 7) : 0;
  const grade: Grade = {exposure: (g ? 1.5 : i === 9 || i === 10 ? 1.75 : 1.5) * (1 + red * 0.9), sat: g ? 0.78 : 1.15, tint: g ? [1.06, 0.95, 1.04] : [1.02, 0.98, 1.02], vig: g ? 0.8 : i === 9 || i === 10 ? 0.35 : 0.5, bloom: 0.4, grain: 0.012, ao: 0.85};
  return (
    <>
      <CamRig c={shot} />
      <hemisphereLight args={['#5a70b8', '#2a1a10', i === 9 || i === 10 ? 0.7 : 0.5]} />
      <primitive object={moonT} />
      <directionalLight position={[-7, 4.2, -2.2]} target={moonT} color="#8fa8ff" intensity={0.9} />
      <Study lamp={lamp} tents={!g} evidence={!g} pulse={[0, 1].map((n) => { const q = s - (c.askEnd - 5) - n * 0.5; return q < 0 || s > c.askEnd ? 0 : Math.exp(-(q % 1) * 5); }) as [number, number]} voidOn={i !== 9 || u > on(9, 'One') - 0.02} cast={cast} shadow={shadowK > 0 ? {x: lerp(1.75, 0.9, shadowK), a: 0.82 * shadowK} : undefined} />
      {i === 0 || i === 11 || i === 8 ? <pointLight position={[1.1, 2.0, 1.9]} color="#ffc48a" intensity={i === 8 ? 1.2 : 2.6} distance={6} decay={1.6} /> : null}
      {i === 1 || i === 2 || i === 4 || i === 5 ? <pointLight position={[0.9, 1.0, 2.2]} color="#ffc48a" intensity={1.7} distance={3.8} decay={1.6} /> : null}
      {g ? <><pointLight position={[g.x - 0.9, 1.5, -2.2]} color="#ffb27a" intensity={3.2} distance={5} decay={1.5} /><pointLight position={[g.x - 1.2, 2.2, 1.0]} color="#86a4ff" intensity={3} distance={5} decay={1.5} /></> : null}
      {susPose ? <Hero at={susAt} rotY={susR} kit={sus} pose={susPose} /> : null}
      {weapon ? <Candlestick at={weapon.at} dir={weapon.dir} bloody={!g!.clean || u > g!.hit} /> : null}
      {g && weapon ? <Flying n={g.n} k={(u - g.cast[0]) / (g.cast[1] - g.cast[0])} from={weapon.at.clone().addScaledVector(weapon.dir, 0.5)} /> : null}
      {pipAt ? <Hero at={pipAt} rotY={pipR} kit={pip} pose={pipPose} /> : null}
      {torch ? <Torch {...torch} /> : null}
      <SunnyPost focus={shot.focus} coc={shot.coc} fov={shot.fov} frame={f} grade={grade} />
    </>
  );
};

// ───────────────────────── on-screen text ─────────────────────────
const Pill: React.FC<{top: number; pop?: number; children: React.ReactNode}> = ({top, pop = 1, children}) => (
  <div style={{position: 'absolute', top, left: 0, width: W, textAlign: 'center', transform: `scale(${pop})`}}>
    <span style={{display: 'inline-block', background: 'rgba(8,6,10,0.78)', border: '4px solid #111', borderRadius: 16, padding: '8px 26px', fontFamily: heavy, fontWeight: 900, fontSize: 46, color: '#fff'}}>{children}</span>
  </div>
);
const Chip: React.FC<{t: string; pop: number; bg?: string; cross?: number; dim?: number}> = ({t, pop, bg = '#f6f1e4', cross = 0, dim = 0}) => (
  <div style={{position: 'relative', width: 170, height: 104, display: 'flex', alignItems: 'center', justifyContent: 'center', background: bg, border: '7px solid #111', borderRadius: 26, boxShadow: '0 10px 0 rgba(0,0,0,.55)', fontFamily: heavy, fontWeight: 900, fontSize: 68, color: '#1b1418', transform: `scale(${pop})`, opacity: pop <= 0 ? 0 : 1 - dim * 0.5}}>
    {t}
    {cross > 0 ? <svg viewBox="0 0 100 100" style={{position: 'absolute', width: 190, height: 190, transform: `scale(${2 - cross}) rotate(-6deg)`, opacity: cross}}>{['M18 22L82 78', 'M82 22L18 78'].map((p) => <g key={p}><path d={p} stroke="#111" strokeWidth={21} strokeLinecap="round" /><path d={p} stroke="#e3262f" strokeWidth={13} strokeLinecap="round" /></g>)}</svg> : null}
  </div>
);

export const HowManyHits: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = f / fps;
  const plan = buildPlan(ep, timing);
  const L = (k: number) => plan.lineStarts[k];
  const w = (line: number, word: string, nth = 0) => {
    const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9']/g, '');
    const hits = timing.lines[line].words.filter((x) => norm(x.text) === norm(word));
    if (!hits[nth]) throw new Error(`line ${line}: no word ${word} #${nth}`);
    return L(line) + hits[nth].start;
  };
  const i = plan.lineStarts.reduce((a, st, k) => (s >= st - 0.05 ? k : a), 0);
  const u = Math.max(0, s - L(i));
  const askStart = plan.lineEnds[4] + 0.1; // the 5-second test window
  const askEnd = askStart + 5;
  const sw = makeSwings((line, word, nth = 0) => w(line, word, nth) - L(line), (line) => timing.lines[line].duration);
  const {DEMO, FIRST, SECOND, THIRD} = sw;
  const c: Ctx = {s, i, u, d: plan.lineEnds[i] - L(i) + 0.15, L, w, askEnd, sw};
  const shot = camera(c);
  const pop = (t: number) => (s < t ? 0 : spring({frame: f - Math.round(t * fps), fps, config: {damping: 10, stiffness: 240}}));

  // captions: never during the question, the countdown, or over a clue
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const cap = i === 4 ? null : caps.find((x) => s >= x.start && s < x.end && x.start > L(i) - 0.12) ?? null;
  const g7 = i === 3 || i === 6 || i === 7;
  const ceiling = i === 2 || i === 5;
  const capW = ceiling ? 560 : 840;
  const capSize = cap ? Math.min(cap.hot ? 112 : 98, capW / (cap.text.length * 0.74)) : 0;
  const capTop = i === 5 ? 500 : i === 2 ? 320 : i === 9 || i === 10 ? 265 : i === 8 || g7 ? 1170 : 1130;

  const chips = i === 4 || i === 5 || i === 8;
  const trap = w(5, "That's");
  const left = Math.ceil(askEnd - s);
  const hits = i === 6 ? (u >= FIRST.hit ? 1 : 0) : i === 7 ? (u >= THIRD.hit ? 3 : u >= SECOND.hit ? 2 : 1) : 0;
  const lines = i === 7 ? (u >= THIRD.cast[1] - 0.2 ? 2 : u >= SECOND.cast[1] - 0.2 ? 1 : 0) : 0;
  const bump = (at: number) => 1 + 0.35 * kick(s, at, 8);
  const hitPop = i === 6 ? bump(L(6) + FIRST.hit) : Math.max(bump(L(7) + SECOND.hit), bump(L(7) + THIRD.hit));
  const linePop = Math.max(bump(L(7) + SECOND.cast[1] - 0.2), bump(L(7) + THIRD.cast[1] - 0.2));
  const flash = i === 6 ? kick(u, FIRST.hit, 12) : i === 7 ? kick(u, SECOND.hit, 12) + kick(u, THIRD.hit, 12) : 0;

  const splats = (line: number, g: Swing): [string, number, number][] => Array.from({length: 6}, (_, k) => ['crime-splat', L(line) + lerp(g.cast[0], g.cast[1], k / 5), 0.32]);
  const sfx: [string, number, number][] = [
    ['crime-hum', 0, 0.1], ['crime-hum', L(11), 0.1],
    ...[0.02, 0.36].map((t) => ['crime-step', L(1) + t, 0.55] as [string, number, number]),
    ['crime-click', L(1) + 0.02, 0.6],
    ['crime-swish', w(2, 'up') - 0.1, 0.35],
    ['crime-swish', w(3, 'swing'), 0.6], ...splats(3, DEMO),
    ...['One', 'Two', 'three'].map((x) => ['pop', w(4, x), 0.5] as [string, number, number]),
    ...Array.from({length: 10}, (_, k) => [k % 2 ? 'crime-tock' : 'crime-tick', askStart + k * 0.5, k % 2 ? 0.4 : 0.65] as [string, number, number]),
    ...[0, 1, 2, 3, 4].map((k) => ['crime-heart', askStart + k + 0.02, 0.5 + k * 0.07] as [string, number, number]),
    ['slam', trap, 0.5],
    ['crime-swish', w(6, 'first'), 0.5], ['shine', w(6, 'clean') - 0.05, 0.3], ['punch', L(6) + FIRST.hit, 0.8],
    ['crime-swish', w(7, 'hit') - 0.15, 0.6], ...splats(7, SECOND), ['punch', L(7) + SECOND.hit, 0.8],
    ['crime-swish', w(7, 'hit', 1) - 0.15, 0.6], ...splats(7, THIRD), ['punch', L(7) + THIRD.hit, 0.9],
    ['crime-click', L(8) + 0.1, 0.6], ['ding', w(8, 'three'), 0.35],
    ['zap', L(9) - 0.05, 0.22], ['crime-step', L(9) + 0.35, 0.6], ['crime-step', L(9) + 0.8, 0.6],
    ['crime-click', w(9, 'One') - 0.04, 0.8], ['boom', w(9, 'One') + 0.05, 0.45],
    ['boom', w(10, 'hat'), 0.4],
    ['creak', w(11, 'alone') + 0.05, 0.45],
  ];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
        <Scene c={c} shot={shot} f={f} />
      </ThreeCanvas>
      {flash > 0.02 ? <AbsoluteFill style={{background: '#d4141f', opacity: Math.min(0.55, flash * 0.6)}} /> : null}
      {i === 4 || (i === 5 && s < trap) ? <Pill top={250} pop={Math.min(1, 0.6 + 0.4 * pop(L(4)))}>HOW MANY HITS?{s >= askStart && s < askEnd ? <span style={{color: '#ffd23a', display: 'inline-block', width: 52, transform: `scale(${1 + 0.35 * Math.exp(-(1 - ((askEnd - s) % 1)) * 8)})`}}>{left}</span> : null}</Pill> : null}
      {chips ? (
        <div style={{position: 'absolute', top: 340, left: 0, width: W, display: 'flex', justifyContent: 'center', gap: 28}}>
          <Chip t="1" pop={pop(w(4, 'One'))} dim={s > trap || i === 8 ? 1 : 0} />
          <Chip t="2" pop={pop(w(4, 'Two'))} bg={i === 5 && u > w(5, 'two', 1) - L(5) ? '#ffd23a' : undefined} cross={i === 8 ? 1 : clamp01((s - trap) / 0.12)} />
          <Chip t="3+" pop={pop(w(4, 'three')) * (i === 8 ? 1 + 0.22 * ramp(s, w(8, 'three') - 0.05, w(8, 'three') + 0.1) : 1)} bg={i === 8 && s > w(8, 'three') - 0.05 ? '#5fd068' : undefined} />
        </div>
      ) : null}
      {i === 6 || i === 7 ? (
        <Pill top={250}>HITS <span style={{color: '#ffd23a', display: 'inline-block', transform: `scale(${hitPop})`}}>{hits}</span>&nbsp;&nbsp;&nbsp;LINES <span style={{color: '#ff5a5a', display: 'inline-block', transform: `scale(${linePop})`}}>{lines}</span></Pill>
      ) : null}
      {cap ? (
        <div style={{position: 'absolute', top: capTop, left: 0, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 1, color: cap.hot ? '#ffd23a' : '#fff',
          WebkitTextStroke: `${Math.round(capSize * 0.12)}px #111`, paintOrder: 'stroke fill', textShadow: '0 7px 0 rgba(0,0,0,.5)', transform: `scale(${0.6 + 0.4 * spring({frame: f - Math.round(cap.start * fps) + (cap.start === 0 ? 20 : 0), fps, config: {damping: 10, stiffness: 260}})})`, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>{cap.text}</div>
      ) : null}
      {/* no music: voice, foley and a little night wind only */}
      <Audio src={staticFile('sfx/wind.wav')} volume={0.07} />
      {timing.lines.map((ln, k) => <Sequence key={k} from={Math.round(L(k) * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {sfx.map(([file, t, v], k) => <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={75}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
export const hitsFrames = (ep: StoryEpisode, t: Timing) => { const p = buildPlan(ep, t); return Math.ceil((p.lineEnds[p.lineEnds.length - 1] + HOLD) * FPS); };
