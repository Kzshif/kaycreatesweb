// Transitions across a cut. A shot's `enter` names how the cut into it is made; the effect is split
// across the cut, its first half on the last frames of the shot before and its second half on the first
// frames of this one, so no footage has to overlap (each shot's plates stay its own). At the cut itself
// both sides are at full strength. Hard cuts stay the default: these are for the beats with energy.
//   flash   the frame burns to paper and comes back (a cannon, the drain)
//   zoom    a punch in: the last shot pushes and blurs, the next lands from closer and settles
//   whip    a whip pan: both shots smear sideways in the same direction (dir 1 moves the picture left)
//   redact  a black redaction bar sweeps across and off, its edge lit in the file's colour
//   glitch  a heavier burst of tape damage on the cut (drawn by the finish, see Short.bursts)
import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { Enter } from '../files/types';
import { rgba } from '../kit/tokens';

/** Frames each transition takes on each side of the cut: [out of the shot before, into this one]. */
export const FX_FRAMES: Record<Enter['kind'], [number, number]> = { flash: [3, 6], zoom: [4, 7], whip: [4, 6], redact: [6, 7], glitch: [0, 0] };

export type FxState = { kind: Enter['kind']; phase: 'in' | 'out'; a: number; dir: 1 | -1 };

/** Where a frame of a shot stands in its transitions: `a` is the effect's strength, 1 at the cut. */
export const fxAt = (local: number, frames: number, enter?: Enter, exit?: Enter): FxState | null => {
  if (enter && enter.kind !== 'glitch') {
    const n = FX_FRAMES[enter.kind][1];
    if (local < n) return { kind: enter.kind, phase: 'in', a: 1 - local / n, dir: enter.dir ?? 1 };
  }
  if (exit && exit.kind !== 'glitch') {
    const n = FX_FRAMES[exit.kind][0];
    const k = local - (frames - n);
    if (k >= 0) return { kind: exit.kind, phase: 'out', a: (k + 1) / n, dir: exit.dir ?? 1 };
  }
  return null;
};

const PAPER = '#F3EBDD';
const easeIn = (x: number) => x * x;
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);

export const FxLayer: React.FC<{ fx: FxState | null; hex: string; id: string; width: number; children: React.ReactNode }> = ({ fx, hex, id, width, children }) => {
  if (!fx) return <>{children}</>;
  const e = easeIn(fx.a);
  if (fx.kind === 'flash')
    return (
      <>
        {children}
        <AbsoluteFill style={{ background: PAPER, opacity: 0.92 * Math.pow(fx.a, 1.4) }} />
      </>
    );
  if (fx.kind === 'zoom') {
    const s = 1 + (fx.phase === 'out' ? 0.1 : 0.16) * e;
    return (
      <>
        <AbsoluteFill style={{ transform: `scale(${s.toFixed(4)})`, filter: `blur(${(11 * e).toFixed(2)}px)` }}>{children}</AbsoluteFill>
        <AbsoluteFill style={{ background: PAPER, opacity: 0.3 * e }} />
      </>
    );
  }
  if (fx.kind === 'whip') {
    // Out: the picture leaves the way the pan goes; in: the next arrives from the other side. It grows as
    // it slides (scale 1 + 2x/width), so its edge never comes into the frame: no black band at the side.
    const x = (fx.phase === 'out' ? -1 : 1) * fx.dir * 0.25 * width * e;
    const blur = 40 * fx.a;
    const fid = `whip-${id}`;
    return (
      <>
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
          <filter id={fid} x="-10%" y="0%" width="120%" height="100%">
            <feGaussianBlur stdDeviation={`${blur.toFixed(1)} 0`} />
          </filter>
        </svg>
        <AbsoluteFill style={{ background: '#08080A' }} />
        <AbsoluteFill style={{ transform: `translateX(${x.toFixed(1)}px) scale(${(1 + 0.5 * e).toFixed(4)})`, filter: `url(#${fid})` }}>{children}</AbsoluteFill>
      </>
    );
  }
  // redact: the bar covers the last shot from the left, and runs off to the right to give up the next.
  const x0 = fx.phase === 'out' ? 0 : width * easeOut(1 - fx.a);
  const x1 = fx.phase === 'out' ? width * easeIn(fx.a) : width;
  const edge = fx.phase === 'out' ? x1 : x0;
  return (
    <>
      {children}
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: x0, width: Math.max(0, x1 - x0), background: '#060607', boxShadow: '0 0 40px rgba(0,0,0,0.7)' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 7px)' }} />
      </div>
      {edge > 0 && edge < width ? <div style={{ position: 'absolute', top: 0, bottom: 0, left: edge - 3, width: 6, background: hex, boxShadow: `0 0 22px 4px ${rgba(hex, 0.6)}` }} /> : null}
    </>
  );
};
