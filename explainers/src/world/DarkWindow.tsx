// "In This World" #3: The Dark Window. Blocky cast in the upgraded look (toy gloss, blue hour, eyes that follow, crowd).
// Rule: your window lights up when someone who lives with you loves you. Nora's is dark; so is Uncle Walt's, because
// nobody has told him either. Audio-first: every beat is pinned to a WORD. Everything is a pure function of time.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {H, Outfit, Pose, Sky, SunnyPost, V, W, canvasTex, clamp01, easeOut, hash, lerp, smoother, std, useSkyEnv} from '../sunny/engine';
import {Blocky, faceCopies, lookAtTarget, roundedBox, useBlockyKit} from './blocky';
import {BLUE_HOUR, FOLK, cobbleTex, roofGeo} from './TownLook';
import {Rig, Shot, heavy} from '../jobs/JobFightTest';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, buildPlan} from '../story/timeline';

const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
type Kit = ReturnType<typeof useBlockyKit>;

// ───────────────────────── cast ─────────────────────────
const NORA: Outfit = {coat: '#f2c84a', hat: '#f2c84a', trim: '#ffffff', boots: '#3a4a7a', skin: '#c98d62', bare: true, hair: '#2a1a10', hairStyle: 'bun'};
const WALT: Outfit = {coat: '#7a5a3a', hat: '#7a5a3a', trim: '#e8dcc8', boots: '#3a3a44', skin: '#f1d2b6', bare: true, hair: '#8e8a84', beard: '#9e9a92'};
const KAI: Outfit = {coat: '#4ac86a', hat: '#4ac86a', trim: '#1a1a20', boots: '#2a2c36', skin: '#f1d2b6', bare: true, hair: '#e8c060', hairStyle: 'quiff'};
const PIM: Outfit = {coat: '#a77bd0', hat: '#a77bd0', trim: '#ffffff', boots: '#4a3a5a', skin: '#f6dcc4', bare: true, hair: '#e4e2dc', hairStyle: 'bun'};

// ───────────────────────── beats ─────────────────────────
export const beatsDW = (ep: StoryEpisode, t: Timing) => {
  const p = buildPlan(ep, t);
  const L = p.lineStarts, E = p.lineEnds;
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9']/g, '');
  const w = (line: number, word: string, nth = 0) => {
    const hits = t.lines[line].words.filter((x) => norm(x.text) === norm(word));
    if (!hits[nth]) throw new Error(`line ${line}: no word ${word} #${nth}`);
    return L[line] + hits[nth].start;
  };
  return {
    L, E, w,
    lights: w(0, 'lights'), loves: w(0, 'loves'), glows: w(1, 'glows'), nora: w(2, 'Nora'), dark2: w(2, 'dark'),
    kai5: w(5, 'Kai'), sung: w(5, 'sunglasses'), pim: w(6, 'Pim'), cats: w(6, 'cats'), light6: w(6, 'lighthouse'),
    walt7: w(7, 'Walt'), crusts7: w(7, 'Crusts'), birds: w(8, 'birds'), top: w(9, 'top'), walt9: w(9, "Walt's"), dark10: w(10, 'dark'),
    me: w(11, 'me'), crusts12: w(12, 'crusts'), knocked: w(13, 'knocked'), door: w(13, 'door'), love: w(13, 'love'), doQ: w(14, 'do'),
    lit: w(15, 'lit'), stopped: w(15, 'stopped'), brighter: w(16, 'brighter'), stayed: w(17, 'stayed'), flick: w(18, 'flickered'), once: w(18, 'once'),
    cut: E[19] + 0.7, end: E[19] + 1.0,
  };
};
type B = ReturnType<typeof beatsDW>;
const lineAt = (b: B, s: number) => b.L.reduce((a, st, i) => (s >= st - 0.05 ? i : a), 0);
export const darkWindowFrames = (ep: StoryEpisode, t: Timing) => Math.ceil(beatsDW(ep, t).end * FPS);

// ───────────────────────── the street ─────────────────────────
// houses stand with their fronts on z = 0; the sidewalk is z 0..3.2, the road beyond it
type Win = {id: string; x: number; y: number; w: number; h: number};
const HOUSES: {x: number; w: number; h: number; col: string; roof: string; door: number; wins: Win[]}[] = [
  {x: -22, w: 5.0, h: 5.2, col: '#c8e0b0', roof: '#4a7a4a', door: 1.3, wins: [{id: 'fam2', x: -1.2, y: 3.8, w: 1.3, h: 1.3}]},
  {x: -15, w: 5.2, h: 5.4, col: '#f2c8a0', roof: '#b8483a', door: 1.4, wins: [{id: 'hug', x: -1.2, y: 3.9, w: 1.4, h: 1.4}]},
  {x: -8, w: 5.0, h: 5.6, col: '#a8c8e8', roof: '#3a5a8a', door: 1.3, wins: [{id: 'kai', x: -1.1, y: 4.0, w: 1.4, h: 1.4}]},
  {x: 0, w: 5.4, h: 5.2, col: '#e8dcc8', roof: '#6a4a3a', door: 1.4, wins: [{id: 'nora', x: -1.3, y: 3.8, w: 1.3, h: 1.3}, {id: 'walt', x: 0, y: 6.3, w: 1.0, h: 1.0}]},
  {x: 8, w: 5.2, h: 5.4, col: '#e8b8c8', roof: '#7a3a5a', door: 1.4, wins: [{id: 'pim', x: -1.1, y: 3.9, w: 1.5, h: 1.4}]},
  {x: 15, w: 5.0, h: 5.2, col: '#f4e0a0', roof: '#8a4a3a', door: 1.3, wins: [{id: 'fam', x: -1.1, y: 3.8, w: 1.3, h: 1.3}]},
  {x: 22, w: 5.2, h: 5.6, col: '#c8d8f0', roof: '#4a5a8a', door: 1.4, wins: [{id: 'fam3', x: -1.2, y: 4.0, w: 1.3, h: 1.3}]},
];
const winPos = (id: string) => { for (const h of HOUSES) for (const wn of h.wins) if (wn.id === id) return V(h.x + wn.x, wn.y, 0.02); return V(0, 0, 0); };
const NORA_WIN = winPos('nora'), WALT_WIN = winPos('walt');
const DOOR = V(1.4, 0, 0);
const LAMPS = [-18.5, -11.5, -4.2, 4.2, 11.5, 18.5];

// window interiors: warm rooms with blocky silhouettes, painted once
const roomTex = (kind: string) => canvasTex(256, 256, (c) => {
  const g = c.createRadialGradient(128, 90, 10, 128, 128, 190);
  g.addColorStop(0, kind === 'kai' ? '#ffffff' : '#fff2c8'); g.addColorStop(1, kind === 'kai' ? '#fff4d8' : '#e89a48');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  if (kind === 'kai') return;
  c.fillStyle = 'rgba(170,70,40,0.55)'; c.fillRect(0, 0, 34, 256); c.fillRect(222, 0, 34, 256); // curtains
  c.fillStyle = 'rgba(60,30,20,0.85)';
  const fig = (x: number, y: number, k: number) => { c.fillRect(x - 22 * k, y - 60 * k, 44 * k, 60 * k); c.fillRect(x - 16 * k, y - 96 * k, 32 * k, 32 * k); };
  if (kind === 'hug') { fig(110, 256, 1.5); fig(150, 256, 1.0); c.fillRect(120, 180, 40, 14); }
  else if (kind.startsWith('fam')) { fig(80, 256, 1.2); fig(176, 256, 1.2); fig(128, 256, 0.85); c.fillRect(40, 208, 176, 14); }
  else if (kind === 'walt') { fig(128, 256, 1.6); }
  else if (kind === 'pim') {
    for (let k = 0; k < 5; k++) { const x = 40 + k * 44; c.fillRect(x - 14, 212, 28, 30); c.fillRect(x - 11, 192, 22, 20); c.beginPath(); c.moveTo(x - 11, 192); c.lineTo(x - 6, 182); c.lineTo(x - 1, 192); c.moveTo(x + 1, 192); c.lineTo(x + 6, 182); c.lineTo(x + 11, 192); c.fill(); }
  }
  c.fillStyle = '#6a3a22'; c.fillRect(0, 238, 256, 18); // sill
});
// how lit each window is at time s (0 = dark glass)
const winLevel = (id: string, b: B, s: number) => {
  switch (id) {
    case 'hug': return s < b.lights ? 0 : 1.7 * (1 + 0.6 * Math.exp(-(s - b.lights) * 5));
    case 'kai': return 2.6;
    case 'pim': return 2.6;
    case 'nora': { const a = b.flick + 0.12; return s > a && s < a + 0.16 ? 1.5 * Math.sin(((s - a) / 0.16) * Math.PI) : 0; }
    case 'walt': return s < b.lit ? 0 : 3.2 * (1 + 0.9 * Math.exp(-(s - b.lit) * 3));
    default: return 1.6;
  }
};

// ───────────────────────── cameras ─────────────────────────
const sh = (pos: THREE.Vector3, look: THREE.Vector3, fov: number, x: Partial<Shot> = {}): Shot => ({pos, look, fov, focus: pos.distanceTo(look), coc: 3, ...x});
const NORA_AT = V(-0.9, 0, 1.7);
const shot = (b: B, s: number): Shot => {
  const i = lineAt(b, s), a = b.L[i], e = i + 1 < b.L.length ? b.L[i + 1] : b.end, u = clamp01((s - a) / (e - a));
  switch (i) {
    case 0: { const k = ramp(s, b.lights + 0.3, b.E[0] + 0.1); return sh(V(lerp(-15.9, -15.2, k), lerp(3.7, 2.6, k), lerp(lerp(5.6, 5.0, clamp01(s / 1.2)), 11, k)), V(-16.2, lerp(3.9, 3.2, k), 0), lerp(32, 44, k)); }
    case 1: { const k = smoother(u); return sh(V(lerp(-6, 2, k), lerp(10, 4.2, k), lerp(22, 15, k)), V(lerp(-3, 0, k), lerp(1.5, 2.6, k), -1), 46, {coc: 1.5}); }
    case 2: { const k = ramp(s, b.dark2 - 0.3, b.dark2 + 0.6); return sh(V(-0.8, lerp(1.2, 1.9, k), lerp(4.6, 6.4, k)), V(lerp(-0.9, -1.2, k), lerp(1.45, 3.4, k), 0.5), 38); }
    case 3: return sh(V(lerp(3, 0.5, u), 1.5, 13), V(lerp(1, -0.5, u), 2.4, 0), 46, {coc: 2});
    case 4: return sh(V(-6.0, 1.45, lerp(5.2, 4.9, u)), V(-7.3, 1.35, 2.0), 40);
    case 5: return sh(V(-8, lerp(2.0, 2.3, u), lerp(9.6, 8.8, u)), V(-8.5, 2.8, 0), 44);
    case 6: return sh(V(lerp(8.7, 8.3, u), 2.4, lerp(5.6, 5.2, u)), V(7.9, 2.4, 0), 50);
    case 7: return sh(V(lerp(0.2, 0.35, u), 1.5, lerp(4.4, 4.1, u)), V(1.2, 1.45, 0.4), 40);
    case 8: return sh(V(3.3, 1.35, 4.4), V(1.8, 1.05, 0.8), 44);
    case 9: { const k = ramp(s, b.top - 0.2, b.walt9 + 0.3); return sh(V(-0.4, lerp(1.2, 2.2, k), lerp(4.8, 7.6, k)), V(lerp(-0.9, 0, k), lerp(1.5, 6.0, k), lerp(1.6, 0, k)), 40); }
    case 10: return sh(V(0.15, 5.9, lerp(3.6, 3.0, u)), V(0, 6.3, 0), 30);
    case 11: return sh(V(-0.82, 1.5, lerp(3.4, 2.9, u)), V(-0.9, 1.5, 1.7), 32, {coc: 5});
    case 12: return sh(V(lerp(3.9, 3.7, u), 1.5, lerp(5.0, 4.6, u)), V(2.2, 0.8, 0.8), 40);
    case 13: return sh(V(lerp(0.2, 0.35, u), 1.55, 3.3), V(1.4, 1.45, 0.3), 38);
    case 14: return sh(V(0.2, 1.8, lerp(2.6, 2.4, u)), V(1.4, 1.65, 0.35), 34, {coc: 5});
    case 15: { const k = ramp(s, b.lit + 0.1, b.E[15] + 0.3); return sh(V(lerp(0.9, 0, k), lerp(1.4, 5.5, k), lerp(4.2, 17, k)), V(lerp(0.6, 0, k), lerp(2.2, 3.6, k), 0), lerp(40, 48, k), {coc: 2}); }
    case 16: return sh(V(-6.0, 1.45, lerp(5.0, 4.7, u)), V(-7.3, 1.35, 2.0), 40);
    case 17: return sh(V(-0.9, 1.35, lerp(5.6, 5.2, u)), V(-1.2, 3.2, 0), 40);
    case 18: return sh(V(-1.25, 3.75, lerp(3.4, 2.9, u)), V(-1.3, 3.8, 0), 30);
    default: return sh(V(lerp(0.4, 0.2, u), lerp(2.4, 2.8, u), lerp(11, 12.5, u)), V(0, 3.4, 0), 44, {coc: 1.5});
  }
};

// ───────────────────────── scene ─────────────────────────
// the Window Walk: neighbours strolling both ways; they slow down to look at the dark window, and stop dead for Walt's
const WALKERS = Array.from({length: 26}, (_, i) => ({i, x0: -24 + hash(i, 1) * 48, lane: [5.9, 6.9, 6.3, 7.4][i % 4], dir: hash(i, 2) > 0.35 ? 1 : -1, v: 0.9 + hash(i, 3) * 0.35, sc: 0.88 + hash(i, 4) * 0.16, kit: i % FOLK.length, ph: hash(i, 5) * 6}));
const wrap = (x: number) => ((((x + 26) % 52) + 52) % 52) - 26;
const CATS = Array.from({length: 14}, (_, i) => {
  const spots: [number, number, number, number][] = [[6.9, 3.2, 0.25, 0], [7.3, 3.2, 0.25, 0], [7.7, 3.2, 0.25, 0], [8.1, 3.2, 0.25, 0], [6.2, 0, 1.0, 0.3], [6.6, 0, 1.6, -0.4], [9.6, 0, 0.9, 0.5],
    [9.2, 0, 1.9, -0.2], [7.0, 0, 2.4, 0.1], [8.6, 5.9, -0.8, 0], [7.4, 6.5, -1.6, 0.3], [10.0, 0, 0.5, -0.6], [5.9, 0, 2.2, 0.8], [8.0, 0, 0.6, 0]];
  const [x, y, z, r] = spots[i];
  return {x, y, z, r, col: ['#1c1c22', '#e8843a', '#f4f0e6', '#8a8a94'][i % 4], ph: hash(i, 9) * 6};
});
const CRUSTS = Array.from({length: 90}, (_, i) => {
  const a = hash(i, 1) * Math.PI * 2, r = Math.sqrt(hash(i, 2)) * 0.75, y = (1 - r / 0.75) * 0.9 * hash(i, 3) + 0.03;
  return {p: V(2.7 + Math.cos(a) * r, y, 0.75 + Math.sin(a) * r * 0.6), ry: hash(i, 4) * 3, rz: (hash(i, 5) - 0.5) * 1.2};
});

const Scene: React.FC<{b: B; s: number; c: Shot}> = ({b, s, c}) => {
  useSkyEnv(BLUE_HOUR, 0.55);
  const kN = useBlockyKit(NORA, {gloss: true}), kW = useBlockyKit(WALT, {gloss: true}), kK = useBlockyKit(KAI, {gloss: true}), kP = useBlockyKit(PIM, {gloss: true});
  const folk = [useBlockyKit(FOLK[0], {gloss: true}), useBlockyKit(FOLK[1], {gloss: true}), useBlockyKit(FOLK[2], {gloss: true}), useBlockyKit(FOLK[3], {gloss: true}),
    useBlockyKit(FOLK[4], {gloss: true}), useBlockyKit(FOLK[5], {gloss: true}), useBlockyKit(FOLK[6], {gloss: true}), useBlockyKit(FOLK[7], {gloss: true})];
  const walkKits = useMemo(() => WALKERS.map((e) => faceCopies(folk[e.kit], 1, 0.5)[0]), []); // eslint-disable-line react-hooks/exhaustive-deps
  const m = useMemo(() => {
    const plas = (col: string, r = 0.5) => new THREE.MeshPhysicalMaterial({color: col, roughness: r, clearcoat: 0.6, clearcoatRoughness: 0.2});
    const kinds = ['hug', 'kai', 'pim', 'nora', 'walt', 'fam', 'fam2', 'fam3'];
    return {
      plas, ground: new THREE.MeshStandardMaterial({map: cobbleTex(true), roughness: 0.75}), road: std('#3a3848', {roughness: 0.6}), line: std('#e8d8a0', {roughness: 0.5}), curb: plas('#a8a0b0', 0.6),
      wall: HOUSES.map((h) => plas(h.col)), roof: HOUSES.map((h) => plas(h.roof, 0.45)), houseG: HOUSES.map((h) => roundedBox(h.w, h.h, 4, 0.18)), roofG: HOUSES.map((h) => roofGeo(h.w, 4.2)),
      glass: new THREE.MeshStandardMaterial({color: '#1a2142', roughness: 0.06, metalness: 0.4}),
      lit: Object.fromEntries(kinds.map((k) => [k, new THREE.MeshBasicMaterial({map: roomTex(k), toneMapped: false, transparent: true})])),
      frame: plas('#ffffff', 0.4), door: plas('#5a3420', 0.45), doorIn: new THREE.MeshBasicMaterial({color: new THREE.Color(0.85, 0.58, 0.3), toneMapped: false}),
      post: plas('#2a2c36', 0.35), bulb: new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 2.3, 1.1), toneMapped: false}),
      beam: new THREE.MeshBasicMaterial({color: new THREE.Color(1.0, 0.85, 0.55), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false}),
      crust: plas('#c88a48', 0.7), bread: plas('#f6ecd8', 0.6), jam: plas('#c8384a', 0.4), shades: plas('#111116', 0.15), lens: new THREE.MeshPhysicalMaterial({color: '#20202a', roughness: 0.05, metalness: 0.6, clearcoat: 1}),
      bird: plas('#9aa0b0', 0.5), beak: plas('#f0a030', 0.5), cat: Object.fromEntries(['#1c1c22', '#e8843a', '#f4f0e6', '#8a8a94'].map((k) => [k, plas(k, 0.55)])), eye: new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 1.5, 0.5), toneMapped: false}),
      box: new THREE.BoxGeometry(1, 1, 1), rbox: roundedBox(1, 1, 1, 0.12), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 20), sph: new THREE.SphereGeometry(1, 20, 14), plane: new THREE.PlaneGeometry(1, 1),
      beamG: (() => { const g = new THREE.ConeGeometry(2.2, 18, 24, 1, true); g.translate(0, -9, 0); g.rotateX(-Math.PI / 2); return g; })(),
    };
  }, []);
  const i = lineAt(b, s);
  const tgt = useMemo(() => new THREE.Object3D(), []);
  const SUN = V(-0.55, 0.32, -0.75).normalize();
  const lv = (id: string) => winLevel(id, b, s);
  Object.entries(m.lit).forEach(([k, mat]) => { const l = lv(k === 'fam2' || k === 'fam3' ? 'fam' : k); mat.color.setScalar(Math.max(l, 0.0001)); mat.opacity = clamp01(l * 2); mat.visible = l > 0.01; });
  // door: open for Walt's lunch lines, shut, then opened again after the knock
  const doorOpen = i >= 7 && i <= 8 ? 1 : i === 13 ? ramp(s, b.door + 0.25, b.door + 0.75) : i >= 14 ? 1 : 0;
  const waltIn = doorOpen > 0.3;
  // Nora
  const noraLookCam = lookAtTarget(NORA_AT, 0, 1, c.pos, 0.9, 0.5);
  let nAt = NORA_AT, nRot = 0, nPose: Pose = {t: s, blink: ((s + 0.7) % 3.9) < 0.12, mood: 'smile', ...noraLookCam};
  if (i === 2) nPose = {...nPose, mood: s > b.dark2 ? 'worried' : 'smile'};
  if (i === 3 || i === 4 || i === 5) nPose = {...nPose, mood: 'worried', ...lookAtTarget(NORA_AT, 0, 1, V(-7.2, 1.5, 2.1), 1, 0.5)};
  if (i === 7 || i === 8) { nAt = V(0.2, 0, 1.6); nRot = 0.5; nPose = {...nPose, mood: 'smile', ...lookAtTarget(V(0.2, 0, 1.6), 0.5, 1, V(1.4, 1.6, 0.35), 1, 0.5)}; }
  if (i === 9 || i === 10) nPose = {...nPose, mood: 'worried', ...lookAtTarget(NORA_AT, 0, 1, WALT_WIN, 1, 0.75)};
  if (i === 11) nPose = {...nPose, mood: 'worried', tear: ramp(s, b.me - 0.2, b.me + 0.6), ...lookAtTarget(NORA_AT, 0, 1, c.pos, 0.6, 0.4)};
  if (i === 12) { nAt = V(1.6, 0, 1.9); nRot = -0.3; nPose = {...nPose, mood: 'worried', ...lookAtTarget(V(1.6, 0, 1.9), -0.3, 1, V(2.7, 0.3, 0.8), 1, 0.6)}; }
  if (i >= 13 && i <= 16) {
    nAt = V(1.35, 0, 1.45); nRot = Math.PI; const kn = i === 13 && s > b.knocked && s < b.knocked + 0.9;
    nPose = {t: s, blink: false, mood: i >= 15 ? 'grin' : 'worried', ...(i >= 15 ? lookAtTarget(nAt, nRot, 1, WALT_WIN, ramp(s, b.lit, b.lit + 0.5), 0.7) : {}),
      handR: kn ? V(0.18, 1.2 + 0.07 * Math.abs(Math.sin((s - b.knocked) * 22)), -0.5) : undefined};
  }
  if (i >= 17 && i <= 18) { nAt = V(-1.0, 0, 1.9); nRot = Math.PI; nPose = {t: s, blink: false, mood: 'worried', ...lookAtTarget(nAt, nRot, 1, NORA_WIN, 1, 0.75)}; }
  if (i >= 19) { nAt = V(0.5, 0, 1.3); nRot = Math.PI * 0.85; nPose = {t: s, blink: false, mood: 'grin', ...lookAtTarget(nAt, nRot, 1, V(1.4, 1.6, 0.35), 1, 0.6)}; }
  // Walt in the doorway
  const wAt = V(1.4, 0, 0.32);
  const wPose: Pose = {t: s, blink: ((s + 1.9) % 4.3) < 0.12, mood: i === 14 ? 'shock' : i >= 15 ? 'smile' : i === 8 ? 'smile' : 'worried', ...lookAtTarget(wAt, 0, 1.1, i === 7 ? c.pos : V(nAt.x, 1.2, nAt.z), 1, 0.5),
    wave: i === 19 ? ramp(s, b.L[19], b.L[19] + 0.3) : 0, handR: i === 8 ? V(0.3, lerp(1.0, 1.55, ramp(s, b.birds - 0.5, b.birds - 0.2)), 0.35) : i === 7 ? V(0.2, 1.05, 0.4) : undefined};
  // Kai
  const kAt = V(-7.3, 0, 2.0), kRot = 0.75;
  const kPose: Pose = {t: s, blink: ((s + 0.3) % 3.3) < 0.12, mood: i === 16 ? 'worried' : 'smug', ...lookAtTarget(kAt, kRot, 1, i === 16 ? WALT_WIN.clone().setX(0) : V(-0.9, 1.4, 1.7), 1, 0.55)};
  const shadesDown = i === 16 ? ramp(s, b.brighter - 0.4, b.brighter) : 0;
  const pAt = V(8.6, 0, 1.6);
  const pPose: Pose = {t: s, blink: ((s + 2.2) % 4.1) < 0.12, mood: 'grin', wave: i === 6 ? ramp(s, b.pim, b.pim + 0.3) : 0, ...lookAtTarget(pAt, -0.2, 0.92, c.pos, 0.9, 0.5)};
  const beamOn = s > b.light6 - 0.25;
  const beamA = (s - b.light6) * 2.4 - 0.6;
  const stopT = b.stopped;
  return (
    <>
      <color attach="background" args={['#1b2660']} />
      <fog attach="fog" args={['#4a4a80', 30, 110]} />
      <Sky pal={BLUE_HOUR} clouds={[{p: [-30, 24, -110], s: 46, seed: 3}, {p: [40, 30, -120], s: 56, seed: 7}]} cloudTint={0.4} />
      <primitive object={tgt} />
      <hemisphereLight args={['#5a66c0', '#3a2a3a', 0.32]} />
      <directionalLight position={SUN.clone().multiplyScalar(40)} target={tgt} color="#ffb070" intensity={1.6} castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-26} shadow-camera-right={26} shadow-camera-top={20} shadow-camera-bottom={-20} shadow-camera-near={1} shadow-camera-far={120} shadow-bias={-0.0005} />
      {LAMPS.map((x, k) => <pointLight key={'pl' + k} position={[x, 3.3, 3.0]} color="#ffc27a" intensity={10} distance={10} decay={1.6} />)}
      <pointLight position={[-9.1, 4.0, 1.6]} color="#fff6e0" intensity={10} distance={9} decay={1.6} />
      <pointLight position={[6.9, 3.9, 1.6]} color="#ffd8a0" intensity={6} distance={8} decay={1.6} />
      <pointLight position={[0, 6.0, 2.2]} color="#ffd8a0" intensity={Math.min(lv('walt'), 4) * 3.5} distance={14} decay={1.4} />
      <pointLight position={[1.2, 2.3, 1.8]} color="#ffd0a0" intensity={doorOpen * 1.6} distance={4} decay={1.8} />
      <pointLight position={[-0.2, 2.4, 4.6]} color="#ffd8b0" intensity={2.2} distance={6} decay={1.8} />

      {/* ground: sidewalk, curb, road */}
      <mesh material={m.ground} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.6]} receiveShadow><planeGeometry args={[70, 3.4]} /></mesh>
      <mesh geometry={m.box} material={m.curb} position={[0, 0.06, 3.35]} scale={[70, 0.12, 0.25]} receiveShadow />
      <mesh material={m.road} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 9]} receiveShadow><planeGeometry args={[70, 11.5]} /></mesh>
      {Array.from({length: 14}, (_, k) => <mesh key={'ln' + k} geometry={m.box} material={m.line} position={[-32 + k * 5, 0.005, 7.2]} scale={[2.2, 0.01, 0.12]} />)}
      <mesh material={m.ground} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, -12]} receiveShadow><planeGeometry args={[70, 24]} /></mesh>

      {HOUSES.map((h, k) => <group key={'h' + k} position={[h.x, 0, -2]}>
        <mesh geometry={m.houseG[k]} material={m.wall[k]} position={[0, h.h / 2, 0]} castShadow receiveShadow />
        <mesh geometry={m.roofG[k]} material={m.roof[k]} position={[0, h.h, 0]} castShadow />
        {/* door (Nora's swings open on its left hinge) */}
        <group position={[h.door - 0.5, 0, 2.03]} rotation={[0, h.x === 0 ? -doorOpen * 1.7 : 0, 0]}>
          <mesh geometry={m.box} material={m.door} position={[0.5, 1.1, 0]} scale={[1.0, 2.2, 0.08]} castShadow />
        </group>
        {h.x === 0 ? <mesh geometry={m.box} material={m.doorIn} position={[h.door, 1.1, 1.97]} scale={[0.98, 2.18, 0.02]} /> : null}
        {h.wins.map((wn) => <group key={wn.id} position={[wn.x, wn.y, wn.id === 'walt' ? 2.18 : 2.02]}>
          <mesh geometry={m.box} material={m.frame} scale={[wn.w + 0.2, wn.h + 0.2, 0.06]} />
          <mesh geometry={m.box} material={m.glass} position={[0, 0, 0.02]} scale={[wn.w, wn.h, 0.04]} />
          <mesh geometry={m.plane} material={m.lit[wn.id]} position={[0, 0, 0.045]} scale={[wn.w, wn.h, 1]} />
          <mesh geometry={m.box} material={m.frame} position={[0, 0, 0.05]} scale={[0.06, wn.h, 0.03]} />
          <mesh geometry={m.box} material={m.frame} position={[0, 0, 0.05]} scale={[wn.w, 0.06, 0.03]} />
        </group>)}
      </group>)}
      {/* Mrs. Pim's lighthouse beam */}
      {beamOn ? <mesh geometry={m.beamG} material={m.beam} position={[6.9, 3.9, 0.1]} rotation={[0, Math.sin(beamA) * 1.2, 0]} /> : null}
      {LAMPS.map((x, k) => <group key={'l' + k} position={[x, 0, 3.0]}>
        <mesh geometry={m.cyl} material={m.post} position={[0, 1.6, 0]} scale={[0.14, 3.2, 0.14]} castShadow />
        <mesh geometry={m.box} material={m.post} position={[0, 3.25, 0]} scale={[0.5, 0.12, 0.5]} />
        <mesh geometry={m.sph} material={m.bulb} position={[0, 3.55, 0]} scale={0.26} />
      </group>)}

      {/* 14 cats */}
      {CATS.map((ct, k) => { const mt = m.cat[ct.col]; const tl = Math.sin(s * 3 + ct.ph) * 0.5; return <group key={'cat' + k} position={[ct.x, ct.y, ct.z + (ct.y > 3 ? 0 : 0)]} rotation={[0, ct.r, 0]} scale={0.5}>
        <mesh geometry={m.rbox} material={mt} position={[0, 0.28, 0]} scale={[0.34, 0.5, 0.46]} castShadow />
        <group position={[0, 0.62, 0.06]} rotation={[Math.sin(s * 0.9 + ct.ph) * 0.15, Math.sin(s * 0.7 + ct.ph) * 0.4, 0]}>
          <mesh geometry={m.rbox} material={mt} scale={[0.36, 0.3, 0.3]} castShadow />
          {[-1, 1].map((q) => <mesh key={q} material={mt} position={[q * 0.11, 0.2, 0]} scale={[0.07, 0.12, 0.07]}><coneGeometry args={[1, 1, 4]} /></mesh>)}
          {[-1, 1].map((q) => <mesh key={'e' + q} geometry={m.sph} material={m.eye} position={[q * 0.08, 0.03, 0.155]} scale={0.03} />)}
        </group>
        <mesh geometry={m.box} material={mt} position={[0, 0.3, -0.3]} rotation={[0.9, tl, 0]} scale={[0.06, 0.06, 0.4]} />
      </group>; })}

      {/* crusts: a year of them, piled by the door (line 12 on), and three birds */}
      {i >= 12 ? CRUSTS.map((cr, k) => <mesh key={'cr' + k} geometry={m.box} material={m.crust} position={cr.p} rotation={[0, cr.ry, cr.rz]} scale={[0.32, 0.04, 0.05]} castShadow />) : null}
      {i === 8 ? [0, 1, 2, 3].map((k) => { const t0 = b.birds - 0.2 + k * 0.05, u = clamp01((s - t0) / 0.6); return u > 0 ? <mesh key={'fl' + k} geometry={m.box} material={m.crust} position={[lerp(1.75, 2.3 + k * 0.25, u), 1.55 - u * 1.5 + Math.sin(u * Math.PI) * 0.4, lerp(0.75, 1.4 + k * 0.1, u)]} rotation={[u * 6, k, u * 4]} scale={[0.3, 0.04, 0.05]} /> : null; }) : null}
      {i >= 8 && i <= 12 ? [0, 1, 2].map((k) => {
        const land = i === 8 ? ramp(s, b.birds + 0.2 + k * 0.15, b.birds + 0.8 + k * 0.15) : 1;
        const bx = 2.4 + k * 0.35, bz = 1.3 + (k % 2) * 0.3, hop = Math.abs(Math.sin(s * 5 + k * 2)) * 0.08 * land;
        return <group key={'b' + k} position={[lerp(bx + 2, bx, land), lerp(3.5, 0.0, land) + hop + (i >= 12 ? 0.55 : 0), bz]} rotation={[0, -1.2 + k, 0]} scale={0.55}>
          <mesh geometry={m.rbox} material={m.bird} position={[0, 0.2, 0]} scale={[0.22, 0.2, 0.34]} castShadow />
          <mesh geometry={m.rbox} material={m.bird} position={[0, 0.38, 0.14]} scale={[0.16, 0.16, 0.16]} />
          <mesh geometry={m.box} material={m.beak} position={[0, 0.37, 0.25]} scale={[0.05, 0.04, 0.08]} />
          {[-1, 1].map((q) => <mesh key={q} geometry={m.box} material={m.bird} position={[q * 0.13, 0.24, 0]} rotation={[0, 0, q * (land < 1 ? Math.sin(s * 40) * 0.9 : 0.1)]} scale={[0.04, 0.14, 0.26]} />)}
        </group>;
      }) : null}

      {/* the Window Walk */}
      {WALKERS.map((e) => {
        const sEff = s < stopT ? s : stopT + 0.35 * (1 - Math.exp(-(s - stopT) / 0.35));
        const x = wrap(e.x0 + e.dir * e.v * sEff), at = V(x, 0, e.lane);
        const moving = s < stopT ? 1 : Math.exp(-(s - stopT) / 0.25);
        const near = clamp01(1 - Math.abs(x) / 6);
        const lookUp = ramp(s, b.lit + 0.15 + e.i * 0.02, b.lit + 0.7 + e.i * 0.02);
        const target = lookUp > 0 ? WALT_WIN : NORA_WIN;
        const rotY = e.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        const rotFinal = lerp(rotY, rotY * 0.25 + Math.PI * (e.dir > 0 ? 0.05 : -0.05) + Math.PI, lookUp * 0.55);
        const lk = lookAtTarget(at, rotFinal, e.sc, target, Math.max(near * (i >= 3 ? 1 : 0.5), lookUp), 0.5);
        return <Blocky key={'w' + e.i} at={at} rotY={rotFinal} scale={e.sc} kit={walkKits[e.i]}
          pose={{t: s, walk: sEff * 6.5 * e.v + e.ph, walkAmt: 0.8 * moving, blink: ((s + e.ph) % 3.7) < 0.12, mood: lookUp > 0.5 ? 'shock' : e.i % 3 ? 'smile' : 'worried', ...lk}} />;
      })}

      <Blocky at={nAt} rotY={nRot} kit={kN} pose={nPose} />
      {waltIn ? <Blocky at={wAt} rotY={0} kit={kW} scale={1.1} pose={wPose}
        hand={i === 7 ? <group rotation={[0, 0, 0]}><mesh geometry={m.rbox} material={m.bread} scale={[0.26, 0.06, 0.26]} /><mesh geometry={m.box} material={m.jam} position={[0, 0.035, 0]} scale={[0.22, 0.015, 0.22]} /></group> : null} /> : null}
      <Blocky at={kAt} rotY={kRot} kit={kK} pose={kPose}
        head={<group position={[0, 0.02 - shadesDown * 0.035, 0.205]}>
          <mesh geometry={m.box} material={m.shades} scale={[0.4, 0.035, 0.02]} />
          {[-1, 1].map((q) => <mesh key={q} geometry={m.rbox} material={m.lens} position={[q * 0.1, -0.03, 0.005]} scale={[0.15, 0.1, 0.03]} />)}
        </group>} />
      <Blocky at={pAt} rotY={-0.2} kit={kP} scale={0.92} pose={pPose} />
    </>
  );
};

// ───────────────────────── overlays ─────────────────────────
const stroke = (px: number) => ({WebkitTextStroke: `${px}px #0b0b10`, paintOrder: 'stroke fill' as const});
const WHO_COL: Record<string, string> = {nora: '#ffffff', walt: '#ffd27a', kai: '#9af08a'};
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

export const DarkWindow: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const f = useCurrentFrame();
  const s = f / FPS;
  const b = useMemo(() => beatsDW(ep, timing), [ep, timing]);
  const c = shot(b, s);
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: b.L, lineEnds: b.E, events: [], hits: [], end: b.end});
  const cap = caps.find((x) => s >= x.start && s < x.end) ?? null;
  const capWho = cap ? (ep.lines as unknown as {who: string}[])[b.L.findIndex((a, k) => cap.start >= a - 0.05 && cap.start < (b.E[k] ?? 1e9) + 0.05)]?.who ?? 'nora' : 'nora';
  const capSize = cap ? Math.min(cap.hot ? 112 : 104, 860 / (Math.max(...cap.text.split(' ').map((x) => x.length)) * 0.68)) : 0;
  // foley: sparse and soft, one sound per story beat
  const sfx: [string, number, number][] = [
    ['pop', b.lights, 0.3], ['shine', b.glows, 0.18], ['shine', b.sung, 0.18], ['whoosh', b.light6 - 0.1, 0.25],
    ['pop', b.birds + 0.1, 0.22], ['crime-heart', b.dark10 + 0.05, 0.3], ['knock', b.knocked + 0.02, 0.55], ['creak', b.door + 0.25, 0.3],
    ['powerup', b.lit - 0.05, 0.3], ['crime-heart', b.lit + 0.2, 0.3], ['zap', b.flick + 0.1, 0.14],
  ];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
        <Rig c={c} s={s} />
        <Scene b={b} s={s} c={c} />
        <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: 0.92, sat: 1.2, tint: [1.0, 0.97, 1.06], vig: 0.36, bloom: 0.9, grain: 0.02, ao: 0.6}} />
      </ThreeCanvas>
      <Tag s={s} at={b.nora - 0.1} name="NORA" sub="DARK WINDOW" col="#d8a820" />
      <Tag s={s} at={b.L[4] + 0.1} name="KAI" sub="VERY LOVED" col="#3aa85a" />
      <Tag s={s} at={b.pim - 0.1} name="MRS. PIM" sub="14 CATS" col="#8a5ab8" />
      <Tag s={s} at={b.walt7 - 0.1} name="UNCLE WALT" sub="SAYS LITTLE" col="#7a5a3a" />
      {cap ? (
        <div style={{position: 'absolute', top: 270, left: 140, width: 800, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 0.95, color: cap.hot ? '#ffd23a' : WHO_COL[capWho] ?? '#fff',
          ...stroke(Math.round(capSize * 0.12)), textShadow: '0 7px 0 rgba(0,0,0,.5)', transform: `scale(${0.6 + 0.4 * spring({frame: f - Math.round(cap.start * FPS) + (cap.start === 0 ? 20 : 0), fps: FPS, config: {damping: 10, stiffness: 260}})})`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {s > b.cut ? <div style={{position: 'absolute', inset: 0, background: '#000', opacity: clamp01((s - b.cut) / 0.25)}} /> : null}
      {timing.lines.map((ln, k) => <Sequence key={k} from={Math.round(b.L[k] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {sfx.map(([file, t, v], k) => <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
      <Audio src={staticFile('sfx/ambience.wav')} loop volume={(fr) => { const t = fr / FPS; return 0.08 * clamp01(t / 0.6) * clamp01((b.end - t) / 0.3); }} />
    </AbsoluteFill>
  );
};
