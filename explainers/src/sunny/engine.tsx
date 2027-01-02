// "Sunny" 3D look (2026-12-05): lit 3D worlds + chunky cartoon heroes with drawn faces,
// eye-level cameras, shallow depth of field. Built after the user asked for the look of
// a 3D-stickman reference reel; the LOOK is a genre (cartoon characters in a lit 3D
// world) - every character, prop and place here is our own design.
// Pipeline: scene (linear HDR, MSAA) -> AO from depth -> bloom (quarter res) -> lens blur
// + ACES + grade + vignette + grain. Deterministic: no Math.random anywhere.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useFrame, useThree} from '@react-three/fiber';
import {mergeGeometries, mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const W = 1080;
export const H = 1920;
export const INK = '#1b1418';
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smoother = (x: number) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const hash = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

export const canvasTex = (w: number, h: number, paint: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  paint(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
};
export const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({color, roughness: 0.8, metalness: 0, envMapIntensity: 0.7, ...o});

// ───────────────────────── ink outline (inverted hull) ─────────────────────────
const hullCache = new Map<string, THREE.ShaderMaterial>();
export const hullMat = (w = 0.012, color = INK) => {
  const key = `${w}|${color}`;
  if (!hullCache.has(key)) {
    hullCache.set(key, new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {w: {value: w}, c: {value: new THREE.Color(color)}},
      vertexShader: 'uniform float w; void main(){ vec3 n = normalize(normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vec3 nv = normalize(normalMatrix * n); mv.xyz += nv * w; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }',
    }));
  }
  return hullCache.get(key)!;
};
/** a mesh plus its ink hull. */
export const Ink: React.FC<{g: THREE.BufferGeometry; m: THREE.Material; w?: number; p?: THREE.Vector3Tuple; r?: THREE.Vector3Tuple; s?: THREE.Vector3Tuple | number; shadow?: boolean}> =
  ({g, m, w = 0.012, p, r, s, shadow = true}) => (
    <group position={p} rotation={r} scale={s as THREE.Vector3Tuple}>
      <mesh geometry={g} material={m} castShadow={shadow} receiveShadow />
      {w > 0 ? <mesh geometry={g} material={hullMat(w)} /> : null}
    </group>
  );

// ───────────────────────── limbs: stick segments with round joints ─────────────────────────
const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
export const UNIT_SPH = new THREE.SphereGeometry(1, 20, 14);
const UP = new THREE.Vector3(0, 1, 0);
export const Seg: React.FC<{a: THREE.Vector3; b: THREE.Vector3; r: number; m: THREE.Material; ink?: number}> = ({a, b, r, m, ink = 0.01}) => {
  const d = b.clone().sub(a);
  const len = Math.max(1e-4, d.length());
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  const mid = a.clone().add(b).multiplyScalar(0.5);
  return (
    <>
      <group position={mid} quaternion={q} scale={[r, len, r]}>
        <mesh geometry={UNIT_CYL} material={m} castShadow />
      </group>
      <group position={mid} quaternion={q} scale={[r + ink, len, r + ink]}>
        <mesh geometry={UNIT_CYL} material={hullMat(0.0001)} />
      </group>
      {[a, b].map((p, i) => (
        <group key={i} position={p}>
          <mesh geometry={UNIT_SPH} material={m} scale={r} castShadow />
          <mesh geometry={UNIT_SPH} material={hullMat(0.0001)} scale={r + ink} />
        </group>
      ))}
    </>
  );
};
/** 2-bone reach: elbow for shoulder a -> hand t, bending toward `bend`. */
export const elbow = (a: THREE.Vector3, t: THREE.Vector3, l1: number, l2: number, bend: THREE.Vector3) => {
  const d = t.clone().sub(a);
  const dist = Math.min(d.length(), l1 + l2 - 1e-3);
  const dir = d.clone().normalize();
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const side = bend.clone().sub(dir.clone().multiplyScalar(bend.dot(dir))).normalize();
  return a.clone().add(dir.multiplyScalar(x)).add(side.multiplyScalar(h));
};

// ───────────────────────── hero: chunky cartoon kid with a drawn face ─────────────────────────
export type Mood = 'smile' | 'grin' | 'shock' | 'worried' | 'smug' | 'angry';
export type Outfit = {coat: string; hat: string; trim: string; boots: string; skin: string; bare?: boolean; beard?: string; hair?: string; hairStyle?: 'quiff' | 'pigtails' | 'bun' | 'mop'; butler?: boolean; job?: 'doctor' | 'electrician' | 'firefighter' | 'chef' | 'carmech' | 'f1' | 'builder' | 'painter'};
export const PIP: Outfit = {coat: '#4f8f56', hat: '#d8432c', trim: '#f1e6cf', boots: '#6e4426', skin: '#f6f1e8'};
export type Pose = {
  walk?: number; // phase in radians
  walkAmt?: number; // 0 stand .. 1 full stride
  wave?: number; // 0..1 right arm wave amount
  t?: number; // seconds, drives the wave
  armsUp?: number; // 0..1 both arms thrown up
  lean?: number; // radians, forward lean
  look?: number; // head yaw radians
  nod?: number; // head pitch radians, negative = looking up
  blink?: boolean;
  mood?: Mood;
  tear?: number; // 0..1 watery eyes
  handL?: THREE.Vector3; // local-space hand targets (override)
  handR?: THREE.Vector3;
  stain?: number; // 0..1 blood on the right glove (butler only)
  gaze?: [number, number]; // blocky only: eyes look -1..1 (x right, y up) inside the face
};
export const HEAD_R = 0.27;
// face cap on the head sphere: front 1.8 rad wide, 1.5 rad tall (u left->right, v bottom->top)
const FACE_PHI = 1.8;
const FACE_THETA = 1.5;
const drawFace = (c: CanvasRenderingContext2D, mood: Mood, blink: boolean, tear = 0) => {
  const S = 512;
  c.clearRect(0, 0, S, S);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const ink = INK;
  const eye = (x: number, y: number, rx: number, ry: number, px: number, py: number, lid: number) => {
    if (blink) {
      c.strokeStyle = ink; c.lineWidth = 11;
      c.beginPath(); c.moveTo(x - rx, y + 4); c.quadraticCurveTo(x, y + ry * 0.45, x + rx, y + 4); c.stroke();
      return;
    }
    c.fillStyle = '#ffffff'; c.strokeStyle = ink; c.lineWidth = 10;
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = ink;
    c.beginPath(); c.ellipse(x + px, y + py, rx * 0.42, ry * 0.46, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(x + px + rx * 0.14, y + py - ry * 0.18, rx * 0.12, 0, Math.PI * 2); c.fill();
    if (lid > 0) { // heavy upper lid (smug / worried)
      c.fillStyle = PIP.skin; c.strokeStyle = ink; c.lineWidth = 10;
      c.beginPath(); c.ellipse(x, y, rx + 2, ry + 2, 0, Math.PI, Math.PI * 2); c.closePath();
      c.save(); c.clip(); c.fillRect(x - rx - 6, y - ry - 6, rx * 2 + 12, ry * lid * 2 + 6); c.restore();
      c.beginPath(); c.moveTo(x - rx, y - ry + ry * lid * 2); c.lineTo(x + rx, y - ry + ry * lid * 2); c.stroke();
    }
  };
  const shock = mood === 'shock';
  const ry = shock ? 84 : 74;
  const rx = shock ? 60 : 53;
  const lid = mood === 'smug' ? 0.42 : mood === 'worried' ? 0.18 : mood === 'angry' ? 0.24 : 0;
  const py = mood === 'worried' ? 6 : 4;
  eye(194, 262, rx, ry, 5, py, lid);
  eye(318, 262, rx, ry, -5, py, lid);
  // brows
  c.strokeStyle = ink; c.lineWidth = 12;
  const brow = (x: number, s: number) => {
    const lift = shock ? -30 : mood === 'worried' ? -8 : mood === 'smug' ? 6 : mood === 'angry' ? 22 : -6;
    const tilt = mood === 'worried' ? 14 * s : mood === 'smug' ? -6 * s : mood === 'angry' ? -22 * s : 0;
    c.beginPath(); c.moveTo(x - 40, 166 + lift + tilt); c.quadraticCurveTo(x, 154 + lift, x + 40, 166 + lift - tilt); c.stroke();
  };
  brow(194, 1); brow(318, -1);
  // mouth
  c.lineWidth = 13;
  if (mood === 'shock') {
    c.fillStyle = '#5a1d22';
    c.beginPath(); c.ellipse(256, 392, 36, 46, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#e8737a'; c.beginPath(); c.ellipse(256, 416, 21, 12, 0, 0, Math.PI * 2); c.fill();
  } else if (mood === 'grin') {
    c.fillStyle = '#5a1d22';
    c.beginPath(); c.moveTo(186, 362); c.quadraticCurveTo(256, 462, 326, 362); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(196, 367); c.lineTo(316, 367); c.lineTo(306, 383); c.lineTo(206, 383); c.fill();
  } else if (mood === 'worried') {
    c.beginPath(); c.moveTo(214, 392); c.quadraticCurveTo(236, 374, 256, 390); c.quadraticCurveTo(276, 406, 298, 386); c.stroke();
  } else if (mood === 'angry') {
    c.beginPath(); c.moveTo(208, 398); c.quadraticCurveTo(256, 362, 304, 398); c.stroke();
  } else if (mood === 'smug') {
    c.beginPath(); c.moveTo(212, 384); c.quadraticCurveTo(264, 406, 308, 366); c.stroke();
  } else {
    c.beginPath(); c.moveTo(204, 370); c.quadraticCurveTo(256, 424, 308, 370); c.stroke();
  }
  if (tear > 0 && !blink) { // welling tears under both eyes
    for (const x of [194, 318]) {
      c.fillStyle = `rgba(120,190,255,${0.85 * tear})`; c.strokeStyle = `rgba(27,20,24,${tear})`; c.lineWidth = 6;
      c.beginPath(); c.ellipse(x, 262 + ry - 4, rx * 0.8, 12, 0, 0, Math.PI); c.fill();
      const ty = 262 + ry + 10 + tear * 40;
      c.beginPath(); c.moveTo(x + rx * 0.5, ty - 22); c.quadraticCurveTo(x + rx * 0.5 + 14, ty, x + rx * 0.5, ty + 10); c.quadraticCurveTo(x + rx * 0.5 - 14, ty, x + rx * 0.5, ty - 22); c.fill(); c.stroke();
    }
  }
  // cheeks
  c.fillStyle = 'rgba(232,120,110,0.35)';
  c.beginPath(); c.ellipse(128, 356, 30, 17, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(384, 356, 30, 17, 0, 0, Math.PI * 2); c.fill();
};
const knitTex = (base: string) => canvasTex(256, 256, (c) => {
  c.fillStyle = base; c.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    c.fillStyle = 'rgba(0,0,0,0.13)'; c.fillRect(x, 0, 5, 256);
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(x + 8, 0, 4, 256);
  }
}, [6, 1]);
const coatTex = (base: string) => canvasTex(512, 256, (c) => {
  c.fillStyle = base; c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 900; i++) { // felt speckle
    c.fillStyle = hash(i, 50) < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)';
    c.fillRect(hash(i, 51) * 512, hash(i, 52) * 256, 3, 3);
  }
  c.strokeStyle = 'rgba(20,14,18,0.75)'; c.lineWidth = 5; c.lineCap = 'round';
  for (const x of [3, 509]) { c.beginPath(); c.moveTo(x, 18); c.lineTo(x, 238); c.stroke(); } // front seam (u=0 wraps to u=1)
  c.lineWidth = 4;
  for (const x of [66, 446]) { // pocket flaps
    c.beginPath(); c.moveTo(x - 28, 168); c.lineTo(x + 28, 168); c.lineTo(x + 24, 186); c.quadraticCurveTo(x, 194, x - 24, 186); c.closePath(); c.stroke();
  }
  c.strokeStyle = 'rgba(20,14,18,0.35)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(0, 34); c.lineTo(512, 34); c.stroke(); // hem stitch
});
const coatGeo = () => {
  const pts = [[0.0, 0.42], [0.25, 0.42], [0.275, 0.46], [0.255, 0.66], [0.215, 0.9], [0.16, 1.06], [0.1, 1.12], [0.0, 1.14]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 40);
  g.computeVertexNormals();
  return g;
};
export const useHeroKit = (o: Outfit) => useMemo(() => {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const faceTex = new THREE.CanvasTexture(cv);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 8;
  return {
    bare: !!o.bare,
    job: o.job === 'doctor' ? {kind: 'doctor' as const, tube: std('#20262e', {roughness: 0.35}), steel: std('#d6dbe0', {roughness: 0.2, metalness: 0.9, envMapIntensity: 1.4}), pen: std('#2f6fd6', {roughness: 0.4}),
        loop: new THREE.TorusGeometry(0.15, 0.013, 8, 40, Math.PI * 1.25), drop: new THREE.CylinderGeometry(0.013, 0.013, 0.26, 8), disc: new THREE.CylinderGeometry(0.035, 0.035, 0.02, 20)}
      : o.job === 'electrician' ? {kind: 'electrician' as const, shell: std('#f5c518', {roughness: 0.32, metalness: 0.05, envMapIntensity: 1.2}), band: std('#e9eef0', {roughness: 0.25, emissive: '#5c6266', emissiveIntensity: 0.6}),
        belt: std('#5a3a1e', {roughness: 0.7}), pouch: std('#6e4a28', {roughness: 0.75}), tool: std('#c8312a', {roughness: 0.4}),
        dome: new THREE.SphereGeometry(HEAD_R * 1.12, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), brim: new THREE.CylinderGeometry(HEAD_R * 1.32, HEAD_R * 1.36, 0.03, 40), ridge: new THREE.BoxGeometry(0.05, 0.05, HEAD_R * 2.1),
        ring: (y: number) => new THREE.TorusGeometry(0.262 - (y - 0.62) * 0.16, 0.016, 8, 40), beltGeo: new THREE.TorusGeometry(0.262, 0.03, 10, 40)}
      : o.job === 'firefighter' ? {kind: 'firefighter' as const, shell: std('#c41e22', {roughness: 0.28, metalness: 0.1, envMapIntensity: 1.3}), shield: std('#f2c230', {roughness: 0.35, metalness: 0.4}),
        lime: std('#d9f23a', {roughness: 0.3, emissive: '#6d7a10', emissiveIntensity: 0.7}), silver: std('#e4e8ea', {roughness: 0.25, emissive: '#6a6e70', emissiveIntensity: 0.7}),
        tank: std('#e9c228', {roughness: 0.3, metalness: 0.4}), strap: std('#26282c', {roughness: 0.7}),
        dome: new THREE.SphereGeometry(HEAD_R * 1.12, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), brim: new THREE.CylinderGeometry(HEAD_R * 1.38, HEAD_R * 1.42, 0.03, 40), comb: new THREE.BoxGeometry(0.05, 0.06, HEAD_R * 2.0),
        ring: (y: number) => new THREE.TorusGeometry(0.262 - (y - 0.62) * 0.16, 0.017, 8, 40), tankGeo: new THREE.CylinderGeometry(0.085, 0.085, 0.42, 20)}
      : o.job === 'chef' ? {kind: 'chef' as const, cloth: std('#fbfaf6', {roughness: 0.85}), knot: std('#d8322a', {roughness: 0.6}), btn: std('#1d1d22', {roughness: 0.4}),
        tube: new THREE.CylinderGeometry(HEAD_R * 0.82, HEAD_R * 0.9, 0.3, 32, 1, true), puff: new THREE.SphereGeometry(HEAD_R * 1.02, 32, 16)}
      : o.job === 'carmech' ? {kind: 'carmech' as const, cap: std(o.hat, {roughness: 0.7}), patch: std('#f4f1e8', {roughness: 0.6}), patchInk: std('#c8312a', {roughness: 0.5}), rag: std('#c8312a', {roughness: 0.9}), grease: std('#2a2622', {roughness: 0.9}),
        dome: new THREE.SphereGeometry(HEAD_R * 1.06, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.46), bill: new THREE.CylinderGeometry(HEAD_R * 0.75, HEAD_R * 0.75, 0.025, 32, 1, false, -Math.PI / 2, Math.PI)}
      : o.job === 'f1' ? {kind: 'f1' as const, shell: std(o.hat, {roughness: 0.18, metalness: 0.2, envMapIntensity: 1.5}), stripe: std(o.trim, {roughness: 0.3, emissive: o.trim, emissiveIntensity: 0.35}),
        visor: std('#16181d', {roughness: 0.05, metalness: 0.6, envMapIntensity: 2}), cup: std('#1d1f24', {roughness: 0.4}),
        dome: new THREE.SphereGeometry(HEAD_R * 1.13, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), cupGeo: new THREE.CylinderGeometry(0.075, 0.075, 0.05, 24),
        ring: (y: number) => new THREE.TorusGeometry(0.262 - (y - 0.62) * 0.16, 0.017, 8, 40)}
      : o.job === 'builder' ? {kind: 'builder' as const, shell: std(o.hat, {roughness: 0.3, metalness: 0.05, envMapIntensity: 1.2}), band: std('#e9eef0', {roughness: 0.25, emissive: '#5c6266', emissiveIntensity: 0.6}),
        belt: std('#5a3a1e', {roughness: 0.7}), pouch: std('#6e4a28', {roughness: 0.75}),
        dome: new THREE.SphereGeometry(HEAD_R * 1.12, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), brim: new THREE.CylinderGeometry(HEAD_R * 1.32, HEAD_R * 1.36, 0.03, 40), ridge: new THREE.BoxGeometry(0.05, 0.05, HEAD_R * 2.1),
        ring: (y: number) => new THREE.TorusGeometry(0.262 - (y - 0.62) * 0.16, 0.017, 8, 40), beltGeo: new THREE.TorusGeometry(0.262, 0.03, 10, 40)}
      : o.job === 'painter' ? {kind: 'painter' as const, cap: std(o.hat, {roughness: 0.8}), dabs: ['#19d3ff', '#ff3fa4', '#ffd21a', '#19d3ff', '#7aff3a'].map((c) => std(c, {roughness: 0.35})),
        dome: new THREE.SphereGeometry(HEAD_R * 1.06, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.42), bill: new THREE.CylinderGeometry(HEAD_R * 0.62, HEAD_R * 0.62, 0.022, 32, 1, false, -Math.PI / 2, Math.PI)}
      : null,
    butler: o.butler ? {shirt: std('#f4efe4', {roughness: 0.8}), tie: std('#17151c', {roughness: 0.5}), blood: std('#b0121c', {roughness: 0.6}), cuff: new THREE.CylinderGeometry(0.062, 0.075, 0.06, 24)} : null,
    beard: o.beard ? std(o.beard, {roughness: 0.95}) : null,
    beardGeo: new THREE.IcosahedronGeometry(1, 3),
    hair: o.hair ? std(o.hair, {roughness: 0.45}) : null,
    hairStyle: o.hairStyle ?? 'quiff',
    hairGeo: new THREE.SphereGeometry(HEAD_R * 1.05, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.46),
    cv, ctx: cv.getContext('2d')!, faceTex,
    faceGeo: new THREE.SphereGeometry(HEAD_R * 1.004, 48, 32, Math.PI / 2 - FACE_PHI / 2, FACE_PHI, Math.PI / 2 - FACE_THETA * 0.55, FACE_THETA),
    faceMat: new THREE.MeshStandardMaterial({map: faceTex, transparent: true, roughness: 0.55, envMapIntensity: 0.6, polygonOffset: true, polygonOffsetFactor: -2}),
    headGeo: new THREE.SphereGeometry(HEAD_R, 48, 32),
    skin: std(o.skin, {roughness: 0.55}),
    coat: std('#ffffff', {roughness: 0.78, map: coatTex(o.coat)}),
    coatGeo: coatGeo(),
    collarGeo: new THREE.TorusGeometry(0.105, 0.04, 12, 32),
    trim: std(o.trim, {roughness: 0.9}),
    hatGeo: new THREE.SphereGeometry(HEAD_R * 1.07, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.4),
    hat: std('#ffffff', {map: knitTex(o.hat), roughness: 0.95}),
    brimGeo: new THREE.TorusGeometry(HEAD_R * 1.03, 0.05, 12, 40),
    brim: std(o.hat, {roughness: 0.95, color: new THREE.Color(o.hat).multiplyScalar(0.82)}),
    pomGeo: new THREE.IcosahedronGeometry(0.075, 2),
    limb: std(INK, {roughness: 0.6}),
    mitt: std(o.hat, {roughness: 0.9}),
    boot: std(o.boots, {roughness: 0.6}),
    bootGeo: new THREE.SphereGeometry(0.085, 20, 14),
    btnGeo: new THREE.CylinderGeometry(0.022, 0.022, 0.02, 12),
    btn: std('#5b3a22', {roughness: 0.5}),
  };
}, [o]);

export const Hero: React.FC<{at: THREE.Vector3; rotY?: number; pose: Pose; kit: ReturnType<typeof useHeroKit>; scale?: number}> = ({at, rotY = 0, pose, kit, scale = 1}) => {
  const {walk = 0, walkAmt = 0, wave = 0, t = 0, armsUp = 0, lean = 0, look = 0, blink = false, mood = 'smile', tear = 0} = pose;
  drawFace(kit.ctx, mood, blink, tear);
  kit.faceTex.needsUpdate = true;
  const bob = Math.abs(Math.sin(walk)) * 0.03 * walkAmt;
  const sway = Math.sin(walk) * 0.04 * walkAmt;
  const step = (s: number) => ({z: Math.sin(walk + (s > 0 ? 0 : Math.PI)) * 0.2 * walkAmt, y: Math.max(0, Math.cos(walk + (s > 0 ? 0 : Math.PI))) * 0.1 * walkAmt});
  const hipY = 0.48 + bob;
  const legs = [-1, 1].map((s) => {
    const f = step(s);
    return {hip: V(0.09 * s, hipY, 0), ankle: V(0.1 * s, 0.085 + f.y, f.z), s};
  });
  const shY = 0.99 + bob;
  const shoulder = (s: number) => V(0.17 * s, shY, 0.0);
  const idleHand = (s: number) => {
    const f = step(-s);
    return V(0.3 * s, 0.6 + bob, 0.04 + f.z * 0.6);
  };
  const upHand = (s: number) => V(0.42 * s, 1.62, 0.08);
  const waveHand = V(0.4 + Math.sin(t * 11) * 0.09, 1.42 + Math.cos(t * 11) * 0.03, 0.1);
  const hand = (s: number) => {
    let h = idleHand(s).lerp(upHand(s), armsUp);
    if (s > 0) h = h.lerp(waveHand, wave);
    if (s > 0 && pose.handR) h = pose.handR.clone();
    if (s < 0 && pose.handL) h = pose.handL.clone();
    return h;
  };
  const arms = [-1, 1].map((s) => {
    const a = shoulder(s);
    const h = hand(s);
    const e = elbow(a, h, 0.27, 0.27, V(0.6 * s, -0.5, -0.3));
    return {a, e, h, s};
  });
  return (
    <group position={at} rotation={[0, rotY, 0]} scale={scale}>
      <group rotation={[lean, 0, sway]}>
        {legs.map((l) => <Seg key={l.s} a={l.hip} b={l.ankle} r={0.026} m={kit.limb} />)}
        {legs.map((l) => (
          <group key={'b' + l.s} position={[l.ankle.x, l.ankle.y - 0.035, l.ankle.z + 0.045]}>
            <mesh geometry={kit.bootGeo} material={kit.boot} scale={[0.95, 0.62, 1.45]} castShadow />
            <mesh geometry={kit.bootGeo} material={hullMat(0.012)} scale={[0.95, 0.62, 1.45]} />
          </group>
        ))}
        <group position={[0, bob, 0]}>
          <Ink g={kit.coatGeo} m={kit.coat} w={0.013} />
          <Ink g={kit.collarGeo} m={kit.trim} w={0.01} p={[0, 1.1, 0]} r={[Math.PI / 2, 0, 0]} />
          {kit.butler ? ( // shirt front and bow tie
            <>
              <Ink g={UNIT_SPH} m={kit.butler.shirt} w={0.008} p={[0, 0.93, 0.115]} r={[-0.28, 0, 0]} s={[0.095, 0.19, 0.1]} />
              {[-1, 1].map((s) => <Ink key={s} g={UNIT_SPH} m={kit.butler!.tie} w={0.006} p={[0.052 * s, 1.07, 0.17]} r={[0, 0, 0.25 * s]} s={[0.055, 0.04, 0.03]} />)}
            </>
          ) : null}
          {kit.job?.kind === 'doctor' ? ( // stethoscope round the neck + a pen in the chest pocket
            <>
              <Ink g={kit.job.loop} m={kit.job.tube} w={0.005} p={[0, 1.07, 0.02]} r={[Math.PI / 2 + 0.35, 0, Math.PI * 0.875]} />
              {[-1, 1].map((s) => <Ink key={s} g={(kit.job as {drop: THREE.BufferGeometry}).drop} m={(kit.job as {tube: THREE.Material}).tube} w={0.005} p={[0.1 * s, 0.93, 0.2]} r={[0.32, 0, 0.12 * s]} />)}
              <Ink g={kit.job.disc} m={kit.job.steel} w={0.006} p={[0.11, 0.8, 0.245]} r={[Math.PI / 2 - 0.3, 0, 0]} />
              <mesh material={kit.job.pen} position={[-0.12, 0.93, 0.24]} rotation={[-0.3, 0, 0]}><boxGeometry args={[0.018, 0.1, 0.018]} /></mesh>
            </>
          ) : null}
          {kit.job?.kind === 'electrician' ? ( // hi-vis bands + tool belt with pouches
            <>
              {[0.62, 0.8].map((y) => <mesh key={y} geometry={(kit.job as {ring: (y: number) => THREE.BufferGeometry}).ring(y)} material={(kit.job as {band: THREE.Material}).band} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} />)}
              <Ink g={kit.job.beltGeo} m={kit.job.belt} w={0.006} p={[0, 0.5, 0]} r={[Math.PI / 2, 0, 0]} s={[1.03, 1.03, 1]} />
              {[-1, 1].map((s) => (
                <group key={s} position={[0.2 * s, 0.44, 0.16]} rotation={[0, 0.7 * s, 0]}>
                  <Ink g={UNIT_SPH} m={(kit.job as {pouch: THREE.Material}).pouch} w={0.006} s={[0.07, 0.085, 0.045]} />
                  <mesh material={(kit.job as {tool: THREE.Material}).tool} position={[0, 0.09, 0]}><boxGeometry args={[0.03, 0.08, 0.03]} /></mesh>
                </group>
              ))}
            </>
          ) : null}
          {kit.job?.kind === 'firefighter' ? ( // two-tone reflective bands + an air tank on the back
            <>
              {[0.6, 0.82].map((y) => (
                <group key={y}>
                  <mesh geometry={(kit.job as {ring: (y: number) => THREE.BufferGeometry}).ring(y)} material={(kit.job as {lime: THREE.Material}).lime} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 1.6]} />
                  <mesh geometry={(kit.job as {ring: (y: number) => THREE.BufferGeometry}).ring(y)} material={(kit.job as {silver: THREE.Material}).silver} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.01, 1.01, 0.6]} />
                </group>
              ))}
              <Ink g={kit.job.tankGeo} m={kit.job.tank} w={0.008} p={[0, 0.84, -0.27]} />
              {[-1, 1].map((s) => <mesh key={s} material={(kit.job as {strap: THREE.Material}).strap} position={[0.1 * s, 0.9, 0.0]} rotation={[0, 0, 0.12 * s]}><boxGeometry args={[0.035, 0.42, 0.53]} /></mesh>)}
            </>
          ) : null}
          {kit.job?.kind === 'carmech' ? ( // name patch, a shop rag in the back pocket, a grease smear
            <>
              <Ink g={UNIT_SPH} m={kit.job.patch} w={0.006} p={[-0.1, 0.9, 0.225]} r={[-0.3, -0.35, 0]} s={[0.065, 0.038, 0.012]} />
              <mesh geometry={UNIT_SPH} material={kit.job.patchInk} position={[-0.1, 0.9, 0.237]} rotation={[-0.3, -0.35, 0]} scale={[0.04, 0.008, 0.006]} />
              <Ink g={UNIT_SPH} m={kit.job.rag} w={0.007} p={[0.17, 0.42, -0.2]} r={[0.2, 0, 0.25]} s={[0.05, 0.11, 0.02]} />
              <mesh geometry={UNIT_SPH} material={kit.job.grease} position={[0.12, 0.66, 0.245]} rotation={[-0.2, 0.4, 0.5]} scale={[0.05, 0.018, 0.008]} />
            </>
          ) : null}
          {kit.job?.kind === 'builder' ? ( // hi-vis vest bands + tool belt
            <>
              {[0.62, 0.82].map((y) => <mesh key={y} geometry={(kit.job as {ring: (y: number) => THREE.BufferGeometry}).ring(y)} material={(kit.job as {band: THREE.Material}).band} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.01, 1.01, 1.5]} />)}
              <Ink g={kit.job.beltGeo} m={kit.job.belt} w={0.006} p={[0, 0.5, 0]} r={[Math.PI / 2, 0, 0]} s={[1.03, 1.03, 1]} />
              {[-1, 1].map((s) => <Ink key={s} g={UNIT_SPH} m={(kit.job as {pouch: THREE.Material}).pouch} w={0.006} p={[0.2 * s, 0.44, 0.16]} r={[0, 0.7 * s, 0]} s={[0.07, 0.085, 0.045]} />)}
            </>
          ) : null}
          {kit.job?.kind === 'painter' ? ( // paint dabs all over the white overalls
            <>
              {([[0.12, 0.66, 0.245], [-0.1, 0.8, 0.228], [0.03, 0.5, 0.255], [-0.16, 0.57, 0.215], [0.15, 0.86, 0.2]] as [number, number, number][]).map((q, n) => (
                <mesh key={n} geometry={UNIT_SPH} material={(kit.job as {dabs: THREE.Material[]}).dabs[n]} position={q} rotation={[-0.2, Math.atan2(q[0], q[2]), 0.6 * n]} scale={[0.04 + 0.01 * (n % 2), 0.028, 0.008]} />
              ))}
            </>
          ) : null}
          {kit.job?.kind === 'f1' ? ( // team suit: two neon bands
            <>
              {[0.6, 0.84].map((y) => <mesh key={y} geometry={(kit.job as {ring: (y: number) => THREE.BufferGeometry}).ring(y)} material={(kit.job as {stripe: THREE.Material}).stripe} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 1.4]} />)}
            </>
          ) : null}
          {kit.job?.kind === 'chef' ? ( // neckerchief knot + double-breasted buttons
            <>
              <Ink g={UNIT_SPH} m={kit.job.knot} w={0.007} p={[0, 1.05, 0.2]} s={[0.06, 0.05, 0.04]} />
              {[0.92, 0.79, 0.66].map((y) => [-1, 1].map((s) => <mesh key={y + '' + s} geometry={kit.btnGeo} material={(kit.job as {btn: THREE.Material}).btn} position={[0.085 * s, y, lerp(0.17, 0.25, (0.92 - y) / 0.3) + 0.012]} rotation={[Math.PI / 2, 0, 0]} />))}
            </>
          ) : null}
          {kit.job?.kind === 'chef' ? null : [0.95, 0.8, 0.65].map((y, i) => (
            <mesh key={i} geometry={kit.btnGeo} material={kit.btn} position={[0, y, lerp(0.18, 0.262, (0.95 - y) / 0.3) + 0.012]} rotation={[Math.PI / 2, 0, 0]} />
          ))}
        </group>
        {arms.map((a) => <Seg key={a.s} a={a.a} b={a.e} r={0.022} m={kit.limb} />)}
        {arms.map((a) => <Seg key={'f' + a.s} a={a.e} b={a.h} r={0.022} m={kit.limb} />)}
        {arms.map((a) => (
          <group key={'m' + a.s} position={a.h} scale={kit.butler ? 1.35 : 1}>
            {kit.butler ? (
              <group quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), a.h.clone().sub(a.e).normalize())}>
                <Ink g={kit.butler.cuff} m={kit.butler.shirt} w={0.008} p={[0, -0.06, 0]} />
                {[-1.5, -0.5, 0.5, 1.5].map((q) => <Ink key={q} g={UNIT_SPH} m={kit.mitt} w={0.007} p={[0.03 * q, 0.072 - 0.006 * q * q, 0]} r={[0, 0, -0.14 * q]} s={[0.0165, 0.048, 0.018]} />)}
                <Ink g={UNIT_SPH} m={kit.mitt} w={0.007} p={[-0.064 * a.s, 0.018, 0.01]} r={[0, 0, 0.8 * a.s]} s={[0.017, 0.042, 0.018]} />
                {a.s > 0 && pose.stain ? [[0.0, -0.002, 0.03, 0.046, 0.034], [-0.026, 0.03, 0.022, 0.027, 0.03], [0.03, -0.03, 0.026, 0.02, 0.026], [0.0155, 0.093, 0.001, 0.0185, 0.0192], [-0.0155, 0.084, 0.001, 0.0188, 0.0192], [0.047, 0.086, 0.001, 0.0175, 0.0192]].map(([x, y, z, r, d], n) => <mesh key={n} geometry={UNIT_SPH} material={kit.butler!.blood} position={[x, y, z]} scale={[r, r * (n > 2 ? 1.5 : 1), d]} />) : null}
              </group>
            ) : null}
            <mesh geometry={UNIT_SPH} material={kit.mitt} scale={0.06} castShadow />
            <mesh geometry={UNIT_SPH} material={hullMat(0.0001)} scale={0.072} />
          </group>
        ))}
        <group position={[0, 1.42 + bob, 0.01]} rotation={[pose.nod ?? 0, look, 0, 'YXZ']}>
          <Ink g={kit.headGeo} m={kit.skin} w={0.012} />
          <mesh geometry={kit.faceGeo} material={kit.faceMat} renderOrder={2} />
          {kit.beard ? <Ink g={kit.beardGeo} m={kit.beard} w={0.012} p={[0, -0.16, 0.12]} s={[0.2, 0.17, 0.15]} /> : null}
          {kit.hair ? ( // quiff (default), pigtails, bun or a messy mop
            <>
              <Ink g={kit.hairGeo} m={kit.hair} w={0.012} p={[0, 0.02, -0.02]} r={[-0.42, 0, 0]} />
              {kit.hairStyle === 'quiff' ? <Ink g={kit.beardGeo} m={kit.hair} w={0.012} p={[0.05, 0.25, 0.1]} r={[0.2, 0.3, -0.35]} s={[0.15, 0.065, 0.1]} /> : null}
              {kit.hairStyle === 'pigtails' ? [-1, 1].map((sd) => <Ink key={sd} g={kit.beardGeo} m={kit.hair!} w={0.012} p={[HEAD_R * 1.02 * sd, 0.02, -0.06]} r={[0, 0, 0.5 * sd]} s={[0.085, 0.15, 0.085]} />) : null}
              {kit.hairStyle === 'bun' ? <Ink g={kit.beardGeo} m={kit.hair} w={0.012} p={[0, 0.27, -0.12]} s={[0.12, 0.1, 0.12]} /> : null}
              {kit.hairStyle === 'mop' ? [0, 1, 2, 3, 4].map((n) => <Ink key={n} g={kit.beardGeo} m={kit.hair!} w={0.01} p={[(n - 2) * 0.09, 0.2 + 0.03 * (n % 2), 0.12 - Math.abs(n - 2) * 0.03]} r={[0.3, 0, (n - 2) * 0.3]} s={[0.07, 0.05, 0.06]} />) : null}
            </>
          ) : null}
          {kit.job?.kind === 'electrician' ? ( // hard hat
            <group rotation={[-0.12, 0, 0]} position={[0, 0.06, 0]}>
              <Ink g={kit.job.dome} m={kit.job.shell} w={0.012} />
              <Ink g={kit.job.brim} m={kit.job.shell} w={0.01} p={[0, 0.0, 0.04]} s={[1, 1, 1.1]} />
              <Ink g={kit.job.ridge} m={kit.job.shell} w={0.008} p={[0, HEAD_R * 1.1, 0]} />
            </group>
          ) : null}
          {kit.job?.kind === 'firefighter' ? ( // helmet: dome, comb, long back brim, front shield
            <group rotation={[-0.1, 0, 0]} position={[0, 0.06, 0]}>
              <Ink g={kit.job.dome} m={kit.job.shell} w={0.012} />
              <Ink g={kit.job.brim} m={kit.job.shell} w={0.01} p={[0, 0.0, -0.07]} s={[1, 1, 1.28]} />
              <Ink g={kit.job.comb} m={kit.job.shell} w={0.008} p={[0, HEAD_R * 1.1, -0.02]} />
              <Ink g={UNIT_SPH} m={kit.job.shield} w={0.008} p={[0, HEAD_R * 0.72, HEAD_R * 0.95]} r={[-0.5, 0, 0]} s={[0.11, 0.1, 0.025]} />
            </group>
          ) : null}
          {kit.job?.kind === 'carmech' ? ( // ball cap, bill forward
            <group rotation={[-0.16, 0, 0]} position={[0, 0.05, 0]}>
              <Ink g={kit.job.dome} m={kit.job.cap} w={0.012} />
              <Ink g={kit.job.bill} m={kit.job.cap} w={0.008} p={[0, HEAD_R * 0.36, HEAD_R * 0.78]} r={[-0.12, 0, 0]} s={[1, 1, 0.75]} />
            </group>
          ) : null}
          {kit.job?.kind === 'builder' ? ( // hard hat
            <group rotation={[-0.12, 0, 0]} position={[0, 0.06, 0]}>
              <Ink g={kit.job.dome} m={kit.job.shell} w={0.012} />
              <Ink g={kit.job.brim} m={kit.job.shell} w={0.01} p={[0, 0.0, 0.04]} s={[1, 1, 1.1]} />
              <Ink g={kit.job.ridge} m={kit.job.shell} w={0.008} p={[0, HEAD_R * 1.1, 0]} />
            </group>
          ) : null}
          {kit.job?.kind === 'painter' ? ( // soft painter's cap, short bill
            <group rotation={[-0.18, 0, 0]} position={[0, 0.06, 0]}>
              <Ink g={kit.job.dome} m={kit.job.cap} w={0.012} />
              <Ink g={kit.job.bill} m={kit.job.cap} w={0.008} p={[0, HEAD_R * 0.42, HEAD_R * 0.8]} r={[-0.1, 0, 0]} s={[1, 1, 0.6]} />
            </group>
          ) : null}
          {kit.job?.kind === 'f1' ? ( // open-face pit-crew helmet: shell, visor flipped up, ear cups + mic
            <group rotation={[-0.06, 0, 0]} position={[0, 0.03, 0]}>
              <Ink g={kit.job.dome} m={kit.job.shell} w={0.012} />
              <mesh geometry={(kit.job as {ring: (y: number) => THREE.BufferGeometry}).ring(0.62)} material={kit.job.stripe} position={[0, HEAD_R * 0.55, 0]} rotation={[Math.PI / 2 + 0.25, 0, 0]} scale={[1.17, 1.17, 1]} />
              <Ink g={UNIT_SPH} m={kit.job.visor} w={0.008} p={[0, HEAD_R * 1.18, HEAD_R * 0.42]} r={[-1.15, 0, 0]} s={[0.2, 0.06, 0.1]} />
              {[-1, 1].map((sd) => <Ink key={sd} g={(kit.job as {cupGeo: THREE.BufferGeometry}).cupGeo} m={(kit.job as {cup: THREE.Material}).cup} w={0.006} p={[HEAD_R * 1.08 * sd, -0.02, 0]} r={[0, 0, Math.PI / 2]} />)}
              <mesh material={kit.job.cup} position={[HEAD_R * 0.75, -HEAD_R * 0.45, HEAD_R * 0.62]} rotation={[0.2, -0.75, 0.2]}><boxGeometry args={[0.018, 0.018, 0.26]} /></mesh>
            </group>
          ) : null}
          {kit.job?.kind === 'chef' ? ( // tall toque
            <group position={[0, HEAD_R * 0.78, -0.02]} rotation={[-0.08, 0, 0]}>
              <Ink g={kit.job.tube} m={kit.job.cloth} w={0.01} p={[0, 0.15, 0]} />
              <Ink g={kit.job.puff} m={kit.job.cloth} w={0.012} p={[0, 0.34, 0]} s={[1.02, 0.55, 1.02]} />
              {[0, 1, 2, 3, 4, 5].map((n) => <Ink key={n} g={UNIT_SPH} m={kit.job!.kind === 'chef' ? (kit.job as {cloth: THREE.Material}).cloth : kit.limb} w={0.008} p={[Math.cos(n * 1.047) * HEAD_R * 0.62, 0.4, Math.sin(n * 1.047) * HEAD_R * 0.62]} s={[0.11, 0.09, 0.11]} />)}
            </group>
          ) : null}
          <group rotation={[-0.2, 0, 0.08]} visible={!kit.bare}>
            <Ink g={kit.hatGeo} m={kit.hat} w={0.012} p={[0, 0.03, -0.01]} />
            <Ink g={kit.brimGeo} m={kit.brim} w={0.01} p={[0, 0.115, -0.01]} r={[Math.PI / 2, 0, 0]} />
            <Ink g={kit.pomGeo} m={kit.brim} w={0.01} p={[0, 0.34, -0.03]} />
          </group>
        </group>
      </group>
    </group>
  );
};

// ───────────────────────── sky + clouds + environment light ─────────────────────────
export type SkyPal = {zenith: string; mid: string; horizon: string; ground?: string};
export const SKY: SkyPal = {zenith: '#1c58c4', mid: '#4a8ce2', horizon: '#a8cdec', ground: '#7d8a4a'};
export const NIGHT: SkyPal = {zenith: '#060b1e', mid: '#121d42', horizon: '#2c3a66', ground: '#151a22'};
const skyMat = (P: SkyPal = SKY) => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {z: {value: new THREE.Color(P.zenith)}, m: {value: new THREE.Color(P.mid)}, h: {value: new THREE.Color(P.horizon)}},
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform vec3 z; uniform vec3 m; uniform vec3 h; varying vec3 vP; void main(){ float y = max(vP.y, 0.); vec3 c = mix(h, m, smoothstep(0., .18, y)); c = mix(c, z, smoothstep(.18, .7, y)); gl_FragColor = vec4(c * 1.15, 1.); }',
});
const cloudTex = (seed: number) => canvasTex(512, 256, (c) => {
  const puffs = 14;
  for (let i = 0; i < puffs; i++) {
    const x = 70 + hash(seed, i) * 372;
    const base = 175 - Math.sin(((x - 70) / 372) * Math.PI) * 60;
    const y = base - hash(seed, i + 40) * 40;
    const r = 34 + hash(seed, i + 80) * 46;
    const g = c.createRadialGradient(x, y - r * 0.3, r * 0.2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.75, 'rgba(250,252,255,0.95)');
    g.addColorStop(1, 'rgba(250,252,255,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  c.globalCompositeOperation = 'source-atop';
  const sh = c.createLinearGradient(0, 90, 0, 220);
  sh.addColorStop(0, 'rgba(255,255,255,0)');
  sh.addColorStop(1, 'rgba(150,170,205,0.75)');
  c.fillStyle = sh; c.fillRect(0, 0, 512, 256);
});
export const Sky: React.FC<{clouds?: {p: THREE.Vector3Tuple; s: number; seed: number}[]; t?: number; pal?: SkyPal; cloudTint?: number}> = ({clouds = [], t = 0, pal = SKY, cloudTint = 1}) => {
  const m = useMemo(() => ({sky: skyMat(pal), geo: new THREE.SphereGeometry(400, 32, 16), plane: new THREE.PlaneGeometry(2, 1)}), []);
  const cl = useMemo(() => clouds.map((c) => new THREE.MeshBasicMaterial({map: cloudTex(c.seed), transparent: true, depthWrite: false, fog: false, color: new THREE.Color(cloudTint, cloudTint, cloudTint * 1.05)})), [clouds, cloudTint]);
  return (
    <>
      <mesh geometry={m.geo} material={m.sky} renderOrder={-10} />
      {clouds.map((c, i) => (
        <mesh key={i} geometry={m.plane} material={cl[i]} position={[c.p[0] + t * 0.6, c.p[1], c.p[2]]} scale={[c.s, c.s, 1]} renderOrder={-9}
          onUpdate={(self) => self.lookAt(self.position.x * 0.0, self.position.y * 0.3, 0)} />
      ))}
    </>
  );
};
/** image-based light from the sky gradient (PMREM), so standard materials pick up sky blue + ground bounce. */
export const useSkyEnv = (pal: SkyPal = SKY, intensity = 1) => {
  const {gl, scene} = useThree();
  useMemo(() => {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat(pal)));
    const ground = new THREE.Mesh(new THREE.CircleGeometry(9.9, 32), new THREE.MeshBasicMaterial({color: new THREE.Color(pal.ground ?? '#7d8a4a')}));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -1;
    s.add(ground);
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(s, 0.04).texture;
    scene.environmentIntensity = intensity;
    pm.dispose();
  }, [gl, scene, pal, intensity]);
};
export const SunLight: React.FC<{dir?: THREE.Vector3Tuple; target?: THREE.Vector3Tuple; span?: number; k?: number}> = ({dir = [-9, 13, 9], target = [0, 0, 0], span = 12, k = 1}) => {
  const tgt = useMemo(() => new THREE.Object3D(), []);
  tgt.position.set(...target);
  return (
    <>
      <primitive object={tgt} />
      <hemisphereLight args={['#bcd6f5', '#6b5a3a', 0.55 * k]} />
      <directionalLight position={[target[0] + dir[0], target[1] + dir[1], target[2] + dir[2]]} target={tgt} color="#fff0d8" intensity={3.1 * k}
        castShadow shadow-mapSize-width={4096} shadow-mapSize-height={4096} shadow-bias={-0.0004} shadow-normalBias={0.02}
        shadow-camera-left={-span} shadow-camera-right={span} shadow-camera-top={span} shadow-camera-bottom={-span} shadow-camera-near={1} shadow-camera-far={60} />
    </>
  );
};

// ───────────────────────── countryside set ─────────────────────────
const grassTex = () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#86a34a'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const x = hash(i, 1) * 512, y = hash(i, 2) * 512, r = 2 + hash(i, 3) * 9;
    const k = hash(i, 4);
    c.fillStyle = k < 0.4 ? 'rgba(70,104,40,0.35)' : k < 0.75 ? 'rgba(160,178,82,0.35)' : 'rgba(196,170,90,0.3)';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
}, [60, 60]);
const roadTex = () => canvasTex(256, 1024, (c) => {
  c.fillStyle = '#c4a170'; c.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 2200; i++) {
    const x = hash(i, 5) * 256, y = hash(i, 6) * 1024, r = 0.8 + hash(i, 7) * 3.2;
    const k = hash(i, 8);
    c.fillStyle = k < 0.5 ? 'rgba(120,92,60,0.45)' : 'rgba(232,214,176,0.5)';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  for (const rx of [70, 186]) { // wheel ruts
    const g = c.createLinearGradient(rx - 22, 0, rx + 22, 0);
    g.addColorStop(0, 'rgba(110,84,52,0)'); g.addColorStop(0.5, 'rgba(110,84,52,0.38)'); g.addColorStop(1, 'rgba(110,84,52,0)');
    c.fillStyle = g; c.fillRect(rx - 22, 0, 44, 1024);
  }
  // soft grassy edges
  for (const [x0, x1] of [[0, 34], [256, 222]]) {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, 'rgba(134,163,74,1)'); g.addColorStop(1, 'rgba(134,163,74,0)');
    c.fillStyle = g; c.fillRect(Math.min(x0, x1), 0, 34, 1024);
  }
}, [1, 14]);
export const tuftGeo = () => {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.ConeGeometry(0.022, 0.32 + hash(i, 9) * 0.2, 3, 1);
    g.translate(0, 0.16, 0);
    g.rotateZ((hash(i, 10) - 0.5) * 0.7);
    g.rotateY(hash(i, 11) * Math.PI * 2);
    g.translate((hash(i, 12) - 0.5) * 0.12, 0, (hash(i, 13) - 0.5) * 0.12);
    blades.push(g);
  }
  return mergeGeometries(blades)!;
};
type Tree = {p: THREE.Vector3Tuple; s: number; hue: number};
const FOLIAGE = ['#e0892a', '#eeb040', '#d0612a', '#8fae3e', '#f2c64c'];
export const blobGeo = (seed: number) => {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 4));
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i));
    const n = Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 2.7 + seed * 1.3) * Math.sin(v.z * 3.3 + seed * 0.7);
    v.multiplyScalar(1 + n * 0.13);
    p.setXYZ(i, v.x, v.y * 0.86, v.z);
  }
  g.computeVertexNormals();
  return g;
};
export const Countryside: React.FC<{trees: Tree[]; road?: {x: number; w: number}; tufts?: number; seed?: number; area?: [number, number, number, number]; holes?: [number, number, number, number][]; grassColor?: string}> = ({trees, road = {x: 0, w: 4.2}, tufts = 5200, seed = 1, area = [0, -23, 70, 70], holes = [], grassColor}) => {
  const m = useMemo(() => {
    const ground = new THREE.MeshStandardMaterial({map: grassTex(), roughness: 1, envMapIntensity: 0.5, color: grassColor ?? '#ffffff'});
    const roadM = new THREE.MeshStandardMaterial({map: roadTex(), roughness: 1, envMapIntensity: 0.5, transparent: true});
    const tuft = tuftGeo();
    const tuftM = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.9, envMapIntensity: 0.6});
    const inst = new THREE.InstancedMesh(tuft, tuftM, tufts);
    const dummy = new THREE.Object3D();
    const gcol = ['#7b9a3c', '#9bb04a', '#b7b25a', '#c9b267', '#6d8d36'];
    let n = 0;
    for (let i = 0; n < tufts && i < tufts * 3; i++) {
      const x = area[0] + (hash(i + seed * 1000, 20) - 0.5) * area[2];
      const z = area[1] + (hash(i + seed * 1000, 21) - 0.5) * area[3];
      if (Math.abs(x - road.x) < road.w / 2 - 0.15) continue;
      if (holes.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) continue;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, hash(i, 22) * 6.28, 0);
      const s = 0.6 + hash(i, 23) * 0.9 + (Math.abs(x - road.x) < road.w / 2 + 0.6 ? 0.3 : 0);
      dummy.scale.set(s, s * (0.8 + hash(i, 24) * 0.6), s);
      dummy.updateMatrix();
      inst.setMatrixAt(n, dummy.matrix);
      inst.setColorAt(n, new THREE.Color(gcol[Math.floor(hash(i, 25) * gcol.length)]));
      n++;
    }
    inst.count = n;
    inst.receiveShadow = true;
    const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.7}), 900);
    const fcol = ['#f4f0e6', '#f2c43c', '#7a8fe0', '#e86a6a'];
    let fn = 0;
    for (let i = 0; fn < 900 && i < 3000; i++) {
      const x = area[0] + (hash(i, 30) - 0.5) * area[2] * 0.6;
      const z = area[1] + (hash(i, 31) - 0.5) * area[3] * 0.6;
      if (Math.abs(x - road.x) < road.w / 2 + 0.1) continue;
      if (holes.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) continue;
      dummy.position.set(x, 0.2 + hash(i, 32) * 0.2, z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      flowers.setMatrixAt(fn, dummy.matrix);
      flowers.setColorAt(fn, new THREE.Color(fcol[Math.floor(hash(i, 33) * fcol.length)]));
      fn++;
    }
    flowers.count = fn;
    const trunk = std('#6a4a30', {roughness: 0.95});
    const fol = FOLIAGE.map((c) => std(c, {roughness: 0.85}));
    const blobs = [0, 1, 2, 3].map(blobGeo);
    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.17, 1, 8);
    return {ground, roadM, inst, flowers, trunk, fol, blobs, trunkGeo};
  }, [trees, road.x, road.w, tufts, seed, area, holes, grassColor]);
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={m.ground}>
        <planeGeometry args={[400, 400]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[road.x, 0.004, -40]} receiveShadow material={m.roadM}>
        <planeGeometry args={[road.w, 110]} />
      </mesh>
      <primitive object={m.inst} />
      <primitive object={m.flowers} />
      {trees.map((t, i) => (
        <group key={i} position={t.p} scale={t.s}>
          <mesh geometry={m.trunkGeo} material={m.trunk} position={[0, 0.9, 0]} scale={[1, 1.8, 1]} castShadow receiveShadow />
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} geometry={m.blobs[(i + k) % 4]} material={m.fol[(t.hue + (k === 4 ? 1 : 0)) % FOLIAGE.length]} castShadow receiveShadow
              position={[(hash(i, k) - 0.5) * 1.3, 2.4 + hash(i, k + 5) * 1.0 + (k === 4 ? 0.8 : 0), (hash(i, k + 9) - 0.5) * 1.3]}
              scale={0.85 + hash(i, k + 13) * 0.45} />
          ))}
        </group>
      ))}
    </>
  );
};
export const Bushes: React.FC<{at: THREE.Vector3Tuple[]}> = ({at}) => {
  const m = useMemo(() => ({g: [0, 1, 2].map((k) => blobGeo(k + 7)), mats: ['#5f8a3a', '#7a9c40', '#4d7a3a'].map((c) => std(c, {roughness: 0.9}))}), []);
  return <>{at.map((p, i) => (
    <group key={i} position={p}>
      {[0, 1, 2].map((k) => <mesh key={k} geometry={m.g[(i + k) % 3]} material={m.mats[(i + k) % 3]} castShadow receiveShadow
        position={[(k - 1) * 0.45, 0.32 + hash(i, k) * 0.1, (hash(i, k + 3) - 0.5) * 0.4]} scale={0.42 + hash(i, k + 6) * 0.18} />)}
    </group>
  ))}</>;
};
export const Hills: React.FC = () => {
  const m = useMemo(() => [std('#7f9f5a', {roughness: 1}), std('#6f9068', {roughness: 1}), std('#93a868', {roughness: 1})], []);
  const g = useMemo(() => new THREE.SphereGeometry(1, 32, 16), []);
  const hills: [number, number, number, number, number][] = [[-70, -150, 70, 18, 0], [10, -170, 90, 24, 1], [90, -150, 70, 16, 2], [-20, -120, 40, 9, 2], [45, -110, 35, 8, 0]];
  return <>{hills.map(([x, z, r, h, k], i) => <mesh key={i} geometry={g} material={m[k]} position={[x, -2, z]} scale={[r, h, r * 0.5]} receiveShadow />)}</>;
};
export const Fence: React.FC<{x: number; z0: number; z1: number}> = ({x, z0, z1}) => {
  const m = useMemo(() => std('#8a6a48', {roughness: 0.9}), []);
  const n = Math.floor((z0 - z1) / 2.4);
  return (
    <group>
      {Array.from({length: n + 1}, (_, i) => (
        <mesh key={i} material={m} position={[x, 0.55, z0 - i * 2.4]} rotation={[0, 0, (hash(i, 40) - 0.5) * 0.08]} castShadow receiveShadow>
          <boxGeometry args={[0.12, 1.1, 0.12]} />
        </mesh>
      ))}
      {[0.45, 0.85].map((y) => (
        <mesh key={y} material={m} position={[x, y, (z0 + z1) / 2]} castShadow receiveShadow>
          <boxGeometry args={[0.06, 0.1, z0 - z1]} />
        </mesh>
      ))}
    </group>
  );
};
export const Farmhouse: React.FC<{p: THREE.Vector3Tuple; r?: number}> = ({p, r = 0}) => {
  const m = useMemo(() => {
    const wall = std('#efe2c4', {roughness: 0.9});
    const roof = std('#a8442f', {roughness: 0.7});
    const trimM = std('#f7f4ec', {roughness: 0.6});
    const glass = std('#2c4a6a', {roughness: 0.15, metalness: 0.2, envMapIntensity: 1.4});
    const door = std('#5d7f8a', {roughness: 0.7});
    const roofShape = new THREE.Shape([new THREE.Vector2(-3.4, 0), new THREE.Vector2(3.4, 0), new THREE.Vector2(0, 2.3)]);
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {depth: 5.4, bevelEnabled: false});
    roofGeo.translate(0, 0, -2.7);
    return {wall, roof, trimM, glass, door, roofGeo};
  }, []);
  const win = (x: number, y: number) => (
    <group key={`${x}${y}`} position={[x, y, 2.52]}>
      <mesh material={m.trimM}><boxGeometry args={[1.0, 1.2, 0.06]} /></mesh>
      <mesh material={m.glass} position={[0, 0, 0.02]}><boxGeometry args={[0.82, 1.02, 0.05]} /></mesh>
      <mesh material={m.trimM} position={[0, 0, 0.05]}><boxGeometry args={[0.06, 1.02, 0.04]} /></mesh>
      <mesh material={m.trimM} position={[0, 0, 0.05]}><boxGeometry args={[0.82, 0.06, 0.04]} /></mesh>
    </group>
  );
  return (
    <group position={p} rotation={[0, r, 0]}>
      <mesh material={m.wall} position={[0, 1.7, 0]} castShadow receiveShadow><boxGeometry args={[6, 3.4, 5]} /></mesh>
      <mesh geometry={m.roofGeo} material={m.roof} position={[0, 3.4, 0]} castShadow receiveShadow />
      <mesh material={m.roof} position={[1.6, 5.0, -0.6]} castShadow><boxGeometry args={[0.6, 1.6, 0.6]} /></mesh>
      {win(-1.8, 2.0)}{win(1.8, 2.0)}
      <mesh material={m.door} position={[0, 1.05, 2.53]}><boxGeometry args={[1.0, 2.1, 0.08]} /></mesh>
      <mesh material={m.trimM} position={[0, 0.08, 2.9]} receiveShadow castShadow><boxGeometry args={[2.0, 0.16, 0.8]} /></mesh>
    </group>
  );
};

// ───────────────────────── tractor (our own vintage design) ─────────────────────────
export const Tractor: React.FC<{p: THREE.Vector3Tuple; r?: number; t: number; spin?: number}> = ({p, r = 0, t, spin = 0}) => {
  const m = useMemo(() => {
    const paint = std('#c8342a', {roughness: 0.35, metalness: 0.25, envMapIntensity: 1.1});
    const dark = std('#2a2626', {roughness: 0.6, metalness: 0.4});
    const tire = std('#1d1b1b', {roughness: 0.95});
    const rim = std('#e8b52f', {roughness: 0.4, metalness: 0.3});
    const chrome = std('#d9d9d9', {roughness: 0.2, metalness: 0.9, envMapIntensity: 1.3});
    const lamp = new THREE.MeshStandardMaterial({color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: 1.6});
    const seat = std('#3b2a20', {roughness: 0.7});
    const puff = canvasTex(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, 'rgba(235,235,235,0.9)'); g.addColorStop(1, 'rgba(235,235,235,0)');
      c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    });
    const smoke = Array.from({length: 9}, () => new THREE.MeshBasicMaterial({map: puff, transparent: true, depthWrite: false, color: '#c9c6c2'}));
    return {paint, dark, tire, rim, chrome, lamp, seat, smoke,
      tireBig: new THREE.TorusGeometry(0.5, 0.17, 16, 40), tireSm: new THREE.TorusGeometry(0.26, 0.1, 12, 32),
      rimBig: new THREE.CylinderGeometry(0.4, 0.4, 0.22, 28), rimSm: new THREE.CylinderGeometry(0.2, 0.2, 0.16, 20),
      fender: new THREE.CylinderGeometry(0.75, 0.75, 0.42, 24, 1, false, 0, Math.PI), plane: new THREE.PlaneGeometry(1, 1)};
  }, []);
  const wheel = (x: number, z: number, big: boolean) => (
    <group key={`${x}${z}`} position={[x, big ? 0.67 : 0.36, z]} rotation={[0, 0, spin * (big ? 1 : 1.9)]}>
      <mesh geometry={big ? m.tireBig : m.tireSm} material={m.tire} castShadow receiveShadow />
      <mesh geometry={big ? m.rimBig : m.rimSm} material={m.rim} rotation={[Math.PI / 2, 0, 0]} castShadow />
    </group>
  );
  const puffs = Array.from({length: 9}, (_, i) => {
    const ph = (t * 0.55 + i / 9) % 1;
    m.smoke[i].opacity = (1 - ph) * Math.min(1, ph * 6) * 0.85;
    return {y: 2.05 + ph * 2.4, x: 0.62 - ph * 0.9 + Math.sin(i * 2.1 + ph * 4) * 0.15, s: 0.18 + ph * 0.9, o: (1 - ph) * Math.min(1, ph * 6)};
  });
  return (
    <group position={p} rotation={[0, r, 0]}>
      <mesh material={m.paint} position={[0.15, 0.82, 0]} castShadow receiveShadow><boxGeometry args={[2.1, 0.42, 0.78]} /></mesh>
      <mesh material={m.paint} position={[0.62, 1.2, 0]} castShadow receiveShadow><boxGeometry args={[1.2, 0.46, 0.7]} /></mesh>
      <mesh material={m.dark} position={[1.23, 1.05, 0]} castShadow><boxGeometry args={[0.06, 0.62, 0.62]} /></mesh>
      {[-0.22, 0.22].map((z) => <mesh key={z} material={m.lamp} position={[1.26, 1.32, z]}><sphereGeometry args={[0.075, 14, 10]} /></mesh>)}
      <mesh material={m.chrome} position={[0.75, 1.78, 0.18]} castShadow><cylinderGeometry args={[0.045, 0.05, 0.75, 12]} /></mesh>
      <mesh material={m.seat} position={[-0.6, 1.25, 0]} castShadow><boxGeometry args={[0.42, 0.14, 0.46]} /></mesh>
      <mesh material={m.seat} position={[-0.8, 1.48, 0]} castShadow><boxGeometry args={[0.08, 0.42, 0.46]} /></mesh>
      <mesh material={m.dark} position={[-0.15, 1.4, 0]} rotation={[0, 0, 0.6]}><cylinderGeometry args={[0.025, 0.025, 0.6, 8]} /></mesh>
      <mesh material={m.dark} position={[-0.3, 1.66, 0]} rotation={[0, 0, 0.6 - Math.PI / 2]}><torusGeometry args={[0.16, 0.025, 8, 24]} /></mesh>
      {[-0.66, 0.66].map((z) => <mesh key={z} geometry={m.fender} material={m.paint} position={[-0.55, 0.72, z]} rotation={[Math.PI / 2, Math.PI / 2, 0]} castShadow />)}
      {wheel(-0.55, 0.66, true)}{wheel(-0.55, -0.66, true)}{wheel(0.95, 0.5, false)}{wheel(0.95, -0.5, false)}
      {puffs.map((q, i) => (
        <mesh key={i} geometry={m.plane} material={m.smoke[i]} position={[q.x + 0.75, q.y, 0.18]} scale={q.s} renderOrder={3} visible={q.o > 0.02} />
      ))}
    </group>
  );
};

// ───────────────────────── post: AO -> bloom -> lens blur + grade ─────────────────────────
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const LIN = 'uniform float near; uniform float far; float lin(float z){ float n = z * 2. - 1.; return 2. * near * far / (far + near - n * (far - near)); }';
const AO_FS = `
varying vec2 vUv; uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 res; uniform float focalPx; uniform float radius; uniform float strength;
${LIN}
void main(){
  vec3 c = texture2D(tColor, vUv).rgb;
  float d = lin(texture2D(tDepth, vUv).x);
  if (d > 250.) { gl_FragColor = vec4(c, 1.); return; }
  float rpx = clamp(radius * focalPx / d, 2., 90.);
  float occ = 0.;
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.39996 + fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453) * 6.283;
    float r = sqrt((float(i) + .5) / 16.) * rpx;
    vec2 o = vec2(cos(a), sin(a)) * r / res;
    float ds = lin(texture2D(tDepth, vUv + o).x);
    float diff = d - ds;
    occ += smoothstep(0.015 * d * 0.2, 0.12, diff) * (1. - smoothstep(radius * 1.2, radius * 3., diff));
  }
  float ao = 1. - strength * occ / 16.;
  gl_FragColor = vec4(c * ao, 1.);
}`;
const BRIGHT_BLUR_FS = `
varying vec2 vUv; uniform sampler2D tIn; uniform vec2 dir; uniform float thr;
void main(){
  float w[5]; w[0]=0.227; w[1]=0.195; w[2]=0.122; w[3]=0.054; w[4]=0.016;
  vec3 acc = vec3(0.);
  for (int i = -4; i <= 4; i++) {
    vec3 s = texture2D(tIn, vUv + dir * float(i) * 1.6).rgb;
    if (thr > 0.) s = max(s - thr, 0.);
    acc += s * w[i < 0 ? -i : i];
  }
  gl_FragColor = vec4(acc, 1.);
}`;
const FINAL_FS = `
varying vec2 vUv; uniform sampler2D tCol; uniform sampler2D tBloom; uniform sampler2D tDepth; uniform vec2 res; uniform float focus; uniform float cocPx;
uniform float exposure; uniform float sat; uniform vec3 tint; uniform float vig; uniform float bloomK; uniform float grain; uniform float seed;
${LIN}
float coc(float d){ return cocPx * clamp(abs(d - focus) / max(d, 0.01) * 1.6, 0., 1.); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0., 1.); }
void main(){
  float d = lin(texture2D(tDepth, vUv).x);
  float c0 = coc(d);
  vec3 acc = texture2D(tCol, vUv).rgb; float ws = 1.;
  if (cocPx > 0.3) {
    for (int i = 0; i < 32; i++) {
      float a = float(i) * 2.39996;
      float r = sqrt((float(i) + .5) / 32.) * max(c0, 0.);
      vec2 o = vec2(cos(a), sin(a)) * r / res;
      float ds = lin(texture2D(tDepth, vUv + o).x);
      float w = ds < d - 0.05 ? clamp(coc(ds) / max(r, 0.5), 0., 1.) : 1.;
      acc += texture2D(tCol, vUv + o).rgb * w; ws += w;
    }
  }
  vec3 c = acc / ws + texture2D(tBloom, vUv).rgb * bloomK;
  c = aces(c * exposure);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, sat) * tint;
  vec2 q = vUv - .5; q.x *= 0.7;
  c *= 1. - vig * smoothstep(0.32, 0.8, length(q));
  float n = fract(sin(dot(vUv * res + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  c += n * grain;
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
export type Grade = {exposure?: number; sat?: number; tint?: THREE.Vector3Tuple; vig?: number; bloom?: number; grain?: number; ao?: number};
export const SunnyPost: React.FC<{focus: number; coc: number; fov: number; frame: number; grade?: Grade}> = ({focus, coc, fov, frame, grade = {}}) => {
  const st = useMemo(() => {
    const uni = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, {value: v}]));
    const mat = (fs: string, u: Record<string, unknown>) => new THREE.ShaderMaterial({vertexShader: QUAD_VS, fragmentShader: fs, depthTest: false, depthWrite: false, uniforms: uni(u)});
    const ao = mat(AO_FS, {tColor: null, tDepth: null, res: new THREE.Vector2(), focalPx: 1, radius: 0.45, strength: 0.75, near: 0.05, far: 500});
    const blur = mat(BRIGHT_BLUR_FS, {tIn: null, dir: new THREE.Vector2(), thr: 0});
    const fin = mat(FINAL_FS, {tCol: null, tBloom: null, tDepth: null, res: new THREE.Vector2(), focus: 3, cocPx: 0, near: 0.05, far: 500,
      exposure: 1.0, sat: 1.1, tint: new THREE.Vector3(1, 1, 1), vig: 0.3, bloomK: 0.35, grain: 0.025, seed: 0});
    const quad = (m: THREE.Material) => { const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return sc; };
    return {ao, blur, fin, aoScene: quad(ao), blurScene: quad(blur), finScene: quad(fin), ortho: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
      rts: null as null | {a: THREE.WebGLRenderTarget; b: THREE.WebGLRenderTarget; q1: THREE.WebGLRenderTarget; q2: THREE.WebGLRenderTarget; w: number; h: number}};
  }, []);
  useFrame(({gl, scene, camera}) => {
    const size = gl.getDrawingBufferSize(new THREE.Vector2());
    if (!st.rts || st.rts.w !== size.x || st.rts.h !== size.y) {
      const a = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4});
      a.depthTexture = new THREE.DepthTexture(size.x, size.y);
      a.depthTexture.type = THREE.UnsignedIntType;
      const b = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType});
      const q = () => new THREE.WebGLRenderTarget(Math.ceil(size.x / 4), Math.ceil(size.y / 4), {type: THREE.HalfFloatType});
      st.rts = {a, b, q1: q(), q2: q(), w: size.x, h: size.y};
    }
    const {a, b, q1, q2} = st.rts;
    const scale = size.y / 1920;
    gl.setRenderTarget(a); gl.clear(); gl.render(scene, camera);
    const focal = (size.y / 2) / Math.tan((fov * Math.PI) / 360);
    Object.assign(st.ao.uniforms.tColor, {value: a.texture});
    st.ao.uniforms.tDepth.value = a.depthTexture;
    st.ao.uniforms.res.value.set(size.x, size.y);
    st.ao.uniforms.focalPx.value = focal;
    st.ao.uniforms.strength.value = grade.ao ?? 0.75;
    gl.setRenderTarget(b); gl.render(st.aoScene, st.ortho);
    st.blur.uniforms.tIn.value = b.texture; st.blur.uniforms.thr.value = 0.85; st.blur.uniforms.dir.value.set(1 / q1.width, 0);
    gl.setRenderTarget(q1); gl.render(st.blurScene, st.ortho);
    st.blur.uniforms.tIn.value = q1.texture; st.blur.uniforms.thr.value = 0; st.blur.uniforms.dir.value.set(0, 1 / q1.height);
    gl.setRenderTarget(q2); gl.render(st.blurScene, st.ortho);
    const u = st.fin.uniforms;
    u.tCol.value = b.texture; u.tBloom.value = q2.texture; u.tDepth.value = a.depthTexture;
    u.res.value.set(size.x, size.y); u.focus.value = focus; u.cocPx.value = coc * scale;
    u.exposure.value = grade.exposure ?? 1.0; u.sat.value = grade.sat ?? 1.22; u.tint.value.set(...(grade.tint ?? [1.03, 1.0, 0.95]));
    u.vig.value = grade.vig ?? 0.3; u.bloomK.value = grade.bloom ?? 0.35; u.grain.value = grade.grain ?? 0.022; u.seed.value = (frame % 97) * 13.7;
    gl.setRenderTarget(null); gl.render(st.finScene, st.ortho);
  }, 1);
  return null;
};

// ───────────────────────── camera ─────────────────────────
export type Cam = {pos: THREE.Vector3; look: THREE.Vector3; fov: number; focus: number; coc: number};
export const CamRig: React.FC<{c: Cam}> = ({c}) => {
  const {camera} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.copy(c.pos);
  cam.fov = c.fov;
  cam.near = 0.05;
  cam.far = 500;
  cam.aspect = W / H;
  cam.lookAt(c.look);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return null;
};
