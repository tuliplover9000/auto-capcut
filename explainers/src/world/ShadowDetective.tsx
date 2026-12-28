// "In This World" #2: The Shadow Detective. Blocky cast, four voices (Ivy chipmunk / Grandpa / Max / Bruno), no music.
// Rule: your shadow acts out whatever you want most. Shadows are cast on the WALL behind each person (light from the front).
// Fair-play clue: in the first bakery wide shot every shadow moves except one, Biscuit's, under the right-hand table.
// Biscuit is Kenney's Cube Pets dog (CC0). Audio-first: every beat is pinned to a WORD. Everything is a pure function of time.
import React, {useEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {GLTF, GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, cancelRender, continueRender, delayRender, spring, staticFile, useCurrentFrame} from 'remotion';
import {H, Outfit, Pose, SKY, Sky, SunnyPost, V, W, canvasTex, clamp01, easeOut, hash, lerp, smoother, std, useSkyEnv} from '../sunny/engine';
import {Blocky as Hero, useBlockyKit as useHeroKit} from './blocky';
import {Rig, Shot, glowTex, heavy} from '../jobs/JobFightTest';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, buildPlan} from '../story/timeline';

const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
const kick = (x: number, at: number, rate = 9) => (x < at ? 0 : Math.exp(-(x - at) * rate));
const WALL = -3;
type Kit = ReturnType<typeof useHeroKit>;

// ───────────────────────── cast ─────────────────────────
const IVY: Outfit = {coat: '#c9924a', hat: '#c9924a', trim: '#7a4a24', boots: '#4a3428', skin: '#f1d2b6', bare: true, hair: '#c8502a', hairStyle: 'pigtails'};
const GRAMPS: Outfit = {coat: '#f6f2ea', hat: '#f6f2ea', trim: '#e86a8a', boots: '#4a5a8a', skin: '#f1d2b6', bare: true, hair: '#dcdad4', beard: '#e8e6e0'};
const MAX: Outfit = {coat: '#2a2c36', hat: '#2a2c36', trim: '#d8b04a', boots: '#1a1a20', skin: '#f6dcc4', bare: true, hair: '#e8c060'};
const BRUNO: Outfit = {coat: '#e8843a', hat: '#e8843a', trim: '#fff4e0', boots: '#5a3a22', skin: '#c98d62', bare: true, beard: '#3a2414'};
const SAM: Outfit = {coat: '#3aa8c8', hat: '#3aa8c8', trim: '#ffffff', boots: '#2a3a5a', skin: '#8d5a3b', bare: true, hair: '#1a0f0a', hairStyle: 'mop'};
const DIET: Outfit = {coat: '#5a9a4a', hat: '#5a9a4a', trim: '#ffffff', boots: '#3a3a44', skin: '#f1d2b6', bare: true, hair: '#4a3020', beard: '#4a3020'};
const KID: Outfit = {coat: '#f2b33a', hat: '#f2b33a', trim: '#ffffff', boots: '#6a4a2a', skin: '#e8b48e', bare: true, hair: '#8a4a22', hairStyle: 'mop'};
const MOM: Outfit = {coat: '#a77bd0', hat: '#a77bd0', trim: '#ffffff', boots: '#4a3a5a', skin: '#e8b48e', bare: true, hair: '#8a4a22', hairStyle: 'bun'};
const FOLK: Outfit[] = [
  {coat: '#c8463a', hat: '#c8463a', trim: '#fff', boots: '#333', skin: '#f1d2b6', bare: true, hair: '#2a1a10'},
  {coat: '#3a6ab0', hat: '#3a6ab0', trim: '#fff', boots: '#333', skin: '#8d5a3b', bare: true, hair: '#1a0f0a', hairStyle: 'bun'},
  {coat: '#7a4a9a', hat: '#7a4a9a', trim: '#fff', boots: '#333', skin: '#c98d62', bare: true, beard: '#1a0f0a'},
  {coat: '#2f8f8a', hat: '#2f8f8a', trim: '#fff', boots: '#333', skin: '#f6dcc4', bare: true, hair: '#c0622a', hairStyle: 'pigtails'},
  {coat: '#e0a030', hat: '#e0a030', trim: '#fff', boots: '#333', skin: '#f1d7bf', bare: true, hair: '#e4e2dc', hairStyle: 'bun'},
];

// ───────────────────────── beats ─────────────────────────
export const beatsS = (ep: StoryEpisode, t: Timing) => {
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
    run: w(1, 'nobody'), ivy: w(2, 'Ivy'), sam3: E[2] - 0.15, swoon: E[2] + 0.3,
    dis: w(4, 'disappeared'), maxTag: w(7, 'Max'), bruno8: w(8, 'Bruno'), look8: w(8, 'Look'),
    first12: w(12, 'first'), biscuit: w(16, 'Biscuit'), frost: w(16, 'Frosting'), bigger: w(17, 'bigger'),
    stopped: w(18, 'stopped'), sam19: w(19, 'Sam'), held: w(19, 'held'), reopen: w(20, 'reopened'),
    cut: E[20] + 0.45, end: E[20] + 0.75,
  };
};
type B = ReturnType<typeof beatsS>;
export const shadowDetectiveFrames = (ep: StoryEpisode, t: Timing) => Math.ceil(beatsS(ep, t).end * FPS);
const lineAt = (b: B, s: number) => { let i = 0; while (i + 1 < b.L.length && s >= b.L[i + 1] - 0.04) i++; return i; };
const inBakery = (i: number) => i >= 4 && i <= 12 || i >= 14 && i <= 18;

// ───────────────────────── shapes (the props shadows hold: flat, so 2D) ─────────────────────────
const shape = (f: (s: THREE.Shape) => void) => { const s = new THREE.Shape(); f(s); return new THREE.ShapeGeometry(s, 10); };
const circ = (s: THREE.Shape | THREE.Path, x: number, y: number, r: number) => s.absarc(x, y, r, 0, Math.PI * 2, false);
const SHAPES = () => ({
  heart: shape((s) => { s.moveTo(0, -0.5); s.bezierCurveTo(-0.15, -0.3, -0.55, -0.1, -0.5, 0.18); s.bezierCurveTo(-0.45, 0.48, -0.08, 0.5, 0, 0.22); s.bezierCurveTo(0.08, 0.5, 0.45, 0.48, 0.5, 0.18); s.bezierCurveTo(0.55, -0.1, 0.15, -0.3, 0, -0.5); }),
  burger: shape((s) => { s.moveTo(-0.5, -0.05); s.quadraticCurveTo(-0.5, 0.45, 0, 0.45); s.quadraticCurveTo(0.5, 0.45, 0.5, -0.05); s.lineTo(0.56, -0.1); s.lineTo(0.5, -0.16); s.lineTo(0.5, -0.3); s.quadraticCurveTo(0.5, -0.42, 0.38, -0.42); s.lineTo(-0.38, -0.42); s.quadraticCurveTo(-0.5, -0.42, -0.5, -0.3); s.lineTo(-0.5, -0.16); s.lineTo(-0.56, -0.1); s.closePath(); }),
  cake: shape((s) => { s.moveTo(-0.6, 0); s.lineTo(0.6, 0); s.lineTo(0.6, 0.32); s.lineTo(0.44, 0.32); s.lineTo(0.44, 0.6); s.lineTo(0.27, 0.6); s.lineTo(0.27, 0.86); s.lineTo(0.05, 0.86); s.lineTo(0.05, 1.04); s.lineTo(-0.05, 1.04); s.lineTo(-0.05, 0.86); s.lineTo(-0.27, 0.86); s.lineTo(-0.27, 0.6); s.lineTo(-0.44, 0.6); s.lineTo(-0.44, 0.32); s.lineTo(-0.6, 0.32); s.closePath(); }),
  trophy: shape((s) => { s.moveTo(-0.22, 0); s.lineTo(0.22, 0); s.lineTo(0.22, 0.07); s.lineTo(0.07, 0.1); s.lineTo(0.06, 0.3); s.quadraticCurveTo(0.3, 0.36, 0.32, 0.72); s.lineTo(0.42, 0.72); s.quadraticCurveTo(0.46, 0.52, 0.3, 0.46); s.lineTo(0.31, 0.42); s.quadraticCurveTo(0.54, 0.5, 0.5, 0.8); s.lineTo(-0.5, 0.8); s.quadraticCurveTo(-0.54, 0.5, -0.31, 0.42); s.lineTo(-0.3, 0.46); s.quadraticCurveTo(-0.46, 0.52, -0.42, 0.72); s.lineTo(-0.32, 0.72); s.quadraticCurveTo(-0.3, 0.36, -0.06, 0.3); s.lineTo(-0.07, 0.1); s.lineTo(-0.22, 0.07); s.closePath(); }),
  cone: shape((s) => { s.moveTo(0, -0.6); s.lineTo(0.2, 0); s.quadraticCurveTo(0.3, 0.34, 0, 0.4); s.quadraticCurveTo(-0.3, 0.34, -0.2, 0); s.closePath(); }),
  barbell: new THREE.ShapeGeometry([-0.8, -0.66, 0.66, 0.8].map((x) => { const h = Math.abs(x) > 0.7 ? 0.22 : 0.3; const p = new THREE.Shape(); p.moveTo(x - 0.06, -h); p.lineTo(x + 0.06, -h); p.lineTo(x + 0.06, h); p.lineTo(x - 0.06, h); p.closePath(); return p; }).concat([(() => { const b = new THREE.Shape(); b.moveTo(-0.92, -0.035); b.lineTo(0.92, -0.035); b.lineTo(0.92, 0.035); b.lineTo(-0.92, 0.035); b.closePath(); return b; })()])),
  plate: shape((s) => { circ(s, 0, 0, 0.5); }),
  drop: shape((s) => { s.moveTo(0, 0.5); s.quadraticCurveTo(0.35, -0.1, 0, -0.4); s.quadraticCurveTo(-0.35, -0.1, 0, 0.5); }),
  lens: shape((s) => { circ(s, 0, 0.32, 0.26); const h = new THREE.Path(); circ(h, 0, 0.32, 0.18); s.holes.push(h); }),
  handle: shape((s) => { s.moveTo(-0.04, -0.3); s.lineTo(0.04, -0.3); s.lineTo(0.04, 0.08); s.lineTo(-0.04, 0.08); s.closePath(); }),
});
type Shapes = ReturnType<typeof SHAPES>;

// ───────────────────────── GLB (Kenney Cube Pets) ─────────────────────────
const useGLB = (url: string) => {
  const [g, setG] = useState<GLTF | null>(null);
  const [h] = useState(() => delayRender('glb ' + url));
  useEffect(() => { new GLTFLoader().load(url, (x) => { setG(x); continueRender(h); }, undefined, (e) => cancelRender(e)); }, [url, h]);
  return g;
};
const usePet = (g: GLTF | null, shade: THREE.Material | null, frosting: boolean) => useMemo(() => {
  if (!g) return null;
  const obj = g.scene.clone(true);
  obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = !shade; m.receiveShadow = !shade; if (shade) m.material = shade; } });
  if (frosting) {
    const body = obj.getObjectByName('body');
    const fm = shade ?? std('#fff2f6', {roughness: 0.35});
    const pink = shade ?? std('#ff8fb4', {roughness: 0.4});
    const grp = new THREE.Group(); grp.position.set(0, 0.42, 0.9);
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), fm); a.scale.set(1.25, 0.8, 0.7);
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), pink); c.position.set(0.06, 0.1, 0.03);
    grp.add(a, c); body?.add(grp);
  }
  return {obj, mixer: new THREE.AnimationMixer(obj), clips: Object.fromEntries(g.animations.map((a) => [a.name, a]))};
}, [g, shade, frosting]);
type PetT = NonNullable<ReturnType<typeof usePet>>;
const posePet = (p: PetT, clip: string, t: number) => {
  const c = p.clips[clip] ?? p.clips.static;
  p.mixer.stopAllAction();
  const a = p.mixer.clipAction(c); a.reset(); a.play();
  p.mixer.setTime(Math.max(0, t) % c.duration);
};

// ───────────────────────── staging ─────────────────────────
type ShadeSpec = {pose?: Pose; dx?: number; y?: number; tilt?: number; rotY?: number; k?: number; props?: React.ReactNode; hide?: boolean};
type Person = {id: string; kit: Kit; p: THREE.Vector3; rot: number; sc: number; pose: Pose; hat?: string; hand?: string; shade: ShadeSpec};
type Kits = Record<string, Kit> & {folk: Kit[]};
const blinkAt = (s: number, k: number) => ((s + k * 1.7) % 3.9) < 0.11;
// where a figure's right hand actually ends up when aimed at target (body-local, unscaled): props go there
const SH_R = V(1.5 * 0.325, 4 * 0.325 - 0.3 * 0.325, 0), SH_L = V(-1.5 * 0.325, 4 * 0.325 - 0.3 * 0.325, 0);
const handAt = (tgt: THREE.Vector3, right = true) => { const sh = right ? SH_R : SH_L; return sh.clone().add(tgt.clone().sub(sh).normalize().multiplyScalar(1.5 * 0.325)); };

const cast = (b: B, s: number, K: Kits, G: Shapes, SM: THREE.Material): Person[] => {
  const i = lineAt(b, s), out: Person[] = [];
  const P = (id: string, kit: Kit, p: THREE.Vector3, rot: number, sc: number, pose: Pose, shade: ShadeSpec = {}, x: Partial<Person> = {}) => out.push({id, kit, p, rot, sc, pose: {blink: blinkAt(s, id.length), ...pose}, shade, ...x});
  const prop = (key: string, g: THREE.BufferGeometry, at: THREE.Vector3, sc: number, rot = 0) => <mesh key={key} geometry={g} material={SM} position={at} scale={sc} rotation={[0, 0, rot]} />;
  // shadow behaviours
  const eatPose = (rate: number, hold: THREE.Vector3): {pose: Pose; bite: number} => { const bite = 0.5 + 0.5 * Math.sin(s * rate); return {pose: {mood: 'grin', handR: V(0.1, 1.38 + 0.08 * bite, 0.62 - 0.12 * bite), handL: hold, nod: -0.06 * bite, look: 0}, bite}; };
  const prof = (v: THREE.Vector3) => V(v.z, v.y, 0.4); // body-local -> shadow plane, for a figure turned side-on (rotY = PI/2)
  const cry: Pose = {mood: 'worried', nod: 0.38, lean: 0.12, look: 0.12 * Math.sin(s * 22), handL: V(-0.1, 1.42 + 0.03 * Math.sin(s * 20), 0.32), handR: V(0.1, 1.42 + 0.03 * Math.sin(s * 20 + 1), 0.32)};
  const tears = (k: string) => Array.from({length: 4}, (_, n) => { const t = (s * 1.6 + n / 4) % 1; return prop(k + 'tr' + n, G.drop, V((n % 2 ? 1 : -1) * (0.25 + 0.55 * t), 1.5 + 0.35 * t - 1.1 * t * t, 0.4), 0.13 * (1 - t * 0.4)); });
  const dance = (k: number): Pose => ({mood: 'grin', walk: s * 9 + k, walkAmt: 1, armsUp: 0.6 + 0.4 * Math.sin(s * 9 + k), lean: 0.12 * Math.sin(s * 4.5 + k), look: 0.4 * Math.sin(s * 4.5 + k)});
  const swoonPose = (k: number): Pose => ({mood: 'smile', lean: -0.22 * k, nod: -0.25 * k, look: 0.35 * k, handL: V(-0.06, lerp(0.8, 1.36, k), lerp(0.1, 0.3, k)), handR: V(0.06, lerp(0.8, 1.36, k), lerp(0.1, 0.3, k))});
  const hearts = (key: string, k: number, n = 4) => k <= 0 ? [] : Array.from({length: n}, (_, j) => { const t = (s * 0.7 + j / n) % 1; return prop(key + 'h' + j, G.heart, V(0.15 + 0.5 * Math.sin(j * 2.4 + s), 1.75 + 1.0 * t, 0.4), 0.24 * k * Math.sin(Math.PI * t) + 0.02); });
  const trophyAt = (key: string, up: number) => { const hp = handAt(V(0.3, lerp(1.0, 2.2, up), 0.1)); return prop(key, G.trophy, hp.clone().add(V(-0.02, 0.02, 0.4)), 0.42); };
  const lensFor = (key: string, tgt: THREE.Vector3) => { const hp = handAt(tgt); return [prop(key + 'l', G.lens, hp.clone().add(V(0, -0.02, 0.4)), 0.5), prop(key + 'hd', G.handle, hp.clone().add(V(0, 0.06, 0.4)), 0.5)]; };

  const ivyLens = V(0.12, 1.5, 0.55);
  if (i === 0) {
    const e = eatPose(13, V(-0.3, 1.0, 0.2));
    const hp = handAt(e.pose.handR!);
    P('diet', K.diet, V(-24, 0, -1.7), 0.15, 1, {mood: 'worried', handR: V(0.18, 1.0, 0.42), look: -0.15, nod: 0.12}, {pose: e.pose, rotY: Math.PI / 2, props: [prop('bg', G.burger, prof(hp).add(V(0.16, 0.02, 0)), 0.42)]}, {hand: 'bowl'});
  }
  if (i === 1) {
    const r = ramp(s, b.run, b.run + 0.95);
    P('kid', K.kid, V(-16.3, 0, -1.6), 0.1, 0.7, {mood: 'grin', handL: V(-0.45, 0.85, 0.1)}, {pose: {mood: 'shock', walk: s * 15, walkAmt: r > 0.01 ? 1 : 0, armsUp: 0.15}, rotY: r > 0.01 ? Math.PI / 2 : 0, dx: 0.42 + 6 * r * r, y: 0.08 * Math.abs(Math.sin(s * 15)) * (r > 0.01 ? 1 : 0)});
    P('mom', K.mom, V(-15.55, 0, -1.55), -0.15, 1, {mood: 'smile', handR: V(0.4, 0.75, 0.1)}, {dx: 0.42});
  }
  if (i === 2 || i === 3) {
    const sw = ramp(s, b.swoon, b.swoon + 0.35);
    const samX = lerp(-5.2, -10.8, ramp(s, b.sam3, b.L[3] + 0.4));
    const ivyPose: Pose = {mood: 'smile', handR: ivyLens, look: s > b.sam3 && s < b.L[3] + 0.6 ? -0.35 * Math.sin(Math.PI * clamp01((s - b.sam3) / 1.4)) : 0};
    P('ivy', K.ivy, V(-8, 0, -1.7), 0.12, 0.78, ivyPose, {pose: sw > 0 ? swoonPose(sw) : ivyPose, props: sw > 0 ? hearts('iv', sw) : lensFor('iv', ivyLens), dx: 0.55, tilt: -0.12 * sw}, {hat: 'cap', hand: sw > 0 ? undefined : 'lens'});
    if (s > b.sam3 - 0.1 && s < b.L[3] + 0.5) P('sam', K.sam, V(samX, 0, -0.55), -Math.PI / 2, 0.8, {mood: 'smile', walk: s * 9, walkAmt: 1}, {dx: 0.9});
  }
  if (inBakery(i)) {
    // Grandpa: his shadow cries until Biscuit is found
    if (i <= 15 || i === 17) {
      const gp = i === 17 ? V(101.2, 0, -1.6) : V(99.6, 0, -1.8);
      const gpose: Pose = i === 17 ? {mood: s > b.bigger ? 'shock' : 'worried', lean: 0.35, nod: 0.25, handL: V(-0.35, 0.95, 0.15), handR: V(0.35, 0.95, 0.15)} : {mood: 'worried', nod: i === 5 ? 0.05 : 0.15, handL: V(-0.12, 1.0, 0.35), handR: V(0.12, 1.0, 0.35)};
      const stillCry = i !== 17 || s < b.L[17] + 0.4;
      P('gramps', K.gramps, gp, i === 17 ? 0.95 : 0.05, 1, gpose, {pose: stillCry ? cry : gpose, props: stillCry ? tears('gp') : null, dx: 0.32}, {hat: 'chef'});
    }
    // Ivy, the detective
    if (i === 4 || i === 6 || i === 11 || i === 14 || i === 15) {
      const pose: Pose = i === 11 ? {mood: 'smug', handR: V(0.22, 1.55, 0.25), look: 0.1} : {mood: 'smile', handR: ivyLens, look: i === 4 ? 0.3 : 0};
      P('ivy', K.ivy, V(98.2, 0, -0.8), i === 11 ? 0.5 : 0.35, 0.78, pose, {dx: 0.45, props: i === 11 ? null : lensFor('iv', ivyLens)}, {hat: 'cap', hand: i === 11 ? undefined : 'lens'});
    }
    // Max, the rival: in through the right-hand door
    if (i >= 7 && i <= 12) {
      const walkIn = ramp(s, b.L[7] - 0.1, b.L[7] + 0.9);
      const leave = i === 12 ? ramp(s, b.first12 - 0.2, b.E[12] + 0.3) : 0;
      const p = V(lerp(105.0, 104.0, walkIn) + 1.6 * leave, 0, lerp(-2.7, -1.0, walkIn));
      const pointing = i === 8 && s > b.bruno8 - 0.6;
      const pose: Pose = {mood: i === 12 ? 'smug' : 'smug', walk: s * 9, walkAmt: (walkIn > 0.02 && walkIn < 0.98) || (leave > 0.02 && leave < 0.98) ? 1 : 0, handR: pointing ? V(1.2, 1.25, 0.6) : V(0.2, 0.75, 0.05), handL: V(-0.22, 0.75, 0.05)};
      const sp: Pose = i >= 12 ? dance(0) : {mood: 'grin', armsUp: 0, handR: V(0.3, lerp(1.0, 2.2, 0.85 + 0.15 * Math.sin(s * 3)), 0.1), handL: V(-0.25, 1.0, 0.2)};
      P('max', K.max, p, i === 12 && leave > 0.02 ? Math.PI / 2 : -0.5 + 0.2 * walkIn, 0.82, pose, {pose: sp, dx: 0.4, props: i >= 12 ? null : [trophyAt('tr', 0.85 + 0.15 * Math.sin(s * 3))]}, {hat: 'fedora'});
    }
    // Bruno, the big sleepy baker, eating cake in his shadow only
    if (i >= 8 && i <= 11) {
      const e = eatPose(9, V(-0.25, 0.95, 0.6));
      const hp = handAt(e.pose.handR!), hl = handAt(e.pose.handL!, false);
      P('bruno', K.bruno, V(96.6, 0, -1.7), 0.3, 1.12, {mood: i === 10 ? 'grin' : 'smile', blink: Math.sin(s * 1.3) > 0.85, armsUp: i === 10 ? 0.25 * ramp(s, b.L[10] + 0.3, b.L[10] + 0.7) : 0},
        {pose: e.pose, rotY: Math.PI / 2, props: [prop('bc', G.cake, prof(hl).add(V(0.42, -0.2, 0)), 0.8), prop('bf', G.plate, prof(hp).add(V(0.08, 0, 0)), 0.13 + 0.03 * e.bite)]}, {hat: 'baker'});
    }
    // Max at the door, his victory dance stops
    if (i === 18) {
      const st = ramp(s, b.stopped, b.stopped + 0.35);
      const sulk: Pose = {mood: 'worried', nod: 0.5, lean: 0.3, handL: V(-0.3, 0.6, 0.1), handR: V(0.3, 0.6, 0.1)};
      P('max', K.max, V(104.6, 0, -2.3), -0.4, 0.82, {mood: s > b.stopped ? 'angry' : 'smug', handL: V(-0.22, 0.75, 0.05)}, {pose: st > 0.5 ? sulk : dance(0), dx: 0.8, y: -0.25 * st}, {hat: 'fedora'});
      P('ivy', K.ivy, V(102.8, 0, 0.55), -0.6, 0.78, {mood: 'smug', handR: ivyLens, look: 0.2}, {hide: true}, {hat: 'cap', hand: 'lens'});
      P('gramps', K.gramps, V(101.4, 0, -1.6), 0.6, 1, {mood: 'grin', lean: 0.2}, {pose: {mood: 'grin', armsUp: 0.8 + 0.2 * Math.sin(s * 8)}, dx: 0.32}, {hat: 'chef'});
    }
    if (i === 16) P('gramps', K.gramps, V(99.6, 0, -1.8), 0.05, 1, {mood: 'shock', nod: -0.05}, {pose: cry, props: tears('gp'), dx: 0.32}, {hat: 'chef'});
  }
  if (i === 13) {
    // every shadow in town is moving
    const xs = [-9.5, -5, -0.5, 4, 8.5];
    xs.forEach((x, n) => {
      const kit = K.folk[n];
      const normal: Pose = {mood: 'smile', look: 0.2 * Math.sin(s + n), handR: n === 2 ? V(0.15, 1.1, 0.4) : undefined};
      const sp: ShadeSpec[] = [
        {pose: dance(n)},
        {pose: {mood: 'grin', armsUp: 1, lean: 0}, tilt: -1.35, y: 0.9 + 0.1 * Math.sin(s * 3), dx: 0.9},
        {pose: {mood: 'grin', armsUp: 0.55 + 0.45 * Math.sin(s * 6)}, props: [prop('bb', G.barbell, V(0, 1.85 + 0.35 * Math.sin(s * 6), 0.4), 0.5)]},
        {pose: {mood: 'smile', blink: true, armsUp: 0.9}, tilt: 1.5, y: 0.3, dx: 1.3},
        (() => { const e = eatPose(10, V(-0.3, 1.0, 0.2)); const hp = handAt(e.pose.handR!); return {pose: e.pose, rotY: Math.PI / 2, props: [prop('ic', G.cone, prof(hp).add(V(0.12, 0.12, 0)), 0.5)]}; })(),
      ];
      P('f' + n, kit, V(x, 0, -1.8 + 0.25 * hash(n, 2)), (hash(n, 4) - 0.5) * 0.4, 0.95, normal, {dx: 0.45, ...sp[n]});
    });
  }
  if (i >= 19) {
    const arrive = ramp(s, b.L[19] - 0.2, b.sam19 + 0.55);
    const hold = ramp(s, b.held - 0.35, b.held + 0.05);
    const swing = 0.08 * Math.sin(s * 5) * hold;
    const ivyP: Pose = {mood: i === 20 ? (s > b.reopen ? 'grin' : 'shock') : s > b.held ? 'shock' : 'smile', handR: ivyLens, look: i === 20 ? 0 : 0.25 * arrive, blink: false};
    P('ivy', K.ivy, V(-1.0, 0, -0.7), 0.35, 0.78, ivyP,
      {pose: {mood: 'smile', handR: V(lerp(0.3, 0.62, hold), lerp(0.75, 0.82 + swing, hold), 0.08), lean: -0.06 * hold, look: 0.3 * hold}, props: [...hearts('iv', i === 20 ? 1 : hold * 0.7, 3), ...(hold < 0.5 ? lensFor('iv', ivyLens) : [])], dx: 1.9}, {hat: 'cap', hand: 'lens'});
    P('sam', K.sam, V(lerp(3.0, 0.05, arrive), 0, -0.7), arrive < 0.98 ? -Math.PI / 2 : -0.1, 0.8, {mood: 'smile', walk: s * 9, walkAmt: arrive > 0.02 && arrive < 0.98 ? 1 : 0, look: -0.15},
      {pose: {mood: 'smile', walk: s * 9, walkAmt: arrive > 0.02 && arrive < 0.98 ? 1 : 0, handL: hold > 0 ? V(lerp(-0.3, -0.62, hold), lerp(0.75, 0.82 + swing, hold), 0.08) : undefined, look: -0.3 * hold}, rotY: arrive < 0.98 ? -Math.PI / 2 : 0, dx: 1.9});
  }
  return out;
};

// ───────────────────────── cameras ─────────────────────────
const sh = (pos: THREE.Vector3, look: THREE.Vector3, fov: number, x: Partial<Shot> = {}): Shot => ({pos, look, fov, focus: pos.distanceTo(look), coc: 2.0, ...x});
const shot = (b: B, s: number): Shot => {
  const i = lineAt(b, s), a = b.L[i], e = i + 1 < b.L.length ? b.L[i + 1] : b.end, u = clamp01((s - a) / (e - a));
  switch (i) {
    case 0: return sh(V(-23.15, 1.3, lerp(4.5, 3.9, u)), V(-23.55, 1.2, -2.4), 40);
    case 1: return sh(V(lerp(-15.7, -14.9, u), 1.15, 4.6), V(lerp(-15.7, -14.9, u), 1.05, -2.4), 40);
    case 2: return sh(V(-7.6, 1.02, lerp(3.4, 3.0, u)), V(-7.65, 0.98, -2.5), 40);
    case 3: { const k = ramp(s, b.L[3] - 0.6, b.L[3] + 0.4); return sh(V(lerp(-7.6, -7.25, k), lerp(1.02, 1.15, k), lerp(3.0, 1.7, k)), V(lerp(-7.65, -7.35, k), lerp(0.98, 1.05, k), -2.6), 40); }
    case 4: case 14: { const k = i === 14 ? smoother(u) : 0; return sh(V(lerp(100.6, 101.9, k), lerp(2.2, 1.1, k), lerp(lerp(8.6, 8.0, u), 3.6, k)), V(lerp(100.6, 102.3, k), lerp(0.95, 0.6, k), -2.2), 50); }
    case 5: return sh(V(99.95, 1.45, lerp(2.9, 2.5, u)), V(99.8, 1.4, -2.5), 40);
    case 6: return sh(V(100.75, 1.5, lerp(1.3, 0.9, u)), V(100.35, 1.45, -3), 38);
    case 7: return sh(V(lerp(103.0, 103.3, u), 1.25, 3.4), V(104.4, 1.2, -2.0), 42);
    case 8: return s < b.bruno8 - 0.1 ? sh(V(102.6, 1.25, 2.4), V(104.0, 1.15, -1.4), 42) : sh(V(97.75, 1.45, lerp(3.4, 3.1, ramp(s, b.bruno8, b.E[8]))), V(97.55, 1.45, -2.5), 44);
    case 9: case 10: return sh(V(97.75, 1.5, i === 9 ? lerp(3.1, 2.8, u) : 3.3), V(97.6, 1.45, -2.5), 44);
    case 11: return sh(V(lerp(97.4, 97.6, u), 1.0, 1.7), V(98.0, 1.05, -2.0), 40);
    case 12: return sh(V(103.1, 1.2, 3.0), V(104.3, 1.2, -2.0), 44);
    case 13: { const n = Math.min(4, Math.floor(u * 5)), x = [-9.5, -5, -0.5, 4, 8.5][n] + 0.6, k = u * 5 - n; return sh(V(x + 0.15 * k, 1.3, 4.4 - 0.3 * k), V(x, 1.15, -2.6), 44); }
    case 15: return sh(V(lerp(101.9, 102.15, u), lerp(1.1, 0.62, u), lerp(3.6, 1.7, u)), V(lerp(102.3, 102.45, u), lerp(0.6, 0.42, u), -2.6), 44);
    case 16: return sh(V(lerp(100.75, 100.95, u), 0.62, lerp(0.9, 0.5, u)), V(102.2, 0.42, -2.35), 38);
    case 17: return sh(V(lerp(103.7, 103.9, u), 1.15, 2.3), V(102.2, 0.75, -2.2), 44);
    case 18: return sh(V(lerp(102.6, 102.8, u), 1.2, 3.3), V(104.6, 1.05, -2.6), 44);
    case 19: return sh(V(lerp(0.3, 0.2, u), 1.2, lerp(5.2, 4.8, u)), V(0.25, 1.0, -2.8), 52);
    default: return sh(V(lerp(-1.9, -1.8, u), 1.1, lerp(2.0, 1.8, u)), V(0.3, 0.95, -2.8), 48);
  }
};

// ───────────────────────── props in the real world ─────────────────────────
const HatProps: React.FC<{kind?: string; mat: (k: string) => THREE.Material}> = ({kind, mat}) => {
  if (!kind) return null;
  if (kind === 'cap') return <group position={[0, 0.17, 0]}>
    <mesh material={mat('cap')} scale={[0.215, 0.09, 0.215]}><sphereGeometry args={[1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
    <mesh material={mat('cap')} position={[0, 0.005, 0.2]} scale={[0.16, 0.025, 0.12]}><boxGeometry /></mesh>
    <mesh material={mat('cap')} position={[0, 0.005, -0.2]} scale={[0.16, 0.025, 0.1]}><boxGeometry /></mesh>
  </group>;
  if (kind === 'fedora') return <group>
    <mesh material={mat('ink')} position={[0, 0.2, 0]} scale={[0.32, 0.025, 0.32]}><cylinderGeometry args={[1, 1, 1, 24]} /></mesh>
    <mesh material={mat('ink')} position={[0, 0.28, 0]} scale={[0.19, 0.16, 0.19]}><cylinderGeometry args={[0.9, 1, 1, 24]} /></mesh>
    <mesh material={mat('gold')} position={[0, 0.225, 0]} scale={[0.195, 0.03, 0.195]}><cylinderGeometry args={[1, 1, 1, 24]} /></mesh>
    <mesh material={mat('ink')} position={[0, 0.02, 0.2]} scale={[0.34, 0.075, 0.03]}><boxGeometry /></mesh>
  </group>;
  if (kind === 'chef') return <group position={[0, 0.17, 0]}>
    <mesh material={mat('white')} position={[0, 0.12, 0]} scale={[0.19, 0.22, 0.19]}><cylinderGeometry args={[1.05, 1, 1, 24]} /></mesh>
    <mesh material={mat('white')} position={[0, 0.27, 0]} scale={[0.25, 0.13, 0.25]}><sphereGeometry args={[1, 20, 12]} /></mesh>
  </group>;
  if (kind === 'baker') return <mesh material={mat('white')} position={[0, 0.22, 0]} scale={[0.21, 0.1, 0.21]}><cylinderGeometry args={[1, 1, 1, 24]} /></mesh>;
  return null;
};
const HandProps: React.FC<{kind?: string; mat: (k: string) => THREE.Material}> = ({kind, mat}) => {
  if (kind === 'lens') return <group>
    <mesh material={mat('wood')} position={[0, -0.06, 0]} scale={[0.035, 0.16, 0.035]}><cylinderGeometry args={[1, 1, 1, 10]} /></mesh>
    <group position={[0, -0.26, 0]}>
      <mesh material={mat('gold')} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.11, 0.018, 10, 28]} /></mesh>
      <mesh material={mat('glass')} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.1, 0.1, 0.01, 24]} /></mesh>
    </group>
  </group>;
  if (kind === 'bowl') return <group position={[0, -0.05, 0.06]} rotation={[-1.2, 0, 0]}>
    <mesh material={mat('bowl')} scale={[0.17, 0.1, 0.17]}><sphereGeometry args={[1, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /></mesh>
    {[0, 1, 2, 3, 4].map((k) => <mesh key={k} material={mat(k % 2 ? 'leaf' : 'leaf2')} position={[0.08 * Math.cos(k * 1.3), 0.01, 0.08 * Math.sin(k * 1.3)]} scale={[0.06, 0.03, 0.05]}><sphereGeometry args={[1, 8, 6]} /></mesh>)}
  </group>;
  return null;
};

// ───────────────────────── scene ─────────────────────────
const SHOPS = [
  {x: -24, col: '#a8d86a', trim: '#3a7a2a', name: 'SALAD BAR'}, {x: -16, col: '#cfe8f6', trim: '#2a6aa8', name: 'DENTIST'}, {x: -8, col: '#c8b4ea', trim: '#5a3a8a', name: 'BOOKS'},
  {x: 0, col: '#ffc8d8', trim: '#d8467a', name: 'SWEET CRUMBS BAKERY'}, {x: 8, col: '#ffe07a', trim: '#c88a1a', name: 'TOYS'}, {x: 16, col: '#ff9a7a', trim: '#b83a2a', name: 'GYM'}, {x: 24, col: '#9ae0d8', trim: '#2a8a80', name: 'ICE CREAM'},
];
const signTex = (txt: string, bg: string) => canvasTex(1024, 200, (c) => {
  c.fillStyle = bg; c.fillRect(0, 0, 1024, 200); c.strokeStyle = '#ffffff'; c.lineWidth = 12; c.strokeRect(10, 10, 1004, 180);
  const fs = Math.min(120, Math.floor(940 / (txt.length * 0.66)));
  c.font = `900 ${fs}px Arial Black, Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff'; c.fillText(txt, 512, 106);
});
const posterTex = () => canvasTex(512, 640, (c) => {
  c.fillStyle = '#fff6e6'; c.fillRect(0, 0, 512, 640); c.strokeStyle = '#d8467a'; c.lineWidth = 22; c.strokeRect(11, 11, 490, 618);
  const tier = (y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(256 - w / 2, y - h, w, h); c.fillStyle = '#ffffff'; for (let k = 0; k < w / 30; k++) { c.beginPath(); c.arc(256 - w / 2 + 15 + k * 30, y - h, 14, 0, Math.PI); c.fill(); } };
  tier(500, 380, 120, '#ff8fb4'); tier(380, 280, 110, '#ffb4cc'); tier(270, 180, 100, '#ff8fb4');
  c.fillStyle = '#e8303a'; c.beginPath(); c.arc(256, 150, 26, 0, Math.PI * 2); c.fill();
  c.font = '900 56px Arial Black, Arial'; c.textAlign = 'center'; c.fillStyle = '#d8467a'; c.fillText('FESTIVAL CAKE', 256, 590);
});
const bannerTex = () => canvasTex(1024, 160, (c) => {
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, 1024, 160); c.fillStyle = '#e8303a'; c.font = '900 76px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CAKE FESTIVAL - NOON', 512, 84);
});
const clockTex = () => canvasTex(256, 256, (c) => {
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(128, 128, 120, 0, Math.PI * 2); c.fill(); c.lineWidth = 14; c.strokeStyle = '#2a2c36'; c.stroke();
  c.fillStyle = '#2a2c36'; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; c.fillRect(128 + Math.sin(a) * 96 - 5, 128 - Math.cos(a) * 96 - 5, 10, 10); }
  c.lineCap = 'round'; c.lineWidth = 12; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.sin(-0.17) * 60, 128 - Math.cos(-0.17) * 60); c.stroke();
  c.lineWidth = 8; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.sin(-Math.PI / 3) * 88, 128 - Math.cos(-Math.PI / 3) * 88); c.stroke();
});
const tileTex = () => canvasTex(512, 512, (c) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#f4e4d0' : '#e2c8ae'; c.fillRect(x * 64, y * 64, 64, 64); } });
const stoneTex = () => canvasTex(512, 512, (c) => { c.fillStyle = '#e8e0d2'; c.fillRect(0, 0, 512, 512); c.strokeStyle = '#cfc4b2'; c.lineWidth = 6; for (let k = 0; k <= 4; k++) { c.beginPath(); c.moveTo(0, k * 128); c.lineTo(512, k * 128); c.stroke(); c.beginPath(); c.moveTo(k * 128, 0); c.lineTo(k * 128, 512); c.stroke(); } });

const Shade: React.FC<{pr: Person; kit: Kit; mat: (k: string) => THREE.Material}> = ({pr, kit, mat}) => {
  const sp = pr.shade; if (sp.hide) return null;
  const k = (sp.k ?? 1.04) * pr.sc;
  const dx = Math.max(sp.dx ?? 0, 0.55 * (pr.p.z - WALL));
  return (
    <group position={[pr.p.x + dx, (sp.y ?? 0) + 0.002, WALL + 0.045]} rotation={[0, 0, sp.tilt ?? 0]} scale={[k, k, 0.012]}>
      <Hero at={V(0, 0, 0)} rotY={sp.rotY ?? 0} pose={sp.pose ?? pr.pose} kit={kit} cast={false} head={<HatProps kind={pr.hat} mat={() => mat('shade')} />} />
      {sp.props}
    </group>
  );
};

const Scene: React.FC<{b: B; s: number; c: Shot; dogG: GLTF | null}> = ({b, s, c, dogG}) => {
  useSkyEnv(SKY, 0.85);
  const K = {ivy: useHeroKit(IVY), gramps: useHeroKit(GRAMPS), max: useHeroKit(MAX), bruno: useHeroKit(BRUNO), sam: useHeroKit(SAM), diet: useHeroKit(DIET), kid: useHeroKit(KID), mom: useHeroKit(MOM),
    folk: [useHeroKit(FOLK[0]), useHeroKit(FOLK[1]), useHeroKit(FOLK[2]), useHeroKit(FOLK[3]), useHeroKit(FOLK[4])]} as unknown as Kits;
  const m = useMemo(() => {
    const SM = new THREE.MeshBasicMaterial({color: '#262a44'});
    const hide = new THREE.MeshBasicMaterial({visible: false});
    return {
      SM, hide, G: SHAPES(),
      mats: {cap: std('#7a4a24', {roughness: 0.7}), ink: std('#1c1c24', {roughness: 0.4}), gold: std('#e8b84a', {roughness: 0.3, metalness: 0.6}), white: std('#ffffff', {roughness: 0.6}), wood: std('#8a5a2a', {roughness: 0.7}),
        glass: new THREE.MeshStandardMaterial({color: '#cfe8ff', roughness: 0.05, transparent: true, opacity: 0.45}), bowl: std('#f4f0e6', {roughness: 0.4}), leaf: std('#4e9a3a', {roughness: 0.8}), leaf2: std('#8acb4a', {roughness: 0.8}), shade: SM} as Record<string, THREE.Material>,
      box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 24), plane: new THREE.PlaneGeometry(1, 1),
      road: std('#5a5e6a', {roughness: 0.9}), walk: new THREE.MeshStandardMaterial({map: stoneTex(), roughness: 0.85}), curb: std('#c8c0b0', {roughness: 0.8}), line: std('#f2e6b0', {roughness: 0.6}), grass: std('#8ac85a', {roughness: 0.95}),
      shop: Object.fromEntries(SHOPS.map((h) => [h.x, std(h.col, {roughness: 0.85})])), trim: Object.fromEntries(SHOPS.map((h) => [h.x, std(h.trim, {roughness: 0.6})])),
      sign: Object.fromEntries(SHOPS.map((h) => [h.x, new THREE.MeshStandardMaterial({map: signTex(h.name, h.trim), roughness: 0.6})])),
      win: new THREE.MeshStandardMaterial({color: '#bfe2f6', roughness: 0.1, metalness: 0.1}), door: std('#8a4a2a', {roughness: 0.6}),
      awn: [std('#ffffff', {roughness: 0.8})],
      floor: new THREE.MeshStandardMaterial({map: tileTex(), roughness: 0.7}), wallIn: std('#fff0dc', {roughness: 0.9}), wallStripe: std('#ff9ab8', {roughness: 0.8}), counter: std('#c87a4a', {roughness: 0.6}), counterTop: std('#f6efe6', {roughness: 0.3}),
      table: std('#b0703a', {roughness: 0.6}), cloth: std('#ffffff', {roughness: 0.85}), stand: std('#f2f2f2', {roughness: 0.2, metalness: 0.3}), crumb: std('#e8b878', {roughness: 0.9}),
      poster: new THREE.MeshStandardMaterial({map: posterTex(), roughness: 0.6}), banner: new THREE.MeshStandardMaterial({map: bannerTex(), roughness: 0.6}), clock: new THREE.MeshStandardMaterial({map: clockTex(), roughness: 0.5}),
      bread: std('#d89a52', {roughness: 0.7}), pinkC: std('#ff9ab8', {roughness: 0.5}), blob: new THREE.MeshBasicMaterial({map: glowTex(), color: '#000000', transparent: true, opacity: 0.35, depthWrite: false}),
    };
  }, []);
  const shadeKits = useMemo(() => Object.fromEntries(Object.entries(K).filter(([k]) => k !== 'folk').map(([k, v]) => [k, mkShade(v as Kit, m.SM, m.hide)])), []) // eslint-disable-line react-hooks/exhaustive-deps as Record<string, Kit>;
  const folkShade = useMemo(() => K.folk.map((v) => mkShade(v, m.SM, m.hide)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const dog = usePet(dogG, null, true);
  const dogS = usePet(dogG, m.SM, true);
  const i = lineAt(b, s);
  const people = cast(b, s, K, m.G, m.SM);
  const bakery = inBakery(i);
  const tgt = useMemo(() => new THREE.Object3D(), []);
  tgt.position.copy(c.look).setY(0);
  const SUN = V(-0.35, 0.8, 0.5).normalize();
  const mat = (k: string) => m.mats[k];
  // Biscuit: asleep under the right-hand table (still shadow); sneezes on "bigger"
  const DOG = V(102.35, 0, -2.3);
  if (dog && dogS) {
    const clip = i === 17 && s > b.bigger - 0.1 ? 'sneeze' : i >= 16 && s > b.frost + 0.15 && !(i === 17 && s > b.bigger - 0.1) ? 'head-tilt' : 'sleep';
    posePet(dog, clip, clip === 'sleep' ? s : clip === 'sneeze' ? s - b.bigger + 0.1 : s - b.frost - 0.15);
    posePet(dogS, 'sleep', 0.0);
    dog.obj.rotation.set(0, -Math.PI / 2, 0); dogS.obj.rotation.set(0, -Math.PI / 2, 0);
  }
  return (
    <>
      <color attach="background" args={['#a8d8f6']} />
      <fog attach="fog" args={['#d6ecfa', 40, 150]} />
      {!bakery ? <Sky pal={SKY} clouds={[{p: [-40, 40, -120], s: 50, seed: 3}, {p: [30, 48, -130], s: 60, seed: 7}, {p: [80, 36, -110], s: 40, seed: 11}]} /> : null}
      <primitive object={tgt} />
      <hemisphereLight args={['#e8f2ff', '#c8a888', bakery ? 1.05 : 0.95]} />
      <directionalLight position={tgt.position.clone().add(SUN.clone().multiplyScalar(40))} target={tgt} color="#fff2dc" intensity={bakery ? 2.2 : 2.8} castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-near={1} shadow-camera-far={120} shadow-bias={-0.0005} />
      {bakery ? <pointLight position={[100.5, 3.2, 1.5]} color="#ffe0b0" intensity={10} distance={14} decay={1.4} /> : null}

      {/* the street */}
      {!bakery ? <>
        <mesh material={m.walk} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, -1.5]} receiveShadow><planeGeometry args={[80, 3]} /></mesh>
        <mesh geometry={m.box} material={m.curb} position={[0, 0.06, 0.05]} scale={[80, 0.12, 0.2]} receiveShadow />
        <mesh material={m.road} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, 3.2]} receiveShadow><planeGeometry args={[80, 6.2]} /></mesh>
        {Array.from({length: 16}, (_, k) => <mesh key={'ln' + k} geometry={m.box} material={m.line} position={[-38 + k * 5, 0.008, 3.2]} scale={[2.2, 0.01, 0.12]} />)}
        <mesh material={m.grass} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 14]} receiveShadow><planeGeometry args={[100, 16]} /></mesh>
        {SHOPS.map((h) => <group key={'s' + h.x}>
          <mesh geometry={m.box} material={m.shop[h.x]} position={[h.x, 2.6, WALL - 3]} scale={[7.7, 5.2, 6]} castShadow receiveShadow />
          <mesh geometry={m.box} material={m.trim[h.x]} position={[h.x, 5.3, WALL - 3]} scale={[7.9, 0.3, 6.2]} castShadow />
          <mesh geometry={m.box} material={m.sign[h.x]} position={[h.x, 3.7, WALL + 0.03]} scale={[5.2, 1.0, 0.06]} />
          <mesh geometry={m.box} material={m.trim[h.x]} position={[h.x, 3.05, WALL + 0.45]} rotation={[0.5, 0, 0]} scale={[6.4, 0.06, 1.0]} castShadow />
          <mesh geometry={m.box} material={m.door} position={[h.x + 2.6, 1.15, WALL + 0.01]} scale={[1.1, 2.3, 0.04]} />
          <mesh geometry={m.box} material={m.win} position={[h.x - 2.4, 1.45, WALL + 0.01]} scale={[1.6, 1.3, 0.03]} />
          {h.x === 0 ? <mesh geometry={m.box} material={m.banner} position={[0, 4.75, WALL + 0.05]} scale={[5.6, 0.55, 0.04]} /> : null}
        </group>)}
      </> : null}

      {/* the bakery (inside) */}
      {bakery ? <>
        <mesh material={m.floor} rotation={[-Math.PI / 2, 0, 0]} position={[100, 0, 1]} receiveShadow><planeGeometry args={[16, 10]} /></mesh>
        <mesh material={m.wallIn} position={[100, 2.5, WALL]} receiveShadow><planeGeometry args={[16, 5]} /></mesh>
        <mesh geometry={m.box} material={m.wallStripe} position={[100, 0.35, WALL + 0.01]} scale={[16, 0.7, 0.02]} />
        <mesh material={m.wallIn} position={[93, 2.5, 1]} rotation={[0, Math.PI / 2, 0]} receiveShadow><planeGeometry args={[10, 5]} /></mesh>
        <mesh material={m.wallIn} position={[107, 2.5, 1]} rotation={[0, -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[10, 5]} /></mesh>
        <mesh geometry={m.box} material={m.door} position={[105.1, 1.15, WALL + 0.015]} scale={[1.2, 2.3, 0.03]} />
        <mesh geometry={m.box} material={m.poster} position={[100.9, 2.55, WALL + 0.02]} scale={[0.9, 1.12, 0.02]} />
        <mesh geometry={m.box} material={m.clock} position={[98.4, 3.05, WALL + 0.02]} scale={[0.6, 0.6, 0.02]} />
        {/* counter + bread shelf */}
        <mesh geometry={m.box} material={m.counter} position={[95.2, 0.5, -2.3]} scale={[2.6, 1.0, 1.0]} castShadow receiveShadow />
        <mesh geometry={m.box} material={m.counterTop} position={[95.2, 1.03, -2.3]} scale={[2.7, 0.06, 1.1]} castShadow receiveShadow />
        {[94.4, 94.9, 95.4, 95.9].map((x, k) => <mesh key={'br' + k} material={k % 2 ? m.bread : m.pinkC} position={[x, 1.14, -2.3]} scale={[0.18, 0.1, 0.12]} castShadow><sphereGeometry args={[1, 14, 10]} /></mesh>)}
        {/* the display table: the EMPTY cake stand */}
        <mesh geometry={m.cyl} material={m.cloth} position={[100.9, 0.78, -1.1]} scale={[1.5, 0.06, 1.5]} castShadow receiveShadow />
        <mesh geometry={m.cyl} material={m.table} position={[100.9, 0.38, -1.1]} scale={[0.14, 0.76, 0.14]} castShadow />
        <mesh geometry={m.cyl} material={m.stand} position={[100.9, 0.96, -1.1]} scale={[0.09, 0.3, 0.09]} castShadow />
        <mesh geometry={m.cyl} material={m.stand} position={[100.9, 1.12, -1.1]} scale={[0.95, 0.03, 0.95]} castShadow receiveShadow />
        {Array.from({length: 9}, (_, k) => <mesh key={'cr' + k} material={m.crumb} position={[100.9 + (hash(k, 1) - 0.5) * 0.7, 1.15, -1.1 + (hash(k, 2) - 0.5) * 0.6]} scale={0.03 + 0.02 * hash(k, 3)}><sphereGeometry args={[1, 6, 5]} /></mesh>)}
        {/* Biscuit's table */}
        <mesh geometry={m.box} material={m.table} position={[102.35, 0.8, -2.25]} scale={[1.7, 0.08, 0.95]} castShadow receiveShadow />
        {[-0.75, 0.75].map((dx) => [-0.38, 0.38].map((dz) => <mesh key={dx + '_' + dz} geometry={m.box} material={m.table} position={[102.35 + dx, 0.39, -2.25 + dz]} scale={[0.07, 0.78, 0.07]} castShadow />))}
        {Array.from({length: 7}, (_, k) => <mesh key={'cr2' + k} material={m.crumb} position={[102.0 + (hash(k, 5) - 0.5) * 1.0, 0.02, -1.95 + (hash(k, 6) - 0.5) * 0.5]} scale={0.03 + 0.02 * hash(k, 7)}><sphereGeometry args={[1, 6, 5]} /></mesh>)}
        {dog && dogS ? <>
          <group position={DOG} scale={0.42}><primitive object={dog.obj} /></group>
          <group position={[DOG.x + 0.62, 0.002, WALL + 0.045]} scale={[0.47, 0.47, 0.012]}><primitive object={dogS.obj} /></group>
          <mesh geometry={m.plane} material={m.blob} position={[DOG.x, 0.01, DOG.z]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.8, 0.5, 1]} />
        </> : null}
      </> : null}

      {people.map((pr) => <React.Fragment key={pr.id}>
        <Hero at={pr.p} rotY={pr.rot} pose={pr.pose} kit={pr.kit} scale={pr.sc} cast={false} head={<HatProps kind={pr.hat} mat={mat} />} hand={<HandProps kind={pr.hand} mat={mat} />} />
        <mesh geometry={m.plane} material={m.blob} position={[pr.p.x, 0.012, pr.p.z]} rotation={[-Math.PI / 2, 0, 0]} scale={0.75 * pr.sc} />
        <Shade pr={pr} kit={pr.id.startsWith('f') && pr.id.length === 2 ? folkShade[Number(pr.id[1])] : shadeKits[pr.id] ?? folkShade[0]} mat={mat} />
      </React.Fragment>)}
    </>
  );
};
// a kit whose every surface is the shadow colour (and an own face canvas, so it never draws over the real face)
const mkShade = (k: Kit, SM: THREE.Material, hide: THREE.Material): Kit => {
  const canvas = document.createElement('canvas'); canvas.width = 8; canvas.height = 8;
  return {...k, ctx: canvas.getContext('2d')!, faceTex: new THREE.CanvasTexture(canvas), faceMat: hide as THREE.MeshBasicMaterial, shirt: SM, pants: SM, skin: SM, trim: SM, hairM: k.hairM ? SM : null, beardM: k.beardM ? SM : null} as unknown as Kit;
};

// ───────────────────────── overlays ─────────────────────────
const stroke = (px: number) => ({WebkitTextStroke: `${px}px #0b0b10`, paintOrder: 'stroke fill' as const});
const WHO_COL: Record<string, string> = {ivy: '#ffffff', grandpa: '#ffd27a', max: '#8fd0ff', bruno: '#ffb36a'};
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

export const ShadowDetective: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const f = useCurrentFrame();
  const s = f / FPS;
  const b = useMemo(() => beatsS(ep, timing), [ep, timing]);
  const c = shot(b, s);
  const dogG = useGLB(staticFile('kenney/pets/animal-dog.glb'));
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: b.L, lineEnds: b.E, events: [], hits: [], end: b.end});
  const cap = caps.find((x) => s >= x.start && s < x.end) ?? null;
  const capWho = cap ? (ep.lines as unknown as {who: string}[])[b.L.findIndex((a, k) => cap.start >= a - 0.05 && cap.start < (b.E[k] ?? 1e9) + 0.05)]?.who ?? 'ivy' : 'ivy';
  const capSize = cap ? Math.min(cap.hot ? 112 : 104, 860 / (Math.max(...cap.text.split(' ').map((x) => x.length)) * 0.68)) : 0;
  // foley: sparse and soft, one sound per story beat, each plays to its natural end
  const sfx: [string, number, number][] = [
    ['chomp', b.L[0] + 0.25, 0.3], ['chomp', b.w(0, 'most'), 0.3],
    ['whoosh', b.run + 0.05, 0.3],
    ['shine', b.ivy, 0.22],
    ['crime-heart', b.swoon + 0.05, 0.35],
    ['ding', b.L[7] + 0.05, 0.35],
    ['chomp', b.w(9, 'eating'), 0.3],
    ['crime-click', b.L[14] + 0.05, 0.4],
    ['pop', b.bigger + 0.25, 0.3],
    ['powerdown', b.stopped + 0.05, 0.25],
    ['crime-heart', b.held + 0.05, 0.4],
    ['bt-thud', b.cut, 0.4],
  ];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
        <Rig c={c} s={s} />
        <Scene b={b} s={s} c={c} dogG={dogG} />
        <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: 1.28, sat: 1.18, tint: [1.02, 1.0, 0.98], vig: 0.28, bloom: 0.5, grain: 0.02, ao: 0.55}} />
      </ThreeCanvas>
      <Tag s={s} at={b.ivy - 0.1} name="IVY" sub="DETECTIVE" col="#c9924a" />
      <Tag s={s} at={b.sam3 + 0.1} name="SAM" sub="(DON'T TELL HIM)" col="#3aa8c8" />
      <Tag s={s} at={b.w(4, "grandpa's") - 0.1} name="GRANDPA" sub="BAKER" col="#e86a8a" />
      <Tag s={s} at={b.maxTag - 0.1} name="MAX" sub="MY RIVAL" col="#2a2c36" />
      <Tag s={s} at={b.bruno8 + 0.2} name="BRUNO" sub="LOVES CAKE" col="#e8843a" />
      <Tag s={s} at={b.biscuit - 0.1} name="BISCUIT" sub="GOOD BOY?" col="#d07a3a" />
      {cap ? (
        <div style={{position: 'absolute', top: 270, left: 140, width: 800, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 0.95, color: cap.hot ? '#ffd23a' : WHO_COL[capWho] ?? '#fff',
          ...stroke(Math.round(capSize * 0.12)), textShadow: '0 7px 0 rgba(0,0,0,.5)', transform: `scale(${0.6 + 0.4 * spring({frame: f - Math.round(cap.start * FPS) + (cap.start === 0 ? 20 : 0), fps: FPS, config: {damping: 10, stiffness: 260}})})`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {s > b.cut ? <div style={{position: 'absolute', inset: 0, background: '#000'}} /> : null}
      {timing.lines.map((ln, k) => <Sequence key={k} from={Math.round(b.L[k] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {sfx.map(([file, t, v], k) => <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
      <Audio src={staticFile('sfx/ambience.wav')} loop volume={(fr) => { const t = fr / FPS; return 0.1 * clamp01(t / 0.6) * clamp01((b.cut - t) / 0.1); }} />
    </AbsoluteFill>
  );
};
