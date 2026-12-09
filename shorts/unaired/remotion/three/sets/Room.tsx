// The goodbye room in a Justice Building: panelled walls, a tall window on the back wall, a velvet
// couch, one door. Built round the origin: x across (-w/2..w/2), z from the back wall (-d/2) to the
// open fourth side (+d/2) where the camera stands. The window light comes from outside through the
// opening, so the walls cast the shape of the window onto the floor.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash } from '../../kit/noise';

export type RoomSpec = {
  w?: number;
  d?: number;
  h?: number;
  /** The window on the back wall: centre x, width, height, sill height. */
  win?: { x: number; w: number; h: number; sill: number };
  /** The door on the left wall: centre z and width. */
  door?: { z: number; w: number };
  wall?: string;
  panel?: string;
  floor?: string;
  /** 0 = shut, 1 = swung right open into the room. */
  doorOpen?: number;
};

const box = (key: string, pos: [number, number, number], size: [number, number, number], mat: THREE.Material, cast = true) => (
  <mesh key={key} position={pos} material={mat} castShadow={cast} receiveShadow>
    <boxGeometry args={size} />
  </mesh>
);

/** Floor of planks, each a slightly different tone. */
const planks = (w: number, d: number, base: string, seed: number) => {
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const col: number[] = [];
  const c0 = new THREE.Color(base);
  const pw = 0.18;
  const n = Math.ceil(w / pw);
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + i * pw;
    const x1 = Math.min(w / 2, x0 + pw - 0.006);
    // Each run of plank is broken at a staggered joint.
    const cut = -d / 2 + (0.3 + hash(i, seed) * 0.5) * d;
    for (const [z0, z1, k] of [
      [-d / 2, cut - 0.004, 0],
      [cut + 0.004, d / 2, 1],
    ] as const) {
      const c = c0.clone().multiplyScalar(0.82 + hash(i, k, seed) * 0.32);
      pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0);
      for (let v = 0; v < 6; v++) col.push(c.r, c.g, c.b);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
};

export const GoodbyeRoom: React.FC<RoomSpec & { outside?: React.ReactNode }> = ({
  w = 6,
  d = 5,
  h = 3.6,
  win = { x: 0.6, w: 1.5, h: 2.3, sill: 0.85 },
  door = { z: 0.6, w: 1.1 },
  wall = '#4A4846',
  panel = '#2A2624',
  floor = '#3A322B',
  doorOpen = 0,
  outside,
}) => {
  const mats = useMemo(
    () => ({
      wall: new THREE.MeshStandardMaterial({ color: wall, roughness: 0.92 }),
      panel: new THREE.MeshStandardMaterial({ color: panel, roughness: 0.7 }),
      trim: new THREE.MeshStandardMaterial({ color: '#1E1B19', roughness: 0.6 }),
      floor: new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: 0.62 }),
      velvet: new THREE.MeshStandardMaterial({ color: '#2B2326', roughness: 1 }),
      glass: new THREE.MeshStandardMaterial({ color: '#C9C6BE', roughness: 0.05, transparent: true, opacity: 0.06, depthWrite: false }),
    }),
    [wall, panel],
  );
  const floorGeo = useMemo(() => planks(w, d, floor, 7), [w, d, floor]);
  const t = 0.12; // wall thickness
  const bz = -d / 2;
  const wl = win.x - win.w / 2;
  const wr = win.x + win.w / 2;
  const top = win.sill + win.h;
  const parts: React.ReactNode[] = [];
  // Back wall around the window opening.
  parts.push(box('bl', [(-w / 2 + wl) / 2, h / 2, bz - t / 2], [wl + w / 2, h, t], mats.wall));
  parts.push(box('br', [(wr + w / 2) / 2, h / 2, bz - t / 2], [w / 2 - wr, h, t], mats.wall));
  parts.push(box('bs', [win.x, win.sill / 2, bz - t / 2], [win.w, win.sill, t], mats.wall));
  parts.push(box('bt', [win.x, (top + h) / 2, bz - t / 2], [win.w, h - top, t], mats.wall));
  // Window frame and mullions: a tall sash in six panes.
  parts.push(box('sill', [win.x, win.sill - 0.03, bz + 0.05], [win.w + 0.16, 0.06, 0.24], mats.trim));
  parts.push(box('mv', [win.x, win.sill + win.h / 2, bz - t / 2], [0.045, win.h, 0.06], mats.trim));
  for (const k of [1 / 3, 2 / 3]) parts.push(box(`mh${k}`, [win.x, win.sill + win.h * k, bz - t / 2], [win.w, 0.045, 0.06], mats.trim));
  parts.push(<mesh key="glass" position={[win.x, win.sill + win.h / 2, bz - t / 2]} material={mats.glass}><planeGeometry args={[win.w, win.h]} /></mesh>);
  // Left wall with the door; right wall plain.
  const dz0 = door.z - door.w / 2;
  const dz1 = door.z + door.w / 2;
  const dh = 2.25;
  parts.push(box('ll', [-w / 2 - t / 2, h / 2, (bz + dz0) / 2], [t, h, dz0 - bz], mats.wall));
  parts.push(box('lr', [-w / 2 - t / 2, h / 2, (dz1 + d / 2) / 2], [t, h, d / 2 - dz1], mats.wall));
  parts.push(box('lt', [-w / 2 - t / 2, (dh + h) / 2, door.z], [t, h - dh, door.w], mats.wall));
  // The door hangs on its back edge and swings into the room.
  parts.push(
    <group key="door" position={[-w / 2 - t * 0.2, 0, dz0]} rotation={[0, doorOpen * 1.5, 0]}>
      {box('leaf', [0, dh / 2, door.w / 2], [0.06, dh, door.w], mats.panel)}
      {box('knob', [0.06, 1.0, door.w - 0.12], [0.05, 0.05, 0.05], mats.trim, false)}
    </group>,
  );
  if (doorOpen > 0) {
    // The corridor beyond: plain walls, a runner of light along the floor from a lamp out of sight.
    const cx = -w / 2 - t - 1.2;
    parts.push(box('cfloor', [cx, -0.03, door.z], [2.4, 0.05, 3.2], mats.trim, false));
    parts.push(box('cback', [cx - 1.2, h / 2, door.z], [0.1, h, 3.2], mats.wall));
    parts.push(box('cside1', [cx, h / 2, door.z - 1.6], [2.4, h, 0.1], mats.wall));
    parts.push(box('cside2', [cx, h / 2, door.z + 1.6], [2.4, h, 0.1], mats.wall));
    parts.push(box('cceil', [cx, h, door.z], [2.4, 0.1, 3.2], mats.wall, false));
    parts.push(<pointLight key="clamp" position={[cx + 0.2, 2.6, door.z + 0.9]} intensity={5 * doorOpen} distance={7} decay={2} color="#E6C98F" />);
  }
  parts.push(box('rw', [w / 2 + t / 2, h / 2, 0], [t, h, d], mats.wall));
  // A solid sub-floor under the planks: without it the sky shows through the gaps between them.
  parts.push(box('sub', [0, -0.03, 0], [w, 0.05, d], mats.trim, false));
  // Ceiling.
  parts.push(box('ceil', [0, h + t / 2, 0], [w + 2 * t, t, d], mats.wall, false));
  // Wainscot panels and a picture rail round the three walls.
  const wh = 1.05;
  const runs: [string, number, number, number, number][] = [
    ['back-l', (-w / 2 + wl) / 2, bz + 0.02, wl + w / 2, 0],
    ['back-r', (wr + w / 2) / 2, bz + 0.02, w / 2 - wr, 0],
    ['right', w / 2 - 0.02, 0, d, 1],
  ];
  for (const [k, x, z, len, side] of runs) {
    const along: [number, number, number] = side ? [0.03, wh, len] : [len, wh, 0.03];
    parts.push(box(`w${k}`, [x, wh / 2, z], along, mats.panel));
    parts.push(box(`r${k}`, [x, wh + 0.02, z], side ? [0.05, 0.04, len] : [len, 0.04, 0.05], mats.trim));
    parts.push(box(`p${k}`, [x, 2.55, z], side ? [0.04, 0.035, len] : [len, 0.035, 0.04], mats.trim));
  }
  // The velvet couch against the right wall.
  parts.push(
    <group key="couch" position={[w / 2 - 0.55, 0, -0.6]} rotation={[0, -Math.PI / 2, 0]}>
      {box('seat', [0, 0.28, 0], [1.9, 0.22, 0.72], mats.velvet)}
      {box('back', [0, 0.62, -0.3], [1.9, 0.6, 0.16], mats.velvet)}
      {box('armL', [-0.95, 0.45, 0], [0.16, 0.42, 0.72], mats.velvet)}
      {box('armR', [0.95, 0.45, 0], [0.16, 0.42, 0.72], mats.velvet)}
      {box('legs', [0, 0.08, 0], [1.8, 0.16, 0.6], mats.trim)}
    </group>,
  );
  return (
    <group>
      <mesh geometry={floorGeo} material={mats.floor} receiveShadow />
      {parts}
      {outside}
    </group>
  );
};
