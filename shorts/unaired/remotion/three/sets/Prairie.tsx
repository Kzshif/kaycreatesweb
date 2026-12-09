// The 17th's arena as its one surviving clip shows it: tall grass to the horizon at dusk, a rusted
// grain elevator against the last light, a line of leaning poles with their wires down. A real place
// that farmed grain once, scouted rather than built (canon.md: the Scouted Years, 11th-24th).
//
// The grass is clumps of blades, instanced, laid out in the wedge the feed camera sees and thinning
// with distance; the wind is gusts travelling across it, a pure function of the frame.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { V3 } from '../Stage';
import { terrain } from '../terrain';
import { fbm, hash, stream } from '../../kit/noise';
import { hew } from '../fx';

export const PRAIRIE = {
  /** The grain elevator's head house, far off behind the two figures. */
  elevator: { x: -24, z: -170 },
  /** The wind comes from here (unit vector, x and z) and gusts travel with it. */
  wind: [0.82, 0.57] as [number, number],
};

/** The gentle swell of the ground: a few centimetres near the figures, a long roll far off. */
export const prairieHeight = (x: number, z: number) => 0.35 * fbm(x * 0.012, z * 0.012, 71, 3) - 0.18 + 0.9 * Math.max(0, fbm(x * 0.004, z * 0.004, 72, 2) - 0.5);

// ------------------------------------------------------------------ grass
/** One clump: five blades, each a tapered strip in three segments, curving out from the root. */
const clumpGeometry = () => {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const r = stream(17);
  const base = new THREE.Color('#2A2925');
  const tip = new THREE.Color('#C7BCA2');
  for (let b = 0; b < 5; b++) {
    const yaw = (b / 5) * Math.PI * 2 + r() * 0.9;
    const lean = 0.12 + r() * 0.32;
    const h = 0.75 + r() * 0.5;
    const w = 0.012 + r() * 0.008;
    const ox = (r() - 0.5) * 0.08;
    const oz = (r() - 0.5) * 0.08;
    const dir = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const start = pos.length / 3;
    const SEG = 3;
    for (let s = 0; s <= SEG; s++) {
      const u = s / SEG;
      const out = lean * h * u * u; // curves over more toward the tip
      const cx = ox + dir.x * out;
      const cz = oz + dir.z * out;
      const cy = h * u;
      const half = w * (1 - u * 0.92);
      pos.push(cx - side.x * half, cy, cz - side.z * half, cx + side.x * half, cy, cz + side.z * half);
      const c = base.clone().lerp(tip, Math.pow(u, 0.8));
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
    for (let s = 0; s < SEG; s++) {
      const a = start + s * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

type Clump = { x: number; y: number; z: number; yaw: number; s: number; ph: number; stiff: number };

/**
 * Clumps in the wedge a camera at `eye` sees toward `look`, `spread` radians either side, from `near`
 * to `far` metres, spaced `step` metres apart near the figures and wider with distance. Bare circles
 * (where the figures sit) are left clear; `trample` rings flatten the grass toward their middle, to a
 * third of its height inside r0, rising to full height at r1.
 */
export const grassField = (o: { eye: V3; look: V3; spread: number; near: number; far: number; step: number; clear?: { x: number; z: number; r: number }[]; trample?: { x: number; z: number; r0: number; r1: number }[]; seed?: number }): Clump[] => {
  const out: Clump[] = [];
  const seed = o.seed ?? 5;
  const ang = Math.atan2(o.look[0] - o.eye[0], o.look[2] - o.eye[2]);
  let d = o.near;
  let ring = 0;
  while (d < o.far) {
    const step = o.step * (1 + Math.max(0, d - 18) / 22);
    const arc = 2 * o.spread * d;
    const n = Math.ceil(arc / step);
    for (let i = 0; i < n; i++) {
      const k = ring * 7919 + i;
      const a = ang - o.spread + ((i + 0.5 + (hash(seed, k, 1) - 0.5) * 0.9) / n) * 2 * o.spread;
      const dd = d + (hash(seed, k, 2) - 0.5) * step;
      const x = o.eye[0] + Math.sin(a) * dd;
      const z = o.eye[2] + Math.cos(a) * dd;
      if (o.clear?.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r)) continue;
      // Patches of shorter, sparser grass break up the field.
      const patch = fbm(x * 0.08, z * 0.08, seed + 3, 3);
      if (patch < 0.36 && hash(seed, k, 3) < 0.5) continue;
      const flat = (o.trample ?? []).reduce((m, t) => {
        const u = Math.min(1, Math.max(0, (Math.hypot(x - t.x, z - t.z) - t.r0) / (t.r1 - t.r0)));
        return Math.min(m, 0.28 + 0.72 * u * u * (3 - 2 * u));
      }, 1);
      out.push({ x, y: prairieHeight(x, z), z, yaw: hash(seed, k, 4) * Math.PI * 2, s: flat * (0.75 + 0.55 * patch) * (0.85 + hash(seed, k, 5) * 0.3) * (1 + Math.min(1.2, Math.max(0, d - 40) / 50)), ph: hash(seed, k, 6) * 6.28, stiff: 0.7 + hash(seed, k, 7) * 0.6 });
    }
    d += step;
    ring++;
  }
  return out;
};

const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });

/** The grass, bending in the wind. Gusts roll across the field along PRAIRIE.wind. */
export const Grass: React.FC<{ clumps: Clump[]; frame: number; gust?: number; shadows?: boolean }> = ({ clumps, frame, gust = 1, shadows = true }) => {
  const geo = useMemo(clumpGeometry, []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current!;
    const t = frame / 30;
    const [wx, wz] = PRAIRIE.wind;
    const q = new THREE.Quaternion();
    const qy = new THREE.Quaternion();
    const axis = new THREE.Vector3(-wz, 0, wx); // bend about the axis across the wind
    const mat = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    clumps.forEach((c, i) => {
      const along = c.x * wx + c.z * wz;
      // A steady lean, long gusts rolling downwind, and a quick flutter of its own.
      const g = 0.5 + 0.5 * Math.sin(along * 0.16 - t * 1.25 + fbm(c.x * 0.03, c.z * 0.03, 9, 2) * 3);
      const bend = (0.1 + 0.26 * g * g * gust + 0.035 * Math.sin(t * 5.3 + c.ph)) / c.stiff;
      q.setFromAxisAngle(axis, bend);
      qy.setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.yaw);
      q.multiply(qy);
      p.set(c.x, c.y, c.z);
      sc.set(c.s, c.s, c.s);
      mat.compose(p, q, sc);
      m.setMatrixAt(i, mat);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  });
  return <instancedMesh ref={ref} args={[geo, grassMat, clumps.length]} castShadow={shadows} receiveShadow frustumCulled={false} />;
};

// ------------------------------------------------------------------ ground
const groundGeo = () =>
  terrain({
    at: [0, -120],
    size: [520, 400],
    cell: 6,
    height: prairieHeight,
    colour: (x, _y, z, _n, out) => {
      const v = fbm(x * 0.05, z * 0.05, 31, 3);
      out.set('#2C2B26').lerp(new THREE.Color('#4A463C'), v * 0.8);
    },
    seed: 13,
  });
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });

// ------------------------------------------------------------------ the elevator
const rust = new THREE.MeshStandardMaterial({ color: '#3B322C', roughness: 0.92, metalness: 0.25, flatShading: true });
const rustLit = new THREE.MeshStandardMaterial({ color: '#5A4A3E', roughness: 0.9, metalness: 0.2, flatShading: true });

/** A country grain elevator: a tall head house, a row of round bins, a gallery over them, a spout. */
export const GrainElevator: React.FC<{ at: V3; s?: number }> = ({ at, s = 1 }) => {
  const parts = useMemo(() => {
    const box = (w: number, h: number, d: number, seed: number) => hew(new THREE.BoxGeometry(w, h, d, 2, 6, 2).toNonIndexed(), 0.12, seed, true);
    const bin = (r: number, h: number, seed: number) => hew(new THREE.CylinderGeometry(r, r, h, 12, 4, false).toNonIndexed(), 0.06, seed, true);
    const cap = (r: number, seed: number) => hew(new THREE.ConeGeometry(r * 1.02, r * 0.55, 12, 1).toNonIndexed(), 0.04, seed);
    return { house: box(7, 34, 7.5, 1), top: box(5, 5, 5, 2), bin: bin(3.3, 24, 3), cap: cap(3.3, 4), gallery: box(22, 2.2, 2.6, 5), shed: box(9, 5, 7, 6), spout: new THREE.CylinderGeometry(0.35, 0.35, 26, 6) };
  }, []);
  const [x, y, z] = at;
  return (
    <group position={[x, y, z]} scale={s}>
      <mesh geometry={parts.house} material={rust} position={[0, 17, 0]} castShadow receiveShadow />
      <mesh geometry={parts.top} material={rustLit} position={[0, 36.5, 0]} castShadow />
      {[0, 1, 2].map((i) => (
        <group key={i} position={[8.5 + i * 7, 0, 0.4]}>
          <mesh geometry={parts.bin} material={i === 1 ? rustLit : rust} position={[0, 12, 0]} castShadow receiveShadow />
          <mesh geometry={parts.cap} material={rust} position={[0, 24.3, 0]} />
        </group>
      ))}
      <mesh geometry={parts.gallery} material={rust} position={[15, 25.8, 0.4]} castShadow />
      <mesh geometry={parts.shed} material={rust} position={[-8, 2.5, 3]} castShadow receiveShadow />
      <mesh geometry={parts.spout} material={rust} position={[-6, 18, 5]} rotation={[0.35, 0, -0.55]} />
    </group>
  );
};

// ------------------------------------------------------------------ poles
const poleMat = new THREE.MeshStandardMaterial({ color: '#2B2724', roughness: 0.95 });
const wireMat = new THREE.LineBasicMaterial({ color: '#1E1C1A', transparent: true, opacity: 0.75 });

/** A line of old poles toward the elevator, each leaning its own way, the wire sagging between. */
export const Poles: React.FC<{ from: V3; to: V3; count: number; seed?: number }> = ({ from, to, count, seed = 9 }) => {
  const { poles, wire } = useMemo(() => {
    const poles = Array.from({ length: count }, (_, i) => {
      const u = i / (count - 1);
      const x = from[0] + (to[0] - from[0]) * u;
      const z = from[2] + (to[2] - from[2]) * u;
      return { at: [x, prairieHeight(x, z), z] as V3, lean: [(hash(seed, i, 1) - 0.5) * 0.16, (hash(seed, i, 2) - 0.5) * 0.16] as [number, number], h: 7 + hash(seed, i, 3) * 1.2 };
    });
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < poles.length - 1; i++) {
      const a = poles[i];
      const b = poles[i + 1];
      const top = (p: typeof a) => new THREE.Vector3(p.at[0] + Math.sin(p.lean[0]) * p.h, p.at[1] + p.h * 0.97, p.at[2] + Math.sin(p.lean[1]) * p.h);
      const ta = top(a);
      const tb = top(b);
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        const v = ta.clone().lerp(tb, u);
        v.y -= Math.sin(u * Math.PI) * (0.9 + hash(seed, i, 4) * 0.6);
        pts.push(v);
      }
    }
    return { poles, wire: new THREE.BufferGeometry().setFromPoints(pts) };
  }, [from, to, count, seed]);
  return (
    <group>
      {poles.map((p, i) => (
        <group key={i} position={p.at} rotation={[p.lean[1], 0, -p.lean[0]]}>
          <mesh material={poleMat} position={[0, p.h / 2, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.13, p.h, 6]} />
          </mesh>
          <mesh material={poleMat} position={[0, p.h * 0.93, 0]} castShadow>
            <boxGeometry args={[1.4, 0.1, 0.1]} />
          </mesh>
        </group>
      ))}
      <primitive object={new THREE.Line(wire, wireMat)} />
    </group>
  );
};

/** The ground, the elevator and the poles. The grass is drawn by the scene (it needs the camera). */
export const PrairieLand: React.FC = () => {
  const ground = useMemo(groundGeo, []);
  return (
    <group>
      <mesh geometry={ground} material={groundMat} receiveShadow />
      <GrainElevator at={[PRAIRIE.elevator.x, prairieHeight(PRAIRIE.elevator.x, PRAIRIE.elevator.z) - 0.5, PRAIRIE.elevator.z]} s={0.8} />
      <Poles from={[5.4, 0, -9.9]} to={[PRAIRIE.elevator.x - 16, 0, PRAIRIE.elevator.z + 20]} count={9} />
    </group>
  );
};
