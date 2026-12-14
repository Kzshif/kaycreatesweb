// A check sheet for the mouth: heads in a row, each with its own expression and turn, under one plain
// light and one camera, so the mouth can be seen to read as a mouth (and never as an eye) at every
// angle the films use.
import React from 'react';
import { useVideoConfig } from 'remotion';
import { Stage, type Cam } from '../three/Stage';
import { Figure } from '../three/figure/Figure';
import type { Pose } from '../three/figure/rig';
import { C } from '../kit/tokens';

/** The expressions checked by default: at rest, a smile, worry, anger. */
export const MOUTH_POSES: Record<string, Pose> = {
  rest: {},
  smile: { mouth: { smile: 0.8 }, brows: { lift: 0.15 } },
  worry: { brows: { inner: 0.7, outer: -0.2 } },
  anger: { brows: { furrow: 0.8, inner: -0.4 } },
  ah: { mouth: { open: 0.9, wide: 0.4 } },
  oo: { mouth: { open: 0.6, round: 1 } },
  ee: { mouth: { open: 0.5, wide: 1 } },
  gasp: { mouth: { open: 1 }, brows: { lift: 0.8 } },
  smirk: { mouth: { smile: 0.4, asym: 0.8 } },
};

export const MouthSheet: React.FC<{ who?: string[]; expr?: string[]; facings?: number[]; cam?: Cam }> = ({ who = ['tally-brenn'], expr = ['rest', 'smile', 'worry', 'anger'], facings = [0], cam }) => {
  const { width, height } = useVideoConfig();
  const n = Math.max(who.length, expr.length, facings.length);
  const gap = 0.4;
  return (
    <Stage width={width} height={height} background={C.black} fog={{ color: C.fog, density: 0.01 }} cam={cam ?? { pos: [0, 1.45, 2.6], look: [0, 1.42, 0], fov: 30 }} lens={{ bloom: 0.4 }}>
      <ambientLight intensity={0.3} />
      <hemisphereLight args={['#8C8A86', '#0C0C0E', 0.55]} />
      <directionalLight position={[2, 6, 6]} intensity={2.0} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} />
      {Array.from({ length: n }, (_, i) => {
        const w = who[i % who.length];
        const e = expr[i % expr.length];
        return <Figure key={i} who={w} at={[(i - (n - 1) / 2) * gap, 0, 0]} facing={facings[i % facings.length]} pose={MOUTH_POSES[e] ?? {}} breath={0} line={0.8} />;
      })}
    </Stage>
  );
};
