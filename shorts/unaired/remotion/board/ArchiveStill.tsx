// Still 6: the archive. An aisle of film cans running into the dark under hanging lamps. At eye
// level on the right, under the second lamp, one slot is empty: a clean ring in the dust.
import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage, type Cam } from '../three/Stage';
import { Sky } from '../three/env';
import { LightShaft, Motes } from '../three/fx';
import { AISLE, ArchiveAisle, slotAt, type Slot } from '../three/sets/Archive';
import { Finish } from '../kit/finish';

export const GAP: Slot = { side: 1, bay: 4, shelf: 3, slot: 1 };

export const ArchiveStill: React.FC<{ cam?: Cam }> = ({ cam }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const g = slotAt(GAP);
  const creep = f / 600;
  return (
    <Finish grain={0.09} vignette={0.55}>
      <Stage
        width={width}
        height={height}
        background="#0C0C0E"
        fog={{ color: '#0E0E10', density: 0.085 }}
        exposure={1.05}
        cam={cam ?? { pos: [-0.6, 1.5, 2.4 - creep], look: [0.9, 1.35, -4.5 - creep], fov: 44 }}
        lens={{ focus: g, range: 2.4, bokeh: 2.6, bloom: 0.9, bloomThreshold: 0.75, vignette: 0.7 }}
      >
        <Sky horizon="#1D1C1A" zenith="#0B0B0C" ground="#0A0A0B" glow="#3A352C" glowDir={[0, 1, 0]} glowSize={0.6} env={0.5} />
        <hemisphereLight args={['#2A2824', '#0A0A0B', 0.12]} />
        <ArchiveAisle gap={GAP} />
        {[0, 1, 2].map((i) => (
          <LightShaft key={i} from={[0, AISLE.ceiling - 1.6, AISLE.z0 - 1.6 - i * AISLE.lampEvery]} to={[0, 0, AISLE.z0 - 1.6 - i * AISLE.lampEvery]} radius={1.15} opacity={i === 0 ? 0.04 : 0.028} color="#F3DDB4" />
        ))}
        <Motes box={[-1, 0.3, AISLE.z0 - 2.6, 1, 2.6, AISLE.z0 - 0.2]} count={240} frame={f} size={0.006} opacity={0.6} fall={0.0008} color="#F3E3C2" />
      </Stage>
    </Finish>
  );
};
