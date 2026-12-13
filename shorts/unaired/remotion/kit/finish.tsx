// The archive look laid over every plate: a tone curve, a fine grain that changes every frame, a
// vignette and, when the footage is "damaged", scanlines and the broadcast glitch. v4: the grain is a
// third of what it was and the scanlines show only in damage, so the picture reads clean on a phone and
// survives YouTube's encoder (heavy grain turns to smeared blocks at Shorts bitrates). Every effect is seeded by the
// frame number, so a frame renders the same in every worker.
import React, { useId } from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { hash } from './noise';

/** How damaged the footage is at frame f: bursts at the given frames, each decaying over `len` frames. */
export const glitchAt = (f: number, bursts: { at: number; len?: number; amount?: number }[], base = 0): number => {
  let g = base;
  for (const b of bursts) {
    const len = b.len ?? 8;
    const t = f - b.at;
    if (t >= 0 && t < len) g = Math.max(g, (b.amount ?? 1) * (1 - t / len) * (0.6 + 0.4 * hash(f, b.at)));
  }
  return g;
};

/**
 * The glitch as an SVG filter: horizontal bands of the picture slide sideways (noise that varies only
 * down the frame drives an x-only displacement), and the red channel tears away from green and blue.
 */
const GlitchFilter: React.FC<{ id: string; amount: number; f: number }> = ({ id, amount, f }) => {
  const seed = Math.floor(hash(f, 7) * 9973);
  const bands = 0.012 + hash(f, 3) * 0.05; // band height changes every frame
  const shift = amount * (40 + hash(f, 5) * 90);
  const split = amount * (3 + hash(f, 11) * 9);
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency={`0 ${bands}`} numOctaves={1} seed={seed} result="noise" />
        {/* Most bands stay put; a few jump. Green is pinned to 0.5 so nothing moves vertically. */}
        <feComponentTransfer in="noise" result="bands">
          <feFuncR type="discrete" tableValues="0.5 0.5 0.5 0.15 0.5 0.5 0.5 0.85 0.5 0.5" />
          <feFuncG type="linear" slope={0} intercept={0.5} />
        </feComponentTransfer>
        <feDisplacementMap in="SourceGraphic" in2="bands" scale={shift} xChannelSelector="R" yChannelSelector="G" result="slid" />
        <feColorMatrix in="slid" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red" />
        <feColorMatrix in="slid" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="cyan" />
        <feOffset in="red" dx={split} dy={0} result="redShift" />
        <feOffset in="cyan" dx={-split * 0.5} dy={0} result="cyanShift" />
        <feBlend in="redShift" in2="cyanShift" mode="screen" />
      </filter>
    </svg>
  );
};

/** The grain tiles (unaired/tools/grain.py, in the bundle's public folder): the same grain the SVG
 * turbulence filter drew, made once. Six tiles, each larger than the frame. */
const TILE = { w: 1400, h: 2240, n: 6 };

/**
 * Film grain, laid on in overlay: a different tile at a different offset every frame, so it never
 * repeats. (It was an SVG feTurbulence filter recomputed for every frame: half the frame's time.)
 */
export const Grain: React.FC<{ amount?: number }> = ({ amount = 0.09 }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const k = Math.min(TILE.n - 1, Math.floor(hash(f, 41) * TILE.n));
  // A frame bigger than a tile (never, at 1080x1920 or 1280x720) would scale it up to cover.
  const s = Math.max(1, width / TILE.w, height / TILE.h);
  const dx = Math.floor(hash(f, 43) * (TILE.w * s - width));
  const dy = Math.floor(hash(f, 47) * (TILE.h * s - height));
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'overlay', opacity: amount * 6, overflow: 'hidden' }}>
      <Img src={staticFile(`grain/g${k}.png`)} style={{ position: 'absolute', left: -dx, top: -dy, width: TILE.w * s, height: TILE.h * s, maxWidth: 'none' }} />
    </AbsoluteFill>
  );
};

/** Scanlines: the archive was transferred from broadcast tape. Barely there unless the tape is hurt. */
export const Scanlines: React.FC<{ opacity?: number; period?: number }> = ({ opacity = 0.06, period = 4 }) => (
  <AbsoluteFill
    style={{
      pointerEvents: 'none',
      opacity,
      backgroundImage: `repeating-linear-gradient(0deg, rgba(0,0,0,0.9) 0px, rgba(0,0,0,0.9) ${period / 2}px, transparent ${period / 2}px, transparent ${period}px)`,
    }}
  />
);

export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.55 }) => (
  <AbsoluteFill style={{ pointerEvents: 'none', background: `radial-gradient(ellipse 75% 62% at 50% 46%, transparent 55%, rgba(6,6,8,${strength}) 100%)` }} />
);

export type FinishProps = {
  /** 0 = clean footage, 1 = the tape is tearing. */
  glitch?: number;
  grain?: number;
  vignette?: number;
  scan?: number;
  /** Contrast and black level of the tone curve applied to the plate. */
  contrast?: number;
  lift?: number;
  children: React.ReactNode;
};

/**
 * Wraps a plate (a 3D scene, a video or an image) in the archive finish. Text that should stay crisp
 * goes outside this wrapper; text that is "on the footage" goes inside.
 */
export const Finish: React.FC<FinishProps> = ({ glitch = 0, grain = 0.03, vignette = 0.5, scan = 0, contrast = 1.12, lift = 0.02, children }) => {
  const f = useCurrentFrame();
  const id = `gl${useId().replace(/:/g, '')}`;
  const tone = `contrast(${contrast}) brightness(${1 - lift * 0.5}) saturate(0.92)`;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      {glitch > 0.001 ? <GlitchFilter id={id} amount={glitch} f={f} /> : null}
      <AbsoluteFill style={{ filter: glitch > 0.001 ? `${tone} url(#${id})` : tone }}>{children}</AbsoluteFill>
      {/* Lifted blacks: the darkest the archive ever gets is a deep ash, never pure black. */}
      <AbsoluteFill style={{ pointerEvents: 'none', background: `rgba(28,28,32,${lift * 4})`, mixBlendMode: 'lighten' }} />
      <Vignette strength={vignette} />
      {scan + glitch > 0.001 ? <Scanlines opacity={scan + glitch * 0.25} /> : null}
      <Grain amount={grain + glitch * 0.05} />
      {glitch > 0.25 ? <AbsoluteFill style={{ pointerEvents: 'none', background: `rgba(233,225,207,${(glitch - 0.25) * 0.12})`, mixBlendMode: 'screen' }} /> : null}
    </AbsoluteFill>
  );
};
