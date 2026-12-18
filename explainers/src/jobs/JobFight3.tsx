// Job Fight #3: Car Mechanic vs F1 Mechanic. Sunny 3D, NO music (cut as if a dramatic song were playing).
// Owner direction after #42 (2026-12-17): no fighting-game HUD (no health bars, no rounds) - ONE continuous match
// that changes location; the camera circles them; power-ups; both attack AT THE SAME TIME (weapon clash, cross-counter,
// beam clash); an obvious UNDERDOG to root for who is nearly beaten and comes back; pacing like a poem (short
// stanzas, then long flowing lines) - the beatdown is staccato hard cuts, the comeback is one long orbit.
// Story: one man with a wrench vs the fastest hands in racing; the F1 mechanic calls a 20-person pit crew and puts
// him down; every car he ever fixed on the street flashes its headlights, he jump-starts himself and wins.
// Audio-first: every beat is pinned to a WORD of episodes/job-fight-3.json. Every motion is a pure function of time.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {useThree} from '@react-three/fiber';
import {H, Hero, NIGHT, Outfit, PIP, Pose, Seg, Sky, SunnyPost, V, W, canvasTex, clamp01, easeOut, hash, lerp, smoother, std, useHeroKit, useSkyEnv} from '../sunny/engine';
import {Bolt, DOC, ELEC, NameCard, Shot, SpeedLines, asphaltTex, facadeTex, glowTex, heavy, plasterTex, smokeTex, tileTex} from './JobFightTest';
import {CHEF, FIRE} from './JobFight2';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, buildPlan} from '../story/timeline';

const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
const kick = (x: number, at: number, rate = 9) => (x < at ? 0 : Math.exp(-(x - at) * rate));
const out3 = (u: number) => 1 - (1 - clamp01(u)) ** 3;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const win01 = (s: number, a: number, b: number) => s >= a && s < b;

// ───────────────────────── cast ─────────────────────────
export const CARMECH: Outfit = {coat: '#2f5f9e', hat: '#1a2438', trim: '#1f3a63', boots: '#3a2a1e', skin: '#d9a77f', bare: true, job: 'carmech'};
export const F1MECH: Outfit = {coat: '#5b2a86', hat: '#5b2a86', trim: '#b6ff3a', boots: '#1a1a1f', skin: '#f1d7bf', bare: true, job: 'f1'};
const CREW: Outfit = {...F1MECH, skin: '#e8b48e'};
const PILOT: Outfit = {coat: '#1c2a4a', hat: '#f2f2ee', trim: '#d9b44a', boots: '#111', skin: '#f1d7bf', bare: true, hair: '#2a2420'};
const BUTLER: Outfit = {coat: '#1d1d24', hat: '#f4efe4', trim: '#f4efe4', boots: '#111', skin: '#e9c7a6', bare: true, hair: '#6d6d70', butler: true};
const JOBS = ['CAR MECHANIC', 'FIREFIGHTER', 'ON BREAK', 'DOCTOR', 'F1 MECHANIC', 'CHEF', 'ELECTRICIAN', 'PILOT', 'BUTLER', 'FARMER'];
const SP = 1.18;
const A_ROT = Math.PI / 2 - 0.42, B_ROT = -Math.PI / 2 + 0.42; // mechanic faces +x (screen left), F1 faces -x (screen right)

// ───────────────────────── beats ─────────────────────────
export const beats = (ep: StoryEpisode, t: Timing) => {
  const p = buildPlan(ep, t);
  const L = p.lineStarts, E = p.lineEnds;
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9']/g, '');
  const w = (line: number, word: string, nth = 0) => {
    const hits = t.lines[line].words.filter((x) => norm(x.text) === norm(word));
    if (!hits[nth]) throw new Error(`line ${line}: no word ${word} #${nth}`);
    return L[line] + hits[nth].start;
  };
  const landA = w(1, 'car') - 0.05, landB = w(2, 'mechanic') - 0.06;
  const zip0 = w(5, 'Two') - 0.05;
  const fly = w(8, 'time');
  const man = w(10, 'man');
  const win = w(17, 'wins');
  const loopAt = E[19] + 0.4;
  return {
    p, L, E, w,
    landA, spinB: L[2], crawl: w(2, 'Formula') + 0.1, landB, vs: landB + 0.75, vsSlam: w(3, 'versus'), fight: w(4, 'Fight'),
    // the garage
    zip0, zipEnd: zip0 + 0.78, rec: w(6, 'four'),
    g: [0, 1, 2].map((k) => w(7, 'Wheel', k) + 0.14), // lug-nut bursts land
    swing: w(8, 'swings'), clash: w(8, 'back'), cross: w(8, 'same'), fly, street: fly + 0.5,
    // the street
    mLand: fly + 0.95, whistle: w(9, 'whistle'), crew0: L[10] - 0.15, form: w(10, 'One', 0), man, rush: man + 0.38, pile: man + 0.78,
    down: L[11] - 0.2, cele: L[12], wake: L[13], reach: w(13, 'knows'),
    lights: [w(13, 'car'), w(14, 'fixed'), w(14, 'car'), w(14, 'street'), w(14, 'toolbox'), w(14, 'alone')],
    rise: w(14, 'He'), up: w(14, 'every'), aura: w(14, 'with'), clampT: w(14, 'toolbox') - 0.25, orbitEnd: E[14] + 0.1,
    cutJ: L[15] - 0.05, cutJEnd: E[15] + 0.05, fire: L[16] - 0.1, oneT: w(17, 'one'), win,
    // kicker + ending
    kick2: L[18] - 0.35, clampK: w(18, 'Your') - 0.25, roar: w(18, 'mechanic'), nodT: w(18, 'alone'),
    outro: L[19] - 0.1, loopAt, end: loopAt + 0.4,
  };
};
type B = ReturnType<typeof beats>;
export const jobFight3Frames = (ep: StoryEpisode, t: Timing) => Math.ceil(beats(ep, t).end * FPS);

type Zone = 'lockers' | 'vs' | 'garage' | 'street' | 'kicker' | 'outro';
const zone = (b: B, s: number): Zone => (s >= b.outro ? 'outro' : s < b.vs ? 'lockers' : s < b.fight ? 'vs' : s < b.street ? 'garage' : s < b.kick2 ? 'street' : 'kicker');

const reel = (b: B, s: number) => {
  if (s >= b.outro) return -14 - 11 * (b.loopAt - s);
  if (s < b.landA) return 10 - 24 * (1 - out3(s / b.landA));
  if (s < b.spinB) return 10 + 0.05 * Math.sin((s - b.landA) * 40) * kick(s, b.landA, 9);
  if (s < b.crawl) return 10 + 13 * out3((s - b.spinB) / (b.crawl - b.spinB));
  if (s < b.landB - 0.13) return 23 + 0.03 * Math.sin((s - b.crawl) * 26);
  return 23 + smoother((s - (b.landB - 0.13)) / 0.13) + 0.05 * Math.sin((s - b.landB) * 40) * kick(s, b.landB, 9);
};

const stops = (b: B): [number, number][] => [[b.clash, 0.18], [b.cross, 0.2], [b.pile, 0.1], [b.win, 0.22]];
const hs = (b: B, s: number) => {
  let x = s;
  for (const [t, d] of stops(b)) {
    if (s < t) continue;
    if (s < t + d) x -= s - t;
    else x -= d * Math.max(0, 1 - (s - t - d) / 0.6);
  }
  return x;
};

// ───────────────────────── staging ─────────────────────────
type Fig = {p: THREE.Vector3; rot: number; spin: number; back: number; pose: Pose; armed: boolean};
const yaw = (v: THREE.Vector3, rot: number) => v.clone().applyAxisAngle(V(0, 1, 0), rot);
const handW = (p: THREE.Vector3, rot: number, h: THREE.Vector3) => p.clone().add(yaw(h, rot));
const keys = (s: number, k: [number, number][]) => {
  if (s <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (s < k[i][0]) return lerp(k[i - 1][1], k[i][1], smoother((s - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
  return k[k.length - 1][1];
};
const PICKUP = V(1.0, 0, -1.75); // the customer's old pickup in the garage (long axis along x)
const WHEELS = [V(-0.05, 0.3, -1.05), V(-0.05, 0.3, -2.45), V(2.05, 0.3, -2.45), V(2.05, 0.3, -1.05)]; // zip order
const GDOOR = V(3.0, 0, -2.3); // the garage's roll-up door on the street
const CARS = [ // parked cars on the street, the order their headlights come on
  {p: V(-0.2, 0, -2.6), col: '#c8a23a'}, {p: V(-2.9, 0, -2.6), col: '#7d2f2a'}, {p: V(5.6, 0, -2.6), col: '#2f6b8a'},
  {p: V(-5.6, 0, -2.6), col: '#6b7a3a'}, {p: V(-3.6, 0, 8.4), col: '#d8d4cc'}, {p: V(4.2, 0, 8.4), col: '#3a3a44'},
];
const M_ST = V(-1.0, 0, 0); // the mechanic's spot on the street
const mStance = (): Pose => ({mood: 'angry', lean: 0.06, handL: V(-0.16, 1.05, 0.3), handR: V(0.22, 1.0, 0.28)});
const fStance = (): Pose => ({mood: 'smug', lean: 0.04, handL: V(-0.22, 1.0, 0.25), handR: V(0.24, 1.05, 0.3)});
const formSpot = (i: number) => V(1.55 + (i % 10) * 0.42 + Math.floor(i / 10) * 0.21, 0, -0.55 - Math.floor(i / 10) * 0.8);
const wedgeSpot = (i: number) => V(1.95 + Math.floor(i / 5) * 0.55 + (i % 2) * 0.18, 0, -1.95 + (i % 5) * 0.5);
// the ring leaves a gap toward the F1 mechanic
const ringSpot = (i: number, r: number) => { const a = 0.45 + (i / 19) * (Math.PI - 0.7) + (i % 2) * 0.04; r += (i % 2) * 0.45; return M_ST.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); };

const cast = (b: B, s0: number) => {
  const s = hs(b, s0);
  const z = zone(b, s0);
  const bob = (ph: number) => 0.022 * Math.abs(Math.sin(s * 7 + ph));
  const m: Fig = {p: V(-1.2, 0, 0), rot: A_ROT, spin: 0, back: 0, pose: mStance(), armed: true};
  const f: Fig = {p: V(1.3, 0, 0), rot: B_ROT, spin: 0, back: 0, pose: fStance(), armed: true};
  const g = {wrench: 0.35, gunAim: null as THREE.Vector3 | null, cables: 0, rag: false};
  if (z === 'lockers' || z === 'vs' || z === 'outro') return {m, f, g};
  m.p.y = bob(0); f.p.y = bob(1.4);

  if (z === 'garage') {
    m.pose = s < b.zip0 ? {mood: 'smile', lean: 0.1, handL: V(-0.2, 1.0, 0.3), handR: V(0.25, 1.15, 0.35), look: 0.3} : mStance();
    if (s > b.zip0 && s < b.g[0] - 0.4) m.pose = {mood: 'shock', lean: -0.1, handL: V(-0.3, 1.3, 0.2), handR: V(0.3, 1.25, 0.2), look: 0.5 * Math.sin((s - b.zip0) * 3)};
    // the two-second tire change: the F1 mechanic blinks between the four wheels
    if (s > b.zip0 && s < b.zipEnd) {
      const k = Math.min(3, Math.floor((s - b.zip0) / 0.17));
      const wv = WHEELS[k];
      f.p = V(wv.x + (k < 2 ? -0.1 : 0.1), 0, wv.z + (wv.z > -1.5 ? 0.55 : -0.55));
      f.rot = wv.z > -1.5 ? Math.PI : 0;
      f.pose = {mood: 'grin', lean: 0.45, handL: V(-0.1, 0.55, 0.45), handR: V(0.08, 0.5, 0.5)};
      g.gunAim = wv.clone().add(V(0, 0, 0));
    }
    // three lug-nut bursts push him back
    let dx = 0;
    for (const t of b.g) if (s > t) dx -= 0.28 * easeOut((s - t) / 0.2);
    m.p.x = -1.2 + dx;
    for (const t of b.g) {
      if (s > t - 0.28 && s < t) g.gunAim = V(m.p.x, 1.15, 0);
      if (s > t && s < t + 0.34) m.pose = {mood: 'shock', lean: -0.35 * (1 - (s - t) / 0.34), handL: V(-0.3, 1.35, 0.1), handR: V(0.3, 1.2, 0.05)};
    }
    if (s > b.g[0] - 0.4 && s < b.swing - 0.3) f.pose = {...fStance(), mood: 'grin', handR: V(0.18, 1.2, 0.45)};
    // he swings back: both lunge, weapons meet, then both land a hit at once
    if (s > b.swing - 0.3) {
      const dash = ramp(s, b.swing - 0.3, b.clash - 0.05);
      m.p.x = lerp(-1.2 - 0.84, -0.98, dash); f.p.x = lerp(1.3, 0.98, dash);
      m.pose = {mood: 'angry', lean: 0.15, handL: V(-0.05, 1.3, 0.42), handR: V(0.08, lerp(1.7, 1.45, dash), lerp(0.1, 0.6, dash))};
      f.pose = {mood: 'angry', lean: 0.15, handL: V(-0.15, 1.15, 0.4), handR: V(0.05, 1.4, 0.6)};
      g.wrench = lerp(-0.6, 1.2, dash);
      if (s > b.clash) { // the push struggle
        const q = 0.03 * Math.sin(s * 47);
        m.p.x = -0.98 + q; f.p.x = 0.98 + q;
        m.pose.mood = 'angry'; f.pose.mood = 'angry';
      }
      if (s > b.cross - 0.22) { // the cross-counter: both swing again, both connect
        const k = ramp(s, b.cross - 0.22, b.cross);
        m.pose = {mood: 'angry', lean: 0.2, handL: V(-0.1, 1.2, 0.3), handR: V(0.1, lerp(1.8, 1.55, k), lerp(-0.1, 0.62, k))};
        f.pose = {mood: 'angry', lean: 0.2, handL: V(-0.2, 1.1, 0.3), handR: V(0.0, lerp(1.0, 1.5, k), lerp(0.2, 0.62, k))};
        g.wrench = lerp(-0.9, 1.35, k);
      }
      if (s > b.cross && s < b.fly) { m.pose.mood = 'shock'; f.pose.mood = 'shock'; m.pose.lean = -0.3; f.pose.lean = -0.3; }
      if (s > b.fly) { // both blown apart: him out of the side door, the F1 mechanic into the pickup
        const t = s - b.fly;
        m.p = V(-0.98 - 10 * t, 0.3 + 2.2 * t - 3 * t * t, 0); m.spin = t * 9; m.pose = {mood: 'shock', armsUp: 0.8}; m.armed = false;
        const k = easeOut(t / 0.35);
        f.p = V(lerp(0.98, 1.6, k), 0.25 * Math.sin(Math.PI * Math.min(1, t / 0.35)), lerp(0, -0.95, k)); f.spin = -0.6 * k; f.pose = {mood: 'shock', armsUp: 0.5}; f.armed = false;
      }
    }
    return {m, f, g};
  }

  if (z === 'street') {
    f.p = V(1.0 + 0.9 * ramp(s, b.lights[0], b.lights[0] + 0.8) * (1 - ramp(s, b.fire - 0.9, b.fire - 0.2)), bob(1.4), 0);
    // he comes flying out of the garage and skids
    if (s < b.mLand) {
      const k = clamp01((s - b.street) / (b.mLand - b.street));
      m.p = V(lerp(GDOOR.x - 0.3, M_ST.x + 0.3, k), 1.0 * (1 - k) + 0.8 * Math.sin(Math.PI * k), lerp(GDOOR.z, 0, k));
      m.spin = 2 + k * 5; m.pose = {mood: 'shock', armsUp: 0.8}; m.armed = false;
    } else {
      const up = ramp(s, b.mLand + 0.35, b.whistle - 0.2);
      m.p = V(M_ST.x + 0.3 - 0.3 * easeOut((s - b.mLand) / 0.4), 0, 0);
      m.spin = 1.3 * (1 - up); m.pose = up < 0.6 ? {mood: 'worried', handL: V(-0.3, 0.6, 0.3), handR: V(0.3, 0.6, 0.3)} : {...mStance(), mood: 'worried', lean: 0.15};
      m.p.y = -0.45 * (1 - up);
      m.armed = up > 0.6;
    }
    // the F1 mechanic strolls out after him
    const walk = ramp(s, b.street + 0.5, b.whistle - 0.4);
    if (s < b.whistle - 0.4) {
      f.p = V(lerp(GDOOR.x, 1.0, walk), 0, lerp(GDOOR.z + 0.4, 0, walk));
      f.pose = {...fStance(), mood: 'grin', walk: s * 9, walkAmt: walk > 0 && walk < 1 ? 0.8 : 0};
      if (s < b.street + 0.5) f.p.y = -30;
    }
    if (s > b.whistle - 0.4 && s < b.whistle + 0.75) f.pose = {mood: 'smug', lean: -0.05, handL: V(-0.05, 1.4, 0.28), handR: V(0.24, 1.05, 0.3), nod: -0.15};
    if (s > b.crew0) { m.pose = {...m.pose, mood: 'shock'}; f.pose = {...fStance(), mood: 'grin'}; }
    // the rush: he goes down under twenty people
    if (s > b.rush) {
      const dn = ramp(s, b.pile - 0.05, b.pile + 0.3);
      m.p = M_ST.clone(); m.back = dn; m.armed = dn < 0.3; m.spin = 0;
      m.pose = dn < 0.5 ? {mood: 'shock', handL: V(-0.3, 1.4, 0.2), handR: V(0.3, 1.4, 0.2)} : {mood: 'worried', blink: s > b.down + 0.3 && s < b.wake, handL: V(-0.35, 0.55, 0.1), handR: V(0.35, 0.55, 0.1)};
      if (s > b.wake) m.pose = {mood: 'angry', handL: V(-0.35, 0.55, 0.1), handR: s > b.reach - 0.3 ? V(0.45, lerp(0.55, 0.3, ramp(s, b.reach - 0.3, b.reach)), 0.25) : V(0.35, 0.55, 0.1)};
    }
    if (s > b.cele) f.pose = {mood: 'grin', lean: -0.25, handL: V(-0.2, 1.3, 0.4), handR: V(0.3, 1.45, 0.25), look: 0.15 * Math.sin(s * 25)};
    // the comeback: he gets up, the cables hook on, the street lights up behind him
    if (s > b.rise) {
      const up = ramp(s, b.rise, b.up + 0.3);
      m.back = 1 - up; m.armed = up > 0.7; m.p = M_ST.clone();
      m.pose = {mood: 'angry', lean: 0.1 * up, handL: V(-0.2, lerp(0.55, 1.05, up), 0.3), handR: V(0.24, lerp(0.4, 1.12, up), 0.32)};
      if (s > b.aura) m.pose = {mood: 'angry', lean: 0.12, handL: V(-0.12, 1.15, 0.38), handR: V(0.2, 1.2, 0.36), nod: -0.05};
      f.pose = {mood: 'shock', lean: -0.15, handL: V(-0.22, 1.0, 0.25), handR: V(0.24, 1.05, 0.3)};
      g.cables = ramp(s, b.clampT, b.clampT + 0.25);
    }
    if (s > b.fire) { // beam clash: everyone fires at once
      m.pose = {mood: 'angry', lean: 0.22, handL: V(-0.02, 1.22, 0.5), handR: V(0.08, 1.25, 0.48)};
      f.pose = {mood: s > b.oneT ? 'shock' : 'angry', lean: 0.15, handL: V(-0.1, 1.15, 0.4), handR: V(0.05, 1.25, 0.5)};
      g.wrench = 1.45; g.gunAim = M_ST.clone().add(V(0, 1.25, 0));
      m.p.x = M_ST.x - 0.12 * ramp(s, b.fire, b.oneT) * (1 - ramp(s, b.oneT, b.oneT + 0.2)) + 0.02 * Math.sin(s * 50);
    }
    if (s > b.win) { // the F1 mechanic is blown back through his own door
      const t = s - b.win;
      f.p = V(1.0 + 4 * easeOut(t / 0.6), 0.2 + 3 * Math.sin(Math.min(t, 0.6) / 0.6 * Math.PI * 0.6), lerp(0, -2.6, easeOut(t / 0.6)));
      f.spin = -t * 8; f.pose = {mood: 'shock', armsUp: 1}; f.armed = false;
      if (t > 0.7) f.p.y = -30;
      m.pose = {mood: 'angry', lean: 0.1, handL: V(-0.16, 1.05, 0.3), handR: V(0.22, 1.0, 0.28)};
      g.wrench = 0.35;
    }
    return {m, f, g};
  }

  // kicker: back in the garage. the F1 mechanic pushes in his car, which will not start
  const pushK = ramp(s, b.kick2, b.kick2 + 1.7);
  m.p = V(-1.7, 0, 0.2); m.rot = A_ROT; g.rag = true;
  m.pose = {mood: 'smug', lean: -0.05, handL: V(-0.05, 0.9, 0.32), handR: V(0.1, 0.95, 0.35), look: 0.25};
  f.p = V(lerp(5.9, 3.05, pushK), 0, 0.15); f.rot = -Math.PI / 2; f.armed = false;
  f.pose = {mood: 'worried', lean: 0.5, handL: V(-0.15, 0.85, 0.45), handR: V(0.15, 0.85, 0.45), walk: s * 6, walkAmt: pushK < 1 ? 0.7 : 0};
  if (s > b.clampK - 0.4) { m.p.x = lerp(-1.7, -1.2, ramp(s, b.clampK - 0.4, b.clampK)); m.pose = {mood: 'smug', lean: 0.3, handL: V(-0.1, 0.7, 0.5), handR: V(0.1, 0.7, 0.5)}; g.rag = false; g.cables = 1; }
  if (s > b.roar) { f.pose = {mood: 'shock', lean: -0.2, handL: V(-0.3, 1.4, 0.2), handR: V(0.3, 1.4, 0.2)}; m.pose = {mood: 'smug', lean: 0, handL: V(-0.2, 1.0, 0.3), handR: V(0.3, 1.4, 0.2), nod: s > b.nodT ? 0.15 * Math.sin((s - b.nodT) * 9) * kick(s, b.nodT, 2) : 0}; }
  return {m, f, g};
};

/** the crew: 20 people, one kit, a pure function of time */
const crewAt = (b: B, s0: number, i: number) => {
  const s = hs(b, s0);
  const ti = b.crew0 + i * 0.05;
  const start = i % 2 ? V(7.5, 0, -0.4 - (i % 5) * 0.3) : GDOOR.clone().add(V((i % 3) * 0.3 - 0.3, 0, 0.2));
  let p = start.clone(), pose: Pose = {mood: 'grin', lean: 0.05, handL: V(-0.22, 1.0, 0.25), handR: V(0.24, 1.05, 0.3)};
  let rot = B_ROT, spin = 0, back = 0, vis = s > ti, armed = true;
  const dash = clamp01((s - ti) / 0.22);
  p = start.clone().lerp(formSpot(i), easeOut(dash));
  if (dash > 0 && dash < 1) pose = {mood: 'grin', lean: 0.5, walk: s * 14, walkAmt: 1, handL: V(-0.2, 0.9, 0.1), handR: V(0.2, 0.9, 0.1)};
  if (s > b.form && s < b.rush) pose = {mood: 'smug', handL: V(-0.12, 1.02, 0.22), handR: V(0.12, 1.0, 0.24)}; // arms folded
  if (s > b.rush) { // the dogpile
    const k = easeOut((s - b.rush - (i % 7) * 0.02) / 0.35);
    p = formSpot(i).lerp(ringSpot(i, 0.55 + (i % 3) * 0.18), k);
    rot = Math.atan2(M_ST.x - p.x, M_ST.z - p.z);
    pose = {mood: 'angry', lean: 0.4, handL: V(-0.15, 1.1, 0.45), handR: V(0.15, 1.1, 0.45)};
  }
  if (s > b.down) { // step back into a ring round him
    const k = ramp(s, b.down, b.down + 0.5);
    p = ringSpot(i, 0.55 + (i % 3) * 0.18).lerp(ringSpot(i, 2.4), k);
    rot = Math.atan2(M_ST.x - p.x, M_ST.z - p.z);
    pose = {mood: 'grin', handL: V(-0.2, 1.0, 0.25), handR: V(0.2, 1.0, 0.25)};
  }
  if (s > b.cele) { // celebrating
    const jump = Math.max(0, Math.sin((s - b.cele) * 9 + i * 1.7)) * 0.18;
    p.y = jump;
    pose = {mood: 'grin', armsUp: 0.9, lean: -0.1};
  }
  if (s > b.lights[0]) { // the street lights up: they back off
    p = ringSpot(i, 2.4).lerp(ringSpot(i, 3.5), ramp(s, b.lights[0] + i * 0.015, b.lights[0] + 0.7));
    rot = Math.atan2(M_ST.x - p.x, M_ST.z - p.z);
    pose = {mood: 'shock', lean: -0.15, handL: V(-0.25, 1.25, 0.2), handR: V(0.25, 1.25, 0.2), look: 0.4 * Math.sin(i)}; p.y = 0;
  }
  if (s > b.fire - 0.9) { // regroup behind their boss, wheel guns up
    const k = ramp(s, b.fire - 0.9, b.fire - 0.1);
    p = ringSpot(i, 3.5).lerp(wedgeSpot(i), k);
    rot = B_ROT;
    pose = {mood: s > b.oneT ? 'shock' : 'angry', lean: 0.12, handL: V(-0.1, 1.15, 0.4), handR: V(0.05, 1.25, 0.5)};
  }
  if (s > b.win) { // blown in every direction
    const t = s - b.win - hash(i, 3) * 0.08;
    if (t > 0) {
      const v = V(2.5 + hash(i, 1) * 4, 2.5 + hash(i, 2) * 3.5, (hash(i, 4) - 0.6) * 5);
      const q = wedgeSpot(i).add(v.clone().multiplyScalar(t)).add(V(0, -6 * t * t, 0));
      const landT = v.y / 6;
      if (t < landT) { p = q; spin = -t * (6 + hash(i, 5) * 6); }
      else { p = wedgeSpot(i).add(v.clone().multiplyScalar(landT)); p.y = 0; back = 1; spin = 0; rot = hash(i, 6) * 6; }
      pose = {mood: 'shock', armsUp: 1}; armed = false;
    }
  }
  return {p, rot, spin, back, pose, vis, armed};
};

// ───────────────────────── cameras ─────────────────────────
const HALF_W = Math.tan((25 * Math.PI) / 180) * (W / H);
const sh = (pos: THREE.Vector3, look: THREE.Vector3, fov: number, focus: number, coc: number, x: Partial<Shot> = {}): Shot => ({pos, look, fov, focus, coc, ...x});
const orbit = (c: THREE.Vector3, r: number, ang: number, h: number, lookY: number, x: Partial<Shot> = {}) => { const zc = Math.cos(ang) * r; return sh(c.clone().add(V(Math.sin(ang) * r, h, zc < 0 ? zc * 0.62 : zc)).setY(h), c.clone().setY(lookY), 50, r, 3, x); }; // squashed behind them: the parked cars are there
const framing = (b: B, s: number) => {
  let m = 0, sp = 0;
  for (const d of [0, 0.1, 0.2, 0.3]) {
    const {m: a, f} = cast(b, Math.max(0, s - d));
    const xs = [a, f].filter((g) => g.p.y < 2.5 && g.p.y > -0.6 && Math.abs(g.p.x) < 4).map((g) => g.p.x);
    const lo = xs.length ? Math.min(...xs) : 0, hi = xs.length ? Math.max(...xs) : 0;
    m += (lo + hi) / 2; sp += hi - lo;
  }
  return {m: m / 4, sp: sp / 4};
};
const shot = (b: B, s: number): Shot => {
  const z = zone(b, s);
  if (z === 'lockers' || z === 'outro') {
    const p = z === 'outro' ? 0 : Math.max(s > b.landA && s < b.spinB ? ramp(s, b.landA, b.landA + 0.6) : 0, s > b.landB ? ramp(s, b.landB, b.landB + 0.6) : 0);
    const speed = Math.abs(reel(b, s + 1 / 60) - reel(b, s - 1 / 60)) * 30;
    return sh(V(0, 1.38 - 0.06 * p, 4.9 - 1.35 * p), V(0, 1.22 + 0.08 * p, 0), 50, 4.9 - 1.35 * p, 3,
      {shake: Math.min(0.5, speed * 0.02) + (z === 'outro' ? 0 : kick(s, b.landA, 9) * 0.9 + kick(s, b.landB, 9) * 0.9), roll: 0.02 * Math.sin(s * 1.3)});
  }
  if (z === 'vs') {
    if (s > b.vs + 0.75 && s < b.vsSlam - 0.05) { const k = ramp(s, b.vs + 0.75, b.vsSlam); return sh(V(-0.3, 1.45, lerp(3.0, 2.5, k)), V(-0.5, 1.3, 0.2), 40, 2.6, 3, {roll: 0.04}); }
    if (s > b.vsSlam + 0.55 && s < b.fight - 0.05) { const k = ramp(s, b.vsSlam + 0.55, b.fight); return sh(V(0.3, 1.45, lerp(3.0, 2.5, k)), V(0.5, 1.3, 0.2), 40, 2.6, 3, {roll: -0.04}); }
    return sh(V(0, 1.25, 4.9), V(0, 1.1, 0), 40, 4.9, 2, {shake: kick(s, b.vsSlam, 6) * 1.1 + kick(s, b.fight, 8) * 0.8});
  }
  const {m: cm, f: cf} = cast(b, s);
  const fr = framing(b, s);
  const side = (mx: number, D: number, x: Partial<Shot> = {}, lookY = 1.17, ox = 0, h = 1.25) => {
    const d = Math.max(D, (fr.sp / 2 + 0.6) / HALF_W);
    return sh(V(mx + ox, h, d), V(mx, lookY, 0), 50, d, 2.5, x);
  };
  if (z === 'garage') {
    if (s < b.zip0) return side(0.2, lerp(7.0, 6.2, ramp(s, b.fight, b.zip0)), {shake: kick(s, b.fight, 8) * 0.6}, 1.1);
    if (s < b.zipEnd + 0.15) return sh(V(1.0, 1.7, 3.6), V(1.0, 0.75, -1.7), 52, 4.5, 2.5, {shake: [0, 1, 2, 3].reduce((a, k) => a + kick(s, b.zip0 + k * 0.17, 12) * 0.5, 0)});
    if (s < b.w(6, 'pit') - 0.05) return sh(V(cm.p.x + 0.95, 1.5, 2.4), V(cm.p.x + 0.05, 1.5, 0), 48, 2.6, 5, {roll: 0.03}); // him: what just happened
    if (s < b.rec) return sh(V(2.7, 0.45, 1.5), V(0.9, 0.45, -1.7), 50, 3.6, 4, {roll: -0.06}); // floor level: his customer's wheels rolling away, the truck on its belly
    if (s < b.L[7] - 0.05) return sh(V(cf.p.x - 0.85, 1.55, 2.5), V(cf.p.x - 0.05, 1.55, 0), 48, 2.6, 5, {roll: -0.03}); // the flex
    // three words, three cuts
    if (s < b.w(7, 'Wheel', 1) - 0.05) return sh(V(cf.p.x + 1.1, 1.65, 2.6), V(cm.p.x, 1.2, 0), 48, 3.3, 3, {shake: kick(s, b.g[0], 7) * 1.2});
    if (s < b.w(7, 'Wheel', 2) - 0.05) return sh(V(cm.p.x + 0.7, 0.55, 2.0), V(cm.p.x, 1.25, 0), 50, 2.1, 5, {shake: kick(s, b.g[1], 7) * 1.4, roll: 0.12});
    if (s < b.swing - 0.3) return sh(V(0, 3.4, 5.8), V(-0.3, 0.9, 0), 50, 6.2, 2.5, {shake: kick(s, b.g[2], 7) * 1.2, roll: -0.05});
    // the long line: circle them while they trade
    if (s < b.cross) {
      const k = ramp(s, b.swing - 0.3, b.cross);
      return orbit(V(0, 0, 0), lerp(4.8, 4.0, k), lerp(-1.0, 0.95, k), 1.5, 1.35, {shake: kick(s, b.clash, 6) * 1.5 + (s > b.clash ? 0.25 : 0)});
    }
    if (s < b.fly) return orbit(V(0, 0, 0), 3.6, 0.95, 1.5, 1.4, {shake: kick(s, b.cross, 6) * 1.8, roll: 0.08});
    return side(lerp(0, -2.2, ramp(s, b.fly, b.fly + 0.3)), 5.8, {shake: 0.6});
  }
  if (z === 'street') {
    if (s < b.whistle - 0.1) return side(lerp(1.6, fr.m, ramp(s, b.street, b.mLand + 0.4)), 6.0, {shake: kick(s, b.mLand, 7) * 1.2});
    if (s < b.whistle + 0.75) { const fd = V(Math.sin(B_ROT), 0, Math.cos(B_ROT)); const hd = cf.p.clone().add(V(0, 1.42, 0)); return sh(hd.clone().add(fd.multiplyScalar(2.0)).add(V(0, -0.05, 0.3)), hd.clone().add(V(0, -0.15, 0)), 34, 2.0, 8, {roll: 0.1}); }
    if (s < b.form) return sh(V(2.6, 2.4, 7.6), V(2.6, 0.9, -0.8), 52, 8, 2, {shake: 0.25});
    if (s < b.man - 0.05) return sh(V(3.2, 0.5, 4.4), V(3.2, 1.45, -1.0), 50, 4.8, 3); // the crew: one wall of people
    if (s < b.pile) return sh(V(-3.7, 1.2, 3.6), V(1.1, 1.0, -0.8), 50, 5.6, 2, {roll: 0.04}); // one man, alone, foreground
    if (s < b.down) return side(M_ST.x, 4.4, {shake: kick(s, b.pile, 6) * 2}, 1.0);
    if (s < b.cele) return sh(V(M_ST.x + 0.2, 7.5, 1.1), V(M_ST.x, 0, 0.75), 46, 7.4, 2, {roll: 0.3 * (s - b.down)}); // from above: down
    if (s < b.wake - 0.35) return sh(V(M_ST.x + 0.35, 0.34, -0.75), V(M_ST.x + 0.7, 1.15, 3.0), 50, 3.4, 4); // past his boots: they celebrate
    if (s < b.rise) return sh(V(M_ST.x + 0.1, 1.35, 0.8), V(M_ST.x, 0.22, 1.38), 42, 1.25, 6, {roll: -0.15}); // his face: eyes open
    if (s < b.orbitEnd) { // the long line: one full circle round him while the street lights up
      const k = ramp(s, b.rise, b.orbitEnd);
      return orbit(M_ST, lerp(2.5, 2.1, k), 0.35 + k * Math.PI * 2, lerp(0.8, 1.55, k), lerp(0.75, 1.3, k), {shake: s > b.clampT ? 0.15 : 0});
    }
    if (s < b.cutJEnd) { const fd = V(Math.sin(A_ROT), 0, Math.cos(A_ROT)); const hd = cm.p.clone().add(V(0, 1.42, 0)); return sh(hd.clone().add(fd.multiplyScalar(2.0)).add(V(0, -0.05, 0.3)), hd.clone().add(V(0, -0.15, 0)), 34, 2.0, 8, {roll: -0.1, shake: 0.3}); }
    if (s < b.oneT) return sh(V(0.9, 1.6, 7.6), V(0.9, 1.1, -0.5), 50, 7.6, 2, {shake: 0.5});
    if (s < b.win) return sh(V(M_ST.x + 1.3, 1.0, 2.7), V(M_ST.x + 0.7, 1.35, 0), 50, 2.9, 4, {shake: 0.9, roll: 0.06});
    if (s < b.win + 0.6) return sh(V(1.6, 3.2, 8.4), V(1.8, 1.3, -0.5), 52, 8.4, 2, {shake: kick(s, b.win, 4) * 2.2});
    return sh(V(M_ST.x + 0.8, 0.42, 2.3), V(M_ST.x, 1.55, 0), 50, 2.4, 5, {roll: 0.04}); // hero shot: low, the lit street behind
  }
  // kicker
  if (s < b.clampK - 0.4) return side(0.9, 5.8, {}, 1.0);
  if (s < b.roar) return sh(V(-0.4, 1.25, 2.7), V(-0.75, 0.85, 0.2), 48, 2.6, 4);
  if (s < b.nodT - 0.1) return side(0.7, 5.2, {shake: kick(s, b.roar, 5) * 1.2 + 0.12}, 1.0);
  return sh(V(cm.p.x + 0.85, 1.5, 2.3), V(cm.p.x, 1.42, 0.2), 46, 2.4, 5, {shake: 0.08});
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
export const plateTex = (txt: string, lit: boolean) => canvasTex(512, 128, (c) => {
  c.fillStyle = lit ? '#2a1d10' : '#1a1d22'; c.fillRect(0, 0, 512, 128);
  c.strokeStyle = lit ? '#ffcf5a' : '#8a929c'; c.lineWidth = 8; c.strokeRect(6, 6, 500, 116);
  c.fillStyle = txt === 'ON BREAK' ? '#ff5a48' : lit ? '#ffe08a' : '#eef2f6';
  c.font = `900 ${txt.length > 11 ? 50 : txt.length > 9 ? 58 : 70}px Arial Black, Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 256, 68);
});
export const signTex = () => canvasTex(512, 256, (c) => {
  c.fillStyle = '#f4efe2'; c.fillRect(0, 0, 512, 256);
  c.strokeStyle = '#c8302a'; c.lineWidth = 14; c.strokeRect(10, 10, 492, 236);
  c.fillStyle = '#c8302a'; c.font = '900 92px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('ON', 256, 82); c.fillText('BREAK', 256, 176);
});
export const ventTex = () => canvasTex(256, 512, (c) => {
  c.fillStyle = '#7d8793'; c.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 6; i++) { c.fillStyle = '#3d444d'; c.fillRect(60, 40 + i * 18, 136, 8); }
  for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(hash(i, 1) * 256, hash(i, 2) * 512, 3, 18); }
}, [1, 1]);
const vsTex = () => canvasTex(1024, 1024, (c) => {
  c.fillStyle = '#1f4f9e'; c.fillRect(0, 0, 1024, 1024);
  c.fillStyle = '#5b2a86'; c.beginPath(); c.moveTo(600, 0); c.lineTo(1024, 0); c.lineTo(1024, 1024); c.lineTo(424, 1024); c.closePath(); c.fill();
  for (let i = 0; i < 90; i++) {
    const y = hash(i, 1) * 1024, l = 120 + hash(i, 2) * 380, x = hash(i, 3) * 1024;
    c.fillStyle = `rgba(255,255,255,${0.04 + hash(i, 4) * 0.08})`; c.fillRect(x, y, l, 3 + hash(i, 5) * 5);
  }
  c.strokeStyle = '#d8ff7a'; c.lineWidth = 16; c.beginPath(); c.moveTo(600, 0); c.lineTo(424, 1024); c.stroke();
});
const pegTex = () => canvasTex(1024, 512, (c) => {
  c.fillStyle = '#8a6a48'; c.fillRect(0, 0, 1024, 512);
  c.fillStyle = 'rgba(40,26,14,0.55)';
  for (let y = 16; y < 512; y += 32) for (let x = 16; x < 1024; x += 32) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
  const tool = (x: number, y: number, w: number, h: number, col: string, r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = col; c.fillRect(-w / 2, -h / 2, w, h); c.restore(); };
  for (let i = 0; i < 14; i++) tool(60 + i * 68, 180 + (i % 3) * 20, 16, 150 + (i % 4) * 30, ['#c8312a', '#2a2c31', '#c9ced4', '#e8b830'][i % 4], (i % 2 ? 0.08 : -0.08));
  for (let i = 0; i < 9; i++) { c.strokeStyle = '#c9ced4'; c.lineWidth = 10; c.beginPath(); c.arc(90 + i * 105, 400, 26, 0, Math.PI * 1.7); c.stroke(); }
});
const shopSignTex = () => canvasTex(1024, 256, (c) => {
  c.fillStyle = '#1d2f4e'; c.fillRect(0, 0, 1024, 256);
  c.strokeStyle = '#f2c230'; c.lineWidth = 14; c.strokeRect(10, 10, 1004, 236);
  c.fillStyle = '#f2c230'; c.font = '900 120px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('AUTO REPAIR', 512, 132);
});
const concreteTex = () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#8d9096'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { c.fillStyle = hash(i, 4) < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)'; c.fillRect(hash(i, 5) * 512, hash(i, 6) * 512, 3, 3); }
  for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(20,16,12,0.18)'; c.beginPath(); c.ellipse(hash(i, 7) * 512, hash(i, 8) * 512, 30 + hash(i, 9) * 50, 18 + hash(i, 10) * 30, hash(i, 11) * 3, 0, 7); c.fill(); }
  c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 3; c.strokeRect(0, 0, 512, 512);
}, [5, 4]);

// ───────────────────────── props ─────────────────────────
const quatTo = (d: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
const Stick: React.FC<{a: THREE.Vector3; b: THREE.Vector3; w: number; m: THREE.Material; geo: THREE.BufferGeometry}> = ({a, b, w, m, geo}) => {
  const dir = b.clone().sub(a);
  return <mesh geometry={geo} material={m} position={a.clone().add(b).multiplyScalar(0.5)} quaternion={quatTo(dir)} scale={[w, dir.length(), w]} castShadow />;
};
export const sag = (a: THREE.Vector3, b: THREE.Vector3, d: number, n = 10) => Array.from({length: n + 1}, (_, i) => { const u = i / n; return a.clone().lerp(b, u).add(V(0, -d * Math.sin(Math.PI * u), 0)); });
export type Mats = Record<string, THREE.Material> & {plane: THREE.BufferGeometry; box: THREE.BufferGeometry; cyl: THREE.BufferGeometry; hex: THREE.BufferGeometry; tire: THREE.BufferGeometry};
/** the big adjustable wrench: handle along dir, open jaw at the end */
export const Wrench: React.FC<{grip: THREE.Vector3; dir: THREE.Vector3; m: Mats; glow?: number}> = ({grip, dir, m, glow = 0}) => {
  const d = dir.clone().normalize(), q = quatTo(d);
  const head = grip.clone().add(d.clone().multiplyScalar(0.62));
  return (
    <>
      <mesh geometry={m.box} material={glow > 0.05 ? m.chromeHot : m.chrome} position={grip.clone().add(d.clone().multiplyScalar(0.25))} quaternion={q} scale={[0.06, 0.62, 0.028]} castShadow />
      <mesh geometry={m.box} material={glow > 0.05 ? m.chromeHot : m.chrome} position={head} quaternion={q} scale={[0.2, 0.1, 0.04]} castShadow />
      {[-1, 1].map((sd) => <mesh key={sd} geometry={m.box} material={glow > 0.05 ? m.chromeHot : m.chrome} position={head.clone().add(d.clone().multiplyScalar(0.09)).add(yaw(V(0.07 * sd, 0, 0), 0))} quaternion={q} scale={[0.05, 0.12, 0.04]} />)}
      <mesh geometry={m.box} material={m.rubber} position={grip.clone().add(d.clone().multiplyScalar(-0.02))} quaternion={q} scale={[0.075, 0.2, 0.04]} />
    </>
  );
};
/** pneumatic wheel gun: body, socket at the front, grip, hose off the back */
export const WheelGun: React.FC<{grip: THREE.Vector3; aim: THREE.Vector3; m: Mats}> = ({grip, aim, m}) => {
  const d = aim.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d);
  const body = grip.clone().add(V(0, 0.08, 0));
  return (
    <group position={body} quaternion={q}>
      <mesh geometry={m.box} material={m.gunBody} scale={[0.11, 0.13, 0.3]} castShadow />
      <mesh geometry={m.box} material={m.neon} position={[0, 0.07, 0]} scale={[0.115, 0.02, 0.24]} />
      <mesh geometry={m.cyl} material={m.chrome} position={[0, 0, 0.21]} rotation={[Math.PI / 2, 0, 0]} scale={[0.07, 0.14, 0.07]} />
      <mesh geometry={m.box} material={m.gunBody} position={[0, -0.11, -0.04]} rotation={[0.25, 0, 0]} scale={[0.06, 0.15, 0.07]} />
      <mesh geometry={m.cyl} material={m.rubber} position={[0, -0.02, -0.26]} rotation={[Math.PI / 2, 0, 0]} scale={[0.03, 0.22, 0.03]} />
    </group>
  );
};
export const gunTip = (grip: THREE.Vector3, aim: THREE.Vector3) => grip.clone().add(V(0, 0.08, 0)).add(aim.clone().normalize().multiplyScalar(0.3));
const Tire: React.FC<{p: THREE.Vector3; axis: THREE.Vector3; spin: number; m: Mats; s?: number}> = ({p, axis, spin, m, s = 1}) => {
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), axis.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), spin));
  return (
    <group position={p} quaternion={q} scale={s}>
      <mesh geometry={m.tire} material={m.rubber} castShadow />
      <mesh geometry={m.cyl} material={m.rim} rotation={[Math.PI / 2, 0, 0]} scale={[0.17, 0.2, 0.17]} />
      {[0, 1, 2, 3, 4].map((k) => <mesh key={k} geometry={m.hex} material={m.chrome} position={[Math.cos(k * 1.256) * 0.08, Math.sin(k * 1.256) * 0.08, 0.11]} rotation={[Math.PI / 2, 0, 0]} scale={0.6} />)}
    </group>
  );
};
/** a boxy sedan, front toward -x; headlights 0..1 */
export const Sedan: React.FC<{p: THREE.Vector3; col: THREE.Material; lit: number; m: Mats; hood?: number}> = ({p, col, lit, m, hood = 0}) => (
  <group position={p}>
    <mesh geometry={m.box} material={col} position={[0, 0.52, 0]} scale={[3.4, 0.55, 1.5]} castShadow receiveShadow />
    <mesh geometry={m.box} material={col} position={[0.2, 1.0, 0]} scale={[1.8, 0.48, 1.36]} castShadow />
    <mesh geometry={m.box} material={m.glass} position={[0.2, 1.0, 0]} scale={[1.7, 0.38, 1.38]} />
    {hood > 0 ? <group position={[-1.0, 0.8, 0]} rotation={[0, 0, -hood * 0.9]}><mesh geometry={m.box} material={col} position={[-0.38, 0, 0]} scale={[0.76, 0.04, 1.46]} /></group> : null}
    {[[-1.1, 0.72], [-1.1, -0.72], [1.1, 0.72], [1.1, -0.72]].map(([x, z], n) => <mesh key={n} geometry={m.tire} material={m.rubber} position={[x, 0.3, z]} scale={0.95} />)}
    {[-0.5, 0.5].map((z) => <mesh key={z} geometry={m.cyl} material={lit > 0.05 ? m.headOn : m.headOff} position={[-1.71, 0.6, z]} rotation={[0, 0, Math.PI / 2]} scale={[0.13, 0.04, 0.13]} />)}
    {lit > 0.05 ? [-0.5, 0.5].map((z) => <mesh key={'g' + z} geometry={m.plane} material={m.headGlow} position={[-1.78, 0.6, z]} scale={1.3 * lit} onUpdate={(o) => o.quaternion.identity()} />) : null}
    {[-0.55, 0.55].map((z) => <mesh key={'t' + z} geometry={m.box} material={lit > 0.05 ? m.tailOn : m.tailOff} position={[1.71, 0.62, z]} scale={[0.04, 0.12, 0.28]} />)}
  </group>
);

const SKYLINE = Array.from({length: 18}, (_, n) => ({x: -24 + n * 2.9 + hash(n, 1) * 1.5, h: 6 + hash(n, 3) * 10, w: 3.6 + hash(n, 4) * 1.4, m: n % 2}));

const Scene: React.FC<{b: B; s: number; c: Shot}> = ({b, s, c}) => {
  useSkyEnv(NIGHT, 0.5);
  const mk = useHeroKit(CARMECH), fk = useHeroKit(F1MECH), ck = useHeroKit(CREW);
  const k1 = useHeroKit(FIRE), k3 = useHeroKit(DOC), k5 = useHeroKit(CHEF), k6 = useHeroKit(ELEC), k7 = useHeroKit(PILOT), k8 = useHeroKit(BUTLER), k9 = useHeroKit(PIP);
  const kits = [mk, k1, null, k3, fk, k5, k6, k7, k8, k9];
  const m = useMemo(() => {
    const add = (col: string, k: number, o = 1) => new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color(col).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false});
    return {
      box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18), plane: new THREE.PlaneGeometry(1, 1),
      hex: new THREE.CylinderGeometry(0.035, 0.035, 0.03, 6), tire: new THREE.TorusGeometry(0.22, 0.1, 12, 28),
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
      concrete: new THREE.MeshStandardMaterial({map: concreteTex(), roughness: 0.6, envMapIntensity: 0.8}),
      gWall: new THREE.MeshStandardMaterial({map: plasterTex('#6a7480'), roughness: 0.9}),
      peg: new THREE.MeshStandardMaterial({map: pegTex(), roughness: 0.8}),
      shopSign: new THREE.MeshStandardMaterial({map: shopSignTex(), emissiveMap: shopSignTex(), emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 0.5}),
      panel: new THREE.MeshStandardMaterial({color: '#ffffff', emissive: '#f2f7ff', emissiveIntensity: 2.2}),
      dark: std('#1d1f24', {roughness: 0.6}),
      doorDark: new THREE.MeshBasicMaterial({color: '#0b0c10'}),
      shutter: std('#8a9098', {roughness: 0.45, metalness: 0.5}),
      redCab: std('#b8241f', {roughness: 0.35, metalness: 0.3}),
      truck: std('#3f8a86', {roughness: 0.55, metalness: 0.2}),
      rust: std('#8a4a26', {roughness: 0.9}),
      f1Body: std('#5b2a86', {roughness: 0.25, metalness: 0.3, envMapIntensity: 1.4}),
      carbon: std('#18191d', {roughness: 0.35, metalness: 0.4}),
      neon: new THREE.MeshStandardMaterial({color: '#b6ff3a', emissive: '#7aff1a', emissiveIntensity: 1.2, roughness: 0.3}),
      gunBody: std('#2a2c31', {roughness: 0.35, metalness: 0.5}),
      chrome: std('#dfe4ea', {roughness: 0.12, metalness: 1, envMapIntensity: 1.6}),
      chromeHot: new THREE.MeshStandardMaterial({color: '#e6f3ff', emissive: '#7ac8ff', emissiveIntensity: 2.5, roughness: 0.2, metalness: 0.6}),
      rim: std('#c9ced4', {roughness: 0.2, metalness: 0.9}),
      rubber: std('#16171a', {roughness: 0.8}),
      glass: new THREE.MeshStandardMaterial({color: '#1d2a3a', roughness: 0.05, metalness: 0.6, envMapIntensity: 2}),
      headOff: std('#d8dde2', {roughness: 0.2, metalness: 0.6}),
      headOn: new THREE.MeshBasicMaterial({color: new THREE.Color('#fff6dc').multiplyScalar(4), toneMapped: false}),
      headGlow: add('#fff1c8', 2.6, 0.9),
      tailOff: std('#5a1210', {roughness: 0.3}),
      tailOn: new THREE.MeshBasicMaterial({color: new THREE.Color('#ff3020').multiplyScalar(3), toneMapped: false}),
      carCols: CARS.map((cc) => std(cc.col, {roughness: 0.3, metalness: 0.35, envMapIntensity: 1.3})),
      sidewalk: std('#5a5d66', {roughness: 0.85}),
      asphalt: new THREE.MeshStandardMaterial({map: asphaltTex(), roughness: 0.6, envMapIntensity: 0.8}),
      far1: new THREE.MeshStandardMaterial({map: facadeTex(0.45, 11), emissiveMap: facadeTex(0.45, 11), emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.85}),
      far2: new THREE.MeshStandardMaterial({map: facadeTex(0.35, 23), emissiveMap: facadeTex(0.35, 23), emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.85}),
      pole: std('#2a2c31', {roughness: 0.5, metalness: 0.6}),
      lamp: new THREE.MeshStandardMaterial({color: '#fff2d0', emissive: '#ffcf7a', emissiveIntensity: 4}),
      cableR: std('#c8231c', {roughness: 0.5}), cableK: std('#16171a', {roughness: 0.5}),
      nut: std('#d9c36a', {roughness: 0.25, metalness: 0.9}),
      blueCore: new THREE.MeshBasicMaterial({color: new THREE.Color('#e4f3ff').multiplyScalar(5), toneMapped: false}),
      blueGlow: new THREE.MeshBasicMaterial({color: new THREE.Color('#3a9bff').multiplyScalar(2.2), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      aura: add('#58b4ff', 2.4, 0.7),
      orb: add('#fff1e0', 4),
      ring: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffffff').multiplyScalar(3), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide}),
      streak: new THREE.MeshBasicMaterial({color: new THREE.Color('#d8ff7a').multiplyScalar(2), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide}),
      flame: add('#ff7a2a', 3, 0.9),
      spark: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd27a').multiplyScalar(5), toneMapped: false}),
      sparkB: new THREE.MeshBasicMaterial({color: new THREE.Color('#9fd8ff').multiplyScalar(5), toneMapped: false}),
      smokeW: Array.from({length: 30}, () => new THREE.MeshBasicMaterial({map: smokeTex(), color: '#d9dce2', transparent: true, depthWrite: false})),
      sparkGeo: new THREE.BoxGeometry(0.012, 0.012, 0.16),
      ringGeo: new THREE.TorusGeometry(1, 0.03, 8, 48),
    } as unknown as Mats & Record<string, THREE.Material & THREE.Material[]> & {box: THREE.BufferGeometry; cyl: THREE.BufferGeometry; plane: THREE.BufferGeometry; sparkGeo: THREE.BufferGeometry; ringGeo: THREE.BufferGeometry; plates: THREE.Material[]; platesLit: THREE.Material[]; carCols: THREE.Material[]; smokeW: THREE.MeshBasicMaterial[]};
  }, []);
  const z = zone(b, s);
  const look = (o: THREE.Object3D) => o.lookAt(c.pos);
  const {m: me, f: fo, g} = cast(b, s);

  // ── particles ──
  const sparks: {p: THREE.Vector3; d: THREE.Vector3; blue?: boolean}[] = [];
  const burstAt = (at: THREE.Vector3, t0: number, n0: number, seed: number, spread = 3, blue = false) => {
    for (let n = 0; n < n0; n++) {
      const t = s - t0 - hash(n, seed) * 0.1; if (t < 0 || t > 0.7) continue;
      const v = V((hash(n, seed + 1) - 0.5) * spread, hash(n, seed + 2) * 2.6, (hash(n, seed + 3) - 0.5) * spread * 0.7);
      sparks.push({p: at.clone().add(v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0)), d: v.clone().add(V(0, -9.8 * t, 0)), blue});
    }
  };
  const puffs: {p: THREE.Vector3; s: number; o: number}[] = [];
  const cloud = (at: THREE.Vector3, t0: number, seed: number, size = 1, dur = 1.6, n0 = 10) => {
    if (s < t0 || s > t0 + dur) return;
    const t = s - t0;
    for (let n = 0; n < n0; n++) puffs.push({p: at.clone().add(V((hash(n, seed) - 0.5) * 2.2 * size, 0.15 + hash(n, seed + 1) * 0.6 * size + t * 0.3, (hash(n, seed + 2) - 0.5) * 1.2 * size)), s: (0.5 + t * 1.4) * size, o: 0.7 * Math.exp(-t * 2.2 / dur)});
  };
  const glows: {p: THREE.Vector3; s: number; mat: THREE.Material}[] = [];
  const rings: {p: THREE.Vector3; r: number; o: number}[] = [];
  const nuts: THREE.Vector3[] = [];
  const bolts: {a: THREE.Vector3; b: THREE.Vector3; seed: number; jag: number; w: number}[] = [];
  const fr = Math.floor(s * 30);

  const mGrip = handW(me.p, me.rot, me.pose.handR ?? V(0.22, 1.0, 0.28));
  const wrDir = yaw(V(0.15, Math.cos(g.wrench), Math.sin(g.wrench)).normalize(), me.rot);
  const wrTip = mGrip.clone().add(wrDir.clone().multiplyScalar(0.7));
  const fGrip = handW(fo.p, fo.rot, fo.pose.handR ?? V(0.24, 1.05, 0.3));
  const fAim = g.gunAim ? g.gunAim.clone().sub(fGrip).normalize() : yaw(V(0, -0.1, 1), fo.rot);
  const fTip = gunTip(fGrip, fAim);
  const mChest = me.p.clone().add(V(0, 1.15, 0)), fHead = fo.p.clone().add(V(0, 1.45, 0)), mHead = me.p.clone().add(V(0, 1.45, 0));

  // the garage beats
  const tires: {p: THREE.Vector3; axis: THREE.Vector3; spin: number}[] = [];
  let truckDrop = 0;
  if (z === 'garage' || z === 'kicker') {
    WHEELS.forEach((wv, k) => {
      const t0 = b.zip0 + k * 0.17 + 0.06;
      if (z === 'kicker' || s < t0) { tires.push({p: PICKUP.clone().add(wv.clone().sub(V(1.0, 0, -1.75)).setY(0)).add(V(0, 0.3, 0)).add(V(0, 0, 0)), axis: V(0, 0, 1), spin: 0}); return; }
      const t = s - t0;
      const out = wv.z > -1.5 ? 1 : -1;
      // pops off, bounces, rolls toward the camera side past him
      const vx = -1.2 - k * 0.35, vz = out > 0 ? 1.4 : 0.6;
      const p = V(PICKUP.x - 1.0 + wv.x + vx * Math.min(t, 1.6), 0.3 + Math.abs(Math.sin(t * 7)) * 0.4 * Math.exp(-t * 2.5), PICKUP.z + 1.75 + wv.z + vz * Math.min(t, 1.4));
      tires.push({p, axis: V(0, 0, 1), spin: -Math.min(t, 1.6) * 8});
    });
    if (z === 'garage') truckDrop = 0.22 * ramp(s, b.zip0 + 0.55, b.zip0 + 0.7) + 0.05 * Math.sin((s - b.zip0 - 0.7) * 30) * kick(s, b.zip0 + 0.7, 8);
    if (z === 'garage') {
      [0, 1, 2, 3].forEach((k) => { burstAt(WHEELS[k].clone().add(V(PICKUP.x - 1.0, 0, PICKUP.z + 1.75)), b.zip0 + k * 0.17 + 0.05, 10, 30 + k * 4, 2); });
      // lug-nut bursts: fired 0.18 s before they land
      b.g.forEach((t, k) => {
        for (let n = 0; n < 6; n++) {
          const tf = t - 0.18 + n * 0.025, u = (s - tf) / 0.18;
          if (u > 0 && u < 1) nuts.push(fTip.clone().lerp(mChest.clone().add(V(0, (n % 3) * 0.06 - 0.06, 0)), u));
        }
        burstAt(mChest.clone().add(V(0.2, 0, 0)), t, 16, 50 + k * 6, 2.4);
      });
      // the clash: weapons meet, a shockwave
      if (s > b.clash) {
        const meet = wrTip.clone().lerp(fTip, 0.5);
        burstAt(meet, b.clash, 26, 80, 3.4);
        if (s < b.cross) { rings.push({p: meet, r: 0.2 + 5 * (s - b.clash), o: Math.max(0, 1 - (s - b.clash) * 1.6)}); if (Math.floor(s * 20) % 2) burstAt(meet, s - 0.05, 3, fr, 1.5); }
        glows.push({p: meet, s: s < b.cross ? 0.45 + 0.12 * Math.sin(s * 40) : 0, mat: m.orb as THREE.Material});
      }
      if (s > b.cross) { burstAt(fHead, b.cross, 18, 90, 3); burstAt(mHead, b.cross, 18, 96, 3); rings.push({p: mHead.clone().lerp(fHead, 0.5), r: 0.2 + 7 * (s - b.cross), o: Math.max(0, 1 - (s - b.cross) * 2)}); }
      if (s > b.fly) cloud(V(1.6, 0.3, -1.1), b.fly + 0.3, 140, 0.8, 1.4, 8);
      // speed streaks during the tire change
      if (s > b.zip0 && s < b.zipEnd) {
        const k = Math.min(3, Math.floor((s - b.zip0) / 0.17));
        if (k > 0) glows.push({p: WHEELS[k - 1].clone().lerp(WHEELS[k], 0.5).add(V(PICKUP.x - 1.0, 0.6, PICKUP.z + 1.75 + 0.6)), s: 1.4, mat: m.streak as THREE.Material});
      }
    }
  }

  // the street beats
  const lit = CARS.map((_, k) => (z === 'street' && s > b.lights[k] ? (s > b.win - 0.1 && s < b.win + 0.4 ? 2 : 1) * (0.7 + 0.3 * kick(s, b.lights[k], 4) * 2) : 0));
  const crew = (z === 'street') ? Array.from({length: 20}, (_, i) => crewAt(b, s, i)) : [];
  const battery = CARS[0].p.clone().add(V(-1.25, 0.85, 0.35));
  let meet = M_ST.clone().add(V(1.0, 1.25, 0));
  if (z === 'street') {
    if (s > b.mLand - 0.05) cloud(M_ST.clone().add(V(0.3, -0.1, 0)), b.mLand, 150, 0.6, 1.4, 6);
    if (s > b.pile - 0.05) { cloud(M_ST, b.pile, 160, 1.1, 1.8, 14); burstAt(M_ST.clone().add(V(0, 1, 0)), b.pile, 20, 170, 3.4); }
    // the aura: grows from "with one toolbox" on
    const au = s > b.aura ? ramp(s, b.aura, b.cutJ) : 0;
    if (au > 0 && s < b.win + 2) {
      for (let n = 0; n < 14; n++) { const t = (s * 0.9 + n / 14) % 1; glows.push({p: me.p.clone().add(V(Math.cos(n * 2.4 + s * 2) * 0.55, 0.05 + t * 0.85, Math.sin(n * 2.4 + s * 2) * 0.55)), s: (0.12 + 0.2 * (1 - t)) * au, mat: m.aura as THREE.Material}); } // a ring rising round his legs and body, never over his face
      glows.push({p: me.p.clone().add(V(0, 0.15, 0)), s: 1.6 * au, mat: m.aura as THREE.Material});
      if (au > 0.3) for (let n = 0; n < 3; n++) bolts.push({a: me.p.clone().add(V(0, 0.3 + hash(fr, n) * 1.2, 0)), b: me.p.clone().add(V((hash(fr, n + 5) - 0.5) * 1.2, 0.6 + hash(fr, n + 9) * 1.3, (hash(fr, n + 13) - 0.5) * 0.8)), seed: fr * 3 + n, jag: 0.35, w: 0.012});
    }
    // the cables pulse when the car feeds him
    if (g.cables > 0.9 && s < b.win + 1.5 && Math.floor(s * 12) % 2) bolts.push({a: battery, b: wrTip, seed: fr, jag: 0.3, w: 0.01});
    // beam clash
    if (s > b.fire && s < b.win + 0.15) {
      const push = ramp(s, b.fire, b.oneT) * 0.45, back = ramp(s, b.oneT, b.win);
      meet = V(lerp(0.2 - push, 1.15, back) + 0.04 * Math.sin(s * 31), 1.3 + 0.03 * Math.sin(s * 23), 0.1);
      for (let n = 0; n < 4; n++) bolts.push({a: wrTip, b: meet, seed: fr * 5 + n, jag: 0.25 + n * 0.12, w: n ? 0.018 : 0.04 * (1 + back)});
      for (let n = 0; n < 4; n++) bolts.push({a: meet, b: meet.clone().add(V((hash(fr, n) - 0.3) * 1.6, (hash(fr, n + 9) - 0.4) * 1.6, (hash(fr, n + 17) - 0.5) * 1.2)), seed: fr * 7 + n, jag: 0.4, w: 0.012});
      glows.push({p: meet, s: 0.8 + back * 1.4 + 0.2 * Math.sin(s * 50), mat: m.orb as THREE.Material});
      // every wheel gun streams lug nuts at the meet point
      const guns = [fTip, ...crew.filter((cc) => cc.vis && cc.armed).map((cc) => gunTip(handW(cc.p, cc.rot, V(0.05, 1.25, 0.5)), meet.clone().sub(handW(cc.p, cc.rot, V(0.05, 1.25, 0.5)))))];
      guns.forEach((tp, k) => { for (let n = 0; n < 3; n++) { const u = (s * 4 + n / 3 + k * 0.13) % 1; nuts.push(tp.clone().lerp(meet, u)); } });
      if (Math.floor(s * 15) % 2) burstAt(meet, s - 0.05, 6, fr, 2.4, true);
    }
    if (s > b.win) { cloud(V(1.8, 0.2, -0.6), b.win, 180, 1.6, 2.0, 16); rings.push({p: V(1.4, 1.3, 0), r: 0.3 + 9 * (s - b.win), o: Math.max(0, 1 - (s - b.win) * 1.4)}); burstAt(V(1.4, 1.3, 0), b.win, 40, 190, 6, true); }
  }
  // kicker: the F1 car coughs into life
  const pushK = z === 'kicker' ? ramp(s, b.kick2, b.kick2 + 1.7) : 0;
  const f1car = V(lerp(3.6, 1.1, pushK), 0, 0.15);
  const rev = z === 'kicker' && s > b.roar ? 1 : 0;
  if (z === 'kicker') {
    if (s > b.clampK) { burstAt(f1car.clone().add(V(-0.25, 0.5, 0.42)), b.clampK, 18, 200, 2, true); if (s < b.roar) bolts.push({a: me.p.clone().add(V(0.35, 0.75, 0.35)), b: f1car.clone().add(V(-0.25, 0.5, 0.42)), seed: fr, jag: 0.25, w: 0.012}); }
    if (rev) { for (let n = 0; n < 5; n++) { const t = (s * 3 + n / 5) % 1; glows.push({p: f1car.clone().add(V(1.55 + t * 0.8, 0.42, 0)), s: (0.5 + t * 0.6) * (1 - t), mat: m.flame as THREE.Material}); } cloud(f1car.clone().add(V(2.0, 0.1, 0)), b.roar, 210, 0.7, 2.2, 8); }
  }

  // ── the locker reel ──
  const P = reel(b, s);
  const lockers: React.ReactNode[] = [];
  if (z === 'lockers' || z === 'outro') {
    const early = z === 'lockers';
    for (let k = Math.floor(P) - 3; k <= Math.floor(P) + 3; k++) {
      const idx = ((k % 10) + 10) % 10, x = (k - P) * SP;
      const landed = early && ((idx === 0 && s > b.landA && s < b.spinB + 0.25) || (idx === 4 && s > b.landB));
      const kit = kits[idx];
      const out = !early ? 0 : idx === 0 ? ramp(s, b.landA + 0.1, b.landA + 0.4) * (1 - ramp(s, b.spinB, b.spinB + 0.2)) : idx === 4 ? ramp(s, b.landB + 0.1, b.landB + 0.4) : 0;
      let pose: Pose = {mood: 'smile', blink: Math.floor(s * 3 + idx) % 7 === 0, look: 0.15 * Math.sin(s * 1.3 + idx)};
      if (idx === 0 && out > 0) pose = {mood: 'smile', lean: 0.05, handL: V(-0.2, 1.0, 0.3), handR: V(0.27, 0.95, 0.22)};
      if (idx === 4 && out > 0) pose = {mood: 'smug', handL: V(-0.24, 1.0, 0.25), handR: V(0.28, 1.1, 0.3)};
      if (early && idx === 3 && s > b.crawl && s < b.landB) pose = {mood: 'grin', armsUp: 0.3};
      if (early && idx === 3 && s >= b.landB) pose = {mood: 'shock'};
      const hp = V(x, 0, -0.08 + 0.4 * out);
      lockers.push(
        <group key={'lk' + k}>
          <mesh geometry={m.box} material={m.lockerSteel} position={[x, 1.2, -0.5]} scale={[1.06, 2.4, 0.06]} receiveShadow />
          {[-1, 1].map((sd) => <mesh key={sd} geometry={m.box} material={m.lockerEdge} position={[x + sd * 0.55, 1.2, -0.08]} scale={[0.07, 2.4, 0.9]} castShadow />)}
          <mesh geometry={m.box} material={m.lockerEdge} position={[x, 2.42, -0.08]} scale={[1.17, 0.07, 0.9]} />
          <mesh geometry={m.box} material={m.lockerEdge} position={[x, 0.03, -0.08]} scale={[1.17, 0.06, 0.9]} receiveShadow />
          <mesh geometry={m.box} material={landed ? m.lockerLit : m.lockerLight} position={[x, 2.35, 0.3]} scale={[0.9, 0.04, 0.05]} />
          <mesh geometry={m.plane} material={landed ? m.platesLit[idx] : m.plates[idx]} position={[x, 2.68, 0.36]} scale={[1.08, 0.27, 1]} />
          {kit ? <Hero at={hp} rotY={0} pose={pose} kit={kit} /> : (
            <>
              <mesh geometry={m.plane} material={m.sign} position={[x, 1.45 + 0.03 * Math.sin(s * 3), -0.1]} rotation={[0, 0, 0.06 * Math.sin(s * 2.2)]} scale={[0.62, 0.31, 1]} />
              <mesh geometry={m.box} material={m.lockerEdge} position={[x, 0.9, -0.3]} scale={[0.95, 0.03, 0.35]} />
              <mesh geometry={m.cyl} material={m.mug} position={[x + 0.2, 0.98, -0.3]} scale={[0.1, 0.12, 0.1]} />
            </>
          )}
          {idx === 0 && out > 0 ? <Wrench grip={handW(hp, 0, V(0.27, 0.95, 0.22))} dir={V(0.3, 1, 0.25)} m={m} /> : null}
          {idx === 4 && out > 0 ? <WheelGun grip={handW(hp, 0, V(0.28, 1.1, 0.3))} aim={V(0.2, 0.6, 1)} m={m} /> : null}
        </group>,
      );
    }
  }

  const vsIn = (t0: number) => easeOut((s - t0) / 0.3);
  const mVs = V(lerp(-3.6, -0.5, vsIn(b.vs + 0.1)), 0, 0.2), fVs = V(lerp(3.6, 0.5, vsIn(b.vs + 0.35)), 0, 0.2);
  const figure = (gg: {p: THREE.Vector3; rot: number; spin: number; back: number; pose: Pose}, kit: ReturnType<typeof useHeroKit>, key: string) => (
    <group key={key} position={gg.p.clone().add(V(0, 0.8 + 0.05 * gg.back, 0))} rotation={[0, 0, gg.spin]}>
      <group position={[0, -0.8, 0]} rotation={[gg.back * 1.45, 0, 0]}>
        <Hero at={V(0, 0, 0)} rotY={lerp(gg.rot, Math.PI, gg.back)} pose={gg.pose} kit={kit} />
      </group>
    </group>
  );
  const fightZone = z === 'garage' || z === 'street' || z === 'kicker';
  const garageSet = z === 'garage' || z === 'kicker';
  const anyLit = lit.some((x) => x > 0);
  const sideDoor = z === 'garage' && s > b.fly + 0.12 ? 1 : 0;

  return (
    <>
      <color attach="background" args={[z === 'vs' ? '#0d0a16' : '#05070f']} />
      <fog attach="fog" args={['#0a0f1f', 16, 60]} />
      {z === 'street' ? <Sky pal={NIGHT} /> : null}
      <hemisphereLight args={['#9fb4e0', '#2a2228', garageSet ? 0.65 : z === 'street' ? 0.5 : 0.35]} />
      <directionalLight position={garageSet ? [2, 7, 6] : z === 'street' ? [-4, 10, 6] : [1.5, 6, 7]} color={z === 'street' ? '#a8c0ff' : '#fff4ea'}
        intensity={garageSet ? 1.5 : z === 'street' ? 0.9 : 1.3} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-near={1} shadow-camera-far={40} shadow-bias={-0.0005} />
      {z === 'lockers' ? <pointLight position={[0, 2.2, 1.6]} color={s > b.landB || (s > b.landA && s < b.spinB) ? '#ffb02a' : '#e6f1ff'} intensity={8 + 10 * (kick(s, b.landA, 3) + kick(s, b.landB, 3))} distance={7} decay={1.5} /> : null}
      {z === 'outro' ? <pointLight position={[0, 2.2, 1.6]} color="#e6f1ff" intensity={8} distance={7} decay={1.5} /> : null}
      {z === 'vs' ? <>
        <pointLight position={[-2.2, 1.8, 1.6]} color="#3a7aff" intensity={16} distance={8} decay={1.5} />
        <pointLight position={[2.2, 1.8, 1.6]} color="#b04aff" intensity={16} distance={8} decay={1.5} />
      </> : null}
      {garageSet ? [-1.6, 1.6].map((x, n) => <pointLight key={n} position={[x, 2.9, 0.4]} color="#eef6ff" intensity={10} distance={9} decay={1.5} />) : null}
      {z === 'street' ? <>
        <pointLight position={[-3.6, 3.6, -1.6]} color="#ffcf8a" intensity={14} distance={10} decay={1.5} />
        <pointLight position={[4.8, 3.6, -1.6]} color="#ffcf8a" intensity={14} distance={10} decay={1.5} />
        <pointLight position={[GDOOR.x, 2.8, -1.2]} color="#ffe2a8" intensity={10} distance={6} decay={1.6} />
        {anyLit ? <pointLight position={[-1.6, 0.8, -1.2]} color="#fff3d6" intensity={4 + 10 * Math.max(...lit)} distance={9} decay={1.4} /> : null}
        {s > b.aura && s < b.win + 2 ? <pointLight position={me.p.clone().add(V(0, 0.25, 0.4))} color="#58b4ff" intensity={7 * ramp(s, b.aura, b.cutJ) * (0.85 + 0.15 * Math.sin(s * 37))} distance={6} decay={1.6} /> : null}
        {s > b.fire && s < b.win + 0.4 ? <pointLight position={meet.clone().add(V(0, 0, 0.6))} color="#cfe8ff" intensity={16 + 22 * ramp(s, b.oneT, b.win)} distance={10} decay={1.5} /> : null}
      </> : null}
      {z === 'garage' && s > b.clash && s < b.fly + 0.3 ? <pointLight position={[0, 1.4, 0.8]} color="#fff3dc" intensity={20 * (0.6 + kick(s, b.clash, 5) + kick(s, b.cross, 5))} distance={6} decay={1.5} /> : null}
      {z === 'kicker' && rev ? <pointLight position={f1car.clone().add(V(1.8, 0.5, 0.4))} color="#ff8a3a" intensity={10 * (0.8 + 0.2 * Math.sin(s * 40))} distance={5} decay={1.6} /> : null}

      {z === 'lockers' || z === 'outro' ? <>
        <mesh material={m.floorTile} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]} receiveShadow><planeGeometry args={[14, 6]} /></mesh>
        <mesh material={m.roomWall} position={[0, 2.5, -0.56]}><planeGeometry args={[14, 6]} /></mesh>
        {lockers}
      </> : null}

      {z === 'vs' ? <>
        <mesh material={m.vsBg} position={[0, 1.2, -2.6]} scale={[7.5, 7.5, 1]}><planeGeometry args={[1, 1]} /></mesh>
        <mesh material={m.vsFloor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[10, 6]} /></mesh>
        <Hero at={mVs} rotY={0.28} pose={{mood: 'angry', lean: 0.08, handL: V(-0.2, 1.05, 0.3), handR: V(0.27, 0.95, 0.22)}} kit={mk} />
        <Wrench grip={handW(mVs, 0.28, V(0.27, 0.95, 0.22))} dir={yaw(V(0.35, 1, 0.3), 0.28)} m={m} />
        <Hero at={fVs} rotY={-0.28} pose={{mood: 'smug', handL: V(-0.3, 0.95, 0.25), handR: V(0.28, 1.1, 0.3)}} kit={fk} />
        <WheelGun grip={handW(fVs, -0.28, V(0.28, 1.1, 0.3))} aim={yaw(V(0.15, 0.7, 1), -0.28)} m={m} />
      </> : null}

      {/* ── garage: his shop; the customer's old pickup at the back ── */}
      {garageSet ? <>
        <mesh material={m.concrete} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 2]} receiveShadow><planeGeometry args={[16, 14]} /></mesh>
        <mesh material={m.gWall} position={[0, 1.7, -3.5]}><planeGeometry args={[14, 3.4]} /></mesh>
        <mesh material={m.peg} position={[-1.2, 1.85, -3.48]}><planeGeometry args={[3.6, 1.8]} /></mesh>
        <mesh material={m.dark} rotation={[Math.PI / 2, 0, 0]} position={[0, 3.3, 2]}><planeGeometry args={[16, 14]} /></mesh>
        {[-2.0, 0.2, 2.4].map((x, n) => <mesh key={n} geometry={m.box} material={m.panel} position={[x, 3.28, -0.6]} scale={[1.3, 0.03, 0.4]} />)}
        <mesh geometry={m.box} material={m.redCab} position={[-2.7, 0.55, -3.1]} scale={[1.1, 1.1, 0.6]} castShadow receiveShadow />
        {[0.25, 0.5, 0.75, 0.95].map((y) => <mesh key={y} geometry={m.box} material={m.chrome} position={[-2.7, y, -2.79]} scale={[0.9, 0.025, 0.02]} />)}
        {[0, 1, 2].map((n) => <mesh key={n} geometry={m.tire} material={m.rubber} position={[3.6, 0.12 + n * 0.2, -2.4]} rotation={[Math.PI / 2, 0, 0]} />)}
        {/* left wall with the side door he gets knocked through */}
        <mesh material={m.gWall} position={[-3.3, 1.7, -2.25]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[2.5, 3.4]} /></mesh>
        <mesh material={m.gWall} position={[-3.3, 1.7, 2.2]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[3.0, 3.4]} /></mesh>
        <mesh material={m.gWall} position={[-3.3, 2.85, 0.0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[1.4, 1.1]} /></mesh>
        <group position={[-3.3, 1.15, -0.7]} rotation={[0, -1.4 * sideDoor * Math.exp(-(s - b.fly - 0.12) * 1.2) - (z === 'kicker' ? 0 : 0), 0]}><mesh geometry={m.box} material={m.shutter} position={[0, 0, 0.7]} scale={[0.05, 2.3, 1.4]} /></group>
        {/* the pickup */}
        <group position={PICKUP.clone().add(V(0, -truckDrop, 0))}>
          <mesh geometry={m.box} material={m.truck} position={[0, 0.78, 0]} scale={[3.0, 0.5, 1.5]} castShadow receiveShadow />
          <mesh geometry={m.box} material={m.truck} position={[-0.35, 1.32, 0]} scale={[1.05, 0.62, 1.42]} castShadow />
          <mesh geometry={m.box} material={m.glass} position={[-0.35, 1.36, 0]} scale={[0.95, 0.44, 1.44]} />
          <mesh geometry={m.box} material={m.rust} position={[1.05, 0.62, 0.76]} scale={[0.5, 0.18, 0.02]} />
          <mesh geometry={m.box} material={m.chrome} position={[-1.52, 0.6, 0]} scale={[0.06, 0.16, 1.5]} />
          {[-0.5, 0.5].map((zz) => <mesh key={zz} geometry={m.cyl} material={m.headOff} position={[-1.52, 0.86, zz]} rotation={[0, 0, Math.PI / 2]} scale={[0.17, 0.04, 0.17]} />)}
          {z === 'garage' && s > b.fly + 0.32 ? <mesh geometry={m.box} material={m.rust} position={[0.6, 0.85, 0.76]} rotation={[0, 0, 0.3]} scale={[0.6, 0.4, 0.04]} /> : null}
        </group>
        {tires.map((t, n) => <Tire key={'t' + n} p={t.p.clone().add(V(0, z === 'garage' && s < b.zip0 + n * 0.17 + 0.06 ? -truckDrop : 0, 0))} axis={t.axis} spin={t.spin} m={m} />)}
        {z === 'kicker' ? ( // his F1 car, which needs a jump
          <group position={f1car.clone().add(V(0.03 * Math.sin(s * 60) * rev, 0.02 * Math.sin(s * 47) * rev, 0))}>
            <mesh geometry={m.box} material={m.f1Body} position={[0.2, 0.32, 0]} scale={[2.6, 0.3, 0.75]} castShadow />
            <mesh geometry={m.box} material={m.f1Body} position={[-1.3, 0.24, 0]} scale={[1.2, 0.14, 0.32]} castShadow />
            <mesh geometry={m.box} material={m.carbon} position={[-1.95, 0.09, 0]} scale={[0.35, 0.04, 1.6]} />
            <mesh geometry={m.box} material={m.neon} position={[-1.95, 0.13, 0]} scale={[0.36, 0.02, 1.62]} />
            <mesh geometry={m.box} material={m.carbon} position={[0.35, 0.55, 0]} scale={[0.7, 0.2, 0.42]} />
            <mesh geometry={m.box} material={m.carbon} position={[1.55, 0.95, 0]} scale={[0.3, 0.06, 1.3]} castShadow />
            <mesh geometry={m.box} material={m.neon} position={[1.55, 1.0, 0]} scale={[0.31, 0.02, 1.32]} />
            {[-0.45, 0.45].map((zz) => <mesh key={zz} geometry={m.box} material={m.carbon} position={[1.5, 0.65, zz]} scale={[0.08, 0.6, 0.04]} />)}
            {[[-1.0, 0.72], [-1.0, -0.72], [1.15, 0.72], [1.15, -0.72]].map(([x, zz], n) => <mesh key={n} geometry={m.tire} material={m.rubber} position={[x, 0.3, zz]} scale={[1.25, 1.25, 1.8]} castShadow />)}
          </group>
        ) : null}
      </> : null}

      {/* ── the street at night: his garage, parked cars, lamps ── */}
      {z === 'street' ? <>
        <mesh material={m.asphalt} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[40, 30]} /></mesh>
        <mesh geometry={m.box} material={m.sidewalk} position={[0, 0.06, -3.55]} scale={[40, 0.12, 1.6]} receiveShadow />
        <mesh geometry={m.box} material={m.sidewalk} position={[0, 0.06, 9.4]} scale={[40, 0.12, 1.6]} receiveShadow />
        {SKYLINE.map((bd, n) => <mesh key={'f' + n} material={bd.m ? m.far1 : m.far2} position={[bd.x, bd.h / 2, -4.35 - bd.w / 2]}><boxGeometry args={[bd.w * 0.98, bd.h, bd.w]} /></mesh>)}
        {SKYLINE.map((bd, n) => <mesh key={'g' + n} material={bd.m ? m.far2 : m.far1} position={[bd.x + 1.3, bd.h / 2, 10.2 + bd.w / 2]}><boxGeometry args={[bd.w * 0.98, bd.h, bd.w]} /></mesh>)}
        {/* the AUTO REPAIR front with its open roll-up door */}
        <mesh geometry={m.box} material={m.gWall} position={[GDOOR.x, 2.0, -4.3]} scale={[3.6, 4.0, 1.4]} />
        <mesh geometry={m.box} material={m.doorDark} position={[GDOOR.x, 1.15, -3.58]} scale={[2.2, 2.3, 0.05]} />
        <mesh geometry={m.box} material={m.shutter} position={[GDOOR.x, 2.5, -3.56]} scale={[2.3, 0.4, 0.08]} />
        <mesh geometry={m.plane} material={m.shopSign} position={[GDOOR.x, 3.35, -3.55]} scale={[3.2, 0.8, 1]} />
        {[-3.6, 4.8].map((x) => <group key={x}><mesh geometry={m.cyl} material={m.pole} position={[x, 1.8, -3.1]} scale={[0.1, 3.6, 0.1]} /><mesh geometry={m.box} material={m.lamp} position={[x, 3.6, -2.75]} scale={[0.5, 0.08, 0.3]} /></group>)}
        {CARS.map((cc, k) => <Sedan key={k} p={cc.p} col={m.carCols[k]} lit={lit[k]} m={m} hood={k === 0 ? g.cables : 0} />)}
        {/* the jumper cables: from the first car's battery to his wrench */}
        {g.cables > 0 && me.armed ? [0, 1].map((n) => { const pts = sag(battery.clone().add(V(0, 0, n * 0.08)), wrTip.clone().lerp(battery, 1 - g.cables).add(V(0, -0.05 * n, 0)), 0.45); return pts.slice(1).map((p, i) => <Seg key={'cb' + n + i} a={pts[i]} b={p} r={0.022} m={n ? m.cableK : m.cableR} ink={0.006} />); }) : null}
        {s > b.wake && s < b.clampT ? [0, 1].map((n) => <mesh key={'coil' + n} geometry={m.tire} material={n ? m.cableK : m.cableR} position={[M_ST.x + 0.55 + n * 0.12, 0.04, 0.3]} rotation={[Math.PI / 2, 0, 0]} scale={[0.9, 0.9, 0.2]} />) : null}
        {crew.map((cc, i) => (cc.vis ? figure(cc, ck, 'cr' + i) : null))}
        {crew.map((cc, i) => (cc.vis && cc.armed && cc.back < 0.3 ? <WheelGun key={'cg' + i} grip={handW(cc.p, cc.rot, cc.pose.handR ?? V(0.24, 1.05, 0.3))} aim={s > b.fire - 0.2 ? meet.clone().sub(handW(cc.p, cc.rot, V(0.05, 1.25, 0.5))) : yaw(V(0, -0.3, 1), cc.rot)} m={m} /> : null))}
      </> : null}

      {fightZone ? <>
        {figure(me, mk, 'm')}
        {figure(fo, fk, 'f')}
        {me.armed && me.back < 0.3 ? <Wrench grip={mGrip} dir={wrDir} m={m} glow={z === 'street' && s > b.aura ? 1 : 0} /> : null}
        {fo.armed && fo.back < 0.3 && z !== 'kicker' ? <WheelGun grip={fGrip} aim={fAim} m={m} /> : null}
        {z === 'kicker' && g.cables > 0 ? [0, 1].map((n) => { const pts = sag(handW(me.p, me.rot, V(0.1, 0.7, 0.5)).add(V(0, 0, n * 0.06)), f1car.clone().add(V(-0.25, 0.5, 0.42 - n * 0.1)), 0.15, 6); return pts.slice(1).map((p, i) => <Seg key={'kc' + n + i} a={pts[i]} b={p} r={0.02} m={n ? m.cableK : m.cableR} ink={0.006} />); }) : null}
      </> : null}

      {/* ── effects ── */}
      {nuts.map((p, n) => <mesh key={'n' + n} geometry={m.hex} material={m.nut} position={p} rotation={[s * 20 + n, n, 0]} scale={1.3} />)}
      {bolts.map((bb, n) => <Bolt key={'b' + n} a={bb.a} b={bb.b} seed={bb.seed} jag={bb.jag} core={m.blueCore} glow={m.blueGlow} w={bb.w} />)}
      {sparks.map((sp, n) => <mesh key={'s' + n} geometry={m.sparkGeo} material={sp.blue ? m.sparkB : m.spark} position={sp.p} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), sp.d.clone().normalize())} />)}
      {glows.map((gl, n) => (gl.s > 0.01 ? <mesh key={'gl' + n} geometry={m.plane} material={gl.mat} position={gl.p} scale={gl.s} onUpdate={look} renderOrder={6} /> : null))}
      {rings.map((r, n) => (r.o > 0.01 ? <mesh key={'r' + n} geometry={m.ringGeo} material={m.ring} position={r.p} scale={r.r} onUpdate={look} renderOrder={7} /> : null))}
      {puffs.map((pf, n) => { const mat = m.smokeW[n % m.smokeW.length]; mat.opacity = Math.min(1, pf.o); return <mesh key={'p' + n} geometry={m.plane} material={mat} position={pf.p} scale={pf.s} onUpdate={look} renderOrder={4} />; })}
    </>
  );
};

// ───────────────────────── 2D layer ─────────────────────────
export const stroke = (px: number) => ({WebkitTextStroke: `${px}px #0b0b10`, paintOrder: 'stroke fill' as const});
const BAND = 404;
export const Slam: React.FC<{s: number; at: number; dur?: number; text: string; sub?: string; col?: string; y?: number; size?: number; rot?: number}> = ({s, at, dur = 0.6, text, sub, col = '#fff', y = BAND, size = 120, rot = -5}) => {
  if (s < at || s > at + dur) return null;
  const k = s - at;
  const sc = k < 0.08 ? 1.7 - 0.7 * (k / 0.08) : 1 + 0.04 * Math.exp(-(k - 0.08) * 10);
  return (
    <div style={{position: 'absolute', left: 0, width: W, top: y, textAlign: 'center', fontFamily: heavy, fontWeight: 900, lineHeight: 1, letterSpacing: -2, transform: `scale(${sc}) rotate(${rot}deg)`, opacity: k > dur - 0.12 ? (dur - k) / 0.12 : 1}}>
      <div style={{fontSize: size, color: col, ...stroke(Math.round(size * 0.1)), textShadow: '0 10px 0 rgba(0,0,0,.45)'}}>{text}</div>
      {sub ? <div style={{fontSize: size * 0.42, color: '#fff', marginTop: 8, ...stroke(Math.round(size * 0.05))}}>{sub}</div> : null}
    </div>
  );
};
export const CutIn: React.FC<{s: number; at: number; top: string; big: string; col: string}> = ({s, at, top, big, col}) => (
  <>
    <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 600, background: `linear-gradient(#000 70%, ${col})`}} />
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 560, background: `linear-gradient(${col}, #000 30%)`}} />
    <div style={{position: 'absolute', left: 0, width: W, top: 300, textAlign: 'center', fontFamily: heavy, fontWeight: 900, lineHeight: 0.95, transform: `translateX(${(1 - easeOut((s - at) / 0.18)) * 600}px) rotate(-4deg)`}}>
      <div style={{fontSize: 70, color: '#fff', ...stroke(8)}}>{top}</div>
      <div style={{fontSize: 150, color: '#ffe04a', ...stroke(13)}}>{big}</div>
    </div>
  </>
);

export const JobFight3: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const f = useCurrentFrame();
  const real = f / FPS;
  const b = useMemo(() => beats(ep, timing), [ep, timing]);
  const loop = real >= b.loopAt;
  const s = loop ? real - b.loopAt : real;
  const c = shot(b, s);
  const z = zone(b, s);
  const pop = (t: number) => (real < t ? 0 : spring({frame: f - Math.round(t * FPS), fps: FPS, config: {damping: 10, stiffness: 240}}));
  const speed = z === 'lockers' || z === 'outro' ? Math.abs(reel(b, s + 1 / 60) - reel(b, s - 1 / 60)) * 30 : 0;
  const blurPx = Math.min(9, Math.max(0, speed - 2) * 0.7);
  const at = (t: number, n = 2) => s >= t && s < t + n / FPS;
  const impact = at(b.clash) || at(b.cross, 3) || at(b.pile) || at(b.win, 3) || at(b.landA, 1) || at(b.landB, 1) || at(b.vsSlam, 1) || b.g.some((t) => at(t, 1));
  const flash = Math.max(s > b.win ? kick(s, b.win + 3 / FPS, 3.5) : 0, s > b.fight && z !== 'lockers' ? kick(s, b.fight, 10) * 0.7 : 0, s > b.clash ? kick(s, b.clash, 10) * 0.6 : 0, s > b.cross ? kick(s, b.cross, 9) * 0.7 : 0,
    s > b.landA && s < b.vs ? kick(s, b.landA, 12) * 0.35 : 0, s > b.landB && s < b.vs ? kick(s, b.landB, 12) * 0.35 : 0, s > b.cutJ && z === 'street' ? kick(s, b.cutJ, 8) * 0.5 : 0);
  const cutF = !loop && real >= b.whistle - 0.1 && real < b.whistle + 0.75;
  const cutM = !loop && real >= b.cutJ && real < b.cutJEnd;
  // the low point: colour drains out, then floods back as the street lights up
  const sat = z === 'street' ? lerp(1.2, 0.45, ramp(s, b.down - 0.2, b.down + 0.6)) + (1.3 - 0.45) * ramp(s, b.lights[1], b.cutJ) * (s > b.down ? 1 : 0) : 1.2;

  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: b.L, lineEnds: b.E, events: [], hits: [], end: b.end});
  const cardOn = (real >= b.landA + 0.05 && real < b.landA + 0.67) || (real >= b.landB + 0.05 && real < b.landB + 0.67);
  const slams: [number, number][] = [[b.rec, 1.4], [b.man, 0.9], [b.fight, 0.6]];
  const slamOn = slams.some(([t, d]) => real >= t && real < t + d);
  const cap = loop || cardOn || slamOn || cutF || cutM || z === 'vs' || z === 'outro' ? null : caps.find((x) => real >= x.start && real < x.end) ?? null;
  const capTop = real >= b.fight ? BAND + 6 : 1020;
  const capSize = cap ? Math.min(cap.hot ? 120 : 112, 860 / (Math.max(...cap.text.split(' ').map((x) => x.length)) * 0.68)) : 0;

  const ticks: number[] = [];
  for (const [a0, a1] of [[0, b.vs], [b.outro, b.loopAt]] as [number, number][]) {
    for (let fr = Math.ceil(a0 * FPS) + 1; fr < Math.ceil(a1 * FPS); fr++) {
      const t0 = (fr - 1) / FPS, t1 = fr / FPS;
      if (Math.floor(reel(b, t0) + 0.5) !== Math.floor(reel(b, t1) + 0.5) && Math.abs(reel(b, t1) - reel(b, t0)) * FPS < 9) ticks.push(t1);
    }
  }
  const sfx: [string, number, number][] = [
    ['whoosh', 0, 0.8], ['whoosh', b.spinB, 0.8],
    ...ticks.map((t): [string, number, number] => ['crime-tick', t, 0.45]),
    ['slam', b.landA, 0.9], ['bt-shing', b.landA + 0.02, 0.6], ['clank', b.landA, 0.7],
    ['crime-heart', b.crawl, 0.5], ['slam', b.landB, 0.9], ['bt-shing', b.landB + 0.02, 0.6], ['clank', b.landB, 0.7],
    ['bt-swoosh', b.vs + 0.1, 0.8], ['bt-swoosh', b.vs + 0.35, 0.8], ['bt-boom', b.vsSlam, 0.8], ['slam', b.vsSlam, 0.9],
    ['bell', b.fight, 0.9], ['bt-hit', b.fight, 0.6],
    // the two-second tire change
    ['whoosh', b.zip0 - 0.05, 0.9], ...[0, 1, 2, 3].flatMap((k): [string, number, number][] => [['bt-wheelgun', b.zip0 + k * 0.17 - 0.02, 0.75], ['pop', b.zip0 + k * 0.17 + 0.06, 0.6]]),
    ['bt-thud', b.zip0 + 0.7, 0.9], ['clank', b.zip0 + 0.72, 0.7], ['scratch', b.zip0 + 0.9, 0.4], ['ding', b.rec, 0.7], ['slam', b.rec, 0.7],
    // wheel gun x3
    ...b.g.flatMap((t): [string, number, number][] => [['bt-wheelgun', t - 0.22, 0.9], ['bt-hit', t, 0.9], ['clank', t + 0.02, 0.5]]),
    // the trade
    ['bt-swoosh', b.swing - 0.25, 0.9], ['bt-clash', b.clash, 1.0], ['bt-boom', b.clash + 0.01, 0.7], ['bt-shing', b.clash + 0.02, 0.6], ['bt-buzz', b.clash + 0.1, 0.4],
    ['bt-swoosh', b.cross - 0.2, 0.9], ['bt-hit', b.cross, 1.0], ['punch', b.cross + 0.01, 1.0], ['bt-boom', b.cross + 0.02, 0.8], ['whoosh', b.fly, 0.8], ['clank', b.fly + 0.32, 1.0], ['bt-crumble', b.fly + 0.33, 0.6], ['knock', b.fly + 0.15, 0.8],
    // the street
    ['bt-thud', b.mLand, 1.0], ['scratch', b.mLand + 0.05, 0.6], ...[0.6, 1.0, 1.4].map((d): [string, number, number] => ['crime-step', b.street + d, 0.5]),
    ['bt-whistle', b.whistle - 0.05, 0.9], ['bt-charge', b.whistle, 0.5],
    ...Array.from({length: 10}, (_, k): [string, number, number] => ['crime-step', b.crew0 + k * 0.1, 0.45]), ['whoosh', b.crew0, 0.7], ['whoosh', b.crew0 + 0.5, 0.6], ['slam', b.form, 0.6],
    ['whoosh', b.rush, 0.8], ['bt-thud', b.pile, 1.0], ['punch', b.pile + 0.05, 0.9], ['punch', b.pile + 0.18, 0.8], ['bt-crumble', b.pile + 0.1, 0.6],
    ['crime-heart', b.down + 0.1, 0.8], ['crime-heart', b.down + 0.9, 0.7], ['crime-heart', b.wake - 0.6, 0.7], ['drone', b.down, 0.35],
    ['pop', b.cele + 0.1, 0.5], ['pop', b.cele + 0.4, 0.5], ['pop', b.cele + 0.75, 0.5],
    ['crime-click', b.reach, 0.6],
    ...b.lights.map((t, k): [string, number, number] => ['honk', t, k ? 0.5 : 0.65]), ...b.lights.map((t): [string, number, number] => ['zap', t + 0.02, 0.35]),
    ['powerup', b.rise + 0.5, 0.6], ['bt-surge', b.aura, 0.8], ['clank', b.clampT + 0.2, 0.8], ['bt-spark', b.clampT + 0.22, 0.9],
    ['thunder', b.cutJ, 0.9], ['bt-charge', b.cutJ, 0.8], ['bt-shing', b.cutJ + 0.05, 0.6],
    ['bt-wheelgun', b.fire, 0.8], ['bt-wheelgun', b.fire + 0.35, 0.8], ['bt-wheelgun', b.fire + 0.7, 0.8], ['bt-wheelgun', b.fire + 1.05, 0.8], ['bt-buzz', b.fire, 0.7], ['zap', b.fire + 0.1, 0.6], ['overload', b.fire + 0.2, 0.5],
    ['bt-surge', b.oneT - 0.1, 0.9], ['boom', b.win, 1.0], ['thunder', b.win + 0.02, 0.9], ['bt-boom', b.win + 0.03, 0.8], ['bt-crumble', b.win + 0.4, 0.6], ['whoosh', b.win + 0.1, 0.7],
    // kicker
    ['scratch', b.kick2 + 0.2, 0.5], ['crime-step', b.kick2 + 0.5, 0.5], ['crime-step', b.kick2 + 0.95, 0.5], ['clank', b.clampK, 0.7], ['bt-spark', b.clampK + 0.02, 0.8],
    ['bt-rev', b.roar, 1.0], ['honk', b.nodT + 0.3, 0.5],
    ['whoosh', b.outro, 0.8], ['whoosh', b.loopAt, 0.8],
  ];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <div style={{position: 'absolute', inset: 0, filter: impact ? 'grayscale(1) invert(1) contrast(4) brightness(1.15)' : blurPx > 0.5 ? `blur(${blurPx.toFixed(1)}px)` : undefined}}>
        <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
          <Rig c={c} s={s} />
          <Scene b={b} s={s} c={c} />
          <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: 1.3, sat, tint: [1.0, 0.98, 1.03], vig: 0.36, bloom: 0.65, grain: 0.02, ao: 0.6}} />
        </ThreeCanvas>
      </div>
      {speed > 3 ? <SpeedLines o={Math.min(0.8, speed * 0.06)} seed={Math.floor(s * 30)} radial={false} /> : null}
      {impact ? <SpeedLines o={1} seed={3} col="#000" /> : null}
      {(s > b.zip0 && s < b.zipEnd) || (s > b.fly && s < b.street + 0.4) || (s > b.rush && s < b.pile) || (s > b.oneT && s < b.win) || cutF || cutM ? <SpeedLines o={0.65} seed={Math.floor(s * 30) + 5} /> : null}

      {(z === 'lockers' || z === 'outro') && !loop ? (
        <div style={{position: 'absolute', left: 0, width: W, top: 300, textAlign: 'center'}}>
          <div style={{margin: '0 auto', width: 0, height: 0, borderLeft: '46px solid transparent', borderRight: '46px solid transparent', borderTop: `60px solid ${z === 'lockers' && (s > b.landB || (s > b.landA && s < b.spinB)) ? '#ffb02a' : '#ffe04a'}`, filter: 'drop-shadow(0 6px 0 #0b0b10)', transform: `translateY(${8 * Math.sin(s * 8)}px)`}} />
        </div>
      ) : null}
      <NameCard s={s} at={b.landA + 0.05} name="CAR MECHANIC" pay="WRENCH · CABLES · TOOLBOX" col="#2f5f9e" side={-1} />
      <NameCard s={s} at={b.landB + 0.05} name="F1 MECHANIC" pay="WHEEL GUN · PIT CREW" col="#5b2a86" side={1} />

      {z === 'vs' ? (
        <>
          <div style={{position: 'absolute', left: 40, top: 1290, fontFamily: heavy, fontWeight: 900, fontSize: 84, color: '#fff', ...stroke(11), transform: `translateX(${(1 - easeOut((s - b.vs - 0.15) / 0.25)) * -900}px) rotate(-6deg)`}}>CAR MECHANIC</div>
          <div style={{position: 'absolute', right: 60, top: 1420, fontFamily: heavy, fontWeight: 900, fontSize: 96, color: '#d8ff7a', ...stroke(12), transform: `translateX(${(1 - easeOut((s - b.vs - 0.4) / 0.25)) * 900}px) rotate(-6deg)`}}>F1 MECHANIC</div>
          {s > b.vsSlam ? <div style={{position: 'absolute', left: 0, width: W, top: 640, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 300, lineHeight: 1, color: '#ffe04a', fontStyle: 'italic', letterSpacing: -10, ...stroke(22), textShadow: '0 16px 0 rgba(0,0,0,.5)', transform: `scale(${s - b.vsSlam < 0.08 ? 2.4 - 1.4 * ((s - b.vsSlam) / 0.08) : 1 + 0.05 * Math.sin((s - b.vsSlam) * 6)}) rotate(-8deg)`}}>VS</div> : null}
          {s > b.vs ? <div style={{position: 'absolute', left: 0, width: W, top: 260, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 64, color: '#fff', ...stroke(9), transform: `scale(${pop(b.vs)})`}}>WHO EARNS YOUR TRUST?</div> : null}
        </>
      ) : null}
      {s >= b.fight && s < b.fight + 0.6 ? <Slam s={s} at={b.fight} dur={0.6} text="FIGHT" col="#ffe04a" size={180} /> : null}
      {cutF ? <CutIn s={real} at={b.whistle - 0.1} top="PIT CREW" big="CALL IN" col="#3a1458" /> : null}
      {cutM ? <CutIn s={real} at={b.cutJ} top="TWENTY YEARS OF" big="JUMP START" col="#0b3a6a" /> : null}
      {!loop ? <>
        <Slam s={real} at={b.rec} dur={1.4} text="1.80 SEC" sub="FASTEST F1 PIT STOP EVER" col="#d8ff7a" size={140} />
        <Slam s={real} at={b.man} dur={0.9} text="20 VS 1" col="#ff6a5c" size={170} />
      </> : null}

      {z === 'outro' && !loop ? (
        <div style={{position: 'absolute', left: 0, width: W, top: 1000, textAlign: 'center', fontFamily: heavy, fontWeight: 900, lineHeight: 1, transform: `scale(${0.6 + 0.4 * pop(b.outro + 0.05)})`}}>
          <div style={{fontSize: 104, color: '#fff', ...stroke(11)}}>WHO FIGHTS NEXT?</div>
          <div style={{display: 'inline-block', marginTop: 22, background: '#ffe04a', border: '7px solid #0b0b10', borderRadius: 20, padding: '10px 30px', fontSize: 62, color: '#0b0b10', transform: `scale(${pop(b.outro + 0.5)}) rotate(-3deg)`}}>COMMENT A JOB</div>
        </div>
      ) : null}

      {cap ? (
        <div style={{position: 'absolute', top: capTop, left: 140, width: 800, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 0.95, color: cap.hot ? '#ffd23a' : '#fff',
          ...stroke(Math.round(capSize * 0.12)), textShadow: '0 7px 0 rgba(0,0,0,.5)', transform: `scale(${0.6 + 0.4 * spring({frame: f - Math.round(cap.start * FPS) + (cap.start === 0 ? 20 : 0), fps: FPS, config: {damping: 10, stiffness: 260}})})`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {flash > 0.01 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: Math.min(1, flash)}} /> : null}
      {timing.lines.map((ln, k) => <Sequence key={k} from={Math.round(b.L[k] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {sfx.map(([file, t, v], k) => <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={110}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
