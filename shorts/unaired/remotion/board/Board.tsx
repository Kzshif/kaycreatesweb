// The style board: ten stills that fix the look before the pipeline is built.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Type } from '../kit/fonts';
import { C } from '../kit/tokens';
import { TestLineup } from './TestLineup';
import { Debug } from './Debug';
import { Arena } from './Arena';
import { QuarryDebug } from './QuarryDebug';
import { CardStill } from './Card';
import { Goodbye } from './Goodbye';
import { CaptionStill } from './CaptionStill';
import { SquareStill } from './Square';
import { Night } from './Night';
import { ArchiveStill } from './ArchiveStill';
import { Capitol } from './Capitol';
import { COVERS, Thumb001 } from './Thumbs';
import { FacesSheet } from './FacesSheet';
import { MouthSheet } from './MouthSheet';
import type { ThumbLayout } from '../kit/Thumb';

import type { Cam, V3 } from '../three/Stage';

/** `cam`, `at` and `facing` override a still's camera and hero mark, for framing tests. 'cover' draws `file`'s cover. */
export type BoardProps = { still: string; cam?: Cam; at?: V3; facing?: number; file?: string; layout?: ThumbLayout; who?: string[]; expr?: string[]; facings?: number[] };

const Cover: React.FC<{ file?: string; layout: ThumbLayout; cam?: Cam }> = ({ file, layout, cam }) => {
  const C1 = file ? COVERS[file] : undefined;
  if (!C1) throw new Error(`No cover for file ${file}: add it to COVERS in board/Thumbs.tsx`);
  return <C1 layout={layout} cam={cam} />;
};

export const Board: React.FC<BoardProps> = ({ still, cam, at, facing, file, layout, who, expr, facings }) => (
  <AbsoluteFill style={{ background: C.black }}>
    <Type>{still === 'test' ? <TestLineup who={who} facing={facing} cam={cam} /> : still === 'debug' ? <Debug lens={false} /> : still === 'debug-lens' ? <Debug lens /> : still === 'card' ? <CardStill /> : still === 'goodbye' ? <Goodbye cam={cam} /> : still === 'caption' ? <CaptionStill cam={cam} /> : still === 'square' ? <SquareStill cam={cam} /> : still === 'night' ? <Night cam={cam} at={at} facing={facing} /> : still === 'archive' ? <ArchiveStill cam={cam} /> : still === 'capitol' ? <Capitol cam={cam} at={at} facing={facing} /> : still === 'cover' ? <Cover file={file} layout={layout ?? 'tall'} cam={cam} /> : still === 'thumb' ? <Thumb001 layout="tall" cam={cam} /> : still === 'thumb-wide' ? <Thumb001 layout="wide" cam={cam} /> : still === 'arena' ? <Arena cam={cam} at={at} facing={facing} /> : still === 'qtop' ? <QuarryDebug view="top" /> : still === 'qside' ? <QuarryDebug view="side" /> : still === 'faces' ? <FacesSheet /> : still === 'mouths' ? <MouthSheet who={who} expr={expr} facings={facings} cam={cam} /> : null}</Type>
  </AbsoluteFill>
);
