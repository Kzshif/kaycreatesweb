import React from 'react';
import { useVideoConfig } from 'remotion';
import { Stage } from '../three/Stage';
import { Figure } from '../three/figure/Figure';
import { C } from '../kit/tokens';

const WHO = ['tally-brenn', 'tor-ashlar', 'ivo-sett', 'cameo-vane', 'ansel-kerf', 'merle-fold', 'wynn-davey', 'margit-brenn', 'hollis-vale', 'tertius-bloom', 'nim-brenn@8', 'davin-strake', 'archivist'];

export const TestLineup: React.FC = () => {
  const { width, height } = useVideoConfig();
  return (
    <Stage width={width} height={height} background={C.black} fog={{ color: C.fog, density: 0.035 }} cam={{ pos: [0, 1.4, 11], look: [0, 0.95, 0], fov: 34 }} lens={{ bloom: 0.8 }}>
      <ambientLight intensity={0.25} />
      <hemisphereLight args={['#8C8A86', '#0C0C0E', 0.5]} />
      <directionalLight position={[3, 8, 6]} intensity={2.2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-bias={-0.0004} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={'#1E1E22'} roughness={0.95} />
      </mesh>
      {WHO.map((w, i) => {
        const row = i < 7 ? 0 : 1;
        const col = row === 0 ? i - 3 : i - 7 - 2.5;
        return <Figure key={w} who={w} at={[col * 0.85, 0, row === 0 ? 0.8 : -1.2]} facing={0} cord={w === 'archivist' ? { district: '8', knots: 1 } : undefined} />;
      })}
    </Stage>
  );
};
