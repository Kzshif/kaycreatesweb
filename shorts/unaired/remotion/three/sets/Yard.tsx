// The training yard under the tribute quarters, TY23: a pit of cut stone, fourteen metres by ten and
// six deep, roofed with a grating of stone slats that lets the light down in bars. One polished
// black pillar, a bench along the back wall, steps up to the only door, and cut blocks lying about
// for the tributes to lift, climb or ignore. Built round the origin: x across, z toward the camera
// side, the floor at y = 0.
import React, { useContext, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CameraPos, type V3 } from '../Stage';
import { hash } from '../../kit/noise';

export const YARD = {
  halfX: 7,
  halfZ: 5,
  height: 6,
  /** The grating: slats along x, this wide, this far apart (centre to centre). */
  slat: 0.42,
  pitch: 0.64,
};

/** The polished pillar: its centre and size, and the face that mirrors the yard (the -x face). */
export const PILLAR = { x: 4.6, z: -1.6, w: 0.7, d: 0.92 };
export const mirrorX = PILLAR.x - PILLAR.w / 2;

/** Cut blocks: centre on the floor, size [x, y, z]. b1 is Tor's; b2, the long low one, is where they sit at night. */
export const BLOCKS: Record<string, { at: V3; size: V3; yaw?: number }> = {
  b1: { at: [-1.6, 0, 0.5], size: [0.95, 0.62, 0.62] },
  b2: { at: [2.0, 0, 2.4], size: [1.5, 0.47, 0.56], yaw: 0.05 },
  b3: { at: [-3.4, 0, -1.9], size: [0.72, 0.72, 0.72], yaw: 0.3 },
  b4: { at: [0.7, 0, -2.3], size: [0.84, 0.42, 1.02], yaw: -0.2 },
  b5: { at: [-0.4, 0, 3.6], size: [0.6, 0.36, 0.6], yaw: 0.6 },
};

/** The bench along the back wall: centre, length, seat height. */
export const BENCH = { x: -4.4, z: -4.42, len: 1.8, seat: 0.46, depth: 0.46 };

/** The steps up the left wall to the door: five steps rising toward -x. */
export const STEPS = { x0: -5.3, z0: 2.4, z1: 4.0, rise: 0.3, run: 0.34, n: 5 };
export const stepTop = (i: number) => STEPS.rise * i;
/** The middle of step i's tread (1 = lowest). */
export const stepAt = (i: number, z = (STEPS.z0 + STEPS.z1) / 2): V3 => [STEPS.x0 - STEPS.run * (i - 0.5), stepTop(i), z];

const mats = {
  stone: new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: false, roughness: 0.92 }),
  mortar: new THREE.MeshStandardMaterial({ color: '#1C1B19', roughness: 1 }),
  flag: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.88 }),
  slat: new THREE.MeshStandardMaterial({ color: '#2A2825', roughness: 0.9 }),
  block: new THREE.MeshStandardMaterial({ color: '#57534B', roughness: 0.85 }),
  door: new THREE.MeshStandardMaterial({ color: '#0E0E0F', roughness: 1 }),
  // Polished black stone. The face toward the yard is a little transparent: what shows through it
  // is the mirrored yard the scene builds behind it, so the stone holds a dark, sharp reflection.
  pillar: new THREE.MeshStandardMaterial({ color: '#121214', roughness: 0.12, metalness: 0.2 }),
  mirror: new THREE.MeshStandardMaterial({ color: '#0D0D0F', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.58, depthWrite: false }),
};

type Brick = { p: V3; s: V3; tone: number };

/** A wall of cut blocks in running bond, from a to b along the floor, facing `n` (into the yard). */
const wallBricks = (a: [number, number], b: [number, number], n: [number, number], seed: number): Brick[] => {
  const out: Brick[] = [];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / L;
  const uz = (b[1] - a[1]) / L;
  const bw = 1.1;
  const bh = 0.55;
  const rows = Math.ceil(YARD.height / bh);
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? bw / 2 : 0;
    for (let x = -off; x < L; x += bw) {
      const x0 = Math.max(0, x);
      const x1 = Math.min(L, x + bw);
      if (x1 - x0 < 0.08) continue;
      const k = r * 97 + Math.round(x * 10);
      const out1 = (hash(k, seed, 3) - 0.5) * 0.05;
      const c = (x0 + x1) / 2;
      out.push({
        p: [a[0] + ux * c + n[0] * (0.2 + out1), r * bh + bh / 2, a[1] + uz * c + n[1] * (0.2 + out1)],
        s: [Math.abs(ux) * (x1 - x0 - 0.025) + Math.abs(n[0]) * 0.4, bh - 0.025, Math.abs(uz) * (x1 - x0 - 0.025) + Math.abs(n[1]) * 0.4],
        tone: 0.78 + hash(k, seed, 7) * 0.32,
      });
    }
  }
  return out;
};

const Bricks: React.FC<{ list: Brick[]; base: string; mat: THREE.Material; cast?: boolean }> = ({ list, base, mat, cast = true }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c0 = new THREE.Color(base);
    const col = new THREE.Color();
    list.forEach((b, i) => {
      m.compose(new THREE.Vector3(...b.p), q, new THREE.Vector3(...b.s));
      ref.current!.setMatrixAt(i, m);
      ref.current!.setColorAt(i, col.copy(c0).multiplyScalar(b.tone));
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
  }, [list, base]);
  return <instancedMesh ref={ref} args={[geo, mat, list.length]} castShadow={cast} receiveShadow />;
};

const box = (key: string, pos: V3, size: V3, mat: THREE.Material, cast = true, yaw = 0) => (
  <mesh key={key} position={pos} rotation={[0, yaw, 0]} material={mat} castShadow={cast} receiveShadow>
    <boxGeometry args={size} />
  </mesh>
);

/**
 * The yard. `mirror` is drawn behind the pillar's polished face, mirrored across it. `flyFront` leaves
 * out the front wall (+z), the way a set wall is flown for a camera that needs to stand further back
 * than the room allows: the light comes in from the back of the yard, so nothing it lights changes.
 */
export const Yard: React.FC<{ mirror?: React.ReactNode; flyFront?: boolean }> = ({ mirror, flyFront = false }) => {
  const { halfX: X, halfZ: Z, height: H } = YARD;
  const lens = useContext(CameraPos);
  const walls = useMemo(
    () => [
      ...wallBricks([-X, -Z], [X, -Z], [0, 1], 1),
      ...(flyFront ? [] : wallBricks([-X, Z], [X, Z], [0, -1], 2)),
      ...wallBricks([-X, -Z], [-X, Z], [1, 0], 3),
      ...wallBricks([X, -Z], [X, Z], [-1, 0], 4),
    ],
    [flyFront],
  );
  // Flagstones, a metre square or so, each its own tone.
  const flags = useMemo(() => {
    const out: Brick[] = [];
    for (let x = -X; x < X - 0.01; x += 1.0)
      for (let z = -Z; z < Z - 0.01; z += 1.0) {
        const k = Math.round(x * 13 + z * 7 + 400);
        out.push({ p: [x + 0.5, -0.04 + hash(k, 5) * 0.012, z + 0.5], s: [0.975, 0.08, 0.975], tone: 0.72 + hash(k, 6) * 0.4 });
      }
    return out;
  }, []);
  const slats = useMemo(() => {
    const out: Brick[] = [];
    for (let z = -Z + YARD.pitch / 2; z < Z; z += YARD.pitch) out.push({ p: [0, H + 0.12, z], s: [2 * X + 0.6, 0.24, YARD.slat], tone: 1 });
    // Beams under the slats, across them.
    for (let x = -X + 2; x < X; x += 3.5) out.push({ p: [x, H - 0.1, 0], s: [0.32, 0.26, 2 * Z + 0.6], tone: 0.8 });
    return out;
  }, [X, Z, H]);
  const P = PILLAR;
  return (
    <group>
      {/* Mortar behind the blocks, and the sub-floor under the flags. */}
      {box('mb', [0, H / 2, -Z - 0.05], [2 * X + 1, H + 0.6, 0.1], mats.mortar, false)}
      {flyFront ? null : box('mf', [0, H / 2, Z + 0.05], [2 * X + 1, H + 0.6, 0.1], mats.mortar, false)}
      {box('ml', [-X - 0.05, H / 2, 0], [0.1, H + 0.6, 2 * Z + 1], mats.mortar, false)}
      {box('mr', [X + 0.05, H / 2, 0], [0.1, H + 0.6, 2 * Z + 1], mats.mortar, false)}
      {box('sub', [0, -0.1, 0], [2 * X + 1, 0.1, 2 * Z + 1], mats.mortar, false)}
      <Bricks list={walls} base="#55524B" mat={mats.stone} />
      <Bricks list={flags} base="#45423C" mat={mats.flag} cast={false} />
      <Bricks list={slats} base="#2A2825" mat={mats.slat} />

      {/* The door at the top of the steps: a dark opening in the left wall. */}
      {box('door', [-X + 0.42, stepTop(STEPS.n) + 1.1, (STEPS.z0 + STEPS.z1) / 2], [0.04, 2.2, 1.05], mats.door, false)}
      {Array.from({ length: STEPS.n }, (_, i) => {
        const x1 = STEPS.x0 - STEPS.run * i;
        const w = x1 - -X; // each step runs back to the wall
        return box(`s${i}`, [x1 - w / 2, stepTop(i + 1) / 2, (STEPS.z0 + STEPS.z1) / 2], [w, stepTop(i + 1), STEPS.z1 - STEPS.z0], mats.block);
      })}

      {/* The bench: a slab on two blocks. */}
      {box('bseat', [BENCH.x, BENCH.seat - 0.05, BENCH.z], [BENCH.len, 0.1, BENCH.depth], mats.block)}
      {box('bl', [BENCH.x - BENCH.len * 0.36, (BENCH.seat - 0.1) / 2, BENCH.z], [0.26, BENCH.seat - 0.1, BENCH.depth * 0.86], mats.block)}
      {box('br', [BENCH.x + BENCH.len * 0.36, (BENCH.seat - 0.1) / 2, BENCH.z], [0.26, BENCH.seat - 0.1, BENCH.depth * 0.86], mats.block)}

      {Object.entries(BLOCKS).map(([k, b]) => box(k, [b.at[0], b.size[1] / 2, b.at[2]], b.size, mats.block, true, b.yaw ?? 0))}

      {/* The pillar, floor to grating: three faces of black stone, the fourth polished to a mirror. */}
      {box('px', [P.x + P.w / 2 - 0.01, H / 2, P.z], [0.02, H, P.d], mats.pillar, false)}
      {box('pzn', [P.x, H / 2, P.z - P.d / 2 + 0.01], [P.w, H, 0.02], mats.pillar, false)}
      {box('pzp', [P.x, H / 2, P.z + P.d / 2 - 0.01], [P.w, H, 0.02], mats.pillar, false)}
      <mesh position={[mirrorX, H / 2, P.z]} rotation={[0, -Math.PI / 2, 0]} material={mats.mirror} renderOrder={5}>
        <planeGeometry args={[P.d, H]} />
      </mesh>
      {mirror ? (
        <group position={[mirrorX, 0, 0]} scale={[-1, 1, 1]}>
          {/* A reflection is seen from the lens mirrored in the glass, so figures in it place their brows for that lens. */}
          <CameraPos.Provider value={lens ? [2 * mirrorX - lens[0], lens[1], lens[2]] : null}>
            <group position={[-mirrorX, 0, 0]}>{mirror}</group>
          </CameraPos.Provider>
        </group>
      ) : null}
    </group>
  );
};
