// District 5, power: a valley town under a ridge of wind turbines, a reservoir dam upstream.
// The turbines turn slowly with the frame; the blades are long, the towers thin and tapering.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../Stage';

const BLADE = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.05, 0.08);
  s.quadraticCurveTo(0.075, 0.5, 0.02, 1);
  s.lineTo(-0.01, 1);
  s.quadraticCurveTo(-0.03, 0.4, -0.04, 0.08);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false });
  g.translate(0, 0, -0.006);
  return g;
})();

/** One turbine. `h` is the hub height; blades are 0.45 h long. `spin` is the rotor angle in radians. */
export const Turbine: React.FC<{ at: V3; h: number; spin: number; yaw?: number; mat: THREE.Material; light?: THREE.Material }> = ({ at, h, spin, yaw = 0, mat, light }) => {
  const L = h * 0.45;
  return (
    <group position={at} rotation={[0, yaw, 0]}>
      <mesh material={mat} position={[0, h / 2, 0]}>
        <cylinderGeometry args={[h * 0.012, h * 0.028, h, 10]} />
      </mesh>
      <mesh material={mat} position={[0, h, -h * 0.02]}>
        <boxGeometry args={[h * 0.04, h * 0.04, h * 0.1]} />
      </mesh>
      {/* Aviation light on the nacelle: one of the few saturated points in a District 5 sky. */}
      {light ? (
        <mesh material={light} position={[0, h + h * 0.025, -h * 0.04]}>
          <sphereGeometry args={[h * 0.009, 8, 6]} />
        </mesh>
      ) : null}
      <group position={[0, h, h * 0.035]} rotation={[0, 0, spin]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} geometry={BLADE} material={mat} rotation={[0, 0, (i * Math.PI * 2) / 3]} scale={[L, L, L]} />
        ))}
        <mesh material={mat}>
          <sphereGeometry args={[h * 0.022, 10, 8]} />
        </mesh>
      </group>
    </group>
  );
};

/** A line of turbines along a ridge, each turning at its own phase. */
export const TurbineRidge: React.FC<{ from: V3; to: V3; count: number; h: number; frame: number; mat: THREE.Material; light?: THREE.Material; seed?: number }> = ({ from, to, count, h, frame, mat, light, seed = 5 }) => {
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const k = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
        const j = k - Math.floor(k);
        return { p: [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t] as V3, phase: j * 6.28, speed: 0.9 + j * 0.25, hk: 0.9 + j * 0.2 };
      }),
    [from[0], from[1], from[2], to[0], to[1], to[2], count, seed],
  );
  return (
    <>
      {items.map((it, i) => (
        <Turbine key={i} at={it.p} h={h * it.hk} spin={it.phase + (frame / 30) * 0.55 * it.speed} mat={mat} light={light} />
      ))}
    </>
  );
};
