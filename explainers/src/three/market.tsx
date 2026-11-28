// Market street set (2026-11-28, Chain Reaction #6 "flattened chef"): a sunny little
// plaza seen from above like a toy diorama. Painted Canvas2D textures + toon materials,
// same look rules as kit.tsx. Everything that moves in the chain is a separate prop here.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Mats, V, canvasTex, hash} from './kit';

// ───────────────────────── layout (x right, z toward camera, y up) ─────────────────────────
export const STREET = 2.3; // street half-width
export const WALL = 3.6; // side facades
export const BACKZ = -9.3; // back facades
export const GRANDPA = V(-2.5, 0, -7.55);
export const CAFE_T = V(-2.5, 0, -7.05);
export const TWIN = V(-0.35, 0, -8.25); // lookalike grandpa (never sneezes)
export const TWIN_T = V(-0.35, 0, -7.8);
export const SELLER = V(-1.3, 0, -7.2);
export const KID = V(0.7, 0, -5.75);
export const WIRE_Z = -5.9;
export const WIRE_Y = 3.35;
export const DOG = V(2.7, 0, -4.7);
export const BENCH = V(3.15, 0, -5.2);
export const LAD_BASE = V(-2.75, 0, -4.25);
export const LAD_LEN = 3.75;
export const LAD_UP = 0.225; // rotation.z when leaning on the wall (top toward -x)
export const LAD_DOWN = -1.13; // resting on the seesaw's raised end
export const SAW = V(-0.45, 0.62, -4.1); // seesaw pivot
export const SAW_HALF = 1.05;
export const SAW_UP = -0.3; // -x end raised
export const SAW_FLIP = 0.32; // +x end raised (after the ladder hits)
export const CART = V(2.0, 0, -1.35);
export const WHEEL_ON_CART = V(2.0, 1.36, -1.35);
export const WHEEL_R = 0.5;
export const CHEF = V(-1.2, 0, 0.3);
export const POT = V(-2.25, 0, 0.15);
export const SIGN = V(0.45, 0, -0.5);
export const LAMP_HEAD = V(-0.75, 2.95, -6.55);
export const FLOWERS = V(3.0, 0, -0.35);

export const useMarketTex = () => useMemo(() => {
  const facade = (base: string, trim: string, win: string, shutter: string) => canvasTex(256, 256, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 260; i++) c.fillRect(hash(i, 3) * 256, hash(i, 4) * 256, 10, 4);
    for (let y = 26; y < 256; y += 128) for (let x = 24; x < 256; x += 128) {
      c.fillStyle = trim; c.fillRect(x - 8, y - 8, 96, 92);
      c.fillStyle = win; c.fillRect(x, y, 80, 76);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 6, y + 6, 18, 60);
      c.fillStyle = '#3a2a2a'; c.fillRect(x + 38, y, 4, 76); c.fillRect(x, y + 36, 80, 4);
      c.fillStyle = shutter; c.fillRect(x - 30, y - 4, 20, 84); c.fillRect(x + 90, y - 4, 20, 84);
      c.fillStyle = '#5d8a3a'; c.fillRect(x - 6, y + 78, 92, 14);
      for (let k = 0; k < 6; k++) { c.fillStyle = ['#e04a5a', '#ffd23f', '#ff8fbf'][k % 3]; c.beginPath(); c.arc(x + 4 + k * 15, y + 78, 6, 0, Math.PI * 2); c.fill(); }
    }
  }, [2, 2]);
  return {
    cobble: canvasTex(256, 256, (c) => {
      c.fillStyle = '#b9a58c'; c.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 16; r++) for (let k = 0; k < 9; k++) {
        const x = k * 32 - (r % 2) * 16;
        const v = 0.86 + hash(r * 13 + k, 1) * 0.24;
        c.fillStyle = `rgb(${Math.round(196 * v)},${Math.round(176 * v)},${Math.round(150 * v)})`;
        c.beginPath(); c.roundRect(x + 2, r * 16 + 2, 28, 12, 5); c.fill();
      }
    }, [5, 8]),
    tile: canvasTex(128, 128, (c) => {
      c.fillStyle = '#e8dccb'; c.fillRect(0, 0, 128, 128);
      c.fillStyle = '#cfc1ac'; for (let i = 0; i < 128; i += 32) { c.fillRect(i, 0, 3, 128); c.fillRect(0, i, 128, 3); }
    }, [2, 12]),
    facades: [facade('#f2c48a', '#fff4e0', '#8fc7e8', '#3d8a7a'), facade('#e8908a', '#fff4e0', '#9fd0ec', '#2f5f9a'), facade('#9fcfb0', '#fffaf0', '#8fc7e8', '#c9452f'),
      facade('#f4e2a0', '#ffffff', '#9fd0ec', '#8a2733'), facade('#b8b4e8', '#fff4e0', '#8fc7e8', '#d9772f')],
    awnings: ['#d6293a', '#2f8a5a', '#2f5f9a', '#e08a2f'].map((col) => canvasTex(128, 64, (c) => {
      for (let x = 0; x < 128; x += 32) { c.fillStyle = col; c.fillRect(x, 0, 16, 64); c.fillStyle = '#fffaf0'; c.fillRect(x + 16, 0, 16, 64); }
    }, [3, 1])),
    roof: canvasTex(128, 128, (c) => {
      c.fillStyle = '#b5553a'; c.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 16) for (let x = (y / 16) % 2 ? -8 : 0; x < 128; x += 16) { c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x, y + 12, 16, 4); c.fillRect(x, y, 2, 16); }
    }, [3, 3]),
    rind: canvasTex(256, 64, (c) => {
      c.fillStyle = '#f2b632'; c.fillRect(0, 0, 256, 64);
      c.fillStyle = '#d99a1f'; c.fillRect(0, 0, 256, 8); c.fillRect(0, 56, 256, 8);
      c.fillStyle = '#c4452f'; c.fillRect(0, 24, 256, 16);
      c.fillStyle = '#fff4c8'; c.font = 'bold 13px sans-serif'; for (let x = 6; x < 256; x += 64) c.fillText('FROMAGE', x, 37);
    }),
    face: canvasTex(256, 256, (c) => {
      c.fillStyle = '#ffd860'; c.beginPath(); c.arc(128, 128, 128, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#f2b632'; c.beginPath(); c.arc(128, 128, 128, 0, Math.PI * 2); c.lineWidth = 18; c.strokeStyle = '#e3a52a'; c.stroke();
      for (let i = 0; i < 14; i++) { c.fillStyle = '#e8b83a'; c.beginPath(); c.arc(40 + hash(i, 5) * 176, 40 + hash(i, 6) * 176, 6 + hash(i, 7) * 12, 0, Math.PI * 2); c.fill(); }
    }),
    melon: canvasTex(256, 128, (c) => {
      c.fillStyle = '#5fae4a'; c.fillRect(0, 0, 256, 128);
      c.fillStyle = '#2f6a2a'; for (let x = 0; x < 256; x += 32) { c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 14, 40, x - 6, 90, x + 10, 128); c.lineTo(x + 20, 128); c.bezierCurveTo(x + 4, 90, x + 24, 40, x + 12, 0); c.fill(); }
    }),
    wood: canvasTex(128, 32, (c) => {
      c.fillStyle = '#b07a46'; c.fillRect(0, 0, 128, 32);
      c.fillStyle = 'rgba(60,30,10,.25)'; for (let i = 0; i < 8; i++) c.fillRect(0, 2 + i * 4 + hash(i, 2) * 2, 128, 1.5);
    }),
  };
}, []);
type Tex = ReturnType<typeof useMarketTex>;

const B: React.FC<{p: [number, number, number]; s: [number, number, number]; m: THREE.Material; r?: [number, number, number]; noShadow?: boolean}> = ({p, s, m, r, noShadow}) => (
  <mesh position={p} rotation={r ?? [0, 0, 0]} material={m} castShadow={!noShadow} receiveShadow>
    <boxGeometry args={s} />
  </mesh>
);
/** a thin rod between two points */
export const Stick: React.FC<{a: THREE.Vector3; b: THREE.Vector3; r: number; m: THREE.Material; shadow?: boolean}> = ({a, b, r, m, shadow = true}) => {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const len = a.distanceTo(b);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return (
    <mesh position={mid} quaternion={q} material={m} castShadow={shadow}>
      <cylinderGeometry args={[r, r, len, 8]} />
    </mesh>
  );
};

/** a shop front on a side wall (side = -1 left wall, +1 right wall) */
const Shop: React.FC<{side: -1 | 1; z: number; w: number; h: number; tex: Tex; m: Mats; f: number; aw: number}> = ({side, z, w, h, tex, m, f, aw}) => {
  const x = side * (WALL + 1.6);
  const body = m.toon('#ffffff', tex.facades[f]);
  return (
    <group>
      <B p={[x, h / 2, z]} s={[3.2, h, w]} m={body} />
      <B p={[x, h + 0.35, z]} s={[3.5, 0.7, w + 0.1]} m={m.toon('#ffffff', tex.roof)} />
      <B p={[x - side * 1.62, h + 0.02, z]} s={[0.12, 0.18, w + 0.12]} m={m.toon('#fff4e0')} />
      {/* door + awning */}
      <B p={[side * (WALL + 0.0), 1.05, z]} s={[0.06, 2.1, 1.0]} m={m.toon('#5a3720')} />
      <mesh position={[side * (WALL - 0.2), 2.95, z]} rotation={[0, 0, side * 0.6]} material={m.toon('#ffffff', tex.awnings[aw])} castShadow receiveShadow>
        <boxGeometry args={[0.55, 0.05, Math.min(2.0, w - 0.6)]} />
      </mesh>
    </group>
  );
};

export const Street: React.FC<{m: Mats; tex: Tex}> = ({m, tex}) => {
  const mm = useMemo(() => ({
    cobble: m.toon('#ffffff', tex.cobble), tile: m.toon('#ffffff', tex.tile), curb: m.toon('#d8cfc0'),
    iron: m.toon('#2e3440'), wood: m.toon('#ffffff', tex.wood), table: m.toon('#f4f1ea'), cloth: m.toon('#d6293a'),
    green: m.toon('#4f8a3a'), pot: m.toon('#8a8f99'), soup: m.toon('#e8c25a'), cream: m.toon('#fff4e0'),
    lampGlass: new THREE.MeshToonMaterial({color: '#fff2c0', emissive: '#ffd27a', emissiveIntensity: 0.6}),
  }), [m, tex]);
  const backs = [[-4.4, 7.2, 0], [-0.6, 6.0, 3], [3.3, 7.6, 1]] as const;
  return (
    <group>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.5]} material={mm.cobble} receiveShadow><planeGeometry args={[STREET * 2, 22]} /></mesh>
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <B p={[sd * (STREET + (WALL - STREET) / 2), 0.07, -0.5]} s={[WALL - STREET, 0.14, 22]} m={mm.tile} noShadow />
          <B p={[sd * (STREET + 0.05), 0.08, -0.5]} s={[0.12, 0.16, 22]} m={mm.curb} noShadow />
        </group>
      ))}
      <B p={[0, 0.07, BACKZ + 0.6]} s={[WALL * 2, 0.14, 1.2]} m={mm.tile} noShadow />
      {/* side shops */}
      {[[-1, -8.4, 3.6, 5.4, 0, 0], [-1, -4.6, 3.6, 6.2, 1, 1], [-1, -0.9, 3.6, 5.0, 2, 2], [-1, 2.6, 3.4, 5.8, 4, 3], [-1, 6.2, 3.6, 5.2, 1, 0], [-1, 9.8, 3.6, 6.0, 3, 2], [1, 6.2, 3.6, 6.2, 4, 1], [1, 9.8, 3.6, 5.0, 0, 3],
        [1, -8.4, 3.6, 6.0, 3, 1], [1, -4.6, 3.6, 5.2, 4, 0], [1, -0.9, 3.6, 6.4, 0, 3], [1, 2.6, 3.4, 5.4, 2, 2]].map(([sd, z, w, h, f, aw], i) => (
        <Shop key={i} side={sd as -1 | 1} z={z} w={w} h={h} tex={tex} m={m} f={f} aw={aw} />
      ))}
      {/* back row */}
      {backs.map(([x, h, f], i) => (
        <group key={i}>
          <B p={[x, h / 2, BACKZ - 1.6]} s={[3.9, h, 3.2]} m={m.toon('#ffffff', tex.facades[f])} />
          <B p={[x, h + 0.35, BACKZ - 1.6]} s={[4.1, 0.7, 3.5]} m={m.toon('#ffffff', tex.roof)} />
        </group>
      ))}
      {/* wire across the street (pigeon perch) + bunting */}
      <Stick a={V(-WALL, WIRE_Y, WIRE_Z)} b={V(WALL, WIRE_Y, WIRE_Z)} r={0.025} m={mm.iron} />
      {Array.from({length: 13}).map((_, i) => {
        const x = -WALL + 0.35 + i * 0.62;
        const sag = 0.25 * Math.sin((i / 12) * Math.PI);
        return (
          <mesh key={i} position={[x, WIRE_Y - 0.45 - sag, WIRE_Z + 0.9]} rotation={[0.2, 0, Math.PI]} material={m.toon(['#d6293a', '#ffd23f', '#2f8a5a', '#2f5f9a'][i % 4])} castShadow>
            <coneGeometry args={[0.16, 0.36, 3]} />
          </mesh>
        );
      })}
      <Stick a={V(-WALL, WIRE_Y - 0.25, WIRE_Z + 0.9)} b={V(WALL, WIRE_Y - 0.25, WIRE_Z + 0.9)} r={0.012} m={mm.iron} />
      {/* lampposts */}
      {[LAMP_HEAD, V(2.45, 3.25, -2.6)].map((l, i) => (
        <group key={i}>
          <Stick a={V(l.x, 0, l.z)} b={V(l.x, l.y - 0.2, l.z)} r={0.06} m={mm.iron} />
          <mesh position={[l.x, l.y, l.z]} material={mm.lampGlass} castShadow><boxGeometry args={[0.32, 0.4, 0.32]} /></mesh>
          <mesh position={[l.x, l.y + 0.28, l.z]} material={mm.iron}><coneGeometry args={[0.26, 0.18, 4]} /></mesh>
        </group>
      ))}
      {/* café tables (grandpa + his lookalike) */}
      {[CAFE_T, TWIN_T, V(-2.85, 0, -5.95)].map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]}>
          <mesh position={[0, 0.74, 0]} material={mm.table} castShadow receiveShadow><cylinderGeometry args={[0.42, 0.42, 0.05, 24]} /></mesh>
          <mesh position={[0, 0.37, 0]} material={mm.iron}><cylinderGeometry args={[0.04, 0.12, 0.72, 10]} /></mesh>
          <mesh position={[0.12, 0.81, 0.08]} material={mm.cream} castShadow><cylinderGeometry args={[0.07, 0.05, 0.09, 12]} /></mesh>
        </group>
      ))}
      {/* bench by the dog */}
      <group position={[BENCH.x, 0, BENCH.z]}>
        <B p={[0, 0.45, 0]} s={[0.5, 0.08, 1.5]} m={mm.wood} />
        <B p={[0.22, 0.75, 0]} s={[0.08, 0.5, 1.5]} m={mm.wood} />
        <B p={[0, 0.22, -0.6]} s={[0.45, 0.44, 0.08]} m={mm.iron} />
        <B p={[0, 0.22, 0.6]} s={[0.45, 0.44, 0.08]} m={mm.iron} />
      </group>
      {/* the watermelon stand (the seesaw sits on it) */}
      <group position={[SAW.x, 0, SAW.z]}>
        <B p={[0, 0.25, 0]} s={[0.5, 0.5, 0.7]} m={mm.wood} />
        <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]} material={mm.iron}><cylinderGeometry args={[0.06, 0.06, 0.6, 10]} /></mesh>
        {/* spare melons in a crate */}
        <B p={[1.55, 0.25, 0.25]} s={[0.9, 0.5, 0.7]} m={mm.wood} />
        {[[-0.22, 0], [0.22, 0.05], [0, -0.1]].map(([dx, dz], k) => (
          <mesh key={k} position={[1.55 + dx, 0.62, 0.25 + dz]} scale={[1, 0.85, 1.25]} rotation={[0, k, 0]} castShadow><sphereGeometry args={[0.2, 16, 12]} /><meshToonMaterial map={tex.melon} /></mesh>
        ))}
      </group>
      {/* cheese cart */}
      <group position={[CART.x, 0, CART.z]}>
        <B p={[0, 0.78, 0]} s={[1.3, 0.12, 0.95]} m={mm.wood} />
        <B p={[0, 0.5, 0]} s={[1.25, 0.45, 0.9]} m={m.toon('#2f5f9a')} />
        {[-0.5, 0.5].map((dz) => (
          <mesh key={dz} position={[0.15, 0.32, dz]} rotation={[Math.PI / 2, 0, 0]} material={mm.iron} castShadow><torusGeometry args={[0.28, 0.05, 8, 20]} /></mesh>
        ))}
        <Stick a={V(0.6, 0.85, -0.3)} b={V(1.15, 1.05, -0.3)} r={0.035} m={mm.iron} />
        <Stick a={V(0.6, 0.85, 0.3)} b={V(1.15, 1.05, 0.3)} r={0.035} m={mm.iron} />
        {/* small wedges stacked beside the big wheel */}
        {[0, 1, 2].map((k) => <mesh key={k} position={[-0.42, 0.9 + k * 0.1, 0.25]} rotation={[0, k * 0.6, 0]} castShadow><cylinderGeometry args={[0.18, 0.18, 0.1, 3]} /><meshToonMaterial color="#f2b632" /></mesh>)}
      </group>
      {/* chef's soup stand */}
      <group position={[POT.x, 0, POT.z]}>
        <B p={[0, 0.45, 0]} s={[1.1, 0.9, 0.8]} m={m.toon('#f4f1ea')} />
        <B p={[0, 0.45, 0.41]} s={[1.12, 0.3, 0.02]} m={mm.cloth} />
        <mesh position={[0, 1.12, 0]} material={mm.pot} castShadow><cylinderGeometry args={[0.32, 0.28, 0.42, 20]} /></mesh>
        <mesh position={[0, 1.31, 0]} material={mm.soup}><cylinderGeometry args={[0.29, 0.29, 0.02, 20]} /></mesh>
      </group>
      {/* flower stall + bread stall + veg stall */}
      <group position={[FLOWERS.x, 0, FLOWERS.z]}>
        <B p={[0, 0.4, 0]} s={[0.8, 0.8, 1.6]} m={mm.wood} />
        {Array.from({length: 14}).map((_, i) => (
          <mesh key={i} position={[-0.2 + hash(i, 1) * 0.4, 0.9 + hash(i, 2) * 0.15, -0.7 + (i / 13) * 1.4]} castShadow><sphereGeometry args={[0.12, 10, 8]} />
            <meshToonMaterial color={['#e04a5a', '#ffd23f', '#ff8fbf', '#ffffff', '#b06ad0'][i % 5]} /></mesh>
        ))}
      </group>
      <group position={[-3.05, 0, -1.6]}>
        <B p={[0, 0.4, 0]} s={[0.8, 0.8, 1.6]} m={mm.wood} />
        {Array.from({length: 7}).map((_, i) => <mesh key={i} position={[0, 0.9, -0.6 + i * 0.2]} rotation={[Math.PI / 2, 0, 0.3]} castShadow scale={[1, 1, 0.55]}><capsuleGeometry args={[0.08, 0.3, 4, 8]} /><meshToonMaterial color="#d99a4a" /></mesh>)}
      </group>
      <group position={[3.05, 0, -2.9]}>
        <B p={[0, 0.4, 0]} s={[0.8, 0.8, 1.5]} m={mm.wood} />
        {Array.from({length: 12}).map((_, i) => <mesh key={i} position={[-0.2 + (i % 3) * 0.2, 0.9, -0.55 + Math.floor(i / 3) * 0.36]} castShadow><sphereGeometry args={[0.1, 10, 8]} /><meshToonMaterial color={i % 2 ? '#e08a2f' : '#d6293a'} /></mesh>)}
      </group>
      {/* planters */}
      {[[-3.3, -2.9], [3.3, 1.6], [3.3, -6.6], [-3.3, 3.4], [3.3, 4.6]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <B p={[0, 0.3, 0]} s={[0.5, 0.6, 0.5]} m={m.toon('#c9643a')} />
          <mesh position={[0, 0.85, 0]} material={mm.green} castShadow><sphereGeometry args={[0.42, 14, 10]} /></mesh>
        </group>
      ))}
    </group>
  );
};

// ───────────────────────── moving props ─────────────────────────
/** the giant cheese wheel. yaw = travel heading (rolls along its local +z), roll = spin angle, lean = tip onto its face */
export const CheeseWheel: React.FC<{p: THREE.Vector3; yaw: number; roll: number; lean?: number; tex: Tex; glow?: number}> = ({p, yaw, roll, lean = 0, tex, glow = 0}) => {
  const mats = useMemo(() => {
    const side = new THREE.MeshToonMaterial({map: tex.rind});
    const face = new THREE.MeshToonMaterial({map: tex.face});
    return [side, face, face];
  }, [tex]);
  mats.forEach((mm) => { mm.emissive = new THREE.Color('#ffd23f'); mm.emissiveIntensity = glow * 0.6; });
  return (
    <group position={p} rotation={[0, yaw, 0]}>
      <group rotation={[0, 0, lean]}>
        <group rotation={[roll, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={mats} castShadow receiveShadow>
            <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.42, 36]} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
export const Melon: React.FC<{p: THREE.Vector3; rot: number; tex: Tex}> = ({p, rot, tex}) => (
  <mesh position={p} rotation={[rot, rot * 0.3, 0]} scale={[1, 0.86, 1.22]} castShadow>
    <sphereGeometry args={[0.24, 18, 12]} />
    <meshToonMaterial map={tex.melon} />
  </mesh>
);
/** ladder hinged at its base; ang = rotation about z (+ leans toward -x) */
export const Ladder: React.FC<{ang: number; m: Mats; glow?: number}> = ({ang, m, glow = 0}) => {
  const rail = m.toon(glow > 0 ? '#ffe27a' : '#c9ced8');
  return (
    <group position={[LAD_BASE.x, 0.02, LAD_BASE.z]} rotation={[0, 0, ang]}>
      {[-0.24, 0.24].map((dz) => <mesh key={dz} position={[0, LAD_LEN / 2, dz]} material={rail} castShadow><boxGeometry args={[0.07, LAD_LEN, 0.07]} /></mesh>)}
      {Array.from({length: 11}).map((_, i) => <mesh key={i} position={[0, 0.25 + i * 0.33, 0]} material={rail} castShadow><boxGeometry args={[0.05, 0.05, 0.48]} /></mesh>)}
      {/* bucket hooked near the top */}
      <mesh position={[0.12, LAD_LEN - 0.7, 0.32]} material={m.toon('#2f8ad0')} castShadow><cylinderGeometry args={[0.13, 0.1, 0.24, 14]} /></mesh>
    </group>
  );
};
export const Seesaw: React.FC<{ang: number; m: Mats}> = ({ang, m}) => (
  <group position={SAW} rotation={[0, 0, ang]}>
    <mesh material={m.toon('#c98a4a')} castShadow receiveShadow><boxGeometry args={[SAW_HALF * 2, 0.07, 0.5]} /></mesh>
  </group>
);
/** a point on the seesaw plank, k in -1..1 along it, lifted dy */
export const sawPoint = (ang: number, k: number, dy = 0) => V(SAW.x + Math.cos(ang) * SAW_HALF * k - Math.sin(ang) * dy, SAW.y + Math.sin(ang) * SAW_HALF * k + Math.cos(ang) * dy, SAW.z);
export const TopHat: React.FC<{p: THREE.Vector3; rot: [number, number, number]; m: Mats; glow?: number}> = ({p, rot, m, glow = 0}) => {
  const felt = useMemo(() => new THREE.MeshToonMaterial({color: '#2a2630'}), []);
  felt.emissive = new THREE.Color('#ffd23f'); felt.emissiveIntensity = glow * 0.8;
  return (
    <group position={p} rotation={rot} scale={1.45}>
      <mesh position={[0, 0.02, 0]} material={felt} castShadow><cylinderGeometry args={[0.3, 0.3, 0.035, 24]} /></mesh>
      <mesh position={[0, 0.2, 0]} material={felt} castShadow><cylinderGeometry args={[0.17, 0.19, 0.36, 22]} /></mesh>
      <mesh position={[0, 0.09, 0]} material={m.toon('#d6293a')}><cylinderGeometry args={[0.195, 0.195, 0.07, 22]} /></mesh>
    </group>
  );
};
export const BALLOON_COLS = ['#ff4a5a', '#ffd23f', '#4fa8ff', '#5fd36a', '#ff8fbf', '#b06ad0', '#ff9a3a'];
/** a bunch of balloons; anchor = where the strings meet, k = release spread 0..1 */
export const Balloons: React.FC<{anchor: THREE.Vector3; s: number; spread: number; m: Mats; pop?: number}> = ({anchor, s, spread, m, pop = 0}) => {
  const str = m.toon('#fffaf0');
  return (
    <group>
      {BALLOON_COLS.map((col, i) => {
        const a = (i / BALLOON_COLS.length) * Math.PI * 2;
        const r = 0.22 + spread * 0.35;
        const sway = Math.sin(s * 2.1 + i) * 0.05;
        const b = V(anchor.x + Math.cos(a) * r + sway, anchor.y + 0.72 + (i % 3) * 0.14 + spread * 0.2, anchor.z + Math.sin(a) * r * 0.7);
        const sc = 1 + pop * 0.15;
        return (
          <group key={i}>
            <mesh position={b} scale={[sc, sc * 1.18, sc]} castShadow><sphereGeometry args={[0.21, 16, 12]} /><meshToonMaterial color={col} /></mesh>
            <Stick a={anchor} b={b.clone().setY(b.y - 0.24)} r={0.007} m={str} shadow={false} />
          </group>
        );
      })}
    </group>
  );
};
export const Scooter: React.FC<{p: THREE.Vector3; yaw: number; tilt: number; m: Mats}> = ({p, yaw, tilt, m}) => (
  <group position={p} rotation={[0, yaw, 0]}>
    <group rotation={[0, 0, tilt]}>
      <mesh position={[0, 0.16, 0]} material={m.toon('#ffd23f')} castShadow><boxGeometry args={[0.32, 0.08, 1.0]} /></mesh>
      {[-0.42, 0.42].map((dz) => <mesh key={dz} position={[0, 0.1, dz]} rotation={[0, 0, Math.PI / 2]} material={m.toon('#26242e')} castShadow><cylinderGeometry args={[0.1, 0.1, 0.08, 14]} /></mesh>)}
      <mesh position={[0, 0.62, -0.45]} rotation={[-0.15, 0, 0]} material={m.toon('#c9ced8')} castShadow><cylinderGeometry args={[0.03, 0.03, 0.95, 8]} /></mesh>
      <mesh position={[0, 1.08, -0.52]} rotation={[0, 0, Math.PI / 2]} material={m.toon('#26242e')} castShadow><cylinderGeometry args={[0.03, 0.03, 0.55, 8]} /></mesh>
    </group>
  </group>
);
/** A-frame sign the cheese bowls over */
export const Sign: React.FC<{fall: number; m: Mats}> = ({fall, m}) => (
  <group position={[SIGN.x, 0, SIGN.z]} rotation={[fall * 1.45, 0.4, 0]}>
    <mesh position={[0, 0.48, 0]} rotation={[0.25, 0, 0]} material={m.toon('#2a2630')} castShadow><boxGeometry args={[0.6, 0.85, 0.05]} /></mesh>
    <mesh position={[0, 0.48, 0.03]} rotation={[0.25, 0, 0]} material={m.toon('#fffaf0')}><boxGeometry args={[0.5, 0.7, 0.01]} /></mesh>
  </group>
);
