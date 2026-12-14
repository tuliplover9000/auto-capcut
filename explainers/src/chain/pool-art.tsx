import React from 'react';
import {OPAL} from '../observe/art';

// Props for CHAIN REACTION "pool". Same convention as beach-art.tsx:
// origin = ground contact point, +y down, the scene scales by kAt(y).
const OL = OPAL.ink;

/* sun lounger, side-on, head end on the left (origin = centre on the deck) */
export const Lounger: React.FC<{col?: string}> = ({col = '#3fa7ff'}) => (
  <g>
    <ellipse cx={0} cy={2} rx={40} ry={4} fill="rgba(0,0,0,.14)" />
    {[-30, 28].map((x) => <rect key={x} x={x - 1.5} y={-10} width={3} height={10} fill="#9aa3ae" />)}
    <path d="M -36 -10 L 36 -10 L 36 -15 L -22 -15 L -38 -30 L -42 -26 Z" fill="#f4f1ea" stroke={OL} strokeWidth={1.2} strokeLinejoin="round" />
    {[-26, -12, 2, 16, 30].map((x) => <rect key={x} x={x - 4} y={-15} width={8} height={5} fill={col} />)}
    <path d="M -38 -28 L -24 -15" stroke={col} strokeWidth={5} />
  </g>
);

/* inflatable flamingo pool float (origin = centre of the ring) */
export const Flamingo: React.FC<{t?: number}> = ({t = 0}) => (
  <g>
    <ellipse cx={0} cy={0} rx={34} ry={13} fill="#ff7fb8" stroke={OL} strokeWidth={1.4} />
    <ellipse cx={0} cy={-1} rx={18} ry={5.5} fill="#5fc4e8" stroke="#d65a96" strokeWidth={1.2} />
    <ellipse cx={-12} cy={-6} rx={9} ry={3} fill="#fff" opacity={0.45} />
    <path d={`M 26 -4 Q 40 -30 ${30 + Math.sin(t * 2) * 2} -52`} fill="none" stroke="#ff7fb8" strokeWidth={9} strokeLinecap="round" />
    <path d={`M 26 -4 Q 40 -30 ${30 + Math.sin(t * 2) * 2} -52`} fill="none" stroke={OL} strokeWidth={1.2} strokeLinecap="round" opacity={0.5} />
    <g transform={`translate(${30 + Math.sin(t * 2) * 2} -56)`}>
      <circle r={9} fill="#ff7fb8" stroke={OL} strokeWidth={1.4} />
      <circle cx={2} cy={-2} r={2} fill={OL} />
      <path d="M 7 -2 L 18 4 L 13 8 L 6 3 Z" fill="#1b1b22" />
      <path d="M 7 -2 L 13 1 L 6 3 Z" fill="#fff4f8" />
    </g>
  </g>
);

/* diving board, plank sticking out to the LEFT of the base (origin = base on the deck) */
export const BOARD_TIP: [number, number] = [-100, -26];
export const DivingBoard: React.FC<{flex?: number}> = ({flex = 0}) => (
  <g>
    <rect x={-14} y={-24} width={22} height={24} rx={3} fill="#9aa3ae" stroke={OL} strokeWidth={1.2} />
    <path d={`M 8 -26 L -40 -26 Q -70 ${-26 + flex * 0.5} -104 ${-26 + flex} L -104 ${-20 + flex} Q -70 ${-20 + flex * 0.5} -40 -20 L 8 -20 Z`} fill="#f4f1ea" stroke={OL} strokeWidth={1.4} strokeLinejoin="round" />
    <path d={`M 4 -23 L -100 ${-23 + flex}`} stroke="#3fa7ff" strokeWidth={1.6} />
  </g>
);

/* patio table with a drink (origin = foot) */
export const SideTable: React.FC = () => (
  <g>
    <rect x={-1.6} y={-22} width={3.2} height={22} fill="#9aa3ae" />
    <ellipse cx={0} cy={-22} rx={13} ry={4} fill="#f4f1ea" stroke={OL} strokeWidth={1} />
    <rect x={-3} y={-33} width={6} height={10} rx={1} fill="rgba(220,240,255,.9)" stroke="#9ab" strokeWidth={0.6} />
    <rect x={-2.4} y={-29} width={4.8} height={6} fill="#ffb03a" />
  </g>
);

/* round hedge bush (origin = base) */
export const Bush: React.FC<{s?: number}> = ({s = 1}) => (
  <g transform={`scale(${s})`}>
    <ellipse cx={0} cy={-18} rx={30} ry={20} fill="#3f9a4a" />
    <ellipse cx={-16} cy={-12} rx={18} ry={13} fill="#4fae5a" />
    <ellipse cx={14} cy={-26} rx={14} ry={10} fill="#5fbe6a" />
  </g>
);
