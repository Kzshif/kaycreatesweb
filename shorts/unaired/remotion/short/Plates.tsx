// The 3D plates of a Short: each frame draws whichever 3D shot it falls in. Rendered at full size on
// every frame and cached per shot (tools/plates.mjs); the compositor lays them under the archive
// finish, the records and the captions. The same component at full size is the
// preview used to frame shots and to render covers.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { FILES } from '../files';
import type { Timeline } from '../files/timing';
import { SCENES } from '../scenes';
import { ShotLight, shotLight } from '../three/Stage';
import { isPlated } from '../scenes/plated';
import { shotAt } from './locate';
import { Speech } from '../three/figure/speech';

export type PlatesProps = {
  file: string;
  timeline: Timeline | null;
  /** Plate size in px; the composition's own size when absent. */
  size?: [number, number];
};

export const Plates: React.FC<PlatesProps> = ({ file, timeline }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const sc = FILES[file];
  if (!sc || !timeline) throw new Error(`Plates need a script and a timeline (file ${file})`);
  const ctx = shotAt(sc, timeline, f);
  const Scene = isPlated(ctx.shot.scene) ? SCENES[ctx.shot.scene] : null;
  return (
    <AbsoluteFill style={{ background: '#0C0C0E' }}>
      {Scene ? (
        <ShotLight.Provider value={shotLight(ctx.shot.set)}>
          <Speech.Provider value={{ t: ctx.t, lines: ctx.lines }}>
            <Scene ctx={ctx} width={width} height={height} />
          </Speech.Provider>
        </ShotLight.Provider>
      ) : null}
    </AbsoluteFill>
  );
};
