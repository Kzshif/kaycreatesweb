// The tribute train, the first evening: the Capitol's dining car carrying District 5's two tributes
// away along the reservoir at dusk. Lamplight inside, the dark water outside, and every so often a
// floodlight by the line sweeps the car and the window bars wheel across the faces.
//
// Slots: tally (the window seat facing back down the line), davin (the window seat opposite her),
// hollis (standing in the aisle by the empty seat beside Davin, by default).
// Settings: hollis = 'aisle' | 'seat' (the aisle seat beside Davin, across from Tally) | 'door' | 'off';
// keeper = 'on' | 'off' (a Peacekeeper at attention by the far door); s0 = where along the line the
// car is at the Short's first frame, metres (the reservoir lies beside the line while s < 0); speed, m/s.
// The line position runs on the Short's own frame, so consecutive train shots cut on the same view.
import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Beam } from '../three/fx';
import { Stage, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { Figure } from '../three/figure/Figure';
import { Crowd, type Extra } from '../three/figure/Crowd';
import type { Pose } from '../three/figure/rig';
import { CAR, OUT, Outside, SEATS, SPOTS, TrainCar } from '../three/sets/Train';
import { actAs, camAt, kitFor, lensAt, setting, type Actor, type ShotCtx } from './acting';

const SIT: Pose = { legL: { fwd: 1.45, out: 0.1, bend: 1.5 }, legR: { fwd: 1.45, out: 0.1, bend: 1.5 } };
/** Metres between the floodlights along the line, and between rail joints (two bogies click over each). */
const FLOOD_GAP = 58;
const RAIL = 12;
const BOGIE = 2.6;

const KEEPER: Extra[] = [{ at: SPOTS.keeper.at, facing: SPOTS.keeper.facing, heightCm: 183 }];

/** A spotlight aimed at a point (its target lives outside the scene graph, so its matrix is set by hand). */
const AimedSpot: React.FC<React.ComponentProps<'spotLight'> & { aim: V3 }> = ({ aim, ...props }) => {
  const ref = useRef<THREE.SpotLight>(null);
  useLayoutEffect(() => {
    ref.current!.target.position.set(aim[0], aim[1], aim[2]);
    ref.current!.target.updateMatrixWorld();
  });
  return <spotLight ref={ref} {...props} />;
};

export const TrainScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const g = f / 30;
  const speed = setting(shot, 'speed', 13);
  const s = setting(shot, 's0', -1400) + speed * g;

  // The car rocks: a slow roll, and a small drop as each bogie takes a rail joint (da-dum).
  const ph = ((s % RAIL) + RAIL) % RAIL;
  const jolt = 0.0055 * Math.exp(-(ph * ph) / 0.05) + 0.004 * Math.exp(-((ph - BOGIE) ** 2) / 0.05);
  const sway = Math.sin(g * Math.PI * 2 * 0.37 + 0.6);
  const base = camAt(shot.cam, t / dur, { pos: [2.85, 1.42, 0.42], look: [-0.7, 1.02, -0.72], fov: 34 });
  const cam = {
    ...base,
    pos: [base.pos[0], base.pos[1] - jolt, base.pos[2] + 0.004 * sway] as V3,
    look: [base.look[0], base.look[1] - jolt * 0.6, base.look[2] + 0.004 * sway] as V3,
    roll: (base.roll ?? 0) + 0.0035 * sway,
  };
  const lens = lensAt(shot.lens, t / dur, { focus: [SEATS.windowA.at[0], 1.12, SEATS.windowA.at[2]], range: 1.3, bokeh: 2.6, bloom: 0.95, bloomThreshold: 0.72, vignette: 0.78 });
  const keys = shot.act ?? {};

  // The floodlights by the line: world x = s - (their place along it). The nearest one lights the car.
  const floods: number[] = [];
  for (let k = Math.ceil((s - 170) / FLOOD_GAP); k <= Math.floor((s + 170) / FLOOD_GAP); k++) floods.push(s - k * FLOOD_GAP);
  const near = floods.reduce((m, x) => (Math.abs(x) < Math.abs(m) ? x : m), 1e9);
  const sweep = Math.exp(-(((near + 4) / 13) ** 2));
  const floodAt: V3 = [near, OUT.flood.h, OUT.flood.z];
  const beams: Beam[] = sweep > 0.05 ? [{ from: floodAt, to: [near * 0.12, 0.6, 0.9], radius: 1.4 }] : [];

  // Tally at the window, forearms on the cloth, the key on its cord; she does not touch the food.
  const tally = actAs(
    'tally-brenn',
    {
      mark: SEATS.windowA.at,
      facing: SEATS.windowA.facing,
      breath: 1.4,
      free: ['legL', 'legR', 'armL', 'armR'],
      pose: { ...SIT, lean: 0.06, shoulders: { raise: 0.008, fwd: 0.004 }, head: { pitch: 0.1, yaw: 0.12 }, armL: { fwd: 0.95, out: 0.12, bend: 1.05, twist: 0.3 }, armR: { fwd: 0.9, out: 0.1, bend: 1.1, twist: 0.3 }, brows: { inner: 0.7, outer: -0.2, lift: 0.05 } },
      hold: {},
    },
    keys.tally,
    ctx,
  );
  // Davin opposite, small in his father's coat, hands in his lap.
  const davin = actAs(
    'davin-strake',
    {
      mark: SEATS.windowB.at,
      facing: SEATS.windowB.facing,
      breath: 1.6,
      free: ['legL', 'legR', 'armL', 'armR'],
      pose: { ...SIT, lean: 0.1, shoulders: { raise: 0.012, fwd: 0.01 }, head: { pitch: 0.2 }, armL: { fwd: 0.55, out: 0.05, bend: 1.0, twist: 0.2 }, armR: { fwd: 0.55, out: 0.05, bend: 1.0, twist: 0.2 }, brows: { inner: 0.9, lift: 0.2 } },
      hold: {},
    },
    keys.davin,
    ctx,
  );
  const hollisMode = setting<'aisle' | 'seat' | 'door' | 'off'>(shot, 'hollis', 'aisle');
  const hollisBase: Actor =
    hollisMode === 'seat'
      ? {
          mark: SEATS.aisleB.at,
          facing: SEATS.aisleB.facing,
          breath: 0.9,
          free: ['legL', 'legR', 'armL', 'armR'],
          pose: { ...SIT, lean: 0.14, head: { pitch: 0.06, yaw: -0.25 }, armL: { fwd: 1.0, out: 0.15, bend: 1.2, twist: 0.35 }, armR: { fwd: 0.95, out: 0.12, bend: 1.25, twist: 0.35 }, brows: { inner: 0.1, lift: -0.1, asym: 0.25 } },
          hold: {},
        }
      : hollisMode === 'door'
        ? { mark: SPOTS.door.at, facing: SPOTS.door.facing, breath: 0.9, pose: { side: -0.05, head: { pitch: 0.08 }, brows: { lift: -0.1, asym: 0.25 } }, hold: {} }
        : {
            mark: [0.58, 0, 0.12],
            facing: Math.PI + 0.5,
            breath: 0.9,
            free: ['armR'],
            pose: { lean: 0.05, head: { pitch: 0.22, yaw: 0.1 }, armR: { fwd: 0.45, out: 0.1, bend: 0.25 }, brows: { inner: 0.05, lift: -0.12, asym: 0.25 } },
            hold: {},
          };
  const hollis = actAs('hollis-vale', hollisBase, keys.hollis, ctx);

  const fig = (who: string, a: Actor, extra: Partial<React.ComponentProps<typeof Figure>> = {}) => (
    <Figure who={who} at={a.mark} facing={a.facing} pose={a.pose} breath={a.breath} hold={a.hold} free={a.free} {...kitFor(ctx, who.split('@')[0])} line={0.6} {...extra} />
  );
  const lamps = CAR.pendants.filter((x) => x > -5);

  return (
    <Stage width={width} height={height} background="#10131A" fog={{ color: '#1B202A', density: 0.0045 }} exposure={1.12} cam={cam} lens={lens} air={{ kind: 'dust', density: 1.1, opacity: 0.32, seed: 61, beams }}>
      <Sky horizon="#3A4150" zenith="#0C0F16" ground="#08090B" glow="#C8925F" glowDir={[0.35, 0.04, -1]} glowSize={0.3} env={0.5} />
      {/* The leads' pendant: the one light that throws the figures' shadows onto the cloth. */}
      <AimedSpot
        position={[0, CAR.roof - 0.5, CAR.pendantZ]}
        intensity={14}
        distance={7}
        decay={2}
        angle={1.05}
        penumbra={0.8}
        color="#F2D7A6"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        aim={[0, 0, -0.75]}
      />
      {lamps.map((x) => (
        <pointLight key={x} position={[x, CAR.roof - 0.52, CAR.pendantZ]} intensity={x === 0 ? 1.4 : 3.2} distance={4.5} decay={2} color="#EFD2A0" />
      ))}
      {/* The table lamp: warm, low, under the faces. */}
      <pointLight position={CAR.lamp} intensity={1.1} distance={2.6} decay={2} color="#F5D59C" />
      {/* The nearest floodlight by the line, sweeping through the windows as it passes. */}
      <AimedSpot
        position={floodAt}
        intensity={5.5 * sweep}
        distance={0}
        decay={0}
        angle={0.3}
        penumbra={0.55}
        color="#E9EEF4"
        castShadow={sweep > 0.05}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        aim={[near * 0.12, 0.9, 0.4]}
      />
      <Outside s={s} speed={speed} frame={f} floods={floods} />
      <TrainCar swing={0.035 * sway} />
      {setting<string>(shot, 'keeper', 'on') !== 'off' ? <Crowd people={KEEPER} glow={0.1} seed={71} life={0.25} /> : null}
      {setting<string>(shot, 'tally', 'on') !== 'off' ? fig('tally-brenn', tally, { glow: 0.2, brass: true }) : null}
      {setting<string>(shot, 'davin', 'on') !== 'off' ? fig('davin-strake', davin, { glow: 0.16 }) : null}
      {hollisMode !== 'off' ? fig('hollis-vale', hollis, { glow: 0.14 }) : null}
    </Stage>
  );
};
