import React from 'react';

// Animal-chess tokens: a team-coloured disc with a flat, rounded animal face and
// a rank badge. Everything is drawn around (0,0) at radius ~56 (scale with `s`).
export type Animal = 'elephant' | 'lion' | 'cat' | 'rat';
export const RANK: Record<Animal, number> = {elephant: 8, lion: 7, cat: 2, rat: 1};
export const BLUE = '#2f6fd6';
export const RED = '#d8343f';
const INK = '#1b1b22';
const CREAM = '#fff8e8';

const Eyes: React.FC<{y: number; dx: number; r?: number}> = ({y, dx, r = 4.2}) => (
  <>
    {[-dx, dx].map((x) => (
      <g key={x}>
        <circle cx={x} cy={y} r={r} fill={INK} />
        <circle cx={x + r * 0.35} cy={y - r * 0.35} r={r * 0.38} fill="#fff" />
      </g>
    ))}
  </>
);

const Elephant: React.FC = () => (
  <g>
    {[-1, 1].map((k) => (
      <g key={k}>
        <ellipse cx={k * 27} cy={-4} rx={19} ry={25} fill="#93a3b8" stroke={INK} strokeWidth={3} />
        <ellipse cx={k * 29} cy={-3} rx={11} ry={16} fill="#e7b6c6" />
      </g>
    ))}
    <circle cx={0} cy={-6} r={24} fill="#a9b7c9" stroke={INK} strokeWidth={3} />
    <path d="M -9 6 Q -10 26 2 34 Q 10 38 13 31" fill="none" stroke={INK} strokeWidth={14} strokeLinecap="round" />
    <path d="M -9 6 Q -10 26 2 34 Q 10 38 13 31" fill="none" stroke="#a9b7c9" strokeWidth={8} strokeLinecap="round" />
    <path d="M -15 8 Q -19 16 -14 21" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
    <path d="M 7 8 Q 12 15 9 20" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
    <Eyes y={-10} dx={10} />
  </g>
);

const Lion: React.FC = () => (
  <g>
    {Array.from({length: 14}).map((_, j) => {
      const a = (j / 14) * Math.PI * 2;
      return <circle key={j} cx={Math.cos(a) * 29} cy={Math.sin(a) * 29 - 2} r={11} fill="#b8561c" stroke={INK} strokeWidth={2.5} />;
    })}
    <circle cx={0} cy={-2} r={28} fill="#b8561c" />
    {[-1, 1].map((k) => <circle key={k} cx={k * 16} cy={-20} r={7} fill="#f2b24a" stroke={INK} strokeWidth={2.5} />)}
    <circle cx={0} cy={-1} r={22} fill="#f2b24a" stroke={INK} strokeWidth={3} />
    <ellipse cx={0} cy={9} rx={12} ry={8} fill="#fde3ad" />
    <path d="M -5 4 L 5 4 L 0 10 Z" fill="#6b3a1a" />
    <path d="M 0 10 L 0 14 M -6 16 Q 0 19 6 16" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
    <Eyes y={-6} dx={8.5} r={3.8} />
  </g>
);

const Cat: React.FC = () => (
  <g>
    {[-1, 1].map((k) => (
      <g key={k}>
        <path d={`M ${k * 8} -18 L ${k * 21} -36 L ${k * 25} -8 Z`} fill="#c3c8d6" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        <path d={`M ${k * 11} -18 L ${k * 20} -30 L ${k * 22} -12 Z`} fill="#f2a7b8" />
      </g>
    ))}
    <ellipse cx={0} cy={0} rx={26} ry={23} fill="#c3c8d6" stroke={INK} strokeWidth={3} />
    <path d="M -6 -22 L -4 -14 M 0 -23 L 0 -15 M 6 -22 L 4 -14" stroke="#8d93a6" strokeWidth={3} strokeLinecap="round" />
    <path d="M -4 5 L 4 5 L 0 9 Z" fill="#e8758f" />
    <path d="M 0 9 Q -5 14 -9 11 M 0 9 Q 5 14 9 11" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
    <path d="M -12 6 L -30 2 M -12 10 L -30 12 M 12 6 L 30 2 M 12 10 L 30 12" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
    <ellipse cx={-9} cy={-4} rx={4} ry={5} fill="#3a8a3a" />
    <ellipse cx={9} cy={-4} rx={4} ry={5} fill="#3a8a3a" />
    <ellipse cx={-9} cy={-4} rx={1.6} ry={4} fill={INK} />
    <ellipse cx={9} cy={-4} rx={1.6} ry={4} fill={INK} />
  </g>
);

const Rat: React.FC = () => (
  <g>
    {[-1, 1].map((k) => (
      <g key={k}>
        <circle cx={k * 19} cy={-20} r={14} fill="#9b8670" stroke={INK} strokeWidth={3} />
        <circle cx={k * 19} cy={-20} r={8} fill="#f2a7b8" />
      </g>
    ))}
    <path d="M -21 -8 Q -22 -26 0 -26 Q 22 -26 21 -8 Q 18 12 0 26 Q -18 12 -21 -8 Z" fill="#9b8670" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
    <circle cx={0} cy={25} r={5} fill="#e8758f" stroke={INK} strokeWidth={2} />
    <rect x={-4} y={29} width={8} height={7} rx={1.5} fill="#fff" stroke={INK} strokeWidth={1.8} />
    <path d="M -6 18 L -26 13 M -6 21 L -26 23 M 6 18 L 26 13 M 6 21 L 26 23" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
    <Eyes y={-6} dx={8} r={3.6} />
  </g>
);

const FACE: Record<Animal, React.FC> = {elephant: Elephant, lion: Lion, cat: Cat, rat: Rat};

export const Badge: React.FC<{n: number | string; col: string; x: number; y: number; k?: number}> = ({n, col, x, y, k = 1}) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <circle r={17} fill={col} stroke={INK} strokeWidth={3.5} />
    <text y={8} textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight={900} fontSize={22} fill="#fff">{n}</text>
  </g>
);

/** A token. `rank` overrides the printed badge (e.g. 0 once on a trap). */
export const Piece: React.FC<{a: Animal; team: 'blue' | 'red'; x: number; y: number; s?: number; rank?: number | string; badgeK?: number; badgeCol?: string; tilt?: number; op?: number}> = ({a, team, x, y, s = 1, rank, badgeK = 1, badgeCol, tilt = 0, op = 1}) => {
  const F = FACE[a];
  const col = team === 'blue' ? BLUE : RED;
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`} opacity={op}>
      <ellipse cx={0} cy={9} rx={54} ry={50} fill="rgba(0,0,0,.28)" />
      <circle r={54} fill={col} stroke={INK} strokeWidth={4} />
      <circle r={45} fill={CREAM} />
      <g transform="scale(1.02)"><F /></g>
      <Badge n={rank ?? RANK[a]} col={badgeCol ?? (team === 'blue' ? '#163f8a' : '#8a1620')} x={36} y={36} k={badgeK} />
    </g>
  );
};

/* ───────────── board ───────────── */
export const CELL = 105;
export const COLS = 7;
export const ROWS = 6; // the top 6 of the real 9 rows: red den + traps, then the river
export const isWater = (c: number, r: number) => r >= 3 && r <= 5 && (c === 1 || c === 2 || c === 4 || c === 5);
export const RED_TRAPS: Array<[number, number]> = [[2, 0], [4, 0], [3, 1]];
export const RED_DEN: [number, number] = [3, 0];
export const isTrap = (c: number, r: number) => RED_TRAPS.some(([a, b]) => a === c && b === r);

export const TrapTile: React.FC<{x: number; y: number; size: number; glow?: number}> = ({x, y, size, glow = 0}) => {
  // a bear-trap jaw: orange plate with white teeth on all four edges, so it still
  // reads when a piece stands in the middle of it
  const n = 4;
  const w = (size - 12) / n;
  const h = size * 0.17;
  const teeth: string[] = [];
  for (let k = 0; k < n; k++) {
    const a0 = 6 + k * w;
    teeth.push(`M ${a0} 6 L ${a0 + w / 2} ${6 + h} L ${a0 + w} 6 Z`);
    teeth.push(`M ${a0} ${size - 6} L ${a0 + w / 2} ${size - 6 - h} L ${a0 + w} ${size - 6} Z`);
    teeth.push(`M 6 ${a0} L ${6 + h} ${a0 + w / 2} L 6 ${a0 + w} Z`);
    teeth.push(`M ${size - 6} ${a0} L ${size - 6 - h} ${a0 + w / 2} L ${size - 6} ${a0 + w} Z`);
  }
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={2} y={2} width={size - 4} height={size - 4} rx={8} fill="#f0622e" stroke="#7a1f0c" strokeWidth={5} />
      <path d={teeth.join(' ')} fill="#fff6e0" stroke="#7a1f0c" strokeWidth={2.5} strokeLinejoin="round" />
      <text x={size / 2} y={size / 2 + size * 0.07} textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight={900} fontSize={size * 0.19} fill="#fff6e0" stroke="#7a1f0c" strokeWidth={size * 0.02} paintOrder="stroke">TRAP</text>
      {glow > 0 ? <rect x={-6} y={-6} width={size + 12} height={size + 12} rx={14} fill="none" stroke="#ffd23f" strokeWidth={10} opacity={glow} /> : null}
    </g>
  );
};

export const Board: React.FC<{x0: number; y0: number; t: number; trapGlow?: number}> = ({x0, y0, t, trapGlow = 0}) => {
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = x0 + c * CELL;
      const y = y0 + r * CELL;
      if (isWater(c, r)) {
        cells.push(<rect key={`w${c}${r}`} x={x} y={y} width={CELL} height={CELL} fill="#46a9e3" />);
        // gentle ripples
        for (let j = 0; j < 2; j++) {
          const ph = (t * 0.6 + j * 0.5 + (c + r) * 0.21) % 1;
          cells.push(<path key={`rp${c}${r}${j}`} d={`M ${x + 22} ${y + 34 + j * 50 + ph * 10} q 19 -10 38 0 t 38 0`} fill="none" stroke="#bfe6fb" strokeWidth={4} strokeLinecap="round" opacity={0.75} />);
        }
      } else {
        cells.push(<rect key={`l${c}${r}`} x={x} y={y} width={CELL} height={CELL} fill={(c + r) % 2 ? '#93d46c' : '#86c862'} />);
      }
    }
  }
  const [dc, dr] = RED_DEN;
  return (
    <g>
      <rect x={x0 - 18} y={y0 - 18} width={COLS * CELL + 36} height={ROWS * CELL + 36} rx={22} fill="#7a4f2a" stroke={INK} strokeWidth={6} />
      {cells}
      {/* grid */}
      {Array.from({length: COLS + 1}).map((_, c) => <rect key={`gx${c}`} x={x0 + c * CELL - 1.5} y={y0} width={3} height={ROWS * CELL} fill="#5c8f3e" opacity={0.55} />)}
      {Array.from({length: ROWS + 1}).map((_, r) => <rect key={`gy${r}`} x={x0} y={y0 + r * CELL - 1.5} width={COLS * CELL} height={3} fill="#5c8f3e" opacity={0.55} />)}
      {RED_TRAPS.map(([c, r]) => <TrapTile key={`t${c}${r}`} x={x0 + c * CELL} y={y0 + r * CELL} size={CELL} glow={c === 4 && r === 0 ? trapGlow : 0} />)}
      {/* red den */}
      <g transform={`translate(${x0 + dc * CELL} ${y0 + dr * CELL})`}>
        <rect x={4} y={4} width={CELL - 8} height={CELL - 8} rx={10} fill="#f1cf6a" stroke="#8a6a12" strokeWidth={4} />
        <path d={`M ${CELL * 0.22} ${CELL * 0.82} L ${CELL * 0.22} ${CELL * 0.5} L ${CELL / 2} ${CELL * 0.28} L ${CELL * 0.78} ${CELL * 0.5} L ${CELL * 0.78} ${CELL * 0.82} Z`} fill="#8a6a12" />
        <rect x={CELL * 0.42} y={CELL * 0.6} width={CELL * 0.16} height={CELL * 0.22} rx={4} fill="#3a2a08" />
        <path d={`M ${CELL * 0.5} ${CELL * 0.28} L ${CELL * 0.5} ${CELL * 0.08} L ${CELL * 0.72} ${CELL * 0.14} L ${CELL * 0.5} ${CELL * 0.2}`} fill={RED} stroke="#8a1620" strokeWidth={2} />
      </g>
    </g>
  );
};
