// Image-based light from the same gradient as the sky dome, so water and metal reflect the sky the
// viewer sees and every surface gets soft sky light from above and dark bounce from below.
// Built synchronously (PMREM from a small float equirect), so the first rendered frame already has it.
import React, { useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { V3 } from './Stage';
import { SkyDome } from './fx';

export type SkyLook = { horizon: string; zenith: string; ground?: string; glow?: string; glowDir?: V3; glowSize?: number };

/** The sky colour (linear) in a direction; shared by the dome shader's maths and the env map. */
export const skyColour = (dir: THREE.Vector3, s: SkyLook, out = new THREE.Color()) => {
  const H = new THREE.Color(s.horizon);
  const Z = new THREE.Color(s.zenith);
  const G = new THREE.Color(s.glow ?? '#000000');
  const D = new THREE.Vector3(...(s.glowDir ?? [0, 0, -1])).normalize();
  if (dir.y >= 0) {
    out.copy(H).lerp(Z, Math.pow(Math.min(1, dir.y), 0.55));
  } else {
    out.copy(H).lerp(new THREE.Color(s.ground ?? '#101012'), Math.min(1, Math.pow(-dir.y * 3, 0.6)));
  }
  const g = Math.pow(Math.max(dir.dot(D), 0), (1 / Math.max(s.glowSize ?? 0.3, 0.001)) * 8);
  return out.add(G.multiplyScalar(g));
};

export const SkyEnv: React.FC<SkyLook & { intensity?: number }> = ({ intensity = 1, ...s }) => {
  const { gl, scene } = useThree();
  const env = useMemo(() => {
    const W = 128;
    const H = 64;
    const data = new Float32Array(W * H * 4);
    const dir = new THREE.Vector3();
    const c = new THREE.Color();
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const lon = ((x + 0.5) / W - 0.5) * Math.PI * 2;
        const lat = ((y + 0.5) / H - 0.5) * Math.PI;
        dir.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
        skyColour(dir, s, c);
        const i = (y * W + x) * 4;
        data[i] = c.r;
        data[i + 1] = c.g;
        data[i + 2] = c.b;
        data[i + 3] = 1;
      }
    const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(gl);
    const rt = pm.fromEquirectangular(tex);
    pm.dispose();
    tex.dispose();
    return rt.texture;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, JSON.stringify(s)]);
  scene.environmentIntensity = intensity;
  return <primitive object={env} attach="environment" />;
};

/** A tiling ripple normal map (sum of sines on whole periods, so it repeats without seams). */
export const rippleNormals = (() => {
  let tex: THREE.DataTexture | null = null;
  return () => {
    if (tex) return tex;
    const N = 128;
    const data = new Uint8Array(N * N * 4);
    const waves: [number, number, number, number][] = [
      [1, 2, 0.3, 0.5],
      [3, -1, 1.7, 0.35],
      [-2, 5, 4.1, 0.25],
      [6, 3, 2.2, 0.15],
      [-7, -4, 5.3, 0.12],
    ];
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let dx = 0;
        let dy = 0;
        for (const [kx, ky, ph, a] of waves) {
          const t = 2 * Math.PI * ((kx * x) / N + (ky * y) / N) + ph;
          dx += a * kx * Math.cos(t);
          dy += a * ky * Math.cos(t);
        }
        const n = new THREE.Vector3(-dx * 0.08, -dy * 0.08, 1).normalize();
        const i = (y * N + x) * 4;
        data[i] = Math.round((n.x * 0.5 + 0.5) * 255);
        data[i + 1] = Math.round((n.y * 0.5 + 0.5) * 255);
        data[i + 2] = Math.round((n.z * 0.5 + 0.5) * 255);
        data[i + 3] = 255;
      }
    tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  };
})();

/** The dome the camera sees plus the matching image light. */
export const Sky: React.FC<SkyLook & { env?: number; radius?: number }> = ({ env = 1, radius, ...s }) => {
  return (
    <>
      <SkyDome horizon={s.horizon} zenith={s.zenith} glow={s.glow} glowDir={s.glowDir} glowSize={s.glowSize} radius={radius} />
      <SkyEnv {...s} intensity={env} />
    </>
  );
};
