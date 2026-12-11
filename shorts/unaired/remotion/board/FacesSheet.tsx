// A check sheet: every face the 23rd casts on the fog, in its district's light, with its record line.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { CanvasDraw } from '../kit/CanvasDraw';
import { FACES, NIGHT1, NIGHT2, drawFace, drawRecord } from '../kit/faces';
import { TYPE, districtHex } from '../kit/tokens';

export const FacesSheet: React.FC = () => (
  <AbsoluteFill style={{ background: '#0B0C0F' }}>
    <CanvasDraw
      width={1080}
      height={1920}
      draw={(ctx, frame) => {
        [...NIGHT1, ...NIGHT2].forEach((k, i) => {
          const f = FACES[k];
          const cx = 180 + (i % 3) * 360;
          const cy = 200 + Math.floor(i / 3) * 440;
          const o = { hex: districtHex(f.district), frame: frame + i * 5 };
          drawFace(ctx, f, cx, cy, 105, o);
          drawRecord(ctx, f, cx, cy + 205, 19, { ...o, font: TYPE.record });
        });
      }}
    />
  </AbsoluteFill>
);
