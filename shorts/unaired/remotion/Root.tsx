// The Unaired Games: every composition. A separate bundle from the finance channel's.
import React from 'react';
import { Composition } from 'remotion';
import { Board, type BoardProps } from './board/Board';
import { Plates, type PlatesProps } from './short/Plates';
import { Short, type ShortProps } from './short/Short';
import { FPS, H, W } from './kit/tokens';

const length = ({ props }: { props: PlatesProps }) => ({
  durationInFrames: Math.max(1, props.timeline?.frames ?? 1),
  ...(props.size ? { width: props.size[0], height: props.size[1] } : {}),
});

export const Root: React.FC = () => (
  <>
    <Composition id="Still" component={Board} width={W} height={H} fps={FPS} durationInFrames={150} defaultProps={{ still: 'test' } as BoardProps} />
    <Composition id="Wide" component={Board} width={1280} height={720} fps={FPS} durationInFrames={150} defaultProps={{ still: 'thumb-wide' } as BoardProps} />
    {/* The 3D plates (their size comes from the props: full size for every frame since v4), and the same at full size for previews. */}
    <Composition id="Plates" component={Plates} width={W / 2} height={H / 2} fps={FPS} durationInFrames={1} defaultProps={{ file: '001', timeline: null } as PlatesProps} calculateMetadata={length} />
    {/* The finished picture: plates under the archive finish, cards, slates and captions, at full size. */}
    <Composition id="Short" component={Short} width={W} height={H} fps={FPS} durationInFrames={1} defaultProps={{ file: '001', timeline: null, plates: null } as ShortProps} calculateMetadata={({ props }: { props: ShortProps }) => ({ durationInFrames: Math.max(1, props.timeline?.frames ?? 1) })} />
    <Composition id="Frame" component={Plates} width={W} height={H} fps={FPS} durationInFrames={1} defaultProps={{ file: '001', timeline: null } as PlatesProps} calculateMetadata={length} />
  </>
);
