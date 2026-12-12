// A Capitol hovercraft (File 005): the craft that comes for the dead. A long, low hull of dark metal,
// flat underneath, with a glazed cabin slung under its bow; pale lights on its belly and the cabin
// lit warm from inside. No markings. Local frame: the bow points +z, the cabin's open (glazed) side
// faces -x, so a figure inside stands facing -x and looks out and down. Children are drawn in that frame.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { loft } from './loft';
import type { V3 } from '../Stage';

/**
 * Where the cabin floor is in the craft's frame, and the size of the glazing (for standing a figure in it).
 * The cabin hangs wholly below the belly plate (its roof meets the plate's underside at y = -1.08): at
 * floor y -2.35 its top 0.6 m, and the head of anyone standing in it, were inside the hull.
 */
export const CABIN = { floor: [-1.35, -3.1, 4.2] as V3, width: 2.6, height: 1.9, depth: 1.9 };

const hullMat = new THREE.MeshStandardMaterial({ color: '#2B2C31', roughness: 0.42, metalness: 0.55, flatShading: true });
const bellyMat = new THREE.MeshStandardMaterial({ color: '#1C1D21', roughness: 0.6, metalness: 0.4, flatShading: true });
const glow = (hex: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });

/** The hull: a flattened hexagon swept bow to stern, tapering at both ends. */
const hullGeo = () => {
  const prof = [
    new THREE.Vector2(0, -1.0),
    new THREE.Vector2(2.6, -0.85),
    new THREE.Vector2(3.6, 0.0),
    new THREE.Vector2(2.4, 1.0),
    new THREE.Vector2(0, 1.25),
    new THREE.Vector2(-2.4, 1.0),
    new THREE.Vector2(-3.6, 0.0),
    new THREE.Vector2(-2.6, -0.85),
  ];
  return loft(
    prof,
    [
      { z: -9.5, sx: 0.55, sy: 0.6, dy: 0.15 },
      { z: -8.2, sx: 0.85, sy: 0.9 },
      { z: -2, sx: 1, sy: 1 },
      { z: 4, sx: 1, sy: 1 },
      { z: 7.6, sx: 0.7, sy: 0.8, dy: -0.1 },
      { z: 9.4, sx: 0.28, sy: 0.4, dy: -0.25 },
    ],
    { cap: 'both' },
  );
};

export const Hovercraft: React.FC<{ at: V3; yaw: number; frame: number; cabinLight?: number; children?: React.ReactNode }> = ({ at, yaw, frame, cabinLight = 1, children }) => {
  const hull = useMemo(hullGeo, []);
  const belly = useMemo(() => glow('#E9E1CF', 1.6), []);
  const cabinWall = useMemo(() => new THREE.MeshStandardMaterial({ color: '#D9CDB2', emissive: new THREE.Color('#E9DCC0'), emissiveIntensity: 0.55, roughness: 0.9, side: THREE.DoubleSide }), []);
  cabinWall.emissiveIntensity = 0.55 * cabinLight;
  const glass = useMemo(() => new THREE.MeshBasicMaterial({ color: '#BFC6CC', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false }), []);
  const { floor, width, height, depth } = CABIN;
  const [fx, fy, fz] = floor;
  // The belly lights breathe very slowly; the bow light winks every two seconds.
  const pulse = 0.85 + 0.15 * Math.sin(frame * 0.07);
  const wink = frame % 60 < 6 ? 1 : 0.15;
  return (
    <group position={at} rotation={[0, yaw, 0]}>
      <mesh geometry={hull} material={hullMat} castShadow receiveShadow />
      {/* Fins at the stern and the flat belly plate. */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 3.0, 0.9, -7.4]} rotation={[0, 0, s * 0.5]} material={hullMat} castShadow>
          <boxGeometry args={[0.18, 1.8, 2.6]} />
        </mesh>
      ))}
      <mesh position={[0, -1.02, -0.5]} material={bellyMat} receiveShadow>
        <boxGeometry args={[4.6, 0.12, 12]} />
      </mesh>
      {/* Four thrust rings under the belly, glowing pale. */}
      {[
        [-1.6, -5],
        [1.6, -5],
        [-1.6, 3],
        [1.6, 3],
      ].map(([x, z], i) => (
        <group key={i} position={[x, -1.1, z]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={bellyMat}>
            <torusGeometry args={[0.7, 0.14, 6, 16]} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} material={belly} scale={pulse}>
            <circleGeometry args={[0.55, 16]} />
          </mesh>
        </group>
      ))}
      {/* The bow light. */}
      <mesh position={[0, -0.2, 9.3]} material={belly} scale={0.18 + 0.12 * wink}>
        <sphereGeometry args={[1, 8, 6]} />
      </mesh>
      {/* The cabin, slung under the bow: a box open on its -x side behind the glazing, lit from inside. */}
      <group position={[fx, fy, fz]}>
        {/* Floor, roof, back (+x), and the two ends. */}
        <mesh position={[width * 0 + depth / 2, -0.06, 0]} material={hullMat} receiveShadow>
          <boxGeometry args={[depth, 0.12, width]} />
        </mesh>
        {/* The roof is lit inside too: seen from below, it is what a figure at the window stands against. */}
        <mesh position={[depth / 2, height + 0.06, 0]} material={cabinWall}>
          <boxGeometry args={[depth, 0.12, width]} />
        </mesh>
        <mesh position={[depth, height / 2, 0]} rotation={[0, -Math.PI / 2, 0]} material={cabinWall}>
          <planeGeometry args={[width, height]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[depth / 2, height / 2, (s * width) / 2]} material={cabinWall}>
            <boxGeometry args={[depth, height, 0.06]} />
          </mesh>
        ))}
        {/* The glazing's frame: sill, head and two mullions; the glass itself barely there. */}
        <mesh position={[-0.02, 0.45, 0]} material={hullMat}>
          <boxGeometry args={[0.14, 0.9, width + 0.1]} />
        </mesh>
        <mesh position={[-0.02, height - 0.06, 0]} material={hullMat}>
          <boxGeometry args={[0.14, 0.14, width + 0.1]} />
        </mesh>
        {[-0.45, 0.45].map((z) => (
          <mesh key={z} position={[-0.02, height * 0.72, z * width]} material={hullMat}>
            <boxGeometry args={[0.1, height * 0.56, 0.08]} />
          </mesh>
        ))}
        <mesh position={[-0.05, height * 0.72, 0]} rotation={[0, -Math.PI / 2, 0]} material={glass}>
          <planeGeometry args={[width, height * 0.56]} />
        </mesh>
        <pointLight position={[depth * 0.6, height * 0.85, 0]} intensity={2.2 * cabinLight} distance={4} decay={2} color="#F1E4C6" />
      </group>
      {/* Whoever rides in it, placed in the craft's own frame (CABIN gives the cabin floor). */}
      {children}
    </group>
  );
};
