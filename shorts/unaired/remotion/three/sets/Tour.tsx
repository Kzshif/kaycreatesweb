// District 12's square in winter, TY18: the first stop of a Victory Tour. A plank stage built out in
// front of the Justice Building, snow on its lip, a lectern with one microphone; a small crowd in
// coats on trodden snow. Canon gives the tour its order (District 12 first, canon.md §4) and the
// district its coal; the square, the stage and the banners are ours. The banners carry the victor's
// district colour in one thin band; the lamps burn District 12's coal-fire orange.
//
// Layout, metres: the stage's front edge runs along x at z = 0, its deck at y = STAGE.h, the square
// toward +z. The lectern stands centre-right on the deck, its reading top sloping down toward the
// speaker.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash, fbm } from '../../kit/noise';
import { districtHex } from '../../kit/tokens';
import type { V3 } from '../Stage';
import { terrain } from '../terrain';
import { rows, type Extra } from '../figure/Crowd';

const LECTERN = { x: 0.6, z: -0.95, h: 0.97, w: 0.62, d: 0.42, slope: 0.18 };

export const STAGE = {
  h: 1.3,
  w: 7,
  d: 4.2,
  /** The lectern: x, z of its centre; h to the middle of its top; the top tilts by `slope`. */
  lectern: LECTERN,
  /** Where the speaker stands, behind the lectern (sized for a 165 cm speaker's hands to rest on its top). */
  spot: [LECTERN.x, 1.3, LECTERN.z - 0.47] as V3,
  facade: { z: -9.5, w: 34, h: 13 },
  /** The two lamp posts on the deck's front corners. */
  lamps: [-2.55, 2.55],
};

/** Height of the lectern's reading surface at depth z, world y. */
export const lecternTop = (z: number) => {
  const { h, z: zc, slope } = LECTERN;
  // The top is a 5 cm board centred 1 cm below h, tilted about x: higher toward the crowd.
  return STAGE.h + h - 0.01 + 0.025 * Math.cos(slope) + (z - (zc - 0.02)) * Math.sin(slope);
};

const mats = {
  snow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }),
  plank: new THREE.MeshStandardMaterial({ color: '#2E2924', roughness: 0.9 }),
  plankLit: new THREE.MeshStandardMaterial({ color: '#3A342D', roughness: 0.88 }),
  snowCap: new THREE.MeshStandardMaterial({ color: '#B9BBBD', roughness: 0.9 }),
  stone: new THREE.MeshStandardMaterial({ color: '#56565C', roughness: 0.92, flatShading: true }),
  stoneDark: new THREE.MeshStandardMaterial({ color: '#36363B', roughness: 0.95, flatShading: true }),
  window: new THREE.MeshStandardMaterial({ color: '#111113', roughness: 0.4, metalness: 0.3 }),
  lectern: new THREE.MeshStandardMaterial({ color: '#221F1C', roughness: 0.7 }),
  metal: new THREE.MeshStandardMaterial({ color: '#8E8F93', roughness: 0.35, metalness: 0.85 }),
  banner: new THREE.MeshStandardMaterial({ color: '#A9A397', roughness: 0.95, side: THREE.DoubleSide }),
  band: new THREE.MeshStandardMaterial({ color: districtHex('8'), emissive: new THREE.Color(districtHex('8')), emissiveIntensity: 0.25, roughness: 0.9, side: THREE.DoubleSide }),
  lamp: new THREE.MeshStandardMaterial({ color: districtHex('12'), emissive: new THREE.Color(districtHex('12')), emissiveIntensity: 1.25 }),
  post: new THREE.MeshStandardMaterial({ color: '#1E1E20', roughness: 0.6, metalness: 0.4 }),
  card: new THREE.MeshStandardMaterial({ color: '#D9D1BF', roughness: 0.9 }),
};

const Box: React.FC<{ p: V3; s: V3; m: THREE.Material; cast?: boolean; r?: V3 }> = ({ p, s, m, cast = true, r }) => (
  <mesh position={p} rotation={r} material={m} castShadow={cast} receiveShadow>
    <boxGeometry args={s} />
  </mesh>
);

/** Trodden snow: pale where it lies, grey where boots have packed it in front of the stage. */
const snowGround = () =>
  terrain({
    at: [0, 10],
    size: [90, 70],
    cell: 1.6,
    height: (x, z) => 0.04 * fbm(x * 0.3, z * 0.3, 5, 2),
    colour: (x, _y, z, _n, out) => {
      const trod = Math.max(0, 1 - Math.abs(x) / 9) * Math.max(0, Math.min(1, (z - 1) / 3)) * Math.max(0, 1 - (z - 14) / 6);
      const v = fbm(x * 0.12, z * 0.12, 8, 3);
      out.set('#A9ABAE').lerp(new THREE.Color('#5E5F62'), Math.min(1, Math.max(0, trod * 0.85 + (v - 0.5) * 0.4)));
    },
    seed: 21,
  });

/** The Justice Building's front: a stone mass, a row of pilasters, tall dark windows, a cornice. */
const Facade: React.FC = () => {
  const { z, w, h } = STAGE.facade;
  const bays = 9;
  return (
    <group>
      <Box p={[0, h / 2, z - 3]} s={[w, h, 6]} m={mats.stone} />
      <Box p={[0, h + 0.35, z - 0.2]} s={[w + 0.8, 0.7, 1.2]} m={mats.stoneDark} />
      <Box p={[0, h + 0.75, z - 0.25]} s={[w + 0.6, 0.12, 1.1]} m={mats.snowCap} cast={false} />
      {Array.from({ length: bays + 1 }, (_, i) => {
        const x = -w / 2 + 1.2 + (i * (w - 2.4)) / bays;
        return <Box key={`p${i}`} p={[x, h / 2, z + 0.15]} s={[0.7, h, 0.5]} m={mats.stoneDark} />;
      })}
      {Array.from({ length: bays }, (_, i) => {
        const x = -w / 2 + 1.2 + ((i + 0.5) * (w - 2.4)) / bays;
        return (
          <group key={`w${i}`}>
            <Box p={[x, h * 0.62, z + 0.02]} s={[1.3, 3.6, 0.1]} m={mats.window} cast={false} />
            <Box p={[x, h * 0.62 - 1.86, z + 0.12]} s={[1.6, 0.12, 0.3]} m={mats.snowCap} cast={false} />
            <Box p={[x, h * 0.25, z + 0.02]} s={[1.3, 2.4, 0.1]} m={mats.window} cast={false} />
          </group>
        );
      })}
      {/* Broad steps up to the doors, snow in their corners. */}
      {[0, 1, 2, 3].map((k) => (
        <Box key={`s${k}`} p={[0, 0.16 + k * 0.32, z + 2.6 - k * 0.55]} s={[14 - k * 1.2, 0.32, 0.6]} m={k % 2 ? mats.stone : mats.stoneDark} />
      ))}
    </group>
  );
};

/** The plank stage: deck, skirt, steps at stage left, snow along the front lip. */
const Deck: React.FC = () => {
  const { h, w, d } = STAGE;
  const planks = 14;
  return (
    <group>
      {Array.from({ length: planks }, (_, i) => (
        <Box key={i} p={[0, h - 0.03, -d + (i + 0.5) * (d / planks)]} s={[w, 0.06, d / planks - 0.012]} m={i % 3 === 0 ? mats.plankLit : mats.plank} />
      ))}
      <Box p={[0, h / 2 - 0.03, -d / 2]} s={[w - 0.1, h - 0.06, d - 0.1]} m={mats.stoneDark} />
      <Box p={[0, h + 0.015, -0.06]} s={[w, 0.05, 0.14]} m={mats.snowCap} cast={false} />
      {[0, 1, 2, 3].map((k) => (
        <Box key={`st${k}`} p={[-w / 2 - 0.55, (k + 0.5) * (h / 4), -1.2 - k * 0.32]} s={[1.1, h / 4, 0.32]} m={mats.plank} />
      ))}
    </group>
  );
};

/** The lectern and its single microphone on a goose-neck. */
const Lectern: React.FC = () => {
  const { x, z, h, w, d, slope } = LECTERN;
  const y0 = STAGE.h;
  const neck = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x - 0.12, y0 + h + 0.04, z + 0.1),
      new THREE.Vector3(x - 0.12, y0 + h + 0.2, z + 0.06),
      new THREE.Vector3(x - 0.07, y0 + h + 0.3, z - 0.1),
    ]);
    return new THREE.TubeGeometry(c, 16, 0.008, 6, false);
  }, [x, z, h, y0]);
  return (
    <group>
      <Box p={[x, y0 + h / 2 - 0.04, z]} s={[w * 0.86, h - 0.08, d * 0.8]} m={mats.lectern} />
      {/* The reading top: higher toward the crowd, so it slopes down to the speaker's hands. */}
      <Box p={[x, y0 + h - 0.01, z - 0.02]} s={[w, 0.05, d]} m={mats.lectern} r={[-slope, 0, 0]} />
      <Box p={[x, y0 + 0.03, z]} s={[w * 1.05, 0.06, d * 1.05]} m={mats.lectern} />
      <mesh geometry={neck} material={mats.metal} />
      <mesh material={mats.metal} position={[x - 0.07, y0 + h + 0.31, z - 0.12]} rotation={[1.2, 0, 0]}>
        <cylinderGeometry args={[0.022, 0.017, 0.07, 10]} />
      </mesh>
    </group>
  );
};

/** A speech card lying face down on the lectern top, where a right hand left it. */
export const LecternCard: React.FC<{ x: number; z: number; yaw?: number }> = ({ x, z, yaw = 0.12 }) => (
  <group position={[x, lecternTop(z) + 0.002, z]} rotation={[-LECTERN.slope, 0, 0]}>
    <mesh material={mats.card} rotation={[0, yaw, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.124, 0.003, 0.083]} />
    </mesh>
  </group>
);

/** Two tall banners either side of the doors: pale cloth, one band of the victor's colour. */
const Banners: React.FC<{ frame: number }> = ({ frame }) => (
  <group>
    {[-3.6, 3.6].map((x, i) => {
      const sway = Math.sin((frame / 30) * 0.7 + i * 1.3) * 0.03;
      return (
        <group key={i} position={[x, STAGE.facade.h - 1.2, STAGE.facade.z + 0.5]} rotation={[sway, 0, 0]}>
          <mesh material={mats.banner} position={[0, -3.6, 0]}>
            <planeGeometry args={[1.9, 7.2]} />
          </mesh>
          <mesh material={mats.band} position={[0, -6.4, 0.01]}>
            <planeGeometry args={[1.9, 0.32]} />
          </mesh>
        </group>
      );
    })}
  </group>
);

/** Iron lamp posts on the deck's front corners, burning low. */
const Lamps: React.FC = () => (
  <group>
    {STAGE.lamps.map((x, i) => (
      <group key={i} position={[x, STAGE.h, -0.35]}>
        <Box p={[0, 1.0, 0]} s={[0.08, 2.0, 0.08]} m={mats.post} />
        <Box p={[0, 2.02, 0]} s={[0.2, 0.04, 0.2]} m={mats.post} />
        <mesh material={mats.lamp} position={[0, 2.16, 0]}>
          <sphereGeometry args={[0.1, 12, 10]} />
        </mesh>
        <pointLight position={[0, 2.2, 0.15]} intensity={2.6} distance={6.5} decay={2} color={districtHex('12')} />
      </group>
    ))}
  </group>
);

/** The crowd: a couple of hundred in rows on the snow, facing the stage. Ash-dark coats, darker toward
 * the back, so the victor at the lectern is the only paper-white figure in the square. */
export const tourCrowd = (): Extra[] => {
  const front = rows({ at: [0, 0, 3.2], rows: 4, per: 16, dx: 0.74, dz: 0.92, facing: Math.PI, heightCm: [148, 188], seed: 612, jitter: 0.3, shadeBack: 0.35 });
  const back = rows({ at: [0, 0, 7.1], rows: 6, per: 22, dx: 0.8, dz: 0.95, facing: Math.PI, heightCm: [150, 190], seed: 613, jitter: 0.34, shadeBack: 0.15 });
  return [
    ...front.map((p) => ({ ...p, shade: Math.min(1, 0.5 + (p.shade ?? 0)) })),
    ...back.map((p) => ({ ...p, shade: Math.min(1, 0.85 + (p.shade ?? 0)) })),
  ].map((p, id) => ({ ...p, id }));
};

export const TourSquare: React.FC<{ frame: number }> = ({ frame }) => {
  const ground = useMemo(snowGround, []);
  return (
    <group>
      <mesh geometry={ground} material={mats.snow} receiveShadow />
      <Facade />
      <Banners frame={frame} />
      <Deck />
      <Lectern />
      <Lamps />
      {/* Low roofs of the town either side of the square, snow on their ridges. */}
      {[-1, 1].map((s) =>
        Array.from({ length: 5 }, (_, i) => {
          const x = s * (19 + i * 0.3);
          const z = -4 + i * 6.5;
          const hh = 4.5 + hash(s, i, 3) * 2.5;
          return (
            <group key={`${s}.${i}`}>
              <Box p={[x, hh / 2, z]} s={[6, hh, 5.6]} m={mats.stoneDark} />
              <Box p={[x, hh + 0.06, z]} s={[6.2, 0.14, 5.8]} m={mats.snowCap} cast={false} />
            </group>
          );
        }),
      )}
    </group>
  );
};
