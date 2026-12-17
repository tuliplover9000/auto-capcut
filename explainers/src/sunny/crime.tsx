// Night crime-scene set for the Sunny 3D look ("How Many Hits?"): a wallpapered study, a
// knocked-over lamp, moonlight, evidence markers and drawn blood patterns. All our own design.
// Patterns: radial impact spatter (back wall), two cast-off trails (ceiling), void (front wall).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {INK, Ink, V, canvasTex, hash, hullMat, std} from './engine';

export const ROOM = {hw: 3, back: -3.2, front: 3.6, h: 3.1};
const LEN = ROOM.front - ROOM.back;
const PX = 300; // blood canvas pixels per metre
export const OUTLINE = V(0.35, 0.012, -1.55); // where the victim was found
export const LAMP_AT = V(1.75, 0.13, -1.15);
type C = CanvasRenderingContext2D;

// ───────────────────────── blood (drawn, inked like the characters) ─────────────────────────
/** one teardrop: round head at (x,y), tail pointing along `a` (the way it travelled). */
const drop = (c: C, x: number, y: number, r: number, a: number, stretch: number) => {
  c.save(); c.translate(x, y); c.rotate(a);
  const path = () => { c.beginPath(); c.arc(0, 0, r, Math.PI / 2, -Math.PI / 2); c.quadraticCurveTo(r * stretch * 0.55, -r * 0.75, r * stretch, 0); c.quadraticCurveTo(r * stretch * 0.55, r * 0.75, 0, r); c.closePath(); };
  path(); c.fillStyle = '#b3121c'; c.fill();
  if (r > 5) {
    c.strokeStyle = '#4a060c'; c.lineWidth = Math.max(2, r * 0.2); c.stroke();
    c.fillStyle = 'rgba(255,170,160,0.75)'; c.beginPath(); c.ellipse(-r * 0.2, -r * 0.35, r * 0.28, r * 0.16, -0.5, 0, 7); c.fill();
  }
  c.restore();
};
/** spatter thrown outward from one point. */
const radial = (c: C, cx: number, cy: number, n: number, R: number, seed: number, big = 1) => {
  for (let i = 0; i < n; i++) {
    const a = hash(i, seed) * Math.PI * 2;
    const k = Math.pow(hash(i, seed + 1), 0.75);
    const d = R * (0.06 + k * 0.94);
    const r = (3 + Math.pow(hash(i, seed + 2), 3.4) * 15 * (1.1 - k * 0.6)) * big;
    drop(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, a, 1.4 + k * 2.6);
  }
};
const wallBlood = () => canvasTex(ROOM.hw * 2 * PX, ROOM.h * PX, (c) => radial(c, 3.75 * PX, (ROOM.h - 1.35) * PX, 150, 1.15 * PX, 300, 1.1));
/** two separate cast-off trails: evenly spaced drops, tails all pointing one way. (u across x, v along z) */
export const CAST: [number, number][][] = [
  [[2.35, 4.9], [1.95, 2.9], [2.5, 1.2]],
  [[3.75, 4.9], [4.1, 2.8], [3.35, 1.1]],
];
const ceilingBlood = (k: number) => canvasTex(ROOM.hw * 2 * PX, LEN * PX, (c) => {
  const [p0, p1, p2] = CAST[k];
  {
    const n = 12;
    for (let i = 0; i < n; i++) {
      const t = (i + (hash(i, 320 + k) - 0.5) * 0.35) / (n - 1);
      const q = (j: 0 | 1) => (1 - t) * (1 - t) * p0[j] + 2 * (1 - t) * t * p1[j] + t * t * p2[j];
      const dq = (j: 0 | 1) => 2 * (1 - t) * (p1[j] - p0[j]) + 2 * t * (p2[j] - p1[j]);
      const a = Math.atan2(dq(1), dq(0));
      const r = 17 + t * 8 + hash(i, 324 + k) * 6;
      drop(c, q(0) * PX, q(1) * PX, r, a, 2.7);
      drop(c, (q(0) + (i % 2 ? 0.1 : -0.1)) * PX, (q(1) - 0.17) * PX, 7, a, 2.2);
    }
  }
});
/** person silhouette, feet at (x, y), `h` px tall. */
const person = (c: C, x: number, y: number, h: number) => {
  const u = h / 100;
  c.beginPath(); c.arc(x, y - 88 * u, 11 * u, 0, 7); c.fill();
  c.beginPath(); c.roundRect(x - 5 * u, y - 80 * u, 10 * u, 10 * u, 2 * u); c.fill();
  c.beginPath(); c.roundRect(x - 17 * u, y - 74 * u, 34 * u, 42 * u, [13 * u, 13 * u, 6 * u, 6 * u]); c.fill();
  c.lineCap = 'round'; c.lineWidth = 8.5 * u;
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(x + 15 * s * u, y - 67 * u); c.quadraticCurveTo(x + 27 * s * u, y - 56 * u, x + 31 * s * u, y - 37 * u); c.stroke();
    c.beginPath(); c.moveTo(x + 9 * s * u, y - 38 * u); c.lineTo(x + 13 * s * u, y); c.lineWidth = 12 * u; c.stroke(); c.lineWidth = 8.5 * u;
  }
};
/** the same silhouette wearing a brimmed hat (the suspect never has one) */
const hatMan = (c: C, x: number, y: number, h: number) => {
  const u = h / 100;
  person(c, x, y, h);
  c.beginPath(); c.ellipse(x, y - 94 * u, 26 * u, 4.4 * u, 0, 0, 7); c.fill();
  c.beginPath(); c.roundRect(x - 12 * u, y - 114 * u, 24 * u, 21 * u, [7 * u, 7 * u, 0, 0]); c.fill();
};
const shadowTex = () => canvasTex(512, 900, (c) => { c.filter = 'blur(9px)'; c.fillStyle = c.strokeStyle = '#05060f'; hatMan(c, 256, 900, 760); });
/** the night outside a window; `man` 0..1 moves the man in the hat from the edge to the middle */
const views = new Map<number, THREE.Texture>();
const windowView = (man: number) => {
  const n = Math.round(man * 20);
  if (!views.has(n)) {
    views.set(n, canvasTex(480, 600, (c) => {
      const g = c.createRadialGradient(250, 210, 20, 250, 260, 420);
      g.addColorStop(0, '#8fb0ea'); g.addColorStop(0.45, '#3d62ad'); g.addColorStop(1, '#152653');
      c.fillStyle = g; c.fillRect(0, 0, 480, 600);
      c.fillStyle = c.strokeStyle = '#04050c';
      hatMan(c, 590 - 350 * man, 1010, 770);
      c.beginPath(); c.roundRect(590 - 350 * man - 205, 448, 410, 400, [120, 120, 0, 0]); c.fill(); // coat shoulders
      c.strokeStyle = 'rgba(210,225,255,0.22)'; c.lineWidth = 3; // rain
      for (let i = 0; i < 70; i++) { const x = hash(i, 390) * 520, y = hash(i, 391) * 600; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 9, y + 38); c.stroke(); }
    }));
  }
  return views.get(n)!;
};
const voidBlood = () => canvasTex(ROOM.hw * 2 * PX, ROOM.h * PX, (c) => {
  const cx = 3.0 * PX;
  const floor = ROOM.h * PX;
  // fine, even coverage hugging the body, so the clean shape reads at a glance
  for (let i = 0; i < 3400; i++) {
    const x = cx + (hash(i, 340) - 0.5) * 2.9 * PX, y = floor - hash(i, 341) * 2.75 * PX;
    const dx = (x - cx) / (1.35 * PX), dy = (y - (floor - 1.1 * PX)) / (1.55 * PX);
    const d = Math.hypot(dx, dy);
    if (hash(i, 342) > 1.25 - d * d * 1.1) continue;
    const r = 3 + Math.pow(hash(i, 343), 3) * 10;
    drop(c, x, y, r, Math.atan2(dy, dx), 1.4 + d * 2);
  }
  for (let i = 0; i < 1500; i++) { // a fine mist round the head and hat: the brim must read
    const x = cx + (hash(i, 350) - 0.5) * 1.5 * PX, y = floor - (1.3 + hash(i, 351) * 1.15) * PX;
    const d = Math.hypot((x - cx) / (0.75 * PX), (y - (floor - 1.85 * PX)) / (0.65 * PX));
    if (hash(i, 352) < 1.15 - d * 0.75) drop(c, x, y, 4 + hash(i, 353) * 7, Math.atan2(y - (floor - 1.5 * PX), x - cx), 1.8);
  }
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = c.strokeStyle = '#000';
  hatMan(c, cx, floor + 4, 1.92 * PX);
  c.globalCompositeOperation = 'source-over';
});

// ───────────────────────── room surfaces ─────────────────────────
const paper = () => canvasTex(512, 512, (c) => { // striped wallpaper with a small leaf motif
  c.fillStyle = '#d9cfae'; c.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 128) { c.fillStyle = '#c9c19f'; c.fillRect(x, 0, 64, 512); c.fillStyle = 'rgba(120,110,80,0.35)'; c.fillRect(x, 0, 3, 512); c.fillRect(x + 61, 0, 3, 512); }
  c.fillStyle = 'rgba(122,128,92,0.4)';
  for (let x = 96; x < 512; x += 128) for (let y = 40; y < 512; y += 128) for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + 10 * s, y, 13, 6, -0.7 * s, 0, 7); c.fill(); }
  for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(70,55,30,${hash(i, 360) * 0.06})`; c.beginPath(); c.arc(hash(i, 361) * 512, hash(i, 362) * 512, 6 + hash(i, 363) * 26, 0, 7); c.fill(); }
}, [3, 1.6]);
const plaster = () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#ddd3ba'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 500; i++) { c.fillStyle = hash(i, 370) < 0.5 ? 'rgba(90,75,50,0.05)' : 'rgba(255,250,235,0.08)'; c.beginPath(); c.arc(hash(i, 371) * 512, hash(i, 372) * 512, 4 + hash(i, 373) * 22, 0, 7); c.fill(); }
}, [2, 2]);
const boards = () => canvasTex(1024, 1024, (c) => {
  for (let i = 0; i < 8; i++) {
    const k = hash(i, 380);
    c.fillStyle = k < 0.33 ? '#7a4a2a' : k < 0.66 ? '#84522f' : '#6d4125'; c.fillRect(i * 128, 0, 128, 1024);
    for (let g = 0; g < 16; g++) { const x = i * 128 + hash(i * 20 + g, 381) * 128; c.strokeStyle = 'rgba(30,14,6,0.16)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 10, 340, x - 10, 680, x + 4, 1024); c.stroke(); }
    c.fillStyle = 'rgba(24,12,6,0.85)'; c.fillRect(i * 128, 0, 4, 1024); c.fillRect(i * 128, hash(i, 382) * 1000, 128, 4);
  }
}, [2, 2.2]);
const rugTex = () => canvasTex(768, 512, (c) => {
  c.fillStyle = '#23456b'; c.fillRect(0, 0, 768, 512);
  c.strokeStyle = '#d9b45c'; c.lineWidth = 16; c.strokeRect(34, 34, 700, 444); c.lineWidth = 5; c.strokeRect(62, 62, 644, 388);
  c.fillStyle = '#31608e'; for (let x = 130; x < 700; x += 102) for (let y = 130; y < 420; y += 84) { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillRect(-18, -18, 36, 36); c.restore(); }
  for (let y = 0; y < 512; y += 5) { c.fillStyle = 'rgba(0,0,0,0.09)'; c.fillRect(0, y, 768, 2); }
});
const outlineTex = () => canvasTex(700, 460, (c) => { // white tape body outline
  c.translate(350, 230); c.rotate(Math.PI / 2 + 0.22); c.lineJoin = c.lineCap = 'round';
  const body = (w: number) => {
    c.lineWidth = w;
    c.beginPath(); c.arc(0, -222, 45, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(0, -170); c.lineTo(0, 10); c.lineWidth = w + 62; c.stroke(); c.lineWidth = w + 8;
    c.beginPath(); c.moveTo(-20, -145); c.lineTo(-105, -190); c.lineTo(-130, -265); c.stroke();
    c.beginPath(); c.moveTo(20, -140); c.lineTo(112, -75); c.lineTo(105, 15); c.stroke();
    c.beginPath(); c.moveTo(-18, 10); c.lineTo(-52, 130); c.lineTo(-40, 245); c.stroke();
    c.beginPath(); c.moveTo(18, 10); c.lineTo(80, 110); c.lineTo(62, 225); c.stroke();
  };
  c.strokeStyle = c.fillStyle = '#f6f2e6'; body(44); c.beginPath(); c.arc(0, -222, 62, 0, 7); c.fill();
  c.globalCompositeOperation = 'destination-out'; body(22); c.beginPath(); c.arc(0, -222, 50, 0, 7); c.fill();
});
const tentTex = (n: number) => canvasTex(128, 128, (c) => {
  c.fillStyle = '#ffc928'; c.fillRect(0, 0, 128, 128);
  c.fillStyle = INK; c.font = '900 100px Montserrat, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), 64, 70);
});

const useSet = () => useMemo(() => {
  const blood = (t: THREE.Texture) => new THREE.MeshStandardMaterial({map: t, transparent: true, roughness: 0.62, envMapIntensity: 0.6, polygonOffset: true, polygonOffsetFactor: -2});
  return {
    paper: std('#ffffff', {map: paper(), roughness: 0.95}), plaster: std('#ffffff', {map: plaster(), roughness: 1}), floor: std('#ffffff', {map: boards(), roughness: 0.55}),
    wood: std('#4e2d1c', {roughness: 0.6}), rug: std('#ffffff', {map: rugTex(), roughness: 1}),
    tape: new THREE.MeshStandardMaterial({map: outlineTex(), transparent: true, roughness: 0.8}),
    wallB: blood(wallBlood()), ceil: [0, 1].map((n) => { const m = blood(ceilingBlood(n)); const u = {value: 1}; m.onBeforeCompile = (sh) => { sh.uniforms.uReveal = u; sh.fragmentShader = 'uniform float uReveal;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (vMapUv.y > uReveal) discard;'); }; return {m, u}; }),
    shadow: new THREE.MeshBasicMaterial({map: shadowTex(), transparent: true, depthWrite: false}), voidB: blood(voidBlood()),
    leather: std('#2f6b58', {roughness: 0.5}), brass: std('#d8a53a', {roughness: 0.3, metalness: 0.65, envMapIntensity: 1.3}),
    shade: new THREE.MeshStandardMaterial({color: '#ffdca0', emissive: '#ffab4a', emissiveIntensity: 1.5, side: THREE.DoubleSide}),
    sky: new THREE.MeshBasicMaterial({color: '#24407e'}), view: new THREE.MeshBasicMaterial({color: '#ffffff', map: windowView(0)}), white: std('#efe6d6', {roughness: 0.7}),
    frames: ['#7c9aa8', '#c98d54', '#6f8a5c'].map((c) => std(c, {roughness: 0.8})),
    tents: [1, 2, 3].map((n) => std('#ffffff', {map: tentTex(n), roughness: 0.6})), yellow: std('#ffc928', {roughness: 0.6}),
    box: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 24),
    shadeGeo: new THREE.CylinderGeometry(0.15, 0.29, 0.34, 32, 1, true), cushion: new THREE.SphereGeometry(1, 28, 18),
  };
}, []);
type Kit = ReturnType<typeof useSet>;
const Bx: React.FC<{k: Kit; p: THREE.Vector3Tuple; s: THREE.Vector3Tuple; m: THREE.Material; r?: THREE.Vector3Tuple; ink?: boolean}> = ({k, p, s, m, r, ink}) => (
  <group position={p} rotation={r}>
    <mesh geometry={k.box} material={m} scale={s} castShadow receiveShadow />
    {ink ? <mesh geometry={k.box} material={hullMat(0.0001)} scale={[s[0] + 0.02, s[1] + 0.02, s[2] + 0.02]} /> : null}
  </group>
);

/** the study. `lamp` 0..1 = brightness of the knocked-over lamp. */
export const Study: React.FC<{lamp?: number; tents?: boolean; cast?: [number, number]; evidence?: boolean; voidOn?: boolean; pulse?: [number, number]; shadow?: {x: number; a: number}; wallOn?: boolean; tint?: string; backWindow?: {x: number; man: number; flash: number}}> = ({wallOn = true, tint = '#ffffff', backWindow, lamp = 1, tents = true, cast = [1, 1], evidence = true, voidOn = true, pulse = [0, 0], shadow}) => {
  const k = useSet();
  k.ceil.forEach((c, n) => { c.u.value = cast[n] <= 0 ? -1 : 0.25 + 0.63 * cast[n]; c.m.color.setScalar(1 + 1.6 * pulse[n]); });
  k.shadow.opacity = shadow?.a ?? 0;
  k.paper.color.set(tint);
  if (backWindow) { k.view.map = windowView(backWindow.man); k.view.color.setScalar(0.5 + 1.6 * backWindow.flash); }
  k.shade.emissiveIntensity = 1.5 * lamp;
  const {hw, back, front, h} = ROOM;
  const mz = (back + front) / 2;
  const wall = (p: THREE.Vector3Tuple, ry: number, w: number) => (
    <group position={p} rotation={[0, ry, 0]}>
      <mesh geometry={k.plane} material={k.paper} scale={[w, h, 1]} position={[0, h / 2, 0]} receiveShadow />
      <Bx k={k} p={[0, 0.09, 0.02]} s={[w, 0.18, 0.05]} m={k.wood} />
      <Bx k={k} p={[0, h - 0.06, 0.03]} s={[w, 0.12, 0.08]} m={k.wood} />
    </group>
  );
  return (
    <>
      <mesh geometry={k.plane} material={k.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, mz]} scale={[hw * 2, LEN, 1]} receiveShadow />
      <mesh geometry={k.plane} material={k.plaster} rotation={[Math.PI / 2, 0, 0]} position={[0, h, mz]} scale={[hw * 2, LEN, 1]} receiveShadow />
      {wall([0, 0, back], 0, hw * 2)}
      {wall([0, 0, front], Math.PI, hw * 2)}
      {wall([hw, 0, mz], -Math.PI / 2, LEN)}
      {wall([-hw, 0, mz], Math.PI / 2, LEN)}
      {/* blood */}
      {wallOn ? <mesh geometry={k.plane} material={k.wallB} position={[0, h / 2, back + 0.012]} scale={[hw * 2, h, 1]} receiveShadow /> : null}
      {evidence && voidOn ? <mesh geometry={k.plane} material={k.voidB} position={[0, h / 2, front - 0.012]} rotation={[0, Math.PI, 0]} scale={[hw * 2, h, 1]} receiveShadow /> : null}
      {k.ceil.map((c, n) => <mesh key={n} geometry={k.plane} material={c.m} position={[0, h - 0.012 - n * 0.002, mz]} rotation={[Math.PI / 2, 0, 0]} scale={[hw * 2, LEN, 1]} receiveShadow />)}
      {shadow && shadow.a > 0 ? <mesh geometry={k.plane} material={k.shadow} position={[shadow.x, 1.28, back + 0.06]} scale={[1.45, 2.56, 1]} renderOrder={3} /> : null}
      {/* window, moon side */}
      <group position={backWindow ? [backWindow.x, 1.98, back + 0.02] : [-hw + 0.02, 1.75, -0.9]} rotation={[0, backWindow ? 0 : Math.PI / 2, 0]}>
        <mesh geometry={k.plane} material={backWindow ? k.view : k.sky} scale={[1.2, 1.5, 1]} position={[0, 0, 0.01]} />
        {[-0.62, 0, 0.62].map((x) => <Bx key={x} k={k} p={[x, 0, 0.03]} s={[x ? 0.1 : 0.05, 1.6, 0.06]} m={k.white} />)}
        {[-0.78, 0, 0.78].map((y) => <Bx key={y} k={k} p={[0, y, 0.03]} s={[1.34, y ? 0.1 : 0.05, 0.06]} m={k.white} />)}
      </group>
      {/* pictures: one hangs crooked after the fight */}
      {([[-1.75, 1.95, 0.0, 0], [-0.75, 1.75, 0.2, 1]] as const).map(([x, y, r, n]) => (
        <group key={x} position={[x, y, back + 0.03]} rotation={[0, 0, r]}>
          <Bx k={k} p={[0, 0, 0]} s={[0.62, 0.78, 0.05]} m={k.wood} ink />
          <Bx k={k} p={[0, 0, 0.02]} s={[0.48, 0.64, 0.04]} m={k.frames[n]} />
        </group>
      ))}
      <mesh geometry={k.plane} material={k.rug} rotation={[-Math.PI / 2, 0, 0.06]} position={[0.1, 0.006, -0.9]} scale={[3.7, 2.5, 1]} receiveShadow />
      <mesh geometry={k.plane} material={k.tape} rotation={[-Math.PI / 2, 0, 0]} position={OUTLINE} scale={[2.1, 1.38, 1]} receiveShadow />
      {/* armchair */}
      <group position={[-2.1, 0, -2.2]} rotation={[0, 0.6, 0]}>
        <Ink g={k.cushion} m={k.leather} p={[0, 0.36, 0]} s={[0.5, 0.2, 0.46]} />
        <Ink g={k.cushion} m={k.leather} p={[0, 0.82, -0.36]} s={[0.5, 0.58, 0.17]} />
        {[-0.47, 0.47].map((x) => <Ink key={x} g={k.cushion} m={k.leather} p={[x, 0.46, 0]} s={[0.15, 0.26, 0.46]} />)}
      </group>
      {/* side table on its side */}
      <group position={[2.25, 0.34, -2.35]} rotation={[0, -0.5, Math.PI / 2 - 0.12]}>
        <Ink g={k.cyl} m={k.wood} s={[0.36, 0.05, 0.36]} p={[0, 0.3, 0]} /><Ink g={k.cyl} m={k.wood} s={[0.035, 0.6, 0.035]} />
      </group>
      {/* the knocked-over lamp: the room's warm light */}
      <group position={LAMP_AT} rotation={[0, 0.7, 1.32]}>
        <Ink g={k.cyl} m={k.brass} s={[0.02, 0.8, 0.02]} p={[0, -0.3, 0]} /><Ink g={k.cyl} m={k.brass} s={[0.17, 0.035, 0.17]} p={[0, -0.7, 0]} />
        <mesh geometry={k.shadeGeo} material={k.shade} position={[0, 0.2, 0]} /><mesh geometry={k.shadeGeo} material={hullMat(0.008)} position={[0, 0.2, 0]} />
      </group>
      <pointLight position={[1.35, 0.55, -0.95]} color="#ffab5e" intensity={5.2 * lamp} distance={9} decay={1.5} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.002} shadow-normalBias={0.03} />
      {/* the weapon: a brass candlestick */}
      {evidence ? <group position={[-0.75, 0.05, -0.75]} rotation={[0, 0.5, Math.PI / 2]}>
        <Ink g={k.cyl} m={k.brass} s={[0.032, 0.42, 0.032]} /><Ink g={k.cyl} m={k.brass} s={[0.1, 0.04, 0.1]} p={[0, -0.22, 0]} /><Ink g={k.cyl} m={k.brass} s={[0.06, 0.05, 0.06]} p={[0, 0.2, 0]} />
      </group> : null}
      {tents ? ([[-0.42, -0.45, 1], [1.15, -2.35, 2], [-1.35, -1.5, 3]] as const).map(([x, z, n]) => (
        <group key={n} position={[x, 0, z]} rotation={[0, 0.15 * n, 0]}>
          <mesh geometry={k.plane} material={k.tents[n - 1]} position={[0, 0.1, 0.05]} rotation={[-0.42, 0, 0]} scale={[0.2, 0.22, 1]} castShadow />
          <mesh geometry={k.plane} material={hullMat(0.0001)} position={[0, 0.1, 0.046]} rotation={[-0.42 + Math.PI, 0, 0]} scale={[0.225, 0.245, 1]} />
          <mesh geometry={k.plane} material={k.yellow} position={[0, 0.1, -0.05]} rotation={[0.42 + Math.PI, 0, 0]} scale={[0.2, 0.22, 1]} castShadow />
        </group>
      )) : null}
    </>
  );
};

/** flashlight in a fist at `at`, aimed at `to`: prop + spot + a faint beam. */
export const Torch: React.FC<{at: THREE.Vector3; to: THREE.Vector3; k?: number; angle?: number}> = ({at, to, k = 1, angle = 0.3}) => {
  const m = useMemo(() => ({
    tgt: new THREE.Object3D(), body: std('#2b2f3a', {roughness: 0.35, metalness: 0.5}), lens: new THREE.MeshBasicMaterial({color: '#fffbe6'}),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 20), cone: new THREE.CylinderGeometry(0.04, 1, 1, 40, 1, true),
    beam: new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {k: {value: 1}},
      vertexShader: 'varying float v; varying vec3 n; varying vec3 e; void main(){ v = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float k; varying float v; varying vec3 n; varying vec3 e; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 1.6); gl_FragColor = vec4(vec3(1., .93, .74) * f * v * v * .12 * k, 1.); }'}),
  }), []);
  m.tgt.position.copy(to);
  m.beam.uniforms.k.value = Math.min(1, k / 8);
  const dir = to.clone().sub(at);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dir.clone().normalize());
  const R = Math.tan(angle) * len;
  return (
    <>
      <primitive object={m.tgt} />
      <spotLight position={at.clone().addScaledVector(dir.clone().normalize(), 0.16)} target={m.tgt} color="#fff0cc" intensity={k} angle={angle} penumbra={0.35} decay={1.3} distance={14}
        castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-bias={-0.0008} shadow-normalBias={0.02} />
      <group position={at} quaternion={q}>
        <Ink g={m.cyl} m={m.body} s={[0.03, 0.24, 0.03]} p={[0, -0.02, 0]} /><Ink g={m.cyl} m={m.body} s={[0.05, 0.07, 0.05]} p={[0, -0.15, 0]} />
        <mesh geometry={m.cyl} material={m.lens} scale={[0.042, 0.012, 0.042]} position={[0, -0.19, 0]} />
        <mesh geometry={m.cone} material={m.beam} scale={[R, len - 0.2, R]} position={[0, -0.2 - (len - 0.2) / 2, 0]} renderOrder={5} />
      </group>
    </>
  );
};

/** where drop `t` (0..1) of trail `n` lands, in world space */
export const trailAt = (n: number, t: number) => {
  const [p0, p1, p2] = CAST[n];
  const q = (j: 0 | 1) => (1 - t) * (1 - t) * p0[j] + 2 * (1 - t) * t * p1[j] + t * t * p2[j];
  return V(q(0) - ROOM.hw, ROOM.h - 0.03, ROOM.front - q(1));
};

/** the candlestick held at `at`, pointing along `dir`, heavy base outward. */
export const Candlestick: React.FC<{at: THREE.Vector3; dir: THREE.Vector3; bloody?: boolean}> = ({at, dir, bloody}) => {
  const m = useMemo(() => ({brass: std('#e2b044', {roughness: 0.25, metalness: 0.6, envMapIntensity: 1.5}), red: std('#c01420', {roughness: 0.3}), cyl: new THREE.CylinderGeometry(1, 1, 1, 24), sph: new THREE.SphereGeometry(1, 16, 12)}), []);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
  return (
    <group position={at} quaternion={q} scale={1.25}>
      <Ink g={m.cyl} m={m.brass} s={[0.034, 0.46, 0.034]} p={[0, 0.16, 0]} /><Ink g={m.cyl} m={m.brass} s={[0.065, 0.05, 0.065]} p={[0, -0.08, 0]} />
      <Ink g={m.sph} m={m.brass} s={[0.06, 0.05, 0.06]} p={[0, 0.27, 0]} />
      <Ink g={m.cyl} m={bloody ? m.red : m.brass} s={[0.115, 0.05, 0.115]} p={[0, 0.4, 0]} />
      <Ink g={m.cyl} m={m.brass} s={[0.074, 0.03, 0.074]} p={[0, 0.43, 0]} /><Ink g={m.cyl} m={bloody ? m.red : m.brass} s={[0.04, 0.02, 0.04]} p={[0, 0.45, 0]} />
      {bloody ? <><Ink g={m.cyl} m={m.red} s={[0.04, 0.1, 0.04]} p={[0, 0.34, 0]} /><Ink g={m.sph} m={m.red} s={[0.03, 0.07, 0.03]} p={[0.07, 0.35, 0.05]} /><Ink g={m.sph} m={m.red} s={[0.026, 0.06, 0.026]} p={[-0.07, 0.34, 0.03]} /></> : null}
    </group>
  );
};
/** drops in the air: each leaves the weapon tip and hits the ceiling at its place in trail `n`. `k` = reveal 0..1 */
export const Flying: React.FC<{n: number; k: number; from: THREE.Vector3}> = ({n, k, from}) => {
  const red = useMemo(() => std('#c01420', {roughness: 0.3}), []);
  const g = useMemo(() => new THREE.SphereGeometry(1, 14, 10), []);
  if (k <= 0 || k >= 1.25) return null;
  return (
    <>
      {Array.from({length: 9}, (_, i) => {
        const t = i / 8;
        const a = (k - t) / 0.22 + 1; // 0 leaving the weapon .. 1 landing
        if (a <= 0 || a >= 1) return null;
        const to = trailAt(n, t);
        const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize());
        return <group key={i} position={from.clone().lerp(to, a)} quaternion={q}><Ink g={g} m={red} s={[0.035, 0.085, 0.035]} /></group>;
      })}
    </>
  );
};
