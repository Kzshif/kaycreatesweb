// The Capitol's tribute train, inside: the dining car that carries a district's two tributes to the
// Capitol. Dark lacquered wood and brass; velvet benches facing each other across tables laid for a
// meal nobody touches; curtains tied back from wide windows; pendant lamps down the ceiling; at the far
// end an open door to the vestibule. Outside (Outside), the district going by in the dusk: the
// reservoir, then turbines and pylons. Canon has the tributes go by train (canon.md §5); the car and
// everything in it are ours.
//
// Layout, metres: the floor is y = 0. The car runs along x from its far end wall (CAR.x0, the open
// door) to the near one (CAR.x1). z = -CAR.halfW is the window wall beside the four-seat tables (the
// leads' table is the bay at x = 0), z = +CAR.halfW the wall beside the two-seat tables across the
// aisle. The train runs toward -x, so the world outside slides past toward +x.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash, vnoise } from '../../kit/noise';
import type { V3 } from '../Stage';
import { Turbine } from './District5';

const BAYS = [-3.8, -1.9, 0, 1.9];

export const CAR = {
  x0: -6.9,
  x1: 3.55,
  halfW: 1.35,
  wall: 2.3,
  roof: 2.74,
  win: { sill: 0.8, top: 1.95 },
  /** Window centres and widths along each side wall: one by the door, then one per table bay. */
  windows: [{ x: -6.05, w: 1.3 }, ...BAYS.map((x) => ({ x, w: 1.4 }))],
  bays: BAYS,
  aisle: { z0: -0.14, z1: 0.64 },
  door: { z: 0.25, w: 0.84, h: 2.02 },
  /** Tops of the seat cushions and of the tablecloths. */
  seat: 0.45,
  table: 0.755,
  /** The leads' table lamp: the light inside its shade. */
  lamp: [0, 0.99, -1.19] as V3,
  /** The pendant lamps down the ceiling, over the aisle. */
  pendants: [-6.05, -3.8, -1.9, 0, 1.9],
  pendantZ: 0.25,
};

/** Seats at the leads' table (and one across the aisle): a mark under the hips and a facing (0 faces +z). */
export const SEATS = {
  /** The window seat facing back down the line (+x). */
  windowA: { at: [-0.72, 0, -0.93] as V3, facing: Math.PI / 2 },
  aisleA: { at: [-0.72, 0, -0.42] as V3, facing: Math.PI / 2 },
  /** The window seat opposite, facing up the car to the door (-x). */
  windowB: { at: [0.72, 0, -0.93] as V3, facing: -Math.PI / 2 },
  aisleB: { at: [0.72, 0, -0.42] as V3, facing: -Math.PI / 2 },
  /** Across the aisle: the two-seat table's window seat, facing the door. */
  across: { at: [0.72, 0, 1.0] as V3, facing: -Math.PI / 2 },
};

/** Standing places. */
export const SPOTS = {
  /** In the end doorway, a shoulder on its frame, facing into the car. */
  door: { at: [-6.86, 0, 0.42] as V3, facing: Math.PI / 2 },
  /** Inside the car by the door, at the window side: a Peacekeeper at attention. */
  keeper: { at: [-6.42, 0, -0.66] as V3, facing: Math.PI / 2 },
  /** In the aisle beside the leads' table. */
  aisle: { at: [-1.45, 0, 0.3] as V3, facing: Math.PI / 2 + 0.5 },
};

// ------------------------------------------------------------------ geometry
type G = THREE.BufferGeometry;
const box = (p: V3, s: V3): G => {
  const g = new THREE.BoxGeometry(s[0], s[1], s[2]);
  g.translate(p[0], p[1], p[2]);
  return g;
};
const cyl = (p: V3, rTop: number, rBottom: number, h: number, seg = 10): G => {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
  g.translate(p[0], p[1], p[2]);
  return g;
};
/** A member of square section from a to b. */
const beam = (a: V3, b: V3, r: number): G => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const g = new THREE.BoxGeometry(r, d.length(), r);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
};
/** Many pieces as one geometry (positions and normals), so each material draws in one call. */
const merge = (gs: G[]): G => {
  const flat = gs.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of flat) n += g.getAttribute('position').count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of flat) {
    pos.set((g.getAttribute('position') as THREE.BufferAttribute).array as Float32Array, o);
    nor.set((g.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array, o);
    o += g.getAttribute('position').count * 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.computeBoundingSphere();
  return out;
};
const sphereCap = (p: V3, r: number, squash: number): G => {
  const g = new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, squash, 1);
  g.translate(p[0], p[1], p[2]);
  return g;
};

/** A goblet, standing at the origin. */
const GOBLET = new THREE.LatheGeometry(
  [
    [0.001, 0],
    [0.032, 0],
    [0.032, 0.004],
    [0.005, 0.012],
    [0.004, 0.085],
    [0.014, 0.096],
    [0.034, 0.12],
    [0.036, 0.168],
    [0.033, 0.168],
    [0.031, 0.124],
    [0.001, 0.103],
  ].map(([x, y]) => new THREE.Vector2(x, y)),
  10,
);
const goblet = (p: V3): G => GOBLET.clone().translate(p[0], p[1], p[2]);

/** A velvet curtain tied back: folds across it, gathered in at the tie (40% of the way up). */
const DRAPE = { w: 0.36, h: 1.32 };
const drape = (): G => {
  const g = new THREE.PlaneGeometry(DRAPE.w, DRAPE.h, 10, 8);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / DRAPE.w + 0.5;
    const y = p.getY(i);
    const v = (y + DRAPE.h / 2) / DRAPE.h;
    const gather = 0.42 + 0.58 * Math.min(1, Math.abs(v - 0.4) / 0.45);
    p.setXYZ(i, (u - 0.5) * DRAPE.w * gather, y, Math.sin(u * Math.PI * 5 + 0.4) * 0.03 * (0.5 + 0.5 * gather) + 0.025 * (1 - gather));
  }
  g.computeVertexNormals();
  return g;
};

const M = {
  carpet: new THREE.MeshStandardMaterial({ color: '#1B1718', roughness: 1 }),
  runner: new THREE.MeshStandardMaterial({ color: '#2A2124', roughness: 1 }),
  wood: new THREE.MeshStandardMaterial({ color: '#2B1D16', roughness: 0.48 }),
  panel: new THREE.MeshStandardMaterial({ color: '#3B2A1F', roughness: 0.52 }),
  brass: new THREE.MeshStandardMaterial({ color: '#A38B5B', roughness: 0.32, metalness: 0.9 }),
  velvet: new THREE.MeshStandardMaterial({ color: '#3A2D32', roughness: 1 }),
  curtain: new THREE.MeshStandardMaterial({ color: '#30262A', roughness: 1, side: THREE.DoubleSide }),
  ceiling: new THREE.MeshStandardMaterial({ color: '#211915', roughness: 0.55, side: THREE.BackSide }),
  cloth: new THREE.MeshStandardMaterial({ color: '#D9CDB2', roughness: 0.92 }),
  // The other tables' cloths glow a little under their lamps: pools of warm light down the car.
  clothFar: new THREE.MeshStandardMaterial({ color: '#D9CDB2', roughness: 0.92, emissive: new THREE.Color('#E6C48C'), emissiveIntensity: 0.12 }),
  china: new THREE.MeshStandardMaterial({ color: '#E9E1CF', roughness: 0.3 }),
  silver: new THREE.MeshStandardMaterial({ color: '#C9C6BE', roughness: 0.2, metalness: 0.95 }),
  glass: new THREE.MeshStandardMaterial({ color: '#DDE3E6', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.3, depthWrite: false }),
  pane: new THREE.MeshStandardMaterial({ color: '#AEB6BC', roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.06, depthWrite: false }),
  shade: new THREE.MeshBasicMaterial({ color: new THREE.Color('#F3DEB4').multiplyScalar(1.7), toneMapped: false }),
  pastry: new THREE.MeshStandardMaterial({ color: '#A3804F', roughness: 0.75 }),
  cream: new THREE.MeshStandardMaterial({ color: '#D3C3A0', roughness: 0.8 }),
  fruit: new THREE.MeshStandardMaterial({ color: '#7E7A50', roughness: 0.55 }),
  drink: new THREE.MeshStandardMaterial({ color: '#4A3420', roughness: 0.1, transparent: true, opacity: 0.7 }),
};

/** The car's fixed parts, built once and merged by material. */
const CARGEO = (() => {
  const { x0, x1, halfW: W, wall, roof, win, door } = CAR;
  const L = x1 - x0;
  const mx = (x0 + x1) / 2;
  const T = 0.1;
  const P = { wood: [] as G[], panel: [] as G[], brass: [] as G[], velvet: [] as G[], clothFar: [] as G[], china: [] as G[], glass: [] as G[], shade: [] as G[], curtain: [] as G[], pane: [] as G[] };

  // Side walls round the windows: panelled inside, the windows framed in brass, curtains tied back.
  for (const s of [-1, 1]) {
    const z = s * (W + T / 2);
    const zi = s * (W - 0.008);
    const zf = s * (W - 0.014);
    P.wood.push(box([mx, win.sill / 2, z], [L, win.sill, T]));
    P.wood.push(box([mx, (win.top + wall) / 2, z], [L, wall - win.top, T]));
    const pier = (a: number, b: number) => {
      if (b - a < 0.01) return;
      P.wood.push(box([(a + b) / 2, (win.sill + win.top) / 2, z], [b - a, win.top - win.sill, T]));
      if (b - a > 0.3) P.panel.push(box([(a + b) / 2, (win.sill + win.top) / 2, zi], [b - a - 0.12, win.top - win.sill - 0.16, 0.016]));
    };
    let from = x0;
    for (const w of CAR.windows) {
      pier(from, w.x - w.w / 2);
      from = w.x + w.w / 2;
      P.panel.push(box([w.x, win.sill / 2 + 0.04, zi], [w.w - 0.18, win.sill - 0.26, 0.016]));
      P.brass.push(box([w.x, win.top, zf], [w.w + 0.06, 0.035, 0.03]));
      P.brass.push(box([w.x, win.sill, zf], [w.w + 0.06, 0.03, 0.06]));
      P.brass.push(box([w.x - w.w / 2, (win.sill + win.top) / 2, zf], [0.035, win.top - win.sill, 0.03]));
      P.brass.push(box([w.x + w.w / 2, (win.sill + win.top) / 2, zf], [0.035, win.top - win.sill, 0.03]));
      P.brass.push(box([w.x, win.top - 0.3, zf], [w.w, 0.016, 0.02]));
      const pane = new THREE.PlaneGeometry(w.w, win.top - win.sill);
      if (s > 0) pane.rotateY(Math.PI);
      pane.translate(w.x, (win.sill + win.top) / 2, s * (W + 0.05));
      P.pane.push(pane);
      for (const side of [-1, 1]) {
        const d = drape();
        if (s > 0) d.rotateY(Math.PI);
        d.translate(w.x + side * (w.w / 2 + 0.05), win.sill - 0.1 + DRAPE.h / 2, s * (W - 0.08));
        P.curtain.push(d);
      }
      P.curtain.push(box([w.x, win.top + 0.12, s * (W - 0.075)], [w.w + 0.6, 0.18, 0.07]));
      P.brass.push(box([w.x, win.top + 0.025, s * (W - 0.112)], [w.w + 0.6, 0.016, 0.012]));
    }
    pier(from, x1);
    // A brass rail under the cornice, and the luggage rack above the windows.
    P.brass.push(box([mx, wall - 0.03, s * (W - 0.012)], [L, 0.03, 0.025]));
    P.brass.push(box([mx, 2.22, s * (W - 0.28)], [L, 0.018, 0.018]));
    P.brass.push(box([mx, 2.22, s * (W - 0.12)], [L, 0.018, 0.018]));
    for (let x = x0 + 0.5; x < x1; x += 1.9) P.brass.push(box([x, 2.25, s * (W - 0.14)], [0.02, 0.07, 0.3]));
  }

  // Ribs across the ceiling vault, at the ends and between the bays.
  for (const b of [x0 + 0.06, -4.75, -2.85, -0.95, 0.95, 2.85, x1 - 0.06]) {
    const rib = new THREE.TorusGeometry(W - 0.012, 0.016, 4, 16, Math.PI);
    rib.rotateY(Math.PI / 2);
    rib.scale(1, (roof - wall) / W, 1);
    rib.translate(b, wall, 0);
    P.brass.push(rib);
  }

  // The far end wall round the open door; the door slid back into the wall, its edge showing.
  const dz0 = door.z - door.w / 2;
  const dz1 = door.z + door.w / 2;
  const dh = door.h;
  P.wood.push(box([x0 - T / 2, roof / 2, (-W + dz0) / 2], [T, roof, dz0 + W]));
  P.wood.push(box([x0 - T / 2, roof / 2, (dz1 + W) / 2], [T, roof, W - dz1]));
  P.wood.push(box([x0 - T / 2, (dh + roof) / 2, door.z], [T, roof - dh, door.w]));
  P.panel.push(box([x0 + 0.008, 1.1, (-W + dz0) / 2], [0.016, 1.6, dz0 + W - 0.3]));
  P.panel.push(box([x0 + 0.008, 1.1, (dz1 + W) / 2], [0.016, 1.6, W - dz1 - 0.24]));
  P.brass.push(box([x0 + 0.02, dh / 2, dz0 - 0.025], [0.05, dh, 0.05]));
  P.brass.push(box([x0 + 0.02, dh / 2, dz1 + 0.025], [0.05, dh, 0.05]));
  P.brass.push(box([x0 + 0.02, dh + 0.03, door.z], [0.05, 0.06, door.w + 0.1]));
  P.wood.push(box([x0 - T / 2, dh / 2, dz0 + 0.03], [0.04, dh, 0.06]));
  // The vestibule beyond it: plain and dark, lit by one bare bulb (the scene's).
  const vx = x0 - 1.5;
  P.wood.push(box([(vx + x0) / 2 - T / 2, -0.05, 0], [1.5, 0.1, 2 * W]));
  P.wood.push(box([vx - T / 2, 1.2, 0], [T, 2.4, 2 * W]));
  P.wood.push(box([(vx + x0) / 2, 1.2, -W - T / 2], [1.5, 2.4, T]));
  P.wood.push(box([(vx + x0) / 2, 1.2, W + T / 2], [1.5, 2.4, T]));
  P.wood.push(box([(vx + x0) / 2, 2.4 + T / 2, 0], [1.5, T, 2 * W]));
  // The near end: a shut door.
  P.wood.push(box([x1 + T / 2, roof / 2, 0], [T, roof, 2 * W]));
  P.panel.push(box([x1 - 0.01, dh / 2, door.z], [0.02, dh, door.w]));
  P.brass.push(box([x1 - 0.03, 1.02, door.z + door.w / 2 - 0.1], [0.03, 0.03, 0.12]));
  // A narrow sideboard by the far door, a decanter on it.
  P.wood.push(box([-5.05, 0.45, -W + 0.22], [0.6, 0.9, 0.42]));
  P.brass.push(box([-5.05, 0.91, -W + 0.22], [0.62, 0.02, 0.44]));
  P.glass.push(goblet([-5.2, 0.92, -W + 0.2]), goblet([-4.92, 0.92, -W + 0.26]));
  P.glass.push(cyl([-5.05, 1.02, -W + 0.18], 0.03, 0.06, 0.2, 10));

  // Benches back to back, a table between each facing pair, a lamp on each table, places laid.
  for (const s of [-1, 1]) {
    const za = s < 0 ? -W + 0.04 : CAR.aisle.z1 + 0.02;
    const zb = s < 0 ? CAR.aisle.z0 - 0.02 : W - 0.04;
    const zc = (za + zb) / 2;
    const zl = zb - za;
    for (const b of [-4.75, -2.85, -0.95, 0.95, 2.85]) {
      P.wood.push(box([b, 0.76, zc], [0.14, 0.92, zl]));
      P.brass.push(box([b, 1.235, zc], [0.16, 0.025, zl]));
      for (const d of [-1, 1]) if (BAYS.some((bx) => Math.abs(bx - (b + d * 0.95)) < 0.01)) P.velvet.push(box([b + d * 0.1, 0.84, zc], [0.06, 0.66, zl - 0.06]));
    }
    for (const bx of BAYS) {
      for (const d of [-1, 1]) {
        P.velvet.push(box([bx + d * 0.62, 0.4, zc], [0.42, 0.1, zl - 0.02]));
        P.wood.push(box([bx + d * 0.66, 0.175, zc], [0.36, 0.35, zl - 0.06]));
      }
      const tz0 = s < 0 ? -W + 0.02 : CAR.aisle.z1 + 0.12;
      const tz1 = s < 0 ? CAR.aisle.z0 - 0.1 : W - 0.02;
      const tzc = (tz0 + tz1) / 2;
      const lead = s < 0 && bx === 0;
      if (!lead) P.clothFar.push(box([bx, 0.69, tzc], [0.8, 0.13, tz1 - tz0]));
      P.wood.push(box([bx, 0.32, tzc], [0.1, 0.64, 0.1]));
      P.wood.push(box([bx, 0.02, tzc], [0.42, 0.04, 0.3]));
      const lz = s * (W - 0.16);
      P.brass.push(cyl([bx, CAR.table + 0.01, lz], 0.05, 0.055, 0.02));
      P.brass.push(cyl([bx, CAR.table + 0.12, lz], 0.007, 0.007, 0.2, 5));
      P.shade.push(cyl([bx, 0.99, lz], 0.045, 0.085, 0.1, 12));
      if (!lead)
        for (const sz of s < 0 ? [-0.93, -0.45] : [1.0])
          for (const d of [-1, 1]) {
            P.china.push(cyl([bx + d * 0.22, CAR.table + 0.007, sz], 0.11, 0.1, 0.014, 16));
            P.glass.push(goblet([bx + d * 0.1, CAR.table, sz - 0.12 * s]));
          }
    }
  }
  return Object.fromEntries(Object.entries(P).map(([k, v]) => [k, merge(v)])) as Record<keyof typeof P, G>;
})();

/** Which merged parts throw shadows (the walls and frames cut the passing light into windows). */
const CASTS: Record<keyof typeof CARGEO, boolean> = { wood: true, panel: false, brass: true, velvet: true, clothFar: true, china: false, glass: false, shade: false, curtain: true, pane: false };

const VAULT = (() => {
  const g = new THREE.CylinderGeometry(CAR.halfW, CAR.halfW, CAR.x1 - CAR.x0, 14, 1, true, 0, Math.PI);
  g.rotateZ(Math.PI / 2);
  g.scale(1, (CAR.roof - CAR.wall) / CAR.halfW, 1);
  g.translate((CAR.x0 + CAR.x1) / 2, CAR.wall, 0);
  return g;
})();

/** The leads' table: its cloth, four places, food nobody has touched, and a glass. */
const FEAST = (() => {
  const top = CAR.table;
  const china: G[] = [];
  const pastry: G[] = [];
  const cream: G[] = [];
  const silver: G[] = [];
  const glass: G[] = [];
  const fruit: G[] = [];
  const z0 = -CAR.halfW + 0.02;
  const z1 = CAR.aisle.z0 - 0.1;
  const cloth = box([0, 0.69, (z0 + z1) / 2], [0.8, 0.13, z1 - z0]);
  for (const [x, z] of [
    [-0.22, -0.93],
    [0.22, -0.93],
    [-0.22, -0.45],
    [0.22, -0.45],
  ]) {
    china.push(cyl([x, top + 0.007, z], 0.11, 0.1, 0.014, 16));
    silver.push(box([x, top + 0.004, z - 0.145], [0.17, 0.006, 0.014]), box([x, top + 0.004, z + 0.145], [0.17, 0.006, 0.014]));
    if (z < -0.6) pastry.push(sphereCap([x, top + 0.014, z], 0.05, 0.75));
  }
  // A two-tier stand of small cakes between the window places.
  china.push(cyl([0, top + 0.006, -0.93], 0.07, 0.07, 0.012, 14));
  silver.push(cyl([0, top + 0.12, -0.93], 0.008, 0.008, 0.23, 6));
  china.push(cyl([0, top + 0.1, -0.93], 0.11, 0.1, 0.008, 16), cyl([0, top + 0.2, -0.93], 0.075, 0.07, 0.008, 14));
  for (let i = 0; i < 4; i++) (i % 2 ? cream : pastry).push(cyl([Math.cos(i * 1.57 + 0.4) * 0.065, top + 0.122, -0.93 + Math.sin(i * 1.57 + 0.4) * 0.065], 0.026, 0.026, 0.034, 8));
  for (let i = 0; i < 3; i++) (i % 2 ? pastry : cream).push(cyl([Math.cos(i * 2.09) * 0.035, top + 0.222, -0.93 + Math.sin(i * 2.09) * 0.035], 0.022, 0.022, 0.03, 8));
  // A bowl of pears in the middle, a silver cloche between the aisle places.
  china.push(cyl([0, top + 0.03, -0.68], 0.1, 0.055, 0.06, 14));
  for (let i = 0; i < 5; i++) fruit.push(sphereCap([Math.cos(i * 1.26) * 0.05, top + 0.05 + (i === 4 ? 0.03 : 0), -0.68 + Math.sin(i * 1.26) * 0.05], 0.034, 1.25));
  china.push(cyl([0, top + 0.006, -0.47], 0.14, 0.13, 0.012, 16));
  silver.push(sphereCap([0, top + 0.012, -0.47], 0.12, 0.8), cyl([0, top + 0.112, -0.47], 0.012, 0.016, 0.02, 8));
  glass.push(goblet([-0.12, top, -1.12]), goblet([0.12, top, -1.12]));
  return { cloth, china: merge(china), pastry: merge(pastry), cream: merge(cream), silver: merge(silver), glass: merge(glass), fruit: merge(fruit), drink: cyl([-0.12, top + 0.136, -1.12], 0.031, 0.026, 0.05, 10) };
})();

const FLOOR = box([(CAR.x0 + CAR.x1) / 2, -0.05, 0], [CAR.x1 - CAR.x0, 0.1, 2 * CAR.halfW]);
const RUNNER = box([(CAR.x0 + CAR.x1) / 2, 0.003, (CAR.aisle.z0 + CAR.aisle.z1) / 2], [CAR.x1 - CAR.x0 - 0.1, 0.006, CAR.aisle.z1 - CAR.aisle.z0 - 0.06]);

/** The car itself. `swing` (radians) is how far the pendant lamps hang out of true as the car rocks. */
export const TrainCar: React.FC<{ swing?: number }> = ({ swing = 0 }) => (
  <group>
    <mesh geometry={FLOOR} material={M.carpet} receiveShadow />
    <mesh geometry={RUNNER} material={M.runner} receiveShadow />
    <mesh geometry={VAULT} material={M.ceiling} receiveShadow />
    {(Object.keys(CARGEO) as (keyof typeof CARGEO)[]).map((k) => (
      <mesh key={k} geometry={CARGEO[k]} material={M[k]} castShadow={CASTS[k]} receiveShadow={k !== 'shade' && k !== 'pane'} />
    ))}
    <mesh geometry={FEAST.cloth} material={M.cloth} castShadow receiveShadow />
    <mesh geometry={FEAST.china} material={M.china} receiveShadow />
    <mesh geometry={FEAST.pastry} material={M.pastry} receiveShadow />
    <mesh geometry={FEAST.cream} material={M.cream} receiveShadow />
    <mesh geometry={FEAST.silver} material={M.silver} />
    <mesh geometry={FEAST.fruit} material={M.fruit} receiveShadow />
    <mesh geometry={FEAST.glass} material={M.glass} />
    <mesh geometry={FEAST.drink} material={M.drink} />
    {CAR.pendants.map((x, i) => (
      <group key={x} position={[x, CAR.roof - 0.02, CAR.pendantZ]} rotation={[swing * (i % 2 ? 1.15 : 1), 0, 0]}>
        <mesh material={M.brass} position={[0, -0.17, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.34, 5]} />
        </mesh>
        <mesh material={M.brass} position={[0, -0.355, 0]}>
          <cylinderGeometry args={[0.04, 0.07, 0.04, 10]} />
        </mesh>
        <mesh material={M.shade} position={[0, -0.47, 0]} scale={[1, 0.55, 1]}>
          <sphereGeometry args={[0.16, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>
    ))}
  </group>
);

// ------------------------------------------------------------------ outside
/** Heights outside, from the car floor: the rails, the fields, the reservoir; and the floodlights by the line. */
export const OUT = { rail: -1.15, ground: -2.6, water: -3.1, flood: { z: -27, h: 7.5 } };
const D5 = '#F4D03F';

const om = {
  water: new THREE.MeshStandardMaterial({ color: '#050608', roughness: 0.07, metalness: 0.8 }),
  ground: new THREE.MeshBasicMaterial({ color: '#0D0E10' }),
  bank: new THREE.MeshBasicMaterial({ color: '#111214', side: THREE.DoubleSide }),
  ridge: new THREE.MeshBasicMaterial({ color: '#15161A', side: THREE.DoubleSide }),
  steel: new THREE.MeshBasicMaterial({ color: '#101114' }),
  turbine: new THREE.MeshBasicMaterial({ color: '#17181C' }),
  beacon: new THREE.MeshBasicMaterial({ color: new THREE.Color(D5).multiplyScalar(2.4), toneMapped: false, fog: false }),
  head: new THREE.MeshBasicMaterial({ color: new THREE.Color('#F7E4A8').multiplyScalar(3), toneMapped: false, fog: false }),
};

const GLOW = (() => {
  const N = 64;
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const d = Math.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) / (N / 2);
      const i = (y * N + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(Math.max(0, 1 - d) ** 2.2 * 255);
    }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();
const glowMat = (hex: string, opacity: number) =>
  new THREE.MeshBasicMaterial({ map: GLOW, color: new THREE.Color(hex), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });

const PLANE = new THREE.PlaneGeometry(1, 1);
const quad = (a: V3, b: V3, c: V3, d: V3): G => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.computeVertexNormals();
  return g;
};
const BANK_N = quad([-1500, OUT.rail - 0.15, -1.6], [1500, OUT.rail - 0.15, -1.6], [1500, OUT.water - 0.1, -10], [-1500, OUT.water - 0.1, -10]);
const BANK_P = quad([-1500, OUT.rail - 0.15, 1.6], [1500, OUT.rail - 0.15, 1.6], [1500, OUT.ground - 0.05, 10], [-1500, OUT.ground - 0.05, 10]);

/** Far hills, as a strip that repeats every `RIDGE_P` metres along the line (so it can slide forever). */
const RIDGE_P = 2400;
const ridgeGeo = (zNear: number, zFar: number, peak: number, seed: number): G => {
  const cell = 48;
  const nx = Math.round(RIDGE_P / cell);
  const nz = 6;
  const h = (i: number, j: number) => {
    const th = ((i % nx) / nx) * Math.PI * 2;
    const n = vnoise(Math.cos(th) * 9 + seed, Math.sin(th) * 9 - seed, seed) * 0.65 + vnoise(Math.cos(th) * 23 + seed, Math.sin(th) * 23, seed + 5) * 0.35;
    return OUT.ground + peak * Math.pow(j / nz, 0.8) * (0.2 + 0.8 * n);
  };
  const pos: number[] = [];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const xa = -RIDGE_P / 2 + i * cell;
      const za = zNear + ((zFar - zNear) * j) / nz;
      const zb = zNear + ((zFar - zNear) * (j + 1)) / nz;
      const a = [xa, h(i, j), za];
      const b = [xa + cell, h(i + 1, j), za];
      const c = [xa + cell, h(i + 1, j + 1), zb];
      const d = [xa, h(i, j + 1), zb];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
};
const RIDGES = [ridgeGeo(-700, -1150, 80, 3), ridgeGeo(650, 1100, 60, 8)];

/** A lattice pylon with its conductors strung `span` metres to the next one up the line (-x). */
const pylonGeo = (span: number): G => {
  const parts: G[] = [];
  const half = (h: number) => (h <= 17 ? 2.6 - (1.85 * h) / 17 : 0.75 - (0.3 * (h - 17)) / 7);
  const C: [number, number][] = [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];
  const at = (h: number, c: [number, number]): V3 => [c[0] * half(h), h, c[1] * half(h)];
  for (const c of C) parts.push(beam(at(0, c), at(17, c), 0.24), beam(at(17, c), at(24, c), 0.2));
  const levels = [0.4, 6, 11, 17, 24];
  levels.forEach((h, i) => {
    for (let k = 0; k < 4; k++) {
      const a = C[k];
      const b = C[(k + 1) % 4];
      parts.push(beam(at(h, a), at(h, b), 0.14));
      if (i < levels.length - 1) parts.push(beam(at(h, a), at(levels[i + 1], b), 0.1), beam(at(h, b), at(levels[i + 1], a), 0.1));
    }
  });
  for (const [h, w] of [
    [17, 6.2],
    [21.5, 4.6],
  ]) {
    parts.push(beam([0, h, -w], [0, h, w], 0.32));
    for (const sz of [-1, 1]) parts.push(beam([0, h + 1.8, sz * half(h + 1.8)], [0, h, sz * w], 0.12));
  }
  parts.push(beam([0, 24, 0], [0, 26.5, 0], 0.2));
  for (const tip of [
    [0, 17, -6.2],
    [0, 17, 6.2],
    [0, 21.5, -4.6],
    [0, 21.5, 4.6],
    [0, 26.5, 0],
  ] as V3[]) {
    const drop = tip[1] > 26 ? 0 : 1.7;
    if (drop) parts.push(beam(tip, [0, tip[1] - drop, tip[2]], 0.12));
    const y0 = tip[1] - drop;
    let prev: V3 = [0, y0, tip[2]];
    for (let i = 1; i <= 12; i++) {
      const u = i / 12;
      const p: V3 = [-span * u, y0 - 3.2 * 4 * u * (1 - u), tip[2]];
      parts.push(beam(prev, p, 0.06));
      prev = p;
    }
  }
  return merge(parts);
};

/** One line of pylons: towers every `span` metres from route metre `p0`, none before `from`. */
const LINES = [
  { geo: pylonGeo(70), p0: 25, span: 70, z: -26, from: 20, scale: 1 },
  { geo: pylonGeo(85), p0: 5, span: 85, z: 36, from: -Infinity, scale: 0.9 },
];
const Pylons: React.FC<{ s: number; line: (typeof LINES)[number] }> = ({ s, line }) => {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(line.geo, om.steel, 16);
    m.frustumCulled = false;
    return m;
  }, [line.geo]);
  const m4 = new THREE.Matrix4();
  let n = 0;
  for (let k = Math.ceil((s - 330 - line.p0) / line.span); k <= Math.floor((s + 330 - line.p0) / line.span) && n < 16; k++) {
    const p = line.p0 + k * line.span;
    if (p < line.from) continue;
    mesh.setMatrixAt(n++, m4.makeScale(line.scale, line.scale, line.scale).setPosition(s - p, OUT.ground, line.z));
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
};

/** Turbines on the plain beyond the pylons: on the reservoir side only where the land is. */
const ROWS = [
  { p0: 40, step: 52, z: (k: number) => -(170 + 140 * hash(k, 7)), h: (k: number) => 34 + 14 * hash(k, 3), from: 30 },
  { p0: 15, step: 67, z: (k: number) => 230 + 170 * hash(k, 9), h: (k: number) => 30 + 12 * hash(k, 4), from: -Infinity },
];

const STREAK = glowMat(D5, 0.85);
const FLOOD_GLOW = glowMat('#F6DC92', 0.7);

/** The lineside lamps: so close and quick they streak. */
const Streaks: React.FC<{ s: number; speed: number }> = ({ s, speed }) => {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(PLANE, STREAK, 12);
    m.frustumCulled = false;
    return m;
  }, []);
  const len = 0.25 + speed * 0.035;
  const m4 = new THREE.Matrix4();
  let n = 0;
  const p0 = 11;
  const step = 37;
  for (let k = Math.ceil((s - 130 - p0) / step); k <= Math.floor((s + 130 - p0) / step) && n < 12; k++) {
    mesh.setMatrixAt(n++, m4.makeScale(len, 0.09, 1).setPosition(s - (p0 + k * step), OUT.rail + 1.0, -8.5));
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
};

/** Lights far off: along the dam across the reservoir (doubled in the black water), and farms inland. */
const FarLights: React.FC<{ s: number }> = ({ s }) => {
  const parts = useMemo(() => {
    const mk = (opacity: number, size: number) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(160 * 3), 3));
      const mat = new THREE.PointsMaterial({ map: GLOW, color: new THREE.Color(D5), size, sizeAttenuation: false, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      return pts;
    };
    return { lights: mk(0.95, 9), mirror: mk(0.3, 8) };
  }, []);
  const a = parts.lights.geometry.getAttribute('position') as THREE.BufferAttribute;
  const b = parts.mirror.geometry.getAttribute('position') as THREE.BufferAttribute;
  let n = 0;
  let m = 0;
  for (let p = -900; p <= -30 && n < 80; p += 19) {
    const x = s - p;
    if (Math.abs(x) > 900) continue;
    const y = OUT.water + 2.2 + hash(p, 2) * 0.6;
    a.setXYZ(n++, x, y, -640);
    b.setXYZ(m++, x, 2 * OUT.water - y, -640);
  }
  for (let i = 0; i < 30 && n < 160; i++) {
    const x = ((((s - i * 61.5 - 37 * hash(i, 5)) % 1600) + 1600) % 1600) - 800;
    a.setXYZ(n++, x, OUT.ground + 1.5, 420 + 340 * hash(i, 2));
  }
  a.needsUpdate = true;
  b.needsUpdate = true;
  parts.lights.geometry.setDrawRange(0, n);
  parts.mirror.geometry.setDrawRange(0, m);
  return (
    <>
      <primitive object={parts.lights} />
      <primitive object={parts.mirror} />
    </>
  );
};

/**
 * The district going past. `s` is how far along the line the car is (metres): the reservoir lies beside
 * the line until s = 0, the fields with their pylons and turbines after it. `floods` are the x of the
 * floodlights by the line this frame (the scene times them, and lights the car from the nearest).
 */
export const Outside: React.FC<{ s: number; speed: number; frame: number; floods: number[] }> = ({ s, speed, frame, floods }) => {
  const g = frame / 30;
  const o = ((s % RIDGE_P) + RIDGE_P) % RIDGE_P;
  const blink = g % 2 < 0.8;
  const turbines: React.ReactNode[] = [];
  ROWS.forEach((row, r) => {
    for (let k = Math.ceil((s - 420 - row.p0) / row.step); k <= Math.floor((s + 420 - row.p0) / row.step); k++) {
      const p = row.p0 + k * row.step;
      if (p < row.from) continue;
      turbines.push(
        <Turbine key={`${r}:${k}`} at={[s - p, OUT.ground, row.z(k)]} h={row.h(k)} spin={hash(k, r, 1) * 6.28 + g * 0.55 * (0.9 + 0.25 * hash(k, r))} mat={om.turbine} light={blink ? om.beacon : undefined} />,
      );
    }
  });
  return (
    <group>
      {/* The reservoir behind the boundary (x > s), the fields ahead of it, plain fields on the far side. */}
      <mesh geometry={PLANE} material={om.water} position={[s + 1000, OUT.water, -609]} scale={[2000, 1200, 1]} rotation={[-Math.PI / 2, 0, 0]} />
      <mesh geometry={PLANE} material={om.ground} position={[s - 1000, OUT.ground, -609]} scale={[2000, 1200, 1]} rotation={[-Math.PI / 2, 0, 0]} />
      <mesh geometry={PLANE} material={om.ground} position={[0, OUT.ground, 609]} scale={[3000, 1200, 1]} rotation={[-Math.PI / 2, 0, 0]} />
      <mesh geometry={BANK_N} material={om.bank} />
      <mesh geometry={BANK_P} material={om.bank} />
      {RIDGES.map((geo, i) => [-1, 0, 1].map((k) => <mesh key={`${i}:${k}`} geometry={geo} material={om.ridge} position={[o + k * RIDGE_P, 0, 0]} />))}
      {LINES.map((line, i) => (
        <Pylons key={i} s={s} line={line} />
      ))}
      {turbines}
      <Streaks s={s} speed={speed} />
      <FarLights s={s} />
      {floods.map((x, i) => (
        <group key={i} position={[x, 0, OUT.flood.z]}>
          <mesh material={om.steel} position={[0, (OUT.ground + OUT.flood.h) / 2, 0]}>
            <boxGeometry args={[0.25, OUT.flood.h - OUT.ground, 0.25]} />
          </mesh>
          <mesh material={om.head} position={[0, OUT.flood.h, 0.3]}>
            <boxGeometry args={[0.9, 0.45, 0.2]} />
          </mesh>
          <mesh geometry={PLANE} material={FLOOD_GLOW} position={[0, OUT.flood.h, 0.7]} scale={[7, 7, 1]} />
        </group>
      ))}
    </group>
  );
};
