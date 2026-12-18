// #44 full episode: locker reel -> VS card -> the JobFight4 fight (unchanged, offset in time) -> reel outro, narrated.
// Intro beats pin to WORDS of episodes/job-fight-4.json (like #43). Fight lines are placed so an anchor word lands on
// a fight moment (line.anchor = {word, t: seconds into the fight}); a line never starts before the previous one ends.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {Hero, PIP, Pose, SunnyPost, V, W, H, canvasTex, clamp01, easeOut, hash, lerp, smoother, std, useHeroKit, useSkyEnv, NIGHT} from '../sunny/engine';
import {DOC, ELEC, NameCard, Rig, Shot, SpeedLines, heavy, plasterTex, tileTex} from './JobFightTest';
import {CHEF, FIRE} from './JobFight2';
import {CARMECH, F1MECH, Slam, plateTex, signTex, stroke, ventTex} from './JobFight3';
import {BUILDER, JF4_TOTAL, JobFight4, PAINTER, SB, SP} from './JobFight4';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {StoryEpisode} from '../story/timeline';

const FPS = 30;
const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
const kick = (x: number, at: number, rate = 9) => (x < at ? 0 : Math.exp(-(x - at) * rate));
const out3 = (u: number) => 1 - (1 - clamp01(u)) ** 3;
const yaw = (v: THREE.Vector3, rot: number) => v.clone().applyAxisAngle(V(0, 1, 0), rot);
const handW = (p: THREE.Vector3, rot: number, h: THREE.Vector3, sc = 1) => p.clone().add(yaw(h.clone().multiplyScalar(sc), rot));
const JOBS = ['CONSTRUCTION', 'FIREFIGHTER', 'ON BREAK', 'DOCTOR', 'HOUSE PAINTER', 'CHEF', 'ELECTRICIAN', 'CAR MECHANIC', 'F1 MECHANIC', 'FARMER'];
const LSP = 1.18; // locker spacing
const ORANGE = '#ff6a13', CYAN = '#19d3ff';

type Ln = StoryEpisode['lines'][number] & {anchor?: {word: string; t: number}};
type Ep = Omit<StoryEpisode, 'lines'> & {gap?: number; lines: Ln[]};
const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9']/g, '');

export const beats4 = (ep: Ep, t: Timing) => {
  const gap = ep.gap ?? 0.12;
  const L: number[] = [], E: number[] = [];
  const wordAt = (i: number, word: string, nth = 0) => {
    const hits = t.lines[i].words.filter((x) => norm(x.text) === norm(word));
    if (!hits[nth]) throw new Error(`line ${i}: no word ${word} #${nth} in: ${t.lines[i].words.map((x) => x.text).join(' ')}`);
    return hits[nth].start;
  };
  let cur = 0, F0 = 0, outro = 0;
  ep.lines.forEach((ln, i) => {
    let st = i === 0 ? 0 : E[i - 1] + gap + (ln.pause ?? 0);
    if (ln.anchor) st = Math.max(F0 + ln.anchor.t - wordAt(i, ln.anchor.word), E[i - 1] + 0.15);
    if (ln.scene === 'outro') { outro = Math.max(F0 + JF4_TOTAL, E[i - 1] + 0.8); st = outro + 0.35; }
    L.push(st); E.push(st + t.lines[i].duration); cur = E[i];
    if (i === 4) F0 = L[4] + wordAt(4, 'Fight') + 0.55;
  });
  const w = (i: number, word: string, nth = 0) => L[i] + wordAt(i, word, nth);
  const landA = w(1, 'construction') - 0.05, landB = w(2, 'painter') - 0.06;
  const loopAt = cur + 0.4;
  return {L, E, w, F0, landA, spinB: L[2], crawl: Math.max(L[2] + 0.15, w(2, 'house') - 0.35), landB, vs: landB + 0.75, vsSlam: w(3, 'versus'), fight: w(4, 'Fight'), outro, loopAt, end: loopAt + 0.4};
};
type B = ReturnType<typeof beats4>;
export const jobFight4EpFrames = (ep: StoryEpisode, t: Timing) => Math.ceil(beats4(ep as unknown as Ep, t).end * FPS);

type Zone = 'lockers' | 'vs' | 'fight' | 'outro';
const zone = (b: B, s: number): Zone => (s >= b.outro ? 'outro' : s < b.vs ? 'lockers' : s < b.F0 ? 'vs' : 'fight');
const reel = (b: B, s: number) => {
  if (s >= b.outro) return -14 - 11 * (b.loopAt - s);
  if (s < b.landA) return 10 - 24 * (1 - out3(s / b.landA));
  if (s < b.spinB) return 10 + 0.05 * Math.sin((s - b.landA) * 40) * kick(s, b.landA, 9);
  if (s < b.crawl) return 10 + 13 * out3((s - b.spinB) / (b.crawl - b.spinB));
  if (s < b.landB - 0.13) return 23 + 0.03 * Math.sin((s - b.crawl) * 26);
  return 23 + smoother((s - (b.landB - 0.13)) / 0.13) + 0.05 * Math.sin((s - b.landB) * 40) * kick(s, b.landB, 9);
};
const sh = (pos: THREE.Vector3, look: THREE.Vector3, fov: number, focus: number, coc: number, x: Partial<Shot> = {}): Shot => ({pos, look, fov, focus, coc, ...x});
const shot = (b: B, s: number): Shot => {
  const z = zone(b, s);
  if (z === 'vs') {
    if (s > b.vs + 0.75 && s < b.vsSlam - 0.05) { const k = ramp(s, b.vs + 0.75, b.vsSlam); return sh(V(-0.35, 1.5, lerp(3.2, 2.7, k)), V(-0.55, 1.35, 0.2), 40, 2.8, 3, {roll: 0.04}); }
    if (s > b.vsSlam + 0.55 && s < b.fight - 0.05) { const k = ramp(s, b.vsSlam + 0.55, b.fight); return sh(V(0.3, 1.35, lerp(3.0, 2.5, k)), V(0.5, 1.2, 0.2), 40, 2.6, 3, {roll: -0.04}); }
    return sh(V(0, 1.3, 5.1), V(0, 1.15, 0), 40, 5.1, 2, {shake: kick(s, b.vsSlam, 6) * 1.1 + kick(s, b.fight, 8) * 0.8});
  }
  const p = z === 'outro' ? 0 : Math.max(s > b.landA && s < b.spinB ? ramp(s, b.landA, b.landA + 0.6) : 0, s > b.landB ? ramp(s, b.landB, b.landB + 0.6) : 0);
  const speed = Math.abs(reel(b, s + 1 / 60) - reel(b, s - 1 / 60)) * 30;
  return sh(V(0, 1.42 - 0.04 * p, 5.0 - 1.25 * p), V(0, 1.28 + 0.08 * p, 0), 50, 5.0 - 1.25 * p, 3,
    {shake: Math.min(0.5, speed * 0.02) + (z === 'outro' ? 0 : kick(s, b.landA, 9) * 0.9 + kick(s, b.landB, 9) * 0.9), roll: 0.02 * Math.sin(s * 1.3)});
};

const vsTex = () => canvasTex(1024, 1024, (c) => {
  c.fillStyle = '#b8440c'; c.fillRect(0, 0, 1024, 1024);
  c.fillStyle = '#0c6a86'; c.beginPath(); c.moveTo(600, 0); c.lineTo(1024, 0); c.lineTo(1024, 1024); c.lineTo(424, 1024); c.closePath(); c.fill();
  for (let i = 0; i < 90; i++) { const y = hash(i, 1) * 1024, l = 120 + hash(i, 2) * 380, x = hash(i, 3) * 1024; c.fillStyle = `rgba(255,255,255,${0.04 + hash(i, 4) * 0.08})`; c.fillRect(x, y, l, 3 + hash(i, 5) * 5); }
  for (let i = 0; i < 40; i++) { c.fillStyle = ['#19d3ff', '#ff3fa4', '#ffd21a'][i % 3]; c.globalAlpha = 0.35; c.beginPath(); c.arc(560 + hash(i, 7) * 460, hash(i, 8) * 1024, 6 + hash(i, 9) * 26, 0, 6.3); c.fill(); }
  c.globalAlpha = 1; c.strokeStyle = '#ffe04a'; c.lineWidth = 16; c.beginPath(); c.moveTo(600, 0); c.lineTo(424, 1024); c.stroke();
});

type Mats = Record<string, THREE.Material> & {box: THREE.BufferGeometry; cyl: THREE.BufferGeometry; plane: THREE.BufferGeometry; plates: THREE.Material[]; platesLit: THREE.Material[]};
const qY = (d: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
// props for the reel + VS card (the fight draws its own)
const Sledge: React.FC<{grip: THREE.Vector3; dir: THREE.Vector3; m: Mats; sc?: number; hot?: boolean}> = ({grip, dir, m, sc = SB, hot = false}) => {
  const d = dir.clone().normalize(), head = grip.clone().add(d.clone().multiplyScalar(0.62 * sc));
  const ax = new THREE.Vector3().crossVectors(d, V(0, 0, 1)).normalize();
  return <group>
    <mesh geometry={m.cyl} material={m.handle} position={grip.clone().add(d.clone().multiplyScalar(0.2 * sc))} quaternion={qY(d)} scale={[0.05 * sc, 0.94 * sc, 0.05 * sc]} castShadow />
    <mesh geometry={m.box} material={hot ? m.heat : m.steel} position={head} quaternion={qY(ax)} scale={[0.17 * sc, 0.34 * sc, 0.17 * sc]} castShadow />
  </group>;
};
const Roller: React.FC<{grip: THREE.Vector3; dir: THREE.Vector3; m: Mats; sc?: number}> = ({grip, dir, m, sc = SP}) => {
  const d = dir.clone().normalize(), a = grip.clone().add(d.clone().multiplyScalar(-0.5 * sc)), b = grip.clone().add(d.clone().multiplyScalar(1.0 * sc));
  const side = new THREE.Vector3().crossVectors(d, V(0, 0, 1)).normalize();
  return <group>
    <mesh geometry={m.cyl} material={m.pole} position={a.clone().lerp(b, 0.5)} quaternion={qY(d)} scale={[0.035, a.distanceTo(b), 0.035]} castShadow />
    <mesh geometry={m.cyl} material={m.paint} position={b.clone().add(d.clone().multiplyScalar(0.08))} quaternion={qY(side)} scale={[0.15, 0.3, 0.15]} castShadow />
  </group>;
};

const Stage: React.FC<{b: B; s: number}> = ({b, s}) => {
  useSkyEnv(NIGHT, 0.5);
  const bk = useHeroKit(BUILDER), pk = useHeroKit(PAINTER);
  const k1 = useHeroKit(FIRE), k3 = useHeroKit(DOC), k5 = useHeroKit(CHEF), k6 = useHeroKit(ELEC), k7 = useHeroKit(CARMECH), k8 = useHeroKit(F1MECH), k9 = useHeroKit(PIP);
  const kits = [bk, k1, null, k3, pk, k5, k6, k7, k8, k9];
  const m = useMemo(() => ({
    box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18), plane: new THREE.PlaneGeometry(1, 1),
    lockerSteel: new THREE.MeshStandardMaterial({map: ventTex(), roughness: 0.45, metalness: 0.55}),
    lockerEdge: std('#5d6670', {roughness: 0.4, metalness: 0.6}),
    lockerLight: new THREE.MeshStandardMaterial({color: '#fff6e0', emissive: '#ffe7b0', emissiveIntensity: 3}),
    lockerLit: new THREE.MeshStandardMaterial({color: '#fff0c0', emissive: '#ffb02a', emissiveIntensity: 6}),
    plates: JOBS.map((j) => new THREE.MeshStandardMaterial({map: plateTex(j, false), emissiveMap: plateTex(j, false), emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.6})),
    platesLit: JOBS.map((j) => new THREE.MeshStandardMaterial({map: plateTex(j, true), emissiveMap: plateTex(j, true), emissive: '#ffffff', emissiveIntensity: 1.3, roughness: 0.6})),
    sign: new THREE.MeshStandardMaterial({map: signTex(), roughness: 0.7, emissiveMap: signTex(), emissive: '#ffffff', emissiveIntensity: 0.25}),
    mug: std('#2f6fd6', {roughness: 0.4}),
    floorTile: new THREE.MeshStandardMaterial({map: tileTex(), roughness: 0.35, envMapIntensity: 0.9}),
    roomWall: new THREE.MeshStandardMaterial({map: plasterTex('#39424e'), roughness: 0.9}),
    vsBg: new THREE.MeshBasicMaterial({map: vsTex(), toneMapped: false}),
    vsFloor: std('#141418', {roughness: 0.25, metalness: 0.4}),
    handle: std('#c49a62', {roughness: 0.7}), steel: std('#5f646b', {roughness: 0.3, metalness: 0.85, envMapIntensity: 1.4}), heat: new THREE.MeshStandardMaterial({color: '#ff8a2a', emissive: '#ff6a10', emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.5}),
    pole: std('#d8dbe0', {roughness: 0.35, metalness: 0.6}), paint: new THREE.MeshStandardMaterial({color: CYAN, emissive: '#0a8fb0', emissiveIntensity: 0.7, roughness: 0.15}),
  }) as unknown as Mats, []);
  const z = zone(b, s);
  const P = reel(b, s);
  const lockers: React.ReactNode[] = [];
  if (z === 'lockers' || z === 'outro') {
    const early = z === 'lockers';
    for (let k = Math.floor(P) - 3; k <= Math.floor(P) + 3; k++) {
      const idx = ((k % 10) + 10) % 10, x = (k - P) * LSP;
      const landed = early && ((idx === 0 && s > b.landA && s < b.spinB + 0.25) || (idx === 4 && s > b.landB));
      const kit = kits[idx];
      const out = !early ? 0 : idx === 0 ? ramp(s, b.landA + 0.1, b.landA + 0.4) * (1 - ramp(s, b.spinB, b.spinB + 0.2)) : idx === 4 ? ramp(s, b.landB + 0.1, b.landB + 0.4) : 0;
      let pose: Pose = {mood: 'smile', blink: Math.floor(s * 3 + idx) % 7 === 0, look: 0.15 * Math.sin(s * 1.3 + idx)};
      const hR0 = V(0.27, 1.0, 0.22), hRp = V(0.24, 1.0, 0.2);
      if (idx === 0 && out > 0) pose = {mood: 'angry', lean: 0.05, handL: V(-0.05, 1.0, 0.3), handR: hR0};
      if (idx === 4 && out > 0) pose = {mood: 'smug', handL: V(-0.24, 1.0, 0.25), handR: hRp};
      if (early && idx === 3 && s > b.crawl && s < b.landB) pose = {mood: 'grin', armsUp: 0.3};
      if (early && idx === 3 && s >= b.landB) pose = {mood: 'shock'};
      const sc = idx === 0 ? 1.06 : idx === 4 ? 0.95 : 1;
      const hp = V(x, 0, -0.08 + 0.4 * out);
      lockers.push(
        <group key={'lk' + k}>
          <mesh geometry={m.box} material={m.lockerSteel} position={[x, 1.2, -0.5]} scale={[1.06, 2.4, 0.06]} receiveShadow />
          {[-1, 1].map((sd) => <mesh key={sd} geometry={m.box} material={m.lockerEdge} position={[x + sd * 0.55, 1.2, -0.08]} scale={[0.07, 2.4, 0.9]} castShadow />)}
          <mesh geometry={m.box} material={m.lockerEdge} position={[x, 2.42, -0.08]} scale={[1.17, 0.07, 0.9]} />
          <mesh geometry={m.box} material={m.lockerEdge} position={[x, 0.03, -0.08]} scale={[1.17, 0.06, 0.9]} receiveShadow />
          <mesh geometry={m.box} material={landed ? m.lockerLit : m.lockerLight} position={[x, 2.35, 0.3]} scale={[0.9, 0.04, 0.05]} />
          <mesh geometry={m.plane} material={landed ? m.platesLit[idx] : m.plates[idx]} position={[x, 2.68, 0.36]} scale={[1.08, 0.27, 1]} />
          {kit ? <Hero at={hp} rotY={0} pose={pose} kit={kit} scale={sc} /> : (
            <>
              <mesh geometry={m.plane} material={m.sign} position={[x, 1.45 + 0.03 * Math.sin(s * 3), -0.1]} rotation={[0, 0, 0.06 * Math.sin(s * 2.2)]} scale={[0.62, 0.31, 1]} />
              <mesh geometry={m.box} material={m.lockerEdge} position={[x, 0.9, -0.3]} scale={[0.95, 0.03, 0.35]} />
              <mesh geometry={m.cyl} material={m.mug} position={[x + 0.2, 0.98, -0.3]} scale={[0.1, 0.12, 0.1]} />
            </>
          )}
          {idx === 0 && out > 0 ? <Sledge grip={handW(hp, 0, hR0, sc)} dir={V(0.2, 1, -0.35)} m={m} sc={sc} /> : null}
          {idx === 4 && out > 0 ? <Roller grip={handW(hp, 0, hRp, sc)} dir={V(0.08, 1, 0.05)} m={m} sc={sc} /> : null}
        </group>,
      );
    }
  }
  const vsIn = (t0: number) => easeOut((s - t0) / 0.3);
  const bVs = V(lerp(-3.6, -0.6, vsIn(b.vs + 0.1)), 0, 0.2), pVs = V(lerp(3.6, 0.55, vsIn(b.vs + 0.35)), 0, 0.2);
  const bR = V(0.22, 1.05, 0.3), pR = V(0.32, 1.0, 0.12);
  return (
    <>
      <color attach="background" args={[z === 'vs' ? '#0d0a16' : '#05070f']} />
      <fog attach="fog" args={['#0a0f1f', 16, 60]} />
      <hemisphereLight args={['#9fb4e0', '#2a2228', 0.35]} />
      <directionalLight position={[1.5, 6, 7]} color="#fff4ea" intensity={1.3} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-near={1} shadow-camera-far={40} shadow-bias={-0.0005} />
      {z === 'lockers' ? <pointLight position={[0, 2.2, 1.6]} color={s > b.landB || (s > b.landA && s < b.spinB) ? '#ffb02a' : '#e6f1ff'} intensity={8 + 10 * (kick(s, b.landA, 3) + kick(s, b.landB, 3))} distance={7} decay={1.5} /> : null}
      {z === 'outro' ? <pointLight position={[0, 2.2, 1.6]} color="#e6f1ff" intensity={8} distance={7} decay={1.5} /> : null}
      {z === 'vs' ? <>
        <pointLight position={[-2.2, 1.8, 1.6]} color={ORANGE} intensity={16} distance={8} decay={1.5} />
        <pointLight position={[2.2, 1.8, 1.6]} color={CYAN} intensity={16} distance={8} decay={1.5} />
      </> : null}
      {z === 'lockers' || z === 'outro' ? <>
        <mesh material={m.floorTile} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]} receiveShadow><planeGeometry args={[14, 6]} /></mesh>
        <mesh material={m.roomWall} position={[0, 2.5, -0.56]}><planeGeometry args={[14, 6]} /></mesh>
        {lockers}
      </> : null}
      {z === 'vs' ? <>
        <mesh material={m.vsBg} position={[0, 1.2, -2.6]} scale={[7.5, 7.5, 1]}><planeGeometry args={[1, 1]} /></mesh>
        <mesh material={m.vsFloor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[10, 6]} /></mesh>
        <Hero at={bVs} rotY={0.28} scale={SB} pose={{mood: 'angry', lean: 0.08, handL: V(-0.05, 1.05, 0.3), handR: bR}} kit={bk} />
        <Sledge grip={handW(bVs, 0.28, bR, SB)} dir={yaw(V(0.25, 1, -0.3), 0.28)} m={m} hot />
        <Hero at={pVs} rotY={-0.28} scale={SP} pose={{mood: 'smug', handL: V(-0.3, 0.95, 0.25), handR: pR}} kit={pk} />
        <Roller grip={handW(pVs, -0.28, pR, SP)} dir={yaw(V(0.3, 1, -0.05), -0.28)} m={m} />
      </> : null}
    </>
  );
};

export const JobFight4Ep: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode, timing}) => {
  const ep = episode as unknown as Ep;
  const f = useCurrentFrame();
  const real = f / FPS;
  const b = useMemo(() => beats4(ep, timing), [ep, timing]);
  const loop = real >= b.loopAt;
  const s = loop ? real - b.loopAt : real;
  const z = zone(b, s);
  const c = shot(b, s);
  const pop = (t: number) => (real < t ? 0 : spring({frame: f - Math.round(t * FPS), fps: FPS, config: {damping: 10, stiffness: 240}}));
  const speed = z === 'lockers' || z === 'outro' ? Math.abs(reel(b, s + 1 / 60) - reel(b, s - 1 / 60)) * 30 : 0;
  const blurPx = Math.min(9, Math.max(0, speed - 2) * 0.7);
  const at = (t: number, n = 2) => s >= t && s < t + n / FPS;
  const impact = at(b.landA, 1) || at(b.landB, 1) || at(b.vsSlam, 1);
  const flash = Math.max(s > b.fight && z !== 'lockers' ? kick(s, b.fight, 10) * 0.7 : 0, s > b.landA && s < b.vs ? kick(s, b.landA, 12) * 0.35 : 0, s > b.landB && s < b.vs ? kick(s, b.landB, 12) * 0.35 : 0, s > b.F0 && s < b.F0 + 0.3 ? kick(s, b.F0, 8) * 0.5 : 0);

  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: b.L, lineEnds: b.E, events: [], hits: [], end: b.end});
  const cardOn = (real >= b.landA - 0.15 && real < b.landA + 0.8) || (real >= b.landB - 0.15 && real < b.landB + 0.8);
  const cap = loop || cardOn || z === 'vs' || z === 'outro' ? null : caps.find((x) => real >= x.start && real < x.end) ?? null;
  const capTop = z === 'fight' ? 300 : 1020;
  const capSize = cap ? Math.min(cap.hot ? 118 : 108, 860 / (Math.max(...cap.text.split(' ').map((x) => x.length)) * 0.68)) : 0;

  const ticks: number[] = [];
  for (const [a0, a1] of [[0, b.vs], [b.outro, b.loopAt]] as [number, number][]) {
    for (let fr = Math.ceil(a0 * FPS) + 1; fr < Math.ceil(a1 * FPS); fr++) {
      const t0 = (fr - 1) / FPS, t1 = fr / FPS;
      if (Math.floor(reel(b, t0) + 0.5) !== Math.floor(reel(b, t1) + 0.5) && Math.abs(reel(b, t1) - reel(b, t0)) * FPS < 9) ticks.push(t1);
    }
  }
  const sfx: [string, number, number][] = [
    ['whoosh', 0, 0.8], ['whoosh', b.spinB, 0.8],
    ...ticks.map((t): [string, number, number] => ['crime-tick', t, 0.45]),
    ['slam', b.landA, 0.9], ['bt-shing', b.landA + 0.02, 0.6], ['clank', b.landA, 0.7],
    ['crime-heart', b.crawl, 0.5], ['slam', b.landB, 0.9], ['bt-shing', b.landB + 0.02, 0.6], ['crime-splat', b.landB + 0.03, 0.6],
    ['bt-swoosh', b.vs + 0.1, 0.8], ['bt-swoosh', b.vs + 0.35, 0.8], ['bt-boom', b.vsSlam, 0.8], ['slam', b.vsSlam, 0.9],
    ['bell', b.fight, 0.9], ['bt-hit', b.fight, 0.6],
    ['whoosh', b.outro, 0.8], ['whoosh', b.loopAt, 0.8],
  ];
  const showStage = z !== 'fight';
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Sequence from={Math.round(b.F0 * FPS)} durationInFrames={Math.round((b.outro - b.F0) * FPS) + 1}>
        <JobFight4 sfxGain={0.6} />
      </Sequence>
      {showStage ? (
        <div style={{position: 'absolute', inset: 0, filter: impact ? 'grayscale(1) invert(1) contrast(4) brightness(1.15)' : blurPx > 0.5 ? `blur(${blurPx.toFixed(1)}px)` : undefined}}>
          <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
            <Rig c={c} s={s} />
            <Stage b={b} s={s} />
            <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: 1.3, sat: 1.2, tint: [1.0, 0.98, 1.03], vig: 0.36, bloom: 0.65, grain: 0.02, ao: 0.6}} />
          </ThreeCanvas>
        </div>
      ) : null}
      {speed > 3 ? <SpeedLines o={Math.min(0.8, speed * 0.06)} seed={Math.floor(s * 30)} radial={false} /> : null}
      {impact ? <SpeedLines o={1} seed={3} col="#000" /> : null}

      {(z === 'lockers' || z === 'outro') && !loop ? (
        <div style={{position: 'absolute', left: 0, width: W, top: 300, textAlign: 'center'}}>
          <div style={{margin: '0 auto', width: 0, height: 0, borderLeft: '46px solid transparent', borderRight: '46px solid transparent', borderTop: `60px solid ${z === 'lockers' && (s > b.landB || (s > b.landA && s < b.spinB)) ? '#ffb02a' : '#ffe04a'}`, filter: 'drop-shadow(0 6px 0 #0b0b10)', transform: `translateY(${8 * Math.sin(s * 8)}px)`}} />
        </div>
      ) : null}
      {z === 'lockers' ? <>
        <NameCard s={s} at={b.landA + 0.05} name="CONSTRUCTION" pay="SLEDGEHAMMER · HARD HAT" col="#c84e0c" side={-1} size={110} />
        <NameCard s={s} at={b.landB + 0.05} name="HOUSE PAINTER" pay="ROLLER POLE · PAINT" col="#0c7fa0" side={1} size={102} />
      </> : null}

      {z === 'vs' ? (
        <>
          <div style={{position: 'absolute', left: 40, top: 1290, fontFamily: heavy, fontWeight: 900, fontSize: 78, color: '#fff', ...stroke(11), transform: `translateX(${(1 - easeOut((s - b.vs - 0.15) / 0.25)) * -900}px) rotate(-6deg)`}}>CONSTRUCTION</div>
          <div style={{position: 'absolute', right: 60, top: 1420, fontFamily: heavy, fontWeight: 900, fontSize: 96, color: '#8ef0ff', ...stroke(12), transform: `translateX(${(1 - easeOut((s - b.vs - 0.4) / 0.25)) * 900}px) rotate(-6deg)`}}>PAINTER</div>
          {s > b.vsSlam ? <div style={{position: 'absolute', left: 0, width: W, top: 640, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 300, lineHeight: 1, color: '#ffe04a', fontStyle: 'italic', letterSpacing: -10, ...stroke(22), textShadow: '0 16px 0 rgba(0,0,0,.5)', transform: `scale(${s - b.vsSlam < 0.08 ? 2.4 - 1.4 * ((s - b.vsSlam) / 0.08) : 1 + 0.05 * Math.sin((s - b.vsSlam) * 6)}) rotate(-8deg)`}}>VS</div> : null}
          {s > b.vs ? <div style={{position: 'absolute', left: 0, width: W, top: 260, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 64, color: '#fff', ...stroke(9), transform: `scale(${pop(b.vs)})`}}>WHO EARNS YOUR TRUST?</div> : null}
        </>
      ) : null}
      {s >= b.fight && s < b.fight + 0.6 && !loop ? <Slam s={s} at={b.fight} dur={0.6} text="FIGHT" col="#ffe04a" size={180} /> : null}

      {z === 'outro' && !loop ? (
        <div style={{position: 'absolute', left: 0, width: W, top: 1000, textAlign: 'center', fontFamily: heavy, fontWeight: 900, lineHeight: 1, transform: `scale(${0.6 + 0.4 * pop(b.outro + 0.05)})`}}>
          <div style={{fontSize: 104, color: '#fff', ...stroke(11)}}>WHO FIGHTS NEXT?</div>
          <div style={{display: 'inline-block', marginTop: 22, background: '#ffe04a', border: '7px solid #0b0b10', borderRadius: 20, padding: '10px 30px', fontSize: 62, color: '#0b0b10', transform: `scale(${pop(b.outro + 0.5)}) rotate(-3deg)`}}>COMMENT A JOB</div>
        </div>
      ) : null}
      {cap ? (
        <div style={{position: 'absolute', top: capTop, left: 140, width: 800, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 0.95, color: cap.hot ? '#ffd23a' : '#fff',
          ...stroke(Math.round(capSize * 0.12)), textShadow: '0 7px 0 rgba(0,0,0,.5)', transform: `scale(${0.6 + 0.4 * spring({frame: f - Math.round(cap.start * FPS) + (cap.start === 0 ? 20 : 0), fps: FPS, config: {damping: 10, stiffness: 260}})})`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {flash > 0.01 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: Math.min(1, flash)}} /> : null}
      {timing.lines.map((ln, k) => <Sequence key={k} from={Math.round(b.L[k] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {sfx.map(([file, t, v], k) => <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={110}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
