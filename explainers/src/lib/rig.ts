// CAMERA RIG + JUICE — pure, deterministic functions of time (seconds).
// Sits on top of fight/camera.ts: camAt() picks the shot, the rig keeps the
// camera alive (breathing + handheld drift), adds Ken Burns pushes, beat
// kicks, whip-pan transitions and impact flashes, and re-clamps so the
// 1080x1920 world always covers the frame. No React state, no randomness.
import type React from 'react';
import type {Cam} from '../fight/camera';

const W = 1080;
const H = 1920;
const FPS = 30;
const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};

export type Vec = [number, number];
export type RigCam = Cam & {blur: number; blurDir: Vec};
export type Kick = number | {t: number; amp?: number; shake?: number};
export type Whip = {t: number; dir: number | Vec};
export type KenBurns = {t0: number; t1: number; dir: 1 | -1; attack?: number; release?: number};
export type RigOpts = {
  breathe?: number; // idle-life amplitude (1 = default)
  readWindows?: Array<[number, number]>; // calm: breathe x0.35, no kicks / whips
  kicks?: Kick[];
  kickAmp?: number; // default scale punch (0.03)
  whips?: Whip[];
  kenBurns?: KenBurns[];
};

/* ── 1. breathe: scale ±1.5 % (44-frame period) + 2-sine handheld drift + roll */
export const BREATHE_PERIOD = 44 / FPS;
export const breathe = (s: number, amp = 1) => {
  const z = 1 + 0.015 * amp * Math.sin((TAU * s) / BREATHE_PERIOD);
  // two incommensurate sines per axis, ~6 px total at amp 1
  const x = amp * (3.6 * Math.sin((TAU * s) / 3.1 + 0.7) + 2.4 * Math.sin((TAU * s) / 4.7 + 2.1));
  const y = amp * (3.4 * Math.sin((TAU * s) / 4.7 + 1.3) + 2.6 * Math.sin((TAU * s) / 3.1 + 4.0));
  const r = amp * 0.25 * Math.sin((TAU * s) / 5.3 + 0.4);
  return {z, x, y, r};
};

/* ── 2. Ken Burns: 1 -> 1.1 push (dir 1) or 1.1 -> 1 pull (dir -1) + -25 px pan.
 *  attack/release (s) fade the move in/out so the shot edges do not snap. */
export const kenBurns = (s: number, t0: number, t1: number, dir: 1 | -1, attack = 0.3, release = 0.4) => {
  if (s < t0 || s > t1 + release || t1 <= t0) return {z: 1, x: 0, y: 0};
  const k = clamp01((s - t0) / (t1 - t0));
  const env = smooth((s - t0) / Math.max(attack, 1e-3)) * (s > t1 ? 1 - smooth((s - t1) / Math.max(release, 1e-3)) : 1);
  const p = dir > 0 ? k : 1 - k;
  return {z: 1 + 0.1 * p * env, x: -25 * p * env * dir, y: 0};
};

/* ── 3. beat kick: scale punch, exponential decay over ~22 frames */
const KICK_FRAMES = 22;
const kickEnv = (s: number, t: number) => {
  const f = (s - t) * FPS;
  if (f < 0 || f > KICK_FRAMES * 1.5) return 0;
  const attack = clamp01(f / 2); // 2-frame snap in
  return attack * Math.exp((-f * 4.6) / KICK_FRAMES); // ~1 % left at 22 frames
};
export const beatKick = (s: number, times: number[], amp = 0.03) => 1 + times.reduce((a, t) => a + amp * kickEnv(s, t), 0);

/* ── 4. whip pan: 420 px displacement over ±4 frames around t, cut at t.
 *  Returns camera displacement (screen px) and the motion-blur amount (px). */
const WHIP_PX = 420;
const WHIP_FRAMES = 4;
const unit = (d: number | Vec): Vec => {
  const v: Vec = typeof d === 'number' ? [Math.sign(d) || 1, 0] : d;
  const n = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / n, v[1] / n];
};
export const whip = (s: number, t: number, dir: number | Vec) => {
  const f = (s - t) * FPS;
  const [ux, uy] = unit(dir);
  if (Math.abs(f) > WHIP_FRAMES) return {x: 0, y: 0, blur: 0, dir: [ux, uy] as Vec};
  // outgoing shot races ahead, cut at t, incoming shot arrives from behind
  const d = f < 0 ? ease(1 + f / WHIP_FRAMES) : -(1 - ease(f / WHIP_FRAMES));
  const blur = 22 * Math.pow(Math.cos((f / WHIP_FRAMES) * (Math.PI / 2)), 2);
  return {x: ux * WHIP_PX * d, y: uy * WHIP_PX * d, blur, dir: [ux, uy] as Vec};
};

/* ── 5. impact flash: white overlay opacity, 0.14 peak, gone in ~6 frames */
export const flash = (s: number, t: number, peak = 0.14) => {
  const f = (s - t) * FPS;
  if (f < 0 || f > 6) return 0;
  return peak * Math.exp(-f / 1.6) * (1 - f / 6);
};

/* ── 6. parallax: transform for a layer at depth (0.3 / 0.6 / 1.0 x camera).
 *  Give the layer an oversized box (e.g. inset -160) so it never shows edges. */
export const parallax = (c: Cam, depth: number): React.CSSProperties => ({
  transformOrigin: '50% 50%',
  transform: `translate(${(W / 2 - c.x) * depth}px, ${(H / 2 - c.y) * depth}px) rotate(${c.r * depth}deg) scale(${1 + (c.z - 1) * depth})`,
});

/* ── read windows: 1 inside, eased 0.25 s ramps at the edges */
export const readMix = (s: number, wins: Array<[number, number]> = [], ramp = 0.25) =>
  wins.reduce((m, [a, b]) => Math.max(m, s < a - ramp || s > b + ramp ? 0 : Math.min(smooth((s - a + ramp) / ramp), smooth((b + ramp - s) / ramp))), 0);

/* ── coverage: same rule as fight/camera.ts clampCam */
const needFor = (r: number) => {
  const th = (Math.abs(r) * Math.PI) / 180;
  return Math.cos(th) + (H / W) * Math.sin(th);
};
// constant headroom so breathing (-1.5 %) + drift (~6 px) never flatten on wide shots
const HEADROOM = 0.032;
// C1 soft floor: identity once z/need - 1 >= 2*HEADROOM, never below need*(1+HEADROOM)
const softFloor = (z: number, need: number) => {
  const u = z / need - 1;
  if (u >= 2 * HEADROOM) return z;
  const g = HEADROOM + (Math.max(u, 0) ** 2) / (4 * HEADROOM);
  return need * (1 + g);
};
// C1 soft clamp: identity in the middle, exponentially compressed in a knee at the edges
const softClamp = (v: number, lo: number, hi: number, knee = 20) => {
  if (hi <= lo) return (lo + hi) / 2;
  const k = Math.min(knee, (hi - lo) / 2);
  if (k <= 0) return Math.min(hi, Math.max(lo, v));
  if (v > hi - k) return hi - k * Math.exp(-(v - (hi - k)) / k);
  if (v < lo + k) return lo + k * Math.exp(-(lo + k - v) / k);
  return v;
};

/* ── 7. compose: camAt output + Ken Burns + breathe + kicks + whips, re-clamped */
export const composeCam = (base: Cam, s: number, o: RigOpts = {}): RigCam => {
  const calm = readMix(s, o.readWindows);
  const live = 1 - calm;
  const amp = (o.breathe ?? 1) * (1 - 0.65 * calm); // amp -> 0.35 inside a read window
  const br = breathe(s, amp);

  let kbZ = 1;
  let ox = br.x;
  let oy = br.y;
  for (const kb of o.kenBurns ?? []) {
    const k = kenBurns(s, kb.t0, kb.t1, kb.dir, kb.attack, kb.release);
    kbZ *= k.z;
    ox += k.x;
    oy += k.y;
  }

  // kicks (suppressed inside read windows, including ones fired just before)
  let punch = 0;
  for (const kk of o.kicks ?? []) {
    const t = typeof kk === 'number' ? kk : kk.t;
    const a = typeof kk === 'number' ? o.kickAmp ?? 0.03 : kk.amp ?? o.kickAmp ?? 0.03;
    const sh = typeof kk === 'number' ? 8 : kk.shake ?? 8;
    const e = kickEnv(s, t) * live;
    if (e <= 0) continue;
    punch += a * e;
    const f = (s - t) * FPS;
    ox += sh * e * Math.sin(f * 2.3 + t);
    oy += sh * e * Math.cos(f * 2.9 + t);
  }

  let blur = 0;
  let blurDir: Vec = [1, 0];
  for (const w of o.whips ?? []) {
    const p = whip(s, w.t, w.dir);
    ox += p.x * live;
    oy += p.y * live;
    if (p.blur * live > blur) {
      blur = p.blur * live;
      blurDir = p.dir;
    }
  }

  const r = base.r + br.r;
  const need = needFor(r);
  const z = softFloor(base.z * kbZ, need) * br.z * (1 + punch);
  // screen-px camera displacement -> world displacement
  const zEff = z / need;
  const hx = W / 2 / zEff;
  const hy = H / 2 / zEff;
  const x = softClamp(base.x + ox / z, hx, W - hx);
  const y = softClamp(base.y + oy / z, hy, H - hy);
  return {x, y, z, r, blur, blurDir};
};

/* ── camera-layer style. Pass filterId when the caller renders <feGaussianBlur>
 *  with whipBlurStd(); otherwise a uniform blur peaking ~8 px is used. */
export const camTransform = (c: RigCam | Cam, filterId?: string): React.CSSProperties => {
  const blur = 'blur' in c ? c.blur : 0;
  const style: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    transformOrigin: `${c.x}px ${c.y}px`,
    transform: `translate(${W / 2 - c.x}px, ${H / 2 - c.y}px) rotate(${c.r}deg) scale(${c.z})`,
  };
  if (blur > 0.3) style.filter = filterId ? `url(#${filterId})` : `blur(${((blur * 8) / 22).toFixed(2)}px)`;
  return style;
};

/** Directional blur stdDeviation "sx sy" for an SVG feGaussianBlur applied to the
 *  camera layer. Filters run in the layer's local space (before scale), so /z. */
export const whipBlurStd = (c: RigCam): string => {
  const sigma = (c.blur * 0.5) / c.z;
  return `${(Math.abs(c.blurDir[0]) * sigma + 0.01).toFixed(2)} ${(Math.abs(c.blurDir[1]) * sigma + 0.01).toFixed(2)}`;
};
