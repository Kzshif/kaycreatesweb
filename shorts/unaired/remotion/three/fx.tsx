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

// ------------------------------------------------------------------ air
/**
 * What hangs in the air of a set: dust, stone grit, snow, mist or seeds. It fills a box that travels
 * ahead of the lens, but every speck keeps its own place in the world (the box wraps them round at its
 * far end, where they have already faded), so a camera move slides past them with true parallax. Specks
 * glint as they turn, and inside a beam of light (`beams`) they catch it and burn brighter.
 */
export type AirKind = 'dust' | 'grit' | 'snow' | 'mist' | 'seeds';
export type Beam = { from: V3; to: V3; radius: number };
export type AirT = { kind: AirKind; density?: number; opacity?: number; color?: string; wind?: V3; beams?: Beam[]; seed?: number };

// `dim` is how much a speck shows outside a beam: dust is all but invisible until light falls through it.
const AIR: Record<AirKind, { count: number; box: number; size: [number, number]; fall: number; swirl: number; color: string; opacity: number; twinkle: number; dim: number }> = {
  dust: { count: 1200, box: 9, size: [0.004, 0.011], fall: 0.025, swirl: 0.05, color: '#F3E7CB', opacity: 0.45, twinkle: 0.5, dim: 0.07 },
  grit: { count: 1500, box: 10, size: [0.005, 0.014], fall: 0.12, swirl: 0.1, color: '#C9C2B6', opacity: 0.4, twinkle: 0.35, dim: 0.6 },
  snow: { count: 2600, box: 12, size: [0.011, 0.026], fall: 0.7, swirl: 0.22, color: '#F6F4EE', opacity: 0.85, twinkle: 0, dim: 1 },
  mist: { count: 800, box: 10, size: [0.016, 0.04], fall: 0.006, swirl: 0.05, color: '#AFB8C6', opacity: 0.1, twinkle: 0.2, dim: 1 },
  seeds: { count: 520, box: 12, size: [0.007, 0.018], fall: -0.035, swirl: 0.18, color: '#F7E8BC', opacity: 0.55, twinkle: 0.55, dim: 0.85 },
};

const airVert = /* glsl */ `
attribute float aSize;
attribute float aGlow;
uniform float uScale;
uniform float uFar;
varying float vGlow;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z;
  gl_PointSize = clamp(aSize * uScale / max(d, 0.05), 0.0, 96.0);
  // Gone before the far end of the box (where they wrap), and thinned right at the lens.
  vGlow = aGlow * smoothstep(0.2, 0.8, d) * (1.0 - smoothstep(uFar * 0.6, uFar, d));
}`;
const airFrag = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vGlow;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(max(0.0, 1.0 - r), 1.7);
  gl_FragColor = vec4(uColor * a * uOpacity * vGlow, 1.0);
}`;

export const Air: React.FC<AirT & { cam: { pos: V3; look: V3; fov: number }; frame: number; height: number }> = ({ kind, density = 1, opacity, color, wind = [0, 0, 0], beams = [], seed = 7, cam, frame, height }) => {
  const k = AIR[kind];
  const n = Math.max(1, Math.round(k.count * density));
  const base = useMemo(() => {
    const r = stream(seed * 31 + n);
    return Array.from({ length: n }, () => ({ p: [r(), r(), r()], sz: k.size[0] + r() * (k.size[1] - k.size[0]), sp: 0.6 + r() * 0.8, ph: r() * 6.283, f: 0.6 + r() * 1.2 }));
  }, [kind, n, seed]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    return g;
  }, [n]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: airVert,
        fragmentShader: airFrag,
        uniforms: { uColor: { value: new THREE.Color() }, uOpacity: { value: 1 }, uScale: { value: 1 }, uFar: { value: 8 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const B = k.box;
  const t = frame / 30;
  // The box: from just behind the lens to B ahead of it, centred on the line of sight.
  const eye = new THREE.Vector3(...cam.pos);
  const dir = new THREE.Vector3(...cam.look).sub(eye).normalize();
  const lo = eye.clone().add(dir.clone().multiplyScalar(B / 2 - 1)).subScalar(B / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const size = geo.getAttribute('aSize') as THREE.BufferAttribute;
  const glow = geo.getAttribute('aGlow') as THREE.BufferAttribute;
  const wrap = (v: number, o: number) => o + ((((v - o) % B) + B) % B);
  const bs = beams.map((b) => ({ a: new THREE.Vector3(...b.from), d: new THREE.Vector3(...b.to).sub(new THREE.Vector3(...b.from)), r: b.radius }));
  const q = new THREE.Vector3();
  base.forEach((b, i) => {
    const sw = k.swirl * b.sp;
    const x = b.p[0] * B + wind[0] * t + Math.sin(t * 0.31 * b.f + b.ph) * sw * 3;
    const y = b.p[1] * B + wind[1] * t - k.fall * b.sp * t + Math.sin(t * 0.23 * b.f + b.ph * 1.7) * sw;
    const z = b.p[2] * B + wind[2] * t + Math.cos(t * 0.27 * b.f + b.ph) * sw * 3;
    q.set(wrap(x, lo.x), wrap(y, lo.y), wrap(z, lo.z));
    pos.setXYZ(i, q.x, q.y, q.z);
    size.setX(i, b.sz);
    let lit = 0;
    for (const s of bs) {
      const L2 = s.d.lengthSq();
      const u = Math.max(0, Math.min(1, q.clone().sub(s.a).dot(s.d) / L2));
      const rad = s.r * (0.2 + 0.8 * u);
      const off = q.clone().sub(s.a.clone().add(s.d.clone().multiplyScalar(u))).length();
      lit = Math.max(lit, 3.6 * Math.max(0, 1 - off / rad) ** 0.7);
    }
    const tw = 1 - k.twinkle * 0.5 * (1 + Math.sin(t * (1.1 + b.f * 1.6) + b.ph * 3.1));
    glow.setX(i, tw * (k.dim + lit));
  });
  pos.needsUpdate = true;
  size.needsUpdate = true;
  glow.needsUpdate = true;
  mat.uniforms.uColor.value.set(color ?? k.color);
  mat.uniforms.uOpacity.value = opacity ?? k.opacity;
  mat.uniforms.uScale.value = height / (2 * Math.tan((cam.fov * Math.PI) / 360));
  mat.uniforms.uFar.value = B - 1;
  return <points geometry={geo} material={mat} renderOrder={13} frustumCulled={false} />;
};

// ------------------------------------------------------------------ birds
/**
 * A few birds wheeling over an outdoor set: dark wing-and-body silhouettes on slow, banked circles,
 * flapping in bouts and gliding between them. The flock circles a point out ahead of the shot's opening
 * camera (`anchor`) and up in its sky, so it is in frame for that shot and stays put in the world while
 * the camera moves. Fogged like everything else. A pure function of the frame.
 */
export type BirdsT = { count?: number; distance?: number; radius?: number; size?: number; color?: string; seed?: number };

// One wing (the right; the left is its mirror) and half the body, in bird space: x along the wing, z forward.
const birdGeo = (() => {
  const rf = [0, 0, 0.08];
  const mf = [0.2, 0.012, 0.035];
  const tip = [0.44, 0.03, -0.09];
  const mb = [0.17, 0.006, -0.1];
  const rb = [0, 0, -0.1];
  const head = [0, 0, 0.21];
  const side = [0.038, 0, 0.01];
  const tail = [0, 0, -0.2];
  const tailTip = [0.055, 0, -0.27];
  const tailEnd = [0, 0, -0.27];
  const v = [rf, mf, tip, rf, tip, mb, rf, mb, rb, head, side, tail, tail, tailTip, tailEnd].flat();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return g;
})();

export const Birds: React.FC<BirdsT & { anchor: { pos: V3; look: V3; fov: number }; frame: number }> = ({ anchor, frame, count = 5, distance = 45, radius = 9, size = 2.2, color = '#2A2C31', seed = 11 }) => {
  const birds = useMemo(() => {
    const r = stream(seed * 97 + count);
    return Array.from({ length: count }, (_, i) => ({
      rad: radius * (0.55 + 0.45 * r()),
      w: (0.32 + 0.18 * r()) * (i === count - 1 && count > 3 ? -1 : 1), // one goes the other way round
      ph: r() * Math.PI * 2,
      dy: (r() - 0.5) * radius * 0.45,
      flap: 2.6 + r() * 1.2,
      bout: 0.5 + r() * 0.35,
      bph: r() * Math.PI * 2,
      s: size * (0.8 + 0.4 * r()),
    }));
  }, [count, radius, seed, size]);
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: true }), count * 2);
    m.frustumCulled = false;
    return m;
  }, [count, color]);
  // The flock's centre: `distance` along the opening line of sight, lifted to sit in the top half of the frame.
  const eye = new THREE.Vector3(...anchor.pos);
  const fwd = new THREE.Vector3(...anchor.look).sub(eye).normalize();
  const lift = distance * Math.tan(((anchor.fov * Math.PI) / 180) * 0.5 * 0.5);
  const c = eye.clone().addScaledVector(fwd, distance).add(new THREE.Vector3(0, lift, 0));
  const t = frame / 30;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const qa = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  birds.forEach((b, i) => {
    const a = b.ph + b.w * t;
    // Flapping in bouts: a slow wave decides when, and the wings settle to a shallow glide between.
    const on = THREE.MathUtils.smoothstep(Math.sin(t * b.bout + b.bph), -0.15, 0.35);
    const beat = Math.sin(t * b.flap * Math.PI * 2 + b.ph);
    const wing = 0.14 + on * 0.62 * beat;
    p.set(c.x + b.rad * Math.cos(a), c.y + b.dy + on * 0.12 * b.s * Math.sin(t * b.flap * Math.PI * 2 + b.ph + 1.6), c.z + b.rad * Math.sin(a));
    const yaw = b.w > 0 ? -a : Math.PI - a; // along the circle
    const bank = 0.38 * Math.sign(b.w); // into the turn
    for (const side of [1, -1]) {
      q.setFromEuler(e.set(0, yaw, 0));
      q.multiply(qa.setFromEuler(e.set(0, 0, bank)));
      q.multiply(qa.setFromEuler(e.set(0, 0, side * wing)));
      mesh.setMatrixAt(i * 2 + (side > 0 ? 0 : 1), m4.compose(p, q, sc.set(side * b.s, b.s, b.s)));
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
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
