// #44 Job Fight - CONSTRUCTION WORKER vs HOUSE PAINTER (original concept, no blades).
// Heavy vs fast: a big builder with a sledgehammer (orange) against a small painter who fights with a paint roller on a
// long pole like a staff (cyan). Paint STAYS where it lands, so the fight's history piles up on the builder.
// Building site at sunset: brick yard -> concrete frame -> scaffold -> wet cement. Underdog painter is knocked off the
// collapsing scaffold, blinds the builder with paint, leads him into wet cement, and paints a smiley on his hard hat.
// Method = AnimeFight2 (owner-approved): keyframed choreography per fighter, few long smoothed tracking shots.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {useThree} from '@react-three/fiber';
import {H, Hero, Mood, Outfit, Sky, SkyPal, SunnyPost, V, W, clamp01, hash, lerp, smoother, std, useHeroKit, useSkyEnv} from '../sunny/engine';
import {glowTex, smokeTex} from './JobFightTest';

const FPS = 30;
const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
const yaw = (v: THREE.Vector3, rot: number) => v.clone().applyAxisAngle(V(0, 1, 0), rot);
const XA = V(1, 0, 0), UP = V(0, 1, 0);
const E_ = Math.PI / 2, W_ = -Math.PI / 2;
export const SB = 1.18, SP = 0.95; // builder is big, painter is small

export const BUILDER: Outfit = {coat: '#ff6a13', hat: '#ffc21a', trim: '#c8cdd2', boots: '#5a3a22', skin: '#c98d62', beard: '#3a2a20', bare: true, job: 'builder'};
export const PAINTER: Outfit = {coat: '#f4f2ec', hat: '#f4f2ec', trim: '#19d3ff', boots: '#3a3f4a', skin: '#f1d2b6', bare: true, job: 'painter'};
export const SUNSET: SkyPal = {zenith: '#27367a', mid: '#b8628a', horizon: '#ffad5c', ground: '#8a6a4a'};

// ───────────────────────── poses (local: +z forward, +x = right hand side) ─────────────────────────
type PP = {hR: THREE.Vector3; hL: THREE.Vector3; wd: THREE.Vector3; lean: number};
const P_ = (hR: number[], hL: number[], wd: number[], lean: number): PP => ({hR: V(hR[0], hR[1], hR[2]), hL: V(hL[0], hL[1], hL[2]), wd: V(wd[0], wd[1], wd[2]).normalize(), lean});
// builder + sledgehammer (wd = handle direction, grip -> head)
const B_REST = P_([0.2, 1.22, 0.15], [0.06, 1.02, 0.26], [0.15, 0.6, -0.8], 0.05);
const B_GUARD = P_([0.15, 0.95, 0.35], [-0.05, 0.85, 0.3], [0, 0.75, 0.65], 0.12);
const B_OVER_WIND = P_([0.05, 1.85, -0.1], [-0.05, 1.7, -0.05], [0, 0.2, -1], -0.2);
const B_OVER_HIT = P_([0.05, 0.85, 0.6], [-0.05, 0.75, 0.5], [0, -0.75, 0.66], 0.45);
const B_OVER_FOLLOW = P_([0.05, 0.7, 0.55], [-0.05, 0.62, 0.48], [0, -0.85, 0.5], 0.5);
const B_SIDE_WIND = P_([0.5, 1.2, -0.15], [0.35, 1.1, -0.05], [0.85, 0.2, -0.5], -0.05);
const B_MID = P_([0.05, 1.0, 0.6], [0.05, 0.9, 0.5], [0, -0.05, 1], 0.2);
const B_SIDE_END = P_([-0.35, 1.15, 0.4], [-0.25, 1.05, 0.35], [-0.8, 0.05, 0.6], 0.2);
const B_BACK_WIND = P_([-0.45, 1.2, -0.1], [-0.3, 1.1, 0.0], [-0.85, 0.2, -0.5], -0.05);
const B_BACK_END = P_([0.4, 1.15, 0.4], [0.3, 1.05, 0.35], [0.8, 0.05, 0.6], 0.2);
const B_ROAR = P_([0.12, 1.95, 0.1], [-0.12, 1.9, 0.1], [1, 0.15, 0], -0.15);
const B_BLIND = P_([0.35, 1.15, 0.45], [-0.4, 1.2, 0.45], [0.3, 0.5, 0.8], 0.1);
const B_KNEEL = P_([0.3, 0.8, 0.35], [-0.25, 0.6, 0.4], [0.2, -0.8, 0.5], 0.35);
const B_RUN = P_([0.2, 1.0, 0.3], [0.0, 0.9, 0.3], [0.1, 0.6, 0.75], 0.35);
const B_STUCK = P_([0.25, 1.0, 0.35], [-0.3, 1.05, 0.3], [0.2, 0.7, 0.6], 0.15);
const B_THROW_WIND = P_([0.3, 1.8, -0.3], [-0.25, 1.2, 0.25], [0.1, 0.7, -0.7], -0.25);
const B_THROW = P_([0.15, 1.35, 0.55], [-0.3, 1.0, 0.2], [0, 0.2, 1], 0.35);
const B_EMPTY = P_([0.3, 0.95, 0.3], [-0.3, 0.95, 0.3], [0, 1, 0], 0.1);
// painter + roller pole (wd = pole direction, hands -> roller)
const P_STAFF = P_([0.22, 1.05, 0.2], [0.22, 0.85, 0.2], [0, 1, 0.05], 0.02);
const P_GUARD = P_([0.18, 0.95, 0.2], [-0.08, 1.05, 0.4], [0, 0.35, 1], 0.12);
const P_VAULT = P_([0.1, 1.5, 0.35], [0.05, 1.3, 0.4], [0, -0.85, 0.5], 0.3);
const P_LAND = P_([0.25, 0.8, 0.3], [-0.1, 0.85, 0.45], [0, 0.3, 1], 0.4);
const P_BLOCK = P_([0.15, 1.25, 0.35], [0.1, 0.75, 0.35], [0, 1, 0.05], 0);
const P_BLOCK_RECOIL = P_([0.15, 1.3, 0.15], [0.1, 0.8, 0.15], [0, 1, -0.2], -0.3);
const P_FLICK_WIND = P_([0.25, 1.4, -0.1], [0.05, 1.2, 0.05], [0.1, 0.6, -0.8], -0.15);
const P_FLICK = P_([0.15, 1.2, 0.5], [-0.05, 1.05, 0.4], [0, 0.15, 1], 0.3);
const P_SLIDE = P_([0.3, 1.0, 0.2], [-0.3, 1.0, 0.2], [-1, 0, 0], -1.15);
const P_RUN = P_([0.2, 0.95, 0.2], [-0.05, 1.0, 0.35], [0, 0.2, 1], 0.4);
const P_DUCK = P_([0.2, 0.85, 0.3], [-0.1, 0.9, 0.4], [0, 0.2, 1], 0.55);
const P_SWEEP_WIND = P_([0.3, 0.75, 0.1], [0.05, 0.7, 0.3], [0.9, -0.3, -0.3], 0.45);
const P_SWEEP_END = P_([-0.2, 0.7, 0.45], [-0.3, 0.65, 0.3], [-0.7, -0.3, 0.65], 0.45);
const P_CLIMB = P_([0.25, 1.4, 0.15], [-0.2, 1.3, 0.15], [0, 0.9, 0.4], 0.1);
const P_TAUNT = P_([0.45, 1.3, -0.05], [-0.45, 1.3, -0.05], [1, 0, -0.1], 0.0);
const P_FALL = P_([0.4, 1.6, 0], [-0.4, 1.6, 0], [0.3, 0.9, 0.2], -0.3);
const P_LIE = P_([0.3, 1.0, 0.3], [-0.25, 0.9, 0.25], [0, 0.2, 1], -1.45);
const P_LIE_WIND = P_([0.3, 1.1, 0.0], [-0.2, 1.0, 0.2], [0, 0.9, -0.3], -1.2);
const P_LIE_FLICK = P_([0.2, 1.1, 0.45], [-0.1, 1.0, 0.4], [0, 0.45, 0.9], -0.8);
const P_DODGE = P_([0.18, 0.98, 0.2], [-0.08, 1.05, 0.38], [0, 0.4, 1], -0.2);
const P_BAT_WIND = P_([0.45, 1.25, -0.1], [0.3, 1.15, 0.0], [0.9, 0.25, -0.4], -0.05);
const P_BAT_END = P_([-0.3, 1.2, 0.4], [-0.2, 1.1, 0.35], [-0.8, 0.3, 0.55], 0.2);
const P_PAINT = P_([0.12, 1.52, 0.3], [-0.02, 1.35, 0.25], [0, 0.02, 1], 0.05);
const P_PAINT2 = P_([0.0, 1.55, 0.32], [-0.12, 1.37, 0.26], [-0.12, 0.04, 1], 0.06);
const P_PAINT3 = P_([0.22, 1.5, 0.3], [0.08, 1.34, 0.24], [0.14, 0.0, 1], 0.06);

// ───────────────────────── choreography ─────────────────────────
type Ease = 'io' | 'in' | 'out' | 'lin';
type Key = {t: number; p: THREE.Vector3; rot: number; q: PP; ease?: Ease; arc?: number; run?: number; fall?: boolean; mood?: Mood};
const K = (t: number, x: number, y: number, z: number, rot: number, q: PP, o: Partial<Key> = {}): Key => ({t, p: V(x, y, z), rot, q, ...o});
const EZ: Record<Ease, (k: number) => number> = {io: smoother, in: (k) => k * k * k, out: (k) => 1 - (1 - k) ** 3, lin: (k) => k};

const BK: Key[] = [
  K(0, -22.0, 0, -1.0, E_, B_REST, {mood: 'angry'}),
  K(2.5, -22.0, 0, -1.0, E_, B_REST),
  K(2.9, -21.9, 0, -1.0, E_, B_OVER_WIND),
  K(3.7, -20.3, 0, -1.0, E_, B_OVER_WIND, {run: 1, ease: 'in'}),
  K(4.0, -20.1, 0, -1.0, E_, B_OVER_HIT, {ease: 'in'}),
  K(4.35, -20.1, 0, -1.0, E_, B_OVER_FOLLOW, {ease: 'out'}),
  K(4.9, -20.0, 0, -1.0, W_, B_GUARD, {mood: 'angry'}),
  K(5.25, -20.0, 0, -1.0, W_, B_SIDE_WIND),
  K(5.6, -20.1, 0, -1.05, W_, B_MID, {ease: 'in'}),
  K(5.9, -20.2, 0, -1.1, W_, B_SIDE_END, {ease: 'out'}),
  K(6.6, -20.2, 0, -1.0, W_, B_GUARD),
  K(7.2, -20.3, 0, -1.0, W_, B_BACK_WIND),
  K(7.4, -20.35, 0, -1.0, W_, B_BACK_END, {ease: 'in'}),
  K(7.8, -20.3, 0, -1.0, W_, B_GUARD, {mood: 'shock'}),
  K(8.05, -20.3, 0, -1.0, W_, B_OVER_WIND, {mood: 'angry'}),
  K(8.45, -20.7, 0, -1.0, W_, B_OVER_HIT, {ease: 'in'}),
  K(8.8, -20.7, 0, -1.0, W_, B_OVER_FOLLOW, {ease: 'out'}),
  K(9.3, -20.6, 0, -1.2, E_, B_GUARD),
  K(10.6, -12.2, 0, -3.2, E_, B_RUN, {run: 1, ease: 'in'}),
  K(11.0, -11.3, 0, -3.3, E_, B_BACK_WIND),
  K(11.35, -10.8, 0, -3.3, E_, B_BACK_END, {ease: 'in'}),
  K(11.75, -10.8, 0, -3.3, E_, B_BACK_END),
  K(12.15, -10.85, 0, -3.3, E_, B_GUARD),
  K(12.3, -10.85, 0, -3.3, E_, B_GUARD),
  K(12.7, -10.6, -0.3, -3.1, E_, B_KNEEL, {ease: 'out', mood: 'shock'}),
  K(13.6, -10.6, -0.3, -3.1, E_, B_KNEEL, {mood: 'angry'}),
  K(14.3, -10.5, 0, -3.0, E_, B_GUARD),
  K(14.9, -10.2, 0, -2.9, E_, B_ROAR),
  K(15.3, -7.4, 0, -2.6, E_, B_SIDE_WIND, {run: 1, ease: 'in'}),
  K(15.55, -7.4, 0, -2.6, E_, B_MID, {ease: 'in'}),
  K(15.85, -7.35, 0, -2.6, E_, B_SIDE_END, {ease: 'out'}),
  K(16.6, -7.3, 0, -2.4, E_, B_GUARD, {mood: 'smug'}),
  K(18.4, -3.95, 0, -1.6, E_, B_GUARD, {run: 0.5, ease: 'lin'}),
  K(19.3, -3.95, 0, -1.6, E_, B_OVER_WIND, {mood: 'angry'}),
  K(19.6, -4.25, 0, -1.65, E_, B_OVER_WIND, {ease: 'out', mood: 'shock'}),
  K(20.0, -3.9, 0, -1.6, E_ + 0.4, B_OVER_HIT, {ease: 'in'}),
  K(20.35, -3.9, 0, -1.6, E_ + 0.4, B_OVER_FOLLOW, {ease: 'out'}),
  K(20.9, -3.7, 0, -1.3, E_ + 0.1, B_BLIND),
  K(21.2, -3.7, 0, -1.2, E_ - 0.4, B_SIDE_WIND),
  K(21.5, -3.6, 0, -1.2, E_ + 0.3, B_SIDE_END, {ease: 'in'}),
  K(21.9, -3.6, 0, -1.3, E_ + 0.6, B_BLIND),
  K(22.2, -3.6, 0, -1.3, E_ + 0.5, B_BACK_WIND),
  K(22.5, -3.55, 0, -1.4, E_ + 0.1, B_BACK_END, {ease: 'in'}),
  K(23.0, -3.6, 0, -1.4, E_ + 0.2, B_BLIND),
  K(23.6, -3.0, 0, -1.3, E_, B_BLIND),
  K(24.0, -2.6, 0, -1.2, E_, B_RUN, {run: 1, ease: 'in'}),
  K(25.9, 7.2, 0, -1.0, E_, B_RUN, {run: 1, ease: 'lin'}),
  K(26.4, 8.9, -0.25, -1.0, E_, B_STUCK, {ease: 'out', mood: 'shock'}),
  K(26.9, 9.0, -0.55, -1.0, E_, B_STUCK, {mood: 'worried'}),
  K(28.3, 9.0, -0.55, -1.0, E_, B_STUCK, {mood: 'angry'}),
  K(28.75, 9.0, -0.55, -1.0, E_, B_THROW_WIND),
  K(29.0, 9.0, -0.55, -1.0, E_, B_THROW, {ease: 'in'}),
  K(29.5, 9.0, -0.55, -1.0, E_, B_EMPTY, {mood: 'shock'}),
  K(31.2, 9.0, -0.55, -1.0, E_, B_EMPTY, {mood: 'worried'}),
  K(36.4, 9.0, -0.55, -1.0, E_, B_EMPTY),
  K(37.2, 9.0, -0.55, -1.0, 0.95, B_EMPTY, {mood: 'smile'}),
  K(40, 9.0, -0.55, -1.0, 0.95, B_EMPTY),
];
const PK: Key[] = [
  K(0, -18.8, 0, -1.0, W_, P_STAFF, {mood: 'smug'}),
  K(2.5, -18.8, 0, -1.0, W_, P_STAFF),
  K(2.9, -18.9, 0, -1.0, W_, P_GUARD),
  K(3.35, -19.5, 0, -1.0, W_, P_VAULT, {run: 1, ease: 'in'}),
  K(4.35, -22.0, -0.15, -1.0, E_, P_LAND, {arc: 2.3, ease: 'lin', mood: 'grin'}),
  K(4.9, -21.8, 0, -1.0, E_, P_GUARD, {mood: 'smug'}),
  K(5.45, -21.4, 0, -1.0, E_, P_BLOCK),
  K(5.6, -21.4, 0, -1.0, E_, P_BLOCK),
  K(6.35, -23.9, -0.1, -1.2, E_, P_BLOCK_RECOIL, {ease: 'out', mood: 'shock'}),
  K(6.8, -23.7, 0, -1.2, E_, P_GUARD, {mood: 'angry'}),
  K(7.05, -23.6, 0, -1.2, E_, P_FLICK_WIND),
  K(7.2, -23.5, 0, -1.2, E_, P_FLICK, {ease: 'in'}),
  K(7.4, -23.5, 0, -1.2, E_, P_FLICK_WIND),
  K(7.55, -23.45, 0, -1.2, E_, P_FLICK, {ease: 'in'}),
  K(7.95, -23.4, 0, -1.2, E_, P_GUARD, {mood: 'grin'}),
  K(8.15, -23.0, -0.3, -1.1, E_, P_SLIDE, {ease: 'in'}),
  K(8.75, -18.4, -0.3, -0.9, E_, P_SLIDE, {ease: 'lin'}),
  K(9.1, -17.6, 0, -1.2, E_, P_RUN, {run: 1, ease: 'out'}),
  K(10.4, -9.6, 0, -3.0, E_, P_RUN, {run: 1, ease: 'lin'}),
  K(10.8, -9.3, 0, -3.0, W_, P_GUARD, {ease: 'out', mood: 'smug'}),
  K(11.15, -9.3, -0.35, -3.0, W_, P_DUCK, {ease: 'out'}),
  K(11.6, -9.4, -0.35, -3.0, W_, P_DUCK),
  K(11.95, -9.45, -0.3, -3.0, W_, P_SWEEP_WIND, {mood: 'angry'}),
  K(12.3, -9.6, -0.3, -3.0, W_, P_SWEEP_END, {ease: 'in'}),
  K(12.7, -9.4, 0, -3.0, W_, P_GUARD, {mood: 'grin'}),
  K(13.15, -6.5, 0, -3.2, E_, P_RUN, {run: 1, ease: 'in'}),
  K(13.3, -6.45, -0.2, -3.2, E_, P_LAND),
  K(13.7, -5.6, 1.75, -3.2, E_, P_CLIMB, {arc: 0.6, ease: 'lin'}),
  K(13.85, -5.55, 1.72, -3.2, E_, P_LAND),
  K(14.25, -5.0, 3.45, -3.2, W_, P_CLIMB, {arc: 0.6, ease: 'lin'}),
  K(14.45, -5.0, 3.42, -3.2, W_, P_LAND),
  K(14.9, -5.0, 3.45, -3.2, W_, P_TAUNT, {mood: 'grin'}),
  K(15.55, -5.0, 3.45, -3.2, W_, P_TAUNT, {mood: 'shock'}),
  K(15.65, -4.95, 3.45, -3.2, W_, P_FALL),
  K(16.45, -1.9, 0.12, -1.6, W_, P_LIE, {fall: true}),
  K(17.0, -1.9, 0.12, -1.6, W_, P_LIE, {mood: 'worried'}),
  K(19.15, -1.9, 0.12, -1.6, W_, P_LIE_WIND),
  K(19.35, -1.9, 0.12, -1.6, W_, P_LIE_FLICK, {ease: 'in', mood: 'angry'}),
  K(19.85, -1.9, 0.12, 0.0, W_, P_LIE, {ease: 'out'}),
  K(20.5, -1.6, 0, 0.1, W_, P_GUARD, {mood: 'grin'}),
  K(21.0, -1.3, 0, -0.4, W_, P_GUARD),
  K(21.45, -0.5, 0, -0.3, W_, P_DODGE, {arc: 0.35, ease: 'lin', mood: 'smug'}),
  K(21.9, -1.0, 0, -0.7, W_, P_GUARD),
  K(22.35, -1.2, -0.35, -0.9, W_, P_DUCK, {ease: 'out'}),
  K(22.65, -2.25, 0, -1.4, W_, P_GUARD, {mood: 'grin'}),
  K(22.9, -2.4, 0, -1.45, W_, P_FLICK, {ease: 'in'}),
  K(23.25, -1.3, 0, -1.3, W_, P_TAUNT, {arc: 0.3, ease: 'lin'}),
  K(23.6, -1.0, 0, -1.2, E_, P_RUN, {run: 1, ease: 'in'}),
  K(25.3, 6.0, 0, -1.0, E_, P_VAULT, {run: 1, ease: 'lin'}),
  K(26.2, 12.4, -0.15, -1.0, W_, P_LAND, {arc: 2.0, ease: 'lin', mood: 'grin'}),
  K(26.6, 12.4, 0, -1.0, W_, P_GUARD),
  K(28.9, 12.5, 0, -1.0, W_, P_BAT_WIND, {mood: 'angry'}),
  K(29.3, 12.4, 0, -1.0, W_, P_BAT_END, {ease: 'in'}),
  K(29.7, 12.4, 0, -1.0, W_, P_GUARD, {mood: 'shock'}),
  K(30.7, 12.4, 0, -1.0, W_, P_STAFF, {mood: 'smug'}),
  K(31.0, 12.2, 0.06, -1.0, W_, P_STAFF, {run: 0.5, ease: 'in'}),
  K(32.4, 10.75, 0.06, -1.0, W_, P_STAFF, {run: 0.5, ease: 'lin'}),
  K(32.85, 10.7, 0.06, -1.0, W_, P_PAINT, {mood: 'grin'}),
  K(33.1, 10.7, 0.06, -1.0, W_, P_PAINT3),
  K(33.5, 10.7, 0.06, -1.0, W_, P_PAINT2),
  K(33.9, 10.7, 0.06, -1.0, W_, P_PAINT3),
  K(34.4, 10.7, 0.06, -1.0, W_, P_PAINT2),
  K(34.9, 10.8, 0.06, -1.0, W_ + 0.5, P_STAFF, {mood: 'smile'}),
  K(35.8, 10.9, 0.06, -0.9, W_ + 0.9, P_STAFF),
  K(40, 10.9, 0.06, -0.9, W_ + 0.9, P_STAFF),
];
for (const tr of [BK, PK]) { let md: Mood = 'angry'; for (const k of tr) { if (k.mood) md = k.mood; else k.mood = md; } }
export const JF4_TOTAL = 38.6;
export const jobFight4Frames = Math.round(JF4_TOTAL * FPS);

type Fig = {p: THREE.Vector3; rot: number; q: PP; walkAmt: number; mood: Mood; air: boolean; sc: number};
const evalTrack = (keys: Key[], t: number, sc: number): Fig => {
  const one = (k: Key): Fig => ({p: k.p.clone(), rot: k.rot, q: k.q, walkAmt: k.run ?? 0, mood: k.mood!, air: false, sc});
  if (t <= keys[0].t) return one(keys[0]);
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].t <= t) i++;
  if (i === keys.length - 1) return one(keys[i]);
  const a = keys[i], b = keys[i + 1];
  const k = (t - a.t) / (b.t - a.t), e = EZ[b.ease ?? 'io'](k);
  let p: THREE.Vector3, air = false;
  if (b.fall) { const ex = EZ.out(k); p = V(lerp(a.p.x, b.p.x, ex), lerp(a.p.y, b.p.y, k * k) + 2.4 * k * (1 - k), lerp(a.p.z, b.p.z, ex)); air = true; }
  else if (b.arc) { p = a.p.clone().lerp(b.p, k); p.y += b.arc * 4 * k * (1 - k); air = true; }
  else p = a.p.clone().lerp(b.p, e);
  const q: PP = {hR: a.q.hR.clone().lerp(b.q.hR, e), hL: a.q.hL.clone().lerp(b.q.hL, e), wd: a.q.wd.clone().lerp(b.q.wd, e).normalize(), lean: lerp(a.q.lean, b.q.lean, e)};
  return {p, rot: lerp(a.rot, b.rot, e), q, walkAmt: lerp(a.run ?? 0, b.run ?? 0, k), mood: k < 0.4 ? a.mood! : b.mood!, air, sc};
};
const stateAt = (t: number) => {
  const b = evalTrack(BK, t, SB), p = evalTrack(PK, t, SP);
  if (t > 26.9 && t < 28.3) b.rot += 0.18 * Math.sin((t - 26.9) * 9) * Math.sin(Math.PI * (t - 26.9) / 1.4); // struggling in the cement
  return {b, p};
};
// the rig leans the body about the feet, inside its scale: weapons must follow both
const toW = (g: Fig, v: THREE.Vector3) => yaw(v.clone().applyAxisAngle(XA, g.q.lean).multiplyScalar(g.sc), g.rot);
const gripW = (g: Fig) => g.p.clone().add(toW(g, g.q.hR));
const wdW = (g: Fig) => yaw(g.q.wd.clone().applyAxisAngle(XA, g.q.lean), g.rot).normalize();
const rightW = (g: Fig) => yaw(V(1, 0, 0), g.rot);
const headB = (g: Fig) => gripW(g).add(wdW(g).multiplyScalar(0.84 * SB));
const rollerP = (g: Fig) => gripW(g).add(wdW(g).multiplyScalar(1.1 * SP));
const headC = (g: Fig) => g.p.clone().add(toW(g, V(0, 1.42, 0)));
const headUp = (g: Fig) => toW(g, UP).normalize();
const headFwd = (g: Fig) => toW(g, V(0, 0, 1)).normalize();

// ───────────────────────── events ─────────────────────────
type Col = 'o' | 'c' | 'w' | 'g';
type Hit = {t: number; at: THREE.Vector3; pw: number; cols: Col[]; ground?: boolean};
const H_ = (t: number, at: (s: ReturnType<typeof stateAt>) => THREE.Vector3, pw: number, cols: Col[], ground = false): Hit => ({t, at: at(stateAt(t)), pw, cols, ground});
const onGround = (v: THREE.Vector3) => V(v.x, 0.03, v.z);
const HITS: Hit[] = [
  H_(4.0, (s) => onGround(headB(s.b)), 1.3, ['o', 'g'], true),
  H_(5.6, (s) => headB(s.b), 1.2, ['o', 'w']),
  H_(7.38, (s) => headB(s.b), 0.5, ['c']),
  H_(8.45, (s) => onGround(headB(s.b)), 1.3, ['o', 'g'], true),
  H_(11.33, () => V(-9.6, 1.25, -4.4), 1.5, ['o', 'g']),
  H_(12.28, (s) => rollerP(s.p), 0.8, ['c', 'w']),
  H_(15.55, () => V(-6.1, 1.05, -2.6), 1.6, ['o', 'w']),
  H_(16.45, (s) => onGround(s.p.p), 1.0, ['g'], true),
  H_(19.45, (s) => headC(s.b), 0.7, ['c']),
  H_(20.0, (s) => onGround(headB(s.b)), 1.4, ['o', 'g'], true),
  H_(22.9, (s) => rollerP(s.p), 0.35, ['c']),
  H_(26.35, (s) => onGround(s.b.p), 0.9, ['g'], true),
  H_(29.3, (s) => rollerP(s.p), 1.8, ['o', 'c', 'w']),
  H_(30.65, () => V(10.3, 0.05, -2.0), 0.9, ['g'], true),
];
const CRACKS = [4.0, 8.45, 20.0].map((t) => ({t, at: onGround(headB(stateAt(t).b))}));
type Splat = {t: number; kind: 'world' | 'hat' | 'face' | 'back' | 'front'; at?: THREE.Vector3; r?: number};
const SPLATS: Splat[] = [
  {t: 3.92, kind: 'back'}, {t: 7.39, kind: 'world', at: V(-21.4, 0.012, -0.2), r: 0.35}, {t: 7.75, kind: 'hat'},
  {t: 19.45, kind: 'face'}, {t: 22.9, kind: 'front'}, {t: 29.32, kind: 'world', at: V(11.7, 0.012, -1.7), r: 0.3},
];
// paint blobs flung off the roller
const BLOBS = [
  {t0: 7.2, t1: 7.38, to: (s: ReturnType<typeof stateAt>) => headB(s.b)},
  {t0: 7.55, t1: 7.75, to: (s: ReturnType<typeof stateAt>) => headC(s.b).add(headUp(s.b).multiplyScalar(0.36 * SB))},
  {t0: 19.35, t1: 19.45, to: (s: ReturnType<typeof stateAt>) => headC(s.b).add(headFwd(s.b).multiplyScalar(0.28 * SB))},
].map((b) => ({...b, a: rollerP(stateAt(b.t0).p), z: b.to(stateAt(b.t1))}));
// the hammer leaves his hands at 29.0: thrown at the painter, batted sky-high, lands planted in the cement next to him
const HAM_REL = 29.0, HAM_BAT = 29.3, HAM_LAND = 30.65, HAM_Q = V(10.3, 0.1, -2.0);
const hamRel = headB(stateAt(HAM_REL).b), hamBat = rollerP(stateAt(HAM_BAT).p);
const hammerFree = (t: number) => {
  if (t < HAM_BAT) { const k = (t - HAM_REL) / (HAM_BAT - HAM_REL); const sp = -k * 7; return {c: hamRel.clone().lerp(hamBat, k), d: V(Math.cos(sp), Math.sin(sp), 0)}; }
  if (t < HAM_LAND) { const k = (t - HAM_BAT) / (HAM_LAND - HAM_BAT); const c = hamBat.clone().lerp(HAM_Q, k); c.y = lerp(hamBat.y, HAM_Q.y, k) + 6.5 * 4 * k * (1 - k); const sp = k * 15 + 1; return {c, d: V(Math.cos(sp) * 0.9, Math.sin(sp), 0.3).normalize()}; }
  return {c: HAM_Q.clone(), d: V(0.12, 1, 0.08).normalize()};
};
const SMILE_DOTS = [{t: 33.15, u: 0.3, v: 0.55}, {t: 33.55, u: -0.3, v: 0.55}, ...Array.from({length: 9}, (_, i) => ({t: 33.95 + i * 0.055, u: -0.42 + i * 0.105, v: 0.08 - 0.22 * (1 - ((i - 4) / 4) ** 2)}))];
// collapses / debris
const BRICK_T = 6.3, PALLET = V(-24.9, 0, -1.6);
const COL_T = 11.33, COLX = -9.5, COLZ = -4.6;
const SCAF_T = 15.58, SCAF_PIV = V(-3.9, 0, -3.2);
const scafAng = (t: number) => (t > SCAF_T ? Math.min(1.42, 1.9 * (t - SCAF_T) ** 2) : 0);
const PAD = {x0: 7, x1: 12, z0: -3.2, z1: 1.2};

type Cloud = {t0: number; at: THREE.Vector3; size: number; dur: number; n: number; seed: number; cem?: boolean};
const CLOUDS: Cloud[] = (() => {
  const c: Cloud[] = [];
  const add = (t0: number, at: THREE.Vector3, size: number, dur = 1.3, n = 8, cem = false) => c.push({t0, at, size, dur, n, seed: c.length * 7 + 3, cem});
  for (let t = 0; t < JF4_TOTAL; t += 0.24) for (const w of ['b', 'p'] as const) { const g = stateAt(t)[w]; if (g.walkAmt > 0.4 && !g.air && g.p.y > -0.2) add(t, onGround(g.p), 0.3 * g.walkAmt, 0.8, 3); }
  for (let t = 5.65; t < 6.35; t += 0.07) add(t, onGround(stateAt(t).p.p), 0.45, 1.0, 4);
  for (let t = 8.15; t < 8.75; t += 0.06) add(t, onGround(stateAt(t).p.p), 0.5, 1.0, 4);
  for (const h of HITS) if (h.ground) add(h.t, h.at, 0.6 + 0.6 * h.pw, 1.5, 9, h.t > 26);
  add(BRICK_T + 0.45, PALLET.clone().add(V(-0.8, 0.05, 0)), 0.8); add(COL_T, V(-9.4, 1.2, -4.3), 1.0, 1.6); add(COL_T + 0.5, V(-8.6, 0.05, -3.8), 0.8);
  add(SCAF_T + 0.86, V(-2.2, 0.1, -3.2), 1.9, 2.0, 10); add(4.35, V(-22.0, 0.05, -1.0), 0.6); add(26.2, V(12.4, 0.05, -1.0), 0.6);
  add(13.3, V(-6.45, 0.05, -3.2), 0.5); add(14.3, V(-10.5, 0.05, -3.0), 0.5);
  return c;
})();
const boostOf = (who: 'b' | 'p', t: number) => {
  let b = 0;
  for (const h of HITS) if (t >= h.t - 0.05 && ((who === 'b' && h.cols.includes('o')) || (who === 'p' && h.cols.includes('c')))) b += h.pw * Math.exp(-(t - h.t) * 4);
  if (who === 'b') b += 1.6 * ramp(t, 14.4, 15.0) * (t < 15.7 ? 1 : 0) + 1.4 * ramp(t, 18.6, 19.3) * (t < 19.5 ? 1 : 0);
  return b;
};
const shakeAt = (t: number) => { let s = 0; for (const h of HITS) if (t >= h.t) s += h.pw * 0.7 * Math.exp(-(t - h.t) * 5.5); return Math.min(2, s); };

// ───────────────────────── cameras ─────────────────────────
type Cam = {pos: THREE.Vector3; look: THREE.Vector3; fov: number; focus: number; coc: number};
const cam = (pos: THREE.Vector3, look: THREE.Vector3, x: Partial<Cam> = {}): Cam => ({pos, look, fov: 54, focus: pos.distanceTo(look), coc: 2.0, ...x});
const target = (t: number, wB: number) => { const {b, p} = stateAt(t); return {c: b.p.clone().lerp(p.p, 1 - wB).add(V(0, 1.15, 0)), sep: Math.hypot(b.p.x - p.p.x, b.p.z - p.p.z)}; };
const smooth = (t: number, wB: (t: number) => number = () => 0.5) => {
  const c = V(0, 0, 0); let sep = 0;
  for (let j = -5; j <= 5; j++) { const tt = t + j * 0.06, g = target(tt, wB(tt)); c.add(g.c); sep += g.sep; }
  return {c: c.multiplyScalar(1 / 11), sep: sep / 11};
};
const tracker = (t: number, az: number, hOff: number, lookOff: number, fov: number, cap: number, wB?: (t: number) => number) => {
  const {c, sep} = smooth(t, wB);
  const D = Math.max(3.8, Math.min(cap, 2.6 + 1.3 * sep));
  return cam(c.clone().add(V(Math.sin(az) * D, hOff, Math.cos(az) * D)), c.clone().add(V(0, lookOff, 0)), {fov, focus: D});
};
type Shot = {a: number; cam: (t: number, u: number) => Cam};
const SHOTS: Shot[] = [
  {a: 0, cam: (t, u) => cam(V(-20.4, 0.85, lerp(5.4, 5.0, u)), V(-20.4, 1.3, -1.0), {fov: 60})},
  {a: 2.5, cam: (t, u) => tracker(t, lerp(0.25, -0.1, u), 0.1, 0.1, 56, 9)},
  {a: 7.9, cam: (t) => tracker(t, -0.35, -0.35, 0.1, 60, 9, () => 0.35)},
  {a: 9.2, cam: (t) => tracker(t, -1.2, 0.35, 0, 56, 7.5, () => 0.72)},
  {a: 10.75, cam: (t, u) => tracker(t, lerp(0.3, 0.05, u), 0.25, 0, 56, 7.5)},
  {a: 13.0, cam: (t) => tracker(t, 0.45, -0.4, 0.8, 60, 7)},
  {a: 16.75, cam: (t, u) => { const b = smooth(t, () => 1).c; return cam(V(lerp(1.5, 1.25, u), lerp(0.5, 0.6, u), lerp(0.6, 0.35, u)), b.clone().add(V(0, 0.45, 0)), {fov: 56, focus: 5.4}); }},
  {a: 19.65, cam: (t, u) => tracker(t, lerp(0.2, -0.2, u), 0.2, 0, 58, 8)},
  {a: 23.7, cam: (t) => tracker(t, 0.0, 0.05, 0, 58, 8, () => 0.4)},
  {a: 26.7, cam: (t, u) => tracker(t, lerp(0.3, 0.1, u), 0.45, 0.35, 60, 6.5)},
  {a: 31.0, cam: (t, u) => cam(V(lerp(12.3, 11.9, u), lerp(1.45, 1.5, u), lerp(2.4, 2.0, u)), V(9.8, 1.15, -1.0), {fov: 54, coc: 2.2})},
  {a: 34.8, cam: (t, u) => cam(V(lerp(11.7, 11.2, u), lerp(1.45, 1.55, u), lerp(3.3, 2.8, u)), V(9.9, 1.3, -1.0), {fov: 54})},
];
const shotAt = (s: number) => { let i = 0; while (i + 1 < SHOTS.length && s >= SHOTS[i + 1].a) i++; return i; };
const SUN_DIR = V(-0.42, 0.2, -1).normalize();

const Rig: React.FC<{c: Cam; s: number; k: number}> = ({c, s, k}) => {
  const {camera} = useThree();
  const cm = camera as THREE.PerspectiveCamera;
  const j = (n: number) => (Math.sin(s * 71 + n * 13) * 0.6 + Math.sin(s * 133 + n * 7) * 0.4) * k;
  cm.position.copy(c.pos).add(V(j(1) * 0.07, j(2) * 0.07, j(3) * 0.035));
  cm.fov = c.fov; cm.near = 0.05; cm.far = 500; cm.aspect = W / H;
  cm.lookAt(c.look.clone().add(V(j(4) * 0.025, j(5) * 0.025, 0)));
  cm.rotateZ(j(6) * 0.018);
  cm.updateProjectionMatrix(); cm.updateMatrixWorld();
  return null;
};
const qFromY = (d: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());

const Scene: React.FC<{s: number; c: Cam}> = ({s, c}) => {
  useSkyEnv(SUNSET, 0.85);
  const bk = useHeroKit(BUILDER), pk = useHeroKit(PAINTER);
  const m = useMemo(() => {
    const add = (col: string, k: number, o = 1) => new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color(col).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false});
    return {
      box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16), plane: new THREE.PlaneGeometry(1, 1), sph: new THREE.SphereGeometry(1, 12, 8), disc: new THREE.CircleGeometry(1, 28), ringGeo: new THREE.TorusGeometry(1, 0.03, 8, 48),
      sparkGeo: new THREE.BoxGeometry(0.014, 0.014, 0.2),
      dirt: std('#a8865e', {roughness: 0.95}), slab: std('#8f877c', {roughness: 0.9}), conc: std('#a9a69e', {roughness: 0.8}), rebar: std('#5a3a2a', {roughness: 0.6, metalness: 0.4}),
      cement: std('#8e9297', {roughness: 0.12, envMapIntensity: 1.4}), wood: std('#a87a4a', {roughness: 0.8}), woodD: std('#7a5532', {roughness: 0.85}),
      brick: std('#a8452e', {roughness: 0.85}), brick2: std('#93402c', {roughness: 0.85}),
      pipe: std('#c9ccd0', {roughness: 0.3, metalness: 0.8}), crane: std('#f2b21a', {roughness: 0.5, metalness: 0.3}), fence: new THREE.MeshStandardMaterial({color: '#7f8a8f', roughness: 0.6, metalness: 0.5, transparent: true, opacity: 0.45}),
      loo: std('#2b6fc0', {roughness: 0.5}), mixer: std('#e3742a', {roughness: 0.45, metalness: 0.2}), tyre: std('#1d1e22', {roughness: 0.8}),
      city: std('#4a3a5e', {roughness: 0.9}), cityWin: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffcf8a').multiplyScalar(1.6), toneMapped: false}),
      steel: std('#5f646b', {roughness: 0.3, metalness: 0.85, envMapIntensity: 1.4}), heat: new THREE.MeshStandardMaterial({color: '#ff8a2a', emissive: '#ff6a10', emissiveIntensity: 0, roughness: 0.3, metalness: 0.5}),
      handle: std('#c49a62', {roughness: 0.7}), pole: std('#d8dbe0', {roughness: 0.35, metalness: 0.6}), frame: std('#9aa0a6', {roughness: 0.3, metalness: 0.8}),
      paint: new THREE.MeshStandardMaterial({color: '#19d3ff', emissive: '#0a8fb0', emissiveIntensity: 0.7, roughness: 0.15, side: THREE.DoubleSide}),
      crack: new THREE.MeshBasicMaterial({color: '#2a1d14'}),
      sun: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd27a').multiplyScalar(2.2), toneMapped: false, fog: false}), sunHalo: add('#ff9a4a', 1.3, 0.5),
      gl: {o: add('#ff8a2a', 2.6, 0.85), c: add('#3ae0ff', 2.4, 0.85), w: add('#ffffff', 3.5, 1), g: add('#ffd9a0', 1.5, 0.6)} as Record<Col, THREE.Material>,
      trail: {o: add('#ff9a3a', 2.6, 0.5), c: add('#4ae4ff', 2.4, 0.55)},
      sp: {o: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffb060').multiplyScalar(4), toneMapped: false}), c: new THREE.MeshBasicMaterial({color: new THREE.Color('#5ae8ff').multiplyScalar(3), toneMapped: false}), w: new THREE.MeshBasicMaterial({color: new THREE.Color('#fff4d0').multiplyScalar(4), toneMapped: false}), g: std('#9a8a72', {roughness: 0.9})} as Record<Col, THREE.Material>,
      ring: new THREE.MeshBasicMaterial({color: new THREE.Color('#fff0d8').multiplyScalar(2.5), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      smoke: Array.from({length: 170}, () => new THREE.MeshBasicMaterial({map: smokeTex(), color: '#d2b48c', transparent: true, depthWrite: false})),
      mote: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd9a0').multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: 0.7}),
    } as Record<string, any>;
  }, []);
  const look = (o: THREE.Object3D) => o.lookAt(c.pos);
  const {b: B, p: P} = stateAt(s);
  const bB = boostOf('b', s), bP = boostOf('p', s);
  const tgt = useMemo(() => new THREE.Object3D(), []);
  tgt.position.copy(c.look);
  const held = s < HAM_REL;
  const hb = held ? {c: headB(B), d: wdW(B).negate()} : hammerFree(s);
  const rp = rollerP(P);
  m.heat.emissiveIntensity = Math.min(4, 0.2 + 2.2 * bB);

  // impacts
  const sparks: {p: THREE.Vector3; d: THREE.Vector3; col: Col}[] = [];
  const burst = (at: THREE.Vector3, t0: number, n: number, col: Col, seed: number, spread = 3) => {
    for (let i = 0; i < n; i++) {
      const t = s - t0 - hash(i, seed) * 0.05; if (t < 0 || t > 0.7) continue;
      const v = V((hash(i, seed + 1) - 0.5) * spread, hash(i, seed + 2) * spread * 0.9, (hash(i, seed + 3) - 0.5) * spread * 0.8);
      sparks.push({p: at.clone().add(v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0)), d: v.clone().add(V(0, -9.8 * t, 0)), col});
    }
  };
  const glows: {p: THREE.Vector3; s: number; col: Col}[] = [];
  const rings: {p: THREE.Vector3; r: number; flat: boolean}[] = [];
  let flash = 0; const flashAt = V(0, 0, 0);
  HITS.forEach((h, i) => {
    const dt = s - h.t; if (dt < 0 || dt > 1.2) return;
    h.cols.forEach((col, k) => burst(h.at, h.t, Math.round((col === 'g' ? 14 : 22) * h.pw), col, 100 + i * 13 + k, (col === 'g' ? 2.2 : 3.2) * Math.sqrt(h.pw)));
    const e = Math.exp(-dt * 7) * h.pw; if (e > flash) { flash = e; flashAt.copy(h.at); }
    if (dt < 0.3 && !h.cols.every((c2) => c2 === 'g')) glows.push({p: h.at, s: (0.4 + 0.45 * h.pw) * (1 - dt / 0.3), col: h.cols.includes('c') && !h.cols.includes('o') ? 'c' : 'w'});
    if (h.pw >= 1.2 && dt < 0.7) rings.push({p: h.at, r: 0.2 + 6.5 * dt * Math.sqrt(h.pw), flat: !!h.ground});
  });
  // weapon trails: hammer = orange arc, roller = cyan paint ribbon
  const trails: {p: THREE.Vector3; s: number; col: 'o' | 'c'}[] = [];
  for (const who of ['b', 'p'] as const) {
    if (who === 'b' && !held) continue;
    let prev: THREE.Vector3 | null = null;
    for (let j = 0; j < 36; j++) {
      const tt = s - j * 0.005, g = stateAt(tt)[who];
      const tip = who === 'b' ? headB(g) : rollerP(g);
      if (prev) { const sp = tip.distanceTo(prev) / 0.005, k = clamp01((sp - 3) / 7) * (1 - j / 36); if (k > 0.02) trails.push({p: tip, s: (who === 'b' ? 0.24 : 0.17) * k, col: who === 'b' ? 'o' : 'c'}); }
      prev = tip;
    }
  }
  if (!held && s < HAM_LAND) for (let j = 1; j < 14; j++) { const f = hammerFree(s - j * 0.012); trails.push({p: f.c, s: 0.2 * (1 - j / 14), col: 'o'}); }
  // dust + cement clouds
  const puffs: {p: THREE.Vector3; s: number; o: number; cem: boolean}[] = [];
  for (const cl of CLOUDS) {
    const t = s - cl.t0; if (t < 0 || t > cl.dur) continue;
    for (let n = 0; n < cl.n; n++) puffs.push({p: cl.at.clone().add(V((hash(n, cl.seed) - 0.5) * 2.0 * cl.size * (0.5 + t), 0.05 + hash(n, cl.seed + 1) * 0.5 * cl.size + t * 0.3, (hash(n, cl.seed + 2) - 0.5) * 1.4 * cl.size * (0.5 + t))), s: (0.45 + t * 1.3) * cl.size, o: 0.8 * Math.exp((-t * 2.4) / cl.dur), cem: !!cl.cem});
  }
  // paint stuck to the builder
  const bHead = headC(B), bUp = headUp(B), bFwd = headFwd(B), bRight = rightW(B);
  const bodyQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(B.q.lean, B.rot, 0, 'YXZ'));
  const grow = (t0: number, d = 0.1) => clamp01((s - t0) / d);
  const paintBits: React.ReactNode[] = [];
  SPLATS.forEach((sp, i) => {
    const g = grow(sp.t); if (g <= 0) return;
    if (sp.kind === 'world') {
      paintBits.push(<mesh key={'sw' + i} geometry={m.disc} material={m.paint} position={sp.at!} rotation={[-Math.PI / 2, 0, i]} scale={sp.r! * g} />);
      for (let n = 0; n < 6; n++) { const a = hash(n, i) * 6.28, r = sp.r! * (1.2 + hash(n, i + 1)); paintBits.push(<mesh key={'sd' + i + n} geometry={m.disc} material={m.paint} position={[sp.at!.x + Math.cos(a) * r, 0.013, sp.at!.z + Math.sin(a) * r]} rotation={[-Math.PI / 2, 0, 0]} scale={0.05 * g * (0.6 + hash(n, i + 2))} />); }
    } else if (sp.kind === 'hat') {
      const p0 = bHead.clone().add(bUp.clone().multiplyScalar(0.375 * SB));
      paintBits.push(<mesh key={'sh'} geometry={m.disc} material={m.paint} position={p0} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), bUp)} scale={0.13 * SB * g} />);
      for (let n = 0; n < 4; n++) paintBits.push(<mesh key={'shd' + n} geometry={m.sph} material={m.paint} position={bHead.clone().add(bUp.clone().multiplyScalar(0.3 * SB)).add(bRight.clone().multiplyScalar((n - 1.5) * 0.09)).add(bFwd.clone().multiplyScalar(0.12 + 0.06 * (n % 2)))} scale={[0.025, 0.06 * g, 0.025]} />);
    } else if (sp.kind === 'face') {
      const p0 = bHead.clone().add(bFwd.clone().multiplyScalar(0.285 * SB));
      paintBits.push(<mesh key={'sf'} geometry={m.disc} material={m.paint} position={p0} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), bFwd)} scale={0.2 * SB * g} />);
      for (let n = 0; n < 5; n++) { const drip = clamp01((s - sp.t - 0.1) / 1.5); paintBits.push(<mesh key={'sfd' + n} geometry={m.sph} material={m.paint} position={p0.clone().add(bRight.clone().multiplyScalar((n - 2) * 0.08)).add(bUp.clone().multiplyScalar(-0.2 - 0.12 * drip * (0.5 + hash(n, 3))))} scale={[0.025, 0.05 + 0.1 * drip * hash(n, 4), 0.02]} />); }
    } else {
      const loc = sp.kind === 'back' ? V(0, 0.82, -0.255) : V(0, 0.76, 0.262);
      paintBits.push(<mesh key={'sb' + sp.kind} geometry={m.box} material={m.paint} position={B.p.clone().add(toW(B, loc))} quaternion={bodyQ} scale={[0.11 * SB, 0.5 * SB * g, 0.02]} />);
    }
  });
  SMILE_DOTS.forEach((d, i) => {
    if (s < d.t) return;
    const dir = bFwd.clone().multiplyScalar(0.8).add(bUp.clone().multiplyScalar(0.35 + d.v)).add(bRight.clone().multiplyScalar(d.u)).normalize();
    paintBits.push(<mesh key={'sm' + i} geometry={m.sph} material={m.paint} position={bHead.clone().add(bUp.clone().multiplyScalar(0.07 * SB)).add(dir.multiplyScalar(0.33 * SB))} scale={0.04 * SB * Math.min(1, (s - d.t) / 0.08)} />);
  });
  for (const bl of BLOBS) if (s >= bl.t0 && s < bl.t1) { const k = (s - bl.t0) / (bl.t1 - bl.t0); const p0 = bl.a.clone().lerp(bl.z, k).add(V(0, 0.25 * 4 * k * (1 - k), 0)); paintBits.push(<mesh key={'bl' + bl.t0} geometry={m.sph} material={m.paint} position={p0} scale={0.075} />); glows.push({p: p0, s: 0.35, col: 'c'}); }
  // paint drips fly off the roller when it moves fast
  const drops: THREE.Vector3[] = [];
  for (let j = 0; j < 8; j++) { const t0 = Math.floor(s * 12) / 12 - j / 12; const g0 = stateAt(t0).p, g1 = stateAt(t0 - 0.02).p; const r0 = rollerP(g0), v = r0.clone().sub(rollerP(g1)).multiplyScalar(50); if (v.length() < 4) continue; const a = s - t0; if (a < 0 || a > 0.5) continue; drops.push(r0.add(v.multiplyScalar(a * 0.6)).add(V(0, -4.9 * a * a, 0))); }

  // hammer mesh (head center c, d = head -> handle end)
  const hammer = (() => {
    const axis = new THREE.Vector3().crossVectors(hb.d, held ? rightW(B) : V(0, 0, 1));
    if (axis.length() < 0.3) axis.crossVectors(hb.d, UP);
    axis.normalize();
    const hs = SB;
    return <group>
      <mesh geometry={m.cyl} material={m.handle} position={hb.c.clone().add(hb.d.clone().multiplyScalar(0.47 * hs))} quaternion={qFromY(hb.d)} scale={[0.055 * hs, 0.94 * hs, 0.055 * hs]} castShadow />
      <mesh geometry={m.box} material={bB > 0.15 || !held ? m.heat : m.steel} position={hb.c} quaternion={qFromY(axis)} scale={[0.15 * hs, 0.36 * hs, 0.15 * hs]} castShadow />
    </group>;
  })();
  const roller = (() => {
    const grip = gripW(P), wd = wdW(P);
    let side = new THREE.Vector3().crossVectors(wd, UP); if (side.length() < 0.3) side = rightW(P); side.normalize();
    const a = grip.clone().add(wd.clone().multiplyScalar(-0.55 * SP)), b = grip.clone().add(wd.clone().multiplyScalar(1.0 * SP));
    return <group>
      <mesh geometry={m.cyl} material={m.pole} position={a.clone().lerp(b, 0.5)} quaternion={qFromY(wd)} scale={[0.035, a.distanceTo(b), 0.035]} castShadow />
      <mesh geometry={m.cyl} material={m.frame} position={b.clone().add(side.clone().multiplyScalar(-0.07))} quaternion={qFromY(side)} scale={[0.02, 0.16, 0.02]} />
      <mesh geometry={m.cyl} material={m.paint} position={rp} quaternion={qFromY(side)} scale={[0.15, 0.3, 0.15]} castShadow />
    </group>;
  })();
  // bricks
  const bricks: React.ReactNode[] = [];
  for (let L = 0; L < 4; L++) for (let ix = 0; ix < 5; ix++) for (let iz = 0; iz < 4; iz++) {
    const id = L * 20 + ix * 4 + iz;
    const p0 = PALLET.clone().add(V(-0.48 + ix * 0.24, 0.16 + L * 0.085, -0.38 + iz * 0.25));
    let pos = p0, rot: [number, number, number] = [0, L % 2 ? 0.0 : 0, 0];
    if (L >= 2 && s > BRICK_T) {
      const t = s - BRICK_T - hash(id, 1) * 0.08;
      if (t > 0) {
        const v = V(-1.2 - hash(id, 2) * 2.2, 1.2 + hash(id, 3) * 2.0, (hash(id, 4) - 0.5) * 2.2);
        const tl = (v.y + Math.sqrt(v.y * v.y + 2 * 9.8 * (p0.y - 0.04))) / 9.8, tt = Math.min(t, tl);
        pos = p0.clone().add(v.clone().multiplyScalar(tt)).add(V(0, -4.9 * tt * tt, 0)); pos.y = Math.max(0.04, pos.y);
        rot = [hash(id, 5) * 6 * tt, hash(id, 6) * 5 * tt, hash(id, 7) * 6 * tt];
      }
    }
    bricks.push(<mesh key={'br' + id} geometry={m.box} material={id % 3 ? m.brick : m.brick2} position={pos} rotation={rot} scale={[0.22, 0.075, 0.105]} castShadow />);
  }
  // concrete chunks off the column
  const chunks: React.ReactNode[] = [];
  if (s > COL_T) for (let n = 0; n < 7; n++) {
    const t = s - COL_T; const v = V(0.6 + hash(n, 11) * 2.4, 0.8 + hash(n, 12) * 2.4, -0.4 + (hash(n, 13) - 0.5) * 2.4);
    const p0 = V(COLX + 0.05, 1.28, COLZ + 0.1); const tl = (v.y + Math.sqrt(v.y * v.y + 2 * 9.8 * (p0.y - 0.06))) / 9.8, tt = Math.min(t, tl);
    const pos = p0.clone().add(v.clone().multiplyScalar(tt)).add(V(0, -4.9 * tt * tt, 0)); pos.y = Math.max(0.06, pos.y);
    chunks.push(<mesh key={'ch' + n} geometry={m.box} material={m.conc} position={pos} rotation={[tt * 7 * hash(n, 14), tt * 5, tt * 6 * hash(n, 15)]} scale={0.09 + hash(n, 16) * 0.1} castShadow />);
  }
  const sa = scafAng(s);
  const sunP = c.pos.clone().add(SUN_DIR.clone().multiplyScalar(160));
  const motes = Array.from({length: 70}, (_, n) => V(c.look.x + (hash(n, 1) - 0.5) * 12 + 0.4 * Math.sin(s * 0.5 + n), 0.3 + ((hash(n, 3) * 5 + s * 0.12 * (hash(n, 4) + 0.3)) % 5), c.look.z + (hash(n, 2) - 0.5) * 10));
  const fig = (g: Fig, kit: ReturnType<typeof useHeroKit>, off: number) => {
    const blink = !g.air && g.mood !== 'shock' && ((s + off) % 3.6) < 0.1;
    return <group position={g.p}><Hero at={V(0, 0, 0)} rotY={g.rot} kit={kit} scale={g.sc} pose={{mood: g.mood, lean: g.q.lean, handL: g.q.hL, handR: g.q.hR, walk: s * (g.sc > 1 ? 11 : 14), walkAmt: g.walkAmt, blink}} /></group>;
  };
  return (
    <>
      <color attach="background" args={['#ffad5c']} />
      <fog attach="fog" args={['#e8a070', 30, 140]} />
      <Sky pal={SUNSET} />
      <primitive object={tgt} />
      <hemisphereLight args={['#ffd2a8', '#5a4636', 0.85]} />
      <directionalLight position={c.look.clone().add(SUN_DIR.clone().multiplyScalar(30))} target={tgt} color="#ffb070" intensity={2.4} castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-camera-near={1} shadow-camera-far={80} shadow-bias={-0.0005} />
      <directionalLight position={c.look.clone().add(V(4, 6, 12))} target={tgt} color="#9db4ff" intensity={0.75} />
      <pointLight position={hb.c} color="#ff8a2a" intensity={1 + 7 * Math.min(2, bB)} distance={5} decay={1.6} />
      <pointLight position={rp} color="#3ae0ff" intensity={1 + 5 * Math.min(2, bP)} distance={4} decay={1.6} />
      {flash > 0.05 ? <pointLight position={flashAt} color="#fff0d8" intensity={22 * flash} distance={8} decay={1.5} /> : null}

      <mesh geometry={m.disc} material={m.sun} position={sunP} scale={7} onUpdate={look} renderOrder={-5} />
      <mesh geometry={m.plane} material={m.sunHalo} position={sunP.clone().add(SUN_DIR.clone().multiplyScalar(-2))} scale={70} onUpdate={look} renderOrder={-4} />
      {/* distant city */}
      {Array.from({length: 26}, (_, i) => { const x = -70 + i * 6 + hash(i, 1) * 3, h = 8 + hash(i, 2) * 22, z = -70 - hash(i, 3) * 20; return <group key={'ct' + i}>
        <mesh geometry={m.box} material={m.city} position={[x, h / 2, z]} scale={[4.5, h, 4]} />
        {Array.from({length: 6}, (_, k) => hash(i * 7 + k, 9) > 0.45 ? <mesh key={k} geometry={m.box} material={m.cityWin} position={[x - 1.4 + (k % 3) * 1.4, 2 + Math.floor(k / 3) * (h * 0.35) + hash(i, k) * 3, z + 2.05]} scale={[0.6, 0.8, 0.05]} /> : null)}
      </group>; })}
      {/* ground, slab, pad */}
      <mesh material={m.dirt} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[300, 160]} /></mesh>
      <mesh geometry={m.box} material={m.slab} position={[-7.5, 0.025, -3.2]} scale={[17, 0.05, 6.2]} receiveShadow />
      <mesh geometry={m.box} material={m.cement} position={[(PAD.x0 + PAD.x1) / 2, 0.012, (PAD.z0 + PAD.z1) / 2]} scale={[PAD.x1 - PAD.x0, 0.02, PAD.z1 - PAD.z0]} receiveShadow />
      {[[PAD.x0, (PAD.z0 + PAD.z1) / 2, 0.08, PAD.z1 - PAD.z0], [PAD.x1, (PAD.z0 + PAD.z1) / 2, 0.08, PAD.z1 - PAD.z0], [(PAD.x0 + PAD.x1) / 2, PAD.z0, PAD.x1 - PAD.x0, 0.08], [(PAD.x0 + PAD.x1) / 2, PAD.z1, PAD.x1 - PAD.x0, 0.08]].map((f, i) => <mesh key={'fm' + i} geometry={m.box} material={m.woodD} position={[f[0], 0.08, f[1]]} scale={[f[2], 0.16, f[3]]} />)}
      <mesh geometry={m.box} material={m.wood} position={[11.0, 0.045, -1.0]} scale={[2.3, 0.05, 0.34]} castShadow receiveShadow />
      {s > 26.3 ? [0, 1, 2].map((n) => { const t = s - 26.3 - n * 0.35; return t > 0 && t < 1.6 ? <mesh key={'rp' + n} geometry={m.ringGeo} material={m.ring} position={[9.0, 0.03, -1.0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.4 + t * 1.4} /> : null; }) : null}
      {CRACKS.map((cr, i) => s > cr.t ? Array.from({length: 7}, (_, n) => { const a = n * 0.9 + hash(n, i) * 0.6, L = (0.5 + hash(n, i + 3) * 0.9) * Math.min(1, (s - cr.t) / 0.1); return <mesh key={'cr' + i + n} geometry={m.box} material={m.crack} position={[cr.at.x + Math.cos(a) * L / 2, 0.06, cr.at.z + Math.sin(a) * L / 2]} rotation={[0, -a, 0]} scale={[L, 0.01, 0.025]} />; }) : null)}
      {/* columns + beams + upper slab */}
      {[-14, -9.5, -5, -0.5].map((x) => x === COLX ? <group key={'col' + x}>
        <mesh geometry={m.box} material={m.conc} position={[x, 0.55, COLZ]} scale={[0.4, 1.1, 0.4]} castShadow />
        {s < COL_T ? <mesh geometry={m.box} material={m.conc} position={[x, 1.325, COLZ]} scale={[0.4, 0.45, 0.4]} castShadow /> : [-1, 1].flatMap((a) => [-1, 1].map((b2) => <mesh key={'rb' + a + b2} geometry={m.cyl} material={m.rebar} position={[x + 0.12 * a, 1.325, COLZ + 0.12 * b2]} scale={[0.03, 0.46, 0.03]} />))}
        <mesh geometry={m.box} material={m.conc} position={[x, 2.475, COLZ]} scale={[0.4, 1.85, 0.4]} castShadow />
      </group> : <mesh key={'col' + x} geometry={m.box} material={m.conc} position={[x, 1.7, COLZ]} scale={[0.4, 3.4, 0.4]} castShadow />)}
      {[-14, -9.5, -5, -0.5].map((x) => <mesh key={'cb' + x} geometry={m.box} material={m.conc} position={[x, 1.7, -7.4]} scale={[0.4, 3.4, 0.4]} castShadow />)}
      <mesh geometry={m.box} material={m.conc} position={[-7.25, 3.5, COLZ]} scale={[14.2, 0.35, 0.4]} castShadow />
      <mesh geometry={m.box} material={m.slab} position={[-7.25, 3.6, -6.0]} scale={[14.2, 0.2, 3.2]} castShadow receiveShadow />
      {/* scaffold tower (topples east when its leg is smashed) */}
      <group position={SCAF_PIV} rotation={[0, 0, -sa]}>
        <group position={[-SCAF_PIV.x, 0, -SCAF_PIV.z]}>
          {[[-6.1, -3.8], [-6.1, -2.6], [-3.9, -3.8], [-3.9, -2.6]].map(([x, z]) => <mesh key={'sl' + x + z} geometry={m.cyl} material={m.pipe} position={[x, 1.8, z]} scale={[0.06, 3.6, 0.06]} castShadow />)}
          {[0.9, 1.7, 2.6, 3.4].map((y) => <group key={'sr' + y}>{[-3.8, -2.6].map((z) => <mesh key={z} geometry={m.cyl} material={m.pipe} position={[-5.0, y, z]} rotation={[0, 0, Math.PI / 2]} scale={[0.045, 2.2, 0.045]} />)}{[-6.1, -3.9].map((x) => <mesh key={x} geometry={m.cyl} material={m.pipe} position={[x, y, -3.2]} rotation={[Math.PI / 2, 0, 0]} scale={[0.045, 1.2, 0.045]} />)}</group>)}
          {[1.7, 3.4].map((y) => <mesh key={'pl' + y} geometry={m.box} material={m.wood} position={[-5.0, y + 0.03, -3.2]} scale={[2.2, 0.05, 1.2]} castShadow receiveShadow />)}
          <mesh geometry={m.cyl} material={m.pipe} position={[-5.0, 1.7, -2.6]} rotation={[0, 0, 0.66]} scale={[0.04, 2.8, 0.04]} />
        </group>
      </group>
      {/* yard props */}
      <mesh geometry={m.box} material={m.woodD} position={[PALLET.x, 0.06, PALLET.z]} scale={[1.25, 0.12, 1.05]} castShadow />
      {bricks}
      {chunks}
      <group position={[-17.0, 0, -4.6]}>{[0, 1, 2].map((L) => <mesh key={L} geometry={m.box} material={m.brick} position={[0, 0.2 + L * 0.3, 0]} scale={[1.2, 0.28, 0.9]} castShadow />)}</group>
      <group position={[-26.8, 0, -4.4]}>
        <mesh geometry={m.cyl} material={m.mixer} position={[0, 1.2, 0]} rotation={[0.9, 0, 0.2]} scale={[1.0, 1.3, 1.0]} castShadow />
        <mesh geometry={m.box} material={m.steel} position={[0, 0.45, 0]} scale={[1.4, 0.15, 0.8]} />
        {[-1, 1].map((sd) => <mesh key={sd} geometry={m.cyl} material={m.tyre} position={[0.55 * sd, 0.3, 0.45]} rotation={[Math.PI / 2, 0, 0]} scale={[0.55, 0.18, 0.55]} />)}
      </group>
      <mesh geometry={m.box} material={m.loo} position={[-29.5, 1.15, -6.5]} scale={[1.2, 2.3, 1.2]} castShadow />
      <mesh geometry={m.cyl} material={m.paint} position={[-16.6, 0.22, 0.4]} scale={[0.32, 0.44, 0.32]} castShadow />
      {/* site fence + tower crane */}
      {Array.from({length: 26}, (_, i) => <mesh key={'fe' + i} geometry={m.box} material={m.fence} position={[-34 + i * 2.2, 1.0, -10]} scale={[2.1, 2.0, 0.04]} />)}
      <group position={[18, 0, -18]}>
        <mesh geometry={m.box} material={m.crane} position={[0, 13, 0]} scale={[1.0, 26, 1.0]} castShadow />
        <mesh geometry={m.box} material={m.crane} position={[-10, 26.3, 0]} scale={[34, 0.8, 0.9]} castShadow />
        <mesh geometry={m.box} material={m.steel} position={[5, 25.4, 0]} scale={[3, 1.5, 1.4]} />
        <mesh geometry={m.cyl} material={m.steel} position={[-18, 20.5, 0]} scale={[0.04, 11, 0.04]} />
        <mesh geometry={m.box} material={m.steel} position={[-18, 14.8, 0]} rotation={[0, 0.3 + 0.1 * Math.sin(s * 0.6), 0]} scale={[5, 0.35, 0.3]} castShadow />
      </group>

      {fig(B, bk, 0)}
      {fig(P, pk, 1.7)}
      {hammer}
      {roller}
      {paintBits}
      {drops.map((d, n) => <mesh key={'dr' + n} geometry={m.sph} material={m.paint} position={d} scale={0.022} />)}

      <mesh geometry={m.plane} material={m.gl.o} position={hb.c} scale={0.12 + 0.3 * Math.min(2, bB)} onUpdate={look} renderOrder={6} />
      {trails.map((tr, n) => <mesh key={'tr' + n} geometry={m.plane} material={m.trail[tr.col]} position={tr.p} scale={tr.s} onUpdate={look} renderOrder={6} />)}
      {rings.map((r, n) => r.flat ? <mesh key={'ri' + n} geometry={m.ringGeo} material={m.ring} position={r.p} rotation={[-Math.PI / 2, 0, 0]} scale={r.r} /> : <mesh key={'ri' + n} geometry={m.ringGeo} material={m.ring} position={r.p} scale={r.r} onUpdate={look} renderOrder={7} />)}
      {sparks.map((sp, n) => sp.col === 'g'
        ? <mesh key={'sp' + n} geometry={m.box} material={m.sp.g} position={sp.p} rotation={[n, n * 2, 0]} scale={0.05} />
        : <mesh key={'sp' + n} geometry={m.sparkGeo} material={m.sp[sp.col]} position={sp.p} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), sp.d.clone().normalize())} />)}
      {glows.map((g, n) => (g.s > 0.01 ? <mesh key={'g' + n} geometry={m.plane} material={m.gl[g.col]} position={g.p} scale={g.s} onUpdate={look} renderOrder={6} /> : null))}
      {puffs.slice(0, 170).map((pf, n) => { const mat = m.smoke[n]; mat.opacity = Math.min(1, pf.o); mat.color.set(pf.cem ? '#a3a7ad' : '#d2b48c'); return <mesh key={'pf' + n} geometry={m.plane} material={mat} position={pf.p} scale={pf.s} onUpdate={look} renderOrder={4} />; })}
      {motes.map((p, n) => <mesh key={'mo' + n} geometry={m.sph} material={m.mote} position={p} scale={0.012 + hash(n, 7) * 0.012} />)}
    </>
  );
};

// ───────────────────────── sound ─────────────────────────
const SFX: [string, number, number][] = (() => {
  const a: [string, number, number][] = [];
  for (let t = 0; t < JF4_TOTAL; t += 4) a.push(['wind', t, 0.18]);
  const swing = (t: number, v = 0.7) => a.push(['bt-swoosh', t, v]);
  for (const h of HITS) {
    if (h.ground) a.push(['bt-thud', h.t, Math.min(1, 0.5 + 0.3 * h.pw)], ['crack', h.t + 0.01, 0.6], ['bt-crumble', h.t + 0.05, 0.5]);
    else if (h.cols.includes('o')) a.push(['clank', h.t, 0.9], ['bt-clash', h.t, 0.7], ['bt-hit', h.t + 0.01, 0.6]);
    else a.push(['crime-splat', h.t, 0.8], ['pop', h.t, 0.4]);
    if (h.pw >= 1.4) a.push(['bt-boom', h.t + 0.02, 0.6]);
  }
  [3.75, 5.35, 7.25, 8.2, 11.1, 15.4, 19.75, 21.3, 22.3, 28.85, 29.15].forEach((t) => swing(t));
  a.push(['whoosh', 3.4, 0.7], ['whoosh', 8.15, 0.7], ['scratch', 8.2, 0.6], ['twang', 3.35, 0.5], ['twang', 25.3, 0.5], ['whoosh', 25.4, 0.7]);
  a.push(['bt-crumble', BRICK_T, 0.8], ['knock', BRICK_T + 0.3, 0.6], ['knock', BRICK_T + 0.45, 0.5], ['slam', COL_T, 0.8], ['bt-crumble', COL_T + 0.05, 0.8]);
  a.push(['creak', SCAF_T + 0.05, 0.8], ['clank', SCAF_T + 0.5, 0.7], ['slam', SCAF_T + 0.86, 0.9], ['bt-crumble', SCAF_T + 0.9, 0.8]);
  a.push(['bt-charge', 14.5, 0.6], ['bt-charge', 18.7, 0.6], ['crime-heart', 17.2, 0.7], ['crime-heart', 17.95, 0.8], ['crime-heart', 18.65, 0.9]);
  a.push(['splash', 25.95, 0.8], ['splash', 26.35, 0.6], ['crime-splat', 26.5, 0.5], ['whoosh', 29.35, 0.8], ['whoosh', 30.0, 0.5], ['slam', HAM_LAND, 0.8], ['splash', HAM_LAND + 0.02, 0.7]);
  for (const d of SMILE_DOTS) a.push(['crime-swish', d.t, 0.25]);
  a.push(['ding', 37.2, 0.35]);
  return a;
})();

export const JobFight4: React.FC<{sfxGain?: number}> = ({sfxGain = 1}) => {
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = shotAt(s), a = SHOTS[i].a, b = i + 1 < SHOTS.length ? SHOTS[i + 1].a : JF4_TOTAL;
  const c = SHOTS[i].cam(s, clamp01((s - a) / (b - a)));
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
        <Rig c={c} s={s} k={shakeAt(s)} />
        <Scene s={s} c={c} />
        <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: 1.15, sat: 1.12, tint: [1.06, 0.98, 0.9], vig: 0.42, bloom: 0.7, grain: 0.02, ao: 0.6}} />
      </ThreeCanvas>
      {SFX.map(([file, t, v], k) => <Sequence key={k} from={Math.max(0, Math.round(t * FPS))} durationInFrames={120}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v * sfxGain} /></Sequence>)}
    </AbsoluteFill>
  );
};
