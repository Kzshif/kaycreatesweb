// A low sun whose shadow map follows the shot: the shadow camera is centred on what the camera looks
// at and sized to the shot, so a close-up gets shadows sharp to the centimetre and a wide shot still
// has every figure in the square casting one. Same direction and colour whatever the framing.
import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import type { V3 } from '../three/Stage';

export const Sun: React.FC<{
  /** Direction toward the sun (any length). */
  dir: V3;
  /** World point the shadow map is centred on. */
  around: V3;
  /** Half-size of the shadow map, metres. */
  r: number;
  intensity: number;
  color: string;
  size?: number;
}> = ({ dir, around, r, intensity, color, size = 2048 }) => {
  const light = useRef<THREE.DirectionalLight>(null);
  const d = new THREE.Vector3(...dir).normalize();
  const dist = 140;
  useLayoutEffect(() => {
    const l = light.current!;
    l.position.set(around[0] + d.x * dist, around[1] + d.y * dist, around[2] + d.z * dist);
    l.target.position.set(...around);
    l.target.updateMatrixWorld();
    const cam = l.shadow.camera;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = dist - 60;
    cam.far = dist + 80;
    cam.updateProjectionMatrix();
    // Bias in proportion to a shadow texel, so close-ups keep contact shadows and wide shots no acne.
    l.shadow.normalBias = 0.004 + (r / size) * 2.2;
    l.shadow.bias = -0.00015;
    l.shadow.needsUpdate = true;
  });
  return <directionalLight ref={light} intensity={intensity} color={color} castShadow shadow-mapSize={[size, size]} />;
};

/** Shadow half-size for a shot: how much ground the frame can see near where it looks. */
export const shadowReach = (depth: number, fov: number, min = 3, max = 45) => Math.min(max, Math.max(min, depth * Math.tan((fov * Math.PI) / 360) * 2.4 + 1.5));
