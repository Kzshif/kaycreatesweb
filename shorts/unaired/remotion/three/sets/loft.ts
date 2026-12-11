// A loft: one closed profile swept through a row of stations, each one scaling, shifting and jittering
// it. Low-poly by design (flat-shaded faces, no smoothing), for a hewn tunnel bore or a craft's hull.
import * as THREE from 'three';

export type Station = {
  /** Position along the loft's axis (local z). */
  z: number;
  /** Scale of the profile across (x) and up (y). */
  sx?: number;
  sy?: number;
  /** Shift of the profile (x, y). */
  dx?: number;
  dy?: number;
};

/**
 * Sweep `profile` (points in x-y, in order round the loop) through `stations` along z. `jitter(i, j)`
 * pushes ring i's point j out along the profile's own outward direction, in metres. `cap` closes the
 * first and/or last ring with a fan. Triangles wind so their fronts face outward for a
 * counter-clockwise profile; draw with BackSide to see the inside (a bore), FrontSide for a hull.
 */
export function loft(profile: THREE.Vector2[], stations: Station[], opts: { jitter?: (i: number, j: number) => number; cap?: 'start' | 'end' | 'both' } = {}): THREE.BufferGeometry {
  const n = profile.length;
  // Outward direction of each profile point: away from the profile's centre.
  const c = profile.reduce((a, p) => a.add(p), new THREE.Vector2()).multiplyScalar(1 / n);
  const out = profile.map((p) => p.clone().sub(c).normalize());
  const rings: THREE.Vector3[][] = stations.map((s, i) =>
    profile.map((p, j) => {
      const k = opts.jitter ? opts.jitter(i, j) : 0;
      return new THREE.Vector3((p.x + out[j].x * k) * (s.sx ?? 1) + (s.dx ?? 0), (p.y + out[j].y * k) * (s.sy ?? 1) + (s.dy ?? 0), s.z);
    }),
  );
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    // Stations run toward -z or +z; keep the winding outward either way.
    const flip = stations[i + 1].z < stations[i].z;
    for (let j = 0; j < n; j++) {
      const a = r0[j];
      const b = r0[(j + 1) % n];
      const d = r1[(j + 1) % n];
      const e = r1[j];
      if (flip) {
        tri(a, d, b);
        tri(a, e, d);
      } else {
        tri(a, b, d);
        tri(a, d, e);
      }
    }
  }
  const fan = (ring: THREE.Vector3[], reverse: boolean) => {
    const m = ring.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / ring.length);
    for (let j = 0; j < n; j++) {
      const a = ring[j];
      const b = ring[(j + 1) % n];
      if (reverse) tri(m, a, b);
      else tri(m, b, a);
    }
  };
  const dir = stations.length > 1 && stations[1].z < stations[0].z;
  if (opts.cap === 'start' || opts.cap === 'both') fan(rings[0], dir);
  if (opts.cap === 'end' || opts.cap === 'both') fan(rings[rings.length - 1], !dir);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Colour every vertex of a geometry from a function of its position (and its face's normal). */
export function tint(g: THREE.BufferGeometry, fn: (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) => void): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const nm = g.getAttribute('normal');
  const col = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  const nv = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    nv.fromBufferAttribute(nm, i);
    fn(v, nv, c);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
