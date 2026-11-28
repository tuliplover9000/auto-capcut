// Circus props for CHAIN REACTION #7 (2026-11-28). Same flat style as party-art / beach-art:
// local origin = the point that touches the ground, ~60 units = one person (Person is 58 tall).
// All original designs.
import React from 'react';

const INK = '#1b1b22';

/** magician's little table with the top hat on it (rabbit comes out of the hat) */
export const HAT_TOP = -58; // the hat's opening, relative to the table's foot point
export const MagicTable: React.FC<{hat?: boolean; wobble?: number}> = ({hat = true, wobble = 0}) => (
  <g>
    <ellipse cx={0} cy={0} rx={24} ry={4} fill="rgba(0,0,0,.18)" />
    <rect x={-3} y={-30} width={6} height={30} fill="#5a3a24" />
    <path d="M -22 -30 L 22 -30 L 18 -38 L -18 -38 Z" fill="#7a2a5a" />
    <path d="M -22 -30 L 22 -30 L 20 -22 L -20 -22 Z" fill="#ffd23f" />
    {hat ? (
      <g transform={`translate(0 ${-Math.abs(wobble) * 9}) rotate(${wobble * 8} 0 -38)`}>
        <ellipse cx={0} cy={-39} rx={15} ry={3.6} fill={INK} />
        <rect x={-10} y={-58} width={20} height={19} fill={INK} />
        <rect x={-10} y={-44} width={20} height={4} fill="#d6293a" />
        <ellipse cx={0} cy={-58} rx={10} ry={2.6} fill="#3a3346" />
      </g>
    ) : null}
  </g>
);
/** a burst of magic sparkles (k 0..1) */
export const Sparkle: React.FC<{k: number}> = ({k}) => (k <= 0 || k >= 1 ? null : (
  <g opacity={1 - k * k}>
    {Array.from({length: 10}).map((_, i) => {
      const a = (i / 10) * Math.PI * 2;
      const r = 8 + k * 34;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.8;
      const s = 4 * (1 - k * 0.5);
      return <path key={i} d={`M ${x} ${y - s * 2} L ${x + s * 0.6} ${y - s * 0.6} L ${x + s * 2} ${y} L ${x + s * 0.6} ${y + s * 0.6} L ${x} ${y + s * 2} L ${x - s * 0.6} ${y + s * 0.6} L ${x - s * 2} ${y} L ${x - s * 0.6} ${y - s * 0.6} Z`}
        fill={i % 2 ? '#ffd23f' : '#ffffff'} stroke={INK} strokeWidth={0.8} />;
    })}
  </g>
));
/** trampoline; dip 0..1 pushes the bed down */
export const Trampoline: React.FC<{dip?: number}> = ({dip = 0}) => (
  <g>
    <ellipse cx={0} cy={0} rx={40} ry={7} fill="rgba(0,0,0,.18)" />
    {[-30, -10, 10, 30].map((x) => <rect key={x} x={x - 2} y={-16} width={4} height={16} fill="#3a4a5a" />)}
    <ellipse cx={0} cy={-16} rx={38} ry={10} fill="#2f6ad0" />
    <path d={`M -32 -16 Q 0 ${-16 + 4 + dip * 16} 32 -16 Q 0 ${-24 + dip * 10} -32 -16 Z`} fill={INK} />
  </g>
);
/** high-striker game: pole + bell; puck 0..1 up the pole; ring 0..1 bell flash */
export const STRIKER_H = 128;
export const HighStriker: React.FC<{puck: number; ring?: number}> = ({puck, ring = 0}) => (
  <g>
    <ellipse cx={0} cy={0} rx={16} ry={4} fill="rgba(0,0,0,.18)" />
    <rect x={-12} y={-8} width={24} height={8} rx={2} fill="#d6293a" />
    <rect x={-4} y={-STRIKER_H} width={8} height={STRIKER_H} fill="#f4f1ea" stroke="#c9c2b2" strokeWidth={1} />
    {Array.from({length: 6}).map((_, i) => <rect key={i} x={-4} y={-20 - i * 18} width={8} height={9} fill={['#3fa7ff', '#7be07b', '#ffd23f', '#ff9a1f', '#ff4f5e'][i % 5]} />)}
    <rect x={-8} y={-8 - puck * (STRIKER_H - 20)} width={16} height={7} rx={2} fill={INK} />
    {ring > 0 ? <circle cx={0} cy={-STRIKER_H - 6} r={14 + ring * 18} fill="none" stroke="#ffd23f" strokeWidth={4} opacity={1 - ring} /> : null}
    <path d={`M -11 ${-STRIKER_H + 2} Q -11 ${-STRIKER_H - 16} 0 ${-STRIKER_H - 16} Q 11 ${-STRIKER_H - 16} 11 ${-STRIKER_H + 2} Z`} fill="#ffd23f" stroke={INK} strokeWidth={1.4} />
  </g>
);
/** the clown's giant mallet, handle from the hands; swing in degrees */
export const Mallet: React.FC<{swing: number}> = ({swing}) => (
  <g transform={`rotate(${swing})`}>
    <rect x={-2} y={-46} width={4} height={46} fill="#8a5a3a" />
    <rect x={-13} y={-58} width={26} height={14} rx={3} fill="#d6293a" stroke={INK} strokeWidth={1.2} />
  </g>
);
/** tightrope pole (origin at its foot) */
export const ROPE_H = 100;
export const RopePole: React.FC = () => (
  <g>
    <ellipse cx={0} cy={0} rx={12} ry={3} fill="rgba(0,0,0,.18)" />
    <rect x={-3} y={-ROPE_H} width={6} height={ROPE_H} fill="#d6293a" />
    {Array.from({length: 4}).map((_, i) => <rect key={i} x={-3} y={-ROPE_H + 10 + i * 24} width={6} height={10} fill="#f4f1ea" />)}
    <rect x={-10} y={-ROPE_H - 4} width={20} height={6} rx={2} fill="#ffd23f" />
  </g>
);
export const BalancePole: React.FC<{tilt: number}> = ({tilt}) => (
  <g transform={`rotate(${tilt})`}>
    <rect x={-42} y={-1.6} width={84} height={3.2} rx={1.6} fill="#c9a24a" />
    <circle cx={-42} cy={0} r={3} fill="#d6293a" /><circle cx={42} cy={0} r={3} fill="#d6293a" />
  </g>
);
export const Barbell: React.FC<{spin?: number}> = ({spin = 0}) => (
  <g transform={`rotate(${spin})`}>
    <rect x={-26} y={-1.8} width={52} height={3.6} fill="#8a8f99" />
    {[-1, 1].map((d) => (
      <g key={d}>
        <rect x={d * 18 - 4} y={-11} width={8} height={22} rx={2} fill={INK} />
        <rect x={d * 23 - 2.5} y={-8} width={5} height={16} rx={2} fill="#3a3346" />
      </g>
    ))}
  </g>
);
/** circus cannon, barrel pointing up-left. origin = between the wheels on the ground. */
export const CANNON_MOUTH: [number, number] = [-62, -50];
export const Cannon: React.FC<{recoil?: number}> = ({recoil = 0}) => (
  <g>
    <ellipse cx={0} cy={0} rx={42} ry={7} fill="rgba(0,0,0,.18)" />
    <g transform={`translate(${recoil * 8} 0) rotate(-26 0 -20)`}>
      <rect x={-72} y={-34} width={84} height={28} rx={8} fill="#2f5f9a" stroke={INK} strokeWidth={1.4} />
      <rect x={-76} y={-37} width={10} height={34} rx={3} fill="#ffd23f" stroke={INK} strokeWidth={1.2} />
      {[-48, -26, -4].map((x) => <path key={x} d={`M ${x} -26 l 3 6 l 6 0 l -5 4 l 2 6 l -6 -4 l -6 4 l 2 -6 l -5 -4 l 6 0 Z`} fill="#ffd23f" />)}
    </g>
    <circle cx={-10} cy={-14} r={14} fill="#d6293a" stroke={INK} strokeWidth={1.4} />
    <circle cx={-10} cy={-14} r={4} fill="#ffd23f" />
  </g>
);
export const Plunger: React.FC<{down: number}> = ({down}) => (
  <g>
    <rect x={-9} y={-14} width={18} height={14} rx={2} fill="#d6293a" stroke={INK} strokeWidth={1.2} />
    <text x={0} y={-4} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={6} fill="#fff">TNT</text>
    <rect x={-1.6} y={-28 + down * 10} width={3.2} height={14} fill="#3a3346" />
    <rect x={-9} y={-30 + down * 10} width={18} height={4} rx={2} fill={INK} />
  </g>
);
export const Smoke: React.FC<{k: number}> = ({k}) => (k <= 0 || k >= 1 ? null : (
  <g opacity={1 - k}>
    {Array.from({length: 8}).map((_, i) => {
      const a = Math.PI + (i / 7 - 0.5) * 1.4;
      const r = 6 + k * 40;
      return <circle key={i} cx={Math.cos(a) * r} cy={Math.sin(a) * r * 0.6 - k * 8} r={7 + k * 9} fill="#f4f1ea" stroke="#c9c2b2" strokeWidth={1} />;
    })}
  </g>
));
/** unicycle; origin = where the wheel touches the ground. seat at y = -40 */
export const UNI_SEAT = -40;
export const Unicycle: React.FC<{spin: number}> = ({spin}) => (
  <g>
    <ellipse cx={0} cy={0} rx={12} ry={3} fill="rgba(0,0,0,.18)" />
    <rect x={-1.8} y={UNI_SEAT} width={3.6} height={30} fill="#8a8f99" />
    <ellipse cx={0} cy={UNI_SEAT} rx={8} ry={3} fill="#d6293a" />
    <g transform={`translate(0 -11) rotate(${spin * 57.3})`}>
      <circle r={11} fill="none" stroke={INK} strokeWidth={3} />
      <path d="M -11 0 L 11 0 M 0 -11 L 0 11" stroke="#8a8f99" strokeWidth={1.2} />
    </g>
  </g>
);
/** stunt ramp rising to the right */
export const Ramp: React.FC = () => (
  <g>
    <ellipse cx={0} cy={2} rx={60} ry={6} fill="rgba(0,0,0,.16)" />
    <path d="M -56 0 L 56 0 L 56 -40 Z" fill="#c98a4a" stroke="#8a5a2a" strokeWidth={1.6} />
    <path d="M -56 0 L 56 -40" stroke="#ffd23f" strokeWidth={3} />
    {[-28, 0, 28].map((x) => <path key={x} d={`M ${x} 0 L ${x} ${-(x + 56) * 40 / 112}`} stroke="#8a5a2a" strokeWidth={1.4} />)}
  </g>
);
/** a big striped circus tent (drawn in world coords) */
export const Tent: React.FC<{x: number; y: number; w: number; h: number; flag: number}> = ({x, y, w, h, flag}) => {
  const n = 10;
  return (
    <g transform={`translate(${x} ${y})`}>
      {Array.from({length: n}).map((_, i) => {
        const x0 = -w / 2 + (i / n) * w;
        const x1 = -w / 2 + ((i + 1) / n) * w;
        return <path key={i} d={`M 0 ${-h} L ${x0} ${-h * 0.42} L ${x0} 0 L ${x1} 0 L ${x1} ${-h * 0.42} Z`} fill={i % 2 ? '#f4f1ea' : '#d6293a'} />;
      })}
      <path d={`M ${-w / 2} ${-h * 0.42} ${Array.from({length: n}).map((_, i) => `Q ${-w / 2 + ((i + 0.5) / n) * w} ${-h * 0.42 + 26} ${-w / 2 + ((i + 1) / n) * w} ${-h * 0.42}`).join(' ')}`} fill="none" stroke="#ffd23f" strokeWidth={8} />
      <path d={`M -70 0 Q 0 -150 70 0 Z`} fill="#3a1a2a" />
      <rect x={-3} y={-h - 60} width={6} height={60} fill="#5a3a24" />
      <path d={`M 3 ${-h - 60} Q 40 ${-h - 52 + Math.sin(flag * 4) * 6} 72 ${-h - 46} L 3 ${-h - 30} Z`} fill="#ffd23f" />
    </g>
  );
};
