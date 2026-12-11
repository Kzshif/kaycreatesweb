// A face of the dead as the arena casts it onto the fog at night (File 005): the 2D drawing from
// kit/faces.ts on a canvas, as the texture of a plane hung in the fog and turned toward the living.
// Additive, so the dark of the drawing (hair, brows) is simply no light, and the fog shows through.
// The light it throws on the arena is the district's colour (FaceLight).
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FACES, drawFace } from '../../kit/faces';
import { districtHex } from '../../kit/tokens';
import type { V3 } from '../Stage';

const SIZE = 1024;
/** Head radius on the canvas: the glow pool reaches 2.6 R = 442 px, inside the 512 px half-width. */
const R = 170;

export const FogFace: React.FC<{
  face: string;
  /** Centre of the head, world metres. */
  at: V3;
  /** Head radius, metres. */
  radius: number;
  /** The plane turns its face toward this point. */
  toward: V3;
  /** 0..1: fading up or down. */
  alpha: number;
  frame: number;
  /** Brightness of the projection (1 = as drawn). */
  gain?: number;
}> = ({ face, at, radius, toward, alpha, frame, gain = 1 }) => {
  const { canvas, tex, mat } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    return { canvas, tex, mat };
  }, []);
  mat.color.setScalar(gain);
  const spec = FACES[face];
  // Drawn here, in the render, so the texture is ready before the frame is advanced (ThreeCanvas
  // renders in a passive effect, after every layout effect of the commit).
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, SIZE, SIZE);
  if (spec && alpha > 0.001) drawFace(ctx, spec, SIZE / 2, SIZE / 2, R, { hex: districtHex(spec.district), frame, alpha });
  tex.needsUpdate = true;

  const ref = useRef<THREE.Mesh>(null);
  useLayoutEffect(() => {
    // Plane's +z (its front) toward `toward`, its up as near world up as it can be.
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...toward), new THREE.Vector3(...at), new THREE.Vector3(0, 1, 0));
    ref.current!.quaternion.setFromRotationMatrix(m);
  });
  const span = (SIZE / R) * radius;
  return (
    <mesh ref={ref} position={at} material={mat} renderOrder={5} visible={Boolean(spec) && alpha > 0.001}>
      <planeGeometry args={[span, span]} />
    </mesh>
  );
};

/**
 * The light a face throws: from the face toward the living, in its district's colour, casting their
 * shadows back across the stone. `span` is the half-size of the shadow box round `target`.
 */
export const FaceLight: React.FC<{ face: string; from: V3; target: V3; intensity: number; span?: number; shadows?: boolean }> = ({ face, from, target, intensity, span = 6, shadows = true }) => {
  const ref = useRef<THREE.DirectionalLight>(null);
  useLayoutEffect(() => {
    const l = ref.current!;
    l.target.position.set(...target);
    l.target.updateMatrixWorld();
    const c = l.shadow.camera;
    c.left = -span;
    c.right = span;
    c.top = span;
    c.bottom = -span;
    c.updateProjectionMatrix();
  });
  const spec = FACES[face];
  const hex = spec ? districtHex(spec.district) : '#000000';
  // Placed 60 m out along the line from the target to the face, so the shadow camera's range is sane.
  const d = new THREE.Vector3(...from).sub(new THREE.Vector3(...target)).normalize().multiplyScalar(60).add(new THREE.Vector3(...target));
  return (
    <directionalLight
      ref={ref}
      position={[d.x, d.y, d.z]}
      intensity={spec ? intensity : 0}
      color={hex}
      castShadow={shadows}
      shadow-mapSize={[1024, 1024]}
      shadow-camera-near={20}
      shadow-camera-far={110}
      shadow-bias={-0.0006}
      shadow-normalBias={0.03}
    />
  );
};
