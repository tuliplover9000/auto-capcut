import React from 'react';
import {Face, FaceSvg} from '../fight/art';

// RULE LADDER art (#26 Diplomatic Immunity). Same family as Story/Fight: saturated
// flat, two-tone shading, no outlines, chibi heads that carry the emotion.
// Characters live in a 400x700 box, ground y=700, facing RIGHT (flip for left).
// Arms are shoulder -> elbow -> hand polylines so poses read in silhouette.
export const LP = {
  ink: '#1b1b22', white: '#f4f1ea', red: '#d6293a', gold: '#f2b71f', goldDark: '#c48a12', green: '#2fbf5a',
  suit: '#2b3550', suitDark: '#1e263b', suitPants: '#232a40',
  cop: '#2f5fb0', copDark: '#244a8c', copPants: '#1f2f55',
  hood: '#ff8a3a', hoodDark: '#e06a1a', jeans: '#3a5a8a',
  customs: '#8fb8e0', customsDark: '#6f98c0',
  jump: '#ff8a1f', jumpDark: '#e06a10',
  cardigan: '#9a5ad0', cardiganDark: '#7a3ab0', skirt: '#5a4a7a',
  sack: '#d8b27a', sackDark: '#b88f55', cash: '#7bc96f', cashDark: '#4f9a45',
  shield: '#6fe3ff',
};
const SKIN = ['#f1c9a5', '#e2b48c', '#d9a47c', '#a86e45', '#f3d6bd'];

type P = [number, number];
type Arm = {e: P; p: P};
const lerpP = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const lerpArm = (a: Arm, b: Arm, k: number): Arm => ({e: lerpP(a.e, b.e, k), p: lerpP(a.p, b.p, k)});

export type Kind = 'diplomat' | 'cop' | 'teen' | 'customs' | 'convict' | 'grandma' | 'kid';
export type GuyPose = {
  walk?: number;   // phase in cycles (legs + arm swing); undefined/0 = standing
  reach?: number;  // front arm straight out (grab)
  card?: number;   // front forearm up, flashing the DIPLOMAT card
  sacks?: number;  // both hands down carrying money sacks
  cuffed?: number; // both hands together in front, handcuffed
  shrug?: number;  // both hands up and out
  wave?: number;   // front hand waving above the head
  cheer?: number;  // both arms up
  cuffs?: number;  // cop: holding open handcuffs out in front
  paper?: number;  // cop: holding up a paper (WARRANT)
  sit?: boolean;   // seated: thighs forward (car seat / throne)
  look?: number;   // pupil direction
};

/** small money sack with a $; origin = the knot (where the hand grips) */
export const Sack: React.FC<{s?: number}> = ({s = 1}) => (
  <g transform={`scale(${s})`}>
    <path d="M -40 30 Q -52 92, 0 98 Q 52 92, 40 30 Q 26 14, 0 14 Q -26 14, -40 30 Z" fill={LP.sack} />
    <path d="M 10 22 Q 44 30, 40 74 Q 34 92, 4 96 Q 30 80, 26 40 Z" fill={LP.sackDark} />
    <path d="M -12 2 L -16 16 L 16 16 L 12 2 Z" fill={LP.sackDark} />
    <rect x={-18} y={12} width={36} height={8} rx={4} fill="#7a5a2a" />
    <text x={-2} y={78} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={44} fill="#5a3a18">$</text>
  </g>
);

/** the DIPLOMAT card (passport-ish); origin = bottom-left corner held by the hand */
export const IdCard: React.FC<{s?: number; void?: number}> = ({s = 1, void: vd = 0}) => (
  <g transform={`scale(${s})`}>
    <rect x={0} y={-96} width={150} height={96} rx={10} fill="#7a1f3a" />
    <rect x={8} y={-88} width={134} height={80} rx={6} fill="none" stroke={LP.gold} strokeWidth={4} />
    <circle cx={40} cy={-56} r={18} fill={LP.gold} />
    <path d="M 40 -68 L 44 -58 L 54 -58 L 46 -52 L 49 -42 L 40 -48 L 31 -42 L 34 -52 L 26 -58 L 36 -58 Z" fill="#7a1f3a" />
    <text x={98} y={-50} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={17} fill={LP.gold}>DIPLO</text>
    <text x={98} y={-30} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={17} fill={LP.gold}>MAT</text>
    {vd > 0 ? (
      <g opacity={Math.min(1, vd * 2)} transform={`rotate(-14 75 -48) scale(${1 + (1 - Math.min(1, vd * 3)) * 0.8})`} style={{transformOrigin: '75px -48px'}}>
        <rect x={-6} y={-70} width={162} height={44} rx={6} fill="none" stroke={LP.red} strokeWidth={7} />
        <text x={75} y={-37} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={30} fill={LP.red}>VOID</text>
      </g>
    ) : null}
  </g>
);

const Cuffs: React.FC<{open?: number}> = ({open = 0}) => (
  <g>
    <circle cx={-14} cy={0} r={14} fill="none" stroke="#9aa3ae" strokeWidth={7} />
    <circle cx={14 + open * 26} cy={open * 10} r={14} fill="none" stroke="#9aa3ae" strokeWidth={7} />
    <path d={`M 0 0 L ${open * 26} ${open * 10}`} stroke="#9aa3ae" strokeWidth={5} />
  </g>
);

export const Guy: React.FC<{kind: Kind; face: Face; t: number; i?: number; pose?: GuyPose; flip?: boolean; cardVoid?: number}> =
  ({kind, face, t, i = 0, pose = {}, flip = false, cardVoid = 0}) => {
  const {walk = 0, reach = 0, card = 0, sacks = 0, cuffed = 0, shrug = 0, wave = 0, cheer = 0, cuffs = 0, paper = 0, sit = false, look = 1} = pose;
  const skin = SKIN[(kind === 'diplomat' ? 0 : kind === 'cop' ? 2 : kind === 'teen' ? 1 : kind === 'customs' ? 3 : kind === 'grandma' ? 4 : i) % SKIN.length];
  const C = {
    diplomat: [LP.suit, LP.suitDark, LP.suitPants], cop: [LP.cop, LP.copDark, LP.copPants], teen: [LP.hood, LP.hoodDark, LP.jeans],
    customs: [LP.customs, LP.customsDark, LP.copPants], convict: [LP.jump, LP.jumpDark, LP.jump], grandma: [LP.cardigan, LP.cardiganDark, LP.skirt],
    kid: ['#ffd23f', '#e0b020', '#3a5a8a'],
  }[kind];
  const [coat, coatD, pants] = C;
  const ph = walk * Math.PI * 2;
  const leg = walk ? Math.sin(ph) * 22 : 0;
  const swing = walk ? Math.sin(ph) : 0;
  const bob = walk ? -Math.abs(Math.cos(ph)) * 10 : Math.sin(t * 2.4 + i) * 2;
  const SF: P = [262, 330];
  const SB: P = [138, 330];
  let F: Arm = {e: [272 + swing * 26, 420], p: [270 + swing * 50, 500]};
  F = lerpArm(F, {e: [330, 340], p: [400, 330]}, reach);
  F = lerpArm(F, {e: [300, 420], p: [340, 330]}, card);
  F = lerpArm(F, {e: [290, 420], p: [300, 510]}, sacks);
  F = lerpArm(F, {e: [292, 420], p: [236, 456]}, cuffed);
  F = lerpArm(F, {e: [330, 300], p: [370, 250]}, shrug);
  F = lerpArm(F, {e: [320, 240], p: [330 + Math.sin(t * 9 + i) * 24, 130]}, wave);
  F = lerpArm(F, {e: [300, 230], p: [320, 120 + Math.sin(t * 8 + i) * 10]}, cheer);
  F = lerpArm(F, {e: [320, 380], p: [390, 370]}, cuffs);
  F = lerpArm(F, {e: [320, 300], p: [360, 210]}, paper);
  let B: Arm = {e: [128 - swing * 26, 420], p: [130 - swing * 50, 500]};
  B = lerpArm(B, {e: [110, 420], p: [100, 510]}, sacks);
  B = lerpArm(B, {e: [150, 440], p: [214, 462]}, cuffed);
  B = lerpArm(B, {e: [70, 300], p: [30, 250]}, shrug);
  B = lerpArm(B, {e: [100, 230], p: [80, 120 + Math.cos(t * 8 + i) * 10]}, cheer);
  const sleeve = kind === 'cop' || kind === 'customs' ? coat : coatD;
  const arm = (a: Arm, s: P, col: string) => (
    <g>
      <path d={`M ${s[0]} ${s[1]} L ${a.e[0]} ${a.e[1]} L ${a.p[0]} ${a.p[1]}`} fill="none" stroke={col} strokeWidth={44} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={a.p[0]} cy={a.p[1]} r={22} fill={skin} />
    </g>
  );
  const shoe = kind === 'teen' ? LP.white : LP.ink;
  const legs = sit ? (
    <g>
      <path d="M 170 510 L 300 520 L 300 640" fill="none" stroke={pants} strokeWidth={50} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 220 500 L 330 510 L 330 640" fill="none" stroke={pants} strokeWidth={50} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />
      <ellipse cx={318} cy={666} rx={40} ry={16} fill={shoe} />
    </g>
  ) : (
    <>
      <g transform={`rotate(${leg} 176 520)`}>
        <rect x={152} y={500} width={48} height={170} rx={20} fill={pants} />
        <ellipse cx={186} cy={686} rx={40} ry={15} fill={shoe} />
      </g>
      <g transform={`rotate(${-leg} 224 520)`}>
        <rect x={200} y={500} width={48} height={170} rx={20} fill={pants} />
        <ellipse cx={234} cy={686} rx={40} ry={15} fill={shoe} />
      </g>
    </>
  );
  const hair = kind === 'grandma' ? '#d8d4cc' : kind === 'diplomat' ? '#2a1d16' : kind === 'teen' ? '#5a3a24' : kind === 'kid' ? '#c98f3a' : '#1b1b22';
  return (
    <g transform={`${flip ? 'translate(400 0) scale(-1 1)' : ''} translate(0 ${bob})`}>
      {!sit ? <ellipse cx={200} cy={700 - bob} rx={110} ry={16} fill="rgba(0,0,0,.18)" /> : null}
      {arm(B, SB, sleeve)}
      {legs}
      {/* torso */}
      {kind === 'grandma' ? (
        <path d="M 130 318 Q 200 296, 270 318 L 296 560 Q 200 580, 104 560 Z" fill={coat} />
      ) : (
        <path d="M 130 318 Q 200 296, 270 318 L 280 520 Q 200 534, 120 520 Z" fill={coat} />
      )}
      {kind === 'diplomat' ? (
        <>
          <path d="M 170 312 L 200 410 L 230 312 Z" fill={LP.white} />
          <path d="M 192 330 L 208 330 L 214 400 L 200 420 L 186 400 Z" fill={LP.red} />
          <path d="M 160 314 L 196 420 L 172 420 Z M 240 314 L 204 420 L 228 420 Z" fill={coatD} />
          <path d="M 236 360 L 244 374 L 258 374 L 247 383 L 251 397 L 236 389 L 221 397 L 225 383 L 214 374 L 228 374 Z" fill={LP.gold} />
          {/* a sash, the diplomat tell */}
          <path d="M 140 330 L 270 480 L 270 512 L 132 356 Z" fill={LP.gold} opacity={0.95} />
        </>
      ) : null}
      {kind === 'cop' ? (
        <>
          <rect x={124} y={460} width={152} height={18} fill={LP.ink} />
          <path d="M 230 360 L 240 380 L 262 382 L 246 396 L 252 418 L 230 406 L 208 418 L 214 396 L 198 382 L 220 380 Z" fill={LP.gold} />
          <rect x={196} y={320} width={8} height={150} fill={coatD} />
        </>
      ) : null}
      {kind === 'customs' ? (
        <>
          <rect x={124} y={460} width={152} height={18} fill={LP.ink} />
          <rect x={218} y={360} width={40} height={30} rx={4} fill={LP.white} />
          <rect x={224} y={368} width={28} height={5} fill={LP.ink} /><rect x={224} y={378} width={18} height={5} fill={LP.ink} />
        </>
      ) : null}
      {kind === 'teen' ? <path d="M 150 330 Q 200 360, 250 330 L 250 380 Q 200 400, 150 380 Z" fill={coatD} /> : null}
      {kind === 'convict' ? (
        <>
          <rect x={210} y={370} width={56} height={30} rx={4} fill={LP.white} />
          <text x={238} y={393} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={20} fill={LP.ink}>1997</text>
        </>
      ) : null}
      <rect x={182} y={270} width={36} height={40} fill={skin} />
      <circle cx={200} cy={200} r={88} fill={skin} />
      {/* hair / hats */}
      {kind === 'grandma' ? (
        <>
          <path d="M 112 200 Q 104 120, 200 108 Q 296 120, 288 200 Q 270 150, 200 146 Q 130 150, 112 200 Z" fill={hair} />
          <circle cx={200} cy={100} r={34} fill={hair} />
          <circle cx={172} cy={206} r={24} fill="none" stroke={LP.ink} strokeWidth={5} />
          <circle cx={236} cy={206} r={24} fill="none" stroke={LP.ink} strokeWidth={5} />
        </>
      ) : kind === 'cop' || kind === 'customs' ? (
        <>
          <path d="M 116 186 Q 116 130, 200 122 Q 284 130, 284 186 Z" fill={hair} />
          <path d="M 108 150 Q 200 64, 292 150 L 292 160 L 108 160 Z" fill={kind === 'cop' ? LP.copPants : LP.suit} />
          <path d="M 200 160 L 312 160 Q 318 176, 300 178 L 200 172 Z" fill={LP.ink} />
          <rect x={108} y={146} width={184} height={16} fill={LP.ink} />
          <circle cx={200} cy={124} r={14} fill={LP.gold} />
        </>
      ) : kind === 'teen' ? (
        <>
          <path d="M 116 186 Q 116 120, 200 112 Q 284 120, 284 186 Q 262 150, 200 146 Q 138 150, 116 186 Z" fill={hair} />
          <path d="M 112 158 Q 200 76, 288 158 Z" fill={LP.red} />
          <path d="M 112 158 L 70 166 Q 66 154, 112 148 Z" fill={LP.red} />
        </>
      ) : kind === 'convict' || kind === 'diplomat' ? (
        <>
          <path d="M 114 190 Q 110 118, 200 108 Q 290 118, 286 190 Q 268 146, 210 140 Q 250 130, 240 124 Q 170 140, 114 190 Z" fill={hair} />
          <path d="M 170 262 Q 206 248, 244 262 Q 206 270, 170 262 Z" fill={hair} />
        </>
      ) : (
        <path d="M 116 186 Q 116 120, 200 112 Q 284 120, 284 186 Q 262 150, 200 146 Q 138 150, 116 186 Z" fill={hair} />
      )}
      <FaceSvg cx={206} cy={210} s={1.15} face={face} look={look} blink={Math.floor(t * 10 + i * 7) % 39 === 38} />
      {kind === 'teen' ? (
        <g>
          <rect x={150} y={186} width={54} height={30} rx={10} fill={LP.ink} />
          <rect x={214} y={186} width={54} height={30} rx={10} fill={LP.ink} />
          <rect x={200} y={194} width={18} height={6} fill={LP.ink} />
        </g>
      ) : null}
      {/* front arm + what it holds */}
      {sacks > 0.5 ? <g transform={`translate(${B.p[0]} ${B.p[1] + 4})`}><Sack s={1.05} /></g> : null}
      {arm(F, SF, sleeve)}
      {sacks > 0.5 ? <g transform={`translate(${F.p[0]} ${F.p[1] + 4})`}><Sack s={1.05} /></g> : null}
      {card > 0.5 ? <g transform={`translate(${F.p[0] - 20} ${F.p[1] + 6}) rotate(-8)`}><IdCard s={1.1} void={cardVoid} /></g> : null}
      {cuffs > 0.5 ? <g transform={`translate(${F.p[0] + 18} ${F.p[1]})`}><Cuffs open={1} /></g> : null}
      {cuffed > 0.5 ? <g transform={`translate(225 460)`}><Cuffs open={0} /></g> : null}
      {paper > 0.5 ? (
        <g transform={`translate(${F.p[0] - 10} ${F.p[1] - 140}) rotate(6)${flip ? ' translate(120 0) scale(-1 1)' : ''}`}>
          <rect x={0} y={0} width={120} height={150} rx={4} fill={LP.white} />
          <text x={60} y={36} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={20} fill={LP.red}>WARRANT</text>
          {[0, 1, 2, 3, 4].map((k) => <rect key={k} x={16} y={56 + k * 16} width={k === 4 ? 50 : 88} height={6} fill="#b9b2a4" />)}
        </g>
      ) : null}
    </g>
  );
};

/* ── the immunity force field: a glassy bubble. k 0..1 = pop-in; brk 0..1 = shatter ── */
export const Bubble: React.FC<{rx: number; ry: number; k: number; brk?: number; t: number}> = ({rx, ry, k, brk = 0, t}) => {
  if (k <= 0) return null;
  const sc = k < 1 ? 0.4 + 0.6 * k + Math.sin(k * Math.PI) * 0.18 : 1;
  if (brk > 0) {
    return (
      <g opacity={1 - brk}>
        {Array.from({length: 14}).map((_, j) => {
          const a = (j / 14) * Math.PI * 2;
          const d = brk * 260;
          return <path key={j} d="M 0 -26 L 22 10 L -18 18 Z" fill={LP.shield} stroke="#ffffff" strokeWidth={4}
            transform={`translate(${Math.cos(a) * (rx * 0.9 + d)} ${Math.sin(a) * (ry * 0.9 + d) + brk * brk * 300}) rotate(${j * 47 + brk * 400})`} opacity={0.85} />;
        })}
      </g>
    );
  }
  return (
    <g transform={`scale(${sc})`}>
      <ellipse cx={0} cy={0} rx={rx} ry={ry} fill={LP.shield} opacity={0.22 + 0.05 * Math.sin(t * 6)} />
      <ellipse cx={0} cy={0} rx={rx} ry={ry} fill="none" stroke={LP.shield} strokeWidth={12} />
      <ellipse cx={0} cy={0} rx={rx - 10} ry={ry - 10} fill="none" stroke="#ffffff" strokeWidth={4} opacity={0.7} />
      <path d={`M ${-rx * 0.62} ${-ry * 0.45} Q ${-rx * 0.35} ${-ry * 0.82}, ${rx * 0.05} ${-ry * 0.86}`} fill="none" stroke="#ffffff" strokeWidth={16} strokeLinecap="round" opacity={0.75} />
    </g>
  );
};

/* ── buildings & props (world coords given by the caller's translate) ── */
/** bank facade, 760 wide, base at y=0 */
export const Bank: React.FC = () => (
  <g>
    <rect x={-380} y={-560} width={760} height={560} fill="#e9e1cf" />
    <path d="M -420 -560 L 0 -760 L 420 -560 Z" fill="#d8ccb2" />
    <path d="M -360 -580 L 0 -740 L 360 -580 Z" fill="#e9e1cf" />
    <rect x={-420} y={-580} width={840} height={36} fill="#c9bb9c" />
    <text x={0} y={-612} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={66} fill="#8a7a54" letterSpacing={14}>BANK</text>
    {[-300, -180, 180, 300].map((x) => (
      <g key={x}>
        <rect x={x - 30} y={-540} width={60} height={510} fill="#f6f1e6" />
        {[-14, 0, 14].map((d) => <rect key={d} x={x + d - 3} y={-530} width={6} height={490} fill="#ddd2bb" />)}
        <rect x={x - 40} y={-40} width={80} height={40} fill="#c9bb9c" />
      </g>
    ))}
    <rect x={-110} y={-340} width={220} height={340} rx={6} fill="#5a3a24" />
    <rect x={-96} y={-326} width={92} height={326} fill="#3a2414" />
    <rect x={4} y={-326} width={92} height={326} fill="#3a2414" />
    <rect x={-440} y={-10} width={880} height={20} fill="#b8aa8a" />
  </g>
);

/** red getaway convertible, 560 wide, wheel bottoms at y=0, nose to the RIGHT */
export const Getaway: React.FC<{t: number; spin?: number}> = ({t, spin = 0}) => (
  <g>
    <ellipse cx={0} cy={4} rx={300} ry={22} fill="rgba(0,0,0,.2)" />
    <path d="M -280 -60 L -270 -150 Q -262 -176, -220 -180 L 200 -184 Q 250 -182, 272 -150 L 290 -60 Z" fill="#d6293a" />
    <path d="M -280 -60 L 290 -60 L 286 -30 L -276 -30 Z" fill="#a81c2c" />
    <path d="M 60 -184 L 120 -270 L 136 -266 L 90 -184 Z" fill="#bfe6f5" opacity={0.85} />
    <rect x={262} y={-140} width={26} height={22} rx={6} fill="#fff3a0" />
    <rect x={-284} y={-140} width={20} height={20} rx={5} fill="#ff6a6a" />
    {[-170, 170].map((x) => (
      <g key={x} transform={`rotate(${spin * 360} ${x} -40)`}>
        <circle cx={x} cy={-40} r={58} fill="#22232a" />
        <circle cx={x} cy={-40} r={26} fill="#c9ccd4" />
        <rect x={x - 4} y={-70} width={8} height={60} fill="#8a8f9c" />
      </g>
    ))}
    {spin > 0 ? [0, 1, 2].map((k) => <rect key={k} x={-360 - k * 60} y={-120 + k * 30} width={70 - k * 14} height={10} rx={5} fill="#ffffff" opacity={0.6 - k * 0.15} />) : null}
    <rect x={-290} y={-196} width={20} height={4} fill="#a81c2c" opacity={Math.abs(Math.sin(t))} />
  </g>
);

/** suburban house with a (fictional) flag, 640 wide, base y=0; door centre at x=0 */
export const House: React.FC<{t: number; door?: number; flag?: number}> = ({t, door = 0, flag = 0}) => {
  const w = Math.sin(t * 5) * 8;
  return (
    <g>
      <rect x={-320} y={-420} width={640} height={420} fill="#f2d7a8" />
      <path d="M -370 -400 L 0 -640 L 370 -400 Z" fill="#b5483a" />
      <rect x={-260} y={-330} width={140} height={120} fill="#a8d8ff" stroke={LP.white} strokeWidth={14} />
      <rect x={120} y={-330} width={140} height={120} fill="#a8d8ff" stroke={LP.white} strokeWidth={14} />
      <rect x={-72} y={-260} width={144} height={260} fill="#6a3a24" />
      {/* the door swings shut: door = 0 open (dark gap), 1 shut */}
      <rect x={-72} y={-260} width={144} height={260} fill="#2a1a12" opacity={1 - door} />
      <rect x={-72} y={-260} width={144 * door} height={260} fill="#8a4a2a" />
      {door > 0.9 ? <circle cx={50} cy={-130} r={9} fill={LP.gold} /> : null}
      <rect x={-340} y={-10} width={680} height={20} fill="#d6c2a0" />
      {/* flagpole on the right */}
      <rect x={350} y={-620} width={10} height={620} fill="#8a8f9c" />
      <g transform={`translate(360 ${-610}) scale(${1 + flag * 0.6})`}>
        <path d={`M 0 0 Q 70 ${w}, 140 ${4 + w * 0.5} L 140 ${84 + w * 0.5} Q 70 ${80 + w}, 0 84 Z`} fill="#7a3ab0" />
        <path d={`M 0 28 Q 70 ${28 + w}, 140 ${32 + w * 0.5} L 140 ${56 + w * 0.5} Q 70 ${52 + w}, 0 56 Z`} fill={LP.gold} />
        <circle cx={46} cy={42 + w * 0.5} r={11} fill={LP.white} />
      </g>
    </g>
  );
};

/** the diplomatic bag: canvas pouch with a red wax seal; origin = bottom centre */
export const DipBag: React.FC<{glow?: number; bulge?: number}> = ({glow = 0, bulge = 0}) => (
  <g>
    <ellipse cx={0} cy={0} rx={130} ry={14} fill="rgba(0,0,0,.18)" />
    <path d={`M -120 0 Q ${-140 - bulge * 20} -130, -100 -200 L 100 -200 Q ${140 + bulge * 20} -130, 120 0 Z`} fill="#e3d6b4" />
    <path d={`M 40 -196 Q ${130 + bulge * 20} -130, 116 0 L 60 0 Q 90 -110, 30 -196 Z`} fill="#cdbd96" />
    <path d="M -100 -200 Q 0 -240, 100 -200 L 70 -226 Q 0 -250, -70 -226 Z" fill="#cdbd96" />
    {/* cash poking out */}
    {[-50, -10, 30].map((x, k) => <rect key={x} x={x} y={-246 - k * 6} width={44} height={40} rx={3} fill={LP.cash} stroke={LP.cashDark} strokeWidth={3} transform={`rotate(${k * 10 - 12} ${x + 22} -226)`} />)}
    <rect x={-14} y={-232} width={28} height={36} rx={6} fill="#7a5a2a" />
    <text x={0} y={-104} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={24} fill="#5a4a2a">DIPLOMATIC</text>
    <text x={0} y={-72} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={24} fill="#5a4a2a">BAG</text>
    {glow > 0 ? <circle cx={0} cy={-158} r={34 + glow * 30} fill={LP.gold} opacity={0.5 * (1 - glow * 0.5)} /> : null}
    <circle cx={0} cy={-158} r={26} fill={LP.red} />
    <circle cx={0} cy={-158} r={16} fill="#a81c2c" />
    <path d="M -8 -164 L 8 -164 L 8 -150 L -8 -150 Z M -5 -164 Q -5 -176, 0 -176 Q 5 -176, 5 -164" fill={LP.gold} stroke={LP.gold} strokeWidth={2} />
  </g>
);

/** airport customs desk with a short conveyor; origin = floor under the desk front-left */
export const Customs: React.FC<{t: number; roll?: number}> = ({t, roll = 0}) => (
  <g>
    <rect x={0} y={-180} width={700} height={180} fill="#8a96a8" />
    <rect x={0} y={-196} width={700} height={22} rx={8} fill="#5a6476" />
    {Array.from({length: 18}).map((_, k) => <rect key={k} x={((k * 40 + roll * 40) % 720) - 10} y={-194} width={6} height={18} fill="#3a4250" />)}
    <rect x={430} y={-560} width={240} height={380} rx={14} fill="#6a7486" />
    <rect x={460} y={-470} width={180} height={200} fill="#22232a" />
    <rect x={470} y={-460} width={160} height={180} fill="#2a4a6a" opacity={0.6 + 0.2 * Math.sin(t * 6)} />
    <rect x={450} y={-540} width={200} height={50} rx={8} fill={LP.gold} />
    <text x={550} y={-504} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={30} fill={LP.ink}>CUSTOMS</text>
  </g>
);

/** sniffer dog (sits, barks) ~ 260 wide, feet at y=0, facing LEFT */
export const Sniffer: React.FC<{t: number; bark?: number}> = ({t, bark = 0}) => {
  const wag = Math.sin(t * 14) * 14;
  const jaw = bark > 0 ? Math.abs(Math.sin(bark * Math.PI * 4)) * 14 : 0;
  return (
    <g>
      <ellipse cx={0} cy={0} rx={120} ry={12} fill="rgba(0,0,0,.18)" />
      <path d={`M 90 -110 Q ${130 + wag} -150, ${120 + wag} -180`} fill="none" stroke="#3a2a1a" strokeWidth={14} strokeLinecap="round" />
      <ellipse cx={30} cy={-90} rx={95} ry={60} fill="#3a2a1a" />
      <ellipse cx={50} cy={-110} rx={60} ry={38} fill="#c98f3a" />
      {[-50, -10, 60, 90].map((x) => <rect key={x} x={x - 12} y={-60} width={24} height={60} rx={10} fill="#3a2a1a" />)}
      <g transform={`rotate(${-bark * 8} -60 -140)`}>
        <ellipse cx={-80} cy={-150} rx={54} ry={44} fill="#c98f3a" />
        <ellipse cx={-130} cy={-138} rx={30} ry={20} fill="#d8a45a" />
        <circle cx={-158} cy={-146} r={10} fill={LP.ink} />
        <path d="M -50 -186 Q -30 -150, -48 -120 Q -70 -150, -50 -186 Z" fill="#3a2a1a" />
        <circle cx={-96} cy={-166} r={7} fill={LP.ink} />
        <path d={`M -150 -126 Q -130 ${-120 + jaw}, -108 -126`} fill="none" stroke={LP.ink} strokeWidth={5} strokeLinecap="round" />
      </g>
      <rect x={-48} y={-118} width={40} height={14} rx={6} fill={LP.red} />
    </g>
  );
};

/** throne made of money sacks, base y=0, seat at y=-260 */
export const Throne: React.FC = () => (
  <g>
    <ellipse cx={0} cy={4} rx={300} ry={24} fill="rgba(0,0,0,.2)" />
    <path d="M -170 -260 L -150 -620 Q 0 -700, 150 -620 L 170 -260 Z" fill="#c8a040" />
    <path d="M -130 -300 L -116 -590 Q 0 -650, 116 -590 L 130 -300 Z" fill="#7a1f3a" />
    {[[-200, 0], [-80, 0], [40, 0], [160, 0], [-140, -110], [-20, -110], [100, -110], [-180, -210], [140, -210]].map(([x, y], k) => (
      <g key={k} transform={`translate(${x + 40} ${y - 108})`}><Sack s={1.25} /></g>
    ))}
    {[-220, 220].map((x) => <circle key={x} cx={x * 0.78} cy={-640} r={26} fill={LP.gold} />)}
  </g>
);

/** prison bars + back wall slab; drawn across the whole width, base y=0. drop 0..1 slides the bars down */
export const Bars: React.FC<{drop: number}> = ({drop}) => (
  <g transform={`translate(0 ${(1 - drop) * -1400})`}>
    <rect x={-20} y={-1120} width={1120} height={40} fill="#5a6070" />
    {Array.from({length: 9}).map((_, k) => <rect key={k} x={60 + k * 120} y={-1100} width={26} height={1100} rx={10} fill="#7a8292" />)}
    <rect x={-20} y={-560} width={1120} height={30} fill="#5a6070" />
  </g>
);
