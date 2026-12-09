// The rail platform, District 5: a plain concrete platform under a thin canopy, and the Capitol's
// tribute train standing at it, long, dark and sleek, its windows lit warm from inside. The only warm
// light in the district comes from the Capitol's train. Canon has the tributes leave by train
// (canon.md §5); the station and the car are ours.
//
// Layout, metres: the platform top is y = 0 and its edge runs along x at z = 0, platform toward +z.
// The car stands at z < 0, its floor at y = 0.32; its door is centred on x = 0.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash } from '../../kit/noise';
import type { V3 } from '../Stage';

export const PLATFORM = {
  carFloor: 0.32,
  carSide: -0.14, // z of the car's flank
  carW: 3.0,
  door: { x: 0, w: 1.1, h: 2.05 },
  rail: { x: -0.62, y0: 0.55, y1: 1.95, z: -0.05 }, // hand rail at the door's left edge (as we face the car)
  car: { x0: -16, x1: 9 },
};

const mats = {
  concrete: new THREE.MeshStandardMaterial({ color: '#6F6E6A', roughness: 0.95 }),
  edge: new THREE.MeshStandardMaterial({ color: '#B9B3A4', roughness: 0.8 }),
  bed: new THREE.MeshStandardMaterial({ color: '#2B2A28', roughness: 1 }),
  steel: new THREE.MeshStandardMaterial({ color: '#7D7E82', roughness: 0.35, metalness: 0.85 }),
  sleeper: new THREE.MeshStandardMaterial({ color: '#3A332C', roughness: 0.9 }),
  car: new THREE.MeshStandardMaterial({ color: '#1C1D21', roughness: 0.32, metalness: 0.55 }),
  carTrim: new THREE.MeshStandardMaterial({ color: '#9C978A', roughness: 0.3, metalness: 0.9 }),
  window: new THREE.MeshStandardMaterial({ color: '#2A2016', emissive: new THREE.Color('#F1C98A'), emissiveIntensity: 1.25, roughness: 0.2 }),
  inside: new THREE.MeshStandardMaterial({ color: '#4A3A2C', emissive: new THREE.Color('#E9B97A'), emissiveIntensity: 0.35, roughness: 0.7, side: THREE.BackSide }),
  post: new THREE.MeshStandardMaterial({ color: '#2F3034', roughness: 0.6, metalness: 0.5 }),
  roof: new THREE.MeshStandardMaterial({ color: '#3A3B3F', roughness: 0.8, side: THREE.DoubleSide }),
  lamp: new THREE.MeshStandardMaterial({ color: '#E6D2A8', emissive: new THREE.Color('#E6D2A8'), emissiveIntensity: 1.4 }),
};

const Box: React.FC<{ p: V3; s: V3; m: THREE.Material; cast?: boolean; r?: V3 }> = ({ p, s, m, cast = true, r }) => (
  <mesh position={p} rotation={r} material={m} castShadow={cast} receiveShadow>
    <boxGeometry args={s} />
  </mesh>
);

/** The tribute train's car: a long dark body with a rounded roof, lit windows and an open door. */
const Car: React.FC = () => {
  const { carFloor, carSide, carW, door, car } = PLATFORM;
  const len = car.x1 - car.x0;
  const cx = (car.x0 + car.x1) / 2;
  const zc = carSide - carW / 2;
  const bodyH = 2.6;
  const roof = useMemo(() => {
    const g = new THREE.CylinderGeometry(carW / 2, carW / 2, len, 24, 1, false, 0, Math.PI);
    g.rotateZ(Math.PI / 2); // axis along the car, the curved half on top
    return g;
  }, [len, carW]);
  // Windows along the flank, skipping the door bay.
  const windows: number[] = [];
  for (let x = car.x0 + 1.6; x < car.x1 - 1; x += 2.1) if (Math.abs(x - door.x) > 1.4) windows.push(x);
  const wy = carFloor + 1.45;
  return (
    <group>
      {/* The body, in three pieces round the door opening, so the door is a real hole. */}
      <Box p={[(car.x0 + door.x - door.w / 2) / 2, carFloor + bodyH / 2, zc]} s={[door.x - door.w / 2 - car.x0, bodyH, carW]} m={mats.car} />
      <Box p={[(door.x + door.w / 2 + car.x1) / 2, carFloor + bodyH / 2, zc]} s={[car.x1 - door.x - door.w / 2, bodyH, carW]} m={mats.car} />
      <Box p={[door.x, carFloor + door.h + (bodyH - door.h) / 2, zc]} s={[door.w, bodyH - door.h, carW]} m={mats.car} />
      <mesh geometry={roof} material={mats.car} position={[cx, carFloor + bodyH, zc]} scale={[1, 0.34, 1]} castShadow receiveShadow />
      {/* Skirt down to the rails, and a bright trim line along the flank. */}
      <Box p={[cx, carFloor / 2 - 0.25, zc]} s={[len, carFloor + 0.5, carW - 0.3]} m={mats.car} />
      <Box p={[cx, carFloor + 0.95, carSide + 0.01]} s={[len, 0.035, 0.02]} m={mats.carTrim} cast={false} />
      {windows.map((x) => (
        <Box key={x} p={[x, wy, carSide + 0.012]} s={[1.5, 0.78, 0.02]} m={mats.window} cast={false} />
      ))}
      {/* Inside the door: a warm lit vestibule. */}
      <mesh position={[door.x, carFloor + 1.2, zc]} material={mats.inside}>
        <boxGeometry args={[door.w + 0.02, 2.4, carW - 0.1]} />
      </mesh>
      <Box p={[door.x, carFloor - 0.01, zc]} s={[door.w, 0.02, carW - 0.1]} m={mats.carTrim} cast={false} />
      <pointLight position={[door.x, carFloor + 1.9, carSide - 0.9]} intensity={3.2} distance={5} decay={2} color="#F0C68A" />
      {/* The hand rail by the door, and a fold-down step. */}
      <mesh position={[PLATFORM.rail.x, (PLATFORM.rail.y0 + PLATFORM.rail.y1) / 2, PLATFORM.rail.z]} material={mats.carTrim} castShadow>
        <cylinderGeometry args={[0.018, 0.018, PLATFORM.rail.y1 - PLATFORM.rail.y0, 8]} />
      </mesh>
      <Box p={[door.x, carFloor * 0.5, carSide + 0.16]} s={[door.w * 0.9, 0.05, 0.3]} m={mats.carTrim} />
    </group>
  );
};

/** Track: ballast bed below the platform edge, two rails and sleepers. */
const Track: React.FC = () => {
  const sleepers = useMemo(() => Array.from({ length: 70 }, (_, i) => -45 + i * 1.3), []);
  return (
    <group>
      <Box p={[0, -1.25, -3.2]} s={[120, 0.3, 6]} m={mats.bed} cast={false} />
      {[-0.92, -2.36].map((z) => (
        <Box key={z} p={[0, -0.98, z]} s={[120, 0.14, 0.07]} m={mats.steel} cast={false} />
      ))}
      {sleepers.map((x) => (
        <Box key={x} p={[x, -1.08, -1.64]} s={[0.24, 0.12, 2.6]} m={mats.sleeper} cast={false} />
      ))}
    </group>
  );
};

/** The platform slab, its pale edge, the canopy on posts and a few lamps. */
const Slab: React.FC = () => {
  const posts = [-18, -12, -6, 0, 6, 12, 18].map((x) => x + 3);
  return (
    <group>
      <Box p={[0, -0.6, 4]} s={[110, 1.2, 8]} m={mats.concrete} cast={false} />
      <Box p={[0, 0.005, 0.25]} s={[110, 0.012, 0.42]} m={mats.edge} cast={false} />
      {/* Expansion joints: a darker line every few metres. */}
      {Array.from({ length: 28 }, (_, i) => -54 + i * 4 + hash(i, 3) * 0.2).map((x) => (
        <Box key={x} p={[x, 0.004, 4]} s={[0.03, 0.01, 7.6]} m={mats.bed} cast={false} />
      ))}
      {posts.map((x) => (
        <group key={x}>
          <Box p={[x, 2.1, 5.2]} s={[0.16, 4.2, 0.16]} m={mats.post} />
          <Box p={[x, 4.1, 3.4]} s={[0.1, 0.1, 3.8]} m={mats.post} />
          <mesh position={[x, 3.7, 2.2]} material={mats.lamp}>
            <sphereGeometry args={[0.09, 10, 8]} />
          </mesh>
        </group>
      ))}
      <Box p={[0, 4.22, 3.6]} s={[46, 0.08, 4.4]} m={mats.roof} r={[0.06, 0, 0]} />
    </group>
  );
};

export const RailPlatform: React.FC = () => (
  <group>
    <Slab />
    <Track />
    <Car />
  </group>
);
