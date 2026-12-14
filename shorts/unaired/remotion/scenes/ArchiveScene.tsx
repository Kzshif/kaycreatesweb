// The Capitol Broadcast Archive: the aisle of reel cans under hanging lamps, and the one empty slot,
// a clean ring in the dust at eye level on the right. Views (shot.set.view): 'push', one slow move
// down the aisle into the gap. A script's own cam overrides the view. No one is drawn here.
import React from 'react';
import { Stage, type Cam, type Lens, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { LightShaft, Motes } from '../three/fx';
import { AISLE, ArchiveAisle, slotAt, type Slot } from '../three/sets/Archive';
import { camAt, lensAt, setting, type ShotCtx } from './acting';

/** The empty slot: right of the aisle, fifth bay, fourth board, middle of the bay. */
export const GAP: Slot = { side: 1, bay: 4, shelf: 3, slot: 1 };

const g = slotAt(GAP);
const VIEWS: Record<string, { cam: { from: Cam; to?: Cam }; lens: Lens }> = {
  push: {
    cam: {
      from: { pos: [-0.55, 1.52, 2.6], look: [0.95, 1.36, -4.6], fov: 44 },
      to: { pos: [-0.05, 1.47, -1.55], look: [g[0], g[1] + 0.02, g[2]], fov: 40 },
    },
    lens: { focus: g, range: 2.2, bokeh: 2.6, bloom: 0.9, bloomThreshold: 0.75, vignette: 0.7 },
  },
};

export const ArchiveScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const view = VIEWS[setting(shot, 'view', 'push')] ?? VIEWS.push;
  const cam = camAt(shot.cam ?? { ...view.cam, ease: 'inOut' }, t / dur, view.cam.from);
  const lens = lensAt(shot.lens, t / dur, view.lens);
  return (
    <Stage width={width} height={height} background="#0C0C0E" fog={{ color: '#0E0E10', density: 0.085 }} exposure={1.05} cam={cam} lens={lens} air={{ kind: 'dust', density: 1.3, seed: 31, beams: [0, 1, 2].map((i) => ({ from: [0, AISLE.ceiling - 1.6, AISLE.z0 - 1.6 - i * AISLE.lampEvery] as V3, to: [0, 0, AISLE.z0 - 1.6 - i * AISLE.lampEvery] as V3, radius: 1.15 })) }}>
      <Sky horizon="#1D1C1A" zenith="#0B0B0C" ground="#0A0A0B" glow="#3A352C" glowDir={[0, 1, 0]} glowSize={0.6} env={0.5} />
      <hemisphereLight args={['#2A2824', '#0A0A0B', 0.12]} />
      <ArchiveAisle gap={GAP} />
      {[0, 1, 2].map((i) => (
        <LightShaft key={i} from={[0, AISLE.ceiling - 1.6, AISLE.z0 - 1.6 - i * AISLE.lampEvery]} to={[0, 0, AISLE.z0 - 1.6 - i * AISLE.lampEvery]} radius={1.15} opacity={i === 0 ? 0.04 : 0.028} color="#F3DDB4" />
      ))}
      <Motes box={[-1, 0.3, AISLE.z0 - 6.5, 1.3, 2.6, AISLE.z0 - 0.2]} count={320} frame={f} size={0.006} opacity={0.6} fall={0.0008} color="#F3E3C2" />
    </Stage>
  );
};
