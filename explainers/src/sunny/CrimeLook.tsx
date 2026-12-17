// Look test for "How Many Hits?" - three stills (frames 0, 1, 2) in the Sunny 3D style, for approval.
import React from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Cam, CamRig, H, Hero, NIGHT, Outfit, PIP, SunnyPost, V, W, useHeroKit, useSkyEnv} from './engine';
import {Study, Torch} from './crime';
import {cam, heavy} from './Rules';

export const DETECTIVE: Outfit = {...PIP, coat: '#c39350', boots: '#4a2f20'};
export const SUSPECT: Outfit = {coat: '#34508c', hat: '#f3ead8', trim: '#f3ead8', boots: '#241a18', skin: '#f3e2cc', bare: true, hair: '#2a1a14'};
/** world point of a hero-local hand target */
export const handW = (at: THREE.Vector3, rotY: number, h: THREE.Vector3) => h.clone().applyAxisAngle(V(0, 1, 0), rotY).add(at);

const SHOTS: Cam[] = [
  cam(V(0.35, 1.35, 3.0), V(0.12, 1.3, -0.9), 43, 2.75, 4),
  cam(V(0.25, 0.55, 3.35), V(0.02, 2.2, 0.1), 60, 3.1, 3),
  cam(V(0.0, 1.25, -2.3), V(0.2, 1.32, 3.6), 41, 5.5, 2),
];
const Scene: React.FC<{n: number}> = ({n}) => {
  useSkyEnv(NIGHT, 0.3);
  const pip = useHeroKit(DETECTIVE);
  const sus = useHeroKit(SUSPECT);
  const shot = SHOTS[n];
  const moonT = React.useMemo(() => new THREE.Object3D(), []);
  moonT.position.set(0.4, 0.2, 0.2);
  const pipAt = [V(9, 0, 0), V(0.0, 0, 0.35), V(0.86, 0, 2.35)][n];
  const pipR = [0, 0.1, -0.55][n];
  const hand = [V(0.2, 1, 0.3), V(0.36, 1.3, 0.28), V(-0.2, 1.08, 0.46)][n];
  const aim = [V(0, 1, 0), V(0.0, 3.1, -0.3), V(0, 1.05, 3.6)][n];
  return (
    <>
      <CamRig c={shot} />
      <hemisphereLight args={['#5a70b8', '#2a1a10', 0.5]} />
      <primitive object={moonT} />
      <directionalLight position={[-7, 4.2, -2.2]} target={moonT} color="#8fa8ff" intensity={0.9} />
      <Study lamp={[1, 0.8, 0.12][n]} />
      {n === 0 ? <pointLight position={[1.1, 2.0, 1.9]} color="#ffc48a" intensity={2.6} distance={6} decay={1.6} /> : null}
      {n === 1 ? <pointLight position={[0.9, 1.0, 2.2]} color="#ffc48a" intensity={1.5} distance={3.5} decay={1.6} /> : null}
      {n === 0 ? <Hero at={V(-0.12, 0, 0.2)} rotY={0.14} kit={sus} pose={{mood: 'smug', handL: V(-0.42, 1.25, 0.3), handR: V(0.42, 1.25, 0.3)}} /> : null}
      {n > 0 ? <Hero at={pipAt} rotY={pipR} kit={pip} pose={n === 1 ? {mood: 'worried', nod: -0.5, handR: hand} : {mood: 'shock', look: -1.75, handL: hand}} /> : null}
      {n > 0 ? <Torch at={handW(pipAt, pipR, hand)} to={aim} k={n === 1 ? 6 : 4.2} angle={n === 1 ? 0.85 : 0.8} /> : null}
      <SunnyPost focus={shot.focus} coc={shot.coc} fov={shot.fov} frame={n} grade={{exposure: 1.4, sat: 1.15, tint: [1.02, 0.98, 1.02], vig: 0.5, bloom: 0.4, grain: 0.012, ao: 0.85}} />
    </>
  );
};
const Cap: React.FC<{t: string; hot?: boolean; top?: number}> = ({t, hot, top = 1130}) => {
  const size = Math.min(104, 840 / (t.length * 0.74));
  return <div style={{position: 'absolute', top, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: size, lineHeight: 1, color: hot ? '#ffd23a' : '#fff', WebkitTextStroke: `${Math.round(size * 0.12)}px #111`, paintOrder: 'stroke fill', textShadow: '0 7px 0 rgba(0,0,0,.5)', whiteSpace: 'nowrap'}}>{t}</div>;
};
export const CrimeLook: React.FC = () => {
  const n = Math.min(2, useCurrentFrame());
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}><Scene n={n} /></ThreeCanvas>
      {n === 0 ? <Cap t="I HIT HIM ONCE" hot /> : null}
      {n === 1 ? (
        <>
          <div style={{position: 'absolute', top: 250, left: 0, width: W, textAlign: 'center'}}><span style={{display: 'inline-block', background: 'rgba(8,6,10,0.78)', border: '4px solid #111', borderRadius: 16, padding: '8px 26px', fontFamily: heavy, fontWeight: 900, fontSize: 46, color: '#fff'}}>HOW MANY HITS? <span style={{color: '#ffd23a'}}>5</span></span></div>
          <div style={{position: 'absolute', top: 340, left: 0, width: W, display: 'flex', justifyContent: 'center', gap: 28}}>
            {['1', '2', '3+'].map((x) => <div key={x} style={{width: 170, height: 104, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f6f1e4', border: '7px solid #111', borderRadius: 26, boxShadow: '0 10px 0 rgba(0,0,0,.55)', fontFamily: heavy, fontWeight: 900, fontSize: 68, color: '#1b1418'}}>{x}</div>)}
          </div>
        </>
      ) : null}
      {n === 2 ? <Cap t="SHAPED LIKE A PERSON" hot top={265} /> : null}
    </AbsoluteFill>
  );
};
