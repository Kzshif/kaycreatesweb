// Still 9: the Gamemakers' control room, the night of day 4 (TY23). Severa Lusk stands over the model
// of the Stair with her stylus raised, head tilted. Five pins are left in it, one for each tribute
// still alive; behind her, through the glass, the Capitol's towers.
import React from 'react';
import * as THREE from 'three';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage, type Cam, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { Figure } from '../three/figure/Figure';
import { Motes } from '../three/fx';
import { CapitolRoom, onModel, ROOM, type Pin } from '../three/sets/Capitol';
import { STAIR } from '../three/sets/Quarry';
import { Finish } from '../kit/finish';

// Night of day 4: the water stands below T6 (it fell a terrace a day from T4 on day 2).
const WATER = 6;
const mid = (n: number) => (n - 0.5) * STAIR.ledge; // the middle of terrace n's ledge, from the rim line
// The five left after day 4 (bible/roster23.csv): Tor 2, Tally 5, Lina 6, Ansel 7, Wynn 12.
export const PINS: Pin[] = [
  { district: '12', at: onModel(8, -(STAIR.halfZ - mid(6)), 6) }, // Wynn, at the T6 tunnel mouth
  { district: '7', at: onModel(-3, -(STAIR.halfZ - mid(3)), 3) }, // Ansel, under the crane
  { district: '2', at: onModel(-(STAIR.halfX - mid(2)), 8, 2) }, // Tor, high on the west side
  { district: '5', at: onModel(STAIR.halfX - mid(5), -6, 5) }, // Tally, low on the east side
  { district: '6', at: onModel(-20, STAIR.halfZ - mid(4), 4) }, // Lina, on the near wall
];

export const SEVERA: V3 = [0.12, 0, -0.85];

/** A soft cool fill from the consoles off to the left, aimed at her chest. */
const FrontFill: React.FC<{ at: V3; target: V3 }> = ({ at, target }) => {
  const ref = React.useRef<THREE.SpotLight>(null);
  React.useLayoutEffect(() => {
    ref.current!.target.position.set(...target);
    ref.current!.target.updateMatrixWorld();
  });
  return <spotLight ref={ref} position={at} angle={0.32} penumbra={1} intensity={7} distance={7} decay={2} color="#C9CED4" />;
};

export const Capitol: React.FC<{ cam?: Cam; at?: V3; facing?: number }> = ({ cam, at, facing }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const drift = f / 900;
  const head: V3 = [(at ?? SEVERA)[0], 1.6, (at ?? SEVERA)[2]];
  return (
    <Finish grain={0.085} vignette={0.5}>
      <Stage
        width={width}
        height={height}
        background="#09090B"
        fog={{ color: '#2C2A26', density: 0.0022 }}
        exposure={1.0}
        cam={cam ?? { pos: [0.35 - drift, 2.1, 2.4], look: [0.04, 1.25, -0.55], fov: 36 }}
        lens={{ focus: head, range: 0.9, bokeh: 7, bloom: 1.0, bloomThreshold: 0.8, vignette: 0.6 }}
      >
        <Sky horizon="#2C2A26" zenith="#060608" ground="#0A0A0C" glow="#4A463B" glowDir={[0, -0.02, -1]} glowSize={0.5} env={0.5} />
        <hemisphereLight args={['#2A2A30', '#08080A', 0.12]} />
        {/* The city behind her: a cool rim through the glass. */}
        <directionalLight position={[0.5, 2.5, -10]} intensity={0.9} color="#9EA5AD" />
        <CapitolRoom frame={f} waterBelow={WATER} pins={PINS} />
        <FrontFill at={[-1.6, 2.4, 1.2]} target={[0.1, 1.45, -0.85]} />
        <Figure
          who="severa-lusk"
          at={at ?? SEVERA}
          facing={facing ?? 0.18}
          hold={{ R: 'stylus' }}
          glow={0.2}
          pose={{
            // Chin up: she looks down her nose at the model, head tilted with curiosity.
            head: { pitch: -0.12, yaw: -0.08, roll: 0.14 },
            // Painted brows, high, thin and peaked: one lifted higher, amused.
            brows: { inner: 0.05, outer: -0.15, lift: 1.0, asym: 0.45 },
            // The stylus raised at her chest, ready to click: three clicks, then an order.
            armR: { fwd: 0.4, out: 0.12, bend: 2.0, twist: 0.9 },
          }}
          free={['armR']}
        />
        <Motes box={[-1.2, 0.9, -1.6, 1.2, 2.6, 0.8]} count={140} frame={f} size={0.004} opacity={0.45} fall={0.0005} color="#E9E1CF" />
      </Stage>
    </Finish>
  );
};

export { ROOM };
