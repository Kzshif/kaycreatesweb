// Still 2: the Stair, morning of day 2. The water has fallen below T4, crates have surfaced, the
// crane's base is out of the water. Tally stands at the rim with her back to us, looking down.
import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage, type Cam, type V3 } from '../three/Stage';
import { Figure } from '../three/figure/Figure';
import { FogBank, LightShaft, Motes } from '../three/fx';
import { Sky } from '../three/env';
import { Quarry, STAIR, terraceY } from '../three/sets/Quarry';

export const Arena: React.FC<{ cam?: Cam; at?: V3; facing?: number }> = ({ cam, at, facing }) => {
  const { width, height } = useVideoConfig();
  const f = useCurrentFrame();
  const water = 4;
  const wy = terraceY(water) - 0.6;
  const push = f / 150; // a slow creep forward over five seconds
  const tally: V3 = at ?? [46, 0, STAIR.halfZ - 2.5];
  return (
    <Stage
      width={width}
      height={height}
      background={'#3E4045'}
      fog={{ color: '#45474C', density: 0.0094 }}
      exposure={1.0}
      cam={cam ?? { pos: [56 - push * 0.5, 6 - push * 0.1, STAIR.halfZ + 6 - push * 0.6], look: [-10, -11, -14], fov: 46 }}
      lens={{ focus: [-4, -10, -6], range: 70, bokeh: 1.4, bloom: 0.6, bloomThreshold: 0.88, vignette: 0.6 }}
    >
      <Sky horizon="#74767B" zenith="#25262A" ground="#1C1D20" glow="#6E6A60" glowDir={[-0.45, 0.3, -1]} glowSize={0.5} env={0.9} />
      <directionalLight
        position={[-58, 52, 34]}
        intensity={2.2}
        color={'#E9E4D8'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-75}
        shadow-camera-right={75}
        shadow-camera-top={75}
        shadow-camera-bottom={-75}
        shadow-camera-far={240}
        shadow-bias={-0.0006}
        shadow-normalBias={0.06}
      />
      <Quarry waterBelow={water} frame={f} crates={[2, 3, 4]} />
      <Figure who="tally-brenn" at={tally} facing={facing ?? -2.6} breath={1.5} pose={{ lean: 0.04, head: { pitch: 0.5, yaw: 0.1, roll: 0.08 }, shoulders: { raise: 0.012, fwd: 0.012 }, armL: { fwd: 0.35, out: 0.05, bend: 2.15, twist: 1.25 }, armR: { fwd: 0.06, out: 0.06, bend: 0.3 } }} glow={0.15} />
      {/* Across the bowl: Ansel climbing the crane; Cameo on the far T3 ledge. */}
      <Figure who="ansel-kerf" at={[-6.6, terraceY(4) + 9.5, -(STAIR.halfZ - 3 * STAIR.ledge - STAIR.ledge * 0.55) + 1.45]} facing={Math.PI} glow={0.4} shadows={false} pose={{ armL: { fwd: 2.7, bend: 0.25 }, armR: { fwd: 2.4, bend: 0.5 }, legR: { fwd: 0.6, bend: 1.0 } }} />
      <Figure who="cameo-vane" at={[-19, terraceY(3), -(STAIR.halfZ - 2 * STAIR.ledge - 1.6)]} facing={0.5} glow={0.4} shadows={false} />
      {/* Morning fog lying on the water and lifting off the lower terraces. */}
      {/* Standing mist at the foot of the far wall, where the eye looks through the most of it. */}
      <FogBank at={[-6, wy + 2.4, -STAIR.halfZ + 18]} size={[64, 8]} rotation={[0, 0, 0]} opacity={0.18} seed={7} frame={f} color="#A9ABAF" />
      <FogBank at={[10, wy + 1.6, -4]} size={[54, 6]} rotation={[0, 0, 0]} opacity={0.12} seed={9} frame={f} color="#A9ABAF" />
      <LightShaft from={[-62, 58, -6]} to={[-16, wy, -12]} radius={9} opacity={0.07} />
      <LightShaft from={[-60, 58, -18]} to={[-2, wy, -20]} radius={6} opacity={0.05} />
      <Motes box={[-4, -1, STAIR.halfZ - 10, 8, 5, STAIR.halfZ + 4]} count={90} frame={f} size={0.04} opacity={0.28} />
    </Stage>
  );
};
