// Market street extras (2026-11-28, Chain Reaction #6): a side-view dog and pigeons.
// Same sheet rules as toon.ts / manor-toon.ts: 600x1000 design canvas, plum ink, our own designs.
// The dog stands on the sole line (y 975); pigeons are drawn centred so they can fly.
import {INK, T2D} from './toon';

type C = CanvasRenderingContext2D;
const {shape, limb, dot, ell} = T2D;

export type DogPose = 'lie' | 'sit' | 'run' | 'bark';
/** side-view dog facing +x (flip = face -x). phase drives the gallop. */
export const drawDog = (c: C, o: {pose: DogPose; phase?: number; flip?: boolean; glow?: number}) => {
  c.clearRect(0, 0, 600, 1000);
  c.save();
  if (o.flip) { c.translate(600, 0); c.scale(-1, 1); }
  if (o.glow && o.glow > 0) { c.globalAlpha = Math.min(1, o.glow); c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(300, 840, 290, 160, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; }
  const FUR = '#c98a4a';
  const DARK = '#8a5a2a';
  const ph = o.phase ?? 0;
  const run = o.pose === 'run';
  const lie = o.pose === 'lie';
  const by = lie ? 905 : run ? 820 + Math.abs(Math.sin(ph)) * -26 : 830; // body centre y
  const g = Math.sin(ph) * 55;
  // tail
  limb(c, [[150, by - 10], [100, by - 60 - (run ? 30 : 0)], [80, by - 110 - (run ? 20 : Math.sin(ph * 2) * 20)]], 22, FUR);
  // far legs
  if (!lie) {
    limb(c, [[190, by + 30], [190 - g * (run ? 1 : 0), 960]], 26, DARK);
    limb(c, [[400, by + 30], [400 + g * (run ? 1 : 0), 960]], 26, DARK);
  }
  // body
  ell(c, 290, by, 160, lie ? 60 : 78, FUR);
  ell(c, 300, by + 18, 80, 30, '#f0d8b0', 0);
  // near legs
  if (lie) {
    limb(c, [[390, by + 40], [470, by + 56]], 26, FUR);
    limb(c, [[200, by + 40], [130, by + 56]], 26, FUR);
  } else {
    limb(c, [[220, by + 34], [220 + g * (run ? 1 : 0), 962]], 28, FUR);
    limb(c, [[370, by + 34], [370 - g * (run ? 1 : 0), 962]], 28, FUR);
    if (o.pose === 'sit') limb(c, [[180, by + 20], [150, 960]], 30, FUR);
  }
  // head
  const hx = 455;
  const hy = by - (lie ? 40 : 100);
  ell(c, hx, hy, 82, 70, FUR);
  shape(c, () => c.ellipse(hx + 74, hy + 22, 46, 32, 0, 0, Math.PI * 2), '#f0d8b0');
  dot(c, hx + 116, hy + 8, 13);
  // ear (flaps back when running)
  shape(c, () => { c.moveTo(hx - 30, hy - 50); c.quadraticCurveTo(hx - 110 - (run ? 30 : 0), hy - 30 + (run ? -40 : 0), hx - 60, hy + 40); c.quadraticCurveTo(hx - 40, hy - 10, hx - 30, hy - 50); }, DARK);
  if (lie) { c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.arc(hx + 14, hy - 6, 12, Math.PI * 0.1, Math.PI * 0.9); c.stroke(); }
  else { dot(c, hx + 16, hy - 12, 11); dot(c, hx + 20, hy - 16, 4, '#fff'); }
  if (o.pose === 'bark' || run) { c.fillStyle = '#7a2230'; c.beginPath(); c.ellipse(hx + 84, hy + 46, 22, 14, 0.3, 0, Math.PI * 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 6; c.stroke(); }
  // collar
  c.strokeStyle = '#d6293a'; c.lineWidth = 16; c.beginPath(); c.moveTo(hx - 50, hy + 40); c.lineTo(hx - 20, hy + 70); c.stroke();
  c.restore();
};

/** pigeon centred on (300, 500); wings flap with phase. perched = wings folded. */
export const drawPigeon = (c: C, o: {phase?: number; perched?: boolean; flip?: boolean}) => {
  c.clearRect(0, 0, 600, 1000);
  c.save();
  if (o.flip) { c.translate(600, 0); c.scale(-1, 1); }
  const GREY = '#9aa3b4';
  const ph = o.phase ?? 0;
  const up = Math.sin(ph * 2.2);
  if (!o.perched) shape(c, () => { c.moveTo(300, 470); c.quadraticCurveTo(200, 380 - up * 200, 90, 330 - up * 230); c.quadraticCurveTo(200, 470 - up * 60, 300, 520); c.closePath(); }, '#7d8698');
  // body
  shape(c, () => { c.moveTo(170, 520); c.quadraticCurveTo(300, 380, 440, 470); c.quadraticCurveTo(470, 560, 330, 590); c.quadraticCurveTo(230, 600, 170, 520); c.closePath(); }, GREY);
  // tail
  shape(c, () => { c.moveTo(190, 520); c.lineTo(90, 560); c.lineTo(120, 600); c.closePath(); }, '#5d6678');
  // head + iridescent neck
  ell(c, 450, 430, 58, 54, GREY);
  ell(c, 420, 480, 40, 26, '#5fae8a', 0);
  dot(c, 470, 418, 11);
  shape(c, () => { c.moveTo(500, 430); c.lineTo(548, 446); c.lineTo(500, 456); c.closePath(); }, '#e0a040', 6);
  if (o.perched) {
    shape(c, () => { c.moveTo(220, 500); c.quadraticCurveTo(320, 440, 420, 500); c.quadraticCurveTo(330, 560, 220, 500); }, '#7d8698');
    limb(c, [[300, 590], [300, 640]], 10, '#d6293a');
    limb(c, [[350, 585], [350, 640]], 10, '#d6293a');
  } else {
    shape(c, () => { c.moveTo(300, 470); c.quadraticCurveTo(400, 390 - up * 190, 510, 360 - up * 210); c.quadraticCurveTo(400, 480 - up * 50, 300, 520); c.closePath(); }, GREY);
  }
  c.restore();
  void INK;
};
