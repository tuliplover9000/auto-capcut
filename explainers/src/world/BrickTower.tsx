// "In This World" #1: The Brick Tower. Sunny 3D, four voices (Milo / Dad / June / Rex), no music.
// Rule: every lie becomes a brick floating over your head, the lie written on it. Everyone sees your bricks, except you.
// Fair-play clue: Milo's brick is never drawn until the reveal, but it DOES cast a shadow (wide shot on "Zero bricks").
// Audio-first: every beat is pinned to a WORD of episodes/in-this-world-1.json. Everything is a pure function of time.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {H, Hero, NIGHT, Outfit, Pose, SKY, Sky, SkyPal, SunnyPost, V, W, canvasTex, clamp01, easeOut, hash, lerp, smoother, std, useHeroKit, useSkyEnv} from '../sunny/engine';
import {Rig, Shot, asphaltTex, glowTex, heavy, smokeTex} from '../jobs/JobFightTest';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, buildPlan} from '../story/timeline';

const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
const kick = (x: number, at: number, rate = 9) => (x < at ? 0 : Math.exp(-(x - at) * rate));
const DUSK: SkyPal = {zenith: '#2a3270', mid: '#a45a86', horizon: '#ffa860', ground: '#6a5040'};

// ───────────────────────── cast ─────────────────────────
const MILO: Outfit = {coat: '#3b7dd8', hat: '#3b7dd8', trim: '#f2f2ea', boots: '#3a3f4a', skin: '#f1d2b6', bare: true, hair: '#6a4222', hairStyle: 'mop'};
const DAD: Outfit = {coat: '#2b3a55', hat: '#2b3a55', trim: '#d9b44a', boots: '#1b1b20', skin: '#f1d2b6', bare: true, hair: '#6a4222'};
const JUNE: Outfit = {coat: '#e35d8a', hat: '#e35d8a', trim: '#ffe28a', boots: '#4a2a3a', skin: '#c98d62', bare: true, hair: '#24160f', hairStyle: 'pigtails'};
const REX: Outfit = {coat: '#30343c', hat: '#30343c', trim: '#c8312a', boots: '#111', skin: '#f6dcc4', bare: true, hair: '#e0b04a'};
const TOBY: Outfit = {coat: '#6fbf5a', hat: '#6fbf5a', trim: '#f2f2ea', boots: '#5a3a22', skin: '#e8b48e', bare: true, hair: '#8a4a22', hairStyle: 'mop'};
const GRAN: Outfit = {coat: '#a77bd0', hat: '#a77bd0', trim: '#f4efe4', boots: '#5a4a5a', skin: '#f1d7bf', bare: true, hair: '#e4e2dc', hairStyle: 'bun'};
const GIRL: Outfit = {coat: '#f2b33a', hat: '#f2b33a', trim: '#fff', boots: '#6a4a2a', skin: '#8d5a3b', bare: true, hair: '#1a0f0a', hairStyle: 'pigtails'};
const MOM2: Outfit = {coat: '#4aa3a0', hat: '#4aa3a0', trim: '#fff', boots: '#333', skin: '#8d5a3b', bare: true, hair: '#1a0f0a', hairStyle: 'bun'};
const PRIN: Outfit = {coat: '#6b5a3a', hat: '#6b5a3a', trim: '#e8e0c8', boots: '#2a2018', skin: '#e8c0a0', bare: true, beard: '#8a8a8a'};
const FOLK: Outfit[] = [
  {coat: '#c8463a', hat: '#c8463a', trim: '#fff', boots: '#333', skin: '#f1d2b6', bare: true, hair: '#2a1a10'},
  {coat: '#5a8a4a', hat: '#5a8a4a', trim: '#fff', boots: '#333', skin: '#c98d62', bare: true, hair: '#1a0f0a', hairStyle: 'bun'},
  {coat: '#3a6ab0', hat: '#3a6ab0', trim: '#fff', boots: '#333', skin: '#8d5a3b', bare: true, beard: '#1a0f0a'},
  {coat: '#e0a030', hat: '#e0a030', trim: '#fff', boots: '#333', skin: '#f6dcc4', bare: true, hair: '#c0622a', hairStyle: 'pigtails'},
  {coat: '#7a4a9a', hat: '#7a4a9a', trim: '#fff', boots: '#333', skin: '#e8b48e', bare: true, hair: '#4a3020'},
  {coat: '#2f8f8a', hat: '#2f8f8a', trim: '#fff', boots: '#333', skin: '#f1d2b6', bare: true, hair: '#9a9a9a', hairStyle: 'bun'},
];
const LIES = ['I READ THE TERMS', "I'M ON MY WAY", 'NICE HAIRCUT', 'THE DOG ATE IT', "IT'S NOT YOU", "I'M ALMOST DONE", 'I LOVE YOUR COOKING', 'I WAS NEVER HERE', 'I SAW IT FIRST',
  'NO SPOILERS', 'I GO TO THE GYM', "I'M LISTENING", 'THAT WAS ME', 'TASTES GREAT', 'I KNEW THAT', 'I WASHED MY HANDS', 'BEST GIFT EVER', 'ONE MORE MINUTE', 'I PAID FOR THAT', "I'M AWAKE"];
const REX_LIES = ["I'M SIX FOOT", 'I HAVE A GIRLFRIEND IN CANADA', 'I CAN DUNK', 'MY DAD IS A NINJA', 'I BENCH 300', 'I NEVER CRY', 'I MET THE PRESIDENT', 'I HAVE A BOAT', "I'VE BEEN TO SPACE", 'I WON THE SPELLING BEE'];

// ───────────────────────── beats ─────────────────────────
export const beatsW = (ep: StoryEpisode, t: Timing) => {
  const p = buildPlan(ep, t);
  const L = p.lineStarts, E = p.lineEnds;
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9']/g, '');
  const w = (line: number, word: string, nth = 0) => {
    const hits = t.lines[line].words.filter((x) => norm(x.text) === norm(word));
    if (!hits[nth]) throw new Error(`line ${line}: no word ${word} #${nth}`);
    return L[line] + hits[nth].start;
  };
  const fine = w(15, 'fine');
  const n1 = w(17, 'saying') + 0.1, n2 = w(17, 'night') + 0.15;
  const burst = w(19, 'too', 1) + 0.1;
  return {
    L, E, w,
    b1: w(0, 'brick') + 0.05, bub1: [Math.max(0.05, L[0]), w(0, 'brick') + 0.5], bub2: [w(0, 'floats') - 0.3, w(0, 'forever') + 0.7], b2: w(0, 'forever') + 0.1,
    except: w(1, 'Except') - 0.1, zero: w(2, 'Zero') - 0.12,
    crack: w(4, 'cracking') + 0.05, d1: w(5, 'lie') + 0.3, d2: E[6] + 0.08,
    girl: w(7, 'truth') + 0.1, look9: w(9, 'nobody'),
    rexLean: w(11, 'Your'), fine, now: fine + 0.55,
    n1, n2, cutN: (n1 + n2) / 2,
    grab: w(18, 'truth'), miloGone: w(18, 'her') + 0.15, wide19: burst - 0.25, burst,
    scoot: w(20, 'sentence'), turn: w(22, 'Milo') + 0.05, end: E[22] + 0.75,
  };
};
type B = ReturnType<typeof beatsW>;
export const brickTowerFrames = (ep: StoryEpisode, t: Timing) => Math.ceil(beatsW(ep, t).end * FPS);
const lineAt = (b: B, s: number) => { let i = 0; while (i + 1 < b.L.length && s >= b.L[i + 1] - 0.04) i++; return i; };
type Tod = 'day' | 'night' | 'dusk';
const todAt = (b: B, s: number): Tod => { const i = lineAt(b, s); return (i === 15 && s < b.now) || i === 17 ? 'night' : i >= 18 ? 'dusk' : 'day'; };

// ───────────────────────── world layout ─────────────────────────
const HOUSES = [-21, -14, -7, 0, 7, 14, 21].map((x, n) => ({x, col: ['#e9d3a8', '#b9d4e8', '#f0c0b0', '#d8e6c0', '#f4e0f0', '#c8c0e8', '#f2e6c0'][n], roof: ['#8a3a2e', '#3a4a6a', '#6a3a2a', '#2e5a3a', '#7a2e4a', '#3a3a5a', '#6a4a2a'][n]}));
const SCHOOL = V(40, 0, -10);
const PODIUM = V(40.5, 0.6, -2.6);
const HOME = V(2.3, 0, 1.0), MHOME = V(0.6, 0, 1.6);
const SUN_DAY = V(-0.6, 0.45, 0.65).normalize(), SUN_DUSK = V(0.75, 0.22, 0.6).normalize(), MOON = V(-0.4, 0.7, 0.6).normalize();

// ───────────────────────── bricks ─────────────────────────
const BW = 0.44, BHt = 0.17, BD = 0.21, BH = 0.185;
const brickTex = (txt: string) => canvasTex(512, 200, (c) => {
  c.fillStyle = '#b5452e'; c.fillRect(0, 0, 512, 200);
  for (let i = 0; i < 260; i++) { c.fillStyle = hash(i, 3) < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,200,170,0.1)'; c.fillRect(hash(i, 1) * 512, hash(i, 2) * 200, 5 + hash(i, 4) * 10, 3 + hash(i, 5) * 5); }
  c.strokeStyle = '#d8c8b0'; c.lineWidth = 10; c.strokeRect(5, 5, 502, 190);
  if (!txt) return;
  const words = txt.split(' ');
  const lines: string[] = [];
  if (txt.length > 13) { const h = Math.ceil(words.length / 2); lines.push(words.slice(0, h).join(' '), words.slice(h).join(' ')); } else lines.push(txt);
  const fs = Math.min(84, Math.floor(440 / (Math.max(...lines.map((l) => l.length)) * 0.62)), lines.length > 1 ? 70 : 84);
  c.font = `900 ${fs}px Arial Black, Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
  lines.forEach((l, k) => {
    const y = 100 + (k - (lines.length - 1) / 2) * fs * 1.02;
    c.lineWidth = fs * 0.2; c.strokeStyle = '#3a120a'; c.strokeText(l, 256, y);
    c.fillStyle = '#fff6e8'; c.fillText(l, 256, y);
  });
});
const texCache = new Map<string, THREE.Material[]>();
const plainBrick = () => texCache.get('') ?? (() => { const m = new THREE.MeshStandardMaterial({map: brickTex(''), roughness: 0.85}); const a = [m, m, m, m, m, m]; texCache.set('', a); return a; })();
const brickMats = (txt: string, back = false): THREE.Material[] => {
  const key = (back ? 'B|' : 'F|') + txt;
  const hit = texCache.get(key); if (hit) return hit;
  const p = plainBrick()[0];
  const tm = new THREE.MeshStandardMaterial({map: brickTex(txt), roughness: 0.8, emissiveMap: brickTex(txt), emissive: '#ffffff', emissiveIntensity: 0.12});
  const a = back ? [p, p, p, p, p, tm] : [p, p, p, p, tm, p];
  texCache.set(key, a); return a;
};
const wideMats = (txt: string): THREE.Material[] => {
  const key = 'W|' + txt;
  const hit = texCache.get(key); if (hit) return hit;
  const tex = canvasTex(1024, 128, (c) => {
    c.fillStyle = '#b5452e'; c.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 300; i++) { c.fillStyle = hash(i, 3) < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,200,170,0.1)'; c.fillRect(hash(i, 1) * 1024, hash(i, 2) * 128, 5 + hash(i, 4) * 10, 3 + hash(i, 5) * 5); }
    c.strokeStyle = '#d8c8b0'; c.lineWidth = 8; c.strokeRect(4, 4, 1016, 120);
    const fs = Math.min(84, Math.floor(960 / (txt.length * 0.66)));
    c.font = `900 ${fs}px Arial Black, Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = fs * 0.2; c.strokeStyle = '#3a120a'; c.strokeText(txt, 512, 66); c.fillStyle = '#fff6e8'; c.fillText(txt, 512, 66);
  });
  const p = plainBrick()[0], tm = new THREE.MeshStandardMaterial({map: tex, roughness: 0.8, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.12});
  const a = [p, p, p, p, tm, p]; texCache.set(key, a); return a;
};
const ghostMat = new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false}); // invisible, but still casts a shadow
type Brick = {txt: string; t0: number; gone?: number; back?: boolean};
type Person = {id: string; kit: ReturnType<typeof useHeroKit>; p: THREE.Vector3; rot: number; sc: number; pose: Pose; bricks: Brick[]; ghost?: number; turnK?: number; lie?: number};

// ───────────────────────── staging ─────────────────────────
type Kits = Record<string, ReturnType<typeof useHeroKit>> & {folk: ReturnType<typeof useHeroKit>[]};
const blinkAt = (s: number, k: number) => ((s + k * 1.7) % 3.9) < 0.11;
const cast = (b: B, s: number, K: Kits): Person[] => {
  const i = lineAt(b, s), out: Person[] = [];
  const P = (id: string, kit: ReturnType<typeof useHeroKit>, p: THREE.Vector3, rot: number, sc: number, pose: Pose, bricks: Brick[] = [], x: Partial<Person> = {}) => out.push({id, kit, p, rot, sc, pose: {blink: blinkAt(s, id.length), ...pose}, bricks, ...x});
  const miloBrick = (vis: number): Partial<Person> => ({ghost: 1 - vis});
  const miloB: Brick[] = [{txt: "I'M FINE", t0: -10, gone: b.miloGone}];
  if (i === 0) {
    const sw = ramp(s, b.bub2[0] - 0.2, b.bub2[0] + 0.25);
    P('toby', K.toby, V(-14.55, 0, 1.3), 0.25, 0.78, {mood: s > b.b2 ? 'worried' : 'grin', look: -0.3, handL: V(-0.18, 0.85 + 0.05 * sw, 0.3 * sw), handR: V(0.18, 0.85 + 0.05 * sw, 0.3 * sw)}, [{txt: 'I DID MY HOMEWORK', t0: b.b1}, {txt: 'I LOVE IT', t0: b.b2}]);
    P('gran', K.gran, V(-13.45, 0, 1.0), -0.45, 0.92, {mood: 'smile', handL: V(-0.12, 0.85, 0.32 + 0.1 * (1 - sw)), handR: V(0.12, 0.85, 0.32 + 0.1 * (1 - sw))}, [{txt: 'I LOVE YOUR SHOW', t0: -9}, {txt: 'THE BUS WAS LATE', t0: -8}, {txt: "I'M FINE", t0: -7}]);
  }
  if (i === 1 || (i === 2 && s < b.zero)) {
    FOLK.forEach((o, n) => { const x = [-2.6, -1.3, 3.6, 1.2, 2.4, -0.1][n]; P('f' + n, K.folk[n], V(x, 0, n === 2 ? 1.6 : 1.1 + 0.9 * hash(n, 3)), n === 2 ? 0 : (hash(n, 4) - 0.5) * 0.9, 0.95, {mood: n === 2 && s > b.except ? 'worried' : 'smile', look: n === 2 ? 0 : 0.2 * Math.sin(s + n), nod: n === 2 && s > b.except ? -0.35 : 0, walk: s * 6, walkAmt: n % 3 === 0 ? 0.5 : 0}, LIES.slice(n * 3, n * 3 + 1 + (n * 5) % 9).map((txt, k) => ({txt, t0: -20 + k}))); });
  }
  if (i === 2 || i === 3) {
    P('milo', K.milo, MHOME, 0, 0.8, {mood: s > b.zero ? 'grin' : 'smile', handL: V(-0.26, 0.92, 0.12), handR: V(0.26, 0.92, 0.12)}, miloB, miloBrick(0));
  }
  if (i >= 3 && i <= 8 || i === 16 || (i === 15 && s >= b.now)) {
    if (i >= 4 && i !== 7 && i !== 15) P('milo', K.milo, MHOME, i === 6 ? 0.6 : 0.3, 0.8, {mood: i === 6 ? 'worried' : i === 16 ? 'worried' : 'smile', look: i === 6 ? 0.2 : 0, nod: i === 16 ? -0.3 : 0}, miloB, miloBrick(i === 16 ? 1 : 0));
    if (i === 15) P('milo', K.milo, MHOME, 0.3, 0.8, {mood: 'worried', nod: 0.15 * ramp(s, b.now + 0.2, b.now + 0.8), tear: ramp(s, b.now + 0.8, b.now + 1.6)}, miloB, miloBrick(ramp(s, b.now + 0.3, b.now + 0.9)));
    if (i !== 7) P('dad', K.dad, HOME, -0.35, 1, {mood: i === 5 || i === 6 ? 'grin' : 'smile', wave: i === 3 ? 1 : 0, t: s, handL: i === 5 ? V(-0.2, 1.05, 0.32) : undefined});
  }
  if (i === 7) {
    const whisper = ramp(s, b.girl - 0.6, b.girl - 0.2);
    P('girl', K.girl, V(-7.3, 0, 1.4), 0.5 + 0.2 * whisper, 0.72, {mood: s > b.girl ? 'smile' : 'worried', lean: 0.15 * whisper}, [{txt: 'I BRUSHED MY TEETH', t0: -5, gone: b.girl}]);
    P('mom2', K.mom2, V(-6.5, 0, 1.2), -0.6, 1, {mood: s > b.girl + 0.3 ? 'grin' : 'smile'}, [{txt: 'YOUR ART IS AMAZING', t0: -6}, {txt: 'SANTA IS REAL', t0: -5}]);
  }
  if (i === 9) {
    const away = ramp(s, b.look9 + 0.15, b.look9 + 0.5);
    P('june', K.june, V(6.8, 0.36, -3.4), 0.1, 0.8, {mood: s > b.look9 ? 'worried' : 'smile', look: lerp(0.65, -0.7, away) * ramp(s, b.look9 - 0.4, b.look9), handL: V(-0.2, 0.9, 0.25), handR: V(0.2, 0.9, 0.25)}, [{txt: "I DON'T LIKE YOU", t0: -30, back: true}]);
  }
  if (i >= 10 && i <= 14) {
    const lean = i === 11 ? ramp(s, b.rexLean - 0.4, b.rexLean) : i > 11 ? 0.6 : 0;
    P('rex', K.rex, V(-2.4 + 0.35 * lean, 0, 2.0), 0.15 + 0.5 * lean, 0.9, {mood: 'smug', lean: 0.18 * lean, handL: V(-0.05, 0.98, 0.28), handR: V(0.05, 0.92, 0.3), look: i === 13 ? 0.15 * Math.sin(s * 2) : 0},
      REX_LIES.concat(LIES).slice(0, 30).map((txt, k) => ({txt, t0: -10 - k})));
    if (i >= 11) P('milo', K.milo, V(-0.5, 0, 1.9), -0.5, 0.8, {mood: i === 12 ? 'smug' : 'worried'}, miloB, miloBrick(0));
    if (i === 14) P('june', K.june, V(0.9, 0, 1.7), -0.35, 0.8, {mood: 'worried', nod: -0.22, look: -0.2}, [{txt: "I DON'T LIKE YOU", t0: -30, back: true}]);
  }
  if (i === 15 && s < b.now) {
    P('milo', K.milo, V(0, 0.35, -3.6), 0.15, 0.6, {mood: 'worried', tear: 1, handL: V(-0.18, 0.72, 0.25), handR: V(0.18, 0.72, 0.25)}, [], {ghost: 1});
    P('dad', K.dad, V(0.75, 0, -2.75), -2.6, 1, {mood: 'worried', lean: 0.45, handR: V(0.1, 0.9, 0.5)});
  }
  if (i === 17) {
    const night2 = s > b.cutN;
    P('milo', K.milo, V(0.05, 0.86, -60.2), 0, 0.62, {mood: night2 ? 'smile' : 'worried', blink: false}, [], {ghost: 1, lie: 1});
    P('dad', K.dad, V(0.95, 0, -59.6), -0.9, 1, {mood: 'smile', lean: 0.35, handR: V(0.1, 0.85, 0.45)},
      Array.from({length: 14}, (_, k) => ({txt: "I'M FINE", t0: -30 + k})).concat([{txt: "I'M FINE", t0: b.n1}, {txt: "I'M FINE", t0: b.n2}]));
  }
  if (i >= 18) {
    const run = ramp(s, b.L[18] - 0.4, b.grab - 0.1);
    if (i <= 20) P('milo', K.milo, V(lerp(36.6, 39.4, run), lerp(0, 0.6, ramp(s, b.L[18] + 0.2, b.L[18] + 0.6)), lerp(-1.2, -2.6, run)), lerp(1.4, 0.55, run), 0.8,
      {mood: s > b.burst ? 'grin' : s > b.grab ? 'worried' : 'shock', walk: s * 12, walkAmt: run > 0.02 && run < 0.98 ? 1 : 0, handR: s > b.grab ? V(0.32, 0.9, 0.2) : undefined, tear: s > b.grab ? 0.8 : 0}, miloB, {ghost: 0});
    if (i <= 20) P('dad', K.dad, PODIUM.clone().add(V(-0.45 * ramp(s, b.grab - 0.4, b.grab + 0.2), 0, 0)), s > b.grab ? -0.55 : 0, 1, {mood: s > b.burst ? 'grin' : s > b.grab ? 'worried' : 'smile', tear: s > b.grab ? 0.8 : 0, handL: s > b.grab ? V(-0.3, 0.9, 0.2) : undefined, handR: s < b.grab ? V(0.25, 1.0, 0.35) : undefined});
    // the crowd (seated, facing the stage)
    for (let n = 0; n < 12; n++) {
      const row = Math.floor(n / 6), x = 36.8 + (n % 6) * 1.3 + row * 0.6, z = 0.6 + row * 1.5;
      if (n === 2) continue;
      P('c' + n, K.folk[n % 6], V(x, -0.22, z), Math.PI + (hash(n, 9) - 0.5) * 0.3, 0.95, {mood: s > b.burst ? 'shock' : 'smile', armsUp: s > b.burst + 0.4 && n % 3 === 0 && i < 21 ? 0.4 : 0}, LIES.slice((n * 7) % 14, (n * 7) % 14 + 1 + (n % 4)).map((txt, k) => ({txt, t0: -20 + k})));
    }
    const scoot = ramp(s, b.scoot, b.scoot + 0.5);
    P('prin', K.prin, V(39.4 - 1.1 * scoot, -0.22, 0.6), Math.PI, 1, {mood: i >= 20 ? 'worried' : 'smile', nod: i >= 20 ? -0.45 : 0, look: i >= 20 ? 0.3 : 0}, ['I READ YOUR ESSAY', 'NO HOMEWORK TONIGHT', 'I LOVE MONDAYS', "I'M NOT BALD", 'THE CAFETERIA IS FINE', 'I KNOW KARATE', 'BEST CLASS EVER', 'I NEVER NAP'].map((txt, k) => ({txt, t0: -10 - k})));
    if (i >= 21) {
      const turn = ramp(s, b.turn, b.turn + 0.45);
      P('june', K.june, V(34.6 - 0.8 * ramp(s, b.turn + 0.3, b.end), 0, 0.9), lerp(0.4, -1.1, ramp(s, b.turn, b.turn + 0.4)), 0.8, {mood: i === 22 ? 'smile' : 'worried', look: i === 22 ? 0.5 : 0.2, walk: s * 10, walkAmt: s > b.turn + 0.3 ? 1 : 0}, [{txt: "I DON'T LIKE YOU", t0: -30, back: true}], {turnK: turn});
    }
  }
  return out;
};

// the mayor's tower: layers of three bricks, leaning; newest layers arrive at the bottom and push the rest up
const NL = 330, LH = 0.2;
type TowerState = {on: boolean; base: THREE.Vector3; dir: THREE.Vector3; k: number; extra: {txt: string; t0: number}[]; crack: number; burst: number; wob: number};
const towerAt = (b: B, s: number): TowerState => {
  const i = lineAt(b, s);
  const homeOn = (i >= 3 && i <= 8 && i !== 7) || i === 16 || (i === 15 && s >= b.now);
  const extra = [{txt: "I'VE NEVER TOLD A LIE", t0: b.d1}, {txt: "THAT ONE DOESN'T COUNT", t0: b.d2}];
  if (homeOn) return {on: true, base: HOME.clone().add(V(0, 1.86, 0)), dir: V(1, 0, -0.18).normalize(), k: 0.0028, extra, crack: ramp(s, b.crack - 0.05, b.crack + 0.4) * (i >= 4 ? 1 : 0), burst: 1e9, wob: kick(s, b.d1, 3) + kick(s, b.d2, 3) + kick(s, b.crack, 2)};
  if (i >= 18 && i <= 20) return {on: true, base: PODIUM.clone().add(V(0, 1.86, 0)), dir: V(0, 0, -1), k: 0.0022 + 0.0022 * ramp(s, b.L[18], b.burst), extra, crack: 1, burst: b.burst, wob: 0.4 + 0.6 * ramp(s, b.L[18], b.burst)};
  return {on: false, base: V(0, 0, 0), dir: V(1, 0, 0), k: 0, extra, crack: 0, burst: 1e9, wob: 0};
};
const towerLayerPos = (T: TowerState, h: number, s: number) => {
  const kink = 18;
  const off = T.dir.clone().multiplyScalar(T.k * h * h + (h > kink ? T.crack * 0.9 * (h - kink) * 0.06 + T.crack * 0.35 : 0));
  const sway = Math.sin(s * 1.3 + h * 0.08) * 0.004 * h * (0.4 + T.wob);
  return T.base.clone().add(off).add(V(sway, h, sway * 0.4));
};

// ───────────────────────── cameras ─────────────────────────
const sh = (pos: THREE.Vector3, look: THREE.Vector3, fov: number, x: Partial<Shot> = {}): Shot => ({pos, look, fov, focus: pos.distanceTo(look), coc: 2.2, ...x});
const shot = (b: B, s: number): Shot => {
  const i = lineAt(b, s), a = b.L[i], e = i + 1 < b.L.length ? b.L[i + 1] : b.end, u = clamp01((s - a) / (e - a));
  const shake = kick(s, b.d1, 6) * 0.35 + kick(s, b.d2, 6) * 0.35 + kick(s, b.crack, 4) * 0.5 + kick(s, b.burst, 3) * 0.8;
  switch (i) {
    case 0: return sh(V(-14.0, 1.45, lerp(8.6, 7.6, u)), V(-14.0, 1.75, 1.1), 40);
    case 1: return s < b.except ? sh(V(lerp(-1.0, 0.2, u), 2.2, 10.5), V(0.2, 1.7, 1.2), 50) : sh(V(4.0, 1.5, 4.8), V(3.6, 1.8, 1.6), 40);
    case 2: return s < b.zero ? sh(V(0.6, 1.0, lerp(3.2, 2.9, u)), V(0.6, 1.08, 1.6), 38) : sh(V(-2.4, 4.6, 6.6), V(1.6, 0.0, -0.4), 44);
    case 3: { const k = smoother(u); return sh(V(1.2, 1.2, 6.2), V(lerp(2.2, 5, k), lerp(1.7, 26, k), lerp(1.0, 0, k)), lerp(46, 62, k)); }
    case 4: return sh(V(lerp(16, 19, u), 7, 58), V(7, 30, 0), 60, {shake});
    case 5: case 6: return sh(V(1.9, 1.65, i === 5 ? lerp(7.6, 7.1, u) : 6.6), V(1.9, 2.05, 1.2), 46, {shake});
    case 7: return sh(V(-6.9, 1.3, lerp(6.4, 5.8, u)), V(-6.9, 1.5, 1.3), 40);
    case 8: return sh(V(2.5, 0.9, lerp(3.9, 3.2, u)), V(2.3, 2.3, 1.0), lerp(46, 40, u));
    case 9: return sh(V(5.3, 1.35, lerp(2.0, 1.4, u)), V(6.8, 1.75, -3.4), 36);
    case 10: { const k = smoother(clamp01(u * 1.5)); return sh(V(lerp(-2.4, -2.65, k), lerp(1.0, 1.6, k), lerp(9.5, 4.8, k)), V(lerp(-2.4, -2.65, k), lerp(5.2, 2.05, k), 2.0), lerp(56, 44, k)); }
    case 11: case 12: return sh(V(-1.35, 1.45, 6.9), V(-1.4, 1.7, 1.9), 46);
    case 13: return sh(V(-2.0, 1.55, 3.4), V(-2.05, 1.6, 2.0), 34);
    case 14: return sh(V(1.4, 1.15, lerp(3.8, 3.4, u)), V(1.0, 1.25, 1.7), 38);
    case 15: {
      if (s < b.now) return sh(V(lerp(-1.7, -1.4, u), 1.15, lerp(-0.2, -0.6, u)), V(0.3, 0.95, -3.2), 40);
      const k = ramp(s, b.now + 0.15, b.now + 1.0);
      return sh(V(0.6, 1.05 + 0.2 * k, 3.1), V(0.6, lerp(1.12, 1.62, k), 1.6), 40);
    }
    case 16: { const k = smoother(u); return sh(V(lerp(0.4, 4.4, k), lerp(2.4, 11, k), lerp(-3.6, -4.2, k)), V(lerp(2.0, 3.6, k), lerp(4.2, 13, k), 1.0), lerp(42, 30, k)); }
    case 17: return s < b.cutN ? sh(V(-1.4, 1.35, -57.2), V(0.4, 1.0, -59.9), 42) : sh(V(-1.9, 1.95, -58.2), V(0.75, 1.35, -60.1), 48);
    case 18: return s < b.grab - 0.2 ? sh(V(43.4, 1.8, 3.0), V(39.4, 1.5, -2.4), 46) : sh(V(38.4, 1.75, -0.45), V(39.8, 1.55, -2.6), 44);
    case 19: return s < b.wide19 ? sh(V(38.5, 1.7, -0.5), V(39.8, 1.6, -2.6), 40) : sh(V(lerp(50, 52, ramp(s, b.wide19, b.E[19] + 1)), 8, 24), V(40, 15, -8), 56, {shake});
    case 20: return sh(V(39.5, 1.5, -2.0), V(39.3, 1.95, 0.6), 46);
    default: return sh(V(36.2, 1.4, 3.9), V(34.7, 1.6, 0.9), 40);
  }
};

// project a world point to screen pixels for the speech bubbles
const proj = (c: Shot, p: THREE.Vector3) => {
  const cam = new THREE.PerspectiveCamera(c.fov, W / H, 0.05, 600);
  cam.position.copy(c.pos); cam.lookAt(c.look); cam.updateMatrixWorld();
  const v = p.clone().project(cam);
  return {x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H};
};

// ───────────────────────── scene ─────────────────────────
const Scene: React.FC<{b: B; s: number; c: Shot}> = ({b, s, c}) => {
  useSkyEnv(SKY, 0.7);
  const K = {milo: useHeroKit(MILO), dad: useHeroKit(DAD), june: useHeroKit(JUNE), rex: useHeroKit(REX), toby: useHeroKit(TOBY), gran: useHeroKit(GRAN), girl: useHeroKit(GIRL), mom2: useHeroKit(MOM2), prin: useHeroKit(PRIN),
    folk: [useHeroKit(FOLK[0]), useHeroKit(FOLK[1]), useHeroKit(FOLK[2]), useHeroKit(FOLK[3]), useHeroKit(FOLK[4]), useHeroKit(FOLK[5])]} as unknown as Kits;
  const m = useMemo(() => {
    const add = (col: string, k: number, o = 1) => new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color(col).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false});
    const towerMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(BW * 1.12, LH * 0.97, BD * 1.3), brickMats("I'M FINE", true), NL * 3);
    towerMesh.castShadow = true; towerMesh.frustumCulled = false;
    return {
      wide: new THREE.BoxGeometry(BW * 3.45, LH * 0.97, BD * 1.4), box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16), plane: new THREE.PlaneGeometry(1, 1), brick: new THREE.BoxGeometry(BW, BHt, BD),
      road: new THREE.MeshStandardMaterial({map: asphaltTex(), roughness: 0.9}), walk: std('#d9d2c4', {roughness: 0.85}), grass: std('#7fa95a', {roughness: 0.95}), curb: std('#bdb6a8', {roughness: 0.8}),
      line: std('#f2e6b0', {roughness: 0.6}), white: std('#f4f0e6', {roughness: 0.6}), wood: std('#a87a4a', {roughness: 0.8}), woodD: std('#6e4a2a', {roughness: 0.85}),
      door: std('#7a3a2a', {roughness: 0.6}), win: new THREE.MeshStandardMaterial({color: '#9ec8e8', roughness: 0.15, metalness: 0.1, emissive: '#ffd88a', emissiveIntensity: 0}),
      schoolW: std('#c86a4a', {roughness: 0.8}), schoolTrim: std('#f2ead8', {roughness: 0.6}), sign: new THREE.MeshStandardMaterial({map: canvasTex(1024, 192, (g) => { g.fillStyle = '#1f3a5a'; g.fillRect(0, 0, 1024, 192); g.fillStyle = '#ffe9b0'; g.font = '900 96px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MAPLE STREET SCHOOL', 512, 100); }), roughness: 0.6}),
      stage: std('#7a5a3a', {roughness: 0.7}), banner: std('#c8312a', {roughness: 0.7}), chair: std('#3a4a6a', {roughness: 0.6, metalness: 0.3}),
      trunk: std('#6e4a2a', {roughness: 0.9}), leaf: std('#4e8a3a', {roughness: 0.9}), leaf2: std('#6aa04a', {roughness: 0.9}),
      bed: std('#3b7dd8', {roughness: 0.9}), pillow: std('#f4f0e6', {roughness: 0.9}), wall: std('#4a5a8a', {roughness: 0.95}), floor: std('#8a6a4a', {roughness: 0.8}), lampG: add('#ffcf7a', 1.6, 0.8),
      sweater: std('#c8312a', {roughness: 0.95}), sweater2: std('#3a9a4a', {roughness: 0.95}),
      dust: Array.from({length: 140}, () => new THREE.MeshBasicMaterial({map: smokeTex(), color: '#e8c8a0', transparent: true, depthWrite: false})),
      gold: add('#ffd27a', 2.2, 0.9), crack: new THREE.MeshBasicMaterial({color: '#2a120a'}),
      towerMesh, dummy: new THREE.Object3D(), ico: new THREE.IcosahedronGeometry(1, 1),
      hc: Object.fromEntries(HOUSES.map((h) => [h.x, std(h.col, {roughness: 0.85})])), hr: Object.fromEntries(HOUSES.map((h) => [h.x, std(h.roof, {roughness: 0.7})])),
    } as Record<string, any>;
  }, []);
  const tod = todAt(b, s);
  const i = lineAt(b, s);
  const people = cast(b, s, K);
  const T = towerAt(b, s);
  const sunDir = tod === 'day' ? SUN_DAY : tod === 'dusk' ? SUN_DUSK : MOON;
  const tgt = useMemo(() => new THREE.Object3D(), []);
  tgt.position.copy(c.look).setY(0);
  const span = i === 4 || (i === 19 && s > b.wide19) ? 40 : i === 1 || i === 2 ? 12 : 9;
  const look = (o: THREE.Object3D) => o.lookAt(c.pos);

  // bricks over heads
  const brickNodes: React.ReactNode[] = [];
  const puffs: {p: THREE.Vector3; s: number; o: number}[] = [];
  const dustAt = (p: THREE.Vector3, t0: number, n: number, size: number, seed: number) => {
    const t = s - t0; if (t < 0 || t > 1.4) return;
    for (let k = 0; k < n; k++) puffs.push({p: p.clone().add(V((hash(k, seed) - 0.5) * 0.9 * (0.3 + t), (hash(k, seed + 1) - 0.3) * 0.5 * t - 0.3 * t * t, (hash(k, seed + 2) - 0.5) * 0.5 * (0.3 + t))), s: size * (0.4 + t), o: 0.9 * (1 - t / 1.4)});
  };
  for (const pr of people) {
    const vis = pr.bricks.filter((x) => s >= x.t0);
    const top = pr.p.clone().add(V(0, 1.69 * pr.sc + 0.2, 0));
    vis.forEach((br, idx) => {
      // newer bricks sit lower and push the older ones up
      let lift = 0;
      for (const o of vis) if (o.t0 > br.t0) lift += easeOut((s - o.t0) / 0.16);
      const pop = easeOut((s - br.t0) / 0.14), bump = kick(s, br.t0, 7) * 0.25;
      const bonk = vis.filter((o) => o.t0 > br.t0).reduce((a, o) => a + kick(s, o.t0 + 0.08, 10) * 0.12, 0);
      const gone = br.gone !== undefined && s > br.gone ? clamp01(1 - (s - br.gone) / 0.25) : 1;
      if (br.gone !== undefined) dustAt(top.clone().add(V(0, lift * BH, 0)), br.gone, 12, 0.35, idx + pr.id.length * 7);
      if (gone <= 0) return;
      const y = lift * BH + 0.03 * Math.sin(s * 2.1 + idx * 0.9 + pr.id.length) + bonk;
      const ry = pr.rot * 0.25 + (hash(idx, pr.id.length) - 0.5) * 0.25 + (br.back ? Math.PI * (1 - (pr.turnK ?? 0) * 0.82) : 0);
      const sc = (pop * (1 + bump)) * gone;
      const mats = pr.ghost !== undefined && pr.ghost > 0.5 ? ghostMat : (pr.turnK && pr.turnK > 0.5 && br.back ? brickMats('I') : brickMats(br.txt));
      const op = pr.ghost !== undefined ? 1 - pr.ghost : 1;
      brickNodes.push(<mesh key={pr.id + 'b' + idx} geometry={m.brick} material={mats} position={top.clone().add(V(0, y, 0))} rotation={[0.04 * Math.sin(idx + s * 0.7), ry, 0.05 * Math.sin(idx * 2.3)]} scale={sc * (op > 0 && op < 1 ? 0.6 + 0.4 * op : 1)} castShadow />);
      if (pr.ghost !== undefined && pr.ghost > 0 && pr.ghost < 1) puffs.push({p: top.clone().add(V(0, y, 0.05)), s: 0.5 * (1 - op) + 0.2, o: 0.6 * (1 - op)});
    });
  }
  // the tower
  if (T.on) {
    const ex = T.extra.filter((x) => s >= x.t0);
    let lift = 0; for (const x of ex) lift += easeOut((s - x.t0) / 0.18);
    let n = 0;
    const put = (p: THREE.Vector3, layer: number, k: number, scl = 1) => {
      const bt = s - T.burst;
      let q = p.clone(), sc = scl, rx = 0, rz = 0;
      if (bt > 0) {
        const r = hash(n, 5) * 0.6 + 0.2, d = V(hash(n, 1) - 0.5, hash(n, 2) * 0.4 - 0.1, hash(n, 3) - 0.5).multiplyScalar(6);
        q.add(d.multiplyScalar(bt)).add(V(0, -2 * bt * bt, 0)); sc *= clamp01(1 - (bt - r * 0.4) / 0.9); rx = bt * 6 * hash(n, 4); rz = bt * 5 * hash(n, 6);
      }
      m.dummy.position.copy(q); m.dummy.rotation.set(rx + 0.02 * Math.sin(layer), 0.03 * Math.sin(layer * 1.7) + (layer % 2) * 0.0, rz); m.dummy.scale.setScalar(Math.max(0.0001, sc));
      m.dummy.updateMatrix(); m.towerMesh.setMatrixAt(n++, m.dummy.matrix);
    };
    for (let L = 0; L < NL; L++) {
      const h = (L + lift) * LH;
      const c0 = towerLayerPos(T, h, s);
      for (let k = 0; k < 3; k++) put(c0.clone().add(V((k - 1) * BW * 1.15 + (L % 2 ? 0.12 : -0.12), 0, 0)), L, k);
    }
    m.towerMesh.count = n; m.towerMesh.instanceMatrix.needsUpdate = true;
    // the new bricks: individual, text on the FRONT
    ex.forEach((x, idx) => {
      let l2 = 0; for (const o of ex) if (o.t0 > x.t0) l2 += easeOut((s - o.t0) / 0.18);
      const pop = easeOut((s - x.t0) / 0.16), c0 = towerLayerPos(T, l2 * LH - LH * 0.0, s);
      if (s > T.burst + 0.9) return;
      brickNodes.push(<mesh key={'tx' + idx} geometry={m.wide} material={wideMats(x.txt)} position={c0.clone().add(V(0, -LH * (1 - pop) * 0.5, 0.02))} scale={[pop, pop * 1.0, 1]} castShadow />);
    });
    if (T.crack > 0) { const cp = towerLayerPos(T, 18, s); dustAt(cp, b.crack, 16, 1.2, 77); }
    if (s > T.burst) for (let k = 0; k < 10; k++) dustAt(towerLayerPos(T, 4 + k * 6, s), T.burst + k * 0.06, 8, 2.2, 90 + k);
  }
  const towerOn = T.on && s < T.burst + 1.4;
  const night = tod === 'night';
  m.win.emissiveIntensity = tod === 'day' ? 0 : 1.6;
  const pal = tod === 'day' ? SKY : tod === 'dusk' ? DUSK : NIGHT;
  const bedroom = i === 17;
  return (
    <>
      <color attach="background" args={[tod === 'day' ? '#a8cdec' : tod === 'dusk' ? '#ffa860' : '#0a1028']} />
      <fog attach="fog" args={[tod === 'day' ? '#cfe2f2' : tod === 'dusk' ? '#d89a7a' : '#0a1028', 40, 160]} />
      {!bedroom ? <Sky key={tod} pal={pal} clouds={tod === 'night' ? [] : [{p: [-40, 40, -120], s: 50, seed: 3}, {p: [30, 48, -130], s: 60, seed: 7}, {p: [80, 36, -110], s: 40, seed: 11}]} /> : null}
      <primitive object={tgt} />
      <hemisphereLight args={[tod === 'day' ? '#d8e8ff' : tod === 'dusk' ? '#ffcfa8' : '#5a6aa8', '#5a5040', night ? 0.35 : 0.75]} />
      <directionalLight position={tgt.position.clone().add(sunDir.clone().multiplyScalar(40))} target={tgt} color={tod === 'day' ? '#fff0d8' : tod === 'dusk' ? '#ffa860' : '#9fb4ff'} intensity={night ? 0.7 : tod === 'dusk' ? 2.2 : 2.9} castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-span} shadow-camera-right={span} shadow-camera-top={span} shadow-camera-bottom={-span} shadow-camera-near={1} shadow-camera-far={120} shadow-bias={-0.0005} />
      {night && !bedroom ? <pointLight position={[0.4, 2.6, -3.0]} color="#ffcf8a" intensity={7} distance={7} decay={1.6} /> : null}
      {bedroom ? <pointLight position={[-1.0, 1.3, -59.6]} color="#ffcf8a" intensity={6} distance={6} decay={1.6} /> : null}

      {/* street */}
      {!bedroom ? <>
        <mesh material={m.grass} rotation={[-Math.PI / 2, 0, 0]} position={[10, -0.01, -20]} receiveShadow><planeGeometry args={[160, 60]} /></mesh>
        <mesh material={m.road} rotation={[-Math.PI / 2, 0, 0]} position={[10, 0.005, 5.2]} receiveShadow><planeGeometry args={[160, 5]} /></mesh>
        <mesh material={m.walk} rotation={[-Math.PI / 2, 0, 0]} position={[10, 0.01, 0.9]} receiveShadow><planeGeometry args={[160, 3.6]} /></mesh>
        <mesh material={m.grass} rotation={[-Math.PI / 2, 0, 0]} position={[10, -0.005, 14]} receiveShadow><planeGeometry args={[160, 12]} /></mesh>
        {Array.from({length: 28}, (_, k) => <mesh key={'ln' + k} geometry={m.box} material={m.line} position={[-60 + k * 5, 0.012, 5.2]} scale={[2.2, 0.01, 0.12]} />)}
        <mesh geometry={m.box} material={m.curb} position={[10, 0.06, 2.72]} scale={[160, 0.12, 0.18]} receiveShadow />
        {HOUSES.map((h) => <group key={'h' + h.x}>
          <mesh geometry={m.box} material={m.hc[h.x]} position={[h.x, 1.6, -7.2]} scale={[5.4, 3.2, 5]} castShadow receiveShadow />
          {[-1, 1].map((sd) => <mesh key={sd} geometry={m.box} material={m.hr[h.x]} position={[h.x, 3.85, -7.2 + sd * 1.35]} rotation={[sd * 0.62, 0, 0]} scale={[5.9, 0.18, 3.3]} castShadow />)}
          <mesh geometry={m.box} material={m.wood} position={[h.x, 0.18, -4.15]} scale={[2.6, 0.36, 1.4]} castShadow receiveShadow />
          <mesh geometry={m.box} material={m.door} position={[h.x, 1.2, -4.68]} scale={[0.9, 1.7, 0.08]} />
          {[-1.7, 1.7].map((dx) => <mesh key={dx} geometry={m.box} material={m.win} position={[h.x + dx, 1.85, -4.68]} scale={[1.0, 0.9, 0.06]} />)}
          <mesh geometry={m.cyl} material={m.trunk} position={[h.x + 2.8, 1.1, -1.9]} scale={[0.22, 2.2, 0.22]} castShadow />
          <mesh geometry={m.ico} material={(h.x / 7) % 2 ? m.leaf : m.leaf2} position={[h.x + 2.8, 2.7, -1.9]} scale={1.15} castShadow />
        </group>)}
        {HOUSES.map((h) => <mesh key={'o' + h.x} geometry={m.box} material={m.hc[h.x]} position={[h.x + 3, 1.6, 14]} scale={[5.4, 3.2, 5]} castShadow />)}
        {/* the school + stage */}
        <mesh geometry={m.box} material={m.schoolW} position={[SCHOOL.x, 4, SCHOOL.z]} scale={[18, 8, 9]} castShadow receiveShadow />
        <mesh geometry={m.box} material={m.schoolTrim} position={[SCHOOL.x, 8.2, SCHOOL.z]} scale={[18.6, 0.5, 9.6]} castShadow />
        <mesh geometry={m.box} material={m.sign} position={[SCHOOL.x, 6.6, SCHOOL.z + 4.56]} scale={[10, 1.4, 0.1]} />
        {[-6, -3, 3, 6].map((dx) => [2.5, 5].map((y) => <mesh key={dx + '_' + y} geometry={m.box} material={m.win} position={[SCHOOL.x + dx, y, SCHOOL.z + 4.53]} scale={[1.8, 1.4, 0.06]} />))}
        <mesh geometry={m.box} material={m.door} position={[SCHOOL.x, 1.3, SCHOOL.z + 4.53]} scale={[2.2, 2.6, 0.06]} />
        <mesh geometry={m.box} material={m.stage} position={[40, 0.3, -2.9]} scale={[7, 0.6, 3]} castShadow receiveShadow />
        <mesh geometry={m.box} material={m.banner} position={[40, 0.3, -1.38]} scale={[7.02, 0.5, 0.04]} />
        <mesh geometry={m.box} material={m.woodD} position={[40.8, 1.15, -2.2]} scale={[0.8, 1.1, 0.5]} castShadow />
        {Array.from({length: 12}, (_, n) => { const row = Math.floor(n / 6), z = 0.6 + row * 1.5; const x = n === 2 ? 39.4 - 1.1 * ramp(s, b.scoot, b.scoot + 0.5) : 36.8 + (n % 6) * 1.3 + row * 0.6; return <group key={'ch' + n} position={[x, 0, z]}>
          <mesh geometry={m.box} material={m.chair} position={[0, 0.42, 0.05]} scale={[0.5, 0.05, 0.45]} castShadow />
          <mesh geometry={m.box} material={m.chair} position={[0, 0.72, 0.28]} scale={[0.5, 0.55, 0.05]} castShadow />
        </group>; })}
        {/* the sweater gag */}
        {i === 0 ? (() => { const sw = ramp(s, b.bub2[0] - 0.2, b.bub2[0] + 0.25); const p = V(lerp(-13.55, -14.48, sw), 0.88, lerp(1.45, 1.6, sw)); return <group position={p}>
          <mesh geometry={m.box} material={m.sweater} scale={[0.4, 0.34, 0.08]} castShadow />
          {[-1, 0, 1].map((k) => <mesh key={k} geometry={m.box} material={m.sweater2} position={[k * 0.12, 0.02, 0.045]} scale={[0.07, 0.07, 0.01]} rotation={[0, 0, 0.78]} />)}
        </group>; })() : null}
      </> : null}

      {/* the bedroom (the nights) */}
      {bedroom ? <>
        <mesh material={m.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -60]} receiveShadow><planeGeometry args={[10, 10]} /></mesh>
        <mesh material={m.wall} position={[0, 2, -61.4]}><planeGeometry args={[10, 4]} /></mesh>
        <mesh material={m.wall} position={[-2.6, 2, -60]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[10, 4]} /></mesh>
        <mesh geometry={m.box} material={m.win} position={[1.6, 2.0, -61.35]} scale={[1.2, 1.0, 0.05]} />
        <mesh geometry={m.box} material={m.woodD} position={[0, 0.3, -60.4]} scale={[1.2, 0.6, 2.2]} castShadow receiveShadow />
        <mesh geometry={m.box} material={m.bed} position={[0, 0.66, -60.25]} scale={[1.15, 0.18, 1.9]} castShadow receiveShadow />
        <mesh geometry={m.box} material={m.pillow} position={[0, 0.72, -61.15]} scale={[0.8, 0.14, 0.35]} castShadow />
        <mesh geometry={m.box} material={m.woodD} position={[-1.0, 0.35, -60.9]} scale={[0.45, 0.7, 0.45]} castShadow />
        <mesh geometry={m.plane} material={m.lampG} position={[-1.0, 1.05, -60.85]} scale={s > b.cutN ? 0.9 : 0.6} onUpdate={look} />
      </> : null}

      {people.map((pr) => {
        const lying = pr.lie ? <group key={pr.id} position={pr.p}><group rotation={[-Math.PI / 2 + 0.12, 0, 0]}><Hero at={V(0, 0, 0)} rotY={0} pose={pr.pose} kit={pr.kit} scale={pr.sc} /></group></group> : null;
        return lying ?? <Hero key={pr.id} at={pr.p} rotY={pr.rot} pose={pr.pose} kit={pr.kit} scale={pr.sc} />;
      })}
      {brickNodes}
      {towerOn ? <primitive object={m.towerMesh} /> : null}
      {s > b.burst && s < b.burst + 2 ? Array.from({length: 40}, (_, k) => { const t = s - b.burst - hash(k, 1) * 0.4; if (t < 0) return null; const p = towerLayerPos(T, 2 + hash(k, 2) * 50, s).add(V((hash(k, 3) - 0.5) * 6 * t, t * 2, (hash(k, 4) - 0.5) * 4 * t)); return <mesh key={'gd' + k} geometry={m.plane} material={m.gold} position={p} scale={(0.8 + hash(k, 5)) * (1 - t / 2)} onUpdate={look} />; }) : null}
      {puffs.slice(0, 140).map((pf, n) => { const mat = m.dust[n]; mat.opacity = Math.min(1, pf.o); return <mesh key={'pf' + n} geometry={m.plane} material={mat} position={pf.p} scale={pf.s} onUpdate={look} renderOrder={4} />; })}
    </>
  );
};

// ───────────────────────── overlays ─────────────────────────
const stroke = (px: number) => ({WebkitTextStroke: `${px}px #0b0b10`, paintOrder: 'stroke fill' as const});
const WHO_COL: Record<string, string> = {milo: '#ffffff', dad: '#ffd27a', june: '#ff9ec4', rex: '#a8f07a'};
const Bubble: React.FC<{x: number; y: number; text: string; k: number}> = ({x, y, text, k}) => (
  <div style={{position: 'absolute', left: x - 230, top: y - 190, width: 460, transform: `scale(${k})`, transformOrigin: '50% 100%'}}>
    <div style={{background: '#fff', border: '7px solid #0b0b10', borderRadius: 40, padding: '18px 22px', textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 54, color: '#0b0b10', lineHeight: 1.05}}>{text}</div>
    <div style={{margin: '-7px auto 0', width: 0, height: 0, borderLeft: '22px solid transparent', borderRight: '22px solid transparent', borderTop: '36px solid #0b0b10'}} />
  </div>
);
const Tag: React.FC<{s: number; at: number; name: string; sub: string; col: string}> = ({s, at, name, sub, col}) => {
  if (s < at || s > at + 2.2) return null;
  const k = easeOut((s - at) / 0.2), o = s > at + 1.9 ? (at + 2.2 - s) / 0.3 : 1;
  return (
    <div style={{position: 'absolute', left: 120, top: 1110, opacity: o, transform: `translateX(${(1 - k) * -700}px) rotate(-3deg)`}}>
      <div style={{display: 'inline-block', background: col, border: '7px solid #0b0b10', borderRadius: 14, padding: '6px 26px', fontFamily: heavy, fontWeight: 900, fontSize: 76, color: '#fff', ...stroke(9)}}>{name}</div>
      <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 44, color: '#fff', marginTop: 8, marginLeft: 10, ...stroke(7)}}>{sub}</div>
    </div>
  );
};

export const BrickTower: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const f = useCurrentFrame();
  const s = f / FPS;
  const b = useMemo(() => beatsW(ep, timing), [ep, timing]);
  const c = shot(b, s);
  const i = lineAt(b, s), tod = todAt(b, s);
  const flashback = i === 15 && s < b.now;
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: b.L, lineEnds: b.E, events: [], hits: [], end: b.end});
  const cap = caps.find((x) => s >= x.start && s < x.end) ?? null;
  const capWho = cap ? (ep.lines as unknown as {who: string}[])[b.L.findIndex((a, k) => cap.start >= a - 0.05 && cap.start < (b.E[k] ?? 1e9) + 0.05)]?.who ?? 'milo' : 'milo';
  const capSize = cap ? Math.min(cap.hot ? 112 : 104, 860 / (Math.max(...cap.text.split(' ').map((x) => x.length)) * 0.68)) : 0;
  const pop = (t: number) => (s < t ? 0 : spring({frame: f - Math.round(t * FPS), fps: FPS, config: {damping: 11, stiffness: 240}}));
  const tobyHead = proj(c, V(-14.55, 1.62, 1.3));
  const sfx: [string, number, number][] = [
    ...[0, 9, 18, 27, 36, 45, 54, 63, 72].map((t): [string, number, number] => ['ambience', t, 0.18]),
    ['pop', b.b1, 0.7], ['knock', b.b1 + 0.02, 0.7], ['pop', b.b2, 0.7], ['knock', b.b2 + 0.02, 0.7], ['bt-thud', b.b2 + 0.08, 0.45],
    ['whoosh', b.except, 0.4], ['whoosh', b.zero, 0.5], ['creak', b.L[3] + 0.4, 0.45], ['wind', b.L[4], 0.4], ['creak', b.crack, 0.8], ['bt-crumble', b.crack + 0.05, 0.6],
    ['pop', b.d1, 0.8], ['knock', b.d1 + 0.02, 0.9], ['creak', b.d1 + 0.15, 0.6], ['pop', b.d2, 0.8], ['knock', b.d2 + 0.02, 0.9], ['creak', b.d2 + 0.15, 0.7],
    ['bt-crumble', b.girl, 0.5], ['shine', b.girl + 0.05, 0.45],
    ['crime-heart', b.L[13] - 0.75, 0.55], ['crime-heart', b.L[13] - 0.2, 0.6],
    ['wind', b.L[15], 0.35], ['knock', b.fine + 0.35, 0.75], ['crime-heart', b.now + 0.6, 0.6], ['shine', b.now + 0.35, 0.4],
    ['creak', b.L[16] + 0.3, 0.5], ['knock', b.n1, 0.7], ['knock', b.n2, 0.7],
    ['bell', b.L[18] - 0.2, 0.45], ['creak', b.L[18] + 0.2, 0.8], ['crime-step', b.L[18] + 0.1, 0.4], ['crime-step', b.L[18] + 0.4, 0.4], ['bt-crumble', b.miloGone, 0.5], ['shine', b.miloGone + 0.05, 0.5],
    ['bt-crumble', b.burst, 0.9], ['boom', b.burst + 0.02, 0.5], ['shine', b.burst + 0.1, 0.7], ['bt-crumble', b.burst + 0.5, 0.6],
    ['scratch', b.scoot, 0.6], ['sting', b.turn + 0.35, 0.5],
  ];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <div style={{position: 'absolute', inset: 0, filter: flashback ? 'grayscale(0.75) sepia(0.25) brightness(0.92)' : undefined}}>
        <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
          <Rig c={c} s={s} />
          <Scene b={b} s={s} c={c} />
          <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: tod === 'night' ? 1.35 : 1.2, sat: 1.12, tint: tod === 'dusk' ? [1.06, 0.97, 0.9] : [1.0, 0.99, 1.0], vig: 0.34, bloom: 0.55, grain: 0.02, ao: 0.6}} />
        </ThreeCanvas>
      </div>
      {flashback ? <div style={{position: 'absolute', inset: 0, boxShadow: 'inset 0 0 220px 80px rgba(0,0,0,0.7)'}} /> : null}
      {i === 0 && s >= b.bub1[0] && s < b.bub1[1] ? <Bubble x={tobyHead.x} y={tobyHead.y - 80} text="I did my homework." k={pop(b.bub1[0])} /> : null}
      {i === 0 && s >= b.bub2[0] && s < b.bub2[1] ? <Bubble x={tobyHead.x} y={tobyHead.y - 80} text="I love it." k={pop(b.bub2[0])} /> : null}
      <Tag s={s} at={b.w(2, 'Milo') - 0.1} name="MILO" sub="NEVER LIED. EVER." col="#3b7dd8" />
      <Tag s={s} at={b.w(3, 'mayor') - 0.1} name="DAD" sub="THE MAYOR" col="#2b3a55" />
      <Tag s={s} at={b.L[9]} name="JUNE" sub="NEXT DOOR" col="#e35d8a" />
      <Tag s={s} at={b.w(10, 'Rex') - 0.1} name="REX" sub="NOT MY FRIEND" col="#30343c" />
      {cap ? (
        <div style={{position: 'absolute', top: 270, left: 140, width: 800, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 0.95, color: cap.hot ? '#ffd23a' : WHO_COL[capWho] ?? '#fff',
          ...stroke(Math.round(capSize * 0.12)), textShadow: '0 7px 0 rgba(0,0,0,.5)', transform: `scale(${0.6 + 0.4 * spring({frame: f - Math.round(cap.start * FPS) + (cap.start === 0 ? 20 : 0), fps: FPS, config: {damping: 10, stiffness: 260}})})`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {s > b.burst && s < b.burst + 0.5 ? <div style={{position: 'absolute', inset: 0, background: '#fff4dc', opacity: 0.7 * (1 - (s - b.burst) / 0.5)}} /> : null}
      {s > b.turn + 0.42 ? <div style={{position: 'absolute', inset: 0, background: '#000'}} /> : null}
      {timing.lines.map((ln, k) => <Sequence key={k} from={Math.round(b.L[k] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {sfx.map(([file, t, v], k) => <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={110}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
