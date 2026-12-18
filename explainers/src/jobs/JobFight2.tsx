// Job Fight #2 (v2): Firefighter vs Chef. Sunny 3D, NO music (cut as if there were).
// v2 after owner feedback (2026-12-17): the fight is shot SIDE-ON like a fighting game, the firefighter
// always screen-LEFT and the chef always screen-RIGHT (same sides as the health bars, the camera never
// crosses the line), real COMBO strings with a hit counter, blocks and counters inside a round, text in a
// band ABOVE the fighters, no countdown, and a "who should fight next? comment" ending over the locker reel
// (which also loops into frame 0).
// Audio-first: every beat is pinned to a WORD of the narration (episodes/job-fight-2.json).
// Stages run along world X (camera on +Z looking -Z). Every motion is a pure function of time.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {useThree} from '@react-three/fiber';
import {H, Hero, NIGHT, Outfit, PIP, Pose, Seg, Sky, SunnyPost, V, W, canvasTex, clamp01, easeOut, hash, lerp, smoother, std, useHeroKit, useSkyEnv} from '../sunny/engine';
import {DOC, ELEC, NameCard, Shot, SpeedLines, asphaltTex, facadeTex, glowTex, heavy, plasterTex, smokeTex, tileTex} from './JobFightTest';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, buildPlan} from '../story/timeline';

const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
const kick = (x: number, at: number, rate = 9) => (x < at ? 0 : Math.exp(-(x - at) * rate));
const out3 = (u: number) => 1 - (1 - clamp01(u)) ** 3;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

// ───────────────────────── cast ─────────────────────────
export const FIRE: Outfit = {coat: '#c9a356', hat: '#3a2f25', trim: '#2b2b2b', boots: '#1a1a1a', skin: '#e8b48e', bare: true, job: 'firefighter'};
export const CHEF: Outfit = {coat: '#fbfaf6', hat: '#8d5a3b', trim: '#d8322a', boots: '#1d1d22', skin: '#8d5a3b', bare: true, job: 'chef'};
const MECH: Outfit = {coat: '#2f5f9e', hat: '#1f2a3a', trim: '#1f3a63', boots: '#2a2a2a', skin: '#d9a77f', bare: true, hair: '#5a3a22'};
const PILOT: Outfit = {coat: '#1c2a4a', hat: '#f2f2ee', trim: '#d9b44a', boots: '#111', skin: '#f1d7bf', bare: true, hair: '#2a2420'};
const BUTLER: Outfit = {coat: '#1d1d24', hat: '#f4efe4', trim: '#f4efe4', boots: '#111', skin: '#e9c7a6', bare: true, hair: '#6d6d70', butler: true};
const GUARD: Outfit = {coat: '#d8322a', hat: '#d8322a', trim: '#ffffff', boots: '#e0b050', skin: '#c98d62', bare: true, hair: '#e0b050'};
const JOBS = ['FIREFIGHTER', 'MECHANIC', 'ON BREAK', 'ELECTRICIAN', 'DOCTOR', 'CHEF', 'PILOT', 'BUTLER', 'LIFEGUARD', 'FARMER'];
const SP = 1.18; // locker spacing (m)

// ───────────────────────── the beat sheet, built from the narration ─────────────────────────
export const beats = (ep: StoryEpisode, t: Timing) => {
  const p = buildPlan(ep, t);
  const L = p.lineStarts, E = p.lineEnds;
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9']/g, '');
  const w = (line: number, word: string, nth = 0) => {
    const hits = t.lines[line].words.filter((x) => norm(x.text) === norm(word));
    if (!hits[nth]) throw new Error(`line ${line}: no word ${word} #${nth}`);
    return L[line] + hits[nth].start;
  };
  const landA = w(1, 'break') - 0.05, landC = w(3, 'chef') - 0.06;
  const p2 = w(7, 'lands') + 0.02;
  const smash = w(9, 'Out') + 0.02;
  const h4 = w(12, 'combo');
  const launch = h4 + 0.34;
  const kick2 = L[16] - 0.75;
  const loopAt = E[17] + 0.55;
  return {
    p, L, E, w,
    // locker reel + VS
    landA, spinB: w(1, 'Spin'), landB: L[2] - 0.08, spinC: L[3], crawl: w(3, 'rival') + 0.25, landC,
    vs: landC + 0.8, vsSlam: w(4, 'versus'), ffName: L[4], chefName: w(4, 'chef'), fight: w(4, 'Fight'),
    // round 1: kitchen
    round1: L[5], k1: w(6, 'knife'), k2: w(6, 'combo'), dashC: w(7, 'but') - 0.28, p1: w(7, 'pan') + 0.02, p2, p3: p2 + 0.24,
    f1: w(8, 'swings') + 0.04, f2: w(8, 'back') + 0.08, f3: w(8, 'Three') + 0.04,
    ignite: w(9, 'catches') - 0.05, fireOn: w(9, 'fire'), smash, alley: smash + 0.42,
    // round 2: alley
    ffLand: smash + 0.87, round2: L[10], ext: w(10, 'Extinguisher'), c1: w(11, 'fights') + 0.05, c2: w(11, 'through') + 0.05,
    hoseGrab: w(12, 'hose') - 0.35, h1: w(12, 'hose') + 0.12, h2: w(12, 'Five'), h3: w(12, 'hit'), h4, launch, roof: launch + 0.45,
    // round 3: roof
    chefLand: launch + 0.95, round3: L[13], climb: L[13] + 0.15, superCut: w(13, 'Blowtorch') - 0.05, ring: w(13, 'super') + 0.12,
    standUp: w(14, 'coat'), walkOut: w(14, 'tested'), outT: w(14, 'oven'),
    water: L[15] - 0.05, push: w(15, 'beats'), steam: w(15, 'fire') + 0.12, ko: w(15, 'Knockout'),
    // kicker + the comment ending
    kick2, dumpLand: kick2 + 0.3, peek: L[16] + 0.3, ffDrop: w(16, 'fires') - 0.5, spritz: w(16, 'put'),
    outro: L[17] - 0.1, loopAt, end: loopAt + 0.5,
  };
};
type B = ReturnType<typeof beats>;
export const jobFight2Frames = (ep: StoryEpisode, t: Timing) => Math.ceil(beats(ep, t).end * FPS);

type Zone = 'lockers' | 'vs' | 'kitchen' | 'alley' | 'roof' | 'kicker' | 'outro';
const zone = (b: B, s: number): Zone => (s >= b.outro ? 'outro' : s < b.vs ? 'lockers' : s < b.fight ? 'vs' : s < b.alley ? 'kitchen' : s < b.roof ? 'alley' : s < b.kick2 ? 'roof' : 'kicker');

/** the reel: which locker index sits under the marker at time s (float) */
const reel = (b: B, s: number) => {
  if (s >= b.outro) return -14 - 11 * (b.loopAt - s); // the ending spins at frame 0's speed and meets it at the loop
  if (s < b.landA) return 2 - 16 * (1 - out3(s / b.landA));
  if (s < b.spinB) return 2 + 0.05 * Math.sin((s - b.landA) * 40) * kick(s, b.landA, 9);
  if (s < b.landB) return 2 + 8 * out3((s - b.spinB) / (b.landB - b.spinB));
  if (s < b.spinC) return 10 + 0.05 * Math.sin((s - b.landB) * 40) * kick(s, b.landB, 9);
  if (s < b.crawl) return 10 + 14 * out3((s - b.spinC) / (b.crawl - b.spinC));
  if (s < b.landC - 0.13) return 24 + 0.03 * Math.sin((s - b.crawl) * 26);
  return 24 + smoother((s - (b.landC - 0.13)) / 0.13) + 0.05 * Math.sin((s - b.landC) * 40) * kick(s, b.landC, 9);
};

// ───────────────────────── the fight: hits, combos, health ─────────────────────────
type Move = 'axe' | 'jab' | 'charge' | 'ext' | 'jet' | 'knife' | 'pan' | 'back' | 'upper' | 'flame' | 'torch' | 'steam';
/** by: 0 firefighter, 1 chef. kb = push-back (m); perm = the push-back stays */
type Hit = {t: number; by: 0 | 1; move: Move; dmg: number; kb: number; block?: boolean; perm?: boolean; big?: boolean};
const HITS = (b: B): Hit[] => [
  {t: b.k1 + 0.28, by: 1, move: 'knife', dmg: 1, kb: 0.08, block: true},
  {t: b.k2 + 0.28, by: 1, move: 'knife', dmg: 1, kb: 0.08, block: true},
  {t: b.p1, by: 1, move: 'pan', dmg: 6, kb: 0.2},
  {t: b.p2, by: 1, move: 'back', dmg: 6, kb: 0.2},
  {t: b.p3, by: 1, move: 'upper', dmg: 8, kb: 0.45, big: true},
  {t: b.f1, by: 0, move: 'axe', dmg: 7, kb: 0.22},
  {t: b.f2, by: 0, move: 'jab', dmg: 7, kb: 0.22},
  {t: b.f3, by: 0, move: 'charge', dmg: 12, kb: 0.8, perm: true, big: true},
  {t: b.smash, by: 1, move: 'flame', dmg: 18, kb: 0, big: true},
  {t: b.ext + 0.15, by: 0, move: 'ext', dmg: 8, kb: 0.35, perm: true},
  {t: b.c1, by: 1, move: 'pan', dmg: 8, kb: 0.25},
  {t: b.c2, by: 1, move: 'back', dmg: 10, kb: 0.35},
  {t: b.h1, by: 0, move: 'jet', dmg: 5, kb: 0.3, perm: true},
  {t: b.h2, by: 0, move: 'jet', dmg: 5, kb: 0.3, perm: true},
  {t: b.h3, by: 0, move: 'jet', dmg: 5, kb: 0.3, perm: true},
  {t: b.h4, by: 0, move: 'jet', dmg: 5, kb: 0.3, perm: true},
  {t: b.launch, by: 0, move: 'jet', dmg: 14, kb: 0, big: true},
  {t: b.ring, by: 1, move: 'torch', dmg: 27, kb: 0, big: true},
  {t: b.steam, by: 0, move: 'steam', dmg: 32, kb: 0, big: true},
];
/** combo strings shown with a hit counter (attacker side) */
const COMBOS = (b: B): {by: 0 | 1; hits: number[]}[] => [
  {by: 1, hits: [b.p1, b.p2, b.p3]},
  {by: 0, hits: [b.f1, b.f2, b.f3]},
  {by: 1, hits: [b.c1, b.c2]},
  {by: 0, hits: [b.h1, b.h2, b.h3, b.h4, b.launch]},
];
const stops = (b: B): [number, number][] => [[b.p3, 0.08], [b.f3, 0.1], [b.smash, 0.16], [b.launch, 0.12], [b.ring, 0.1], [b.steam, 0.14]];
/** hit-stop: action freezes for d seconds at t, then catches up over 0.6 s */
const hs = (b: B, s: number) => {
  let x = s;
  for (const [t, d] of stops(b)) {
    if (s < t) continue;
    if (s < t + d) x -= s - t;
    else x -= d * Math.max(0, 1 - (s - t - d) / 0.6);
  }
  return x;
};

// ───────────────────────── fighters ─────────────────────────
type Fig = {p: THREE.Vector3; rot: number; spin: number; lie: number; pose: Pose; armed: boolean};
type Gear = {axe: number | null; ext: boolean; nozzle: boolean; knives: number; pan: boolean; panFire: number; panSwing: number; torch: boolean};
const FF_ROT = Math.PI / 2 - 0.42, CH_ROT = -Math.PI / 2 + 0.42; // facing +x / -x, turned a little to camera so faces read
const yaw = (v: THREE.Vector3, rot: number) => v.clone().applyAxisAngle(V(0, 1, 0), rot);
const handW = (p: THREE.Vector3, rot: number, h: THREE.Vector3) => p.clone().add(yaw(h, rot));
/** piecewise-smooth keyframes [t, x] */
const keys = (s: number, k: [number, number][]) => {
  if (s <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (s < k[i][0]) return lerp(k[i - 1][1], k[i][1], smoother((s - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
  return k[k.length - 1][1];
};
const zoneStart = (b: B, z: Zone) => (z === 'kitchen' ? b.fight : z === 'alley' ? b.alley : z === 'roof' ? b.roof : z === 'kicker' ? b.kick2 : 0);
/** push-back on fighter `who` from the hits it took in this zone */
const pushback = (b: B, s: number, who: 0 | 1, z: Zone) => {
  let dx = 0;
  const dir = who === 0 ? -1 : 1;
  for (const h of HITS(b)) {
    if (h.by === who || s < h.t || h.t < zoneStart(b, z)) continue;
    dx += dir * h.kb * easeOut((s - h.t) / 0.22) * (h.perm ? 1 : 1 - ramp(s, h.t + 0.5, h.t + 1.1));
  }
  return dx;
};
/** strike phase of fighter `who`: the active move + u (0 windup start .. 0.45 contact .. 1 recovered) */
const striking = (b: B, s: number, who: 0 | 1) => {
  for (const h of HITS(b)) {
    if (h.by !== who) continue;
    const t0 = h.move === 'knife' ? h.t - 0.28 : h.t; // knives leave the hand 0.28 s before they arrive
    if (s > t0 - 0.2 && s < t0 + 0.25) return {move: h.move, u: (s - (t0 - 0.2)) / 0.45};
  }
  return null;
};
const reacting = (b: B, s: number, who: 0 | 1) => {
  for (const h of HITS(b)) {
    if (h.by === who) continue;
    if (h.block && s > h.t - 0.15 && s < h.t + 0.22) return {block: true, k: 1};
    if (!h.block && s > h.t && s < h.t + 0.34) return {block: false, k: 1 - (s - h.t) / 0.34};
  }
  return null;
};

const cast = (b: B, s0: number): {f: Fig; c: Fig; fg: Gear; cg: Gear} => {
  const s = hs(b, s0);
  const z = zone(b, s0);
  const bob = (ph: number) => 0.025 * Math.abs(Math.sin(s * 7 + ph));
  const f: Fig = {p: V(-0.9, 0, 0), rot: FF_ROT, spin: 0, lie: 0, pose: {mood: 'angry'}, armed: true};
  const c: Fig = {p: V(0.9, 0, 0), rot: CH_ROT, spin: 0, lie: 0, pose: {mood: 'smug'}, armed: true};
  const fg: Gear = {axe: null, ext: false, nozzle: false, knives: 0, pan: false, panFire: 0, panSwing: 0, torch: false};
  const cg: Gear = {...fg};
  if (z === 'lockers' || z === 'vs' || z === 'outro') return {f, c, fg, cg};

  // idle fighting stances (bounce)
  const ffStance = (): Pose => ({mood: 'angry', lean: 0.06, handL: V(-0.14, 1.1, 0.3), handR: V(0.2, 1.0, 0.27)});
  const chStance = (): Pose => ({mood: 'smug', lean: 0.06, handL: V(-0.24, 1.08, 0.24), handR: V(0.3, 1.05, 0.26)});
  f.pose = ffStance(); c.pose = chStance();
  f.p.y = bob(0); c.p.y = bob(1.3);

  if (z === 'kitchen') {
    fg.axe = 0.5; cg.pan = true;
    f.p.x = keys(s, [[b.f3 - 0.22, -0.9], [b.f3, -0.5], [b.f3 + 0.35, -0.5], [b.f3 + 0.8, -0.9]]);
    c.p.x = keys(s, [[b.dashC, 0.9], [b.p1 - 0.1, 0.0]]);
    if (s > b.ignite - 0.3) c.p.x = lerp(0.8, -0.05, ramp(s, b.smash - 0.34, b.smash - 0.08)); // the flambe dash
    cg.knives = s > b.k1 - 0.6 && s < b.k2 - 0.23 ? (s < b.k1 - 0.28 ? 2 : 1) : 0;
    cg.panFire = 0.35 * ramp(s, b.ignite, b.fireOn) + 0.5 * ramp(s, b.fireOn - 0.1, b.fireOn + 0.15);
    if (s > b.ignite - 0.15 && s < b.smash - 0.34) c.pose = {mood: 'grin', lean: -0.05, handL: V(-0.24, 1.08, 0.3), handR: V(0.34, 1.05, 0.4)};
  }
  if (z === 'alley') {
    f.p.x = -0.95;
    c.p.x = keys(s, [[b.c1 - 0.42, 0.9], [b.c1 - 0.1, -0.3]]);
    fg.ext = s > b.ext - 0.55 && s < b.hoseGrab; fg.nozzle = s >= b.hoseGrab;
    cg.pan = true; cg.panFire = s < b.ext ? 0.22 : 0;
    if (s < b.ffLand) { // blown out of the kitchen door (right), flying left
      const k = clamp01((s - b.alley) / (b.ffLand - b.alley));
      f.p = V(lerp(1.3, -0.8, k), 1.1 * (1 - k) + 0.9 * Math.sin(Math.PI * k), lerp(-1.7, 0, k));
      f.spin = 1.4 + k * 4.2; f.pose = {mood: 'shock', armsUp: 0.8}; f.armed = false;
    } else if (s < b.round2 + 0.1) { // skid, then up
      const up = ramp(s, b.round2 - 0.55, b.round2 + 0.1);
      f.p = V(-0.8 - 0.15 * easeOut((s - b.ffLand) / 0.4), 0, 0);
      f.lie = 1 - up; f.armed = up > 0.9; f.pose = up < 0.5 ? {mood: 'worried'} : ffStance();
    }
    if (s < b.c1 - 0.42) { // the chef walks out of the door after them
      const door = ramp(s, b.ffLand + 0.2, b.ffLand + 1.1);
      c.p = V(lerp(1.3, 0.9, door), s < b.ffLand + 0.2 ? -20 : c.p.y, lerp(-1.6, 0, door));
      c.pose = {...chStance(), mood: 'grin', walk: door > 0 && door < 1 ? s * 10 : 0, walkAmt: door > 0 && door < 1 ? 0.8 : 0};
    }
    if (fg.ext) f.pose = {mood: 'angry', lean: 0.1, handL: V(-0.05, 1.15, 0.42), handR: V(0.15, 1.0, 0.3)};
    if (s > b.ext + 0.15 && s < b.c1 - 0.45) c.pose = {mood: 'shock', lean: -0.25, handL: V(-0.1, 1.45, 0.3), handR: V(0.3, 1.2, 0.1), look: 0.3 * Math.sin(s * 12)};
    if (fg.nozzle) f.pose = {mood: 'angry', lean: 0.16, handL: V(-0.06, 1.15, 0.4), handR: V(0.06, 1.1, 0.26)};
  }
  if (z === 'roof') {
    fg.nozzle = true; cg.torch = s > b.superCut - 0.4;
    const land = clamp01((s - b.roof) / (b.chefLand - b.roof));
    if (s < b.chefLand) { c.p = V(lerp(1.6, 0.9, land), 7 * (1 - land * land), 0); c.spin = -3 - land * 5; c.pose = {mood: 'shock', armsUp: 1}; c.armed = false; }
    else c.p.y -= 0.12 * kick(s, b.chefLand, 9);
    const cl = ramp(s, b.climb, b.climb + 0.6), walk = ramp(s, b.climb + 0.6, b.climb + 1.1);
    f.p = V(lerp(-3.1, -1.0, lerp(0.35 * cl, 1, walk)), lerp(-1.3, 0, cl) + 0.4 * Math.sin(Math.PI * cl) + bob(0) * walk, 0);
    if (cl < 1) { f.pose = {mood: 'angry', handL: V(-0.2, 1.6, 0.35), handR: V(0.2, 1.6, 0.35)}; f.armed = false; }
    else f.pose = {mood: 'angry', lean: 0.12, handL: V(-0.06, 1.15, 0.4), handR: V(0.06, 1.1, 0.26), walk: walk < 1 ? s * 10 : 0, walkAmt: walk < 1 ? 0.8 : 0};
    if (cg.torch && s > b.chefLand) c.pose = {mood: 'grin', lean: 0.12, handL: V(-0.12, 1.25, 0.45), handR: V(0.24, 1.05, 0.25)};
    if (s > b.ring) { // down in the ring of fire
      const dn = ramp(s, b.ring + 0.05, b.ring + 0.45);
      f.lie = 0.9 * dn; f.armed = dn < 0.3; f.pose = {mood: 'worried', handL: V(-0.25, 0.9, 0.35), handR: V(0.25, 0.9, 0.35)};
      const laugh = [b.ring + 0.9, b.ring + 1.6].find((t) => s > t && s < t + 0.6);
      if (laugh !== undefined) c.pose = {mood: 'grin', lean: -0.2, handL: V(-0.12, 1.6, 0.45), handR: V(0.3, 1.4, 0.2), look: 0.2 * Math.sin((s - laugh) * 30)};
    }
    if (s > b.standUp) { // the comeback: up inside the fire and out of it
      const up = ramp(s, b.standUp, b.standUp + 0.5), wk = ramp(s, b.walkOut, b.outT + 0.1);
      f.p.x = lerp(-1.0, -0.65, wk); f.p.y = 0; f.lie = 0.9 * (1 - up); f.armed = up > 0.7;
      f.pose = {mood: 'angry', lean: 0.1, handL: V(-0.06, 1.15, 0.4), handR: V(0.06, 1.1, 0.26), walk: wk > 0 && wk < 1 ? s * 7 : 0, walkAmt: wk > 0 && wk < 1 ? 0.6 : 0};
      c.pose = {mood: 'shock', lean: -0.1, handL: V(-0.12, 1.25, 0.45), handR: V(0.24, 1.05, 0.25)};
    }
    if (s > b.water - 0.1) { // water vs fire
      c.pose = {mood: s > b.push ? 'shock' : 'angry', lean: 0.2 - 0.4 * ramp(s, b.push, b.steam), handL: V(-0.12, 1.25, 0.45), handR: V(0.24, 1.05, 0.25)};
      c.p.x += 0.35 * ramp(s, b.push, b.steam);
      f.p.x += 0.04 * Math.sin(s * 40) * (s < b.steam ? 1 : 0);
    }
    if (s > b.steam) { // blown off the roof, screen right
      const k = s - b.steam;
      c.p = V(c.p.x + 7 * easeOut(k / 0.9), 1.2 * Math.sin(Math.min(k, 0.5) * 3) - 6 * Math.max(0, k - 0.5) ** 2, 0);
      c.spin = -k * 8; c.pose = {mood: 'shock', armsUp: 1}; c.armed = false; cg.torch = false;
    }
    return {f, c, fg, cg};
  }
  if (z === 'kicker') { // back in the alley: the chef drops into the dumpster, the firefighter drops in and puts the toque out
    fg.nozzle = true; c.armed = false;
    const dropK = clamp01((s - b.kick2) / (b.dumpLand - b.kick2));
    if (s < b.dumpLand) { c.p = V(2.6, 8 * (1 - dropK * dropK), -1.1); c.spin = -dropK * 5; c.pose = {mood: 'shock', armsUp: 1}; }
    else {
      const pk = ramp(s, b.peek, b.peek + 0.5);
      c.p = V(2.6, -0.95 + 0.85 * pk, -1.1); c.rot = CH_ROT + 0.5;
      c.pose = {mood: s > b.spritz + 0.3 ? 'worried' : 'shock', handL: V(-0.3, 1.25, 0.3), handR: V(0.3, 1.25, 0.3)};
    }
    const fd = clamp01((s - b.ffDrop) / 0.45);
    f.p = s < b.ffDrop ? V(0.9, 30, 0) : V(0.9, 4.5 * (1 - fd) ** 2, 0);
    f.pose = s < b.ffDrop + 0.45 ? {mood: 'angry', armsUp: 0.7} : {mood: 'smug', lean: 0.1, handL: V(-0.06, 1.15, 0.4), handR: V(0.06, 1.1, 0.26), nod: 0.1};
    f.armed = s > b.ffDrop + 0.35;
    if (s > b.ffDrop) f.p.y -= 0.1 * kick(s, b.ffDrop + 0.45, 8);
    return {f, c, fg, cg};
  }

  // strikes, blocks and hit reactions (kitchen + alley)
  f.p.x += pushback(b, s, 0, z);
  if (!(z === 'kitchen' && s > b.ignite - 0.3)) c.p.x += pushback(b, s, 1, z);
  const fs = striking(b, s, 0), cs = striking(b, s, 1);
  const fr = reacting(b, s, 0), cr = reacting(b, s, 1);
  const wind = (u: number) => clamp01(u / 0.45), hit = (u: number) => clamp01((u - 0.38) / 0.12);
  if (fs && z === 'kitchen') {
    const a = wind(fs.u), k = hit(fs.u);
    if (fs.move === 'axe') { f.pose = {mood: 'angry', lean: 0.25 * k, handL: V(0.02, lerp(lerp(1.1, 1.6, a), 1.1, k), lerp(0.1, 0.45, k)), handR: V(0.12, lerp(lerp(1.0, 1.65, a), 1.15, k), lerp(0.0, 0.5, k))}; fg.axe = lerp(lerp(0.5, -0.9, a), 1.5, k); }
    if (fs.move === 'jab') { f.pose = {mood: 'angry', lean: 0.28 * k, handL: V(-0.05, 1.3, lerp(0.25, 0.6, k)), handR: V(0.1, 1.3, lerp(0.15, 0.5, k))}; fg.axe = 1.57; }
    if (fs.move === 'charge') { f.pose = {mood: 'angry', lean: 0.45, handL: V(-0.22, 1.1, 0.2), handR: V(0.25, 0.92, 0.12)}; fg.axe = 0.3; }
  }
  if (cs) {
    const a = wind(cs.u), k = hit(cs.u);
    if (cs.move === 'knife') c.pose = {mood: 'grin', lean: 0.1 * k, handL: V(-0.24, 1.0, 0.25), handR: V(lerp(0.32, 0.15, k), lerp(1.5, 1.35, k), lerp(-0.1, 0.55, k))};
    if (cs.move === 'pan') { c.pose = {mood: 'angry', lean: 0.2 * k, handL: V(-0.24, 1.08, 0.25), handR: V(lerp(0.45, -0.05, k), 1.25, lerp(0.05 * a, 0.5, k))}; cg.panSwing = k; }
    if (cs.move === 'back') { c.pose = {mood: 'angry', lean: 0.2 * k, handL: V(-0.24, 1.08, 0.25), handR: V(lerp(-0.3, 0.35, k), 1.28, lerp(0.15, 0.5, k))}; cg.panSwing = k; }
    if (cs.move === 'upper' || cs.move === 'flame') { c.pose = {mood: 'grin', lean: 0.15 * k, handL: V(-0.24, 1.08, 0.25), handR: V(lerp(0.25, 0.1, k), lerp(0.75, 1.85, k), lerp(0.3, 0.45, k))}; cg.panSwing = k; }
  }
  if (fr && f.armed) {
    if (fr.block) { f.pose = {mood: 'angry', lean: 0, handL: V(-0.05, 1.32, 0.38), handR: V(0.08, 1.25, 0.42)}; if (fg.axe !== null) fg.axe = 0.12; }
    else { f.pose = {mood: 'shock', lean: -0.3 * fr.k, handL: V(-0.3, 1.4, 0.1), handR: V(0.3, 1.3, 0.1)}; if (fg.axe !== null) fg.axe = -0.3; }
  }
  if (cr && !cr.block && c.armed) c.pose = {mood: 'shock', lean: -0.3 * cr.k, handL: V(-0.3, 1.4, 0.1), handR: V(0.3, 1.3, 0.1)};
  if (z === 'alley' && s > b.hoseGrab) f.p.x -= [b.h1, b.h2, b.h3, b.h4, b.launch].reduce((a, t) => a + 0.06 * kick(s, t, 10), 0); // recoil on each jet
  if (z === 'alley' && s > b.launch) { // the last jet launches the chef up the building
    const t = s - b.launch;
    c.p = V(c.p.x + 1.2 * t, 11 * t, 0); c.spin = -t * 7; c.pose = {mood: 'shock', armsUp: 1}; c.armed = false;
  }
  if (z === 'kitchen' && s > b.smash) { // the flambe uppercut: the firefighter flies out of the left door
    const t = s - b.smash;
    f.p = V(-0.9 - 9 * t, 0.2 + 2.4 * t - 2 * t * t, 0); f.spin = t * 9; f.pose = {mood: 'shock', armsUp: 0.8}; f.armed = false;
  }
  return {f, c, fg, cg};
};

// ───────────────────────── cameras (always from +Z: the firefighter stays screen-left) ─────────────────────────
const sh = (pos: THREE.Vector3, look: THREE.Vector3, fov: number, focus: number, coc: number, x: Partial<Shot> = {}): Shot => ({pos, look, fov, focus, coc, ...x});
/** the fighting-game camera: straight-on, framed so the feet sit low and the text band above stays clear */
const sideRaw = (mx: number, D: number, x: Partial<Shot> = {}, lookY = 1.17, ox = 0, h = 1.25) => sh(V(mx + ox, h, D), V(mx, lookY, 0), 50, D, 2.5, x);
/** smoothed midpoint + spread of the fighters who are on stage, so the camera follows calmly and keeps both in */
const framing = (b: B, s: number) => {
  let m = 0, sp = 0;
  for (const d of [0, 0.1, 0.2, 0.3]) {
    const {f, c} = cast(b, Math.max(0, s - d));
    const xs = [f, c].filter((g) => g.p.y < 2.5 && g.p.y > -0.5 && Math.abs(g.p.x) < 3).map((g) => g.p.x);
    const lo = xs.length ? Math.min(...xs) : 0, hi = xs.length ? Math.max(...xs) : 0;
    m += (lo + hi) / 2; sp += hi - lo;
  }
  return {m: m / 4, sp: sp / 4};
};
const HALF_W = Math.tan((25 * Math.PI) / 180) * (W / H); // half frame width per metre of distance
const shakeAt = (b: B, s: number) => HITS(b).reduce((a, h) => a + (s > h.t ? kick(s, h.t, 7) * (h.big ? 1.4 : h.block ? 0.35 : 0.6) : 0), 0);

const shot = (b: B, s: number): Shot => {
  const z = zone(b, s);
  if (z === 'lockers' || z === 'outro') {
    const p = z === 'outro' ? 0 : Math.max(s > b.landB && s < b.spinC ? ramp(s, b.landB, b.landB + 0.6) : 0, s > b.landC ? ramp(s, b.landC, b.landC + 0.6) : 0);
    const speed = Math.abs(reel(b, s + 1 / 60) - reel(b, s - 1 / 60)) * 30;
    return sh(V(0, 1.38 - 0.06 * p, 4.9 - 1.35 * p), V(0, 1.22 + 0.08 * p, 0), 50, 4.9 - 1.35 * p, 3,
      {shake: Math.min(0.5, speed * 0.02) + (z === 'outro' ? 0 : kick(s, b.landA, 9) * 0.5 + kick(s, b.landB, 9) * 0.9 + kick(s, b.landC, 9) * 0.9), roll: 0.02 * Math.sin(s * 1.3)});
  }
  if (z === 'vs') {
    const k = ramp(s, b.vs, b.fight);
    return sh(V(0, 1.25, 5.2 - 0.5 * k), V(0, 1.1, 0), 40, 4.9, 2, {shake: kick(s, b.vsSlam, 6) * 1.1 + kick(s, b.fight, 8) * 0.8});
  }
  const fr = framing(b, s);
  const m = fr.m;
  const fit = (D: number) => Math.max(D, (fr.sp / 2 + 0.6) / HALF_W); // never crop a fighter out
  const side = (mx: number, D: number, x: Partial<Shot> = {}, lookY = 1.17, ox = 0, h = 1.25) => sideRaw(mx, fit(D), x, lookY, ox, h);
  const close = (ox: number, roll: number, extra = 0) => side(m, 4.5, {shake: shakeAt(b, s) + extra, roll}, 1.45, ox, 1.38); // tighter, framed lower so heads stay under the text band
  const shake = shakeAt(b, s);
  if (z === 'kitchen') {
    if (s < b.round1 + 0.9) return side(m, lerp(7.2, 6.0, ramp(s, b.fight, b.round1 + 0.9)), {shake});
    if (s < b.dashC) return side(m, 5.6, {shake}, 1.17, 0.7); // the knife volley, a touch from the chef's side
    if (s < b.p3 + 0.5) return close(0.25, 0.04); // the pan string
    if (s < b.f3 + 0.55) return close(-0.35, -0.04); // the counter string
    if (s < b.smash - 0.1) { const {c} = cast(b, s); return sh(V(c.p.x - 1.25, 1.7, 2.75), V(c.p.x - 0.1, 1.72, 0), 46, 3.0, 5, {roll: -0.03}); } // flambe close, on the chef's face
    const {f} = cast(b, s); // the hit: follow the firefighter out of the door
    return sideRaw(lerp(m, clamp(f.p.x, -2.6, 2), ramp(s, b.smash, b.smash + 0.25)), 5.6, {shake: shake + 0.3});
  }
  if (z === 'alley') {
    if (s < b.round2 + 0.6) return side(lerp(0.1, m, ramp(s, b.ffLand, b.round2)), 6.0, {shake});
    if (s < b.c1 - 0.45) return side(m, 5.2, {shake});
    if (s < b.hoseGrab) return close(0.3, 0.04); // the chef fights through
    if (s < b.launch) return side(m, lerp(5.4, 4.6, ramp(s, b.h1, b.launch)), {shake: shake + 0.2}); // the hose string
    const k = ramp(s, b.launch, b.roof); // tilt up after the chef
    return sh(V(m, 1.1, 5.6), V(m + 0.5, 1.2 + 7 * k, 0), 54, 5.6, 2, {shake});
  }
  if (z === 'roof') {
    if (s < b.climb + 0.6) return sideRaw(0.3, 6.4, {shake});
    if (s < b.superCut) return side(m, 5.8, {shake});
    if (s < b.ring - 0.05) { const {c} = cast(b, s); const fd = V(Math.sin(CH_ROT), 0, Math.cos(CH_ROT)); const head = c.p.clone().add(V(0, 1.62, 0)); return sh(head.clone().add(fd.multiplyScalar(2.1)).add(V(0, -0.1, 0.35)), head.clone().add(V(0, -0.2, 0)), 34, 2.1, 8, {roll: -0.12}); } // the super cut-in: the chef's face
    if (s < b.standUp) return sh(V(m - 0.3, 3.4, 5.4), V(m - 0.3, 0.5, -0.2), 50, 5.8, 3, {shake}); // high: the ring of fire
    if (s < b.walkOut) { const {f} = cast(b, s); return sh(V(f.p.x + 0.4, 0.55, 2.6), V(f.p.x, 1.25, 0), 50, 2.6, 5, {roll: 0.05}); } // low hero: up inside the fire
    if (s < b.water) return side(m, 4.8, {shake});
    if (s < b.steam) return side(m, lerp(4.8, 4.1, ramp(s, b.water, b.steam)), {shake: shake + 0.35 + 0.4 * ramp(s, b.push, b.steam)});
    return side(m + 0.6, 6.0, {shake});
  }
  return sideRaw(1.6, 5.0, {shake: kick(s, b.dumpLand, 7) * 1.3 + kick(s, b.ffDrop + 0.45, 8) * 0.6}, 1.2, -0.2); // kicker
};

const Rig: React.FC<{c: Shot; s: number}> = ({c, s}) => {
  const {camera} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const k = c.shake ?? 0;
  const j = (n: number) => (Math.sin(s * 71 + n * 13) * 0.6 + Math.sin(s * 133 + n * 7) * 0.4) * k;
  cam.position.copy(c.pos).add(V(j(1) * 0.1, j(2) * 0.1, j(3) * 0.05));
  cam.fov = c.fov; cam.near = 0.05; cam.far = 600; cam.aspect = W / H;
  cam.lookAt(c.look.clone().add(V(j(4) * 0.04, j(5) * 0.04, 0)));
  cam.rotateZ((c.roll ?? 0) + j(6) * 0.025);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  return null;
};

// ───────────────────────── textures ─────────────────────────
const plateTex = (txt: string, lit: boolean) => canvasTex(512, 128, (c) => {
  c.fillStyle = lit ? '#2a1d10' : '#1a1d22'; c.fillRect(0, 0, 512, 128);
  c.strokeStyle = lit ? '#ffcf5a' : '#8a929c'; c.lineWidth = 8; c.strokeRect(6, 6, 500, 116);
  c.fillStyle = txt === 'ON BREAK' ? '#ff5a48' : lit ? '#ffe08a' : '#eef2f6';
  c.font = `900 ${txt.length > 9 ? 58 : 70}px Arial Black, Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 256, 68);
});
const signTex = () => canvasTex(512, 256, (c) => {
  c.fillStyle = '#f4efe2'; c.fillRect(0, 0, 512, 256);
  c.strokeStyle = '#c8302a'; c.lineWidth = 14; c.strokeRect(10, 10, 492, 236);
  c.fillStyle = '#c8302a'; c.font = '900 92px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('ON', 256, 82); c.fillText('BREAK', 256, 176);
});
const ventTex = () => canvasTex(256, 512, (c) => {
  c.fillStyle = '#7d8793'; c.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 6; i++) { c.fillStyle = '#3d444d'; c.fillRect(60, 40 + i * 18, 136, 8); }
  for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(hash(i, 1) * 256, hash(i, 2) * 512, 3, 18); }
}, [1, 1]);
const brickTex = (base: string, rep: [number, number]) => canvasTex(512, 512, (c) => {
  c.fillStyle = '#3a2a24'; c.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 16; j++) for (let i = -1; i < 9; i++) {
    const x = i * 64 + (j % 2 ? 32 : 0), y = j * 32;
    c.fillStyle = base; c.globalAlpha = 0.75 + hash(i * 31 + j, 5) * 0.25; c.fillRect(x + 3, y + 3, 58, 26);
  }
  c.globalAlpha = 1;
}, rep);
const steelTex = () => canvasTex(512, 256, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#d9dee3'); g.addColorStop(1, '#8e959d');
  c.fillStyle = g; c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 260; i++) { c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, hash(i, 3) * 256, 512, 1); }
});
const roofTex = () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#4a4d55'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3000; i++) { c.fillStyle = hash(i, 4) < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.12)'; c.fillRect(hash(i, 5) * 512, hash(i, 6) * 512, 3, 3); }
}, [4, 3]);
const flameTex = () => canvasTex(128, 256, (c) => {
  const g = c.createRadialGradient(64, 190, 4, 64, 150, 120);
  g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.25, 'rgba(255,190,60,0.95)'); g.addColorStop(0.55, 'rgba(255,90,20,0.6)'); g.addColorStop(1, 'rgba(160,20,0,0)');
  c.fillStyle = g; c.beginPath(); c.moveTo(64, 6); c.bezierCurveTo(118, 110, 120, 200, 64, 250); c.bezierCurveTo(8, 200, 10, 110, 64, 6); c.fill();
});
const vsTex = () => canvasTex(1024, 1024, (c) => {
  c.fillStyle = '#b81f1a'; c.fillRect(0, 0, 1024, 1024);
  c.fillStyle = '#1d4fb8'; c.beginPath(); c.moveTo(600, 0); c.lineTo(1024, 0); c.lineTo(1024, 1024); c.lineTo(424, 1024); c.closePath(); c.fill();
  for (let i = 0; i < 90; i++) {
    const y = hash(i, 1) * 1024, l = 120 + hash(i, 2) * 380, x = hash(i, 3) * 1024;
    c.fillStyle = `rgba(255,255,255,${0.04 + hash(i, 4) * 0.08})`; c.fillRect(x, y, l, 3 + hash(i, 5) * 5);
  }
  c.strokeStyle = '#fff6d0'; c.lineWidth = 16; c.beginPath(); c.moveTo(600, 0); c.lineTo(424, 1024); c.stroke();
});

// ───────────────────────── props ─────────────────────────
const quatTo = (d: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
const Stick: React.FC<{a: THREE.Vector3; b: THREE.Vector3; w: number; m: THREE.Material; geo: THREE.BufferGeometry}> = ({a, b, w, m, geo}) => {
  const dir = b.clone().sub(a);
  return <mesh geometry={geo} material={m} position={a.clone().add(b).multiplyScalar(0.5)} quaternion={quatTo(dir)} scale={[w, dir.length(), w]} castShadow />;
};
const hoseLine = (a: THREE.Vector3, b: THREE.Vector3, sag: number, n = 9) => Array.from({length: n + 1}, (_, i) => {
  const u = i / n;
  return a.clone().lerp(b, u).add(V(0, -sag * Math.sin(Math.PI * u), 0));
});
type Mats = {box: THREE.BufferGeometry; cyl: THREE.BufferGeometry; handle: THREE.Material; axeHead: THREE.Material; blade: THREE.Material; knifeHandle: THREE.Material; pan: THREE.Material; extBody: THREE.Material; iron: THREE.Material};
const AxeMesh: React.FC<{grip: THREE.Vector3; dir: THREE.Vector3; perp: THREE.Vector3; m: Mats}> = ({grip, dir, perp, m}) => {
  const end = grip.clone().add(dir.clone().multiplyScalar(0.78));
  const q = quatTo(dir);
  return (
    <>
      <Seg a={grip.clone().add(dir.clone().multiplyScalar(-0.12))} b={end} r={0.024} m={m.handle} ink={0.008} />
      <mesh geometry={m.box} material={m.axeHead} position={end.clone().add(perp.clone().multiplyScalar(0.06))} quaternion={q} scale={[0.05, 0.13, 0.26]} castShadow />
      <mesh geometry={m.box} material={m.blade} position={end.clone().add(perp.clone().multiplyScalar(0.2))} quaternion={q} scale={[0.03, 0.2, 0.04]} />
      <mesh geometry={m.box} material={m.iron} position={end.clone().add(perp.clone().multiplyScalar(-0.1))} quaternion={q} scale={[0.04, 0.05, 0.12]} />
    </>
  );
};
const KnifeMesh: React.FC<{at: THREE.Vector3; dir: THREE.Vector3; m: Mats}> = ({at, dir, m}) => {
  const d = dir.clone().normalize();
  return (
    <>
      <mesh geometry={m.box} material={m.blade} position={at.clone().add(d.clone().multiplyScalar(0.1))} quaternion={quatTo(d)} scale={[0.05, 0.24, 0.01]} />
      <mesh geometry={m.box} material={m.knifeHandle} position={at.clone().add(d.clone().multiplyScalar(-0.06))} quaternion={quatTo(d)} scale={[0.035, 0.12, 0.025]} />
    </>
  );
};
const PanMesh: React.FC<{c: THREE.Vector3; n: THREE.Vector3; handle: THREE.Vector3; m: Mats}> = ({c, n, handle, m}) => (
  <>
    <mesh geometry={m.cyl} material={m.pan} position={c} quaternion={quatTo(n)} scale={[0.38, 0.045, 0.38]} castShadow />
    <Seg a={c.clone().add(handle.clone().normalize().multiplyScalar(0.18))} b={c.clone().add(handle.clone().normalize().multiplyScalar(0.42))} r={0.022} m={m.knifeHandle} ink={0.006} />
  </>
);
const ExtMesh: React.FC<{at: THREE.Vector3; fwd: THREE.Vector3; m: Mats}> = ({at, fwd, m}) => (
  <>
    <mesh geometry={m.cyl} material={m.extBody} position={at.clone().add(V(0, -0.2, 0))} scale={[0.16, 0.42, 0.16]} castShadow />
    <Stick a={at} b={at.clone().add(fwd.clone().multiplyScalar(0.3))} w={0.05} m={m.iron} geo={m.cyl} />
  </>
);

const SKYLINE = Array.from({length: 18}, (_, n) => ({x: -24 + n * 2.9 + hash(n, 1) * 1.5, z: -14 - hash(n, 2) * 16, h: 6 + hash(n, 3) * 22, w: 4 + hash(n, 4) * 5, m: n % 2}));
const RING = Array.from({length: 26}, (_, n) => ({a: (n / 26) * Math.PI * 2, r: 0.85 + hash(n, 1) * 0.22, h: 0.9 + hash(n, 2) * 0.7, ph: hash(n, 3) * 6.28}));
const HOSE_REEL = V(-2.05, 1.1, -1.85), STANDPIPE = V(-2.5, 0.7, -1.4), EXT_BRACKET = V(-1.7, 1.0, -1.9);

const Scene: React.FC<{b: B; s: number; c: Shot}> = ({b, s, c}) => {
  useSkyEnv(NIGHT, 0.5);
  const fk = useHeroKit(FIRE), ck = useHeroKit(CHEF);
  const k1 = useHeroKit(MECH), k3 = useHeroKit(ELEC), k4 = useHeroKit(DOC), k6 = useHeroKit(PILOT), k7 = useHeroKit(BUTLER), k8 = useHeroKit(GUARD), k9 = useHeroKit(PIP);
  const kits = [fk, k1, null, k3, k4, ck, k6, k7, k8, k9];
  const m = useMemo(() => {
    const add = (col: string, k: number, o = 1) => new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color(col).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false});
    return {
      box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16), plane: new THREE.PlaneGeometry(1, 1),
      lockerSteel: new THREE.MeshStandardMaterial({map: ventTex(), roughness: 0.45, metalness: 0.55}),
      lockerEdge: std('#5d6670', {roughness: 0.4, metalness: 0.6}),
      lockerLight: new THREE.MeshStandardMaterial({color: '#fff6e0', emissive: '#ffe7b0', emissiveIntensity: 3}),
      lockerLit: new THREE.MeshStandardMaterial({color: '#fff0c0', emissive: '#ffb02a', emissiveIntensity: 6}),
      plates: JOBS.map((j) => new THREE.MeshStandardMaterial({map: plateTex(j, false), emissiveMap: plateTex(j, false), emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.6})),
      platesLit: JOBS.map((j) => new THREE.MeshStandardMaterial({map: plateTex(j, true), emissiveMap: plateTex(j, true), emissive: '#ffffff', emissiveIntensity: 1.3, roughness: 0.6})),
      sign: new THREE.MeshStandardMaterial({map: signTex(), roughness: 0.7, emissiveMap: signTex(), emissive: '#ffffff', emissiveIntensity: 0.25}),
      mug: std('#2f6fd6', {roughness: 0.4}),
      floorTile: new THREE.MeshStandardMaterial({map: tileTex(), roughness: 0.35, envMapIntensity: 0.9}),
      roomWall: new THREE.MeshStandardMaterial({map: plasterTex('#39424e'), roughness: 0.9}),
      vsBg: new THREE.MeshBasicMaterial({map: vsTex(), toneMapped: false}),
      vsFloor: std('#141418', {roughness: 0.25, metalness: 0.4}),
      kWall: new THREE.MeshStandardMaterial({map: tileTex(), roughness: 0.3, color: '#dfe8ea'}),
      steel: new THREE.MeshStandardMaterial({map: steelTex(), roughness: 0.28, metalness: 0.8, envMapIntensity: 1.2}),
      dark: std('#26282e', {roughness: 0.5, metalness: 0.5}),
      panel: new THREE.MeshStandardMaterial({color: '#ffffff', emissive: '#f2f7ff', emissiveIntensity: 2.2}),
      door: std('#9aa3ad', {roughness: 0.4, metalness: 0.6}),
      burner: new THREE.MeshBasicMaterial({color: new THREE.Color('#4aa8ff').multiplyScalar(2.5), toneMapped: false}),
      brick: new THREE.MeshStandardMaterial({map: brickTex('#9a4a36', [5, 3]), roughness: 0.9}),
      asphalt: new THREE.MeshStandardMaterial({map: asphaltTex(), roughness: 0.7, envMapIntensity: 0.7}),
      dumpster: std('#2f6b3a', {roughness: 0.55, metalness: 0.3}),
      lid: std('#24502c', {roughness: 0.5, metalness: 0.3}),
      bag: std('#15161a', {roughness: 0.35}),
      iron: std('#2a2c31', {roughness: 0.5, metalness: 0.6}),
      lamp: new THREE.MeshStandardMaterial({color: '#fff2d0', emissive: '#ffcf7a', emissiveIntensity: 4}),
      neon: new THREE.MeshStandardMaterial({color: '#ff6a5c', emissive: '#ff3020', emissiveIntensity: 3.5}),
      roof: new THREE.MeshStandardMaterial({map: roofTex(), roughness: 0.85}),
      parapet: std('#6a6d75', {roughness: 0.85}),
      tank: std('#7a5a3a', {roughness: 0.8}),
      far1: new THREE.MeshStandardMaterial({map: facadeTex(0.4, 11), emissiveMap: facadeTex(0.4, 11), emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.85}),
      far2: new THREE.MeshStandardMaterial({map: facadeTex(0.3, 23), emissiveMap: facadeTex(0.3, 23), emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.85}),
      reelRed: std('#c41e22', {roughness: 0.4, metalness: 0.3}),
      handle: std('#e8b830', {roughness: 0.45}),
      axeHead: std('#c41e22', {roughness: 0.35, metalness: 0.4}),
      blade: std('#e9eef2', {roughness: 0.12, metalness: 1}),
      knifeHandle: std('#1d1d22', {roughness: 0.5}),
      pan: std('#2a2a30', {roughness: 0.35, metalness: 0.7}),
      extBody: std('#d42a22', {roughness: 0.3, metalness: 0.2}),
      brass: std('#c9a13a', {roughness: 0.3, metalness: 0.9}),
      hose: std('#c9b48a', {roughness: 0.8}),
      torch: std('#3a6fd0', {roughness: 0.35, metalness: 0.4}),
      waterCore: new THREE.MeshBasicMaterial({color: new THREE.Color('#d8f0ff').multiplyScalar(2.2), toneMapped: false, transparent: true, opacity: 0.9}),
      water: add('#7cc8ff', 1.6, 0.8),
      flame: new THREE.MeshBasicMaterial({map: flameTex(), color: new THREE.Color('#ffffff').multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide}),
      orb: add('#fff1e0', 4),
      spark: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd27a').multiplyScalar(5), toneMapped: false}),
      smokeW: Array.from({length: 28}, () => new THREE.MeshBasicMaterial({map: smokeTex(), color: '#f2f4f7', transparent: true, depthWrite: false})),
      smokeD: Array.from({length: 16}, () => new THREE.MeshBasicMaterial({map: smokeTex(), color: '#4a4c52', transparent: true, depthWrite: false})),
      sparkGeo: new THREE.BoxGeometry(0.012, 0.012, 0.16),
    };
  }, []);
  const z = zone(b, s);
  const look = (o: THREE.Object3D) => o.lookAt(c.pos);
  const {f, c: ch, fg, cg} = cast(b, s);

  // ── particles ──
  const sparks: {p: THREE.Vector3; d: THREE.Vector3}[] = [];
  const burstAt = (at: THREE.Vector3, t0: number, n0: number, seed: number, spread = 3) => {
    for (let n = 0; n < n0; n++) {
      const t = s - t0 - hash(n, seed) * 0.12; if (t < 0 || t > 0.7) continue;
      const v = V((hash(n, seed + 1) - 0.5) * spread, hash(n, seed + 2) * 2.5, (hash(n, seed + 3) - 0.5) * spread * 0.6);
      sparks.push({p: at.clone().add(v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0)), d: v.clone().add(V(0, -9.8 * t, 0))});
    }
  };
  const puffs: {p: THREE.Vector3; s: number; o: number; w: boolean}[] = [];
  const cloud = (at: THREE.Vector3, t0: number, seed: number, size = 1, white = true, dur = 2.5, n0 = 10) => {
    if (s < t0 || s > t0 + dur) return;
    const t = s - t0;
    for (let n = 0; n < n0; n++) puffs.push({p: at.clone().add(V((hash(n, seed) - 0.5) * 2.2 * size, 0.2 + hash(n, seed + 1) * 0.9 * size + t * 0.35, (hash(n, seed + 2) - 0.5) * 1.2 * size)), s: (0.6 + t * 1.5) * size, o: 0.75 * Math.exp(-t * (1.6 / dur) * 1.4), w: white});
  };
  const flames: {p: THREE.Vector3; s: number; h: number}[] = [];
  const fireAt = (at: THREE.Vector3, amt: number, seed: number, n0 = 6, size = 0.35) => {
    if (amt <= 0.01) return;
    for (let n = 0; n < n0; n++) {
      const ph = (s * (2.2 + hash(n, seed) * 1.5) + hash(n, seed + 1)) % 1;
      flames.push({p: at.clone().add(V((hash(n, seed + 2) - 0.5) * size * 0.8, ph * size * 1.2 * amt, (hash(n, seed + 3) - 0.5) * size * 0.5)), s: size * amt * (1 - ph * 0.6), h: size * amt * (1.6 - ph)});
    }
  };
  const jets: {a: THREE.Vector3; b: THREE.Vector3; kind: 'water' | 'fire'}[] = [];

  // gear anchors (valid while the fighter is upright)
  const fHandR = handW(f.p, f.rot, f.pose.handR ?? V(0.2, 1.0, 0.27));
  const cHandR = handW(ch.p, ch.rot, ch.pose.handR ?? V(0.3, 1.05, 0.26));
  const axeA = fg.axe ?? 0;
  const axeDir = yaw(V(0.3 * clamp01(1 - Math.abs(axeA - 0.5) * 2), Math.cos(axeA), Math.sin(axeA)).normalize(), f.rot);
  const axePerp = yaw(V(0, -Math.sin(axeA), Math.cos(axeA)), f.rot);
  const guard = handW(V(-0.9, 0, 0), FF_ROT, V(0.05, 1.45, 0.5)); // where the blocked knives hit
  const panC = cHandR.clone().add(yaw(V(0, 0.02, 0.24), ch.rot));
  const panN = (cg.panSwing > 0.05 ? V(-0.7, 0.3, 1) : V(0.15, 0.35, 1)).normalize(); // the pan's face toward the lens so it reads as a pan
  const panHandle = yaw(V(0, 0, -1), ch.rot);
  const nozzleA = handW(f.p, f.rot, V(0, 1.12, 0.22)), nozzleB = handW(f.p, f.rot, V(0, 1.16, 0.6));
  const torchA = handW(ch.p, ch.rot, V(-0.12, 1.25, 0.5)), torchTip = handW(ch.p, ch.rot, V(-0.12, 1.27, 0.68));
  const chChest = ch.p.clone().add(V(0, 1.2, 0)), ffChest = f.p.clone().add(V(0, 1.15, 0));

  // knives in flight: thrown at the firefighter's guard, blocked, bounce up and fall
  const knives = z === 'kitchen' ? [b.k1, b.k2].map((t0, k) => {
    if (s < t0) return null;
    const from = handW(V(0.9, 0, 0), CH_ROT, V(0.15, 1.35, 0.55)), to = guard.clone().add(V(0.05, k * 0.06, 0));
    const u = (s - t0) / 0.28;
    if (u < 1) return {p: from.clone().lerp(to, u), d: V(Math.cos(u * 14), Math.sin(u * 14), 0)};
    const t = s - t0 - 0.28;
    const p = to.clone().add(V(0.9 * t, 2.0 * t - 4.9 * t * t, (k - 0.5) * 0.6 * t));
    const flat = p.y <= 0.03; if (flat) p.y = 0.03;
    return {p, d: flat ? V(1, 0, 0.3) : V(Math.cos(14 + t * 20), Math.sin(14 + t * 20), 0)};
  }) : [];
  if (z === 'kitchen') {
    [b.k1, b.k2].forEach((t, k) => burstAt(guard, t + 0.28, 16, 20 + k * 7, 2.4));
    [b.p1, b.p2, b.p3].forEach((t, k) => burstAt(ffChest.clone().add(V(0.25, 0.1, 0)), t, 14, 40 + k * 5, 2.2));
    [b.f1, b.f2, b.f3].forEach((t, k) => burstAt(chChest.clone().add(V(-0.25, 0.1, 0)), t, 14, 60 + k * 5, 2.2));
    if (cg.pan) fireAt(panC.clone().add(V(0, 0.02, 0)), cg.panFire, 80, 9, 0.38);
    if (s > b.smash) { fireAt(ffChest, 2.0 * kick(s, b.smash, 3), 90, 12, 0.5); cloud(ffChest, b.smash, 300, 0.8, false, 1.5, 8); }
  }
  if (z === 'alley') {
    if (s > b.ffLand - 0.05) cloud(V(-1.0, -0.2, 0), b.ffLand, 310, 0.6, false, 1.6, 6);
    if (cg.pan && ch.armed) fireAt(panC, cg.panFire, 81, 6, 0.3);
    if (fg.ext && s > b.ext) { // extinguisher stream + cloud round the chef
      const horn = handW(f.p, f.rot, V(-0.05, 1.12, 0.72));
      if (s < b.ext + 1.1) for (let n = 0; n < 12; n++) {
        const u = (s * 3 + n / 12) % 1;
        puffs.push({p: horn.clone().lerp(chChest, u).add(V(0, (hash(n, 8) - 0.5) * 0.4 * u, (hash(n, 7) - 0.5) * 0.3 * u)), s: 0.2 + u * 0.9, o: 0.8, w: true});
      }
      cloud(V(0.9, 0.3, 0), b.ext + 0.12, 320, 0.8, true, 2.2, 14);
    }
    [b.c1, b.c2].forEach((t, k) => burstAt(ffChest.clone().add(V(0.25, 0.1, 0)), t, 14, 120 + k * 5, 2.2));
    if (fg.nozzle && s > b.h1 - 0.05 && s < b.launch + 0.4) {
      const pulse = [b.h1, b.h2, b.h3, b.h4, b.launch].some((t) => s > t - 0.04 && s < t + 0.12) || s > b.launch;
      jets.push({a: nozzleB, b: nozzleB.clone().lerp(chChest, pulse ? 1 : 0.85), kind: 'water'});
      [b.h1, b.h2, b.h3, b.h4, b.launch].forEach((t, k) => { if (s > t && s < t + 0.6) for (let n = 0; n < 6; n++) { const u = (s - t) / 0.6; puffs.push({p: chChest.clone().add(V(-0.2 + (hash(n, k) - 0.5) * 0.8 * u, hash(n, k + 9) * 0.9 * u, (hash(n, k + 4) - 0.5) * 0.4)), s: 0.25 + 0.5 * u, o: 0.7 * (1 - u), w: true}); } });
    }
  }
  let meet = V(0.2, 1.26, 0.15);
  const ringC = V(-1.0, 0, 0);
  if (z === 'roof') {
    if (cg.torch && s > b.ring - 0.25 && s < b.steam) {
      if (s > b.water - 0.1) { meet = V(lerp(0.1, 0.5, ramp(s, b.push, b.steam)) + 0.04 * Math.sin(s * 23), 1.27, 0.15); jets.push({a: torchTip, b: meet, kind: 'fire'}); }
      else if (s < b.ring + 0.6) jets.push({a: torchTip, b: torchTip.clone().lerp(ffChest, ramp(s, b.ring - 0.25, b.ring)), kind: 'fire'});
      else if ([b.ring + 0.9, b.ring + 1.6].some((t) => s > t && s < t + 0.5)) jets.push({a: torchTip, b: torchTip.clone().add(V(-0.6, 0.15, 0)), kind: 'fire'});
    }
    if (fg.nozzle && f.armed && s > b.water - 0.05 && s < b.steam + 0.3) jets.push({a: nozzleB, b: s < b.steam ? meet : chChest, kind: 'water'});
    if (s > b.water - 0.05 && s < b.steam) for (let n = 0; n < 8; n++) { const t = (s * 5 + n / 8) % 1; puffs.push({p: meet.clone().add(V((hash(n, 4) - 0.5) * 1.2 * t, t * 1.0, (hash(n, 5) - 0.5) * 0.6 * t)), s: 0.25 + t * 0.9, o: 0.7 * (1 - t), w: true}); }
    if (s > b.steam) cloud(meet, b.steam, 400, 1.1, true, 1.8, 14);
    const ringAmt = s > b.ring - 0.05 ? ramp(s, b.ring - 0.05, b.ring + 0.2) * (1 + 0.5 * [b.ring + 0.9, b.ring + 1.6].reduce((a, t) => a + kick(s, t, 3), 0)) * (1 - 0.85 * ramp(s, b.outT, b.steam)) : 0;
    if (ringAmt > 0) RING.forEach((r) => {
      const h = r.h * (0.85 + 0.15 * Math.sin(s * 9 + r.ph)) * ringAmt;
      flames.push({p: ringC.clone().add(V(Math.cos(r.a) * r.r, 0, Math.sin(r.a) * r.r * 0.8)), s: 0.4 * ringAmt, h});
    });
    if (s > b.ring - 0.05) cloud(ringC, b.ring, 410, 1.1, false, 3.0, 8);
    if (s > b.standUp && s < b.water + 1.5) for (let n = 0; n < 5; n++) { const t = (s * 0.8 + n / 5) % 1; puffs.push({p: f.p.clone().add(V((hash(n, 9) - 0.5) * 0.4, 1.0 + t * 1.4, (hash(n, 10) - 0.5) * 0.3)), s: 0.25 + t * 0.6, o: 0.45 * (1 - t), w: false}); }
    if (s > b.chefLand - 0.05) cloud(V(0.9, 0, 0), b.chefLand, 420, 0.6, false, 1.4, 6);
  }
  if (z === 'kicker') {
    if (s > b.dumpLand - 0.05) cloud(V(2.6, 1.0, -1.1), b.dumpLand, 500, 0.6, false, 1.5, 8);
    const toque = ch.p.clone().add(V(0, 2.05, 0));
    if (s < b.spritz + 0.15) fireAt(toque, 0.55, 510, 6, 0.25);
    else cloud(toque.clone().add(V(0, -0.2, 0)), b.spritz + 0.15, 520, 0.3, true, 1.6, 6);
    if (fg.nozzle && s > b.spritz && s < b.spritz + 0.45) jets.push({a: nozzleB, b: nozzleB.clone().lerp(toque, Math.min(1, (s - b.spritz) / 0.12)), kind: 'water'});
    if (s > b.ffDrop + 0.4) cloud(V(0.9, 0, 0), b.ffDrop + 0.45, 530, 0.5, false, 1.2, 5);
  }
  jets.forEach((j) => {
    const n = j.kind === 'water' ? 14 : 12;
    for (let i = 1; i <= n; i++) {
      const u = i / n, p = j.a.clone().lerp(j.b, u).add(V(0, -0.05 * Math.sin(Math.PI * u), 0));
      if (j.kind === 'fire') flames.push({p: p.add(V(0, -0.12, 0)), s: 0.12 + 0.25 * u, h: 0.2 + 0.3 * u});
      else puffs.push({p, s: 0.12 + 0.12 * u, o: -1, w: true});
    }
  });

  // ── the locker reel (the start + the comment ending) ──
  const P = reel(b, s);
  const lockers: React.ReactNode[] = [];
  if (z === 'lockers' || z === 'outro') {
    const early = z === 'lockers';
    for (let k = Math.floor(P) - 3; k <= Math.floor(P) + 3; k++) {
      const idx = ((k % 10) + 10) % 10, x = (k - P) * SP;
      const landed = early && ((idx === 0 && s > b.landB && s < b.spinC + 0.25) || (idx === 5 && s > b.landC) || (idx === 2 && s > b.landA && s < b.spinB));
      const lit = landed && idx !== 2;
      const kit = kits[idx];
      const out = !early ? 0 : idx === 0 ? ramp(s, b.landB + 0.1, b.landB + 0.4) * (1 - ramp(s, b.spinC, b.spinC + 0.2)) : idx === 5 ? ramp(s, b.landC + 0.1, b.landC + 0.4) : 0;
      let pose: Pose = {mood: 'smile', blink: Math.floor(s * 3 + idx) % 7 === 0, look: 0.15 * Math.sin(s * 1.3 + idx)};
      if (idx === 0 && out > 0) pose = {mood: 'angry', lean: 0.1, handL: V(-0.2, 1.05, 0.3), handR: V(0.27, 0.95, 0.22)};
      if (idx === 5 && out > 0) pose = {mood: 'smug', handL: V(-0.24, 1.0, 0.25), handR: V(0.32, 1.4, 0.15)};
      if (early && idx === 4 && s > b.crawl && s < b.landC) pose = {mood: 'grin', armsUp: 0.3};
      if (early && idx === 4 && s >= b.landC) pose = {mood: 'shock'};
      const hp = V(x, 0, -0.08 + 0.4 * out);
      lockers.push(
        <group key={'lk' + k}>
          <mesh geometry={m.box} material={m.lockerSteel} position={[x, 1.2, -0.5]} scale={[1.06, 2.4, 0.06]} receiveShadow />
          {[-1, 1].map((sd) => <mesh key={sd} geometry={m.box} material={m.lockerEdge} position={[x + sd * 0.55, 1.2, -0.08]} scale={[0.07, 2.4, 0.9]} castShadow />)}
          <mesh geometry={m.box} material={m.lockerEdge} position={[x, 2.42, -0.08]} scale={[1.17, 0.07, 0.9]} />
          <mesh geometry={m.box} material={m.lockerEdge} position={[x, 0.03, -0.08]} scale={[1.17, 0.06, 0.9]} receiveShadow />
          <mesh geometry={m.box} material={lit ? m.lockerLit : m.lockerLight} position={[x, 2.35, 0.3]} scale={[0.9, 0.04, 0.05]} />
          <mesh geometry={m.plane} material={lit ? m.platesLit[idx] : m.plates[idx]} position={[x, 2.68, 0.36]} scale={[1.08, 0.27, 1]} />
          {kit ? <Hero at={hp} rotY={0} pose={pose} kit={kit} /> : (
            <>
              <mesh geometry={m.plane} material={m.sign} position={[x, 1.45 + 0.03 * Math.sin(s * 3), -0.1]} rotation={[0, 0, 0.06 * Math.sin(s * 2.2) + (landed ? 0.12 * kick(s, b.landA, 5) * Math.sin((s - b.landA) * 20) : 0)]} scale={[0.62, 0.31, 1]} />
              <mesh geometry={m.box} material={m.lockerEdge} position={[x, 0.9, -0.3]} scale={[0.95, 0.03, 0.35]} />
              <mesh geometry={m.cyl} material={m.mug} position={[x + 0.2, 0.98, -0.3]} scale={[0.1, 0.12, 0.1]} />
            </>
          )}
          {idx === 0 && out > 0 ? <AxeMesh grip={handW(hp, 0, V(0.27, 0.95, 0.22))} dir={V(0.55, Math.cos(0.35), Math.sin(0.35)).normalize()} perp={V(0, -Math.sin(0.35), Math.cos(0.35))} m={m} /> : null}
          {idx === 5 && out > 0 ? [0, 1, 2].map((n) => { const g = handW(hp, 0, V(0.32, 1.4, 0.15)); const d = V(-0.15 + n * 0.15, 1, 0.1); return <KnifeMesh key={n} at={g.clone().add(d.clone().normalize().multiplyScalar(0.13))} dir={d} m={m} />; }) : null}
        </group>,
      );
    }
  }

  // ── VS card ──
  const vsIn = (t0: number) => easeOut((s - t0) / 0.3);
  const ffVs = V(lerp(-3.6, -0.5, vsIn(b.vs + 0.1)), 0, 0.2), chVs = V(lerp(3.6, 0.5, vsIn(b.vs + 0.35)), 0, 0.2);

  const fireLight = flames.length ? Math.min(14, 2 + flames.length * 0.25) : 0;
  const fireCenter = flames.length ? flames.reduce((a, fl) => a.add(fl.p), V(0, 0, 0)).multiplyScalar(1 / flames.length) : V(0, 1, 0);
  const figure = (g: Fig, kit: ReturnType<typeof useHeroKit>, key: string, lieDir: number) => (
    <group key={key} position={g.p.clone().add(V(0, 0.8 - 0.62 * g.lie, 0))} rotation={[0, 0, g.spin + lieDir * g.lie * 1.45]}>
      <Hero at={V(0, -0.8, 0)} rotY={g.rot} pose={g.pose} kit={kit} />
    </group>
  );
  const fightZone = z === 'kitchen' || z === 'alley' || z === 'roof' || z === 'kicker';
  const outdoors = z === 'alley' || z === 'roof' || z === 'kicker';
  const alleySet = z === 'alley' || z === 'kicker';
  const doorSwing = (t0: number) => (s > t0 ? 1.4 * Math.exp(-(s - t0) * 1.6) * Math.abs(Math.cos((s - t0) * 7)) : 0);

  return (
    <>
      <color attach="background" args={[z === 'vs' ? '#120a10' : '#05070f']} />
      <fog attach="fog" args={z === 'roof' ? ['#141a33', 25, 120] : ['#0a0f1f', 14, 45]} />
      {z === 'roof' ? <Sky pal={NIGHT} /> : null}
      <hemisphereLight args={['#9fb4e0', '#2a2228', z === 'kitchen' ? 0.6 : z === 'lockers' || z === 'outro' ? 0.35 : outdoors ? 0.6 : 0.4]} />
      <directionalLight position={z === 'kitchen' ? [2, 7, 6] : z === 'lockers' || z === 'outro' ? [1.5, 6, 7] : z === 'vs' ? [0, 3, 6] : [-4, 10, 6]} color={outdoors ? '#a8c0ff' : '#fff4ea'}
        intensity={z === 'kitchen' ? 1.5 : z === 'lockers' || z === 'outro' ? 1.3 : z === 'vs' ? 1.6 : 1.0} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-near={1} shadow-camera-far={40} shadow-bias={-0.0005} />
      {z === 'lockers' ? <pointLight position={[0, 2.2, 1.6]} color={s > b.landC || (s > b.landB && s < b.spinC) ? '#ffb02a' : '#e6f1ff'} intensity={8 + 10 * (kick(s, b.landB, 3) + kick(s, b.landC, 3))} distance={7} decay={1.5} /> : null}
      {z === 'outro' ? <pointLight position={[0, 2.2, 1.6]} color="#e6f1ff" intensity={8} distance={7} decay={1.5} /> : null}
      {z === 'vs' ? <>
        <pointLight position={[-2.2, 1.8, 1.6]} color="#ff4a3a" intensity={16} distance={8} decay={1.5} />
        <pointLight position={[2.2, 1.8, 1.6]} color="#4a8aff" intensity={16} distance={8} decay={1.5} />
      </> : null}
      {z === 'kitchen' ? [-1.5, 1.5].map((x, n) => <pointLight key={n} position={[x, 2.8, 0.6]} color="#eef6ff" intensity={10} distance={9} decay={1.5} />) : null}
      {alleySet ? <>
        <pointLight position={[1.3, 2.9, -0.8]} color="#ffb85a" intensity={24} distance={10} decay={1.5} />
        <pointLight position={[-1.0, 3.0, 1.2]} color="#ffd2a0" intensity={14} distance={9} decay={1.5} />
      </> : null}
      {z === 'roof' ? <pointLight position={[-1.5, 3.2, 2.5]} color="#ffd9a0" intensity={16} distance={12} decay={1.4} /> : null}
      {flames.length ? <pointLight position={fireCenter.clone().add(V(0, 0.4, 0.6))} color="#ff8a3a" intensity={fireLight * (0.85 + 0.15 * Math.sin(s * 37))} distance={8} decay={1.6} /> : null}
      {jets.some((j) => j.kind === 'water') ? <pointLight position={nozzleB} color="#8fd0ff" intensity={6} distance={5} decay={1.6} /> : null}
      {z === 'roof' && s > b.steam && s < b.steam + 0.5 ? <pointLight position={meet} color="#ffffff" intensity={70 * (1 - (s - b.steam) / 0.5)} distance={12} decay={1.4} /> : null}

      {/* ── lockers ── */}
      {z === 'lockers' || z === 'outro' ? <>
        <mesh material={m.floorTile} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]} receiveShadow><planeGeometry args={[14, 6]} /></mesh>
        <mesh material={m.roomWall} position={[0, 2.5, -0.56]}><planeGeometry args={[14, 6]} /></mesh>
        {lockers}
      </> : null}

      {/* ── VS ── */}
      {z === 'vs' ? <>
        <mesh material={m.vsBg} position={[0, 1.2, -2.6]} scale={[7.5, 7.5, 1]}><planeGeometry args={[1, 1]} /></mesh>
        <mesh material={m.vsFloor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[10, 6]} /></mesh>
        <Hero at={ffVs} rotY={0.28} pose={{mood: 'angry', lean: 0.08, handL: V(-0.2, 1.05, 0.3), handR: V(0.27, 0.95, 0.22)}} kit={fk} />
        <AxeMesh grip={handW(ffVs, 0.28, V(0.27, 0.95, 0.22))} dir={yaw(V(0.55, Math.cos(0.3), Math.sin(0.3)).normalize(), 0.28)} perp={yaw(V(0, -Math.sin(0.3), Math.cos(0.3)), 0.28)} m={m} />
        <Hero at={chVs} rotY={-0.28} pose={{mood: 'smug', handL: V(-0.3, 0.95, 0.25), handR: V(0.32, 1.4, 0.15)}} kit={ck} />
        {[0, 1, 2].map((n) => { const g = handW(chVs, -0.28, V(0.32, 1.4, 0.15)); const d = yaw(V(-0.15 + n * 0.15, 1, 0.1), -0.28); return <KnifeMesh key={n} at={g.clone().add(d.clone().normalize().multiplyScalar(0.13))} dir={d} m={m} />; })}
        <PanMesh c={handW(chVs, -0.28, V(-0.42, 1.0, 0.3))} n={yaw(V(0.2, 0.2, 1), -0.28)} handle={yaw(V(-1, 0, 0), -0.28)} m={m} />
      </> : null}

      {/* ── kitchen: a long line kitchen seen side-on; the door to the alley is on the LEFT ── */}
      {z === 'kitchen' ? <>
        <mesh material={m.floorTile} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[14, 9]} /></mesh>
        <mesh material={m.kWall} position={[0, 1.7, -2.45]}><planeGeometry args={[14, 3.4]} /></mesh>
        <mesh material={m.dark} rotation={[Math.PI / 2, 0, 0]} position={[0, 3.3, 0]}><planeGeometry args={[14, 9]} /></mesh>
        {[-2.2, 0, 2.2].map((x, n) => <mesh key={n} geometry={m.box} material={m.panel} position={[x, 3.28, -0.6]} scale={[1.2, 0.03, 0.5]} />)}
        <mesh geometry={m.box} material={m.steel} position={[-2.6, 0.46, -2.0]} scale={[3.6, 0.92, 0.8]} castShadow receiveShadow />
        <mesh geometry={m.box} material={m.dark} position={[1.2, 0.46, -2.0]} scale={[3.6, 0.92, 0.8]} castShadow receiveShadow />
        <mesh geometry={m.box} material={m.steel} position={[4.2, 0.46, -2.0]} scale={[2.4, 0.92, 0.8]} castShadow receiveShadow />
        {[-0.2, 0.6, 1.4, 2.2].map((x, n) => <mesh key={n} material={m.burner} position={[x, 0.93, -2.0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.13, 0.015, 6, 20]} /></mesh>)}
        {[0.6, 2.2].map((x, n) => <mesh key={n} geometry={m.cyl} material={m.pan} position={[x, 1.0, -2.0]} scale={[0.36, 0.06, 0.36]} />)}
        <mesh geometry={m.box} material={m.steel} position={[1.2, 2.55, -1.95]} scale={[3.8, 0.5, 0.9]} />
        <mesh geometry={m.box} material={m.steel} position={[-2.6, 1.95, -2.3]} scale={[3.4, 0.04, 0.35]} />
        {[-3.8, -3.0, -2.2, -1.4].map((x, n) => <mesh key={n} geometry={m.cyl} material={m.steel} position={[x, 2.12, -2.3]} scale={[0.32, 0.3 + 0.08 * (n % 2), 0.32]} castShadow />)}
        <mesh material={m.kWall} position={[-3.35, 1.7, -1.5]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[2.0, 3.4]} /></mesh>
        <mesh material={m.kWall} position={[-3.35, 1.7, 2.0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[3.0, 3.4]} /></mesh>
        <mesh material={m.kWall} position={[-3.35, 2.75, 0.0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[1.0, 1.3]} /></mesh>
        {[-1, 1].map((sd) => <group key={sd} position={[-3.35, 1.05, sd * 0.5]} rotation={[0, sd * doorSwing(b.smash + 0.27), 0]}><mesh geometry={m.box} material={m.door} position={[0, 0, -sd * 0.25]} scale={[0.05, 2.1, 0.5]} /></group>)}
      </> : null}

      {/* ── alley: back wall with the kitchen door on the RIGHT ── */}
      {alleySet ? <>
        <mesh material={m.asphalt} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[18, 10]} /></mesh>
        <mesh material={m.brick} position={[0, 4, -2.0]} receiveShadow><planeGeometry args={[18, 8]} /></mesh>
        <mesh geometry={m.box} material={m.door} position={[1.3, 1.05, -1.97]} rotation={[0, doorSwing(b.alley), 0]} scale={[1.0, 2.1, 0.05]} />
        <mesh geometry={m.box} material={m.lamp} position={[1.3, 2.5, -1.85]} scale={[0.4, 0.1, 0.2]} />
        <mesh geometry={m.box} material={m.neon} position={[-0.5, 3.1, -1.95]} scale={[1.0, 0.24, 0.04]} />
        <mesh geometry={m.box} material={m.iron} position={[-1.8, 3.3, -1.55]} scale={[3.2, 0.06, 0.9]} castShadow />
        <mesh geometry={m.box} material={m.iron} position={[-1.8, 3.75, -1.12]} scale={[3.2, 0.04, 0.04]} />
        {[-3.3, -0.3].map((x) => <mesh key={x} geometry={m.box} material={m.iron} position={[x, 3.55, -1.12]} scale={[0.04, 0.5, 0.04]} />)}
        <mesh geometry={m.cyl} material={m.reelRed} position={HOSE_REEL} rotation={[Math.PI / 2, 0, 0]} scale={[0.6, 0.18, 0.6]} castShadow />
        {!fg.ext && s < b.ext ? <mesh geometry={m.cyl} material={m.extBody} position={EXT_BRACKET} scale={[0.16, 0.42, 0.16]} castShadow /> : null}
        <mesh geometry={m.box} material={m.dumpster} position={[2.6, 0.55, -1.1]} scale={[1.4, 1.1, 1.0]} castShadow receiveShadow />
        {(() => {
          const open = z === 'kicker' ? (s < b.dumpLand ? 1.9 * ramp(s, b.kick2, b.kick2 + 0.12) : 0.25 * ramp(s, b.peek, b.peek + 0.4) + 0.3 * Math.abs(Math.sin((s - b.dumpLand) * 14)) * kick(s, b.dumpLand, 5)) : 0;
          return <group position={[2.6, 1.1, -1.6]} rotation={[-open, 0, 0]}><mesh geometry={m.box} material={m.lid} position={[0, 0.03, 0.5]} scale={[1.44, 0.06, 1.02]} castShadow /></group>;
        })()}
        {[[3.7, -1.3, 0.35], [3.9, -0.8, 0.28], [-3.4, -1.5, 0.3]].map(([x, zz, r], n) => <mesh key={n} material={m.bag} position={[x, r * 0.8, zz]} scale={[r, r * 0.85, r]}><sphereGeometry args={[1, 16, 12]} /></mesh>)}
      </> : null}

      {/* ── roof ── */}
      {z === 'roof' ? <>
        <mesh material={m.roof} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[16, 9]} /></mesh>
        <mesh geometry={m.box} material={m.parapet} position={[0, 0.45, -2.5]} scale={[16, 0.9, 0.25]} castShadow receiveShadow />
        <mesh geometry={m.box} material={m.parapet} position={[-2.9, 0.45, 0.8]} scale={[0.25, 0.9, 6.6]} castShadow receiveShadow />
        <mesh material={m.parapet} position={[-3.03, -10, 0.8]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[6.6, 20]} /></mesh>
        <mesh geometry={m.box} material={m.parapet} position={[3.9, 0.45, 0.8]} scale={[0.25, 0.9, 6.6]} castShadow receiveShadow />
        <group position={[2.7, 0, -3.8]}>
          {[[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].map(([x, zz], n) => <mesh key={n} geometry={m.box} material={m.iron} position={[x, 1.0, zz]} scale={[0.1, 2.0, 0.1]} />)}
          <mesh geometry={m.cyl} material={m.tank} position={[0, 2.8, 0]} scale={[1.8, 1.8, 1.8]} castShadow />
          <mesh material={m.tank} position={[0, 4.05, 0]}><coneGeometry args={[1.0, 0.7, 14]} /></mesh>
        </group>
        {[[-1.7, -1.8], [1.6, -1.9]].map(([x, zz], n) => <mesh key={n} geometry={m.box} material={m.steel} position={[x, 0.45, zz]} scale={[1.1, 0.9, 0.8]} castShadow receiveShadow />)}
        <mesh geometry={m.cyl} material={m.reelRed} position={STANDPIPE} scale={[0.16, 1.4, 0.16]} />
        {SKYLINE.map((bd, n) => <mesh key={n} material={bd.m ? m.far1 : m.far2} position={[bd.x, bd.h / 2 - 12, bd.z]}><boxGeometry args={[bd.w, bd.h, bd.w]} /></mesh>)}
      </> : null}

      {/* ── fighters + gear ── */}
      {fightZone ? <>
        {figure(f, fk, 'ff', 1)}
        {figure(ch, ck, 'ch', -1)}
        {fg.axe !== null && f.armed && z === 'kitchen' ? <AxeMesh grip={fHandR} dir={axeDir} perp={axePerp} m={m} /> : null}
        {cg.knives > 0 ? Array.from({length: cg.knives}, (_, n) => { const d = yaw(V(-0.15 + n * 0.3, 1, 0.1), ch.rot); return <KnifeMesh key={n} at={cHandR.clone().add(d.clone().normalize().multiplyScalar(0.13))} dir={d} m={m} />; }) : null}
        {knives.map((ks, n) => (ks ? <KnifeMesh key={'kf' + n} at={ks.p} dir={ks.d} m={m} /> : null))}
        {cg.pan && ch.armed ? <PanMesh c={panC} n={panN} handle={panHandle} m={m} /> : null}
        {fg.ext && f.armed ? <ExtMesh at={handW(f.p, f.rot, V(-0.05, 1.12, 0.42))} fwd={yaw(V(0, 0, 1), f.rot)} m={m} /> : null}
        {fg.nozzle && f.armed ? <>
          <Stick a={nozzleA} b={nozzleB} w={0.07} m={m.brass} geo={m.cyl} />
          {(() => { const src = z === 'roof' ? STANDPIPE : z === 'kicker' ? V(-0.25, 3.25, -1.55) : HOSE_REEL; const pts = hoseLine(src, nozzleA, 0.45); return pts.slice(1).map((p, n) => <Seg key={'h' + n} a={pts[n]} b={p} r={0.04} m={m.hose} />); })()}
        </> : null}
        {cg.torch && ch.armed ? <Stick a={torchA.clone().add(yaw(V(0, -0.02, -0.1), ch.rot))} b={torchTip} w={0.06} m={m.torch} geo={m.cyl} /> : null}
      </> : null}

      {/* ── effects ── */}
      {flames.map((fl, n) => <mesh key={'fl' + n} geometry={m.plane} material={m.flame} position={fl.p.clone().add(V(0, fl.h * 0.45, 0))} scale={[fl.s * 1.3, fl.h * 1.5, 1]} onUpdate={(o) => { o.lookAt(c.pos.x, o.position.y, c.pos.z); }} renderOrder={5} />)}
      {jets.filter((j) => j.kind === 'water').map((j, n) => <Stick key={'jw' + n} a={j.a} b={j.b} w={0.06} m={m.waterCore} geo={m.cyl} />)}
      {sparks.map((sp, n) => <mesh key={'s' + n} geometry={m.sparkGeo} material={m.spark} position={sp.p} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), sp.d.clone().normalize())} />)}
      {puffs.map((pf, n) => {
        if (pf.o < 0) return <mesh key={'w' + n} geometry={m.plane} material={m.water} position={pf.p} scale={pf.s * 2} onUpdate={look} renderOrder={4} />;
        const mat = pf.w ? m.smokeW[n % m.smokeW.length] : m.smokeD[n % m.smokeD.length];
        mat.opacity = Math.min(1, pf.o);
        return <mesh key={'p' + n} geometry={m.plane} material={mat} position={pf.p} scale={pf.s} onUpdate={look} renderOrder={4} />;
      })}
      {z === 'roof' && s > b.steam && s < b.steam + 0.5 ? <mesh geometry={m.plane} material={m.orb} position={meet} scale={6 * easeOut((s - b.steam) / 0.3) * (1 - clamp01((s - b.steam - 0.2) / 0.3))} onUpdate={look} /> : null}
      {z === 'kitchen' && s > b.f3 && s < b.f3 + 0.2 ? <mesh geometry={m.plane} material={m.orb} position={chChest} scale={1.1 * (1 - (s - b.f3) / 0.2) + 0.2} onUpdate={look} /> : null}
    </>
  );
};

// ───────────────────────── 2D layer ─────────────────────────
const stroke = (px: number) => ({WebkitTextStroke: `${px}px #0b0b10`, paintOrder: 'stroke fill' as const});
const BAND = 404; // the text band sits between the health bars and the fighters' hats
const Slam: React.FC<{s: number; at: number; dur?: number; text: string; sub?: string; col?: string; y?: number; size?: number; rot?: number}> = ({s, at, dur = 0.6, text, sub, col = '#fff', y = BAND, size = 120, rot = -5}) => {
  if (s < at || s > at + dur) return null;
  const k = s - at;
  const sc = k < 0.08 ? 1.7 - 0.7 * (k / 0.08) : 1 + 0.04 * Math.exp(-(k - 0.08) * 10);
  return (
    <div style={{position: 'absolute', left: 0, width: W, top: y, textAlign: 'center', fontFamily: heavy, fontWeight: 900, lineHeight: 1, letterSpacing: -2, transform: `scale(${sc}) rotate(${rot}deg)`, opacity: k > dur - 0.12 ? (dur - k) / 0.12 : 1}}>
      <div style={{fontSize: size, color: col, ...stroke(Math.round(size * 0.1)), textShadow: '0 10px 0 rgba(0,0,0,.45)'}}>{text}</div>
      {sub ? <div style={{fontSize: size * 0.5, color: '#fff', marginTop: 6, ...stroke(Math.round(size * 0.06))}}>{sub}</div> : null}
    </div>
  );
};
const roundsWon = (b: B, s: number) => [(s > b.launch ? 1 : 0) + (s > b.steam ? 1 : 0), s > b.smash ? 1 : 0];
const HealthBars: React.FC<{b: B; s: number}> = ({b, s}) => {
  const hp = [100, 100], ghost = [100, 100], hitAt = [-9, -9];
  for (const h of HITS(b)) {
    if (s < h.t) continue;
    const who = h.by === 0 ? 1 : 0;
    const before = hp[who];
    hp[who] = Math.max(0, before - h.dmg);
    ghost[who] = lerp(before, hp[who], clamp01((s - h.t - 0.35) / 0.5));
    hitAt[who] = h.t;
  }
  const rw = roundsWon(b, s);
  const bar = (k: number) => {
    const shakeX = 10 * kick(s, hitAt[k], 10) * Math.sin(s * 90);
    const low = hp[k] <= 20;
    return (
      <div style={{width: 380, transform: `translateX(${shakeX}px)`}}>
        <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 42, color: k ? '#9cc4ff' : '#ffb04a', textAlign: k ? 'right' : 'left', ...stroke(8), lineHeight: 1}}>{k ? 'CHEF' : 'FIREFIGHTER'}</div>
        <div style={{position: 'relative', height: 42, marginTop: 6, border: '6px solid #0b0b10', borderRadius: 8, overflow: 'hidden', background: '#3a0d0d', transform: k ? 'scaleX(-1)' : undefined}}>
          <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(ghost[k], hp[k])}%`, background: '#fff2c0'}} />
          <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${hp[k]}%`, background: low ? (Math.floor(s * 6) % 2 ? '#ff3a2a' : '#ff9a2a') : 'linear-gradient(#ffe25a, #f0a020)'}} />
        </div>
        <div style={{display: 'flex', gap: 10, marginTop: 7, justifyContent: k ? 'flex-end' : 'flex-start'}}>
          {[0, 1].map((n) => <div key={n} style={{width: 24, height: 24, borderRadius: 12, border: '5px solid #0b0b10', background: rw[k] > n ? '#ffe04a' : '#444'}} />)}
        </div>
      </div>
    );
  };
  return (
    <div style={{position: 'absolute', top: 246, left: 120, width: 840, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'}}>
      {bar(0)}
      <div style={{marginTop: 44, fontFamily: heavy, fontWeight: 900, fontSize: 38, color: '#fff', ...stroke(7)}}>{s < b.round2 ? 'R1' : s < b.round3 ? 'R2' : 'R3'}</div>
      {bar(1)}
    </div>
  );
};
/** fighting-game combo counter, on the attacker's side, just under the text band */
const activeCombo = (b: B, s: number) => COMBOS(b).find((cb) => cb.hits.filter((t) => s >= t).length >= 2 && s <= cb.hits[cb.hits.length - 1] + 0.9) ?? null;
const ComboCounter: React.FC<{b: B; s: number}> = ({b, s}) => {
  const cb = activeCombo(b, s);
  if (!cb) return null;
  const n = cb.hits.filter((t) => s >= t).length;
  const pop = 1 + 0.45 * Math.exp(-(s - cb.hits[n - 1]) * 14);
  const left = cb.by === 0;
  return (
    <div style={{position: 'absolute', top: 410, [left ? 'left' : 'right']: 110, textAlign: left ? 'left' : 'right', fontFamily: heavy, fontWeight: 900, lineHeight: 0.9, transform: `scale(${pop}) rotate(${left ? -6 : 6}deg)`, transformOrigin: left ? 'left center' : 'right center'}}>
      <span style={{fontSize: 128, color: left ? '#ffb04a' : '#9cc4ff', ...stroke(12)}}>{n}</span>
      <span style={{fontSize: 56, color: '#fff', marginLeft: 10, ...stroke(7)}}>HITS</span>
    </div>
  );
};

export const JobFight2: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const f = useCurrentFrame();
  const real = f / FPS;
  const b = useMemo(() => beats(ep, timing), [ep, timing]);
  const loop = real >= b.loopAt;
  const s = loop ? real - b.loopAt : real; // the last half second replays frame 0 so the video loops
  const c = shot(b, s);
  const z = zone(b, s);
  const pop = (t: number) => (real < t ? 0 : spring({frame: f - Math.round(t * FPS), fps: FPS, config: {damping: 10, stiffness: 240}}));
  const speed = z === 'lockers' || z === 'outro' ? Math.abs(reel(b, s + 1 / 60) - reel(b, s - 1 / 60)) * 30 : 0;
  const blurPx = Math.min(9, Math.max(0, speed - 2) * 0.7);
  const at = (t: number, n = 2) => s >= t && s < t + n / FPS;
  const impact = at(b.p3) || at(b.f3) || at(b.smash) || at(b.launch) || at(b.ring) || at(b.steam, 3) || at(b.landB, 1) || at(b.landC, 1) || at(b.vsSlam, 1);
  const flash = Math.max(s > b.steam ? kick(s, b.steam + 3 / FPS, 4.5) : 0, s > b.fight ? kick(s, b.fight, 10) * 0.8 : 0, s > b.landB ? kick(s, b.landB, 12) * 0.35 : 0, s > b.landC && s < b.vs ? kick(s, b.landC, 12) * 0.35 : 0, s > b.ring ? kick(s, b.ring, 9) * 0.4 : 0, s > b.smash ? kick(s, b.smash, 12) * 0.5 : 0);
  const hud = !loop && s >= b.fight && s < b.outro;
  const cutIn = !loop && real >= b.superCut && real < b.ring - 0.05;

  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: b.L, lineEnds: b.E, events: [], hits: [], end: b.end});
  const cardOn = (real >= b.landB + 0.05 && real < b.landB + 0.67) || (real >= b.landC + 0.05 && real < b.landC + 0.67);
  const slams: [number, number][] = [[b.round1, 1.0], [b.round2, 1.0], [b.round3, 1.0], [b.outT - 0.1, 0.9], [b.ko, 1.0], [b.landA, b.spinB - b.landA], [b.fight, 0.6]];
  const slamOn = slams.some(([t, d]) => real >= t && real < t + d);
  const comboOn = hud && activeCombo(b, real) !== null;
  const cap = loop || cardOn || slamOn || cutIn || comboOn || z === 'vs' || z === 'outro' ? null : caps.find((x) => real >= x.start && real < x.end) ?? null;
  const fightCap = cap !== null && real >= b.fight; // in the fight the words sit in the band above the fighters
  const capSize = cap ? Math.min(cap.hot ? 120 : 112, 860 / (Math.max(...cap.text.split(' ').map((x) => x.length)) * 0.68)) : 0;

  const ticks: number[] = [];
  for (const [a0, a1] of [[0, b.vs], [b.outro, b.loopAt]] as [number, number][]) {
    for (let fr = Math.ceil(a0 * FPS) + 1; fr < Math.ceil(a1 * FPS); fr++) {
      const t0 = (fr - 1) / FPS, t1 = fr / FPS;
      if (Math.floor(reel(b, t0) + 0.5) !== Math.floor(reel(b, t1) + 0.5) && Math.abs(reel(b, t1) - reel(b, t0)) * FPS < 9) ticks.push(t1);
    }
  }
  const hitSfx = (h: Hit): [string, number, number][] => {
    if (h.block) return [['clank', h.t, 0.7], ['bt-shing', h.t + 0.02, 0.45]];
    switch (h.move) {
      case 'pan': case 'back': return [['clank', h.t, 0.8], ['bt-hit', h.t, 0.8]];
      case 'upper': return [['clank', h.t, 0.9], ['bt-hit', h.t, 1.0], ['bt-boom', h.t + 0.02, 0.5]];
      case 'axe': return [['bt-hit', h.t, 0.9], ['bt-shing', h.t + 0.01, 0.5]];
      case 'jab': return [['punch', h.t, 0.9], ['bt-hit', h.t, 0.6]];
      case 'charge': return [['bt-hit', h.t, 1.0], ['bt-thud', h.t + 0.02, 0.9], ['bt-boom', h.t + 0.03, 0.5]];
      case 'flame': return [['bt-hit', h.t, 1.0], ['bt-boom', h.t + 0.02, 0.8], ['whoosh', h.t, 0.7]];
      case 'ext': return [['crime-splat', h.t, 0.4]];
      case 'jet': return [['splash', h.t, 0.7], ['bt-hit', h.t, 0.55]];
      case 'torch': return [['bt-boom', h.t, 1.0], ['whoosh', h.t + 0.02, 0.9]];
      case 'steam': return [['bt-boom', h.t, 1.0], ['bt-shing', h.t + 0.02, 0.6], ['wind', h.t + 0.05, 0.8]];
      default: return [];
    }
  };
  const swings = HITS(b).filter((h) => h.move !== 'ext' && h.move !== 'steam' && h.move !== 'jet' && h.move !== 'torch').map((h): [string, number, number] => ['bt-swoosh', (h.move === 'knife' ? h.t - 0.28 : h.t) - 0.12, 0.5]);
  const sfx: [string, number, number][] = [
    ['whoosh', 0, 0.8], ['whoosh', b.spinB, 0.8], ['whoosh', b.spinC, 0.8],
    ...ticks.map((t): [string, number, number] => ['crime-tick', t, 0.45]),
    ['fail', b.landA, 0.35], ['clank', b.landA, 0.6],
    ['slam', b.landB, 0.9], ['bt-shing', b.landB + 0.02, 0.6], ['clank', b.landB, 0.7],
    ['crime-heart', b.crawl, 0.5], ['slam', b.landC, 0.9], ['bt-shing', b.landC + 0.02, 0.6], ['clank', b.landC, 0.7],
    ['bt-swoosh', b.vs + 0.1, 0.8], ['bt-swoosh', b.vs + 0.35, 0.8], ['bt-boom', b.vsSlam, 0.8], ['slam', b.vsSlam, 0.9],
    ['bell', b.fight, 0.9], ['bt-hit', b.fight, 0.6],
    ['bell', b.round1, 0.55], ['bell', b.round2, 0.55], ['bell', b.round3, 0.55],
    ...HITS(b).flatMap(hitSfx), ...swings,
    ...[b.k1, b.k2].map((t, k): [string, number, number] => ['crime-click', t + 0.95 + k * 0.08, 0.45]),
    ['crime-step', b.dashC + 0.05, 0.6], ['crime-step', b.dashC + 0.2, 0.6],
    ['scratch', b.ignite, 0.4], ['bt-charge', b.ignite + 0.1, 0.5], ['whoosh', b.fireOn, 0.6], ['knock', b.smash + 0.27, 0.8], ['bt-crumble', b.smash + 0.3, 0.5],
    ['bt-thud', b.ffLand, 1.0], ['scratch', b.ffLand + 0.05, 0.5], ['creak', b.alley, 0.5],
    ['crime-step', b.ffLand + 0.5, 0.5], ['crime-step', b.ffLand + 0.9, 0.5],
    ['clank', b.ext - 0.5, 0.5], ['wind', b.ext, 0.8], ['surf', b.ext, 0.35],
    ['crime-step', b.c1 - 0.35, 0.6], ['clank', b.hoseGrab, 0.5], ['surf', b.h1, 0.6],
    ['bt-swoosh', b.launch + 0.05, 1.0], ['whoosh', b.launch + 0.1, 0.7],
    ['bt-thud', b.chefLand, 1.0], ['wind', b.roof, 0.3], ['clank', b.climb + 0.2, 0.4], ['clank', b.climb + 0.45, 0.4],
    ['bt-charge', b.superCut, 0.8], ['bt-shing', b.superCut + 0.05, 0.6], ['bt-buzz', b.ring - 0.25, 0.5], ['bt-thud', b.ring + 0.4, 0.7],
    ...[b.ring + 0.9, b.ring + 1.6].map((t): [string, number, number] => ['bt-buzz', t, 0.35]),
    ['bt-charge', b.standUp, 0.6], ['crime-step', b.walkOut + 0.2, 0.7], ['crime-step', b.walkOut + 0.8, 0.7], ['crime-step', b.walkOut + 1.3, 0.7], ['slam', b.outT, 0.6],
    ['splash', b.water, 0.8], ['surf', b.water, 0.9], ['bt-clash', b.water + 0.05, 0.7], ['bt-charge', b.push - 0.2, 0.6], ['slam', b.ko, 0.8],
    ['whoosh', b.kick2, 0.6], ['bt-thud', b.dumpLand, 1.0], ['clank', b.dumpLand + 0.02, 1.0], ['creak', b.peek, 0.6],
    ['bt-thud', b.ffDrop + 0.45, 0.7], ['splash', b.spritz, 0.5], ['pop', b.spritz + 0.15, 0.5],
    ['whoosh', b.outro, 0.8], ['whoosh', b.loopAt, 0.8],
  ];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <div style={{position: 'absolute', inset: 0, filter: impact ? 'grayscale(1) invert(1) contrast(4) brightness(1.15)' : blurPx > 0.5 ? `blur(${blurPx.toFixed(1)}px)` : undefined}}>
        <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
          <Rig c={c} s={s} />
          <Scene b={b} s={s} c={c} />
          <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: 1.32, sat: 1.2, tint: [1.0, 0.98, 1.03], vig: 0.36, bloom: 0.6, grain: 0.02, ao: 0.6}} />
        </ThreeCanvas>
      </div>
      {speed > 3 ? <SpeedLines o={Math.min(0.8, speed * 0.06)} seed={Math.floor(s * 30)} radial={false} /> : null}
      {impact ? <SpeedLines o={1} seed={3} col="#000" /> : null}
      {(s > b.smash && s < b.alley) || (s > b.launch && s < b.roof) || (s > b.push && s < b.steam) || cutIn ? <SpeedLines o={0.7} seed={Math.floor(s * 30) + 5} /> : null}

      {/* the locker marker */}
      {(z === 'lockers' || z === 'outro') && !loop ? (
        <div style={{position: 'absolute', left: 0, width: W, top: 300, textAlign: 'center'}}>
          <div style={{margin: '0 auto', width: 0, height: 0, borderLeft: '46px solid transparent', borderRight: '46px solid transparent', borderTop: `60px solid ${z === 'lockers' && (s > b.landC || (s > b.landB && s < b.spinC)) ? '#ffb02a' : '#ffe04a'}`, filter: 'drop-shadow(0 6px 0 #0b0b10)', transform: `translateY(${8 * Math.sin(s * 8)}px)`}} />
        </div>
      ) : null}
      {z === 'lockers' && s > b.landA && s < b.spinB ? <Slam s={real} at={b.landA} dur={b.spinB - b.landA} text="ON BREAK" col="#ff6a5c" y={1080} size={130} rot={4} /> : null}
      <NameCard s={s} at={b.landB + 0.05} name="FIREFIGHTER" pay="AXE · HOSE · EXTINGUISHER" col="#d8322a" side={-1} />
      <NameCard s={s} at={b.landC + 0.05} name="CHEF" pay="KNIVES · PAN · BLOWTORCH" col="#2a6fd8" side={1} />

      {/* VS card */}
      {z === 'vs' ? (
        <>
          <div style={{position: 'absolute', left: 60, top: 1290, fontFamily: heavy, fontWeight: 900, fontSize: 92, color: '#fff', ...stroke(11), transform: `translateX(${(1 - easeOut((s - b.vs - 0.15) / 0.25)) * -900}px) rotate(-6deg) scale(${1 + 0.12 * kick(s, b.ffName, 8)})`}}>FIREFIGHTER</div>
          <div style={{position: 'absolute', right: 120, top: 1420, fontFamily: heavy, fontWeight: 900, fontSize: 120, color: '#fff', ...stroke(12), transform: `translateX(${(1 - easeOut((s - b.vs - 0.4) / 0.25)) * 900}px) rotate(-6deg) scale(${1 + 0.12 * kick(s, b.chefName, 8)})`}}>CHEF</div>
          {s > b.vsSlam ? <div style={{position: 'absolute', left: 0, width: W, top: 640, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 300, lineHeight: 1, color: '#ffe04a', fontStyle: 'italic', letterSpacing: -10, ...stroke(22), textShadow: '0 16px 0 rgba(0,0,0,.5)', transform: `scale(${s - b.vsSlam < 0.08 ? 2.4 - 1.4 * ((s - b.vsSlam) / 0.08) : 1 + 0.05 * Math.sin((s - b.vsSlam) * 6)}) rotate(-8deg)`}}>VS</div> : null}
          {s > b.vs ? <div style={{position: 'absolute', left: 0, width: W, top: 260, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 64, color: '#fff', ...stroke(9), transform: `scale(${pop(b.vs)})`}}>WHO EARNS YOUR TRUST?</div> : null}
        </>
      ) : null}
      {s >= b.fight && s < b.fight + 0.6 ? <Slam s={s} at={b.fight} dur={0.6} text="FIGHT!" col="#ffe04a" size={180} /> : null}

      {/* super cut-in: letterbox + the move's name */}
      {cutIn ? (
        <>
          <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 600, background: 'linear-gradient(#000 70%, #4a0a06)'}} />
          <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 560, background: 'linear-gradient(#4a0a06, #000 30%)'}} />
          <div style={{position: 'absolute', left: 0, width: W, top: 300, textAlign: 'center', fontFamily: heavy, fontWeight: 900, lineHeight: 0.95, transform: `translateX(${(1 - easeOut((real - b.superCut) / 0.18)) * 600}px) rotate(-4deg)`}}>
            <div style={{fontSize: 70, color: '#ffb04a', ...stroke(8)}}>BLOWTORCH</div>
            <div style={{fontSize: 150, color: '#ffe04a', ...stroke(13)}}>SUPER</div>
          </div>
        </>
      ) : null}

      {hud && !cutIn ? <HealthBars b={b} s={s} /> : null}
      {hud ? <ComboCounter b={b} s={real} /> : null}
      {!loop ? <>
        <Slam s={real} at={b.round1} dur={1.0} text="ROUND 1" sub="THE KITCHEN" col="#ffe04a" />
        <Slam s={real} at={b.round2} dur={1.0} text="ROUND 2" sub="THE ALLEY" col="#ffe04a" />
        <Slam s={real} at={b.round3} dur={1.0} text="ROUND 3" sub="THE ROOF" col="#ffe04a" />
        <Slam s={real} at={b.outT - 0.1} dur={0.9} text="500°F" sub="OVEN-TESTED COAT" col="#ffb04a" size={130} />
        <Slam s={real} at={b.ko} dur={1.0} text="K.O.!" col="#ff6a5c" size={180} />
      </> : null}

      {/* the ending: who fights next */}
      {z === 'outro' && !loop ? (
        <div style={{position: 'absolute', left: 0, width: W, top: 1000, textAlign: 'center', fontFamily: heavy, fontWeight: 900, lineHeight: 1, transform: `scale(${0.6 + 0.4 * pop(b.outro + 0.05)})`}}>
          <div style={{fontSize: 104, color: '#fff', ...stroke(11)}}>WHO FIGHTS NEXT?</div>
          <div style={{display: 'inline-block', marginTop: 22, background: '#ffe04a', border: '7px solid #0b0b10', borderRadius: 20, padding: '10px 30px', fontSize: 62, color: '#0b0b10', transform: `scale(${pop(b.outro + 0.5)}) rotate(-3deg)`}}>COMMENT A JOB</div>
        </div>
      ) : null}

      {cap ? (
        <div style={{position: 'absolute', top: fightCap ? BAND + 6 : 1020, left: 140, width: 800, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 0.95, color: cap.hot ? '#ffd23a' : '#fff',
          ...stroke(Math.round(capSize * 0.12)), textShadow: '0 7px 0 rgba(0,0,0,.5)', transform: `scale(${0.6 + 0.4 * spring({frame: f - Math.round(cap.start * FPS) + (cap.start === 0 ? 20 : 0), fps: FPS, config: {damping: 10, stiffness: 260}})})`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {flash > 0.01 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: Math.min(1, flash)}} /> : null}
      {/* no music: voice + foley only */}
      {timing.lines.map((ln, k) => <Sequence key={k} from={Math.round(b.L[k] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {sfx.map(([file, t, v], k) => <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={110}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
