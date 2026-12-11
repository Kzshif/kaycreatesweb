// The record line the archive types under a face cast onto the fog: name, district and age, in the
// typewriter face, lit in the dead tribute's district colour. Typed in from the moment the face strikes
// (`since`, seconds), quickly enough to finish before the next face; drawn as text over the picture, so it
// is crisp at full size and the button-zone check can read it.
import React from 'react';
import { FACES, recordLine } from './faces';
import { fitSize } from './measure';
import { C, SAFE, TYPE, districtHex, rgba } from './tokens';

const FACE = { family: TYPE.record, weight: 700 } as const;

/** One size for every record line in a shot, so they do not jump about: the largest that fits SAFE. */
export const recordSize = (keys: string[], max = 38) =>
  fitSize(
    keys.filter((k) => FACES[k]).map((k) => recordLine(FACES[k])),
    FACE,
    SAFE.right - SAFE.left - 24,
    max,
    0.14,
  );

export const RecordText: React.FC<{ face: string; since: number; y: number; size: number; alpha?: number }> = ({ face, since, y, size, alpha = 1 }) => {
  const f = FACES[face];
  if (!f || since < 0 || alpha <= 0.002) return null;
  const text = recordLine(f);
  const hex = districtHex(f.district);
  const rate = Math.max(38, text.length / 0.55);
  const n = Math.min(text.length, Math.floor(since * rate) + 1);
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.left,
        width: SAFE.right - SAFE.left,
        top: y,
        textAlign: 'center',
        whiteSpace: 'pre',
        fontFamily: FACE.family,
        fontWeight: FACE.weight,
        fontSize: size,
        letterSpacing: '0.14em',
        paddingLeft: '0.14em',
        color: C.parchment,
        opacity: Math.min(1, alpha),
        textShadow: `0 0 ${Math.round(size * 0.55)}px ${rgba(hex, 0.85)}, 0 0 ${Math.round(size * 0.16)}px ${rgba(hex, 0.6)}, 0 1px 4px rgba(0,0,0,0.9)`,
      }}
    >
      {[...text].map((ch, k) => (
        <span key={k} style={{ opacity: k < n ? 1 : 0 }}>
          {ch}
        </span>
      ))}
    </div>
  );
};
