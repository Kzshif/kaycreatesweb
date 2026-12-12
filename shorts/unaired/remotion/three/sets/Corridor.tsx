// A corridor in the tribute quarters: grey panelled walls, a strip of light down each side of the
// ceiling, a bench, doors at intervals, and a floor of black stone polished until the corridor
// stands in it upside down. Built along z (the far end is -z), the floor at y = 0.
import React, { useContext, useMemo } from 'react';
import * as THREE from 'three';
import { CameraPos, type V3 } from '../Stage';

export const HALL = { halfW: 1.5, h: 3.0, near: 7, far: -40, bench: { x: -1.22, z: -2.0, len: 1.5, seat: 0.45, depth: 0.42 } };

const box = (key: string, pos: V3, size: V3, mat: THREE.Material, cast = true) => (
  <mesh key={key} position={pos} material={mat} castShadow={cast} receiveShadow>
    <boxGeometry args={size} />
  </mesh>
);

/** Walls, ceiling, light strips, doors and the bench: everything the floor reflects. */
export const HallBody: React.FC = () => {
  const mats = useMemo(
    () => ({
      wall: new THREE.MeshStandardMaterial({ color: '#34353A', roughness: 0.55, metalness: 0.05 }),
      seam: new THREE.MeshStandardMaterial({ color: '#141417', roughness: 0.8 }),
      door: new THREE.MeshStandardMaterial({ color: '#1B1C20', roughness: 0.4, metalness: 0.3 }),
      ceil: new THREE.MeshStandardMaterial({ color: '#1A1B1E', roughness: 0.9 }),
      strip: new THREE.MeshBasicMaterial({ color: '#EEF2F4', toneMapped: false }),
      bench: new THREE.MeshStandardMaterial({ color: '#26272B', roughness: 0.35, metalness: 0.2 }),
    }),
    [],
  );
  const { halfW: W, h, near, far, bench } = HALL;
  const L = near - far;
  const mid = (near + far) / 2;
  const parts: React.ReactNode[] = [];
  for (const s of [-1, 1]) {
    parts.push(box(`w${s}`, [s * (W + 0.05), h / 2, mid], [0.1, h, L], mats.wall, false));
    // Seams between the panels, and a door every few panels, alternating sides.
    for (let z = near - 1.2, i = 0; z > far; z -= 2.4, i++) {
      parts.push(box(`s${s}${i}`, [s * (W - 0.002), h / 2, z], [0.012, h, 0.035], mats.seam, false));
      if ((i + (s > 0 ? 1 : 0)) % 3 === 1) parts.push(box(`d${s}${i}`, [s * (W - 0.01), 1.12, z - 1.2], [0.03, 2.24, 1.0], mats.door, false));
    }
    // The light strips: a bright line down each side of the ceiling.
    parts.push(box(`l${s}`, [s * (W - 0.32), h - 0.02, mid], [0.07, 0.02, L], mats.strip, false));
  }
  parts.push(box('ceil', [0, h + 0.05, mid], [2 * W + 0.2, 0.1, L], mats.ceil, false));
  parts.push(box('end', [0, h / 2, far], [2 * W + 0.2, h, 0.1], mats.wall, false));
  // The bench against the left wall.
  parts.push(box('bench', [bench.x, bench.seat - 0.04, bench.z], [bench.depth, 0.08, bench.len], mats.bench));
  parts.push(box('bleg', [bench.x - 0.06, (bench.seat - 0.08) / 2, bench.z], [bench.depth * 0.5, bench.seat - 0.08, bench.len * 0.8], mats.bench));
  return <group>{parts}</group>;
};

/** The polished floor: a dark, slightly see-through slab with the mirrored corridor under it. */
export const HallFloor: React.FC<{ mirror: React.ReactNode; opacity?: number }> = ({ mirror, opacity = 0.8 }) => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#09090B', roughness: 0.18, metalness: 0.1, transparent: true, opacity, depthWrite: false }), [opacity]);
  const { halfW: W, near, far } = HALL;
  const lens = useContext(CameraPos);
  return (
    <group>
      <mesh position={[0, 0, (near + far) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={mat} renderOrder={5} receiveShadow>
        <planeGeometry args={[2 * W, near - far]} />
      </mesh>
      {/* The reflection is seen from the lens mirrored in the floor, so figures in it place their brows for that lens. */}
      <CameraPos.Provider value={lens ? [lens[0], -lens[1], lens[2]] : null}>
        <group scale={[1, -1, 1]}>{mirror}</group>
      </CameraPos.Provider>
    </group>
  );
};
