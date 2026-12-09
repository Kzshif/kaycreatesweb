// The cover for File 001, "The Count": the brass pump key on its cord in Margit's hand, rendered from
// the goodbye-room scene itself with a macro lens. One object, the district's yellow the only colour.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { Cam, V3 } from '../three/Stage';
import { Goodbye } from './Goodbye';
import { Finish } from '../kit/finish';
import { ThumbText, type ThumbLayout, type ThumbSpec } from '../kit/Thumb';
import { districtHex } from '../kit/tokens';

/** Where the key hangs in the goodbye room (Margit's left hand, offer pose): from rig.solve. */
export const KEY: V3 = [0.108, 1.138, -0.439];

export const T001: ThumbSpec = { game: 23, file: 1, words: 'Count to sixty', stamp: 'UNAIRED', district: '5' };

const CAMS: Record<ThumbLayout, Cam> = {
  // From the goodbye close-up's own direction, close in: the key against the dark wall under the sill.
  tall: { pos: [0.007, 1.218, 0.003], look: [0.108, 1.11, -0.44], fov: 24 },
  wide: { pos: [0.02, 1.2, -0.13], look: [0.15, 1.13, -0.44], fov: 22 },
};

export const Thumb001: React.FC<{ layout: ThumbLayout; cam?: Cam }> = ({ layout, cam }) => (
  <AbsoluteFill>
    <Finish grain={0.06} vignette={0.62} contrast={1.18}>
      <Goodbye brass cam={cam ?? CAMS[layout]} lens={{ focus: KEY, range: 0.05, bokeh: 6, bloom: 0.9, bloomThreshold: 0.72, vignette: 0.7 }}>
        {/* The one saturated light: District 5's yellow, from behind and above the key. */}
        <pointLight position={[KEY[0] + 0.05, KEY[1] + 0.07, KEY[2] - 0.11]} intensity={0.05} distance={0.6} decay={2} color={districtHex('5')} />
      </Goodbye>
    </Finish>
    <ThumbText {...T001} layout={layout} />
  </AbsoluteFill>
);
