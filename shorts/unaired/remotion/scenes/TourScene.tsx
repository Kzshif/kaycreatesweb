// The Victory Tour, TY18, first stop: District 12's square in winter. Ilse Sett alone at the lectern
// on a plank stage in front of the Justice Building, a small crowd in the snow.
//
// Slot: ilse. Views (shot.set.view):
//   'wide'    the tour camera on its scaffold at the back of the square, over the crowd's heads;
//   'lectern' medium, from the foot of the stage and to her left, so the split in her LEFT brow reads;
//   'cord'    close on her left hand on the lectern's edge, the violet cord at the wrist.
// Settings: card = 'auto' (on the lectern once her right hand has let it go) | 'none'.
// A shot can be frozen (set.freeze): the plate renderer draws its first frame only.
import React from 'react';
import { Stage, type Cam, type Lens, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { Motes } from '../three/fx';
import { Figure } from '../three/figure/Figure';
import { Crowd, DRESS } from '../three/figure/Crowd';
import { LecternCard, STAGE, TourSquare, tourCrowd } from '../three/sets/Tour';
import { actAs, camAt, kitOff, lensAt, setting, type ShotCtx } from './acting';

/** Both hands resting on the lectern's top, elbows bent: her arms, as the tour found her. */
export const ON_LECTERN = { fwd: 0.45, out: 0.16, bend: 1.1, twist: 0.3 };
/** The right hand holding the speech card up to read. */
export const READING = { fwd: 0.55, out: 0.1, bend: 1.6, twist: 0.5 };

const [sx, sy, sz] = STAGE.spot;
/** Her head and her left wrist (where the cord sits) in the world, for framing and focus. */
const HEAD: V3 = [sx, sy + 1.53, sz + 0.04];
export const WRIST: V3 = [sx + 0.156, sy + 1.007, sz + 0.379];

const VIEWS: Record<string, { cam: Cam; lens: Lens; line: number; snow: { box: [number, number, number, number, number, number]; count: number; size: number } }> = {
  wide: {
    cam: { pos: [0.2, 7.5, 24], look: [0.5, 2.2, -1.2], fov: 27 },
    lens: { focus: [sx, sy + 1.1, sz], range: 7, bokeh: 1.1, bloom: 0.7, bloomThreshold: 0.8, vignette: 0.75 },
    line: 1,
    snow: { box: [-6, 0.2, -3, 6, 10, 22], count: 1700, size: 0.055 },
  },
  lectern: {
    cam: { pos: [1.6, 1.55, 2.2], look: [sx, sy + 1.32, sz + 0.07], fov: 28 },
    lens: { focus: HEAD, range: 0.9, bokeh: 3.2, bloom: 0.8, bloomThreshold: 0.78, vignette: 0.7 },
    line: 0.8,
    snow: { box: [-1.2, 1.3, -2.2, 3, 4.6, 2.0], count: 320, size: 0.02 },
  },
  cord: {
    cam: { pos: [WRIST[0] + 0.5, WRIST[1] + 0.37, WRIST[2] + 0.54], look: WRIST, fov: 26 },
    lens: { focus: WRIST, range: 0.12, bokeh: 5, bloom: 1.0, bloomThreshold: 0.7, vignette: 0.8 },
    line: 0.6,
    snow: { box: [WRIST[0] - 0.4, WRIST[1] - 0.1, WRIST[2] - 0.5, WRIST[0] + 0.7, WRIST[1] + 0.9, WRIST[2] + 0.6], count: 70, size: 0.008 },
  },
};

const CROWD = tourCrowd();

export const TourScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const viewKey = setting(shot, 'view', 'wide');
  const view = VIEWS[viewKey] ?? VIEWS.wide;
  const cam = camAt(shot.cam, t / dur, view.cam);
  const lens = lensAt(shot.lens, t / dur, view.lens);

  // Ilse at the lectern: hands resting on its top, head a little down. The script's keys move her.
  const ilse = actAs(
    'ilse-sett',
    {
      mark: STAGE.spot,
      facing: 0,
      breath: 1.2,
      free: ['armL', 'armR'],
      pose: { lean: 0.04, armL: ON_LECTERN, armR: ON_LECTERN, brows: { inner: 0.15 } },
      hold: {},
    },
    shot.act?.ilse,
    ctx,
  );
  // The card lies face down on the lectern once her right hand has let it go.
  const cardDown = setting<string>(shot, 'card', 'auto') !== 'none' && ilse.hold.R !== 'card';

  return (
    <Stage width={width} height={height} background="#232428" fog={{ color: '#55585E', density: viewKey === 'wide' ? 0.018 : 0.03 }} exposure={1.0} cam={cam} lens={lens} air={{ kind: 'snow', density: 1, seed: 43, wind: [0.18, 0, 0.05] }}>
      <Sky horizon="#6A6E75" zenith="#2A2D33" ground="#18181B" glow="#B5AFA3" glowDir={[-0.35, 0.12, -1]} glowSize={0.5} env={0.55} />
      <hemisphereLight args={['#8A8F97', '#2A2A2D', 0.32]} />
      {/* A low, cool winter key from high front-right; the lamps give the only warm light. */}
      <directionalLight
        position={[7, 11, 12]}
        intensity={1.45}
        color="#C3CAD4"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-far={45}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <TourSquare frame={f} />
      {viewKey === 'wide' ? <Crowd people={CROWD} glow={0.07} seed={18} dress={DRESS.coats} /> : null}
      <Figure
        who="ilse-sett"
        at={ilse.mark}
        facing={ilse.facing}
        pose={ilse.pose}
        breath={ilse.breath}
        hold={ilse.hold}
        free={ilse.free}
        without={kitOff(ctx.sc, 'ilse-sett', ctx.index)}
        cord={{ district: '8', knots: 1 }}
        glow={viewKey === 'wide' ? 0.22 : 0.16}
        line={view.line}
      />
      {cardDown ? <LecternCard x={sx - 0.17} z={sz + 0.5} /> : null}
      <Motes box={view.snow.box} count={view.snow.count} frame={f} seed={29} size={view.snow.size} opacity={0.75} fall={0.0035} color="#E4E6E8" />
    </Stage>
  );
};
