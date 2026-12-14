// The rail platform, District 5, later the same morning: the fog lifting, a low sun raking along the
// flank of the Capitol's train. Slots: tally (on the platform, facing the door), hollis (in the
// doorway, gloved hand on the rail).
import React from 'react';
import * as THREE from 'three';
import { Stage } from '../three/Stage';
import { Sky } from '../three/env';
import { FogBank, Motes } from '../three/fx';
import { mountains } from '../three/terrain';
import { TurbineRidge } from '../three/sets/District5';
import { PLATFORM, RailPlatform } from '../three/sets/Platform';
import { Crowd, type Extra } from '../three/figure/Crowd';
import { Figure } from '../three/figure/Figure';
import { actAs, camAt, kitOff, lensAt, shotDepth, type Actor, type ShotCtx } from './acting';
import { Sun, shadowReach } from './Sun';

const far = {
  ridge: mountains({ inner: 150, outer: 520, peak: 70, seed: 57, cell: 18 }),
  ridgeMat: new THREE.MeshBasicMaterial({ color: '#8C929A', fog: false }),
  turbine: new THREE.MeshBasicMaterial({ color: '#848A92', fog: false }),
  beacon: new THREE.MeshBasicMaterial({ color: '#F4D03F', fog: false, toneMapped: false }),
};

/** Two Peacekeepers down the platform, and one by the canopy post. */
const KEEPERS: Extra[] = [
  { at: [-5.2, 0, 1.6], facing: Math.PI / 2 + 0.2, heightCm: 183 },
  { at: [-6.4, 0, 2.3], facing: Math.PI / 2 - 0.1, heightCm: 181 },
  { at: [5.6, 0, 3.4], facing: -Math.PI / 2 - 0.3, heightCm: 184 },
];

export const PlatformScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const cam = camAt(shot.cam, t / dur, { pos: [2.6, 1.15, 3.2], look: [0.2, 1.6, 0], fov: 38 });
  const lens = lensAt(shot.lens, t / dur, { focus: [0.4, 1.5, 0.3], range: 2.0, bokeh: 1.8, bloom: 0.7, bloomThreshold: 0.8, vignette: 0.6 });
  const keys = shot.act ?? {};
  const around = lens.focus ?? cam.look;
  const tally = actAs('tally-brenn', { mark: [0.55, 0, 0.72], facing: -2.68, breath: 1.4, pose: { head: { pitch: 0.05 }, brows: { inner: 0.7, lift: 0.1 } }, hold: {} }, keys.tally, ctx);
  // Hollis: right hand, gloved, on the rail; the left held out to her. He leans out of the doorway a little.
  const hollis = actAs(
    'hollis-vale',
    {
      mark: [0.05, PLATFORM.carFloor, -0.5],
      facing: 0.06,
      breath: 0.9,
      free: ['armR', 'armL'],
      pose: { lean: 0.08, armR: { fwd: 0.66, out: 0.92, bend: 0.84, twist: 0 }, armL: { fwd: 0.61, out: 0, bend: 0.96, twist: -0.55 }, head: { pitch: 0.12 }, brows: { inner: 0.25, lift: -0.05 } },
      hold: {},
    },
    keys.hollis,
    ctx,
  );
  const off = (who: string) => kitOff(ctx.sc, who, ctx.index);
  const fig = (who: string, a: Actor, extra: Partial<React.ComponentProps<typeof Figure>> = {}) => (
    <Figure who={who} at={a.mark} facing={a.facing} pose={a.pose} breath={a.breath} hold={a.hold} free={a.free} without={off(who.split('@')[0])} line={0.7} {...extra} />
  );
  return (
    <Stage width={width} height={height} background="#959AA1" fog={{ color: '#A0A5AC', density: 0.012 }} exposure={1.0} cam={cam} lens={lens} air={{ kind: 'grit', density: 0.6, opacity: 0.3, seed: 38, wind: [0.25, 0, 0] }}>
      <Sky horizon="#AAB0B7" zenith="#5A616C" ground="#2B2C2F" glow="#E2CFA8" glowDir={[1, 0.3, 0.3]} glowSize={0.5} env={0.6} />
      <Sun dir={[1, 0.42, 0.28]} around={[around[0], 0, around[2]]} r={shadowReach(shotDepth(cam, lens), cam.fov, 4, 20)} intensity={2.1} color="#EBD9B4" />
      <group>
        <mesh geometry={far.ridge} material={far.ridgeMat} />
        <TurbineRidge from={[-160, 0, -230]} to={[150, 0, -245]} count={10} h={48} frame={f} mat={far.turbine} light={far.beacon} seed={7} />
      </group>
      <RailPlatform />
      <Crowd people={KEEPERS} glow={0.14} seed={31} life={0.25} />
      {fig('tally-brenn', tally, { glow: 0.2 })}
      {fig('hollis-vale', hollis, { glow: 0.14 })}
      {/* Steam from under the car, low and drifting along the platform edge. */}
      <FogBank at={[0.6, 0.35, 0.2]} size={[7, 1.6]} opacity={0.26} seed={12} frame={f} color="#C9CCD0" drift={2.4} />
      <FogBank at={[-3, 0.6, -0.1]} size={[9, 2.2]} opacity={0.18} seed={14} frame={f} color="#BEC2C7" drift={1.6} />
      <Motes box={[-4, 0.2, -0.3, 5, 3, 4]} count={160} frame={f} size={0.018} opacity={0.35} fall={0.0012} />
    </Stage>
  );
};
