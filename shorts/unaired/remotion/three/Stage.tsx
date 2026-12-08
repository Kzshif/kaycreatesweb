// The 3D stage every set is built on: one camera, exponential fog, soft shadows, and a lens
// (depth of field, bloom for the district lights, a vignette). Nothing here animates by itself:
// every value comes from props computed from useCurrentFrame() by the caller.
import { useFrame, useThree } from '@react-three/fiber';
import { BloomEffect, DepthOfFieldEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import { ThreeCanvas } from '@remotion/three';
import React, { useEffect, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';

export type V3 = [number, number, number];

export type Cam = {
  pos: V3;
  look: V3;
  fov: number; // vertical, degrees
  roll?: number; // radians
};

export type Lens = {
  /** World point in focus. Leave out for no depth of field. */
  focus?: V3;
  /** How deep the sharp zone is, in metres. */
  range?: number;
  bokeh?: number;
  bloom?: number;
  bloomThreshold?: number;
  vignette?: number;
};

const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(...cam.pos);
    camera.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0);
    camera.lookAt(...cam.look);
    camera.fov = cam.fov;
    camera.near = 0.05;
    camera.far = 600;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }, [camera, cam.pos[0], cam.pos[1], cam.pos[2], cam.look[0], cam.look[1], cam.look[2], cam.fov, cam.roll]);
  return null;
};

/**
 * The lens. Built synchronously (not with @react-three/postprocessing, whose composer appears a render
 * later than Remotion captures the frame, which left frames blank). Rendered from a priority-1
 * subscriber, which Remotion's per-frame advance() runs, so it is driven by the frame like the rest.
 */
const LensPass: React.FC<{ lens: Lens; exposure: number }> = ({ lens, exposure }) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const key = JSON.stringify(lens);
  const composer = useMemo(() => {
    gl.toneMapping = THREE.NoToneMapping; // the ToneMapping effect does it, once, at the end
    gl.toneMappingExposure = exposure;
    const c = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    c.addPass(new RenderPass(scene, camera));
    const effects = [];
    if (lens.focus) {
      const dof = new DepthOfFieldEffect(camera, { worldFocusRange: lens.range ?? 4, bokehScale: lens.bokeh ?? 3, resolutionScale: 0.5 });
      dof.target = new THREE.Vector3(...lens.focus);
      effects.push(dof);
    }
    effects.push(new BloomEffect({ intensity: lens.bloom ?? 0.9, luminanceThreshold: lens.bloomThreshold ?? 0.82, luminanceSmoothing: 0.12, mipmapBlur: true }));
    effects.push(new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }));
    effects.push(new VignetteEffect({ offset: 0.32, darkness: lens.vignette ?? 0.72 }));
    c.addPass(new EffectPass(camera, ...effects));
    c.setSize(size.width, size.height);
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera, size.width, size.height, key, exposure]);
  useEffect(() => () => composer.dispose(), [composer]);
  useFrame(() => {
    composer.render();
  }, 1);
  return null;
};

export const Stage: React.FC<{
  width: number;
  height: number;
  cam: Cam;
  background: string;
  fog?: { color: string; density: number };
  exposure?: number;
  lens?: Lens;
  children: React.ReactNode;
}> = ({ width, height, cam, background, fog, exposure = 1, lens, children }) => (
  <ThreeCanvas
    width={width}
    height={height}
    shadows="soft"
    gl={{ antialias: !lens, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
    camera={{ fov: cam.fov, position: cam.pos, near: 0.05, far: 600 }}
    onCreated={({ gl }) => {
      gl.toneMapping = THREE.ACESFilmicToneMapping;
      gl.toneMappingExposure = exposure;
    }}
  >
    <color attach="background" args={[background]} />
    {fog ? <fogExp2 attach="fog" args={[fog.color, fog.density]} /> : null}
    <CameraRig cam={cam} />
    {children}
    {lens ? <LensPass lens={lens} exposure={exposure} /> : null}
  </ThreeCanvas>
);
