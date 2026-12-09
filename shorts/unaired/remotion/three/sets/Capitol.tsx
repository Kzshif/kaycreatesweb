// The Gamemakers' control room, high in a Capitol tower at night: a black stone floor, a wall of
// tall glass panes, and the city below and beyond it as a field of lit windows. In the middle of the
// room a table holds the scale model of the arena being run, with a pin for each tribute still in it.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { V3 } from '../Stage';
import { districtHex } from '../../kit/tokens';
import { hash, stream } from '../../kit/noise';
import { MODEL_MARGIN, Quarry, STAIR, terraceY } from './Quarry';

export const ROOM = {
  glassZ: -2.6, // the glass wall
  halfW: 4.6,
  height: 3.6,
  mullions: [-4.5, -2.7, -0.9, 0.9, 2.7, 4.5], // none in the centre, so a figure there is framed by two
  below: 90, // the city's streets lie this far below the room's floor
  table: { y: 0.8, w: 1.34, d: 1.2 },
  scale: 0.0062, // the arena model's scale: the Stair's 124 m rim is 77 cm across
  plinth: 0.26, // the model's base, deep enough to hold the bowl
};

/** The rim of the model, in room space. The model sits centred on the table. */
export const modelTop = () => ROOM.table.y + ROOM.plinth;
/** A point on terrace n of the model (quarry x, z along that terrace), in room space. */
export const onModel = (qx: number, qz: number, n: number): V3 => [qx * ROOM.scale, modelTop() + terraceY(n) * ROOM.scale, qz * ROOM.scale];

const mats = {
  floor: new THREE.MeshStandardMaterial({ color: '#0C0C0E', roughness: 0.34, metalness: 0.15 }),
  mullion: new THREE.MeshStandardMaterial({ color: '#0D0D10', roughness: 0.5, metalness: 0.6 }),
  glass: new THREE.MeshStandardMaterial({ color: '#9AA3AB', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.05, depthWrite: false }),
  ceiling: new THREE.MeshStandardMaterial({ color: '#0B0B0D', roughness: 0.9 }),
  table: new THREE.MeshStandardMaterial({ color: '#16161A', roughness: 0.35, metalness: 0.4 }),
  plinth: new THREE.MeshStandardMaterial({ color: '#1E1E22', roughness: 0.55, metalness: 0.2 }),
  tower: new THREE.MeshStandardMaterial({ color: '#17181C', roughness: 0.55, metalness: 0.35 }),
  window: new THREE.MeshBasicMaterial({ color: '#FFFFFF', toneMapped: false }),
  pin: new THREE.MeshStandardMaterial({ color: '#B9B7B2', roughness: 0.3, metalness: 0.8 }),
};

type Tower = { x: number; z: number; w: number; d: number; h: number; tiers: number; spire: boolean };

/** The skyline: more towers near, fewer far, spread wider with distance so the band stays full. */
const skyline = (seed: number): Tower[] => {
  const r = stream(seed);
  const out: Tower[] = [];
  for (let i = 0; i < 150; i++) {
    const z = -(130 + r() ** 1.2 * 420);
    const spread = 20 + Math.abs(z) * 0.42;
    out.push({ x: (r() * 2 - 1) * spread, z, w: 14 + r() * 22, d: 14 + r() * 20, h: 34 + r() ** 1.5 * 175, tiers: 1 + Math.floor(r() * 3), spire: r() < 0.2 });
  }
  return out;
};

/** Each tower as stacked tiers with setbacks; the windows on the two faces the room can see. */
const City: React.FC<{ seed: number }> = ({ seed }) => {
  const win = useRef<THREE.InstancedMesh>(null);
  const plan = useMemo(() => {
    const blocks: { p: V3; s: V3 }[] = [];
    const spires: { p: V3; h: number }[] = [];
    const wins: { p: V3; ry: number; c: number; cool: boolean }[] = [];
    const base = -ROOM.below;
    skyline(seed).forEach((t, ti) => {
      let y0 = base;
      for (let k = 0; k < t.tiers; k++) {
        const share = k === t.tiers - 1 ? 1 - (t.tiers - 1) * 0.3 : 0.3; // lower tiers take 30% each
        const h = t.h * (t.tiers === 1 ? 1 : share);
        const w = t.w * (1 - 0.2 * k);
        const d = t.d * (1 - 0.2 * k);
        blocks.push({ p: [t.x, y0 + h / 2, t.z], s: [w, h, d] });
        // Windows: a floor every 3.8 m, a bay every 3.4 m. Whole floors tend to be lit or dark together.
        const rows = Math.floor(h / 3.8);
        const faces: { n: V3; along: number; ry: number; off: V3 }[] = [
          { n: [0, 0, 1], along: w, ry: 0, off: [0, 0, d / 2 + 0.05] },
          // The side that faces the room's centre line.
          t.x > 0 ? { n: [-1, 0, 0], along: d, ry: -Math.PI / 2, off: [-w / 2 - 0.05, 0, 0] } : { n: [1, 0, 0], along: d, ry: Math.PI / 2, off: [w / 2 + 0.05, 0, 0] },
        ];
        faces.forEach((fc, fi) => {
          const cols = Math.max(2, Math.floor(fc.along / 3.4));
          for (let row = 1; row < rows; row++) {
            const floorLit = hash(ti, k * 100 + row, 11);
            for (let col = 0; col < cols; col++) {
              const v = hash(ti * 7 + fi, row * 131 + col, 12);
              if (v > 0.12 + floorLit * 0.5) continue;
              const u = (col + 0.5) / cols - 0.5;
              const along = u * fc.along;
              const y = y0 + row * 3.8;
              const p: V3 = fi === 0 ? [t.x + along + fc.off[0], y, t.z + fc.off[2]] : [t.x + fc.off[0], y, t.z + along];
              wins.push({ p, ry: fc.ry, c: 0.5 + hash(ti, row, col) * 0.75, cool: hash(col, row, ti) < 0.07 });
            }
          }
        });
        y0 += h;
      }
      if (t.spire) spires.push({ p: [t.x, y0, t.z], h: 12 + hash(ti, 3) * 30 });
    });
    return { blocks, spires, wins };
  }, [seed]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const col = new THREE.Color();
    const warm = new THREE.Color('#E9E1CF');
    const cool = new THREE.Color('#A9B0B7');
    plan.wins.forEach((w, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), w.ry);
      m.compose(new THREE.Vector3(...w.p), q, new THREE.Vector3(1.1, 1.5, 1));
      win.current!.setMatrixAt(i, m);
      col.copy(w.cool ? cool : warm).multiplyScalar(w.c);
      win.current!.setColorAt(i, col);
    });
    win.current!.instanceMatrix.needsUpdate = true;
    if (win.current!.instanceColor) win.current!.instanceColor.needsUpdate = true;
  }, [plan]);
  return (
    <group>
      {plan.blocks.map((b, i) => (
        <mesh key={i} position={b.p} material={mats.tower}>
          <boxGeometry args={b.s} />
        </mesh>
      ))}
      {plan.spires.map((s, i) => (
        <group key={i}>
          <mesh position={[s.p[0], s.p[1] + s.h / 2, s.p[2]]} material={mats.tower}>
            <cylinderGeometry args={[0.3, 1.6, s.h, 6]} />
          </mesh>
          {/* A parchment beacon at the tip: no coloured warning lights, the palette keeps colour for districts. */}
          <mesh position={[s.p[0], s.p[1] + s.h + 0.6, s.p[2]]} material={mats.window} scale={0.7}>
            <sphereGeometry args={[1, 8, 6]} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={win} args={[undefined, undefined, plan.wins.length]} material={mats.window}>
        <planeGeometry args={[1, 1]} />
      </instancedMesh>
      {/* The streets far below: a dark plane, so nothing shows under the towers. */}
      <mesh position={[0, -ROOM.below, -200]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[900, 500]} />
        <meshStandardMaterial color="#0E0E11" roughness={1} />
      </mesh>
    </group>
  );
};

/** A tribute's pin on the model: a steel shank and a head in the district's colour. */
export type Pin = { district: string; at: V3 };
const PinMark: React.FC<Pin> = ({ district, at }) => {
  const hex = districtHex(district);
  const head = useMemo(() => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.4, emissive: new THREE.Color(hex), emissiveIntensity: 1.4, toneMapped: false }), [hex]);
  return (
    <group position={at}>
      <mesh position={[0, 0.02, 0]} material={mats.pin}>
        <cylinderGeometry args={[0.0012, 0.0012, 0.04, 5]} />
      </mesh>
      <mesh position={[0, 0.042, 0]} material={head} castShadow>
        <sphereGeometry args={[0.007, 12, 8]} />
      </mesh>
    </group>
  );
};

/** The arena on its table: the Stair at model scale, its base, and the pins. */
const ModelTable: React.FC<{ waterBelow: number; frame: number; pins: Pin[] }> = ({ waterBelow, frame, pins }) => {
  const { y, w, d } = ROOM.table;
  // The base's walls stand a few millimetres outside the cut edge of the ground and the terraces.
  const hx = (STAIR.halfX + MODEL_MARGIN) * ROOM.scale + 0.004;
  const hz = (STAIR.halfZ + MODEL_MARGIN) * ROOM.scale + 0.004;
  const top = modelTop();
  return (
    <group>
      {/* The table: a slab on a recessed block, so it floats a little above its own shadow. */}
      <mesh position={[0, y - 0.025, 0]} material={mats.table} castShadow receiveShadow>
        <boxGeometry args={[w, 0.05, d]} />
      </mesh>
      <mesh position={[0, (y - 0.05) / 2, 0]} material={mats.table} receiveShadow>
        <boxGeometry args={[w * 0.7, y - 0.05, d * 0.6]} />
      </mesh>
      {/* The model's base: four walls and nothing on top, so the bowl stays open. */}
      {[
        [[0, 0, hz], [hx * 2 + 0.02, 0.01]],
        [[0, 0, -hz], [hx * 2 + 0.02, 0.01]],
        [[hx, 0, 0], [0.01, hz * 2]],
        [[-hx, 0, 0], [0.01, hz * 2]],
      ].map(([p, s], i) => {
        const [px, , pz] = p as V3;
        const [sx, sz] = s as [number, number];
        return (
          <mesh key={i} position={[px, y + ROOM.plinth / 2 - 0.004, pz]} material={mats.plinth} castShadow receiveShadow>
            <boxGeometry args={[Math.max(sx, 0.01), ROOM.plinth - 0.008, Math.max(sz, 0.01)]} />
          </mesh>
        );
      })}
      <group position={[0, top, 0]} scale={ROOM.scale}>
        <Quarry waterBelow={waterBelow} frame={frame} model />
      </group>
      {pins.map((p, i) => (
        <PinMark key={i} {...p} />
      ))}
    </group>
  );
};

/** The table lamp: one hard pool of light straight down on the model, with its shadows. */
const TableLamp: React.FC<{ intensity?: number }> = ({ intensity = 14 }) => {
  const light = useRef<THREE.SpotLight>(null);
  useLayoutEffect(() => {
    const l = light.current!;
    l.target.position.set(0, ROOM.table.y, -0.1);
    l.target.updateMatrixWorld();
  });
  return (
    <spotLight
      ref={light}
      position={[0, 3.3, 0]}
      angle={0.28}
      penumbra={0.8}
      intensity={intensity}
      distance={8}
      decay={2}
      color="#EFE6D3"
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-bias={-0.0004}
      shadow-camera-near={0.5}
      shadow-camera-far={5}
    />
  );
};

export type CapitolRoomProps = { frame: number; waterBelow: number; pins: Pin[]; seed?: number; lamp?: number };

export const CapitolRoom: React.FC<CapitolRoomProps> = ({ frame, waterBelow, pins, seed = 23, lamp = 14 }) => (
  <group>
    <TableLamp intensity={lamp} />
    {/* Floor and ceiling stop at the glass: beyond it is a 90 m drop. */}
    <mesh position={[0, 0, (ROOM.glassZ + 4) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={mats.floor} receiveShadow>
      <planeGeometry args={[ROOM.halfW * 2, 4 - ROOM.glassZ]} />
    </mesh>
    <mesh position={[0, ROOM.height, (ROOM.glassZ + 4) / 2]} rotation={[Math.PI / 2, 0, 0]} material={mats.ceiling}>
      <planeGeometry args={[ROOM.halfW * 2, 4 - ROOM.glassZ]} />
    </mesh>
    {/* The tower's own face below the glass, so the drop has an edge. */}
    <mesh position={[0, -ROOM.below / 2, ROOM.glassZ - 0.3]} material={mats.tower}>
      <boxGeometry args={[ROOM.halfW * 2 + 6, ROOM.below, 0.5]} />
    </mesh>
    {/* The glass wall: floor to ceiling, tall panes between steel mullions. */}
    {ROOM.mullions.map((x) => (
      <mesh key={x} position={[x, ROOM.height / 2, ROOM.glassZ]} material={mats.mullion}>
        <boxGeometry args={[0.07, ROOM.height, 0.12]} />
      </mesh>
    ))}
    <mesh position={[0, 0.04, ROOM.glassZ]} material={mats.mullion}>
      <boxGeometry args={[ROOM.halfW * 2, 0.08, 0.14]} />
    </mesh>
    <mesh position={[0, ROOM.height - 0.05, ROOM.glassZ]} material={mats.mullion}>
      <boxGeometry args={[ROOM.halfW * 2, 0.1, 0.14]} />
    </mesh>
    <mesh position={[0, ROOM.height / 2, ROOM.glassZ - 0.02]} material={mats.glass}>
      <planeGeometry args={[ROOM.halfW * 2, ROOM.height]} />
    </mesh>
    <ModelTable waterBelow={waterBelow} frame={frame} pins={pins} />
    <City seed={seed} />
  </group>
);
