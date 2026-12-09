// The Capitol Broadcast Archive: one long aisle between steel shelving, every shelf stacked with
// film cans, each can with a paper label on its edge. Lamps hang on long cords down the aisle; each
// throws a pool of light and leaves the shelves between them in the dark. One slot is empty: a
// clean ring in the dust where a stack of cans stood for years.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { V3 } from '../Stage';
import { hash } from '../../kit/noise';

export const AISLE = {
  half: 1.15, // half the aisle's width: shelves face each other across it
  unit: 1.25, // one shelving bay along the aisle
  units: 16,
  depth: 0.52,
  height: 2.75,
  shelves: 6, // boards above the floor board
  ceiling: 4.2,
  lampEvery: 3.75, // a lamp every three bays
  z0: 2.5, // the aisle runs from here toward -z
};

/** Where a slot is: side (+1 right of the aisle looking down it, -1 left), bay, shelf (0 = floor board), slot in the bay. */
export type Slot = { side: 1 | -1; bay: number; shelf: number; slot: number };

const SLOTS = 3;
const shelfY = (k: number) => 0.12 + (k * (AISLE.height - 0.2)) / AISLE.shelves;
const bayZ = (b: number) => AISLE.z0 - (b + 0.5) * AISLE.unit;
const slotZ = (b: number, s: number) => bayZ(b) + (s - (SLOTS - 1) / 2) * (AISLE.unit / SLOTS);
const slotX = (side: number) => side * (AISLE.half + AISLE.depth / 2);
/** The world position of a slot's floor, at the shelf board's top. */
export const slotAt = (g: Slot): V3 => [slotX(g.side), shelfY(g.shelf) + 0.014, slotZ(g.bay, g.slot)];

const mats = {
  steel: new THREE.MeshStandardMaterial({ color: '#3A3B3F', roughness: 0.55, metalness: 0.65 }),
  board: new THREE.MeshStandardMaterial({ color: '#2C2D31', roughness: 0.7, metalness: 0.5 }),
  back: new THREE.MeshStandardMaterial({ color: '#141416', roughness: 1 }),
  can: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.42, metalness: 0.7 }),
  label: new THREE.MeshStandardMaterial({ color: '#D9CFB8', roughness: 0.9, emissive: new THREE.Color('#D9CFB8'), emissiveIntensity: 0.05 }),
  dust: new THREE.MeshStandardMaterial({ color: '#4B4A47', roughness: 1, transparent: true, opacity: 0.85 }),
  clean: new THREE.MeshStandardMaterial({ color: '#2A2B2F', roughness: 0.6, metalness: 0.5 }),
  floor: new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: 0.78, metalness: 0.05 }),
  shade: new THREE.MeshStandardMaterial({ color: '#202124', roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide }),
  bulb: new THREE.MeshBasicMaterial({ color: '#FFE9BF', toneMapped: false }),
  cord: new THREE.MeshStandardMaterial({ color: '#111113', roughness: 0.8 }),
  card: new THREE.MeshStandardMaterial({ color: '#E9E1CF', roughness: 0.85, emissive: new THREE.Color('#E9E1CF'), emissiveIntensity: 0.22 }),
  ink: new THREE.MeshBasicMaterial({ color: '#3A3631' }),
};

/** Square concrete tiles, each a slightly different tone. */
const tiles = (w: number, z0: number, z1: number) => {
  const pos: number[] = [];
  const col: number[] = [];
  const s = 0.6;
  for (let x = -w / 2; x < w / 2 - 1e-6; x += s)
    for (let z = z1; z < z0 - 1e-6; z += s) {
      const t = 0.11 + hash(Math.round(x * 10), Math.round(z * 10), 3) * 0.035;
      const a = 0.008; // grout
      const [x0, x1, za, zb] = [x + a, x + s - a, z + a, z + s - a];
      pos.push(x0, 0, za, x0, 0, zb, x1, 0, zb, x0, 0, za, x1, 0, zb, x1, 0, za);
      for (let i = 0; i < 6; i++) col.push(t, t * 0.98, t * 0.95);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
};

/** Every can on every shelf, as one instanced mesh, plus a label on each can's aisle edge. */
const Cans: React.FC<{ gap?: Slot; seed: number }> = ({ gap, seed }) => {
  const cans = useRef<THREE.InstancedMesh>(null);
  const labels = useRef<THREE.InstancedMesh>(null);
  const plan = useMemo(() => {
    const out: { p: V3; r: number; h: number; tone: number; turn: number; side: number }[] = [];
    for (const side of [-1, 1] as const)
      for (let b = 0; b < AISLE.units; b++)
        for (let k = 0; k <= AISLE.shelves - 1; k++)
          for (let s = 0; s < SLOTS; s++) {
            if (gap && gap.side === side && gap.bay === b && gap.shelf === k && gap.slot === s) continue;
            const i = ((side + 1) * 1000 + b) * 100 + k * 10 + s;
            if (hash(i, seed, 1) < 0.04) continue; // the odd slot simply empty, long ago
            const n = 4 + Math.floor(hash(i, seed, 2) * 4);
            const [x, y0, z] = slotAt({ side, bay: b, shelf: k, slot: s });
            const r = 0.175 + (hash(i, seed, 3) < 0.25 ? -0.04 : 0);
            for (let c = 0; c < n; c++) {
              const h = 0.036;
              out.push({ p: [x + (hash(i, c, 4) - 0.5) * 0.02, y0 + h * (c + 0.5), z + (hash(i, c, 5) - 0.5) * 0.02], r, h: h * 0.94, tone: 0.24 + hash(i, c, 6) * 0.22, turn: hash(i, c, 7) * 6.28, side });
            }
          }
    return out;
  }, [gap?.side, gap?.bay, gap?.shelf, gap?.slot, seed]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const col = new THREE.Color();
    plan.forEach((c, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.turn);
      m.compose(new THREE.Vector3(...c.p), q, new THREE.Vector3(c.r, c.h, c.r));
      cans.current!.setMatrixAt(i, m);
      // Steel cans, a few gone brown with age.
      const rust = hash(i, 9) < 0.12;
      col.setRGB(c.tone * (rust ? 1.25 : 1), c.tone * (rust ? 1.0 : 1), c.tone * (rust ? 0.8 : 1.02));
      cans.current!.setColorAt(i, col);
      // The label faces the aisle: on the can's edge, toward x = 0.
      q.identity();
      m.compose(new THREE.Vector3(c.p[0] - c.side * (c.r + 0.002), c.p[1], c.p[2]), q, new THREE.Vector3(0.003, c.h * 0.62, 0.085));
      labels.current!.setMatrixAt(i, m);
    });
    cans.current!.instanceMatrix.needsUpdate = true;
    if (cans.current!.instanceColor) cans.current!.instanceColor.needsUpdate = true;
    labels.current!.instanceMatrix.needsUpdate = true;
  }, [plan]);
  return (
    <>
      <instancedMesh ref={cans} args={[undefined, undefined, plan.length]} material={mats.can} castShadow receiveShadow>
        <cylinderGeometry args={[1, 1, 1, 22, 1]} />
      </instancedMesh>
      <instancedMesh ref={labels} args={[undefined, undefined, plan.length]} material={mats.label}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
    </>
  );
};

/** The steel shelving: uprights at every bay, a board per shelf, a dark back. */
const Shelving: React.FC = () => {
  const items = useMemo(() => {
    const out: { p: V3; s: V3; m: THREE.Material }[] = [];
    const len = AISLE.units * AISLE.unit;
    const zc = AISLE.z0 - len / 2;
    for (const side of [-1, 1]) {
      const xf = side * AISLE.half; // the face on the aisle
      const xb = side * (AISLE.half + AISLE.depth);
      out.push({ p: [xb + side * 0.01, AISLE.height / 2, zc], s: [0.02, AISLE.height, len], m: mats.back });
      for (let k = 0; k <= AISLE.shelves; k++) out.push({ p: [(xf + xb) / 2, shelfY(k) - 0.012, zc], s: [AISLE.depth, 0.025, len], m: mats.board });
      for (let b = 0; b <= AISLE.units; b++) {
        const z = AISLE.z0 - b * AISLE.unit;
        out.push({ p: [xf + side * 0.02, AISLE.height / 2, z], s: [0.04, AISLE.height, 0.04], m: mats.steel });
        out.push({ p: [xb - side * 0.02, AISLE.height / 2, z], s: [0.04, AISLE.height, 0.04], m: mats.steel });
      }
    }
    return out;
  }, []);
  return (
    <>
      {items.map((it, i) => (
        <mesh key={i} position={it.p} material={it.m} castShadow receiveShadow>
          <boxGeometry args={it.s} />
        </mesh>
      ))}
    </>
  );
};

/** A lamp on a long cord: a shade, a bulb, and the light it throws straight down. */
export const HangingLamp: React.FC<{ at: V3; drop: number; intensity?: number; shadows?: boolean; swing?: number }> = ({ at, drop, intensity = 22, shadows = false, swing = 0 }) => {
  const light = useRef<THREE.SpotLight>(null);
  const y = at[1] - drop;
  const pos: V3 = [at[0] + Math.sin(swing) * drop * 0.02, y, at[2]];
  useLayoutEffect(() => {
    const l = light.current!;
    l.target.position.set(pos[0], 0, pos[2]);
    l.target.updateMatrixWorld();
  });
  return (
    <group>
      <mesh position={[(at[0] + pos[0]) / 2, (at[1] + y) / 2, at[2]]} material={mats.cord}>
        <cylinderGeometry args={[0.006, 0.006, drop, 4]} />
      </mesh>
      <mesh position={[pos[0], y - 0.09, pos[2]]} material={mats.shade} castShadow>
        <coneGeometry args={[0.24, 0.2, 24, 1, true]} />
      </mesh>
      <mesh position={[pos[0], y - 0.15, pos[2]]} material={mats.bulb}>
        <sphereGeometry args={[0.045, 12, 8]} />
      </mesh>
      {/* A little spill from the bulb itself, so the shelves beside a lamp catch some light. */}
      <pointLight position={[pos[0], y - 0.2, pos[2]]} intensity={intensity * 0.12} distance={3.2} decay={2} color="#F3DDB4" />
      <spotLight
        ref={light}
        position={[pos[0], y - 0.16, pos[2]]}
        angle={1.05}
        penumbra={0.7}
        intensity={intensity}
        distance={9}
        decay={2}
        color="#F3DDB4"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-camera-near={0.1}
        shadow-camera-far={8}
      />
    </group>
  );
};

/** The aisle. `gap` is the one slot that is empty: a ring in the dust where its cans stood. */
export const ArchiveAisle: React.FC<{ gap: Slot; seed?: number; lamps?: number; outCard?: boolean }> = ({ gap, seed = 23, lamps = 4, outCard = true }) => {
  const len = AISLE.units * AISLE.unit;
  const floor = useMemo(() => tiles(AISLE.half * 2 + AISLE.depth * 2 + 1.2, AISLE.z0 + 2, AISLE.z0 - len - 2), [len]);
  const g = slotAt(gap);
  return (
    <group>
      <mesh geometry={floor} material={mats.floor} receiveShadow />
      <mesh position={[0, AISLE.ceiling, AISLE.z0 - len / 2]} rotation={[Math.PI / 2, 0, 0]} material={mats.back}>
        <planeGeometry args={[8, len + 6]} />
      </mesh>
      <Shelving />
      <Cans gap={gap} seed={seed} />
      {/* Years of dust on the board, and the clean ring where the cans were taken. */}
      <mesh position={[g[0], g[1] - 0.001, g[2]]} rotation={[-Math.PI / 2, 0, 0]} material={mats.clean}>
        <circleGeometry args={[0.176, 32]} />
      </mesh>
      <mesh position={[g[0], g[1] - 0.0005, g[2]]} rotation={[-Math.PI / 2, 0, 0]} material={mats.dust}>
        <ringGeometry args={[0.176, 0.205, 40]} />
      </mesh>
      {/* An out guide stands where the cans were: the archive's own tall card saying something was
          withdrawn. It stands at the front of the slot, turned toward the aisle's mouth and taller than
          a stack, because from down the aisle the shelf is seen nearly edge-on and a flat ring cannot read. */}
      {outCard && (
        <group position={[g[0] - gap.side * 0.12, g[1], g[2]]} rotation={[0, gap.side * 0.75, 0]}>
          <group rotation={[0, 0, -gap.side * 0.08]}>
            <mesh position={[0, 0.13, 0]} material={mats.card} castShadow>
              <boxGeometry args={[0.004, 0.26, 0.15]} />
            </mesh>
            {/* A tab, typed lines and a stamp box, too small to read: the shape of a record. */}
            <mesh position={[0, 0.272, 0.035]} material={mats.card}>
              <boxGeometry args={[0.004, 0.024, 0.06]} />
            </mesh>
            {[0.215, 0.19, 0.165, 0.14].map((y, i) => (
              <mesh key={i} position={[-gap.side * 0.0026, y, -0.016 + i * 0.006]} material={mats.ink}>
                <boxGeometry args={[0.0005, 0.007, 0.1 - i * 0.02]} />
              </mesh>
            ))}
            <mesh position={[-gap.side * 0.0026, 0.07, 0.026]} material={mats.ink}>
              <boxGeometry args={[0.0005, 0.05, 0.065]} />
            </mesh>
          </group>
        </group>
      )}
      {Array.from({ length: lamps }, (_, i) => (
        <HangingLamp key={i} at={[0, AISLE.ceiling, AISLE.z0 - 1.6 - i * AISLE.lampEvery]} drop={1.45} shadows={i === 0} intensity={i === 0 ? 30 : 20} />
      ))}
    </group>
  );
};
