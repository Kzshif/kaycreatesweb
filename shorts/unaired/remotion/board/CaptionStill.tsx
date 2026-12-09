// Still 4: a caption over the goodbye room, wide. Margit's line types on word by word; the word she
// is saying burns in District 5's yellow, the words already said settle back to paper.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { Cam } from '../three/Stage';
import { Finish } from '../kit/finish';
import { Captions } from '../kit/Caption';
import { chunkWords, type Word } from '../kit/captions';
import { Goodbye } from './Goodbye';

/** Margit's line, timed as Whisper would give it (seconds). */
const LINE: Word[] = [
  { text: 'Then', start: 0.4, end: 0.62, who: 'margit-brenn' },
  { text: "don't", start: 0.64, end: 0.92, who: 'margit-brenn' },
  { text: 'use', start: 0.95, end: 1.14, who: 'margit-brenn' },
  { text: 'it.', start: 1.16, end: 1.48, who: 'margit-brenn' },
  { text: 'Carry', start: 2.05, end: 2.4, who: 'margit-brenn' },
  { text: 'it.', start: 2.42, end: 2.75, who: 'margit-brenn' },
];
const CHUNKS = chunkWords(LINE);

export const CaptionStill: React.FC<{ cam?: Cam }> = ({ cam }) => (
  <AbsoluteFill>
    <Finish grain={0.085} vignette={0.45}>
      <Goodbye
        cam={cam ?? { pos: [-0.4, 1.35, 2.15], look: [0.32, 1.0, -0.6], fov: 50 }}
        offer={{ fwd: 0.9, out: 0.05, bend: 0.55 }}
        lens={{ focus: [0.3, 1.2, -0.5], range: 1.6, bokeh: 3, bloom: 0.8, bloomThreshold: 0.8, vignette: 0.6 }}
      />
    </Finish>
    <Captions chunks={CHUNKS} />
  </AbsoluteFill>
);
