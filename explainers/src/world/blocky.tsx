// Blocky toy-avatar character (an original block-figure design for "In This World").
// Same props as the Sunny Hero (at / rotY / pose / scale + a kit), so staging code can swap one for the other.
// Proportions in "u" units: legs 1x2x1 each, torso 2x2x1, arms 1x2x1, rounded-cylinder head ~1.2u. Head top = 1.69 * scale.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {INK, Outfit, Pose, V, std} from '../sunny/engine';

const U = 0.325;
const HIP = 2 * U, SH = 4 * U, HEAD_Y = 4 * U + 0.52 * U, HR = 0.6 * U, HH = 1.12 * U;
const FACE_W = 1.9; // radians of the head cylinder the face patch covers

const roundedCyl = (r: number, h: number, b: number) => {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, -h / 2)];
  for (let k = 0; k <= 6; k++) { const a = -Math.PI / 2 + (k / 6) * (Math.PI / 2); pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, -h / 2 + b + Math.sin(a) * b)); }
  for (let k = 0; k <= 6; k++) { const a = (k / 6) * (Math.PI / 2); pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, h / 2 - b + Math.sin(a) * b)); }
  pts.push(new THREE.Vector2(0, h / 2));
  return new THREE.LatheGeometry(pts, 40);
};
export const roundedBox = (w: number, h: number, d: number, r: number) => {
  // a box with softened edges: extrude a rounded rectangle and bevel it
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.moveTo(-x, -h / 2); s.lineTo(x, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -y); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, h / 2, x, h / 2);
  s.lineTo(-x, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, y); s.lineTo(-w / 2, -y); s.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2);
  const g = new THREE.ExtrudeGeometry(s, {depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.6, bevelSegments: 3, curveSegments: 4});
  g.translate(0, 0, -(d - 2 * r) / 2);
  g.computeVertexNormals();
  return g;
};

const drawFace = (c: CanvasRenderingContext2D, mood: Pose['mood'], blink: boolean, tear: number, gaze: [number, number] = [0, 0]) => {
  const Wc = 512, Hc = 320;
  c.clearRect(0, 0, Wc, Hc);
  c.fillStyle = INK; c.strokeStyle = INK; c.lineCap = 'round'; c.lineJoin = 'round';
  // gaze slides both eyes (and their shine) together, so the character visibly looks somewhere
  const gx = Math.max(-1, Math.min(1, gaze[0])) * 26, gy = Math.max(-1, Math.min(1, gaze[1])) * -16;
  const ex = [196 + gx, 316 + gx], ey = 128 + gy;
  const wide = mood === 'shock' ? 1.3 : 1;
  ex.forEach((x, k) => {
    if (blink) { c.lineWidth = 12; c.beginPath(); c.moveTo(x - 20, ey + 4); c.quadraticCurveTo(x, ey + 16, x + 20, ey + 4); c.stroke(); return; }
    c.beginPath(); c.ellipse(x, ey, 17 * wide, 30 * wide, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x - 5, ey - 10, 5.5, 8, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = INK;
    if (mood === 'smug') { c.fillStyle = 'rgba(0,0,0,0)'; c.save(); c.globalCompositeOperation = 'destination-out'; c.fillRect(x - 30, ey - 40, 60, 34); c.restore(); c.fillStyle = INK; c.lineWidth = 9; c.beginPath(); c.moveTo(x - 22, ey - 6); c.lineTo(x + 22, ey - 6); c.stroke(); }
    const sd = k === 0 ? -1 : 1;
    if (mood === 'angry' || mood === 'worried') {
      c.lineWidth = 11; c.beginPath();
      const inner = mood === 'angry' ? ey - 34 : ey - 52, outer = mood === 'angry' ? ey - 52 : ey - 38;
      c.moveTo(x - 24 * sd * -1, inner); c.lineTo(x + 24 * sd, outer); c.stroke();
    }
  });
  if (tear > 0) {
    c.fillStyle = `rgba(120,190,255,${0.85 * Math.min(1, tear)})`;
    ex.forEach((x) => { c.beginPath(); c.moveTo(x + 8, ey + 34); c.quadraticCurveTo(x + 18, ey + 60 + 20 * tear, x + 8, ey + 66 + 20 * tear); c.quadraticCurveTo(x - 2, ey + 60 + 20 * tear, x + 8, ey + 34); c.fill(); });
    c.fillStyle = INK;
  }
  const my = 222;
  c.lineWidth = 12;
  if (mood === 'grin') {
    c.beginPath(); c.moveTo(196, my - 14); c.quadraticCurveTo(256, my - 18, 316, my - 14); c.quadraticCurveTo(306, my + 52, 256, my + 52); c.quadraticCurveTo(206, my + 52, 196, my - 14); c.closePath(); c.fill();
    c.fillStyle = '#ffffff'; c.fillRect(214, my - 12, 84, 15); c.fillStyle = INK;
  } else if (mood === 'shock') {
    c.beginPath(); c.ellipse(256, my + 10, 22, 30, 0, 0, Math.PI * 2); c.fill();
  } else if (mood === 'worried') {
    c.beginPath(); c.moveTo(214, my + 16); c.quadraticCurveTo(235, my - 2, 256, my + 12); c.quadraticCurveTo(277, my + 24, 298, my + 6); c.stroke();
  } else if (mood === 'angry') {
    c.beginPath(); c.moveTo(212, my + 22); c.quadraticCurveTo(256, my - 14, 300, my + 22); c.stroke();
  } else if (mood === 'smug') {
    c.beginPath(); c.moveTo(214, my + 4); c.quadraticCurveTo(262, my + 22, 304, my - 16); c.stroke();
  } else {
    c.beginPath(); c.moveTo(206, my - 6); c.quadraticCurveTo(256, my + 40, 306, my - 6); c.stroke();
  }
};

export type BlockyOpts = {gloss?: boolean};
export const useBlockyKit = (o: Outfit, opts: BlockyOpts = {}) => useMemo(() => {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  const faceTex = new THREE.CanvasTexture(canvas); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 4;
  // gloss: moulded toy plastic, a soft base under a sharp clear coat that picks up lamp and sky highlights
  const plastic = (col: string, r = 0.42) => opts.gloss
    ? new THREE.MeshPhysicalMaterial({color: col, roughness: Math.min(0.55, r * 0.9), metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.0, sheen: 0.15, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff')})
    : std(col, {roughness: r, metalness: 0.0});
  return {
    ctx, faceTex,
    faceMat: new THREE.MeshBasicMaterial({map: faceTex, transparent: true, depthWrite: false, toneMapped: false}),
    faceGeo: new THREE.CylinderGeometry(HR * 1.012, HR * 1.012, HH * 0.84, 24, 1, true, -FACE_W / 2, FACE_W),
    head: roundedCyl(HR, HH, 0.09 * U),
    torsoG: roundedBox(2 * U, 2 * U, U, 0.06 * U), limbG: roundedBox(0.96 * U, 2 * U, 0.96 * U, 0.08 * U), handG: roundedBox(0.98 * U, 0.55 * U, 0.98 * U, 0.08 * U),
    shirt: plastic(o.coat), pants: plastic(o.boots, 0.5), skin: plastic(o.skin, 0.38), trim: plastic(o.trim),
    hairM: o.hair ? plastic(o.hair, 0.55) : null, beardM: o.beard ? plastic(o.beard, 0.6) : null, hairStyle: o.hairStyle ?? 'quiff',
    box: new THREE.BoxGeometry(1, 1, 1), hairCap: roundedCyl(HR * 1.08, HH * 0.42, 0.12 * U),
  };
}, [o, opts.gloss]);

const down = V(0, -1, 0);
const aimQ = (dir: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(down, dir.clone().normalize());

export const Blocky: React.FC<{at: THREE.Vector3; rotY?: number; pose: Pose; kit: ReturnType<typeof useBlockyKit>; scale?: number; cast?: boolean; head?: React.ReactNode; hand?: React.ReactNode}> = ({at, rotY = 0, pose, kit, scale = 1, cast = true, head, hand}) => {
  const {walk = 0, walkAmt = 0, wave = 0, t = 0, armsUp = 0, lean = 0, look = 0, nod = 0, blink = false, mood = 'smile', tear = 0, gaze} = pose;
  drawFace(kit.ctx, mood, blink, tear, gaze);
  kit.faceTex.needsUpdate = true;
  const swing = Math.sin(walk) * 0.7 * walkAmt;
  const bob = Math.abs(Math.cos(walk)) * 0.025 * walkAmt;
  const arm = (s: number) => {
    const sh = V(1.5 * U * s, SH - 0.3 * U, 0);
    let dir = V(0.08 * s, -1, Math.sin(-swing * s) * 0.9).normalize();
    dir.lerp(V(0.35 * s, 1, 0.05).normalize(), armsUp).normalize();
    if (s > 0 && wave > 0) dir.lerp(V(0.55 + 0.25 * Math.sin(t * 11), 1, 0.1).normalize(), wave).normalize();
    const tgt = s > 0 ? pose.handR : pose.handL;
    if (tgt) { const d = tgt.clone().sub(sh); if (d.length() > 0.05) dir = d.normalize(); }
    return {sh, q: aimQ(dir), s};
  };
  const arms = [-1, 1].map(arm);
  const hs = kit.hairStyle;
  return (
    <group position={at} rotation={[0, rotY, 0]} scale={scale}>
      {[-1, 1].map((s) => (
        <group key={'l' + s} position={[0.5 * U * s, HIP + bob, 0]} rotation={[swing * s, 0, 0]}>
          <mesh geometry={kit.limbG} material={kit.pants} position={[0, -U, 0]} castShadow={cast} receiveShadow />
        </group>
      ))}
      <group position={[0, HIP + bob, 0]} rotation={[lean, 0, 0]}>
        <group position={[0, -HIP, 0]}>
          <mesh geometry={kit.torsoG} material={kit.shirt} position={[0, 3 * U, 0]} castShadow={cast} receiveShadow />
          <mesh geometry={kit.box} material={kit.trim} position={[0, 3.93 * U, 0.02 * U]} scale={[1.1 * U, 0.16 * U, 0.9 * U]} />
          {arms.map((a) => (
            <group key={'a' + a.s} position={a.sh} quaternion={a.q}>
              <mesh geometry={kit.limbG} material={kit.shirt} position={[0, -0.42 * U, 0]} scale={[1, 0.72, 1]} castShadow={cast} />
              <mesh geometry={kit.handG} material={kit.skin} position={[0, -1.42 * U, 0]} castShadow={cast} />
              {a.s > 0 && hand ? <group position={[0, -1.55 * U, 0]}>{hand}</group> : null}
            </group>
          ))}
          <group position={[0, HEAD_Y, 0]} rotation={[nod, look, 0, 'YXZ']}>
            <mesh geometry={kit.head} material={kit.skin} castShadow={cast} receiveShadow />
            <mesh geometry={kit.faceGeo} material={kit.faceMat} renderOrder={3} />
            {kit.beardM ? <mesh geometry={kit.box} material={kit.beardM} position={[0, -HH * 0.36, HR * 0.72]} scale={[HR * 1.5, HH * 0.32, HR * 0.6]} castShadow={cast} /> : null}
            {kit.hairM ? (
              <>
                <mesh geometry={kit.hairCap} material={kit.hairM} position={[0, HH * 0.42, -0.01]} castShadow={cast} />
                <mesh geometry={kit.box} material={kit.hairM} position={[0, HH * 0.12, -HR * 0.62]} scale={[HR * 2.1, HH * 0.75, HR * 0.8]} castShadow={cast} />
                {hs === 'quiff' ? <mesh geometry={kit.box} material={kit.hairM} position={[HR * 0.15, HH * 0.62, HR * 0.55]} rotation={[0.35, 0, -0.15]} scale={[HR * 1.3, HH * 0.24, HR * 0.55]} castShadow={cast} /> : null}
                {hs === 'mop' ? [-1, 0, 1].map((k) => <mesh key={k} geometry={kit.box} material={kit.hairM!} position={[k * HR * 0.6, HH * 0.4, HR * 0.86]} rotation={[0.2, 0, k * 0.2]} scale={[HR * 0.62, HH * 0.3, HR * 0.3]} castShadow={cast} />) : null}
                {hs === 'pigtails' ? [-1, 1].map((k) => <mesh key={k} geometry={kit.box} material={kit.hairM!} position={[k * HR * 1.15, -HH * 0.05, -HR * 0.1]} rotation={[0, 0, k * 0.25]} scale={[HR * 0.45, HH * 0.9, HR * 0.45]} castShadow={cast} />) : null}
                {hs === 'bun' ? <mesh geometry={kit.box} material={kit.hairM} position={[0, HH * 0.78, -HR * 0.35]} rotation={[0.3, 0.6, 0]} scale={[HR * 0.75, HH * 0.42, HR * 0.75]} castShadow={cast} /> : null}
              </>
            ) : null}
            {head}
          </group>
        </group>
      </group>
    </group>
  );
};

/** Point a blocky figure's head and eyes at a world target: the head turns part of the way, the eyes do the rest.
 *  Returns pose fields {look, nod, gaze}. k in 0..1 blends from straight ahead to fully looking. */
export const lookAtTarget = (at: THREE.Vector3, rotY: number, scale: number, target: THREE.Vector3, k = 1, headShare = 0.55) => {
  const head = at.clone().add(new THREE.Vector3(0, (HEAD_Y) * scale, 0));
  const d = target.clone().sub(head);
  const local = d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -rotY);
  const yaw = Math.atan2(local.x, local.z), pitch = Math.atan2(local.y, Math.hypot(local.x, local.z));
  const cy = Math.max(-1.1, Math.min(1.1, yaw)) * k, cp = Math.max(-0.6, Math.min(0.6, pitch)) * k;
  return {look: cy * headShare, nod: -cp * headShare, gaze: [(cy * (1 - headShare)) / 0.45, (cp * (1 - headShare)) / 0.3] as [number, number]};
};

/** Copies of a kit that share its meshes and materials but each own a face canvas, so a crowd can blink and look
 *  independently. res < 1 draws the face at lower resolution (fine for background extras). */
export const faceCopies = (kit: ReturnType<typeof useBlockyKit>, n: number, res = 0.5) => Array.from({length: n}, () => {
  const canvas = document.createElement('canvas'); canvas.width = Math.round(512 * res); canvas.height = Math.round(320 * res);
  const ctx = canvas.getContext('2d')!; ctx.scale(res, res);
  const faceTex = new THREE.CanvasTexture(canvas); faceTex.colorSpace = THREE.SRGBColorSpace;
  return {...kit, ctx, faceTex, faceMat: new THREE.MeshBasicMaterial({map: faceTex, transparent: true, depthWrite: false, toneMapped: false})};
});
