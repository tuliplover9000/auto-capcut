// Job Fight - 12 s FEEL TEST (Doctor vs Electrician). No narration, no music: the cut rhythm,
// impact frames, hit-stop, slow-mo, shake and foley have to carry it "as if there was music".
// World: a hospital corridor (z +3 .. -5.5) whose end wall opens onto a night street (z < -5.8).
// Every motion is a pure function of time (deterministic, no Math.random).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {useThree} from '@react-three/fiber';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {H, Hero, NIGHT, Outfit, Pose, SunnyPost, V, W, canvasTex, clamp01, easeOut, hash, lerp, smoother, std, useHeroKit, useSkyEnv} from '../sunny/engine';

export const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
const FPS = 30;
export const JOB_TEST_FRAMES = 12 * FPS;

export const DOC: Outfit = {coat: '#f2f2ec', hat: '#6fb6e8', trim: '#2f8f8a', boots: '#2b3442', skin: '#f1d7bf', bare: true, hair: '#3a2a20', job: 'doctor'};
export const ELEC: Outfit = {coat: '#ff7a1a', hat: '#c9a26a', trim: '#2c3e66', boots: '#5a3a1e', skin: '#c98d62', bare: true, job: 'electrician'};

// ───────────────────────── the beat sheet (seconds of output) ─────────────────────────
const T = {
  snap: 0.32, flick: 0.95, dark: 1.22, drop: 1.18, land: 1.5,
  card1: 1.82, card2: 2.42, dash: 3.0, hit: 3.66, stopEnd: 3.93,
  slowEnd: 4.9, streetEnd: 5.6, skidEnd: 6.6, wire: 6.85, clash: 7.4,
  faceD: 8.0, faceE: 8.5, orbit: 9.0, burst: 9.62, after: 10.25, end: 12,
};
const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
const kick = (x: number, at: number, rate = 9) => (x < at ? 0 : Math.exp(-(x - at) * rate));
/** action time after the punch: frozen in hit-stop, 0.3x slow-mo, then real time */
const tau = (s: number) => {
  if (s < T.stopEnd) return 0;
  if (s < T.slowEnd) return (s - T.stopEnd) * 0.3;
  return (T.slowEnd - T.stopEnd) * 0.3 + (s - T.slowEnd);
};
const WALL_Z = -5.5;
const TAU_WALL = 0.19;
/** the electrician's flight: through the wall, onto the street, skid, back on their feet */
const flight = (q: number) => {
  if (q <= 0) return {p: V(0, 0, -4), spin: 0, lie: 0};
  if (q < 0.73) return {p: V(0, Math.max(0, 1.0 * Math.min(1, q * 8) + 2.2 * q - 4.9 * q * q - 0.0), -3.75 - 9 * q), spin: q * 9.5, lie: 0};
  const k = clamp01((q - 0.73) / 0.57);
  const z = -10.3 - 2.2 * easeOut(k);
  const up = ramp(q, 1.3, 1.8);
  return {p: V(0, 0.15 * (1 - up), z), spin: 0, lie: 1 - up};
};
const ELEC_HOME = V(0, 0, -12.5);
const DOC_HOLE = V(0, 0, -6.6);
/** where the two beams meet during the clash */
const clashZ = (s: number) => {
  const wob = Math.sin(s * 9) * 0.25 + Math.sin(s * 23) * 0.08;
  const push = ramp(s, T.orbit, T.burst) * -2.4;
  return -9.4 + wob * (1 - ramp(s, T.orbit, T.burst)) + push;
};

// ───────────────────────── camera with shake + roll ─────────────────────────
export type Shot = {pos: THREE.Vector3; look: THREE.Vector3; fov: number; focus: number; coc: number; roll?: number; shake?: number};
export const Rig: React.FC<{c: Shot; s: number}> = ({c, s}) => {
  const {camera} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const k = c.shake ?? 0;
  const j = (n: number) => (Math.sin(s * 71 + n * 13) * 0.6 + Math.sin(s * 133 + n * 7) * 0.4) * k;
  cam.position.copy(c.pos).add(V(j(1) * 0.12, j(2) * 0.12, j(3) * 0.06));
  cam.fov = c.fov; cam.near = 0.05; cam.far = 400; cam.aspect = W / H;
  cam.lookAt(c.look.clone().add(V(j(4) * 0.05, j(5) * 0.05, 0)));
  cam.rotateZ((c.roll ?? 0) + j(6) * 0.03);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  return null;
};
const shot0 = (s: number): Shot => {
  const head = (p: THREE.Vector3, y = 1.42) => p.clone().add(V(0, y, 0));
  if (s < T.flick) { // A: extreme close-up, the doctor's eyes, glove snaps on
    const k = ramp(s, 0, T.flick);
    return {pos: V(0.08, 1.34, -1.05 + k * 0.22), look: V(0, 1.28, 0), fov: 36, focus: 0.95, coc: 9, roll: -0.04, shake: kick(s, T.snap, 14) * 0.35};
  }
  if (s < T.card1) { // B: over the doctor's shoulder, the ceiling gives way
    const k = ramp(s, T.flick, T.card1);
    return {pos: V(0.75, 1.05 - k * 0.15, 1.5), look: V(-0.05, 1.5 - 0.5 * ramp(s, T.drop, T.land), -4), fov: 46, focus: 5.4, coc: 5, roll: 0.06, shake: kick(s, T.land, 7) * 0.9};
  }
  if (s < T.card2) { // C1: doctor intro card
    const k = ramp(s, T.card1, T.card2);
    return {pos: V(-0.5 + k * 0.15, 1.3, -1.25), look: V(0.08, 1.25, 0), fov: 38, focus: 1.35, coc: 12, roll: 0.1};
  }
  if (s < T.dash) { // C2: electrician intro card
    const k = ramp(s, T.card2, T.dash);
    return {pos: V(0.5 - k * 0.15, 1.15, -2.7), look: V(-0.05, 1.25, -4), fov: 38, focus: 1.35, coc: 12, roll: -0.1};
  }
  if (s < T.hit) { // D: tracking the dash, low and wide
    const dz = -3.2 * ramp(s, T.dash + 0.12, T.hit);
    return {pos: V(1.2, 0.7, 2.0 + dz * 0.9), look: V(0, 1.0, dz - 1.2), fov: 58, focus: 2.6, coc: 4, roll: 0.12, shake: 0.12};
  }
  if (s < T.stopEnd) { // E: the hit, close on the fist (hit-stop: everything frozen, camera shakes)
    return {pos: V(1.75, 1.3, -3.62), look: V(0, 1.36, -3.72), fov: 30, focus: 1.75, coc: 8, roll: 0.2, shake: 1.6 * kick(s, T.hit, 5)};
  }
  if (s < T.streetEnd) { // F: from the street, the wall bursts toward us
    const k = ramp(s, T.stopEnd, T.streetEnd);
    return {pos: V(2.6 - k * 1.2, 1.1, -12.6 + k * 1.2), look: V(0, 1.1 - k * 0.4, -6.5 - k * 3.0), fov: 52, focus: 6, coc: 3, roll: -0.05, shake: kick(tau(s), TAU_WALL, 4) * 1.3 + kick(tau(s), 0.73, 6) * 0.8};
  }
  if (s < T.skidEnd) { // G: ground level, skid + sparks, gets up
    const k = ramp(s, T.streetEnd, T.skidEnd);
    return {pos: V(-3.0, 0.3 + k * 0.25, -14.6), look: V(0, 0.45 + k * 0.6, lerp(-13.2, -11.6, k)), fov: 44, focus: 4.3, coc: 6, roll: 0.08 - k * 0.08};
  }
  if (s < T.clash) { // H: low-angle hero shot, live wire in hand, doctor steps out of the hole behind
    const k = ramp(s, T.skidEnd, T.clash);
    return {pos: V(-0.9, 0.6, -14.6 + k * 0.4), look: V(0.15, 1.55, -11.0), fov: 48, focus: 2.4, coc: 5, roll: -0.06, shake: kick(s, T.wire, 8) * 0.5};
  }
  if (s < T.faceD) { // I1: wide side view of the clash
    const k = ramp(s, T.clash, T.faceD);
    return {pos: V(0.95 - k * 0.2, 0.8, -4.9 - k * 0.3), look: V(-0.1, 1.35, -11.5), fov: 50, focus: 5.5, coc: 3, roll: 0.06, shake: 0.35};
  }
  if (s < T.faceE) { // I2: doctor straining
    return {pos: V(1.05, 1.22, -8.0), look: V(0, 1.3, -6.85), fov: 34, focus: 1.65, coc: 9, roll: 0.08, shake: 0.45};
  }
  if (s < T.orbit) { // I3: electrician straining
    return {pos: V(-1.05, 1.22, -11.1), look: V(0, 1.3, -12.25), fov: 34, focus: 1.65, coc: 9, roll: -0.08, shake: 0.5};
  }
  if (s < T.burst) { // I4: orbit, red pushes through
    const a = lerp(2.5, 1.85, ramp(s, T.orbit, T.burst));
    const cz = clashZ(s);
    return {pos: V(Math.cos(a) * 9.5, 1.0 + 0.8 * ramp(s, T.orbit, T.burst), -9.6 + Math.sin(a) * 4.5), look: V(0, 1.15, -9.6), fov: 50, focus: 9, coc: 2, shake: 0.4 + ramp(s, T.orbit, T.burst) * 0.9};
  }
  if (s < T.after) { // J: the blast, behind the doctor
    return {pos: V(0.9, 1.1, -4.6), look: V(0, 1.2, -14), fov: 56, focus: 3, coc: 2, roll: 0.05, shake: 2.2 * kick(s, T.burst, 3)};
  }
  const k = ramp(s, T.after, T.end); // K: aftermath, slow push on the doctor's back
  return {pos: V(0.25, 0.7, -4.4 - k * 0.6), look: V(0.44, 1.8, -16), fov: 42, focus: lerp(2.0, 14, ramp(s, T.after + 0.5, T.after + 1.1)), coc: 5, roll: -0.04};

};

// "Zoom out" pass (user note: too up in their faces): dolly each shot back along its own
// view line by f (focus scales with it) and/or widen the lens by dfov. Shots that look far
// past their subject (I1, J, K) only widen, so the camera never backs into the corridor.
const PULL: [number, number, number][] = [ // [segment end, f, dfov]
  [T.flick, 2.2, 4], [T.card1, 1.12, 0], [T.card2, 1.8, 2], [T.dash, 1.8, 2], [T.hit, 1.15, 0],
  [T.stopEnd, 1.8, 6], [T.streetEnd, 1.1, 0], [T.skidEnd, 1.25, 7], [T.clash, 1.15, 2],
  [T.faceD, 1, 6], [T.faceE, 1, 11], [T.orbit, 1, 11], [T.burst, 1, 4], [T.after, 1, 4], [99, 1, 8],
];
const shot = (s: number): Shot => {
  const c = shot0(s);
  const [, f, dfov] = PULL.find(([end]) => s < end)!;
  return {...c, pos: c.look.clone().add(c.pos.clone().sub(c.look).multiplyScalar(f)), fov: c.fov + dfov, focus: c.focus * f};
};

// ───────────────────────── lightning ─────────────────────────
const boltPts = (a: THREE.Vector3, b: THREE.Vector3, seed: number, jag: number) => {
  const n = 14;
  const d = b.clone().sub(a);
  const side1 = new THREE.Vector3().crossVectors(d, V(0, 1, 0)).normalize();
  if (side1.lengthSq() < 0.5) side1.set(1, 0, 0);
  const side2 = new THREE.Vector3().crossVectors(d, side1).normalize();
  return Array.from({length: n + 1}, (_, i) => {
    const k = i / n;
    const env = Math.sin(k * Math.PI);
    return a.clone().lerp(b, k).add(side1.clone().multiplyScalar((hash(seed, i) - 0.5) * jag * env)).add(side2.clone().multiplyScalar((hash(seed, i + 40) - 0.5) * jag * env));
  });
};
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
export const Bolt: React.FC<{a: THREE.Vector3; b: THREE.Vector3; seed: number; jag: number; core: THREE.Material; glow: THREE.Material; w?: number}> = ({a, b, seed, jag, core, glow, w = 0.025}) => {
  const pts = boltPts(a, b, seed, jag);
  return (
    <>
      {pts.slice(1).map((p, i) => {
        const q0 = pts[i];
        const d = p.clone().sub(q0);
        const len = d.length();
        const quat = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
        const mid = q0.clone().add(p).multiplyScalar(0.5);
        return (
          <group key={i} position={mid} quaternion={quat}>
            <mesh geometry={CYL} material={core} scale={[w, len, w]} />
            <mesh geometry={CYL} material={glow} scale={[w * 5, len, w * 5]} />
          </group>
        );
      })}
    </>
  );
};

// ───────────────────────── sets ─────────────────────────
export const tileTex = () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#c9d3cf'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    c.fillStyle = (i + j) % 2 ? '#bfcac6' : '#d3dcd8'; c.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
  }
  for (let i = 0; i < 600; i++) { c.fillStyle = 'rgba(60,70,70,0.06)'; c.fillRect(hash(i, 1) * 512, hash(i, 2) * 512, 3, 3); }
}, [3, 10]);
export const plasterTex = (base: string) => canvasTex(512, 512, (c) => {
  c.fillStyle = base; c.fillRect(0, 0, 512, 512);
  c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, 380, 512, 132); // wainscot
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, 372, 512, 10); // handrail
  for (let i = 0; i < 900; i++) { c.fillStyle = hash(i, 5) < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.04)'; c.fillRect(hash(i, 6) * 512, hash(i, 7) * 512, 4, 4); }
}, [4, 1]);
export const asphaltTex = () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#2b2d33'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3000; i++) { const k = hash(i, 8); c.fillStyle = k < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(150,150,160,0.12)'; c.fillRect(hash(i, 9) * 512, hash(i, 10) * 512, 2 + k * 3, 2 + k * 3); }
}, [12, 12]);
export const facadeTex = (lit: number, seed: number) => canvasTex(1024, 1024, (c) => {
  c.fillStyle = '#3c4452'; c.fillRect(0, 0, 1024, 1024);
  for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) {
    const on = hash(seed + x, y) < lit;
    c.fillStyle = on ? (hash(seed + x, y + 9) < 0.5 ? '#ffd889' : '#cfe6ff') : '#1d2633';
    c.fillRect(x * 128 + 26, y * 128 + 30, 76, 68);
  }
});
export const glowTex = () => canvasTex(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
});
export const smokeTex = () => canvasTex(128, 128, (c) => {
  for (let i = 0; i < 9; i++) {
    const x = 40 + hash(i, 70) * 48, y = 40 + hash(i, 71) * 48, r = 22 + hash(i, 72) * 22;
    const g = c.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
});

export const craterTex = () => canvasTex(512, 512, (c) => {
  const g = c.createRadialGradient(256, 256, 20, 256, 256, 230);
  g.addColorStop(0, 'rgba(10,10,14,0.95)'); g.addColorStop(0.45, 'rgba(25,25,30,0.8)'); g.addColorStop(1, 'rgba(25,25,30,0)');
  c.fillStyle = g; c.beginPath(); c.arc(256, 256, 230, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(8,8,10,0.9)'; c.lineCap = 'round';
  for (let i = 0; i < 14; i++) { // cracks
    let x = 256, y = 256; const a0 = (i / 14) * Math.PI * 2;
    c.lineWidth = 7; c.beginPath(); c.moveTo(x, y);
    for (let k = 1; k < 6; k++) { const a = a0 + (hash(i, k) - 0.5) * 0.7; x += Math.cos(a) * 44; y += Math.sin(a) * 44; c.lineTo(x, y); c.lineWidth = 7 - k; }
    c.stroke();
  }
});
// bricks of the corridor's end wall: 6 x 7, each with its own throw
const BRICKS = Array.from({length: 42}, (_, n) => {
  const i = n % 6, j = Math.floor(n / 6);
  const x = -1.25 + i * 0.5 + (j % 2 ? 0.12 : 0), y = 0.2 + j * 0.4;
  const near = Math.exp(-((x * x) / 1.2 + ((y - 1.2) ** 2) / 1.4));
  return {p0: V(x, y, WALL_Z - 0.15), v: V(x * 2.2 + (hash(n, 1) - 0.5) * 3, 0.8 + hash(n, 2) * 3.4, -(2.5 + hash(n, 3) * 4) * (0.4 + near)), w: V(hash(n, 4) * 9 - 4.5, hash(n, 5) * 9 - 4.5, hash(n, 6) * 9 - 4.5), go: near > 0.25 || hash(n, 7) < 0.55};
});
const brickAt = (b: typeof BRICKS[number], q: number) => {
  if (!b.go || q <= TAU_WALL) return {p: b.p0, r: V(0, 0, 0)};
  let t = q - TAU_WALL;
  const tl = (b.v.y + Math.sqrt(b.v.y * b.v.y + 2 * 9.8 * (b.p0.y - 0.1))) / 9.8; // hits the ground
  const land = t > tl;
  t = Math.min(t, tl);
  const p = b.p0.clone().add(b.v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0));
  if (land) p.y = 0.1;
  return {p, r: b.w.clone().multiplyScalar(t)};
};

const Scene: React.FC<{s: number; f: number}> = ({s, f}) => {
  useSkyEnv(NIGHT, 0.5);
  const dk = useHeroKit(DOC);
  const ek = useHeroKit(ELEC);
  const m = useMemo(() => {
    const red = new THREE.Color('#ff3b2f'), blue = new THREE.Color('#5fb4ff');
    return {
      floor: new THREE.MeshStandardMaterial({map: tileTex(), roughness: 0.35, envMapIntensity: 0.9}),
      wallL: new THREE.MeshStandardMaterial({map: plasterTex('#9fc7bb'), roughness: 0.9}),
      ceil: std('#e6ebea', {roughness: 0.9}),
      panel: new THREE.MeshStandardMaterial({color: '#ffffff', emissive: '#eaf4ff', emissiveIntensity: 2.4}),
      door: std('#6d8fa6', {roughness: 0.6}),
      brick: std('#b5b0a6', {roughness: 0.95}),
      asphalt: new THREE.MeshStandardMaterial({map: asphaltTex(), roughness: 0.75, envMapIntensity: 0.6}),
      walk: std('#6e6f74', {roughness: 0.9}),
      line: new THREE.MeshStandardMaterial({color: '#e9d36a', emissive: '#4a4220', roughness: 0.6}),
      facade: new THREE.MeshStandardMaterial({map: facadeTex(0.55, 3), emissiveMap: facadeTex(0.55, 3), emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.8}),
      far1: new THREE.MeshStandardMaterial({map: facadeTex(0.4, 11), emissiveMap: facadeTex(0.4, 11), emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.85}),
      far2: new THREE.MeshStandardMaterial({map: facadeTex(0.3, 23), emissiveMap: facadeTex(0.3, 23), emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.85}),
      sign: new THREE.MeshStandardMaterial({color: '#ff4040', emissive: '#ff2020', emissiveIntensity: 3}),
      pole: std('#5a4632', {roughness: 0.9}),
      wire: std('#15161a', {roughness: 0.5}),
      lampHead: new THREE.MeshStandardMaterial({color: '#fff2d0', emissive: '#ffcf7a', emissiveIntensity: 4}),
      lampPost: std('#3a3d44', {roughness: 0.5, metalness: 0.6}),
      paddle: std('#3b4048', {roughness: 0.4, metalness: 0.5}),
      paddleFace: std('#c9ced4', {roughness: 0.2, metalness: 0.9}),
      redCore: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd6d0').multiplyScalar(5), toneMapped: false}),
      redGlow: new THREE.MeshBasicMaterial({color: red.clone().multiplyScalar(2.2), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      blueCore: new THREE.MeshBasicMaterial({color: new THREE.Color('#e4f3ff').multiplyScalar(5), toneMapped: false}),
      blueGlow: new THREE.MeshBasicMaterial({color: blue.clone().multiplyScalar(2.2), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      orb: new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color('#fff1f4').multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      fist: new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color('#ff5a3c').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      spark: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd27a').multiplyScalar(5), toneMapped: false}),
      smoke: Array.from({length: 24}, () => new THREE.MeshBasicMaterial({map: smokeTex(), color: '#8d8f96', transparent: true, depthWrite: false})),
      crater: new THREE.MeshStandardMaterial({map: craterTex(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2}),
      plane: new THREE.PlaneGeometry(1, 1),
      brickGeo: new THREE.BoxGeometry(0.48, 0.38, 0.3),
      sparkGeo: new THREE.BoxGeometry(0.012, 0.012, 0.16),
    };
  }, []);
  const q = tau(s);
  const inside = s < T.hit + 0.27; // corridor lighting until the punch lands
  const flick = s > T.flick && s < T.dark ? (hash(Math.floor(s * 30), 3) < 0.5 ? 0.1 : 1) : s >= T.dark ? 0 : 1;
  m.panel.emissiveIntensity = 2.4 * flick;
  const emerg = s >= T.dark ? 0.85 + 0.15 * Math.sin(s * 6) : 0;

  // ── poses ──
  const fightD: Pose = {mood: 'angry', handL: V(-0.2, 1.12, 0.3), handR: V(0.22, 1.05, 0.2)};
  const fightE: Pose = {mood: 'grin', handL: V(-0.22, 1.1, 0.28), handR: V(0.2, 1.02, 0.18)};
  let dP = V(0, 0, 0), dRot = Math.PI, dPose: Pose = {mood: 'smile'};
  if (s < T.flick) { // snapping the glove on, eyes narrowing
    const sn = clamp01((s - 0.1) / (T.snap - 0.1));
    dPose = {mood: s > T.snap ? 'angry' : 'smug', handL: V(-0.05, 1.0, 0.32), handR: V(0.18 - sn * 0.05, 1.0 + sn * 0.12, 0.34 - sn * 0.06), nod: 0.05};
  } else if (s < T.dash) dPose = {...fightD, lean: 0.12, look: s > T.card1 && s < T.card2 ? -0.25 : 0};
  else if (s < T.stopEnd) {
    const k = ramp(s, T.dash + 0.12, T.hit);
    dP = V(0, 0, -3.15 * k);
    const wind = ramp(s, T.dash, T.dash + 0.3) * (1 - ramp(s, T.hit - 0.12, T.hit));
    dPose = {mood: 'angry', lean: 0.35 * k, handL: V(-0.2, 1.1, 0.3), handR: s < T.hit - 0.1 ? V(0.26, 1.0 + 0.1 * wind, -0.15 * wind) : V(0.05, 1.33, 0.62)};
  } else { // at the hole / clash: paddles forward
    dP = s < T.skidEnd ? V(0, 0, -3.15) : DOC_HOLE.clone().add(V(0, 0, 1.2 * (1 - ramp(s, T.skidEnd, T.clash))));
    dPose = {mood: 'angry', lean: 0.18, handL: V(-0.17, 1.17, 0.5), handR: V(0.17, 1.17, 0.5)};
  }
  const fl = flight(q);
  let eP = V(0, 0, -4), eRot = 0, eTumble = 0, eLie = 0, ePose: Pose = {...fightE};
  if (s < T.drop) eP = V(0, 3.2, -4);
  else if (s < T.land) { const k = clamp01((s - T.drop) / (T.land - T.drop)); eP = V(0, 3.2 * (1 - k * k), -4); ePose = {mood: 'grin', armsUp: 0.8 * (1 - k)}; }
  else if (s < T.hit) ePose = {...fightE, lean: s < T.land + 0.25 ? 0.5 * (1 - ramp(s, T.land, T.land + 0.25)) : 0.08, look: s > T.card2 && s < T.dash ? 0.25 : 0};
  else if (s < T.skidEnd + 0.1) {
    eP = fl.p; eTumble = fl.spin; eLie = fl.lie;
    ePose = {mood: 'shock', armsUp: q < 0.73 ? 0.7 : 0.2};
  } else {
    eP = ELEC_HOME.clone();
    ePose = {mood: 'angry', lean: 0.16, handL: V(-0.17, 1.17, 0.5), handR: s < T.clash ? V(0.32, 1.45, 0.25) : V(0.17, 1.17, 0.5)};
  }
  if (s >= T.burst) { // blasted down the street, into the building across it
    const k = clamp01((s - T.burst) / 0.45);
    eP = V(2.5 * easeOut(k), 1.4 * Math.sin(k * Math.PI * 0.5) + 0.0, lerp(ELEC_HOME.z, -20.25, easeOut(k)));
    eTumble = k < 1 ? k * 6.28 : 0; ePose = {mood: 'shock', armsUp: 1, blink: k >= 1 && Math.floor(s * 2) % 3 === 0};
  }
  const handW = (p: THREE.Vector3, rot: number, h: THREE.Vector3) => p.clone().add(h.clone().applyAxisAngle(V(0, 1, 0), rot));

  // ── beams ──
  const clashing = s >= T.clash && s < T.burst + 0.05;
  const cz = clashZ(s);
  const dHands = [handW(dP, dRot, V(-0.17, 1.17, 0.58)), handW(dP, dRot, V(0.17, 1.17, 0.58))];
  const eHands = [handW(eP, eRot, V(-0.17, 1.17, 0.58)), handW(eP, eRot, V(0.17, 1.17, 0.58))];
  const meet = V(0, 1.2, cz);
  const fr = Math.floor(s * 30);

  // ── sparks (ceiling burst at the drop, skid trail on the street) ──
  const sparks: {p: THREE.Vector3; d: THREE.Vector3}[] = [];
  if (s > T.drop - 0.1 && s < T.drop + 0.9) for (let n = 0; n < 40; n++) {
    const t = s - (T.drop - 0.1) - hash(n, 30) * 0.25; if (t < 0) continue;
    const v = V((hash(n, 31) - 0.5) * 3, -hash(n, 32) * 2, (hash(n, 33) - 0.5) * 3);
    const p = V(0, 2.75, -4).add(v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0));
    if (p.y > 0.02) sparks.push({p, d: v.clone().add(V(0, -9.8 * t, 0))});
  }
  if (q > 0.73 && q < 1.35) for (let n = 0; n < 36; n++) {
    const t = ((q * 3 + hash(n, 40)) % 1) * 0.3;
    const base = V((hash(n, 41) - 0.5) * 0.4, 0.05, fl.p.z + 0.2);
    const v = V((hash(n, 42) - 0.5) * 3, 1 + hash(n, 43) * 2.5, 2 + hash(n, 44) * 3);
    sparks.push({p: base.add(v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0)), d: v});
  }

  // ── dust & smoke puffs ──
  const puffs: {p: THREE.Vector3; s: number; o: number}[] = [];
  if (q > TAU_WALL) for (let n = 0; n < 12; n++) {
    const t = q - TAU_WALL;
    puffs.push({p: V((hash(n, 50) - 0.5) * 3, 0.5 + hash(n, 51) * 2.2 + t * 0.3, WALL_Z - 0.5 - t * (1.5 + hash(n, 52) * 2)), s: 0.8 + t * 1.6, o: 0.55 * Math.exp(-t * 0.6)});
  }
  if (s > T.burst) for (let n = 0; n < 12; n++) {
    const t = s - T.burst;
    puffs.push({p: V((hash(n, 60) - 0.5) * 4, 0.6 + hash(n, 61) * 2 + t * 0.4, -19.5 + (hash(n, 62) - 0.5) * 2), s: 1.2 + t * 2.2, o: 0.7 * Math.exp(-t * 0.35)});
  }

  return (
    <>
      <color attach="background" args={['#05070f']} />
      <fog attach="fog" args={['#0a0f1f', 14, 60]} />
      <hemisphereLight args={['#9fb4e0', '#2a2228', inside ? 0.35 * flick + 0.05 + (s >= T.dark ? 0.3 : 0) : 0.3]} />
      <directionalLight position={[0, 2, 3]} color="#fff4ea" intensity={s >= T.card1 && s < T.dash ? 2.2 : s >= T.hit - 0.1 && s < T.stopEnd ? 1.2 : 0} />
      {/* corridor ceiling lights: cool white, then flicker, then red emergency */}
      {[-0.5, -3.2].map((z, n) => <pointLight key={n} position={[0, 2.6, z]} color={s < T.dark ? '#e6f1ff' : '#ff5a48'} intensity={(s < T.dark ? 9 * flick : 3.2 * emerg) * (inside ? 1 : 0)} distance={9} decay={1.6} />)}
      {/* street: moon with shadows + sodium lamps */}
      <directionalLight position={[-8, 14, -2]} color="#9ab8ff" intensity={inside ? 0.0 : 0.75} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-near={1} shadow-camera-far={50} shadow-bias={-0.0005} />
      <directionalLight position={[2, 8, 6]} color="#dfe9ff" intensity={inside ? 1.4 * (flick + emerg * 0.3) : 0} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-camera-near={1} shadow-camera-far={30} shadow-bias={-0.0005} />
      {[[-4.2, -7.6], [4.6, -16.8]].map(([x, z], n) => <pointLight key={'l' + n} position={[x, 4.4, z]} color="#ffb85a" intensity={inside ? 0 : 26} distance={14} decay={1.5} />)}
      {/* lightning light */}
      <pointLight position={[0.6, 1.6, dHands[0].z - 1.4]} color="#ff3a2a" intensity={clashing ? 9 + 3 * Math.sin(s * 40) : (s > T.hit - 0.1 && s < T.stopEnd ? 10 : 0)} distance={9} decay={1.6} />
      <pointLight position={[-0.6, 1.6, ELEC_HOME.z + 1.4]} color="#4aa8ff" intensity={(clashing ? 9 + 3 * Math.sin(s * 37 + 1) : 0) + (s > T.wire && s < T.clash ? 10 : 0)} distance={9} decay={1.6} />
      <pointLight position={[0, 1.3, cz]} color="#ffffff" intensity={clashing ? 14 : s > T.burst && s < T.burst + 0.4 ? 90 * (1 - (s - T.burst) / 0.4) : 0} distance={10} decay={1.5} />

      {/* ── corridor ── */}
      <mesh material={m.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1.25]} receiveShadow><planeGeometry args={[3, 8.5]} /></mesh>
      <mesh material={m.ceil} rotation={[Math.PI / 2, 0, 0]} position={[0, 2.8, -1.25]}><planeGeometry args={[3, 8.5]} /></mesh>
      {[-0.5, -2.0, -3.2].map((z) => (s > T.drop - 0.05 && z === -3.2 ? null : <mesh key={z} material={m.panel} position={[0, 2.78, z]}><boxGeometry args={[0.9, 0.03, 0.5]} /></mesh>))}
      {s > T.drop - 0.05 ? (() => { // the ceiling panel, falling
        const t = Math.max(0, s - T.drop + 0.05);
        return <mesh material={m.ceil} position={[0.3, Math.max(0.05, 2.75 - 4.9 * t * t), -3.6]} rotation={[t * 3, 0.4, t * 2]} castShadow><boxGeometry args={[0.9, 0.04, 0.6]} /></mesh>;
      })() : null}
      {[-1.5, 1.5].map((x) => (
        <group key={x}>
          <mesh material={m.wallL} position={[x, 1.4, -1.25]} rotation={[0, -Math.sign(x) * Math.PI / 2, 0]} receiveShadow><planeGeometry args={[8.5, 2.8]} /></mesh>
          {[0.6, -2.6].map((z) => <mesh key={z} material={m.door} position={[x - Math.sign(x) * 0.02, 1.05, z]}><boxGeometry args={[0.04, 2.1, 1.0]} /></mesh>)}
        </group>
      ))}
      <mesh material={m.wallL} position={[0, 1.4, 3]} rotation={[0, Math.PI, 0]}><planeGeometry args={[3, 2.8]} /></mesh>

      {/* ── the end wall (breakable) + hospital facade seen from the street ── */}
      {BRICKS.map((b, n) => { const st = brickAt(b, q); return <mesh key={n} geometry={m.brickGeo} material={m.brick} position={st.p} rotation={[st.r.x, st.r.y, st.r.z]} castShadow receiveShadow />; })}
      {[[-4.6, 3.2], [4.6, 3.2]].map(([x, wd], n) => <mesh key={n} material={m.facade} position={[x, 4.5, WALL_Z - 0.32]} rotation={[0, Math.PI, 0]}><planeGeometry args={[6.2, 9]} /></mesh>)}
      <mesh material={m.facade} position={[0, 5.9, WALL_Z - 0.32]} rotation={[0, Math.PI, 0]}><planeGeometry args={[3.0, 6.2]} /></mesh>
      <mesh material={m.sign} position={[0, 3.6, WALL_Z - 0.36]}><boxGeometry args={[0.9, 0.28, 0.05]} /></mesh>
      <mesh material={m.sign} position={[0, 3.6, WALL_Z - 0.36]}><boxGeometry args={[0.28, 0.9, 0.05]} /></mesh>

      {/* ── street ── */}
      <mesh material={m.walk} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, -7]} receiveShadow><planeGeometry args={[40, 2.4]} /></mesh>
      <mesh material={m.asphalt} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, -13.5]} receiveShadow><planeGeometry args={[60, 10.6]} /></mesh>
      {Array.from({length: 9}, (_, n) => <mesh key={n} material={m.line} rotation={[-Math.PI / 2, 0, 0]} position={[-16 + n * 4, 0.01, -13.5]}><planeGeometry args={[1.8, 0.14]} /></mesh>)}
      <mesh material={m.walk} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, -20]} receiveShadow><planeGeometry args={[60, 2.4]} /></mesh>
      {s > T.burst + 0.4 ? <mesh material={m.crater} position={[2.5, 2.2, -20.47]}><planeGeometry args={[3.4, 3.4]} /></mesh> : null}
      {[[-9, 9, 11], [3, 12, 10], [14, 8, 12]].map(([x, h, wd], n) => <mesh key={n} material={n === 1 ? m.far2 : m.far1} position={[x, h / 2, -21.5]}><boxGeometry args={[wd, h, 2]} /></mesh>)}
      {[[4.4, -8.0], [13, -8.0]].map(([x, z], n) => (
        <group key={n}>
          <mesh material={m.pole} position={[x, 3.3, z]} castShadow><cylinderGeometry args={[0.1, 0.12, 6.6, 10]} /></mesh>
          <mesh material={m.pole} position={[x, 6.2, z]}><boxGeometry args={[1.6, 0.1, 0.1]} /></mesh>
        </group>
      ))}
      {[-0.6, 0.6].map((dx) => <mesh key={dx} material={m.wire} position={[4.4, 6.25, -8.0 + dx * 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, 17, 5]} /></mesh>)}
      {[[-4.2, -7.6], [4.6, -16.8]].map(([x, z], n) => (
        <group key={'p' + n}>
          <mesh material={m.lampPost} position={[x, 2.25, z]}><cylinderGeometry args={[0.06, 0.08, 4.5, 8]} /></mesh>
          <mesh material={m.lampHead} position={[x, 4.45, z]}><boxGeometry args={[0.5, 0.12, 0.25]} /></mesh>
        </group>
      ))}

      {/* ── fighters ── */}
      <group position={dP}>
        <Hero at={V(0, 0, 0)} rotY={dRot} pose={dPose} kit={dk} />
      </group>
      {s > T.hit - 0.12 && s < T.stopEnd + 0.1 ? <mesh geometry={m.plane} material={m.fist} position={handW(dP, dRot, V(0.05, 1.33, 0.66))} scale={0.42 + 0.08 * Math.sin(s * 50)} onUpdate={(o) => o.lookAt(shot(s).pos)} /> : null}
      {s >= T.stopEnd ? dHands.map((h, n) => ( // defib paddles
        <group key={n} position={h} rotation={[0, dRot, 0]}>
          <mesh material={m.paddle} castShadow><boxGeometry args={[0.13, 0.17, 0.07]} /></mesh>
          <mesh material={m.paddleFace} position={[0, 0, 0.04]}><boxGeometry args={[0.12, 0.15, 0.015]} /></mesh>
        </group>
      )) : null}
      <group position={eP.clone().add(V(0, 0.8 - 0.62 * eLie, 0))} rotation={[eTumble + eLie * -1.45, eRot, 0]}>
        <Hero at={V(0, -0.8, 0)} rotY={0} pose={ePose} kit={ek} />
      </group>

      {/* live wire: from the pole down into the electrician's hand, crackling */}
      {s > T.wire - 0.1 && s < T.burst ? (() => {
        const hand = s < T.clash ? handW(eP, eRot, V(0.32, 1.45, 0.25)) : eHands[1];
        const top = V(4.4, 6.2, -8.0);
        const drop = clamp01((s - T.wire + 0.1) / 0.25);
        const end = top.clone().lerp(hand, drop);
        const pts = Array.from({length: 13}, (_, i) => { const k = i / 12; return top.clone().lerp(end, k).add(V(0, -Math.sin(k * Math.PI) * 0.9, 0)); });
        return (
          <>
            {pts.slice(1).map((p, i) => { const a = pts[i]; const d = p.clone().sub(a); return <group key={i} position={a.clone().add(p).multiplyScalar(0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())}><mesh material={m.wire} scale={[0.025, d.length(), 0.025]} geometry={CYL} /></group>; })}
            {[0, 1, 2].map((n) => { const i = Math.floor(hash(fr + n * 7, 2) * 10); return <Bolt key={n} a={pts[i]} b={pts[Math.min(12, i + 2)].clone().add(V(0.2, 0.1, 0))} seed={fr * 3 + n} jag={0.35} core={m.blueCore} glow={m.blueGlow} w={0.012} />; })}
            <mesh geometry={m.plane} material={m.orb} position={hand} scale={0.7 + 0.2 * Math.sin(s * 47)} onUpdate={(o) => o.lookAt(shot(s).pos)} />
          </>
        );
      })() : null}

      {/* the beam clash */}
      {clashing ? (
        <>
          {[0, 1, 2].map((n) => <Bolt key={'r' + n} a={dHands[n % 2]} b={meet} seed={fr * 5 + n} jag={0.6 + n * 0.2} core={m.redCore} glow={m.redGlow} w={n ? 0.018 : 0.035} />)}
          {[0, 1, 2].map((n) => <Bolt key={'b' + n} a={eHands[n % 2]} b={meet} seed={fr * 5 + n + 50} jag={0.6 + n * 0.2} core={m.blueCore} glow={m.blueGlow} w={n ? 0.018 : 0.035} />)}
          {[0, 1, 2, 3].map((n) => <Bolt key={'x' + n} a={meet} b={meet.clone().add(V((hash(fr, n) - 0.5) * 3, (hash(fr, n + 9) - 0.3) * 2.4, (hash(fr, n + 17) - 0.5) * 2))} seed={fr * 7 + n} jag={0.4} core={n % 2 ? m.redCore : m.blueCore} glow={n % 2 ? m.redGlow : m.blueGlow} w={0.012} />)}
          <mesh geometry={m.plane} material={m.orb} position={meet} scale={1.2 + 0.25 * Math.sin(s * 31) + ramp(s, T.orbit, T.burst) * 1.2} onUpdate={(o) => o.lookAt(shot(s).pos)} />
        </>
      ) : null}
      {s > T.burst && s < T.burst + 0.5 ? <mesh geometry={m.plane} material={m.orb} position={V(0, 1.3, -12)} scale={14 * easeOut((s - T.burst) / 0.5)} onUpdate={(o) => o.lookAt(shot(s).pos)} /> : null}

      {sparks.map((sp, n) => (
        <mesh key={'s' + n} geometry={m.sparkGeo} material={m.spark} position={sp.p} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), sp.d.clone().normalize())} />
      ))}
      {puffs.map((pf, n) => {
        const mat = m.smoke[n % m.smoke.length];
        mat.opacity = pf.o;
        return <mesh key={'d' + n} geometry={m.plane} material={mat} position={pf.p} scale={pf.s} onUpdate={(o) => o.lookAt(shot(s).pos)} renderOrder={4} />;
      })}
    </>
  );
};

// ───────────────────────── 2D layer: impact frames, speed lines, name cards ─────────────────────────
export const SpeedLines: React.FC<{o: number; seed: number; radial?: boolean; col?: string}> = ({o, seed, radial = true, col = '#fff'}) => (
  <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: o}}>
    {Array.from({length: 64}, (_, n) => {
      if (!radial) {
        const y = hash(seed, n) * H, len = 300 + hash(seed, n + 70) * 700, x = hash(seed, n + 140) * W;
        return <rect key={n} x={x - len / 2} y={y} width={len} height={2 + hash(seed, n + 9) * 6} fill={col} opacity={0.7} />;
      }
      const a = (n / 64) * Math.PI * 2 + hash(seed, n) * 0.08;
      const r0 = 330 + hash(seed, n + 3) * 260, r1 = 1400;
      const wd = 0.008 + hash(seed, n + 6) * 0.018;
      const cx = W / 2, cy = H * 0.45;
      const p = (r: number, da: number) => `${cx + Math.cos(a + da) * r},${cy + Math.sin(a + da) * r}`;
      return <polygon key={n} points={`${p(r0, 0)} ${p(r1, wd)} ${p(r1, -wd)}`} fill={col} />;
    })}
  </svg>
);
export const NameCard: React.FC<{s: number; at: number; name: string; pay: string; col: string; side: 1 | -1; size?: number}> = ({s, at, name, pay, col, side, size = 150}) => {
  if (s < at || s > at + 0.62) return null;
  const k = easeOut((s - at) / 0.12);
  const jolt = kick(s, at + 0.02, 14) * 18;
  return (
    <div style={{position: 'absolute', left: 0, top: 1000, width: W, height: 420, transform: `translateX(${(1 - k) * 1100 * side}px) rotate(${-6 * side}deg) translateY(${jolt}px)`}}>
      <div style={{position: 'absolute', left: -60, right: -60, top: 60, height: 300, background: col, boxShadow: '0 0 0 10px #0b0b10'}} />
      <div style={{position: 'absolute', left: 0, width: W, top: 90 + (150 - size) * 0.5, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: size, whiteSpace: 'nowrap', lineHeight: 1, color: '#fff', WebkitTextStroke: '14px #0b0b10', paintOrder: 'stroke fill', letterSpacing: -2}}>{name}</div>
      <div style={{position: 'absolute', left: 0, width: W, top: 250, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 82, color: '#ffe04a', WebkitTextStroke: '10px #0b0b10', paintOrder: 'stroke fill'}}>{pay}</div>
    </div>
  );
};

export const JobFightTest: React.FC = () => {
  const f = useCurrentFrame();
  const s = f / FPS;
  const c = shot(s);
  const impact = (s >= T.hit && s < T.hit + 2 / FPS) || (s >= T.burst && s < T.burst + 3 / FPS);
  const flash = Math.max(kick(s, T.burst + 3 / FPS, 2.2), s > T.hit + 2 / FPS ? kick(s, T.hit + 2 / FPS, 14) * 0.6 : 0, s > T.land ? kick(s, T.land, 20) * 0.25 : 0);
  const dashLines = s >= T.dash + 0.1 && s < T.hit ? 0.75 : 0;
  const stopLines = s >= T.hit && s < T.stopEnd ? 1 : 0;
  const clashLines = s >= T.orbit && s < T.burst ? 0.35 + 0.4 * ramp(s, T.orbit, T.burst) : 0;
  const tint = s >= T.card1 && s < T.card2 ? 'rgba(230,60,40,0.16)' : s >= T.card2 && s < T.dash ? 'rgba(40,120,240,0.16)' : null;
  const sfx: [string, number, number][] = [
    ['bt-snap', T.snap - 0.02, 0.9],
    ['bt-spark', T.flick, 0.5], ['bt-spark', T.drop - 0.1, 0.8], ['powerdown', T.dark - 0.05, 0.5],
    ['bt-thud', T.land, 1.0], ['bt-crumble', T.land + 0.02, 0.25],
    ['slam', T.card1, 0.8], ['bt-shing', T.card1 + 0.02, 0.5], ['slam', T.card2, 0.8], ['bt-shing', T.card2 + 0.02, 0.5],
    ['bt-swoosh', T.dash + 0.08, 0.9], ['bt-swoosh', T.dash + 0.36, 0.7],
    ['bt-hit', T.hit, 1.0], ['bt-shing', T.hit + 0.03, 0.7],
    ['bt-crumble', T.stopEnd + TAU_WALL / 0.3 - 0.04, 1.0], ['bt-glass', T.stopEnd + TAU_WALL / 0.3, 0.45], ['bt-hit', T.stopEnd + TAU_WALL / 0.3 - 0.02, 0.6],
    ['bt-thud', T.slowEnd + (0.73 - (T.slowEnd - T.stopEnd) * 0.3), 1.0], ['bt-spark', T.slowEnd + 0.45, 0.9], ['bt-spark', T.slowEnd + 0.8, 0.7],
    ['bt-buzz', T.wire - 0.05, 0.6], ['bt-spark', T.wire, 0.8], ['bt-charge', T.skidEnd - 0.2, 0.55],
    ['bt-hit', T.clash, 0.75], ['bt-clash', T.clash + 0.02, 0.9], ['bt-clash', T.clash + 2.0, 0.9], ['bt-buzz', T.clash + 0.4, 0.5],
    ['bt-swoosh', T.faceD, 0.5], ['bt-swoosh', T.faceE, 0.5], ['bt-swoosh', T.orbit, 0.6],
    ['bt-boom', T.burst, 1.0], ['bt-shing', T.burst + 0.02, 0.6], ['bt-crumble', T.burst + 0.6, 0.6], ['bt-glass', T.burst + 0.62, 0.35],
  ];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <div style={{position: 'absolute', inset: 0, filter: impact ? 'grayscale(1) invert(1) contrast(4) brightness(1.15)' : undefined}}>
        <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
          <Rig c={c} s={s} />
          <Scene s={s} f={f} />
          <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: 1.05, sat: 1.2, tint: [1.0, 0.98, 1.04], vig: 0.45, bloom: 0.6, grain: 0.02, ao: 0.6}} />
        </ThreeCanvas>
      </div>
      {tint ? <div style={{position: 'absolute', inset: 0, background: tint, mixBlendMode: 'multiply'}} /> : null}
      {dashLines ? <SpeedLines o={dashLines} seed={Math.floor(s * 30)} radial={false} /> : null}
      {stopLines || impact ? <SpeedLines o={1} seed={3} col={impact ? '#000' : '#fff'} /> : null}
      {clashLines ? <SpeedLines o={clashLines} seed={Math.floor(s * 15)} /> : null}
      <NameCard s={s} at={T.card1} name="DOCTOR" pay="$276K / YEAR" col="#d8322a" side={-1} />
      <NameCard s={s} at={T.card2} name="ELECTRICIAN" pay="$63K / YEAR" col="#2a6fd8" side={1} />
      {flash > 0.01 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: Math.min(1, flash)}} /> : null}
      {sfx.map(([file, t, v], k) => <Sequence key={k} from={Math.max(0, Math.round(t * FPS))} durationInFrames={110}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
