// TRAINING PIECE (not for posting, owner request 2026-12-17): copy the FILM GRAMMAR of an anime "death battle"
// reference (Krampus vs a folklore spirit, AI-anime, @oz_culturex5) with our own Sunny 3D cast and sets.
// What is copied: one power colour per fighter (blue lightning vs neon green), the fight TRAVELS
// (pines -> town gate -> street -> rooftops -> street -> square with a Christmas tree), huge scale contrast
// (tiny silhouettes against a giant moon vs full-screen close-ups), ~1 cut a second with a fast-cut burst on the
// final clash, impacts that move the world (snow, cars, roofs), no narrator, no text, a long quiet tableau.
// Built as a storyboard: SHOTS[] - each shot owns its camera and its staging (cuts don't need continuity).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {useThree} from '@react-three/fiber';
import {H, Hero, NIGHT, Pose, Sky, SunnyPost, V, W, canvasTex, clamp01, easeOut, hash, lerp, smoother, std, useHeroKit, useSkyEnv} from '../sunny/engine';
import {Bolt, SpeedLines, glowTex, plasterTex, smokeTex} from './JobFightTest';
import {CARMECH, F1MECH, Mats, Sedan, WheelGun, Wrench, gunTip} from './JobFight3';

const FPS = 30;
const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
const yaw = (v: THREE.Vector3, rot: number) => v.clone().applyAxisAngle(V(0, 1, 0), rot);
const handW = (p: THREE.Vector3, rot: number, h: THREE.Vector3) => p.clone().add(yaw(h, rot));
const fd = (rot: number) => V(Math.sin(rot), 0, Math.cos(rot));
const toward = (a: THREE.Vector3, b: THREE.Vector3) => Math.atan2(b.x - a.x, b.z - a.z);
const arc = (a: THREE.Vector3, b: THREE.Vector3, k: number, h: number) => a.clone().lerp(b, k).add(V(0, h * Math.sin(Math.PI * clamp01(k)), 0));

type Col = 'b' | 'g' | 'w';
type Fig = {p: THREE.Vector3; rot: number; pose: Pose; spin?: number; back?: number; armed?: boolean; wr?: number; aim?: THREE.Vector3; hide?: boolean};
type FX =
  | {k: 'beam'; a: THREE.Vector3; b: THREE.Vector3; col: Col; w?: number; jag?: number; seed?: number}
  | {k: 'burst'; at: THREE.Vector3; t0: number; n: number; col: Col; spread?: number; seed: number}
  | {k: 'cloud'; at: THREE.Vector3; t0: number; size: number; dur?: number; seed: number}
  | {k: 'ring'; at: THREE.Vector3; r: number; o: number}
  | {k: 'glow'; at: THREE.Vector3; s: number; col: Col}
  | {k: 'tire'; at: THREE.Vector3; spin: number; s: number}
  | {k: 'shield'; at: THREE.Vector3; n: THREE.Vector3; s: number}
  | {k: 'ghostCar'; at: THREE.Vector3; rot: number; s: number; o: number}
  | {k: 'ghostWrench'; at: THREE.Vector3; s: number; o: number}
  | {k: 'wave'; col: Col; x0: number; x1: number; z: number; t: number};
type Cam = {pos: THREE.Vector3; look: THREE.Vector3; fov: number; focus: number; coc: number; roll?: number; shake?: number};
type Stage = {m?: Fig; f?: Fig; fx: FX[]; moon?: THREE.Vector3; sat?: number; white?: number; invert?: boolean; tint?: string; lights?: number[]; carRock?: [number, number, number]; gateBroken?: boolean; flicker?: boolean; wrenchOnGround?: boolean; speed?: boolean; fill?: THREE.Vector3};
type ShotDef = {d: number; cam: (u: number, t: number) => Cam; stage: (u: number, t: number) => Stage; sfx?: [string, number, number][]};

const cam = (pos: THREE.Vector3, look: THREE.Vector3, x: Partial<Cam> = {}): Cam => ({pos, look, fov: 50, focus: pos.distanceTo(look), coc: 3, ...x});
const orbit = (c: THREE.Vector3, r: number, a: number, h: number, ly: number, x: Partial<Cam> = {}) => cam(c.clone().add(V(Math.sin(a) * r, 0, Math.cos(a) * r)).setY(h), c.clone().setY(ly), {focus: r, ...x});

// ───────────────────────── poses ─────────────────────────
const P = {
  stand: (mood: Pose['mood'] = 'angry'): Pose => ({mood, lean: 0.06, handL: V(-0.18, 1.0, 0.28), handR: V(0.22, 1.0, 0.28)}),
  gun: (mood: Pose['mood'] = 'smug'): Pose => ({mood, lean: 0.06, handL: V(-0.12, 1.15, 0.4), handR: V(0.05, 1.25, 0.5)}),
  lunge: (mood: Pose['mood'] = 'angry'): Pose => ({mood, lean: 0.25, handL: V(-0.08, 1.25, 0.45), handR: V(0.08, 1.4, 0.6)}),
  run: (t: number, mood: Pose['mood'] = 'angry'): Pose => ({mood, lean: 0.4, walk: t * 15, walkAmt: 1, handL: V(-0.2, 0.9, 0.15), handR: V(0.2, 0.95, 0.3)}),
  fly: (): Pose => ({mood: 'shock', armsUp: 0.8}),
  jump: (mood: Pose['mood'] = 'angry'): Pose => ({mood, armsUp: 0.45, lean: 0.2}),
};
const M0 = (p: THREE.Vector3, rot: number, pose: Pose, x: Partial<Fig> = {}): Fig => ({p, rot, pose, armed: true, ...x});

// ───────────────────────── the map (one long world along +x) ─────────────────────────
// pines x < -26 · gate x -24 · street x -22..26 (houses at z -6) · square + tree x 34
const TREE = V(34, 0, -1.5);
const CARS = [-16, -10.5, -5, 1, 7, 13].map((x, i) => ({p: V(x, 0, -3.1), col: ['#7d2f2a', '#2f6b8a', '#c8a23a', '#4a6b3a', '#8a8f98', '#5a2f6b'][i]}));
const HOUSES = Array.from({length: 15}, (_, i) => ({x: -22 + i * 4.4, z: -6, h: 3.2, col: ['#6e5a4a', '#55606e', '#6b4f45', '#4e5a52'][i % 4]}));
const FRONT = Array.from({length: 15}, (_, i) => ({x: -20 + i * 4.4, z: 10.5, h: 3.2, col: ['#55606e', '#6b4f45', '#4e5a52', '#6e5a4a'][i % 4]})).filter((h) => h.x < 24);
const RIDGE = 3.2 + 2.9 / Math.SQRT2; // 5.25
const PINES = Array.from({length: 90}, (_, i) => {
  const x = -62 + hash(i, 1) * 34, z = -22 + hash(i, 2) * 30;
  return {x, z, s: 0.8 + hash(i, 3) * 0.7};
}).filter((p) => Math.abs(p.z) > 2.6 && p.x < -27 && !(p.z > 3 && p.x > -42)).concat([{x: -28, z: -4.6, s: 1.2}]);

// ───────────────────────── storyboard ─────────────────────────
const MECH0 = V(-36, 0, 0);
const SHOTS: ShotDef[] = [
  { // 1 establishing: him, back to us, under a giant moon in the pines
    d: 1.4, cam: (u) => cam(V(-35.5, 0.55, lerp(4.4, 3.9, u)), V(-36, 2.9, -10)),
    stage: () => ({m: M0(MECH0, Math.PI, {mood: 'angry', handL: V(-0.2, 0.95, 0.2), handR: V(0.24, 0.95, 0.25)}, {wr: 2.7}), fx: [], moon: V(-0.02, 0.45, -1)}),
    sfx: [['wind', 0, 0.5]],
  },
  { // 2 the F1 mechanic bursts out of the trees
    d: 1.0, cam: () => cam(V(-35, 1.25, 6.0), V(-34.6, 1.1, 0)),
    stage: (u, t) => {
      const k = easeOut(u / 0.6), fp = V(-29.5, 0, -3.2).lerp(V(-33.6, 0, 0), k);
      const fx: FX[] = [{k: 'cloud', at: V(-29.5, 0.2, -3.3), t0: 0, size: 0.9, seed: 3}];
      if (u < 0.7) fx.push({k: 'beam', a: V(-29.5, 1.0, -3.2), b: fp.clone().add(V(0, 1.0, 0)), col: 'g', w: 0.05, jag: 0});
      const f = M0(fp, toward(fp, MECH0), u < 0.6 ? P.run(t, 'grin') : P.gun('grin'), {aim: MECH0.clone().add(V(0, 1.2, 0)).sub(handW(fp, toward(fp, MECH0), V(0.05, 1.25, 0.5)))});
      if (u > 0.75) fx.push({k: 'beam', a: gunTip(handW(fp, f.rot, V(0.05, 1.25, 0.5)), f.aim!), b: V(-36, 1.25, 0), col: 'g', w: 0.04, jag: 0.05, seed: Math.floor(t * 30)});
      return {m: M0(MECH0, lerp(Math.PI, Math.PI / 2, ramp(u, 0, 0.3)), P.stand('shock')), f, fx, moon: V(0.3, 0.3, -1)};
    },
    sfx: [['whoosh', 0, 0.8], ['bt-crumble', 0.05, 0.5], ['bt-wheelgun', 0.72, 0.9]],
  },
  { // 3 close: the green stream on his raised wrench
    d: 0.7, cam: () => cam(V(-35.0, 1.5, 1.7), V(-35.7, 1.38, 0), {fov: 46, shake: 0.5}),
    stage: (u, t) => {
      const m = M0(MECH0, Math.PI / 2, {mood: 'angry', lean: -0.1, handL: V(-0.05, 1.25, 0.4), handR: V(0.12, 1.35, 0.42)}, {wr: 0.15});
      const head = handW(MECH0, Math.PI / 2, V(0.12, 1.35, 0.42)).add(V(0.15, 0.6, 0));
      const fr = Math.floor(t * 10);
      return {m, f: M0(V(-33.6, 0, 0), -Math.PI / 2, P.gun()), fx: [
        {k: 'beam', a: V(-33.4, 1.3, 0), b: head, col: 'g', w: 0.05, jag: 0.08, seed: Math.floor(t * 30)},
        {k: 'glow', at: head, s: 0.55 + 0.1 * Math.sin(t * 50), col: 'w'},
        {k: 'burst', at: head, t0: fr / 10, n: 10, col: 'g', seed: fr}, {k: 'burst', at: head, t0: fr / 10, n: 6, col: 'b', seed: fr + 50},
      ]};
    },
    sfx: [['bt-clash', 0, 0.9], ['bt-spark', 0.1, 0.7], ['bt-buzz', 0, 0.5]],
  },
  { // 4 extreme close: his face, blue crawling up his arm
    d: 0.8, cam: (u) => { const h = MECH0.clone().add(V(0, 1.42, 0)); return cam(h.clone().add(V(lerp(1.0, 0.85, u), -0.02, 0.12)), h.clone().add(V(0, -0.04, 0)), {fov: 38, coc: 6}); },
    stage: (u, t) => {
      const fr = Math.floor(t * 30), hand = handW(MECH0, Math.PI / 2, V(0.22, 1.0, 0.28));
      return {m: M0(MECH0, Math.PI / 2, P.stand('angry'), {wr: 0.4}), fx: [0, 1, 2].map((n): FX => ({k: 'beam', a: hand, b: MECH0.clone().add(V(0.1 + hash(fr, n) * 0.2, 1.1 + hash(fr, n + 4) * 0.5, (hash(fr, n + 8) - 0.5) * 0.5)), col: 'b', w: 0.012, jag: 0.25, seed: fr * 3 + n}))
        .concat([{k: 'glow', at: hand, s: 0.5 * u, col: 'b'}])};
    },
    sfx: [['bt-surge', 0, 0.8]],
  },
  { // 5 power reveal: jumper cables cross the screen in an X
    d: 0.5, cam: () => cam(V(-33.2, 1.35, 0), V(-36, 1.3, 0), {shake: 0.8}),
    stage: (u, t) => {
      const fr = Math.floor(t * 30), x = -34.4, k = easeOut(u / 0.35);
      return {m: M0(MECH0, Math.PI / 2, {mood: 'angry', lean: 0.1, handL: V(-0.45, 1.4, 0.25), handR: V(0.45, 1.4, 0.25)}, {wr: 1.0}), tint: 'rgba(40,120,255,0.22)', fx: [
        {k: 'beam', a: V(x, 2.7, -1.4), b: V(x, 2.7, -1.4).lerp(V(x, 0.0, 1.4), k), col: 'b', w: 0.06, jag: 0.12, seed: fr},
        {k: 'beam', a: V(x, 2.7, 1.4), b: V(x, 2.7, 1.4).lerp(V(x, 0.0, -1.4), k), col: 'b', w: 0.06, jag: 0.12, seed: fr + 9},
        {k: 'glow', at: V(x, 1.35, 0), s: 1.6 * k, col: 'b'},
      ]};
    },
    sfx: [['thunder', 0, 0.9], ['bt-snap', 0, 0.8]],
  },
  { // 6 wide: the cables whip him into a pine, the snow comes down
    d: 1.2, cam: () => cam(V(-32.5, 2.0, 7.5), V(-31.2, 1.6, -2), {shake: 0.2}),
    stage: (u, t) => {
      const k = clamp01(u / 0.45), fp = arc(V(-33.6, 0.9, 0), V(-28.4, 1.0, -3.9), k, 1.2);
      const f = u < 0.45 ? M0(fp, -Math.PI / 2, P.fly(), {spin: k * 6, armed: false}) : M0(V(-28.4, lerp(1.0, 0, ramp(u, 0.5, 0.7)), -3.9), toward(V(-28.4, 0, -3.9), MECH0), {mood: 'shock', lean: 0.4}, {back: 0, armed: false});
      const hand = handW(MECH0, Math.PI / 2, V(0.1, 1.25, 0.6));
      const fx: FX[] = [];
      if (u < 0.47) fx.push({k: 'beam', a: hand, b: fp.clone().add(V(0, 1.1, 0)), col: 'b', w: 0.03, jag: 0.3, seed: Math.floor(t * 30)});
      fx.push({k: 'cloud', at: V(-28.2, 2.6, -4.4), t0: 0.54, size: 1.3, dur: 1.4, seed: 7}, {k: 'cloud', at: V(-28.3, 0.2, -3.9), t0: 0.6, size: 0.9, seed: 8}, {k: 'burst', at: V(-28.4, 1.2, -3.9), t0: 0.54, n: 24, col: 'b', spread: 3, seed: 9});
      return {m: M0(MECH0, Math.PI / 2, {mood: 'angry', lean: 0.25, handL: V(-0.2, 1.0, 0.2), handR: V(0.1, 1.25, 0.6)}, {wr: 1.2}), f, fx, moon: V(0.4, 0.35, -1)};
    },
    sfx: [['bt-swoosh', 0, 0.9], ['bt-snap', 0.1, 0.6], ['bt-hit', 0.54, 1.0], ['bt-thud', 0.6, 0.9], ['bt-crumble', 0.62, 0.7]],
  },
  { // 7 extreme close: the wheel gun spinning up green
    d: 0.9,
    cam: (u) => { const p = V(-28.4, 0, -3.9), r = toward(p, MECH0), tip = gunTip(handW(p, r, V(0.08, 1.25, 0.5)), fd(r)); const side = V(Math.cos(r), 0, -Math.sin(r)); return cam(tip.clone().add(side.multiplyScalar(0.85)).add(fd(r).multiplyScalar(0.25)).add(V(0, 0.15, 0)), tip.clone().sub(fd(r).multiplyScalar(0.12)), {fov: 40, coc: 7, shake: 0.15 + 0.4 * u}); },
    stage: (u, t) => {
      const p = V(-28.4, 0, -3.9), r = toward(p, MECH0), tip = gunTip(handW(p, r, V(0.08, 1.25, 0.5)), fd(r));
      return {f: M0(p, r, {mood: 'angry', lean: 0.1, handL: V(-0.1, 1.15, 0.4), handR: V(0.08, 1.25, 0.5)}, {aim: fd(r)}), m: M0(MECH0, Math.PI / 2, P.stand()), fx: [
        {k: 'glow', at: tip, s: 0.08 + 0.3 * u + 0.03 * Math.sin(t * 60), col: 'g'}, {k: 'burst', at: tip, t0: Math.floor(t * 8) / 8, n: 5, col: 'g', spread: 1, seed: Math.floor(t * 8)},
      ]};
    },
    sfx: [['bt-charge', 0, 0.8], ['bt-wheelgun', 0.45, 0.7]],
  },
  { // 8 he vanishes into a green streak; the mechanic turns
    d: 0.8, cam: () => cam(V(-34.4, 1.45, 3.2), V(-36, 1.3, 0)),
    stage: (u) => {
      const a = V(-30, 1.15, 2.1).lerp(V(-40, 1.15, 1.3), ramp(u, 0.15, 0.55)), b = V(-30, 1.15, 2.1).lerp(V(-40, 1.15, 1.3), ramp(u, 0.25, 0.75));
      return {m: M0(MECH0, lerp(Math.PI / 2, 0.4, ramp(u, 0.1, 0.7)), {...P.stand('shock'), look: 0.4 * Math.sin(u * 6)}), fx: u > 0.15 && u < 0.78 ? [{k: 'beam', a, b, col: 'g', w: 0.07, jag: 0}] : [], speed: u > 0.15 && u < 0.6};
    },
    sfx: [['whoosh', 0.12, 0.9]],
  },
  { // 9 through the town gate: he's blasted backwards through it
    d: 1.4, cam: (u) => cam(V(-17.5, 1.3, 1.2), V(-26, 1.7, 0), {shake: u > 0.3 && u < 0.6 ? 0.9 : 0.15}),
    stage: (u, t) => {
      const k = ramp(u, 0.25, 0.7);
      const m = u < 0.7 ? M0(arc(V(-27.5, 1.2, 0), V(-19.6, 0.1, 0.6), k, 0.8), -Math.PI / 2, P.fly(), {spin: -k * 5, armed: false}) : M0(V(-19.6 - 0.4 * easeOut((u - 0.7) / 0.3), 0, 0.6), -Math.PI / 2, {mood: 'angry', lean: 0.55, handL: V(-0.3, 0.5, 0.3), handR: V(0.25, 0.9, 0.3)}, {wr: 1.3});
      m.p.y += u > 0.7 ? -0.3 : 0;
      const fx: FX[] = [{k: 'cloud', at: V(-24, 1.2, 0), t0: 0.42, size: 1.5, dur: 1.2, seed: 11}, {k: 'burst', at: V(-24, 1.6, 0), t0: 0.4, n: 30, col: 'g', spread: 4, seed: 12}, {k: 'cloud', at: V(-19.6, 0, 0.6), t0: 0.98, size: 0.8, seed: 13}];
      if (u > 0.2 && u < 0.7) fx.push({k: 'beam', a: V(-28, 1.4, 0), b: m.p.clone().add(V(-0.6, 0.6, 0)), col: 'g', w: 0.05, jag: 0, seed: 1});
      return {m, f: u > 0.45 ? M0(V(-25.6, 0, 0), Math.PI / 2, P.gun('grin')) : undefined, fx, gateBroken: u > 0.28, moon: V(-1, 0.22, -0.12)};
    },
    sfx: [['bt-boom', 0.4, 0.9], ['bt-crumble', 0.42, 0.8], ['knock', 0.43, 0.8], ['bt-thud', 0.98, 0.9], ['scratch', 1.0, 0.6]],
  },
  { // 10 down the street, moon at the far end: he lands like a meteor
    d: 1.5, cam: () => cam(V(-22.5, 1.9, 1.5), V(-7, 1.2, 0), {shake: 0.1}),
    stage: (u) => {
      const k = ramp(u, 0, 0.35);
      return {m: M0(V(-19.6, 0, 0.9), Math.PI / 2, {mood: 'angry', lean: lerp(0.5, 0.1, ramp(u, 0, 0.5)), handL: V(-0.2, 0.95, 0.3), handR: V(0.22, 1.0, 0.28)}, {wr: 0.6}),
        f: M0(V(-7, lerp(9, 0, k), 0), -Math.PI / 2, u < 0.35 ? P.jump('grin') : P.gun('smug')),
        fx: [{k: 'cloud', at: V(-7, 0, 0), t0: 0.52, size: 1.8, dur: 1.3, seed: 21}, {k: 'burst', at: V(-7, 0.5, 0), t0: 0.52, n: 26, col: 'g', spread: 5, seed: 22}], moon: V(1, 0.15, 0.02)};
    },
    sfx: [['whoosh', 0.2, 0.7], ['boom', 0.52, 0.9], ['bt-crumble', 0.55, 0.7]],
  },
  { // 11 a green beam crosses the whole frame
    d: 0.8, cam: () => cam(V(-15, 1.3, 2.3), V(-15, 1.3, 0), {shake: 0.4}),
    stage: (u, t) => ({m: M0(V(-19.6, 0, 0.9), Math.PI / 2, P.stand()), f: M0(V(-7, 0, 0), -Math.PI / 2, P.gun('angry')), fx: [
      {k: 'beam', a: V(-7, 1.3, 0), b: V(-7, 1.3, 0).lerp(V(-19.4, 1.3, 0.85), ramp(u, 0, 0.3)), col: 'g', w: 0.09, jag: 0.06, seed: Math.floor(t * 30)},
      ...[0, 1, 2, 3, 4].map((n): FX => ({k: 'glow', at: V(-7, 1.3, 0).lerp(V(-19.4, 1.3, 0.85), ((t * 2.2 + n / 5) % 1)), s: 0.28, col: 'g'})),
    ]}),
    sfx: [['bt-buzz', 0, 0.8], ['zap', 0.05, 0.6], ['overload', 0.1, 0.5]],
  },
  { // 12 he bats it away: the beam bends into the sky
    d: 0.7, cam: () => cam(V(-18.0, 1.35, 2.4), V(-19.4, 1.35, 0.6), {shake: 0.6}),
    stage: (u, t) => {
      const mp = V(-19.6, 0, 0.9), wr = lerp(1.8, -0.5, ramp(u, 0.1, 0.4));
      const head = mp.clone().add(V(0.85, 1.55, 0.1));
      const fx: FX[] = u < 0.4 ? [{k: 'beam', a: V(-7, 1.3, 0), b: head, col: 'g', w: 0.08, jag: 0.06, seed: Math.floor(t * 30)}] : [{k: 'beam', a: head, b: V(-16, 7, -6), col: 'g', w: 0.07, jag: 0.06, seed: Math.floor(t * 30)}];
      fx.push({k: 'burst', at: head, t0: 0.25, n: 26, col: 'g', spread: 3, seed: 31}, {k: 'burst', at: head, t0: 0.27, n: 16, col: 'b', spread: 2.5, seed: 32}, {k: 'glow', at: head, s: 0.6 * Math.exp(-Math.max(0, t - 0.25) * 4), col: 'w'});
      return {m: M0(mp, Math.PI / 2, {mood: 'angry', lean: 0.2, handL: V(-0.1, 1.2, 0.4), handR: V(0.15, lerp(1.6, 1.1, ramp(u, 0.1, 0.4)), 0.5)}, {wr}), fx};
    },
    sfx: [['bt-swoosh', 0.1, 0.8], ['bt-clash', 0.25, 1.0], ['bt-shing', 0.27, 0.7], ['bt-boom', 0.3, 0.7]],
  },
  { // 13 mid-street: they meet, weapons locked, the camera circles
    d: 1.0, cam: (u) => orbit(V(-12.5, 0, 0), 3.7, lerp(-0.75, 0.35, u), 1.45, 1.35, {shake: 0.35}),
    stage: (u, t) => {
      const q = 0.03 * Math.sin(t * 47), meet = V(-12.5, 1.5, 0.15), fr = Math.floor(t * 10);
      return {m: M0(V(-13.5 + q, 0, 0), Math.PI / 2, P.lunge(), {wr: 1.2}), f: M0(V(-11.5 + q, 0, 0), -Math.PI / 2, P.lunge(), {aim: meet.clone().sub(V(-11.5, 1.3, 0))}), fx: [
        {k: 'glow', at: meet, s: 0.45 + 0.1 * Math.sin(t * 40), col: 'w'}, {k: 'ring', at: meet, r: 0.2 + 5 * t, o: Math.max(0, 1 - t * 1.6)},
        {k: 'burst', at: meet, t0: fr / 10, n: 8, col: 'g', seed: fr}, {k: 'burst', at: meet, t0: fr / 10, n: 8, col: 'b', seed: fr + 40},
      ]};
    },
    sfx: [['bt-clash', 0, 1.0], ['bt-boom', 0.02, 0.8], ['bt-buzz', 0.1, 0.5], ['bt-spark', 0.3, 0.6]],
  },
  { // 14 the shockwave rocks a parked car, snow slides off the roofs; they leap
    d: 1.0, cam: () => cam(V(-12.5, 2.0, 7.2), V(-12.5, 2.0, -2.5), {shake: 0.5}),
    stage: (u, t) => {
      const k = ramp(u, 0.35, 1);
      return {m: M0(V(-13.5, 0, 0).lerp(V(-13.4, 3.4, -3.4), k), Math.PI / 2, u < 0.35 ? P.lunge() : P.jump(), {wr: 1.2}),
        f: M0(V(-11.5, 0, 0).lerp(V(-11.5, 3.6, -3.4), ramp(u, 0.4, 1)), -Math.PI / 2, u < 0.4 ? P.lunge() : P.jump()),
        carRock: [1, 0.22 * Math.sin(t * 16) * Math.exp(-t * 3), 0.25 * Math.max(0, Math.sin(t * 16)) * Math.exp(-t * 3)],
        fx: [{k: 'ring', at: V(-12.5, 0.6, 0), r: 0.5 + 9 * t, o: Math.max(0, 1 - t * 1.5)}, {k: 'cloud', at: V(-12.5, 0, 0), t0: 0, size: 1.4, seed: 41},
          {k: 'cloud', at: V(-13.2, 4.6, -4.3), t0: 0.12, size: 1.0, seed: 42}, {k: 'cloud', at: V(-8.8, 4.6, -4.3), t0: 0.18, size: 1.0, seed: 43}]};
    },
    sfx: [['bt-boom', 0, 0.9], ['clank', 0.05, 0.8], ['honk', 0.15, 0.5], ['bt-crumble', 0.15, 0.6], ['whoosh', 0.4, 0.8]],
  },
  { // 15 silhouettes leaping across the moon
    d: 1.2, cam: () => cam(V(-12, 0.35, 2.4), V(-12, 6.5, -6), {fov: 52}),
    stage: (u) => {
      const km = ramp(u, 0, 0.75), kf = ramp(u, 0.1, 0.85);
      return {m: M0(arc(V(-13.4, 3.4, -3.4), V(-12.9, RIDGE, -6), km, 1.2), Math.PI / 2, km < 1 ? P.jump() : P.stand(), {spin: km < 1 ? 0.3 * Math.sin(km * 3) : 0, wr: 1.4}),
        f: M0(arc(V(-11.5, 3.6, -3.4), V(-10.6, RIDGE, -6), kf, 1.4), -Math.PI / 2, kf < 1 ? P.jump() : P.gun()), fx: [], moon: V(0, 6.15, -8.4)};
    },
    sfx: [['whoosh', 0, 0.7], ['wind', 0, 0.4], ['bt-thud', 0.95, 0.5]],
  },
  { // 16 a tiny figure running across the moon
    d: 0.9, cam: () => cam(V(-4, 1.5, 7.5), V(-3.3, 5.55, -6), {fov: 50, focus: 14}),
    stage: (u, t) => ({f: M0(V(lerp(-6, -1.5, u), RIDGE, -6), Math.PI / 2, P.run(t, 'grin')), fx: [], moon: V(0.05, 0.3, -1)}),
    sfx: [['crime-step', 0.1, 0.4], ['crime-step', 0.35, 0.4], ['crime-step', 0.6, 0.4]],
  },
  { // 17 the rooftop chase: along the ridges, snow kicking off
    d: 1.6, cam: (u) => cam(V(lerp(-2.25, 6.6, u), 7.2, 2.0), V(lerp(-2.25, 6.6, u), 5.9, -6), {fov: 56}),
    stage: (u, t) => {
      const fx: FX[] = [];
      const mx = lerp(-4, 5, u), fx_ = lerp(-0.5, 8.2, u);
      for (let n = 0; n < 6; n++) { const t0 = n * 0.27; fx.push({k: 'cloud', at: V(lerp(-4, 5, t0 / 1.6), RIDGE, -6), t0, size: 0.35, dur: 0.8, seed: 50 + n}, {k: 'cloud', at: V(lerp(-0.5, 8.2, t0 / 1.6), RIDGE, -6), t0: t0 + 0.1, size: 0.35, dur: 0.8, seed: 60 + n}); }
      return {m: M0(V(mx, RIDGE, -6), Math.PI / 2, P.run(t)), f: M0(V(fx_, RIDGE, -6), Math.PI / 2, P.run(t + 0.2, 'grin')), fx};
    },
    sfx: [...[0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4].map((x): [string, number, number] => ['crime-step', x, 0.45]), ['wind', 0, 0.4]],
  },
  { // 18 he turns and hurls a spinning green energy tyre
    d: 0.8, cam: () => cam(V(9.9, 6.3, -3.8), V(7.2, 6.3, -6), {fov: 46, shake: 0.2}),
    stage: (u, t) => {
      const tire = V(8.0, RIDGE + 1.3, -6).lerp(V(5.6, RIDGE + 0.7, -6), ramp(u, 0.35, 1));
      return {m: M0(V(5.0, RIDGE, -6), Math.PI / 2, P.run(t)), f: M0(V(8.2, RIDGE, -6), -Math.PI / 2, {mood: 'angry', lean: 0.3, handL: V(-0.2, 1.0, 0.3), handR: V(0.1, 1.6, 0.55)}, {armed: false}),
        fx: [{k: 'tire', at: tire, spin: t * 25, s: lerp(0.15, 0.5, ramp(u, 0, 0.35))}, {k: 'glow', at: tire, s: 0.9, col: 'g'}]};
    },
    sfx: [['bt-charge', 0, 0.7], ['whoosh', 0.3, 0.8], ['bt-wheelgun', 0.3, 0.6]],
  },
  { // 19 he jumps it, the cables lashing blue
    d: 0.8, cam: () => cam(V(5.6, 5.0, -2.0), V(5.6, 6.5, -6), {fov: 50}),
    stage: (u, t) => {
      const mp = V(5.0 + 0.9 * u, RIDGE + 1.3 * Math.sin(Math.PI * u), -6), fr = Math.floor(t * 30);
      const hand = handW(mp, Math.PI / 2, V(0.3, 1.3, 0.2));
      return {m: M0(mp, Math.PI / 2, P.jump(), {spin: -0.4 * Math.sin(Math.PI * u), wr: 1.6}), fx: [
        {k: 'tire', at: V(lerp(6.6, 3.0, u), RIDGE + 0.55, -6), spin: t * 25, s: 0.5}, {k: 'glow', at: V(lerp(6.6, 3.0, u), RIDGE + 0.55, -6), s: 0.9, col: 'g'},
        {k: 'beam', a: hand, b: hand.clone().add(V(Math.cos(t * 9) * 1.4, Math.sin(t * 9) * 1.1, 0.3)), col: 'b', w: 0.025, jag: 0.25, seed: fr},
        {k: 'beam', a: hand, b: hand.clone().add(V(-Math.cos(t * 7) * 1.3, -Math.sin(t * 7) * 0.9 + 0.4, -0.3)), col: 'b', w: 0.025, jag: 0.25, seed: fr + 7},
      ], moon: V(0, 0.45, -1)};
    },
    sfx: [['bt-swoosh', 0, 0.8], ['bt-snap', 0.3, 0.7], ['zap', 0.35, 0.5]],
  },
  { // 20 on the ridge, from below with the moon: locked, then both land a hit at once
    d: 1.0, cam: () => cam(V(7.75, 3.0, -2.6), V(7.75, 6.9, -6.4), {fov: 52, shake: 0.3}),
    stage: (u, t) => {
      const meet = V(7.75, RIDGE + 1.5, -5.85), fr = Math.floor(t * 10), x = u > 0.55;
      const fx: FX[] = [{k: 'glow', at: meet, s: x ? 0 : 0.4, col: 'w'}, {k: 'burst', at: meet, t0: fr / 10, n: 6, col: fr % 2 ? 'g' : 'b', seed: fr}];
      if (x) fx.push({k: 'ring', at: meet, r: 0.2 + 7 * (t - 0.55), o: Math.max(0, 1 - (t - 0.55) * 2)}, {k: 'burst', at: V(6.85, RIDGE + 1.45, -6), t0: 0.55, n: 18, col: 'g', seed: 71}, {k: 'burst', at: V(8.65, RIDGE + 1.45, -6), t0: 0.55, n: 18, col: 'b', seed: 72});
      return {m: M0(V(6.85, RIDGE, -6), Math.PI / 2, x ? {mood: 'shock', lean: -0.3, handL: V(-0.1, 1.2, 0.3), handR: V(0.1, 1.55, 0.62)} : P.lunge(), {wr: x ? 1.35 : 1.15}),
        f: M0(V(8.65, RIDGE, -6), -Math.PI / 2, x ? {mood: 'shock', lean: -0.3, handL: V(-0.2, 1.1, 0.3), handR: V(0.0, 1.5, 0.62)} : P.lunge()), fx, moon: V(0, 0.55, -0.5)};
    },
    sfx: [['bt-clash', 0, 0.9], ['bt-buzz', 0.05, 0.4], ['bt-swoosh', 0.42, 0.7], ['bt-hit', 0.55, 1.0], ['punch', 0.56, 0.9], ['bt-boom', 0.57, 0.8]],
  },
  { // 21 green explosion fills the screen
    d: 0.6, cam: () => { const h = V(6.85, RIDGE + 1.42, -6); return cam(h.clone().add(V(-1.5, 0.1, 0.9)), h.clone().add(V(0.4, 0, 0)), {fov: 48, shake: 1.2}); },
    stage: (u, t) => ({m: M0(V(6.85, RIDGE, -6), Math.PI / 2, {mood: 'shock', lean: -0.2, handL: V(-0.3, 1.4, 0.2), handR: V(0.3, 1.35, 0.3)}, {wr: 1.0}), f: M0(V(8.65, RIDGE, -6), -Math.PI / 2, P.gun('angry')), tint: 'rgba(80,255,60,0.18)',
      fx: Array.from({length: 14}, (_, n): FX => ({k: 'glow', at: V(8.4, RIDGE + 1.4, -6).add(V(-(0.3 + hash(n, 1) * 2.2) * easeOut(u * 1.4), (hash(n, 2) - 0.5) * 2.2 * easeOut(u * 1.4), (hash(n, 3) - 0.2) * 1.6 * easeOut(u * 1.4))), s: 0.5 + hash(n, 4) * 1.3, col: 'g'}))}),
    sfx: [['boom', 0, 0.9], ['bt-buzz', 0, 0.6]],
  },
  { // 22 a blue ring-shield takes it
    d: 0.7, cam: () => { const h = V(6.85, RIDGE + 1.42, -6); return cam(h.clone().add(V(-1.35, 0.25, 1.6)), h.clone().add(V(0.9, -0.1, 0)), {fov: 48, shake: 0.5}); },
    stage: (u, t) => {
      const c = V(7.55, RIDGE + 1.35, -6), fr = Math.floor(t * 12);
      return {m: M0(V(6.85, RIDGE, -6), Math.PI / 2, {mood: 'angry', lean: 0.15, handL: V(-0.1, 1.3, 0.5), handR: V(0.1, 1.3, 0.5)}, {armed: false}), f: M0(V(8.65, RIDGE, -6), -Math.PI / 2, P.gun('angry')),
        fx: [{k: 'shield', at: c, n: V(1, 0, 0), s: 0.9 * easeOut(u / 0.2)}, {k: 'burst', at: c.clone().add(V(0.1, 0, 0)), t0: fr / 12, n: 8, col: 'g', spread: 3, seed: fr}, {k: 'beam', a: V(8.4, RIDGE + 1.3, -6), b: c.clone().add(V(0.08, 0, 0)), col: 'g', w: 0.06, jag: 0.05, seed: fr}]};
    },
    sfx: [['bt-shing', 0, 0.8], ['bt-clash', 0.05, 0.8], ['bt-spark', 0.1, 0.7]],
  },
  { // 23 both go over the edge with half the roof's snow
    d: 1.2, cam: () => cam(V(7.6, 3.0, 7.0), V(7.6, 2.6, -3.5), {shake: 0.3}),
    stage: (u, t) => {
      const km = ramp(u, 0, 0.6), kf = ramp(u, 0.05, 0.62);
      const m = km < 1 ? M0(arc(V(6.85, RIDGE, -6), V(5.0, 0, -0.8), km, 0.8), Math.PI / 2, P.fly(), {spin: km * 4, armed: false}) : M0(V(5.0, 0, -0.8), Math.PI / 2, {mood: 'worried'}, {back: 1, armed: false});
      const f = kf < 1 ? M0(arc(V(8.65, RIDGE, -6), V(9.8, 0, -1.0), kf, 0.8), -Math.PI / 2, P.fly(), {spin: -kf * 4, armed: false}) : M0(V(9.8, -0.25, -1.0), -Math.PI / 2, {mood: 'angry', lean: 0.6, handL: V(-0.3, 0.5, 0.3), handR: V(0.2, 0.9, 0.4)});
      return {m, f, wrenchOnGround: true, fx: [{k: 'cloud', at: V(7.8, 4.4, -4.2), t0: 0.1, size: 1.6, dur: 1.2, seed: 81}, {k: 'cloud', at: V(5.0, 0, -0.8), t0: 0.72, size: 1.1, seed: 82}, {k: 'cloud', at: V(9.8, 0, -1.0), t0: 0.75, size: 1.0, seed: 83}]};
    },
    sfx: [['whoosh', 0, 0.8], ['bt-crumble', 0.15, 0.7], ['bt-thud', 0.72, 1.0], ['bt-thud', 0.76, 0.8], ['bt-crumble', 0.78, 0.6]],
  },
  { // 24 quiet: down on one knee in the snow, breath steaming
    d: 1.5, cam: (u) => cam(V(lerp(6.5, 6.3, u), 1.0, -0.45), V(5.2, 0.95, -0.8), {fov: 40, coc: 4}),
    stage: (u, t) => ({m: M0(V(5.0, -0.32, -0.8), Math.PI / 2, {mood: 'worried', lean: 0.3, handL: V(-0.25, 0.45, 0.4), handR: V(0.3, 0.7, 0.3), blink: t > 0.6 && t < 0.75, nod: 0.15}, {armed: false}), wrenchOnGround: true, sat: 0.55, fill: V(6.2, 1.3, 0.2),
      fx: [0, 1].map((n): FX => ({k: 'cloud', at: V(5.35, 0.95, -0.75), t0: 0.15 + n * 0.65, size: 0.18, dur: 0.6, seed: 90 + n}))}),
    sfx: [['crime-heart', 0.1, 0.8], ['crime-heart', 0.85, 0.7], ['wind', 0, 0.5]],
  },
  { // 25 the F1 mechanic walks in through the snow, green rising off him
    d: 1.0, cam: () => cam(V(4.4, 0.65, -0.15), V(8.6, 1.4, -0.9), {fov: 46, coc: 3}),
    stage: (u, t) => {
      const fp = V(lerp(9.8, 8.3, u), 0, -0.95), fr = Math.floor(t * 30);
      return {m: M0(V(5.0, -0.32, -0.8), Math.PI / 2, {mood: 'worried', lean: 0.5, handL: V(-0.25, 0.45, 0.4), handR: V(0.3, 0.7, 0.3)}, {armed: false}), wrenchOnGround: true, sat: 0.7,
        f: M0(fp, -Math.PI / 2, {mood: 'smug', walk: t * 6, walkAmt: 0.6, handL: V(-0.2, 0.95, 0.25), handR: V(0.22, 1.0, 0.3)}),
        fx: [0, 1, 2, 3, 4, 5].map((n): FX => { const k = (t * 0.8 + n / 6) % 1; return {k: 'glow', at: fp.clone().add(V(Math.cos(n * 2.1) * 0.5, 0.1 + k * 1.0, Math.sin(n * 2.1) * 0.5)), s: 0.25 * (1 - k), col: 'g'}; })};
    },
    sfx: [['crime-step', 0, 0.5], ['crime-step', 0.45, 0.5], ['bt-charge', 0.5, 0.4]],
  },
  { // 26 he grabs the cables: down the street the headlights come on, the camera circles him as he stands
    d: 1.2, cam: (u) => orbit(V(5.0, 0, -0.8), 2.5, lerp(-0.4, 1.1, u), lerp(0.7, 1.4, u), lerp(0.7, 1.2, u), {shake: 0.15 + 0.2 * u}),
    stage: (u, t) => {
      const up = ramp(u, 0.2, 0.8), mp = V(5.0, lerp(-0.32, 0, up), -0.8), fr = Math.floor(t * 30);
      return {m: M0(mp, Math.PI / 2, {mood: 'angry', lean: lerp(0.5, 0.1, up), handL: V(-0.2, lerp(0.45, 1.05, up), 0.3), handR: V(0.24, lerp(0.7, 1.1, up), 0.32)}, {wr: 0.5, armed: u > 0.3}), wrenchOnGround: u <= 0.3,
        f: M0(V(8.3, 0, -0.95), -Math.PI / 2, P.stand('shock')), lights: [0.05, 0.35, 0.65].map((x) => (u > x ? 1 : 0)).concat([0, 0, 0]),
        fx: [{k: 'glow', at: mp.clone().add(V(0, 0.2, 0)), s: 1.6 * up, col: 'b'}, ...[0, 1, 2].map((n): FX => ({k: 'beam', a: mp.clone().add(V(0, 0.2 + hash(fr, n) * 1.0, 0)), b: mp.clone().add(V((hash(fr, n + 5) - 0.5) * 1.3, 0.4 + hash(fr, n + 9) * 1.4, (hash(fr, n + 13) - 0.5) * 1.0)), col: 'b', w: 0.012, jag: 0.35, seed: fr * 3 + n}))]};
    },
    sfx: [['honk', 0.08, 0.5], ['zap', 0.1, 0.4], ['honk', 0.43, 0.5], ['zap', 0.45, 0.4], ['honk', 0.79, 0.5], ['powerup', 0.3, 0.6], ['bt-surge', 0.5, 0.8]],
  },
  { // 27 his super: a ghost race car of green light rears up behind him
    d: 1.0, cam: () => cam(V(5.6, 0.45, 3.6), V(9.2, 2.2, -1.3), {fov: 54, shake: 0.3}),
    stage: (u) => ({f: M0(V(8.3, 0, -0.95), -Math.PI / 2, {mood: 'angry', armsUp: 0.75, lean: -0.1}, {armed: false}), m: M0(V(5.0, 0, -0.8), Math.PI / 2, P.stand(), {wr: 0.5}),
      fx: [{k: 'ghostCar', at: V(10.0, 0.2, -1.4), rot: -Math.PI / 2, s: 2.2 * easeOut(u / 0.5), o: 0.6}, {k: 'glow', at: V(9.4, 1.0, -1.6), s: 1.3 * easeOut(u / 0.5), col: 'g'}]}),
    sfx: [['bt-rev', 0, 1.0], ['bt-charge', 0.1, 0.6]],
  },
  { // 28 his super: a giant wrench of lightning over him
    d: 1.0, cam: () => cam(V(6.6, 0.4, 2.4), V(4.6, 2.5, -1.0), {fov: 52, shake: 0.35}),
    stage: (u, t) => ({m: M0(V(5.0, 0, -0.8), Math.PI / 2, {mood: 'angry', lean: -0.05, handL: V(-0.15, 1.2, 0.3), handR: V(0.1, 1.95, 0.2)}, {wr: 0.0}),
      fx: [{k: 'ghostWrench', at: V(4.6, 3.4, -1.2), s: 4.2 * easeOut(u / 0.5), o: 0.65}, {k: 'glow', at: V(4.6, 3.2, -1.3), s: 3.0 * easeOut(u / 0.5), col: 'b'},
        ...[0, 1, 2].map((n): FX => ({k: 'beam', a: V(5.05, 2.3, -0.75), b: V(4.6 + (hash(Math.floor(t * 30), n) - 0.5) * 2, 3.4 + hash(Math.floor(t * 30), n + 3) * 2.4, -1.2), col: 'b', w: 0.02, jag: 0.4, seed: Math.floor(t * 30) * 3 + n}))], tint: 'rgba(60,140,255,0.12)'}),
    sfx: [['thunder', 0, 0.9], ['bt-surge', 0.1, 0.8]],
  },
  { // 29 extreme wide: the square, the tree between them, both charging
    d: 0.6, cam: () => cam(V(34, 3.0, 12.5), V(34, 2.8, -1.5), {fov: 50}),
    stage: (u, t) => ({m: M0(V(lerp(28.5, 31.3, u), 0, 0.3), Math.PI / 2, P.run(t)), f: M0(V(lerp(39.5, 36.7, u), 0, 0.3), -Math.PI / 2, P.run(t, 'angry')),
      fx: [{k: 'glow', at: V(lerp(28.5, 31.3, u), 1.0, 0.3), s: 1.4, col: 'b'}, {k: 'glow', at: V(lerp(39.5, 36.7, u), 1.0, 0.3), s: 1.4, col: 'g'}], moon: V(0, 0.32, -1)}),
    sfx: [['whoosh', 0, 0.8], ['whoosh', 0.1, 0.7]],
  },
  { // 30 blue wave vs green wave across the tree
    d: 1.4, cam: () => cam(V(34, 1.9, 8.8), V(34, 1.9, -0.5), {shake: 0.6}),
    stage: (u, t) => {
      const seam = 34 + 0.3 * Math.sin(t * 6), fr = Math.floor(t * 10);
      return {m: M0(V(31.3, 0, 0.3), Math.PI / 2, P.lunge(), {wr: 1.3}), f: M0(V(36.7, 0, 0.3), -Math.PI / 2, P.lunge(), {aim: V(-1, 0, 0)}), flicker: true,
        fx: [{k: 'wave', col: 'b', x0: 31.8, x1: seam, z: 0.6, t}, {k: 'wave', col: 'g', x0: 36.2, x1: seam, z: 0.6, t}, {k: 'glow', at: V(seam, 1.4, 0.7), s: 1.1 + 0.2 * Math.sin(t * 40), col: 'w'},
          {k: 'burst', at: V(seam, 1.4, 0.7), t0: fr / 10, n: 10, col: 'b', spread: 4, seed: fr}, {k: 'burst', at: V(seam, 1.4, 0.7), t0: fr / 10, n: 10, col: 'g', spread: 4, seed: fr + 30}]};
    },
    sfx: [['bt-buzz', 0, 0.8], ['bt-wheelgun', 0, 0.7], ['bt-surge', 0.2, 0.8], ['overload', 0.4, 0.6], ['bt-wheelgun', 0.6, 0.7], ['bt-buzz', 0.8, 0.7]],
  },
  // 31 the fast-cut burst on the climax (6 x 0.3 s)
  {d: 0.3, cam: () => { const h = V(31.3, 1.42, 0.3); return cam(h.clone().add(V(0.75, 0, 0.18)), h, {fov: 38, coc: 6, shake: 0.6}); }, stage: () => ({m: M0(V(31.3, 0, 0.3), Math.PI / 2, P.lunge()), fx: [], tint: 'rgba(40,120,255,0.25)'}), sfx: [['bt-hit', 0, 0.8]]},
  {d: 0.3, cam: () => { const h = V(36.7, 1.42, 0.3); return cam(h.clone().add(V(-0.75, 0, 0.18)), h, {fov: 38, coc: 6, shake: 0.6}); }, stage: () => ({f: M0(V(36.7, 0, 0.3), -Math.PI / 2, P.lunge()), fx: [], tint: 'rgba(80,255,60,0.22)'}), sfx: [['bt-hit', 0, 0.8]]},
  {d: 0.3, cam: () => cam(V(34, 1.9, 8.8), V(34, 1.9, -0.5), {shake: 1.2}), stage: () => ({m: M0(V(31.3, 0, 0.3), Math.PI / 2, P.lunge()), f: M0(V(36.7, 0, 0.3), -Math.PI / 2, P.lunge()), fx: [], invert: true}), sfx: [['boom', 0, 0.9]]},
  {d: 0.3, cam: () => cam(V(34.6, 1.6, 1.9), V(34, 1.45, 0.5), {fov: 46, shake: 1.0}), stage: (u, t) => ({m: M0(V(33.0, 0, 0.3), Math.PI / 2, P.lunge(), {wr: 1.3}), f: M0(V(35.0, 0, 0.3), -Math.PI / 2, P.lunge()), fx: [{k: 'glow', at: V(34, 1.5, 0.45), s: 0.7, col: 'w'}, {k: 'burst', at: V(34, 1.5, 0.45), t0: 0, n: 30, col: 'b', spread: 4, seed: 101}, {k: 'burst', at: V(34, 1.5, 0.45), t0: 0, n: 30, col: 'g', spread: 4, seed: 102}]}), sfx: [['bt-clash', 0, 1.0], ['punch', 0.02, 0.9]]},
  {d: 0.3, cam: () => cam(V(34.5, 6.0, 1.6), V(34, 6.4, -1.5), {fov: 44, shake: 1.4}), stage: () => ({flicker: true, fx: []}), sfx: [['bell', 0, 0.6]]},
  {d: 0.3, cam: () => cam(V(34, 1.9, 8.8), V(34, 1.9, -0.5), {shake: 1.5}), stage: () => ({fx: [], white: 1}), sfx: [['thunder', 0, 1.0], ['bt-boom', 0, 0.9]]},
  { // 32 the white fades on the square
    d: 0.6, cam: () => cam(V(34, 1.6, 8.6), V(34, 2.3, -1.0), {fov: 50}),
    stage: (u) => ({m: M0(V(33.1, 0, 1.7), 0.5, {mood: 'worried', lean: 0.15, handL: V(-0.2, 0.9, 0.2), handR: V(0.24, 0.9, 0.25)}, {wr: 2.6}), f: M0(V(34.9, 0, 1.7), -0.5, {mood: 'worried', lean: 0.15, handL: V(-0.2, 0.9, 0.2), handR: V(0.24, 0.95, 0.25)}, {aim: V(0, -1, 0.3)}), fx: [], white: 1 - u}),
    sfx: [['bt-crumble', 0, 0.4]],
  },
  { // 33 the tableau: snow settling, the lit tree between them. Neither wins tonight.
    d: 3.8, cam: (u) => cam(V(34, 1.6, lerp(8.6, 7.4, u)), V(34, 2.3, -1.0), {fov: 50}),
    stage: (u, t) => ({m: M0(V(33.1, 0.012 * Math.sin(t * 3), 1.7), 0.5, {mood: t > 2.4 ? 'smile' : 'worried', lean: 0.12, handL: V(-0.2, 0.9, 0.2), handR: V(0.24, 0.9, 0.25), nod: t > 2.4 && t < 3.2 ? 0.15 * Math.sin((t - 2.4) * 8) : 0, blink: t > 1.2 && t < 1.32}, {wr: 2.6}),
      f: M0(V(34.9, 0.012 * Math.sin(t * 3 + 1), 1.7), -0.5, {mood: t > 2.8 ? 'smile' : 'worried', lean: 0.12, handL: V(-0.2, 0.9, 0.2), handR: V(0.24, 0.95, 0.25), blink: t > 1.8 && t < 1.92}, {aim: V(0, -1, 0.3)}),
      fx: [0, 1].map((n): FX => ({k: 'cloud', at: V(n ? 34.95 : 33.15, 1.55, 1.95), t0: 0.6 + n * 0.4, size: 0.16, dur: 0.7, seed: 120 + n})), moon: V(0, 0.32, -1)}),
    sfx: [['wind', 0, 0.5], ['bell', 0.5, 0.35], ['shine', 2.4, 0.4]],
  },
];
const STARTS = SHOTS.reduce<number[]>((a, s, i) => (a.push(i ? a[i - 1] + SHOTS[i - 1].d : 0), a), []);
const TOTAL = STARTS[STARTS.length - 1] + SHOTS[SHOTS.length - 1].d;
export const ANIME_FIGHT_FRAMES = Math.ceil(TOTAL * FPS);
const shotAt = (s: number) => { let i = 0; while (i + 1 < SHOTS.length && s >= STARTS[i + 1]) i++; return i; };

// ───────────────────────── rendering ─────────────────────────
const Rig: React.FC<{c: Cam; s: number}> = ({c, s}) => {
  const {camera} = useThree();
  const cm = camera as THREE.PerspectiveCamera;
  const k = c.shake ?? 0;
  const j = (n: number) => (Math.sin(s * 71 + n * 13) * 0.6 + Math.sin(s * 133 + n * 7) * 0.4) * k;
  cm.position.copy(c.pos).add(V(j(1) * 0.08, j(2) * 0.08, j(3) * 0.04));
  cm.fov = c.fov; cm.near = 0.05; cm.far = 400; cm.aspect = W / H;
  cm.lookAt(c.look.clone().add(V(j(4) * 0.03, j(5) * 0.03, 0)));
  cm.rotateZ((c.roll ?? 0) + j(6) * 0.02);
  cm.updateProjectionMatrix(); cm.updateMatrixWorld();
  return null;
};
const windowTex = (seed: number, col: string) => canvasTex(256, 256, (c) => {
  c.fillStyle = col; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) { c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(hash(i, seed) * 256, hash(i, seed + 1) * 256, 4, 12); }
  for (const [x, y] of [[40, 70], [150, 70], [40, 165], [150, 165]]) {
    const lit = hash(x + y, seed) > 0.3;
    c.fillStyle = lit ? '#ffc76a' : '#1d2230'; c.fillRect(x, y, 62, 56);
    c.strokeStyle = '#2a1d14'; c.lineWidth = 6; c.strokeRect(x, y, 62, 56); c.beginPath(); c.moveTo(x + 31, y); c.lineTo(x + 31, y + 56); c.stroke();
  }
});

const Scene: React.FC<{s: number; tl: number; st: Stage; c: Cam}> = ({s, tl, st, c}) => {
  useSkyEnv(NIGHT, 0.45);
  const mk = useHeroKit(CARMECH), fk = useHeroKit(F1MECH);
  const m = useMemo(() => {
    const add = (col: string, k: number, o = 1) => new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color(col).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false});
    const solid = (col: string, k: number, o: number) => new THREE.MeshBasicMaterial({color: new THREE.Color(col).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide});
    return {
      box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18), plane: new THREE.PlaneGeometry(1, 1), hex: new THREE.CylinderGeometry(0.035, 0.035, 0.03, 6), tire: new THREE.TorusGeometry(0.22, 0.1, 12, 28),
      cone: new THREE.ConeGeometry(1, 1, 12), sph: new THREE.SphereGeometry(1, 8, 6), disc: new THREE.CircleGeometry(1, 48), torus: new THREE.TorusGeometry(1, 0.16, 10, 40), thin: new THREE.TorusGeometry(1, 0.05, 8, 64), ringGeo: new THREE.TorusGeometry(1, 0.03, 8, 48),
      sparkGeo: new THREE.BoxGeometry(0.012, 0.012, 0.16),
      snow: std('#dfe7f2', {roughness: 0.85, envMapIntensity: 0.9}), road: std('#b9c3d1', {roughness: 0.8}), pine: std('#1d3a33', {roughness: 0.9}), pineSnow: std('#e8eef6', {roughness: 0.8}), trunk: std('#4a3424', {roughness: 0.9}),
      roofSnow: std('#e3eaf3', {roughness: 0.8}), eave: std('#3a2a22', {roughness: 0.8}),
      walls: [0, 1, 2, 3].map((n) => new THREE.MeshStandardMaterial({map: windowTex(n * 7 + 3, ['#6e5a4a', '#55606e', '#6b4f45', '#4e5a52'][n]), emissiveMap: windowTex(n * 7 + 3, '#000000'), emissive: '#ffffff', emissiveIntensity: 1.1, roughness: 0.9})),
      wood: std('#5a3e2a', {roughness: 0.85}), wreath: std('#2a5a34', {roughness: 0.8}), bow: std('#c0282a', {roughness: 0.5}),
      pole: std('#22252b', {roughness: 0.5, metalness: 0.6}), lamp: new THREE.MeshStandardMaterial({color: '#fff2d0', emissive: '#ffcf7a', emissiveIntensity: 4}),
      moon: new THREE.MeshBasicMaterial({color: new THREE.Color('#f4f1e6').multiplyScalar(1.5), toneMapped: false, fog: false}), halo: add('#b8ccff', 1.0, 0.32),
      treeG: std('#1f4a36', {roughness: 0.8}), star: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd86a').multiplyScalar(4), toneMapped: false}),
      bulbs: ['#ff4a3a', '#ffd23a', '#4ab0ff', '#7aff5a', '#ff8ad8'].map((col) => new THREE.MeshBasicMaterial({color: new THREE.Color(col).multiplyScalar(3), toneMapped: false})),
      chrome: std('#dfe4ea', {roughness: 0.12, metalness: 1, envMapIntensity: 1.6}), chromeHot: new THREE.MeshStandardMaterial({color: '#e6f3ff', emissive: '#7ac8ff', emissiveIntensity: 2.5, roughness: 0.2, metalness: 0.6}),
      rubber: std('#16171a', {roughness: 0.8}), gunBody: std('#2a2c31', {roughness: 0.35, metalness: 0.5}), neon: new THREE.MeshStandardMaterial({color: '#b6ff3a', emissive: '#7aff1a', emissiveIntensity: 1.2, roughness: 0.3}),
      glass: new THREE.MeshStandardMaterial({color: '#1d2a3a', roughness: 0.05, metalness: 0.6, envMapIntensity: 2}), headOff: std('#d8dde2', {roughness: 0.2, metalness: 0.6}),
      headOn: new THREE.MeshBasicMaterial({color: new THREE.Color('#fff6dc').multiplyScalar(4), toneMapped: false}), headGlow: add('#fff1c8', 2.6, 0.9),
      tailOff: std('#5a1210', {roughness: 0.3}), tailOn: new THREE.MeshBasicMaterial({color: new THREE.Color('#ff3020').multiplyScalar(3), toneMapped: false}),
      carCols: CARS.map((cc) => std(cc.col, {roughness: 0.3, metalness: 0.35, envMapIntensity: 1.3})),
      bCore: new THREE.MeshBasicMaterial({color: new THREE.Color('#e4f3ff').multiplyScalar(5), toneMapped: false}), bGlow: new THREE.MeshBasicMaterial({color: new THREE.Color('#3a9bff').multiplyScalar(2.4), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      gCore: new THREE.MeshBasicMaterial({color: new THREE.Color('#f0ffe0').multiplyScalar(5), toneMapped: false}), gGlow: new THREE.MeshBasicMaterial({color: new THREE.Color('#5aff2a').multiplyScalar(2.4), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      gl: {b: add('#4aa8ff', 2.6, 0.8), g: add('#6aff3a', 2.6, 0.8), w: add('#ffffff', 4, 1)} as Record<Col, THREE.Material>,
      sp: {b: new THREE.MeshBasicMaterial({color: new THREE.Color('#9fd8ff').multiplyScalar(5), toneMapped: false}), g: new THREE.MeshBasicMaterial({color: new THREE.Color('#c8ff8a').multiplyScalar(5), toneMapped: false}), w: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffffff').multiplyScalar(5), toneMapped: false})} as Record<Col, THREE.Material>,
      ghostG: solid('#5aff2a', 1.2, 0.5), ghostB: solid('#4aa8ff', 1.8, 0.35), shieldDisc: solid('#4aa8ff', 1.4, 0.18), shieldRim: solid('#bfe4ff', 3, 0.9), ring: solid('#ffffff', 3, 0.8),
      flake: new THREE.MeshBasicMaterial({color: '#f4f8ff', fog: false}),
      smoke: Array.from({length: 40}, () => new THREE.MeshBasicMaterial({map: smokeTex(), color: '#e4eaf4', transparent: true, depthWrite: false})),
    } as unknown as Mats & Record<string, any>;
  }, []);
  const look = (o: THREE.Object3D) => o.lookAt(c.pos);
  const fr = Math.floor(s * 30);
  const moonDir = (st.moon ?? V(0.15, 0.32, -1)).clone().normalize();
  const moonP = c.pos.clone().add(moonDir.clone().multiplyScalar(120));
  const tgt = useMemo(() => new THREE.Object3D(), []);
  tgt.position.copy(c.look);

  // effects
  const sparks: {p: THREE.Vector3; d: THREE.Vector3; col: Col}[] = [];
  const puffs: {p: THREE.Vector3; s: number; o: number}[] = [];
  const glows: {p: THREE.Vector3; s: number; col: Col}[] = [];
  const beams: {a: THREE.Vector3; b: THREE.Vector3; col: Col; w: number; jag: number; seed: number}[] = [];
  const meshes: React.ReactNode[] = [];
  st.fx.forEach((e, i) => {
    if (e.k === 'beam') beams.push({a: e.a, b: e.b, col: e.col, w: e.w ?? 0.03, jag: e.jag ?? 0.2, seed: e.seed ?? fr + i});
    else if (e.k === 'glow') glows.push({p: e.at, s: e.s, col: e.col});
    else if (e.k === 'burst') {
      for (let n = 0; n < e.n; n++) {
        const t = tl - e.t0 - hash(n, e.seed) * 0.08; if (t < 0 || t > 0.6) continue;
        const sp = e.spread ?? 3, v = V((hash(n, e.seed + 1) - 0.5) * sp, hash(n, e.seed + 2) * 2.6, (hash(n, e.seed + 3) - 0.5) * sp * 0.7);
        sparks.push({p: e.at.clone().add(v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0)), d: v.clone().add(V(0, -9.8 * t, 0)), col: e.col});
      }
    } else if (e.k === 'cloud') {
      const dur = e.dur ?? 1.4, t = tl - e.t0;
      if (t >= 0 && t <= dur) for (let n = 0; n < 9; n++) puffs.push({p: e.at.clone().add(V((hash(n, e.seed) - 0.5) * 2.2 * e.size, 0.1 + hash(n, e.seed + 1) * 0.6 * e.size + t * 0.35, (hash(n, e.seed + 2) - 0.5) * 1.4 * e.size)), s: (0.5 + t * 1.5) * e.size, o: 0.85 * Math.exp((-t * 2.2) / dur)});
    } else if (e.k === 'ring') { if (e.o > 0.01) meshes.push(<mesh key={'r' + i} geometry={m.ringGeo} material={m.ring} position={e.at} scale={e.r} onUpdate={look} renderOrder={7} />); }
    else if (e.k === 'tire') meshes.push(<group key={'t' + i} position={e.at} rotation={[0, 0, e.spin]} scale={e.s}><mesh geometry={m.torus} material={m.ghostG} /><mesh geometry={m.thin} material={m.gl.g} scale={0.75} /></group>);
    else if (e.k === 'shield') {
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), e.n.clone().normalize());
      meshes.push(<group key={'s' + i} position={e.at} quaternion={q} scale={e.s}><mesh geometry={m.disc} material={m.shieldDisc} /><mesh geometry={m.thin} material={m.shieldRim} /><mesh geometry={m.thin} material={m.shieldRim} scale={0.7} /></group>);
    } else if (e.k === 'ghostCar') {
      const parts: [number, number, number, number, number, number][] = [[0.2, 0.32, 0, 2.6, 0.3, 0.75], [-1.3, 0.24, 0, 1.2, 0.14, 0.32], [-1.95, 0.09, 0, 0.35, 0.04, 1.6], [0.35, 0.55, 0, 0.7, 0.2, 0.42], [1.55, 0.95, 0, 0.3, 0.06, 1.3], [1.5, 0.65, 0.45, 0.08, 0.6, 0.04], [1.5, 0.65, -0.45, 0.08, 0.6, 0.04]];
      meshes.push(<group key={'gc' + i} position={e.at} rotation={[0, e.rot + Math.PI / 2, 0.35]} scale={e.s}>
        {parts.map((q, n) => <mesh key={n} geometry={m.box} material={m.ghostG} position={[q[0], q[1], q[2]]} scale={[q[3], q[4], q[5]]} />)}
        {[[-1.0, 0.72], [-1.0, -0.72], [1.15, 0.72], [1.15, -0.72]].map(([x, z], n) => <mesh key={'w' + n} geometry={m.torus} material={m.ghostG} position={[x, 0.3, z]} scale={0.3} />)}
      </group>);
    } else if (e.k === 'ghostWrench') {
      meshes.push(<group key={'gw' + i} position={e.at} rotation={[0, 0, 0.5]} scale={e.s}>
        <mesh geometry={m.box} material={m.ghostB} position={[0, -0.2, 0]} scale={[0.09, 0.62, 0.04]} />
        <mesh geometry={m.box} material={m.ghostB} position={[0, 0.17, 0]} scale={[0.28, 0.12, 0.05]} />
        {[-1, 1].map((sd) => <mesh key={sd} geometry={m.box} material={m.ghostB} position={[0.1 * sd, 0.27, 0]} scale={[0.07, 0.16, 0.05]} />)}
      </group>);
    } else if (e.k === 'wave') {
      for (let n = 0; n < 26; n++) {
        const k = (n / 26 + e.t * 1.6) % 1, x = lerp(e.x0, e.x1, k);
        glows.push({p: V(x, 0.3 + hash(n, e.col === 'b' ? 1 : 2) * 2.4 + 0.15 * Math.sin(e.t * 9 + n), e.z + (hash(n, 5) - 0.5) * 0.8), s: 0.6 + 0.8 * k, col: e.col});
      }
    }
  });

  const figure = (g: Fig | undefined, kit: ReturnType<typeof useHeroKit>, key: string, isM: boolean) => {
    if (!g || g.hide) return null;
    const back = g.back ?? 0;
    const grip = handW(g.p, g.rot, g.pose.handR ?? V(0.22, 1.0, 0.28));
    const wa = g.wr ?? 0.35, wd = yaw(V(0.15, Math.cos(wa), Math.sin(wa)).normalize(), g.rot);
    const aim = g.aim ?? yaw(V(0, -0.1, 1), g.rot);
    return (
      <group key={key}>
        <group position={g.p.clone().add(V(0, 0.8 + 0.05 * back, 0))} rotation={[0, 0, g.spin ?? 0]}>
          <group position={[0, -0.8, 0]} rotation={[back * 1.45, 0, 0]}><Hero at={V(0, 0, 0)} rotY={lerp(g.rot, Math.PI, back)} pose={g.pose} kit={kit} /></group>
        </group>
        {g.armed !== false && back < 0.3 && !g.spin ? (isM ? <Wrench grip={grip} dir={wd} m={m} glow={1} /> : <WheelGun grip={grip} aim={aim} m={m} />) : null}
      </group>
    );
  };
  // falling snow, around wherever the camera is looking
  const flakes: THREE.Vector3[] = [];
  for (let n = 0; n < 260; n++) {
    const cx = c.look.x, cz = c.look.z;
    flakes.push(V(cx + (hash(n, 1) - 0.5) * 16 + 0.3 * Math.sin(s * 0.9 + n), (((hash(n, 3) * 11 - s * (0.7 + hash(n, 4) * 0.5)) % 11) + 11) % 11 - 0.5 + c.look.y * 0.5, cz + (hash(n, 2) - 0.5) * 14 + 2));
  }
  const tRock = st.carRock;
  return (
    <>
      <color attach="background" args={['#070b18']} />
      <fog attach="fog" args={['#0d1430', 18, 75]} />
      <Sky pal={NIGHT} />
      <primitive object={tgt} />
      <hemisphereLight args={['#7d93cc', '#1a1f2e', 0.7]} />
      <directionalLight position={c.look.clone().add(moonDir.clone().multiplyScalar(20)).add(V(4, 8, 6))} target={tgt} color="#bcd0ff" intensity={1.7} castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-camera-near={1} shadow-camera-far={70} shadow-bias={-0.0005} />
      {c.look.x > -26 && c.look.x < 30 ? [-14, -2, 10, 22].map((x) => <pointLight key={x} position={[x, 3.6, -3.4]} color="#ffcf8a" intensity={9} distance={9} decay={1.6} />) : null}
      {c.look.x >= 26 ? <pointLight position={[34, 3, 1]} color={st.flicker && fr % 2 ? '#9fd8ff' : '#ffd8a0'} intensity={12} distance={11} decay={1.5} /> : null}
      {st.fill ? <pointLight position={st.fill} color="#c8d8ff" intensity={6} distance={5} decay={1.5} /> : null}
      {glows.length ? <pointLight position={glows[0].p.clone().add(V(0, 0, 0.5))} color={glows[0].col === 'g' ? '#6aff3a' : glows[0].col === 'b' ? '#4aa8ff' : '#ffffff'} intensity={12} distance={6} decay={1.6} /> : null}

      {/* moon: always out where the shot wants it */}
      <mesh geometry={m.disc} material={m.moon} position={moonP} scale={15} onUpdate={look} renderOrder={-5} />
      <mesh geometry={m.plane} material={m.halo} position={moonP.clone().add(moonDir.clone().multiplyScalar(-1))} scale={52} onUpdate={look} renderOrder={-4} />

      {/* ground: snow everywhere, a trodden road through town */}
      <mesh material={m.snow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow><planeGeometry args={[260, 120]} /></mesh>
      <mesh material={m.road} rotation={[-Math.PI / 2, 0, 0]} position={[8, 0.005, 0]} receiveShadow><planeGeometry args={[64, 5]} /></mesh>
      {/* pines */}
      {PINES.map((p, i) => (
        <group key={'p' + i} position={[p.x, 0, p.z]} scale={p.s}>
          <mesh geometry={m.cyl} material={m.trunk} position={[0, 0.5, 0]} scale={[0.25, 1, 0.25]} />
          {[0, 1, 2, 3].map((n) => <group key={n}><mesh geometry={m.cone} material={m.pine} position={[0, 1.6 + n * 1.0, 0]} scale={[1.5 - n * 0.3, 1.8, 1.5 - n * 0.3]} castShadow /><mesh geometry={m.cone} material={m.pineSnow} position={[0, 2.05 + n * 1.0, 0]} scale={[(1.5 - n * 0.3) * 0.62, 0.7, (1.5 - n * 0.3) * 0.62]} /></group>)}
        </group>
      ))}
      {/* the town gate */}
      {[-2.8, 2.8].map((z) => <mesh key={z} geometry={m.box} material={m.wood} position={[-24, 1.8, z]} scale={[0.35, 3.6, 0.35]} castShadow />)}
      {st.gateBroken ? <>
        <mesh geometry={m.box} material={m.wood} position={[-23.2, 0.3, -1.6]} rotation={[0.3, 0.4, 0.9]} scale={[0.3, 0.25, 2.8]} />
        <mesh geometry={m.box} material={m.wood} position={[-22.6, 0.2, 1.5]} rotation={[-0.2, -0.5, 0.3]} scale={[0.3, 0.25, 2.6]} />
      </> : <>
        <mesh geometry={m.box} material={m.wood} position={[-24, 3.5, 0]} scale={[0.4, 0.35, 6.4]} castShadow />
        <mesh geometry={m.torus} material={m.wreath} position={[-24, 2.9, 0]} rotation={[0, Math.PI / 2, 0]} scale={0.45} /><mesh geometry={m.sph} material={m.bow} position={[-23.8, 2.5, 0]} scale={0.1} />
      </>}
      {[-1, 1].map((sd) => <mesh key={'fe' + sd} geometry={m.box} material={m.wood} position={[-24, 0.6, sd * 8]} scale={[0.15, 1.1, 10]} />)}
      {/* houses with pitched snowy roofs */}
      {[...HOUSES, ...FRONT].map((h, i) => (
        <group key={'h' + i} position={[h.x, 0, h.z]}>
          <mesh geometry={m.box} material={m.walls[i % 4]} position={[0, h.h / 2, 0]} scale={[3.8, h.h, 4]} castShadow receiveShadow />
          <mesh geometry={m.box} material={m.roofSnow} position={[0, h.h, 0]} rotation={[Math.PI / 4, 0, 0]} scale={[4.2, 2.95, 2.95]} castShadow />
          <mesh geometry={m.box} material={m.eave} position={[0, h.h - 0.12, 0]} rotation={[Math.PI / 4, 0, 0]} scale={[4.32, 2.8, 2.8]} />
        </group>
      ))}
      {[-14, -2, 10, 22].map((x) => <group key={'l' + x}><mesh geometry={m.cyl} material={m.pole} position={[x, 1.8, -3.6]} scale={[0.1, 3.6, 0.1]} /><mesh geometry={m.box} material={m.lamp} position={[x, 3.6, -3.35]} scale={[0.4, 0.08, 0.3]} /></group>)}
      {CARS.map((cc, i) => (
        <group key={'c' + i} position={tRock && tRock[0] === i ? [0, tRock[2], 0] : [0, 0, 0]} rotation={tRock && tRock[0] === i ? [tRock[1], 0, 0] : [0, 0, 0]}>
          <Sedan p={cc.p} col={m.carCols[i]} lit={st.lights?.[i] ?? 0} m={m} />
          <mesh geometry={m.box} material={m.roofSnow} position={[cc.p.x + 0.2, 1.26, cc.p.z]} scale={[1.7, 0.06, 1.3]} />
        </group>
      ))}
      {/* the square's Christmas tree */}
      <group position={TREE}>
        <mesh geometry={m.cyl} material={m.trunk} position={[0, 0.4, 0]} scale={[0.35, 0.8, 0.35]} />
        {[0, 1, 2, 3, 4].map((n) => <mesh key={n} geometry={m.cone} material={m.treeG} position={[0, 1.4 + n * 1.0, 0]} scale={[2.0 - n * 0.36, 1.9, 2.0 - n * 0.36]} castShadow />)}
        {Array.from({length: 48}, (_, n) => { const y = 0.9 + hash(n, 1) * 4.6, r = (2.0 - (y - 0.9) / 4.6 * 1.8) * 0.88, a = hash(n, 2) * 6.28; const on = !st.flicker || (fr + n) % 3 !== 0; return on ? <mesh key={'b' + n} geometry={m.sph} material={m.bulbs[n % 5]} position={[Math.cos(a) * r, y, Math.sin(a) * r]} scale={0.07} /> : null; })}
        <mesh geometry={m.sph} material={m.star} position={[0, 6.25, 0]} scale={0.28} />
        <mesh geometry={m.plane} material={m.gl.w} position={[0, 6.25, 0.1]} scale={1.4} onUpdate={look} />
      </group>
      {st.wrenchOnGround ? <Wrench grip={V(5.55, 0.06, -0.3)} dir={V(1, 0.02, 0.3)} m={m} /> : null}

      {figure(st.m, mk, 'm', true)}
      {figure(st.f, fk, 'f', false)}

      {beams.map((b, n) => <Bolt key={'bm' + n} a={b.a} b={b.b} seed={b.seed} jag={b.jag} core={b.col === 'g' ? m.gCore : m.bCore} glow={b.col === 'g' ? m.gGlow : m.bGlow} w={b.w} />)}
      {meshes}
      {sparks.map((sp, n) => <mesh key={'sp' + n} geometry={m.sparkGeo} material={m.sp[sp.col]} position={sp.p} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), sp.d.clone().normalize())} />)}
      {glows.map((g, n) => (g.s > 0.01 ? <mesh key={'g' + n} geometry={m.plane} material={m.gl[g.col]} position={g.p} scale={g.s} onUpdate={look} renderOrder={6} /> : null))}
      {puffs.map((pf, n) => { const mat = m.smoke[n % m.smoke.length]; mat.opacity = Math.min(1, pf.o); return <mesh key={'pf' + n} geometry={m.plane} material={mat} position={pf.p} scale={pf.s} onUpdate={look} renderOrder={4} />; })}
      {flakes.map((p, n) => <mesh key={'fl' + n} geometry={m.sph} material={m.flake} position={p} scale={0.018 + hash(n, 7) * 0.02} />)}
    </>
  );
};

export const AnimeFight: React.FC = () => {
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = shotAt(s);
  const tl = s - STARTS[i], u = Math.min(1, tl / SHOTS[i].d);
  const sh = SHOTS[i];
  const c = sh.cam(u, tl);
  const st = sh.stage(u, tl);
  const sfx = SHOTS.flatMap((x, k) => (x.sfx ?? []).map(([file, off, v]): [string, number, number] => [file, STARTS[k] + off, v]));
  for (let t = 0; t < TOTAL; t += 4) sfx.push(['wind', t, 0.25]);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <div style={{position: 'absolute', inset: 0, filter: st.invert ? 'grayscale(1) invert(1) contrast(4) brightness(1.15)' : undefined}}>
        <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
          <Rig c={c} s={s} />
          <Scene s={s} tl={tl} st={st} c={c} />
          <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: 1.3, sat: st.sat ?? 1.1, tint: [0.88, 0.96, 1.12], vig: 0.45, bloom: 0.85, grain: 0.02, ao: 0.6}} />
        </ThreeCanvas>
      </div>
      {st.tint ? <div style={{position: 'absolute', inset: 0, background: st.tint, mixBlendMode: 'screen'}} /> : null}
      {st.speed ? <SpeedLines o={0.55} seed={f} radial={false} /> : null}
      {st.invert ? <SpeedLines o={1} seed={3} col="#000" /> : null}
      {st.white ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: st.white}} /> : null}
      {sfx.map(([file, t, v], k) => <Sequence key={k} from={Math.max(0, Math.round(t * FPS))} durationInFrames={120}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
