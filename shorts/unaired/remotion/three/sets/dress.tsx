// Set dressing shared by the District 5 sets. A baker that merges hundreds of small parts (posts,
// horns, window frames, chairs) into one mesh per material, so a square full of detail costs a handful
// of draws; the Capitol's banner, an original design painted on a canvas (a disc in a ring of twelve
// rays above the year in strokes; never any real emblem, nothing from the films); wet cobbles; puddles
// that hold the sky; the glow round a lamp in fog; and the kit of things the Capitol puts up: lamp
// posts, loudspeakers, broadcast cameras. Everything is seeded: the same picture on every frame.
import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { fbm, hash } from '../../kit/noise';
import type { V3 } from '../Stage';

/** District 5's colour: the only saturated light in its sets. */
export const ARC = '#F4D03F';
export const PARCH = '#D8CCB0';

const _m = new THREE.Matrix4();
const _n = new THREE.Matrix3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _v = new THREE.Vector3();
const _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

export const BOX = new THREE.BoxGeometry(1, 1, 1);
const cyls = new Map<string, THREE.BufferGeometry>();
/** A unit-height cylinder (scaled to length by the baker), cached by shape. */
export const cylinder = (r0: number, r1: number, seg = 8, open = false) => {
  const k = `${r0}|${r1}|${seg}|${open}`;
  let g = cyls.get(k);
  if (!g) cyls.set(k, (g = new THREE.CylinderGeometry(r0, r1, 1, seg, 1, open)));
  return g;
};

/** A matrix that stands an object at `at` with its +z toward `target` (and its up as near world up as can be). */
export const aim = (at: V3, target: V3) => {
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...target), new THREE.Vector3(...at), UP);
  return m.setPosition(at[0], at[1], at[2]);
};
/** A matrix for a place and a turn about the vertical. */
export const place = (at: V3, yaw = 0) => new THREE.Matrix4().makeRotationY(yaw).setPosition(at[0], at[1], at[2]);

/** Collects placed, turned, scaled and coloured parts and bakes them into one geometry: one draw. */
export class Baker {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  /** A part placed by a matrix. */
  put(g: THREE.BufferGeometry, m: THREE.Matrix4, color: string): this {
    const src = g.index ? g.toNonIndexed() : g;
    if (!src.getAttribute('normal')) src.computeVertexNormals();
    const p = src.getAttribute('position');
    const n = src.getAttribute('normal');
    _n.getNormalMatrix(m);
    _c.set(color);
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(m);
      this.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(n, i).applyMatrix3(_n).normalize();
      this.nor.push(_v.x, _v.y, _v.z);
      this.col.push(_c.r, _c.g, _c.b);
    }
    if (src !== g) src.dispose();
    return this;
  }
  /** A part at `at`, turned by `rot` (radians, XYZ), scaled by `scale`, inside `parent` if given. */
  add(g: THREE.BufferGeometry, at: V3, color: string, rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1], parent?: THREE.Matrix4): this {
    const m = new THREE.Matrix4().compose(_p.set(at[0], at[1], at[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])), _s.set(scale[0], scale[1], scale[2]));
    if (parent) m.premultiply(parent);
    return this.put(g, m, color);
  }
  box(at: V3, size: V3, color: string, rot?: V3, parent?: THREE.Matrix4): this {
    return this.add(BOX, at, color, rot, size, parent);
  }
  /** An upright cylinder centred on `at`. */
  cyl(at: V3, r0: number, r1: number, h: number, color: string, seg = 8, parent?: THREE.Matrix4): this {
    return this.add(cylinder(r0, r1, seg), at, color, [0, 0, 0], [1, h, 1], parent);
  }
  /** A straight rod from a to b (a brace, a leg, a pipe, a cable span). */
  rod(a: V3, b: V3, r: number, color: string, seg = 5, parent?: THREE.Matrix4): this {
    const A = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(A);
    const L = d.length();
    if (L < 1e-6) return this;
    const m = new THREE.Matrix4().compose(A.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), _s.set(1, L, 1));
    if (parent) m.premultiply(parent);
    return this.put(cylinder(r, r, seg), m, color);
  }
  /** A sagging cable between two points, as a chain of rods. */
  sag(a: V3, b: V3, drop: number, r: number, color: string, steps = 10, parent?: THREE.Matrix4): this {
    const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < steps; i++) this.rod(at(i / steps), at((i + 1) / steps), r, color, 3, parent);
    return this;
  }
  get size() {
    return this.pos.length / 3;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

/** Build once, on first use, and keep it for every frame and shot after. */
export const once = <T,>(make: () => T) => {
  let v: T | undefined;
  return () => (v ??= make());
};

// ------------------------------------------------------------------ the Capitol's banner
const CLOTH = '#1B1B20';

/** The Capitol's seal as these files draw it: a solid disc in a ring of twelve rays, inside a band. */
export const drawSeal = (g: CanvasRenderingContext2D, cx: number, cy: number, r: number, ink: string) => {
  g.save();
  g.fillStyle = ink;
  g.strokeStyle = ink;
  g.lineWidth = r * 0.1;
  g.beginPath();
  g.arc(cx, cy, r * 0.93, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = r * 0.03;
  g.beginPath();
  g.arc(cx, cy, r * 0.79, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const w = 0.09;
    g.beginPath();
    g.moveTo(cx + Math.cos(a - w) * r * 0.38, cy + Math.sin(a - w) * r * 0.38);
    g.lineTo(cx + Math.cos(a) * r * 0.71, cy + Math.sin(a) * r * 0.71);
    g.lineTo(cx + Math.cos(a + w) * r * 0.38, cy + Math.sin(a + w) * r * 0.38);
    g.closePath();
    g.fill();
  }
  g.restore();
};

/** XXIII in drawn strokes between two rules, like an engraved date (no type face needed). */
const drawYear = (g: CanvasRenderingContext2D, cx: number, cy: number, h: number, ink: string) => {
  const xw = h * 0.6;
  const iw = h * 0.16;
  const gap = h * 0.14;
  const total = 2 * xw + 3 * iw + 4 * gap;
  let x = cx - total / 2;
  g.save();
  g.strokeStyle = ink;
  g.fillStyle = ink;
  g.lineWidth = h * 0.13;
  g.lineCap = 'butt';
  for (const ch of 'XXIII') {
    const w = ch === 'X' ? xw : iw;
    g.beginPath();
    if (ch === 'X') {
      g.moveTo(x, cy - h / 2);
      g.lineTo(x + w, cy + h / 2);
      g.moveTo(x + w, cy - h / 2);
      g.lineTo(x, cy + h / 2);
    } else {
      g.moveTo(x + w / 2, cy - h / 2);
      g.lineTo(x + w / 2, cy + h / 2);
    }
    g.stroke();
    x += w + gap;
  }
  g.fillRect(cx - total / 2 - gap, cy - h / 2 - h * 0.22, total + 2 * gap, h * 0.09);
  g.fillRect(cx - total / 2 - gap, cy + h / 2 + h * 0.13, total + 2 * gap, h * 0.09);
  g.restore();
};

const canvasTex = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/** The banner's two cuts: 'v' a tall hanging banner, 'h' a drape over a balcony rail. */
export const bannerMat = {
  v: once(
    () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.93,
        side: THREE.DoubleSide,
        map: canvasTex(256, 1024, (g) => {
          g.fillStyle = CLOTH;
          g.fillRect(0, 0, 256, 1024);
          g.strokeStyle = PARCH;
          g.lineWidth = 6;
          g.strokeRect(16, 16, 224, 992);
          g.lineWidth = 2;
          g.strokeRect(28, 28, 200, 968);
          drawSeal(g, 128, 290, 88, PARCH);
          drawYear(g, 128, 478, 48, PARCH);
          g.fillStyle = PARCH;
          g.fillRect(64, 572, 128, 5);
          g.fillRect(84, 586, 88, 3);
          // The hem: a row of points.
          for (let i = 0; i < 8; i++) {
            g.beginPath();
            g.moveTo(32 + i * 24, 948);
            g.lineTo(44 + i * 24, 980);
            g.lineTo(56 + i * 24, 948);
            g.closePath();
            g.fill();
          }
        }),
      }),
  ),
  h: once(
    () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.93,
        side: THREE.DoubleSide,
        map: canvasTex(1024, 384, (g) => {
          g.fillStyle = CLOTH;
          g.fillRect(0, 0, 1024, 384);
          g.strokeStyle = PARCH;
          g.lineWidth = 6;
          g.strokeRect(14, 14, 996, 356);
          g.lineWidth = 2;
          g.strokeRect(26, 26, 972, 332);
          drawSeal(g, 512, 192, 128, PARCH);
          g.fillStyle = PARCH;
          for (const s of [-1, 1]) {
            g.fillRect(512 + s * 170 - (s < 0 ? 250 : 0), 180, 250, 6);
            g.fillRect(512 + s * 190 - (s < 0 ? 210 : 0), 198, 210, 3);
          }
        }),
      }),
  ),
};

/** A cloth plane with soft vertical folds. */
const folds = (w: number, h: number, seed: number) => {
  const g = new THREE.PlaneGeometry(w, h, 12, 1);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w;
    p.setZ(i, Math.sin(x * Math.PI * 5 + seed) * 0.022 * w + Math.sin(x * Math.PI * 2.3 + seed * 3) * 0.012 * w);
  }
  g.computeVertexNormals();
  return g;
};

/** A banner hung by its top edge at `at`, facing +z turned by `yaw`; it stirs in the wind with the frame. */
export const Banner: React.FC<{ at: V3; w: number; h: number; yaw?: number; kind?: 'v' | 'h'; seed?: number; sway?: number; cast?: boolean }> = ({ at, w, h, yaw = 0, kind = 'v', seed = 1, sway = 0.035, cast = false }) => {
  const frame = useCurrentFrame();
  const geo = useMemo(() => folds(w, h, seed), [w, h, seed]);
  const t = frame / 30;
  const swing = sway * (Math.sin(t * 0.7 + seed) * 0.65 + Math.sin(t * 1.7 + seed * 2.3) * 0.35);
  return (
    <group position={at} rotation={[0, yaw, 0]}>
      <group rotation={[swing, 0, swing * 0.25]}>
        <mesh geometry={geo} material={bannerMat[kind]()} position={[0, -h / 2, 0]} castShadow={cast} receiveShadow />
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ wet cobbles
/**
 * Setts for a wet square: colour (linear multipliers), normal and roughness maps for a 2 m tile of 8 x 8
 * stones laid in courses. The gaps hold water, so they are dark and smooth; the stone tops are rough.
 */
export const cobbleMaps = once(() => {
  const N = 256;
  const K = 8;
  const cell = N / K;
  const H = new Float32Array(N * N);
  const T = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const row = Math.floor(y / cell);
    const off = (row % 2) * cell * 0.5;
    for (let x = 0; x < N; x++) {
      const xs = (x + off) % N;
      const col = Math.floor(xs / cell);
      const u = (xs - col * cell) / cell;
      const v = (y - row * cell) / cell;
      const l = 0.05 + hash(col, row, 1) * 0.07;
      const r = 0.05 + hash(col, row, 2) * 0.07;
      const b = 0.05 + hash(col, row, 3) * 0.07;
      const t = 0.05 + hash(col, row, 4) * 0.07;
      const e = Math.min(u - l, 1 - r - u, v - b, 1 - t - v);
      const id = hash(col, row, 7);
      H[y * N + x] = e <= 0 ? 0 : Math.min(1, Math.sqrt(e / 0.28)) * (0.82 + 0.18 * id) + (fbm(x * 0.21, y * 0.21, 13, 2) - 0.5) * 0.12;
      T[y * N + x] = e <= 0 ? -1 : id;
    }
  }
  const map = new Uint8Array(N * N * 4);
  const nrm = new Uint8Array(N * N * 4);
  const rgh = new Uint8Array(N * N * 4);
  const at = (x: number, y: number) => H[((y + N) % N) * N + ((x + N) % N)];
  const nv = new THREE.Vector3();
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const id = T[y * N + x];
      const tone = id < 0 ? 0.36 : 0.74 + 0.3 * id;
      map[i] = map[i + 1] = map[i + 2] = Math.round(Math.min(1, tone) * 255);
      map[i + 3] = 255;
      nv.set((at(x - 1, y) - at(x + 1, y)) * 3.2, (at(x, y - 1) - at(x, y + 1)) * 3.2, 1).normalize();
      nrm[i] = Math.round((nv.x * 0.5 + 0.5) * 255);
      nrm[i + 1] = Math.round((nv.y * 0.5 + 0.5) * 255);
      nrm[i + 2] = Math.round((nv.z * 0.5 + 0.5) * 255);
      nrm[i + 3] = 255;
      const ro = id < 0 ? 0.28 : 0.6 + 0.3 * id;
      rgh[i] = rgh[i + 1] = rgh[i + 2] = Math.round(ro * 255);
      rgh[i + 3] = 255;
    }
  const tex = (d: Uint8Array) => {
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return { map: tex(map), normal: tex(nrm), rough: tex(rgh) };
});

/** Give a ground geometry uvs from its own x and z, `tile` metres to one repeat. */
export const groundUV = (g: THREE.BufferGeometry, tile: number) => {
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / tile;
    uv[i * 2 + 1] = p.getZ(i) / tile;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
};

// ------------------------------------------------------------------ puddles
/** Irregular flat pools at [x, z, size]: one geometry. They hold the sky, so they read as water. */
export const puddles = (spots: [number, number, number][], y = 0.022, seed = 3) => {
  const b = new Baker();
  spots.forEach(([x, z, r], i) => {
    const s = new THREE.Shape();
    const n = 16;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = r * (0.55 + 0.75 * fbm(Math.cos(a) * 1.4 + i * 7.1, Math.sin(a) * 1.4 + i * 3.3, seed, 3));
      const px = Math.cos(a) * rr * 1.35;
      const py = Math.sin(a) * rr * 0.8;
      if (k === 0) s.moveTo(px, py);
      else s.lineTo(px, py);
    }
    s.closePath();
    b.add(new THREE.ShapeGeometry(s), [x, y, z], '#ffffff', [-Math.PI / 2, 0, hash(i, seed) * Math.PI]);
  });
  return b.build();
};
export const puddleMat = new THREE.MeshStandardMaterial({ color: '#15171A', roughness: 0.05, metalness: 0, envMapIntensity: 1.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

// ------------------------------------------------------------------ light in fog
const glowTex = once(() => {
  const N = 64;
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const r = Math.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) / (N / 2);
      const a = Math.max(0, 1 - r) ** 2.4;
      const i = (y * N + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = 255;
      d[i + 3] = Math.round(a * 255);
    }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
});
const glowMats = new Map<string, THREE.SpriteMaterial>();
/** The haze round a lamp seen through fog: additive, so it only ever brightens. */
export const Halo: React.FC<{ at: V3; size: number; color?: string; opacity?: number }> = ({ at, size, color = ARC, opacity = 0.32 }) => {
  const k = `${color}|${opacity}`;
  let m = glowMats.get(k);
  if (!m) glowMats.set(k, (m = new THREE.SpriteMaterial({ map: glowTex(), color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })));
  return <sprite position={at} scale={[size, size, 1]} material={m} renderOrder={11} />;
};

/** A lamp's glass, burning: bright enough to bloom, fogged with distance like everything else. */
export const lampGlass = new THREE.MeshBasicMaterial({ color: new THREE.Color(ARC).lerp(new THREE.Color('#FFF4D6'), 0.35).multiplyScalar(1.7), toneMapped: false });

// ------------------------------------------------------------------ the Capitol's kit
const IRON = '#26272B';
const IRON2 = '#34353A';

/**
 * An iron lamp post at `at`, its lantern reaching out toward `yaw`. Adds the iron to `iron`, the glass to
 * `glass`, and returns where the lantern burns (for its halo).
 */
export const lampPost = (iron: Baker, glass: Baker, at: V3, yaw = 0, h = 4.6): V3 => {
  const P = place(at, yaw);
  iron.cyl([0, 0.25, 0], 0.15, 0.2, 0.5, IRON, 8, P);
  iron.cyl([0, 0.5 + (h - 0.5) / 2, 0], 0.05, 0.075, h - 0.5, IRON, 8, P);
  iron.cyl([0, 1.05, 0], 0.095, 0.095, 0.08, IRON2, 8, P);
  iron.cyl([0, h - 0.15, 0], 0.09, 0.09, 0.08, IRON2, 8, P);
  // The bracket: a bar out from the top, a brace under it, the lantern hung from its end.
  iron.box([0, h - 0.05, 0.36], [0.05, 0.05, 0.72], IRON, undefined, P);
  iron.rod([0, h - 0.55, 0.02], [0, h - 0.08, 0.5], 0.018, IRON, 4, P);
  const L: V3 = [0, h - 0.42, 0.66];
  iron.box([L[0], L[1] + 0.21, L[2]], [0.34, 0.04, 0.34], IRON, undefined, P);
  iron.add(cylinder(0.02, 0.26, 4), [L[0], L[1] + 0.32, L[2]], IRON, [0, Math.PI / 4, 0], [1, 0.18, 1], P);
  iron.box([L[0], L[1] - 0.2, L[2]], [0.26, 0.04, 0.26], IRON, undefined, P);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) iron.box([L[0] + sx * 0.14, L[1], L[2] + sz * 0.14], [0.025, 0.42, 0.025], IRON, undefined, P);
  glass.box(L, [0.24, 0.36, 0.24], '#ffffff', undefined, P);
  return new THREE.Vector3(...L).applyMatrix4(P).toArray() as V3;
};

/** A horn loudspeaker at `at` aimed at `target`: driver can and flared horn. */
export const horn = (metal: Baker, at: V3, target: V3) => {
  const M = aim(at, target);
  metal.add(cylinder(0.09, 0.09, 8), [0, 0, -0.12], IRON, [Math.PI / 2, 0, 0], [1, 0.22, 1], M);
  metal.add(cylinder(0.33, 0.07, 10, true), [0, 0, 0.2], '#5A5B60', [Math.PI / 2, 0, 0], [1, 0.55, 1], M);
  metal.add(cylinder(0.34, 0.34, 10, true), [0, 0, 0.48], '#6A6B70', [Math.PI / 2, 0, 0], [1, 0.03, 1], M);
};

/** A loudspeaker pole: horns at the top aimed at `target`, a junction box, a conduit down the pole. */
export const speakerPole = (iron: Baker, metal: Baker, at: V3, target: V3, h = 6.8) => {
  const yaw = Math.atan2(target[0] - at[0], target[2] - at[2]);
  const P = place(at, yaw);
  iron.cyl([0, h / 2, 0], 0.07, 0.11, h, IRON, 8, P);
  iron.box([0, h - 0.3, 0], [1.1, 0.07, 0.07], IRON, undefined, P);
  iron.box([0, h - 1.05, -0.11], [0.26, 0.38, 0.14], '#3A3B40', undefined, P);
  iron.rod([0.06, 0.3, -0.08], [0.06, h - 1.2, -0.08], 0.016, '#1C1C20', 4, P);
  for (const sx of [-1, 1]) {
    const a = new THREE.Vector3(sx * 0.45, h - 0.12, 0.05).applyMatrix4(P).toArray() as V3;
    const t: V3 = [target[0] + sx * 6, target[1], target[2]];
    horn(metal, a, t);
  }
};

/** A broadcast camera on a fluid head, aimed at `target`, with a hood and viewfinder. */
export const broadcastCamera = (dark: Baker, at: V3, target: V3) => {
  const M = aim(at, target);
  dark.box([0, 0, 0], [0.3, 0.34, 0.62], '#2C2D32', undefined, M);
  dark.add(cylinder(0.105, 0.115, 10), [0, 0.01, 0.48], '#1A1A1E', [Math.PI / 2, 0, 0], [1, 0.36, 1], M);
  dark.box([0, 0.01, 0.72], [0.32, 0.27, 0.14], '#141417', undefined, M);
  dark.box([-0.2, 0.13, -0.12], [0.13, 0.12, 0.24], '#1E1E22', undefined, M);
  dark.box([0, 0.21, 0.02], [0.05, 0.07, 0.42], '#3A3B40', undefined, M);
  dark.box([0, -0.23, -0.02], [0.24, 0.12, 0.24], '#202024', undefined, M);
  dark.rod([0.08, -0.25, -0.1], [0.3, -0.42, -0.62], 0.016, '#3A3B40', 4, M);
};

/** A tripod under a camera head at `at` (its feet spread on the floor at y = `floor`). */
export const tripod = (dark: Baker, at: V3, floor: number, spread = 0.55) => {
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.4;
    dark.rod([at[0], at[1] - 0.3, at[2]], [at[0] + Math.cos(a) * spread, floor, at[2] + Math.sin(a) * spread], 0.02, '#2A2B30', 4);
  }
  dark.rod([at[0], at[1] - 0.3, at[2]], [at[0], at[1] - 0.05, at[2]], 0.04, '#2A2B30', 6);
};
