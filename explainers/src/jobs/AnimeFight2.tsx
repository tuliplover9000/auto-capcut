// TRAINING PIECE v2 (not for posting). Owner notes on v1: too choppy. This version:
// - ONE continuous choreography: each fighter is a keyframed track (anticipation -> strike -> follow-through /
//   recoil -> recovery), interpolated every frame. Rhythm per exchange: heavy strike -> block with visible arm
//   recoil -> quick dodge (smirk first) -> counter.
// - ~13 long tracking shots (no teleporting): the camera follows the smoothed midpoint of the two fighters and
//   widens with their separation so both stay in frame. Low cameras on jumps; heavy shake + big sparks on hits.
// - Weapons are the focus: glowing wrench vs green energy blade, light trails, their glow lights faces + snow,
//   the scene's ambient colour leans to whoever is striking.
// - Snow kicked up on every landing / slide / step, frosty breath when tired, a pine and a streetlamp sliced by
//   missed swings, eyes narrow in the locks, a 2-second standoff before the final clash at the tree.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {useThree} from '@react-three/fiber';
import {H, Hero, Mood, NIGHT, Sky, SunnyPost, V, W, canvasTex, clamp01, hash, lerp, smoother, std, useHeroKit, useSkyEnv} from '../sunny/engine';
import {Bolt, glowTex, smokeTex} from './JobFightTest';
import {CARMECH, F1MECH, Mats, Sedan, WheelGun, Wrench, gunTip} from './JobFight3';

const FPS = 30;
const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
const yaw = (v: THREE.Vector3, rot: number) => v.clone().applyAxisAngle(V(0, 1, 0), rot);
const fwd = (rot: number) => V(Math.sin(rot), 0, Math.cos(rot));
const E_ = Math.PI / 2, W_ = -Math.PI / 2;
const RIDGE = 3.2 + 2.95 / Math.SQRT2;

// ───────────────────────── poses (hero-local: +z forward, +x = his left... whatever the rig uses) ─────────────────────────
type PP = {hR: THREE.Vector3; hL: THREE.Vector3; wd: THREE.Vector3; lean: number; armsUp?: number};
const P_ = (hR: number[], hL: number[], wd: number[], lean: number, armsUp = 0): PP => ({hR: V(hR[0], hR[1], hR[2]), hL: V(hL[0], hL[1], hL[2]), wd: V(wd[0], wd[1], wd[2]).normalize(), lean, armsUp});
const GUARD_M = P_([0.24, 1.1, 0.32], [-0.16, 1.05, 0.3], [0.1, 0.8, 0.55], 0.1);
const GUARD_F = P_([0.1, 1.12, 0.42], [-0.08, 1.06, 0.38], [0.05, 0.2, 1], 0.12);
const OVER_WIND = P_([0.18, 1.8, -0.05], [0.0, 1.7, 0.0], [0, 0.45, -0.9], -0.15);
const OVER_LUNGE = P_([0.18, 1.78, 0.0], [0.0, 1.68, 0.05], [0, 0.55, -0.8], 0.3);
const OVER_HIT = P_([0.1, 1.35, 0.6], [-0.02, 1.3, 0.55], [0, 0.3, 1], 0.3);
const OVER_FOLLOW = P_([0.05, 0.8, 0.5], [-0.05, 0.85, 0.45], [0, -0.85, 0.55], 0.45);
const BOUNCE = P_([0.15, 1.55, 0.4], [0.0, 1.45, 0.38], [0, 0.8, 0.55], 0.05);
const BLOCK_HI = P_([0.32, 1.55, 0.35], [-0.3, 1.5, 0.35], [-1, 0.15, 0.05], -0.05);
const BLOCK_RECOIL = P_([0.3, 1.38, 0.12], [-0.3, 1.33, 0.12], [-1, 0.35, 0], -0.32);
const BLOCK_MID = P_([0.15, 1.15, 0.45], [-0.1, 1.1, 0.42], [0, 1, 0.15], 0);
const BLOCK_MID_RECOIL = P_([0.15, 1.22, 0.2], [-0.1, 1.17, 0.2], [0, 1, -0.25], -0.3);
const SLASH_WIND = P_([0.5, 1.35, 0.05], [0.3, 1.3, 0.18], [1, 0.1, -0.35], -0.05);
const SLASH_END = P_([-0.3, 1.25, 0.45], [-0.35, 1.2, 0.3], [-0.75, 0, 0.65], 0.25);
const DUCK = P_([0.25, 0.85, 0.35], [-0.2, 0.8, 0.3], [0.1, 0.6, 0.8], 0.55);
const UP_WIND = P_([0.25, 0.65, 0.15], [0.05, 0.7, 0.2], [0, -0.7, 0.7], 0.35);
const UP_HIT = P_([0.15, 1.65, 0.45], [0.0, 1.55, 0.4], [0, 0.9, 0.45], -0.15);
const UP_FOLLOW = P_([0.1, 1.8, 0.2], [0.0, 1.7, 0.15], [0, 0.7, -0.6], -0.2);
const LOCK = P_([0.12, 1.2, 0.45], [-0.05, 1.15, 0.4], [0, 0.1, 1], 0.28);
const LOCK_F = P_([0.12, 1.07, 0.5], [-0.05, 1.02, 0.45], [0, 0.02, 1], 0.28);
const SHOVE = P_([0.2, 1.4, 0.7], [0.0, 1.35, 0.65], [0, 0.5, 1], 0.4);
const CROUCH = P_([0.3, 0.8, 0.25], [-0.25, 0.75, 0.2], [0.1, 0.6, 0.6], 0.45);
const JUMP = P_([0.3, 1.45, 0.2], [-0.3, 1.3, 0.1], [0.1, 0.9, 0.4], 0.15);
const LAND = P_([0.28, 0.95, 0.3], [-0.22, 0.9, 0.25], [0.1, 0.6, 0.7], 0.35);
const FALL = P_([0.45, 1.6, 0.0], [-0.45, 1.6, 0.0], [0.6, 0.6, -0.2], -0.2);
const KNEEL = P_([0.3, 0.7, 0.3], [-0.25, 0.45, 0.4], [0.3, -0.9, 0.3], 0.3);
const TIRED = P_([0.24, 0.95, 0.28], [-0.2, 0.9, 0.22], [0.2, -0.6, 0.6], 0.18);
const RUN = P_([0.25, 1.0, 0.3], [-0.2, 0.95, 0.2], [0.1, 0.35, -0.9], 0.4);
const POWER_M = P_([0.2, 1.7, 0.2], [-0.1, 1.5, 0.25], [0, 1, 0.1], -0.05);
const POWER_F = P_([0.15, 1.6, 0.3], [-0.05, 1.5, 0.3], [0, 0.85, 0.5], -0.05);
const LUNGE = P_([0.1, 1.3, 0.75], [0.0, 1.25, 0.6], [0, 0.05, 1], 0.4);
const LUNGE_FOLLOW = P_([0.08, 1.25, 0.7], [0.0, 1.2, 0.55], [0, -0.1, 1], 0.3);
const DODGE_BACK = P_([0.24, 1.15, 0.3], [-0.16, 1.05, 0.28], [0.1, 0.8, 0.5], -0.2);

// ───────────────────────── choreography tracks ─────────────────────────
type Ease = 'io' | 'in' | 'out' | 'lin';
type Key = {t: number; p: THREE.Vector3; rot: number; q: PP; ease?: Ease; arc?: number; run?: number; fall?: boolean; mood?: Mood};
const K = (t: number, x: number, y: number, z: number, rot: number, q: PP, o: Partial<Key> = {}): Key => ({t, p: V(x, y, z), rot, q, ...o});
const EZ: Record<Ease, (k: number) => number> = {io: smoother, in: (k) => k * k * k, out: (k) => 1 - (1 - k) ** 3, lin: (k) => k};

const MK: Key[] = [
  K(0, -27.0, 0, 0.3, W_, GUARD_M, {mood: 'angry'}),
  K(3.0, -27.0, 0, 0.3, W_, GUARD_M),
  K(3.75, -27.1, 0, 0.3, W_, BLOCK_HI, {ease: 'out'}),
  K(3.95, -27.15, 0, 0.3, W_, BLOCK_HI),
  K(4.25, -26.7, -0.12, 0.3, W_, BLOCK_RECOIL, {ease: 'out'}),
  K(4.6, -26.9, 0, 0.3, W_, GUARD_M, {mood: 'smug'}),
  K(4.85, -27.0, -0.3, 0.3, W_, DUCK, {ease: 'out'}),
  K(5.2, -27.0, -0.3, 0.3, W_, UP_WIND, {mood: 'angry'}),
  K(5.6, -27.6, 0, 0.25, W_, UP_HIT, {ease: 'in'}),
  K(5.95, -27.7, 0, 0.25, W_, UP_FOLLOW, {ease: 'out'}),
  K(6.6, -27.5, 0, 0.1, W_, GUARD_M),
  K(7.8, -27.6, 0, -0.9, W_ - 0.35, GUARD_M, {run: 0.45}),
  K(8.3, -27.6, 0, -0.9, W_ - 0.2, OVER_WIND),
  K(8.75, -28.9, 0, 0.0, W_ - 0.1, OVER_LUNGE, {ease: 'in'}),
  K(8.95, -29.0, 0, 0.1, W_, OVER_HIT, {ease: 'in'}),
  K(9.25, -28.9, 0, 0.1, W_, BOUNCE, {ease: 'out'}),
  K(9.55, -28.4, 0, 0.15, W_, BLOCK_MID, {mood: 'shock'}),
  K(9.75, -28.35, 0, 0.15, W_, BLOCK_MID),
  K(10.9, -21.2, -0.1, 0.35, W_, BLOCK_MID_RECOIL, {ease: 'out'}),
  K(11.4, -20.9, 0, 0.4, W_, GUARD_M, {mood: 'angry'}),
  K(12.05, -20.6, 0, 0.4, W_, BLOCK_HI),
  K(12.45, -20.6, 0, 0.4, W_, BLOCK_HI),
  K(12.8, -20.2, -0.12, 0.4, W_, BLOCK_RECOIL, {ease: 'out'}),
  K(13.2, -20.3, 0, 0.4, W_, LOCK),
  K(15.0, -20.6, 0, -2.1, W_ - 0.1, LOCK),
  K(15.3, -21.0, 0, -2.2, W_, SHOVE, {ease: 'in'}),
  K(15.9, -21.3, 0, -2.3, W_, GUARD_M),
  K(16.1, -21.25, -0.3, -2.3, W_, DUCK, {ease: 'out', mood: 'shock'}),
  K(16.55, -21.25, -0.3, -2.3, W_, UP_WIND, {mood: 'angry'}),
  K(16.95, -21.35, 0, -2.3, W_, UP_HIT, {ease: 'in'}),
  K(17.3, -21.4, 0, -2.3, W_, UP_FOLLOW, {ease: 'out'}),
  K(17.9, -21.4, 0, -2.4, W_, GUARD_M),
  K(18.3, -21.3, -0.2, -2.6, W_, CROUCH),
  K(19.25, -19.0, RIDGE, -6.0, W_, JUMP, {arc: 1.8, ease: 'lin'}),
  K(19.5, -19.0, RIDGE - 0.15, -6.0, W_, LAND, {ease: 'out'}),
  K(20.0, -19.0, RIDGE, -6, W_, GUARD_M),
  K(20.25, -19.0, RIDGE, -6, W_, BLOCK_HI),
  K(20.45, -19.0, RIDGE, -6, W_, BLOCK_HI),
  K(20.8, -18.6, RIDGE - 0.12, -6, W_, BLOCK_RECOIL, {ease: 'out'}),
  K(21.3, -18.7, RIDGE, -6, W_, GUARD_M, {mood: 'smug'}),
  K(21.75, -17.9, RIDGE, -6, W_, DODGE_BACK, {arc: 0.4, ease: 'lin'}),
  K(22.0, -17.9, RIDGE, -6, W_, OVER_WIND, {mood: 'angry'}),
  K(22.35, -19.0, RIDGE, -6, W_, OVER_LUNGE, {ease: 'in'}),
  K(22.5, -19.15, RIDGE, -6, W_, OVER_HIT, {ease: 'in'}),
  K(22.85, -19.05, RIDGE, -6, W_, OVER_FOLLOW, {ease: 'out'}),
  K(23.3, -18.6, RIDGE, -6, W_, GUARD_M),
  K(24.6, -18.6, RIDGE, -6, W_, POWER_M),
  K(24.85, -18.9, RIDGE, -6, W_, OVER_LUNGE, {ease: 'in'}),
  K(25.05, -19.3, RIDGE, -6, W_, OVER_HIT, {ease: 'in'}),
  K(26.2, -17.0, 0, -0.6, W_, FALL, {fall: true, mood: 'shock'}),
  K(26.45, -17.0, -0.32, -0.6, W_, KNEEL, {ease: 'out', mood: 'worried'}),
  K(27.6, -17.0, -0.32, -0.6, W_, KNEEL),
  K(28.3, -17.0, 0, -0.6, W_, TIRED, {mood: 'angry'}),
  K(28.6, -16.6, 0, 0.6, E_, RUN, {run: 1, ease: 'in'}),
  K(31.0, 6.2, 0, 1.4, E_, RUN, {run: 1, ease: 'lin'}),
  K(31.5, 6.2, 0, 1.4, W_, GUARD_M, {ease: 'out'}),
  K(33.6, 6.2, 0, 1.4, W_, GUARD_M),
  K(34.3, 3.6, 0, 1.4, W_, OVER_LUNGE, {run: 1, ease: 'in'}),
  K(34.35, 3.55, 0, 1.4, W_, OVER_HIT),
  K(34.6, 3.6, 0, 1.4, W_, LOCK),
  K(36.2, 3.75, 0, 1.4, W_, LOCK),
  K(36.9, 4.6, -0.1, 1.7, W_, BLOCK_MID_RECOIL, {ease: 'out', mood: 'shock'}),
  K(38.0, 4.1, 0, 1.9, W_ + 0.5, TIRED, {mood: 'worried'}),
  K(39.9, 4.1, 0, 1.9, W_ + 0.5, TIRED, {mood: 'smile'}),
  K(44, 4.1, 0, 1.9, W_ + 0.5, TIRED),
];
const FK: Key[] = [
  K(0, -37.5, 0, -0.4, E_, GUARD_F, {mood: 'smug', run: 0.45}),
  K(2.6, -32.6, 0, 0.0, E_, GUARD_F, {run: 0.45, ease: 'lin'}),
  K(3.2, -32.4, 0, 0.0, E_, OVER_WIND, {mood: 'angry'}),
  K(3.75, -29.4, 0, 0.0, E_, OVER_LUNGE, {ease: 'in'}),
  K(3.95, -29.25, 0, 0.0, E_, OVER_HIT, {ease: 'in'}),
  K(4.25, -29.35, 0, 0.0, E_, BOUNCE, {ease: 'out'}),
  K(4.65, -29.3, 0, -0.1, E_, SLASH_WIND),
  K(5.05, -28.9, 0, -0.1, E_, SLASH_END, {ease: 'in'}),
  K(5.45, -28.95, 0, -0.1, E_, BLOCK_MID, {mood: 'shock'}),
  K(5.6, -28.95, 0, -0.1, E_, BLOCK_MID),
  K(6.0, -30.5, -0.1, 0.1, E_, BLOCK_MID_RECOIL, {ease: 'out'}),
  K(6.6, -30.7, 0, 0.3, E_, GUARD_F, {mood: 'angry'}),
  K(7.8, -30.3, 0, 1.1, E_ - 0.35, GUARD_F, {run: 0.45}),
  K(8.6, -30.4, 0, 0.6, E_ - 0.2, BLOCK_HI),
  K(8.95, -30.4, 0, 0.6, E_ - 0.1, BLOCK_HI),
  K(9.25, -30.9, -0.12, 0.65, E_, BLOCK_RECOIL, {ease: 'out'}),
  K(9.5, -31.2, 0, 0.5, E_, GUARD_F, {mood: 'smug'}),
  K(9.75, -30.8, 0, 0.4, E_, LUNGE, {ease: 'in'}),
  K(10.2, -30.7, 0, 0.4, E_, LUNGE_FOLLOW, {ease: 'out'}),
  K(10.7, -30.5, 0, 0.4, E_, GUARD_F, {mood: 'grin'}),
  K(11.6, -24.9, 0, 0.35, E_, RUN, {run: 1, ease: 'in'}),
  K(12.4, -22.6, 0, 0.4, E_, OVER_WIND, {arc: 1.6, ease: 'lin', mood: 'angry'}),
  K(12.45, -22.55, 0, 0.4, E_, OVER_HIT, {ease: 'in'}),
  K(12.8, -22.65, 0, 0.4, E_, BOUNCE, {ease: 'out'}),
  K(13.2, -22.2, 0, 0.4, E_, LOCK_F),
  K(15.0, -22.5, 0, -2.2, E_ + 0.1, LOCK_F),
  K(15.35, -23.0, -0.1, -2.4, E_, BLOCK_MID_RECOIL, {ease: 'out', mood: 'shock'}),
  K(15.75, -22.75, 0, -2.45, E_, GUARD_F, {mood: 'smug'}),
  K(16.0, -22.65, 0, -2.45, E_, SLASH_WIND, {mood: 'angry'}),
  K(16.35, -22.4, 0, -2.45, E_, SLASH_END, {ease: 'in'}),
  K(16.75, -22.45, 0, -2.45, E_, BLOCK_MID),
  K(16.95, -22.45, 0, -2.45, E_, BLOCK_MID),
  K(17.3, -23.0, -0.1, -2.5, E_, BLOCK_MID_RECOIL, {ease: 'out', mood: 'shock'}),
  K(17.6, -23.0, -0.2, -2.6, E_, CROUCH, {mood: 'angry'}),
  K(18.5, -21.8, RIDGE, -6, E_, JUMP, {arc: 1.8, ease: 'lin'}),
  K(18.75, -21.8, RIDGE - 0.15, -6, E_, LAND, {ease: 'out'}),
  K(19.6, -21.8, RIDGE, -6, E_, GUARD_F),
  K(20.0, -21.7, RIDGE, -6, E_, OVER_WIND),
  K(20.3, -21.15, RIDGE, -6, E_, OVER_LUNGE, {ease: 'in'}),
  K(20.45, -21.1, RIDGE, -6, E_, OVER_HIT, {ease: 'in'}),
  K(20.8, -21.2, RIDGE, -6, E_, BOUNCE, {ease: 'out'}),
  K(21.35, -21.0, RIDGE, -6, E_, SLASH_WIND),
  K(21.7, -20.7, RIDGE, -6, E_, SLASH_END, {ease: 'in'}),
  K(22.25, -20.8, RIDGE, -6, E_, BLOCK_HI),
  K(22.5, -20.8, RIDGE, -6, E_, BLOCK_HI),
  K(22.85, -21.2, RIDGE - 0.12, -6, E_, BLOCK_RECOIL, {ease: 'out'}),
  K(23.3, -21.6, RIDGE, -6, E_, GUARD_F),
  K(24.6, -21.6, RIDGE, -6, E_, POWER_F),
  K(24.85, -21.35, RIDGE, -6, E_, OVER_LUNGE, {ease: 'in'}),
  K(25.05, -21.0, RIDGE, -6, E_, OVER_HIT, {ease: 'in'}),
  K(26.2, -23.6, 0, -0.9, E_, FALL, {fall: true, mood: 'shock'}),
  K(26.45, -23.6, -0.32, -0.9, E_, KNEEL, {ease: 'out', mood: 'worried'}),
  K(27.8, -23.6, -0.32, -0.9, E_, KNEEL),
  K(28.5, -23.6, 0, -0.9, E_, TIRED, {mood: 'angry'}),
  K(28.8, -22.9, 0, -0.6, E_, RUN, {run: 1, ease: 'in'}),
  K(31.0, -1.2, 0, 1.4, E_, RUN, {run: 1, ease: 'lin'}),
  K(31.5, -1.2, 0, 1.4, E_, GUARD_F, {ease: 'out'}),
  K(33.6, -1.2, 0, 1.4, E_, GUARD_F),
  K(34.3, 1.35, 0, 1.4, E_, OVER_LUNGE, {run: 1, ease: 'in'}),
  K(34.35, 1.4, 0, 1.4, E_, OVER_HIT),
  K(34.6, 1.35, 0, 1.4, E_, LOCK_F),
  K(36.2, 1.2, 0, 1.4, E_, LOCK_F),
  K(36.9, 0.4, -0.1, 1.7, E_, BLOCK_MID_RECOIL, {ease: 'out', mood: 'shock'}),
  K(38.0, 0.9, 0, 1.9, E_ - 0.5, TIRED, {mood: 'worried'}),
  K(40.4, 0.9, 0, 1.9, E_ - 0.5, TIRED, {mood: 'smile'}),
  K(44, 0.9, 0, 1.9, E_ - 0.5, TIRED),
];
for (const tr of [MK, FK]) { let md: Mood = 'angry'; for (const k of tr) { if (k.mood) md = k.mood; else k.mood = md; } }

export const AF2_TOTAL = 42.6;
export const ANIME_FIGHT2_FRAMES = Math.round(AF2_TOTAL * FPS);
const LOCKS: [number, number][] = [[13.2, 15.0], [34.6, 36.2]];

type Fig = {p: THREE.Vector3; rot: number; q: PP; walkAmt: number; mood: Mood; air: boolean};
const evalTrack = (keys: Key[], t: number): Fig => {
  const one = (k: Key): Fig => ({p: k.p.clone(), rot: k.rot, q: k.q, walkAmt: k.run ?? 0, mood: k.mood!, air: false});
  if (t <= keys[0].t) return one(keys[0]);
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].t <= t) i++;
  if (i === keys.length - 1) return one(keys[i]);
  const a = keys[i], b = keys[i + 1];
  const k = (t - a.t) / (b.t - a.t), e = EZ[b.ease ?? 'io'](k);
  let p: THREE.Vector3, air = false;
  if (b.fall) { const ex = EZ.out(k); p = V(lerp(a.p.x, b.p.x, ex), lerp(a.p.y, b.p.y, k * k) + 3.2 * k * (1 - k), lerp(a.p.z, b.p.z, ex)); air = true; }
  else if (b.arc) { p = a.p.clone().lerp(b.p, k); p.y += b.arc * 4 * k * (1 - k); air = true; }
  else p = a.p.clone().lerp(b.p, e);
  const q: PP = {hR: a.q.hR.clone().lerp(b.q.hR, e), hL: a.q.hL.clone().lerp(b.q.hL, e), wd: a.q.wd.clone().lerp(b.q.wd, e).normalize(), lean: lerp(a.q.lean, b.q.lean, e), armsUp: lerp(a.q.armsUp ?? 0, b.q.armsUp ?? 0, e)};
  return {p, rot: lerp(a.rot, b.rot, e), q, walkAmt: lerp(a.run ?? 0, b.run ?? 0, k), mood: k < 0.4 ? a.mood! : b.mood!, air};
};
const stateAt = (t: number) => {
  const m = evalTrack(MK, t), f = evalTrack(FK, t);
  for (const [a, b] of LOCKS) if (t > a && t < b) { const dx = 0.12 * Math.sin((t - a) * 4.2) * Math.sin(Math.PI * (t - a) / (b - a)); m.p.x += dx; f.p.x += dx; }
  return {m, f};
};
// the rig leans the whole body (arms included) about the feet, so weapons must follow that lean
const XA = V(1, 0, 0);
const gripW = (g: Fig) => g.p.clone().add(yaw(g.q.hR.clone().applyAxisAngle(XA, g.q.lean), g.rot));
const wdW = (g: Fig) => yaw(g.q.wd.clone().applyAxisAngle(XA, g.q.lean), g.rot).normalize();
const bladeLen = (t: number) => 0.95 * ramp(t, 1.5, 1.85);
const mTip = (g: Fig) => gripW(g).add(wdW(g).multiplyScalar(0.72));
const fTip = (g: Fig, t: number) => gunTip(gripW(g), wdW(g)).add(wdW(g).multiplyScalar(bladeLen(t)));
const mouth = (g: Fig) => g.p.clone().add(yaw(V(0, 1.33 - g.q.lean * 0.15, 0.3 + g.q.lean * 0.45), g.rot));

// ───────────────────────── events ─────────────────────────
type Hit = {t: number; by: 'm' | 'f' | 'b'; pw: number; at: THREE.Vector3; blast?: boolean};
const hitAt = (t: number, by: Hit['by'], pw: number, blast = false): Hit => {
  const {m, f} = stateAt(t);
  const at = by === 'm' ? mTip(m) : by === 'f' ? fTip(f, t) : mTip(m).lerp(fTip(f, t), 0.5);
  return {t, by, pw, at, blast};
};
const HITS: Hit[] = [
  hitAt(3.95, 'f', 1.0), hitAt(5.6, 'm', 1.1), hitAt(8.95, 'm', 1.1), hitAt(9.75, 'f', 1.7, true), hitAt(12.45, 'f', 1.4),
  hitAt(15.05, 'm', 0.7), hitAt(16.95, 'm', 1.2), hitAt(20.45, 'f', 1.1), hitAt(22.5, 'm', 1.2), hitAt(25.05, 'b', 2.6, true),
  hitAt(34.35, 'b', 2.0), hitAt(36.2, 'b', 3.0, true),
];
const PINE_CUT = 4.8, PINE = V(-30.1, 0, -2.3);
const LAMP_CUT = 16.08, LAMP = V(-22.5, 0, -3.6);
const GATE_BREAK = 10.3;
type Cloud = {t0: number; at: THREE.Vector3; size: number; dur: number; n: number; seed: number};
const CLOUDS: Cloud[] = (() => {
  const c: Cloud[] = [];
  const add = (t0: number, at: THREE.Vector3, size: number, dur = 1.3, n = 8) => c.push({t0, at, size, dur, n, seed: c.length * 7 + 3});
  const at = (who: 'm' | 'f', t: number) => { const s = stateAt(t)[who].p.clone(); s.y = Math.max(0, s.y > 3 ? RIDGE : 0) + 0.05; return s; };
  // footsteps while running / walking
  for (let t = 0; t < AF2_TOTAL; t += 0.24) for (const w of ['m', 'f'] as const) { const g = stateAt(t)[w]; if (g.walkAmt > 0.4 && !g.air) add(t, at(w, t), 0.28 * g.walkAmt, 0.7, 3); }
  for (let t = 9.8; t < 10.9; t += 0.07) add(t, at('m', t), 0.55, 1.0, 4); // the long slide back through the gate
  add(4.25, at('m', 4.25), 0.45); add(4.85, at('m', 4.85), 0.5); add(6.0, at('f', 6.0), 0.6); add(9.25, at('f', 9.25), 0.45);
  add(PINE_CUT + 0.95, V(-30.1, 0.3, -3.9), 1.0, 1.4); add(GATE_BREAK, V(-24, 1.4, 0), 1.6, 1.4);
  add(12.42, at('f', 12.42), 1.3); add(12.8, at('m', 12.8), 0.6); add(15.35, at('f', 15.35), 0.6);
  add(LAMP_CUT + 0.6, V(-23.6, 0.2, -3.8), 0.7); add(17.3, at('f', 17.3), 0.6); add(17.6, at('f', 17.6), 0.6); add(18.3, at('m', 18.3), 0.6);
  add(18.5, at('f', 18.5), 0.9); add(19.25, at('m', 19.25), 0.9); add(21.75, at('m', 21.75), 0.5);
  add(20.8, V(-18.6, RIDGE - 1.4, -4.3), 1.1, 1.6); add(22.85, V(-21.2, RIDGE - 1.4, -4.3), 1.1, 1.6); // snow sliding off the roof
  add(25.05, V(-20.2, RIDGE + 0.2, -5.6), 2.2, 1.8, 10); add(25.2, V(-20.2, RIDGE - 1.5, -4.2), 2.0, 1.8, 10);
  add(26.2, at('m', 26.2), 1.3); add(26.2, at('f', 26.2), 1.3); add(31.5, at('m', 31.5), 0.8); add(31.5, at('f', 31.5), 0.8);
  add(34.35, V(2.5, 0.1, 1.4), 1.2); add(36.2, V(2.5, 0.2, 1.4), 2.4, 1.8, 10);
  return c;
})();
const BREATH: Record<'m' | 'f', [number, number][]> = {m: [[0, 3.0], [26.5, 28.6], [31.5, 33.6], [36.9, 43]], f: [[1.0, 3.0], [26.5, 28.8], [31.5, 33.6], [36.9, 43]]};
const boostOf = (who: 'm' | 'f', t: number) => {
  let b = 0;
  for (const h of HITS) if ((h.by === who || h.by === 'b') && t >= h.t - 0.06) b += h.pw * Math.exp(-(t - h.t) * 4);
  for (const [a, c] of LOCKS) if (t > a && t < c) b += 0.45 + 0.2 * Math.sin(t * 31);
  b += 1.2 * ramp(t, 31.6, 33.6) * (t < 34.4 ? 1 : 0) + 0.9 * ramp(t, 23.3, 24.8) * (t < 25.1 ? 1 : 0);
  return b;
};
const shakeAt = (t: number) => {
  let s = 0;
  for (const h of HITS) if (t >= h.t) s += h.pw * 0.75 * Math.exp(-(t - h.t) * 5.5);
  for (const [a, c] of LOCKS) if (t > a && t < c) s += 0.22;
  return Math.min(2.2, s);
};

// ───────────────────────── cameras: few long shots ─────────────────────────
type Cam = {pos: THREE.Vector3; look: THREE.Vector3; fov: number; focus: number; coc: number; moon?: THREE.Vector3; fill?: THREE.Vector3};
const cam = (pos: THREE.Vector3, look: THREE.Vector3, x: Partial<Cam> = {}): Cam => ({pos, look, fov: 54, focus: pos.distanceTo(look), coc: 2.2, ...x});
const target = (t: int, wM = 0.5) => { const {m, f} = stateAt(t); return {c: m.p.clone().lerp(f.p, 1 - wM).add(V(0, 1.1, 0)), sep: Math.hypot(m.p.x - f.p.x, m.p.z - f.p.z)}; };
type int = number;
const smooth = (t: number, wM: (t: number) => number = () => 0.5) => {
  const c = V(0, 0, 0); let sep = 0;
  for (let j = -5; j <= 5; j++) { const tt = t + j * 0.06, g = target(tt, wM(tt)); c.add(g.c); sep += g.sep; }
  return {c: c.multiplyScalar(1 / 11), sep: sep / 11};
};
const tracker = (t: number, az: number, hOff: number, lookOff: number, fov: number, cap: number, wM?: (t: number) => number, x: Partial<Cam> = {}) => {
  const {c, sep} = smooth(t, wM);
  const D = Math.max(3.6, Math.min(cap, 2.4 + 1.3 * sep));
  return cam(c.clone().add(V(Math.sin(az) * D, hOff, Math.cos(az) * D)), c.clone().add(V(0, lookOff, 0)), {fov, focus: D, ...x});
};
type Shot = {a: number; cam: (t: number, u: number) => Cam};
const SHOTS: Shot[] = [
  {a: 0, cam: (t, u) => cam(V(lerp(-24.1, -24.5, u), 0.9, lerp(1.6, 1.4, u)), V(-32, 1.8, -0.6), {fov: 54, moon: V(-1, 0.42, -0.25), focus: 4})},
  {a: 3.1, cam: (t, u) => tracker(t, lerp(0.35, 0.12, u), 0.25, 0, 56, 9)},
  {a: 7.8, cam: (t, u) => tracker(t, lerp(-0.35, 0.05, u), 0.4, 0, 56, 9, (tt) => 0.5 + 0.35 * ramp(tt, 9.7, 10.4))},
  {a: 11.35, cam: (t) => { const {c} = smooth(t); return cam(V(-20.4, 0.35, 3.7), c.clone().add(V(0, 0.45, 0)), {fov: 60}); }},
  {a: 13.1, cam: (t, u) => tracker(t, lerp(0.3, -0.3, u), 0.35, 0, 56, 7)},
  {a: 17.55, cam: (t) => { const {c} = smooth(t); return cam(V(-21.0, 0.4, 1.7), c.clone().add(V(0, 0.4, 0)), {fov: 62, moon: V(0.05, 0.5, -1)}); }},
  {a: 19.6, cam: (t, u) => tracker(t, lerp(0.32, -0.12, u), 0.15, 0, 56, 7, undefined, {moon: V(0.12, 0.33, -1)})},
  {a: 24.7, cam: (t) => { const {c} = smooth(t); return cam(V(-20.2, 2.6, 7.6), c, {fov: 66, moon: V(0, 0.4, -1)}); }},
  {a: 26.35, cam: (t, u) => cam(V(lerp(-20.5, -20.1, u), 0.85, 2.2), V(-17.0, 0.95, -0.6), {fov: 44, fill: V(-18.4, 1.5, 0.6)})},
  {a: 28.55, cam: (t) => tracker(t, 1.35, 0.2, 0, 56, 8, () => 0.85)},
  {a: 31.4, cam: (t, u) => cam(V(lerp(-3.4, -2.9, u), 1.55, lerp(2.45, 2.25, u)), V(6.2, 1.25, 1.1), {fov: 46, moon: V(1, 0.25, -0.35), coc: 3})},
  {a: 33.7, cam: (t, u) => tracker(t, lerp(0.1, 0.55, u), 0.25, 0.1, 58, 7.5)},
  {a: 36.95, cam: (t, u) => cam(V(2.5, 1.7, lerp(9.6, 8.6, u)), V(2.5, 2.5, -0.6), {fov: 60, moon: V(0.15, 0.3, -1)})},
];
const shotAt = (s: number) => { let i = 0; while (i + 1 < SHOTS.length && s >= SHOTS[i + 1].a) i++; return i; };

// ───────────────────────── map ─────────────────────────
const TREE = V(2.5, 0, -1.2);
const CARS = [{x: -16, col: '#7d2f2a'}, {x: -10.5, col: '#2f6b8a'}, {x: 10, col: '#c8a23a'}, {x: 15.5, col: '#4a6b3a'}].map((c) => ({p: V(c.x, 0, -3.1), col: c.col}));
const HOUSES = Array.from({length: 15}, (_, i) => ({x: -22 + i * 4.4, z: -6, h: 3.2}));
const FRONT = Array.from({length: 15}, (_, i) => ({x: -20 + i * 4.4, z: 10.5, h: 3.2})).filter((h) => h.x < 24 && Math.abs(h.x - 2.5) > 5.5);
const PINES = Array.from({length: 90}, (_, i) => ({x: -62 + hash(i, 1) * 34, z: -22 + hash(i, 2) * 30, s: 0.8 + hash(i, 3) * 0.7}))
  .filter((p) => Math.abs(p.z) > 2.6 && p.x < -27 && !(p.z > 3 && p.x > -42) && Math.hypot(p.x - PINE.x, p.z - PINE.z) > 2.2);
const LAMPS = [-14, -2, 10, 22];

const windowTex = (seed: number, col: string) => canvasTex(256, 256, (c) => {
  c.fillStyle = col; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) { c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(hash(i, seed) * 256, hash(i, seed + 1) * 256, 4, 12); }
  for (const [x, y] of [[40, 70], [150, 70], [40, 165], [150, 165]]) {
    c.fillStyle = hash(x + y, seed) > 0.3 ? '#ffc76a' : '#1d2230'; c.fillRect(x, y, 62, 56);
    c.strokeStyle = '#2a1d14'; c.lineWidth = 6; c.strokeRect(x, y, 62, 56); c.beginPath(); c.moveTo(x + 31, y); c.lineTo(x + 31, y + 56); c.stroke();
  }
});

const Rig: React.FC<{c: Cam; s: number; k: number}> = ({c, s, k}) => {
  const {camera} = useThree();
  const cm = camera as THREE.PerspectiveCamera;
  const j = (n: number) => (Math.sin(s * 71 + n * 13) * 0.6 + Math.sin(s * 133 + n * 7) * 0.4) * k;
  cm.position.copy(c.pos).add(V(j(1) * 0.07, j(2) * 0.07, j(3) * 0.035));
  cm.fov = c.fov; cm.near = 0.05; cm.far = 400; cm.aspect = W / H;
  cm.lookAt(c.look.clone().add(V(j(4) * 0.025, j(5) * 0.025, 0)));
  cm.rotateZ(j(6) * 0.018);
  cm.updateProjectionMatrix(); cm.updateMatrixWorld();
  return null;
};
const PineMesh: React.FC<{m: Record<string, any>; s: number; cones: number[]}> = ({m, s, cones}) => (
  <>{cones.map((n) => <group key={n}><mesh geometry={m.cone} material={m.pine} position={[0, 1.6 + n * 1.0, 0]} scale={[1.5 - n * 0.3, 1.8, 1.5 - n * 0.3]} castShadow /><mesh geometry={m.cone} material={m.pineSnow} position={[0, 2.05 + n * 1.0, 0]} scale={[(1.5 - n * 0.3) * 0.62, 0.7, (1.5 - n * 0.3) * 0.62]} /></group>)}</>
);

const Scene: React.FC<{s: number; c: Cam}> = ({s, c}) => {
  useSkyEnv(NIGHT, 0.45);
  const mk = useHeroKit(CARMECH), fk = useHeroKit(F1MECH);
  const m = useMemo(() => {
    const add = (col: string, k: number, o = 1) => new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color(col).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false});
    const solid = (col: string, k: number, o: number) => new THREE.MeshBasicMaterial({color: new THREE.Color(col).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide});
    return {
      box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18), plane: new THREE.PlaneGeometry(1, 1), hex: new THREE.CylinderGeometry(0.035, 0.035, 0.03, 6), tire: new THREE.TorusGeometry(0.22, 0.1, 12, 28),
      cone: new THREE.ConeGeometry(1, 1, 12), sph: new THREE.SphereGeometry(1, 8, 6), disc: new THREE.CircleGeometry(1, 48), torus: new THREE.TorusGeometry(1, 0.16, 10, 40), ringGeo: new THREE.TorusGeometry(1, 0.03, 8, 48),
      sparkGeo: new THREE.BoxGeometry(0.014, 0.014, 0.2),
      snow: std('#dfe7f2', {roughness: 0.85, envMapIntensity: 0.9}), road: std('#b9c3d1', {roughness: 0.8}), pine: std('#1d3a33', {roughness: 0.9}), pineSnow: std('#e8eef6', {roughness: 0.8}), trunk: std('#4a3424', {roughness: 0.9}),
      roofSnow: std('#e3eaf3', {roughness: 0.8}), eave: std('#3a2a22', {roughness: 0.8}),
      walls: [0, 1, 2, 3].map((n) => new THREE.MeshStandardMaterial({map: windowTex(n * 7 + 3, ['#6e5a4a', '#55606e', '#6b4f45', '#4e5a52'][n]), emissiveMap: windowTex(n * 7 + 3, '#000000'), emissive: '#ffffff', emissiveIntensity: 1.1, roughness: 0.9})),
      wood: std('#5a3e2a', {roughness: 0.85}), wreath: std('#2a5a34', {roughness: 0.8}), bow: std('#c0282a', {roughness: 0.5}),
      pole: std('#22252b', {roughness: 0.5, metalness: 0.6}), lamp: new THREE.MeshStandardMaterial({color: '#fff2d0', emissive: '#ffcf7a', emissiveIntensity: 4}), lampOff: std('#3a3a36', {roughness: 0.4}),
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
      gCore: new THREE.MeshBasicMaterial({color: new THREE.Color('#f0ffe0').multiplyScalar(5), toneMapped: false}), gGlow: solid('#5aff2a', 2.2, 0.45),
      gl: {b: add('#4aa8ff', 2.6, 0.8), g: add('#6aff3a', 2.6, 0.8), w: add('#ffffff', 4, 1)} as Record<'b' | 'g' | 'w', THREE.Material>,
      trail: {b: add('#6ab8ff', 3, 0.55), g: add('#8aff4a', 3, 0.55)},
      sp: {b: new THREE.MeshBasicMaterial({color: new THREE.Color('#9fd8ff').multiplyScalar(5), toneMapped: false}), g: new THREE.MeshBasicMaterial({color: new THREE.Color('#c8ff8a').multiplyScalar(5), toneMapped: false}), w: new THREE.MeshBasicMaterial({color: new THREE.Color('#fff4d0').multiplyScalar(5), toneMapped: false})} as Record<'b' | 'g' | 'w', THREE.Material>,
      ring: solid('#ffffff', 3, 0.8),
      flake: new THREE.MeshBasicMaterial({color: '#f4f8ff', fog: false}),
      smoke: Array.from({length: 160}, () => new THREE.MeshBasicMaterial({map: smokeTex(), color: '#e4eaf4', transparent: true, depthWrite: false})),
    } as unknown as Mats & Record<string, any>;
  }, []);
  const look = (o: THREE.Object3D) => o.lookAt(c.pos);
  const fr = Math.floor(s * 30);
  const {m: M, f: F} = stateAt(s);
  const bM = boostOf('m', s), bF = boostOf('f', s);
  const moonDir = (c.moon ?? V(0.15, 0.32, -1)).clone().normalize();
  const moonP = c.pos.clone().add(moonDir.clone().multiplyScalar(120));
  const tgt = useMemo(() => new THREE.Object3D(), []);
  tgt.position.copy(c.look);
  const mT = mTip(M), fT = fTip(F, s), mHead = gripW(M).add(wdW(M).multiplyScalar(0.62));

  // sparks, clouds, glows
  type Col = 'b' | 'g' | 'w';
  const sparks: {p: THREE.Vector3; d: THREE.Vector3; col: Col}[] = [];
  const burst = (at: THREE.Vector3, t0: number, n: number, col: Col, seed: number, spread = 3) => {
    for (let i = 0; i < n; i++) {
      const t = s - t0 - hash(i, seed) * 0.06; if (t < 0 || t > 0.65) continue;
      const v = V((hash(i, seed + 1) - 0.5) * spread, hash(i, seed + 2) * spread * 0.9, (hash(i, seed + 3) - 0.5) * spread * 0.8);
      sparks.push({p: at.clone().add(v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0)), d: v.clone().add(V(0, -9.8 * t, 0)), col});
    }
  };
  const glows: {p: THREE.Vector3; s: number; col: Col}[] = [];
  const rings: {p: THREE.Vector3; r: number}[] = [];
  let flash = 0; const flashAt = V(0, 0, 0);
  HITS.forEach((h, i) => {
    const dt = s - h.t; if (dt < 0 || dt > 1.2) return;
    const colA: Col = h.by === 'm' ? 'b' : 'g';
    burst(h.at, h.t, Math.round(26 * h.pw), h.by === 'b' ? 'b' : colA, 100 + i * 11, 3.2 * Math.sqrt(h.pw));
    burst(h.at, h.t, Math.round(18 * h.pw), h.by === 'b' ? 'g' : 'w', 200 + i * 11, 2.8 * Math.sqrt(h.pw));
    const e = Math.exp(-dt * 7) * h.pw; if (e > flash) { flash = e; flashAt.copy(h.at); }
    if (dt < 0.35) glows.push({p: h.at, s: (0.5 + 0.5 * h.pw) * (1 - dt / 0.35), col: 'w'});
    if (h.pw >= 1.1 && dt < 0.7) rings.push({p: h.at, r: 0.2 + 7 * dt * Math.sqrt(h.pw)});
    if (h.blast && dt < 0.6) for (let n = 0; n < 10; n++) glows.push({p: h.at.clone().add(V((hash(n, i) - 0.5) * 2.6 * dt * 2, (hash(n, i + 1) - 0.3) * 2 * dt * 2, (hash(n, i + 2) - 0.5) * 1.6 * dt * 2)), s: (0.6 + hash(n, 9) * 1.1) * (1 - dt / 0.6), col: h.by === 'f' ? 'g' : n % 2 ? 'g' : 'b'});
  });
  for (const [a, b] of LOCKS) if (s > a && s < b) {
    const at = mHead.clone().lerp(fT, 0.5); const k = Math.floor(s * 10);
    burst(at, k / 10, 8, 'b', k * 3, 2.2); burst(at, k / 10, 8, 'g', k * 3 + 1, 2.2);
    glows.push({p: at, s: 0.2 + 0.06 * Math.sin(s * 47), col: 'w'}); flash = Math.max(flash, 0.22); flashAt.copy(at);
  }
  // pine / lamp cut sparks
  if (s > PINE_CUT) burst(V(-29.6, 1.4, -1.8), PINE_CUT, 22, 'g', 301, 2.5);
  if (s > LAMP_CUT) { burst(V(LAMP.x, 1.5, LAMP.z), LAMP_CUT, 26, 'w', 311, 3); burst(V(LAMP.x, 1.5, LAMP.z), LAMP_CUT, 14, 'g', 312, 2.5); }
  // weapon light trails: sample the past (choreography is a pure function of time)
  const trails: {p: THREE.Vector3; s: number; col: 'b' | 'g'}[] = [];
  for (const who of ['m', 'f'] as const) {
    let prev: THREE.Vector3 | null = null;
    for (let j = 0; j < 40; j++) {
      const tt = s - j * 0.0045, g = stateAt(tt)[who];
      const tip = who === 'm' ? mTip(g) : fTip(g, tt);
      const tipMid = who === 'm' ? tip : gunTip(gripW(g), wdW(g)).add(wdW(g).multiplyScalar(bladeLen(tt) * 0.5));
      if (prev) { const sp = tip.distanceTo(prev) / 0.0045, k = clamp01((sp - 3) / 7) * (1 - j / 40); if (k > 0.02) { trails.push({p: tip, s: 0.2 * k, col: who === 'm' ? 'b' : 'g'}); trails.push({p: tipMid, s: 0.14 * k, col: who === 'm' ? 'b' : 'g'}); } }
      prev = tip;
    }
  }
  // lightning crackle on the wrench, sparks on the blade, when powered
  const bolts: {a: THREE.Vector3; b: THREE.Vector3; seed: number}[] = [];
  if (bM > 0.45) for (let n = 0; n < Math.min(4, Math.floor(bM * 1.6)); n++) { const sd = Math.floor(s * 15) * 5 + n; bolts.push({a: mHead, b: mHead.clone().add(V((hash(sd, 1) - 0.5) * 1.1, (hash(sd, 2) - 0.3) * 1.0, (hash(sd, 3) - 0.5) * 1.1)), seed: sd}); }
  if (bF > 0.45) { const k = Math.floor(s * 8); burst(fT, k / 8, 4 + Math.round(bF * 2), 'g', 500 + k, 1.4); }
  // snow clouds + breath
  const puffs: {p: THREE.Vector3; s: number; o: number}[] = [];
  for (const cl of CLOUDS) {
    const t = s - cl.t0; if (t < 0 || t > cl.dur) continue;
    for (let n = 0; n < cl.n; n++) puffs.push({p: cl.at.clone().add(V((hash(n, cl.seed) - 0.5) * 2.0 * cl.size * (0.5 + t), 0.05 + hash(n, cl.seed + 1) * 0.5 * cl.size + t * 0.3, (hash(n, cl.seed + 2) - 0.5) * 1.4 * cl.size * (0.5 + t))), s: (0.45 + t * 1.3) * cl.size, o: 0.85 * Math.exp((-t * 2.4) / cl.dur)});
  }
  for (const who of ['m', 'f'] as const) for (const [a, b] of BREATH[who]) for (let e = a + (who === 'm' ? 0.1 : 0.55); e < b; e += 0.95) {
    const age = s - e; if (age < 0 || age > 0.9) continue;
    const g = stateAt(e)[who]; const p0 = mouth(g);
    puffs.push({p: p0.add(fwd(g.rot).multiplyScalar(0.3 * age)).add(V(0, 0.12 * age, 0)), s: 0.06 + 0.2 * age, o: 0.45 * (1 - age / 0.9)});
  }
  const flakes: THREE.Vector3[] = [];
  for (let n = 0; n < 260; n++) flakes.push(V(c.look.x + (hash(n, 1) - 0.5) * 16 + 0.3 * Math.sin(s * 0.9 + n), (((hash(n, 3) * 11 - s * (0.7 + hash(n, 4) * 0.5)) % 11) + 11) % 11 - 0.5 + c.look.y * 0.5, c.look.z + (hash(n, 2) - 0.5) * 14 + 2));

  const figure = (g: Fig, kit: ReturnType<typeof useHeroKit>, isM: boolean) => {
    const blink = !g.air && g.mood !== 'shock' && ((s + (isM ? 0 : 1.3)) % 3.4) < 0.1;
    const grip = gripW(g), wd = wdW(g);
    const sock = gunTip(grip, wd), bl = bladeLen(s);
    return (
      <group>
        <group position={g.p}><Hero at={V(0, 0, 0)} rotY={g.rot} kit={kit} pose={{mood: g.mood, lean: g.q.lean, handL: g.q.hL, handR: g.q.hR, armsUp: g.q.armsUp, walk: s * 13, walkAmt: g.walkAmt, blink}} /></group>
        {isM ? <Wrench grip={grip} dir={wd} m={m} glow={1} /> : <WheelGun grip={grip} aim={wd} m={m} />}
        {!isM && bl > 0.02 ? (() => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), wd); const mid = sock.clone().add(wd.clone().multiplyScalar(bl / 2)); return <>
          <mesh geometry={m.box} material={m.gCore} position={mid} quaternion={q} scale={[0.03, bl, 0.03]} />
          <mesh geometry={m.box} material={m.gGlow} position={mid} quaternion={q} scale={[0.1 + 0.03 * bF, bl + 0.06, 0.1 + 0.03 * bF]} />
        </>; })() : null}
      </group>
    );
  };
  const amb = new THREE.Color('#7d93cc').lerp(new THREE.Color('#4aa8ff'), Math.min(0.6, bM * 0.3)).lerp(new THREE.Color('#6aff3a'), Math.min(0.5, bF * 0.25));
  const pineK = s > PINE_CUT ? Math.min(1, (s - PINE_CUT) * (s - PINE_CUT) * 2.6) : 0;
  const lampK = s > LAMP_CUT ? Math.min(1, (s - LAMP_CUT) * (s - LAMP_CUT) * 3.2) : 0;
  const lampOn = s < LAMP_CUT || (s < LAMP_CUT + 0.4 && fr % 3 === 0);
  return (
    <>
      <color attach="background" args={['#070b18']} />
      <fog attach="fog" args={['#0d1430', 18, 75]} />
      <Sky pal={NIGHT} />
      <primitive object={tgt} />
      <hemisphereLight args={[amb, '#1a1f2e', 0.75]} />
      <directionalLight position={c.look.clone().add(moonDir.clone().multiplyScalar(20)).add(V(4, 8, 6))} target={tgt} color="#bcd0ff" intensity={1.6} castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-camera-near={1} shadow-camera-far={70} shadow-bias={-0.0005} />
      {c.look.x > -26 ? LAMPS.map((x) => <pointLight key={x} position={[x, 3.6, -3.4]} color="#ffcf8a" intensity={9} distance={9} decay={1.6} />) : null}
      {lampOn && c.look.x > -30 && c.look.x < -12 ? <pointLight position={[LAMP.x, 3.6, LAMP.z + 0.2]} color="#ffcf8a" intensity={9} distance={9} decay={1.6} /> : null}
      {Math.abs(c.look.x - TREE.x) < 14 ? <pointLight position={[TREE.x, 3, TREE.z + 2.4]} color="#ffd8a0" intensity={10} distance={10} decay={1.5} /> : null}
      {/* the weapons light the fighters and the snow */}
      <pointLight position={mHead} color="#4aa8ff" intensity={2.5 + 6 * Math.min(2, bM)} distance={5} decay={1.6} />
      <pointLight position={fT} color="#6aff3a" intensity={2.5 * clamp01(bladeLen(s) / 0.9) + 6 * Math.min(2, bF)} distance={5} decay={1.6} />
      {flash > 0.05 ? <pointLight position={flashAt} color="#ffffff" intensity={26 * flash} distance={8} decay={1.5} /> : null}
      {c.fill ? <pointLight position={c.fill} color="#c8d8ff" intensity={5} distance={5} decay={1.5} /> : null}

      <mesh geometry={m.disc} material={m.moon} position={moonP} scale={15} onUpdate={look} renderOrder={-5} />
      <mesh geometry={m.plane} material={m.halo} position={moonP.clone().add(moonDir.clone().multiplyScalar(-1))} scale={52} onUpdate={look} renderOrder={-4} />

      <mesh material={m.snow} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[260, 120]} /></mesh>
      <mesh material={m.road} rotation={[-Math.PI / 2, 0, 0]} position={[8, 0.005, 0]} receiveShadow><planeGeometry args={[64, 5]} /></mesh>
      {PINES.map((p, i) => (
        <group key={'p' + i} position={[p.x, 0, p.z]} scale={p.s}>
          <mesh geometry={m.cyl} material={m.trunk} position={[0, 0.5, 0]} scale={[0.25, 1, 0.25]} />
          <PineMesh m={m} s={p.s} cones={[0, 1, 2, 3]} />
        </group>
      ))}
      {/* the pine that gets its top sliced off */}
      <group position={PINE} scale={0.85}>
        <mesh geometry={m.cyl} material={m.trunk} position={[0, 0.5, 0]} scale={[0.25, 1, 0.25]} />
        <PineMesh m={m} s={0.85} cones={[0]} />
        <group position={[0, 1.6, 0]} rotation={[-1.35 * pineK, 0, 0.3 * pineK]}>
          <group position={[0, -1.6 - 1.55 * pineK * pineK, -0.9 * pineK]}><PineMesh m={m} s={0.85} cones={[1, 2, 3]} /></group>
        </group>
      </group>
      {[-2.8, 2.8].map((z) => <mesh key={z} geometry={m.box} material={m.wood} position={[-24, 1.8, z]} scale={[0.35, 3.6, 0.35]} castShadow />)}
      {s > GATE_BREAK ? <>
        <mesh geometry={m.box} material={m.wood} position={[-23.2, 0.3, -1.6]} rotation={[0.3, 0.4, 0.9]} scale={[0.3, 0.25, 2.8]} />
        <mesh geometry={m.box} material={m.wood} position={[-22.6, 0.2, 1.5]} rotation={[-0.2, -0.5, 0.3]} scale={[0.3, 0.25, 2.6]} />
      </> : <>
        <mesh geometry={m.box} material={m.wood} position={[-24, 3.5, 0]} scale={[0.4, 0.35, 6.4]} castShadow />
        <mesh geometry={m.torus} material={m.wreath} position={[-24, 2.9, 0]} rotation={[0, Math.PI / 2, 0]} scale={0.45} /><mesh geometry={m.sph} material={m.bow} position={[-23.8, 2.5, 0]} scale={0.1} />
      </>}
      {[-1, 1].map((sd) => <mesh key={'fe' + sd} geometry={m.box} material={m.wood} position={[-24, 0.6, sd * 8]} scale={[0.15, 1.1, 10]} />)}
      {[...HOUSES, ...FRONT].map((h, i) => (
        <group key={'h' + i} position={[h.x, 0, h.z]}>
          <mesh geometry={m.box} material={m.walls[i % 4]} position={[0, h.h / 2, 0]} scale={[3.8, h.h, 4]} castShadow receiveShadow />
          <mesh geometry={m.box} material={m.roofSnow} position={[0, h.h, 0]} rotation={[Math.PI / 4, 0, 0]} scale={[4.2, 2.95, 2.95]} castShadow receiveShadow />
          <mesh geometry={m.box} material={m.eave} position={[0, h.h - 0.12, 0]} rotation={[Math.PI / 4, 0, 0]} scale={[4.32, 2.8, 2.8]} />
        </group>
      ))}
      {LAMPS.map((x) => <group key={'l' + x}><mesh geometry={m.cyl} material={m.pole} position={[x, 1.8, -3.6]} scale={[0.1, 3.6, 0.1]} /><mesh geometry={m.box} material={m.lamp} position={[x, 3.6, -3.35]} scale={[0.4, 0.08, 0.3]} /></group>)}
      {/* the lamp that gets cut */}
      <group position={LAMP}>
        <mesh geometry={m.cyl} material={m.pole} position={[0, 0.75, 0]} scale={[0.1, 1.5, 0.1]} />
        <group position={[0, 1.5, 0]} rotation={[-0.2 * lampK, 0, 1.5 * lampK]}>
          <group position={[-0.25 * lampK, -1.2 * lampK * lampK, 0]}>
            <mesh geometry={m.cyl} material={m.pole} position={[0, 1.05, 0]} scale={[0.1, 2.1, 0.1]} />
            <mesh geometry={m.box} material={lampOn ? m.lamp : m.lampOff} position={[0, 2.1, 0.25]} scale={[0.4, 0.08, 0.3]} />
          </group>
        </group>
      </group>
      {CARS.map((cc, i) => (
        <group key={'c' + i}>
          <Sedan p={cc.p} col={m.carCols[i]} lit={0} m={m} />
          <mesh geometry={m.box} material={m.roofSnow} position={[cc.p.x + 0.2, 1.26, cc.p.z]} scale={[1.7, 0.06, 1.3]} />
        </group>
      ))}
      <group position={TREE}>
        <mesh geometry={m.cyl} material={m.trunk} position={[0, 0.4, 0]} scale={[0.35, 0.8, 0.35]} />
        {[0, 1, 2, 3, 4].map((n) => <mesh key={n} geometry={m.cone} material={m.treeG} position={[0, 1.4 + n * 1.0, 0]} scale={[2.0 - n * 0.36, 1.9, 2.0 - n * 0.36]} castShadow />)}
        {Array.from({length: 48}, (_, n) => { const y = 0.9 + hash(n, 1) * 4.6, r = (2.0 - ((y - 0.9) / 4.6) * 1.8) * 0.88, a = hash(n, 2) * 6.28; const on = !(s > 34.3 && s < 36.9) || (fr + n) % 3 !== 0; return on ? <mesh key={'b' + n} geometry={m.sph} material={m.bulbs[n % 5]} position={[Math.cos(a) * r, y, Math.sin(a) * r]} scale={0.07} /> : null; })}
        <mesh geometry={m.sph} material={m.star} position={[0, 6.25, 0]} scale={0.28} />
        <mesh geometry={m.plane} material={m.gl.w} position={[0, 6.25, 0.1]} scale={1.4} onUpdate={look} />
      </group>

      {figure(M, mk, true)}
      {figure(F, fk, false)}
      <mesh geometry={m.plane} material={m.gl.b} position={mHead} scale={0.35 + 0.25 * Math.min(2, bM)} onUpdate={look} renderOrder={6} />
      {bladeLen(s) > 0.05 ? <mesh geometry={m.plane} material={m.gl.g} position={fT} scale={0.3 + 0.25 * Math.min(2, bF)} onUpdate={look} renderOrder={6} /> : null}

      {bolts.map((b, n) => <Bolt key={'bo' + n} a={b.a} b={b.b} seed={b.seed} jag={0.3} core={m.bCore} glow={m.bGlow} w={0.012} />)}
      {trails.map((tr, n) => <mesh key={'tr' + n} geometry={m.plane} material={m.trail[tr.col]} position={tr.p} scale={tr.s} onUpdate={look} renderOrder={6} />)}
      {rings.map((r, n) => <mesh key={'ri' + n} geometry={m.ringGeo} material={m.ring} position={r.p} scale={r.r} onUpdate={look} renderOrder={7} />)}
      {sparks.map((sp, n) => <mesh key={'sp' + n} geometry={m.sparkGeo} material={m.sp[sp.col]} position={sp.p} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), sp.d.clone().normalize())} />)}
      {glows.map((g, n) => (g.s > 0.01 ? <mesh key={'g' + n} geometry={m.plane} material={m.gl[g.col]} position={g.p} scale={g.s} onUpdate={look} renderOrder={6} /> : null))}
      {puffs.slice(0, 160).map((pf, n) => { const mat = m.smoke[n]; mat.opacity = Math.min(1, pf.o); return <mesh key={'pf' + n} geometry={m.plane} material={mat} position={pf.p} scale={pf.s} onUpdate={look} renderOrder={4} />; })}
      {flakes.map((p, n) => <mesh key={'fl' + n} geometry={m.sph} material={m.flake} position={p} scale={0.018 + hash(n, 7) * 0.02} />)}
    </>
  );
};

// ───────────────────────── sound ─────────────────────────
const SFX: [string, number, number][] = (() => {
  const a: [string, number, number][] = [];
  for (let t = 0; t < AF2_TOTAL; t += 4) a.push(['wind', t, 0.3]);
  a.push(['bt-charge', 1.5, 0.6]);
  for (const h of HITS) {
    a.push(['bt-swoosh', h.t - 0.22, 0.7], ['bt-clash', h.t, Math.min(1, 0.6 + 0.2 * h.pw)], ['bt-hit', h.t + 0.01, 0.7]);
    if (h.pw >= 1.4) a.push(['bt-boom', h.t + 0.02, Math.min(1, 0.5 + 0.2 * h.pw)]);
    if (h.blast) a.push(['boom', h.t, 0.9], ['bt-crumble', h.t + 0.05, 0.6]);
  }
  for (const [s0, s1] of LOCKS) for (let t = s0; t < s1; t += 0.45) a.push(['bt-buzz', t, 0.45], ['bt-spark', t + 0.2, 0.4]);
  a.push(['bt-swoosh', PINE_CUT - 0.1, 0.8], ['bt-shing', PINE_CUT, 0.8], ['bt-crumble', PINE_CUT + 0.95, 0.7]);
  a.push(['bt-swoosh', LAMP_CUT - 0.1, 0.8], ['bt-shing', LAMP_CUT, 0.9], ['zap', LAMP_CUT + 0.05, 0.6], ['clank', LAMP_CUT + 0.6, 0.8]);
  a.push(['bt-swoosh', 21.5, 0.7], ['whoosh', 11.4, 0.6], ['whoosh', 17.7, 0.6], ['whoosh', 18.5, 0.6], ['whoosh', 25.2, 0.8]);
  a.push(['knock', GATE_BREAK, 0.8], ['bt-crumble', GATE_BREAK + 0.05, 0.7], ['scratch', 10.0, 0.6]);
  for (const cl of CLOUDS) if (cl.size >= 0.8) a.push(['bt-thud', cl.t0, Math.min(1, 0.4 + cl.size * 0.3)]);
  for (const cl of CLOUDS) if (cl.size < 0.35) a.push(['crime-step', cl.t0, 0.3]);
  a.push(['bt-surge', 23.4, 0.7], ['bt-charge', 23.6, 0.6], ['zap', 24.2, 0.5]);
  a.push(['crime-heart', 27.0, 0.7], ['crime-heart', 27.8, 0.6], ['crime-heart', 31.8, 0.8], ['crime-heart', 32.6, 0.8], ['crime-heart', 33.3, 0.9], ['bt-surge', 32.2, 0.6]);
  a.push(['thunder', 36.2, 1.0], ['bell', 38.0, 0.35], ['shine', 40.0, 0.4]);
  return a;
})();

export const AnimeFight2: React.FC = () => {
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = shotAt(s), a = SHOTS[i].a, b = i + 1 < SHOTS.length ? SHOTS[i + 1].a : AF2_TOTAL;
  const c = SHOTS[i].cam(s, clamp01((s - a) / (b - a)));
  let white = 0;
  if (s > 36.2) white = s < 36.3 ? (s - 36.2) / 0.1 : s < 36.6 ? 1 : Math.max(0, 1 - (s - 36.6) / 0.7);
  if (s > 25.05 && s < 25.4) white = Math.max(white, 0.75 * (1 - (s - 25.05) / 0.35));
  if (s > 9.75 && s < 9.95) white = Math.max(white, 0.4 * (1 - (s - 9.75) / 0.2));
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
        <Rig c={c} s={s} k={shakeAt(s)} />
        <Scene s={s} c={c} />
        <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: 1.3, sat: 1.1, tint: [0.88, 0.96, 1.12], vig: 0.45, bloom: 0.85, grain: 0.02, ao: 0.6}} />
      </ThreeCanvas>
      {white > 0 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: white}} /> : null}
      {SFX.map(([file, t, v], k) => <Sequence key={k} from={Math.max(0, Math.round(t * FPS))} durationInFrames={120}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
