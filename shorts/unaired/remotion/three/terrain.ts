// Faceted ground: a jittered grid of flat-shaded triangles with a height field and a colour per
// facet, with triangles dropped wherever `keep` says no (a quarry mouth, a building's footprint).
// Pure maths; every set builds its ground from this so the low-poly grain matches everywhere.
import * as THREE from 'three';
import { hash } from '../kit/noise';

export type TerrainSpec = {
  /** Centre and size of the patch, metres. */
  at?: [number, number];
  size: [number, number];
  /** Grid cell, metres. Facets are about this size. */
  cell: number;
  height: (x: number, z: number) => number;
  /** Colour of one facet from its centroid and normal (linear RGB into `out`). */
  colour: (x: number, y: number, z: number, n: THREE.Vector3, out: THREE.Color) => void;
  keep?: (x: number, z: number) => boolean;
  seed?: number;
  /** How far grid points wander, as a fraction of a cell. */
  jitter?: number;
};

export const terrain = ({ at = [0, 0], size: [w, d], cell, height, colour, keep, seed = 1, jitter = 0.32 }: TerrainSpec) => {
  const nx = Math.max(1, Math.ceil(w / cell));
  const nz = Math.max(1, Math.ceil(d / cell));
  const x0 = at[0] - w / 2;
  const z0 = at[1] - d / 2;
  const P = (i: number, j: number): [number, number, number] => {
    const edge = i === 0 || j === 0 || i === nx || j === nz;
    const jx = edge ? 0 : (hash(i * 7.13 + j * 0.37, seed) - 0.5) * cell * jitter * 2;
    const jz = edge ? 0 : (hash(j * 5.71 + i * 0.53, seed + 9) - 0.5) * cell * jitter * 2;
    const x = x0 + (i / nx) * w + jx;
    const z = z0 + (j / nz) * d + jz;
    return [x, height(x, z), z];
  };
  const pos: number[] = [];
  const col: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const out = new THREE.Color();
  const tri = (p: [number, number, number], q: [number, number, number], r: [number, number, number]) => {
    const cx = (p[0] + q[0] + r[0]) / 3;
    const cz = (p[2] + q[2] + r[2]) / 3;
    if (keep && !keep(cx, cz)) return;
    a.set(...p);
    b.set(...q);
    c.set(...r);
    n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
    colour(cx, (p[1] + q[1] + r[1]) / 3, cz, n, out);
    pos.push(...p, ...q, ...r);
    for (let k = 0; k < 3; k++) col.push(out.r, out.g, out.b);
  };
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const p00 = P(i, j);
      const p01 = P(i, j + 1);
      const p11 = P(i + 1, j + 1);
      const p10 = P(i + 1, j);
      // Alternate the diagonal so the facets do not all lean one way.
      if ((i + j) % 2 === 0) {
        tri(p00, p01, p11);
        tri(p00, p11, p10);
      } else {
        tri(p00, p01, p10);
        tri(p01, p11, p10);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
};

/** Is (x, z) inside a rounded rectangle centred on the origin? */
export const inRRect = (x: number, z: number, hx: number, hz: number, r: number) => {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  if (ax > hx || az > hz) return false;
  const cx = hx - r;
  const cz = hz - r;
  if (ax <= cx || az <= cz) return true;
  return Math.hypot(ax - cx, az - cz) <= r;
};

/**
 * A ring of far mountains: coarse facets that the fog turns into layered silhouettes against a
 * brighter sky. `inner` is where the slopes begin, `outer` the edge of the world.
 */
export const mountains = ({ inner = 150, outer = 460, peak = 130, seed = 4, cell = 16, colour = '#3A3B3F' }: { inner?: number; outer?: number; peak?: number; seed?: number; cell?: number; colour?: string }) => {
  const base = new THREE.Color(colour);
  const ridge = (x: number, z: number) => {
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    // Ridged noise round the ring, so the skyline has peaks and saddles rather than blobs.
    let h = 0;
    let amp = 1;
    let f = 1;
    for (let o = 0; o < 4; o++) {
      const v = Math.sin(a * 3 * f + hash(o, seed) * 6.28 + r * 0.004 * f) * 0.5 + Math.sin(a * 7.3 * f + hash(o + 5, seed) * 6.28) * 0.5;
      h += (1 - Math.abs(v)) * amp;
      amp *= 0.5;
      f *= 2.1;
    }
    return h / 1.875;
  };
  return terrain({
    size: [outer * 2, outer * 2],
    cell,
    seed,
    jitter: 0.4,
    keep: (x, z) => Math.hypot(x, z) > inner * 0.92,
    height: (x, z) => {
      const r = Math.hypot(x, z);
      const t = Math.min(1, Math.max(0, (r - inner) / (outer * 0.55 - inner)));
      return -4 + t * t * (3 - 2 * t) * peak * (0.35 + 0.65 * ridge(x, z));
    },
    colour: (_x, y, _z, n, out) => {
      out.copy(base).multiplyScalar(0.85 + 0.3 * n.y + Math.min(0.25, y / peak) * 0.4);
    },
  });
};
