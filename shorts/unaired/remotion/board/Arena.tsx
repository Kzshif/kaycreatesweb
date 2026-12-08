// Still 2: the Stair on the morning of day 2. The water has fallen below T4; crates break the
// surface; the crane's base is out. Tally stands on the near T3 ledge, counting under her breath.
import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../three/Stage';
import { Figure } from '../three/figure/Figure';
import { FogBank, LightShaft, Motes, SkyDome } from '../three/fx';
import { Quarry, STAIR, terraceY } from '../three/sets/Quarry';

export const Arena: React.FC = () => {
  const { width, height } = useVideoConfig();
  const f = useCurrentFrame();
  const water = 4;
  const wy = terraceY(water) - 0.6;
  const ledgeZ = STAIR.halfZ - 2 * STAIR.ledge - 1.2; // on the near T3 ledge
  const eye = terraceY(3) + 1.55;
  const tally: [number, number, number] = [4.2, terraceY(3), ledgeZ - 7.5];
  const push = f / 150;
  return (
    <Stage
      width={width}
      height={height}
      background={'#3C3E44'}
      fog={{ color: '#3E4046', density: 0.0105 }}
      exposure={1.0}
      cam={{ pos: [7.5 - push * 0.3, eye + 0.4, ledgeZ + push * -0.8], look: [-2, -4.5, -STAIR.halfZ], fov: 31 }}
      lens={{ focus: [-4, -6, -STAIR.halfZ + 8], range: 90, bokeh: 1.6, bloom: 0.75, bloomThreshold: 0.85, vignette: 0.62 }}
    >
      <SkyDome horizon="#6A6C71" zenith="#25262A" glow="#5E5B54" glowDir={[-0.6, 0.3, -1]} glowSize={0.55} />
      <hemisphereLight args={['#B4B6BC', '#141416', 1.05]} />
      <directionalLight
        position={[-32, 58, 36]}
        intensity={1.9}
        color={'#EFE7D4'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={70}
        shadow-camera-bottom={-70}
        shadow-camera-far={220}
        shadow-bias={-0.0008}
        shadow-normalBias={0.05}
      />
      <Quarry waterBelow={water} frame={f} crates={[3, 4]} />
      <Figure who="tally-brenn" at={tally} facing={Math.PI + 0.35} breath={1.6} pose={{ head: { pitch: 0.28, yaw: -0.2 }, armR: { fwd: 0.06, out: 0.06, bend: 0.4 }, armL: { fwd: 0.1, bend: 0.2 } }} glow={0.16} />
      {/* Far off: Ansel climbing the crane's ladder; Cameo working the far T3 ledge. */}
      <Figure who="ansel-kerf" at={[-6.6, terraceY(4) + 9.5, -(STAIR.halfZ - 3 * STAIR.ledge - STAIR.ledge * 0.55) + 1.45]} facing={Math.PI} glow={0.35} shadows={false} pose={{ armL: { fwd: 2.7, bend: 0.25 }, armR: { fwd: 2.4, bend: 0.5 }, legR: { fwd: 0.6, bend: 1.0 } }} />
      <Figure who="cameo-vane" at={[-19, terraceY(3), -(STAIR.halfZ - 2 * STAIR.ledge - 1.6)]} facing={0.5} glow={0.35} shadows={false} />
      <FogBank at={[0, wy + 1.0, -6]} size={[100, 80]} opacity={0.42} seed={2} frame={f} color="#8A8C92" />
      <FogBank at={[-12, terraceY(2) - 1.5, -STAIR.halfZ + 6]} size={[90, 30]} opacity={0.22} seed={5} frame={f} color="#9A9CA2" />
      <LightShaft from={[-46, 60, -30]} to={[-14, wy, -16]} radius={10} opacity={0.06} />
      <LightShaft from={[-40, 60, -40]} to={[2, wy, -24]} radius={7} opacity={0.05} />
      <Motes box={[-2, eye - 2, ledgeZ - 14, 12, eye + 3, ledgeZ - 2]} count={120} frame={f} size={0.045} opacity={0.3} />
    </Stage>
  );
};
