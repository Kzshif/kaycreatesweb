// The 3D stage every set is built on: one camera, exponential fog, soft shadows, and a lens
// (depth of field, bloom for the district lights, a vignette). Nothing here animates by itself:
// every value comes from props computed from useCurrentFrame() by the caller.
import { useFrame, useThree } from '@react-three/fiber';
import { BlendFunction, BloomEffect, DepthOfFieldEffect, Effect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import { ThreeCanvas } from '@remotion/three';
import { useCurrentFrame } from 'remotion';
import React, { useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Air, type AirT } from './fx';

export type V3 = [number, number, number];

/**
 * A ceiling on the scene's light, before anything spreads it. A sun glint on still water can pass the
 * half-float buffer's limit (65504) and be stored as infinity; the bloom's blur and the depth of field
 * then carry it, and the NaN it makes, across the whole frame, which renders black (File 004's drain:
 * 18 black frames, measured). Capped here, and any NaN dropped, a glint stays a glint. SRC, not a mix:
 * mixing infinity with anything is NaN again.
 */
const CEILING = 32;
class CeilingEffect extends Effect {
  constructor() {
    super(
      'CeilingEffect',
      `uniform float ceiling;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  if (any(isnan(c))) c = vec3(0.0);
  outputColor = vec4(min(c, vec3(ceiling)), inputColor.a);
}`,
      { blendFunction: BlendFunction.SRC, uniforms: new Map([['ceiling', new THREE.Uniform(CEILING)]]) },
    );
  }
}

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
 * The chain is built once per shape (with or without depth of field); focus, bokeh, bloom and
 * vignette are set on it every frame, so a focus pull costs nothing to rebuild.
 */
const LensPass: React.FC<{ lens: Lens; exposure: number }> = ({ lens, exposure }) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const hasFocus = !!lens.focus;
  const rig = useMemo(() => {
    gl.toneMapping = THREE.NoToneMapping; // the ToneMapping effect does it, once, at the end
    gl.toneMappingExposure = exposure;
    // 4x MSAA: the stick figures are thin tubes, and without it their edges stair-step and crawl as the
    // camera moves (measured: +20% render time for clean edges at full size).
    const c = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    c.addPass(new RenderPass(scene, camera));
    c.addPass(new EffectPass(camera, new CeilingEffect()));
    let dof: DepthOfFieldEffect | null = null;
    if (hasFocus) {
      dof = new DepthOfFieldEffect(camera, { worldFocusRange: 4, bokehScale: 3, resolutionScale: 0.5 });
      dof.target = new THREE.Vector3();
    }
    const bloom = new BloomEffect({ intensity: 0.9, luminanceThreshold: 0.82, luminanceSmoothing: 0.12, mipmapBlur: true });
    const vignette = new VignetteEffect({ offset: 0.32, darkness: 0.72 });
    c.addPass(new EffectPass(camera, ...(dof ? [dof] : []), bloom, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), vignette));
    c.setSize(size.width, size.height);
    return { c, dof, bloom, vignette };
  }, [gl, scene, camera, size.width, size.height, hasFocus, exposure]);
  useEffect(() => () => rig.c.dispose(), [rig]);
  const latest = useRef(lens);
  latest.current = lens;
  useFrame(() => {
    const l = latest.current;
    if (rig.dof && l.focus) {
      rig.dof.target!.set(...l.focus);
      rig.dof.cocMaterial.focusRange = l.range ?? 4;
      rig.dof.bokehScale = l.bokeh ?? 3;
    }
    rig.bloom.intensity = l.bloom ?? 0.9;
    rig.bloom.luminanceMaterial.threshold = l.bloomThreshold ?? 0.82;
    rig.vignette.darkness = l.vignette ?? 0.72;
    rig.c.render();
  }, 1);
  return null;
};

/** Where the lens is this frame, for anything drawn relative to it: brows sit where it sees a forehead. */
export const CameraPos = React.createContext<V3 | null>(null);

/**
 * Per-shot light, from a shot's settings in its file (`set: { lift, fill }`). lift multiplies the
 * stage's exposure; fill adds a soft, even light from the sky side. Together they keep a night set from
 * turning into a black screen on a phone (the check stage measures this) without relighting the set.
 */
export type ShotLightT = { lift?: number; fill?: number };
export const ShotLight = React.createContext<ShotLightT>({});
/** Reads lift and fill from a shot's settings, ignoring anything that is not a positive number. */
export const shotLight = (set?: Record<string, unknown>): ShotLightT => {
  const n = (v: unknown) => (typeof v === 'number' && v > 0 ? v : undefined);
  return { lift: n(set?.lift), fill: n(set?.fill) };
};

/**
 * A held camera is never quite still: the line of sight drifts a fraction of a degree (about 0.25 deg
 * of pan, 0.2 of tilt, 0.15 of roll) on slow, uneven waves of 7 to 20 seconds. Slow enough never to
 * read as shake, enough that no frame sits dead. A pure function of the frame.
 */
export const handheld = (cam: Cam, frame: number): Cam => {
  const t = frame / 30;
  const n = (a: number, b: number, c: number) => Math.sin(t * a + c) * 0.62 + Math.sin(t * b + c * 1.7) * 0.38;
  const pos = new THREE.Vector3(...cam.pos);
  const look = new THREE.Vector3(...cam.look);
  const fwd = look.clone().sub(pos);
  const dist = fwd.length();
  fwd.normalize();
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  right.normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd);
  look.addScaledVector(right, dist * 0.0045 * n(0.9, 0.53, 1.3)).addScaledVector(up, dist * 0.0035 * n(0.71, 0.37, 4.1));
  return { ...cam, look: [look.x, look.y, look.z], roll: (cam.roll ?? 0) + 0.0025 * n(0.47, 0.29, 2.2) };
};

export const Stage: React.FC<{
  width: number;
  height: number;
  cam: Cam;
  background: string;
  fog?: { color: string; density: number };
  exposure?: number;
  lens?: Lens;
  /** What hangs in the air: dust, grit, snow, mist or seeds (fx.tsx Air). */
  air?: AirT;
  /** A locked-off camera: no handheld drift. */
  steady?: boolean;
  children: React.ReactNode;
}> = ({ width, height, cam: framed, background, fog, exposure = 1, lens, air, steady, children }) => {
  const light = useContext(ShotLight);
  const frame = useCurrentFrame();
  const cam = steady ? framed : handheld(framed, frame);
  const exp = exposure * (light.lift ?? 1);
  return (
    <ThreeCanvas
      width={width}
      height={height}
      shadows="soft"
      gl={{ antialias: !lens, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      camera={{ fov: cam.fov, position: cam.pos, near: 0.05, far: 600 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = exp;
      }}
    >
      <color attach="background" args={[background]} />
      {fog ? <fogExp2 attach="fog" args={[fog.color, fog.density]} /> : null}
      <CameraRig cam={cam} />
      {light.fill ? <hemisphereLight args={['#C3C6CD', '#2A2A2F', light.fill]} /> : null}
      <CameraPos.Provider value={cam.pos}>{children}</CameraPos.Provider>
      {air ? <Air {...air} cam={cam} frame={frame} height={height} /> : null}
      {lens ? <LensPass lens={lens} exposure={exp} /> : null}
    </ThreeCanvas>
  );
};
