// The Stair: the 23rd arena. An abandoned granite quarry in the mountains, ten terraces stepping
// down its walls (T1 is the rim ledge, T10 the floor), flooded and drained one terrace a day.
// The gantry crane stands on the far wall with its arm over the water; tunnels at T3, T6 and T9.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hew } from '../fx';
import { rippleNormals } from '../env';
import { inRRect, mountains, terrain } from '../terrain';
import { fbm, hash, stream } from '../../kit/noise';

/** Size of the bowl, metres. The terraces are numbered from the rim. */
export const STAIR = {
  halfX: 62, // rim half-width (x)
  halfZ: 52, // rim half-depth (z)
  step: 3.8, // terrace height: benches lower than they are deep, so the stair reads from the rim
  ledge: 4.4, // terrace depth
  terraces: 10,
  margin: 80, // ground beyond the rim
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
/** Points round a rounded rectangle, with the straight runs cut every `step` metres so hewing can facet them. */
const ring = (hx: number, hz: number, r: number, seg: number, step: number): THREE.Vector2[] => {
  const corners = rrect(hx, hz, r, seg).getPoints();
  if (!(step > 0)) return corners;
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    out.push(a);
    const n = Math.floor(a.distanceTo(b) / step);
    for (let k = 1; k < n; k++) out.push(a.clone().lerp(b, k / n));
  }
  return out;
};

const LEDGE = new THREE.Color('#8E8D8A'); // dusty granite on the flat
const WALL = new THREE.Color('#5F6065'); // the cut faces
/**
 * Paints each facet: ledges pale with dust, walls darker with vertical water stains and grime that
 * thickens toward the foot of each step; `wet` (0..1) darkens terraces the water left most recently.
 */
const paint = (g: THREE.BufferGeometry, top: number, seed: number, wet: number) => {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const out = new THREE.Color();
  for (let i = 0; i + 2 < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    const cx = (a.x + b.x + c.x) / 3;
    const cy = (a.y + b.y + c.y) / 3;
    const cz = (a.z + b.z + c.z) / 3;
    let v: number;
    if (Math.abs(n.y) > 0.55) {
      out.copy(LEDGE);
      v = 0.86 + fbm(cx * 0.21, cz * 0.21, seed + 3, 2) * 0.28;
    } else {
      out.copy(WALL);
      const streak = fbm((cx + cz) * 0.55, 0.5, seed + 11, 2);
      const down = Math.min(1, Math.max(0, (top - cy) / STAIR.step));
      v = (0.78 + streak * 0.42) * (1 - 0.22 * down);
    }
    v *= 1 - 0.32 * wet;
    out.multiplyScalar(v);
    for (let k = 0; k < 3; k++) {
      col[(i + k) * 3] = out.r;
      col[(i + k) * 3 + 1] = out.g;
      col[(i + k) * 3 + 2] = out.b;
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
};

/** One slab of the stair: ground out to the margin, with a hole the size of the terrace below. */
const slab = (n: number, seed: number, wet: number, margin: number = STAIR.margin) => {
  const hx = STAIR.halfX + margin;
  const hz = STAIR.halfZ + margin;
  const outer = rrect(hx, hz, 10, 2);
  const i = inset(n);
  const hx0 = STAIR.halfX - i;
  const hz0 = STAIR.halfZ - i;
  outer.holes.push(new THREE.Path(ring(hx0, hz0, Math.min(16 - n * 0.8, Math.min(hx0, hz0) * 0.7), 4, 2.4)));
  const g = new THREE.ExtrudeGeometry(outer, { depth: STAIR.step, steps: 2, bevelEnabled: false, curveSegments: 3 });
  g.rotateX(Math.PI / 2); // extrude downward from y = 0
  g.translate(0, terraceY(n), 0);
  hew(g, 0.62, seed + n, false);
  return paint(g, terraceY(n), seed + n, wet);
};

const floor = (seed: number) => {
  const i = inset(STAIR.terraces);
  const g = new THREE.ExtrudeGeometry(rrect(STAIR.halfX - i + 1, STAIR.halfZ - i + 1, 5, 3), { depth: 2, bevelEnabled: false, curveSegments: 3 });
  g.rotateX(Math.PI / 2);
  g.translate(0, terraceY(STAIR.terraces) - STAIR.step, 0);
  hew(g, 0.4, seed);
  return paint(g, terraceY(STAIR.terraces) - STAIR.step, seed, 1);
};

/** A point on the perimeter of a rounded rectangle, by arc fraction t in [0, 1). */
const onRing = (pts: THREE.Vector2[], t: number) => {
  const segs = pts.map((p, i) => p.distanceTo(pts[(i + 1) % pts.length]));
  const total = segs.reduce((a, b) => a + b, 0);
  let d = (((t % 1) + 1) % 1) * total;
  for (let i = 0; i < pts.length; i++) {
    if (d <= segs[i]) return pts[i].clone().lerp(pts[(i + 1) % pts.length], d / Math.max(segs[i], 1e-6));
    d -= segs[i];
  }
  return pts[0].clone();
};

/**
 * The open ground round the rim: thin soil over granite, rising gently away from the edge toward the
 * mountainside, in metre-scale facets. Lies a hair above the T1 slab, whose top it hides.
 */
const RIM_R1 = Math.min(16 - 0.8, Math.min(STAIR.halfX - STAIR.ledge, STAIR.halfZ - STAIR.ledge) * 0.7);
/** Inside the bowl's opening at the rim, grown outward by `grow` metres. */
const inBowl = (x: number, z: number, grow = 0) => inRRect(x, z, STAIR.halfX - STAIR.ledge + grow, STAIR.halfZ - STAIR.ledge + grow, RIM_R1 + grow);
/** The rim ground's height: flat for 2.5 m back from the lip, then rising gently toward the mountainside. */
const rimHeight = (x: number, z: number, seed: number) => {
  if (inBowl(x, z, 2.5)) return 0.03; // keep the lip flat
  const away = Math.max(0, Math.hypot(Math.max(0, Math.abs(x) - STAIR.halfX), Math.max(0, Math.abs(z) - STAIR.halfZ)));
  return 0.03 + fbm(x * 0.06, z * 0.06, seed + 2, 3) * 0.5 + Math.pow(away / 40, 1.6) * 6;
};

const rimGround = (seed: number, margin = 60) => {
  const W = (STAIR.halfX + margin) * 2;
  const D = (STAIR.halfZ + margin) * 2;
  const soil = new THREE.Color('#7A7975');
  const scrub = new THREE.Color('#4D4F4B');
  return terrain({
    size: [W, D],
    cell: 1.6,
    seed: seed + 31,
    keep: (x, z) => !inBowl(x, z),
    height: (x, z) => rimHeight(x, z, seed),
    colour: (x, _y, z, n, out) => {
      const patch = fbm(x * 0.045 + 3, z * 0.045, seed + 8, 3);
      const grain = 0.88 + fbm(x * 0.4, z * 0.4, seed + 5, 2) * 0.24;
      out.copy(soil).lerp(scrub, Math.max(0, Math.min(1, (patch - 0.5) * 2.4)));
      out.multiplyScalar(grain * (0.8 + 0.2 * n.y));
    },
  });
};

const solidCache = new Map<number, THREE.Mesh[]>();
/** The hewn stone of every terrace and the floor, as meshes to cast rays at (built once per seed). */
const solidOf = (seed: number) => {
  let solid = solidCache.get(seed);
  if (!solid) {
    const both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    solid = [...Array.from({ length: STAIR.terraces }, (_, i) => slab(i + 1, seed, 0)), floor(seed)].map((g) => new THREE.Mesh(g, both));
    for (const m of solid) m.updateMatrixWorld();
    solidCache.set(seed, solid);
  }
  return solid;
};
const DOWN = new THREE.Vector3(0, -1, 0);
const OUT = new THREE.Vector3(0, 0, 1);
/**
 * The height of the stone underfoot at (x, z): the hewn top of whichever terrace is there, found with a
 * ray straight down, or the rim ground beyond the lip. Hewing raises or sinks each terrace by up to
 * 0.3 m and moves its lip by up to 0.6 m, so feet are put on the rock with this, not on terraceY.
 */
export const groundAt = (x: number, z: number, seed = 23): number => {
  const hit = new THREE.Raycaster(new THREE.Vector3(x, 12, z), DOWN, 0, 80).intersectObjects(solidOf(seed), false)[0];
  const stone = hit ? hit.point.y : terraceY(STAIR.terraces) - STAIR.step;
  return inBowl(x, z) ? stone : Math.max(stone, rimHeight(x, z, seed));
};

/**
 * Where the near wall's face is at height y: the z at which a level ray from the middle of the bowl,
 * heading for the near rim (+z), first meets stone. Hewing pushes a face in or out by up to 0.6 m
 * between its corners, so a body climbing out of the water is kept clear of the rock with this.
 */
export const faceZ = (x: number, y: number, seed = 23): number => {
  const hit = new THREE.Raycaster(new THREE.Vector3(x, y, 0), OUT, 0, 80).intersectObjects(solidOf(seed), false)[0];
  return hit ? hit.point.z : STAIR.halfZ;
};

const lipCache = new Map<string, number>();
/**
 * Where terrace n's lip is, as a distance along the bowl's near side (+z) at x: the z at which the
 * stone drops away to the terrace below. Searched against the hewn rock, so it is exact to a few mm.
 */
export const lipZ = (n: number, x: number, seed = 23): number => {
  const key = `${n}:${x.toFixed(3)}:${seed}`;
  const known = lipCache.get(key);
  if (known !== undefined) return known;
  const top = terraceY(n);
  let a = STAIR.halfZ - inset(n) - 1.6; // below the lip: the terrace under it
  let b = STAIR.halfZ - inset(n) + 1.6; // on the terrace
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2;
    if (groundAt(x, m, seed) > top - STAIR.step / 2) b = m;
    else a = m;
  }
  lipCache.set(key, b);
  return b;
};

const STONE = (() => {
  const g = new THREE.IcosahedronGeometry(1, 0);
  return hew(g, 0.22, 5, false);
})();

/**
 * Fallen stone: heaped at the foot of each wall and scattered toward the ledge's lip, plus a thin
 * scatter on the ground round the rim. One instanced mesh for the whole quarry.
 */
/** The T3 tunnel's mouth in the far wall of terrace 4 (scenes/stair23 MOUTH): its x, and the apron of
 * ledge in front of it that is kept clear of stone, so whoever waits just inside it can be seen. */
export const T4_MOUTH_X = 22;
const clearOfMouth = (n: number, x: number, z: number) => {
  const foot = -(STAIR.halfZ - 3 * STAIR.ledge);
  return !(n === 4 && Math.abs(x - T4_MOUTH_X) < 2.0 && z > foot - 1.2 && z < foot + 2.8);
};

const Rubble: React.FC<{ above: number; seed: number; mat: THREE.Material }> = ({ above, seed, mat }) => {
  const mesh = useMemo(() => {
    const r = stream(seed + 404);
    const items: { p: THREE.Vector3; s: THREE.Vector3; q: THREE.Quaternion; c: number }[] = [];
    // Every stone draws its numbers even when it is left out, so the rest lie exactly where they did.
    const add = (x: number, y: number, z: number, size: number, keep = true) => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 6.3, r() * 3));
      const item = { p: new THREE.Vector3(x, y + size * 0.35, z), s: new THREE.Vector3(size, size * (0.5 + r() * 0.3), size * (0.8 + r() * 0.4)), q, c: 0.92 + r() * 0.35 };
      if (keep) items.push(item);
    };
    for (let n = 1; n <= STAIR.terraces; n++) {
      const y = terraceY(n);
      if (y < above) break;
      const k = n * STAIR.ledge;
      const per = 2 * (STAIR.halfX + STAIR.halfZ - 2 * k) * 2;
      const count = Math.round(per * 0.55);
      for (let i = 0; i < count; i++) {
        // Distance out from the lip toward the wall foot; most stone lies near the foot.
        const d = STAIR.ledge * (0.35 + 0.6 * Math.sqrt(r())) - 0.2;
        const hx = STAIR.halfX - k + d;
        const hz = STAIR.halfZ - k + d;
        const pts = ring(hx, hz, Math.min(16 - n * 0.8, Math.min(hx, hz) * 0.7) + d * 0.5, 4, 0);
        const p = onRing(pts, r());
        const big = r() < 0.08;
        add(p.x, y, p.y, big ? 0.6 + r() * 0.5 : 0.12 + r() * 0.3, clearOfMouth(n, p.x, p.y));
      }
    }
    // Round the rim, on the open ground.
    for (let i = 0; i < 520; i++) {
      const d = 0.5 + Math.pow(r(), 1.6) * 16;
      const hx = STAIR.halfX + d;
      const hz = STAIR.halfZ + d;
      const p = onRing(ring(hx, hz, 16 + d, 4, 0), r());
      add(p.x, 0.03, p.y, r() < 0.03 ? 0.4 + r() * 0.4 : 0.08 + r() * 0.22);
    }
    const im = new THREE.InstancedMesh(STONE, mat, items.length);
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    items.forEach((it, i) => {
      m.compose(it.p, it.q, it.s);
      im.setMatrixAt(i, m);
      im.setColorAt(i, col.copy(LEDGE).multiplyScalar(it.c));
    });
    im.castShadow = true;
    im.receiveShadow = true;
    im.instanceMatrix.needsUpdate = true;
    return im;
  }, [above, seed, mat]);
  return <primitive object={mesh} />;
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
  beam(new THREE.Vector3(0, H, arm - 1), new THREE.Vector3(0, H - 6, arm - 1), 0.05);
  parts.push(
    <mesh key={k++} position={[0, H - 6.4, arm - 1]} material={mat} castShadow>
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
  /** The Gamemakers' table model: no mountain range, no ladder, and the ground cut off at MODEL_MARGIN. */
  model?: boolean;
  /** The water's height, for the drop as it happens; waterBelow still sets what is wet and what is shown. */
  waterAt?: number;
};
/** How much ground the table model keeps beyond the rim, metres (at full scale). */
export const MODEL_MARGIN = 16;

export const Quarry: React.FC<QuarryProps> = ({ waterBelow, frame, seed = 23, crates = [], model = false, waterAt }) => {
  const rock = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: 0.95, flatShading: true }), []);
  const wetRock = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: 0.6, metalness: 0.05, flatShading: true }), []);
  const iron = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2E2E33', roughness: 0.7, metalness: 0.4 }), []);
  const stoneMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.95, flatShading: true }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4A4540', roughness: 0.9, flatShading: true }), []);
  // Terraces the water left today are still dark with it; those it left yesterday have begun to dry.
  const wetness = (n: number) => (waterBelow <= 0 ? 1 : Math.max(0, Math.min(1, (n - (waterBelow - 2)) / 2)));
  const margin = model ? MODEL_MARGIN : undefined;
  const slabs = useMemo(() => Array.from({ length: STAIR.terraces }, (_, i) => slab(i + 1, seed, wetness(i + 1), margin)), [seed, waterBelow, margin]);
  const water = useMemo(() => {
    // Dielectric, so Fresnel does the work: near water looks down into black, far water mirrors the sky.
    const m = new THREE.MeshStandardMaterial({ color: '#070A0B', roughness: 0.07, metalness: 0, envMapIntensity: 1.4, normalMap: rippleNormals(), normalScale: new THREE.Vector2(0.3, 0.3) });
    m.normalMap!.repeat.set(10, 8);
    return m;
  }, []);
  water.normalMap!.offset.set(frame * 0.0004, frame * 0.0002);
  const bed = useMemo(() => floor(seed), [seed]);
  const ground = useMemo(() => rimGround(seed, margin), [seed, margin]);
  const range = useMemo(() => (model ? null : mountains({ inner: 230, outer: 590, peak: 62, seed: seed + 3, cell: 20 })), [seed, model]);

  const restY = waterBelow <= 0 ? 0.3 : terraceY(waterBelow) - 0.6;
  const waterY = waterAt ?? restY;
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
        <mesh key={i} geometry={g} material={i + 1 >= waterBelow - 1 && waterBelow > 0 ? wetRock : rock} receiveShadow castShadow />
      ))}
      <mesh geometry={bed} material={wetRock} receiveShadow />
      <mesh geometry={ground} material={rock} receiveShadow />
      {range ? <mesh geometry={range} material={rock} /> : null}
      {tunnels}
      {crateMeshes}
      <Rubble above={restY} seed={seed} mat={stoneMat} />
      <Crane at={[-6, terraceY(4), -(STAIR.halfZ - inset(3) - STAIR.ledge * 0.55)]} mat={iron} />
      {/* The water: black-green, still, with the light lying on it. */}
      <mesh position={[0, waterY, 0]} rotation={[-Math.PI / 2, 0, 0]} material={water} receiveShadow>
        <planeGeometry args={[wx * 2, wz * 2]} />
      </mesh>
      {/* Rope ladders were how they came in: one still hangs from the rim on the near side. */}
      <group position={[STAIR.halfX * 0.3, terraceY(1), STAIR.halfZ - 0.4]} visible={!model}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} position={[0, -0.5 - i * 0.7, -0.1 - hash(i) * 0.05]} material={wood}>
            <boxGeometry args={[0.8, 0.06, 0.08]} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
