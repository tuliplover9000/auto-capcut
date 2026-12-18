// Job Fight #1: Doctor vs Electrician. Full episode (~52 s), Sunny 3D, NO music: the cut rhythm,
// impact frames, hit-stop, slow-mo, shake and foley carry it "as if there was music".
// Audio-first: every beat is pinned to a WORD of the two-voice narration (episodes/job-fight-1.json).
// Worlds: hospital corridor (z +3..-5.5) -> night street (z < -5.8) -> a tower under construction
// (deck origin TW, 60 m up) -> back to the street for the kicker -> smash cut to frame 0 (loop).
// Every motion is a pure function of time (deterministic, no Math.random).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {useThree} from '@react-three/fiber';
import {H, Hero, NIGHT, Pose, Sky, SunnyPost, V, W, canvasTex, clamp01, easeOut, hash, lerp, smoother, std, useHeroKit, useSkyEnv} from '../sunny/engine';
import {Bolt, CYL, DOC, ELEC, Shot, SpeedLines, asphaltTex, craterTex, facadeTex, glowTex, heavy, plasterTex, smokeTex, tileTex} from './JobFightTest';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {FPS, StoryEpisode, buildPlan} from '../story/timeline';

const ramp = (x: number, a: number, b: number) => smoother((x - a) / (b - a));
const kick = (x: number, at: number, rate = 9) => (x < at ? 0 : Math.exp(-(x - at) * rate));
const WALL_Z = -5.5;
const TAU_WALL = 0.19;
const TW = V(0, 60, -60); // the tower deck's origin
const tw = (x: number, y: number, z: number) => V(TW.x + x, TW.y + y, TW.z + z);
const ELEC_HOME = V(0, 0, -12.5);
const DOC_HOLE = V(0, 0, -6.6);
const PILE = V(-2.6, 0, -14.6); // the paycheck pile on the street

// ───────────────────────── the beat sheet, built from the narration ─────────────────────────
export const beats = (ep: StoryEpisode, t: Timing) => {
  const p = buildPlan(ep, t);
  const L = p.lineStarts, E = p.lineEnds;
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9']/g, '');
  const w = (line: number, word: string, nth = 0) => {
    const hits = t.lines[line].words.filter((x) => norm(x.text) === norm(word));
    if (!hits[nth]) throw new Error(`line ${line}: no word ${word} #${nth}`);
    return L[line] + hits[nth].start;
  };
  const drop = w(0, 'electrician') - 0.12;
  const hit = w(2, 'four');
  const stopEnd = hit + 0.27, slowEnd = stopEnd + 0.97;
  const combo = [w(4, 'One'), w(4, 'Two'), w(4, 'Three'), w(4, 'Four'), w(4, 'Five', 1)];
  const launch = combo[4];
  const askStart = E[7] + 0.1;
  const burst = w(9, 'ahead') + 0.3;
  const loopAt = E[10] + 1.3;
  return {
    p, L, E, w,
    snap: 0.32, card1: Math.max(0.05, w(0, 'Doctor') - 0.05), flick: drop - 0.28, dark: drop + 0.04, drop, land: drop + 0.32, card2: drop + 0.36,
    faceoff: w(0, 'Which') - 0.08, rev: L[1] - 0.05, toss: E[1] + 0.04,
    round: L[2], dash: hit - 0.66, hit, stopEnd, slowEnd, streetEnd: slowEnd + 0.7, skidEnd: slowEnd + 1.7,
    wire: w(3, 'day'), step: L[3] + 0.25,
    charge: L[4] + 0.25, combo, launch, tower: launch + 0.5, crash: launch + 1.05, eLand: launch + 1.6,
    lever: w(5, 'owes'), beamHit: w(5, 'debt'), hop: L[6] - 0.15,
    askStart, askEnd: askStart + 5,
    push: w(8, 'doctor'), clear: w(8, 'up'), grab: E[8] + 0.1,
    clash: L[9] - 0.06, faceD: w(9, 'they'), faceE: w(9, 'By', 1), orbit: w(9, 'forty'), breakT: w(9, 'million'), burst, after: burst + 0.62,
    fall: L[10] - 0.5, pileLand: L[10] - 0.12, thumbs: w(10, 'paid'), outro: w(10, 'whole'),
    loopAt, end: loopAt + 0.5,
  };
};
type B = ReturnType<typeof beats>;
export const jobFight1Frames = (ep: StoryEpisode, t: Timing) => Math.ceil(beats(ep, t).end * FPS);

/** action time after the punch: frozen in hit-stop, 0.3x slow-mo, then real time */
const tau = (b: B, s: number) => {
  if (s < b.stopEnd) return 0;
  if (s < b.slowEnd) return (s - b.stopEnd) * 0.3;
  return (b.slowEnd - b.stopEnd) * 0.3 + (s - b.slowEnd);
};
/** the electrician's flight: through the wall, onto the street, skid, back on their feet */
const flight = (q: number) => {
  if (q <= 0) return {p: V(0, 0, -4), spin: 0, lie: 0};
  if (q < 0.73) return {p: V(0, Math.max(0, 1.0 * Math.min(1, q * 8) + 2.2 * q - 4.9 * q * q), -3.75 - 9 * q), spin: q * 9.5, lie: 0};
  const k = clamp01((q - 0.73) / 0.57);
  const up = ramp(q, 1.3, 1.8);
  return {p: V(0, 0.15 * (1 - up), -10.3 - 2.2 * easeOut(k)), spin: 0, lie: 1 - up};
};
/** where the beams meet during the tower clash (local z) */
const clashZ = (b: B, s: number) => {
  const wob = Math.sin(s * 9) * 0.25 + Math.sin(s * 23) * 0.08;
  return -0.3 + wob * (1 - ramp(s, b.breakT - 0.2, b.burst)) - 1.9 * ramp(s, b.breakT - 0.2, b.burst);
};
/** combo hit index active at s (-1 = none) and time since it */
const comboAt = (b: B, s: number) => {
  let k = -1;
  b.combo.forEach((t, i) => { if (s >= t - 0.12) k = i; });
  return {k, d: k < 0 ? 0 : s - b.combo[k]};
};

// ───────────────────────── who is where ─────────────────────────
type Fig = {p: THREE.Vector3; rot: number; tumble: number; lie: number; pose: Pose};
/** inside the test window: something visible every ~1 s (the beam jolts, the electrician stomps) */
const JOLTS = (b: B) => [b.askStart + 0.6, b.askStart + 1.9, b.askStart + 3.1, b.askStart + 4.2];
const STOMPS = (b: B) => [b.askStart + 1.25, b.askStart + 3.65];
const fighters = (b: B, s: number): {d: Fig; e: Fig} => {
  const q = tau(b, s);
  const fightD: Pose = {mood: 'angry', handL: V(-0.2, 1.12, 0.3), handR: V(0.22, 1.05, 0.2)};
  const fightE: Pose = {mood: 'grin', handL: V(-0.22, 1.1, 0.28), handR: V(0.2, 1.02, 0.18)};
  const paddles: Pose = {mood: 'angry', lean: 0.18, handL: V(-0.17, 1.17, 0.5), handR: V(0.17, 1.17, 0.5)};
  const d: Fig = {p: V(0, 0, 0), rot: Math.PI, tumble: 0, lie: 0, pose: {mood: 'smile'}};
  const e: Fig = {p: V(0, 0, -4), rot: 0, tumble: 0, lie: 0, pose: {...fightE}};

  // ── the doctor ──
  if (s < b.flick) {
    const sn = clamp01((s - 0.1) / (b.snap - 0.1));
    d.pose = {mood: s > b.snap ? 'angry' : 'smug', handL: V(-0.05, 1.0, 0.32), handR: V(0.18 - sn * 0.05, 1.0 + sn * 0.12, 0.34 - sn * 0.06), nod: 0.05};
  } else if (s < b.toss) d.pose = {...fightD, lean: 0.12, look: s > b.card1 && s < b.card1 + 0.6 ? -0.2 : 0};
  else if (s < b.dash) { // the scalpel volley: right arm whips forward three times
    const k = (s - b.toss) / 0.12;
    const out = k < 3.2 ? Math.abs(Math.sin(k * Math.PI)) : 0;
    d.pose = {mood: 'angry', lean: 0.15, handL: V(-0.2, 1.12, 0.3), handR: V(0.24, 1.25 + 0.1 * out, 0.15 + 0.45 * out)};
  } else if (s < b.stopEnd) {
    const k = ramp(s, b.dash + 0.12, b.hit);
    d.p = V(0, 0, -3.15 * k);
    const wind = ramp(s, b.dash, b.dash + 0.3) * (1 - ramp(s, b.hit - 0.12, b.hit));
    d.pose = {mood: 'angry', lean: 0.35 * k, handL: V(-0.2, 1.1, 0.3), handR: s < b.hit - 0.1 ? V(0.26, 1.0 + 0.1 * wind, -0.15 * wind) : V(0.05, 1.33, 0.62)};
  } else if (s < b.launch) { // steps out through the hole, then eats the combo
    const st = ramp(s, b.step, b.step + 0.9);
    d.p = V(0, 0, lerp(-3.15, DOC_HOLE.z, st));
    d.pose = {...fightD, lean: 0.1, walk: st > 0 && st < 1 ? s * 11 : 0, walkAmt: st > 0 && st < 1 ? 0.8 : 0};
    const c = comboAt(b, s);
    if (c.k >= 0) {
      d.p.z += 0.14 * (c.k + kick(s, b.combo[c.k], 10));
      d.pose = {mood: 'shock', lean: -0.25 * kick(s, b.combo[c.k], 8), handL: V(-0.24, 1.3, 0.35), handR: V(0.24, 1.32, 0.35), look: (c.k % 2 ? 0.3 : -0.3) * kick(s, b.combo[c.k], 6)};
    }
  } else if (s < b.tower) { // uppercut: straight up
    const t = s - b.launch;
    d.p = V(0, 18 * t, DOC_HOLE.z + 0.7);
    d.tumble = t * 5; d.pose = {mood: 'shock', armsUp: 1};
  } else if (s < b.crash) { // rises past the tower's edge and slams onto the deck
    const k = clamp01((s - b.tower) / (b.crash - b.tower));
    d.p = tw(0, -5 + 5 * k + 4.2 * Math.sin(Math.PI * k), lerp(7.5, 2.6, k));
    d.tumble = k * 7; d.pose = {mood: 'shock', armsUp: 1};
  } else if (s < b.push) { // on the deck: down, onto knees, then pinned by the DEBT beam
    d.p = tw(0, 0, 2.6);
    const up = ramp(s, b.crash + 0.5, b.crash + 1.1) * (1 - ramp(s, b.beamHit - 0.05, b.beamHit));
    d.lie = 1 - up * 0.75;
    d.pose = {mood: s > b.beamHit ? 'worried' : 'angry', handL: V(-0.25, 0.9, 0.35), handR: V(0.25, 0.9, 0.35), blink: s > b.askStart && Math.floor(s * 2) % 5 === 0};
  } else { // the comeback
    d.p = tw(0, 0, 2.6);
    const rise = ramp(s, b.push, b.clear);
    d.lie = 1 - rise;
    d.pose = s < b.clear ? {mood: 'angry', handL: V(-0.22, 1.5, 0.3), handR: V(0.22, 1.5, 0.3)} : {...paddles};
    if (s >= b.burst && s < b.after) d.pose = {...paddles, lean: 0.3};
  }

  // ── the electrician ──
  const fl = flight(q);
  if (s < b.drop) e.p = V(0, 3.2, -4);
  else if (s < b.land) { const k = clamp01((s - b.drop) / (b.land - b.drop)); e.p = V(0, 3.2 * (1 - k * k), -4); e.pose = {mood: 'grin', armsUp: 0.8 * (1 - k)}; }
  else if (s < b.hit) {
    const block = s > b.toss + 0.1 && s < b.dash - 0.1 ? 1 : 0; // breaker-panel door up
    e.pose = {...fightE, lean: s < b.land + 0.25 ? 0.5 * (1 - ramp(s, b.land, b.land + 0.25)) : 0.08, handL: block ? V(-0.05, 1.02, 0.42) : fightE.handL};
  } else if (s < b.skidEnd + 0.1) {
    e.p = fl.p; e.tumble = fl.spin; e.lie = fl.lie;
    e.pose = {mood: 'shock', armsUp: q < 0.73 ? 0.7 : 0.2};
  } else if (s < b.launch + 0.3) {
    e.p = ELEC_HOME.clone();
    const run = ramp(s, b.charge, b.combo[0] - 0.15);
    e.p.z = lerp(ELEC_HOME.z, -7.75, run);
    e.pose = {mood: 'grin', lean: 0.16 + run * 0.2 * (1 - run), handL: V(-0.2, 1.1, 0.3), handR: s < b.wire + 0.3 ? V(0.32, 1.45, 0.25) : V(0.22, 1.1, 0.25), walk: run > 0 && run < 1 ? s * 14 : 0, walkAmt: run > 0 && run < 1 ? 1 : 0};
    const c = comboAt(b, s);
    if (c.k >= 0) {
      e.p.z = -7.75 + 0.14 * c.k;
      const jab = kick(s, b.combo[c.k] - 0.06, 7);
      const right = c.k % 2 === 0;
      e.pose = {mood: 'grin', lean: 0.25 * jab, handL: right ? V(-0.2, 1.1, 0.3) : V(-0.1, 1.2 + (c.k === 4 ? 0.4 : 0), 0.3 + 0.45 * jab), handR: right ? V(0.1, 1.2 + (c.k === 4 ? 0.4 : 0), 0.3 + 0.45 * jab) : V(0.22, 1.1, 0.25)};
    }
  } else if (s < b.eLand) { e.p = V(0, -50, 0); } // off screen (climbing the tower)
  else if (s < b.burst) {
    const jumpIn = clamp01((s - (b.eLand - 0.45)) / 0.45);
    e.p = tw(-2.5, s < b.eLand + 0.01 ? -4 + 4 * jumpIn : 0, -3.6);
    e.pose = {...fightE, lean: 0.1};
    if (s > b.lever - 0.35 && s < b.hop) { // pulls the breaker
      const pull = ramp(s, b.lever - 0.1, b.lever + 0.05);
      e.pose = {mood: 'grin', handL: V(-0.22, 1.1, 0.28), handR: V(0.6, 1.22 - 0.3 * pull, -0.1)};
    }
    if (s >= b.hop) { // up onto the beam, then thrown off it at CLEAR
      const h = ramp(s, b.hop, b.hop + 0.35);
      e.p = tw(lerp(-2.5, 0.55, h), 0.62 * h + 0.6 * Math.sin(Math.PI * h), lerp(-3.6, 2.7, h));
      e.pose = {mood: 'smug', handL: V(-0.3, 1.0, 0.0), handR: V(0.3, 1.0, 0.0), look: s > b.askStart ? 0.15 * Math.sin(s * 0.8) : 0};
      JOLTS(b).forEach((j) => { e.p.y += 0.07 * kick(s, j, 7) * Math.abs(Math.sin((s - j) * 30)); });
      STOMPS(b).forEach((j) => { const k = s - j; if (k > -0.25 && k < 0.1) { e.p.y += 0.25 * Math.sin(Math.PI * (k + 0.25) / 0.35); e.pose = {mood: 'angry', handL: V(-0.3, 1.3, 0.1), handR: V(0.3, 1.3, 0.1)}; } });
      if (s > b.push) e.pose = {mood: 'shock', armsUp: 0.6};
      if (s > b.push) e.p.y += 0.45 * ramp(s, b.push, b.clear) + Math.sin(s * 30) * 0.03;
      if (s > b.clear) { // knocked back across the deck
        const k = clamp01((s - b.clear) / 0.45);
        e.p = tw(lerp(0.55, 0, k), 1.1 * Math.sin(Math.PI * k) + (1 - k) * 1.0, lerp(2.7, -3.2, easeOut(k)));
        e.tumble = k < 1 ? -k * 6.28 : 0;
        e.pose = {mood: 'shock', armsUp: 0.8};
        if (s > b.clear + 0.45) e.pose = {mood: 'angry', lean: 0.16, handL: V(-0.17, 1.17, 0.5), handR: s < b.clash ? V(0.42, 1.1, 0.1) : V(0.17, 1.17, 0.5)};
      }
    }
  } else if (s < b.fall) { // blasted off the tower
    const k = s - b.burst;
    e.p = tw(0.6 * k, 2.6 * Math.sin(Math.min(k, 1.0) * 1.57) - 5 * Math.max(0, k - 1.0) ** 2, -3.2 - 13 * easeOut(k / 1.5));
    e.tumble = k * 7; e.pose = {mood: 'shock', armsUp: 1};
  } else { // lands on the paycheck pile, thumbs up
    const k = clamp01((s - b.fall) / (b.pileLand - b.fall));
    e.p = PILE.clone().add(V(0, 0.42 + 12 * (1 - k * k), 0));
    e.rot = 0.5;
    e.lie = s < b.pileLand ? 0.2 : 1 - ramp(s, b.pileLand + 0.25, b.thumbs - 0.05) * 0.55;
    e.tumble = s < b.pileLand ? k * 4 : 0;
    e.pose = s < b.thumbs - 0.1 ? {mood: 'shock', armsUp: 0.7} : {mood: 'grin', handL: V(-0.24, 1.0, 0.25), handR: V(0.3, 1.55, 0.25)};
  }
  return {d, e};
};
const handW = (p: THREE.Vector3, rot: number, h: THREE.Vector3) => p.clone().add(h.clone().applyAxisAngle(V(0, 1, 0), rot));

// ───────────────────────── cameras ─────────────────────────
const sh = (pos: THREE.Vector3, look: THREE.Vector3, fov: number, focus: number, coc: number, x: Partial<Shot> = {}, f = 1): Shot =>
  ({pos: look.clone().add(pos.clone().sub(look).multiplyScalar(f)), look, fov, focus: focus * f, coc, ...x});

const shot = (b: B, s: number): Shot => {
  const q = tau(b, s);
  if (s < b.flick) { // A: the doctor snaps a glove on
    const k = ramp(s, 0, b.flick);
    return sh(V(0.08, 1.34, -1.05 + k * 0.22), V(0, 1.28, 0), 40, 0.95, 9, {roll: -0.04, shake: kick(s, b.snap, 14) * 0.35}, 2.2);
  }
  if (s < b.faceoff) { // B: over the doctor's shoulder, the ceiling gives way
    return sh(V(0.75, 1.05, 1.5), V(-0.05, 1.5 - 0.5 * ramp(s, b.drop, b.land), -4), 46, 5.4, 5, {roll: 0.06, shake: kick(s, b.land, 7) * 0.9}, 1.12);
  }
  if (s < b.rev) { // face-off, push in over the doctor's shoulder
    const k = ramp(s, b.faceoff, b.rev);
    return sh(V(1.0, 1.25, 2.2 - k * 0.5), V(-0.15, 1.15, -4), 48, 6, 4, {roll: 0.04});
  }
  if (s < b.toss) { // reverse: past the electrician, the doctor squares up
    const k = ramp(s, b.rev, b.toss);
    return sh(V(-0.75, 1.35, -5.25), V(0.15, 1.2, 0), 50 - k * 4, 5, 4, {roll: -0.05});
  }
  if (s < b.toss + 0.45) return sh(V(1.1, 0.9, 1.1), V(0, 1.2, -4), 46, 5, 3, {roll: 0.08, shake: 0.15}); // scalpels fly
  if (s < b.round) return sh(V(1.0, 1.3, -2.2), V(0, 1.15, -4), 46, 1.9, 7, {roll: -0.1, shake: kick(s, b.toss + 0.35, 10) * 0.6}, 1.6); // the panel blocks
  if (s < b.dash) { // ROUND 1: high wide
    const k = ramp(s, b.round, b.dash);
    return sh(V(1.5, 2.5, 2.6 - k * 0.4), V(0, 0.9, -2.2), 54, 5, 3);
  }
  if (s < b.hit) { // tracking the dash, low and wide
    const dz = -3.2 * ramp(s, b.dash + 0.12, b.hit);
    return sh(V(1.2, 0.7, 2.0 + dz * 0.9), V(0, 1.0, dz - 1.2), 58, 2.6, 4, {roll: 0.12, shake: 0.12}, 1.15);
  }
  if (s < b.stopEnd) return sh(V(1.75, 1.3, -3.62), V(0, 1.36, -3.72), 36, 1.75, 8, {roll: 0.2, shake: 1.6 * kick(s, b.hit, 5)}, 1.8); // the hit
  if (s < b.streetEnd) { // from the street, the wall bursts toward us
    const k = ramp(s, b.stopEnd, b.streetEnd);
    return sh(V(2.6 - k * 1.2, 1.1, -12.6 + k * 1.2), V(0, 1.1 - k * 0.4, -6.5 - k * 3.0), 52, 6, 3, {roll: -0.05, shake: kick(q, TAU_WALL, 4) * 1.3 + kick(q, 0.73, 6) * 0.8}, 1.1);
  }
  if (s < b.skidEnd) { // ground level skid
    const k = ramp(s, b.streetEnd, b.skidEnd);
    return sh(V(-3.0, 0.3 + k * 0.25, -14.6), V(0, 0.45 + k * 0.6, lerp(-13.2, -11.6, k)), 51, 4.3, 6, {roll: 0.08 - k * 0.08}, 1.25);
  }
  if (s < b.charge) { // low hero shot: live wire, the doctor steps out of the hole behind
    const k = ramp(s, b.skidEnd, b.charge);
    return sh(V(-0.9, 0.6, -14.6 + k * 0.4), V(0.15, 1.55, -11.0), 54, 2.4, 5, {roll: -0.06, shake: kick(s, b.wire, 8) * 0.5}, 1.6);
  }
  if (s < b.combo[0] - 0.12) { // the charge, tracking alongside
    const k = ramp(s, b.charge, b.combo[0]);
    return sh(V(2.8, 1.0, lerp(-11.5, -8.2, k)), V(0, 1.1, lerp(-11, -7.4, k)), 52, 3, 4, {roll: 0.05, shake: 0.2});
  }
  if (s < b.launch - 0.12) { // the combo: a new angle on every hit
    const c = comboAt(b, s);
    const A: [THREE.Vector3, THREE.Vector3][] = [
      [V(-2.3, 1.25, -5.6), V(0, 1.2, -7.2)], [V(2.4, 0.55, -8.9), V(0, 1.3, -7.0)], [V(-2.0, 2.1, -9.0), V(0, 1.0, -7.1)], [V(2.6, 1.3, -5.9), V(0, 1.2, -7.1)],
    ];
    const [p, l] = A[Math.max(0, c.k) % 4];
    return sh(p.clone().add(V(0, 0, -0.25 * c.d)), l, 52, p.distanceTo(l), 5, {roll: (c.k % 2 ? -1 : 1) * 0.1, shake: 1.2 * kick(s, b.combo[Math.max(0, c.k)], 8)}, 1.45);
  }
  if (s < b.tower) { // FIVE: the uppercut, looking up as the doctor rockets out of frame
    const y = Math.max(0, 18 * (s - b.launch));
    return sh(V(1.8, 0.3, -9.6), V(0, 1.6 + y * 0.6, -6.6), 56, 4, 3, {roll: 0.1, shake: 1.5 * kick(s, b.launch, 6)});
  }
  if (s < b.lever - 0.35) { // the tower deck: arrival, crash, the electrician climbs up behind
    const k = ramp(s, b.tower, b.lever);
    return sh(tw(4.2 - k * 0.8, 1.6, 7.4), tw(-0.4, 0.8 + 1.2 * (1 - ramp(s, b.crash - 0.2, b.crash)), 0.5), 50, 6.5, 3, {roll: 0.05, shake: kick(s, b.crash, 6) * 1.6});
  }
  if (s < b.beamHit - 0.6) return sh(tw(-0.3, 1.7, -0.9), tw(-2.1, 1.05, -3.7), 48, 3.4, 6, {roll: -0.08}); // the breaker lever
  if (s < b.beamHit + 0.4) return sh(tw(2.6, 0.45, 5.6), tw(0, 2.4 - 1.6 * ramp(s, b.beamHit - 0.5, b.beamHit), 2.6), 54, 3.6, 4, {roll: 0.1, shake: kick(s, b.beamHit, 5) * 2}); // the beam drops
  if (s < b.hop) return sh(tw(-1.8, 1.0, 5.6), tw(0, 0.5, 2.6), 46, 3.6, 5, {roll: -0.05}); // pinned
  if (s < b.L[7] - 0.05) { // low angle on the electrician standing on the beam
    const k = ramp(s, b.hop, b.L[7]);
    return sh(tw(1.3, 0.35, 5.8 - k * 0.3), tw(0.4, 1.3, 2.6), 54, 3.2, 5, {roll: 0.06}, 1.35);
  }
  if (s < b.askStart) { // the whisper: close on the pinned doctor, looking up
    const k = ramp(s, b.L[7], b.askStart);
    return sh(tw(1.7, 2.2 - k * 0.2, 5.6 - k * 0.3), tw(0.2, 0.45, 2.9), 50, 3.2, 6, {roll: -0.1});
  }
  if (s < b.push) { // THE TEST WINDOW: locked wide, a slow drift
    const k = ramp(s, b.askStart, b.push);
    return sh(tw(4.6 - k * 0.5, 2.6, 7.6 - k * 0.4), tw(0.2, 0.7, 1.8), 46, 6.2, 2);
  }
  if (s < b.clear) return sh(tw(1.5, 0.45, 4.6), tw(0, 0.5, 2.6), 46, 2.4, 6, {roll: 0.08, shake: 0.25}); // the glove pushes the beam
  if (s < b.clash) return sh(tw(0.6, 1.3, 6.6), tw(0, 1.1, 1.6), 54, 4.6, 4, {roll: -0.05, shake: kick(s, b.clear, 5) * 2}); // CLEAR
  if (s < b.faceD) { const k = ramp(s, b.clash, b.faceD); return sh(tw(1.1 - k * 0.2, 0.85, 4.9), tw(-0.1, 1.3, -3), 52, 5.6, 3, {roll: 0.06, shake: 0.35}); }
  if (s < b.faceE) return sh(tw(1.5, 1.25, 1.55), tw(0, 1.25, 2.45), 52, 1.7, 9, {roll: 0.08, shake: 0.45}); // doctor straining
  if (s < b.orbit) return sh(tw(-1.5, 1.25, -2.15), tw(0, 1.25, -3.05), 52, 1.7, 9, {roll: -0.08, shake: 0.5}); // electrician straining
  if (s < b.burst) { // orbit: red pushes through
    const a = lerp(2.5, 1.85, ramp(s, b.orbit, b.burst));
    return sh(tw(Math.cos(a) * 9.5, 1.0 + 0.8 * ramp(s, b.orbit, b.burst), -0.2 + Math.sin(a) * 4.5), tw(0, 1.15, -0.2), 54, 9, 2, {shake: 0.4 + ramp(s, b.orbit, b.burst) * 0.9});
  }
  if (s < b.after) return sh(tw(0.9, 1.1, 4.6), tw(0, 1.2, -6), 60, 3, 2, {roll: 0.05, shake: 2.2 * kick(s, b.burst, 3)}); // the blast
  if (s < b.fall) { // behind the doctor at the edge: the electrician sails off into the city
    const k = ramp(s, b.after, b.fall);
    return sh(tw(0.35, 1.0, 4.4 - k * 0.6), tw(0.4, 1.6 - k * 1.2, -12), 52, lerp(2.0, 14, ramp(s, b.after + 0.2, b.after + 0.7)), 5, {roll: -0.04});
  }
  if (s < b.outro) { // street: lands on the paycheck pile
    const k = ramp(s, b.fall, b.outro);
    return sh(V(1.7, 1.8 + k * 0.2, -13.4 - k * 0.2), V(-2.6, 0.7 + 2.0 * (1 - ramp(s, b.fall, b.pileLand)), -14.6), 50, 3.6, 4, {roll: 0.04, shake: kick(s, b.pileLand, 6) * 1.4});
  }
  const k = ramp(s, b.outro, b.loopAt); // crane up and away
  return sh(V(1.9 + k * 0.8, 2.0 + k * 2.4, -13.6 + k * 1.0), V(-2.6, 0.6, -14.6), 52, 4.5 + k * 2, 3, {roll: 0.03});
};

const Rig: React.FC<{c: Shot; s: number}> = ({c, s}) => {
  const {camera} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const k = c.shake ?? 0;
  const j = (n: number) => (Math.sin(s * 71 + n * 13) * 0.6 + Math.sin(s * 133 + n * 7) * 0.4) * k;
  cam.position.copy(c.pos).add(V(j(1) * 0.12, j(2) * 0.12, j(3) * 0.06));
  cam.fov = c.fov; cam.near = 0.05; cam.far = 900; cam.aspect = W / H;
  cam.lookAt(c.look.clone().add(V(j(4) * 0.05, j(5) * 0.05, 0)));
  cam.rotateZ((c.roll ?? 0) + j(6) * 0.03);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  return null;
};

// ───────────────────────── props ─────────────────────────
const stencilTex = (txt: string, sub: string) => canvasTex(1024, 128, (c) => {
  c.fillStyle = '#6c7078'; c.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 500; i++) { c.fillStyle = hash(i, 3) < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(160,90,50,0.18)'; c.fillRect(hash(i, 4) * 1024, hash(i, 5) * 128, 6, 3); }
  c.fillStyle = '#ff3b2a'; c.font = '900 96px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(txt, 330, 68); c.fillStyle = '#ffe04a'; c.font = '900 76px Arial Black, Arial'; c.fillText(sub, 760, 68);
});
const checkTex = () => canvasTex(256, 128, (c) => {
  c.fillStyle = '#d9f0d2'; c.fillRect(0, 0, 256, 128);
  c.strokeStyle = '#5c9a62'; c.lineWidth = 6; c.strokeRect(5, 5, 246, 118);
  c.fillStyle = '#2f6b3a'; c.font = '900 64px Arial Black, Arial'; c.textBaseline = 'middle'; c.fillText('$', 22, 66);
  c.fillRect(80, 40, 150, 8); c.fillRect(80, 64, 120, 8); c.fillRect(80, 88, 140, 8);
});
const deckTex = () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#5d636c'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)'; c.fillRect(i * 32, 0, 16, 512); } // ribs
  for (let i = 0; i < 700; i++) { c.fillStyle = hash(i, 9) < 0.5 ? 'rgba(120,70,40,0.12)' : 'rgba(0,0,0,0.1)'; c.fillRect(hash(i, 10) * 512, hash(i, 11) * 512, 5, 5); }
}, [3, 3]);
// paychecks: a mound, plus the ones that burst up on landing
const CHECKS = Array.from({length: 70}, (_, n) => {
  const r = Math.sqrt(hash(n, 1)) * 1.4, a = hash(n, 2) * Math.PI * 2;
  return {p: V(Math.cos(a) * r, 0.04 + (1.4 - r) * 0.42 + hash(n, 3) * 0.05, Math.sin(a) * r), r: V((hash(n, 4) - 0.5) * 0.5, hash(n, 5) * 6, (hash(n, 6) - 0.5) * 0.5), v: V((hash(n, 7) - 0.5) * 4, 2 + hash(n, 8) * 4, (hash(n, 9) - 0.5) * 4)};
});
const SKYLINE = Array.from({length: 26}, (_, n) => {
  const a = (n / 26) * Math.PI * 2 + hash(n, 1) * 0.2, r = 26 + hash(n, 2) * 40;
  return {x: Math.cos(a) * r, z: Math.sin(a) * r, h: 22 + hash(n, 3) * 40, w: 7 + hash(n, 4) * 8, m: n % 2};
});
const COLS = [[-5, -5], [5, -5], [-5, 5], [5, 5], [-5, 0], [5, 0]];

const Scene: React.FC<{b: B; s: number; c: Shot}> = ({b, s, c}) => {
  useSkyEnv(NIGHT, 0.5);
  const dk = useHeroKit(DOC);
  const ek = useHeroKit(ELEC);
  const m = useMemo(() => {
    const red = new THREE.Color('#ff3b2f'), blue = new THREE.Color('#5fb4ff');
    return {
      floor: new THREE.MeshStandardMaterial({map: tileTex(), roughness: 0.35, envMapIntensity: 0.9}),
      wallL: new THREE.MeshStandardMaterial({map: plasterTex('#9fc7bb'), roughness: 0.9}),
      ceil: std('#e6ebea', {roughness: 0.9}),
      panel: new THREE.MeshStandardMaterial({color: '#ffffff', emissive: '#eaf4ff', emissiveIntensity: 2.4}),
      door: std('#6d8fa6', {roughness: 0.6}),
      brick: std('#b5b0a6', {roughness: 0.95}),
      asphalt: new THREE.MeshStandardMaterial({map: asphaltTex(), roughness: 0.75, envMapIntensity: 0.6}),
      walk: std('#6e6f74', {roughness: 0.9}),
      line: new THREE.MeshStandardMaterial({color: '#e9d36a', emissive: '#4a4220', roughness: 0.6}),
      facade: new THREE.MeshStandardMaterial({map: facadeTex(0.55, 3), emissiveMap: facadeTex(0.55, 3), emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.8}),
      far1: new THREE.MeshStandardMaterial({map: facadeTex(0.4, 11), emissiveMap: facadeTex(0.4, 11), emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.85}),
      far2: new THREE.MeshStandardMaterial({map: facadeTex(0.3, 23), emissiveMap: facadeTex(0.3, 23), emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.85}),
      sign: new THREE.MeshStandardMaterial({color: '#ff4040', emissive: '#ff2020', emissiveIntensity: 3}),
      pole: std('#5a4632', {roughness: 0.9}),
      wire: std('#15161a', {roughness: 0.5}),
      lampHead: new THREE.MeshStandardMaterial({color: '#fff2d0', emissive: '#ffcf7a', emissiveIntensity: 4}),
      lampPost: std('#3a3d44', {roughness: 0.5, metalness: 0.6}),
      paddle: std('#3b4048', {roughness: 0.4, metalness: 0.5}),
      paddleFace: std('#c9ced4', {roughness: 0.2, metalness: 0.9}),
      steel: std('#c2462e', {roughness: 0.6, metalness: 0.4}),
      steelDark: std('#4c525b', {roughness: 0.5, metalness: 0.6}),
      deck: new THREE.MeshStandardMaterial({map: deckTex(), roughness: 0.6, metalness: 0.3}),
      crane: std('#f2c230', {roughness: 0.5, metalness: 0.3}),
      beam: std('#6c7078', {roughness: 0.55, metalness: 0.5}),
      debt: new THREE.MeshStandardMaterial({map: stencilTex('DEBT', '-$200K'), roughness: 0.6, metalness: 0.3}),
      box: std('#8d939b', {roughness: 0.4, metalness: 0.5}),
      lever: std('#e8402a', {roughness: 0.4}),
      flood: new THREE.MeshStandardMaterial({color: '#fff6dc', emissive: '#ffe2a0', emissiveIntensity: 5}),
      check: new THREE.MeshStandardMaterial({map: checkTex(), emissiveMap: checkTex(), emissive: '#ffffff', emissiveIntensity: 0.22, roughness: 0.8, side: THREE.DoubleSide}),
      ground: std('#10131b', {roughness: 1}),
      scalpel: std('#e9eef2', {roughness: 0.15, metalness: 1}),
      redCore: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd6d0').multiplyScalar(5), toneMapped: false}),
      redGlow: new THREE.MeshBasicMaterial({color: red.clone().multiplyScalar(2.2), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      blueCore: new THREE.MeshBasicMaterial({color: new THREE.Color('#e4f3ff').multiplyScalar(5), toneMapped: false}),
      blueGlow: new THREE.MeshBasicMaterial({color: blue.clone().multiplyScalar(2.2), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      orb: new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color('#fff1f4').multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      fist: new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color('#ff5a3c').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      aura: new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color('#ff3a2a').multiplyScalar(1.6), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      blueFist: new THREE.MeshBasicMaterial({map: glowTex(), color: new THREE.Color('#4aa8ff').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      spark: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd27a').multiplyScalar(5), toneMapped: false}),
      smoke: Array.from({length: 24}, () => new THREE.MeshBasicMaterial({map: smokeTex(), color: '#8d8f96', transparent: true, depthWrite: false})),
      crater: new THREE.MeshStandardMaterial({map: craterTex(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2}),
      plane: new THREE.PlaneGeometry(1, 1),
      brickGeo: new THREE.BoxGeometry(0.48, 0.38, 0.3),
      sparkGeo: new THREE.BoxGeometry(0.012, 0.012, 0.16),
      checkGeo: new THREE.BoxGeometry(0.42, 0.012, 0.21),
      moonT: new THREE.Object3D(),
    };
  }, []);
  m.moonT.position.copy(TW);
  const q = tau(b, s);
  const inside = s < b.hit + 0.27;
  const onTower = s >= b.tower && s < b.fall;
  const flick = s > b.flick && s < b.dark ? (hash(Math.floor(s * 30), 3) < 0.5 ? 0.1 : 1) : s >= b.dark ? 0 : 1;
  m.panel.emissiveIntensity = 2.4 * flick;
  const emerg = s >= b.dark ? 0.85 + 0.15 * Math.sin(s * 6) : 0;
  const fr = Math.floor(s * 30);
  const look = (o: THREE.Object3D) => o.lookAt(c.pos);

  const {d, e} = fighters(b, s);
  const dHands = [handW(d.p, d.rot, V(-0.17, 1.17, 0.58)), handW(d.p, d.rot, V(0.17, 1.17, 0.58))];
  const eHands = [handW(e.p, e.rot, V(-0.17, 1.17, 0.58)), handW(e.p, e.rot, V(0.17, 1.17, 0.58))];
  const clashing = s >= b.clash && s < b.burst + 0.05;
  const cz = clashZ(b, s);
  const meet = tw(0, 1.2, cz);
  const paddlesOn = s >= b.clear - 0.05 && s < b.fall;
  const box = tw(-1.85, 1.0, -3.75); // breaker box on the deck

  // beam (DEBT): hangs from the crane, drops at beamHit, rests on the doctor, is thrown off at CLEAR
  const rel = b.beamHit - 1.06;
  let beamP = tw(0, 6, 2.6), beamR = V(0, 0, 0);
  if (s >= rel && s < b.beamHit) beamP = tw(0, Math.max(0.42, 6 - 4.9 * (s - rel) ** 2), 2.6);
  else if (s >= b.beamHit) {
    beamP = tw(0, 0.42 + 0.06 * kick(s, b.beamHit, 12) * Math.sin((s - b.beamHit) * 40), 2.6);
    JOLTS(b).forEach((j) => { beamP.y += 0.07 * kick(s, j, 7) * Math.abs(Math.sin((s - j) * 30)); });
    if (s > b.push) { beamP.y += 0.5 * ramp(s, b.push, b.clear); beamR = V(0, 0, 0.15 * ramp(s, b.push, b.clear)); }
    if (s > b.clear) { const t = s - b.clear; beamP = tw(9 * t, 0.92 + 4 * t - 4.9 * t * t, 2.6); beamR = V(t * 2, 0, 0.15 + t * 7); }
  }

  // ── sparks ──
  const sparks: {p: THREE.Vector3; d: THREE.Vector3}[] = [];
  const burstAt = (at: THREE.Vector3, t0: number, n0: number, seed: number, spread = 3) => {
    for (let n = 0; n < n0; n++) {
      const t = s - t0 - hash(n, seed) * 0.15; if (t < 0 || t > 0.8) continue;
      const v = V((hash(n, seed + 1) - 0.5) * spread, hash(n, seed + 2) * 2.5, (hash(n, seed + 3) - 0.5) * spread);
      sparks.push({p: at.clone().add(v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0)), d: v.clone().add(V(0, -9.8 * t, 0))});
    }
  };
  if (s > b.drop - 0.1 && s < b.drop + 0.9) burstAt(V(0, 2.75, -4), b.drop - 0.1, 40, 30);
  if (q > 0.73 && q < 1.35) for (let n = 0; n < 36; n++) {
    const t = ((q * 3 + hash(n, 40)) % 1) * 0.3;
    const v = V((hash(n, 42) - 0.5) * 3, 1 + hash(n, 43) * 2.5, 2 + hash(n, 44) * 3);
    sparks.push({p: V((hash(n, 41) - 0.5) * 0.4, 0.05, flight(q).p.z + 0.2).add(v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0)), d: v});
  }
  [0, 1, 2].forEach((k) => { const at = b.toss + 0.35 + k * 0.07; if (s > at && s < at + 0.6) burstAt(V(-0.05, 1.05, -3.55), at, 12, 70 + k * 5, 2); });
  b.combo.forEach((t, k) => { if (s > t && s < t + 0.7) burstAt(V(0, 1.2, DOC_HOLE.z + 0.14 * k - 0.4), t, 22, 90 + k * 3, 3.5); });
  if (s > b.lever - 0.05 && s < b.lever + 0.8) burstAt(box, b.lever - 0.05, 24, 120);
  if (s > b.beamHit && s < b.beamHit + 0.8) burstAt(tw(0, 0.3, 2.6), b.beamHit, 30, 130, 5);
  if (s > b.crash && s < b.crash + 0.8) burstAt(tw(0, 0.1, 2.6), b.crash, 24, 140, 5);

  // ── dust & smoke ──
  const puffs: {p: THREE.Vector3; s: number; o: number}[] = [];
  if (q > TAU_WALL && s < b.launch + 0.5) for (let n = 0; n < 12; n++) {
    const t = q - TAU_WALL;
    puffs.push({p: V((hash(n, 50) - 0.5) * 3, 0.5 + hash(n, 51) * 2.2 + t * 0.3, WALL_Z - 0.5 - t * (1.5 + hash(n, 52) * 2)), s: 0.8 + t * 1.6, o: 0.55 * Math.exp(-t * 0.6)});
  }
  const dust = (at: THREE.Vector3, t0: number, seed: number, size = 1) => {
    if (s < t0 || s > t0 + 3) return;
    for (let n = 0; n < 10; n++) {
      const t = s - t0;
      puffs.push({p: at.clone().add(V((hash(n, seed) - 0.5) * 3 * size, 0.3 + hash(n, seed + 1) * 0.8 + t * 0.3, (hash(n, seed + 2) - 0.5) * 2.4 * size)), s: (0.7 + t * 1.6) * size, o: 0.6 * Math.exp(-t * 1.1)});
    }
  };
  dust(tw(0, 0, 2.6), b.crash, 150); dust(tw(0, 0, 2.6), b.beamHit, 160); dust(tw(0, 0, -0.5), b.burst, 170, 1.6); dust(PILE, b.pileLand, 180, 0.8);

  return (
    <>
      <color attach="background" args={['#05070f']} />
      <fog attach="fog" args={onTower ? ['#141a33', 30, 170] : ['#0a0f1f', 14, 60]} />
      {onTower ? <group position={TW}><Sky pal={NIGHT} /></group> : null}
      <hemisphereLight args={['#9fb4e0', '#2a2228', inside ? 0.35 * flick + 0.05 + (s >= b.dark ? 0.3 : 0) : onTower ? 0.45 : 0.3]} />
      <directionalLight position={[0, 2, 3]} color="#fff4ea" intensity={(s >= b.card1 && s < b.card1 + 0.62) || (s >= b.card2 && s < b.card2 + 0.62) ? 2.0 : s >= b.faceoff && s < b.stopEnd ? 1.1 : 0} />
      <directionalLight position={[0, 2, -3]} color="#fff4ea" intensity={s >= b.faceoff && s < b.hit ? 1.1 : 0} />
      {[-0.5, -3.2].map((z, n) => <pointLight key={n} position={[0, 2.6, z]} color={s < b.dark ? '#e6f1ff' : '#ff5a48'} intensity={(s < b.dark ? 9 * flick : 3.2 * emerg) * (inside ? 1 : 0)} distance={9} decay={1.6} />)}
      {/* street: moon with shadows + sodium lamps */}
      <directionalLight position={[-8, 14, -2]} color="#9ab8ff" intensity={inside || onTower ? 0 : 0.75} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-near={1} shadow-camera-far={50} shadow-bias={-0.0005} />
      <directionalLight position={[2, 8, 6]} color="#dfe9ff" intensity={inside ? 1.4 * (flick + emerg * 0.3) : 0} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-camera-near={1} shadow-camera-far={30} shadow-bias={-0.0005} />
      {[[-4.2, -7.6], [4.6, -16.8], [-1.2, -16.6]].map(([x, z], n) => <pointLight key={'l' + n} position={[x, 4.4, z]} color="#ffb85a" intensity={inside || onTower ? 0 : n === 2 ? (s > b.fall ? 34 : 0) : 26} distance={14} decay={1.5} />)}
      {/* tower: moon + work floodlights */}
      <primitive object={m.moonT} />
      <directionalLight position={[TW.x - 10, TW.y + 16, TW.z + 8]} target={m.moonT} color="#a9c2ff" intensity={onTower ? 1.0 : 0} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-camera-near={1} shadow-camera-far={60} shadow-bias={-0.0005} />
      {[[-5, 3.6, 5], [5, 3.6, -5]].map(([x, y, z], n) => <pointLight key={'f' + n} position={tw(x, y, z)} color="#ffd9a0" intensity={onTower ? 30 : 0} distance={16} decay={1.4} />)}
      {/* lightning light */}
      <pointLight position={inside ? [0.6, 1.6, d.p.z - 1.4] : onTower ? tw(0.6, 1.6, 1.2) : [0.6, 1.6, -6]} color="#ff3a2a"
        intensity={clashing ? 9 + 3 * Math.sin(s * 40) : (s > b.hit - 0.1 && s < b.stopEnd ? 10 : 0) + (s > b.clear && s < b.clash ? 12 * kick(s, b.clear, 2) + 4 : 0)} distance={9} decay={1.6} />
      <pointLight position={onTower ? tw(-0.6, 1.6, -1.8) : [-0.6, 1.6, e.p.z + 1.0]} color="#4aa8ff"
        intensity={(clashing ? 9 + 3 * Math.sin(s * 37 + 1) : 0) + (s > b.wire && s < b.launch ? 8 : 0) + (s > b.lever - 0.05 && s < b.lever + 0.5 ? 10 : 0)} distance={9} decay={1.6} />
      <pointLight position={meet} color="#ffffff" intensity={clashing ? 14 : s > b.burst && s < b.burst + 0.4 ? 90 * (1 - (s - b.burst) / 0.4) : 0} distance={10} decay={1.5} />

      {/* ── corridor ── */}
      <mesh material={m.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1.25]} receiveShadow><planeGeometry args={[3, 8.5]} /></mesh>
      <mesh material={m.ceil} rotation={[Math.PI / 2, 0, 0]} position={[0, 2.8, -1.25]}><planeGeometry args={[3, 8.5]} /></mesh>
      {[-0.5, -2.0, -3.2].map((z) => (s > b.drop - 0.05 && z === -3.2 ? null : <mesh key={z} material={m.panel} position={[0, 2.78, z]}><boxGeometry args={[0.9, 0.03, 0.5]} /></mesh>))}
      {s > b.drop - 0.05 ? (() => { const t = Math.max(0, s - b.drop + 0.05); return <mesh material={m.ceil} position={[0.3, Math.max(0.05, 2.75 - 4.9 * t * t), -3.6]} rotation={[Math.min(t, 0.5) * 3, 0.4, Math.min(t, 0.5) * 2]} castShadow><boxGeometry args={[0.9, 0.04, 0.6]} /></mesh>; })() : null}
      {[-1.5, 1.5].map((x) => (
        <group key={x}>
          <mesh material={m.wallL} position={[x, 1.4, -1.25]} rotation={[0, -Math.sign(x) * Math.PI / 2, 0]} receiveShadow><planeGeometry args={[8.5, 2.8]} /></mesh>
          {[0.6, -2.6].map((z) => <mesh key={z} material={m.door} position={[x - Math.sign(x) * 0.02, 1.05, z]}><boxGeometry args={[0.04, 2.1, 1.0]} /></mesh>)}
        </group>
      ))}
      <mesh material={m.wallL} position={[0, 1.4, 3]} rotation={[0, Math.PI, 0]}><planeGeometry args={[3, 2.8]} /></mesh>
      {/* scalpels in flight, then stuck in the panel door */}
      {s > b.toss && s < b.hit ? [0, 1, 2].map((k) => {
        const t0 = b.toss + k * 0.12, t = clamp01((s - t0) / 0.3);
        if (s < t0) return null;
        const from = handW(V(0, 0, 0), Math.PI, V(0.24, 1.3, 0.6)), to = V(-0.08 + k * 0.07, 1.0 + k * 0.06, -3.55);
        return <mesh key={k} material={m.scalpel} position={from.clone().lerp(to, t)} rotation={[Math.PI / 2, 0, 0]}><boxGeometry args={[0.025, 0.26, 0.012]} /></mesh>;
      }) : null}
      {/* the breaker-panel door the electrician blocks with */}
      {s > b.toss && s < b.hit ? <mesh material={m.paddleFace} position={handW(e.p, e.rot, V(-0.05, 1.02, 0.48))}><boxGeometry args={[0.5, 0.62, 0.04]} /></mesh> : null}

      {/* ── the end wall (breakable) + hospital facade ── */}
      {BRICKS.map((br, n) => { const st = brickAt(br, q); return <mesh key={n} geometry={m.brickGeo} material={m.brick} position={st.p} rotation={[st.r.x, st.r.y, st.r.z]} castShadow receiveShadow />; })}
      {[-4.6, 4.6].map((x, n) => <mesh key={n} material={m.facade} position={[x, 4.5, WALL_Z - 0.32]} rotation={[0, Math.PI, 0]}><planeGeometry args={[6.2, 9]} /></mesh>)}
      <mesh material={m.facade} position={[0, 5.9, WALL_Z - 0.32]} rotation={[0, Math.PI, 0]}><planeGeometry args={[3.0, 6.2]} /></mesh>
      <mesh material={m.sign} position={[0, 3.6, WALL_Z - 0.36]}><boxGeometry args={[0.9, 0.28, 0.05]} /></mesh>
      <mesh material={m.sign} position={[0, 3.6, WALL_Z - 0.36]}><boxGeometry args={[0.28, 0.9, 0.05]} /></mesh>

      {/* ── street ── */}
      <mesh material={m.walk} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, -7]} receiveShadow><planeGeometry args={[40, 2.4]} /></mesh>
      <mesh material={m.asphalt} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, -13.5]} receiveShadow><planeGeometry args={[60, 10.6]} /></mesh>
      {Array.from({length: 9}, (_, n) => <mesh key={n} material={m.line} rotation={[-Math.PI / 2, 0, 0]} position={[-16 + n * 4, 0.01, -13.5]}><planeGeometry args={[1.8, 0.14]} /></mesh>)}
      <mesh material={m.walk} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, -20]} receiveShadow><planeGeometry args={[60, 2.4]} /></mesh>
      {[[-9, 9, 11], [3, 12, 10], [14, 8, 12]].map(([x, h, wd], n) => <mesh key={n} material={n === 1 ? m.far2 : m.far1} position={[x, h / 2, -21.5]}><boxGeometry args={[wd, h, 2]} /></mesh>)}
      {[[4.4, -8.0], [13, -8.0]].map(([x, z], n) => (
        <group key={n}>
          <mesh material={m.pole} position={[x, 3.3, z]} castShadow><cylinderGeometry args={[0.1, 0.12, 6.6, 10]} /></mesh>
          <mesh material={m.pole} position={[x, 6.2, z]}><boxGeometry args={[1.6, 0.1, 0.1]} /></mesh>
        </group>
      ))}
      <mesh material={m.wire} position={[4.4, 6.25, -8.0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, 17, 5]} /></mesh>
      {[[-4.2, -7.6], [4.6, -16.8], [-1.2, -16.6]].map(([x, z], n) => (
        <group key={'p' + n}>
          <mesh material={m.lampPost} position={[x, 2.25, z]}><cylinderGeometry args={[0.06, 0.08, 4.5, 8]} /></mesh>
          <mesh material={m.lampHead} position={[x, 4.45, z]}><boxGeometry args={[0.5, 0.12, 0.25]} /></mesh>
        </group>
      ))}
      {/* the paycheck pile (arrives with the kicker) */}
      {s > b.fall - 0.3 ? CHECKS.map((ck, n) => {
        const t = s - b.pileLand;
        const fly = n % 3 === 0 && t > 0 && t < 1.6;
        const p = fly ? PILE.clone().add(ck.p).add(ck.v.clone().multiplyScalar(t)).add(V(0, -3.5 * t * t, 0)) : PILE.clone().add(ck.p);
        if (fly && p.y < 0.03) p.y = 0.03;
        return <mesh key={n} geometry={m.checkGeo} material={m.check} position={p} rotation={[ck.r.x + (fly ? t * 6 : 0), ck.r.y, ck.r.z]} castShadow receiveShadow />;
      }) : null}

      {/* ── the tower deck ── */}
      {onTower ? (
        <group>
          <mesh material={m.ground} rotation={[-Math.PI / 2, 0, 0]} position={[TW.x, 0.5, TW.z]}><planeGeometry args={[400, 400]} /></mesh>
          {SKYLINE.map((k, n) => <mesh key={n} material={k.m ? m.far1 : m.far2} position={[TW.x + k.x, k.h / 2, TW.z + k.z]}><boxGeometry args={[k.w, k.h, k.w]} /></mesh>)}
          {/* the tower itself, below the deck */}
          <mesh material={m.far2} position={[TW.x, TW.y / 2 - 0.3, TW.z]}><boxGeometry args={[11, TW.y - 0.6, 11]} /></mesh>
          <mesh material={m.deck} position={tw(0, -0.08, 0)} receiveShadow castShadow><boxGeometry args={[12, 0.16, 12]} /></mesh>
          {COLS.map(([x, z], n) => <mesh key={n} material={m.steel} position={tw(x, 2.2, z)} castShadow><boxGeometry args={[0.32, 4.4, 0.32]} /></mesh>)}
          {[[-5, 0], [5, 0]].map(([x], n) => <mesh key={'g' + n} material={m.steel} position={tw(x, 4.3, 0)}><boxGeometry args={[0.3, 0.3, 10.3]} /></mesh>)}
          <mesh material={m.steel} position={tw(0, 4.3, -5)}><boxGeometry args={[10.3, 0.3, 0.3]} /></mesh>
          {[[-5, 3.6, 5], [5, 3.6, -5]].map(([x, y, z], n) => <mesh key={'fl' + n} material={m.flood} position={tw(x * 0.94, y, z * 0.94)}><boxGeometry args={[0.4, 0.25, 0.4]} /></mesh>)}
          {/* tower crane: mast at the back corner, jib over the deck, hook over the doctor */}
          <mesh material={m.crane} position={tw(5.6, 5.5, -5.6)}><boxGeometry args={[0.7, 11, 0.7]} /></mesh>
          <mesh material={m.crane} position={tw(1.8, 10.6, -1.6)} rotation={[0, Math.PI / 4, 0]}><boxGeometry args={[0.5, 0.5, 13]} /></mesh>
          {(() => { // cable + hook
            const top = tw(0, 10.4, 2.6);
            const hookY = s < rel ? beamP.y + 0.25 : Math.max(beamP.y + 0.25, TW.y + 6.25);
            const len = top.y - hookY;
            return <>
              <mesh material={m.wire} position={[top.x, top.y - len / 2, top.z]}><cylinderGeometry args={[0.02, 0.02, len, 5]} /></mesh>
              <mesh material={m.steelDark} position={[top.x, hookY, top.z]}><boxGeometry args={[0.25, 0.3, 0.12]} /></mesh>
            </>;
          })()}
          {/* the DEBT beam */}
          <group position={beamP} rotation={[beamR.x, beamR.y, beamR.z]}>
            <mesh material={m.beam} position={[0, 0.2, 0]} castShadow><boxGeometry args={[4.2, 0.06, 0.42]} /></mesh>
            <mesh material={m.beam} position={[0, -0.2, 0]} castShadow><boxGeometry args={[4.2, 0.06, 0.42]} /></mesh>
            <mesh material={m.beam} castShadow><boxGeometry args={[4.2, 0.36, 0.06]} /></mesh>
            {[1, -1].map((side) => <mesh key={side} material={m.debt} position={[0, 0, 0.035 * side]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[4.0, 0.34]} /></mesh>)}
          </group>
          {/* breaker box + its power cable */}
          <mesh material={m.steelDark} position={[box.x, TW.y + 0.55, box.z]}><boxGeometry args={[0.08, 1.1, 0.08]} /></mesh>
          <mesh material={m.box} position={box}><boxGeometry args={[0.36, 0.5, 0.2]} /></mesh>
          <mesh material={m.lever} position={box.clone().add(V(0.0, s > b.lever ? -0.08 : 0.1, 0.13))} rotation={[s > b.lever ? 0.6 : -0.6, 0, 0]}><boxGeometry args={[0.05, 0.2, 0.05]} /></mesh>
          {s > b.grab - 0.2 && s < b.burst ? (() => {
            const hand = s < b.clash ? handW(e.p, e.rot, V(0.42, 1.1, 0.1)) : eHands[1];
            const pts = Array.from({length: 9}, (_, i) => { const k = i / 8; return box.clone().lerp(hand, k).add(V(0, -Math.sin(k * Math.PI) * 0.5, 0)); });
            return <>
              {pts.slice(1).map((p, i) => { const a = pts[i]; const dd = p.clone().sub(a); return <group key={i} position={a.clone().add(p).multiplyScalar(0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dd.clone().normalize())}><mesh material={m.wire} scale={[0.025, dd.length(), 0.025]} geometry={CYL} /></group>; })}
              {[0, 1].map((n) => { const i = Math.floor(hash(fr + n * 7, 2) * 6); return <Bolt key={n} a={pts[i]} b={pts[Math.min(8, i + 2)].clone().add(V(0.15, 0.1, 0))} seed={fr * 3 + n} jag={0.3} core={m.blueCore} glow={m.blueGlow} w={0.012} />; })}
            </>;
          })() : null}
          {s > b.burst + 0.4 ? <mesh material={m.crater} rotation={[-Math.PI / 2, 0, 0]} position={tw(0, 0.02, -0.6)}><planeGeometry args={[4, 4]} /></mesh> : null}
        </group>
      ) : null}

      {/* ── fighters ── */}
      <group position={d.p.clone().add(V(0, 0.8 - 0.62 * d.lie, 0))} rotation={[d.tumble + d.lie * 1.45, d.rot, 0]}>
        <Hero at={V(0, -0.8, 0)} rotY={0} pose={d.pose} kit={dk} />
      </group>
      {s > b.hit - 0.12 && s < b.stopEnd + 0.1 ? <mesh geometry={m.plane} material={m.fist} position={handW(d.p, d.rot, V(0.05, 1.33, 0.66))} scale={0.42 + 0.08 * Math.sin(s * 50)} onUpdate={look} /> : null}
      {paddlesOn ? dHands.map((h, n) => (
        <group key={n} position={h} rotation={[0, d.rot, 0]}>
          <mesh material={m.paddle} castShadow><boxGeometry args={[0.13, 0.17, 0.07]} /></mesh>
          <mesh material={m.paddleFace} position={[0, 0, 0.04]}><boxGeometry args={[0.12, 0.15, 0.015]} /></mesh>
        </group>
      )) : null}
      {s > b.clear - 0.05 && s < b.burst + 0.6 ? <mesh geometry={m.plane} material={m.aura} position={d.p.clone().add(V(0, 1.1, 0.6))} scale={1.7 + 0.15 * Math.sin(s * 23) + 1.2 * kick(s, b.clear, 4)} onUpdate={look} renderOrder={3} /> : null}
      {s > b.clear - 0.04 && s < b.clear + 0.25 ? [0, 1, 2, 3].map((n) => <Bolt key={'cl' + n} a={d.p.clone().add(V(0, 1.2, 0))} b={d.p.clone().add(V((hash(fr, n) - 0.5) * 2.6, 0.2 + hash(fr, n + 5) * 2.2, (hash(fr, n + 9) - 0.5) * 2))} seed={fr * 9 + n} jag={0.5} core={m.redCore} glow={m.redGlow} w={0.02} />) : null}
      <group position={e.p.clone().add(V(0, 0.8 - 0.62 * e.lie, 0))} rotation={[e.tumble + e.lie * -1.45, e.rot, 0]}>
        <Hero at={V(0, -0.8, 0)} rotY={0} pose={e.pose} kit={ek} />
      </group>

      {/* live wire (street): from the pole down into the electrician's hand */}
      {s > b.wire - 0.1 && s < b.launch + 0.3 ? (() => {
        const hand = handW(e.p, e.rot, s < b.charge ? V(0.32, 1.45, 0.25) : V(0.22, 1.1, 0.25));
        const top = V(4.4, 6.2, -8.0);
        const end = top.clone().lerp(hand, clamp01((s - b.wire + 0.1) / 0.25));
        const pts = Array.from({length: 13}, (_, i) => { const k = i / 12; return top.clone().lerp(end, k).add(V(0, -Math.sin(k * Math.PI) * 0.9, 0)); });
        return (
          <>
            {pts.slice(1).map((p, i) => { const a = pts[i]; const dd = p.clone().sub(a); return <group key={i} position={a.clone().add(p).multiplyScalar(0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dd.clone().normalize())}><mesh material={m.wire} scale={[0.025, dd.length(), 0.025]} geometry={CYL} /></group>; })}
            {[0, 1, 2].map((n) => { const i = Math.floor(hash(fr + n * 7, 2) * 10); return <Bolt key={n} a={pts[i]} b={pts[Math.min(12, i + 2)].clone().add(V(0.2, 0.1, 0))} seed={fr * 3 + n} jag={0.35} core={m.blueCore} glow={m.blueGlow} w={0.012} />; })}
          </>
        );
      })() : null}
      {/* combo: a crackling blue fist + a bolt into the doctor on every hit */}
      {b.combo.map((t, k) => (s > t - 0.08 && s < t + 0.16 ? (
        <group key={'cb' + k}>
          <mesh geometry={m.plane} material={m.blueFist} position={handW(e.p, e.rot, V(k % 2 ? -0.1 : 0.1, 1.2 + (k === 4 ? 0.4 : 0), 0.75))} scale={0.6 + 0.1 * Math.sin(s * 50)} onUpdate={look} />
          {[0, 1].map((n) => <Bolt key={n} a={handW(e.p, e.rot, V(0, 1.2, 0.7))} b={d.p.clone().add(V((hash(fr, n) - 0.5) * 0.6, 1.0 + hash(fr, n + 3) * 0.6, 0.2))} seed={fr * 11 + n} jag={0.25} core={m.blueCore} glow={m.blueGlow} w={0.016} />)}
        </group>
      ) : null))}

      {/* the beam clash */}
      {clashing ? (
        <>
          {[0, 1, 2].map((n) => <Bolt key={'r' + n} a={dHands[n % 2]} b={meet} seed={fr * 5 + n} jag={0.6 + n * 0.2} core={m.redCore} glow={m.redGlow} w={n ? 0.018 : 0.035} />)}
          {[0, 1, 2].map((n) => <Bolt key={'b' + n} a={eHands[n % 2]} b={meet} seed={fr * 5 + n + 50} jag={0.6 + n * 0.2} core={m.blueCore} glow={m.blueGlow} w={n ? 0.018 : 0.035} />)}
          {[0, 1, 2, 3].map((n) => <Bolt key={'x' + n} a={meet} b={meet.clone().add(V((hash(fr, n) - 0.5) * 3, (hash(fr, n + 9) - 0.3) * 2.4, (hash(fr, n + 17) - 0.5) * 2))} seed={fr * 7 + n} jag={0.4} core={n % 2 ? m.redCore : m.blueCore} glow={n % 2 ? m.redGlow : m.blueGlow} w={0.012} />)}
          <mesh geometry={m.plane} material={m.orb} position={meet} scale={1.2 + 0.25 * Math.sin(s * 31) + ramp(s, b.breakT - 0.2, b.burst) * 1.2} onUpdate={look} />
        </>
      ) : null}
      {s > b.burst + 1.15 && s < b.burst + 1.6 ? <mesh geometry={m.plane} material={m.orb} position={e.p.clone().add(V(0, 0.8, 0))} scale={2.2 * Math.sin(Math.PI * (s - b.burst - 1.15) / 0.45)} rotation={[0, 0, s * 9]} onUpdate={look} /> : null}
      {s > b.burst && s < b.burst + 0.5 ? <mesh geometry={m.plane} material={m.orb} position={tw(0, 1.3, -2.5)} scale={14 * easeOut((s - b.burst) / 0.5)} onUpdate={look} /> : null}

      {sparks.map((sp, n) => <mesh key={'s' + n} geometry={m.sparkGeo} material={m.spark} position={sp.p} quaternion={new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), sp.d.clone().normalize())} />)}
      {puffs.map((pf, n) => {
        const mat = m.smoke[n % m.smoke.length];
        mat.opacity = pf.o;
        return <mesh key={'d' + n} geometry={m.plane} material={mat} position={pf.p} scale={pf.s} onUpdate={look} renderOrder={4} />;
      })}
    </>
  );
};
// bricks of the corridor's end wall: 6 x 7, each with its own throw
const BRICKS = Array.from({length: 42}, (_, n) => {
  const i = n % 6, j = Math.floor(n / 6);
  const x = -1.25 + i * 0.5 + (j % 2 ? 0.12 : 0), y = 0.2 + j * 0.4;
  const near = Math.exp(-((x * x) / 1.2 + ((y - 1.2) ** 2) / 1.4));
  return {p0: V(x, y, WALL_Z - 0.15), v: V(x * 2.2 + (hash(n, 1) - 0.5) * 3, 0.8 + hash(n, 2) * 3.4, -(2.5 + hash(n, 3) * 4) * (0.4 + near)), w: V(hash(n, 4) * 9 - 4.5, hash(n, 5) * 9 - 4.5, hash(n, 6) * 9 - 4.5), go: near > 0.25 || hash(n, 7) < 0.55};
});
const brickAt = (br: typeof BRICKS[number], q: number) => {
  if (!br.go || q <= TAU_WALL) return {p: br.p0, r: V(0, 0, 0)};
  let t = q - TAU_WALL;
  const tl = (br.v.y + Math.sqrt(br.v.y * br.v.y + 2 * 9.8 * (br.p0.y - 0.1))) / 9.8;
  const land = t > tl;
  t = Math.min(t, tl);
  const p = br.p0.clone().add(br.v.clone().multiplyScalar(t)).add(V(0, -4.9 * t * t, 0));
  if (land) p.y = 0.1;
  return {p, r: br.w.clone().multiplyScalar(t)};
};

// ───────────────────────── 2D layer ─────────────────────────
const stroke = (px: number) => ({WebkitTextStroke: `${px}px #0b0b10`, paintOrder: 'stroke fill' as const});
const NameCard: React.FC<{s: number; at: number; name: string; pay: string; col: string; side: 1 | -1}> = ({s, at, name, pay, col, side}) => {
  if (s < at || s > at + 0.62) return null;
  const k = easeOut((s - at) / 0.1);
  return (
    <div style={{position: 'absolute', left: 0, top: 850, width: W, height: 380, transform: `translateX(${(1 - k) * 1100 * side}px) rotate(${-6 * side}deg) translateY(${kick(s, at + 0.02, 14) * 18}px)`}}>
      <div style={{position: 'absolute', left: -60, right: -60, top: 40, height: 290, background: col, boxShadow: '0 0 0 10px #0b0b10'}} />
      <div style={{position: 'absolute', left: 0, width: W, top: 70, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: name.length > 8 ? 128 : 150, lineHeight: 1, color: '#fff', letterSpacing: -2, ...stroke(14)}}>{name}</div>
      <div style={{position: 'absolute', left: 0, width: W, top: 232, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 82, color: '#ffe04a', ...stroke(10)}}>{pay}</div>
    </div>
  );
};
/** a slammed word (ROUND 1, YEAR 3, CLEAR!) */
const Slam: React.FC<{s: number; at: number; dur?: number; text: string; col?: string; y?: number; size?: number; rot?: number}> = ({s, at, dur = 0.6, text, col = '#fff', y = 640, size = 150, rot = -6}) => {
  if (s < at || s > at + dur) return null;
  const k = s - at;
  const sc = k < 0.08 ? 1.8 - 0.8 * (k / 0.08) : 1 + 0.04 * Math.exp(-(k - 0.08) * 10);
  return <div style={{position: 'absolute', left: 0, width: W, top: y, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: size, lineHeight: 1, color: col, letterSpacing: -2, transform: `scale(${sc}) rotate(${rot}deg)`, opacity: k > dur - 0.12 ? (dur - k) / 0.12 : 1, ...stroke(Math.round(size * 0.1)), textShadow: '0 10px 0 rgba(0,0,0,.45)'}}>{text}</div>;
};
/** money tug-of-war: who has EARNED more so far (lead in $K, + = doctor) */
const moneyKeys = (b: B): [number, number, number][] => [ // [t, lead $K, age]
  [0, 0, 18], ...b.combo.map((t, k): [number, number, number] => [t, -40 * (k + 1), 19 + k]),
  [b.beamHit, -590, 26], [b.w(6, 'thirty'), -580, 30], [b.w(9, 'up'), 0, 33], [b.breakT, 1500, 40],
];
const MoneyBar: React.FC<{b: B; s: number}> = ({b, s}) => {
  const keys = moneyKeys(b);
  let lead = 0, age = 18, hitAt = -9;
  for (let i = 0; i < keys.length; i++) {
    const [t, v, a] = keys[i];
    if (s < t) break;
    const prev = i ? keys[i - 1][1] : 0;
    lead = lerp(prev, v, smoother((s - t) / 0.35)); age = a; hitAt = t;
  }
  const x = clamp01(0.5 + lead / 3200); // 0 = electrician owns it, 1 = doctor
  const pulse = 1 + 0.06 * kick(s, hitAt, 8);
  const label = Math.abs(lead) < 30 ? 'EVEN' : `${lead > 0 ? 'DOCTOR' : 'ELECTRICIAN'} +$${Math.abs(lead) >= 1000 ? (Math.abs(lead) / 1000).toFixed(1) + 'M' : Math.round(Math.abs(lead) / 10) * 10 + 'K'}`;
  return (
    <div style={{position: 'absolute', left: 150, width: 780, top: 250, transform: `scale(${pulse})`}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontFamily: heavy, fontWeight: 900, fontSize: 46, lineHeight: 1, color: '#fff', ...stroke(8)}}>
        <span style={{color: '#ff6a5c'}}>DOCTOR<br /><span style={{fontSize: 34, color: '#ffe04a'}}>$276K/YR</span></span>
        <span style={{fontSize: 52}}>AGE {age}</span>
        <span style={{color: '#6fb8ff', textAlign: 'right'}}>ELECTRICIAN<br /><span style={{fontSize: 34, color: '#ffe04a'}}>$63K/YR</span></span>
      </div>
      <div style={{position: 'relative', height: 66, marginTop: 8, border: '7px solid #0b0b10', borderRadius: 12, overflow: 'hidden', background: '#2a6fd8', boxShadow: '0 6px 0 rgba(0,0,0,.4)'}}>
        <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${x * 100}%`, background: '#d8322a'}} />
        <div style={{position: 'absolute', left: `${x * 100}%`, top: -4, bottom: -4, width: 10, marginLeft: -5, background: '#fff', boxShadow: '0 0 14px #fff'}} />
      </div>
      <div style={{textAlign: 'center', marginTop: 8, fontFamily: heavy, fontWeight: 900, fontSize: 64, color: lead > 30 ? '#ff8a7c' : lead < -30 ? '#8ccaff' : '#fff', ...stroke(8)}}>{label}</div>
    </div>
  );
};

export const JobFight1: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const f = useCurrentFrame();
  const real = f / FPS;
  const b = useMemo(() => beats(ep, timing), [ep, timing]);
  const loop = real >= b.loopAt;
  const s = loop ? real - b.loopAt : real; // the last half second replays frame 0 so the video loops
  const c = shot(b, s);
  const pop = (t: number) => (real < t ? 0 : spring({frame: f - Math.round(t * FPS), fps: FPS, config: {damping: 10, stiffness: 240}}));
  const comboImpact = b.combo.some((t) => s >= t && s < t + 1 / FPS);
  const impact = (s >= b.hit && s < b.hit + 2 / FPS) || (s >= b.burst && s < b.burst + 3 / FPS) || comboImpact || (s >= b.beamHit && s < b.beamHit + 2 / FPS) || (s >= b.clear && s < b.clear + 2 / FPS) || (s >= b.crash && s < b.crash + 1 / FPS);
  const flash = Math.max(kick(s, b.burst + 3 / FPS, 2.2), s > b.hit + 2 / FPS ? kick(s, b.hit + 2 / FPS, 14) * 0.6 : 0, s > b.land ? kick(s, b.land, 20) * 0.25 : 0, s > b.clear ? kick(s, b.clear + 2 / FPS, 10) * 0.5 : 0, s > b.tower ? kick(s, b.tower, 18) * 0.5 : 0);
  const dashLines = (s >= b.dash + 0.1 && s < b.hit) || (s >= b.charge && s < b.combo[0] - 0.12) ? 0.75 : 0;
  const stopLines = (s >= b.hit && s < b.stopEnd) || (s >= b.launch && s < b.tower) ? 1 : 0;
  const clashLines = s >= b.orbit && s < b.burst ? 0.35 + 0.4 * ramp(s, b.orbit, b.burst) : 0;
  const comboLines = b.combo.some((t) => s >= t && s < t + 0.12);
  const inAsk = real >= b.askStart && real < b.askEnd;
  const tint = s >= b.card1 && s < b.card1 + 0.62 ? 'rgba(230,60,40,0.12)' : s >= b.card2 && s < b.card2 + 0.62 ? 'rgba(40,120,240,0.14)' : inAsk ? 'rgba(20,30,70,0.18)' : null;

  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: b.L, lineEnds: b.E, events: [], hits: [], end: b.end});
  const cardOn = (real >= b.card1 && real < b.card1 + 0.62) || (real >= b.card2 && real < b.card2 + 0.62);
  const slamOn = (real >= b.round && real < b.round + 0.85) || (real >= b.hit && real < b.hit + 0.9) || b.combo.some((t) => real >= t - 0.05 && real < t + 0.42) || (real >= b.clear && real < b.clear + 0.75);
  const cap = loop || inAsk || cardOn || slamOn ? null : caps.find((x) => real >= x.start && real < x.end) ?? null;
  const capSize = cap ? (cap.hot ? 128 : 118) : 0;

  const sfx: [string, number, number][] = [
    ['bt-snap', b.snap - 0.02, 0.9], ['slam', b.card1, 0.7], ['bt-shing', b.card1 + 0.02, 0.45],
    ['bt-spark', b.flick, 0.5], ['bt-spark', b.drop - 0.1, 0.8], ['powerdown', b.dark - 0.05, 0.5],
    ['bt-thud', b.land, 1.0], ['bt-crumble', b.land + 0.02, 0.25], ['slam', b.card2, 0.7], ['bt-shing', b.card2 + 0.02, 0.45],
    ['bt-swoosh', b.rev, 0.4],
    ...[0, 1, 2].flatMap((k): [string, number, number][] => [['bt-swoosh', b.toss + k * 0.12, 0.5], ['clank', b.toss + 0.35 + k * 0.07, 0.6]]),
    ['slam', b.round, 0.8], ['bt-shing', b.round + 0.02, 0.5],
    ['bt-swoosh', b.dash + 0.08, 0.9], ['bt-swoosh', b.dash + 0.36, 0.7],
    ['bt-hit', b.hit, 1.0], ['bt-shing', b.hit + 0.03, 0.7],
    ['bt-crumble', b.stopEnd + TAU_WALL / 0.3 - 0.04, 1.0], ['bt-glass', b.stopEnd + TAU_WALL / 0.3, 0.45], ['bt-hit', b.stopEnd + TAU_WALL / 0.3 - 0.02, 0.6],
    ['bt-thud', b.slowEnd + (0.73 - (b.slowEnd - b.stopEnd) * 0.3), 1.0], ['bt-spark', b.slowEnd + 0.45, 0.9], ['bt-spark', b.slowEnd + 0.8, 0.7],
    ['bt-buzz', b.wire - 0.05, 0.6], ['bt-spark', b.wire, 0.8], ['bt-charge', b.skidEnd - 0.2, 0.45],
    ['bt-swoosh', b.charge, 0.7], ['crime-step', b.charge + 0.2, 0.6], ['crime-step', b.charge + 0.45, 0.6],
    ...b.combo.flatMap((t, k): [string, number, number][] => [['bt-hit', t, k === 4 ? 1.0 : 0.8], ['zap', t + 0.01, 0.35], ['coins', t + 0.05, 0.3]]),
    ['bt-swoosh', b.launch + 0.05, 1.0], ['whoosh', b.tower - 0.05, 0.6],
    ['bt-thud', b.crash, 1.0], ['bt-crumble', b.crash + 0.03, 0.6], ['wind', b.tower, 0.25],
    ['bt-thud', b.eLand, 0.6], ['clank', b.lever, 0.8], ['bt-spark', b.lever, 0.6], ['creak', b.lever + 0.3, 0.5], ['twang', b.beamHit - 1.06, 0.6], ['whoosh', b.beamHit - 0.5, 0.5],
    ['bt-hit', b.beamHit, 1.0], ['bt-thud', b.beamHit, 1.0], ['clank', b.beamHit + 0.04, 0.7],
    ['bt-thud', b.hop + 0.35, 0.5],
    ...Array.from({length: 10}, (_, k): [string, number, number] => [k % 2 ? 'crime-tock' : 'crime-tick', b.askStart + k * 0.5, k % 2 ? 0.35 : 0.55]),
    ...[0, 1, 2, 3, 4].map((k): [string, number, number] => ['crime-heart', b.askStart + k + 0.02, 0.55 + k * 0.08]), ['wind', b.askStart, 0.35],
    ...JOLTS(b).map((j): [string, number, number] => ['clank', j, 0.45]), ...STOMPS(b).map((j): [string, number, number] => ['bt-thud', j + 0.08, 0.7]),
    ['creak', b.push, 0.7], ['bt-charge', b.push + 0.05, 0.7], ['bt-boom', b.clear, 0.8], ['bt-shing', b.clear + 0.02, 0.6], ['clank', b.clear + 0.7, 0.4],
    ['bt-buzz', b.grab, 0.6], ['bt-spark', b.grab, 0.7],
    ['bt-hit', b.clash, 0.75], ['bt-clash', b.clash + 0.02, 0.9], ['bt-clash', b.clash + 2.0, 0.9], ['bt-buzz', b.clash + 0.4, 0.5],
    ['bt-swoosh', b.faceD, 0.5], ['bt-swoosh', b.faceE, 0.5], ['bt-swoosh', b.orbit, 0.6], ['bt-charge', b.breakT - 0.3, 0.6],
    ['bt-boom', b.burst, 1.0], ['bt-shing', b.burst + 0.02, 0.6], ['whoosh', b.after, 0.4],
    ['whoosh', b.fall, 0.5], ['bt-thud', b.pileLand, 0.9], ['coins', b.pileLand + 0.02, 0.6], ['printer', b.pileLand + 0.1, 0.25], ['ding', b.thumbs, 0.4],
    ['bt-snap', b.loopAt + b.snap - 0.02, 0.9],
  ];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <div style={{position: 'absolute', inset: 0, filter: impact ? 'grayscale(1) invert(1) contrast(4) brightness(1.15)' : undefined}}>
        <ThreeCanvas width={W} height={H} dpr={1} flat shadows={{type: THREE.PCFSoftShadowMap}} gl={{antialias: false, preserveDrawingBuffer: true}}>
          <Rig c={c} s={s} />
          <Scene b={b} s={s} c={c} />
          <SunnyPost focus={c.focus} coc={c.coc} fov={c.fov} frame={f} grade={{exposure: 1.28, sat: 1.2, tint: [1.0, 0.98, 1.04], vig: 0.4, bloom: 0.6, grain: 0.02, ao: 0.6}} />
        </ThreeCanvas>
      </div>
      {tint ? <div style={{position: 'absolute', inset: 0, background: tint, mixBlendMode: 'multiply'}} /> : null}
      {dashLines ? <SpeedLines o={dashLines} seed={Math.floor(s * 30)} radial={false} /> : null}
      {stopLines || impact ? <SpeedLines o={1} seed={3} col={impact ? '#000' : '#fff'} /> : null}
      {comboLines && !impact ? <SpeedLines o={0.8} seed={Math.floor(s * 30) + 5} /> : null}
      {clashLines ? <SpeedLines o={clashLines} seed={Math.floor(s * 15)} /> : null}
      <MoneyBar b={b} s={s} />
      <NameCard s={s} at={b.card1} name="DOCTOR" pay="$276K / YEAR" col="#d8322a" side={-1} />
      <NameCard s={s} at={b.card2} name="ELECTRICIAN" pay="$63K / YEAR" col="#2a6fd8" side={1} />
      {!loop ? <>
        <Slam s={real} at={b.round} dur={0.85} text="ROUND 1" col="#ffe04a" />
        <Slam s={real} at={b.hit} dur={0.9} text="4× PAY" col="#ff6a5c" size={170} y={620} />
        {b.combo.map((t, k) => <Slam key={k} s={real} at={t} dur={0.42} text={`YEAR ${k + 1}`} col="#8ccaff" size={k === 4 ? 170 : 140} rot={k % 2 ? 6 : -6} y={600} />)}
        <Slam s={real} at={b.beamHit} dur={0.8} text="-$200K" col="#ff6a5c" y={600} />
        <Slam s={real} at={b.clear} dur={0.75} text="CLEAR!" col="#ff6a5c" size={170} />
      </> : null}
      {inAsk ? (
        <div style={{position: 'absolute', top: 560, left: 0, width: W, textAlign: 'center'}}>
          <div style={{fontFamily: heavy, fontWeight: 900, fontSize: 92, color: '#fff', ...stroke(10), transform: `scale(${0.7 + 0.3 * pop(b.askStart)})`}}>
            WHO WINS? <span style={{color: '#ffe04a', display: 'inline-block', width: 70, transform: `scale(${1 + 0.35 * Math.exp(-(1 - ((b.askEnd - real) % 1)) * 8)})`}}>{Math.ceil(b.askEnd - real)}</span>
          </div>
          <div style={{display: 'flex', justifyContent: 'center', gap: 40, marginTop: 24}}>
            {[['DOCTOR', '#d8322a', -4], ['ELECTRICIAN', '#2a6fd8', 4]].map(([n, col, r], k) => (
              <div key={k} style={{background: col as string, border: '7px solid #0b0b10', borderRadius: 18, padding: '10px 26px', fontFamily: heavy, fontWeight: 900, fontSize: 54, color: '#fff', ...stroke(6), transform: `scale(${pop(b.askStart + 0.15 + k * 0.12)}) rotate(${r}deg)`}}>{n as string}</div>
            ))}
          </div>
        </div>
      ) : null}
      {cap ? (
        <div style={{position: 'absolute', top: 1020, left: 140, width: 800, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: capSize, lineHeight: 0.95, color: cap.hot ? '#ffd23a' : '#fff',
          ...stroke(Math.round(capSize * 0.12)), textShadow: '0 7px 0 rgba(0,0,0,.5)', transform: `scale(${0.6 + 0.4 * spring({frame: f - Math.round(cap.start * FPS) + (cap.start === 0 ? 20 : 0), fps: FPS, config: {damping: 10, stiffness: 260}})})`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      {flash > 0.01 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: Math.min(1, flash)}} /> : null}
      {/* no music: voice + foley only */}
      {timing.lines.map((ln, k) => <Sequence key={k} from={Math.round(b.L[k] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>)}
      {sfx.map(([file, t, v], k) => <Sequence key={`x${k}`} from={Math.max(0, Math.round(t * FPS))} durationInFrames={110}><Audio src={staticFile(`sfx/${file}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
