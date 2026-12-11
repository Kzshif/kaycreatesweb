// Props for the 23rd arena that only some files need: the hovercraft's rope ladders, the iron ladders
// between the terraces, the supply crates, the splash and the stone that gives way, the underwater
// view, and the gangway and ladder on the crane. Every moving thing here is a pure function of time,
// so any frame of a shot can be drawn on its own.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { hew } from '../fx';
import { fbm, hash } from '../../kit/noise';
import type { V3 } from '../Stage';

const GRAVITY = 9.81;
const UP = new THREE.Vector3(0, 1, 0);

/** A box between two points (rails, ropes, beams). */
const Bar: React.FC<{ a: V3; b: V3; r: number; mat: THREE.Material; round?: boolean; shadow?: boolean }> = ({ a, b, r, mat, round = false, shadow = true }) => {
  const A = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(A);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  const mid = A.clone().add(d.clone().multiplyScalar(0.5));
  return (
    <mesh position={mid} quaternion={q} material={mat} castShadow={shadow} receiveShadow>
      {round ? <cylinderGeometry args={[r, r, d.length(), 6]} /> : <boxGeometry args={[r * 2, d.length(), r * 2]} />}
    </mesh>
  );
};

// ------------------------------------------------------------------ ladders
const hemp = new THREE.MeshStandardMaterial({ color: '#6E6152', roughness: 1 });
const rungWood = new THREE.MeshStandardMaterial({ color: '#4E443A', roughness: 0.95 });
const iron = new THREE.MeshStandardMaterial({ color: '#2C2B2E', roughness: 0.62, metalness: 0.45 });
const RUNG = new THREE.BoxGeometry(1, 1, 1);

/**
 * A rope ladder let down from a hovercraft hidden in the fog: two ropes from `top` down to the
 * ground at `at`, wooden rungs every 0.32 m, the last few lying slack on the stone. `yaw` turns it.
 */
export const RopeLadder: React.FC<{ at: V3; top: number; yaw?: number }> = ({ at, top, yaw = 0 }) => {
  const rungs = useRef<THREE.InstancedMesh>(null);
  const h = top - at[1];
  const n = Math.floor(h / 0.32);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      const y = 0.06 + i * 0.32;
      // The bottom three rungs lie on the ground, trailing toward +z, a little crooked.
      const slack = i < 3 ? (3 - i) * 0.3 : 0;
      q.setFromEuler(new THREE.Euler(0, (hash(i, 3) - 0.5) * 0.12, 0));
      m.compose(new THREE.Vector3(0, i < 3 ? 0.02 : y - 0.9, slack), q, new THREE.Vector3(0.5, 0.035, 0.05));
      rungs.current!.setMatrixAt(i, m);
    }
    rungs.current!.instanceMatrix.needsUpdate = true;
  }, [n]);
  return (
    <group position={at} rotation={[0, yaw, 0]}>
      {[-0.27, 0.27].map((x) => (
        <React.Fragment key={x}>
          <Bar a={[x, 0.08, 0]} b={[x, h, 0]} r={0.014} mat={hemp} round />
          <Bar a={[x, 0.02, 0.9]} b={[x, 0.08, 0]} r={0.014} mat={hemp} round />
        </React.Fragment>
      ))}
      <instancedMesh ref={rungs} args={[RUNG, rungWood, n]} castShadow receiveShadow />
    </group>
  );
};

/**
 * An iron ladder pinned to a terrace wall, from `bottom` to `top` (each [y, z], at x), with its rails
 * running on above the top as handholds and a bracket into the rock every 1.2 m.
 */
export const IronLadder: React.FC<{ x: number; bottom: [number, number]; top: [number, number]; wall: number }> = ({ x, bottom, top, wall }) => {
  const [y0, z0] = bottom;
  const [y1, z1] = top;
  const len = Math.hypot(y1 - y0, z1 - z0);
  const n = Math.floor(len / 0.3);
  const at = (u: number): [number, number] => [y0 + (y1 - y0) * u, z0 + (z1 - z0) * u];
  const parts: React.ReactNode[] = [];
  for (const dx of [-0.23, 0.23]) {
    parts.push(<Bar key={`r${dx}`} a={[x + dx, y0, z0]} b={[x + dx, y1 + 0.95, z1 - 0.08]} r={0.025} mat={iron} />);
    for (let u = 0.1; u < 1; u += 1.2 / len) {
      const [y, z] = at(u);
      parts.push(<Bar key={`b${dx}${u}`} a={[x + dx, y, z]} b={[x + dx, y, wall]} r={0.018} mat={iron} />);
    }
  }
  for (let i = 1; i < n; i++) {
    const [y, z] = at(i / n);
    parts.push(<Bar key={`g${i}`} a={[x - 0.23, y, z]} b={[x + 0.23, y, z]} r={0.016} mat={iron} round />);
  }
  return <group>{parts}</group>;
};

// ------------------------------------------------------------------ crates
/** A supply crate's size, metres: small enough for one tribute to carry under an arm. */
export const CRATE: V3 = [0.72, 0.42, 0.46];
const crateWood = new THREE.MeshStandardMaterial({ color: '#4B4239', roughness: 0.6, metalness: 0.02, flatShading: true });
const crateBand = new THREE.MeshStandardMaterial({ color: '#232326', roughness: 0.5, metalness: 0.5 });

/** A crate, still dark from the water: plank seams, two iron bands, a rope handle at each end. */
export const Crate: React.FC<{ at: V3; yaw?: number; tilt?: V3 }> = ({ at, yaw = 0, tilt = [0, 0, 0] }) => {
  const [w, h, d] = CRATE;
  return (
    <group position={at} rotation={[tilt[0], yaw + tilt[1], tilt[2]]}>
      <mesh material={crateWood} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {[-0.22, 0.22].map((x) => (
        <mesh key={x} position={[x, 0, 0]} material={crateBand} castShadow>
          <boxGeometry args={[0.05, h + 0.012, d + 0.012]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * w) / 2 + s * 0.01, 0.06, 0]} rotation={[0, 0, Math.PI / 2]} material={hemp}>
          <torusGeometry args={[0.06, 0.012, 4, 8, Math.PI]} />
        </mesh>
      ))}
    </group>
  );
};

// ------------------------------------------------------------------ water: splash, falling stone
const spray = new THREE.MeshStandardMaterial({ color: '#D9DAD6', roughness: 0.3, emissive: new THREE.Color('#9FA4A2'), emissiveIntensity: 0.35, transparent: true, opacity: 0.85 });
const DROP = new THREE.SphereGeometry(1, 6, 5);

/**
 * Where something went into the water at shot time `t0`: drops thrown up and falling back, a ring of
 * foam spreading and fading. `size` scales it (1: a person).
 */
export const Splash: React.FC<{ at: V3; t0: number; t: number; size?: number; seed?: number }> = ({ at, t0, t, size = 1, seed = 5 }) => {
  const drops = useRef<THREE.InstancedMesh>(null);
  const N = 70;
  const dt = t - t0;
  const foam = useMemo(() => new THREE.MeshBasicMaterial({ color: '#C9CCC8', transparent: true, opacity: 0, depthWrite: false }), []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) {
      const a = hash(seed, i, 1) * Math.PI * 2;
      const up = (1.6 + hash(seed, i, 2) * 3.2) * Math.sqrt(size);
      const out = (0.4 + hash(seed, i, 3) * 1.3) * Math.sqrt(size);
      const r = (0.012 + hash(seed, i, 4) * 0.03) * size;
      const late = hash(seed, i, 5) * 0.12;
      const u = dt - late;
      const y = at[1] + up * u - 0.5 * GRAVITY * u * u;
      const live = u > 0 && y > at[1] - 0.05;
      const p = live ? new THREE.Vector3(at[0] + Math.cos(a) * out * u, y, at[2] + Math.sin(a) * out * u) : new THREE.Vector3(0, -999, 0);
      m.compose(p, q, new THREE.Vector3(r, r * 1.4, r));
      drops.current!.setMatrixAt(i, m);
    }
    drops.current!.instanceMatrix.needsUpdate = true;
  });
  foam.opacity = dt > 0 ? Math.max(0, 0.55 * (1 - dt / 2.4)) : 0;
  const ring = dt > 0 ? (0.25 + Math.sqrt(dt) * 1.1) * size : 0.01;
  return (
    <group>
      <instancedMesh ref={drops} args={[DROP, spray, N]} frustumCulled={false} />
      <mesh position={[at[0], at[1] + 0.012, at[2]]} rotation={[-Math.PI / 2, 0, 0]} material={foam} scale={[ring, ring, 1]}>
        <ringGeometry args={[0.55, 1, 28]} />
      </mesh>
      <mesh position={[at[0], at[1] + 0.01, at[2]]} rotation={[-Math.PI / 2, 0, 0]} material={foam} scale={[ring * 0.55, ring * 0.55, 1]}>
        <circleGeometry args={[1, 20]} />
      </mesh>
    </group>
  );
};

const chip = (() => {
  const g = new THREE.IcosahedronGeometry(1, 0);
  return hew(g, 0.25, 9, false);
})();
const wetStone = new THREE.MeshStandardMaterial({ color: '#56575B', roughness: 0.7, flatShading: true });

/**
 * The lip giving way: a few stones break off at `t0` and fall into the water below (`water` is its
 * height), tumbling. Before t0 they sit in the lip, so the break is visible as it happens.
 */
export const Crumble: React.FC<{ at: V3; t0: number; t: number; water: number; seed?: number }> = ({ at, t0, t, water, seed = 3 }) => {
  const stones = Array.from({ length: 6 }, (_, i) => {
    const dx = (hash(seed, i, 1) - 0.5) * 0.7;
    const dz = -hash(seed, i, 2) * 0.22;
    const s = 0.07 + hash(seed, i, 3) * 0.1;
    const late = hash(seed, i, 4) * 0.18;
    const out = 0.3 + hash(seed, i, 5) * 0.6;
    const u = Math.max(0, t - t0 - late);
    let y = at[1] - s * 0.4 - 0.5 * GRAVITY * u * u;
    const z = at[2] + dz - out * u;
    const gone = y < water - 0.3;
    if (gone) y = -999;
    const spin = u * (3 + hash(seed, i, 6) * 5);
    return (
      <mesh key={i} geometry={chip} material={wetStone} position={[at[0] + dx, y, z]} rotation={[spin, spin * 0.7 + i, spin * 0.4]} scale={[s, s * 0.7, s * 0.9]} castShadow />
    );
  });
  return <group>{stones}</group>;
};

// ------------------------------------------------------------------ under the water
/**
 * The surface seen from below: a bright, moving ceiling with a pale window straight overhead and the
 * dark green of the water all round it. Drawn without fog, so it reads through the murk.
 */
export const SurfaceFromBelow: React.FC<{ y: number; at: V3; frame: number; size?: number }> = ({ y, at, frame, size = 30 }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        fog: false,
        transparent: true,
        depthWrite: false,
        uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector2(0, 0) } },
        vertexShader: `varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `varying vec2 vP; uniform float uT; uniform vec2 uC;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
          void main(){
            vec2 p = vP * 1.7;
            float r = n(p + vec2(uT*0.6, uT*0.35)) * 0.6 + n(p*2.3 - vec2(uT*0.9, -uT*0.5)) * 0.4;
            float caust = smoothstep(0.55, 0.72, r) * 0.9;
            float d = length(vP - uC);
            float win = exp(-d*d*0.035);
            vec3 deep = vec3(0.03, 0.09, 0.075);
            vec3 lit = vec3(0.55, 0.7, 0.62);
            vec3 c = mix(deep, lit, win * (0.55 + 0.45*r)) + caust * win * vec3(0.35, 0.42, 0.38);
            gl_FragColor = vec4(c, 0.96);
          }`,
      }),
    [],
  );
  mat.uniforms.uT.value = frame / 30;
  (mat.uniforms.uC.value as THREE.Vector2).set(at[0], at[2]);
  return (
    <mesh position={[at[0], y, at[2]]} rotation={[-Math.PI / 2, 0, 0]} material={mat}>
      <planeGeometry args={[size, size, 1, 1]} />
    </mesh>
  );
};

const bubbleMat = new THREE.MeshStandardMaterial({ color: '#BFD6CC', roughness: 0.15, metalness: 0.1, emissive: new THREE.Color('#5E7F72'), emissiveIntensity: 0.6, transparent: true, opacity: 0.7 });
const BUBBLE = new THREE.SphereGeometry(1, 8, 6);

/**
 * Air leaving someone in the water: bubbles rising from round `from` up to the surface at `top`,
 * swept sideways by the pull of the drain (`drift`, metres a second along x and z).
 */
export const Bubbles: React.FC<{ from: V3; top: number; t: number; count?: number; drift?: [number, number]; seed?: number; spread?: number }> = ({ from, top, t, count = 60, drift = [0.35, -0.1], seed = 7, spread = 0.35 }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const period = 1.4 + hash(seed, i, 1) * 1.6;
      const u = ((t + hash(seed, i, 2) * period) % period) / period;
      const rise = 0.8 + hash(seed, i, 3) * 0.9;
      const y = from[1] + (hash(seed, i, 4) - 0.3) * 0.8 + u * period * rise;
      const wob = Math.sin((t + i) * (6 + hash(seed, i, 5) * 5)) * 0.03;
      const x = from[0] + (hash(seed, i, 6) - 0.5) * spread + drift[0] * u * period + wob;
      const z = from[2] + (hash(seed, i, 7) - 0.5) * spread + drift[1] * u * period;
      const r = 0.006 + hash(seed, i, 8) ** 2 * 0.04;
      const p = y < top - 0.02 ? new THREE.Vector3(x, y, z) : new THREE.Vector3(0, -999, 0);
      m.compose(p, q, new THREE.Vector3(r, r, r));
      ref.current!.setMatrixAt(i, m);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[BUBBLE, bubbleMat, count]} frustumCulled={false} />;
};

/** Silt hanging in the water, drifting with the current. */
export const Silt: React.FC<{ box: [number, number, number, number, number, number]; t: number; count?: number; drift?: [number, number]; seed?: number }> = ({ box, t, count = 220, drift = [0.3, -0.08], seed = 13 }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#7FA090', transparent: true, opacity: 0.45, fog: true }), []);
  useLayoutEffect(() => {
    const [x0, y0, z0, x1, y1, z1] = box;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const wrap = (v: number, lo: number, hi: number) => lo + ((((v - lo) % (hi - lo)) + (hi - lo)) % (hi - lo));
      const x = wrap(x0 + hash(seed, i, 1) * (x1 - x0) + drift[0] * t, x0, x1);
      const y = y0 + hash(seed, i, 2) * (y1 - y0) + Math.sin(t * 0.7 + i) * 0.02;
      const z = wrap(z0 + hash(seed, i, 3) * (z1 - z0) + drift[1] * t, z0, z1);
      const r = 0.004 + hash(seed, i, 4) * 0.008;
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(r, r, r));
      ref.current!.setMatrixAt(i, m);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[BUBBLE, mat, count]} frustumCulled={false} />;
};

// ------------------------------------------------------------------ the crane's way up
/**
 * An iron gangway from the far wall's T2 lip out to the crane tower, and the ladder up the tower's
 * near (+x) face. `tower` is the crane's base; `deck` the gangway's height; `top` where the ladder ends
 * (File 004 stops it in the fog; File 005 runs it on up to the cab).
 */
export const CraneWay: React.FC<{ tower: V3; deck: number; wallZ: number; top?: number }> = ({ tower, deck, wallZ, top = deck + 17 }) => {
  const [tx, ty, tz] = tower;
  const H = 36;
  const half = (y: number) => 1.2 * (1 - ((y - ty) / H) * 0.3);
  const gx = tx + half(deck) + 0.55;
  const parts: React.ReactNode[] = [];
  // The deck and its two hand rails, on posts.
  parts.push(
    <mesh key="deck" position={[gx, deck, (wallZ + tz) / 2]} material={iron} castShadow receiveShadow>
      <boxGeometry args={[0.8, 0.06, Math.abs(tz - wallZ)]} />
    </mesh>,
  );
  for (const dx of [-0.38, 0.38]) {
    parts.push(<Bar key={`hr${dx}`} a={[gx + dx, deck + 0.95, wallZ]} b={[gx + dx, deck + 0.95, tz]} r={0.02} mat={iron} />);
    for (let z = Math.min(wallZ, tz); z <= Math.max(wallZ, tz); z += 1.4) parts.push(<Bar key={`p${dx}${z}`} a={[gx + dx, deck - 0.6, z]} b={[gx + dx, deck + 0.95, z]} r={0.02} mat={iron} />);
  }
  // The tower ladder, following the taper of the face.
  const lx = (y: number) => tx + half(y) + 0.12;
  for (const dz of [-0.22, 0.22]) parts.push(<Bar key={`lr${dz}`} a={[lx(deck), deck, tz + dz]} b={[lx(top), top, tz + dz]} r={0.022} mat={iron} />);
  for (let y = deck + 0.3; y < top; y += 0.32) parts.push(<Bar key={`lg${y}`} a={[lx(y), y, tz - 0.22]} b={[lx(y), y, tz + 0.22]} r={0.014} mat={iron} round shadow={false} />);
  return <group>{parts}</group>;
};
/** Where a climber's hands are on the tower ladder at height y (for posing Ansel on it). */
export const craneLadderX = (tower: V3, y: number) => tower[0] + 1.2 * (1 - ((y - tower[1]) / 36) * 0.3) + 0.12;

// ------------------------------------------------------------------ the camera in someone's hands
/**
 * A hand-held camera: smooth, deterministic wander of position, aim and roll from the frame number.
 * `amount` 1 is a walking operator; 2.5 is running.
 */
export const handheld = (frame: number, amount: number, seed = 1) => {
  const t = frame / 30;
  const w = (k: number, f: number) => (fbm(t * f + k * 13.1, k * 7.7, seed, 2) - 0.5) * 2;
  return {
    pos: [w(1, 0.9) * 0.02 * amount, w(2, 1.1) * 0.018 * amount, w(3, 0.8) * 0.015 * amount] as V3,
    look: [w(4, 1.6) * 0.035 * amount, w(5, 1.9) * 0.03 * amount, w(6, 1.4) * 0.02 * amount] as V3,
    roll: w(7, 0.7) * 0.012 * amount,
  };
};
