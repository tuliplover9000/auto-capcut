// Job Fight #2: Firefighter vs Chef. Sunny 3D, NO music (cut as if there were): impact frames,
// hit-stop, shake and foley carry it. Audio-first: every beat is pinned to a WORD of the narration
// (episodes/job-fight-2.json).
// Structure (user direction 2026-12-17): a staff-locker wheel picks the matchup (whip, "ON BREAK"
// fake-out, spin again, near-miss on the doctor), a fighting-game VS screen, then 3 rounds fought
// with their EQUIPMENT in 3 places (kitchen / alley / roof), momentum swinging both ways, a 5 s
// "who do you trust?" pick, the comeback, and a statement kicker. Last 0.5 s replays frame 0 (loop).
// Every world sits at the origin and only the current one is drawn (hard cuts between them).
// Every motion is a pure function of time (deterministic, no Math.random).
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
const easeIn3 = (u: number) => clamp01(u) ** 3;
const out3 = (u: number) => 1 - (1 - clamp01(u)) ** 3;

// ───────────────────────── cast ─────────────────────────
export const FIRE: Outfit = {coat: '#c9a356', hat: '#3a2f25', trim: '#2b2b2b', boots: '#1a1a1a', skin: '#e8b48e', bare: true, job: 'firefighter'};
export const CHEF: Outfit = {coat: '#fbfaf6', hat: '#8d5a3b', trim: '#d8322a', boots: '#1d1d22', skin: '#8d5a3b', bare: true, job: 'chef'};
const MECH: Outfit = {coat: '#2f5f9e', hat: '#1f2a3a', trim: '#1f3a63', boots: '#2a2a2a', skin: '#d9a77f', bare: true, hair: '#5a3a22'};
const PILOT: Outfit = {coat: '#1c2a4a', hat: '#f2f2ee', trim: '#d9b44a', boots: '#111', skin: '#f1d7bf', bare: true, hair: '#2a2420'};
const BUTLER: Outfit = {coat: '#1d1d24', hat: '#f4efe4', trim: '#f4efe4', boots: '#111', skin: '#e9c7a6', bare: true, hair: '#6d6d70', butler: true};
const GUARD: Outfit = {coat: '#d8322a', hat: '#d8322a', trim: '#ffffff', boots: '#e0b050', skin: '#c98d62', bare: true, hair: '#e0b050'};
// the reel: index -> job (2 = the empty ON BREAK locker)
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
  const landA = w(1, 'break') - 0.05, spinB = w(1, 'Spin'), landB = L[2] - 0.08, spinC = L[3], crawl = w(3, 'rival') + 0.25, landC = w(3, 'chef') - 0.06;
  const vs = landC + 0.8, fight = w(4, 'Fight');
  const knives = w(5, 'Knives');
  const throws = [knives + 0.05, knives + 0.22, knives + 0.39];
  const clang = w(6, 'blocks');
  const smash = E[7] + 0.05;
  const alley = smash + 0.3;
  const ext = w(8, 'Extinguisher');
  const jet = w(9, 'sends'), launch = w(9, 'flying');
  const roof = launch + 0.42;
  const ring = w(10, 'up');
  const askStart = E[11] + 0.1;
  const steam = w(13, 'fire') + 0.12;
  const kick2 = steam + 0.8;
  const loopAt = E[14] + 0.9;
  return {
    p, L, E, w,
    landA, spinB, landB, spinC, crawl, landC, vs, fight,
    vsSlam: w(4, 'versus'), ffName: w(4, 'Firefighter'), chefName: w(4, 'chef'),
    round1: L[5], knives, throws, axe: w(6, 'axe'), leap: w(6, 'down') - 0.22, pan: w(6, 'pan'), clang,
    ignite: w(7, 'sets'), fireOn: w(7, 'fire'), smash, alley,
    ffLand: alley + 0.5, round2: L[8], chefDoor: L[8] + 0.55, ffUp: w(8, 'alley'), ext,
    hose: w(9, 'hose'), jet, launch, roof,
    chefLand: roof + 0.5, round3: L[10], climb: L[10] + 0.05, torch: w(10, 'lights'), ring,
    askStart, askEnd: askStart + 5,
    standUp: w(12, 'coat'), walkOut: w(12, 'tested'), outT: w(12, 'oven'),
    water: L[13], push: w(13, 'beats'), steam, kick2,
    dumpLand: kick2 + 0.3, peek: L[14] + 0.45, ffDrop: w(14, 'fires') - 0.55, spritz: w(14, 'put'),
    loopAt, end: loopAt + 0.5,
  };
};
type B = ReturnType<typeof beats>;
export const jobFight2Frames = (ep: StoryEpisode, t: Timing) => Math.ceil(beats(ep, t).end * FPS);

const FLARES = (b: B) => [b.askStart + 0.5, b.askStart + 1.6, b.askStart + 2.7, b.askStart + 3.8];
const LAUGHS = (b: B) => [b.askStart + 1.1, b.askStart + 3.2];
/** hit-stop: action freezes for d seconds at t, then catches up over 0.6 s */
const stops = (b: B): [number, number][] => [[b.clang, 0.18], [b.smash, 0.16], [b.jet + 0.06, 0.1], [b.steam, 0.14]];
const hs = (b: B, s: number) => {
  let x = s;
  for (const [t, d] of stops(b)) {
    if (s < t) continue;
    if (s < t + d) x -= s - t;
    else x -= d * Math.max(0, 1 - (s - t - d) / 0.6);
  }
  return x;
};
type Zone = 'lockers' | 'vs' | 'kitchen' | 'alley' | 'roof' | 'kicker';
const zone = (b: B, s: number): Zone => (s < b.vs ? 'lockers' : s < b.fight ? 'vs' : s < b.alley ? 'kitchen' : s < b.roof ? 'alley' : s < b.kick2 ? 'roof' : 'kicker');

/** the reel: which locker index sits under the marker at time s (float) */
const reel = (b: B, s: number) => {
  if (s < b.landA) return 2 - 16 * (1 - out3(s / b.landA));
  if (s < b.spinB) return 2 + 0.05 * Math.sin((s - b.landA) * 40) * kick(s, b.landA, 9);
  if (s < b.landB) return 2 + 8 * out3((s - b.spinB) / (b.landB - b.spinB));
  if (s < b.spinC) return 10 + 0.05 * Math.sin((s - b.landB) * 40) * kick(s, b.landB, 9);
  if (s < b.crawl) return 10 + 14 * out3((s - b.spinC) / (b.crawl - b.spinC));
  if (s < b.landC - 0.13) return 24 + 0.03 * Math.sin((s - b.crawl) * 26); // hovers on the doctor
  return 24 + smoother((s - (b.landC - 0.13)) / 0.13) + 0.05 * Math.sin((s - b.landC) * 40) * kick(s, b.landC, 9);
};

// ───────────────────────── fighters ─────────────────────────
type Fig = {p: THREE.Vector3; rot: number; tumble: number; lie: number; pose: Pose};
type Props = {
  axe: number | null; // axe handle angle in the firefighter's sagittal plane (0 up, PI/2 forward); null = not held
  axeSide: number; // handle tilt out to the side (carry) vs straight (strikes)
  ext: boolean; nozzle: boolean;
  knives: number; // knives fanned in the chef's hand
  pan: {c: THREE.Vector3; n: THREE.Vector3} | null; panFire: number;
  torch: boolean; torchJet: number; // 0..1 flame jet length
};
const K_FF = V(0, 0, 1.8), K_CH = V(0, 0, -1.8); // kitchen marks
const A_FF = V(0, 0, -4.4), A_CH = V(0, 0, -0.5); // alley marks
const R_FF = V(0, 0, 1.6), R_CH = V(0, 0, -1.8); // roof marks
const REEL_A = V(-2.15, 1.1, -3.3); // hose reel on the alley wall
const PIPE_R = V(1.6, 0.5, 4.75); // roof standpipe
const DUMP = V(1.55, 0, -6.2);
const yaw = (v: THREE.Vector3, rot: number) => v.clone().applyAxisAngle(V(0, 1, 0), rot);
const handW = (p: THREE.Vector3, rot: number, h: THREE.Vector3) => p.clone().add(yaw(h, rot));

const cast = (b: B, s0: number): {f: Fig; c: Fig; fp: Props; cp: Props} => {
  const s = hs(b, s0);
  const z = zone(b, s0);
  const f: Fig = {p: K_FF.clone(), rot: Math.PI, tumble: 0, lie: 0, pose: {mood: 'angry'}};
  const c: Fig = {p: K_CH.clone(), rot: 0, tumble: 0, lie: 0, pose: {mood: 'smug'}};
  const fp: Props = {axe: null, axeSide: 0.55, ext: false, nozzle: false, knives: 0, pan: null, panFire: 0, torch: false, torchJet: 0};
  const cp: Props = {...fp};
  const ready: Pose = {mood: 'angry', handL: V(-0.2, 1.05, 0.3), handR: V(0.27, 0.95, 0.22)};
  const chefReady: Pose = {mood: 'smug', handL: V(-0.24, 1.0, 0.25), handR: V(0.26, 1.05, 0.25)};
  const panAt = (fig: Fig, c0: THREE.Vector3, n: THREE.Vector3) => ({c: handW(fig.p, fig.rot, c0), n: yaw(n, fig.rot)});

  if (z === 'lockers' || z === 'vs') return {f, c, fp, cp}; // drawn by the locker / VS sets

  if (z === 'kitchen') {
    f.p = K_FF.clone(); c.p = K_CH.clone();
    f.pose = {...ready}; fp.axe = 0.35;
    c.pose = {...chefReady}; cp.pan = panAt(c, V(0.42, 0.95, 0.2), V(0, 1, 0));
    if (s > b.knives - 0.45 && s < b.throws[2] + 0.5) { // the volley: knives fanned, then flung; the axe head blocks
      cp.knives = s < b.throws[0] ? 3 : s < b.throws[1] ? 2 : s < b.throws[2] ? 1 : 0;
      const th = b.throws.reduce((a, t) => (s > t - 0.08 && s < t + 0.12 ? t : a), -1);
      c.pose = {mood: 'grin', lean: 0.1, handL: V(-0.24, 1.0, 0.25), handR: th > 0 ? V(0.18, 1.3, 0.5) : V(0.32, 1.45, -0.05)};
      cp.pan = panAt(c, V(-0.38, 0.95, 0.2), V(0, 1, 0));
      f.pose = {mood: 'angry', handL: V(-0.05, 0.95, 0.4), handR: V(0.08, 0.85, 0.42), lean: -0.05};
      fp.axe = 0.08; fp.axeSide = 0;
      b.throws.forEach((t) => { f.p.z += 0.06 * kick(s, t + 0.28, 10); });
    }
    if (s > b.axe - 0.1 && s < b.leap) { // wind-up
      const k = ramp(s, b.axe - 0.1, b.axe + 0.3);
      f.pose = {mood: 'angry', lean: -0.1 * k, handL: V(-0.05, 1.2 + 0.4 * k, 0.2 - 0.2 * k), handR: V(0.15, 1.25 + 0.4 * k, 0.25 - 0.3 * k)};
      fp.axe = lerp(0.35, -0.7, k); fp.axeSide = 0.55 * (1 - k);
    }
    if (s >= b.leap && s < b.ignite) { // the jump: up and over, axe comes down onto the raised pan
      const k = clamp01((s - b.leap) / (b.clang - b.leap));
      const back = ramp(s, b.clang, b.clang + 0.45);
      f.p = V(0, 1.1 * Math.sin(Math.PI * k) * (1 - back), lerp(K_FF.z, -0.55, k));
      f.p.z = lerp(f.p.z, 1.0, back);
      f.tumble = -0.25 * Math.sin(Math.PI * k);
      const sw = ramp(s, b.clang - 0.22, b.clang);
      f.pose = {mood: 'angry', lean: 0.25 * sw, handL: V(0.05, lerp(1.6, 1.45, sw), lerp(0.0, 0.42, sw)), handR: V(0.12, lerp(1.65, 1.45, sw), lerp(-0.05, 0.45, sw)), walk: 0};
      fp.axe = lerp(-0.7, 1.05, sw); fp.axeSide = 0;
      if (s > b.clang) { fp.axe = 1.05 - 0.5 * back; f.pose.mood = 'shock'; }
      if (s > b.pan - 0.15) {
        const u = ramp(s, b.pan - 0.15, b.pan + 0.1);
        c.pose = {mood: s > b.clang ? 'shock' : 'angry', handL: V(-0.2, lerp(1.0, 1.5, u), 0.25), handR: V(0.15, lerp(1.05, 1.72, u), lerp(0.25, 0.18, u)), lean: -0.12 * u};
        cp.pan = panAt(c, V(lerp(0.42, 0.02, u), lerp(0.95, 1.9, u), lerp(0.2, 0.18, u)), V(0, lerp(1, 0.75, u), lerp(0, 0.65, u)).normalize());
        c.p.y = -0.06 * kick(s, b.clang, 8);
      }
    }
    if (s >= b.ignite - 0.1) { // flambé: the pan catches, the chef charges and swings it
      f.p = V(0, 0, 1.0); f.pose = {...ready, mood: 'worried'}; fp.axe = 0.3; fp.axeSide = 0.55;
      const lit = ramp(s, b.ignite, b.fireOn);
      cp.panFire = 0.3 * lit + 0.45 * ramp(s, b.fireOn - 0.1, b.fireOn + 0.15);
      const dash = ramp(s, b.fireOn + 0.05, b.smash - 0.05);
      c.p = V(0, 0, lerp(K_CH.z, 0.05, dash));
      const sw = ramp(s, b.smash - 0.2, b.smash);
      c.pose = {mood: 'grin', lean: 0.2 * dash, handL: V(-0.24, 1.05, 0.3), handR: V(lerp(0.5, -0.15, sw), 1.3, lerp(-0.15, 0.6, sw)), walk: dash > 0 && dash < 1 ? s * 14 : 0, walkAmt: dash > 0 && dash < 1 ? 1 : 0};
      const wind = ramp(s, b.fireOn + 0.05, b.smash - 0.25);
      const held = V(lerp(0.3, 0.62, wind), lerp(1.18, 1.32, wind), lerp(0.55, -0.1, wind));
      cp.pan = panAt(c, held.lerp(V(-0.18, 1.32, 0.82), sw), V(lerp(0, 0.4, sw), 1, lerp(0, 0.6, sw)).normalize());
      if (s < b.fireOn + 0.05) c.pose = {mood: 'grin', handL: V(-0.24, 1.05, 0.3), handR: V(0.25, 1.15, 0.4)};
      if (s > b.smash) { // hit: the firefighter is blown back out of the back door
        const k = clamp01((s - b.smash) / 0.32);
        f.p = V(0, 0.9 * Math.sin(Math.PI * k * 0.8), lerp(1.0, 4.6, easeOut(k)));
        f.tumble = -k * 1.6; f.pose = {mood: 'shock', armsUp: 0.8};
        fp.axe = null;
      }
    }
    return {f, c, fp, cp};
  }

  if (z === 'alley') {
    // the firefighter flies out of the kitchen door and skids; the chef walks out after
    const k = clamp01((s - b.alley) / (b.ffLand - b.alley));
    f.rot = 0;
    if (s < b.ffLand) { f.p = V(0, 1.0 * (1 - k) + 0.9 * Math.sin(Math.PI * k), lerp(1.7, A_FF.z, k)); f.tumble = 1.2 + k * 4.5; f.pose = {mood: 'shock', armsUp: 0.8}; }
    else {
      const up = ramp(s, b.ffUp - 0.2, b.ffUp + 0.4);
      f.p = A_FF.clone().add(V(0, 0, -0.4 * easeOut((s - b.ffLand) / 0.5) * (1 - up) - 0.4 * up));
      f.lie = 1 - up; f.pose = up < 0.5 ? {mood: 'worried'} : {...ready};
    }
    c.rot = Math.PI;
    const walk = ramp(s, b.chefDoor, b.chefDoor + 0.9);
    c.p = V(0, 0, lerp(1.7, A_CH.z, walk));
    c.pose = {...chefReady, mood: 'grin', walk: walk > 0 && walk < 1 ? s * 10 : 0, walkAmt: walk > 0 && walk < 1 ? 0.8 : 0};
    cp.pan = panAt(c, V(0.45, 0.95, 0.2), V(0, 1, 0)); cp.panFire = 0.25;
    if (s < b.chefDoor) c.p = V(0, -20, 0);
    if (s > b.ext - 0.5) { // extinguisher off the wall, blast
      fp.ext = true;
      f.pose = {mood: 'angry', lean: 0.1, handL: V(-0.05, 1.15, 0.42), handR: V(0.15, 1.0, 0.3)};
      if (s > b.ext) {
        const cough = s < b.ext + 1.3;
        c.pose = cough ? {mood: 'shock', lean: -0.25, handL: V(-0.1, 1.45, 0.3), handR: V(0.3, 1.2, 0.1), look: 0.3 * Math.sin(s * 12)} : {...chefReady, mood: 'angry'};
        c.p.z += 0.5 * ramp(s, b.ext, b.ext + 0.8);
        cp.panFire = cough ? 0 : 0;
      }
    }
    if (s > b.hose - 0.35) { // the hose
      fp.ext = false; fp.nozzle = true;
      f.pose = {mood: 'angry', lean: 0.18, handL: V(-0.06, 1.12, 0.38), handR: V(0.06, 1.08, 0.26)};
      if (s > b.jet) f.p.z -= 0.12 * Math.min(1, (s - b.jet) * 3); // recoil
      if (s > b.jet + 0.04) { // the chef is pushed back, then launched
        const pk = ramp(s, b.jet + 0.04, b.launch);
        c.p = V(0, 0, A_CH.z + 0.5 + 0.9 * pk);
        c.pose = {mood: 'shock', lean: -0.35, armsUp: 0.6};
        cp.pan = null; cp.panFire = 0;
      }
      if (s > b.launch) {
        const t = s - b.launch;
        c.p = V(0, 14 * t, A_CH.z + 1.4 + 0.4 * t);
        c.tumble = -t * 7; c.pose = {mood: 'shock', armsUp: 1};
      }
    }
    return {f, c, fp, cp};
  }

  if (z === 'roof') {
    // the chef comes up over the front parapet and lands; the firefighter climbs over after
    const t = s - b.roof;
    const land = clamp01((s - b.roof) / (b.chefLand - b.roof));
    c.rot = 0;
    c.p = s < b.chefLand ? V(0, -4 + 5.5 * Math.sin(Math.PI * land * 0.75) + 2.6 * land, lerp(6.2, R_CH.z, land)) : R_CH.clone();
    if (s < b.chefLand) { c.tumble = -2 - t * 6; c.pose = {mood: 'shock', armsUp: 1}; c.rot = Math.PI; }
    else { c.pose = {...chefReady, mood: 'angry', lean: 0.2 * kick(s, b.chefLand, 6)}; c.p.y -= 0.12 * kick(s, b.chefLand, 9); }
    f.rot = Math.PI;
    const cl = ramp(s, b.climb, b.climb + 0.7), walk = ramp(s, b.climb + 0.7, b.torch - 0.2);
    f.p = V(lerp(1.4, 0, walk), lerp(-1.4, 0, cl) + 0.35 * Math.sin(Math.PI * cl), lerp(5.3, R_FF.z, walk) - 0.6 * cl * (1 - walk));
    f.pose = {...ready, walk: walk > 0 && walk < 1 ? s * 10 : 0, walkAmt: walk > 0 && walk < 1 ? 0.8 : 0, handL: cl < 1 ? V(-0.2, 1.6, 0.35) : ready.handL, handR: cl < 1 ? V(0.2, 1.6, 0.35) : ready.handR};
    fp.nozzle = s > b.climb + 0.7;
    if (s > b.torch - 0.35) { // blowtorch on; the ring of fire
      cp.torch = true;
      cp.torchJet = ramp(s, b.torch, b.torch + 0.25) * (1 - ramp(s, b.ring + 0.6, b.ring + 1.0) * 0.75);
      c.pose = {mood: 'grin', lean: 0.12, handL: V(-0.12, 1.25, 0.45), handR: V(0.24, 1.05, 0.25), look: 0.2 * Math.sin((s - b.torch) * 3)};
    }
    if (s > b.ring) { // knocked down inside the flames
      const dn = ramp(s, b.ring + 0.05, b.ring + 0.45);
      f.p = R_FF.clone().add(V(0, 0, 0.3 * dn));
      f.lie = 0.85 * dn; f.tumble = 0;
      f.pose = {mood: 'worried', handL: V(-0.25, 0.9, 0.35), handR: V(0.25, 0.9, 0.35), blink: s > b.askStart && Math.floor(s * 2) % 5 === 0};
      FLARES(b).forEach((fl) => { f.p.y += 0.03 * kick(s, fl, 9); });
      LAUGHS(b).forEach((la) => {
        const k = s - la;
        if (k > 0 && k < 0.6) { c.pose = {mood: 'grin', lean: -0.2, handL: V(-0.12, 1.6, 0.45), handR: V(0.3, 1.4, 0.2), look: 0.2 * Math.sin(k * 30)}; cp.torchJet = 0.7; }
      });
    }
    if (s > b.standUp) { // the comeback: up inside the fire, then walks out of it
      const up = ramp(s, b.standUp, b.standUp + 0.55), wk = ramp(s, b.walkOut, b.outT + 0.1);
      f.p = R_FF.clone().add(V(0, 0, 0.3 * (1 - up) - 1.05 * wk));
      f.lie = 0.85 * (1 - up);
      f.pose = {mood: 'angry', lean: 0.1, handL: V(-0.06, 1.12, 0.38), handR: V(0.06, 1.08, 0.26), walk: wk > 0 && wk < 1 ? s * 7 : 0, walkAmt: wk > 0 && wk < 1 ? 0.6 : 0};
      c.pose = {mood: up > 0.5 ? 'shock' : c.pose.mood, handL: V(-0.12, 1.25, 0.45), handR: V(0.24, 1.05, 0.25)};
      cp.torchJet = 0.15;
    }
    if (s > b.water - 0.1) { // water vs fire
      cp.torchJet = 1;
      c.pose = {mood: s > b.push ? 'shock' : 'angry', lean: 0.2 - 0.4 * ramp(s, b.push, b.steam), handL: V(-0.12, 1.25, 0.45), handR: V(0.24, 1.05, 0.25)};
      c.p.z -= 0.35 * ramp(s, b.push, b.steam);
      f.p.z = R_FF.z - 1.05 + 0.08 * Math.sin(s * 40) * (s < b.steam ? 1 : 0);
    }
    if (s > b.steam) { // steam blast: the chef is blown off the back of the roof
      const k = s - b.steam;
      c.p = V(0, 0.9 * Math.sin(Math.min(k, 0.6) * 2.6) - 6 * Math.max(0, k - 0.6) ** 2, R_CH.z - 0.35 - 6.5 * easeOut(k / 0.7));
      c.tumble = -k * 8; c.pose = {mood: 'shock', armsUp: 1}; cp.torch = k < 0.15; cp.torchJet = 0;
    }
    return {f, c, fp, cp};
  }

  // kicker (alley again): the chef drops into the dumpster; the firefighter slides down and puts out the toque
  c.rot = Math.PI / 2 + 0.6;
  const dropK = clamp01((s - b.kick2) / (b.dumpLand - b.kick2));
  if (s < b.dumpLand) { c.p = DUMP.clone().add(V(0, 9 * (1 - dropK * dropK), 0)); c.tumble = -dropK * 5; c.pose = {mood: 'shock', armsUp: 1}; }
  else {
    const pk = ramp(s, b.peek, b.peek + 0.5);
    c.p = DUMP.clone().add(V(0, -0.95 + 0.85 * pk, 0));
    c.pose = {mood: s > b.spritz + 0.3 ? 'worried' : 'shock', handL: V(-0.3, 1.25, 0.3), handR: V(0.3, 1.25, 0.3)};
  }
  f.rot = Math.PI / 2;
  const fd = clamp01((s - b.ffDrop) / 0.45);
  f.p = s < b.ffDrop ? V(-1.9, 30, -5.4) : V(lerp(-1.9, -0.1, easeOut(fd)), 4.5 * (1 - fd) ** 2, -5.4);
  f.pose = s < b.ffDrop + 0.45 ? {mood: 'angry', armsUp: 0.7} : {mood: 'smug', lean: 0.1, handL: V(-0.06, 1.12, 0.38), handR: V(0.06, 1.08, 0.26), nod: 0.1};
  fp.nozzle = s > b.ffDrop + 0.3;
  if (s > b.ffDrop) f.p.y -= 0.1 * kick(s, b.ffDrop + 0.45, 8);
  return {f, c, fp, cp};
};

// ───────────────────────── cameras ─────────────────────────
const sh = (pos: THREE.Vector3, look: THREE.Vector3, fov: number, focus: number, coc: number, x: Partial<Shot> = {}): Shot =>
  ({pos, look, fov, focus, coc, ...x});

const shot = (b: B, s: number): Shot => {
  const z = zone(b, s);
  const speed = Math.abs(reel(b, s + 1 / 60) - reel(b, s - 1 / 60)) * 30;
  if (z === 'lockers') {
    const hold = (t0: number) => ramp(s, t0, t0 + 0.6);
    const pushB = s > b.landB && s < b.spinC ? hold(b.landB) : 0;
    const pushC = s > b.landC ? hold(b.landC) : 0;
    const p = Math.max(pushB, pushC);
    return sh(V(0, 1.38 - 0.06 * p, 4.9 - 1.35 * p), V(0, 1.22 + 0.08 * p, 0), 50, 4.9 - 1.35 * p, 3, {shake: Math.min(0.5, speed * 0.02) + kick(s, b.landA, 9) * 0.5 + kick(s, b.landB, 9) * 0.9 + kick(s, b.landC, 9) * 0.9, roll: 0.02 * Math.sin(s * 1.3)});
  }
  if (z === 'vs') {
    const k = ramp(s, b.vs, b.fight);
    return sh(V(0, 1.25, 5.2 - 0.5 * k), V(0, 1.1, 0), 40, 4.9, 2, {shake: kick(s, b.vsSlam, 6) * 1.1 + kick(s, b.fight, 8) * 0.8});
  }
  if (z === 'kitchen') {
    if (s < b.round1 + 0.8) { const k = ramp(s, b.fight, b.round1 + 0.8); return sh(V(2.4 - 0.4 * k, 2.6 - 0.4 * k, 4.8), V(0, 1.0, -0.2), 54, 5, 3, {roll: 0.03}); }
    if (s < b.knives - 0.12) return sh(V(0.75, 1.6, 3.25), V(-0.1, 1.25, -1.8), 46, 5.6, 4, {roll: 0.04}); // over the firefighter's shoulder
    if (s < b.knives + 0.78) return sh(V(1.5, 2.6, 3.4), V(0, 1.0, -0.7), 56, 4.0, 3, {roll: -0.04, shake: b.throws.reduce((a, t) => a + kick(s, t + 0.28, 10) * 0.45, 0)}); // over the chef: knives fly away from us
    if (s < b.axe) return sh(V(0.3, 1.5, -0.1), V(0, 1.35, 1.8), 46, 1.9, 7, {roll: 0.05}); // firefighter close
    if (s < b.leap) { const k = ramp(s, b.axe, b.leap); return sh(V(1.6, 0.6, 4.2 - 0.3 * k), V(0, 1.4, 0), 54, 4.2, 3, {roll: 0.08}); }
    if (s < b.pan - 0.1) return sh(V(-1.6, 2.3, -3.7), V(0, 1.6, 0.4), 58, 3.9, 3, {roll: 0.1, shake: 0.12}); // high behind the chef: the leap comes at us
    if (s < b.clang + 0.55) return sh(V(1.5, 0.8, -3.1), V(0, 1.75, -1.3), 46, 2.4, 6, {roll: 0.16, shake: 1.6 * kick(s, b.clang, 5)}); // low behind the chef: CLANG
    if (s < b.ignite) return sh(V(0.9, 1.9, 3.3), V(0, 1.0, -1.2), 50, 4.6, 3, {roll: -0.03});
    if (s < b.fireOn + 0.12) return sh(V(0.5, 1.55, 0.05), V(0.1, 1.25, -1.8), 54, 1.9, 7, {roll: -0.06, shake: kick(s, b.fireOn, 7) * 0.7}); // chef close, pan catches
    if (s < b.smash) { const k = ramp(s, b.fireOn, b.smash); return sh(V(-2.1, 0.7, 3.2 - 0.6 * k), V(0, 1.1, lerp(-1.2, 0.6, k)), 56, 3.4, 3, {roll: -0.1, shake: 0.15}); }
    return sh(V(-1.4, 1.35, -0.4), V(0, 1.2, 1.3), 54, 2.2, 5, {roll: 0.12, shake: 1.5 * kick(s, b.smash, 5)}); // the hit
  }
  if (z === 'alley') {
    if (s < b.ffLand + 0.35) return sh(V(-0.8, 0.5, -7.6), V(0, 1.0, -2.2), 54, 4.0, 4, {roll: 0.06, shake: kick(s, b.ffLand, 6) * 1.2});
    if (s < b.ext - 0.55) { const k = ramp(s, b.ffLand, b.ext - 0.55); return sh(V(-1.5 + 0.3 * k, 2.8 - 0.4 * k, -8.6 + 0.5 * k), V(0, 1.0, -2.2), 50, 7, 3, {roll: 0.03}); }
    if (s < b.ext + 1.15) return sh(V(0.85, 1.6, -6.9), V(-0.05, 1.2, -0.3), 46, 6.2, 4, {roll: 0.05, shake: s > b.ext ? 0.25 : 0}); // over the shoulder: the blast
    if (s < b.jet) return sh(V(-0.55, 1.4, -2.6), V(0, 1.2, -4.5), 46, 1.9, 7, {roll: -0.05}); // grabs the hose
    if (s < b.launch) return sh(V(-1.1, 0.6, 1.3), V(0, 1.2, -4.0), 54, 2.3, 4, {roll: -0.1, shake: 0.35 + kick(s, b.jet, 6) * 0.8}); // the jet at us
    const k = ramp(s, b.launch, b.roof); // tilt up after the chef
    return sh(V(0.9, 1.0, -3.6), V(0, 1.4 + 9 * k, A_CH.z + 1.6), 58, 5, 2, {roll: 0.05, shake: 0.4});
  }
  if (z === 'roof') {
    if (s < b.chefLand + 0.45) return sh(V(1.6, 0.6, -4.3), V(0, 1.6, 2.2), 56, 3.0, 3, {roll: -0.05, shake: kick(s, b.chefLand, 6) * 1.2});
    if (s < b.torch - 0.3) { const k = ramp(s, b.chefLand + 0.45, b.torch - 0.3); return sh(V(-1.0, 2.1, -4.6), V(lerp(1.0, 0.1, k), 1.1, lerp(4.0, 2.0, k)), 46, 6, 3, {roll: 0.04}); } // over the chef: the climb
    if (s < b.ring) return sh(V(-0.95, 1.5, -0.35), V(0, 1.3, -1.5), 52, 1.6, 6, {roll: 0.05}); // chef close: the torch
    if (s < b.L[11]) return sh(V(2.4, 3.1, 5.3), V(0, 0.7, 0.8), 52, 5.4, 3, {roll: -0.04, shake: kick(s, b.ring, 5) * 1.3}); // the ring erupts
    if (s < b.askStart) return sh(V(0.5, 4.3, 4.7), V(0, 0.3, 1.7), 44, 3.9, 5, {roll: 0.06}); // looking down into the fire
    if (s < b.standUp) return sh(V(-1.3 + 0.1 * Math.sin(s * 0.7), 3.7, 6.6), V(0, 0.55, -0.3), 46, 6, 3, {shake: FLARES(b).reduce((a, t) => a + kick(s, t, 8) * 0.25, 0)}); // the pick: locked wide
    if (s < b.walkOut) return sh(V(0.5, 0.95, -1.1), V(0, 1.3, 1.6), 50, 2.7, 5, {roll: 0.06}); // low hero: up inside the fire
    if (s < b.water) { const k = ramp(s, b.walkOut, b.water); return sh(V(2.3, 1.3, 1.9 - k * 1.0), V(0, 1.2, 0.9 - 0.9 * k), 52, 2.6, 4, {roll: -0.04}); }
    if (s < b.push) return sh(V(4.6, 1.5, -0.6), V(0, 1.3, -0.6), 50, 4.6, 3, {shake: 0.3}); // side: water meets fire
    if (s < b.steam) { const k = ramp(s, b.push, b.steam); return sh(V(2.6 - 0.6 * k, 1.4, -0.9), V(0, 1.3, -1.0), 48, 2.6, 4, {shake: 0.45 + 0.4 * k, roll: 0.06 * k}); }
    return sh(V(2.2, 2.0, 2.6), V(0, 1.6, -3.6), 56, 5.6, 3, {shake: kick(s, b.steam, 4) * 1.6});
  }
  // kicker
  if (s < b.peek) return sh(V(-0.8, 1.7, -1.7), V(1.5, 0.9, -6.0), 50, 4.6, 3, {roll: 0.04, shake: kick(s, b.dumpLand, 7) * 1.3});
  if (s < b.ffDrop + 0.4) return sh(V(0.3, 1.75, -3.1), V(1.5, 1.3, -6.1), 44, 3.2, 4, {roll: -0.04});
  const k = ramp(s, b.ffDrop + 0.4, b.loopAt);
  return sh(V(0.6 + 0.2 * k, 1.6 + 0.3 * k, -2.5 + 0.2 * k), V(0.7, 1.1, -5.9), 50, 3.6, 3, {roll: 0.03});
};

const Rig: React.FC<{c: Shot; s: number}> = ({c, s}) => {
  const {camera} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const k = c.shake ?? 0;
  const j = (n: number) => (Math.sin(s * 71 + n * 13) * 0.6 + Math.sin(s * 133 + n * 7) * 0.4) * k;
  cam.position.copy(c.pos).add(V(j(1) * 0.12, j(2) * 0.12, j(3) * 0.06));
  cam.fov = c.fov; cam.near = 0.05; cam.far = 600; cam.aspect = W / H;
  cam.lookAt(c.look.clone().add(V(j(4) * 0.05, j(5) * 0.05, 0)));
  cam.rotateZ((c.roll ?? 0) + j(6) * 0.03);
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
const brickTex = (base: string) => canvasTex(512, 512, (c) => {
  c.fillStyle = '#3a2a24'; c.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 16; j++) for (let i = -1; i < 9; i++) {
    const x = i * 64 + (j % 2 ? 32 : 0), y = j * 32;
    const v = hash(i * 31 + j, 5) * 0.25;
    c.fillStyle = base; c.globalAlpha = 0.75 + v; c.fillRect(x + 3, y + 3, 58, 26);
  }
  c.globalAlpha = 1;
}, [3, 4]);
const steelTex = () => canvasTex(512, 256, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#d9dee3'); g.addColorStop(1, '#8e959d');
  c.fillStyle = g; c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 260; i++) { c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, hash(i, 3) * 256, 512, 1); }
});
const roofTex = () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#4a4d55'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3000; i++) { c.fillStyle = hash(i, 4) < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.12)'; c.fillRect(hash(i, 5) * 512, hash(i, 6) * 512, 3, 3); }
}, [4, 4]);
const flameTex = () => canvasTex(128, 256, (c) => {
  const g = c.createRadialGradient(64, 190, 4, 64, 150, 120);
  g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.25, 'rgba(255,190,60,0.95)'); g.addColorStop(0.55, 'rgba(255,90,20,0.6)'); g.addColorStop(1, 'rgba(160,20,0,0)');
  c.fillStyle = g; c.beginPath(); c.moveTo(64, 6); c.bezierCurveTo(118, 110, 120, 200, 64, 250); c.bezierCurveTo(8, 200, 10, 110, 64, 6); c.fill();
});
const vsTex = () => canvasTex(1024, 1024, (c) => {
  c.fillStyle = '#b81f1a'; c.fillRect(0, 0, 1024, 1024);
  c.fillStyle = '#1d4fb8'; c.beginPath(); c.moveTo(600, 0); c.lineTo(1024, 0); c.lineTo(1024, 1024); c.lineTo(424, 1024); c.closePath(); c.fill();
  for (let i = 0; i < 90; i++) { // streaks
    const y = hash(i, 1) * 1024, l = 120 + hash(i, 2) * 380, x = hash(i, 3) * 1024;
    c.fillStyle = `rgba(255,255,255,${0.04 + hash(i, 4) * 0.08})`; c.fillRect(x, y, l, 3 + hash(i, 5) * 5);
  }
  c.strokeStyle = '#fff6d0'; c.lineWidth = 16; c.beginPath(); c.moveTo(600, 0); c.lineTo(424, 1024); c.stroke();
});

// ───────────────────────── props ─────────────────────────
const quatTo = (d: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
const Stick: React.FC<{a: THREE.Vector3; b: THREE.Vector3; w: number; d?: number; m: THREE.Material; geo: THREE.BufferGeometry}> = ({a, b, w, d, m, geo}) => {
  const dir = b.clone().sub(a);
  return <mesh geometry={geo} material={m} position={a.clone().add(b).multiplyScalar(0.5)} quaternion={quatTo(dir)} scale={[w, dir.length(), d ?? w]} castShadow />;
};
/** a sagging hose line from a to b, drawn as inked segments */
const hoseLine = (a: THREE.Vector3, b: THREE.Vector3, sag: number, n = 9) => Array.from({length: n + 1}, (_, i) => {
  const u = i / n;
  return a.clone().lerp(b, u).add(V(0, -sag * Math.sin(Math.PI * u), 0));
});

const SKYLINE = Array.from({length: 22}, (_, n) => {
  const a = (n / 22) * Math.PI * 2 + hash(n, 1) * 0.2, r = 18 + hash(n, 2) * 30;
  return {x: Math.cos(a) * r, z: Math.sin(a) * r, h: 6 + hash(n, 3) * 22, w: 6 + hash(n, 4) * 7, m: n % 2};
});
const RING = Array.from({length: 30}, (_, n) => ({a: (n / 30) * Math.PI * 2, r: 1.05 + hash(n, 1) * 0.25, h: 0.9 + hash(n, 2) * 0.7, ph: hash(n, 3) * 6.28}));

const Scene: React.FC<{b: B; s: number; c: Shot}> = ({b, s, c}) => {
  useSkyEnv(NIGHT, 0.5);
  const fk = useHeroKit(FIRE), ck = useHeroKit(CHEF);
  const k1 = useHeroKit(MECH), k3 = useHeroKit(ELEC), k4 = useHeroKit(DOC), k6 = useHeroKit(PILOT), k7 = useHeroKit(BUTLER), k8 = useHeroKit(GUARD), k9 = useHeroKit(PIP);
  const kits = [fk, k1, null, k3, k4, ck, k6, k7, k8, k9];
  const m = useMemo(() => {
    const add = (col: string, k: number, o = 1) => new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color(col).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false});
    return {
      box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14), plane: new THREE.PlaneGeometry(1, 1),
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
      // kitchen
      kWall: new THREE.MeshStandardMaterial({map: tileTex(), roughness: 0.3, color: '#dfe8ea'}),
      steel: new THREE.MeshStandardMaterial({map: steelTex(), roughness: 0.28, metalness: 0.8, envMapIntensity: 1.2}),
      dark: std('#26282e', {roughness: 0.5, metalness: 0.5}),
      panel: new THREE.MeshStandardMaterial({color: '#ffffff', emissive: '#f2f7ff', emissiveIntensity: 2.2}),
      door: std('#9aa3ad', {roughness: 0.4, metalness: 0.6}),
      burner: new THREE.MeshBasicMaterial({color: new THREE.Color('#4aa8ff').multiplyScalar(2.5), toneMapped: false}),
      // alley / roof
      brick: new THREE.MeshStandardMaterial({map: brickTex('#9a4a36'), roughness: 0.9}),
      brick2: new THREE.MeshStandardMaterial({map: brickTex('#7d5a48'), roughness: 0.9}),
      asphalt: new THREE.MeshStandardMaterial({map: asphaltTex(), roughness: 0.7, envMapIntensity: 0.7}),
      dumpster: std('#2f6b3a', {roughness: 0.55, metalness: 0.3}),
      lid: std('#24502c', {roughness: 0.5, metalness: 0.3}),
      iron: std('#2a2c31', {roughness: 0.5, metalness: 0.6}),
      lamp: new THREE.MeshStandardMaterial({color: '#fff2d0', emissive: '#ffcf7a', emissiveIntensity: 4}),
      neon: new THREE.MeshStandardMaterial({color: '#ff6a5c', emissive: '#ff3020', emissiveIntensity: 3.5}),
      roof: new THREE.MeshStandardMaterial({map: roofTex(), roughness: 0.85}),
      parapet: std('#6a6d75', {roughness: 0.85}),
      tank: std('#7a5a3a', {roughness: 0.8}),
      far1: new THREE.MeshStandardMaterial({map: facadeTex(0.4, 11), emissiveMap: facadeTex(0.4, 11), emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.85}),
      far2: new THREE.MeshStandardMaterial({map: facadeTex(0.3, 23), emissiveMap: facadeTex(0.3, 23), emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.85}),
      reelRed: std('#c41e22', {roughness: 0.4, metalness: 0.3}),
      // props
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
      blue: add('#5fa8ff', 3),
      orb: add('#fff1e0', 4),
      spark: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd27a').multiplyScalar(5), toneMapped: false}),
      smokeW: Array.from({length: 28}, () => new THREE.MeshBasicMaterial({map: smokeTex(), color: '#f2f4f7', transparent: true, depthWrite: false})),
      smokeD: Array.from({length: 16}, () => new THREE.MeshBasicMaterial({map: smokeTex(), color: '#4a4c52', transparent: true, depthWrite: false})),
      sparkGeo: new THREE.BoxGeometry(0.012, 0.012, 0.16),
    };
  }, []);
  const z = zone(b, s);
  const fr = Math.floor(s * 30);
  const look = (o: THREE.Object3D) => o.lookAt(c.pos);
  const {f, c: ch, fp, cp} = cast(b, s);

  // ── particles ──
  const sparks: {p: THREE.Vector3; d: THREE.Vector3}[] = [];
  const burstAt = (at: THREE.Vector3, t0: number, n0: number, seed: number, spread = 3) => {
    for (let n = 0; n < n0; n++) {
      const t = s - t0 - hash(n, seed) * 0.12; if (t < 0 || t > 0.7) continue;
      const v = V((hash(n, seed + 1) - 0.5) * spread, hash(n, seed + 2) * 2.5, (hash(n, seed + 3) - 0.5) * spread);
      sparks.push({p: at.clone().add(v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0)), d: v.clone().add(V(0, -9.8 * t, 0))});
    }
  };
  const puffs: {p: THREE.Vector3; s: number; o: number; w: boolean}[] = [];
  const cloud = (at: THREE.Vector3, t0: number, seed: number, size = 1, white = true, dur = 2.5, n0 = 10) => {
    if (s < t0 || s > t0 + dur) return;
    const t = s - t0;
    for (let n = 0; n < n0; n++) puffs.push({p: at.clone().add(V((hash(n, seed) - 0.5) * 2.4 * size, 0.2 + hash(n, seed + 1) * 0.9 * size + t * 0.35, (hash(n, seed + 2) - 0.5) * 2.0 * size)), s: (0.6 + t * 1.5) * size, o: 0.75 * Math.exp(-t * (1.6 / dur) * 1.4), w: white});
  };
  const flames: {p: THREE.Vector3; s: number; h: number}[] = [];
  const fireAt = (at: THREE.Vector3, amt: number, seed: number, n0 = 6, size = 0.35) => {
    if (amt <= 0.01) return;
    for (let n = 0; n < n0; n++) {
      const ph = (s * (2.2 + hash(n, seed) * 1.5) + hash(n, seed + 1)) % 1;
      flames.push({p: at.clone().add(V((hash(n, seed + 2) - 0.5) * size * 0.8, ph * size * 1.2 * amt, (hash(n, seed + 3) - 0.5) * size * 0.8)), s: size * amt * (1 - ph * 0.6), h: size * amt * (1.6 - ph)});
    }
  };
  const jets: {a: THREE.Vector3; b: THREE.Vector3; kind: 'water' | 'fire'}[] = [];

  // the firefighter's axe
  const axeGrip = handW(f.p.clone().add(V(0, 0.8 - 0.62 * f.lie, 0)).add(V(0, -0.8, 0)), f.rot, f.pose.handR ?? V(0.22, 1.0, 0.25));
  const axeDir = fp.axe === null ? V(0, 1, 0) : yaw(V(fp.axeSide, Math.cos(fp.axe), Math.sin(fp.axe)).normalize(), f.rot);
  const axeEnd = axeGrip.clone().add(axeDir.clone().multiplyScalar(0.78));
  const axePerp = yaw(V(0, -Math.sin(fp.axe ?? 0), Math.cos(fp.axe ?? 0)), f.rot);
  // the knives: thrown at the axe head, bounce off and drop
  const knifeStates = z === 'kitchen' ? b.throws.map((t0, k) => {
    if (s < t0) return null;
    const from = handW(K_CH, 0, V(0.18, 1.35, 0.5)), to = axeEnd.clone().add(V((k - 1) * 0.06, -0.08 + k * 0.05, 0.05));
    const u = (s - t0) / 0.28;
    if (u < 1) return {p: from.clone().lerp(to, u), r: u * 14, flat: false};
    const t = s - t0 - 0.28;
    const p = to.clone().add(V((k - 1) * 0.8 * t, 1.6 * t - 4.9 * t * t, -1.2 * t));
    if (p.y < 0.03) p.y = 0.03;
    return {p, r: 14 + t * 18 * (p.y > 0.03 ? 1 : 0), flat: p.y <= 0.031};
  }) : [];
  if (z === 'kitchen') {
    b.throws.forEach((t, k) => burstAt(axeEnd, t + 0.28, 14, 20 + k * 7, 2.2));
    if (s > b.clang - 0.05) burstAt(cp.pan ? cp.pan.c : axeEnd, b.clang, 50, 60, 4);
    if (cp.pan) fireAt(cp.pan.c.clone().add(V(0, 0.02, 0)), cp.panFire, 80, 9, 0.42);
    if (s > b.smash) { fireAt(handW(V(0, 0, 0.9), 0, V(0, 1.3, 0)), 2.2 * kick(s, b.smash, 3), 90, 12, 0.6); cloud(V(0, 0.8, 1.2), b.smash, 300, 0.9, false, 1.5, 8); }
  }
  if (z === 'alley') {
    if (s > b.ffLand - 0.05) cloud(A_FF.clone().add(V(0, -0.2, 0)), b.ffLand, 310, 0.6, false, 1.6, 6);
    if (cp.pan) fireAt(cp.pan.c, cp.panFire, 81, 6, 0.3);
    if (fp.ext && s > b.ext) { // extinguisher stream + cloud round the chef
      const horn = handW(f.p, f.rot, V(-0.05, 1.12, 0.72));
      const on = s < b.ext + 1.1;
      if (on) for (let n = 0; n < 12; n++) {
        const u = ((s * 3 + n / 12) % 1);
        puffs.push({p: horn.clone().lerp(ch.p.clone().add(V(0, 1.2, 0)), u).add(V((hash(n, 7) - 0.5) * 0.4 * u, (hash(n, 8) - 0.5) * 0.4 * u, 0)), s: 0.2 + u * 0.9, o: 0.8, w: true});
      }
      cloud(ch.p.clone().add(V(0, 0.4, 0)), b.ext + 0.12, 320, 0.9, true, 2.4, 14);
    }
  }
  const nozzleA = handW(f.p, f.rot, V(0, 1.1, 0.24)), nozzleB = handW(f.p, f.rot, V(0, 1.15, 0.62));
  if (z === 'alley' && fp.nozzle && s > b.jet - 0.02 && s < b.launch + 0.45) {
    const reach = Math.min(1, (s - b.jet + 0.02) / 0.14);
    jets.push({a: nozzleB, b: nozzleB.clone().lerp(ch.p.clone().add(V(0, 1.2, -0.3)), reach), kind: 'water'});
    if (reach >= 1) for (let n = 0; n < 10; n++) { const t = (s * 4 + n / 10) % 1; puffs.push({p: ch.p.clone().add(V((hash(n, 3) - 0.5) * 1.2 * t, 1.2 + t * 0.8, -0.4 + t * 0.6)), s: 0.3 + t * 0.6, o: 0.6 * (1 - t), w: true}); }
  }
  // roof: torch jet, ring of fire, the clash
  const torchA = handW(ch.p, ch.rot, V(-0.12, 1.25, 0.5)), torchTip = handW(ch.p, ch.rot, V(-0.12, 1.27, 0.68));
  const flare = FLARES(b).reduce((a, t) => a + kick(s, t, 3), 0);
  const ringOn = z === 'roof' && s > b.ring - 0.05;
  const ringAmt = ringOn ? ramp(s, b.ring - 0.05, b.ring + 0.2) * (1 + 0.6 * flare) * (1 - ramp(s, b.push, b.steam)) : 0;
  let meet = V(0, 1.25, -0.4);
  if (z === 'roof') {
    if (cp.torch && cp.torchJet > 0.02) {
      const tgt = s > b.water - 0.1 ? meet : s < b.ring ? R_FF.clone().add(V(0, 0.2, 0)) : torchTip.clone().add(yaw(V(0, -0.1, 1.2), ch.rot));
      if (s > b.water - 0.1) { const zz = lerp(-0.2, -1.15, ramp(s, b.push, b.steam)); meet = V(0, 1.27, zz + 0.12 * Math.sin(s * 23)); jets.push({a: torchTip, b: meet, kind: 'fire'}); }
      else jets.push({a: torchTip, b: torchTip.clone().lerp(tgt, cp.torchJet), kind: 'fire'});
    }
    if (fp.nozzle && s > b.water - 0.05 && s < b.steam + 0.3) jets.push({a: nozzleB, b: s < b.steam ? meet : ch.p.clone().add(V(0, 1.2, 0)), kind: 'water'});
    if (s > b.water - 0.05 && s < b.steam) for (let n = 0; n < 8; n++) { const t = (s * 5 + n / 8) % 1; puffs.push({p: meet.clone().add(V((hash(n, 4) - 0.5) * 1.5 * t, t * 1.0, (hash(n, 5) - 0.5) * 1.0 * t)), s: 0.25 + t * 0.9, o: 0.7 * (1 - t), w: true}); }
    if (s > b.steam) cloud(meet, b.steam, 400, 1.2, true, 1.8, 14);
    if (ringAmt > 0) RING.forEach((r, n) => {
      const h = r.h * (0.85 + 0.15 * Math.sin(s * 9 + r.ph)) * ringAmt;
      flames.push({p: R_FF.clone().add(V(Math.cos(r.a) * r.r, 0.0, Math.sin(r.a) * r.r)), s: 0.42 * ringAmt, h});
      if (n % 3 === 0) flames.push({p: R_FF.clone().add(V(Math.cos(r.a + 0.1) * r.r * 0.8, 0.0, Math.sin(r.a + 0.1) * r.r * 0.8)), s: 0.3 * ringAmt, h: h * 0.7});
    });
    if (s > b.ring - 0.05) cloud(R_FF, b.ring, 410, 1.3, false, 3.0, 10);
    if (s > b.standUp && s < b.water + 1.5) for (let n = 0; n < 5; n++) { const t = (s * 0.8 + n / 5) % 1; puffs.push({p: f.p.clone().add(V((hash(n, 9) - 0.5) * 0.4, 1.0 + t * 1.4, (hash(n, 10) - 0.5) * 0.4)), s: 0.25 + t * 0.6, o: 0.45 * (1 - t), w: false}); } // smoking coat
    if (s > b.chefLand - 0.05) cloud(R_CH, b.chefLand, 420, 0.6, false, 1.4, 6);
  }
  if (z === 'kicker') {
    if (s > b.dumpLand - 0.05) cloud(DUMP.clone().add(V(0, 1.0, 0)), b.dumpLand, 500, 0.6, false, 1.5, 8);
    const toque = ch.p.clone().add(V(0, 2.05, 0));
    if (s < b.spritz + 0.15) fireAt(toque, 0.55, 510, 6, 0.25);
    else cloud(toque.clone().add(V(0, -0.2, 0)), b.spritz + 0.15, 520, 0.3, true, 1.6, 6);
    if (fp.nozzle && s > b.spritz && s < b.spritz + 0.45) jets.push({a: nozzleB, b: nozzleB.clone().lerp(toque, Math.min(1, (s - b.spritz) / 0.12)), kind: 'water'});
    if (s > b.ffDrop + 0.4) cloud(V(-0.1, 0, -5.4), b.ffDrop + 0.45, 530, 0.5, false, 1.2, 5);
  }
  jets.forEach((j) => { // jets as a row of sprites along a slight arc
    const n = j.kind === 'water' ? 14 : 12;
    for (let i = 1; i <= n; i++) {
      const u = i / n, p = j.a.clone().lerp(j.b, u).add(V(0, -0.06 * Math.sin(Math.PI * u), 0));
      if (j.kind === 'fire') flames.push({p: p.add(V(0, -0.12, 0)), s: 0.12 + 0.25 * u, h: 0.2 + 0.3 * u});
      else puffs.push({p, s: 0.12 + 0.12 * u, o: -1, w: true});
    }
  });

  // ── the locker reel ──
  const P = reel(b, s);
  const lockers: React.ReactNode[] = [];
  if (z === 'lockers') {
    for (let k = Math.floor(P) - 3; k <= Math.floor(P) + 3; k++) {
      const idx = ((k % 10) + 10) % 10, x = (k - P) * SP;
      const landed = (idx === 0 && s > b.landB && s < b.spinC + 0.25) || (idx === 5 && s > b.landC) || (idx === 2 && s > b.landA && s < b.spinB);
      const lit = landed && idx !== 2;
      const kit = kits[idx];
      const out = idx === 0 ? ramp(s, b.landB + 0.1, b.landB + 0.4) * (1 - ramp(s, b.spinC, b.spinC + 0.2)) : idx === 5 ? ramp(s, b.landC + 0.1, b.landC + 0.4) : 0;
      let pose: Pose = {mood: 'smile', blink: Math.floor(s * 3 + idx) % 7 === 0, look: 0.15 * Math.sin(s * 1.3 + idx)};
      if (idx === 0 && out > 0) pose = {mood: 'angry', lean: 0.1, handL: V(-0.2, 1.05, 0.3), handR: V(0.27, 0.95, 0.22)};
      if (idx === 5 && out > 0) pose = {mood: 'smug', handL: V(-0.24, 1.0, 0.25), handR: V(0.32, 1.4, 0.15)};
      if (idx === 4 && s > b.crawl && s < b.landC) pose = {mood: 'grin', armsUp: 0.3}; // the doctor thinks it's them
      if (idx === 4 && s >= b.landC) pose = {mood: 'shock'};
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

  // ── VS screen ──
  const vsIn = (t0: number) => easeOut((s - t0) / 0.3);
  const ffVs = V(lerp(-3.6, -0.5, vsIn(b.vs + 0.1)), 0, 0.2), chVs = V(lerp(3.6, 0.5, vsIn(b.vs + 0.35)), 0, 0.2);

  const fireLight = flames.length ? Math.min(14, 2 + flames.length * 0.25) : 0;
  const fireCenter = flames.length ? flames.reduce((a, fl) => a.add(fl.p), V(0, 0, 0)).multiplyScalar(1 / flames.length) : V(0, 1, 0);
  const figGroup = (g: Fig, kit: ReturnType<typeof useHeroKit>, key: string) => (
    <group key={key} position={g.p.clone().add(V(0, 0.8 - 0.62 * g.lie, 0))} rotation={[g.tumble + g.lie * -1.45, g.rot, 0]}>
      <Hero at={V(0, -0.8, 0)} rotY={0} pose={g.pose} kit={kit} />
    </group>
  );
  const fight = z === 'kitchen' || z === 'alley' || z === 'roof' || z === 'kicker';
  const outdoors = z === 'alley' || z === 'roof' || z === 'kicker';

  return (
    <>
      <color attach="background" args={[z === 'vs' ? '#120a10' : '#05070f']} />
      <fog attach="fog" args={z === 'roof' ? ['#141a33', 25, 120] : ['#0a0f1f', 12, 45]} />
      {z === 'roof' ? <Sky pal={NIGHT} /> : null}
      <hemisphereLight args={['#9fb4e0', '#2a2228', z === 'kitchen' ? 0.55 : z === 'lockers' ? 0.35 : outdoors ? 0.55 : 0.4]} />
      {/* key lights per world */}
      <directionalLight position={z === 'kitchen' ? [2, 8, 4] : z === 'lockers' ? [1.5, 6, 7] : z === 'vs' ? [0, 3, 6] : [-6, 12, -4]} color={outdoors ? '#9ab8ff' : '#fff4ea'}
        intensity={z === 'kitchen' ? 1.5 : z === 'lockers' ? 1.3 : z === 'vs' ? 1.6 : 0.85} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-near={1} shadow-camera-far={40} shadow-bias={-0.0005} />
      {z === 'lockers' ? <pointLight position={[0, 2.2, 1.6]} color={s > b.landC || (s > b.landB && s < b.spinC) ? '#ffb02a' : '#e6f1ff'} intensity={8 + 10 * (kick(s, b.landB, 3) + kick(s, b.landC, 3))} distance={7} decay={1.5} /> : null}
      {z === 'vs' ? <>
        <pointLight position={[-2.2, 1.8, 1.6]} color="#ff4a3a" intensity={16} distance={8} decay={1.5} />
        <pointLight position={[2.2, 1.8, 1.6]} color="#4a8aff" intensity={16} distance={8} decay={1.5} />
      </> : null}
      {z === 'kitchen' ? [-1.0, 1.4].map((zz, n) => <pointLight key={n} position={[0, 2.7, zz]} color="#eef6ff" intensity={9} distance={9} decay={1.5} />) : null}
      {z === 'alley' || z === 'kicker' ? <>
        <pointLight position={[0, 3.0, 1.2]} color="#ffb85a" intensity={28} distance={11} decay={1.5} />
        <pointLight position={[0.4, 3.2, -4.6]} color="#ffd2a0" intensity={16} distance={9} decay={1.5} />
      </> : null}
      {z === 'roof' ? <pointLight position={[-3.5, 3.2, 3.5]} color="#ffd9a0" intensity={14} distance={14} decay={1.4} /> : null}
      {z === 'roof' && s > b.standUp - 0.2 && s < b.water ? <pointLight position={[0.6, 1.9, -0.7]} color="#ffe6c8" intensity={10} distance={6} decay={1.5} /> : null}
      {flames.length ? <pointLight position={fireCenter.clone().add(V(0, 0.4, 0))} color="#ff8a3a" intensity={fireLight * (0.85 + 0.15 * Math.sin(s * 37))} distance={8} decay={1.6} /> : null}
      {jets.some((j) => j.kind === 'water') ? <pointLight position={nozzleB} color="#8fd0ff" intensity={6} distance={5} decay={1.6} /> : null}
      {z === 'roof' && s > b.steam && s < b.steam + 0.5 ? <pointLight position={meet} color="#ffffff" intensity={80 * (1 - (s - b.steam) / 0.5)} distance={12} decay={1.4} /> : null}

      {/* ── lockers ── */}
      {z === 'lockers' ? <>
        <mesh material={m.floorTile} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]} receiveShadow><planeGeometry args={[14, 6]} /></mesh>
        <mesh material={m.roomWall} position={[0, 2.5, -0.56]}><planeGeometry args={[14, 6]} /></mesh>
        {lockers}
      </> : null}

      {/* ── VS ── */}
      {z === 'vs' ? <>
        <mesh material={m.vsBg} position={[0, 1.2, -2.6]} scale={[7.5, 7.5, 1]}><planeGeometry args={[1, 1]} /></mesh>
        <mesh material={m.vsFloor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow><planeGeometry args={[10, 6]} /></mesh>
        <Hero at={ffVs} rotY={0.28} pose={{mood: 'angry', lean: 0.08, handL: V(-0.2, 1.05, 0.3), handR: V(0.27, 0.95, 0.22)}} kit={fk} />
        <AxeMesh grip={handW(ffVs, 0.28, V(0.27, 0.95, 0.22))} dir={yaw(V(0.55, Math.cos(0.3), Math.sin(0.3)).normalize(), 0.28)} perp={yaw(V(0, -Math.sin(0.3), Math.cos(0.3)), 0.28)} m={m} />
        <Hero at={chVs} rotY={-0.28} pose={{mood: 'smug', handL: V(-0.3, 0.95, 0.25), handR: V(0.32, 1.4, 0.15)}} kit={ck} />
        {[0, 1, 2].map((n) => { const g = handW(chVs, -0.28, V(0.32, 1.4, 0.15)); const d = yaw(V(-0.15 + n * 0.15, 1, 0.1), -0.28); return <KnifeMesh key={n} at={g.clone().add(d.clone().normalize().multiplyScalar(0.13))} dir={d} m={m} />; })}
        <PanMesh c={handW(chVs, -0.28, V(-0.42, 1.0, 0.3))} n={yaw(V(0.2, 0.2, 1), -0.28)} m={m} />
      </> : null}

      {/* ── kitchen ── */}
      {z === 'kitchen' ? <>
        <mesh material={m.floorTile} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow><planeGeometry args={[6, 10]} /></mesh>
        <mesh material={m.kWall} position={[0, 1.6, -4.6]}><planeGeometry args={[6, 3.2]} /></mesh>
        <mesh material={m.dark} rotation={[Math.PI / 2, 0, 0]} position={[0, 3.1, 0]}><planeGeometry args={[6, 10]} /></mesh>
        {[-1.0, 1.4].map((zz, n) => <mesh key={n} geometry={m.box} material={m.panel} position={[0, 3.08, zz]} scale={[1.2, 0.03, 0.5]} />)}
        {/* left: steel counters + shelf of pots; right: the range with blue burners and a hood */}
        <mesh geometry={m.box} material={m.steel} position={[-2.45, 0.46, -0.4]} scale={[0.9, 0.92, 7.6]} castShadow receiveShadow />
        <mesh geometry={m.box} material={m.kWall} position={[-2.95, 1.6, -0.4]} scale={[0.1, 3.2, 8.4]} />
        <mesh geometry={m.box} material={m.steel} position={[-2.7, 1.9, -0.4]} scale={[0.5, 0.04, 7.0]} />
        {[-3.4, -2.2, -1.0, 0.4, 1.6].map((zz, n) => <mesh key={n} geometry={m.cyl} material={m.steel} position={[-2.7, 2.08, zz]} scale={[0.34, 0.3, 0.34]} castShadow />)}
        <mesh geometry={m.box} material={m.dark} position={[2.45, 0.46, -0.6]} scale={[0.9, 0.92, 5.6]} castShadow receiveShadow />
        <mesh geometry={m.box} material={m.kWall} position={[2.95, 1.6, -0.4]} scale={[0.1, 3.2, 8.4]} />
        <mesh geometry={m.box} material={m.steel} position={[2.6, 2.5, -0.6]} scale={[0.75, 0.5, 5.4]} />
        {[-2.6, -1.4, -0.2, 1.0].map((zz, n) => <mesh key={n} material={m.burner} position={[2.3, 0.94, zz]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.13, 0.015, 6, 20]} /></mesh>)}
        {[-1.4, 1.0].map((zz, n) => <mesh key={n} geometry={m.cyl} material={m.pan} position={[2.3, 1.0, zz]} scale={[0.36, 0.06, 0.36]} />)}
        {/* back wall with the swinging doors to the alley (behind the firefighter) */}
        <mesh material={m.kWall} position={[-1.9, 1.6, 3.7]} rotation={[0, Math.PI, 0]}><planeGeometry args={[2.2, 3.2]} /></mesh>
        <mesh material={m.kWall} position={[1.9, 1.6, 3.7]} rotation={[0, Math.PI, 0]}><planeGeometry args={[2.2, 3.2]} /></mesh>
        {[-1, 1].map((sd) => { const open = s > b.smash + 0.18 ? 1.3 * Math.exp(-(s - b.smash - 0.18) * 1.5) * Math.cos((s - b.smash) * 9) : 0; return <mesh key={sd} geometry={m.box} material={m.door} position={[sd * 0.4 + sd * 0.4 * (1 - Math.cos(open)), 1.05, 3.7 + 0.4 * Math.sin(Math.abs(open))]} rotation={[0, sd * open, 0]} scale={[0.78, 2.1, 0.05]} />; })}
        <mesh material={m.kWall} position={[0, 2.65, 3.7]} rotation={[0, Math.PI, 0]}><planeGeometry args={[1.6, 1.1]} /></mesh>
      </> : null}

      {/* ── alley ── */}
      {z === 'alley' || z === 'kicker' ? <>
        <mesh material={m.asphalt} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -4]} receiveShadow><planeGeometry args={[6, 16]} /></mesh>
        {[-1, 1].map((sd) => <mesh key={sd} material={sd < 0 ? m.brick : m.brick2} position={[sd * 2.5, 4, -4]} rotation={[0, -sd * Math.PI / 2, 0]} receiveShadow><planeGeometry args={[16, 8]} /></mesh>)}
        <mesh material={m.brick} position={[0, 4, 1.8]} rotation={[0, Math.PI, 0]}><planeGeometry args={[5, 8]} /></mesh>
        <mesh geometry={m.box} material={m.door} position={[0, 1.05, 1.76]} scale={[1.0, 2.1, 0.05]} />
        <mesh geometry={m.box} material={m.lamp} position={[0, 2.5, 1.6]} scale={[0.4, 0.1, 0.2]} />
        <mesh geometry={m.box} material={m.neon} position={[-1.2, 3.2, 1.72]} scale={[0.9, 0.22, 0.04]} />
        {/* fire escape on the left wall */}
        {[3.2, 6.0].map((y) => <mesh key={y} geometry={m.box} material={m.iron} position={[-2.0, y, -3.5]} scale={[0.9, 0.06, 3.2]} castShadow />)}
        {[-5.0, -2.0].map((zz) => <mesh key={zz} geometry={m.box} material={m.iron} position={[-1.6, 3.7, zz]} scale={[0.04, 1.0, 0.04]} />)}
        <mesh geometry={m.box} material={m.iron} position={[-1.65, 4.6, -2.6]} rotation={[0.55, 0, 0]} scale={[0.5, 3.0, 0.05]} />
        {/* hose reel + extinguisher bracket */}
        <mesh geometry={m.cyl} material={m.reelRed} position={REEL_A} rotation={[0, 0, Math.PI / 2]} scale={[0.6, 0.18, 0.6]} castShadow />
        {!fp.ext && s < b.ext ? <mesh geometry={m.cyl} material={m.extBody} position={[2.3, 0.95, -4.0]} scale={[0.16, 0.42, 0.16]} castShadow /> : null}
        {/* dumpster */}
        <mesh geometry={m.box} material={m.dumpster} position={DUMP.clone().add(V(0, 0.55, 0))} scale={[1.4, 1.1, 1.0]} castShadow receiveShadow />
        {(() => {
          const open = z === 'kicker' ? (s < b.dumpLand ? 1.9 * ramp(s, b.kick2, b.kick2 + 0.12) : 0.25 * ramp(s, b.peek, b.peek + 0.4) + 0.3 * Math.abs(Math.sin((s - b.dumpLand) * 14)) * kick(s, b.dumpLand, 5)) : 0;
          return <group position={DUMP.clone().add(V(0, 1.1, 0.5))} rotation={[-open, 0, 0]}><mesh geometry={m.box} material={m.lid} position={[0, 0.03, -0.5]} scale={[1.44, 0.06, 1.02]} castShadow /></group>;
        })()}
      </> : null}

      {/* ── roof ── */}
      {z === 'roof' ? <>
        <mesh material={m.roof} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow><planeGeometry args={[10, 10]} /></mesh>
        {[[0, 5, 10, 0], [0, -5, 10, 0], [5, 0, 10, 1], [-5, 0, 10, 1]].map(([x, zz, l, r], n) => <mesh key={n} geometry={m.box} material={m.parapet} position={[x, 0.45, zz]} rotation={[0, r * Math.PI / 2, 0]} scale={[l, 0.9, 0.25]} castShadow receiveShadow />)}
        <mesh material={m.parapet} position={[0, -20, 5.13]}><planeGeometry args={[10, 40]} /></mesh>
        <mesh material={m.parapet} position={[0, -20, -5.13]} rotation={[0, Math.PI, 0]}><planeGeometry args={[10, 40]} /></mesh>
        <group position={[3.3, 0, -3.3]}>
          {[[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].map(([x, zz], n) => <mesh key={n} geometry={m.box} material={m.iron} position={[x, 1.0, zz]} scale={[0.1, 2.0, 0.1]} />)}
          <mesh geometry={m.cyl} material={m.tank} position={[0, 2.8, 0]} scale={[1.8, 1.8, 1.8]} castShadow />
          <mesh material={m.tank} position={[0, 4.05, 0]}><coneGeometry args={[1.0, 0.7, 14]} /></mesh>
        </group>
        {[[-3.4, -2.4], [-3.2, 2.6]].map(([x, zz], n) => <mesh key={n} geometry={m.box} material={m.steel} position={[x, 0.45, zz]} scale={[1.2, 0.9, 1.0]} castShadow receiveShadow />)}
        <mesh geometry={m.cyl} material={m.reelRed} position={PIPE_R} scale={[0.16, 1.0, 0.16]} />
        {[[0, 1.2, 5.3], [0, 2.4, 5.3]].map((p, n) => <mesh key={n} geometry={m.box} material={m.iron} position={[1.4, p[1] - 1.6, p[2]]} scale={[0.6, 0.04, 0.04]} />)}
        {SKYLINE.map((bd, n) => <mesh key={n} material={bd.m ? m.far1 : m.far2} position={[bd.x, bd.h / 2 - 14, bd.z]}><boxGeometry args={[bd.w, bd.h, bd.w]} /></mesh>)}
      </> : null}

      {/* ── fighters + props ── */}
      {fight ? <>
        {z !== 'roof' || s < b.kick2 ? figGroup(f, fk, 'ff') : null}
        {figGroup(ch, ck, 'ch')}
        {fp.axe !== null ? <AxeMesh grip={axeGrip} dir={axeDir} perp={axePerp} m={m} /> : null}
        {z === 'kitchen' && cp.knives > 0 ? Array.from({length: cp.knives}, (_, n) => { const g = handW(ch.p, ch.rot, ch.pose.handR ?? V(0.3, 1.4, 0)); const d = yaw(V(-0.15 + n * 0.15, 1, 0.1), ch.rot); return <KnifeMesh key={n} at={g.clone().add(d.clone().normalize().multiplyScalar(0.13))} dir={d} m={m} />; }) : null}
        {knifeStates.map((ks, n) => (ks ? <KnifeMesh key={'kf' + n} at={ks.p} dir={ks.flat ? V(1, 0, 0.3) : V(0, Math.sin(ks.r), Math.cos(ks.r))} m={m} /> : null))}
        {cp.pan ? <PanMesh c={cp.pan.c} n={cp.pan.n} m={m} /> : null}
        {fp.ext ? <ExtMesh at={handW(f.p, f.rot, V(-0.05, 1.12, 0.42))} fwd={yaw(V(0, 0, 1), f.rot)} m={m} /> : null}
        {fp.nozzle ? <>
          <Stick a={nozzleA} b={nozzleB} w={0.07} m={m.brass} geo={m.cyl} />
          {(() => { const src = z === 'roof' ? PIPE_R : z === 'kicker' ? V(-2.3, 1.1, -5.0) : REEL_A; const pts = hoseLine(src, nozzleA, 0.5); return pts.slice(1).map((p, n) => <Seg key={'h' + n} a={pts[n]} b={p} r={0.04} m={m.hose} />); })()}
        </> : null}
        {cp.torch ? <Stick a={torchA.clone().add(yaw(V(0, -0.02, -0.1), ch.rot))} b={torchTip} w={0.06} m={m.torch} geo={m.cyl} /> : null}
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
      {z === 'roof' && s > b.steam && s < b.steam + 0.5 ? <mesh geometry={m.plane} material={m.orb} position={meet} scale={8 * easeOut((s - b.steam) / 0.35) * (1 - clamp01((s - b.steam - 0.2) / 0.3))} onUpdate={look} /> : null}
      {z === 'kitchen' && s > b.clang && s < b.clang + 0.25 ? <mesh geometry={m.plane} material={m.orb} position={axeEnd} scale={1.2 * (1 - (s - b.clang) / 0.25) + 0.3} onUpdate={look} /> : null}
    </>
  );
};

// ── prop meshes ──
type Mats = {box: THREE.BufferGeometry; cyl: THREE.BufferGeometry; handle: THREE.Material; axeHead: THREE.Material; blade: THREE.Material; knifeHandle: THREE.Material; pan: THREE.Material; extBody: THREE.Material; brass: THREE.Material; iron: THREE.Material};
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
      <mesh geometry={m.box} material={m.blade} position={at.clone().add(d.clone().multiplyScalar(0.1))} quaternion={quatTo(d)} scale={[0.045, 0.22, 0.008]} />
      <mesh geometry={m.box} material={m.knifeHandle} position={at.clone().add(d.clone().multiplyScalar(-0.06))} quaternion={quatTo(d)} scale={[0.03, 0.11, 0.022]} />
    </>
  );
};
const PanMesh: React.FC<{c: THREE.Vector3; n: THREE.Vector3; m: Mats}> = ({c, n, m}) => {
  const q = quatTo(n);
  const handleDir = V(1, 0, 0).applyQuaternion(q);
  return (
    <>
      <mesh geometry={m.cyl} material={m.pan} position={c} quaternion={q} scale={[0.36, 0.04, 0.36]} castShadow />
      <mesh geometry={m.box} material={m.knifeHandle} position={c.clone().add(handleDir.clone().multiplyScalar(0.3))} quaternion={q} scale={[0.25, 0.025, 0.04]} />
    </>
  );
};
const ExtMesh: React.FC<{at: THREE.Vector3; fwd: THREE.Vector3; m: Mats}> = ({at, fwd, m}) => (
  <>
    <mesh geometry={m.cyl} material={m.extBody} position={at.clone().add(V(0, -0.2, 0))} scale={[0.16, 0.42, 0.16]} castShadow />
    <Stick a={at} b={at.clone().add(fwd.clone().multiplyScalar(0.3))} w={0.05} m={m.iron} geo={m.cyl} />
  </>
);

// ───────────────────────── 2D layer ─────────────────────────
const stroke = (px: number) => ({WebkitTextStroke: `${px}px #0b0b10`, paintOrder: 'stroke fill' as const});
const Slam: React.FC<{s: number; at: number; dur?: number; text: string; sub?: string; col?: string; y?: number; size?: number; rot?: number}> = ({s, at, dur = 0.6, text, sub, col = '#fff', y = 640, size = 150, rot = -6}) => {
  if (s < at || s > at + dur) return null;
  const k = s - at;
  const sc = k < 0.08 ? 1.8 - 0.8 * (k / 0.08) : 1 + 0.04 * Math.exp(-(k - 0.08) * 10);
  return (
    <div style={{position: 'absolute', left: 0, width: W, top: y, textAlign: 'center', fontFamily: heavy, fontWeight: 900, lineHeight: 1, letterSpacing: -2, transform: `scale(${sc}) rotate(${rot}deg)`, opacity: k > dur - 0.12 ? (dur - k) / 0.12 : 1}}>
      <div style={{fontSize: size, color: col, ...stroke(Math.round(size * 0.1)), textShadow: '0 10px 0 rgba(0,0,0,.45)'}}>{text}</div>
      {sub ? <div style={{fontSize: size * 0.55, color: '#fff', marginTop: 10, ...stroke(Math.round(size * 0.06))}}>{sub}</div> : null}
    </div>
  );
};
/** fighting-game health bars: [t, who (0 firefighter, 1 chef), damage] */
const damage = (b: B): [number, number, number][] => [
  ...b.throws.map((t): [number, number, number] => [t + 0.28, 0, 2]),
  [b.clang, 1, 10], [b.smash, 0, 33], [b.ext + 0.15, 1, 20], [b.jet + 0.06, 1, 35], [b.ring, 0, 46], [b.steam, 1, 35],
];
const roundsWon = (b: B, s: number) => [(s > b.launch ? 1 : 0) + (s > b.steam ? 1 : 0), s > b.smash ? 1 : 0];
const HealthBars: React.FC<{b: B; s: number}> = ({b, s}) => {
  const hp = [100, 100], ghost = [100, 100], hitAt = [-9, -9];
  for (const [t, who, d] of damage(b)) {
    if (s < t) continue;
    const before = hp[who];
    hp[who] = Math.max(0, before - d);
    ghost[who] = lerp(before, hp[who], clamp01((s - t - 0.35) / 0.5));
    hitAt[who] = t;
  }
  const show = (k: number) => lerp(ghost[k], hp[k], 0) ;
  const rw = roundsWon(b, s);
  const bar = (k: number) => {
    const shakeX = 10 * kick(s, hitAt[k], 10) * Math.sin(s * 90);
    const low = hp[k] <= 20;
    return (
      <div style={{width: 380, transform: `translateX(${shakeX}px)`}}>
        <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 44, color: k ? '#ffffff' : '#ffb04a', textAlign: k ? 'right' : 'left', ...stroke(8), lineHeight: 1}}>{k ? 'CHEF' : 'FIREFIGHTER'}</div>
        <div style={{position: 'relative', height: 46, marginTop: 6, border: '6px solid #0b0b10', borderRadius: 8, overflow: 'hidden', background: '#3a0d0d', transform: k ? 'scaleX(-1)' : undefined}}>
          <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${ghost[k]}%`, background: '#fff2c0'}} />
          <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${show(k)}%`, background: low ? (Math.floor(s * 6) % 2 ? '#ff3a2a' : '#ff9a2a') : 'linear-gradient(#ffe25a, #f0a020)'}} />
        </div>
        <div style={{display: 'flex', gap: 10, marginTop: 8, justifyContent: k ? 'flex-end' : 'flex-start'}}>
          {[0, 1].map((n) => <div key={n} style={{width: 26, height: 26, borderRadius: 13, border: '5px solid #0b0b10', background: rw[k] > n ? '#ffe04a' : '#444'}} />)}
        </div>
      </div>
    );
  };
  return (
    <div style={{position: 'absolute', top: 250, left: 120, width: 840, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'}}>
      {bar(0)}
      <div style={{marginTop: 46, fontFamily: heavy, fontWeight: 900, fontSize: 40, color: '#fff', ...stroke(7)}}>{s < b.round2 ? 'R1' : s < b.round3 ? 'R2' : 'R3'}</div>
      {bar(1)}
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
  const speed = z === 'lockers' ? Math.abs(reel(b, s + 1 / 60) - reel(b, s - 1 / 60)) * 30 : 0;
  const blurPx = Math.min(9, Math.max(0, speed - 2) * 0.7);
  const at = (t: number, n = 2) => s >= t && s < t + n / FPS;
  const impact = at(b.clang) || at(b.smash) || at(b.jet + 0.06) || at(b.ring) || at(b.steam, 3) || at(b.landB, 1) || at(b.landC, 1) || at(b.vsSlam, 1);
  const flash = Math.max(kick(s, b.steam + 3 / FPS, 4.5), s > b.clang ? kick(s, b.clang + 2 / FPS, 14) * 0.6 : 0, s > b.fight ? kick(s, b.fight, 10) * 0.8 : 0, s > b.landB ? kick(s, b.landB, 12) * 0.35 : 0, s > b.landC ? kick(s, b.landC, 12) * 0.35 : 0, s > b.ring ? kick(s, b.ring, 9) * 0.45 : 0);
  const inAsk = real >= b.askStart && real < b.askEnd;
  const tint = inAsk ? 'rgba(20,30,70,0.18)' : null;
  const hud = !loop && s >= b.fight;

  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: b.L, lineEnds: b.E, events: [], hits: [], end: b.end});
  const cardOn = (real >= b.landB + 0.05 && real < b.landB + 0.67) || (real >= b.landC + 0.05 && real < b.landC + 0.67);
  const slamOn = (real >= b.round1 && real < b.round1 + 1.0) || (real >= b.round2 && real < b.round2 + 1.0) || (real >= b.round3 && real < b.round3 + 1.0) || (real >= b.clang && real < b.clang + 0.6) || (real >= b.landA && real < b.spinB) || (real >= b.outT - 0.1 && real < b.outT + 0.8) || (real >= b.steam && real < b.steam + 0.9);
  const cap = loop || inAsk || cardOn || slamOn || z === 'vs' ? null : caps.find((x) => real >= x.start && real < x.end) ?? null;
  const capSize = cap ? Math.min(cap.hot ? 128 : 118, 860 / (Math.max(...cap.text.split(' ').map((x) => x.length)) * 0.68)) : 0;

  // reel ticks: a click each time a locker passes the marker (only once it's slow enough to hear)
  const ticks: number[] = [];
  for (let fr = 1; fr < Math.ceil(b.vs * FPS); fr++) {
    const t0 = (fr - 1) / FPS, t1 = fr / FPS;
    const a = Math.floor(reel(b, t0) + 0.5), bb = Math.floor(reel(b, t1) + 0.5);
    const sp = Math.abs(reel(b, t1) - reel(b, t0)) * FPS;
    if (a !== bb && sp < 9) ticks.push(t1);
  }
  const sfx: [string, number, number][] = [
    ['whoosh', 0, 0.8], ['whoosh', b.spinB, 0.8], ['whoosh', b.spinC, 0.8],
    ...ticks.map((t): [string, number, number] => ['crime-tick', t, 0.5]),
    ['fail', b.landA, 0.35], ['clank', b.landA, 0.6],
    ['slam', b.landB, 0.9], ['bt-shing', b.landB + 0.02, 0.6], ['clank', b.landB, 0.7],
    ['crime-heart', b.crawl, 0.5], ['slam', b.landC, 0.9], ['bt-shing', b.landC + 0.02, 0.6], ['clank', b.landC, 0.7],
    ['bt-swoosh', b.vs + 0.1, 0.8], ['bt-swoosh', b.vs + 0.35, 0.8], ['bt-boom', b.vsSlam, 0.8], ['slam', b.vsSlam, 0.9], ['bt-shing', b.vsSlam + 0.03, 0.6],
    ['bell', b.fight, 0.9], ['bt-hit', b.fight, 0.6],
    ['bell', b.round1, 0.6], ['slam', b.round1, 0.6],
    ...b.throws.flatMap((t): [string, number, number][] => [['bt-swoosh', t, 0.55], ['clank', t + 0.28, 0.75], ['bt-shing', t + 0.3, 0.3]]),
    ...[0, 1, 2].map((k): [string, number, number] => ['crime-click', b.throws[k] + 0.75 + k * 0.08, 0.5]),
    ['bt-swoosh', b.axe, 0.6], ['bt-swoosh', b.leap, 0.9], ['whoosh', b.leap + 0.1, 0.5],
    ['bt-hit', b.clang, 1.0], ['clank', b.clang, 1.0], ['bt-shing', b.clang + 0.02, 0.9], ['bt-spark', b.clang, 0.7],
    ['bt-thud', b.clang + 0.45, 0.7],
    ['scratch', b.ignite, 0.4], ['bt-charge', b.ignite + 0.1, 0.5], ['bt-boom', b.fireOn, 0.55], ['whoosh', b.fireOn, 0.6],
    ['crime-step', b.fireOn + 0.15, 0.6], ['crime-step', b.fireOn + 0.35, 0.6], ['bt-swoosh', b.smash - 0.2, 0.9],
    ['bt-hit', b.smash, 1.0], ['bt-boom', b.smash + 0.02, 0.7], ['bt-crumble', b.smash + 0.25, 0.5], ['knock', b.smash + 0.2, 0.6],
    ['bt-thud', b.ffLand, 1.0], ['scratch', b.ffLand + 0.05, 0.5],
    ['bell', b.round2, 0.6], ['slam', b.round2, 0.6], ['crime-step', b.chefDoor + 0.2, 0.5], ['crime-step', b.chefDoor + 0.6, 0.5],
    ['clank', b.ext - 0.45, 0.5], ['wind', b.ext, 0.9], ['surf', b.ext, 0.4], ['crime-splat', b.ext + 0.15, 0.4],
    ['clank', b.hose - 0.3, 0.5], ['splash', b.jet, 0.9], ['surf', b.jet, 0.8], ['bt-hit', b.jet + 0.06, 0.8],
    ['bt-swoosh', b.launch, 1.0], ['whoosh', b.launch + 0.1, 0.7],
    ['bt-thud', b.chefLand, 1.0], ['bt-crumble', b.chefLand + 0.03, 0.4], ['wind', b.roof, 0.3],
    ['bell', b.round3, 0.6], ['slam', b.round3, 0.6], ['clank', b.climb + 0.3, 0.4], ['clank', b.climb + 0.6, 0.4],
    ['crime-click', b.torch - 0.3, 0.6], ['bt-buzz', b.torch, 0.5], ['whoosh', b.torch + 0.05, 0.6],
    ['bt-boom', b.ring, 1.0], ['whoosh', b.ring + 0.02, 0.9], ['bt-thud', b.ring + 0.35, 0.7],
    ...Array.from({length: 10}, (_, k): [string, number, number] => [k % 2 ? 'crime-tock' : 'crime-tick', b.askStart + k * 0.5, k % 2 ? 0.35 : 0.55]),
    ...[0, 1, 2, 3, 4].map((k): [string, number, number] => ['crime-heart', b.askStart + k + 0.02, 0.55 + k * 0.08]),
    ...FLARES(b).map((t): [string, number, number] => ['whoosh', t, 0.4]), ...LAUGHS(b).map((t): [string, number, number] => ['bt-buzz', t, 0.35]),
    ['bt-charge', b.standUp, 0.6], ['crime-step', b.walkOut + 0.2, 0.7], ['crime-step', b.walkOut + 0.8, 0.7], ['crime-step', b.walkOut + 1.4, 0.7], ['slam', b.outT, 0.7],
    ['splash', b.water, 0.8], ['surf', b.water, 0.9], ['bt-clash', b.water + 0.05, 0.7], ['whoosh', b.water + 0.1, 0.6],
    ['bt-charge', b.push - 0.2, 0.6], ['bt-boom', b.steam, 1.0], ['bt-shing', b.steam + 0.02, 0.6], ['wind', b.steam + 0.05, 0.8], ['slam', b.steam + 0.12, 0.8],
    ['whoosh', b.kick2, 0.6], ['bt-thud', b.dumpLand, 1.0], ['clank', b.dumpLand + 0.02, 1.0], ['knock', b.dumpLand + 0.25, 0.4], ['creak', b.peek, 0.6],
    ['bt-thud', b.ffDrop + 0.45, 0.7], ['splash', b.spritz, 0.5], ['pop', b.spritz + 0.15, 0.5],
    ['whoosh', b.loopAt, 0.8],
  ];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <div style={{position: 'absolute', inset: 0, filter: impact ? 'grayscale(1) invert(1) contrast(4) brightness(1.15)' : blurPx > 0.5 ? `blur(${blurPx.toFixed(1)}px)` : undefined}}>
        <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
          <Rig c={c} s={s} />
          <Scene b={b} s={s} c={c} />
          <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: 1.3, sat: 1.2, tint: [1.0, 0.98, 1.03], vig: 0.38, bloom: 0.65, grain: 0.02, ao: 0.6}} />
        </ThreeCanvas>
      </div>
      {tint ? <div style={{position: 'absolute', inset: 0, background: tint, mixBlendMode: 'multiply'}} /> : null}
      {speed > 3 ? <SpeedLines o={Math.min(0.8, speed * 0.06)} seed={Math.floor(s * 30)} radial={false} /> : null}
      {impact ? <SpeedLines o={1} seed={3} col="#000" /> : null}
      {(s > b.leap && s < b.clang) || (s > b.smash && s < b.alley) || (s > b.launch && s < b.roof) || (s > b.push && s < b.steam) ? <SpeedLines o={0.7} seed={Math.floor(s * 30) + 5} /> : null}

      {/* the locker marker */}
      {z === 'lockers' && !loop ? (
        <div style={{position: 'absolute', left: 0, width: W, top: 300, height: 1, textAlign: 'center'}}>
          <div style={{margin: '0 auto', width: 0, height: 0, borderLeft: '46px solid transparent', borderRight: '46px solid transparent', borderTop: `60px solid ${s > b.landC || (s > b.landB && s < b.spinC) ? '#ffb02a' : '#ffe04a'}`, filter: 'drop-shadow(0 6px 0 #0b0b10)', transform: `translateY(${8 * Math.sin(s * 8)}px)`}} />
        </div>
      ) : null}
      {z === 'lockers' && s > b.landA && s < b.spinB ? <Slam s={real} at={b.landA} dur={b.spinB - b.landA} text="ON BREAK" col="#ff6a5c" y={1080} size={130} rot={4} /> : null}
      <NameCard s={s} at={b.landB + 0.05} name="FIREFIGHTER" pay="AXE · HOSE · EXTINGUISHER" col="#d8322a" side={-1} />
      <NameCard s={s} at={b.landC + 0.05} name="CHEF" pay="KNIVES · PAN · BLOWTORCH" col="#2a6fd8" side={1} />

      {/* VS screen */}
      {z === 'vs' ? (
        <>
          <div style={{position: 'absolute', left: 60, top: 1290, fontFamily: heavy, fontWeight: 900, fontSize: 92, color: '#fff', ...stroke(11), transform: `translateX(${(1 - easeOut((s - b.vs - 0.15) / 0.25)) * -900}px) rotate(-6deg) scale(${1 + 0.12 * kick(s, b.ffName, 8)})`}}>FIREFIGHTER</div>
          <div style={{position: 'absolute', right: 120, top: 1420, fontFamily: heavy, fontWeight: 900, fontSize: 120, color: '#fff', ...stroke(12), transform: `translateX(${(1 - easeOut((s - b.vs - 0.4) / 0.25)) * 900}px) rotate(-6deg) scale(${1 + 0.12 * kick(s, b.chefName, 8)})`}}>CHEF</div>
          {s > b.vsSlam ? <div style={{position: 'absolute', left: 0, width: W, top: 640, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 300, lineHeight: 1, color: '#ffe04a', fontStyle: 'italic', letterSpacing: -10, ...stroke(22), textShadow: '0 16px 0 rgba(0,0,0,.5)', transform: `scale(${s - b.vsSlam < 0.08 ? 2.4 - 1.4 * ((s - b.vsSlam) / 0.08) : 1 + 0.05 * Math.sin((s - b.vsSlam) * 6)}) rotate(-8deg)`}}>VS</div> : null}
          {s > b.vs ? <div style={{position: 'absolute', left: 0, width: W, top: 260, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 64, color: '#fff', ...stroke(9), transform: `scale(${pop(b.vs)})`}}>WHO EARNS YOUR TRUST?</div> : null}
        </>
      ) : null}
      {s >= b.fight && s < b.fight + 0.6 ? <Slam s={s} at={b.fight} dur={0.6} text="FIGHT!" col="#ffe04a" size={210} /> : null}

      {hud ? <HealthBars b={b} s={s} /> : null}
      {!loop ? <>
        <Slam s={real} at={b.round1} dur={1.0} text="ROUND 1" sub="THE KITCHEN" col="#ffe04a" />
        <Slam s={real} at={b.clang} dur={0.6} text="CLANG!" col="#ffffff" size={170} y={700} rot={7} />
        <Slam s={real} at={b.round2} dur={1.0} text="ROUND 2" sub="THE ALLEY" col="#ffe04a" />
        <Slam s={real} at={b.round3} dur={1.0} text="ROUND 3" sub="THE ROOF" col="#ffe04a" />
        <Slam s={real} at={b.outT - 0.1} dur={0.9} text="500°F" sub="OVEN-TESTED COAT" col="#ffb04a" size={180} />
        <Slam s={real} at={b.steam} dur={0.9} text="K.O.!" col="#ff6a5c" size={230} />
      </> : null}
      {inAsk ? (
        <div style={{position: 'absolute', top: 420, left: 0, width: W, textAlign: 'center'}}>
          <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 74, color: '#fff', whiteSpace: 'nowrap', ...stroke(9), transform: `scale(${0.7 + 0.3 * pop(b.askStart)})`}}>
            WHO DO YOU TRUST? <span style={{color: '#ffe04a', display: 'inline-block', width: 64, transform: `scale(${1 + 0.35 * Math.exp(-(1 - ((b.askEnd - real) % 1)) * 8)})`}}>{Math.ceil(b.askEnd - real)}</span>
          </div>
          <div style={{display: 'flex', justifyContent: 'center', gap: 40, marginTop: 24}}>
            {[['FIREFIGHTER', '#d8322a', -4], ['CHEF', '#2a6fd8', 4]].map(([n, col, r], k) => (
              <div key={k} style={{background: col as string, border: '7px solid #0b0b10', borderRadius: 18, padding: '10px 26px', fontFamily: heavy, fontWeight: 900, fontSize: 58, color: '#fff', ...stroke(6), transform: `scale(${pop(b.askStart + 0.15 + k * 0.12)}) rotate(${r}deg)`}}>{n as string}</div>
            ))}
          </div>
        </div>
      ) : null}
      {cap ? (
        <div style={{position: 'absolute', top: 1020, left: 140, width: 800, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 0.95, color: cap.hot ? '#ffd23a' : '#fff',
          ...stroke(Math.round(capSize * 0.12)), textShadow: '0 7px 0 rgba(0,0,0,.5)', transform: `scale(${0.6 + 0.4 * spring({frame: f - Math.round(cap.start * FPS) + (cap.start === 0 ? 20 : 0), fps: FPS, config: {damping: 10, stiffness: 260}})})`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {flash > 0.01 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: Math.min(1, flash)}} /> : null}
      {/* no music: voice + foley only */}
      {timing.lines.map((ln, k) => <Sequence key={k} from={Math.round(b.L[k] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {sfx.map(([file, t, v], k) => <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={110}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
