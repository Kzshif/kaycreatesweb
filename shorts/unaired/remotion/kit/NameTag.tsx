// The broadcast's name tag: the first time a person matters, their name goes up in the top-left
// corner, big enough to read on a phone at arm's length, with who they are under it in their
// district's colour. A bar of that colour grows first, the name wipes on, the line under it types.
import React from 'react';
import { interpolate } from 'remotion';
import { C, SAFE, TYPE, rgba } from './tokens';

/** Top of the tag: under the tape's timecode and one slate, so the two never collide. */
export const TAG_TOP = SAFE.top + 104;

export const NameTag: React.FC<{ name: string; sub?: string; colour: string; t: number; until: number }> = ({ name, sub, colour, t, until }) => {
  if (t < 0 || t > until) return null;
  const k = (a: number, b: number) => interpolate(t, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const bar = k(0, 0.16);
  const wipe = k(0.08, 0.42);
  const typedSub = sub ? Math.min(sub.length, Math.max(0, Math.floor((t - 0.32) * 32))) : 0;
  const out = interpolate(t, [until - 0.3, until], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const size = Math.min(66, Math.floor((SAFE.right - SAFE.left - 60) / Math.max(1, name.length * 0.6)));
  return (
    <div style={{ position: 'absolute', left: SAFE.left, top: TAG_TOP, display: 'flex', alignItems: 'stretch', opacity: out }}>
      <div style={{ width: 10, background: colour, transform: `scaleY(${bar})`, transformOrigin: 'top', boxShadow: `0 0 16px ${rgba(colour, 0.55)}` }} />
      <div style={{ padding: '14px 40px 16px 22px', background: `linear-gradient(90deg, ${rgba(C.black, 0.66)} 0%, ${rgba(C.black, 0.4)} 70%, ${rgba(C.black, 0)} 100%)` }}>
        <div style={{ fontFamily: TYPE.caption, fontWeight: 700, fontSize: size, lineHeight: 1.02, letterSpacing: '0.02em', color: C.parchment, clipPath: `inset(0 ${(1 - wipe) * 100}% 0 0)`, textShadow: '0 2px 10px rgba(0,0,0,0.85)', whiteSpace: 'nowrap' }}>
          {name}
        </div>
        {sub ? (
          <div style={{ marginTop: 10, fontFamily: TYPE.record, fontWeight: 700, fontSize: 30, letterSpacing: '0.14em', color: colour, textShadow: '0 1px 8px rgba(0,0,0,0.9)', whiteSpace: 'nowrap' }}>
            {[...sub].map((ch, i) => (
              <span key={i} style={{ opacity: i < typedSub ? 1 : 0 }}>
                {ch}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
};
