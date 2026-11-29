import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Bank, Bubble, DipBag, Getaway, Guy, House, Sack, Sniffer, Throne, IdCard, Customs} from './art';

// Dev-only review sheet (svg-craft rubric): hero size, phone size, silhouette.
const B: React.FC<{x: number; y: number; w: number; sil?: boolean; children: React.ReactNode}> = ({x, y, w, sil, children}) => (
  <svg width={w} height={w * 1.75} viewBox="0 0 400 700" style={{position: 'absolute', left: x, top: y, overflow: 'visible', filter: sil ? 'brightness(0)' : undefined}}>{children}</svg>
);
const W: React.FC<{x: number; y: number; s: number; children: React.ReactNode}> = ({x, y, s, children}) => (
  <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}><g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g></svg>
);
export const LadderArtSheet: React.FC = () => (
  <AbsoluteFill style={{background: 'linear-gradient(#9fd3ff, #e9d9b0)'}}>
    <B x={0} y={0} w={200}><Guy kind="diplomat" face="smug" t={0} pose={{sacks: 1}} /></B>
    <B x={200} y={0} w={200}><Guy kind="diplomat" face="smug" t={0} pose={{card: 1}} /></B>
    <B x={400} y={0} w={200}><Guy kind="cop" face="angry" t={0} pose={{reach: 1}} /></B>
    <B x={600} y={0} w={200}><Guy kind="cop" face="angry" t={0} pose={{cuffs: 1}} /></B>
    <B x={800} y={0} w={200}><Guy kind="cop" face="happy" t={0} pose={{paper: 1}} /></B>
    <B x={0} y={360} w={200}><Guy kind="teen" face="smug" t={0} pose={{sit: true}} /></B>
    <B x={200} y={360} w={200}><Guy kind="customs" face="shock" t={0} pose={{shrug: 1}} /></B>
    <B x={400} y={360} w={200}><Guy kind="convict" face="sad" t={0} pose={{cuffed: 1}} /></B>
    <B x={600} y={360} w={200}><Guy kind="grandma" face="happy" t={0.3} pose={{wave: 1}} /></B>
    <B x={800} y={360} w={200}><Guy kind="diplomat" face="shock" t={0} pose={{card: 1}} cardVoid={1} /></B>
    <B x={20} y={720} w={60}><Guy kind="diplomat" face="smug" t={0} pose={{sacks: 1}} /></B>
    <B x={90} y={720} w={60} sil><Guy kind="diplomat" face="smug" t={0} pose={{sacks: 1}} /></B>
    <B x={160} y={720} w={60}><Guy kind="cop" face="angry" t={0} pose={{reach: 1}} /></B>
    <B x={230} y={720} w={60} sil><Guy kind="cop" face="angry" t={0} pose={{reach: 1}} /></B>
    <W x={420} y={1100} s={0.45}><Bank /></W>
    <W x={820} y={1100} s={0.5}><Getaway t={0} /></W>
    <W x={200} y={1460} s={0.5}><House t={0} door={0.5} /></W>
    <W x={560} y={1460} s={0.6}><DipBag glow={0.5} /></W>
    <W x={700} y={1460} s={0.5}><Sniffer t={0} bark={0.1} /></W>
    <W x={960} y={1460} s={0.35}><Throne /></W>
    <W x={160} y={1800} s={0.4}><Customs t={0} /></W>
    <W x={620} y={1800} s={1}><Sack /></W>
    <W x={720} y={1800} s={1}><IdCard /></W>
    <W x={980} y={1700} s={1}><Bubble rx={90} ry={130} k={1} t={0} /></W>
  </AbsoluteFill>
);
