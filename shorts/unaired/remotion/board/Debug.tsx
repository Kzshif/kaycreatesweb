import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { useThree } from '@react-three/fiber';
import { Stage } from '../three/Stage';

const Info: React.FC = () => {
  const gl = useThree((s) => s.gl);
  const ctx = gl.getContext();
  const dbg = ctx.getExtension('WEBGL_debug_renderer_info');
  // eslint-disable-next-line no-console
  console.log('WebGL', ctx instanceof WebGL2RenderingContext ? 'webgl2' : 'webgl1', dbg ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?');
  return null;
};

export const Debug: React.FC<{ lens: boolean }> = ({ lens }) => {
  const { width, height } = useVideoConfig();
  const f = useCurrentFrame();
  return (
    <Stage width={width} height={height} background={'#334455'} cam={{ pos: [0, 1.5, 6], look: [0, 1, 0], fov: 40 }} lens={lens ? { bloom: 0.5 } : undefined}>
      <Info />
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 5, 4]} intensity={2} />
      <mesh position={[0, 1, 0]} rotation={[0.3, f * 0.05, 0]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="orange" />
      </mesh>
    </Stage>
  );
};
