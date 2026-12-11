// A 2D canvas redrawn every frame by a function of the frame: the faces on the fog, the print clipped to
// a file card. Drawn in a layout effect, so the frame is complete before Remotion captures it.
import React, { useLayoutEffect, useRef } from 'react';
import { useCurrentFrame } from 'remotion';

export const CanvasDraw: React.FC<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, frame: number) => void; style?: React.CSSProperties }> = ({ width, height, draw, style }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const frame = useCurrentFrame();
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    draw(ctx, frame);
  });
  return <canvas ref={ref} width={width} height={height} style={{ position: 'absolute', left: 0, top: 0, width, height, ...style }} />;
};
