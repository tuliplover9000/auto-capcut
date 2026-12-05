// 6 s look-development test for the "sunny" 3D style. No narration: two shots + captions,
// rendered as stills/clip to compare side by side with the reference look.
import React from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Bushes, Cam, CamRig, Countryside, Outfit, Farmhouse, Fence, H, Hero, Hills, PIP, Sky, SunLight, SunnyPost, Tractor, V, W, clamp01, lerp, smoother, useHeroKit, useSkyEnv} from './engine';

const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;
export const LOOK_FRAMES = 180;

const TREES = [
  {p: [-5.5, 0, -3] as THREE.Vector3Tuple, s: 1.1, hue: 0},
  {p: [-9, 0, -7] as THREE.Vector3Tuple, s: 1.3, hue: 1},
  {p: [6, 0, -6] as THREE.Vector3Tuple, s: 1.2, hue: 2},
  {p: [9, 0, -14] as THREE.Vector3Tuple, s: 1.5, hue: 4},
  {p: [-13, 0, -18] as THREE.Vector3Tuple, s: 1.6, hue: 3},
  {p: [4.5, 0, -22] as THREE.Vector3Tuple, s: 1.4, hue: 0},
  {p: [-4, 0, -30] as THREE.Vector3Tuple, s: 1.7, hue: 1},
  {p: [12, 0, -32] as THREE.Vector3Tuple, s: 1.8, hue: 2},
  {p: [-18, 0, -34] as THREE.Vector3Tuple, s: 2.0, hue: 4},
  {p: [7, 0, 3] as THREE.Vector3Tuple, s: 1.2, hue: 1},
];
const CLOUDS = [
  {p: [-60, 42, -190] as THREE.Vector3Tuple, s: 55, seed: 1},
  {p: [30, 50, -210] as THREE.Vector3Tuple, s: 60, seed: 2},
  {p: [95, 40, -160] as THREE.Vector3Tuple, s: 60, seed: 3},
  {p: [-25, 80, -170] as THREE.Vector3Tuple, s: 40, seed: 4},
];
const HERO = V(0.4, 0, 1.4);
const FOLK: {o: Outfit; x: number; z0: number; dir: number; mood: 'smile' | 'smug' | 'grin' | 'worried'}[] = [
  {o: {coat: '#3f6fb0', hat: '#f2c23a', trim: '#f1e6cf', boots: '#3b2a20', skin: '#f6f1e8'}, x: -1.2, z0: -7, dir: 1, mood: 'smug'},
  {o: {coat: '#b0573a', hat: '#3d5a8a', trim: '#e9dcc0', boots: '#4a3020', skin: '#f6f1e8', bare: true}, x: 1.3, z0: -11, dir: -1, mood: 'smile'},
  {o: {coat: '#8a5fb0', hat: '#4f8f56', trim: '#f1e6cf', boots: '#3b2a20', skin: '#f6f1e8'}, x: -0.6, z0: -16, dir: 1, mood: 'grin'},
  {o: {coat: '#d9a43a', hat: '#c8342a', trim: '#f7efe0', boots: '#5a3a22', skin: '#f6f1e8', bare: true}, x: 4.6, z0: -4.5, dir: 0, mood: 'smile'},
];
const BUSHES: THREE.Vector3Tuple[] = [[-3.2, 0, -1], [3.6, 0, -2.5], [-4.6, 0, -9], [3.8, 0, -13], [-3.4, 0, -20], [-6.5, 0, 2.5]];
const Folk: React.FC<{s: number}> = ({s}) => (
  <>{FOLK.map((p, i) => <Villager key={i} p={p} s={s} i={i} />)}</>
);
const Villager: React.FC<{p: (typeof FOLK)[number]; s: number; i: number}> = ({p, s, i}) => {
  const kit = useHeroKit(p.o);
  const walking = p.dir !== 0;
  const z = p.z0 + (walking ? s * 0.9 * p.dir : 0);
  return <Hero at={V(p.x, 0, z)} rotY={walking ? (p.dir > 0 ? 0 : Math.PI) : -0.6} kit={kit}
    pose={{walk: s * 7 + i, walkAmt: walking ? 1 : 0, mood: p.mood, t: s, wave: walking ? 0 : 0.6, blink: ((s * 30 + i * 23) % 80) < 3}} />;
};

const camAt = (s: number): Cam => {
  if (s < 3) { // eye-level medium, slow push
    const k = smoother(s / 3);
    return {pos: V(lerp(1.3, 1.05, k), 1.25, lerp(5.6, 4.9, k)), look: V(0.15, 1.15, 0), fov: 40, focus: lerp(4.4, 3.7, k), coc: 5};
  }
  const k = smoother((s - 3) / 3); // low close-up on the face, tractor rolling past behind
  return {pos: V(lerp(0.85, 0.7, k), 1.32, lerp(3.25, 3.0, k)), look: V(0.3, 1.22, 1.2), fov: 38, focus: lerp(1.9, 1.65, k), coc: 18};
};

const Scene: React.FC<{s: number; f: number}> = ({s, f}) => {
  useSkyEnv();
  const kit = useHeroKit(PIP);
  const c = camAt(s);
  const shot2 = s >= 3;
  const tx = shot2 ? lerp(-9, 6, clamp01((s - 3) / 3)) : -2.8;
  const mood = shot2 ? (s > 3.6 ? 'shock' : 'worried') : s > 1.6 ? 'grin' : 'smile';
  return (
    <>
      <CamRig c={c} />
      <Sky clouds={CLOUDS} t={s} />
      <fog attach="fog" args={['#b4cde6', 60, 280]} />
      <SunLight dir={[-9, 13, 9]} target={[0, 0, -2]} span={14} />
      <Hills />
      <Countryside trees={TREES} road={{x: 0, w: 4.2}} />
      <Fence x={2.9} z0={6} z1={-38} />
      <Farmhouse p={[-8.5, 0, -12]} r={0.45} />
      <Bushes at={BUSHES} />
      <Folk s={s} />
      <Tractor p={[tx, 0, shot2 ? -3.2 : -2.6]} r={shot2 ? 0 : 0.5} t={s} spin={shot2 ? -s * 4 : 0} />
      <Hero at={HERO} rotY={shot2 ? 0.12 : -0.15} kit={kit}
        pose={{t: s, wave: shot2 ? 0 : smoother(s / 0.5) * (1 - smoother((s - 2.4) / 0.4)), armsUp: shot2 ? smoother((s - 3.5) / 0.3) * 0.7 : 0,
          mood, blink: (f % 75) < 3, look: shot2 ? -0.25 : 0, lean: shot2 ? -0.08 : 0}} />
      <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} />
    </>
  );
};

const words = (s: number) => (s < 3 ? [['THIS', false], ['IS', false], ['PIP', true]] : [['WAIT', false], ['FOR', false], ['IT', true]]) as [string, boolean][];

export const LookTest: React.FC = () => {
  const f = useCurrentFrame();
  const s = f / 30;
  const w = words(s);
  const local = s < 3 ? s : s - 3;
  const shown = Math.min(w.length, 1 + Math.floor(local / 0.35));
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
        <Scene s={s} f={f} />
      </ThreeCanvas>
      <div style={{position: 'absolute', top: 170, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 190, lineHeight: 0.92,
        color: '#ffd23a', WebkitTextStroke: '14px #2a1d0c', paintOrder: 'stroke fill', textShadow: '0 12px 0 rgba(42,29,12,0.85)'}}>
        LEVEL<br />1
      </div>
      <div style={{position: 'absolute', top: 1180, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 92,
        WebkitTextStroke: '11px #111', paintOrder: 'stroke fill', textShadow: '0 7px 0 rgba(0,0,0,.45)'}}>
        {w.slice(0, shown).map(([t, hi], i) => <span key={i} style={{color: hi ? '#ffd23a' : '#fff', marginRight: 22}}>{t}</span>)}
      </div>
    </AbsoluteFill>
  );
};
