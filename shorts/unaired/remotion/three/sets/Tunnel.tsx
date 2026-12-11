// The T3 tunnel Wynn found (File 005): an old haul tunnel cut back into the far wall of the Stair from
// the mouth at x = 22, standing on T4. Hewn granite, a narrow-gauge track, timber sets every couple of
// metres, standing water. From inside, the mouth is open: QuarryOpen hides the black arch Quarry.tsx
// paints over it from outside, so the bowl shows through.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { fbm, hash } from '../../kit/noise';
import { Quarry, type QuarryProps } from './Quarry';
import { loft, tint } from './loft';
import { MOUTH, SILL, T4, TUNNEL_DEPTH, farWallZ } from '../../scenes/stair23';
import type { V3 } from '../Stage';

/** The mouth's plane: where the hewn wall stands at x = 22 (it may sit up to 0.6 m off nominal). */
export const MOUTH_Z = (() => farWallZ(4, MOUTH.x))();
/** The tunnel's floor height and its centre line. */
export const FLOOR = T4 + SILL;
export const AXIS_X = MOUTH.x;
/** A point on the tunnel floor, `d` metres in from the mouth (d > 0), `x` off the centre line. */
export const inTunnel = (d: number, x = 0, up = 0): V3 => [AXIS_X + x + bend(d), FLOOR + up, MOUTH_Z - d];
/** The bore drifts a little to the right as it goes in, so the far end is out of sight of the mouth. */
export const bend = (d: number) => 0.012 * Math.max(0, d - 4) ** 1.6;

/** The bore's width and wall height (to the spring of the arch) d metres in. */
const widthAt = (d: number) => MOUTH.w + Math.min(0.35, d * 0.18);
const wallAt = (d: number) => MOUTH.h - SILL - Math.min(0.2, d * 0.05);

/** Half-loop of the profile: floor, wall, arch (counter-clockwise from the floor's middle, seen from +z). */
const profile = (): THREE.Vector2[] => {
  const pts: THREE.Vector2[] = [];
  const w = 0.5;
  const h = 1;
  // Unit profile: half-width 0.5, wall height 1 (scaled per station); arch radius 0.5 (= half-width).
  for (let k = 0; k <= 3; k++) pts.push(new THREE.Vector2((k / 3) * w, 0)); // floor, middle to right
  for (let k = 1; k <= 3; k++) pts.push(new THREE.Vector2(w, (k / 3) * h)); // right wall
  for (let k = 1; k < 10; k++) {
    const a = (k / 10) * Math.PI;
    pts.push(new THREE.Vector2(Math.cos(a) * w, h + Math.sin(a) * w)); // the arch
  }
  for (let k = 3; k >= 1; k--) pts.push(new THREE.Vector2(-w, (k / 3) * h)); // left wall
  for (let k = 0; k < 3; k++) pts.push(new THREE.Vector2(-w + (k / 3) * w, 0)); // floor, left to middle
  return pts;
};

const ROCK = new THREE.Color('#77787B');
const ROCK_DARK = new THREE.Color('#3E3F43');

/** The bore: the hewn tube, seen from inside, wetter and darker toward the floor. */
const Bore: React.FC<{ seed: number }> = ({ seed }) => {
  const geo = useMemo(() => {
    // The unit profile's arch rises to 1.5 at the crown; stations scale it to the real bore.
    const base = profile();
    const stations = Array.from({ length: 23 }, (_, i) => {
      const d = (i / 22) * TUNNEL_DEPTH;
      const w = widthAt(d);
      const wall = wallAt(d);
      // Profile: walls at x = +-0.5, spring at y = 1, crown at 1.5. Scale x to the width; y so the
      // wall reaches `wall` and the arch keeps a round head (its radius is half the width).
      return { z: MOUTH_Z - d, sx: w, sy: wall, dx: AXIS_X + bend(d), dy: FLOOR, w, wall };
    });
    // Rescale the arch points so the head stays round: y above the spring is measured in widths.
    const pts = base.map((p) => p.clone());
    const g = loft(
      pts,
      stations.map((s) => ({ z: s.z, sx: s.sx, sy: 1, dx: s.dx, dy: s.dy })),
      {
        cap: 'end',
        jitter: (i, j) => {
          if (i === 0) return 0; // the mouth matches the arch cut in the wall exactly
          const p = pts[j];
          const onFloor = p.y === 0;
          return (fbm(i * 0.9 + j * 0.37, j * 0.61, seed, 2) - 0.45) * (onFloor ? 0.04 : 0.16) * Math.min(1, i / 2);
        },
      },
    );
    // Map the unit profile's y onto the real bore: walls 0..1 -> 0..wall; the arch keeps its radius.
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const z = p.getZ(k);
      const d = MOUTH_Z - z;
      const w = widthAt(d);
      const wall = wallAt(d);
      const yu = p.getY(k) - FLOOR; // unit units
      const y = yu <= 1 ? yu * wall : wall + (yu - 1) * w;
      p.setY(k, FLOOR + y);
    }
    g.computeVertexNormals();
    return tint(g, (v, n, out) => {
      const up = Math.min(1, Math.max(0, (v.y - FLOOR) / 2.2));
      const grain = 0.82 + 0.3 * fbm(v.x * 1.7, v.z * 1.3 + v.y, seed + 4, 2);
      out.copy(ROCK_DARK).lerp(ROCK, 0.35 + 0.65 * up).multiplyScalar(grain);
      if (n.y > 0.7) out.multiplyScalar(0.55); // the floor: dark with water and mud
    });
  }, [seed]);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: 0.62, metalness: 0.04, flatShading: true, side: THREE.BackSide }), []);
  return <mesh geometry={geo} material={mat} castShadow receiveShadow />;
};

const wood = new THREE.MeshStandardMaterial({ color: '#4C463F', roughness: 0.9, flatShading: true });
const iron = new THREE.MeshStandardMaterial({ color: '#2C2C31', roughness: 0.55, metalness: 0.5 });
const sill = new THREE.MeshStandardMaterial({ color: '#5A5B5F', roughness: 0.9, flatShading: true });
const water = new THREE.MeshStandardMaterial({ color: '#06080A', roughness: 0.04, metalness: 0.1, envMapIntensity: 1.2 });

/** Timber sets: two posts and a cap, every 2.4 m from 1.6 m in, each a little out of true. */
const Sets: React.FC<{ seed: number }> = ({ seed }) => {
  const parts: React.ReactNode[] = [];
  for (let k = 0; k < 6; k++) {
    const d = 1.6 + k * 2.4;
    const w = widthAt(d) - 0.28;
    const h = wallAt(d) + 0.18;
    const lean = (hash(k, seed) - 0.5) * 0.06;
    const cx = AXIS_X + bend(d);
    for (const s of [-1, 1]) {
      parts.push(
        <mesh key={`p${k}${s}`} position={[cx + (s * w) / 2, FLOOR + h / 2, MOUTH_Z - d]} rotation={[0, 0, s * 0.04 + lean]} material={wood} castShadow receiveShadow>
          <boxGeometry args={[0.16, h, 0.16]} />
        </mesh>,
      );
    }
    parts.push(
      <mesh key={`c${k}`} position={[cx, FLOOR + h + 0.08, MOUTH_Z - d]} rotation={[0, 0, lean * 0.5]} material={wood} castShadow receiveShadow>
        <boxGeometry args={[w + 0.3, 0.18, 0.2]} />
      </mesh>,
    );
  }
  return <group>{parts}</group>;
};

/** The track: two rails on sleepers, half buried, running out of the mouth into the dark. */
const Track: React.FC = () => {
  const parts: React.ReactNode[] = [];
  const pts = Array.from({ length: 9 }, (_, i) => (i / 8) * (TUNNEL_DEPTH - 0.6) + 0.2);
  for (const s of [-0.3, 0.3]) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = inTunnel(pts[i], s, 0.03);
      const b = inTunnel(pts[i + 1], s, 0.03);
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      parts.push(
        <mesh key={`r${s}${i}`} position={[(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2]} rotation={[0, Math.atan2(b[0] - a[0], b[2] - a[2]), 0]} material={iron} receiveShadow>
          <boxGeometry args={[0.05, 0.06, len + 0.02]} />
        </mesh>,
      );
    }
  }
  for (let d = 0.5; d < TUNNEL_DEPTH - 0.5; d += 0.7) {
    const p = inTunnel(d, 0, 0.0);
    parts.push(
      <mesh key={`s${d}`} position={p} rotation={[0, (hash(d * 10) - 0.5) * 0.12, 0]} material={wood} receiveShadow>
        <boxGeometry args={[0.95, 0.05, 0.14]} />
      </mesh>,
    );
  }
  return <group>{parts}</group>;
};

/** Standing water in the low places, black and still: it catches the wick. */
const Puddles: React.FC = () => (
  <group>
    {[
      [2.6, -0.45, 0.6, 0.35],
      [5.4, 0.35, 0.9, 0.45],
      [9.1, -0.2, 1.2, 0.5],
    ].map(([d, x, a, b], i) => {
      const p = inTunnel(d, x, 0.035);
      return (
        <mesh key={i} position={p} rotation={[-Math.PI / 2, 0, i * 0.7]} scale={[a, b, 1]} material={water} receiveShadow>
          <circleGeometry args={[1, 18]} />
        </mesh>
      );
    })}
  </group>
);

export const Tunnel: React.FC<{ seed?: number }> = ({ seed = 23 }) => (
  <group>
    <Bore seed={seed} />
    <Sets seed={seed} />
    <Track />
    <Puddles />
    {/* The sill: a worn step of stone from the ledge up into the mouth, so nothing shows under the
        bore's floor where it meets the open air. */}
    <mesh position={[AXIS_X, (T4 - 0.45 + FLOOR) / 2, MOUTH_Z + 0.18]} material={sill} receiveShadow castShadow>
      <boxGeometry args={[MOUTH.w + 0.05, FLOOR - (T4 - 0.45), 0.5]} />
    </mesh>
  </group>
);

/**
 * The quarry with the black arch of the T3 mouth at x = 22 taken away, so the bore opens onto the bowl.
 * Quarry.tsx (File 004's cached set) is left as it is: the arch's group is found by where it stands and
 * hidden after each commit, which is before the frame is drawn (ThreeCanvas advances in a passive effect).
 */
export const QuarryOpen: React.FC<QuarryProps & { shadows?: boolean }> = ({ shadows = true, ...props }) => {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    ref.current!.traverse((o) => {
      if (o.type === 'Group' && Math.abs(o.position.x - MOUTH.x) < 0.01 && Math.abs(o.position.z - (MOUTH.z + 0.15)) < 0.01) o.visible = false;
      // From inside the bore the rock round it must not shade the light coming in at the mouth (the
      // slabs are solid where the bore is cut): the bore itself casts those shadows instead.
      if (!shadows && (o as THREE.Mesh).isMesh) o.castShadow = false;
    });
  });
  return (
    <group ref={ref}>
      <Quarry {...props} />
    </group>
  );
};
