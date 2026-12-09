// Still 8: a face in the sky. The Stair at night; on the haze above the far rim the day's dead are
// shown, in district order, and tonight there is one. Tally stands on the rim with her back to us.
// The portrait is the broadcast's, so it carries the broadcast's damage: scanlines, a rolling bar,
// and the glitch. Deaths are never shown: only this (bible, story rules).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage, type Cam, type V3 } from '../three/Stage';
import { Figure } from '../three/figure/Figure';
import { FogBank, Motes } from '../three/fx';
import { Sky } from '../three/env';
import { Quarry, STAIR } from '../three/sets/Quarry';
import { Finish, glitchAt } from '../kit/finish';
import { C, SAFE, TYPE, rgba } from '../kit/tokens';
import { hash } from '../kit/noise';

/** The portrait projected on the haze: a paper head, his hair, his brows, and nothing else. */
export const SkyPortrait: React.FC<{ cx: number; cy: number; r: number; hair?: 'bowl' | 'none'; brows?: { inner: number; outer: number }; f: number; alpha?: number }> = ({ cx, cy, r, hair = 'bowl', brows = { inner: 0.12, outer: -0.05 }, f, alpha = 1 }) => {
  const flicker = 0.9 + 0.1 * hash(Math.floor(f / 2), 31);
  const roll = ((f * 7) % (r * 5)) - r * 2.5; // a bright bar rolling down through the picture
  // Brows, never eyes: a flat line at mid-face reads as a closed eye, so each brow is a filled,
  // tapered arch (thick head by the nose, fine tail, peak two-thirds out) set just under the hair.
  const by = cy - r * 0.15;
  const brow = (s: 1 | -1) => {
    const xi = cx + s * r * 0.14;
    const xo = cx + s * r * 0.58;
    const yi = by - brows.inner * r * 0.2;
    const yo = by - brows.outer * r * 0.2;
    const arch = r * 0.075;
    const top: string[] = [];
    const bot: string[] = [];
    for (let k = 0; k <= 16; k++) {
      const u = k / 16;
      const x = xi + (xo - xi) * u;
      const y = yi + (yo - yi) * u - arch * Math.sin(Math.PI * Math.pow(u, 1.6));
      const w = r * (0.095 * (1 - u) + 0.02 * u + 0.01 * Math.sin(Math.PI * u));
      top.push(`${x.toFixed(1)} ${(y - w / 2).toFixed(1)}`);
      bot.push(`${x.toFixed(1)} ${(y + w / 2).toFixed(1)}`);
    }
    return `M ${top.join(' L ')} L ${bot.reverse().join(' L ')} Z`;
  };
  return (
    <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, opacity: alpha * flicker }} aria-hidden>
      <defs>
        <radialGradient id="pglow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={C.parchment} stopOpacity={0.32} />
          <stop offset="55%" stopColor={C.parchment} stopOpacity={0.08} />
          <stop offset="100%" stopColor={C.parchment} stopOpacity={0} />
        </radialGradient>
        <radialGradient id="phead" cx="45%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#F4ECDA" stopOpacity={0.95} />
          <stop offset="70%" stopColor="#CFC5AE" stopOpacity={0.75} />
          <stop offset="100%" stopColor="#A69D88" stopOpacity={0.35} />
        </radialGradient>
        <pattern id="pscan" width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="2" fill="#000" opacity={0.42} />
        </pattern>
        <clipPath id="phclip">
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
        <filter id="psoft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={1.6} />
        </filter>
      </defs>
      <circle cx={cx} cy={cy} r={r * 2.3} fill="url(#pglow)" />
      <g filter="url(#psoft)">
        <circle cx={cx} cy={cy} r={r} fill="url(#phead)" />
        <g clipPath="url(#phclip)">
          {hair === 'bowl' ? <path d={`M ${cx - r * 1.1} ${cy - r * 0.34} L ${cx + r * 1.1} ${cy - r * 0.34} L ${cx + r * 1.1} ${cy - r * 1.2} L ${cx - r * 1.1} ${cy - r * 1.2} Z`} fill="#24252B" opacity={0.92} /> : null}
          <rect x={cx - r} y={cy + roll - r * 0.12} width={r * 2} height={r * 0.24} fill="#FFF8E6" opacity={0.14} />
          <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill="url(#pscan)" />
        </g>
        <path d={brow(1)} fill="#141416" stroke="#141416" strokeWidth={r * 0.012} strokeLinejoin="round" opacity={0.85} />
        <path d={brow(-1)} fill="#141416" stroke="#141416" strokeWidth={r * 0.012} strokeLinejoin="round" opacity={0.85} />
      </g>
    </svg>
  );
};

export const Night: React.FC<{ cam?: Cam; at?: V3; facing?: number }> = ({ cam, at, facing }) => {
  const { width, height } = useVideoConfig();
  const f = useCurrentFrame();
  const tally: V3 = at ?? [46, 0, STAIR.halfZ - 2.5];
  const glitch = glitchAt(f, [{ at: 18, len: 9, amount: 0.8 }, { at: 41, len: 5, amount: 0.45 }], 0.06);
  return (
    <AbsoluteFill>
      <Finish grain={0.1} vignette={0.6} glitch={glitch}>
        <Stage
          width={width}
          height={height}
          background="#0A0B0E"
          fog={{ color: '#15171C', density: 0.0072 }}
          exposure={1.15}
          cam={cam ?? { pos: [48.6, 1.6, STAIR.halfZ + 1.4], look: [22, 9, 10], fov: 52 }}
          lens={{ focus: tally, range: 40, bokeh: 1.2, bloom: 0.9, bloomThreshold: 0.7, vignette: 0.7 }}
        >
          <Sky horizon="#1E2129" zenith="#060709" ground="#050506" glow="#4A4E58" glowDir={[-0.55, 0.42, -0.7]} glowSize={0.35} env={0.3} />
          {/* Moonlight, thin and cold. */}
          <directionalLight position={[-70, 90, 20]} intensity={0.55} color="#A6B2C6" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-75} shadow-camera-right={75} shadow-camera-top={75} shadow-camera-bottom={-75} shadow-camera-far={260} shadow-bias={-0.0006} shadow-normalBias={0.06} />
          {/* The portrait lights the arena: a wash of paper-coloured light from the sky ahead of her. */}
          <directionalLight position={[-30, 60, -60]} intensity={0.7} color="#E9E1CF" />
          <Quarry waterBelow={6} frame={f} crates={[3, 5]} />
          <Figure who="tally-brenn" at={tally} facing={facing ?? -2.45} breath={1.2} pose={{ head: { pitch: -0.42 }, shoulders: { raise: 0.008 } }} glow={0.12} />
          <FogBank at={[10, 8, -10]} size={[150, 22]} opacity={0.12} seed={9} frame={f} color="#2A2D35" />
          <Motes box={[38, 0.5, 40, 60, 8, 58]} count={160} frame={f} size={0.045} opacity={0.3} fall={0.001} />
        </Stage>
        <SkyPortrait cx={540} cy={575} r={150} f={f} alpha={0.9} />
      </Finish>
      {/* The record line, as the broadcast captions it. Inside the safe box. */}
      <div style={{ position: 'absolute', left: SAFE.left, width: SAFE.right - SAFE.left, top: 800, textAlign: 'center', fontFamily: TYPE.record, fontWeight: 700, fontSize: 38, letterSpacing: '0.14em', color: rgba(C.parchment, 0.9), textShadow: `0 0 18px ${rgba(C.parchment, 0.45)}, 0 2px 8px rgba(0,0,0,0.9)` }}>
        DAVIN STRAKE · DISTRICT 5 · 13
      </div>
    </AbsoluteFill>
  );
};
