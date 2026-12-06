// Rules #1 Part 2 - The Scarecrow: the answer. B (freeze) plays out first and ends badly,
// then a rewind to the same moment and A (take the hat): the scarecrow falls apart.
// Kicker: Grandpa has straw in his sleeve, and he "took the hat in 1931".
import React from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Cam, CamRig, Countryside, Grade, H, Hero, NIGHT, PIP, Pose, Sky, SkyPal, SunnyPost, V, W, clamp01, hash, lerp, smoother, useHeroKit, useSkyEnv} from './engine';
import {Bale, Barn, CrowHat, CrowPose, Cornfield, HayPile, Ladder, Lantern, Moon, Pole, Scarecrow, Stars, useCrowKit, useHay} from './farm';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, buildPlan} from '../story/timeline';
import {Badge, DOOR_BARN, GRANDPA, HAY, HOLES, LAD_BASE, LAD_TOP, LEAN_AT, LEAN_HEAD, MOON_DIR, MOON_P, PIP_AT, PIP_HEAD, POLE, ROAD_X, RULES, TREES, cam, ecu, heavy, push} from './Rules';

const END_HOLD = 2.6;
const MIN_LEN = 61.6; // TikTok Creator Rewards needs > 60 s

// ───────────────────────── rig math (mirrors Hero / Scarecrow transforms) ─────────────────────────
const AX = V(1, 0, 0);
const AY = V(0, 1, 0);
const CROW_HIP = 0.62;
const crowW = (at: THREE.Vector3, rotY: number, bend: number, p: THREE.Vector3) =>
  p.clone().sub(V(0, CROW_HIP, 0)).applyAxisAngle(AX, bend * 0.95).add(V(0, CROW_HIP, 0)).applyAxisAngle(AY, rotY).add(at);
const crowLocal = (at: THREE.Vector3, rotY: number, bend: number, w: THREE.Vector3) =>
  w.clone().sub(at).applyAxisAngle(AY, -rotY).sub(V(0, CROW_HIP, 0)).applyAxisAngle(AX, -bend * 0.95).add(V(0, CROW_HIP, 0));
const heroW = (at: THREE.Vector3, rotY: number, lean: number, p: THREE.Vector3) => p.clone().applyAxisAngle(AX, lean).applyAxisAngle(AY, rotY).add(at);
const heroLocal = (at: THREE.Vector3, rotY: number, w: THREE.Vector3) => w.clone().sub(at).applyAxisAngle(AY, -rotY);

const PIP_ROT = 0.35;
const LEAN_ROT = -Math.PI / 2 - 0.12;
const LEAN_BEND = 0.8;
const OFFER = V(0.35, 1.25, 0.6); // crow's hand, holding the hat out to you
const HAT_OFF = V(-0.05, -0.06, 0.1); // hat-in-hand offset used by Scarecrow
const HAT_HELD = crowW(LEAN_AT, LEAN_ROT, LEAN_BEND, OFFER.clone().add(HAT_OFF));
const HAND_HELD = crowW(LEAN_AT, LEAN_ROT, LEAN_BEND, OFFER);
const CROW_PUT = V(-0.62, 0, 1.28);
const PUT_ROT = Math.atan2(PIP_HEAD.x - CROW_PUT.x, PIP_HEAD.z - CROW_PUT.z);
const PUT_BEND = 0.35;
const HAT_REST = V(-1.05, 0.48, 1.75); // the hat, resting on the hay in front of you, your hand on it
const HOLD_OFF = V(0.02, 0.16, 0.02);
const PIP_HOLD = heroLocal(PIP_AT, PIP_ROT, HAT_REST.clone().add(HOLD_OFF));
const PIP_ITCH_R = V(0.22, 1.25, 0.32);
const PIP_ITCH_L = V(-0.22, 1.22, 0.34);
const POLE_PIP = POLE.clone().add(V(0, 0.63, 0.12));
const GP_HUG = V(-1.72, 0, 0.9);
const GP_ROT = 0.2;
const GP_LEAN = 0.15;
const gpLocal = (w: THREE.Vector3) => heroLocal(GP_HUG, GP_ROT, w).applyAxisAngle(AX, -GP_LEAN);
const GP_HAND_W = PIP_HEAD.clone().add(V(0.22, -0.2, -0.05)); // his hand on your shoulder
const GP_HANDR = gpLocal(GP_HAND_W);
const GP_HANDL = gpLocal(PIP_HEAD.clone().add(V(-0.24, -0.2, -0.02)));
const GP_HEAD = heroW(GP_HUG, GP_ROT, GP_LEAN, V(0, 1.42, 0.01));
const PILE_AT = LEAN_AT.clone().add(V(-0.3, 0, 0.05));
const DAWN: SkyPal = {zenith: '#34508c', mid: '#c98d7d', horizon: '#ffc58e', ground: '#4a4232'};
const SUN_FIELD = V(0.55, 0.3, 0.78).normalize();

// ───────────────────────── shots ─────────────────────────
type Mode = 'night' | 'dawnField' | 'dawnBarn';
type ShotFn = (u: number, d: number) => Cam;
const POV_FROM = PIP_HEAD.clone().add(V(0.02, 0, 0.08));
const pov = (look: THREE.Vector3, fov: number) => cam(POV_FROM, look, fov, POV_FROM.distanceTo(look), 10);
const pipHand = (p: THREE.Vector3) => heroW(PIP_AT, PIP_ROT, 0, p);
const SHOTS: {mode: Mode; hidePip?: boolean; shot: ShotFn}[] = [
  /* 0 if you froze */ {mode: 'night', hidePip: true, shot: (u, d) => push(pov(LEAN_HEAD, 46), pov(LEAN_HEAD.clone().add(V(0, 0.02, 0)), 40), smoother(u / d))},
  /* 1 he waits */ {mode: 'night', shot: (u, d) => push(ecu(V(-0.95, 1.02, 2.85), PIP_HEAD.clone().add(V(0, 0.02, 0)), 30, 16), ecu(V(-1.0, 1.02, 2.6), PIP_HEAD.clone().add(V(0, 0.02, 0)), 27, 18), u / d)},
  /* 2 puts it on your head */ {mode: 'night', shot: (u, d) => push(cam(V(-2.55, 1.35, 3.25), V(-1.0, 1.22, 1.3), 40, 2.5, 8), cam(V(-2.38, 1.33, 2.98), V(-1.0, 1.22, 1.3), 38, 2.2, 9), smoother(u / d))},
  /* 3 fingers itch */ {mode: 'night', shot: (u, d) => push(ecu(V(-0.75, 1.08, 2.85), pipHand(PIP_ITCH_R).lerp(PIP_HEAD, 0.4), 34, 14), ecu(V(-0.82, 1.05, 2.6), pipHand(PIP_ITCH_R).lerp(PIP_HEAD, 0.3), 31, 16), u / d)},
  /* 4 straw out of your sleeves */ {mode: 'night', shot: (u, d) => push(ecu(V(-1.05, 1.15, 3.1), PIP_HEAD.clone().add(V(0, -0.18, 0)), 38, 12), ecu(V(-1.1, 1.1, 2.75), PIP_HEAD.clone().add(V(0, -0.15, 0)), 36, 14), u / d)},
  /* 5 sunrise: new scarecrow, your face */ {mode: 'dawnField', shot: (u, d) => push(cam(V(30.7, 1.5, -26.4), POLE_PIP.clone().add(V(0, 1.15, 0)), 40, 3.6, 8), cam(V(30.35, 1.85, -28.0), POLE_PIP.clone().add(V(0, 1.38, 0)), 32, 2.0, 14), smoother(u / d))},
  /* 6 rewind: the answer is A */ {mode: 'night', hidePip: true, shot: (u, d) => push(pov(LEAN_HEAD.clone().add(V(0, -0.2, 0.05)), 48), pov(HAT_HELD.clone().lerp(LEAN_HEAD, 0.55), 52), smoother(u / d))},
  /* 7 you move: grab it */ {mode: 'night', shot: (u, d) => push(cam(V(-1.3, 1.25, 3.25), V(-0.9, 0.7, 1.4), 40, 2.0, 9), cam(V(-1.2, 1.15, 2.95), V(-0.95, 0.72, 1.4), 38, 1.65, 10), u / d)},
  /* 8 watch his hands (POV, down at his hand) */ {mode: 'night', shot: (u, d) => push(ecu(HAND_HELD.clone().add(V(0.22, -0.04, 0.62)), HAND_HELD.clone().add(V(0, -0.04, 0)), 30, 14), ecu(HAND_HELD.clone().add(V(0.18, -0.04, 0.5)), HAND_HELD.clone().add(V(0, -0.05, 0)), 26, 16), u / d)},
  /* 9 straw falls out */ {mode: 'night', shot: (u, d) => push(cam(V(0.25, 1.15, 3.2), V(-0.35, 0.85, 1.2), 40, 2.15, 9), cam(V(0.15, 1.2, 2.95), V(-0.4, 0.9, 1.2), 38, 1.9, 10), u / d)},
  /* 10 nothing holds him together */ {mode: 'night', hidePip: true, shot: (u, d) => push(pov(LEAN_HEAD.clone().add(V(0, -0.1, 0)), 46), pov(LEAN_HEAD.clone().add(V(0, -0.32, 0)), 42), smoother(u / d))},
  /* 11 drops into a pile of hay */ {mode: 'night', shot: (u, d) => push(cam(V(-1.6, 1.55, 4.4), V(-0.4, 0.6, 1.2), 40, 3.4, 7), cam(V(-1.5, 1.4, 4.1), V(-0.4, 0.45, 1.2), 40, 3.1, 7), u / d)},
  /* 12 rule three was never nonsense */ {mode: 'night', shot: (u, d) => push(ecu(V(-0.8, 1.08, 2.65), PIP_HEAD.clone().add(V(0.08, -0.08, 0.05)), 34, 15), ecu(V(-0.88, 1.06, 2.42), PIP_HEAD.clone().add(V(0.08, -0.08, 0.05)), 30, 17), u / d)},
  /* 13 until sunrise */ {mode: 'dawnBarn', shot: (u, d) => push(cam(V(2.6, 3.2, 5.4), V(-0.8, 0.7, 0.8), 44, 6.0, 5), cam(V(2.3, 2.9, 5.0), V(-0.9, 0.7, 0.9), 42, 5.3, 5), u / d)},
  /* 14 grandpa hugs you */ {mode: 'dawnBarn', shot: (u, d) => push(cam(V(-1.15, 1.3, 3.6), V(-1.55, 1.1, 1.1), 38, 2.5, 8), cam(V(-1.2, 1.28, 3.3), V(-1.55, 1.12, 1.1), 36, 2.2, 9), u / d)},
  /* 15 that's when you feel it */ {mode: 'dawnBarn', shot: (u, d) => push(ecu(V(-1.15, 1.05, 2.6), PIP_HEAD, 32, 14), ecu(V(-1.2, 1.04, 2.4), PIP_HEAD, 29, 16), u / d)},
  /* 16 straw in his sleeve */ {mode: 'dawnBarn', shot: (u, d) => push(ecu(GP_HAND_W.clone().add(V(0.62, 0.26, 1.1)), GP_HAND_W.clone().add(V(0, 0.06, 0)), 32, 14), ecu(GP_HAND_W.clone().add(V(0.5, 0.2, 0.88)), GP_HAND_W.clone().add(V(0, 0.06, 0)), 28, 16), u / d)},
  /* 17 grandpa took the hat in 1931 */ {mode: 'dawnBarn', shot: (u, d) => push(ecu(GP_HEAD.clone().add(V(0.14, 0.0, 1.3)), GP_HEAD.clone().add(V(0, -0.04, 0)), 30, 12), ecu(GP_HEAD.clone().add(V(0.1, 0.0, 1.0)), GP_HEAD.clone().add(V(0, -0.03, 0)), 28, 14), smoother(u / d))},
];

// ───────────────────────── tracks ─────────────────────────
type Ctx = {s: number; i: number; u: number; d: number; L: (k: number) => number; word: (line: number, w: string, nth?: number) => number};
type CrowState = {at: THREE.Vector3; rotY: number; pose: CrowPose; scale: number; show: boolean};
const crowTrack = (c: Ctx): CrowState => {
  const {s, i, u, d, word} = c;
  const lean = {at: LEAN_AT.clone(), rotY: LEAN_ROT, scale: 1, show: true};
  const breathe = Math.sin(s * 2.2) * 0.02;
  if (i <= 1 || i === 6) return {...lean, pose: {hatInHand: true, handR: OFFER, bend: LEAN_BEND + breathe, glint: 1, grin: 1, tilt: 0.4}};
  if (i === 2) { // leans in, puts the hat on your head
    const k = smoother(u / (d * 0.55));
    const at = LEAN_AT.clone().lerp(CROW_PUT, k);
    const rotY = lerp(LEAN_ROT, PUT_ROT, k);
    const bend = lerp(LEAN_BEND, PUT_BEND, k);
    const placed = s >= word(2, 'head') + 0.05;
    const over = crowLocal(at, rotY, bend, PIP_HEAD.clone().add(V(0, 0.34, 0))).sub(HAT_OFF);
    const reach = smoother((s - word(2, 'gently') + 0.2) / 0.9);
    const back = placed ? smoother((s - word(2, 'head') - 0.25) / 0.6) : 0;
    const hand = OFFER.clone().lerp(over, reach * (1 - back * 0.6));
    return {at, rotY, scale: 1, show: true, pose: {hatInHand: !placed, hatless: placed, handR: hand, bend, glint: 1, grin: 1, tilt: 0.3}};
  }
  if (i <= 4) return {at: CROW_PUT.clone(), rotY: PUT_ROT, scale: 1, show: true, pose: {hatless: true, bend: PUT_BEND + breathe, glint: 1, grin: 1, tilt: 0.35 + Math.sin(s * 1.3) * 0.05}};
  if (i === 5) return {...lean, show: false, pose: {}};
  // A branch
  const given = i > 7 || (i === 7 && s >= word(7, 'move'));
  if (i === 7) return {...lean, pose: {hatInHand: !given, hatless: given, handR: OFFER, bend: LEAN_BEND, glint: 1, grin: given ? 0.6 : 1, tilt: 0.4}};
  const wilt = i === 8 ? 0.06 * smoother(u / d) + Math.sin(s * 40) * 0.01
    : i === 9 ? lerp(0.08, 0.45, smoother(u / d))
    : i === 10 ? lerp(0.45, 0.78, smoother(u / d))
    : 1;
  if (i <= 10) return {...lean, pose: {hatless: true, handR: OFFER, bend: LEAN_BEND + wilt * 0.15, glint: 1, grin: 0.5, tilt: 0.4, wilt}};
  if (i === 11) {
    const k = smoother((s - word(11, 'drops') + 0.35) / 0.9);
    const sag = smoother(u / 1.2);
    return {at: LEAN_AT.clone().add(V(-0.1 * k, -0.85 * k, 0)), rotY: LEAN_ROT, scale: 1 - 0.45 * k, show: k < 0.93,
      pose: {hatless: true, handR: OFFER, bend: LEAN_BEND + 0.15 + sag * 0.15 + k * 0.4, glint: 0, grin: 0.2, tilt: 0.4 + k * 0.5, wilt: lerp(0.78, 1, sag)}};
  }
  return {...lean, show: false, pose: {}};
};
const pipTrack = (c: Ctx): {pose: Pose; strawR: number; strawL: number; collar: number} => {
  const {s, i, u, word} = c;
  const blink = (Math.floor(s * 30) % 97) < 3;
  const none = {strawR: 0, strawL: 0, collar: 0};
  if (i <= 2) return {pose: {mood: 'shock', tear: 1}, ...none};
  if (i === 3) {
    const raise = smoother(u / 0.6);
    const hand = V(0.3, 0.6, 0.1).lerp(PIP_ITCH_R, raise);
    return {pose: {mood: 'worried', tear: 1, handR: hand, blink}, strawR: smoother((s - word(3, 'itch')) / 0.9) * 0.6, strawL: 0, collar: 0};
  }
  if (i === 4) {
    const k = smoother((s - word(4, 'straw')) / 1.2);
    return {pose: {mood: 'shock', tear: 1, handR: PIP_ITCH_R, handL: V(-0.3, 0.6, 0.1).lerp(PIP_ITCH_L, smoother(u / 0.5))}, strawR: 0.6 + 0.4 * k, strawL: k, collar: k};
  }
  if (i === 5) return {pose: {mood: 'worried', handR: V(0.62, 1.0, 0.02), handL: V(-0.62, 1.0, 0.02)}, strawR: 1, strawL: 1, collar: 1};
  if (i === 6) return {pose: {mood: 'shock', tear: 1}, ...none};
  if (i === 7) {
    const grab = word(7, 'move');
    const reach = heroLocal(PIP_AT, PIP_ROT, HAT_HELD.clone().add(V(0.04, -0.02, 0)));
    const hand = s < grab ? V(0.3, 0.6, 0.1).lerp(reach, smoother((s - c.L(7)) / Math.max(0.3, grab - c.L(7))))
      : reach.clone().lerp(PIP_HOLD, smoother((s - grab - 0.15) / 0.7));
    return {pose: {mood: 'shock', tear: 1, handR: hand}, ...none};
  }
  if (i <= 11) return {pose: {mood: 'shock', tear: 1, handR: PIP_HOLD, blink}, ...none};
  if (i === 12) return {pose: {mood: s > word(12, 'walk') ? 'smile' : 'worried', tear: 0.6, handR: PIP_HOLD, blink}, ...none};
  if (i === 13) return {pose: {mood: 'worried', tear: 0.4, handR: PIP_HOLD, blink: (Math.floor(s * 30) % 70) < 4}, ...none};
  if (i === 14) return {pose: {mood: 'smile', handR: PIP_HOLD, blink: true}, ...none};
  return {pose: {mood: i === 17 ? 'shock' : 'worried', handR: PIP_HOLD, look: i >= 16 ? -0.25 : 0, blink: false}, ...none};
};
const grandpaTrack = (c: Ctx): {at: THREE.Vector3; rotY: number; pose: Pose; straw: number} => {
  const {s, i, u, word} = c;
  if (i < 14) return {at: V(2.4, 2.98, -3.0), rotY: 0.3 + (i === 13 ? 0.6 : 0), pose: {mood: 'worried', blink: i !== 13}, straw: 0};
  const straw = i < 16 ? 0 : i === 16 ? smoother((s - word(16, 'straw') + 0.1) / 0.9) : 1;
  if (i === 17) {
    const turn = smoother(u / 1.2);
    return {at: GP_HUG, rotY: GP_ROT, straw, pose: {mood: turn > 0.4 ? 'smug' : 'smile', lean: GP_LEAN, handR: GP_HANDR, handL: GP_HANDL, look: 0, blink: false}};
  }
  return {at: GP_HUG, rotY: GP_ROT, straw, pose: {mood: 'smile', lean: GP_LEAN, handR: GP_HANDR, handL: GP_HANDL, blink: i === 14}};
};
// where the hat is when nobody's hand holds it via the Scarecrow rig
const hatWorld = (c: Ctx, pipHandW: THREE.Vector3): {p: THREE.Vector3; r: THREE.Euler; sc?: number} | null => {
  const {s, i, word} = c;
  const onHead = (h: THREE.Vector3) => ({p: h.clone().add(V(0, 0.24, 0)), r: new THREE.Euler(-0.08, 0.4, 0.1)});
  if (i === 2) return s >= word(2, 'head') + 0.05 ? onHead(PIP_HEAD) : null;
  if (i === 3 || i === 4) return onHead(PIP_HEAD);
  if (i === 5) return onHead(POLE_PIP.clone().add(V(0, 1.42, 0)));
  if (i === 7 && s < word(7, 'move')) return null;
  if (i === 7) {
    const k = smoother((s - word(7, 'move') - 0.15) / 0.7);
    return {p: pipHandW.clone().sub(HOLD_OFF), r: new THREE.Euler(lerp(0.5, -0.15, k), lerp(0.2, 0.4, k), lerp(0.25, 0.1, k)), sc: lerp(0.85, 0.75, k)};
  }
  if (i > 7) return {p: HAT_REST.clone(), r: new THREE.Euler(-0.15, 0.4, 0.1), sc: 0.75};
  return null;
};

// straw that falls out of him (lines 9-11), deterministic
type Bit = {t0: number; e: 0 | 1 | 2 | 3; v: THREE.Vector3; spin: THREE.Vector3};
const makeBits = (word: Ctx['word'], L: Ctx['L']): Bit[] => {
  const bits: Bit[] = [];
  const add = (n: number, t0: number, span: number, e: Bit['e'], speed: number, seed: number) => {
    for (let k = 0; k < n; k++) {
      const h = (j: number) => hash(seed + k, j);
      bits.push({t0: t0 + h(1) * span, e, v: V((h(2) - 0.5) * speed, h(3) * speed * 0.6, (h(4) - 0.5) * speed), spin: V(h(5) * 9, h(6) * 9, h(7) * 9)});
    }
  };
  add(16, word(9, 'straw') - 0.1, 2.2, 0, 0.5, 100);
  add(12, word(9, 'sleeves') - 0.2, 2.0, 1, 0.5, 200);
  add(18, word(9, 'collar') - 0.1, 2.6, 2, 0.7, 300);
  add(10, L(10), 2.0, 2, 0.5, 400);
  add(30, word(11, 'drops') - 0.15, 0.35, 3, 1.6, 500);
  return bits;
};
const EMIT = [
  HAND_HELD,
  crowW(LEAN_AT, LEAN_ROT, LEAN_BEND, V(-0.36, 0.85, 0.08)),
  crowW(LEAN_AT, LEAN_ROT, LEAN_BEND, V(0, 1.36, 0)),
  crowW(LEAN_AT, LEAN_ROT, LEAN_BEND, V(0, 0.95, 0)),
];
const G = 3.0;
const bitPos = (b: Bit, s: number) => {
  const t = s - b.t0;
  const e = EMIT[b.e];
  // time it lands: e.y + vy t - G/2 t^2 = 0.02
  const tHit = (b.v.y + Math.sqrt(b.v.y * b.v.y + 2 * G * (e.y - 0.02))) / G;
  const tt = Math.min(t, tHit);
  return {p: V(e.x + b.v.x * tt, e.y + b.v.y * tt - 0.5 * G * tt * tt, e.z + b.v.z * tt), r: b.spin.clone().multiplyScalar(tt), landed: t >= tHit};
};

// ───────────────────────── scene ─────────────────────────
const NIGHT_CLOUDS: {p: THREE.Vector3Tuple; s: number; seed: number}[] = [{p: [-60, 60, -220], s: 70, seed: 7}, {p: [80, 70, -240], s: 80, seed: 8}];
const Scene: React.FC<{c: Ctx; shot: Cam; mode: Mode; hidePip: boolean; f: number; bits: Bit[]}> = ({c, shot, mode, hidePip, f, bits}) => {
  const dawn = mode !== 'night';
  useSkyEnv(dawn ? DAWN : NIGHT, dawn ? 0.55 : 0.3);
  const pipKit = useHeroKit(PIP);
  const gpKit = useHeroKit(GRANDPA);
  const crowKit = useCrowKit();
  const hay = useHay();
  const stick = React.useMemo(() => new THREE.CylinderGeometry(0.006, 0.006, 0.12, 4), []);
  const {s, i} = c;
  const crow = crowTrack(c);
  const pip = pipTrack(c);
  const gp = grandpaTrack(c);
  const onPole = i === 5;
  const pipAt = onPole ? POLE_PIP : PIP_AT;
  const pipRot = onPole ? 0 : PIP_ROT;
  const pipHandW = heroW(pipAt, pipRot, 0, pip.pose.handR ?? V(0.3, 0.6, 0.1));
  const hat = hatWorld(c, pipHandW);
  const ladK = i >= 13 ? 0 : 1;
  const ladBase = LAD_BASE.clone().lerp(V(1.6, 3.06, -1.4), ladK);
  const ladTop = LAD_TOP.clone().lerp(V(1.7, 3.1, -4.4), ladK);
  const pileK = i < 11 ? 0 : i > 11 ? 1 : smoother((s - c.word(11, 'drops') - 0.1) / 0.6);
  const interior = mode !== 'dawnField';
  const lantern = (dawn ? 0.25 : 0.62) * (1 + Math.sin(s * 9) * 0.04 + Math.sin(s * 23) * 0.03);
  const moonTgt = V(0, 0, -2);
  const sunTgt = mode === 'dawnField' ? POLE.clone() : V(-1, 0, 1.5);
  const keyDir = mode === 'night' ? MOON_DIR : mode === 'dawnField' ? SUN_FIELD : V(0.25, 0.32, -1).normalize();
  const keyTgt = mode === 'night' ? moonTgt : sunTgt;
  const keyPos = keyTgt.clone().addScaledVector(keyDir, 30);
  const grade: Grade = mode === 'night' ? {exposure: 1.35, sat: 1.12, tint: [1.0, 0.98, 1.04], vig: 0.5, bloom: 0.55, ao: 0.85}
    : mode === 'dawnField' ? {exposure: 1.25, sat: 1.12, tint: [1.06, 0.99, 0.92], vig: 0.42, bloom: 0.7, ao: 0.7}
    : {exposure: 1.3, sat: 1.1, tint: [1.06, 1.0, 0.93], vig: 0.46, bloom: 0.65, ao: 0.85};
  const tgt = React.useMemo(() => new THREE.Object3D(), []);
  tgt.position.copy(keyTgt);
  const fillTgt = React.useMemo(() => new THREE.Object3D(), []);
  fillTgt.position.copy(shot.look);
  const tuft = (key: string, p: THREE.Vector3, k: number, down = true) => (k > 0.01 ? (
    <mesh key={key} geometry={down ? crowKit.handGeo : crowKit.collarGeo} material={crowKit.straw} position={p} scale={k * (down ? 0.85 : 0.6)} castShadow />
  ) : null);
  return (
    <>
      <CamRig c={shot} />
      <Sky key={dawn ? 'dawn' : 'night'} pal={dawn ? DAWN : NIGHT} clouds={NIGHT_CLOUDS} cloudTint={dawn ? 0.95 : 0.22} t={s} />
      {dawn ? null : <><Stars /><Moon p={MOON_P} r={24} /></>}
      <fog attach="fog" args={[dawn ? '#d9a888' : '#121a33', dawn ? 40 : 25, dawn ? 220 : 160]} />
      <primitive object={tgt} />
      <primitive object={fillTgt} />
      <hemisphereLight args={[dawn ? '#ffd7b0' : '#3a4c88', dawn ? '#3a3024' : '#1a130c', mode === 'dawnField' ? 0.7 : dawn ? 0.32 : 0.16]} />
      {interior ? <pointLight position={[0.8, 2.2, 4.2]} color="#ffc48a" intensity={dawn ? 2.6 : 3.2} distance={9} decay={1.6} /> : null}
      {SHOTS[i].hidePip ? <pointLight position={PIP_HEAD.clone().add(V(0.15, 0.3, 0.1))} color="#ffbe80" intensity={2.2} distance={3.5} decay={1.5} /> : null}
      {mode === 'dawnField' ? <directionalLight position={shot.pos.clone().add(V(1.0, 1.6, 1.2))} target={fillTgt} color="#ffe2c4" intensity={1.2} /> : null}
      {i === 2 ? <pointLight position={[-2.2, 1.9, 2.2]} color="#a9bcff" intensity={2.4} distance={5} decay={1.5} /> : null}
      {mode === 'dawnBarn' ? <pointLight position={[-0.6, 1.9, 3.4]} color="#ffd6a6" intensity={2.4} distance={6} decay={1.5} /> : null}
      <directionalLight position={keyPos} target={tgt} color={mode === 'night' ? '#9db2ff' : '#ffc890'} intensity={mode === 'night' ? 1.1 : mode === 'dawnField' ? 2.8 : 2.6} castShadow
        shadow-mapSize-width={4096} shadow-mapSize-height={4096} shadow-bias={-0.0005} shadow-normalBias={0.02}
        shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={11} shadow-camera-bottom={-11} shadow-camera-near={1} shadow-camera-far={70} />
      <Countryside trees={TREES} road={{x: ROAD_X, w: 4}} tufts={4200} area={[35, -20, 90, 60]} holes={HOLES} grassColor={dawn ? '#c8c79a' : '#c9d4b8'} />
      <Cornfield c={[POLE.x, 0, POLE.z]} w={22} d={14} clear={2.2} n={1500} aisle={1.3} />
      <Pole at={[POLE.x, 0, POLE.z]} />
      <Barn door={1} />
      <Lantern at={[-0.9, 2.55, 0.62]} k={lantern} />
      <HayPile at={[HAY.x, 0, HAY.z]} s={[1.5, 0.8, 1.3]} seed={1} hay={hay} />
      <HayPile at={[-3.6, 0, -4.5]} s={[1.8, 1.2, 1.6]} seed={2} hay={hay} />
      <HayPile at={[3.4, 3.0, -5.2]} s={[1.4, 0.9, 1.2]} seed={3} hay={hay} />
      {pileK > 0.01 ? <HayPile at={[PILE_AT.x, 0, PILE_AT.z]} s={[0.8 * pileK, 0.42 * pileK, 0.72 * pileK]} seed={5} hay={hay} /> : null}
      <Bale at={[-4.0, 0, 3.0]} r={0.2} hay={hay} /><Bale at={[-3.9, 0.6, 3.1]} r={-0.1} hay={hay} /><Bale at={[3.9, 0, 1.5]} r={1.4} hay={hay} />
      <Bale at={[-4.1, 0, -1.6]} r={0.1} hay={hay} />
      <Ladder base={ladBase} top={ladTop} />
      <Barn p={[DOOR_BARN.x, 0, DOOR_BARN.z]} r={Math.PI / 2} inside={false} window={false} />
      <Barn p={[48.5, 0, -24]} r={-Math.PI / 2} inside={false} window={false} />
      {/* you */}
      {hidePip ? null : (
        <>
          <Hero at={pipAt} rotY={pipRot} kit={pipKit} pose={pip.pose} />
          <group position={pipAt} rotation={[0, pipRot, 0]}>
            {tuft('r', (pip.pose.handR ?? V(0, 0, 0)).clone().add(V(0, 0.01, 0)), pip.strawR, false)}
            {tuft('l', (pip.pose.handL ?? V(0, 0, 0)).clone().add(V(0, 0.01, 0)), pip.strawL, false)}
            {tuft('c', V(0, 1.1, 0.02), pip.collar, false)}
          </group>
        </>
      )}
      {/* grandpa, and the straw in his sleeve */}
      <Hero at={gp.at} rotY={gp.rotY} kit={gpKit} pose={gp.pose} />
      {gp.straw > 0.01 ? (
        <group position={gp.at} rotation={[0, gp.rotY, 0]}>
          <group rotation={[gp.pose.lean ?? 0, 0, 0]}>{tuft('g', GP_HANDR.clone().add(V(0.0, 0.01, -0.02)), gp.straw, false)}</group>
        </group>
      ) : null}
      {/* the scarecrow */}
      {crow.show ? <Scarecrow at={crow.at} rotY={crow.rotY} kit={crowKit} pose={crow.pose} scale={crow.scale} /> : null}
      {hat ? <group position={hat.p} rotation={hat.r} scale={hat.sc ?? 0.82}><CrowHat kit={crowKit} /></group> : null}
      {/* falling straw */}
      {mode === 'dawnField' ? null : bits.filter((b) => s >= b.t0).map((b, k) => {
        const q = bitPos(b, s);
        return <mesh key={k} geometry={stick} material={crowKit.straw} position={q.p} rotation={q.landed ? [Math.PI / 2, 0, b.spin.x] : [q.r.x, q.r.y, q.r.z]} castShadow />;
      })}
      <SunnyPost focus={shot.focus} coc={shot.coc} fov={shot.fov} frame={f} grade={grade} />
    </>
  );
};

// ───────────────────────── composition ─────────────────────────
const Pill: React.FC<{text: string; bg: string; pop: number}> = ({text, bg, pop}) => (
  <div style={{display: 'inline-block', transform: `scale(${pop})`, background: bg, color: '#fff', fontFamily: heavy, fontWeight: 900, fontSize: 52, padding: '8px 30px',
    borderRadius: 18, border: '6px solid #111', boxShadow: '0 10px 0 rgba(0,0,0,.55)', WebkitTextStroke: '8px #111', paintOrder: 'stroke fill', letterSpacing: 1}}>{text}</div>
);

export const RulesScarecrow2: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = f / fps;
  const plan = buildPlan(ep, timing);
  const L = (k: number) => plan.lineStarts[k];
  const word = (line: number, w: string, nth = 0) => {
    const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9']/g, '');
    const hits = timing.lines[line].words.filter((x) => norm(x.text) === norm(w));
    const hit = hits[Math.min(nth, hits.length - 1)];
    if (!hit) throw new Error(`line ${line}: no word ${w}`);
    return L(line) + hit.start;
  };
  const last = plan.lineStarts.length - 1;
  const i = plan.lineStarts.reduce((a, st, k) => (s >= st - 0.05 ? k : a), 0);
  const u = s - L(i);
  const d = (plan.lineEnds[i] - L(i)) + 0.15;
  const tEnd = plan.lineEnds[last] + 0.6; // freeze the picture here
  const sv = Math.min(s, tEnd);
  const c: Ctx = {s: sv, i, u: sv - L(i), d, L, word};
  const {mode, shot, hidePip} = SHOTS[i];
  const bits = React.useMemo(() => makeBits(word, L), [timing]); // eslint-disable-line react-hooks/exhaustive-deps

  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const capIdx = caps.findIndex((x) => s >= x.start && s < x.end);
  const cap = capIdx >= 0 ? caps[capIdx] : null;
  const capSize = cap ? Math.min(cap.hot ? 112 : 96, 840 / (cap.text.length * 0.74)) : 0;
  const capPop = cap ? 0.6 + 0.4 * spring({frame: f - Math.round(cap.start * fps), fps, config: {damping: 10, stiffness: 260}}) : 1;
  const popAt = (t: number) => 0.5 + 0.5 * spring({frame: f - Math.round(t * fps), fps, config: {damping: 8, stiffness: 220}});

  const branchB = i <= 5;
  const branchA = i >= 6 && i <= 12;
  const rewind = i === 6 ? clamp01(1 - u / 0.7) : 0;
  const badEnd = i === 5 && s >= word(5, 'face') - 0.1;
  const struck = s >= word(7, 'move');
  const saved = s >= L(12);
  const ruleFlash = (t: number) => (s >= t ? Math.exp(-(s - t) * 1.4) * (0.6 + 0.4 * Math.abs(Math.sin((s - t) * 9))) : 0);
  const clock = i <= 4 ? '12:12 AM' : i === 13 ? (s >= word(13, 'sunrise') ? '6:00 AM' : '5:59 AM') : '';
  const endK = clamp01((s - tEnd) / 0.5);

  const sfx: [string, number, number][] = [
    ['sfx/straw.wav', word(2, 'head'), 0.6],
    ['sfx/scratch.wav', word(3, 'itch'), 0.35],
    ['sfx/straw.wav', word(4, 'straw'), 0.5],
    ['sfx/scratch.wav', word(4, 'sleeves'), 0.3],
    ['sfx/wind.wav', L(5) - 0.1, 0.35],
    ['sfx/sting.wav', word(5, 'face'), 0.8],
    ['sfx/whoosh.wav', L(6) - 0.05, 0.55],
    ['sfx/ding.wav', word(6, 'a'), 0.45],
    ['sfx/straw.wav', word(7, 'move'), 0.5],
    ['sfx/shine.wav', word(7, 'move') + 0.05, 0.3],
    ['sfx/straw.wav', word(9, 'straw'), 0.55],
    ['sfx/straw.wav', word(9, 'sleeves'), 0.5],
    ['sfx/straw.wav', word(9, 'collar'), 0.6],
    ['sfx/straw.wav', word(11, 'sags'), 0.5],
    ['sfx/straw.wav', word(11, 'drops'), 0.85],
    ['sfx/slam.wav', word(11, 'drops') + 0.05, 0.25],
    ['sfx/shine.wav', word(12, 'never'), 0.3],
    ['sfx/sting.wav', word(16, 'straw'), 0.45],
    ['sfx/sting.wav', word(17, 'in 1931') + 0.2, 0.9],
  ];
  const quiet = (fr: number) => {
    const t = fr / FPS;
    return (t >= L(5) && t < L(6)) || t >= L(13) ? 0.14 : 0.3;
  };

  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
        <Scene c={c} shot={shot(c.u, d)} mode={mode} hidePip={!!hidePip} f={Math.round(sv * fps)} bits={bits} />
      </ThreeCanvas>
      {/* rewind */}
      {rewind > 0 ? (
        <AbsoluteFill style={{background: `repeating-linear-gradient(0deg, rgba(255,255,255,${0.12 * rewind}) 0 3px, rgba(0,0,0,${0.25 * rewind}) 3px 9px)`, backdropFilter: `grayscale(${rewind}) blur(${rewind * 4}px)`}}>
          <div style={{position: 'absolute', top: 420, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 90, color: '#fff', opacity: rewind,
            WebkitTextStroke: '10px #111', paintOrder: 'stroke fill'}}>◀◀ REWIND</div>
        </AbsoluteFill>
      ) : null}
      {/* ending freeze */}
      {endK > 0 ? <AbsoluteFill style={{background: `rgba(0,0,0,${0.25 * endK})`, backdropFilter: `contrast(${1 + 0.15 * endK})`}} /> : null}
      {/* which answer we're watching */}
      {branchB || branchA ? (
        <div style={{position: 'absolute', top: 240, width: W, textAlign: 'center'}}>
          {branchB ? <Pill text="IF YOU PICKED  B · FREEZE" bg="#3a7bd5" pop={i === 0 ? popAt(0.05) : 1} />
            : <Pill text="A · TAKE IT  ✓" bg="#e0a526" pop={i === 6 ? popAt(word(6, 'a')) : 1} />}
        </div>
      ) : null}
      {badEnd ? (
        <div style={{position: 'absolute', top: 470, width: W, textAlign: 'center', transform: `rotate(-6deg) scale(${popAt(word(5, 'face') - 0.1)})`}}>
          <span style={{display: 'inline-block', fontFamily: heavy, fontWeight: 900, fontSize: 120, color: '#ff3b30', border: '12px solid #ff3b30', borderRadius: 20,
            padding: '0 30px', background: 'rgba(0,0,0,0.35)', WebkitTextStroke: '6px #111', paintOrder: 'stroke fill', letterSpacing: 4}}>BAD ENDING</span>
        </div>
      ) : null}
      {/* rules, with what happened to them */}
      {i >= 7 && i <= 12 ? (
        <div style={{position: 'absolute', top: 360, left: 60, display: 'flex', flexDirection: 'column', gap: 12}}>
          {RULES.map((r) => {
            const broken = r.n === 1 && struck;
            const ok = r.n === 3 && saved;
            return (
              <div key={r.n} style={{position: 'relative', opacity: broken ? 0.85 : 1}}>
                <Badge n={r.n} text={ok ? `${r.text}  ✓` : r.text} big={false} flash={r.n === 1 ? ruleFlash(word(7, 'move')) : 0} pop={1} />
                {broken ? <div style={{position: 'absolute', left: 8, right: 8, top: '50%', height: 7, background: '#ff3b30', borderRadius: 4, transform: 'rotate(-2deg)'}} /> : null}
                {ok ? <div style={{position: 'absolute', inset: 0, borderRadius: 14, boxShadow: `0 0 ${24 + 20 * ruleFlash(L(12))}px #3ddc84`, border: '4px solid #3ddc84'}} /> : null}
              </div>
            );
          })}
        </div>
      ) : null}
      {clock ? (
        <div style={{position: 'absolute', top: 250, right: 60, fontFamily: '"Courier New", monospace', fontWeight: 700, fontSize: 46, color: i === 13 ? '#ffd27a' : '#ff5a4a',
          background: 'rgba(8,6,10,0.75)', border: '4px solid #111', borderRadius: 12, padding: '4px 16px', marginTop: branchB ? 110 : 0}}>{clock}</div>
      ) : null}
      {cap ? (
        <div style={{position: 'absolute', top: 1110, left: 100, width: 880, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 1.0,
          color: cap.hot ? '#ffd23a' : '#fff', WebkitTextStroke: `${Math.round(capSize * 0.12)}px #111`, paintOrder: 'stroke fill', textShadow: '0 7px 0 rgba(0,0,0,.5)',
          transform: `scale(${capPop})`, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>{cap.text}</div>
      ) : null}
      {/* audio */}
      <Audio src={staticFile('sfx/drone.wav')} volume={quiet} loop />
      {timing.lines.map((ln, k) => (
        <Sequence key={k} from={Math.round(plan.lineStarts[k] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>
      ))}
      {sfx.map(([file, t, v], k) => (
        <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={90}><Audio src={staticFile(file)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
export const rules2Frames = (ep: StoryEpisode, t: Timing) => Math.ceil(Math.max(buildPlan(ep, t).end + END_HOLD, MIN_LEN) * FPS);
