// The Unaired Games: every composition. A separate bundle from the finance channel's.
import React from 'react';
import { Composition } from 'remotion';
import { Board, type BoardProps } from './board/Board';
import { FPS, H, W } from './kit/tokens';

export const Root: React.FC = () => (
  <>
    <Composition id="Still" component={Board} width={W} height={H} fps={FPS} durationInFrames={150} defaultProps={{ still: 'test' } as BoardProps} />
    <Composition id="Wide" component={Board} width={1280} height={720} fps={FPS} durationInFrames={150} defaultProps={{ still: 'thumb-wide' } as BoardProps} />
  </>
);
