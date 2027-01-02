// In This World look test: the same town-square shot in the CURRENT look ("before") and the UPGRADED look ("after").
// Upgrades: glossy toy plastic (clear coat), blue-hour light with warm practical lamps + lit windows, eyes that follow
// the camera, a crowd of extras, and a crane shot. Original scene; everything is a pure function of the frame.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {H, Outfit, SKY, Sky, SkyPal, SunnyPost, V, W, canvasTex, hash, lerp, smoother, std, useSkyEnv} from '../sunny/engine';
import {Blocky, faceCopies, lookAtTarget, roundedBox, useBlockyKit} from './blocky';
import {Rig, Shot} from '../jobs/JobFightTest';

export type TownLookProps = {v: 'before' | 'after'; crane?: boolean};
export const TOWN_LOOK_FRAMES = 240;

export const BLUE_HOUR: SkyPal = {zenith: '#15205a', mid: '#3a4a98', horizon: '#f0a27c', ground: '#2c2838'};

const MC: Outfit = {coat: '#d8402e', hat: '#d8402e', trim: '#ffffff', boots: '#27304a', skin: '#e8b48e', bare: true, hair: '#1f140e', hairStyle: 'mop'};
export const FOLK: Outfit[] = [
  {coat: '#3a6ab0', hat: '#3a6ab0', trim: '#fff', boots: '#333', skin: '#8d5a3b', bare: true, hair: '#1a0f0a', hairStyle: 'bun'},
  {coat: '#f2b33a', hat: '#f2b33a', trim: '#fff', boots: '#4a3a2a', skin: '#f1d2b6', bare: true, hair: '#8a4a22', hairStyle: 'quiff'},
  {coat: '#7a4a9a', hat: '#7a4a9a', trim: '#fff', boots: '#333', skin: '#c98d62', bare: true, beard: '#1a0f0a'},
  {coat: '#2f8f8a', hat: '#2f8f8a', trim: '#fff', boots: '#333', skin: '#f6dcc4', bare: true, hair: '#c0622a', hairStyle: 'pigtails'},
  {coat: '#f0f0ea', hat: '#f0f0ea', trim: '#e86a8a', boots: '#4a5a8a', skin: '#f1d2b6', bare: true, hair: '#dcdad4', beard: '#e8e6e0'},
  {coat: '#5a9a4a', hat: '#5a9a4a', trim: '#fff', boots: '#3a3a44', skin: '#e8b48e', bare: true, hair: '#4a3020', hairStyle: 'mop'},
  {coat: '#e86a9a', hat: '#e86a9a', trim: '#fff', boots: '#3a2a3a', skin: '#8d5a3b', bare: true, hair: '#1a0f0a', hairStyle: 'pigtails'},
  {coat: '#e0843a', hat: '#e0843a', trim: '#fff4e0', boots: '#5a3a22', skin: '#f6dcc4', bare: true, hair: '#e8c060', hairStyle: 'quiff'},
];
// crowd: three loose rows behind the MC, fanned toward the camera
const CROWD = Array.from({length: 27}, (_, i) => {
  const row = i < 8 ? 0 : i < 17 ? 1 : 2;
  const n = row === 0 ? 8 : 9, k = row === 0 ? i : row === 1 ? i - 8 : i - 17;
  const x = (k - (n - 1) / 2) * (1.05 + row * 0.12) + (hash(i, 1) - 0.5) * 0.35 + (row === 1 ? 0.5 : 0);
  const z = -1.5 - row * 1.1 + (hash(i, 2) - 0.5) * 0.4;
  return {i, x, z, sc: 0.9 + hash(i, 3) * 0.16, kit: i % FOLK.length, ph: hash(i, 4) * 6.28, wave: hash(i, 5) > 0.82};
});
const HOUSES = [
  {x: -9.5, z: -11, w: 5.2, h: 5.0, col: '#f2c8a0', roof: '#b8483a'}, {x: -4.2, z: -12, w: 4.6, h: 6.2, col: '#a8c8e8', roof: '#3a5a8a'},
  {x: 4.4, z: -12, w: 4.8, h: 5.6, col: '#f4e0a0', roof: '#8a4a3a'}, {x: 9.8, z: -11, w: 5.4, h: 4.8, col: '#c8e0b0', roof: '#4a7a4a'},
  {x: -13.5, z: -5, w: 4.6, h: 5.4, col: '#e8b8c8', roof: '#7a3a5a'}, {x: 13.6, z: -5, w: 4.6, h: 5.8, col: '#f0d8b8', roof: '#a85a2a'},
];
const LAMPS: [number, number][] = [[-5.2, -1.2], [5.2, -1.2], [-7.5, -6.5], [7.5, -6.5], [-2.6, -8.6], [2.6, -8.6]];
const TREES: [number, number, number][] = [[-11.5, -7.8, 1.1], [11.5, -7.8, 1.0], [-7.2, -12.6, 0.9], [7.4, -12.8, 0.95]];

export const cobbleTex = (night: boolean) => canvasTex(512, 512, (c) => {
  c.fillStyle = night ? '#8f8494' : '#cfc4b2'; c.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const ox = (y % 2) * 32, k = hash(x + y * 8, 9);
    c.fillStyle = night ? `hsl(${260 + k * 30},10%,${54 + k * 12}%)` : `hsl(${30 + k * 10},18%,${76 + k * 8}%)`;
    c.beginPath(); c.roundRect(x * 64 + ox + 4, y * 64 + 4, 56, 56, 14); c.fill();
  }
}, [10, 10]);
const clockTex = () => canvasTex(256, 256, (c) => {
  c.fillStyle = '#fff8e8'; c.beginPath(); c.arc(128, 128, 120, 0, Math.PI * 2); c.fill(); c.lineWidth = 14; c.strokeStyle = '#2a2c36'; c.stroke();
  c.fillStyle = '#2a2c36'; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; c.fillRect(128 + Math.sin(a) * 96 - 5, 128 - Math.cos(a) * 96 - 5, 10, 10); }
  c.lineCap = 'round'; c.lineWidth = 12; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.sin(1.9) * 60, 128 - Math.cos(1.9) * 60); c.stroke();
  c.lineWidth = 8; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 40); c.stroke();
});
export const roofGeo = (w: number, d: number) => {
  const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.25, 0); s.lineTo(w / 2 + 0.25, 0); s.lineTo(0, w * 0.42); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2});
  g.translate(0, 0, -d / 2); g.computeVertexNormals(); return g;
};

const shotAt = (s: number, crane: boolean): Shot => {
  if (!crane) return {pos: V(0.3, 1.1, 5.4), look: V(0, 1.9, -3), fov: 44, focus: 5.3, coc: 5};
  // crane: start low on the MC's face, rise up and back until the whole square (and everyone in it) is in frame
  const k = smoother((s - 0.6) / 6.2);
  return {pos: V(lerp(0.2, 0, k), lerp(1.35, 9.5, k), lerp(2.6, 14.5, k)), look: V(0, lerp(1.45, 0.6, k), lerp(0, -4.5, k)), fov: lerp(30, 38, k), focus: lerp(2.6, 15, k), coc: lerp(7, 2, k)};
};

const Scene: React.FC<{p: TownLookProps; s: number; c: Shot}> = ({p, s, c}) => {
  const up = p.v === 'after';
  useSkyEnv(up ? BLUE_HOUR : SKY, up ? 0.55 : 0.85);
  const mcKit = useBlockyKit(MC, {gloss: up});
  const folkKits = [useBlockyKit(FOLK[0], {gloss: up}), useBlockyKit(FOLK[1], {gloss: up}), useBlockyKit(FOLK[2], {gloss: up}), useBlockyKit(FOLK[3], {gloss: up}),
    useBlockyKit(FOLK[4], {gloss: up}), useBlockyKit(FOLK[5], {gloss: up}), useBlockyKit(FOLK[6], {gloss: up}), useBlockyKit(FOLK[7], {gloss: up})];
  const crowdKits = useMemo(() => CROWD.map((e) => faceCopies(folkKits[e.kit], 1, 0.5)[0]), [up]); // eslint-disable-line react-hooks/exhaustive-deps
  const m = useMemo(() => {
    const plas = (col: string, r = 0.5) => up ? new THREE.MeshPhysicalMaterial({color: col, roughness: r, clearcoat: 0.6, clearcoatRoughness: 0.2}) : std(col, {roughness: 0.85});
    return {
      ground: new THREE.MeshStandardMaterial({map: cobbleTex(up), roughness: 0.75}),
      wall: Object.fromEntries(HOUSES.map((h) => [h.x, plas(h.col)])), roof: Object.fromEntries(HOUSES.map((h) => [h.x, plas(h.roof, 0.45)])),
      houseG: Object.fromEntries(HOUSES.map((h) => [h.x, up ? roundedBox(h.w, h.h, 4, 0.18) : new THREE.BoxGeometry(h.w, h.h, 4)])),
      roofG: Object.fromEntries(HOUSES.map((h) => [h.x, roofGeo(h.w, 4.2)])),
      // lit windows are the single biggest "evening" cue: warm and over-bright so the bloom catches them
      win: up ? new THREE.MeshBasicMaterial({color: new THREE.Color(1.9, 1.25, 0.55), toneMapped: false}) : new THREE.MeshStandardMaterial({color: '#bfe2f6', roughness: 0.1, metalness: 0.1}),
      frame: plas('#ffffff', 0.4), door: plas('#6a3a22', 0.5),
      tower: plas('#e8dcc8'), towerRoof: plas('#4a5a8a', 0.4), clock: new THREE.MeshStandardMaterial({map: clockTex(), roughness: 0.4, emissive: new THREE.Color(up ? '#ffe6b0' : '#000000'), emissiveIntensity: up ? 0.6 : 0, emissiveMap: clockTex()}),
      post: plas('#2a2c36', 0.35), bulb: up ? new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 2.3, 1.1), toneMapped: false}) : std('#f4f0e0', {roughness: 0.3}),
      leaf: plas('#4e9a3a', 0.6), leaf2: plas('#6ab84a', 0.6), trunk: plas('#7a4a24', 0.6),
      box: new THREE.BoxGeometry(1, 1, 1), rbox: roundedBox(1, 1, 1, 0.12), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 20), sph: new THREE.SphereGeometry(1, 20, 14),
    };
  }, [up]);
  const tgt = useMemo(() => new THREE.Object3D(), []);
  const SUN = up ? V(-0.55, 0.32, -0.75).normalize() : V(-0.35, 0.8, 0.5).normalize(); // blue hour: low sun behind the square = rim light
  const cam = c.pos;
  const mcAt = V(0, 0, 0);
  const mcLook = up ? lookAtTarget(mcAt, 0, 1, cam, 1, 0.5) : {};
  const blinkAt = (ph: number) => ((s + ph) % 3.7) < 0.12;
  return (
    <>
      <color attach="background" args={[up ? '#1b2660' : '#a8d8f6']} />
      <fog attach="fog" args={up ? ['#4a4a80', 26, 90] : ['#d6ecfa', 40, 150]} />
      <Sky pal={up ? BLUE_HOUR : SKY} clouds={up ? [{p: [-30, 24, -110], s: 46, seed: 3}, {p: [40, 30, -120], s: 56, seed: 7}] : [{p: [-40, 40, -120], s: 50, seed: 3}, {p: [30, 48, -130], s: 60, seed: 7}]} cloudTint={up ? 0.4 : 1} />
      <primitive object={tgt} />
      <hemisphereLight args={up ? ['#5a66c0', '#3a2a3a', 0.3] : ['#e8f2ff', '#c8a888', 0.95]} />
      <directionalLight position={SUN.clone().multiplyScalar(40)} target={tgt} color={up ? '#ffb070' : '#fff2dc'} intensity={up ? 1.8 : 2.8} castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-18} shadow-camera-right={18} shadow-camera-top={18} shadow-camera-bottom={-18} shadow-camera-near={1} shadow-camera-far={120} shadow-bias={-0.0005} />
      {up ? LAMPS.map(([x, z], k) => <pointLight key={'pl' + k} position={[x, 3.3, z]} color="#ffc27a" intensity={24} distance={12} decay={1.5} />) : null}
      {up ? <pointLight position={[1.4, 2.4, 2.6]} color="#ffd0a0" intensity={12} distance={8} decay={1.4} /> : null}

      <mesh material={m.ground} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -4]} receiveShadow><planeGeometry args={[60, 40]} /></mesh>
      {HOUSES.map((h) => <group key={'h' + h.x} position={[h.x, 0, h.z]} rotation={[0, h.x < -11 ? Math.PI / 2.6 : h.x > 11 ? -Math.PI / 2.6 : 0, 0]}>
        <mesh geometry={m.houseG[h.x]} material={m.wall[h.x]} position={[0, h.h / 2, 0]} castShadow receiveShadow />
        <mesh geometry={m.roofG[h.x]} material={m.roof[h.x]} position={[0, h.h, 0]} castShadow />
        <mesh geometry={m.box} material={m.door} position={[h.w * 0.22, 1.1, 2.02]} scale={[0.95, 2.1, 0.08]} />
        {[[-0.25, 0.42], [-0.25, 0.72], [0.22, 0.72]].map(([fx, fy], k) => <group key={k} position={[fx * h.w, fy * h.h, 2.02]}>
          <mesh geometry={m.box} material={m.frame} scale={[1.05, 1.05, 0.06]} />
          <mesh geometry={m.box} material={m.win} position={[0, 0, 0.02]} scale={[0.82, 0.82, 0.05]} />
        </group>)}
      </group>)}
      {/* clock tower */}
      <group position={[0, 0, -22]}>
        <mesh geometry={up ? m.rbox : m.box} material={m.tower} position={[0, 5, 0]} scale={[3, 10, 3]} castShadow receiveShadow />
        <mesh material={m.towerRoof} position={[0, 11.4, 0]} castShadow><coneGeometry args={[2.4, 2.8, 4]} /></mesh>
        <mesh geometry={m.cyl} material={m.clock} position={[0, 8.2, 1.52]} rotation={[Math.PI / 2, 0, 0]} scale={[2.0, 0.06, 2.0]} />
      </group>
      {TREES.map(([x, z, k], n) => <group key={'t' + n} position={[x, 0, z]} scale={k}>
        <mesh geometry={m.box} material={m.trunk} position={[0, 0.9, 0]} scale={[0.45, 1.8, 0.45]} castShadow />
        <mesh geometry={up ? m.rbox : m.box} material={m.leaf} position={[0, 2.5, 0]} scale={[2.2, 1.6, 2.2]} castShadow />
        <mesh geometry={up ? m.rbox : m.box} material={m.leaf2} position={[0.1, 3.6, 0.1]} scale={[1.5, 1.1, 1.5]} castShadow />
      </group>)}
      {LAMPS.map(([x, z], k) => <group key={'l' + k} position={[x, 0, z]}>
        <mesh geometry={m.cyl} material={m.post} position={[0, 1.6, 0]} scale={[0.14, 3.2, 0.14]} castShadow />
        <mesh geometry={m.box} material={m.post} position={[0, 3.25, 0]} scale={[0.5, 0.12, 0.5]} />
        <mesh geometry={m.sph} material={m.bulb} position={[0, 3.55, 0]} scale={0.26} />
      </group>)}

      {/* the crowd: in the upgrade every extra's eyes (and a little of the head) follow the camera */}
      {(up ? CROWD : CROWD.slice(0, 4)).map((e) => {
        const at = V(e.x, 0, e.z);
        const rotY = Math.atan2(cam.x - e.x, cam.z - e.z) * 0.6;
        const lk = up ? lookAtTarget(at, rotY, e.sc, cam, 1, 0.45) : {};
        const kit = up ? crowdKits[e.i] : folkKits[e.kit];
        return <Blocky key={'c' + e.i} at={at} rotY={rotY} scale={e.sc} kit={kit}
          pose={{t: s, lean: Math.sin(s * 1.3 + e.ph) * 0.03, wave: e.wave && up ? 0.8 : 0, blink: blinkAt(e.ph), mood: e.i % 5 === 0 ? 'grin' : 'smile', ...lk}} />;
      })}
      <Blocky at={mcAt} rotY={0} kit={mcKit} pose={{t: s, blink: blinkAt(0.4), mood: 'worried', lean: Math.sin(s * 1.1) * 0.02, ...mcLook}} />
    </>
  );
};

export const TownLook: React.FC<TownLookProps> = (p) => {
  const f = useCurrentFrame();
  const s = f / 30;
  const c = shotAt(s, !!p.crane);
  const up = p.v === 'after';
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
        <Rig c={c} s={s} />
        <Scene p={p} s={s} c={c} />
        <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f}
          grade={up ? {exposure: 1.0, sat: 1.2, tint: [1.0, 0.97, 1.06], vig: 0.38, bloom: 0.9, grain: 0.02, ao: 0.6} : {exposure: 1.28, sat: 1.18, tint: [1.02, 1.0, 0.98], vig: 0.28, bloom: 0.5, grain: 0.02, ao: 0.55}} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
