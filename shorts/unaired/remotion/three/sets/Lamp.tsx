// Wynn's lamp (File 005): a wick in a food tin, a wire bail to carry it by. Its flame is the only
// warm light in the tunnel, and it shakes when she walks. The flicker is a pure function of the frame.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../Stage';

const tinMat = new THREE.MeshStandardMaterial({ color: '#56595E', roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide });
const WICK = '#F07A2A';

/** How bright the flame is this frame (0.78..1): two slow beats and a quick one, never regular. */
export const flicker = (frame: number, seed = 0) =>
  0.82 + 0.1 * Math.sin(frame * 0.9 + seed) * Math.sin(frame * 0.37 + 1 + seed) + 0.08 * Math.sin(frame * 2.3 + seed * 3) ** 2;

/**
 * The tin with its flame. `at` is the bottom of the tin; `light` is the point light's strength (0 for a
 * lamp that only shows, lit by another light); `shadows` makes the flame throw the figures' shadows
 * onto the walls (a cube shadow: six extra passes, so only where the walls are close and seen).
 */
export const TinLamp: React.FC<{ at: V3; frame: number; light?: number; reach?: number; shadows?: boolean; swing?: number }> = ({ at, frame, light = 3.2, reach = 7, shadows = false, swing = 0 }) => {
  const k = flicker(frame);
  const flame = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(WICK).multiplyScalar(2.2), toneMapped: false }), []);
  const core = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFE2B8').multiplyScalar(2.4), toneMapped: false }), []);
  const h = 0.09;
  return (
    <group position={at} rotation={[0, 0, swing]}>
      {/* The tin: open-topped, a little dented (seven sides). */}
      <mesh position={[0, h / 2, 0]} material={tinMat} castShadow={false}>
        <cylinderGeometry args={[0.052, 0.05, h, 7, 1, true]} />
      </mesh>
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} material={tinMat}>
        <circleGeometry args={[0.05, 7]} />
      </mesh>
      {/* The wire bail, up over the top. */}
      <mesh position={[0, h, 0]} material={tinMat}>
        <torusGeometry args={[0.055, 0.004, 4, 12, Math.PI]} />
      </mesh>
      {/* The flame: a small cone with a pale core, breathing with the flicker. */}
      <mesh position={[0, h + 0.03 * k, 0]} scale={[1, 0.8 + 0.5 * k, 1]} material={flame}>
        <coneGeometry args={[0.016, 0.07, 6]} />
      </mesh>
      <mesh position={[0, h + 0.012, 0]} scale={0.6 + 0.4 * k} material={core}>
        <sphereGeometry args={[0.009, 6, 4]} />
      </mesh>
      {light > 0 ? (
        <pointLight
          position={[0, h + 0.06, 0]}
          intensity={light * k}
          distance={reach}
          decay={2}
          color={WICK}
          castShadow={shadows}
          shadow-mapSize={[512, 512]}
          shadow-bias={-0.004}
          shadow-camera-near={0.05}
        />
      ) : null}
    </group>
  );
};
