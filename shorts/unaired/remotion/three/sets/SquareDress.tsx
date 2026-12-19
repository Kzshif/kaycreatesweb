// The Capitol's kit in the reaping square: two banners down the face of the Justice Building, loudspeaker
// poles over the pens, two broadcast cameras filming a reaping the broadcast never showed, iron lamps
// still burning in the morning fog, and last night's rain standing in the setts. Everything stands
// outside the Peacekeepers' files (x = ±13.7), so no one is crowded by it. Baked once (dress.tsx): a few
// draws for the lot.
import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../Stage';
import { ARC, Baker, Banner, Halo, broadcastCamera, lampGlass, lampPost, once, puddleMat, puddles, speakerPole, tripod } from './dress';
import { SQUARE } from './Square';

const FRONT = SQUARE.building.z + SQUARE.building.d / 2 + 0.12;
const STAGE_C: V3 = [0, 2.9, SQUARE.stage.z];

const KIT = once(() => {
  const iron = new Baker();
  const metal = new Baker();
  const glass = new Baker();
  const dark = new Baker();
  const lamps: V3[] = [];
  for (const z of [-22, -8.2, 4.4]) for (const sx of [-1, 1]) lamps.push(lampPost(iron, glass, [sx * 16.2, 0, z], sx > 0 ? -Math.PI / 2 : Math.PI / 2));
  for (const z of [-12.4, 0.2]) for (const sx of [-1, 1]) speakerPole(iron, metal, [sx * 16, 0, z], [0, 1.6, z + 3]);
  const cams: [V3, V3][] = [
    [[-15.4, 1.62, -17.2], STAGE_C],
    [[15.6, 1.62, -4.2], [0, 2.4, -17]],
  ];
  for (const [at, target] of cams) {
    broadcastCamera(dark, at, target);
    tripod(dark, at, 0);
  }
  const vc = (roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
  return {
    iron: iron.build(),
    metal: metal.build(),
    glass: glass.build(),
    dark: dark.build(),
    lamps,
    mats: { iron: vc(0.75, 0.3), metal: vc(0.5, 0.45), dark: vc(0.6, 0.2) },
    pools: puddles([
      [-4.6, -15.4, 0.9],
      [5.3, -15.1, 1.2],
      [0.2, -3.2, 0.7],
      [-0.4, 9.4, 0.8],
      [-14.9, -15.8, 1.3],
      [14.8, 3.2, 1.1],
      [3.6, 14.6, 1.4],
    ]),
  };
});

export const SquareDress: React.FC = () => {
  const k = KIT();
  return (
    <group>
      <mesh geometry={k.iron} material={k.mats.iron} castShadow receiveShadow />
      <mesh geometry={k.metal} material={k.mats.metal} castShadow />
      <mesh geometry={k.dark} material={k.mats.dark} castShadow />
      <mesh geometry={k.glass} material={lampGlass} />
      {k.lamps.map((at, i) => (
        <Halo key={i} at={at} size={2.3} color={ARC} opacity={0.28} />
      ))}
      <mesh geometry={k.pools} material={puddleMat} receiveShadow />
      <Banner at={[-6.6, 13.6, FRONT]} w={2.4} h={8.6} seed={3} />
      <Banner at={[6.6, 13.6, FRONT]} w={2.4} h={8.6} seed={7} />
    </group>
  );
};
