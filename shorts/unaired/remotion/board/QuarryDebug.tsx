import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../three/Stage';
import { Quarry } from '../three/sets/Quarry';

export const QuarryDebug: React.FC<{ view: 'top' | 'side' }> = ({ view }) => {
  const { width, height } = useVideoConfig();
  const f = useCurrentFrame();
  const cam = view === 'top' ? { pos: [0, 160, 1] as [number, number, number], look: [0, -20, 0] as [number, number, number], fov: 50 } : { pos: [0, 30, 120] as [number, number, number], look: [0, -20, 0] as [number, number, number], fov: 50 };
  return (
    <Stage width={width} height={height} background={'#203040'} cam={cam}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[30, 80, 40]} intensity={2.5} />
      <Quarry waterBelow={4} frame={f} crates={[3, 4]} />
    </Stage>
  );
};
