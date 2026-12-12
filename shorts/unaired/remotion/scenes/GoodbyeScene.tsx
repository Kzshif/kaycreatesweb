// The goodbye room in the Justice Building: every goodbye shot of a file. Dawn through the window
// behind Tally, a low lamp on the couch side, the door on the left wall.
//
// Slots: tally, margit, nim (in the room by default), tertius (only when a shot acts him).
// Settings: margit = 'offer' (holding out the key, default) | 'back' (stood back by the window) | 'off';
// tally/nim = 'off' to leave them out; door = 0..1 (how open the door stands).
import React from 'react';
import * as THREE from 'three';
import { Stage } from '../three/Stage';
import { Figure } from '../three/figure/Figure';
import { LightShaft, Motes } from '../three/fx';
import { Sky } from '../three/env';
import { GoodbyeRoom } from '../three/sets/Room';
import { TurbineRidge } from '../three/sets/District5';
import { mountains } from '../three/terrain';
import { actAs, camAt, kitOff, lensAt, setting, type Actor, type ShotCtx } from './acting';

const ridgeGeo = mountains({ inner: 120, outer: 420, peak: 46, seed: 51, cell: 14 });
const ridgeMat = new THREE.MeshStandardMaterial({ color: '#3C3D42', roughness: 1, flatShading: true });
const turbineMat = new THREE.MeshStandardMaterial({ color: '#8E9096', roughness: 0.6 });
const beacon = new THREE.MeshBasicMaterial({ color: '#F4D03F', toneMapped: false });

export const GoodbyeScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const cam = camAt(shot.cam, t / dur, { pos: [-0.2, 1.39, 0.96], look: [0.08, 1.25, -0.8], fov: 28 });
  const lens = lensAt(shot.lens, t / dur, { focus: [0.03, 1.36, -0.74], range: 0.5, bokeh: 4.5, bloom: 0.8, bloomThreshold: 0.8, vignette: 0.7 });
  const keys = shot.act ?? {};
  const margitMode = setting<'offer' | 'back' | 'off'>(shot, 'margit', 'offer');
  const present = (slot: string, byDefault: boolean) => setting(shot, slot, byDefault ? 'on' : keys[slot] ? 'on' : 'off') !== 'off';

  // Tally: both hands kept down. She said she would never touch it.
  const tally = actAs(
    'tally-brenn',
    {
      mark: [0, 0, -0.9],
      facing: 0.22,
      breath: 1.7,
      pose: {
        head: { pitch: 0.16, yaw: 0.2, roll: 0.1 },
        shoulders: { raise: 0.01, fwd: 0.006 },
        brows: { inner: 1.15, outer: -0.35, lift: 0.2, furrow: 0.15, asym: 0.06 },
        armL: { fwd: 0.1, out: 0.05, bend: 0.3 },
        armR: { fwd: 0.04, bend: 0.2 },
      },
      hold: {},
    },
    keys.tally,
    ctx,
  );
  // Margit holds out the brass pump key on its cord, until Tally takes it; then she stands back.
  const margit = actAs(
    'margit-brenn',
    margitMode === 'back'
      ? { mark: [1.25, 0, -1.55], facing: -0.75, breath: 1.1, pose: { head: { pitch: 0.18 }, brows: { inner: 0.45, outer: -0.3, lift: 0 } }, hold: {} }
      : { mark: [0.6, 0, -0.1], facing: -2.5, breath: 1, free: ['armL'], pose: { armL: { fwd: 1.25, out: 0.05, bend: 0.55 }, head: { pitch: 0.2 }, brows: { inner: 0.2, outer: -0.45, lift: -0.1 } }, hold: { L: 'key' } },
    keys.margit,
    ctx,
  );
  // Nim stands back by the right-hand wall, a clear step away from her mother, watching her sister:
  // in the wide shot the three of them read as three separate shapes (stagecheck).
  const nim = actAs(
    'nim-brenn@8',
    { mark: [1.62, 0, -0.95], facing: -2.2, breath: 1.3, pose: { head: { pitch: -0.12 }, armL: { fwd: 0.08, out: 0.06, bend: 0.25 }, armR: { fwd: 0.08, out: 0.06, bend: 0.25 }, brows: { inner: 0.9, lift: 0.25 } }, hold: {} },
    keys.nim,
    ctx,
  );
  const tertius = actAs('tertius-bloom', { mark: [-2.45, 0, 0.55], facing: 2.1, breath: 1, pose: {}, hold: {} }, keys.tertius, ctx);
  const off = (who: string) => kitOff(ctx.sc, who, ctx.index);
  const fig = (who: string, a: Actor, extra: Partial<React.ComponentProps<typeof Figure>> = {}) => (
    <Figure who={who} at={a.mark} facing={a.facing} pose={a.pose} breath={a.breath} hold={a.hold} free={a.free} without={off(who.split('@')[0])} line={0.6} {...extra} />
  );

  return (
    <Stage width={width} height={height} background="#2B2D31" fog={{ color: '#7E8187', density: 0.0035 }} exposure={1.05} cam={cam} lens={lens}>
      <Sky horizon="#A7ABB2" zenith="#454A54" ground="#1A1A1D" glow="#D8CDB6" glowDir={[0.3, 0.12, -1]} glowSize={0.45} env={0.45} />
      {/* Dawn through the window: a cool key from outside, cutting the window onto the floor. */}
      <directionalLight
        position={[1.2, 4.2, -7.5]}
        intensity={3.2}
        color="#DDE1E8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-camera-far={20}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {/* A low warm lamp on the couch side: just enough to model a face. */}
      <pointLight position={[1.6, 1.7, 0.9]} intensity={2.2} distance={6} decay={2} color="#E3D4B6" />
      <GoodbyeRoom
        win={{ x: 0.25, w: 1.4, h: 2.3, sill: 0.85 }}
        doorOpen={setting(shot, 'door', 0)}
        outside={
          <group>
            <mesh geometry={ridgeGeo} material={ridgeMat} />
            <TurbineRidge from={[-70, 14, -150]} to={[80, 18, -165]} count={7} h={34} frame={f} mat={turbineMat} light={beacon} />
          </group>
        }
      />
      {present('tally', true) ? fig('tally-brenn', tally, { glow: 0.2, brass: true }) : null}
      {margitMode !== 'off' ? fig('margit-brenn', margit, { glow: 0.12, brass: true, ...(margitMode === 'back' ? {} : { holdYaw: 2.27 }) }) : null}
      {present('nim', true) ? fig('nim-brenn@8', nim, { glow: 0.16 }) : null}
      {present('tertius', false) ? fig('tertius-bloom', tertius, { glow: 0.14 }) : null}
      <LightShaft from={[1.2, 4.2, -7.5]} to={[-0.1, 0, 0.4]} radius={1.05} opacity={0.09} />
      <Motes box={[-0.6, 0.4, -2.2, 1.4, 2.8, 0.4]} count={220} frame={f} size={0.012} opacity={0.5} fall={0.0015} />
    </Stage>
  );
};
