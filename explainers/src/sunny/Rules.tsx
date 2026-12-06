// Rules #1 - The Scarecrow. 2nd-person horror rules dilemma in the Sunny 3D look.
// Format after a rules-horror reel (rules taught -> the rules collide -> "A or B?", answer
// withheld for Part 2). Story, characters, places: all our own.
import React from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Cam, CamRig, Countryside, Grade, H, Hero, NIGHT, Outfit, PIP, Pose, Sky, SunnyPost, V, W, clamp01, easeOut, lerp, smoother, useHeroKit, useSkyEnv} from './engine';
import {Bale, BARN, Barn, Cornfield, CrowPose, HayPile, Ladder, Lantern, Moon, Pole, Scarecrow, Stars, useCrowKit, useHay} from './farm';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, buildPlan} from '../story/timeline';

export const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
export const END_EXTRA = 2.2;

// ───────────────────────── world layout ─────────────────────────
export const HAY = V(-1.4, 0, 1.3);
export const PIP_AT = V(-1.4, -0.42, 1.36);
export const PIP_HEAD = V(-1.4, 1.0, 1.36);
export const GP0 = V(-2.7, 0, 1.15);
export const LAD_BASE = V(1.5, 0, -0.75);
export const LAD_TOP = V(1.5, 3.0, -1.3);
export const POLE = V(30, 0, -30);
export const ROAD_X = 60;
export const DOOR_BARN = V(70.5, 0, -14);
export const DOOR_X = DOOR_BARN.x - BARN.hd; // world x of that barn's door
export const STOP = V(0.4, 0, 1.0);
export const LEAN_AT = V(0.1, 0, 1.2);
export const LEAN_HEAD = V(-0.66, 1.45, 1.22);
export const MOON_DIR = V(0.12, 0.5, -1).normalize();
export const MOON_P: THREE.Vector3Tuple = [POLE.x + MOON_DIR.x * 300, MOON_DIR.y * 300, POLE.z + MOON_DIR.z * 300];
export const GRANDPA: Outfit = {coat: '#7b5a3a', hat: '#5a6a7a', trim: '#e6dcc8', boots: '#3b2a20', skin: '#f3ece0', bare: true, beard: '#f1efe9'};
export const TREES = [
  {p: [8, 0, -12] as THREE.Vector3Tuple, s: 1.5, hue: 3}, {p: [-9, 0, -16] as THREE.Vector3Tuple, s: 1.7, hue: 2},
  {p: [24, 0, -42] as THREE.Vector3Tuple, s: 1.8, hue: 3}, {p: [38, 0, -45] as THREE.Vector3Tuple, s: 2.0, hue: 2},
  {p: [52, 0, -30] as THREE.Vector3Tuple, s: 1.6, hue: 0}, {p: [67, 0, -32] as THREE.Vector3Tuple, s: 1.9, hue: 3},
  {p: [54, 0, -6] as THREE.Vector3Tuple, s: 1.5, hue: 1}, {p: [66, 0, -2] as THREE.Vector3Tuple, s: 1.7, hue: 2},
];
export const HOLES: [number, number, number, number][] = [[-5.4, 5.4, -7.4, 7.4], [62, 78, -22, -6], [41, 56, -32, -16], [24, 36, -36, -24]];

// ───────────────────────── per-line shot data ─────────────────────────
type SceneId = 'barn' | 'field' | 'road' | 'door' | 'end';
type ShotFn = (u: number, d: number) => Cam; // u = seconds into the line, d = line duration
export const cam = (pos: THREE.Vector3, look: THREE.Vector3, fov: number, focus: number, coc: number): Cam => ({pos, look, fov, focus, coc});
export const push = (a: Cam, b: Cam, k: number): Cam => ({pos: a.pos.clone().lerp(b.pos, k), look: a.look.clone().lerp(b.look, k), fov: lerp(a.fov, b.fov, k), focus: lerp(a.focus, b.focus, k), coc: lerp(a.coc, b.coc, k)});
const dist = (a: THREE.Vector3, b: THREE.Vector3) => a.distanceTo(b);
export const ecu = (from: THREE.Vector3, at: THREE.Vector3, fov: number, coc: number) => cam(from, at, fov, dist(from, at), coc);
const crowHeadAt = (base: THREE.Vector3) => base.clone().add(V(0, 1.78, 0));

const SHOTS: {scene: SceneId; shot: ShotFn}[] = [
  /* 0 buries you in the hay */ {scene: 'barn', shot: (u, d) => push(cam(V(0.9, 1.7, 5.0), V(-1.9, 1.0, 1.2), 40, 4.6, 7), cam(V(0.6, 1.6, 4.4), V(-1.9, 1.0, 1.2), 38, 4.0, 8), smoother(u / d))},
  /* 1 he doesn't */ {scene: 'barn', shot: (u, d) => push(ecu(V(-1.65, 1.5, 3.55), V(-2.7, 1.35, 1.15), 34, 15), ecu(V(-1.75, 1.5, 3.35), V(-2.7, 1.38, 1.15), 32, 16), u / d)},
  /* 2 shh */ {scene: 'barn', shot: (u, d) => push(ecu(V(-1.6, 1.5, 3.7), V(-2.55, 1.3, 1.2), 36, 14), ecu(V(-1.4, 1.5, 3.9), V(-2.3, 1.25, 1.2), 38, 13), u / d)},
  /* 3 harvest moon, the scarecrow walks */ {scene: 'field', shot: (u, d) => push(cam(V(31.0, 0.8, -22.5), V(30.2, 3.1, -30), 44, 7.6, 6), cam(V(30.8, 0.9, -24.0), V(30.15, 3.0, -30), 42, 6.1, 7), smoother(u / d))},
  /* 4 replacement since 1931 */ {scene: 'field', shot: (u, d) => push(ecu(V(30.5, 2.1, -28.2), V(30, 2.2, -29.9), 34, 18), ecu(V(30.35, 2.15, -28.7), V(30, 2.2, -29.9), 32, 20), smoother(u / d))},
  /* 5 checks every barn */ {scene: 'road', shot: (u, d) => push(cam(V(ROAD_X + 0.9, 0.55, -7.5), V(ROAD_X, 1.6, -18), 38, 9, 7), cam(V(ROAD_X + 0.8, 0.6, -8.4), V(ROAD_X, 1.6, -17), 36, 7, 8), u / d)},
  /* 6 knocks three times */ {scene: 'door', shot: (u, d) => push(cam(V(DOOR_X - 2.6, 1.6, -12.2), V(DOOR_X - 0.2, 1.5, -14.2), 36, 2.6, 10), cam(V(DOOR_X - 3.2, 1.7, -11.6), V(DOOR_X - 0.6, 1.5, -14.4), 38, 3.4, 9), smoother(u / d))},
  /* 7 rule one */ {scene: 'barn', shot: (u, d) => push(ecu(V(-0.55, 1.2, 3.1), PIP_HEAD.clone().add(V(0, -0.15, 0)), 34, 16), ecu(V(-0.65, 1.18, 2.85), PIP_HEAD.clone().add(V(0, -0.12, 0)), 32, 18), u / d)},
  /* 8 rule two */ {scene: 'field', shot: (u, d) => push(ecu(V(30.6, 1.95, -27.6), V(30, 2.2, -29.9), 30, 20), ecu(V(30.4, 2.05, -28.3), V(30, 2.2, -29.9), 28, 22), u / d)},
  /* 9 rule three: his hat */ {scene: 'field', shot: (u, d) => push(cam(V(30.7, 1.45, -23.9), V(30.05, 1.6, -27.6), 38, 3.4, 12), cam(V(30.6, 1.5, -24.3), V(30.05, 1.6, -27.6), 36, 3.0, 13), u / d)},
  /* 10 makes no sense */ {scene: 'barn', shot: (u, d) => push(ecu(V(-0.85, 1.08, 2.6), PIP_HEAD, 30, 18), ecu(V(-0.95, 1.06, 2.45), PIP_HEAD, 28, 20), u / d)},
  /* 11 grandpa climbs, pulls the ladder */ {scene: 'barn', shot: (u, d) => push(cam(V(-2.8, 1.5, 4.7), V(1.3, 1.9, -1.3), 40, 7.0, 6), cam(V(-2.6, 1.7, 4.4), V(1.6, 2.6, -1.7), 40, 7.0, 6), smoother(u / d))},
  /* 12 midnight */ {scene: 'barn', shot: (u, d) => push(cam(V(2.6, 3.2, 5.4), V(-0.8, 0.8, 0.6), 44, 5.6, 5), cam(V(2.5, 3.1, 5.2), V(-0.8, 0.8, 0.7), 43, 5.4, 5), u / d)},
  /* 13 sneeze */ {scene: 'barn', shot: (u, d) => push(ecu(V(-1.0, 1.05, 2.55), PIP_HEAD, 32, 18), ecu(V(-1.08, 1.03, 2.35), PIP_HEAD, 30, 20), smoother(u / d))},
  /* 14 the barn door opens */ {scene: 'barn', shot: (u, d) => push(cam(V(-1.05, 1.15, 2.7), V(0, 1.7, -7), 40, 9.5, 5), cam(V(-1.0, 1.12, 2.4), V(0, 1.7, -7), 36, 9.2, 5), u / d)},
  /* 15 nobody knocked */ {scene: 'barn', shot: (u, d) => push(cam(V(-0.6, 1.3, 1.6), V(0, 1.75, -7.5), 22, 9.1, 6), cam(V(-0.6, 1.3, 1.6), V(0, 1.8, -7.3), 20, 9.0, 6), u / d)},
  /* 16 straw crunches, closer */ {scene: 'barn', shot: (u, d) => push(cam(V(-0.25, 0.22, 1.9), V(0.2, 0.45, -4), 42, 5, 14), cam(V(-0.2, 0.22, 1.9), V(0.3, 0.5, -3), 42, 2.4, 16), u / d)},
  /* 17 stops right next to you (POV) */ {scene: 'barn', shot: (u, d) => push(cam(PIP_HEAD.clone().add(V(0.05, 0, 0.1)), V(0.4, 1.85, 1.0), 52, 1.9, 6), cam(PIP_HEAD.clone().add(V(0.05, -0.02, 0.1)), V(0.4, 1.95, 1.0), 50, 1.9, 6), u / d)},
  /* 18 knocks on the post */ {scene: 'barn', shot: (u, d) => push(cam(V(-2.4, 1.35, 2.6), V(0.0, 1.3, 0.8), 46, 2.9, 9), cam(V(-2.25, 1.32, 2.45), V(0.0, 1.3, 0.8), 44, 2.75, 10), u / d)},
  /* 19 he doesn't leave */ {scene: 'barn', shot: (u, d) => push(ecu(V(-0.95, 1.02, 2.85), PIP_HEAD.clone().add(V(0, 0.02, 0)), 30, 16), ecu(V(-1.0, 1.02, 2.65), PIP_HEAD.clone().add(V(0, 0.02, 0)), 28, 18), u / d)},
  /* 20 hat off, holds it out (POV) */ {scene: 'barn', shot: (u, d) => push(cam(PIP_HEAD.clone().add(V(0.05, 0, 0.1)), V(0.3, 1.6, 1.0), 48, 1.6, 9), cam(PIP_HEAD.clone().add(V(0.05, 0, 0.1)), V(0.2, 1.35, 1.05), 44, 1.3, 11), smoother(u / d))},
  /* 21 take it and you move */ {scene: 'barn', shot: (u, d) => push(ecu(V(-0.75, 1.1, 2.55), PIP_HEAD, 32, 18), ecu(V(-0.85, 1.08, 2.35), PIP_HEAD, 28, 20), u / d)},
  /* 22 bends down (POV) */ {scene: 'barn', shot: (u, d) => push(cam(PIP_HEAD.clone().add(V(0.05, 0, 0.1)), V(0.3, 1.7, 1.05), 46, 1.7, 8), cam(PIP_HEAD.clone().add(V(0.02, 0, 0.08)), LEAN_HEAD, 46, 0.85, 10), smoother(u / d))},
  /* 23 take it, or freeze? */ {scene: 'end', shot: () => cam(PIP_HEAD.clone().add(V(0.02, 0, 0.08)), LEAN_HEAD, 46, 0.85, 10)},
];

// ───────────────────────── character tracks ─────────────────────────
type Ctx = {s: number; i: number; u: number; d: number; L: (k: number) => number; word: (line: number, w: string, nth?: number) => number};
const crowTrack = (c: Ctx): {at: THREE.Vector3; rotY: number; pose: CrowPose; onPole: boolean} => {
  const {s, i, u, L, word} = c;
  if (i <= 4 || i === 8) { // on the pole in the field
    const turn = i === 3 ? smoother((s - word(3, 'walks')) / 0.5) : 1;
    return {at: POLE.clone().add(V(0, 0.32, 0.1)), rotY: 0, onPole: true,
      pose: {armsOut: 1, tilt: 0.28 - turn * 0.18, look: lerp(-0.5, 0.1, turn), glint: i === 3 ? turn : 1, grin: i === 4 ? 0.4 + 0.6 * smoother(u / 3) : 0.4}};
  }
  if (i === 5) { // walking the road
    const k = (s - L(5)) / 3.3;
    return {at: V(ROAD_X, 0, lerp(-22, -14.5, k)), rotY: 0, onPole: false, pose: {walk: s * 6.5, walkAmt: 1, glint: 1, tilt: 0.12}};
  }
  if (i === 6) { // at the neighbour's door: three knocks, then turns away
    const leave = word(6, 'nobody');
    const turn = smoother((s - leave - 0.4) / 0.7);
    const knocks = [0, 1, 2].map((n) => word(6, 'three') + 0.25 + n * 0.42);
    const tap = Math.max(0, ...knocks.map((t) => Math.exp(-Math.pow((s - t) * 9, 2))));
    const walkOff = Math.max(0, s - leave - 0.9);
    return {at: V(DOOR_X - 0.95 - walkOff * 0.9, 0, -14 + walkOff * 0.4), rotY: lerp(Math.PI / 2, -Math.PI / 2 + 0.3, turn), onPole: false,
      pose: {handR: turn < 0.3 ? V(0.12, 1.5, 0.62 + tap * 0.14) : undefined, walk: s * 6, walkAmt: turn > 0.5 ? 1 : 0, glint: 1, tilt: 0.1}};
  }
  if (i === 9) { // rule three preview: offering the hat, in the field
    return {at: V(30.05, 0, -27.6), rotY: 0, onPole: false, pose: {hatInHand: true, handR: V(0.25, 0.95, 0.5), glint: 1, grin: 0.7, tilt: 0.15}};
  }
  // inside our barn
  const door = V(0, 0, -7.7);
  if (i < 14) return {at: V(0, -20, -40), rotY: 0, onPole: false, pose: {}}; // offstage
  if (i === 14 || i === 15) {
    const tl = i === 15 ? smoother((s - L(15)) / 0.6) : 0;
    return {at: door, rotY: 0, onPole: false, pose: {tilt: lerp(0, 0.35, tl), glint: 1, grin: 0.6}};
  }
  const walkT0 = L(16) - 0.2;
  const walkT1 = L(17) + 1.2;
  if (i === 16 || (i === 17 && s < walkT1)) {
    const k = clamp01((s - walkT0) / (walkT1 - walkT0));
    const path = door.clone().lerp(STOP, k);
    const rot = lerp(0, -Math.PI / 2, smoother((k - 0.75) / 0.25));
    return {at: path, rotY: rot, onPole: false, pose: {walk: s * 5.2, walkAmt: 1 - smoother((k - 0.9) / 0.1), glint: 1, grin: 0.6, tilt: 0.1}};
  }
  const base = {at: STOP.clone(), rotY: -Math.PI / 2, onPole: false};
  if (i === 17) return {...base, pose: {glint: 1, grin: 0.7, look: 0.15, tilt: 0.2}};
  if (i === 18) {
    const knocks = ['once', 'twice', 'three'].map((w) => word(18, w) - 0.08);
    const tap = Math.max(0, ...knocks.map((t) => Math.exp(-Math.pow((s - t) * 9, 2))));
    return {...base, pose: {handL: V(-0.44, 1.42, 0.55 + tap * 0.12), glint: 1, grin: 0.7, look: 0.25, tilt: 0.15}};
  }
  if (i === 19) return {...base, pose: {glint: 1, grin: 0.9, look: 0.3, tilt: 0.3}};
  if (i === 20) {
    const k = smoother(u / 2.0);
    const off = u > 0.9;
    const hand = k < 0.45 ? V(0.2, 1.3, 0.1).lerp(V(0.12, 2.05, 0.05), k / 0.45) : V(0.12, 2.05, 0.05).lerp(V(0.25, 0.95, 0.5), (k - 0.45) / 0.55);
    return {...base, pose: {hatInHand: off, handR: hand, glint: 1, grin: 0.8, look: 0.2}};
  }
  if (i === 21) return {...base, pose: {hatInHand: true, handR: V(0.25, 0.95, 0.5), glint: 1, grin: 0.8, look: 0.2}};
  // 22/23: steps in and bends down to your face
  const k = i === 22 ? smoother((s - L(22) - 0.3) / 3.6) : 1;
  return {at: STOP.clone().lerp(LEAN_AT, k), rotY: -Math.PI / 2 - 0.12 * k, onPole: false,
    pose: {hatInHand: true, handR: V(0.25, 0.95, 0.5).lerp(V(0.35, 0.9, 0.5), k), bend: k * 0.8, glint: 1, grin: 0.8 + 0.2 * k, tilt: 0.2 + 0.2 * k}};
};
const grandpaTrack = (c: Ctx): {at: THREE.Vector3; rotY: number; pose: Pose} => {
  const {s, i, L, word} = c;
  const facePile = 1.45;
  if (i <= 2) {
    const hold = i === 0 && s < word(0, 'hay') + 0.2;
    const shh = i === 2 && s < word(2, 'coming');
    return {at: GP0, rotY: i === 0 ? facePile : lerp(facePile, 0.43, smoother((s - L(1)) / 0.4)),
      pose: {mood: i === 0 ? 'grin' : 'worried', blink: (Math.floor(s * 30) % 90) < 3,
        handR: hold ? V(0.15, 0.95, 0.42) : shh ? V(0.04, 1.33, 0.34) : undefined, handL: hold ? V(-0.15, 0.95, 0.42) : undefined,
        look: i === 2 && !shh ? -0.6 : 0}};
  }
  if (i < 7) return {at: GP0, rotY: 0.43, pose: {mood: 'worried'}};
  if (i < 11) return {at: LAD_BASE.clone().add(V(0, 0, 0.35)), rotY: Math.PI, pose: {mood: 'worried'}};
  if (i === 11) { // climb, pull it up
    const t = s - L(11) + 0.6;
    const k = clamp01((t - 0.6) / 1.9);
    const p = LAD_BASE.clone().add(V(0, 0, 0.35)).lerp(LAD_TOP.clone().add(V(0, -0.1, 0.25)), k);
    if (t < 2.5) return {at: p, rotY: Math.PI, pose: {walk: s * 7, walkAmt: 0.8, armsUp: 0.7, mood: 'worried'}};
    return {at: V(1.9, 2.98, -2.2), rotY: Math.PI - 2.6, pose: {mood: 'worried', handR: V(0.2, 0.9, 0.5), handL: V(-0.2, 0.9, 0.5)}};
  }
  return {at: V(2.4, 2.98, -3.0), rotY: 0.3, pose: {mood: 'worried', blink: true}}; // hiding in the loft, eyes shut
};
const pipTrack = (c: Ctx): Pose => {
  const {s, i, word} = c;
  const blink = (Math.floor(s * 30) % 97) < 3;
  if (i === 0) return {mood: s > word(0, 'laugh') - 0.2 ? 'grin' : 'smile', blink};
  if (i <= 2) return {mood: 'worried', blink, look: i === 2 ? 0.3 : 0};
  if (i <= 12) return {mood: 'worried', blink};
  if (i === 13) return {mood: 'worried', tear: clamp01((s - word(13, 'sneeze') + 0.6) / 0.8), blink: false};
  if (i <= 16) return {mood: 'shock', tear: 0.6};
  return {mood: 'shock', tear: 1, look: i >= 17 && i !== 19 && i !== 21 ? 0.35 : 0};
};

// ───────────────────────── scene ─────────────────────────
const NIGHT_PAL = NIGHT;
const Scene: React.FC<{c: Ctx; shot: Cam; scene: SceneId; f: number}> = ({c, shot, scene, f}) => {
  useSkyEnv(NIGHT_PAL, 0.3);
  const pipKit = useHeroKit(PIP);
  const gpKit = useHeroKit(GRANDPA);
  const crowKit = useCrowKit();
  const hay = useHay();
  const crow = crowTrack(c);
  const gp = grandpaTrack(c);
  const {s, i, L} = c;
  const doorOpen = i < 14 ? 0 : i === 14 ? smoother((s - L(14) - 0.2) / 1.3) : 1;
  const lantern = (i >= 12 ? 0.62 : 1) * (1 + Math.sin(s * 9) * 0.04 + Math.sin(s * 23) * 0.03);
  const ladK = i < 11 ? 0 : i > 11 ? 1 : smoother((s - L(11) - 2.6) / 1.0);
  const ladBase = LAD_BASE.clone().lerp(V(1.6, 3.06, -1.4), ladK);
  const ladTop = LAD_TOP.clone().lerp(V(1.7, 3.1, -4.4), ladK);
  const interior = scene === 'barn' || scene === 'end';
  const moonTgt = interior ? V(0, 0, -2) : scene === 'field' ? POLE.clone() : V(ROAD_X + 2, 0, -14);
  const lightPos = moonTgt.clone().addScaledVector(MOON_DIR, 30);
  const grade: Grade = interior ? {exposure: 1.35, sat: 1.12, tint: [1.0, 0.98, 1.04], vig: 0.5, bloom: 0.55, ao: 0.85}
    : {exposure: 1.55, sat: 1.05, tint: [0.9, 0.97, 1.12], vig: 0.48, bloom: 0.6, ao: 0.7};
  const tgt = React.useMemo(() => new THREE.Object3D(), []);
  tgt.position.copy(moonTgt);
  const fillTgt = React.useMemo(() => new THREE.Object3D(), []);
  fillTgt.position.copy(shot.look);
  return (
    <>
      <CamRig c={shot} />
      <Sky pal={NIGHT_PAL} clouds={[{p: [-60, 60, -220], s: 70, seed: 7}, {p: [80, 70, -240], s: 80, seed: 8}]} cloudTint={0.22} t={s} />
      <Stars />
      <Moon p={MOON_P} r={24} />
      <fog attach="fog" args={['#121a33', 25, 160]} />
      <primitive object={tgt} />
      <hemisphereLight args={['#3a4c88', '#1a130c', interior ? 0.16 : 0.4]} />
      {interior ? <pointLight position={[0.8, 2.2, 4.2]} color="#ffc48a" intensity={3.2} distance={9} decay={1.6} /> : null}
      {[17, 20, 22, 23].includes(i) ? <pointLight position={PIP_HEAD.clone().add(V(0.15, 0.3, 0.1))} color="#ffbe80" intensity={2.2} distance={3.5} decay={1.5} /> : null}
      <primitive object={fillTgt} />
      {!interior ? <directionalLight position={shot.pos.clone().add(V(1.2, 2.2, 0.6))} target={fillTgt} color="#c9d6ff" intensity={1.6} /> : null}
      <directionalLight position={lightPos} target={tgt} color="#9db2ff" intensity={interior ? 1.1 : 2.4} castShadow
        shadow-mapSize-width={4096} shadow-mapSize-height={4096} shadow-bias={-0.0005} shadow-normalBias={0.02}
        shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={11} shadow-camera-bottom={-11} shadow-camera-near={1} shadow-camera-far={70} />
      <Countryside trees={TREES} road={{x: ROAD_X, w: 4}} tufts={4200} area={[35, -20, 90, 60]} holes={HOLES} grassColor="#c9d4b8" />
      <Cornfield c={[POLE.x, 0, POLE.z]} w={22} d={14} clear={2.2} n={1500} aisle={1.3} />
      <Pole at={[POLE.x, 0, POLE.z]} />
      {/* our barn */}
      <Barn door={doorOpen} />
      <Lantern at={[-0.9, 2.55, 0.62]} k={lantern} />
      <HayPile at={[HAY.x, 0, HAY.z]} s={[1.5, 0.8, 1.3]} seed={1} hay={hay} />
      <HayPile at={[-3.6, 0, -4.5]} s={[1.8, 1.2, 1.6]} seed={2} hay={hay} />
      <HayPile at={[3.4, 3.0, -5.2]} s={[1.4, 0.9, 1.2]} seed={3} hay={hay} />
      <Bale at={[-4.0, 0, 3.0]} r={0.2} hay={hay} /><Bale at={[-3.9, 0.6, 3.1]} r={-0.1} hay={hay} /><Bale at={[3.9, 0, 1.5]} r={1.4} hay={hay} />
      <Bale at={[-4.1, 0, -1.6]} r={0.1} hay={hay} />
      <Ladder base={ladBase} top={ladTop} />
      {/* neighbours' barns on the road */}
      <Barn p={[DOOR_BARN.x, 0, DOOR_BARN.z]} r={Math.PI / 2} inside={false} window={false} />
      <Barn p={[48.5, 0, -24]} r={-Math.PI / 2} inside={false} window={false} />
      {/* characters */}
      {[17, 20, 22, 23].includes(i) ? null : <Hero at={PIP_AT} rotY={0.35} kit={pipKit} pose={pipTrack(c)} />}
      <Hero at={gp.at} rotY={gp.rotY} kit={gpKit} pose={gp.pose} />
      <Scarecrow at={crow.at} rotY={crow.rotY} kit={crowKit} pose={crow.pose} />
      <SunnyPost focus={shot.focus} coc={shot.coc} fov={shot.fov} frame={f} grade={grade} />
    </>
  );
};

// ───────────────────────── HUD ─────────────────────────
export const RULES = [{n: 1, text: "DON'T MOVE"}, {n: 2, text: 'NEVER LOOK AT HIS FACE'}, {n: 3, text: 'IF HE OFFERS HIS HAT, TAKE IT'}];
export const Badge: React.FC<{n: number; text: string; big: boolean; flash: number; pop: number}> = ({n, text, big, flash, pop}) => {
  const red = `rgba(214,40,40,${0.35 + 0.65 * flash})`;
  return big ? (
    <div style={{transform: `scale(${pop})`, textAlign: 'center', fontFamily: heavy, fontWeight: 900}}>
      <div style={{display: 'inline-block', background: '#d62828', color: '#fff', fontSize: 66, padding: '8px 34px', borderRadius: 18, letterSpacing: 3,
        border: '6px solid #111', boxShadow: '0 10px 0 rgba(0,0,0,.55)'}}>RULE {n}</div>
      <div style={{marginTop: 18, color: '#fff', fontSize: text.length > 16 ? 70 : 96, lineHeight: 1.0, WebkitTextStroke: '12px #111', paintOrder: 'stroke fill',
        textShadow: '0 8px 0 rgba(0,0,0,.5)', padding: '0 60px'}}>{text}</div>
    </div>
  ) : (
    <div style={{display: 'flex', alignItems: 'center', gap: 12, background: flash > 0.05 ? red : 'rgba(10,8,12,0.72)', border: '4px solid #111', borderRadius: 14,
      padding: '6px 16px 6px 8px', fontFamily: heavy, fontWeight: 900, color: '#fff', fontSize: 30, transform: `scale(${1 + flash * 0.08})`, transformOrigin: 'left center'}}>
      <span style={{background: '#d62828', borderRadius: 8, padding: '2px 10px', fontSize: 24}}>RULE {n}</span>
      <span>{text}</span>
    </div>
  );
};

export const RulesScarecrow: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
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
  const i = plan.lineStarts.reduce((a, st, k) => (s >= st - 0.05 ? k : a), 0);
  const u = s - L(i);
  const d = (plan.lineEnds[i] - L(i)) + 0.15;
  const c: Ctx = {s, i, u, d, L, word};
  const {scene, shot} = SHOTS[i];
  const shotCam = shot(u, d);
  const endK = i === 23 ? clamp01((s - L(23)) / 0.35) : 0;

  // captions
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const capIdx = caps.findIndex((x) => s >= x.start && s < x.end);
  const cap = capIdx >= 0 && i < 23 && (i < 7 || i > 9) ? caps[capIdx] : null;
  const capSize = cap ? Math.min(cap.hot ? 112 : 96, 840 / (cap.text.length * 0.74)) : 0;
  const capPop = cap ? 0.6 + 0.4 * spring({frame: f - Math.round(cap.start * fps), fps, config: {damping: 10, stiffness: 260}}) : 1;

  // rule badges
  const intro = [L(7), L(8), L(9)];
  const ruleEnd = [plan.lineEnds[7], plan.lineEnds[8], plan.lineEnds[9]];
  const flashAt = (n: number) => {
    const times = n === 1 ? [word(21, 'move')] : n === 3 ? [word(21, 'three')] : [word(22, 'face')];
    return Math.max(0, ...times.map((t) => (s >= t ? Math.exp(-(s - t) * 1.2) * (0.6 + 0.4 * Math.abs(Math.sin((s - t) * 9))) : 0)));
  };
  const bigRule = i >= 7 && i <= 9 ? i - 7 : -1;
  const showStack = i >= 8 && i < 23 && SHOTS[i].scene !== 'end';

  // clock
  const clockMins = i < 10 ? null : i === 10 ? 57 : i === 11 ? (u > 1.8 ? 59 : 58) : 60 + Math.max(0, i - 12) + (i >= 16 ? 1 : 0);
  const clockStr = clockMins === null ? '' : clockMins < 60 ? `11:${clockMins} PM` : `12:${String(clockMins - 60).padStart(2, '0')} AM`;
  const midnightPulse = i === 12 ? Math.exp(-(s - L(12)) * 2.5) : 0;

  // knocks / sfx timeline
  const knocks6 = [0, 1, 2].map((n) => word(6, 'three') + 0.25 + n * 0.42);
  const knocks18 = ['once', 'twice', 'three'].map((w) => word(18, w) - 0.08);
  const steps = Array.from({length: 9}, (_, k) => L(16) - 0.1 + k * 0.58);
  const sfx: [string, number, number][] = [
    ...knocks6.map((t) => ['sfx/knock.wav', t, 0.8] as [string, number, number]),
    ...knocks18.map((t) => ['sfx/knock.wav', t, 1.0] as [string, number, number]),
    ...steps.map((t, k) => ['sfx/straw.wav', t, 0.45 + k * 0.05] as [string, number, number]),
    ['sfx/creak.wav', L(14) + 0.15, 0.7],
    ['sfx/bell.wav', L(12), 0.55],
    ['sfx/whoosh.wav', L(3) - 0.15, 0.35],
    ['sfx/whoosh.wav', L(7) - 0.1, 0.3],
    ['sfx/sting.wav', L(23), 0.9],
    ['sfx/sting.wav', word(22, 'face'), 0.55],
  ];

  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
        <Scene c={c} shot={shotCam} scene={scene} f={i === 23 ? Math.round(L(23) * fps) : f} />
      </ThreeCanvas>
      {/* end: desaturate + choice card */}
      {i === 23 ? <AbsoluteFill style={{backdropFilter: `grayscale(${endK}) contrast(${1 + 0.2 * endK})`, background: `rgba(0,0,0,${0.35 * endK})`}} /> : null}
      {i === 23 ? (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: heavy, fontWeight: 900, opacity: endK}}>
          <div style={{position: 'absolute', top: 330, color: '#fff', fontSize: 64, WebkitTextStroke: '10px #111', paintOrder: 'stroke fill', textShadow: '0 8px 0 rgba(0,0,0,.5)'}}>WHAT DO YOU DO?</div>
          <div style={{position: 'absolute', top: 760, display: 'flex', gap: 36, transform: `scale(${0.8 + 0.2 * spring({frame: f - Math.round(L(23) * fps), fps, config: {damping: 9}})})`}}>
            {[['A', 'TAKE IT', '#e0a526'], ['B', 'FREEZE', '#3a7bd5']].map(([k, t, col], n) => (
              <div key={k} style={{width: 400, height: 300, background: col, border: '8px solid #111', borderRadius: 30, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 14px 0 rgba(0,0,0,.6)', transform: `rotate(${n ? 2 : -2}deg)`}}>
                <div style={{fontSize: 120, color: '#fff', WebkitTextStroke: '10px #111', paintOrder: 'stroke fill', lineHeight: 1}}>{k}</div>
                <div style={{fontSize: 66, color: '#fff', WebkitTextStroke: '9px #111', paintOrder: 'stroke fill'}}>{t}</div>
              </div>
            ))}
          </div>
          <div style={{position: 'absolute', top: 1130, color: '#ffd23a', fontSize: 58, WebkitTextStroke: '9px #111', paintOrder: 'stroke fill'}}>COMMENT A OR B</div>
          <div style={{position: 'absolute', top: 1215, color: '#fff', fontSize: 40, WebkitTextStroke: '7px #111', paintOrder: 'stroke fill'}}>ANSWER IN PART 2</div>
        </AbsoluteFill>
      ) : null}
      {/* rule stack */}
      {showStack ? (
        <div style={{position: 'absolute', top: 240, left: 60, display: 'flex', flexDirection: 'column', gap: 12}}>
          {RULES.map((r, k) => (s >= ruleEnd[k] - 0.2 && bigRule !== k ? <Badge key={k} n={r.n} text={r.text} big={false} flash={flashAt(r.n)} pop={1} /> : null))}
        </div>
      ) : null}
      {bigRule >= 0 ? (
        <div style={{position: 'absolute', top: i === 7 ? 1060 : 400, width: W}}>
          <Badge n={RULES[bigRule].n} text={RULES[bigRule].text} big flash={0} pop={0.5 + 0.5 * spring({frame: f - Math.round(intro[bigRule] * fps), fps, config: {damping: 8, stiffness: 220}})} />
        </div>
      ) : null}
      {clockStr && i < 23 ? (
        <div style={{position: 'absolute', top: 250, right: 60, fontFamily: '"Courier New", monospace', fontWeight: 700, fontSize: 46 + midnightPulse * 18, color: clockMins! >= 60 ? '#ff5a4a' : '#f3e7c9',
          background: 'rgba(8,6,10,0.75)', border: '4px solid #111', borderRadius: 12, padding: '4px 16px', textShadow: midnightPulse > 0.05 ? '0 0 18px #ff3a2a' : 'none'}}>{clockStr}</div>
      ) : null}
      {cap ? (
        <div style={{position: 'absolute', top: 1110, left: 100, width: 880, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 1.0,
          color: cap.hot ? '#ffd23a' : '#fff', WebkitTextStroke: `${Math.round(capSize * 0.12)}px #111`, paintOrder: 'stroke fill', textShadow: '0 7px 0 rgba(0,0,0,.5)',
          transform: `scale(${capPop})`, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>{cap.text}</div>
      ) : null}
      {/* audio */}
      <Audio src={staticFile('sfx/drone.wav')} volume={0.32} loop />
      {timing.lines.map((ln, k) => (
        <Sequence key={k} from={Math.round(plan.lineStarts[k] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>
      ))}
      {sfx.map(([file, t, v], k) => (
        <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={90}><Audio src={staticFile(file)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
export const rulesFrames = (ep: StoryEpisode, t: Timing) => Math.ceil((buildPlan(ep, t).end + END_EXTRA) * FPS);
