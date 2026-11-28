// "In 15 seconds, this chef gets flattened" (2026-11-28): Chain Reaction #6, the RULEBOOK
// M6 test 2. Fountain's structure (physical chain, card + arrow + timer at frame 0, the
// promised outcome inside the timer, ladder replay, statement kicker) rebuilt in the 3D
// diorama look with the Andrew voice. ONE variable vs the 2D hit: the look.
// Chain: sneeze -> top hat -> balloon seller lets go -> balloons spook pigeons -> dog
// chases them -> knocks the window-washer's ladder -> ladder slams a seesaw -> watermelons
// fly -> scooter swerves -> bumps the cheese cart -> giant cheese flattens the chef.
// DECOY (S4): the slingshot kid fires at the balloons the instant they fly away (loud
// twang, he celebrates) — but he missed. The real start is a SILENT sneeze 0.6 s earlier.
// Original story + characters.
import React from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {CamS, H, Mats, Post, Shot, V, W, camOf, clamp01, easeOut, hash, lerp, makeCam, project, shotCam, smoother, useCanvas, useGradient, vl} from './kit';
import {SkyDome} from './manor';
import {Look, Pose, drawPerson} from './manor-toon';
import {DogPose, drawDog, drawPigeon} from './market-toon';
import {guestLook} from './crowd';
import {
  BENCH, CART, CHEF, CheeseWheel, DOG, GRANDPA, KID, LAD_BASE, LAD_DOWN, LAD_UP, LAMP_HEAD, Ladder, Balloons, Melon,
  SAW, SAW_FLIP, SAW_UP, SELLER, Scooter, Seesaw, Sign, Stick, Street, TWIN, TopHat, WHEEL_ON_CART, WHEEL_R, WIRE_Y, WIRE_Z, FLOWERS, sawPoint, useMarketTex,
} from './market';
import {PX_M} from './toon';
import timing from '../../episodes/chain-cheese.timing.json';
import episode from '../../episodes/chain-cheese.json';

const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
const OL = '#1b1b22';
const PAPER = '#f4f1ea';
const YEL = '#ffd23f';
const RED = '#d6293a';
const GRN = '#2f9a4a';

// ───────────────────────── story clock ─────────────────────────
type TLine = {file: string; duration: number; takeStart: number; pauseBefore: number; words: Array<{text: string; start: number; end: number}>};
const LINES = (timing as unknown as {lines: TLine[]}).lines;
const LEAD = 0.3;
const STARTS: number[] = [];
LINES.reduce((gap, l, i) => { const g = gap + (l.pauseBefore ?? 0); STARTS[i] = LEAD + g + l.takeStart; return g; }, 0);
const lastEnd = (i: number) => STARTS[i] + LINES[i].words[LINES[i].words.length - 1].end;
const wt = (li: number, word: string, nth = 0) => {
  const ws = LINES[li].words.filter((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, '') === word);
  if (!ws[nth]) throw new Error(`no word ${word} in line ${li}`);
  return STARTS[li] + ws[nth].start;
};
export const T = {
  chef0: wt(0, 'chef'), flat0: wt(0, 'flattened'), find: wt(0, 'find'), react: lastEnd(0),
  late: STARTS[1], back: wt(1, 'back'),
  cheese: wt(2, 'cheese'), cart: wt(2, 'cart'), scooter: wt(2, 'scooter'),
  swerved: wt(3, 'swerved'), melons: wt(3, 'watermelons'), launched: wt(3, 'launched'), ladder3: wt(3, 'ladder'),
  dog: wt(4, 'dog'), knocked: wt(4, 'knocked'), chasing: wt(4, 'chasing'), pigeons4: wt(4, 'pigeons'),
  spooked: wt(5, 'spooked'), balloons5: wt(5, 'balloons'),
  sling: wt(6, 'slingshot'), kid: wt(6, 'kid'), nope: wt(6, 'nope'), he: wt(6, 'he'), missed: wt(6, 'missed'),
  hat: wt(7, 'hat'), loose: wt(7, 'loose'), from: wt(7, 'from'), sneeze: wt(7, 'sneeze'),
  one: STARTS[8], ten: wt(8, 'ten'), watched: wt(8, 'watched'), chef8: wt(8, 'chef'),
  bless: wt(9, 'bless'), blessEnd: lastEnd(9),
};
const GAG = T.blessEnd + 0.35; // he sneezes again
export const CHEESE_FRAMES = Math.ceil((GAG + 1.9) * 30);
const P0 = T.late - 15; // chain clock p = 0 here; the chef is flattened at p = 15 ("Too late!")

const P = {sneeze: 1.8, hatHit: 2.7, release: 2.78, fire: 2.42, ping: 2.64, burst: 3.95, swoop: 4.35, bolt: 4.55, ladHit: 5.8, ladTip: 6.1, sawHit: 6.65,
  melLand: 7.3, swerve: 8.9, bump: 9.5, cheeseOff: 10.0, roll0: 10.6, signHit: 13.0, turn: 14.05, flat: 14.8};
// replay: each beat glides the chain clock to `ev` so it lands on word time `at`, then plays at `rate`
type Beat = {s: number; ev: number; at: number; rate: number; dur?: number};
const BEATS: Beat[] = [
  {s: T.late, ev: 15.5, at: T.late, rate: 0.15, dur: 0.01},
  {s: T.back - 0.1, ev: 9.0, at: STARTS[2] + 0.05, rate: 0.5, dur: 0.9},
  {s: STARTS[3] - 0.15, ev: 8.75, at: T.swerved + 0.15, rate: 0.6},
  {s: T.launched - 0.45, ev: P.sawHit, at: T.launched + 0.1, rate: 0.5, dur: 0.4},
  {s: STARTS[4] - 0.15, ev: P.ladHit - 0.05, at: T.knocked, rate: 0.6},
  {s: T.chasing - 0.4, ev: P.bolt, at: T.chasing + 0.05, rate: 0.6, dur: 0.4},
  {s: STARTS[5] - 0.15, ev: P.burst, at: T.spooked + 0.05, rate: 0.45},
  {s: STARTS[6] - 0.15, ev: P.fire, at: T.kid + 0.05, rate: 0.22},
  {s: T.he - 0.45, ev: P.fire + 0.01, at: T.he + 0.1, rate: 0.28, dur: 0.4},
  {s: STARTS[7] - 0.15, ev: P.hatHit - 0.3, at: T.hat + 0.1, rate: 0.4},
  {s: T.from - 0.3, ev: P.sneeze - 0.02, at: T.sneeze + 0.05, rate: 0.22, dur: 0.45},
  {s: STARTS[8] - 0.15, ev: 15.6, at: STARTS[8] + 0.6, rate: 0.0, dur: 0.7},
];
const pAt = (s: number): number => {
  if (s < T.late) return s - P0;
  let prev = 15;
  let out = 15;
  for (let i = 0; i < BEATS.length; i++) {
    const b = BEATS[i];
    if (b.s > s) break;
    const d = b.dur ?? 0.55;
    const p0 = b.ev - b.rate * Math.max(0, b.at - b.s - d);
    const val = (x: number) => (x < b.s + d ? lerp(prev, p0, smoother((x - b.s) / d)) : p0 + b.rate * (x - b.s - d));
    out = val(s);
    const nx = BEATS[i + 1];
    if (nx && nx.s <= s) prev = val(nx.s);
  }
  return Math.max(-6, Math.min(15.8, out));
};

// ───────────────────────── cast ─────────────────────────
const L = {
  grandpa: {skin: '#f2c8a8', hair: '#f4f1ea', hairStyle: 'bald', top: '#5a6a8a', top2: '#f4f1ea', legs: '#3a3346', mustache: '#f4f1ea', belly: true, tie: '#d6293a'} as Look,
  twin: {skin: '#f0c8a8', hair: '#f4f1ea', hairStyle: 'bald', top: '#6a5a8a', top2: '#f4f1ea', legs: '#3a3346', mustache: '#f4f1ea', belly: true, glasses: true} as Look,
  seller: {skin: '#c98e64', hair: '#241726', hairStyle: 'bun', top: '#ff8fbf', top2: '#ffffff', legs: '#ff8fbf', skirt: true, apron: '#fff4e0'} as Look,
  kid: {skin: '#e8b48c', hair: '#6b3e26', hairStyle: 'short', top: '#2f8ad0', top2: '#ffd23f', legs: '#3a4a8a', scale: 0.72} as Look,
  owner: {skin: '#f2d0b4', hair: '#e0a040', hairStyle: 'bob', top: '#3d8a5a', top2: '#ffffff', legs: '#3d8a5a', skirt: true, glasses: true} as Look,
  washer: {skin: '#b9825c', hair: '#3a2a22', hairStyle: 'short', top: '#e08a2f', top2: '#2a2630', legs: '#2f5f9a'} as Look,
  rider: {skin: '#f0d0b8', hair: '#8a2733', hairStyle: 'pony', top: '#d6293a', top2: '#ffffff', legs: '#26242e', scale: 0.95} as Look,
  chef: {skin: '#f0c8a8', hair: '#8a5a3a', hairStyle: 'short', hat: 'chef', top: '#f4f1ea', top2: '#d6293a', legs: '#4a4650', mustache: '#8a5a3a', belly: true, apron: '#ffffff'} as Look,
};

type Actor =
  | {id: string; kind: 'person'; at: THREE.Vector3; look: Look; pose: Pose; roll?: number; sy?: number}
  | {id: string; kind: 'dog'; at: THREE.Vector3; pose: DogPose; phase: number; flip: boolean; glow?: number}
  | {id: string; kind: 'pigeon'; at: THREE.Vector3; phase: number; perched: boolean; flip: boolean};

const track = (p: number, keys: Array<[number, THREE.Vector3]>) => {
  if (p <= keys[0][0]) return {at: keys[0][1].clone(), moving: false, v: V(0, 0, 0)};
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, a] = keys[i];
    const [tb, b] = keys[i + 1];
    if (p < tb) return {at: vl(a, b, smoother((p - ta) / (tb - ta))), moving: a.distanceTo(b) > 0.01, v: b.clone().sub(a)};
  }
  return {at: keys[keys.length - 1][1].clone(), moving: false, v: V(0, 0, 0)};
};
/** world position of a hand drawn at design (hx, hy) on a card standing at `at`, facing `cam` */
export const TILT = 0.7; // cards lean back toward the high camera so people read full height
const handPos = (at: THREE.Vector3, cam: THREE.Vector3, hx: number, hy: number, scale = 1) => {
  const yaw = Math.atan2(cam.x - at.x, cam.z - at.z);
  const dx = (hx - 300) * scale * PX_M;
  const dy = (975 - hy) * scale * PX_M;
  const up = dy * Math.cos(TILT);
  const back = dy * Math.sin(TILT);
  return V(at.x + Math.cos(yaw) * dx - Math.sin(yaw) * back, at.y + up, at.z - Math.sin(yaw) * dx - Math.cos(yaw) * back);
};
const arc = (a: THREE.Vector3, b: THREE.Vector3, k: number, h: number) => { const q = vl(a, b, k); q.y += Math.sin(clamp01(k) * Math.PI) * h; return q; };

// ───────────────────────── the crowd (pure functions of p) ─────────────────────────
type Walker = {id: number; look: Look; a: THREE.Vector3; b: THREE.Vector3; per: number; off: number};
const WALKERS: Walker[] = [];
{
  const add = (a: THREE.Vector3, b: THREE.Vector3, per: number) => { const id = WALKERS.length; WALKERS.push({id, look: guestLook(id + 60), a, b, per, off: hash(id, 4) * per}); };
  // right sidewalk, left sidewalk, back walk, bottom crossing
  add(V(2.6, 0, -3.7), V(2.6, 0, 1.6), 9); add(V(2.65, 0, 1.5), V(2.65, 0, -3.4), 10); add(V(2.6, 0, -6.9), V(2.6, 0, -5.9), 6);
  add(V(-2.6, 0, -2.3), V(-2.6, 0, -0.6), 7); add(V(-2.65, 0, -0.9), V(-2.65, 0, -2.4), 8);
  add(V(0.7, 0, -7.85), V(3.0, 0, -7.85), 12); add(V(3.0, 0, -8.05), V(1.1, 0, -8.05), 9);
  add(V(-2.3, 0, 2.55), V(2.6, 0, 2.55), 8); add(V(2.4, 0, 2.85), V(-2.0, 0, 2.85), 9);
  add(V(2.0, 0, -7.8), V(3.0, 0, -6.6), 7);
  add(V(-2.0, 0, 3.4), V(2.0, 0, 3.4), 10); add(V(1.6, 0, 4.6), V(-1.8, 0, 4.6), 11); add(V(-2.6, 0, 2.6), V(-2.6, 0, 5.6), 8); add(V(2.6, 0, 5.4), V(2.6, 0, 2.4), 9);
}
const STANDERS: Array<{look: Look; at: THREE.Vector3; pose: Pose}> = [
  {look: guestLook(80), at: V(2.6, 0, -2.45), pose: {arms: 'hold', face: 'happy', eye: 1}},
  {look: guestLook(81), at: V(-2.6, 0, -1.1), pose: {arms: 'hips', face: 'neutral', eye: -1}},
  {look: guestLook(82), at: V(2.55, 0, 0.6), pose: {arms: 'point', dir: 1, face: 'happy'}},
  {look: guestLook(83), at: V(-2.85, 0, -5.55), pose: {arms: 'drink', face: 'happy', sit: true}},
  {look: guestLook(84), at: V(1.9, 0, -7.6), pose: {arms: 'hold', face: 'neutral', eye: -1}},
  {look: guestLook(85), at: V(0.9, 0, 1.75), pose: {arms: 'hold', face: 'happy', eye: -1}},
];
const walkerAt = (w: Walker, p: number) => {
  const u = ((p + 6 + w.off) % w.per) / w.per; // 0..1 there-and-back
  const k = u < 0.5 ? smoother(u * 2) : smoother((1 - u) * 2);
  return {at: vl(w.a, w.b, k), walk: (p + w.off) * 10};
};

// ───────────────────────── the chain: everything is a function of p ─────────────────────────
const PERCH = [0.9, 1.3, 1.75, 2.15, 2.6, 3.0];
const MEL_REST = [0.5, 0.75, 1.0];
const MEL_LAND = [V(-0.15, 0.22, -2.55), V(0.45, 0.22, -2.35), V(1.05, 0.22, -2.65)];
const MEL_STOP = [V(-0.15, 0.22, -0.95), V(0.45, 0.22, -0.7), V(1.0, 0.22, -1.05)];
const SCOOT = [V(0.75, 0, 3.6), V(0.75, 0, -0.25), V(1.3, 0, -1.05)];
const CHEESE_START = V(CART.x - 0.1, WHEEL_R, CART.z + 0.75);
const CHEESE_END = V(CHEF.x, WHEEL_R, CHEF.z);
const CHEESE_REST = V(CHEF.x + 0.25, 0.22, CHEF.z + 0.45);
const cheeseYaw = Math.atan2(CHEESE_END.x - CHEESE_START.x, CHEESE_END.z - CHEESE_START.z);
const rollK = (p: number) => { const u = clamp01((p - P.roll0) / (P.flat - P.roll0)); return u * u * (1.6 - 0.6 * u); }; // speeds up

type ChainState = {
  actors: Actor[]; hat: {p: THREE.Vector3; rot: [number, number, number]} | null; balloon: {anchor: THREE.Vector3; spread: number} | null;
  pebble: THREE.Vector3 | null; ping: number; puff: number; lad: number; saw: number; melons: Array<{p: THREE.Vector3; rot: number}>;
  scooter: {p: THREE.Vector3; yaw: number; tilt: number}; cheese: {p: THREE.Vector3; yaw: number; roll: number; lean: number}; sign: number; flat: number; cartShake: number;
  petals: number;
};
const chain = (p: number, cam: THREE.Vector3): ChainState => {
  const A: Actor[] = [];
  // grandpa: reads -> "ahh..." -> SNEEZE (hat flies) -> hand on head
  let gRoll = 0;
  let gPose: Pose = {arms: 'read', prop: 'newspaper', face: 'neutral', eye: -0.3, sit: true};
  if (p >= P.sneeze - 0.9 && p < P.sneeze) { const k = clamp01((p - P.sneeze + 0.9) / 0.9); gPose = {arms: 'read', prop: 'newspaper', face: 'ahh', sit: true}; gRoll = -0.2 * k * k; }
  else if (p >= P.sneeze && p < P.sneeze + 0.5) { gPose = {arms: 'sneeze', prop: 'newspaper', face: 'sneeze', sit: true}; gRoll = lerp(-0.2, 0, clamp01((p - P.sneeze) / 0.08)) + 0.24 * Math.sin(clamp01((p - P.sneeze) / 0.45) * Math.PI); }
  else if (p >= P.sneeze + 0.5 && p < 4.4) gPose = {arms: 'wipe', face: 'worried', eye: 1, sit: true};
  else if (p >= 4.4) gPose = {arms: 'read', prop: 'newspaper', face: 'neutral', eye: 0.4, sit: true};
  A.push({id: 'grandpa', kind: 'person', at: GRANDPA, look: L.grandpa, pose: gPose, roll: gRoll});
  // lookalike grandpa (never sneezes)
  A.push({id: 'twin', kind: 'person', at: TWIN, look: L.twin, pose: {arms: 'read', prop: 'newspaper', face: 'neutral', eye: -0.5, sit: true}});
  // the top hat: on his head, then flies into the balloon seller's hand, then drops
  const head = handPos(GRANDPA, cam, 300, 352);
  const sHand = handPos(SELLER, cam, 460, 250);
  let hat: ChainState['hat'] = {p: head.clone().add(V(0, gRoll * -0.4, gRoll * 0.6)), rot: [gRoll, 0, 0]};
  if (p >= P.sneeze + 0.02 && p < P.hatHit) { const k = (p - P.sneeze - 0.02) / (P.hatHit - P.sneeze - 0.02); hat = {p: arc(head, sHand, k, 0.7), rot: [k * 7, 0, k * 3]}; }
  else if (p >= P.hatHit) { const k = clamp01((p - P.hatHit) / 0.4); const land = V(SELLER.x + 0.45, 0.02, SELLER.z + 0.45); hat = {p: arc(sHand, land, easeOut(k), 0.25), rot: [5.5 + k * 1.2, 0, 2.5 + k * 0.8]}; if (k >= 1) hat.rot = [0, 0.6, 0]; }
  // balloon seller
  let sPose: Pose = {arms: 'balloon', face: 'happy', eye: -0.4};
  if (p >= P.hatHit - 0.02 && p < P.hatHit + 0.33) sPose = {arms: 'up', face: 'shock', eye: 0};
  else if (p >= P.hatHit + 0.33 && p < 3.8) sPose = {arms: 'cheer', face: 'shock', eye: 1};
  else if (p >= 3.8) sPose = {arms: 'hips', face: 'worried', eye: 1};
  A.push({id: 'seller', kind: 'person', at: SELLER, look: L.seller, pose: sPose});
  // balloons: in her hand, released, rise into the pigeons on the wire, then float away
  let balloon: ChainState['balloon'] = {anchor: sHand, spread: 0};
  if (p >= P.release) {
    const k1 = clamp01((p - P.release) / (P.burst - P.release));
    const wireA = V(1.6, WIRE_Y - 1.1, WIRE_Z + 0.15);
    let an = vl(sHand, wireA, smoother(k1));
    an.x += Math.sin(k1 * Math.PI) * -0.25;
    if (p > P.burst) { const k2 = clamp01((p - P.burst) / 3.5); an = vl(wireA, V(3.0, 8.5, -8.6), k2 * k2); }
    balloon = {anchor: an, spread: Math.min(1, (p - P.release) * 1.4)};
  }
  // the slingshot kid (DECOY): aims from the start, twangs at P.fire, celebrates, reloads
  let kPose: Pose = {arms: 'aim', prop: 'slingshot', face: 'sly', eye: -1};
  if (p >= P.fire && p < P.fire + 0.3) kPose = {arms: 'fire', prop: 'slingshot', face: 'happy', eye: -1};
  else if (p >= P.fire + 0.3 && p < 4.6) kPose = {arms: 'cheer', face: 'happy', eye: -0.5};
  else if (p >= 4.6) kPose = {arms: 'aim', prop: 'slingshot', face: 'sly', eye: 1};
  A.push({id: 'kid', kind: 'person', at: KID, look: L.kid, pose: kPose});
  let pebble: THREE.Vector3 | null = null;
  const kHand = handPos(KID, cam, 90, 280, 0.72);
  if (p >= P.fire && p < P.ping) pebble = vl(kHand, LAMP_HEAD.clone().add(V(0.15, 0, 0.2)), (p - P.fire) / (P.ping - P.fire));
  const ping = p >= P.ping && p < P.ping + 0.35 ? 1 - (p - P.ping) / 0.35 : 0;
  // pigeons: perched -> burst at the balloons -> swoop past the dog -> low across the street -> away over the roofs
  PERCH.forEach((x, i) => {
    const perch = V(x, WIRE_Y + 0.02, WIRE_Z + 0.02);
    const t0 = P.burst + i * 0.06;
    if (p < t0) { A.push({id: `pg${i}`, kind: 'pigeon', at: perch.clone().add(V(0, Math.abs(Math.sin(p * 3 + i)) * 0.04, 0)), phase: 0, perched: true, flip: i % 2 === 1}); return; }
    const dog = V(DOG.x - 0.2 + i * 0.12, 1.0 + (i % 3) * 0.18, DOG.z + 0.25 - i * 0.08);
    const low = V(-2.7 + (i % 3) * 0.3, 1.6 + (i % 2) * 0.4, -3.9 - (i % 3) * 0.25);
    const away = V(-5.5 + i * 0.4, 7.0, -5.0 - i * 0.3);
    const tr = track(p, [[t0, perch], [P.swoop + i * 0.05, dog], [5.15 + i * 0.07, low], [6.6 + i * 0.1, away]]);
    A.push({id: `pg${i}`, kind: 'pigeon', at: tr.at, phase: p * 9 + i, perched: false, flip: tr.v.x < 0});
  });
  // dog: dozing -> jumps up barking -> chases the pigeons left -> runs through the ladder -> barks up at them
  {
    const hit = V(LAD_BASE.x + 0.25, 0, LAD_BASE.z + 0.15);
    const tr = track(p, [[P.bolt, DOG], [P.ladHit, hit], [6.0, V(-3.0, 0, -3.7)]]);
    let pose: DogPose = 'lie';
    if (p >= P.swoop - 0.05 && p < P.bolt) pose = 'bark';
    else if (p >= P.bolt && p < 6.0) pose = 'run';
    else if (p >= 6.0) pose = 'bark';
    A.push({id: 'dog', kind: 'dog', at: tr.at, pose, phase: p * 16, flip: p >= P.swoop - 0.05});
  }
  A.push({id: 'owner', kind: 'person', at: BENCH.clone().add(V(-0.05, 0, 0.05)), look: L.owner, pose: p >= P.bolt && p < 6.5 ? {arms: 'up', face: 'shock', sit: true, eye: -1} : {arms: 'hold', face: 'happy', sit: true, eye: -1}});
  // ladder: leaning -> wobbles when the dog hits it -> topples onto the seesaw
  let lad = LAD_UP;
  if (p >= P.ladHit && p < P.ladTip) lad = LAD_UP + Math.sin((p - P.ladHit) * 30) * 0.06 * (1 - (p - P.ladHit) / (P.ladTip - P.ladHit) * 0.5);
  else if (p >= P.ladTip && p < P.sawHit) { const k = (p - P.ladTip) / (P.sawHit - P.ladTip); lad = lerp(LAD_UP, LAD_DOWN, k * k); }
  else if (p >= P.sawHit) lad = LAD_DOWN + Math.sin((p - P.sawHit) * 25) * 0.03 * Math.max(0, 1 - (p - P.sawHit) * 3);
  // window washer: scrubbing on the ladder -> shock -> left hanging from the window sill
  {
    const d = 2.75;
    const onLad = V(LAD_BASE.x - Math.sin(lad) * d + 0.05, Math.cos(lad) * d, LAD_BASE.z + 0.32);
    let at = onLad;
    let pose: Pose = {arms: 'wash', prop: 'squeegee', face: 'happy', eye: -1};
    if (p >= P.ladHit && p < P.ladTip) pose = {arms: 'up', face: 'shock'};
    else if (p >= P.ladTip) { at = V(-3.3, 1.72, LAD_BASE.z + 0.34); pose = {arms: 'cheer', face: 'shock', walk: Math.sin(p * 6) * 0.6}; }
    A.push({id: 'washer', kind: 'person', at, look: L.washer, pose});
  }
  // seesaw flips when the ladder lands; melons launch, land, roll toward the scooter
  const saw = p < P.sawHit ? SAW_UP : lerp(SAW_UP, SAW_FLIP, easeOut((p - P.sawHit) / 0.12));
  const melons = MEL_REST.map((k, i) => {
    const rest = sawPoint(saw, k, 0.24).add(V(0, 0, (i - 1) * 0.12));
    const t0 = P.sawHit + 0.08;
    const tl = P.melLand + i * 0.08;
    if (p < t0) return {p: rest, rot: 0};
    if (p < tl) { const k2 = (p - t0) / (tl - t0); return {p: arc(sawPoint(SAW_UP, k, 0.24).add(V(0, 0, (i - 1) * 0.12)), MEL_LAND[i], k2, 2.4 - i * 0.25), rot: k2 * 6}; }
    const k3 = clamp01((p - tl) / (P.swerve - tl + 0.15));
    const e = 1 - (1 - k3) * (1 - k3);
    const q = vl(MEL_LAND[i], MEL_STOP[i], e);
    q.y += Math.abs(Math.sin(k3 * 6)) * 0.12 * (1 - k3);
    return {p: q, rot: 6 + e * MEL_LAND[i].distanceTo(MEL_STOP[i]) / 0.24};
  });
  // scooter rides up the street -> swerves around the melons -> bumps the cart; rider lands in the flowers
  let scooter = {p: SCOOT[0].clone(), yaw: Math.PI, tilt: 0};
  let rAt = SCOOT[0].clone().add(V(0, 0.2, 0));
  let rPose: Pose = {arms: 'ride', face: 'happy', eye: -1};
  const sStart = 6.9;
  if (p >= sStart && p < P.swerve) { const k = (p - sStart) / (P.swerve - sStart); scooter.p = vl(SCOOT[0], SCOOT[1], k); }
  else if (p >= P.swerve && p < P.bump) { const k = (p - P.swerve) / (P.bump - P.swerve); scooter = {p: vl(SCOOT[1], SCOOT[2], smoother(k)), yaw: Math.PI - 0.95 * Math.sin(k * Math.PI * 0.6), tilt: -0.3 * Math.sin(k * Math.PI)}; rPose = {arms: 'ride', face: 'shock'}; }
  else if (p >= P.bump) { const k = clamp01((p - P.bump) / 0.3); scooter = {p: vl(SCOOT[2], SCOOT[2].clone().add(V(-0.4, 0, 0.5)), easeOut(k)), yaw: Math.PI - 0.6 - k * 1.2, tilt: -1.45 * easeOut(k)}; }
  if (p < P.bump) rAt = scooter.p.clone().add(V(0, 0.2, 0));
  else { const k = clamp01((p - P.bump) / 0.55); rAt = arc(SCOOT[2].clone().add(V(0, 0.2, 0)), V(FLOWERS.x - 0.1, 0.55, FLOWERS.z + 0.3), k, 1.2); rPose = k < 1 ? {arms: 'up', face: 'shock'} : {arms: 'up', face: 'dizzy', sit: true}; }
  A.push({id: 'rider', kind: 'person', at: rAt, look: L.rider, pose: rPose, roll: p >= P.bump && p < P.bump + 0.55 ? -(p - P.bump) * 3 : 0});
  const petals = p >= P.bump + 0.5 ? clamp01((p - P.bump - 0.5) / 0.8) : 0;
  const cartShake = p >= P.bump && p < P.bump + 0.5 ? Math.sin((p - P.bump) * 40) * 0.04 * (1 - (p - P.bump) / 0.5) : 0;
  // the giant cheese: wobbles on the cart -> drops off the front -> rolls, speeding up -> flattens the chef -> settles
  let cheese = {p: WHEEL_ON_CART.clone().add(V(0, 0, 0)), yaw: 0, roll: 0, lean: 0};
  if (p >= P.bump && p < P.cheeseOff) cheese.lean = Math.sin((p - P.bump) * 22) * 0.12;
  else if (p >= P.cheeseOff && p < P.roll0) { const k = (p - P.cheeseOff) / (P.roll0 - P.cheeseOff); const q = vl(WHEEL_ON_CART, CHEESE_START, k); q.y = lerp(WHEEL_ON_CART.y, WHEEL_R, k * k) + (k > 0.8 ? Math.sin((k - 0.8) * 5 * Math.PI) * 0.12 : 0); cheese = {p: q, yaw: lerp(0, cheeseYaw, k), roll: k * 2, lean: 0}; }
  else if (p >= P.roll0 && p < P.flat + 0.05) { const k = rollK(p); const q = vl(CHEESE_START, CHEESE_END, k); cheese = {p: q, yaw: cheeseYaw, roll: 2 + (k * CHEESE_START.distanceTo(CHEESE_END)) / WHEEL_R, lean: Math.sin(p * 9) * 0.05}; }
  else if (p >= P.flat + 0.05) { const k = clamp01((p - P.flat - 0.05) / 0.35); const q = vl(CHEESE_END, CHEESE_REST, easeOut(k)); const lean = easeOut(k) * (Math.PI / 2); q.y = lerp(WHEEL_R, 0.21, easeOut(k)); cheese = {p: q, yaw: cheeseYaw + k * 0.8, roll: 2 + CHEESE_START.distanceTo(CHEESE_END) / WHEEL_R + k * 1.5, lean}; }
  const sign = p >= P.signHit ? easeOut((p - P.signHit) / 0.3) : 0;
  // the chef: stirring his soup, back to the street -> turns -> FLAT
  let cPose: Pose = {arms: 'stir', prop: 'ladle', face: 'happy', eye: 1, phase: p};
  if (p >= P.turn && p < P.flat) cPose = {arms: 'up', face: 'shock', eye: 1};
  const flat = p >= P.flat ? clamp01((p - P.flat) / 0.1) : 0;
  if (flat < 1) A.push({id: 'chef', kind: 'person', at: CHEF, look: L.chef, pose: cPose, sy: 1 - flat * 0.85});
  // crowd
  for (const w of WALKERS) { const r = walkerAt(w, p); A.push({id: `w${w.id}`, kind: 'person', at: r.at, look: w.look, pose: {face: 'happy', walk: r.walk, eye: hash(w.id, 9) > 0.5 ? 1 : -1}}); }
  STANDERS.forEach((st, i) => A.push({id: `st${i}`, kind: 'person', at: st.at, look: st.look, pose: st.pose}));
  const puff = p >= P.sneeze && p < P.sneeze + 1.1 ? (p - P.sneeze) / 1.1 : 0;
  return {actors: A, hat, balloon, pebble, ping, puff, lad, saw, melons, scooter, cheese, sign, flat, cartShake, petals};
};

// ───────────────────────── camera ─────────────────────────
const C = camOf;
const WIDE_LOOK = V(0.0, 0.0, -4.0);
const WIDE: CamS = C(V(0.0, 28.1, 9.1), WIDE_LOOK, 32.6, WIDE_LOOK, 0.0);
/** high-angle close shot on a link (keeps the diorama view): target, distance, fov */
const hi = (x: number, y: number, z: number, dist = 10, fov = 30): CamS => C(V(x, y + dist * 0.82, z + dist * 0.57), V(x, y, z), fov, V(x, y, z), 1.6);
const SHOTS: Shot[] = [
  {t: 0, cut: true, cam: (s) => { const k = smoother(s / Math.max(1, T.find)); return C(vl(V(0, 29.3, 9.7), WIDE.pos, k), WIDE_LOOK, lerp(33.8, 32.6, k), WIDE_LOOK, 0); }},
  {t: T.find, dur: 0.3, ease: 'smooth', cam: WIDE},
  {t: T.late - 0.05, dur: 0.45, ease: 'out', cam: hi(CHEF.x + 0.4, 0.2, CHEF.z + 0.2, 14.8)},
  {t: T.back - 0.1, dur: 0.6, ease: 'smooth', cam: hi(1.3, 0.5, -0.8, 18.5)},
  {t: STARTS[3] - 0.15, dur: 0.45, ease: 'out', cam: hi(0.8, 0.3, -1.2, 18.5)},
  {t: T.launched - 0.45, dur: 0.4, ease: 'out', cam: hi(-1.3, 0.9, -3.7, 18.5)},
  {t: STARTS[4] - 0.15, dur: 0.4, ease: 'out', cam: hi(-1.9, 1.0, -4.0, 17.6)},
  {t: T.chasing - 0.4, dur: 0.4, ease: 'out', cam: hi(1.0, 0.8, -4.4, 20.4)},
  {t: STARTS[5] - 0.15, dur: 0.45, ease: 'out', cam: hi(1.0, 2.4, -5.9, 18.5)},
  {t: STARTS[6] - 0.15, dur: 0.45, ease: 'out', cam: hi(-0.3, 1.3, -6.4, 17.6)},
  {t: STARTS[7] - 0.15, dur: 0.45, ease: 'out', cam: hi(-1.85, 1.2, -7.1, 15.7)},
  {t: T.from - 0.3, dur: 0.5, ease: 'out', cam: hi(GRANDPA.x + 0.2, 1.1, GRANDPA.z + 0.1, 11.5)},
  {t: STARTS[8] - 0.15, dur: 0.7, ease: 'smooth', cam: WIDE},
  {t: T.bless - 0.25, dur: 0.45, ease: 'out', cam: hi(GRANDPA.x + 0.35, 1.1, GRANDPA.z + 0.1, 12.2)},
];

// ───────────────────────── 3D scene ─────────────────────────
const ActorCard: React.FC<{a: Actor; camPos: THREE.Vector3; glow: number}> = ({a, camPos, glow}) => {
  const cv = useCanvas(600, 1000);
  const last = React.useRef('');
  let key = '';
  if (a.kind === 'person') {
    const ps = a.pose;
    const wq = ps.walk === undefined ? -1 : Math.round(ps.walk / (Math.PI / 3)) % 6;
    key = JSON.stringify([a.id, ps.arms, ps.prop, ps.face, ps.dir, ps.sit, Math.round((ps.eye ?? 0) * 2), wq, ps.phase === undefined ? -1 : Math.round(ps.phase * 20), Math.round(glow * 20)]);
  } else if (a.kind === 'dog') key = JSON.stringify([a.id, a.pose, a.flip, a.pose === 'run' ? Math.round(a.phase / (Math.PI / 3)) % 6 : 0, Math.round(glow * 20)]);
  else key = JSON.stringify([a.id, a.perched, a.flip, a.perched ? 0 : Math.round(a.phase / (Math.PI / 4)) % 8]);
  if (key !== last.current) {
    if (a.kind === 'person') {
      const ps = a.pose;
      const wq = ps.walk === undefined ? undefined : Math.round(ps.walk / (Math.PI / 3)) * (Math.PI / 3);
      const pq = ps.phase === undefined ? undefined : Math.round(ps.phase * 20) / 20;
      drawPerson(cv.ctx, a.look, {...ps, walk: wq, phase: pq, glow, tint: YEL});
    } else if (a.kind === 'dog') drawDog(cv.ctx, {pose: a.pose, phase: Math.round(a.phase / (Math.PI / 3)) * (Math.PI / 3), flip: a.flip, glow});
    else drawPigeon(cv.ctx, {phase: Math.round(a.phase / (Math.PI / 4)) * (Math.PI / 4), perched: a.perched, flip: a.flip});
    cv.t.needsUpdate = true;
    last.current = key;
  }
  const sc = a.kind === 'pigeon' ? 0.42 : a.kind === 'dog' ? 0.95 : 1;
  const w = 600 * sc * PX_M;
  const h = 1000 * sc * PX_M;
  const sole = a.kind === 'pigeon' ? h / 2 : 25 * sc * PX_M;
  const yaw = Math.atan2(camPos.x - a.at.x, camPos.z - a.at.z);
  const roll = a.kind === 'person' ? a.roll ?? 0 : 0;
  const sy = a.kind === 'person' ? a.sy ?? 1 : 1;
  const setLayer = (o: THREE.Object3D | null) => { if (o) o.layers.set(1); };
  const grounded = a.at.y < 0.05;
  return (
    <>
      {grounded ? (
        <mesh ref={setLayer} position={[a.at.x, 0.016, a.at.z]} rotation={[-Math.PI / 2, 0, 0]} scale={a.kind === 'dog' ? [0.42, 0.2, 1] : [0.3, 0.15, 1]}>
          <circleGeometry args={[1, 24]} /><meshBasicMaterial color="#2a1a10" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ) : null}
      <group position={[a.at.x, a.at.y, a.at.z]} rotation={new THREE.Euler(-TILT, yaw, roll, 'YXZ')} scale={[1 + (1 - sy) * 0.6, sy, 1]}>
        <mesh ref={setLayer} position={[0, h / 2 - sole, 0]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial map={cv.t} color="#fff8ee" alphaTest={0.5} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </>
  );
};
/** the flattened chef: a pancake on the cobbles */
const Pancake: React.FC<{k: number}> = ({k}) => {
  const cv = useCanvas(600, 1000);
  React.useMemo(() => { drawPerson(cv.ctx, L.chef, {arms: 'up', face: 'dizzy'}); cv.t.needsUpdate = true; }, [cv]);
  if (k <= 0) return null;
  return (
    <mesh ref={(o: THREE.Object3D | null) => { if (o) o.layers.set(1); }} position={[CHEF.x + 0.15, 0.03, CHEF.z + 0.45]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} scale={[1.6, 0.8, 1]}>
      <planeGeometry args={[600 * PX_M, 1000 * PX_M]} />
      <meshBasicMaterial map={cv.t} color="#fff8ee" alphaTest={0.5} />
    </mesh>
  );
};
/** the sneeze: a big cartoon blast cloud shooting sideways (C5: big moving body, travels far) */
const Puff: React.FC<{at: THREE.Vector3; k: number; dir: number}> = ({at, k, dir}) => (k <= 0 || k >= 1 ? null : (
  <group>
    {Array.from({length: 16}).map((_, i) => {
      const u = i / 15; // 0 = near his face, 1 = blast front
      const e = easeOut(Math.min(1, k * 1.6));
      const along = 0.25 + e * (0.4 + u * 2.1);
      const fan = (hash(i, 7) - 0.5) * (0.3 + u * 1.2) * e;
      const r = (0.16 + u * 0.22) * (0.6 + e * 0.6) * (1 - k * 0.35);
      return (
        <mesh key={i} position={[at.x + dir * along, at.y + fan * 0.55 + u * 0.15, at.z + 0.25 + fan * 0.5]}>
          <sphereGeometry args={[r, 12, 10]} /><meshToonMaterial color="#ffffff" transparent opacity={Math.min(1, (1 - k) * 1.6)} />
        </mesh>
      );
    })}
  </group>
));
const Scene: React.FC<{s: number; c: CamS; st: ChainState; glow: Record<string, number>; propGlow: Record<string, number>}> = ({s, c, st, glow, propGlow}) => {
  const {camera, scene} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.copy(c.pos);
  cam.fov = c.fov;
  cam.near = 0.05;
  cam.far = 60; // must match the post pass's depth linearisation
  cam.lookAt(c.look);
  cam.updateProjectionMatrix();
  const tex = useMarketTex();
  const grad = useGradient();
  const mats = React.useMemo<Mats>(() => {
    const cache = new Map<string, THREE.MeshToonMaterial>();
    return {toon: (color, map) => {
      const key = color + (map ? map.uuid : '');
      if (!cache.has(key)) cache.set(key, new THREE.MeshToonMaterial({color, map, gradientMap: grad}));
      return cache.get(key)!;
    }};
  }, [grad]);
  scene.background = new THREE.Color('#8fd0f4');
  scene.fog = null;
  const gHead = handPos(GRANDPA, c.pos, 330, 470);
  return (
    <>
      <SkyDome top="#5fb4ec" bottom="#d8f0ff" at={c.pos} />
      <hemisphereLight args={['#fff6e6', '#8a7a68', 1.25]} />
      <directionalLight position={[-9, 18, 9]} color="#fff2d8" intensity={2.1}
        castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-0.0008} />
      <Street m={mats} tex={tex} />
      <Ladder ang={st.lad} m={mats} glow={propGlow.ladder ?? 0} />
      <Seesaw ang={st.saw} m={mats} />
      {st.melons.map((mm, i) => <Melon key={i} p={mm.p} rot={mm.rot} tex={tex} />)}
      <Scooter p={st.scooter.p} yaw={st.scooter.yaw} tilt={st.scooter.tilt} m={mats} />
      <CheeseWheel p={st.cheese.p} yaw={st.cheese.yaw} roll={st.cheese.roll} lean={st.cheese.lean} tex={tex} glow={propGlow.cheese ?? 0} />
      <Sign fall={st.sign} m={mats} />
      {st.hat ? <TopHat p={st.hat.p} rot={st.hat.rot} m={mats} glow={propGlow.hat ?? 0} /> : null}
      {st.balloon ? <Balloons anchor={st.balloon.anchor} s={s} spread={st.balloon.spread} m={mats} pop={propGlow.balloons ?? 0} /> : null}
      {st.pebble ? (
        <>
          <mesh position={st.pebble}><sphereGeometry args={[0.07, 10, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <Stick a={st.pebble} b={vl(handPos(KID, c.pos, 90, 280, 0.72), st.pebble, 0.55)} r={0.025} m={new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.7})} shadow={false} />
        </>
      ) : null}
      {st.ping > 0 ? <mesh position={LAMP_HEAD}><sphereGeometry args={[0.16 * st.ping + 0.06, 12, 10]} /><meshBasicMaterial color="#fff27a" transparent opacity={st.ping} /></mesh> : null}
      <Puff at={gHead} k={st.puff} dir={1} />
      {st.petals > 0 && st.petals < 1 ? Array.from({length: 12}).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const r = easeOut(st.petals) * 1.0;
        return <mesh key={i} position={[FLOWERS.x + Math.cos(a) * r, 0.9 + Math.sin(st.petals * Math.PI) * 0.8 + Math.sin(a) * 0.2, FLOWERS.z + Math.sin(a) * r * 0.6]}><sphereGeometry args={[0.07, 8, 6]} /><meshToonMaterial color={['#e04a5a', '#ffd23f', '#ff8fbf'][i % 3]} /></mesh>;
      }) : null}
      <Pancake k={st.flat >= 1 ? 1 : 0} />
      {st.actors.map((a) => <ActorCard key={a.id} a={a} camPos={c.pos} glow={glow[a.id] ?? 0} />)}
      <Post focus={c.focus.distanceTo(c.pos)} coc={c.coc} />
    </>
  );
};

// ───────────────────────── overlays ─────────────────────────
const pop = (frame: number, at: number, fps: number) => spring({frame: frame - Math.round(at * fps), fps, config: {damping: 10, stiffness: 220}});
const Tag: React.FC<{x: number; y: number; k?: number; bg?: string; fg?: string; border?: string; size?: number; rot?: number; children: React.ReactNode}> = ({x, y, k = 1, bg = OL, fg = '#fff', border = OL, size = 46, rot = 0, children}) => (k <= 0.01 ? null : (
  <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${k})`, fontFamily: heavy, fontWeight: 900, fontSize: size, lineHeight: 1.05, textAlign: 'center',
    background: bg, color: fg, border: `6px solid ${border}`, borderRadius: 18, padding: '6px 22px', whiteSpace: 'nowrap', boxShadow: '0 8px 0 rgba(0,0,0,.3)'}}>{children}</div>
));
const Arrow: React.FC<{x: number; y: number; k: number; t: number}> = ({x, y, k, t}) => (k <= 0.01 ? null : (
  <svg width={130} height={180} style={{position: 'absolute', left: x - 65, top: y - 180 + Math.sin(t * 7) * 10, transform: `scale(${k})`, transformOrigin: '65px 180px', overflow: 'visible'}}>
    <path d="M65 170 L18 106 L46 106 L46 10 L84 10 L84 106 L112 106 Z" fill={YEL} stroke={OL} strokeWidth={10} strokeLinejoin="round" />
  </svg>
));
const clampX = (x: number) => Math.min(900, Math.max(180, x));

export const Cheese: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const c = shotCam(SHOTS, s);
  const pc = makeCam(c);
  const at = (v: THREE.Vector3) => project(pc, v);
  const ok = (q: {x: number; y: number}) => q.x > 60 && q.x < W - 60 && q.y > 240 && q.y < 1700;
  const p = pAt(s);
  const dp = p - pAt(s - 1 / fps);
  const st = chain(p, c.pos);
  // the gag: he sneezes again at the very end, and his lookalike's... no, his OWN newspaper flies
  if (s >= GAG) {
    const g = st.actors.find((a) => a.id === 'grandpa');
    const k = s - GAG;
    if (g && g.kind === 'person') { g.pose = (k < 0.5 ? {arms: 'sneeze', face: 'sneeze', sit: true} : {arms: 'wipe', face: 'worried', eye: 1, sit: true}) as Pose; g.roll = 0.16 * Math.sin(clamp01(k / 0.45) * Math.PI); }
    st.puff = k < 1.1 ? k / 1.1 : 0;
  }
  const glow: Record<string, number> = {};
  const propGlow: Record<string, number> = {};
  const g = (id: string, from: number, to: number) => { if (s >= from && s < to) glow[id] = 0.35 * clamp01((s - from) / 0.25); };
  g('rider', T.scooter, STARTS[3] - 0.15);
  g('dog', T.dog, T.chasing - 0.4);
  g('kid', T.kid, T.nope);
  g('seller', T.loose - 0.2, T.from - 0.3);
  g('grandpa', T.sneeze - 0.1, STARTS[8] - 0.15);
  if (s >= T.cheese && s < STARTS[3] - 0.15) propGlow.cheese = 0.6;
  if (s >= T.ladder3 - 0.1 && s < STARTS[4] + 1.4) propGlow.ladder = 1;
  if (s >= T.hat && s < T.from) propGlow.hat = 0.25;

  const ov: React.ReactNode[] = [];
  const inWin = s >= T.react && s < T.late;
  // ── hook + find window: arrow + promise on the chef, task card + timer ──
  if (s < T.late) {
    const q = at(V(CHEF.x, 2.15, CHEF.z));
    ov.push(<Arrow key="arr" x={q.x} y={q.y} k={Math.max(0.6, pop(frame, 0.35, fps))} t={s} />);
    if (s >= T.flat0 - 0.1 && s < T.react + 2.0) ov.push(<Tag key="prom" x={clampX(q.x + 300)} y={q.y + 110} k={pop(frame, T.flat0 - 0.1, fps)} bg={PAPER} fg={OL} size={40} rot={-3}>GETS FLATTENED</Tag>);
    const left = s < T.react ? 15 : Math.max(0, T.late - s);
    const n = Math.ceil(left - 0.001);
    const hot = s >= T.react && left < 3.5;
    ov.push(
      <div key="timer" style={{position: 'absolute', left: 540, top: 300, transform: `translate(-50%,-50%) scale(${hot ? 1 + 0.06 * Math.sin(s * 20) : 1})`, display: 'flex', alignItems: 'center', gap: 18,
        background: hot ? RED : OL, border: `6px solid ${PAPER}`, borderRadius: 999, padding: '8px 34px 8px 26px', boxShadow: '0 10px 0 rgba(0,0,0,.35)'}}>
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 80, color: '#fff', minWidth: 100, textAlign: 'center', lineHeight: 1}}>{n}</span>
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 38, color: YEL, lineHeight: 1.02}}>FIND WHAT<br />STARTS IT</span>
      </div>,
    );
  }
  if (s >= T.late && s < STARTS[2] - 0.1) ov.push(<Tag key="late" x={540} y={640} k={pop(frame, T.late, fps)} bg={RED} fg="#fff" size={104} rot={-5}>TOO LATE!</Tag>);
  // ── replay: one tag per link ──
  const link = (key: string, txt: string, v: THREE.Vector3, from: number, to: number, o: {bg?: string; fg?: string; size?: number; rot?: number; dy?: number} = {}) => {
    if (s < from || s >= to) return;
    const q = at(v);
    if (ok(q)) ov.push(<Tag key={key} x={clampX(q.x)} y={Math.max(300, q.y + (o.dy ?? 0))} k={pop(frame, from, fps)} bg={o.bg ?? YEL} fg={o.fg ?? OL} size={o.size ?? 48} rot={o.rot ?? -3}>{txt}</Tag>);
  };
  link('lcheese', 'CHEESE', st.cheese.p.clone().setY(1.4), T.cheese, T.scooter);
  link('lscoot', 'SCOOTER', st.scooter.p.clone().setY(1.9), T.scooter, STARTS[3] - 0.15, {rot: 3});
  link('lmelon', 'WATERMELONS', V(0.4, 1.3, -2.4), T.melons, T.launched - 0.45, {size: 44});
  link('llad', 'LADDER', V(-2.1, 2.6, -5.3), T.ladder3, STARTS[4] - 0.15, {rot: 4});
  link('ldog', 'DOG', st.actors.find((a) => a.id === 'dog')!.at.clone().setY(1.2), T.dog, T.chasing - 0.4);
  link('lpig', 'PIGEONS', V(1.9, WIRE_Y + 0.9, WIRE_Z), T.pigeons4, STARTS[5] + 1.0);
  link('lball', 'BALLOONS', (st.balloon?.anchor ?? V(0, 3, -8)).clone().add(V(0, 1.9, 0)), T.balloons5, STARTS[6] - 0.15, {rot: 3});
  link('lkid', 'SLINGSHOT KID?', V(KID.x, 1.85, KID.z), T.kid, T.nope, {bg: PAPER, size: 42});
  if (s >= T.nope && s < T.he - 0.45) ov.push(<Tag key="nope" x={540} y={1180} k={pop(frame, T.nope, fps)} bg={RED} fg="#fff" size={96} rot={-6}>NOPE</Tag>);
  link('lmiss', 'MISSED!', LAMP_HEAD.clone().add(V(0.4, 0.5, 0)), T.missed, STARTS[7] - 0.15, {bg: RED, fg: '#fff', size: 56, rot: -5});
  link('lhat', 'FLYING HAT', (st.hat?.p ?? V(-2, 2, -8)).clone().add(V(0, 0.55, 0)), T.hat, T.from - 0.3);
  if (s >= T.sneeze - 0.05 && s < STARTS[8] - 0.15) ov.push(<Tag key="here" x={540} y={1200} k={pop(frame, T.sneeze - 0.05, fps)} bg={RED} fg="#fff" size={72} rot={-4}>IT STARTED HERE</Tag>);
  if (s >= T.sneeze - 0.05 && s < STARTS[8] - 0.15) { const q = at(V(GRANDPA.x, 2.25, GRANDPA.z)); if (ok(q)) ov.push(<Arrow key="arr2" x={q.x} y={q.y} k={pop(frame, T.sneeze, fps)} t={s} />); }
  // ── the map: the whole chain drawn on the diorama ──
  if (s >= T.one && s < T.bless - 0.25) {
    const pts = [V(GRANDPA.x, 1.2, GRANDPA.z), V(SELLER.x, 1.6, SELLER.z), V(1.6, WIRE_Y, WIRE_Z), V(DOG.x, 0.5, DOG.z), V(LAD_BASE.x, 1.0, LAD_BASE.z), V(SAW.x, 0.8, SAW.z),
      V(0.45, 0.3, -2.0), V(1.55, 0.6, -1.6), V(CART.x, 1.1, CART.z), V(CHEF.x, 0.3, CHEF.z)];
    const sp = pts.map(at);
    const d = sp.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' ');
    const k = clamp01((s - T.one - 0.5) / 1.7);
    ov.push(
      <svg key="map" width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        <path d={d} fill="none" stroke={OL} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${k} 1`} />
        <path d={d} fill="none" stroke={YEL} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${k} 1`} />
      </svg>,
    );
    sp.forEach((q, i) => {
      const kk = pop(frame, T.one + 0.5 + (i / 9) * 1.7, fps);
      ov.push(<div key={`n${i}`} style={{position: 'absolute', left: q.x - 32, top: q.y - 32, width: 64, height: 64, borderRadius: 99, background: i === 0 ? RED : YEL, border: `6px solid ${OL}`,
        fontFamily: heavy, fontWeight: 900, fontSize: 36, lineHeight: '52px', textAlign: 'center', color: i === 0 ? '#fff' : OL, transform: `scale(${kk})`}}>{i + 1}</div>);
    });
    if (s >= T.chef8 - 0.1) { const q = at(V(CHEF.x, 0.9, CHEF.z + 0.4)); ov.push(<Arrow key="arr3" x={q.x} y={q.y} k={pop(frame, T.chef8 - 0.1, fps)} t={s} />); }
    ov.push(<Tag key="ten" x={540} y={1230} k={pop(frame, T.ten, fps)} bg={YEL} fg={OL} size={64} rot={-3}>1 SNEEZE · 10 DISASTERS</Tag>);
  }
  // rewind / slow-mo badge
  const rew = s > T.late + 0.3 && dp < -0.004;
  const slow = s > T.late + 0.3 && dp > 0.0005 && dp < 0.3 / fps && s < T.one;
  if (rew || slow) ov.push(<div key="rw" style={{position: 'absolute', left: 140, top: 560, transform: 'translate(0,-50%)', fontFamily: heavy, fontWeight: 900, fontSize: 34, color: '#fff', background: 'rgba(20,20,30,.78)', borderRadius: 12, padding: '6px 16px'}}>{rew ? '◀◀ REWIND' : '▶ SLOW-MO'}</div>);

  // captions: 1-2 word keyword pulses, never inside the find window (V3)
  const chunks: Array<{t: number; e: number; text: string}> = [];
  LINES.forEach((ln, li) => {
    if (li <= 1) return; // hook: the card + promise tag carry it; 'Too late!' is a tag
    const ws = ln.words;
    const toks = (episode as {lines: Array<{text: string}>}).lines[li].text.split(/\s+/);
    const stop = (i: number) => toks.length === ws.length && /[.,!?]$/.test(toks[i]);
    for (let i = 0; i < ws.length; i += 2) {
      const a = ws[i];
      const b = ws[i + 1];
      const long = a.text.length > 6 || (b && b.text.length > 6) || stop(i);
      const take = long ? [a] : b ? [a, b] : [a];
      if (long) i -= 1;
      const next = ws[i + (long ? 1 : 2)];
      chunks.push({t: STARTS[li] + a.start, e: next ? STARTS[li] + next.start : STARTS[li] + a.end + 0.25, text: take.map((x) => x.text).join(' ')});
    }
  });
  const cap = inWin ? undefined : chunks.find((k) => s >= k.t && s < k.e);
  const capSize = cap ? Math.min(140, 830 / (cap.text.length * 0.74)) : 0;
  const capPop = cap ? 0.6 + 0.4 * spring({frame: frame - Math.round(cap.t * fps), fps, config: {damping: 9, stiffness: 240}}) : 1;

  // sfx: few, on the beats that matter (A5). The real chain is SILENT; the decoy twangs.
  const sp = (pp: number) => P0 + pp;
  const ticks = Array.from({length: 15}).map((_, i) => [T.late - 15 + i + 1, 'sfx/tick.wav', i > 11 ? 0.5 : 0.32] as [number, string, number]).filter(([t]) => t > T.react);
  const sfx: Array<[number, string, number]> = [
    ...ticks,
    [sp(P.fire), 'sfx/twang.wav', 0.75], [sp(P.ping), 'sfx/ding.wav', 0.22],
    [T.late - 0.02, 'sfx/boom.wav', 0.55], [T.late, 'sfx/slam.wav', 0.4],
    [T.back - 0.1, 'sfx/scratch.wav', 0.35], [T.launched - 0.45, 'sfx/scratch.wav', 0.25], [T.chasing - 0.4, 'sfx/scratch.wav', 0.25],
    [T.nope, 'sfx/fail.wav', 0.35], [T.he + 0.4, 'sfx/twang.wav', 0.4],
    [T.from - 0.3, 'sfx/scratch.wav', 0.3], [T.sneeze, 'sfx/ding.wav', 0.5],
    [T.one + 0.4, 'sfx/shine.wav', 0.35], [GAG, 'sfx/pop.wav', 0.35],
  ];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
        <Scene s={s} c={c} st={st} glow={glow} propGlow={propGlow} />
      </ThreeCanvas>
      {rew ? <div style={{position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg, rgba(120,160,255,.10) 0 3px, transparent 3px 9px)', mixBlendMode: 'screen'}} /> : null}
      {ov}
      {cap ? (
        <div style={{position: 'absolute', top: 430, left: 120, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 1,
          color: '#fff', WebkitTextStroke: `${Math.round(capSize * 0.11)}px #111`, paintOrder: 'stroke fill', textShadow: '0 8px 0 rgba(0,0,0,.35)', whiteSpace: 'nowrap',
          transform: `translateY(-50%) scale(${capPop})`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      <Audio src={staticFile('music/chain-cheese.wav')} volume={0.3} />
      {LINES.map((ln, i) => <Sequence key={i} from={Math.round(STARTS[i] * fps)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {sfx.map(([t, f, v], i) => <Sequence key={`s${i}`} from={Math.max(0, Math.round(t * fps))} durationInFrames={60}><Audio src={staticFile(f)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
