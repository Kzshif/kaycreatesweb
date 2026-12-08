// The Stair: the 23rd arena. An abandoned granite quarry in the mountains, ten terraces stepping
// down its walls (T1 is the rim ledge, T10 the floor), flooded and drained one terrace a day.
// The gantry crane stands on the far wall with its arm over the water; tunnels at T3, T6 and T9.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hew } from '../fx';
import { hash, stream } from '../../kit/noise';

/** Size of the bowl, metres. The terraces are numbered from the rim. */
export const STAIR = {
  halfX: 46, // rim half-width (x)
  halfZ: 38, // rim half-depth (z)
  step: 4.6, // terrace height
  ledge: 3.0, // terrace depth
  terraces: 10,
  margin: 70, // ground beyond the rim
};
/** Height of the top of terrace n (1..10). T1 is the rim ledge at y = 0. */
export const terraceY = (n: number) => -(n - 1) * STAIR.step;
/** Inset of terrace n's inner edge from the rim line. */
const inset = (n: number) => n * STAIR.ledge;

const rrect = (hx: number, hz: number, r: number, seg = 3) => {
  const s = new THREE.Shape();
  const pts: [number, number][] = [];
  const corner = (cx: number, cz: number, a0: number) => {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  };
  corner(hx - r, hz - r, 0);
  corner(-hx + r, hz - r, Math.PI / 2);
  corner(-hx + r, -hz + r, Math.PI);
  corner(hx - r, -hz + r, Math.PI * 1.5);
  s.moveTo(...pts[0]);
  for (const p of pts.slice(1)) s.lineTo(...p);
  s.closePath();
  return s;
};
const rpath = (hx: number, hz: number, r: number, seg = 3) => {
  const sh = rrect(hx, hz, r, seg);
  return new THREE.Path(sh.getPoints());
};

/** One slab of the stair: ground out to the margin, with a hole the size of the terrace below. */
const slab = (n: number, seed: number) => {
  const hx = STAIR.halfX + STAIR.margin;
  const hz = STAIR.halfZ + STAIR.margin;
  const outer = rrect(hx, hz, 10, 2);
  const i = inset(n);
  const hx0 = STAIR.halfX - i;
  const hz0 = STAIR.halfZ - i;
  const hole = rpath(hx0, hz0, Math.min(16 - n * 0.8, Math.min(hx0, hz0) * 0.7), 3);
  outer.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(outer, { depth: STAIR.step, bevelEnabled: false, curveSegments: 3 });
  g.rotateX(Math.PI / 2); // extrude downward from y = 0
  g.translate(0, terraceY(n), 0);
  return hew(g, 0.55, seed + n, false);
};

const floor = (seed: number) => {
  const i = inset(STAIR.terraces);
  const g = new THREE.ExtrudeGeometry(rrect(STAIR.halfX - i + 1, STAIR.halfZ - i + 1, 5, 3), { depth: 2, bevelEnabled: false, curveSegments: 3 });
  g.rotateX(Math.PI / 2);
  g.translate(0, terraceY(STAIR.terraces) - STAIR.step, 0);
  return hew(g, 0.4, seed);
};

/** The gantry crane: a lattice tower on the far wall and an arm reaching out over the water. */
const Crane: React.FC<{ at: [number, number, number]; mat: THREE.Material }> = ({ at, mat }) => {
  const parts: React.ReactNode[] = [];
  const H = 36;
  const w = 2.4;
  let k = 0;
  const beam = (a: THREE.Vector3, b: THREE.Vector3, r = 0.14) => {
    const d = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    parts.push(
      <mesh key={k++} position={a.clone().add(d.multiplyScalar(0.5))} quaternion={q} material={mat} castShadow>
        <boxGeometry args={[r, a.distanceTo(b), r]} />
      </mesh>,
    );
  };
  const c = [
    [-w / 2, -w / 2],
    [w / 2, -w / 2],
    [w / 2, w / 2],
    [-w / 2, w / 2],
  ];
  for (const [x, z] of c) beam(new THREE.Vector3(x, 0, z), new THREE.Vector3(x * 0.7, H, z * 0.7), 0.22);
  for (let y = 0; y < H; y += 3.2) {
    const s0 = 1 - (y / H) * 0.3;
    const s1 = 1 - ((y + 3.2) / H) * 0.3;
    for (let i = 0; i < 4; i++) {
      const [x0, z0] = c[i];
      const [x1, z1] = c[(i + 1) % 4];
      beam(new THREE.Vector3(x0 * s0, y, z0 * s0), new THREE.Vector3(x1 * s1, Math.min(H, y + 3.2), z1 * s1));
      beam(new THREE.Vector3(x0 * s1, Math.min(H, y + 3.2), z0 * s1), new THREE.Vector3(x1 * s1, Math.min(H, y + 3.2), z1 * s1));
    }
  }
  // The arm: a long truss out over the quarry (toward +z) and a counter-jib back.
  const arm = 30;
  for (const dx of [-0.6, 0.6]) {
    beam(new THREE.Vector3(dx, H, 1), new THREE.Vector3(dx, H, arm), 0.2);
    beam(new THREE.Vector3(dx, H + 1.6, 1), new THREE.Vector3(dx, H + 0.4, arm), 0.16);
    beam(new THREE.Vector3(dx, H, -1), new THREE.Vector3(dx, H + 0.6, -9), 0.2);
  }
  for (let z = 1; z < arm; z += 2.6) beam(new THREE.Vector3(-0.6, H, z), new THREE.Vector3(0.6, H + 1.4 - (z / arm) * 1.2, z + 1.3), 0.1);
  // The cable and hook hanging from the end of the arm.
  beam(new THREE.Vector3(0, H, arm - 1), new THREE.Vector3(0, H - 14, arm - 1), 0.05);
  parts.push(
    <mesh key={k++} position={[0, H - 14.4, arm - 1]} material={mat} castShadow>
      <torusGeometry args={[0.5, 0.12, 6, 12, Math.PI * 1.3]} />
    </mesh>,
  );
  // Counterweight and cab.
  parts.push(
    <mesh key={k++} position={[0, H - 0.6, -8.2]} material={mat} castShadow>
      <boxGeometry args={[2.6, 2.2, 2.2]} />
    </mesh>,
    <mesh key={k++} position={[1.6, H - 1.6, 1.6]} material={mat} castShadow>
      <boxGeometry args={[1.8, 2, 2]} />
    </mesh>,
  );
  return <group position={at}>{parts}</group>;
};

export type QuarryProps = {
  /** The water stands just below this terrace's top (1..10); 0 = full to the brim. */
  waterBelow: number;
  frame: number;
  seed?: number;
  /** Supply crates surfaced on these terraces. */
  crates?: number[];
};

export const Quarry: React.FC<QuarryProps> = ({ waterBelow, frame, seed = 23, crates = [] }) => {
  const rock = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5E5F64', roughness: 0.96, flatShading: true }), []);
  const wet = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2B2D31', roughness: 0.55, metalness: 0.05, flatShading: true }), []);
  const iron = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2E2E33', roughness: 0.7, metalness: 0.4 }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4A4540', roughness: 0.9, flatShading: true }), []);
  const slabs = useMemo(() => Array.from({ length: STAIR.terraces }, (_, i) => slab(i + 1, seed)), [seed]);
  const bed = useMemo(() => floor(seed), [seed]);

  const waterY = waterBelow <= 0 ? 0.3 : terraceY(waterBelow) - 0.6;
  // The water's open area: the hole of the slab it stands in.
  const wn = Math.max(1, waterBelow);
  const wx = STAIR.halfX - inset(wn - 1) + 1;
  const wz = STAIR.halfZ - inset(wn - 1) + 1;

  // Tunnel mouths at T3, T6 and T9: dark arches cut into the wall below each of those ledges.
  const tunnels: React.ReactNode[] = [];
  for (const [t, x] of [
    [3, -14],
    [3, 22],
    [6, 8],
    [9, -6],
  ] as const) {
    const y = terraceY(t) - STAIR.step + 1.3;
    const z = -(STAIR.halfZ - inset(t)) + 0.15;
    tunnels.push(
      <group key={`${t}-${x}`} position={[x, y, z]}>
        <mesh>
          <boxGeometry args={[2.2, 2.6, 0.6]} />
          <meshBasicMaterial color="#050506" />
        </mesh>
        <mesh position={[0, 1.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.1, 1.1, 0.6, 12, 1, false, 0, Math.PI]} />
          <meshBasicMaterial color="#050506" />
        </mesh>
      </group>,
    );
  }

  // Crates: sunk on the ledges before the Games, surfacing as the water leaves.
  const crateMeshes: React.ReactNode[] = [];
  const r = stream(seed + 99);
  for (const t of crates) {
    const n = 3 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const side = r();
      const along = r() * 2 - 1;
      const y = terraceY(t) + 0.45;
      const d = STAIR.halfX - inset(t) + STAIR.ledge * 0.45;
      const e = STAIR.halfZ - inset(t) + STAIR.ledge * 0.45;
      const pos: [number, number, number] = side < 0.5 ? [along * (d - 8), y, -e] : [side < 0.75 ? -d : d, y, along * (e - 8)];
      crateMeshes.push(
        <mesh key={`${t}-${i}`} position={pos} rotation={[0, r() * 0.8, 0]} material={wood} castShadow receiveShadow>
          <boxGeometry args={[1.1, 0.9, 0.8]} />
        </mesh>,
      );
    }
  }

  return (
    <group>
      {slabs.map((g, i) => (
        <mesh key={i} geometry={g} material={i + 1 >= waterBelow && waterBelow > 0 ? wet : rock} receiveShadow castShadow />
      ))}
      <mesh geometry={bed} material={wet} receiveShadow />
      {tunnels}
      {crateMeshes}
      <Crane at={[-6, terraceY(4), -(STAIR.halfZ - inset(3) - STAIR.ledge * 0.55)]} mat={iron} />
      {/* The water: black-green, still, with the light lying on it. */}
      <mesh position={[0, waterY, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[wx * 2, wz * 2]} />
        <meshStandardMaterial color="#0B1112" roughness={0.16} metalness={0.55} />
      </mesh>
      {/* Rope ladders were how they came in: one still hangs from the rim on the near side. */}
      <group position={[STAIR.halfX * 0.3, terraceY(1), STAIR.halfZ - 0.4]}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} position={[0, -0.5 - i * 0.7, -0.1 - hash(i) * 0.05]} material={wood}>
            <boxGeometry args={[0.8, 0.06, 0.08]} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
