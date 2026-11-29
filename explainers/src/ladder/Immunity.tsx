import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Shock, Slam, Spark} from '../fight/Fight';
import {camAt, Shot} from '../fight/camera';
import {captions, FightEpisode, Timing} from '../fight/timeline';
import {Face} from '../fight/art';
import {FPS, STEvent, StoryEpisode, at, buildPlan, lineAt} from '../story/timeline';
import {Bank, Bars, Bubble, Customs, DipBag, Getaway, Guy, GuyPose, House, Kind, LP, Sniffer, Throne} from './art';

// RULE LADDER #1 (#26): DIPLOMATIC IMMUNITY. A surprising real rule, then four
// "but what if" rungs. At each rung the viewer PICKS yes/no while a countdown
// ticks (the task), then the answer slams. Three NOs train "he's untouchable";
// the last rung flips to YES (the decoy). Story-engine skeleton: one scene per
// beat, whip pans between scenes, 2-word captions, a progress card on top.
const heavy = loadMontserrat('normal', {weights: ['800', '900'], subsets: ['latin']}).fontFamily;

const W = 1080;
const GROUND = 1490;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const win = (s: number, t0: number, dur: number) => s >= t0 && s < t0 + dur;
const pop = (s: number, t0: number, d = 0.35) => (s < t0 ? 0 : 1 + 0.25 * Math.sin(clamp01((s - t0) / d) * Math.PI) * (1 - clamp01((s - t0) / d)));
const since = (s: number, t0: number, d: number) => clamp01((s - t0) / d);

/* a 400x700 character box positioned by its feet */
const Fig: React.FC<{x: number; y: number; w: number; rot?: number; children: React.ReactNode}> = ({x, y, w, rot = 0, children}) => {
  const h = w * 1.75;
  return (
    <svg width={w} height={h} viewBox="0 0 400 700" style={{position: 'absolute', left: x - w / 2, top: y - h, overflow: 'visible', transform: `rotate(${rot}deg)`, transformOrigin: '50% 100%'}}>{children}</svg>
  );
};
const G: React.FC<{x: number; y: number; s?: number; children: React.ReactNode}> = ({x, y, s = 1, children}) => (
  <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}><g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g></svg>
);
const Man: React.FC<{kind: Kind; x: number; y?: number; w?: number; face: Face; s: number; pose?: GuyPose; flip?: boolean; rot?: number; i?: number; cardVoid?: number}> =
  ({kind, x, y = GROUND + 10, w = 300, face, s, pose, flip, rot, i, cardVoid}) => (
    <Fig x={x} y={y} w={w} rot={rot}><Guy kind={kind} face={face} t={s} pose={pose} flip={flip} i={i} cardVoid={cardVoid} /></Fig>
  );

const Ground: React.FC<{top: string; bot: string; lip: string}> = ({top, bot, lip}) => (
  <>
    <div style={{position: 'absolute', left: 0, top: GROUND, width: W, height: 1920 - GROUND, background: `linear-gradient(${top}, ${bot})`}} />
    <div style={{position: 'absolute', left: 0, top: GROUND - 14, width: W, height: 28, borderRadius: 14, background: lip}} />
  </>
);
const Sky: React.FC<{a?: string; b?: string}> = ({a = '#7cc4ff', b = '#e3f3ff'}) => <div style={{position: 'absolute', inset: 0, background: `linear-gradient(${a}, ${b} 62%)`}} />;

type Ctx = {s: number; frame: number; T: (k: string) => number; ev: STEvent[]; L: (i: number) => number};

/* ───────────── scenes ───────────── */
const BankScene: React.FC<Ctx> = ({s, T}) => {
  const tB = T('bounce');
  const dk = ease(clamp01(s / 2.3));
  const dx = lerp(330, 470, dk);
  const ck = ease(since(s, 0.5, 1.9));
  const knocked = s >= tB;
  const kb = ease(since(s, tB, 0.35));
  const cx = knocked ? lerp(720, 860, kb) : lerp(1000, 720, ck);
  return (
    <>
      <Sky />
      <G x={360} y={GROUND}><Bank /></G>
      <Ground top="#c9c2b2" bot="#a9a292" lip="#ddd6c6" />
      <Man kind="diplomat" x={dx} face={knocked ? 'smug' : 'happy'} s={s} pose={{sacks: knocked ? 0 : 1, card: knocked ? 1 : 0, walk: knocked ? 0 : s * 1.3}} />
      {knocked ? <G x={dx} y={GROUND - 250}><Bubble rx={190} ry={300} k={since(s, tB, 0.3)} t={s} /></G> : null}
      {/* the two dropped sacks at his feet once he flashes the card */}
      {knocked ? [[-120, 0], [-60, 1]].map(([ox, k]) => (
        <G key={k} x={dx + ox} y={GROUND - 96} s={1.05}><g><path d="M -40 30 Q -52 92, 0 98 Q 52 92, 40 30 Q 26 14, 0 14 Q -26 14, -40 30 Z" fill={LP.sack} /><text x={-2} y={78} textAnchor="middle" fontFamily="Arial Black" fontWeight={900} fontSize={44} fill="#5a3a18">$</text></g></G>
      )) : null}
      <Man kind="cop" x={cx} face={knocked ? 'hurt' : 'angry'} s={s} flip rot={knocked ? -18 * kb : 0} pose={{walk: !knocked && ck < 1 ? s * 1.8 : 0, reach: knocked ? 0 : ck}} />
      {win(s, tB, 0.5) ? <Shock x={dx + 120} y={GROUND - 330} k={(s - tB) / 0.5} color={LP.shield} /> : null}
    </>
  );
};

const CarScene: React.FC<Ctx> = ({s, T, L}) => {
  const t0 = L(2);
  const tA = T('a1');
  const tF = T('family');
  const dk = ease(since(s, t0 - 0.2, 1.1));
  const carX = lerp(-420, 620, dk);
  const moving = dk < 1;
  const bob = moving ? Math.sin(s * 30) * 3 : 0;
  const fam = ease(since(s, tF, 0.35));
  const bounced = s >= tA;
  const seatY = GROUND - 70 + bob;
  return (
    <>
      <Sky a="#86c9ff" b="#eaf6ff" />
      {/* street backdrop: shop fronts */}
      <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        {[0, 1, 2, 3].map((k) => (
          <g key={k}>
            <rect x={k * 280 - 20} y={760 + (k % 2) * 60} width={270} height={GROUND - 760} fill={['#f2c6a0', '#c9d8f0', '#f0e0a8', '#d8c0e8'][k]} />
            <rect x={k * 280 + 20} y={900 + (k % 2) * 60} width={80} height={110} fill="#a8d8ff" />
            <rect x={k * 280 + 130} y={900 + (k % 2) * 60} width={80} height={110} fill="#a8d8ff" />
          </g>
        ))}
      </svg>
      <Ground top="#8a8f9c" bot="#6a6f7c" lip="#b8bcc6" />
      <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        {[60, 340, 620, 900].map((x) => <rect key={x} x={x} y={GROUND + 120} width={140} height={18} fill="#f4f1ea" opacity={0.8} />)}
      </svg>
      {/* passengers sit behind the car body (legs hidden) */}
      {fam > 0.01 ? <Man kind="grandma" x={carX - 250} y={seatY + 40 * (1 - fam)} w={210 * (0.3 + 0.7 * fam)} face="happy" s={s} pose={{wave: fam, sit: true}} /> : null}
      {fam > 0.01 ? <Man kind="kid" x={carX - 170} y={seatY + 30 * (1 - fam)} w={170 * (0.3 + 0.7 * fam)} face="happy" s={s} i={1} pose={{cheer: fam, sit: true}} /> : null}
      <Man kind="diplomat" x={carX - 60} y={seatY} w={250} face="smug" s={s} pose={{sit: true, card: bounced ? 1 : 0}} />
      <Man kind="teen" x={carX + 110} y={seatY} w={250} face={bounced ? 'smug' : 'happy'} s={s} pose={{sit: true, wave: bounced ? 0 : 0}} />
      <G x={carX} y={GROUND + 6} s={1.15}><Getaway t={s} spin={moving ? s * 3 : 0} /></G>
      {bounced ? <G x={carX - 20} y={GROUND - 240}><Bubble rx={390} ry={250} k={since(s, tA, 0.3)} t={s} /></G> : null}
      <Man kind="cop" x={lerp(-200, 175, ease(since(s, t0 + 0.6, 1.0)))} face={bounced ? 'shock' : 'angry'} s={s} rot={bounced ? -10 * ease(since(s, tA, 0.3)) : 0}
        pose={{cuffs: bounced ? 0 : 1, shrug: bounced ? ease(since(s, tA + 0.2, 0.3)) : 0, walk: s < t0 + 1.6 ? s * 1.8 : 0}} />
      {win(s, tA, 0.5) ? <Shock x={carX + 110} y={GROUND - 330} k={(s - tA) / 0.5} color={LP.shield} /> : null}
      {win(s, tF, 0.6) ? <Spark x={carX - 210} y={GROUND - 360} k={(s - tF) / 0.6} color={LP.gold} /> : null}
    </>
  );
};

const HouseScene: React.FC<Ctx> = ({s, T, L}) => {
  const t0 = L(4);
  const tA = T('a2');
  const tE = T('embassy');
  const door = ease(since(s, tA, 0.15));
  const ck = ease(since(s, t0 - 0.1, 1.1));
  const hit = s >= tA;
  return (
    <>
      <Sky a="#7cc4ff" b="#eaf6ff" />
      <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        <ellipse cx={540} cy={GROUND - 20} rx={900} ry={200} fill="#a8d08a" />
      </svg>
      <G x={420} y={GROUND}><House t={s} door={door} flag={ease(since(s, tE, 0.4))} /></G>
      <Ground top="#8fb07a" bot="#6e8e5c" lip="#a6c690" />
      {/* the diplomat in the doorway until the door slams */}
      {!hit || door < 0.6 ? <Man kind="diplomat" x={420} y={GROUND - 4} w={210} face="smug" s={s} pose={{sacks: 1}} /> : null}
      {hit ? <G x={420} y={GROUND - 300}><Bubble rx={470} ry={420} k={since(s, tA + 0.05, 0.35)} t={s} /></G> : null}
      <Man kind="cop" x={hit ? lerp(640, 760, ease(since(s, tA, 0.3))) : lerp(1150, 640, ck)} face={hit ? 'hurt' : 'happy'} s={s} flip rot={hit ? -14 * ease(since(s, tA, 0.3)) : 0}
        pose={{paper: hit ? 0 : 1, walk: ck < 1 && !hit ? s * 1.8 : 0, shrug: hit ? ease(since(s, tA + 0.3, 0.3)) : 0}} />
      {win(s, tA, 0.5) ? <Shock x={460} y={GROUND - 260} k={(s - tA) / 0.5} color={LP.shield} /> : null}
      {win(s, tE, 0.6) ? <Spark x={860} y={GROUND - 560} k={(s - tE) / 0.6} color={LP.gold} /> : null}
    </>
  );
};

const AirportScene: React.FC<Ctx> = ({s, T, L}) => {
  const t0 = L(6);
  const tB = T('bag');
  const tQ = T('q3');
  const tA = T('a3');
  const drop = ease(since(s, tB, 0.3));
  const reach = ease(since(s, tQ, 0.6));
  const hit = s >= tA;
  const ox = hit ? lerp(470, 640, ease(since(s, tA, 0.3))) : lerp(700, 470, reach);
  const bagX = 330;
  return (
    <>
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(#cfe6f5, #f2f6fa 60%)'}} />
      <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        <rect x={0} y={640} width={W} height={300} fill="#a8d8ff" />
        {[0, 1, 2, 3, 4].map((k) => <rect key={k} x={k * 230} y={640} width={14} height={300} fill="#8a96a8" />)}
        <path d={`M ${-200 + ((s - t0) * 60)} 760 l 260 -20 l 40 -40 l 20 0 l -10 50 l 120 -10 l 10 14 l -120 16 l 10 46 l -20 0 l -40 -40 l -260 6 Z`} fill="#f4f1ea" />
        <rect x={0} y={940} width={W} height={24} fill="#8a96a8" />
      </svg>
      <Ground top="#d8dce4" bot="#b8bcc6" lip="#e8eaf0" />
      <Man kind="diplomat" x={150} face={s >= tA ? 'smug' : 'happy'} s={s} w={280} pose={{card: s >= tA ? 1 : 0}} />
      <G x={80} y={GROUND}><Customs t={s} roll={0} /></G>
      {s >= tB ? <G x={bagX} y={GROUND - 196 - (1 - drop) * 500} s={1.15}><DipBag glow={hit ? 0.5 + 0.5 * Math.sin((s - tA) * 8) : 0} /></G> : null}
      {hit ? <G x={bagX} y={GROUND - 330}><Bubble rx={190} ry={200} k={since(s, tA, 0.3)} t={s} /></G> : null}
      <G x={640} y={GROUND + 40} s={1.05}><Sniffer t={s} bark={s >= tB + 0.3 && s < tA ? (s - tB) : 0} /></G>
      <Man kind="customs" x={ox} face={hit ? 'shock' : 'angry'} s={s} flip rot={hit ? -12 * ease(since(s, tA, 0.3)) : 0}
        pose={{reach: hit ? 0 : reach, shrug: hit ? ease(since(s, tA + 0.25, 0.3)) : 0, walk: reach > 0 && reach < 1 ? s * 1.8 : 0}} />
      {win(s, tA, 0.5) ? <Shock x={bagX} y={GROUND - 380} k={(s - tA) / 0.5} color={LP.gold} /> : null}
    </>
  );
};

const ThroneScene: React.FC<Ctx> = ({s, L}) => {
  const t0 = L(8);
  const rain = s - t0;
  return (
    <>
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(#5a2a6a, #c86a9a 55%, #ffd08a)'}} />
      <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        {Array.from({length: 14}).map((_, i) => {
          const a = (i / 14) * Math.PI * 2 + s * 0.3;
          return <path key={i} d={`M 540 1050 L ${540 + Math.cos(a) * 1600} ${1050 + Math.sin(a) * 1600} L ${540 + Math.cos(a + 0.18) * 1600} ${1050 + Math.sin(a + 0.18) * 1600} Z`} fill="#ffffff" opacity={0.07} />;
        })}
        {Array.from({length: 16}).map((_, k) => {
          const y = ((rain * 380 + k * 137) % 900) + 520;
          const x = 120 + ((k * 211) % 840);
          return <rect key={k} x={x} y={y} width={46} height={26} rx={3} fill={LP.cash} stroke={LP.cashDark} strokeWidth={3} transform={`rotate(${(k * 37 + rain * 90) % 360} ${x + 23} ${y + 13})`} />;
        })}
      </svg>
      <Ground top="#7a3a5a" bot="#5a2a44" lip="#9a4a6a" />
      <G x={540} y={GROUND} s={1.1}><Throne /></G>
      <Man kind="diplomat" x={520} y={GROUND - 120} w={330} face="smug" s={s} pose={{sit: true, card: 1}} />
      <G x={540} y={GROUND - 420}><Bubble rx={300} ry={420} k={1} t={s} /></G>
    </>
  );
};

const ArrestScene: React.FC<Ctx> = ({s, T}) => {
  const tY = T('a4');
  const tC = T('cancel');
  const tK = T('cuff');
  const brk = since(s, tC + 0.25, 0.8);
  const ck = ease(since(s, tC + 0.6, 1.0));
  const cuffed = s >= tK;
  return (
    <>
      <Sky a="#86c9ff" b="#eaf6ff" />
      <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        <rect x={40} y={760} width={1000} height={GROUND - 760} fill="#d9dde6" />
        <rect x={40} y={740} width={1000} height={40} fill="#2f5fb0" />
        <text x={540} y={880} textAnchor="middle" fontFamily="Arial Black, Arial" fontWeight={900} fontSize={92} fill="#2f5fb0" letterSpacing={8}>POLICE</text>
        {[120, 820].map((x) => <rect key={x} x={x} y={940} width={140} height={160} fill="#a8d8ff" stroke="#ffffff" strokeWidth={12} />)}
        <rect x={470} y={GROUND - 300} width={150} height={300} fill="#3a4250" />
        <circle cx={545} cy={930} r={22} fill="#3fa7ff" opacity={0.6 + 0.4 * Math.sin(s * 10)} />
      </svg>
      <Ground top="#8a8f9c" bot="#6a6f7c" lip="#b8bcc6" />
      <Man kind="diplomat" x={420} face={cuffed ? 'sad' : s >= tC ? 'shock' : 'smug'} s={s} cardVoid={s >= tC ? since(s, tC, 0.4) : 0}
        pose={{card: cuffed ? 0 : 1, cuffed: cuffed ? 1 : 0}} />
      {s < tC + 0.25 ? <G x={420} y={GROUND - 250}><Bubble rx={190} ry={300} k={1} t={s} /></G> : <G x={420} y={GROUND - 250}><Bubble rx={190} ry={300} k={1} brk={brk} t={s} /></G>}
      <Man kind="cop" x={lerp(1150, 640, ck)} face={cuffed ? 'happy' : 'angry'} s={s} flip pose={{cuffs: cuffed ? 0 : 1, walk: ck > 0 && ck < 1 ? s * 1.8 : 0, cheer: cuffed ? ease(since(s, tK + 0.3, 0.3)) : 0}} />
      {win(s, tY, 0.5) ? <Spark x={540} y={900} k={(s - tY) / 0.5} color={LP.green} /> : null}
      {win(s, tC + 0.25, 0.5) ? <Shock x={420} y={GROUND - 330} k={(s - tC - 0.25) / 0.5} color={LP.red} /> : null}
    </>
  );
};

const PrisonScene: React.FC<Ctx> = ({s, L}) => {
  const t0 = L(10);
  const drop = ease(since(s, t0 + 0.05, 0.3));
  return (
    <>
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(#b8bcc6, #9aa0ac)'}} />
      <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        {Array.from({length: 8}).map((_, r) => Array.from({length: 6}).map((__, c) => (
          <rect key={`${r}-${c}`} x={c * 200 - (r % 2) * 100} y={560 + r * 120} width={190} height={110} fill="#c8ccd4" />
        )))}
        <rect x={700} y={760} width={170} height={120} fill="#5a6070" />
        {[0, 1, 2].map((k) => <rect key={k} x={724 + k * 50} y={760} width={14} height={120} fill="#3a4050" />)}
        <rect x={160} y={GROUND - 170} width={360} height={40} rx={8} fill="#8a6a44" />
      </svg>
      <Ground top="#7a8292" bot="#5a6272" lip="#9aa2b2" />
      <Man kind="convict" x={606} face="sad" s={s} w={330} pose={{}} />
      <G x={0} y={GROUND + 20}><Bars drop={drop} /></G>
    </>
  );
};

/* the 1997 headline: a newspaper spins in (screen space, under the face) */
const Paper: React.FC<{s: number; t0: number}> = ({s, t0}) => {
  if (s < t0) return null;
  const k = ease(since(s, t0, 0.5));
  return (
    <div style={{position: 'absolute', left: 190, top: 1030, width: 700, height: 250, background: '#f4f1ea', borderRadius: 6, boxShadow: '0 14px 0 rgba(0,0,0,.35)',
      transform: `rotate(${-4 + (1 - k) * 540}deg) scale(${0.1 + 0.9 * k})`, fontFamily: '"Times New Roman", Georgia, serif', color: '#1b1b22', textAlign: 'center', overflow: 'hidden'}}>
      <div style={{fontSize: 30, fontWeight: 900, letterSpacing: 6, borderBottom: '4px solid #1b1b22', margin: '10px 24px 0', paddingBottom: 4}}>THE DAILY NEWS · 1997</div>
      <div style={{fontFamily: heavy, fontSize: 64, fontWeight: 900, lineHeight: 1.05, marginTop: 10}}>DIPLOMAT JAILED</div>
      <div style={{fontFamily: heavy, fontSize: 34, fontWeight: 800, marginTop: 8}}>HIS COUNTRY LIFTED HIS IMMUNITY</div>
    </div>
  );
};

const SCENES: Record<string, React.FC<Ctx>> = {bank: BankScene, car: CarScene, house: HouseScene, airport: AirportScene, throne: ThroneScene, arrest: ArrestScene, prison: PrisonScene};

/* ───────────── the rung card (progress) ───────────── */
const RUNGS = [
  {label: 'HIS SON', q: 'q1', a: 'a1', yes: false},
  {label: 'HIS HOUSE', q: 'q2', a: 'a2', yes: false},
  {label: 'HIS BAG', q: 'q3', a: 'a3', yes: false},
  {label: 'STOP HIM', q: 'q4', a: 'a4', yes: true},
];
const RungIcon: React.FC<{i: number}> = ({i}) => {
  if (i === 0) return <svg width={84} height={84} viewBox="100 90 200 200"><Guy kind="teen" face="smug" t={0} /></svg>;
  if (i === 1) return (
    <svg width={84} height={84} viewBox="-380 -660 760 700"><House t={0} door={1} /></svg>
  );
  if (i === 2) return <svg width={84} height={84} viewBox="-150 -260 300 280"><DipBag /></svg>;
  return (
    <svg width={84} height={84} viewBox="-50 -50 100 100">
      <circle cx={-20} cy={0} r={18} fill="none" stroke="#5a6070" strokeWidth={9} />
      <circle cx={20} cy={0} r={18} fill="none" stroke="#5a6070" strokeWidth={9} />
      <rect x={-4} y={-4} width={8} height={8} fill="#5a6070" />
    </svg>
  );
};
const Card: React.FC<{s: number; T: (k: string) => number; chapter: string}> = ({s, T, chapter}) => {
  const tPick = T('pick');
  return (
    <div style={{position: 'absolute', left: 120, top: 236, width: 840, height: 196, background: '#f4efe2', borderRadius: 14, boxShadow: '0 10px 0 rgba(0,0,0,.3)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 840, height: 50, background: '#7a1f3a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 20px', boxSizing: 'border-box'}}>
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 30, letterSpacing: 3, color: LP.gold}}>DIPLOMATIC IMMUNITY</span>
        <span style={{fontFamily: heavy, fontWeight: 900, fontSize: 26, letterSpacing: 2, color: '#fff'}}>{chapter ? `RUNG ${chapter}/4` : 'HOW FAR?'}</span>
      </div>
      {RUNGS.map((r, i) => {
        const tq = T(r.q);
        const ta = T(r.a);
        const active = s >= tq && s < ta + 1.2;
        const reached = s >= tq;
        const answered = s >= ta;
        const wig = s >= tPick && s < tPick + 1.2 ? Math.sin((s - tPick) * 18 + i) * 6 * (1 - (s - tPick) / 1.2) : 0;
        const st = answered ? since(s, ta, 0.14) : 0;
        return (
          <div key={i} style={{position: 'absolute', left: 14 + i * 206, top: 58, width: 196, height: 128, borderRadius: 12, background: active ? '#fff6c8' : '#e8e0cc',
            border: active ? `5px solid ${LP.gold}` : '5px solid transparent', boxSizing: 'border-box', transform: `rotate(${wig}deg)`}}>
            <div style={{position: 'absolute', left: 54, top: 2, opacity: reached ? 1 : 0.35}}><RungIcon i={i} /></div>
            <div style={{position: 'absolute', left: 0, top: 86, width: 186, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 24, color: '#3a2e1c'}}>{r.label}</div>
            {!reached ? <div style={{position: 'absolute', left: 0, top: 6, width: 186, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 64, color: '#3a2e1c', opacity: 0.55}}>?</div> : null}
            {answered ? (
              <div style={{position: 'absolute', left: 30, top: 18, padding: '0 14px', border: `6px solid ${r.yes ? LP.green : LP.red}`, borderRadius: 10,
                color: r.yes ? LP.green : LP.red, fontFamily: heavy, fontWeight: 900, fontSize: 52, lineHeight: '62px', background: 'rgba(255,255,255,.75)',
                transform: `rotate(-10deg) scale(${st < 1 ? 2.2 - 1.2 * st : 1})`}}>{r.yes ? 'YES' : 'NO'}</div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

/* ───────────── the YES / NO pick ───────────── */
const QUESTION: Record<string, string> = {q1: 'ARREST HIS SON?', q2: 'SEARCH HIS HOUSE?', q3: 'OPEN THE BAG?', q4: 'ANYONE STOP HIM?'};
const quizAt = (s: number, T: (k: string) => number) => {
  for (const r of RUNGS) {
    const tq = T(r.q);
    const ta = T(r.a);
    if (s >= tq && s < ta + 1.15) return {r, tq, ta};
  }
  return null;
};
const Quiz: React.FC<{s: number; T: (k: string) => number}> = ({s, T}) => {
  const q = quizAt(s, T);
  if (!q) return null;
  const {r, tq, ta} = q;
  const inK = ease(since(s, tq, 0.25));
  const out = 1 - since(s, ta + 0.95, 0.2);
  const answered = s >= ta;
  const ak = since(s, ta, 0.2);
  const btn = (yes: boolean) => {
    const right = yes === r.yes;
    const sc = answered ? (right ? 1 + 0.18 * Math.sin(ak * Math.PI) + 0.12 * ak : 1 - 0.12 * ak) : 1 + 0.03 * Math.sin(s * 8 + (yes ? 0 : 1.5));
    const op = answered && !right ? 1 - 0.7 * ak : 1;
    return (
      <div style={{position: 'absolute', left: yes ? 150 : 570, top: 600 + (answered && !right ? 40 * ak : 0), width: 360, height: 170, borderRadius: 26,
        background: yes ? '#2fbf5a' : '#e23a4a', border: '8px solid #111', boxSizing: 'border-box', boxShadow: answered && right ? '0 0 0 12px #ffffff, 0 14px 0 rgba(0,0,0,.35)' : '0 14px 0 rgba(0,0,0,.35)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 104, color: '#fff', WebkitTextStroke: '8px #111', paintOrder: 'stroke fill',
        transform: `scale(${sc * inK})`, opacity: op}}>{yes ? 'YES' : 'NO'}</div>
    );
  };
  const bar = answered ? 0 : 1 - clamp01((s - tq) / (ta - tq));
  return (
    <div style={{position: 'absolute', inset: 0, opacity: out}}>
      <div style={{position: 'absolute', left: 120, top: 462, width: 840, textAlign: 'center'}}>
        <span style={{display: 'inline-block', padding: '10px 26px', borderRadius: 18, background: '#111', color: '#fff', fontFamily: heavy, fontWeight: 900,
          fontSize: Math.min(72, 760 / (QUESTION[r.q].length * 0.66)), letterSpacing: 1, whiteSpace: 'nowrap', transform: `scale(${inK})`}}>{QUESTION[r.q]}</span>
      </div>
      {btn(true)}
      {btn(false)}
      {!answered ? (
        <div style={{position: 'absolute', left: 150, top: 800, width: 780, height: 26, borderRadius: 13, background: 'rgba(0,0,0,.35)'}}>
          <div style={{width: `${bar * 100}%`, height: 26, borderRadius: 13, background: LP.gold}} />
        </div>
      ) : null}
    </div>
  );
};

/* ───────────── composition ───────────── */
export const Immunity: React.FC<{episode: StoryEpisode; timing: Timing}> = ({episode: ep, timing}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const plan = buildPlan(ep, timing);
  const T = (k: string) => at(plan, k);
  const L = (i: number) => plan.lineStarts[i];
  const li = lineAt(plan, s);
  const ctx: Ctx = {s, frame, T, ev: plan.events, L};

  // ── director
  const shots: Shot[] = [];
  const shot = (t: number, blend: number, c: Partial<Shot>) => shots.push({t, blend, x: 540, y: 1100, z: 1, r: 0, ...c});
  // F: frame by zoom with the ground line landing at screen y `foot` (faces stay below the pick buttons)
  const F = (x: number, z: number, foot = 1560, r = 0): Partial<Shot> => ({x, y: GROUND - (foot - 960) / z, z, r});
  shot(0, 0.01, F(600, 1.2));
  shot(0.05, 2.4, F(610, 1.3, 1580));
  const base: Record<string, Partial<Shot>> = {
    car: F(560, 1.08, 1540), house: F(520, 1.0, 1520), airport: F(470, 1.12, 1550),
    throne: F(540, 1.05, 1540), arrest: F(540, 1.25), prison: F(590, 1.4),
  };
  plan.cuts.forEach((c) => shot(c.t, 0.01, base[c.to] ?? {}));
  for (const e of plan.events) {
    switch (e.kind) {
      case 'bounce': shot(e.t, 0.2, F(620, 1.45, 1600, -2)); break;
      case 'title': shot(e.t, 0.6, F(600, 1.25)); break;
      case 'son': shot(e.t, 0.35, F(720, 1.5, 1640, 2)); break;
      case 'q1': shot(e.t, 0.4, F(580, 1.15)); break;
      case 'family': shot(e.t, 0.4, F(520, 1.15)); break;
      case 'q2': shot(e.t, 0.4, F(560, 1.15)); break;
      case 'embassy': shot(e.t, 0.5, F(580, 1.0, 1520)); break;
      case 'bag': shot(e.t, 0.3, F(380, 1.4, 1600, -2)); break;
      case 'q3': shot(e.t, 0.4, F(460, 1.18)); break;
      case 'q4': shot(e.t, 2.8, F(540, 1.15)); break;
      case 'cancel': shot(e.t, 0.25, F(470, 1.5, 1620, -3)); break;
      case 'cuff': shot(e.t, 0.4, F(540, 1.3)); break;
      case 'prison': shot(e.t, 0.3, F(600, 1.55, 1600)); break;
      default: break;
    }
  }
  shot(L(10) + 0.2, 3.5, F(596, 1.45));
  shots.sort((a, b) => a.t - b.t);
  const cam = camAt(shots, s);
  const kick = (t: number, amp: number, k = 7) => (s >= t ? amp * Math.exp(-(s - t) * k) : 0);
  const shake = kick(T('bounce'), 12) + kick(T('a1'), 9) + kick(T('a2'), 14) + kick(T('a3'), 9) + kick(T('a4'), 10) + kick(T('cancel') + 0.25, 12) + kick(L(10) + 0.35, 12);
  const camStyle: React.CSSProperties = {position: 'absolute', inset: 0, transformOrigin: `${cam.x}px ${cam.y}px`,
    transform: `translate(${540 - cam.x + Math.sin(frame * 2.3) * shake}px, ${960 - cam.y + Math.cos(frame * 2.9) * shake}px) rotate(${cam.r}deg) scale(${cam.z})`};

  // ── whip pans between scenes
  const cut = plan.cuts.find((c) => s >= c.t - 0.14 && s < c.t + 0.14);
  const scene = (name: string, dx: number, blur: number) => {
    const Sc = SCENES[name];
    return (
      <div key={name + dx} style={{position: 'absolute', inset: 0, transform: `translateX(${dx}px)`, filter: blur > 0.5 ? `blur(${blur}px)` : undefined}}>
        <div style={camStyle}><Sc {...ctx} /></div>
      </div>
    );
  };
  let world: React.ReactNode;
  if (cut) {
    const k = ease((s - (cut.t - 0.14)) / 0.28);
    world = [scene(cut.from, -W * k, 14 * Math.sin(k * Math.PI)), scene(cut.to, W * (1 - k), 14 * Math.sin(k * Math.PI))];
  } else {
    world = scene(ep.lines[li].scene, 0, 0);
  }

  // ── captions (2-word chunks), hidden while a pick is on screen
  const quizOn = !!quizAt(s, T);
  const caps = captions(ep as unknown as FightEpisode, timing, {lineStarts: plan.lineStarts, lineEnds: plan.lineEnds, events: [], hits: [], end: plan.end});
  const capIdx = caps.findIndex((c) => s >= c.start && s < c.end);
  // a slam already shows the keyword: hide the caption under it
  const slamOn = win(s, T('title'), 1.4) || win(s, T('cancel') + 0.25, 1.3) || win(s, L(10) + 0.1, 2.0);
  const cap = capIdx >= 0 && !quizOn && !slamOn ? caps[capIdx] : null;
  let capSize = 0;
  let capWrap = false;
  if (cap) {
    const one = 820 / (cap.text.length * 0.78);
    const longest = Math.max(...cap.text.split(' ').map((w) => w.length));
    capWrap = one < 100 && cap.n > 1;
    capSize = Math.min(cap.hot ? 130 : 112, capWrap ? 820 / (longest * 0.78) : one);
  }
  const capPop = cap ? 0.55 + 0.45 * Math.min(1, (s - cap.start) / 0.12) : 1;
  const line = ep.lines[li];
  const slam = (() => {
    const tT = T('title');
    if (win(s, tT, 1.4)) return <Slam k={(s - tT) / 1.4} text="IMMUNITY" color={LP.shield} size={170} top={980} />;
    const tC = T('cancel');
    if (win(s, tC + 0.25, 1.3)) return <Slam k={(s - tC - 0.25) / 1.3} text="CANCELLED" color="#ff3b4a" size={140} top={690} />;
    const tY = L(10);
    if (win(s, tY + 0.1, 2.0)) return <Slam k={(s - tY - 0.1) / 2.0} text="1997" color={LP.gold} size={230} top={960} />;
    return null;
  })();

  // tick every second inside each pick window
  const ticks: number[] = [];
  for (const r of RUNGS) {
    const tq = T(r.q);
    const ta = T(r.a);
    for (let t = tq + 0.5; t < ta - 0.2; t += 1.0) ticks.push(t);
  }

  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      {world}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 55%, transparent 60%, rgba(0,0,0,.22) 100%)'}} />
      {slam}
      <Card s={s} T={T} chapter={line.chapter} />
      {line.note && !quizOn ? (
        <div style={{position: 'absolute', top: 444, left: 120, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900, fontSize: 34, letterSpacing: 1.2,
          color: '#fff', textShadow: '0 2px 6px rgba(0,0,0,.9)', textTransform: 'uppercase'}}>{line.note}</div>
      ) : null}
      {cap ? (
        <div style={{position: 'absolute', top: 520, left: 120, width: 840, textAlign: 'center', fontFamily: heavy, fontWeight: 900,
          fontSize: capSize, lineHeight: 1.0, color: cap.hot ? '#ffd23f' : '#ffffff', WebkitTextStroke: `${Math.round(capSize * 0.11)}px #111`,
          paintOrder: 'stroke fill', textShadow: '0 8px 0 rgba(0,0,0,.35)', whiteSpace: capWrap ? 'normal' : 'nowrap',
          transform: `scale(${capPop}) rotate(${capIdx % 2 ? 2 : -2}deg)`, textTransform: 'uppercase'}}>{cap.text}</div>
      ) : null}
      <Quiz s={s} T={T} />
      <Paper s={s} t0={T('prison') - 1.2} />

      {/* audio */}
      <Audio src={staticFile(`music/${ep.id}.wav`)} volume={0.5} />
      {timing.lines.map((ln, i) => (
        <Sequence key={i} from={Math.round(plan.lineStarts[i] * FPS)}><Audio src={staticFile(ln.file)} /></Sequence>
      ))}
      {plan.cuts.map((c, i) => (
        <Sequence key={`c${i}`} from={Math.max(0, Math.round((c.t - 0.14) * FPS))} durationInFrames={30}><Audio src={staticFile('sfx/whoosh.wav')} volume={0.35} /></Sequence>
      ))}
      {ticks.map((t, i) => (
        <Sequence key={`t${i}`} from={Math.round(t * FPS)} durationInFrames={20}><Audio src={staticFile('sfx/tick.wav')} volume={0.5} /></Sequence>
      ))}
      {plan.events.map((e, i) => {
        const fx: Array<[string, number, number]> = [];
        switch (e.kind) {
          case 'bounce': fx.push(['sfx/zap.wav', 0, 0.45]); break;
          case 'title': fx.push(['sfx/slam.wav', 0, 0.45]); break;
          case 'q1': case 'q2': case 'q3': case 'q4': fx.push(['sfx/pop.wav', 0, 0.4]); break;
          case 'a1': case 'a2': case 'a3': fx.push(['sfx/fail.wav', 0, 0.3], ['sfx/zap.wav', 0.12, 0.22]); break;
          case 'a4': fx.push(['sfx/ding.wav', 0, 0.45], ['sfx/powerup.wav', 0.05, 0.3]); break;
          case 'family': fx.push(['sfx/pop.wav', 0, 0.4]); break;
          case 'embassy': fx.push(['sfx/shine.wav', 0, 0.4]); break;
          case 'bag': fx.push(['sfx/punch.wav', 0.25, 0.4]); break;
          case 'cancel': fx.push(['sfx/slam.wav', 0.25, 0.38], ['sfx/crack.wav', 0.36, 0.3]); break;
          case 'cuff': fx.push(['sfx/clank.wav', 0, 0.45]); break;
          default: break;
        }
        return fx.map(([f, off, v], j) => (
          <Sequence key={`${i}-${j}`} from={Math.max(0, Math.round((e.t + off) * FPS))} durationInFrames={90}><Audio src={staticFile(f)} volume={v} /></Sequence>
        ));
      })}
      <Sequence from={Math.round((L(10) + 0.35) * FPS)} durationInFrames={60}><Audio src={staticFile('sfx/clank.wav')} volume={0.45} /></Sequence>
    </AbsoluteFill>
  );
};
