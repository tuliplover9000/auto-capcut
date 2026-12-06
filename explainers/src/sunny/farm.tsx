// Night farm kit for the Sunny 3D look: the Scarecrow (our own design), a walk-in barn
// with a working double door + loft + ladder, hay, a hanging lantern, a cornfield and a moon.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {INK, Ink, Seg, UNIT_SPH, V, blobGeo, canvasTex, elbow, hash, hullMat, lerp, std} from './engine';

// ───────────────────────── textures ─────────────────────────
const planks = (base: string, dark: string, n: number, brace = false) => canvasTex(512, 512, (c) => {
  c.fillStyle = base; c.fillRect(0, 0, 512, 512);
  const w = 512 / n;
  for (let i = 0; i < n; i++) {
    const k = hash(i, 60);
    c.fillStyle = `rgba(${k < 0.5 ? '0,0,0' : '255,255,255'},${0.04 + hash(i, 61) * 0.07})`;
    c.fillRect(i * w, 0, w, 512);
    for (let g = 0; g < 14; g++) { // grain
      c.strokeStyle = 'rgba(0,0,0,0.08)'; c.lineWidth = 1.5;
      const x = i * w + hash(i * 20 + g, 62) * w;
      c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 6, 170, x - 6, 340, x + 3, 512); c.stroke();
    }
    c.fillStyle = dark; c.fillRect(i * w, 0, 3, 512);
    for (const y of [40 + hash(i, 63) * 60, 420 + hash(i, 64) * 40]) { c.fillStyle = 'rgba(30,20,15,0.6)'; c.beginPath(); c.arc(i * w + w / 2, y, 3, 0, 7); c.fill(); }
  }
  if (brace) {
    c.strokeStyle = '#efe6d6'; c.lineWidth = 34;
    c.strokeRect(17, 17, 478, 478);
    c.beginPath(); c.moveTo(30, 30); c.lineTo(482, 482); c.moveTo(482, 30); c.lineTo(30, 482); c.stroke();
  }
});
const hayTex = () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#d6ac4c'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    const x = hash(i, 70) * 512, y = hash(i, 71) * 512, a = (hash(i, 72) - 0.5) * 1.2, l = 18 + hash(i, 73) * 40;
    const k = hash(i, 74);
    c.strokeStyle = k < 0.3 ? 'rgba(140,100,30,0.55)' : k < 0.7 ? 'rgba(245,214,120,0.6)' : 'rgba(190,150,60,0.5)';
    c.lineWidth = 1.5 + hash(i, 75) * 1.5;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
}, [2, 2]);
const plaidTex = () => canvasTex(512, 256, (c) => {
  c.fillStyle = '#8a2c22'; c.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 64) { c.fillStyle = 'rgba(30,12,10,0.45)'; c.fillRect(x, 0, 22, 256); c.fillStyle = 'rgba(230,140,80,0.35)'; c.fillRect(x + 34, 0, 5, 256); }
  for (let y = 0; y < 256; y += 64) { c.fillStyle = 'rgba(30,12,10,0.4)'; c.fillRect(0, y, 512, 22); c.fillStyle = 'rgba(230,140,80,0.3)'; c.fillRect(0, y + 34, 512, 5); }
  // patch + stitches
  c.fillStyle = '#5d6b4a'; c.fillRect(380, 90, 70, 60);
  c.strokeStyle = '#e8d9b0'; c.lineWidth = 3; c.setLineDash([8, 6]); c.strokeRect(384, 94, 62, 52); c.setLineDash([]);
  c.strokeStyle = 'rgba(20,14,18,0.75)'; c.lineWidth = 5;
  for (const x of [3, 509]) { c.beginPath(); c.moveTo(x, 18); c.lineTo(x, 238); c.stroke(); }
});
const burlapTex = () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#b4966a'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 512; i += 6) {
    c.fillStyle = 'rgba(80,60,30,0.16)'; c.fillRect(i, 0, 2, 512); c.fillRect(0, i, 512, 2);
  }
  for (let i = 0; i < 60; i++) {
    c.fillStyle = `rgba(70,50,25,${0.06 + hash(i, 80) * 0.1})`;
    c.beginPath(); c.arc(hash(i, 81) * 512, hash(i, 82) * 512, 10 + hash(i, 83) * 40, 0, 7); c.fill();
  }
  c.strokeStyle = 'rgba(40,28,18,0.8)'; c.lineWidth = 4; // side seam
  c.beginPath(); c.moveTo(256, 0); c.lineTo(256, 512); c.stroke();
  for (let y = 10; y < 512; y += 26) { c.beginPath(); c.moveTo(246, y); c.lineTo(266, y + 10); c.stroke(); }
}, [2, 1]);
const strawHatTex = () => canvasTex(256, 256, (c) => {
  c.fillStyle = '#d4b060'; c.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) { c.fillStyle = y % 20 ? 'rgba(150,110,40,0.35)' : 'rgba(250,225,150,0.35)'; c.fillRect(0, y, 256, 5); }
}, [4, 2]);

// ───────────────────────── scarecrow face (drawn) ─────────────────────────
const FACE_PHI = 1.9;
const FACE_THETA = 1.55;
const drawCrowFace = (c: CanvasRenderingContext2D, glint: number, grin: number) => {
  c.clearRect(0, 0, 512, 512);
  c.lineCap = 'round';
  const eye = (x: number, y: number, k: number) => {
    c.fillStyle = '#0a0708'; c.strokeStyle = '#2a1c12'; c.lineWidth = 8;
    c.beginPath(); c.ellipse(x, y, 52, 60, k * 0.15, 0, 7); c.fill(); c.stroke();
    // cross stitches around the hole
    c.strokeStyle = '#2a1c12'; c.lineWidth = 6;
    for (let a = 0; a < 6.28; a += 0.7) {
      const ox = x + Math.cos(a) * 66, oy = y + Math.sin(a) * 74;
      c.beginPath(); c.moveTo(ox - 8, oy - 8); c.lineTo(ox + 8, oy + 8); c.moveTo(ox + 8, oy - 8); c.lineTo(ox - 8, oy + 8); c.stroke();
    }
    c.fillStyle = `rgba(255,250,230,${0.85 * glint})`;
    c.beginPath(); c.arc(x + 4 * k, y + 6, 9, 0, 7); c.fill();
  };
  eye(186, 230, -1);
  eye(326, 230, 1);
  // stitched grin: wide, curling up at the ends; width grows with `grin`
  const w = 150 + grin * 50;
  c.strokeStyle = '#1d140e'; c.lineWidth = 10;
  c.beginPath(); c.moveTo(256 - w, 330 - grin * 40); c.quadraticCurveTo(256, 430 + grin * 30, 256 + w, 330 - grin * 40); c.stroke();
  c.lineWidth = 6;
  for (let i = -5; i <= 5; i++) {
    const u = (i + 5) / 10;
    const x = lerp(256 - w, 256 + w, u);
    const y = (1 - u) * (1 - u) * (330 - grin * 40) + 2 * (1 - u) * u * (430 + grin * 30) + u * u * (330 - grin * 40);
    c.beginPath(); c.moveTo(x - 4, y - 22); c.lineTo(x + 4, y + 22); c.stroke();
  }
};

// ───────────────────────── the scarecrow ─────────────────────────
export type CrowPose = {
  walk?: number; walkAmt?: number;
  armsOut?: number; // 0..1 crucifix pose (on the pole)
  handR?: THREE.Vector3; handL?: THREE.Vector3; // local targets
  hatInHand?: boolean;
  hatless?: boolean; // no hat anywhere (it is drawn by the caller)
  wilt?: number; // 0..1 straw falls out: tufts shrink, limbs and head droop
  bend?: number; // 0..1 fold forward at the hips
  tilt?: number; // head roll (radians)
  look?: number; // head yaw
  glint?: number; // eye pinpoints 0..1
  grin?: number; // 0..1
};
const tuftCluster = (n: number, len: number, spread: number, dir: THREE.Vector3) => {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.ConeGeometry(0.012, len * (0.7 + hash(i, 90) * 0.6), 3);
    g.translate(0, len / 2, 0);
    g.rotateZ((hash(i, 91) - 0.5) * spread);
    g.rotateX((hash(i, 92) - 0.5) * spread);
    parts.push(g);
  }
  const g = mergeGeometries(parts)!;
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()));
  return g;
};
export const useCrowKit = () => useMemo(() => {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const faceTex = new THREE.CanvasTexture(cv);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  const coatPts = [[0, 0.58], [0.29, 0.58], [0.31, 0.62], [0.28, 0.86], [0.24, 1.14], [0.17, 1.32], [0.1, 1.38], [0, 1.4]].map(([r, y]) => new THREE.Vector2(r, y));
  const coatGeo = new THREE.LatheGeometry(coatPts, 40);
  const hemTufts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const g = tuftCluster(4, 0.16, 0.9, V(Math.sin(a) * 0.4, -1, Math.cos(a) * 0.4));
    g.translate(Math.sin(a) * 0.29, 0.6, Math.cos(a) * 0.29);
    hemTufts.push(g);
  }
  const R = 0.3;
  return {
    cv, ctx: cv.getContext('2d')!, faceTex,
    faceGeo: new THREE.SphereGeometry(R * 1.006, 48, 32, Math.PI / 2 - FACE_PHI / 2, FACE_PHI, Math.PI / 2 - FACE_THETA * 0.5, FACE_THETA),
    faceMat: new THREE.MeshStandardMaterial({map: faceTex, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2}),
    headGeo: new THREE.SphereGeometry(R, 48, 32),
    burlap: std('#ffffff', {map: burlapTex(), roughness: 1}),
    coatGeo, coat: std('#ffffff', {map: plaidTex(), roughness: 0.9}),
    wood: std('#6d5236', {roughness: 0.9}),
    straw: std('#d9b458', {roughness: 0.9}),
    hemGeo: mergeGeometries(hemTufts)!,
    collarGeo: tuftCluster(16, 0.2, 1.6, V(0, 1, 0)),
    handGeo: tuftCluster(7, 0.17, 1.0, V(0, -1, 0)),
    ropeGeo: new THREE.TorusGeometry(0.1, 0.022, 8, 24),
    rope: std('#9b7b4c', {roughness: 0.95}),
    brimGeo: new THREE.CylinderGeometry(0.5, 0.52, 0.035, 40),
    crownGeo: new THREE.CylinderGeometry(0.15, 0.23, 0.34, 28),
    bandGeo: new THREE.CylinderGeometry(0.235, 0.24, 0.07, 28, 1, true),
    hat: std('#ffffff', {map: strawHatTex(), roughness: 0.9}),
    band: std('#3a2a22', {roughness: 0.8}),
    boot: std('#3d2a1e', {roughness: 0.7}),
    bootGeo: new THREE.SphereGeometry(0.09, 18, 12),
  };
}, []);
export const CrowHat: React.FC<{kit: ReturnType<typeof useCrowKit>}> = ({kit}) => (
  <group>
    <Ink g={kit.brimGeo} m={kit.hat} w={0.012} />
    <Ink g={kit.crownGeo} m={kit.hat} w={0.012} p={[0, 0.18, 0]} r={[0.05, 0, -0.08]} />
    <mesh geometry={kit.bandGeo} material={kit.band} position={[0, 0.07, 0]} />
  </group>
);
export const Scarecrow: React.FC<{at: THREE.Vector3; rotY?: number; pose: CrowPose; kit: ReturnType<typeof useCrowKit>; scale?: number}> = ({at, rotY = 0, pose, kit, scale = 1}) => {
  const {walk = 0, walkAmt = 0, armsOut = 0, hatInHand = false, hatless = false, bend = 0, tilt = 0, look = 0, glint = 0.6, grin = 0.4, wilt = 0} = pose;
  drawCrowFace(kit.ctx, glint * (1 - wilt), grin * (1 - wilt * 0.6));
  const sk = 1 - wilt * 0.92; // straw scale
  kit.faceTex.needsUpdate = true;
  const rock = Math.sin(walk) * 0.09 * walkAmt; // stiff side-to-side rock
  const step = (s: number) => ({z: Math.sin(walk + (s > 0 ? 0 : Math.PI)) * 0.16 * walkAmt, y: Math.max(0, Math.cos(walk + (s > 0 ? 0 : Math.PI))) * 0.07 * walkAmt});
  const legs = [-1, 1].map((s) => { const f = step(s); return {hip: V(0.1 * s, 0.62, 0), ankle: V(0.12 * s, 0.09 + f.y, f.z), s}; });
  const shY = 1.3;
  const arms = [-1, 1].map((s) => {
    const a = V(0.2 * s, shY, 0);
    const idle = V(0.36 * s, 0.85, 0.08);
    const out = V(0.75 * s, shY + 0.02, 0);
    let h = idle.clone().lerp(out, armsOut);
    if (s > 0 && pose.handR) h = pose.handR.clone();
    if (s < 0 && pose.handL) h = pose.handL.clone();
    h.lerp(V(0.26 * s, 0.62, 0.22), wilt * 0.75);
    const e = elbow(a, h, 0.32, 0.34, V(0.5 * s, -0.6, -0.4));
    return {a, e, h, s};
  });
  const hip = 0.62;
  return (
    <group position={at} rotation={[0, rotY, 0]} scale={scale}>
      <group rotation={[0, 0, rock]}>
        {legs.map((l) => <Seg key={l.s} a={l.hip} b={l.ankle} r={0.032} m={kit.wood} />)}
        {legs.map((l) => (
          <group key={'b' + l.s} position={[l.ankle.x, l.ankle.y - 0.04, l.ankle.z + 0.04]}>
            <mesh geometry={kit.bootGeo} material={kit.boot} scale={[0.95, 0.6, 1.5]} castShadow />
            <mesh geometry={kit.bootGeo} material={hullMat(0.012)} scale={[0.95, 0.6, 1.5]} />
            <mesh geometry={kit.handGeo} material={kit.straw} position={[0, 0.1, -0.03]} rotation={[Math.PI, 0, 0]} scale={0.6 * sk} />
          </group>
        ))}
        {/* upper body folds forward at the hips */}
        <group position={[0, hip, 0]} rotation={[bend * 0.95, 0, 0]}>
          <group position={[0, -hip, 0]}>
            <Ink g={kit.coatGeo} m={kit.coat} w={0.014} />
            <mesh geometry={kit.hemGeo} material={kit.straw} castShadow scale={[1, 1 - wilt * 0.6, 1]} position={[0, wilt * 0.24, 0]} />
            <mesh geometry={kit.collarGeo} material={kit.straw} position={[0, 1.33, 0]} scale={sk} castShadow />
            <mesh geometry={kit.ropeGeo} material={kit.rope} position={[0, 1.4, 0]} rotation={[Math.PI / 2, 0, 0]} />
            {arms.map((a) => <Seg key={a.s} a={a.a} b={a.e} r={0.028} m={kit.wood} />)}
            {arms.map((a) => <Seg key={'f' + a.s} a={a.e} b={a.h} r={0.026} m={kit.wood} />)}
            {arms.map((a) => (
              <group key={'h' + a.s} position={a.h} rotation={[0, 0, a.s * 0.4]}>
                <mesh geometry={kit.handGeo} material={kit.straw} scale={sk} castShadow />
              </group>
            ))}
            {hatInHand ? (
              <group position={[arms[1].h.x - 0.05, arms[1].h.y - 0.06, arms[1].h.z + 0.1]} rotation={[0.5, 0.2, 0.25]} scale={0.85}>
                <CrowHat kit={kit} />
              </group>
            ) : null}
            <group position={[0, 1.72, 0.02]} rotation={[bend * 0.5 + wilt * 0.5, look, tilt + wilt * 0.4]}>
              <group scale={[1, 1.08, 0.96]}>
                <Ink g={kit.headGeo} m={kit.burlap} w={0.012} />
                <mesh geometry={kit.faceGeo} material={kit.faceMat} renderOrder={2} />
              </group>
              {!hatInHand && !hatless ? <group position={[0, 0.25, -0.02]} rotation={[-0.12, 0, 0.12]}><CrowHat kit={kit} /></group> : null}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
export const Pole: React.FC<{at: THREE.Vector3Tuple}> = ({at}) => {
  const m = useMemo(() => std('#5a4330', {roughness: 0.95}), []);
  return (
    <group position={at}>
      <mesh material={m} position={[0, 1.2, -0.12]} castShadow><boxGeometry args={[0.14, 2.6, 0.14]} /></mesh>
      <mesh material={m} position={[0, 2.06, -0.12]} castShadow><boxGeometry args={[1.8, 0.12, 0.12]} /></mesh>
    </group>
  );
};

// ───────────────────────── barn ─────────────────────────
type Mats = {inner: THREE.Material; outer: THREE.Material; edge: THREE.Material};
const Wall: React.FC<{w: number; h: number; p: THREE.Vector3Tuple; r?: number; m: Mats; t?: number}> = ({w, h, p, r = 0, m, t = 0.18}) => (
  <mesh position={p} rotation={[0, r, 0]} castShadow receiveShadow material={[m.edge, m.edge, m.edge, m.edge, m.inner, m.outer]}>
    <boxGeometry args={[w, h, t]} />
  </mesh>
);
export const BARN = {hw: 5, hd: 7, wall: 4.2, ridge: 7, doorW: 3.2, doorH: 3.4};
export const Barn: React.FC<{p?: THREE.Vector3Tuple; r?: number; door?: number; inside?: boolean; window?: boolean; loft?: boolean}> = ({p = [0, 0, 0], r = 0, door = 0, inside = true, window = true, loft = true}) => {
  const m = useMemo(() => {
    const inner = std('#ffffff', {map: planks('#8a6440', '#3e2a1a', 8), roughness: 0.9, envMapIntensity: 0.3});
    const outer = std('#ffffff', {map: planks('#a8382c', '#5a1a14', 8), roughness: 0.85, envMapIntensity: 0.4});
    const edge = std('#6a4a30', {roughness: 0.9});
    const doorIn = std('#ffffff', {map: planks('#7a5636', '#3a2616', 6, true), roughness: 0.9});
    const doorOut = std('#ffffff', {map: planks('#a8382c', '#5a1a14', 6, true), roughness: 0.85});
    const roofOut = std('#4b4f57', {roughness: 0.7});
    const floor = std('#ffffff', {map: canvasTex(512, 512, (c) => {
      c.fillStyle = '#6e5639'; c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 900; i++) {
        c.strokeStyle = hash(i, 95) < 0.5 ? 'rgba(220,180,90,0.5)' : 'rgba(60,40,20,0.35)'; c.lineWidth = 2;
        const x = hash(i, 96) * 512, y = hash(i, 97) * 512, a = hash(i, 98) * 6.28, l = 10 + hash(i, 99) * 26;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
      }
    }, [5, 7]), roughness: 1});
    const beam = std('#5c412a', {roughness: 0.9});
    const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-BARN.hw, 0), new THREE.Vector2(BARN.hw, 0), new THREE.Vector2(0, BARN.ridge - BARN.wall)]), {depth: 0.18, bevelEnabled: false});
    return {inner, outer, edge, doorIn, doorOut, roofOut, floor, beam, gable};
  }, []);
  const mats: Mats = {inner: m.inner, outer: m.outer, edge: m.edge};
  const {hw, hd, wall, ridge, doorW, doorH} = BARN;
  const side = (hw - doorW / 2) / 1;
  const slope = Math.atan2(ridge - wall, hw);
  const rlen = Math.hypot(hw, ridge - wall) + 0.5;
  const ang = door * 1.85;
  const leaf = (s: number) => (
    <group position={[s * doorW / 2, 0, -hd + 0.09]} rotation={[0, s * ang, 0]}>
      <mesh position={[-s * doorW / 4, doorH / 2, 0]} castShadow receiveShadow material={[m.edge, m.edge, m.edge, m.edge, m.doorIn, m.doorOut]}>
        <boxGeometry args={[doorW / 2 - 0.03, doorH, 0.12]} />
      </mesh>
    </group>
  );
  return (
    <group position={p} rotation={[0, r, 0]}>
      {inside ? <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow material={m.floor}><planeGeometry args={[hw * 2, hd * 2]} /></mesh> : null}
      {/* back wall with the door hole */}
      <Wall w={side} h={wall} p={[-(doorW / 2 + side / 2), wall / 2, -hd]} m={mats} />
      <Wall w={side} h={wall} p={[doorW / 2 + side / 2, wall / 2, -hd]} m={mats} />
      <Wall w={doorW} h={wall - doorH} p={[0, doorH + (wall - doorH) / 2, -hd]} m={mats} />
      <Wall w={hw * 2} h={wall} p={[0, wall / 2, hd]} r={Math.PI} m={mats} />
      {/* left wall with a window hole */}
      {window ? (
        <>
          <Wall w={hd - 1.6} h={wall} p={[-hw, wall / 2, -(1.6 + (hd - 1.6) / 2) + 1.0]} r={Math.PI / 2} m={mats} />
          <Wall w={hd - 0.4} h={wall} p={[-hw, wall / 2, (hd - (hd - 0.4) / 2)]} r={Math.PI / 2} m={mats} />
          <Wall w={2.0} h={1.4} p={[-hw, 0.7, -0.4]} r={Math.PI / 2} m={mats} />
          <Wall w={2.0} h={wall - 2.6} p={[-hw, 2.6 + (wall - 2.6) / 2, -0.4]} r={Math.PI / 2} m={mats} />
        </>
      ) : <Wall w={hd * 2} h={wall} p={[-hw, wall / 2, 0]} r={Math.PI / 2} m={mats} />}
      <Wall w={hd * 2} h={wall} p={[hw, wall / 2, 0]} r={-Math.PI / 2} m={mats} />
      {/* gables */}
      <mesh geometry={m.gable} material={inside ? m.inner : m.outer} position={[0, wall, -hd - 0.09]} castShadow receiveShadow />
      <mesh geometry={m.gable} material={inside ? m.inner : m.outer} position={[0, wall, hd - 0.09]} castShadow receiveShadow />
      {/* roof */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * hw / 2, wall + (ridge - wall) / 2 + 0.12, 0]} rotation={[0, 0, -s * slope]} castShadow receiveShadow
          material={[m.edge, m.edge, m.roofOut, m.inner, m.edge, m.edge]}>
          <boxGeometry args={[rlen, 0.16, hd * 2 + 0.8]} />
        </mesh>
      ))}
      {leaf(-1)}{leaf(1)}
      {inside ? (
        <>
          {[[-2.2, -3], [2.2, -3], [-0.35, 0.5], [2.2, 3]].map(([x, z], i) => (
            <mesh key={i} material={m.beam} position={[x, wall / 2, z]} castShadow receiveShadow><boxGeometry args={[0.26, wall, 0.26]} /></mesh>
          ))}
          {[-3, 0.5, 3].map((z) => <mesh key={z} material={m.beam} position={[0, wall - 0.15, z]} castShadow receiveShadow><boxGeometry args={[hw * 2, 0.24, 0.22]} /></mesh>)}
          {loft ? <mesh material={m.inner} position={[3.1, 2.9, -4.1]} castShadow receiveShadow><boxGeometry args={[3.8, 0.16, 5.8]} /></mesh> : null}
        </>
      ) : null}
    </group>
  );
};
export const Ladder: React.FC<{base: THREE.Vector3; top: THREE.Vector3}> = ({base, top}) => {
  const m = useMemo(() => std('#7d5c3a', {roughness: 0.9}), []);
  const d = top.clone().sub(base);
  const side = V(-d.z, 0, d.x).normalize().multiplyScalar(0.26);
  const rungs = Math.floor(d.length() / 0.32);
  return (
    <group>
      {[-1, 1].map((s) => <Seg key={s} a={base.clone().addScaledVector(side, s)} b={top.clone().addScaledVector(side, s)} r={0.035} m={m} ink={0.008} />)}
      {Array.from({length: rungs}, (_, i) => {
        const p = base.clone().addScaledVector(d, (i + 0.6) / rungs);
        return <Seg key={i} a={p.clone().addScaledVector(side, -1)} b={p.clone().addScaledVector(side, 1)} r={0.022} m={m} ink={0.006} />;
      })}
    </group>
  );
};
export const useHay = () => useMemo(() => ({tex: std('#ffffff', {map: hayTex(), roughness: 1, envMapIntensity: 0.4}), g: [0, 1, 2, 3].map((k) => blobGeo(k + 20))}), []);
export const HayPile: React.FC<{at: THREE.Vector3Tuple; s?: THREE.Vector3Tuple; seed?: number; hay: ReturnType<typeof useHay>}> = ({at, s = [1, 1, 1], seed = 0, hay}) => (
  <group position={at} scale={s}>
    {[0, 1, 2, 3].map((k) => (
      <mesh key={k} geometry={hay.g[(k + seed) % 4]} material={hay.tex} castShadow receiveShadow
        position={[(hash(seed, k) - 0.5) * 0.9, 0.15 + hash(seed, k + 4) * 0.15, (hash(seed, k + 8) - 0.5) * 0.6]} scale={[0.75, 0.55 + hash(seed, k + 12) * 0.2, 0.7]} />
    ))}
  </group>
);
export const Bale: React.FC<{at: THREE.Vector3Tuple; r?: number; hay: ReturnType<typeof useHay>}> = ({at, r = 0, hay}) => (
  <mesh position={[at[0], at[1] + 0.3, at[2]]} rotation={[0, r, 0]} material={hay.tex} castShadow receiveShadow><boxGeometry args={[1.1, 0.6, 0.62]} /></mesh>
);
export const Lantern: React.FC<{at: THREE.Vector3Tuple; k: number}> = ({at, k}) => {
  const m = useMemo(() => ({frame: std('#2b2522', {roughness: 0.5, metalness: 0.6}), glass: new THREE.MeshStandardMaterial({color: '#ffcf86', emissive: '#ffb256', emissiveIntensity: 3, roughness: 0.2})}), []);
  m.glass.emissiveIntensity = 3 * k;
  return (
    <group position={at}>
      <mesh material={m.frame} position={[0, 0.5, 0]}><cylinderGeometry args={[0.006, 0.006, 1, 6]} /></mesh>
      <mesh material={m.glass}><cylinderGeometry args={[0.08, 0.09, 0.2, 14]} /></mesh>
      <mesh material={m.frame} position={[0, 0.13, 0]}><coneGeometry args={[0.11, 0.08, 14]} /></mesh>
      <mesh material={m.frame} position={[0, -0.11, 0]}><cylinderGeometry args={[0.1, 0.1, 0.03, 14]} /></mesh>
      <pointLight color="#ffb46a" intensity={16 * k} distance={14} decay={1.5} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.003} position={[0, -0.02, 0]} />
    </group>
  );
};
export const Cornfield: React.FC<{c: THREE.Vector3Tuple; w: number; d: number; clear?: number; n?: number; aisle?: number}> = ({c, w, d, clear = 2.5, n = 1600, aisle = 0}) => {
  const inst = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    const stalk = new THREE.CylinderGeometry(0.018, 0.03, 2, 5); stalk.translate(0, 1, 0); parts.push(stalk);
    for (let i = 0; i < 4; i++) {
      const leaf = new THREE.ConeGeometry(0.05, 0.8, 3); leaf.translate(0, 0.4, 0); leaf.rotateZ(1.0 + hash(i, 100) * 0.3); leaf.rotateY(i * 1.7); leaf.translate(0, 0.5 + i * 0.32, 0);
      parts.push(leaf);
    }
    const g = mergeGeometries(parts)!;
    const mesh = new THREE.InstancedMesh(g, std('#ffffff', {roughness: 0.9}), n);
    const dmy = new THREE.Object3D();
    const cols = ['#8a8a3c', '#a39248', '#6f7a34', '#b49c55'];
    let k = 0;
    for (let i = 0; k < n && i < n * 3; i++) {
      const x = (hash(i, 101) - 0.5) * w, z = (hash(i, 102) - 0.5) * d;
      if (Math.hypot(x, z) < clear) continue;
      if (aisle > 0 && z > 0 && Math.abs(x) < aisle + z * 0.12) continue;
      dmy.position.set(c[0] + x, 0, c[2] + z);
      dmy.rotation.set((hash(i, 103) - 0.5) * 0.12, hash(i, 104) * 6.28, (hash(i, 105) - 0.5) * 0.12);
      const s = 0.8 + hash(i, 106) * 0.45;
      dmy.scale.set(s, s, s);
      dmy.updateMatrix();
      mesh.setMatrixAt(k, dmy.matrix);
      mesh.setColorAt(k, new THREE.Color(cols[Math.floor(hash(i, 107) * cols.length)]));
      k++;
    }
    mesh.count = k;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }, [c, w, d, clear, n, aisle]);
  return <primitive object={inst} />;
};
export const Moon: React.FC<{p: THREE.Vector3Tuple; r: number}> = ({p, r}) => {
  const m = useMemo(() => {
    const halo = canvasTex(256, 256, (c) => {
      const g = c.createRadialGradient(128, 128, 20, 128, 128, 128);
      g.addColorStop(0, 'rgba(200,215,255,0.55)'); g.addColorStop(0.4, 'rgba(150,170,230,0.18)'); g.addColorStop(1, 'rgba(120,140,220,0)');
      c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    });
    const face = canvasTex(256, 256, (c) => {
      c.fillStyle = '#fff6dc'; c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(190,180,150,0.45)'; c.beginPath(); c.arc(hash(i, 110) * 256, hash(i, 111) * 256, 8 + hash(i, 112) * 26, 0, 7); c.fill(); }
    });
    return {
      disc: new THREE.MeshBasicMaterial({map: face, fog: false, color: new THREE.Color(2.2, 2.15, 1.9)}),
      halo: new THREE.MeshBasicMaterial({map: halo, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending}),
    };
  }, []);
  return (
    <group position={p} onUpdate={(g) => g.lookAt(0, 0, 0)}>
      <mesh material={m.disc}><circleGeometry args={[r, 48]} /></mesh>
      <mesh material={m.halo} position={[0, 0, -0.5]}><planeGeometry args={[r * 7, r * 7]} /></mesh>
    </group>
  );
};
export const Stars: React.FC = () => {
  const pts = useMemo(() => {
    const n = 700;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = hash(i, 120) * Math.PI * 2, e = 0.12 + hash(i, 121) * 1.3;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * 380; pos[i * 3 + 1] = Math.sin(e) * 380; pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 380;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({color: new THREE.Color(1.6, 1.6, 1.8), size: 1.6, sizeAttenuation: false, fog: false}));
  }, []);
  return <primitive object={pts} />;
};
export {INK, UNIT_SPH};
