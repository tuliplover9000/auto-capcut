// "The Butler's Chair" - case 2 of the crime-scene series. Sunny 3D look, NO music.
// Teach (wet blood only runs down) -> test (how was the chair: standing / tipped left / tipped right?)
// -> the trap (it stands now) -> tip it and see -> the lines bend, so someone stood it up while wet
// -> the butler's glove -> the man in the hat (he is already at the window in the first shot).
import React from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Cam, CamRig, Grade, H, Hero, Ink, NIGHT, Outfit, Pose, SunnyPost, V, W, canvasTex, clamp01, hash, lerp, smoother, std, useHeroKit, useSkyEnv} from './engine';
import {Study, Torch} from './crime';
import {DETECTIVE, handW} from './CrimeLook';
import {cam, heavy, push} from './Rules';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, buildPlan} from '../story/timeline';

const HOLD = 0.8;
const BUTLER: Outfit = {coat: '#33343f', hat: '#f6f1e6', trim: '#f6f1e6', boots: '#17151a', skin: '#f3e2cc', bare: true, hair: '#8f929c', butler: true};
const SHADOWMAN: Outfit = {coat: '#14131f', hat: '#1a1928', trim: '#14131f', boots: '#0c0b12', skin: '#1c1b2b', bare: true, hair: '#0c0b12'};
type At = (line: number, word: string, nth?: number) => number;
type Ctx = {s: number; i: number; u: number; d: number; on: At; L: (k: number) => number; askStart: number; askEnd: number};
const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
const kick = (x: number, at: number, rate = 9) => (x < at ? 0 : Math.exp(-(x - at) * rate));
/** falls over: slow start, fast landing, one small bounce */
const topple = (x: number, a: number, b: number) => {
  const t = clamp01((x - a) / (b - a));
  return t < 1 ? t * t * t : 1 - 0.05 * Math.max(0, Math.sin((x - b) * 16)) * Math.exp(-(x - b) * 9);
};

// ───────────────────────── the chair ─────────────────────────
const CX = 0.42, CZ = 0.3; // where its back panel stays, whatever the tilt
const HALF = 0.35, TOP = 1.38, PY = 0.96; // half width, height, centre of the back panel
const PW = 0.62, PH = 0.66;
const R = Math.PI / 2;
const groundY = (th: number) => -Math.min(...[[-HALF, 0], [HALF, 0], [-HALF, TOP], [HALF, TOP]].map(([x, y]) => x * Math.sin(th) + y * Math.cos(th)));
const chairAt = (th: number) => V(CX + Math.sin(th) * PY, groundY(th), CZ);
const toWorld = (th: number, x: number, y: number, z = 0.05) => V(x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th), z).add(chairAt(th));
const panelY = (th: number) => groundY(th) + Math.cos(th) * PY;

type Blood = {demo?: boolean; k1: number; k2: number}; // k1 = the first run, k2 = the bend
const ROWS = [{x: 478, y: 112, a: 305, b: 92}, {x: 452, y: 278, a: 250, b: 100}, {x: 486, y: 446, a: 330, b: 96}];
const DEMO = [{x: 150, y: 130, a: 330, b: 0}, {x: 312, y: 190, a: 300, b: 0}, {x: 470, y: 120, a: 400, b: 0}];
const bloodCache = new Map<string, THREE.Texture>();
const bloodTex = ({demo, k1, k2}: Blood) => {
  const n1 = Math.round(clamp01(k1) * 30), n2 = Math.round(clamp01(k2) * 20);
  const key = `${demo ? 'd' : 'r'}${n1}/${n2}`;
  if (!bloodCache.has(key)) {
    bloodCache.set(key, canvasTex(PW * 1000, PH * 1000, (c) => {
      c.lineCap = 'round';
      for (const [pass, grow, col] of [[0, 7, '#4a060c'], [1, 0, '#c2141f']] as const) {
        (demo ? DEMO : ROWS).forEach((r, n) => {
          c.fillStyle = c.strokeStyle = col;
          const a = (r.a * n1) / 30, b = (r.b * n2) / 20;
          const dot = (x: number, y: number, q: number) => { c.beginPath(); c.arc(x, y, q + grow, 0, 7); c.fill(); };
          const full = r.a + r.b;
          const at = (d: number): [number, number] => {
            if (demo) return [r.x + 3 * Math.sin(d / 38 + n), r.y + d];
            const o = Math.max(0, d - r.a + 22); // rounds the corner
            const bend = b > 0 ? Math.min(22, o) : 0;
            return [r.x - Math.min(d, r.a) + (b > 0 ? 0.25 * bend * (1 - bend / 22) : 0), r.y + 3 * Math.sin(d / 34 + n) + (b > 0 ? Math.max(0, d - r.a) + bend * 0.35 : 0)];
          };
          const end = a + (n1 === 30 ? b : 0);
          for (let d = 0; d <= end; d += 4) { const [x, y] = at(d); dot(x, y, lerp(21, 11, Math.pow(d / full, 0.6)) + 1.6 * Math.sin(d / 23 + n * 2)); }
          const [ex, ey] = at(end);
          dot(ex, ey, end > 4 ? 20 : 0); // the bead at the running end
          for (let k = 0; k < 13; k++) { // the splat it started from: uneven rays, loose specks
            const t = (k / 13) * Math.PI * 2 + hash(k, 410 + n) * 0.5, q = 34 + Math.pow(hash(k, 411 + n), 2) * 44;
            for (let e = 0; e <= 1; e += 0.1) dot(r.x + Math.cos(t) * q * e, r.y + Math.sin(t) * q * e, lerp(17, 4, e));
            if (k % 2) dot(r.x + Math.cos(t) * (q + 17), r.y + Math.sin(t) * (q + 17), 3 + 4 * hash(k, 412 + n));
          }
          dot(r.x, r.y, 36);
          if (pass) { c.fillStyle = 'rgba(255,190,180,0.85)'; c.beginPath(); c.ellipse(r.x - 11, r.y - 15, 12, 6, -0.5, 0, 7); c.fill(); }
        });
      }
    }));
  }
  return bloodCache.get(key)!;
};
const Chair: React.FC<{th: number; blood: Blood | null}> = ({th, blood}) => {
  const k = React.useMemo(() => ({
    wood: std('#8a4f2b', {roughness: 0.5}), cloth: std('#f3e9d0', {roughness: 0.95}), seat: std('#e7d9b8', {roughness: 0.95}),
    box: new THREE.BoxGeometry(1, 1, 1), sph: new THREE.SphereGeometry(1, 20, 14), plane: new THREE.PlaneGeometry(PW, PH),
    blood: new THREE.MeshStandardMaterial({transparent: true, roughness: 0.4, envMapIntensity: 0.6, polygonOffset: true, polygonOffsetFactor: -2, map: bloodTex({k1: 1, k2: 1})}),
    hull: new THREE.MeshBasicMaterial({color: '#1b1418', side: THREE.BackSide}),
  }), []);
  if (blood) k.blood.map = bloodTex(blood);
  const Bx = (p: THREE.Vector3Tuple, s: THREE.Vector3Tuple, m: THREE.Material) => (
    <group position={p}>
      <mesh geometry={k.box} material={m} scale={s} castShadow receiveShadow />
      <mesh geometry={k.box} material={k.hull} scale={[s[0] + 0.024, s[1] + 0.024, s[2] + 0.024]} />
    </group>
  );
  return (
    <group position={chairAt(th)} rotation={[0, 0, th]}>
      {[-1, 1].map((s) => (
        <React.Fragment key={s}>
          {Bx([0.31 * s, TOP / 2, 0], [0.07, TOP, 0.07], k.wood)}
          {Bx([0.31 * s, 0.23, 0.46], [0.07, 0.46, 0.07], k.wood)}
          <Ink g={k.sph} m={k.wood} p={[0.31 * s, TOP, 0]} s={[0.055, 0.05, 0.055]} />
        </React.Fragment>
      ))}
      {Bx([0, PY, 0], [PW - 0.02, PH, 0.06], k.cloth)}
      {Bx([0, PY + PH / 2 + 0.025, 0], [0.6, 0.06, 0.08], k.wood)}
      {Bx([0, PY - PH / 2 - 0.025, 0], [0.6, 0.05, 0.08], k.wood)}
      {Bx([0, 0.47, 0.24], [0.68, 0.06, 0.54], k.wood)}
      {Bx([0, 0.515, 0.25], [0.58, 0.05, 0.46], k.seat)}
      {blood ? <mesh geometry={k.plane} material={k.blood} position={[0, PY, 0.032]} receiveShadow /> : null}
    </group>
  );
};

/** tilt of the chair: + = onto its left side (screen left), - = onto its right */
const tilt = ({i, u, on}: Ctx): number => {
  if (i === 6) {
    const right = topple(u, 0.02, on(6, 'and') + 0.05);
    const back = ramp(u, on(6, 'Tip', 1) - 0.18, on(6, 'left') - 0.1);
    const left = topple(u, on(6, 'left') - 0.12, on(6, 'and', 1) + 0.05);
    return R * (left > 0 ? left : -right * (1 - back));
  }
  if (i === 7) return R;
  if (i === 8) return R * (1 - ramp(u, on(8, 'stood') - 0.05, on(8, 'up') + 0.25));
  return 0;
};
const flashback = ({i, u, on}: Ctx) => i === 3 || (i === 8 && u > on(8, 'Someone') - 0.12);

// ───────────────────────── cameras ─────────────────────────
const OPEN = cam(V(0.06, 1.32, 4.0), V(0.08, 1.26, 0), 44, 3.75, 4);
const PANEL = cam(V(CX - 0.02, 1.08, 2.28), V(CX, PY + 0.06, CZ), 42, 1.95, 5);
const ASK = cam(V(0.2, 1.2, 3.3), V(0.26, 1.13, CZ), 44, 3.0, 4);
const GLOVE = cam(V(0.0, 1.3, 2.0), V(-0.08, 1.22, 0.5), 41, 1.42, 5);
const camera = (c: Ctx): Cam => {
  const {i, u, d, on, s} = c;
  let k: Cam;
  if (i === 0) k = push(OPEN, cam(V(0.1, 1.3, 3.72), V(0.11, 1.25, 0), 43, 3.45, 4), smoother(u / d));
  else if (i === 1) k = push(cam(V(0.08, 1.35, 3.6), V(0.1, 1.24, 0.3), 43, 3.3, 4), cam(V(0.2, 1.24, 3.1), V(0.26, 1.12, 0.3), 42, 2.8, 4), ramp(u, on(1, 'The') - 0.2, on(1, 'blood')));
  else if (i === 2) k = push(cam(V(0.2, 1.24, 3.1), V(0.26, 1.12, CZ), 42, 2.8, 4), PANEL, ramp(u, 0, on(2, 'closer') + 0.45));
  else if (i === 3) k = push(cam(V(CX, 1.08, 2.55), V(CX, PY + 0.04, CZ), 42, 2.25, 5), cam(V(CX, 1.04, 2.35), V(CX, PY + 0.0, CZ), 42, 2.05, 5), smoother(u / d));
  else if (i === 4 || i === 5) k = push(ASK, cam(V(CX - 0.04, 1.14, 2.5), V(CX - 0.02, 1.07, CZ), 42, 2.2, 4), smoother((s - c.L(4) - 1.2) / (c.askEnd - c.L(4) - 1.2)));
  else if (i === 6 || i === 7) {
    const y = panelY(tilt(c));
    const z = lerp(3.75, 3.5, i === 7 ? smoother(u / d) : 0), x = CX + 0.2 * Math.sin(tilt(c)); // keep the whole chair in view
    k = cam(V(x, y + 0.36, z), V(x, y + 0.08, CZ), 43, z - CZ, 4);
  } else if (i === 8) {
    const y = panelY(tilt(c));
    if (u < on(8, 'Someone') - 0.12) k = push(cam(V(CX + 0.2, y + 0.36, 3.5), V(CX + 0.2, y + 0.08, CZ), 43, 3.2, 4), cam(V(CX, y + 0.2, 2.35), V(CX, y + 0.04, CZ), 42, 2.05, 5), ramp(u, 0, on(8, 'bend') + 0.1));
    else k = push(cam(V(CX - 0.18, y * 0.75 + 0.62, 3.5), V(CX - 0.2, y * 0.75 + 0.3, CZ), 43, 3.2, 4), cam(V(CX, 1.06, 2.35), V(CX, PY + 0.04, CZ), 42, 2.05, 5), ramp(u, on(8, 'up') + 0.05, on(8, 'blood')));
  } else if (i === 9) k = push(cam(V(-0.1, 1.36, 2.5), V(-0.22, 1.3, 0.3), 41, 2.1, 5), GLOVE, ramp(u, 0, on(9, 'his') + 0.1));
  else k = push(GLOVE, cam(V(0.66, 1.75, -0.35), V(0.84, 1.95, -3.2), 42, 2.85, 2), ramp(u, 0, on(10, 'at') + 0.12));
  const q = i === 6 ? 0.035 * (kick(u, on(6, 'and') + 0.05) + kick(u, on(6, 'and', 1) + 0.05)) : 0; // the thud when it lands
  const off = V(Math.sin(s * 1.1) * 0.01 + Math.sin(s * 90) * q, Math.sin(s * 1.7 + 1) * 0.008 + Math.cos(s * 70) * q, 0);
  return {...k, pos: k.pos.clone().add(off), look: k.look.clone().add(off.clone().multiplyScalar(0.6))};
};
/** world -> pixels, for the rings drawn over the bends */
const project = (k: Cam, p: THREE.Vector3) => {
  const pc = new THREE.PerspectiveCamera(k.fov, W / H, 0.1, 60);
  pc.position.copy(k.pos);
  pc.lookAt(k.look);
  pc.updateMatrixWorld();
  const q = p.clone().project(pc);
  return [(q.x * 0.5 + 0.5) * W, (0.5 - q.y * 0.5) * H];
};

// ───────────────────────── scene ─────────────────────────
const Scene: React.FC<{c: Ctx; shot: Cam; f: number}> = ({c, shot, f}) => {
  useSkyEnv(NIGHT, 0.3);
  const pip = useHeroKit(DETECTIVE);
  const but = useHeroKit(BUTLER);
  const dark = useHeroKit(SHADOWMAN);
  const moonT = React.useMemo(() => new THREE.Object3D(), []);
  moonT.position.set(0.4, 0.2, 0.2);
  const {s, i, u, on} = c;
  const th = tilt(c);
  const back = flashback(c);
  const blinkAt = (seed: number) => (s + seed) % 2.9 < 0.1;
  const stutter = (from: number, len: number) => (u > from && u < from + len ? 0.35 + 0.65 * hash(Math.floor(u * 15), 5 + i) : 1);
  const lamp = i === 0 ? stutter(0, 0.4) : i === 10 ? 0.35 * stutter(0, 0.6) : back ? 0.15 : 0.85;

  let blood: Blood | null = {k1: 1, k2: 1};
  if (i === 3) blood = u < on(3, 'blood') ? null : {demo: true, k1: ramp(u, on(3, 'only'), on(3, 'down') + 0.35), k2: 0};
  else if (i === 8 && back) blood = {k1: 1, k2: ramp(u, on(8, 'up') + 0.1, on(8, 'wet') + 0.1)};

  let butler: Pose | null = null;
  if (i === 0) {
    const no = ramp(u, on(0, 'never') - 0.2, on(0, 'never') + 0.15);
    const shake = no * Math.sin((u - on(0, 'never')) * 11) * (1 - ramp(u, on(0, 'this'), on(0, 'chair')));
    butler = {mood: 'smug', blink: blinkAt(1.2), look: 0.28 * shake + 0.12, handL: V(-0.31, 1.24 - 0.08 * no + 0.02 * Math.sin(s * 3), 0.3), handR: V(0.33, 0.64, 0.14), stain: 1};
  } else if (i >= 9) {
    const up = i === 9 ? ramp(u, 0.05, on(9, 'at')) : 1;
    butler = {mood: 'shock', look: 0.3 * up, nod: 0.12 * up, handL: V(-0.34, 0.85, 0.26), handR: V(0.36, lerp(0.7, 1.2, up), 0.34), stain: 1};
  }
  let pipAt: THREE.Vector3 | null = null;
  let pipPose: Pose = {};
  const pipR = 0.55;
  let torch: {at: THREE.Vector3; to: THREE.Vector3; k: number; angle: number} | null = null;
  if (i === 1 || i === 2 || i === 4 || i === 5) {
    const walk = i === 1 ? ramp(u, 0, 0.45) : 1;
    pipAt = V(lerp(-0.95, -0.42, walk), 0, 0.42);
    const at = i === 1 ? ramp(u, on(1, 'The') - 0.25, on(1, 'The') + 0.2) : 1;
    const hand = V(0.3, 1.08, 0.34);
    const trap = i === 5 && u > on(5, "That's");
    pipPose = {walk: u * 9, walkAmt: i === 1 ? 1 - ramp(u, 0.3, 0.5) : 0, look: lerp(-0.6, trap ? -0.5 : 0.55, at), mood: at < 0.5 ? 'grin' : trap ? 'smug' : 'worried', blink: blinkAt(2.2), handR: hand};
    const sweep = i === 2 ? lerp(0.16, -0.14, ramp(u, on(2, 'which') - 0.1, on(2, 'runs') + 0.3)) : s > c.askStart && s < c.askEnd ? 0.12 * Math.sin((s - c.askStart) * 2.4) : 0;
    torch = {at: handW(pipAt, pipR, hand), to: V(CX + sweep, PY, CZ), k: lerp(0.6, 1.5, at), angle: 0.78};
  }
  // who stood it up? only a dark shape, for now
  let figure: {at: THREE.Vector3; pose: Pose} | null = null;
  if (i === 8 && back) {
    const k = 1 - th / R;
    const at = V(CX - 0.86 + 0.12 * k, lerp(-0.42, 0, k), CZ - 0.12);
    figure = {at, pose: {mood: 'angry', look: 0.6, handR: toWorld(th, -0.3, TOP - 0.1, 0.03).sub(at), handL: V(-0.2, 0.75, 0.25)}};
  }
  const flash = i === 10 ? kick(u, on(10, 'window'), 3.5) + 0.5 * kick(u, on(10, 'window') + 0.28, 5) : 0;
  const grade: Grade = {exposure: (back ? 1.8 : 1.8) * (1 + 0.5 * flash), sat: back ? 0.8 : 1.15, tint: back ? [0.95, 0.98, 1.12] : [1.02, 0.98, 1.02], vig: back ? 0.75 : 0.5, bloom: 0.35, grain: 0.012, ao: 0.85};
  return (
    <>
      <CamRig c={shot} />
      <hemisphereLight args={['#7f93d0', '#4a3220', 0.85]} />
      <primitive object={moonT} />
      <directionalLight position={[-7, 4.2, 2.2]} target={moonT} color="#8fa8ff" intensity={back ? 1.3 : 0.7} />
      <Study lamp={lamp} tents={false} evidence={false} wallOn={false} cast={[0, 0]} tint="#a9c9b8" backWindow={{x: 0.86, man: i === 10 ? 1 : back ? -1 : i < 4 ? 0.02 : i < 6 ? 0.1 : i < 8 ? 0.18 : 0.26, flash}} />
      <pointLight position={[back ? -0.6 : 0.9, 1.9, 2.5]} color={back ? '#b9ccff' : '#ffc48a'} intensity={back ? 3.6 : i === 2 ? 2.6 : 3.4} distance={6} decay={1.5} />
      <Chair th={th} blood={blood} />
      {butler ? <Hero at={V(-0.34, 0, 0.2)} rotY={0.1} kit={but} pose={butler} /> : null}
      {pipAt ? <Hero at={pipAt} rotY={pipR} kit={pip} pose={pipPose} /> : null}
      {figure ? <Hero at={figure.at} kit={dark} pose={figure.pose} /> : null}
      {torch ? <Torch {...torch} /> : null}
      <SunnyPost focus={shot.focus} coc={shot.coc} fov={shot.fov} frame={f} grade={grade} />
    </>
  );
};

// ───────────────────────── on-screen text ─────────────────────────
const ChairIcon: React.FC<{r: number}> = ({r}) => (
  <svg viewBox="0 0 120 100" width={174} height={145}>
    <path d="M8 93H112" stroke="#1b1418" strokeWidth={5} strokeLinecap="round" />
    <g transform={r ? `translate(${r < 0 ? 13 : 107} 67) rotate(${r}) translate(-60 -4)` : undefined} stroke="#1b1418" strokeWidth={4.5} strokeLinejoin="round">
      <path d="M41 58V90M79 58V90" strokeWidth={8} strokeLinecap="round" /><path d="M41 8V58M79 8V58" strokeWidth={9} strokeLinecap="round" />
      <rect x={43} y={11} width={34} height={36} rx={4} fill="#e2b06c" />
      <path d="M36 54H84L91 68H29Z" fill="#a8622f" />
    </g>
  </svg>
);
const Chip: React.FC<{r: number; n: string; pop: number; bg?: string; cross?: number; dim?: number}> = ({r, n, pop, bg = '#f6f1e4', cross = 0, dim = 0}) => (
  <div style={{position: 'relative', width: 236, height: 206, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', background: bg, border: '7px solid #111', borderRadius: 28, boxShadow: '0 10px 0 rgba(0,0,0,.55)', transform: `scale(${pop})`, opacity: pop <= 0 ? 0 : 1 - dim * 0.5}}>
    <ChairIcon r={r} />
    <div style={{position: 'absolute', bottom: 4, fontFamily: heavy, fontWeight: 900, fontSize: 31, color: '#1b1418'}}>{r ? (r < 0 ? 'LEFT' : 'RIGHT') : 'STANDING'}</div>
    <div style={{position: 'absolute', left: -16, top: -18, width: 60, height: 60, borderRadius: 30, background: '#111', color: '#fff', fontFamily: heavy, fontWeight: 900, fontSize: 38, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{n}</div>
    {cross > 0 ? (
      <svg viewBox="0 0 100 100" style={{position: 'absolute', top: -12, width: 220, height: 220, transform: `scale(${2 - cross}) rotate(-6deg)`, opacity: cross}}>
        {['M22 24L78 76', 'M78 24L22 76'].map((p) => <g key={p}><path d={p} stroke="#111" strokeWidth={19} strokeLinecap="round" /><path d={p} stroke="#e3262f" strokeWidth={12} strokeLinecap="round" /></g>)}
      </svg>
    ) : null}
  </div>
);
const Arrow: React.FC<{x: number; y: number; up?: boolean; col: string; pop: number; t: number}> = ({x, y, up, col, pop, t}) => (
  <svg viewBox="0 0 100 160" width={150} height={240} style={{position: 'absolute', left: x - 75, top: y - 120 + (up ? -1 : 1) * 14 * Math.sin(t * 9), transform: `scale(${pop}) rotate(${up ? 180 : 0}deg)`}}>
    <path d="M36 10H64V84H90L50 146L10 84H36Z" fill={col} stroke="#111" strokeWidth={9} strokeLinejoin="round" />
  </svg>
);

export const ButlerChair: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = f / fps;
  const plan = buildPlan(ep, timing);
  const L = (k: number) => plan.lineStarts[k];
  const w: At = (line, word, nth = 0) => {
    const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9']/g, '');
    const hits = timing.lines[line].words.filter((x) => norm(x.text) === norm(word));
    if (!hits[nth]) throw new Error(`line ${line}: no word ${word} #${nth}`);
    return L(line) + hits[nth].start;
  };
  const on: At = (line, word, nth = 0) => w(line, word, nth) - L(line);
  const i = plan.lineStarts.reduce((a, st, k) => (s >= st - 0.05 ? k : a), 0);
  const u = Math.max(0, s - L(i));
  const askStart = plan.lineEnds[4] + 0.1; // the 5-second test window
  const askEnd = askStart + 5;
  const c: Ctx = {s, i, u, d: plan.lineEnds[i] - L(i) + 0.15, on, L, askStart, askEnd};
  const shot = camera(c);
  const pop = (t: number) => (s < t ? 0 : spring({frame: f - Math.round(t * fps), fps, config: {damping: 10, stiffness: 240}}));

  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const cap = i === 4 ? null : caps.find((x) => s >= x.start && s < x.end && x.start > L(i) - 0.12) ?? null;
  const capSize = cap ? Math.min(cap.hot ? 124 : 112, 900 / (cap.text.length * 0.74)) : 0;
  const capTop = i <= 3 || i === 8 ? 275 : i >= 5 && i <= 7 ? 215 : i === 10 ? 1230 : 1290;

  const trap = w(5, "That's"), up = w(6, 'up'), down = w(6, 'down'), left7 = w(7, 'left');
  const green = i === 7 && s > left7 - 0.05;
  const ringOn = i === 8 && s > w(8, 'bend') - 0.12 && s < w(8, 'Someone') - 0.12;
  const rings = ringOn ? ROWS.map((r) => project(shot, toWorld(R, (r.x - r.a) / 1000 - PW / 2 + 0.012, PY + PH / 2 - r.y / 1000 - 0.015))) : [];

  const sfx: [string, number, number][] = [
    ['crime-hum', 0, 0.1], ['pop', w(0, 'this') - 0.1, 0.4], ['crime-hum', L(9), 0.1],
    ['crime-step', L(1) + 0.02, 0.55], ['crime-step', L(1) + 0.36, 0.55], ['crime-click', w(1, 'The') - 0.15, 0.6],
    ['crime-swish', L(2) + 0.1, 0.3],
    ['crime-splat', w(3, 'blood'), 0.5], ['crime-splat', w(3, 'blood') + 0.08, 0.45], ['crime-splat', w(3, 'blood') + 0.16, 0.5], ['pop', w(3, 'Straight'), 0.45],
    ['pop', w(4, 'Standing'), 0.5], ['pop', w(4, 'Tipped') + 0.1, 0.5], ['pop', w(4, 'tipped', 1) + 0.1, 0.5],
    ...Array.from({length: 10}, (_, k): [string, number, number] => [k % 2 ? 'crime-tock' : 'crime-tick', askStart + k * 0.5, k % 2 ? 0.4 : 0.65]),
    ...[0, 1, 2, 3, 4].map((k): [string, number, number] => ['crime-heart', askStart + k + 0.02, 0.5 + k * 0.07]),
    ['slam', trap, 0.5],
    ['creak', L(6), 0.3], ['punch', w(6, 'and') + 0.05, 0.6], ['slam', up, 0.4],
    ['crime-swish', w(6, 'Tip', 1) - 0.1, 0.5], ['punch', w(6, 'and', 1) + 0.05, 0.6],
    ['ding', left7, 0.35], ['pop', w(8, 'bend') - 0.1, 0.4],
    ['zap', w(8, 'Someone') - 0.1, 0.18], ['creak', w(8, 'stood') - 0.05, 0.5], ['crime-step', w(8, 'up') + 0.24, 0.8],
    ['boom', w(9, 'glove'), 0.35], ['crime-heart', w(10, 'look'), 0.6], ['boom', w(10, 'window'), 0.6],
  ];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
        <Scene c={c} shot={shot} f={f} />
      </ThreeCanvas>
      {i === 0 && u > on(0, 'this') - 0.1 ? (() => { // the clue, pointed at inside two seconds
        const [x, y] = project(shot, toWorld(0, 0.01, PY + 0.06));
        const q = pop(w(0, 'this') - 0.1) * (1 + 0.05 * Math.sin(s * 14));
        return <div style={{position: 'absolute', left: x - 215, top: y - 190, width: 430, height: 380, boxSizing: 'border-box', borderRadius: '50%', border: '15px solid #ffd23a', boxShadow: '0 0 0 6px #111, inset 0 0 0 6px #111', transform: `scale(${q}) rotate(-5deg)`}} />;
      })() : null}
      {rings.map(([x, y], k) => <div key={k} style={{position: 'absolute', left: x - 72, top: y - 72, width: 144, height: 144, boxSizing: 'border-box', borderRadius: 80, border: '11px solid #ffd23a', boxShadow: '0 0 0 5px #111, inset 0 0 0 5px #111', transform: `scale(${pop(w(8, 'bend') - 0.12 + k * 0.08)})`}} />)}
      {i === 4 ? (
        <div style={{position: 'absolute', top: 232, left: 0, width: W, textAlign: 'center', transform: `scale(${Math.min(1, 0.6 + 0.4 * pop(L(4)))})`}}>
          <span style={{display: 'inline-block', background: 'rgba(8,6,10,0.78)', border: '4px solid #111', borderRadius: 16, padding: '8px 26px', fontFamily: heavy, fontWeight: 900, fontSize: 44, color: '#fff'}}>
            HOW WAS THE CHAIR?{s >= askStart && s < askEnd ? <span style={{color: '#ffd23a', display: 'inline-block', width: 52, transform: `scale(${1 + 0.35 * Math.exp(-(1 - ((askEnd - s) % 1)) * 8)})`}}>{Math.ceil(askEnd - s)}</span> : null}
          </span>
        </div>
      ) : null}
      {i >= 4 && i <= 7 ? (
        <div style={{position: 'absolute', top: 340, left: 0, width: W, display: 'flex', justifyContent: 'center', gap: 34}}>
          <Chip n="A" r={0} pop={pop(w(4, 'Standing'))} bg={i === 5 && s > w(5, 'standing', 1) ? '#ffd23a' : undefined} cross={clamp01((s - trap) / 0.12)} dim={i > 5 ? 1 : 0} />
          <Chip n="B" r={-90} pop={pop(w(4, 'Tipped') + 0.1) * (green ? 1 + 0.16 * ramp(s, left7 - 0.05, left7 + 0.12) : 1)} bg={s > down ? '#5fd068' : undefined} />
          <Chip n="C" r={90} pop={pop(w(4, 'tipped', 1) + 0.1)} cross={clamp01((s - up) / 0.12)} dim={i === 7 ? 1 : 0} />
        </div>
      ) : null}
      {i === 3 ? <Arrow x={540} y={1400} col="#ffd23a" pop={pop(w(3, 'Straight'))} t={s} /> : null}
      {i === 6 && s > w(6, 'runs') && s < w(6, 'Tip', 1) - 0.1 ? <Arrow x={690} y={680} up col="#ff4b4b" pop={pop(w(6, 'runs'))} t={s} /> : null}
      {i === 6 && s > w(6, 'runs', 1) ? <Arrow x={390} y={1390} col="#5fd068" pop={pop(w(6, 'runs', 1))} t={s} /> : null}
      {cap ? (
        <div style={{position: 'absolute', top: capTop, left: 0, width: W, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 1, color: cap.hot ? '#ffd23a' : '#fff',
          WebkitTextStroke: `${Math.round(capSize * 0.12)}px #111`, paintOrder: 'stroke fill', textShadow: '0 7px 0 rgba(0,0,0,.5)', transform: `scale(${0.6 + 0.4 * spring({frame: f - Math.round(cap.start * fps) + (cap.start === 0 ? 20 : 0), fps, config: {damping: 10, stiffness: 260}})})`, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>{cap.text}</div>
      ) : null}
      {/* no music: voice, foley and a little night wind only */}
      <Audio src={staticFile('sfx/wind.wav')} volume={0.07} />
      {timing.lines.map((ln, k) => <Sequence key={k} from={Math.round(L(k) * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {sfx.map(([file, t, v], k) => <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={75}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
export const chairFrames = (ep: StoryEpisode, t: Timing) => { const p = buildPlan(ep, t); return Math.ceil((p.lineEnds[p.lineEnds.length - 1] + HOLD) * FPS); };
