// The 17th's arena, from the one clip that survived: feed 3, locked off on a mast at dusk. Tall grass to
// the horizon, the grain elevator against the last light, and two figures sitting back to back in a
// patch of grass they have flattened. They do not move. The grass does.
//
// Slots: ilse, emmer. Views (shot.set.view): 'feed', the mast camera (the default).
import React from 'react';
import { Stage, type Cam, type Lens, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { Birds, Motes } from '../three/fx';
import { Figure } from '../three/figure/Figure';
import { Grass, PrairieLand, grassField, prairieHeight } from '../three/sets/Prairie';
import { actAs, camAt, kitOff, lensAt, setting, type Actor, type ShotCtx } from './acting';

/** The low sun, just above the horizon behind the elevator. */
const SUN: V3 = (() => {
  const v: V3 = [-0.1, 0.07, -1];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

const VIEWS: Record<string, { cam: Cam; lens: Lens }> = {
  // High and long, the figures in the left third, the elevator in the right third, the horizon on
  // the upper third. Deep focus: a surveillance lens, nothing soft.
  feed: {
    cam: { pos: [8.5, 8.0, 30], look: [1.86, 3.69, 0.03], fov: 34 },
    lens: { bloom: 0.9, bloomThreshold: 0.72, vignette: 0.8 },
  },
  // The same mast camera on its longest lens, on the two of them.
  'feed-close': {
    cam: { pos: [8.5, 8.0, 30], look: [0.02, 0.5, 0], fov: 7.5 },
    lens: { bloom: 0.8, bloomThreshold: 0.75, vignette: 0.8 },
  },
};

// Where they sit: back to back, Ilse facing west (-x), Emmer east (+x), their heads almost touching.
const SEAT = { x: 0, z: 0 };
const ground = (x: number, z: number) => prairieHeight(x, z);

const field = { eye: VIEWS.feed.cam.pos, clear: [{ x: SEAT.x, z: SEAT.z, r: 0.75 }], trample: [{ x: SEAT.x, z: SEAT.z, r0: 1.1, r1: 5 }] };
// The whole field the wide sees, and a denser stand round the two of them for the long lens.
const CLUMPS = [
  ...grassField({ ...field, look: VIEWS.feed.cam.look, spread: 0.26, near: 10, far: 260, step: 0.45, seed: 17 }),
  ...grassField({ ...field, look: VIEWS['feed-close'].cam.look, spread: 0.07, near: 22, far: 40, step: 0.24, seed: 23 }),
];

export const PrairieScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const view = VIEWS[setting(shot, 'view', 'feed')] ?? VIEWS.feed;
  const cam = camAt(shot.cam, t / dur, view.cam);
  const lens = lensAt(shot.lens, t / dur, view.lens);
  const keys = shot.act ?? {};

  // Ilse: knees drawn up, arms round them, her head bowed to her knees. Very still. Their backs are
  // close and their heads well apart (v1's heads touched, and on a phone it read as a kiss).
  const ix = SEAT.x - 0.21;
  const ilse = actAs(
    'ilse-sett',
    {
      mark: [ix, ground(ix, SEAT.z) - 0.02, SEAT.z],
      facing: -Math.PI / 2,
      breath: 0.6,
      free: ['armL', 'armR', 'legL', 'legR'],
      pose: {
        lean: -0.06,
        head: { pitch: 0.42, yaw: -0.08 },
        legL: { fwd: 2.35, out: 0.1, bend: 2.05 },
        legR: { fwd: 2.4, out: 0.08, bend: 2.1 },
        armL: { fwd: 0.65, out: 0.1, bend: 0.7, twist: 1.0 },
        armR: { fwd: 0.65, out: 0.1, bend: 0.7, twist: 1.0 },
        brows: { inner: 0.35 },
      },
      hold: {},
    },
    keys.ilse,
    ctx,
  );
  // Emmer: one leg out, one knee up with his forearm over it, his other hand in the grass, his head
  // up and turned a little toward the last of the light.
  const ex = SEAT.x + 0.247;
  const emmer = actAs(
    'emmer-hask',
    {
      mark: [ex, ground(ex, SEAT.z) - 0.05, SEAT.z],
      facing: Math.PI / 2,
      breath: 0.7,
      free: ['armL', 'armR', 'legL', 'legR'],
      pose: {
        lean: -0.08,
        head: { pitch: -0.08, yaw: 0.3 },
        legL: { fwd: 1.5, out: 0.14, bend: 0.08 },
        legR: { fwd: 2.3, out: 0.18, bend: 2.0 },
        armL: { fwd: 0.1, out: 0.6, bend: 0.15 },
        armR: { fwd: 0.95, out: 0.08, bend: 0.35 },
      },
      hold: {},
    },
    keys.emmer,
    ctx,
  );
  const fig = (who: string, a: Actor, extra: Partial<React.ComponentProps<typeof Figure>> = {}) => (
    <Figure who={who} at={a.mark} facing={a.facing} pose={a.pose} breath={a.breath} hold={a.hold} free={a.free} without={kitOff(ctx.sc, who, ctx.index)} glow={0.24} {...extra} />
  );

  return (
    <Stage width={width} height={height} background="#3A352E" fog={{ color: '#7A6F5E', density: 0.004 }} exposure={1.12} cam={cam} lens={lens} air={{ kind: 'seeds', density: 1.2, seed: 39, wind: [0.35, 0.02, 0.1] }}>
      {/* A loose flock over the grain. */}
      <Birds anchor={camAt(shot.cam, 0, view.cam)} frame={f} count={7} distance={55} radius={12} size={1.05} color="#24211D" seed={61} />
      <Sky horizon="#9A8C74" zenith="#262830" ground="#1E1C19" glow="#E2C69A" glowDir={SUN} glowSize={0.35} env={0.6} />
      <hemisphereLight args={['#9C927F', '#2A2620', 0.75]} />
      {/* What is left of the sky behind the camera: a soft fill so the grass and faces model. */}
      <directionalLight position={[20, 15, 60]} intensity={0.55} color="#A09684" />
      {/* The last of the sun, low behind the elevator: long shadows toward the camera. */}
      <directionalLight
        position={[SUN[0] * 60, SUN[1] * 60, SUN[2] * 60]}
        intensity={2.4}
        color="#E8C79A"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={1}
        shadow-camera-far={140}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <PrairieLand />
      <Grass clumps={CLUMPS} frame={f} />
      {setting<string>(shot, 'ilse', 'on') !== 'off' ? fig('ilse-sett', ilse, { cord: { district: '8', knots: 1 } }) : null}
      {setting<string>(shot, 'emmer', 'on') !== 'off' ? fig('emmer-hask', emmer) : null}
      {/* Seed fluff drifting off the grass heads. */}
      <Motes box={[-6, 0.4, -8, 10, 4, 12]} count={160} frame={f} seed={41} size={0.03} opacity={0.45} fall={0.0004} color="#EADFC6" />
    </Stage>
  );
};
