// Atmosphere shared by every set: shafts of light in fog, banks of fog, and drifting motes.
// All of it is a pure function of the frame passed in.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { fbm, stream } from '../kit/noise';
import type { V3 } from './Stage';

// ------------------------------------------------------------------ light shafts
const coneVert = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying float vT;
uniform float uH;
void main() {
  vT = clamp(0.5 - position.y / uH, 0.0, 1.0); // 0 at the apex, 1 at the open end
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const coneFrag = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying float vT;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uFalloff;
void main() {
  float facing = abs(dot(vN, vV));
  float body = pow(facing, 2.2);
  float along = (1.0 - pow(vT, uFalloff)) * smoothstep(0.0, 0.08, vT);
  gl_FragColor = vec4(uColor * body * along * uOpacity, 1.0);
}`;

/** A soft beam of light from `from` toward `to`, as if lighting fog. Additive, so it only brightens. */
export const LightShaft: React.FC<{ from: V3; to: V3; radius: number; color?: string; opacity?: number; falloff?: number }> = ({ from, to, radius, color = '#E9E1CF', opacity = 0.18, falloff = 1.4 }) => {
  const dir = new THREE.Vector3(...from).sub(new THREE.Vector3(...to));
  const h = dir.length();
  const mid = new THREE.Vector3(...from).add(new THREE.Vector3(...to)).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: coneVert,
        fragmentShader: coneFrag,
        uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uFalloff: { value: falloff }, uH: { value: h } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [color, opacity, falloff, h],
  );
  return (
    <mesh position={mid} quaternion={q} material={mat} renderOrder={10}>
      <coneGeometry args={[radius, h, 40, 1, true]} />
    </mesh>
  );
};

// ------------------------------------------------------------------ fog banks
const fogTextures = new Map<number, THREE.DataTexture>();
/** A tileable-looking soft cloud texture with transparent edges, made once per seed. */
export const fogTexture = (seed: number): THREE.DataTexture => {
  const hit = fogTextures.get(seed);
  if (hit) return hit;
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const n = fbm(u * 5, v * 5, seed, 5);
      const edge = Math.min(u, 1 - u, v, 1 - v) * 4; // fade to nothing at the borders
      const a = Math.max(0, Math.min(1, (n - 0.32) * 2.2)) * Math.min(1, edge);
      const i = (y * N + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    }
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  fogTextures.set(seed, t);
  return t;
};

/** A flat bank of fog: a large horizontal (or tilted) sheet of soft cloud that drifts with the frame. */
export const FogBank: React.FC<{ at: V3; size: [number, number]; color?: string; opacity?: number; seed?: number; frame: number; drift?: number; rotation?: V3 }> = ({
  at,
  size,
  color = '#6A6C72',
  opacity = 0.45,
  seed = 1,
  frame,
  drift = 0.0004,
  rotation = [-Math.PI / 2, 0, 0],
}) => {
  const tex = useMemo(() => {
    const t = fogTexture(seed).clone();
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    return t;
  }, [seed]);
  tex.offset.set(Math.sin(frame * drift * 3) * 0.02, frame * drift * 0.25);
  return (
    <mesh position={at} rotation={rotation} renderOrder={5}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} fog />
    </mesh>
  );
};

// ------------------------------------------------------------------ motes
const moteTex = (() => {
  const N = 64;
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const d = Math.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) / (N / 2);
      const a = Math.max(0, 1 - d) ** 2;
      const i = (y * N + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
})();

/** Dust, ash or spray hanging in the air, drifting slowly. `box` is [x0, y0, z0, x1, y1, z1]. */
export const Motes: React.FC<{ box: [number, number, number, number, number, number]; count: number; frame: number; seed?: number; size?: number; color?: string; opacity?: number; fall?: number }> = ({
  box,
  count,
  frame,
  seed = 3,
  size = 0.05,
  color = '#E9E1CF',
  opacity = 0.5,
  fall = 0.004,
}) => {
  const base = useMemo(() => {
    const r = stream(seed);
    return Array.from({ length: count }, () => [r(), r(), r(), r() * 6.28, 0.5 + r()]);
  }, [count, seed]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
    return g;
  }, [count]);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const [x0, y0, z0, x1, y1, z1] = box;
  base.forEach(([u, v, w, ph, sp], i) => {
    const t = frame * fall * sp;
    const y = y1 - ((((1 - v) * (y1 - y0) + t * (y1 - y0)) % (y1 - y0)) + (y1 - y0)) % (y1 - y0);
    pos.setXYZ(i, x0 + u * (x1 - x0) + Math.sin(frame * 0.02 * sp + ph) * 0.15, y, z0 + w * (z1 - z0) + Math.cos(frame * 0.017 * sp + ph) * 0.15);
  });
  pos.needsUpdate = true;
  return (
    <points geometry={geo} renderOrder={12}>
      <pointsMaterial map={moteTex} color={color} size={size} sizeAttenuation transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
};

// ------------------------------------------------------------------ rock
/**
 * Hewn stone: displaces a geometry's vertices by a hash of their rest position, so shared corners move
 * together and faces stay closed, then re-computes flat normals for the low-poly facets.
 */
export const hew = (g: THREE.BufferGeometry, amount: number, seed: number, keepY = false): THREE.BufferGeometry => {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = (a: number) => fbm(x * 0.37 + a, z * 0.37 + y * 0.29 - a, seed, 2) * 2 - 1;
    p.setXYZ(i, x + k(1.3) * amount, keepY ? y : y + k(7.1) * amount * 0.5, z + k(4.7) * amount);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
};

// ------------------------------------------------------------------ sky
/** A dome with a vertical gradient: horizon glow fading to a dark zenith. Ignores fog. */
export const SkyDome: React.FC<{ horizon: string; zenith: string; glow?: string; glowDir?: V3; glowSize?: number; radius?: number }> = ({ horizon, zenith, glow = '#000000', glowDir = [0, 0, -1], glowSize = 0.3, radius = 450 }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uH: { value: new THREE.Color(horizon) },
          uZ: { value: new THREE.Color(zenith) },
          uG: { value: new THREE.Color(glow) },
          uD: { value: new THREE.Vector3(...glowDir).normalize() },
          uS: { value: glowSize },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vDir; uniform vec3 uH; uniform vec3 uZ; uniform vec3 uG; uniform vec3 uD; uniform float uS;
          void main(){ float h = clamp(vDir.y, 0.0, 1.0); vec3 c = mix(uH, uZ, pow(h, 0.55));
          float g = pow(max(dot(normalize(vDir), uD), 0.0), 1.0 / max(uS, 0.001) * 8.0); c += uG * g;
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    [horizon, zenith, glow, glowDir[0], glowDir[1], glowDir[2], glowSize],
  );
  return (
    <mesh material={mat} renderOrder={-10}>
      <sphereGeometry args={[radius, 32, 16]} />
    </mesh>
  );
};
