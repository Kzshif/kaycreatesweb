// The reaping square, District 5: flagstones in front of the Justice Building, a temporary stage
// with the two glass balls (girls' names on the left, boys' on the right), and roped pens for every
// age from 18 at the front to 12 at the back, girls one side of the aisle, boys the other. Canon
// fixes only the square, the Justice Building, the balls and the drawing (canon.md §5); the rest is
// ours: a power town's square, plain and civic.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { V3 } from '../Stage';
import { terrain } from '../terrain';
import { fbm, hash } from '../../kit/noise';
import { rows, type Extra } from '../figure/Crowd';

// ------------------------------------------------------------------ layout, in metres
/** Where everything in the square sits. z runs from the stage (negative) back to the onlookers. */
export const SQUARE = {
  building: { z: -34, w: 38, h: 15, d: 12 },
  stage: { z: -19.5, w: 16, h: 1.5, d: 6 },
  aisle: 2.6, // between girls (x < 0) and boys (x > 0)
  pen: { w: 11, d: 3.3, first: -14.5 }, // the 18s start here; each younger age is one pen further back
  ages: [18, 17, 16, 15, 14, 13, 12],
  onlookers: 12.5, // the families stand behind the 12s, from this z
};

/** The girls' ball is at -x (as the crowd sees it), the boys' at +x. Centre height above the square. */
export const BALL = { x: 3.4, z: -18.9, y: 1.5 + 0.4 + 0.45, r: 0.45 };
/** The microphone head, centre front of the stage. */
export const MIC = { x: 0, z: -17.9, y: 1.5 + 1.52 };
/** The rope that keeps the families back, just in front of them. */
export const ROPE_Z = 11.9;

/** The z of the front of an age's pen. */
export const penZ = (age: number) => SQUARE.pen.first + SQUARE.ages.indexOf(age) * SQUARE.pen.d;
/** Typical heights (cm) at each age: [min, max], girls and boys together. */
const HEIGHTS: Record<number, [number, number]> = { 12: [140, 156], 13: [145, 162], 14: [149, 168], 15: [152, 173], 16: [154, 178], 17: [156, 182], 18: [157, 184] };

// ------------------------------------------------------------------ the people
/** Every child in the pens, every onlooker behind them, and the Peacekeepers. Seeded, so it never changes. */
export const squareCrowd = (o: { skip?: (p: Extra) => boolean } = {}) => {
  const kids: Extra[] = [];
  SQUARE.ages.forEach((age, i) => {
    for (const side of [-1, 1]) {
      const cx = side * (SQUARE.aisle / 2 + SQUARE.pen.w / 2);
      kids.push(
        ...rows({ at: [cx, 0, penZ(age) + 0.6], rows: 3, per: 12, dx: 0.82, dz: 0.95, facing: Math.PI, heightCm: HEIGHTS[age], seed: 100 + i * 2 + (side > 0 ? 1 : 0), jitter: 0.12, shadeBack: 0 }),
      );
    }
  });
  const families = rows({ at: [0, 0, SQUARE.onlookers + 0.8], rows: 4, per: 34, dx: 0.78, dz: 0.9, facing: Math.PI, heightCm: [150, 188], seed: 300, jitter: 0.26, shadeBack: 0.5 });
  // Peacekeepers: a straight line in front of the stage facing the crowd, and a file down each side.
  const keepers: Extra[] = [
    ...rows({ at: [0, 0, SQUARE.stage.z + SQUARE.stage.d / 2 + 1.6], rows: 1, per: 12, dx: 1.6, dz: 1, facing: 0, heightCm: [180, 186], seed: 400, jitter: 0.02 }),
    ...[-1, 1].flatMap((s) =>
      Array.from({ length: 6 }, (_, k): Extra => ({ at: [s * (SQUARE.aisle / 2 + SQUARE.pen.w + 1.4), 0, SQUARE.pen.first + k * 4.2], facing: -s * Math.PI / 2, heightCm: 182 + hash(400, k, s) * 4 })),
    ),
  ];
  const skip = o.skip ?? (() => false);
  // Ids first, so a person looks the same in every shot, whoever else is left out of it.
  const ided = (list: Extra[]) => list.map((p, id) => ({ ...p, id }));
  return { kids: ided(kids).filter((p) => !skip(p)), families: ided(families).filter((p) => !skip(p)), keepers: ided(keepers) };
};

// ------------------------------------------------------------------ materials
const mats = {
  stone: new THREE.MeshStandardMaterial({ color: '#8C8A85', roughness: 0.92 }),
  stoneDark: new THREE.MeshStandardMaterial({ color: '#5C5B58', roughness: 0.95 }),
  void: new THREE.MeshStandardMaterial({ color: '#141416', roughness: 1 }),
  wood: new THREE.MeshStandardMaterial({ color: '#3B332C', roughness: 0.8 }),
  cloth: new THREE.MeshStandardMaterial({ color: '#232327', roughness: 1, side: THREE.DoubleSide }),
  seal: new THREE.MeshStandardMaterial({ color: '#CFC5AE', roughness: 0.7, side: THREE.DoubleSide }),
  rope: new THREE.MeshStandardMaterial({ color: '#77736A', roughness: 1 }),
  post: new THREE.MeshStandardMaterial({ color: '#2E2E33', roughness: 0.6, metalness: 0.4 }),
  glass: new THREE.MeshStandardMaterial({ color: '#DDE3E6', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.22, envMapIntensity: 2.2, depthWrite: false }),
  rim: new THREE.MeshStandardMaterial({ color: '#B8B2A2', roughness: 0.3, metalness: 0.8 }),
  slip: new THREE.MeshStandardMaterial({ color: '#EAE3D2', roughness: 0.8, emissive: new THREE.Color('#EAE3D2'), emissiveIntensity: 0.15 }),
  mic: new THREE.MeshStandardMaterial({ color: '#1E1E22', roughness: 0.4, metalness: 0.6 }),
};

const Box: React.FC<{ p: V3; s: V3; m: THREE.Material; cast?: boolean }> = ({ p, s, m, cast = true }) => (
  <mesh position={p} material={m} castShadow={cast} receiveShadow>
    <boxGeometry args={s} />
  </mesh>
);

// ------------------------------------------------------------------ flagstones
const pavement = (seed: number) =>
  terrain({
    at: [0, -6],
    size: [120, 110],
    cell: 1.35,
    seed,
    jitter: 0.26,
    height: (x, z) => 0.02 * fbm(x * 0.4, z * 0.4, seed),
    colour: (x, _y, z, _n, out) => {
      // Each stone its own tone; worn paler along the walking lines, darker at the edges of the square.
      const stone = 0.8 + hash(Math.floor(x / 1.35), Math.floor(z / 1.35), seed) * 0.3;
      const worn = 1 + 0.08 * Math.exp(-(x * x) / 30);
      out.setRGB(0.42 * stone * worn, 0.41 * stone * worn, 0.39 * stone * worn);
    },
  });

// ------------------------------------------------------------------ the Justice Building
const JusticeBuilding: React.FC = () => {
  const { z, w, h, d } = SQUARE.building;
  const front = z + d / 2;
  const cols = 8;
  const colH = h - 4.2;
  const pediment = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-w * 0.3, 0);
    s.lineTo(w * 0.3, 0);
    s.lineTo(0, 3.6);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: false });
    g.translate(0, 0, -1.2);
    return g;
  }, [w]);
  return (
    <group>
      {/* Plinth and three broad steps down to the square. */}
      <Box p={[0, 0.6, z + 1]} s={[w + 6, 1.2, d + 6]} m={mats.stone} />
      {[0, 1, 2].map((k) => (
        <Box key={k} p={[0, (k + 1) * 0.15, z + 1 + (d + 6) / 2 + 0.25 + (2 - k) * 0.5]} s={[w * 0.6, (k + 1) * 0.3, 0.5]} m={mats.stone} />
      ))}
      {/* The block itself, a little behind the colonnade. */}
      <Box p={[0, 1.2 + h / 2, z - 0.5]} s={[w, h, d - 1]} m={mats.stone} />
      {/* Tall dark windows in two storeys, and the doors. */}
      {Array.from({ length: 9 }, (_, i) => i).filter((i) => i !== 4).flatMap((i) =>
        [0, 1].map((r) => <Box key={`${i}-${r}`} p={[(i - 4) * 3.9, 3.9 + r * 5.2, front - 1.0]} s={[1.5, 3.4, 0.2]} m={mats.void} cast={false} />),
      )}
      <Box p={[0, 3.6, front - 1.0]} s={[3.2, 4.8, 0.2]} m={mats.void} cast={false} />
      {/* The colonnade and its beam. */}
      {Array.from({ length: cols }, (_, i) => (
        <mesh key={i} position={[(i - (cols - 1) / 2) * (w * 0.8 / (cols - 1)), 1.2 + colH / 2, front + 0.8]} material={mats.stone} castShadow receiveShadow>
          <cylinderGeometry args={[0.5, 0.58, colH, 14]} />
        </mesh>
      ))}
      <Box p={[0, 1.2 + colH + 0.8, front + 0.6]} s={[w * 0.86, 1.6, 2.6]} m={mats.stone} />
      <mesh geometry={pediment} material={mats.stone} position={[0, 1.2 + colH + 1.6, front + 0.6]} castShadow receiveShadow />
      {/* Two long banners between the columns, each with a plain paper seal: never any real emblem. */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (w * 0.8 / (cols - 1)) * 1.5, 1.2 + colH * 0.55, front + 1.45]}>
          <Box p={[0, 0, 0]} s={[2.2, colH * 0.82, 0.04]} m={mats.cloth} />
          <mesh position={[0, colH * 0.18, 0.03]} material={mats.seal}>
            <ringGeometry args={[0.45, 0.62, 32]} />
          </mesh>
          <mesh position={[0, colH * 0.18, 0.03]} material={mats.seal}>
            <circleGeometry args={[0.28, 24]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// ------------------------------------------------------------------ the stage and the two balls
/** One glass ball on its stand, holding paper slips. The opening is at chest height, so the escort
 *  reaches over and down into it, the way a hand goes into a jar. */
const ReapingBall: React.FC<{ at: V3; seed: number }> = ({ at, seed }) => {
  const slips = useRef<THREE.InstancedMesh>(null);
  const n = 80;
  const R = BALL.r;
  const stand = BALL.y - SQUARE.stage.h - R;
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (let i = 0; i < n; i++) {
      // Piled in the lower half of the ball.
      const a = hash(seed, i, 1) * Math.PI * 2;
      const r = Math.sqrt(hash(seed, i, 2)) * R * 0.8;
      const y = -R * 0.83 + Math.pow(hash(seed, i, 3), 1.6) * R * 0.7 + (R * 0.8 - r) * 0.3;
      e.set(hash(seed, i, 4) * 6, hash(seed, i, 5) * 6, hash(seed, i, 6) * 6);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), q, new THREE.Vector3(0.08, 0.004, 0.045));
      slips.current!.setMatrixAt(i, m);
    }
    slips.current!.instanceMatrix.needsUpdate = true;
  }, [seed]);
  return (
    <group position={at}>
      <mesh position={[0, stand / 2, 0]} material={mats.post} castShadow>
        <cylinderGeometry args={[0.05, 0.15, stand, 10]} />
      </mesh>
      <group position={[0, stand + R, 0]}>
        <instancedMesh ref={slips} args={[undefined, undefined, n]} material={mats.slip}>
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
        <mesh material={mats.glass}>
          <sphereGeometry args={[R, 32, 20]} />
        </mesh>
        <mesh material={mats.rim} position={[0, R * 0.96, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[R * 0.3, 0.022, 8, 24]} />
        </mesh>
        <mesh material={mats.rim} position={[0, -R, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[R * 0.36, 0.03, 8, 24]} />
        </mesh>
      </group>
    </group>
  );
};

const ReapingStage: React.FC = () => {
  const { z, w, h, d } = SQUARE.stage;
  return (
    <group position={[0, 0, z]}>
      <Box p={[0, h / 2, 0]} s={[w, h, d]} m={mats.wood} />
      <Box p={[0, h * 0.42, d / 2 + 0.02]} s={[w, h * 0.84, 0.04]} m={mats.cloth} cast={false} />
      {[0, 1, 2, 3].map((k) => (
        <Box key={k} p={[w / 2 + 0.6, (k + 0.5) * (h / 4), -d / 2 + 1 + (3 - k) * 0.55]} s={[1.2, (k + 1) * (h / 4), 0.55]} m={mats.wood} />
      ))}
      {/* Girls' names on the left (as the crowd sees it), boys' on the right. */}
      <ReapingBall at={[-3.4, h, 0.6]} seed={11} />
      <ReapingBall at={[3.4, h, 0.6]} seed={12} />
      {/* A microphone on a stand, centre front; chairs for the officials behind. */}
      <mesh position={[0, h + 0.75, 1.6]} material={mats.mic}>
        <cylinderGeometry args={[0.018, 0.018, 1.5, 6]} />
      </mesh>
      <mesh position={[0, h + 1.52, 1.62]} material={mats.mic}>
        <sphereGeometry args={[0.05, 10, 8]} />
      </mesh>
      {[-4.5, -1.5, 1.5, 4.5].map((x) => (
        <group key={x} position={[x, h, -2.1]}>
          <Box p={[0, 0.45, 0]} s={[0.5, 0.06, 0.5]} m={mats.wood} />
          <Box p={[0, 0.8, -0.24]} s={[0.5, 0.7, 0.05]} m={mats.wood} />
          {[-0.21, 0.21].flatMap((a) => [-0.21, 0.21].map((b) => <Box key={`${a}${b}`} p={[a, 0.22, b]} s={[0.04, 0.44, 0.04]} m={mats.wood} cast={false} />))}
        </group>
      ))}
    </group>
  );
};

// ------------------------------------------------------------------ the pens
/** Posts every few metres and a sagging rope at waist height round each age's pen. */
const Pens: React.FC = () => {
  const geo = useMemo(() => {
    const ropes: THREE.BufferGeometry[] = [];
    const posts: V3[] = [];
    const run = (a: V3, b: V3) => {
      const mid = new THREE.Vector3((a[0] + b[0]) / 2, 0.82, (a[2] + b[2]) / 2);
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a[0], 0.95, a[2]), mid, new THREE.Vector3(b[0], 0.95, b[2]));
      ropes.push(new THREE.TubeGeometry(c, 10, 0.018, 5, false));
    };
    const { w, d } = SQUARE.pen;
    const n = SQUARE.ages.length;
    for (const side of [-1, 1]) {
      const x0 = side * (SQUARE.aisle / 2);
      const x1 = side * (SQUARE.aisle / 2 + w);
      for (let i = 0; i <= n; i++) {
        const z = SQUARE.pen.first + i * d;
        // A rope across between each pair of ages, posts at the ends and every 3.7 m.
        const steps = 3;
        for (let k = 0; k < steps; k++) {
          const xa = x0 + ((x1 - x0) * k) / steps;
          const xb = x0 + ((x1 - x0) * (k + 1)) / steps;
          run([xa, 0, z], [xb, 0, z]);
          posts.push([xa, 0, z]);
        }
        posts.push([x1, 0, z]);
        if (i < n) {
          run([x0, 0, z], [x0, 0, z + d]);
          run([x1, 0, z], [x1, 0, z + d]);
        }
      }
    }
    // The families' rope, across both sides of the aisle, just in front of the onlookers.
    const xr = SQUARE.aisle / 2 + w;
    for (let k = 0; k < 8; k++) {
      const xa = -xr + (2 * xr * k) / 8;
      const xb = -xr + (2 * xr * (k + 1)) / 8;
      run([xa, 0, ROPE_Z], [xb, 0, ROPE_Z]);
      posts.push([xa, 0, ROPE_Z]);
    }
    posts.push([xr, 0, ROPE_Z]);
    const merged = mergeTubes(ropes);
    return { merged, posts };
  }, []);
  return (
    <>
      <mesh geometry={geo.merged} material={mats.rope} castShadow />
      {geo.posts.map((p, i) => (
        <mesh key={i} position={[p[0], 0.5, p[2]]} material={mats.post} castShadow>
          <cylinderGeometry args={[0.035, 0.05, 1.0, 6]} />
        </mesh>
      ))}
    </>
  );
};

/** Join tube geometries into one, so a few hundred rope spans are a single draw. */
const mergeTubes = (gs: THREE.BufferGeometry[]) => {
  let total = 0;
  let totalIdx = 0;
  for (const g of gs) {
    total += g.attributes.position.count;
    totalIdx += g.index!.count;
  }
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const idx = new Uint32Array(totalIdx);
  let v = 0;
  let k = 0;
  for (const g of gs) {
    pos.set(g.attributes.position.array as Float32Array, v * 3);
    nor.set(g.attributes.normal.array as Float32Array, v * 3);
    const gi = g.index!.array;
    for (let i = 0; i < gi.length; i++) idx[k + i] = gi[i] + v;
    v += g.attributes.position.count;
    k += gi.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
};

// ------------------------------------------------------------------ the square
const PAVE = pavement(23);
const paveMat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.9, flatShading: true });

const groundMat = new THREE.MeshStandardMaterial({ color: '#303236', roughness: 1 });

/** The whole square, without its people. Open ground runs out under the fog to the ridge. */
export const ReapingSquare: React.FC = () => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} material={groundMat} receiveShadow>
      <circleGeometry args={[420, 48]} />
    </mesh>
    <mesh geometry={PAVE} material={paveMat} receiveShadow />
    <JusticeBuilding />
    <ReapingStage />
    <Pens />
  </group>
);
