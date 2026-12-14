import React from 'react';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Slam} from '../fight/Fight';
import {camAt, Shot} from '../fight/camera';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, at, buildPlan, lineAt} from '../story/timeline';
import {HAIRS, Look, PANTS, Person, Pose, SHIRTS, SKINS} from '../observe/art';
import {BeachBall, Palm, Umbrella} from './beach-art';
import {Sprinkler, Goose} from './party-art';
import {SleepDog, Tray} from './karma-art';
import {Dog} from './art';
import {Bush, DivingBoard, Flamingo, Lounger, SideTable} from './pool-art';

// CHAIN REACTION: the pool party. Hook: "in 15 s this guy ends up in the pool,
// find what starts the chain reaction". New mechanic vs the beach/party/karma
// episodes: TWO chains run at once. The loud one (cannonball -> flamingo float
// -> goose) is the decoy: it marches a honking goose right up to the victim and
// then stops one link short. The real chain is silent and starts at 0.3 s in
// the top-left corner: sprinkler -> sunbather -> beach ball -> dog -> waiter ->
// tray -> patio umbrella -> THIS GUY. Pure function of world clock w (w = 0 when
// the countdown starts; negative during the hook).
const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
const MONO = '"Courier New", Courier, monospace';

const W = 1080;
const H = 1920;
const FLOOR = 700;
const LAWN = 868;
const SEARCH = 15;
const N_EXTRAS = 30;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const outQ = (x: number) => 1 - (1 - x) * (1 - x);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const pick = <T,>(arr: T[], r: number) => arr[Math.floor(r * arr.length) % arr.length];
const pop = (s: number, t0: number, d = 0.35) => (s < t0 ? 0 : 1 + 0.25 * Math.sin(clamp01((s - t0) / d) * Math.PI) * (1 - clamp01((s - t0) / d)));
const kAt = (y: number) => 1.1 + 0.8 * ((y - FLOOR) / 1100);
const mod = (a: number, n: number) => ((a % n) + n) % n;
type P = [number, number];
const path = (keys: Array<[number, number, number]>, w: number, e: (x: number) => number = (x) => x): P => {
  if (w <= keys[0][0]) return [keys[0][1], keys[0][2]];
  for (let i = 1; i < keys.length; i++) {
    if (w < keys[i][0]) {
      const u = e((w - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
      return [lerp(keys[i - 1][1], keys[i][1], u), lerp(keys[i - 1][2], keys[i][2], u)];
    }
  }
  const l = keys[keys.length - 1];
  return [l[1], l[2]];
};

/* ───────────── the pool ───────────── */
const PX0 = 300;
const PX1 = 930;
const PY0 = 930;
const PY1 = 1180;
const WATER_TOP = '#2fa6e0';
const WATER_BOT = '#5fd0f0';

/* ───────────── the real chain (silent) ───────────── */
const SPR: P = [200, 812];
const LNG: P = [330, 846];
const BALL0: P = [420, 846];
const DOG0: P = [168, 1032];
const WAIT0: P = [205, 1214];
const WAIT1: P = [258, 1214];
const UB: P = [432, 1262];
const VIC: P = [612, 1226];
const T_SPRAY = 0.3;
const T_SOAK = 0.7;
const T_KICK = 1.25;
const T_BALLDOG = 2.9;
const T_DOGRUN = 3.5;
const T_TRIP = 5.4;
const T_TOSS = 5.55;
const T_UMBHIT = 7.3;
const T_TIP = 9.0;
const T_WHACK = 10.3;
const T_FALL = 11.4;
const T_SPLASH = 12.1;
const T_POPUP = 12.9;

const sprOn = (w: number) => clamp01((w - T_SPRAY) / 0.25) * (1 - clamp01((w - 6) / 0.5));

const sunAt = (w: number): {x: number; y: number; r: number; pose: Pose} => {
  const lie: P = [LNG[0] - 4, LNG[1] - 14];
  if (w < T_SOAK) return {x: lie[0], y: lie[1], r: 90, pose: {facing: 'front', bob: Math.sin(w * 1.3) * 0.3}};
  if (w < 1.0) {
    const u = (w - T_SOAK) / 0.3;
    return {x: lie[0] + 30 * u, y: lie[1] + 14 * u - Math.sin(u * Math.PI) * 40, r: 90 * (1 - outQ(u)), pose: {facing: 'side', flail: w * 22, mouthO: true}};
  }
  if (w < 1.6) {
    const u = (w - 1.0) / 0.6;
    return {x: lerp(lie[0] + 30, 380, u), y: LNG[1] - Math.abs(Math.sin(u * Math.PI * 2)) * 14, r: 0, pose: {facing: 'side', flail: w * 20, mouthO: true, reach: w > 1.15 && w < 1.45 ? 1 : 0}};
  }
  if (w < 3.4) {
    const u = (w - 1.6) / 1.8;
    return {x: lerp(380, 350, u), y: LNG[1] - Math.abs(Math.sin(u * Math.PI * 5)) * 10, r: 0, pose: {facing: 'side', flip: true, flail: w * 18, mouthO: true}};
  }
  return {x: 350, y: LNG[1], r: 0, pose: {facing: 'front', mouthO: true, bob: Math.sin(w * 3) * 0.6}};
};

const BALL_PATH: Array<[number, number, number]> = [[T_KICK, BALL0[0], BALL0[1]], [1.8, 330, 905], [2.35, 240, 968], [T_BALLDOG, DOG0[0] + 22, DOG0[1] - 4],
  [3.5, 168, 1080], [4.2, 214, 1140], [4.9, 300, 1236], [5.6, 360, 1300], [6.4, 392, 1318]];
const ballAt = (w: number): {x: number; y: number; spin: number; hop: number} => {
  if (w < T_KICK) return {x: BALL0[0], y: BALL0[1], spin: 0, hop: 0};
  const [x, y] = path(BALL_PATH, w);
  const moving = w < 6.4 ? 1 : 0;
  const hop = moving * Math.abs(Math.sin((w - T_KICK) * 4.2)) * (w < T_BALLDOG ? 46 : 26) * (1 - clamp01((w - 5.6) / 0.8));
  return {x, y, spin: -(w - T_KICK) * 7 * moving + (w >= 6.4 ? -(6.4 - T_KICK) * 7 : 0), hop};
};

const dogAt = (w: number): {x: number; y: number; mode: 'sleep' | 'up' | 'run' | 'sit'; flip: boolean} => {
  if (w < T_BALLDOG) return {x: DOG0[0], y: DOG0[1], mode: 'sleep', flip: false};
  if (w < T_DOGRUN) return {x: DOG0[0], y: DOG0[1] - Math.sin(clamp01((w - T_BALLDOG) / 0.3) * Math.PI) * 18, mode: 'up', flip: false};
  if (w < T_TRIP) {
    const u = (w - T_DOGRUN) / (T_TRIP - T_DOGRUN);
    const [x, y] = path([[0, DOG0[0], DOG0[1]], [0.45, 176, 1112], [1, WAIT1[0] - 6, WAIT1[1] + 6]], u);
    return {x, y, mode: 'run', flip: false};
  }
  if (w < 7.0) {
    const u = (w - T_TRIP) / 1.6;
    return {x: lerp(WAIT1[0] - 6, 360, u), y: lerp(WAIT1[1] + 6, 1300, u), mode: 'run', flip: false};
  }
  return {x: 372, y: 1312, mode: 'sit', flip: false};
};

const waiterAt = (w: number): {x: number; y: number; r: number; pose: Pose; tray: boolean} => {
  if (w < T_TRIP) {
    const u = clamp01((w + 1) / (T_TRIP + 1));
    return {x: lerp(WAIT0[0], WAIT1[0], u), y: WAIT0[1], r: 0, pose: {facing: 'side', walk: w * 5, reach: 1}, tray: true};
  }
  const u = clamp01((w - T_TRIP) / 0.6);
  return {x: WAIT1[0] + 26 * outQ(u), y: WAIT1[1], r: 78 * outQ(u), pose: {facing: 'side', flail: w < T_TRIP + 1.4 ? w * 18 : undefined, mouthO: true, alert: pop(w, T_TRIP)}, tray: false};
};
const kW = kAt(WAIT1[1]);
const HAND = (x: number): P => [x + 24 * kW, WAIT1[1] - 44 * kW];
const kUB = kAt(UB[1]);
const umbTilt = (w: number) => {
  if (w < T_UMBHIT) return 0;
  if (w < T_TIP) return Math.sin((w - T_UMBHIT) * 10) * 9 * (1 - 0.4 * clamp01((w - T_UMBHIT) / 1.7)) + 6 * clamp01((w - T_UMBHIT) / 1.7);
  const r0 = Math.sin((T_TIP - T_UMBHIT) * 10) * 9 * 0.6 + 6;
  if (w < T_WHACK) return lerp(r0, 56, Math.pow((w - T_TIP) / (T_WHACK - T_TIP), 2.0));
  if (w < T_FALL + 0.4) return 56 + 6 * clamp01((w - T_WHACK) / (T_FALL + 0.4 - T_WHACK));
  const t = w - T_FALL - 0.4;
  return Math.min(88, 62 + 26 * outQ(clamp01(t / 0.45))) - (t > 0.45 ? 4 * Math.sin((t - 0.45) * 14) * Math.exp(-(t - 0.45) * 7) : 0);
};
const umbPt = (local: P, w: number): P => {
  const a = (umbTilt(w) * Math.PI) / 180;
  const x = local[0] * kUB;
  const y = local[1] * kUB;
  return [UB[0] + x * Math.cos(a) - y * Math.sin(a), UB[1] + x * Math.sin(a) + y * Math.cos(a)];
};
const CANOPY: P = [0, -84];
const trayAt = (w: number): {x: number; y: number; r: number; glasses: boolean} => {
  const hand0 = HAND(WAIT1[0]);
  if (w < T_TOSS) return {x: hand0[0], y: hand0[1], r: 0, glasses: true};
  const hit = umbPt(CANOPY, T_UMBHIT);
  if (w < T_UMBHIT) {
    const u = (w - T_TOSS) / (T_UMBHIT - T_TOSS);
    return {x: lerp(hand0[0], hit[0] - 8, u), y: lerp(hand0[1], hit[1] - 18, u) - Math.sin(u * Math.PI) * 230, r: -560 * u, glasses: u < 0.15};
  }
  const u = clamp01((w - T_UMBHIT) / 0.7);
  return {x: lerp(hit[0] - 8, 360, outQ(u)), y: lerp(hit[1] - 18, 1290, u) - Math.sin(u * Math.PI) * 40, r: lerp(-560, -900, outQ(u)), glasses: false};
};
const GLASS_FLY = (w: number, j: number): P | null => {
  if (w < T_TOSS + 0.08 || w > T_TOSS + 1.3) return null;
  const u = (w - T_TOSS - 0.08) / 1.2;
  const h = HAND(WAIT1[0]);
  return [h[0] + (j ? 60 : 20) * u, h[1] - Math.sin(u * Math.PI) * (j ? 140 : 100) + u * 80];
};

const victimAt = (w: number): {x: number; y: number; r: number; sy: number; pose: Pose; inPool: boolean} => {
  if (w < T_WHACK) return {x: VIC[0], y: VIC[1], r: 0, sy: 1, pose: {facing: 'front', phone: 1, bob: Math.sin(w * 1.4) * 0.5}, inPool: false};
  if (w < T_FALL) {
    const u = (w - T_WHACK) / (T_FALL - T_WHACK);
    return {x: VIC[0] + 14 * Math.sin(u * Math.PI * 3), y: VIC[1], r: 10 * Math.sin(u * Math.PI * 4), sy: 1, pose: {facing: 'front', flail: w * 20, mouthO: true, alert: pop(w, T_WHACK)}, inPool: false};
  }
  if (w < T_SPLASH) {
    const u = (w - T_FALL) / (T_SPLASH - T_FALL);
    return {x: VIC[0] + 10 * u, y: lerp(VIC[1], PY1 - 40, outQ(u)) - Math.sin(u * Math.PI) * 50, r: -30 * u, sy: 1 - 0.3 * u, pose: {facing: 'front', flail: w * 20, mouthO: true}, inPool: false};
  }
  const bob = w > T_POPUP ? Math.sin((w - T_POPUP) * 3) * 4 : 0;
  const up = clamp01((w - T_POPUP) / 0.35);
  return {x: VIC[0] + 14, y: PY1 - 52 + (1 - up) * 50 + bob, r: 0, sy: 1, pose: {facing: 'front', mouthO: true}, inPool: true};
};

/* ───────────── the decoy chain (loud) ───────────── */
const DBASE: P = [1002, 1030];
const kDB = kAt(DBASE[1]);
const KID_STAND: P = [DBASE[0] - 92 * kDB, DBASE[1] - 26 * kDB];
const CANNON: P = [770, 1060];
const T_JUMP = 2.0;
const T_CANNON = 2.6;
const FL0: P = [654, 1020];
const T_FLY = 2.9;
const T_FLAND = 4.0;
const GOOSE0: P = [846, 1312];
const GOOSE1: P = [706, 1250];
const T_HONK = 4.1;
const T_MARCH = 5.0;
const T_ARRIVE = 9.9;
const HONKS = [4.1, 5.2, 6.4, 7.6, 8.8, 10.0, 11.0, 12.3, 13.6];
const BOUNCES = [-1.4, -0.7, 0.0, 0.7, 1.4];
const boardFlex = (w: number) => {
  if (w > T_JUMP + 0.6) return 0;
  const b = BOUNCES.filter((t) => w >= t).pop();
  if (b === undefined) return 0;
  return 10 * Math.sin(clamp01((w - b) / 0.35) * Math.PI) * (w < T_JUMP ? 1 : 1 - clamp01((w - T_JUMP) / 0.6));
};
const kidAt = (w: number): {x: number; y: number; r: number; pose: Pose; hide: boolean; head: boolean} => {
  if (w < T_JUMP) {
    const b = BOUNCES.filter((t) => w >= t).pop() ?? -9;
    const hop = Math.sin(clamp01((w - b) / 0.7) * Math.PI) * 44;
    return {x: KID_STAND[0], y: KID_STAND[1] + boardFlex(w) * kDB - hop, r: 0, pose: {facing: 'side', flip: true, flail: w * 6}, hide: false, head: false};
  }
  if (w < T_CANNON) {
    const u = (w - T_JUMP) / (T_CANNON - T_JUMP);
    return {x: lerp(KID_STAND[0], CANNON[0], u), y: lerp(KID_STAND[1], CANNON[1], u) - Math.sin(u * Math.PI) * 170, r: -300 * u, pose: {facing: 'side', flip: true, mouthO: true}, hide: false, head: false};
  }
  if (w < 3.6) return {x: CANNON[0], y: CANNON[1], r: 0, pose: {facing: 'front'}, hide: true, head: false};
  return {x: CANNON[0] + 20, y: CANNON[1] + Math.sin(w * 3) * 3, r: 0, pose: {facing: 'front', mouthO: w < 5}, hide: false, head: true};
};
const flamAt = (w: number): {x: number; y: number; r: number} => {
  if (w < T_FLY) return {x: FL0[0] + Math.sin(w * 0.9) * 6, y: FL0[1] + Math.sin(w * 2) * 3, r: Math.sin(w * 1.5) * 3};
  if (w < T_FLAND) {
    const u = (w - T_FLY) / (T_FLAND - T_FLY);
    return {x: lerp(FL0[0], GOOSE0[0] - 6, u), y: lerp(FL0[1], GOOSE0[1] - 14, u) - Math.sin(u * Math.PI) * 260, r: 520 * u};
  }
  const u = clamp01((w - T_FLAND) / 0.6);
  return {x: GOOSE0[0] - 6 - 40 * outQ(u), y: GOOSE0[1] + 6 * u, r: 520 + 20 * outQ(u)};
};
const gooseAt = (w: number): {x: number; y: number; mode: 'sleep' | 'honk' | 'run'; flip: boolean} => {
  const honking = HONKS.some((t) => w >= t && w < t + 0.45);
  if (w < T_FLAND) return {x: GOOSE0[0], y: GOOSE0[1], mode: 'sleep', flip: true};
  if (w < T_MARCH) return {x: GOOSE0[0], y: GOOSE0[1] - Math.sin(clamp01((w - T_FLAND) / 0.3) * Math.PI) * 16, mode: 'honk', flip: true};
  if (w < T_ARRIVE) {
    const u = (w - T_MARCH) / (T_ARRIVE - T_MARCH);
    return {x: lerp(GOOSE0[0], GOOSE1[0], u), y: lerp(GOOSE0[1], GOOSE1[1], u), mode: honking ? 'honk' : 'run', flip: true};
  }
  return {x: GOOSE1[0], y: GOOSE1[1], mode: honking || w < T_SPLASH ? 'honk' : 'run', flip: true};
};

/* ───────────── looks ───────────── */
const LOOK_SUN: Look = {shirt: '#ff9a1f', pants: '#ff9a1f', skin: '#e2b48c', hair: '#2a1d16', hairStyle: 1, shades: true};
const LOOK_WAIT: Look = {shirt: '#f4f1ea', pants: '#1b1b22', skin: '#a86e45', hair: '#1b1b22', hairStyle: 0};
const LOOK_VIC: Look = {shirt: '#2a3448', pants: '#2a3448', skin: '#f1c9a5', hair: '#5a3a24', hairStyle: 0, bag: null};
const LOOK_KID: Look = {shirt: '#e2b48c', pants: '#ff4f5e', skin: '#e2b48c', hair: '#c98f3a', hairStyle: 0};

type Ent = {x: number; y: number; key: string; el: React.ReactNode; sc?: number};

/* ───────────── guests + props ───────────── */
const PROPS = [
  {x: 50, y: 1560, r: 40, el: <Palm s={1.15} />, key: 'palm1'},
  {x: 1040, y: 860, r: 40, el: <Palm s={1.0} lean={-1} />, key: 'palm2'},
  {x: 1030, y: 1860, r: 50, el: <Palm s={1.2} lean={-1} />, key: 'palm3'},
  {x: LNG[0], y: LNG[1], r: 0, el: <g transform="scale(1.45)"><Lounger col="#ff9a1f" /></g>, key: 'lng'},
  {x: 470, y: 836, r: 20, el: <SideTable />, key: 'stab'},
  {x: DBASE[0], y: DBASE[1], r: 40, el: null, key: 'board'},
];
const POOL_KEEP = (x: number, y: number) => x > PX0 - 30 && x < PX1 + 30 && y > PY0 - 20 && y < PY1 + 40;
const KEEP_OUT: [number, number, number][] = (() => {
  const k: [number, number, number][] = [
    [SPR[0], SPR[1], 50], [LNG[0], LNG[1], 70], [DOG0[0], DOG0[1], 60], [WAIT1[0], WAIT1[1], 70], [UB[0], UB[1], 90], [VIC[0], VIC[1], 80],
    [GOOSE0[0], GOOSE0[1], 70], [GOOSE1[0], GOOSE1[1], 70], [DBASE[0], DBASE[1], 60], [372, 1312, 60],
    ...PROPS.map((p) => [p.x, p.y, p.r] as [number, number, number]),
  ];
  for (let u = 0; u <= 1; u += 0.1) k.push([lerp(GOOSE0[0], GOOSE1[0], u), lerp(GOOSE0[1], GOOSE1[1], u), 50]);
  for (let u = 0; u <= 1; u += 0.1) k.push([lerp(DOG0[0], WAIT1[0], u), lerp(DOG0[1], WAIT1[1], u), 50]);
  for (let u = 0; u <= 1; u += 0.1) k.push([lerp(WAIT1[0], 392, u), lerp(WAIT1[1], 1318, u), 50]);
  return k;
})();
type Extra = {look: Look; x: number; y: number; v: number; facing: 'front' | 'back' | 'side'; flip: boolean; phone: boolean; walk: boolean; lie: boolean; cup: boolean};
const EXTRAS: Extra[] = (() => {
  const out: Extra[] = [];
  for (let c = 0; c < 6000 && out.length < N_EXTRAS; c++) {
    const x = 60 + rnd(c * 7.13 + 900) * 960;
    const y = 1330 + rnd(c * 3.71 + 900.5) * 520;
    const i = out.length;
    const r = (j: number) => rnd(i * 19.3 + j * 3.7 + 700);
    const lie = r(20) < 0.3;
    const k = kAt(y);
    if (KEEP_OUT.some(([px, py, rr]) => Math.hypot(px - x, (py - y) * 1.3) < rr + (lie ? 40 : 10) * k)) continue;
    if (out.some((o) => Math.hypot(o.x - x, (o.y - y) * 1.6) < (o.lie || lie ? 100 : 62) * k)) continue;
    const walk = !lie && y > 1650 && r(12) < 0.5;
    const shirtless = r(9) < 0.35;
    const skin = pick(SKINS, r(3));
    const look: Look = {
      shirt: shirtless ? skin : pick(SHIRTS, r(1)), pants: shirtless ? pick(['#ff4f5e', '#3fa7ff', '#ffd23f', '#2fb5a4', '#b45cff'], r(2)) : pick(PANTS, r(2)), skin, hair: pick(HAIRS, r(4)),
      hairStyle: (Math.floor(r(5) * 4) % 4) as 0 | 1 | 2 | 3, hat: r(6) < 0.2 ? 'cap' : null, hatCol: pick(['#f4f1ea', '#ff4f5e', '#2f4a6a', '#ffd23f'], r(7)), shades: r(10) < 0.4,
    };
    const fr = r(14);
    out.push({look, x, y, v: (24 + r(15) * 26) * (r(16) < 0.5 ? -1 : 1), facing: fr < 0.6 ? 'front' : fr < 0.8 ? 'back' : 'side', flip: r(17) < 0.5, phone: r(18) < 0.3, walk, lie, cup: r(19) < 0.3});
  }
  return out;
})();
const SWIM: P[] = [[400, 1010], [520, 1110], [880, 1130], [470, 960]];
const extrasAt = (w: number, splashT: number): Ent[] => [
  ...EXTRAS.flatMap((e, i): Ent[] => {
    const shocked = w >= splashT + 0.15 + (i % 5) * 0.06 && w < splashT + 6;
    if (e.walk) {
      const x = mod(e.x + e.v * w, W + 200) - 100;
      return [{x, y: e.y, key: `e${i}`, el: <Person L={e.look} p={{facing: 'side', flip: e.v < 0, walk: w * (6 + Math.abs(e.v) / 9) + i, mouthO: shocked}} />}];
    }
    if (e.lie) {
      return [{x: e.x, y: e.y, key: `e${i}`, el: (
        <g>
          <Lounger col={pick(['#3fa7ff', '#ffd23f', '#7be07b', '#ff9fc8', '#2fb5a4'], rnd(i + 40))} />
          <g transform="translate(-4 -14) rotate(90)"><Person L={e.look} p={{facing: 'front', mouthO: shocked}} /></g>
        </g>
      )}];
    }
    const p: Pose = shocked
      ? {facing: 'front', mouthO: true, bob: 0}
      : {facing: e.facing, flip: e.flip, phone: e.phone && e.facing !== 'back' ? 1 : 0, cup: e.cup && !e.phone ? 1 : 0, bob: Math.sin(w * 1.6 + i) * 0.5};
    return [{x: e.x, y: e.y, key: `e${i}`, el: <Person L={e.look} p={p} />}];
  }),
];

/* ───────────── the set ───────────── */
const Set: React.FC<{w: number}> = ({w}) => (
  <>
    <defs>
      <linearGradient id="pool-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#6ec6ff" />
        <stop offset="1" stopColor="#d4f0ff" />
      </linearGradient>
      <linearGradient id="pool-water" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={WATER_TOP} />
        <stop offset="1" stopColor={WATER_BOT} />
      </linearGradient>
    </defs>
    <rect x={-420} y={0} width={W + 840} height={FLOOR} fill="url(#pool-sky)" />
    <circle cx={900} cy={560} r={70} fill="#fff6c2" opacity={0.5} />
    <circle cx={900} cy={560} r={44} fill="#ffe680" />
    {[[260, 520, 1.0], [620, 600, 0.8]].map(([x, y, s], k) => (
      <g key={k} transform={`translate(${x + Math.sin(w * 0.05 + k) * 6} ${y}) scale(${s})`} opacity={0.92}>
        <ellipse cx={0} cy={0} rx={60} ry={20} fill="#fff" /><ellipse cx={-26} cy={-12} rx={30} ry={18} fill="#fff" /><ellipse cx={22} cy={-14} rx={34} ry={22} fill="#fff" />
      </g>
    ))}
    {/* villa wall + hedge */}
    <rect x={-420} y={FLOOR - 60} width={W + 840} height={60} fill="#f2e6cf" />
    <rect x={-420} y={FLOOR - 64} width={W + 840} height={8} fill="#d8c8a8" />
    {[160, 420, 680, 940].map((x) => <rect key={x} x={x - 40} y={FLOOR - 50} width={80} height={36} rx={4} fill="#8fd0ff" stroke="#d8c8a8" strokeWidth={4} />)}
    {/* lawn */}
    <rect x={-420} y={FLOOR} width={W + 840} height={LAWN - FLOOR} fill="#7cc66a" />
    {Array.from({length: 40}).map((_, k) => (
      <path key={k} d={`M ${rnd(k * 3.3) * W} ${FLOOR + 10 + rnd(k * 1.7 + 3) * (LAWN - FLOOR - 20)} l 3 -7 l 3 7`} fill="none" stroke="#5fae5a" strokeWidth={2} />
    ))}
    {[[40, FLOOR + 6, 1.1], [560, FLOOR + 4, 0.9], [760, FLOOR + 6, 1.0]].map(([x, y, s], k) => <g key={k} transform={`translate(${x} ${y})`}><Bush s={s} /></g>)}
    {/* deck */}
    <rect x={-420} y={LAWN} width={W + 840} height={H - LAWN} fill="#ece4d2" />
    {Array.from({length: 22}).map((_, k) => <rect key={k} x={-420} y={LAWN + 18 + k * 48} width={W + 840} height={2} fill="#d9cfb8" />)}
    {/* pool: coping, water, ripples, lane rope */}
    <rect x={PX0 - 18} y={PY0 - 16} width={PX1 - PX0 + 36} height={PY1 - PY0 + 34} rx={10} fill="#f8f6f0" stroke="#cfc6b2" strokeWidth={3} />
    <rect x={PX0} y={PY0} width={PX1 - PX0} height={PY1 - PY0} rx={4} fill="url(#pool-water)" />
    <rect x={PX0} y={PY0} width={PX1 - PX0} height={14} fill="#1f86c0" opacity={0.6} />
    {Array.from({length: 9}).map((_, k) => {
      const y = PY0 + 26 + k * 26;
      const off = mod(w * (18 + k * 3) + k * 61, 160);
      return Array.from({length: 6}).map((__, j) => {
        const x = PX0 + j * 160 + off - 120;
        return x > PX0 && x + 50 < PX1 ? <path key={`${k}-${j}`} d={`M ${x} ${y} q 12 -5 25 0 t 25 0`} fill="none" stroke="#ffffff" strokeWidth={2.6} opacity={0.45} /> : null;
      });
    })}
    {/* pool ladder */}
    <g transform={`translate(${PX1 - 60} ${PY1 + 2})`}>
      {[-12, 12].map((x) => <path key={x} d={`M ${x} 0 L ${x} -36 Q ${x} -48 ${x + 8} -48`} fill="none" stroke="#c0c8d0" strokeWidth={4} />)}
    </g>
  </>
);

/* ───────────── composition ───────────── */
export const ChainPool: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const plan = buildPlan(ep, timing);
  const T = (k: string) => at(plan, k);
  const LS = plan.lineStarts;
  const li = lineAt(plan, s);

  // ── s -> world clock. Lines 3..8 each replay one stretch of the world clock;
  // a 0.35 s rewind blends each line into the next.
  const tGo = plan.lineEnds[0] + 0.05;
  const tLate = T('late');
  const tRw = T('rewind');
  const AFTER = 15.6;
  const tGoose = T('dgoose');
  const segs: Record<number, (t: number) => number> = {
    3: (t) => Math.min(12.6, 9.6 + (t - LS[3]) * 0.95),
    4: (t) => Math.min(8.2, 5.1 + (t - LS[4]) * 0.9),
    5: (t) => Math.min(5.6, 2.6 + (t - LS[5]) * 1.0),
    6: (t) => Math.min(1.9, 0.4 + (t - LS[6]) * 0.6),
    7: (t) => (t < tGoose ? Math.min(4.6, 1.7 + (t - LS[7]) * 1.0) : 9.6 + (t - tGoose) * 0.7),
    8: (t) => Math.min(1.0, -0.4 + (t - LS[8]) * 0.55),
  };
  const BLEND = 0.35;
  const wAt = (t: number): number => {
    if (t < tRw) return Math.min(SEARCH, t - tGo);
    if (t < LS[3]) return lerp(SEARCH, segs[3](LS[3]), ease(clamp01((t - tRw) / (LS[3] - tRw))));
    if (li >= 3 && li <= 8) {
      if (li >= 4 && t < LS[li] + BLEND) return lerp(segs[li - 1](LS[li]), segs[li](LS[li] + BLEND), ease((t - LS[li]) / BLEND));
      return segs[li](t);
    }
    if (li === 9) return AFTER;
    return AFTER + (t - LS[10]) * 0.5;
  };
  const w = wAt(s);
  const searching = s >= tGo && s < tGo + SEARCH;
  const frozen = (s >= tGo + SEARCH && s < tRw) || li === 9;
  const rewinding = (s >= tRw && s < LS[3]) || (li >= 4 && li <= 8 && s < LS[li] + BLEND);

  // ── director (the search is ONE static wide shot)
  const shots: Shot[] = [];
  const shot = (t: number, blend: number, c: Partial<Shot>) => shots.push({t, blend, x: 540, y: 960, z: 1, r: 0, ...c});
  shot(0, 0.01, {x: 600, y: 1080, z: 1.12});
  shot(tGo - 0.3, 0.6, {x: 540, y: 1010, z: 1.0});
  shot(tGo + T_SPLASH - 0.05, 0.12, {x: 600, y: 1160, z: 1.4});
  shot(tLate, 0.5, {x: 540, y: 1010, z: 1.0});
  const foc = (t: number, blend: number, x: number, y: number, z: number) => shot(t, blend, {x, y: y - 120 / z, z});
  foc(LS[3], 0.6, 520, 1180, 1.6);
  foc(LS[4] - 0.1, 0.6, 360, 1150, 1.5);
  foc(LS[5] - 0.1, 0.6, 210, 1090, 1.6);
  foc(LS[6] - 0.1, 0.6, 320, 870, 2.0);
  foc(LS[7] - 0.1, 0.6, 790, 1130, 1.3);
  foc(tGoose - 0.2, 0.5, 660, 1230, 1.6);
  foc(LS[8] - 0.1, 0.5, 240, 840, 2.4);
  foc(LS[9] - 0.1, 0.8, 540, 1060, 1.0);
  foc(LS[10] - 0.05, 0.6, 640, 1200, 1.7);
  shots.sort((a, b) => a.t - b.t);
  const cam = camAt(shots, s);
  const kick = (t0: number, amp: number, decay: number) => (s >= t0 ? amp * Math.exp(-(s - t0) * decay) : 0);
  const shake = kick(tGo + T_SPLASH, 16, 6) + kick(T('first'), 6, 7) + kick(T('ten'), 6, 8) + kick(T('nope'), 5, 9);
  const shx = Math.sin(frame * 2.3) * shake;
  const shy = Math.cos(frame * 2.9) * shake;
  // gentle always-on breathing outside the search (rig-style), calm inside it
  const breathe = searching ? 0 : 1;
  const bz = 1 + 0.012 * breathe * Math.sin(s * 0.9);
  const camStyle: React.CSSProperties = {position: 'absolute', inset: 0, transformOrigin: `${cam.x}px ${cam.y}px`,
    transform: `translate(${540 - cam.x + shx}px, ${960 - cam.y + shy}px) scale(${cam.z * bz})`};
  const toScreen = (x: number, y: number): P => [540 + (x - cam.x) * cam.z * bz + shx, 960 + (y - cam.y) * cam.z * bz + shy];

  // ── the chain actors
  const on = sprOn(w);
  const sprinkler: Ent = {x: SPR[0], y: SPR[1], key: 'spr', sc: 2.2, el: <Sprinkler on={on} t={w} reach={52} />};
  const sb = sunAt(w);
  const sunbather: Ent = {x: sb.x, y: sb.y, key: 'sun', sc: 1.45, el: (
    <g>
      <g transform={`rotate(${sb.r})`}><Person L={LOOK_SUN} p={sb.pose} /></g>
      {w > T_SOAK && w < 4 ? [-8, 2, 12].map((x, k) => <ellipse key={x} cx={x} cy={-60 + mod(w * 60 + k * 17, 50)} rx={2} ry={3} fill="#5fc4e8" />) : null}
    </g>
  )};
  const bl = ballAt(w);
  const dg = dogAt(w);
  const dog: Ent = {x: dg.x, y: dg.y, key: 'dog', el: dg.mode === 'sleep'
    ? <SleepDog fur="#c98f3a" dark="#9a6a2a" breath={w * 2.4} />
    : <g transform={dg.flip ? 'scale(-1 1)' : undefined}><Dog run={dg.mode === 'run' ? w * 22 : undefined} wag={w * 14} /></g>};
  const wt = waiterAt(w);
  const waiter: Ent = {x: wt.x, y: wt.y, key: 'wait', el: (
    <g transform={`rotate(${wt.r})`}>
      <Person L={LOOK_WAIT} p={wt.pose} />
      {wt.tray ? <g transform="translate(26 -46)"><Tray glasses /></g> : null}
    </g>
  )};
  const tilt = umbTilt(w);
  const umb: Ent = {x: UB[0], y: UB[1], key: 'umb', el: <g transform={`rotate(${tilt})`}><Umbrella col="#2fb5a4" col2="#f4f1ea" /></g>};
  const vc = victimAt(w);
  const victim: Ent | null = vc.inPool ? null : {x: vc.x, y: vc.y, key: 'vic', el: (
    <g transform={`rotate(${vc.r}) scale(1 ${vc.sy})`}><Person L={LOOK_VIC} p={vc.pose} />
      <path d="M -2 -42 L 2 -42 L 3 -30 L 0 -27 L -3 -30 Z" fill="#e8312e" />
    </g>
  )};
  const kd = kidAt(w);
  const kid: Ent | null = kd.hide || kd.head ? null : {x: kd.x, y: kd.y, key: 'kid', sc: 0.8, el: <g transform={`rotate(${kd.r} 0 -30)`}><Person L={LOOK_KID} p={kd.pose} /></g>};
  const fl = flamAt(w);
  const flamingoOnDeck = w >= T_FLAND;
  const gs = gooseAt(w);
  const goose: Ent = {x: gs.x, y: gs.y, key: 'goose', el: <g transform={gs.flip ? 'scale(-1 1)' : undefined}><Goose mode={gs.mode} t={w} /></g>};
  const board: Ent = {x: DBASE[0], y: DBASE[1], key: 'board', el: <DivingBoard flex={boardFlex(w)} />};

  const hw = 540 / cam.z + 200;
  const hh = 960 / cam.z + 200;
  const ents: Ent[] = [...extrasAt(w, T_SPLASH), sprinkler, sunbather, dog, waiter, umb, ...(victim ? [victim] : []), ...(kid ? [kid] : []), goose, board,
    ...(flamingoOnDeck ? [{x: fl.x, y: fl.y, key: 'flam', el: <g transform={`rotate(${fl.r - 520})`}><Flamingo t={w} /></g>} as Ent] : []),
    ...PROPS.filter((p) => p.el).map((p) => ({x: p.x, y: p.y, key: p.key, el: p.el}))]
    .filter((e) => Math.abs(e.x - cam.x) < hw && e.y > cam.y - hh && e.y - 400 < cam.y + hh)
    .sort((a, b) => (a.key === 'lng' ? -1 : b.key === 'lng' ? 1 : 0) || a.y - b.y);

  // in-pool things (drawn over the water, under the deck people)
  const kP = kAt(PY1 - 40);
  const inPool = (
    <g>
      {SWIM.map(([x, y], k) => (
        <g key={k} transform={`translate(${x + Math.sin(w * 0.7 + k) * 14} ${y + Math.sin(w * 1.8 + k) * 3}) scale(${kAt(y) * 0.9})`}>
          <ellipse cx={0} cy={0} rx={16} ry={5} fill="#ffffff" opacity={0.5} />
          <circle cx={0} cy={-8} r={9} fill={pick(SKINS, rnd(k + 5))} />
          <path d="M -9 -10 Q 0 -22 9 -10 Z" fill={pick(HAIRS, rnd(k + 9))} />
        </g>
      ))}
      {!flamingoOnDeck ? <g transform={`translate(${fl.x} ${fl.y}) scale(${kAt(fl.y) * 1.25}) rotate(${fl.r})`}><Flamingo t={w} /></g> : null}
      {kd.head ? (
        <g transform={`translate(${kd.x} ${kd.y}) scale(${kAt(kd.y) * 0.8})`}>
          <ellipse cx={0} cy={0} rx={18} ry={5} fill="#ffffff" opacity={0.6} />
          <circle cx={0} cy={-9} r={10} fill={LOOK_KID.skin} /><path d="M -10 -12 Q 0 -24 10 -12 Z" fill={LOOK_KID.hair} />
          <circle cx={-3} cy={-10} r={1.4} fill="#1b1b22" /><circle cx={3} cy={-10} r={1.4} fill="#1b1b22" /><path d="M -3 -5 Q 0 -2 3 -5" fill="none" stroke="#1b1b22" strokeWidth={1.2} />
        </g>
      ) : null}
      {vc.inPool ? (
        <g transform={`translate(${vc.x} ${vc.y}) scale(${kP})`}>
          <clipPath id="vic-water"><rect x={-60} y={-120} width={120} height={92} /></clipPath>
          <g clipPath="url(#vic-water)"><Person L={LOOK_VIC} p={{facing: 'front', mouthO: true, flail: w < T_POPUP + 1 ? w * 14 : undefined}} /></g>
          <ellipse cx={0} cy={-28} rx={26} ry={6} fill="#ffffff" opacity={0.6} />
        </g>
      ) : null}
    </g>
  );

  // splashes
  const splash = (t0: number, x: number, y: number, size: number, key: string) => {
    const d = (w - t0) / 0.9;
    if (d < 0 || d > 1) return null;
    return (
      <g key={key}>
        <ellipse cx={x} cy={y} rx={size * (0.4 + d)} ry={size * 0.25 * (0.4 + d)} fill="none" stroke="#fff" strokeWidth={6 * (1 - d)} opacity={1 - d} />
        {Array.from({length: 18}).map((_, k) => {
          const a = -Math.PI * (0.08 + 0.84 * (k / 17));
          const v = 0.6 + rnd(k * 3.3 + size) * 0.7;
          return <ellipse key={k} cx={x + Math.cos(a) * d * size * 1.3 * v} cy={y + Math.sin(a) * d * size * 2.2 * v + d * d * size * 2.6}
            rx={7 * (1 - d * 0.5)} ry={9 * (1 - d * 0.5)} fill={k % 3 ? '#e8f8ff' : '#8fd6ff'} stroke="#2fa6e0" strokeWidth={1} />;
        })}
      </g>
    );
  };

  // flying overlays
  const tr = trayAt(w);
  const trayFly = w >= T_TOSS ? <g transform={`translate(${tr.x} ${tr.y}) scale(${kAt(tr.y) * 1.1}) rotate(${tr.r})`}><Tray glasses={tr.glasses} /></g> : null;
  const glasses = [0, 1].map((j) => {
    const g = GLASS_FLY(w, j);
    return g ? <g key={j} transform={`translate(${g[0]} ${g[1]}) scale(${kW}) rotate(${w * 400 * (j ? 1 : -1)})`}><rect x={-3} y={-6} width={6} height={12} rx={1} fill="rgba(220,240,255,.9)" stroke="#9ab" /><rect x={-2.4} y={-1} width={4.8} height={6} fill={j ? '#e8505b' : '#ffb03a'} /></g> : null;
  });
  const ballEl = <g transform={`translate(${bl.x} ${bl.y - bl.hop - 13 * kAt(bl.y)}) scale(${kAt(bl.y)})`}><ellipse cx={0} cy={13 + bl.hop / kAt(bl.y)} rx={10} ry={3} fill="rgba(0,0,0,.15)" /><BeachBall spin={bl.spin} r={13} /></g>;

  // ── labelled boxes (world rect -> screen)
  const box = (r: [number, number, number, number], label: string, col: string, t0: number, t1: number, key: string, x?: boolean) => {
    if (s < t0 || s >= t1) return null;
    const [sx0, sy0] = toScreen(r[0], r[1]);
    const [sx1, sy1] = toScreen(r[2], r[3]);
    const fs = Math.max(28, Math.min(44, 16 * cam.z));
    return (
      <div key={key} style={{position: 'absolute', left: sx0, top: sy0, width: sx1 - sx0, height: sy1 - sy0, border: `${Math.max(5, cam.z * 2.4)}px solid ${col}`,
        borderRadius: 10, transform: `scale(${pop(s, t0, 0.3)})`, boxShadow: '0 0 0 3px rgba(0,0,0,.35)'}}>
        <div style={{position: 'absolute', left: '50%', bottom: '100%', transform: 'translate(-50%, -6px)', background: col, color: '#111', fontFamily: heavy, fontWeight: 900,
          fontSize: fs, padding: '2px 12px', borderRadius: 6, whiteSpace: 'nowrap', textDecoration: x ? 'line-through' : undefined}}>{label}</div>
        {x ? <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          <path d="M 8 8 L 92 92 M 92 8 L 8 92" stroke="#ff2a3a" strokeWidth={14} strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{strokeWidth: 14}} />
        </svg> : null}
      </div>
    );
  };
  const LINKS: Array<[string, string, string]> = [
    ['SPRINKLER', 'l1', '#8fd6ff'], ['SUNBATHER', 'l2', '#ff9a1f'], ['BEACH BALL', 'l3', '#ffd23f'], ['DOG', 'l4', '#e0a860'],
    ['WAITER', 'l5', '#f4f1ea'], ['TRAY', 'l6', '#c9ced6'], ['UMBRELLA', 'l7', '#2fd5b4'], ['THIS GUY', 'l8', '#7be07b'],
  ];
  const N = LINKS.length;
  const tNope = T('nope');
  const ends: Record<string, number> = {l8: LS[4], l7: LS[4], l6: LS[5], l5: LS[5], l4: LS[6], l3: LS[6], l2: LS[7], l1: LS[9]};
  const kV = kAt(vc.y);
  const kSb = kAt(sb.y) * 1.45;
  const kD = kAt(dg.y);
  const kWt = kAt(wt.y);
  const kTr = kAt(tr.y);
  const kBl = kAt(bl.y);
  const cnp = umbPt([0, -72], w);
  const rects: Record<string, [number, number, number, number]> = {
    l8: vc.inPool ? [vc.x - 40 * kP, vc.y - 80 * kP, vc.x + 40 * kP, vc.y] : [vc.x - 30 * kV, vc.y - 80 * kV, vc.x + 30 * kV, vc.y + 8],
    l7: [cnp[0] - 60 * kUB, cnp[1] - 45 * kUB, cnp[0] + 60 * kUB, cnp[1] + 45 * kUB],
    l6: [tr.x - 22 * kTr, tr.y - 22 * kTr, tr.x + 22 * kTr, tr.y + 14 * kTr],
    l5: wt.r > 40 ? [wt.x - 10 * kWt, wt.y - 30 * kWt, wt.x + 72 * kWt, wt.y + 10] : [wt.x - 26 * kWt, wt.y - 78 * kWt, wt.x + 40 * kWt, wt.y + 8],
    l4: [dg.x - 30 * kD, dg.y - 44 * kD, dg.x + 42 * kD, dg.y + 8],
    l3: [bl.x - 18 * kBl, bl.y - bl.hop - 32 * kBl, bl.x + 18 * kBl, bl.y - bl.hop + 6],
    l2: sb.r > 45 ? [sb.x - 8 * kSb, sb.y - 26 * kSb, sb.x + 70 * kSb, sb.y + 12] : [sb.x - 26 * kSb, sb.y - 78 * kSb, sb.x + 26 * kSb, sb.y + 8],
    l1: [SPR[0] - 80, SPR[1] - 90, SPR[0] + 80, SPR[1] + 20],
  };
  const kG = kAt(gs.y);
  const boxes = [
    ...LINKS.map(([name, kind, col], i) => box(rects[kind], `${i + 1} · ${name}`, col, T(kind), ends[kind], kind)),
    box([CANNON[0] - 80, CANNON[1] - 90, CANNON[0] + 80, CANNON[1] + 30], 'CANNONBALL', '#ff4f5e', tNope, tGoose, 'nopex', true),
    box([gs.x - 34 * kG, gs.y - 64 * kG, gs.x + 34 * kG, gs.y + 10], 'DEAD END', '#ff4f5e', tGoose - 0.4, T('here'), 'dgoose'),
    box([SPR[0] - 74, SPR[1] - 84, SPR[0] + 74, SPR[1] + 16], 'IT STARTED HERE', '#8fd6ff', T('here'), T('l1'), 'here'),
  ];

  // ── the chain map: 8 numbered stops sprinkler -> this guy, then the start pulses
  const STOPS: P[] = [[SPR[0], SPR[1] - 20], [350, 800], [330, 905], [150, 1010], [250, 1150], [330, 1010], [440, 1120], [VIC[0], VIC[1] - 60]];
  const MAPD = 1.4;
  const mapK = li === 9 ? clamp01((s - T('map')) / MAPD) : 0;
  const ringK = li === 9 ? clamp01((s - T('map') - MAPD - 0.05) / 0.4) : 0;
  const chainMap = mapK > 0 ? (() => {
    const pts = STOPS.map(([x, y]) => toScreen(x, y));
    const segsL = pts.slice(1).map((p, i) => [pts[i], p] as const);
    const lens = segsL.map(([a, c]) => Math.hypot(c[0] - a[0], c[1] - a[1]));
    const total = lens.reduce((a, c) => a + c, 0);
    let left = total * mapK;
    const a1 = pts[0];
    return (
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {segsL.map(([a, c], i) => {
          const f = clamp01(left / lens[i]);
          left -= lens[i];
          return f > 0 ? <line key={i} x1={a[0]} y1={a[1]} x2={lerp(a[0], c[0], f)} y2={lerp(a[1], c[1], f)} stroke="#fff" strokeWidth={9} strokeDasharray="20 13" strokeLinecap="round" /> : null;
        })}
        {ringK > 0 ? <circle cx={a1[0]} cy={a1[1]} r={30 + 26 * ringK + 6 * Math.sin(s * 9)} fill="none" stroke="#ff4f5e" strokeWidth={8} opacity={0.9} /> : null}
        {pts.map(([x, y], i) => {
          const shown = mapK * (N - 1) >= i - 0.01;
          return shown ? (
            <g key={i} transform={`translate(${x} ${y}) scale(${pop(s, T('map') + (i / (N - 1)) * MAPD, 0.3)})`}>
              <circle r={30} fill={LINKS[i][2]} stroke="#111" strokeWidth={6} />
              <text y={12} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={36} fill="#111">{i + 1}</text>
            </g>
          ) : null;
        })}
      </svg>
    );
  })() : null;

  // ── UI card
  const left = Math.max(0, SEARCH - Math.max(0, s - tGo));
  const secs = Math.ceil(left - 1e-6);
  const urgent = searching && secs <= 3;
  const timerK = searching ? left / SEARCH : s < tGo ? 1 : 0;
  const before = s < tGo + SEARCH;
  const found = LINKS.filter(([, k]) => s >= T(k)).length;
  const latest = LINKS.map(([n, k, c], i) => ({n, k, c, i, t: T(k)})).filter((x) => s >= x.t).sort((a, b) => b.t - a.t)[0];
  const header = before ? 'CHAIN REACTION · HARD MODE' : rewinding && li < 3 ? '◀◀ REWINDING' : li < 3 ? 'TIME’S UP' : li >= 3 && li <= 6 ? `TRACING IT BACK · ${found}/${N}` : li === 7 ? 'THE TWIST' : li === 8 ? 'IT STARTED HERE' : 'THE WHOLE CHAIN';
  const bottom = li === 7
    ? (s >= tGoose ? <span style={{color: '#d6293a'}}>GOOSE · DEAD END</span> : s >= tNope ? <span style={{color: '#d6293a'}}>NOT THE CANNONBALL</span> : <span>CANNONBALL?</span>)
    : li === 8 ? (s >= T('l1') ? <span style={{color: '#2a7ab0'}}>1 · SPRINKLER</span> : <span>THE REAL START…</span>)
      : li >= 9 ? <span>SPRINKLER → POOL</span> : latest ? `${latest.i + 1} · ${latest.n}` : '???';
  const card = (
    <div style={{position: 'absolute', left: 120, top: 236, width: 840, height: 176, background: '#f4f1ea', borderRadius: 14, boxShadow: '0 10px 0 rgba(0,0,0,.3)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 840, height: 46, background: before ? '#5a1e2a' : '#1e2a44', display: 'flex', alignItems: 'center', padding: '0 18px', boxSizing: 'border-box', gap: 12}}>
        <div style={{width: 16, height: 16, borderRadius: 8, background: before ? '#ff4f5e' : '#ffd23f'}} />
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 26, letterSpacing: 4, color: '#f4f1ea'}}>{header}</span>
      </div>
      {li < 3 ? (
        <>
          <div style={{position: 'absolute', left: 26, top: 62, width: 640, fontFamily: heavy, fontWeight: 900, fontSize: 50, lineHeight: 1.05, color: before ? '#1b1b22' : '#d6293a'}}>
            {before ? 'WHAT STARTS IT?' : 'TOO LATE!'}
          </div>
          <div style={{position: 'absolute', left: 28, top: 126, fontFamily: MONO, fontWeight: 900, fontSize: 28, color: '#5a6070'}}>{before ? 'DON’T BLINK' : 'LET’S RUN IT BACKWARDS'}</div>
          <svg width={150} height={150} style={{position: 'absolute', left: 676, top: 36}}>
            <circle cx={75} cy={75} r={56} fill={urgent ? '#ffe0e0' : '#fff'} stroke="#d8d2c4" strokeWidth={12} />
            <circle cx={75} cy={75} r={56} fill="none" stroke={urgent ? '#ff4f5e' : '#2a8a5a'} strokeWidth={12} strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 56 * timerK} 999`} transform="rotate(-90 75 75)" />
            <text x={75} y={93} textAnchor="middle" fontFamily={heavy} fontWeight={900} fontSize={before ? 54 : 34} fill={urgent ? '#d6293a' : '#1b1b22'}>{before ? secs : '0'}</text>
          </svg>
        </>
      ) : (
        <>
          {LINKS.map(([, kind, col], i) => {
            const lit = s >= T(kind);
            const nextOn = i < N - 1 && s >= T(LINKS[i + 1][1]);
            return (
              <div key={kind} style={{position: 'absolute', left: 30 + i * 102, top: 58, width: 66, height: 56}}>
                {i < N - 1 ? <div style={{position: 'absolute', left: 48, top: 23, width: 72, height: 6, background: lit && nextOn ? '#1b1b22' : '#d8d2c4'}} /> : null}
                <div style={{position: 'absolute', left: 6, top: 0, width: 54, height: 54, borderRadius: 27, background: lit ? col : '#e2ddd2', border: '5px solid #1b1b22', boxSizing: 'border-box',
                  fontFamily: heavy, fontWeight: 900, fontSize: 28, lineHeight: '44px', textAlign: 'center', color: lit ? '#111' : '#aaa39a',
                  transform: `scale(${lit ? pop(s, T(kind)) : 1})`}}>{i + 1}</div>
              </div>
            );
          })}
          <div style={{position: 'absolute', left: 0, top: 122, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 38, color: '#1b1b22',
            transform: latest ? `scale(${pop(s, li === 7 ? (s >= tGoose ? tGoose : s >= tNope ? tNope : LS[7]) : latest.t, 0.3)})` : undefined}}>
            {bottom}
          </div>
        </>
      )}
    </div>
  );

  // ── captions (keyword pulses come from the shared caption builder; none in the search)
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const capIdx = caps.findIndex((c) => s >= c.start && s < c.end);
  const cap = capIdx >= 0 && !searching ? caps[capIdx] : null;
  let capSize = 0;
  let capWrap = false;
  if (cap) {
    const one = 820 / (cap.text.length * 0.78);
    const longest = Math.max(...cap.text.split(' ').map((x) => x.length));
    capWrap = one < 100 && cap.n > 1;
    capSize = Math.min(cap.hot ? 130 : 112, capWrap ? Math.min(100, 820 / (longest * 0.78)) : one);
  }
  const capPop = cap ? 0.55 + 0.45 * spring({frame: frame - Math.round(cap.start * fps), fps, config: {damping: 9, stiffness: 240}}) : 1;

  // hook arrow on the victim, gone the moment the search starts
  const [ax, ay] = toScreen(VIC[0], VIC[1] - 84 * kAt(VIC[1]));
  const arrow = s >= T('arrow') - 0.15 && s < tGo + 0.25 ? (
    <div style={{position: 'absolute', left: ax - 60, top: ay - 170 + Math.sin(s * 7) * 10, width: 120, textAlign: 'center', transform: `scale(${pop(s, T('arrow') - 0.15)})`}}>
      <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 40, color: '#fff', WebkitTextStroke: '7px #111', paintOrder: 'stroke fill', whiteSpace: 'nowrap', marginLeft: -140, width: 400}}>THIS GUY</div>
      <svg width={120} height={90} viewBox="0 0 120 90"><path d="M 35 0 L 85 0 L 85 40 L 110 40 L 60 88 L 10 40 L 35 40 Z" fill="#ff4f5e" stroke="#111" strokeWidth={7} /></svg>
    </div>
  ) : null;

  const splashT = tGo + T_SPLASH;
  const slam = s >= splashT && s < splashT + 0.9 ? <Slam k={(s - splashT) / 0.9} text="SPLASH!" color="#8fd6ff" size={150} top={1400} />
    : s >= tNope && s < tNope + 0.8 ? <Slam k={(s - tNope) / 0.8} text="NOPE" color="#ff4f5e" size={160} top={1400} />
      : s >= T('first') && s < T('first') + 1.3 ? <Slam k={(s - T('first')) / 1.3} text="0.3 SECONDS IN" color="#8fd6ff" size={110} top={1400} />
        : s >= T('ten') && s < T('ten') + 1.1 ? <Slam k={(s - T('ten')) / 1.1} text="8 LINKS" color="#ffd23f" size={130} top={1400} />
          : s >= T('fine') - 0.05 ? <Slam k={Math.min(0.85, (s - T('fine') + 0.05) / 1.4)} text="ONLY ONE FINISHED" color="#7be07b" size={86} top={1400} /> : null;
  const ticks = Array.from({length: SEARCH}).map((_, k) => tGo + k);

  // decoy SFX only during the search (the real chain is silent until the splash)
  const searchSfx: Array<[number, string, number]> = [
    ...BOUNCES.filter((b) => b >= 0).map((b) => [tGo + b, 'sfx/twang.wav', 0.35] as [number, string, number]),
    [tGo + T_JUMP, 'sfx/whoosh.wav', 0.45], [tGo + T_CANNON, 'sfx/splash.wav', 0.85], [tGo + T_FLY, 'sfx/pop.wav', 0.5],
    [tGo + T_FLAND, 'sfx/punch.wav', 0.4],
    ...HONKS.filter((h) => h < SEARCH).map((h) => [tGo + h, 'sfx/honk.wav', 0.55] as [number, string, number]),
  ];

  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, filter: li === 9 ? 'saturate(0.35) brightness(0.62)' : frozen || rewinding ? 'saturate(0.45) brightness(0.95)' : undefined}}>
        <div style={camStyle}>
          <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            <Set w={w} />
            {inPool}
            {splash(T_CANNON, CANNON[0], CANNON[1] - 10, 60, 'sp1')}
            {ents.map((e) => <g key={e.key} transform={`translate(${e.x} ${e.y}) scale(${kAt(e.y) * (e.sc ?? 1)})`}>{e.el}</g>)}
            {ballEl}
            {trayFly}
            {glasses}
            {splash(T_SPLASH, VIC[0] + 14, PY1 - 40, 80, 'sp2')}
          </svg>
        </div>
      </div>
      {rewinding ? (
        <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 3px, transparent 3px 7px)'}}>
          <div style={{position: 'absolute', left: 0, top: mod(s * 2600, H), width: W, height: 70, background: 'rgba(255,255,255,.18)', filter: 'blur(4px)'}} />
          <div style={{position: 'absolute', left: 0, top: 1300, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 120, color: '#fff', WebkitTextStroke: '10px #111', paintOrder: 'stroke fill'}}>◀◀</div>
        </AbsoluteFill>
      ) : null}
      {arrow}
      {boxes}
      {chainMap}
      {s < tGo + SEARCH ? <div style={{position: 'absolute', left: 120, top: 420, width: 840 * timerK, height: 10, borderRadius: 5, background: urgent ? '#ff4f5e' : '#ffd23f'}} /> : null}
      {card}
      {cap ? (
        <div style={{position: 'absolute', top: 500, left: 120, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900,
          fontSize: capSize, lineHeight: 1.0, color: cap.hot ? '#ffd23f' : '#ffffff', WebkitTextStroke: `${Math.round(capSize * 0.11)}px #111`,
          paintOrder: 'stroke fill', textShadow: '0 8px 0 rgba(0,0,0,.35)', whiteSpace: capWrap ? 'normal' : 'nowrap',
          transform: `scale(${capPop}) rotate(${capIdx % 2 ? 2 : -2}deg)`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {slam}

      {/* audio */}
      <Audio src={staticFile(`music/${ep.id}.wav`)} volume={0.62} />
      {timing.lines.map((ln, i) => (
        <Sequence key={i} from={Math.round(plan.lineStarts[i] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>
      ))}
      {ticks.map((t, k) => (
        <Sequence key={`t${k}`} from={Math.round(t * FPS)} durationInFrames={20}><Audio src={staticFile('sfx/tick.wav')} volume={k >= SEARCH - 3 ? 0.8 : 0.35} /></Sequence>
      ))}
      {([
        ...searchSfx,
        [splashT, 'sfx/splash.wav', 1.0], [splashT + 0.05, 'sfx/boom.wav', 0.45],
        [tLate, 'sfx/fail.wav', 0.6], [tRw, 'sfx/scratch.wav', 0.6], [tRw + 0.1, 'sfx/whoosh.wav', 0.6],
        ...LINKS.map(([, k], i) => [T(k), 'sfx/ding.wav', 0.42 + i * 0.015] as [number, string, number]),
        [tNope, 'sfx/fail.wav', 0.55], [tGoose, 'sfx/honk.wav', 0.5],
        [T('here'), 'sfx/whoosh.wav', 0.5], [T('first'), 'sfx/slam.wav', 0.85], [T('map'), 'sfx/whoosh.wav', 0.5],
        [T('ten'), 'sfx/slam.wav', 0.8], [T('fine'), 'sfx/shine.wav', 0.6],
      ] as Array<[number, string, number]>).map(([t, f, v], i) => (
        <Sequence key={`f${i}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={90}><Audio src={staticFile(f)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
