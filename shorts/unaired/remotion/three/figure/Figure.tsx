// A stick figure that lives in the 3D world: paper-white tubes that catch light and cast shadows,
// a head with brows and one mouth (never eyes), hair that reads at a glance, and the one object or garment that makes the
// silhouette readable at a glance, lit in the district colour. Breathing and weight shifts come
// from the frame number, so every render of a frame is identical.
import React, { useContext, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { getInputProps, useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { C, districtHex, mix } from '../../kit/tokens';
import { hash } from '../../kit/noise';
import { add, dot, layer, len, norm, Pose, qRot, scale, solve, sub, V, type Brows, type Mouth, type Skeleton } from './rig';
import { Speech, voiceAccent, voiceMouth } from './speech';
import { layerLife, life, reachArms, trail } from './rig';
import { HANGING, hairParts, look as getLook, type Hair as HairKind, type Kit, type Look } from './looks';
import { CameraPos } from '../Stage';

// Shared unit geometry: every tube and ball is one of these, scaled. No geometry is rebuilt per frame.
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false);
const BALL = new THREE.SphereGeometry(1, 20, 14);
const HEAD = new THREE.SphereGeometry(1, 48, 32);
const BOX = new THREE.BoxGeometry(1, 1, 1);

// Hair v3 shells, in units of the head radius (drawn inside a group scaled 1.06 tall, as the head is).
/** How far the full cap is tipped back: its edge runs from high on the forehead (0.8 rad up) over the
 * tops of the ears to the nape (0.8 rad down). */
const CAP_TIP = 0.8;
const CAP = new THREE.SphereGeometry(1.07, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2);
/**
 * Short hair reaches further down at the back than at the front: keep the cap's edge where it is over the
 * face, and run it `extra` radians lower towards the nape. Only the edge moves, over the same sphere, so
 * the normals stay exact. (Without it a boy seen from behind, or stooping away, showed a bare head under
 * a lid.)
 */
const deeperBack = (geo: THREE.SphereGeometry, extra: number) => {
  const { radius: r, thetaLength: len } = geo.parameters;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const th = Math.acos(Math.max(-1, Math.min(1, pos.getY(i) / r)));
    const phi = Math.atan2(pos.getX(i), pos.getZ(i)); // 0 at the face
    const th2 = th * (1 + (extra * (1 - Math.cos(phi))) / 2 / len);
    const [x, y, z] = [Math.sin(th2) * Math.sin(phi), Math.cos(th2), Math.sin(th2) * Math.cos(phi)];
    pos.setXYZ(i, r * x, r * y, r * z);
    nrm.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  nrm.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
};
/** The short cap stops above the ears at the front and runs down to the nape at the back; tipped so its
 * front edge is as high as the full cap's. */
const CAP_SHORT_TIP = 0.55;
const CAP_SHORT = deeperBack(new THREE.SphereGeometry(1.045, 36, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), Math.PI * 0.2);
/**
 * Hair that falls round the head, open round the face: a profile (radius, height) turned about the
 * vertical, leaving out `open` radians either side of the front; its top starts under the cap. So that it
 * reads as hair and not a shell: the ends fall lowest at the back and rise towards the face (`dip`), the
 * surface carries a soft ripple of locks that grows towards the ends, and the ends can flare (`flare`).
 */
const fall = (profile: [number, number][], open: number, dip: number, flare = 0) => {
  const g = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 72, open, Math.PI * 2 - 2 * open);
  const p = g.attributes.position as THREE.BufferAttribute;
  const top = profile[0][1];
  const L = top - profile[profile.length - 1][1];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const phi = Math.atan2(x, z); // 0 at the face
    const back = (1 - Math.cos(phi)) / 2; // 0 at the face .. 1 at the back
    const u = Math.max(0, (top - y) / L); // 0 at the roots .. 1 at the ends
    const k = 1 + u * (0.035 * Math.sin(phi * 11) + flare * u * u);
    p.setXYZ(i, x * k, top - (top - y) * (1 + dip * (back - 0.6)), z * k);
  }
  g.computeVertexNormals();
  return g;
};
const BOB = fall([[0.86, 0.62], [1.06, 0.35], [1.13, 0], [1.15, -0.35], [1.15, -0.62], [1.12, -0.78]], 0.36 * Math.PI, 0.25, 0.12);
const SHOULDER = fall([[0.86, 0.62], [1.06, 0.35], [1.13, 0], [1.14, -0.5], [1.12, -1.0], [1.1, -1.35], [1.06, -1.5]], 0.33 * Math.PI, 0.3, 0.06);
const LONG = fall([[0.86, 0.62], [1.06, 0.35], [1.13, 0], [1.14, -0.5], [1.11, -1.0], [1.07, -1.5], [1.03, -1.95], [0.96, -2.25]], 0.31 * Math.PI, 0.35);
const UP = new THREE.Vector3(0, 1, 0);
// An axe head in units of the figure's height: a wedge that flares to the bit.
const AXE = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(-0.012, 0.012);
  sh.lineTo(0.03, 0.016);
  sh.quadraticCurveTo(0.068, 0.034, 0.072, 0.0);
  sh.quadraticCurveTo(0.068, -0.034, 0.03, -0.016);
  sh.lineTo(-0.012, -0.012);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false });
  g.translate(0, 0, -0.004);
  return g;
})();

const quatTo = (d: V) => new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...norm(d)));

/**
 * The staging probe (tools/stagecheck.mjs): rendered with input prop `probe`, every figure logs where
 * its limbs and head land on screen, so overlapping figures can be found without looking at frames.
 * Off for every real render.
 */
const probing = (): boolean => {
  try {
    return Boolean((getInputProps() as { probe?: unknown }).probe);
  } catch {
    return false;
  }
};
/**
 * Head tracking for the broadcast overlay (tools/plates.mjs renders with input prop `track`): every
 * figure but the Archivist logs where its head lands on screen each frame, so the compositor can lock
 * focus brackets onto whoever speaks. Nothing is drawn differently.
 */
const tracking = (): boolean => {
  try {
    return Boolean((getInputProps() as { track?: unknown }).track);
  } catch {
    return false;
  }
};

type Mat = THREE.Material;

/** A tube from a to b with round ends. */
const Tube: React.FC<{ a: V; b: V; r: number; mat: Mat; ends?: boolean; shadow?: boolean }> = ({ a, b, r, mat, ends = true, shadow = true }) => {
  const d = sub(b, a);
  const l = Math.max(len(d), 1e-4);
  return (
    <>
      <mesh geometry={CYL} material={mat} position={add(a, scale(d, 0.5))} quaternion={quatTo(d)} scale={[r, l, r]} castShadow={shadow} receiveShadow />
      {ends ? (
        <>
          <mesh geometry={BALL} material={mat} position={a} scale={r} castShadow={shadow} receiveShadow />
          <mesh geometry={BALL} material={mat} position={b} scale={r} castShadow={shadow} receiveShadow />
        </>
      ) : null}
    </>
  );
};

/** A tube through several points (Catmull-Rom), for scarves, cords and hair. */
const Strand: React.FC<{ pts: V[]; r: number; mat: Mat; seg?: number; shadow?: boolean }> = ({ pts, r, mat, seg = 24, shadow = true }) => {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, seg, r, 8, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(pts), r, seg]);
  const tip = pts[pts.length - 1];
  return (
    <>
      <mesh geometry={geo} material={mat} castShadow={shadow} receiveShadow />
      <mesh geometry={BALL} material={mat} position={pts[0]} scale={r} castShadow={shadow} receiveShadow />
      <mesh geometry={BALL} material={mat} position={tip} scale={r} castShadow={shadow} receiveShadow />
    </>
  );
};

/**
 * Balls along a curve, tapering from r0 to r1: a ponytail, a bunch, or (with `plait`, alternate balls
 * set a little to either side, as a braid's crossings) a plait.
 */
const Chain: React.FC<{ pts: V[]; r0: number; r1: number; n: number; mat: Mat; plait?: number }> = ({ pts, r0, r1, n, mat, plait = 0 }) => {
  const balls = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    return Array.from({ length: n }, (_, i) => {
      const u = i / (n - 1);
      const p = curve.getPointAt(u);
      const rr = r0 + (r1 - r0) * u;
      const side = plait ? (i % 2 ? 1 : -1) * plait * rr : 0;
      return { p: [p.x + side, p.y, p.z] as V, r: rr };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(pts), r0, r1, n, plait]);
  return (
    <>
      {balls.map((b, i) => (
        <mesh key={i} geometry={BALL} material={mat} position={b.p} scale={b.r} castShadow receiveShadow />
      ))}
    </>
  );
};

type Mats = { paper: Mat; skin: Mat; top: Mat; sleeve: Mat; bottom: Mat; shoe: Mat; hair: Mat; hairShell: Mat; hairInner: Mat; ink: Mat; mouth: Mat; accent: Mat; glint: Mat; cloth: Mat; dark: Mat; wool: Mat; metal: Mat; scarf: Mat; brass: Mat; apron: Mat; violet: Mat; silver: Mat };

/**
 * A rim of light round the hair's outline, as a back light gives it: without one, dark hair on a dark set
 * has no edge and the head reads as bald. Added to the material's own light, strongest where the surface
 * turns away from the lens, so it traces the outline and never makes a spot on the face.
 */
const withRim = (mat: THREE.MeshStandardMaterial, hex: string, k: number) => {
  const rim = new THREE.Color(hex).multiplyScalar(k);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = { value: rim };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += uRim * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.5);');
  };
  mat.customProgramCacheKey = () => 'hair-rim';
  return mat;
};

/** Relative luminance of a hex colour (0 black .. 1 white). */
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
};

const useMats = (lk: Look, glow: number, accentHex: string): Mats =>
  useMemo(() => {
    const paper = new THREE.MeshStandardMaterial({ color: C.parchment, roughness: 0.8, metalness: 0, emissive: new THREE.Color(C.parchment), emissiveIntensity: glow });
    // The person: skin on the head, neck and hands, the clothes on the body. Each keeps a little light of
    // its own (glow) so the named cast reads against the dark world; extras stay paper (Crowd).
    const pal = lk.palette;
    const own = (hex: string, k: number, rough = 0.85) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0, emissive: new THREE.Color(hex), emissiveIntensity: glow * k });
    const skin = own(pal.skin, 1.15, 0.7);
    const top = own(pal.top, 0.9, 0.9);
    const bottom = own(pal.bottom, 0.8, 0.9);
    const shoe = own(pal.shoes, 0.6, 0.8);
    const sleeve = pal.sleeves === 'short' ? skin : top;
    // Hair keeps a soft sheen (never a lacquered shine) and a rim, so dark hair still shows on a dark set.
    const rimHex = mix(pal.hair, '#C9C4B8', 0.75);
    const hair = withRim(own(pal.hair, 0.8, 0.68), rimHex, 0.45);
    // A cap or a fall of hair is a thin shell: its outside in the hair colour, its inside in shadow.
    const hairShell = withRim(new THREE.MeshStandardMaterial({ color: pal.hair, roughness: 0.74, metalness: 0, emissive: new THREE.Color(pal.hair), emissiveIntensity: glow * 0.8 }), rimHex, 0.7);
    const hairInner = new THREE.MeshStandardMaterial({ color: mix(pal.hair, '#050506', 0.5), roughness: 0.85, metalness: 0, side: THREE.BackSide });
    // Brows: ink on light skin; pure black on deep skin, where #141416 would sink into the face.
    const ink = new THREE.MeshStandardMaterial({ color: lum(pal.skin) < 0.12 ? '#020203' : '#141416', roughness: 0.95 });
    // Inside an open mouth: a deep warm dark, drawn just in front of the skin.
    const mouth = new THREE.MeshStandardMaterial({ color: lum(pal.skin) < 0.12 ? '#0A0304' : '#2A0E10', roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const accent = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.6, emissive: new THREE.Color(accentHex), emissiveIntensity: 0.55 });
    const glint = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.3, metalness: 0.3, emissive: new THREE.Color(accentHex), emissiveIntensity: 3.2, toneMapped: false });
    const cloth = new THREE.MeshStandardMaterial({ color: lk.coat?.tone ?? '#3B3B41', roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
    const dark = new THREE.MeshStandardMaterial({ color: '#2A2A2F', roughness: 0.7 });
    const wool = new THREE.MeshStandardMaterial({ color: '#77777C', roughness: 1, flatShading: true });
    const metal = new THREE.MeshStandardMaterial({ color: '#8C8C92', roughness: 0.4, metalness: 0.7 });
    // Worn cloth in the district colour, faded most of the way to grey.
    const scarf = new THREE.MeshStandardMaterial({ color: mix('#6B6A66', accentHex, 0.38), roughness: 0.95, side: THREE.DoubleSide });
    // Real metal for close-ups: worn brass that takes its colour from the district light on it.
    const brass = new THREE.MeshStandardMaterial({ color: mix('#7C735F', accentHex, 0.4), roughness: 0.3, metalness: 0.88, emissive: new THREE.Color(accentHex), emissiveIntensity: 0.12 });
    const apron = new THREE.MeshStandardMaterial({ color: mix('#7A776F', accentHex, 0.12), roughness: 1, side: THREE.DoubleSide });
    // District 8's dye: Ivo's thread, whoever wears it.
    const v = districtHex('8');
    const violet = new THREE.MeshStandardMaterial({ color: v, roughness: 0.5, emissive: new THREE.Color(v), emissiveIntensity: 1.7, toneMapped: false });
    // Polished Capitol silver: takes the room's light and keeps a little of its own.
    const silver = new THREE.MeshStandardMaterial({ color: '#C9CBD0', roughness: 0.2, metalness: 0.92, emissive: new THREE.Color('#C9CBD0'), emissiveIntensity: 0.22 });
    return { paper, skin, top, sleeve, bottom, shoe, hair, hairShell, hairInner, ink, mouth, accent, glint, cloth, dark, wool, metal, scarf, brass, apron, violet, silver };
  }, [lk, glow, accentHex]);

// ------------------------------------------------------------------ the face: brows only
/**
 * Brows are all the face there is, so they must never read as eyes. Each is a tapered arch: heavy at
 * the inner end, rising to a peak a little past its middle, falling away to a fine point outside.
 * They sit high on the face, and ride a little higher still when the head bows, so that they stay
 * in the upper part of the face the camera sees. A flat dark bar in the middle of a round face is an
 * eye; a tapered arch near its top is a brow.
 *
 * Nor may a brow ever reach the outline of the head as the lens sees it. A brow sits just proud of the
 * skull, so near the outline its round end stands out past the edge as a dark knob, and a dark knob on
 * the front edge of a head in profile is how an eye is drawn. So each part of a brow fades out as the
 * face turns it away from the lens, thick parts sooner than thin ones. Head-on nothing changes; turned
 * three-quarters, the far brow shortens toward the middle; in profile the far brow is gone and the near
 * one is a light arch over the temple, well inside the outline. `eye` is the lens in head space.
 */
/** A point on (just proud of) a head of radius r, at x and y in head radii. */
const onHead = (x: number, y: number, r: number): V => {
  const z = Math.sqrt(Math.max(0.04, 1.025 * 1.025 - x * x - y * y));
  return [x * r, y * r, z * r];
};
const smooth01 = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
/**
 * How much of a brow part of radius `rho` at p to keep: 1 while the face there meets the lens squarely
 * enough, 0 well before the outline. c is the cosine between the head's surface normal (the head is an
 * ellipsoid, ky taller than wide) and the direction to the lens: 0 exactly at the outline.
 */
const browKept = (p: V, rho: number, r: number, eye: V | undefined, ky: number) => {
  if (!eye) return 1;
  const n = norm([p[0], p[1] / (ky * ky), p[2]]);
  const c = dot(n, norm(sub(eye, p)));
  return smooth01((c - (0.2 + (2.5 * rho) / r)) / 0.15);
};
/**
 * A brow mostly turned away goes whole, not piece by piece. Its outer end goes first, so what would be
 * left is a short stub of its heavy inner end, and a short heavy stub by the brow line is a dot: an eye.
 * So a brow less than about half seen thins as a whole, and under a third it is gone (the far brow of a
 * head turned three-quarters away).
 */
const browWhole = (keep: number[]) => smooth01((keep.reduce((a, k) => a + k, 0) / keep.length - 0.3) / 0.3);
const BROW_N = 7;
/** The length of a brow as the lens sees it: its drawn segments, each across the line of sight. */
const browSweep = (pts: V[], segR: (k: number) => number, r: number, eye: V | undefined) => {
  if (!eye) return Infinity;
  let sum = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    if (segR(k) < r * 0.004) continue;
    const d = sub(pts[k + 1], pts[k]);
    const view = norm(sub(eye, scale(add(pts[k], pts[k + 1]), 0.5)));
    sum += len(sub(d, scale(view, dot(d, view))));
  }
  return sum;
};
/** The resting line of one brow (s = 1 the figure's left, -1 its right) with its band at y0: points, radii. */
const browLine = (s: 1 | -1, y0: number, r: number, weight: number, arch: number, b: Brows = {}) => {
  const fur = b.furrow ?? 0;
  const xi = s * (0.13 - fur * 0.045);
  const xo = s * 0.58;
  const yi = y0 + (b.inner ?? 0) * 0.2 - fur * 0.07;
  const yo = y0 - 0.07 + (b.outer ?? 0) * 0.16;
  const pts: V[] = [];
  const rad: number[] = [];
  for (let k = 0; k < BROW_N; k++) {
    const u = k / (BROW_N - 1);
    // However high they lift, they stay on the forehead: never up over the crown.
    const y = Math.min(0.8, yi + (yo - yi) * u + (0.02 + arch * 0.03) * Math.sin(Math.PI * Math.pow(u, 0.7)));
    pts.push(onHead(xi + (xo - xi) * u, y, r));
    rad.push(r * weight * (0.04 * Math.pow(1 - u, 0.8) + 0.009));
  }
  return { pts, rad };
};
/**
 * Where the brows' band goes on the head (its height in head radii), from the picture: the part of the
 * resting brows the lens can see, weighed by how much of it is kept, sits BROW_ELEVATION above the
 * middle of the face disc, measured along the screen's up. Head-on this is the rule the brows always
 * had (the lens's elevation plus a constant). In profile it also undoes a bowed head, which turns the
 * face in the picture plane: by the old rule a bowed head in profile carried its near brow down to the
 * middle of the face, where a dash at the front edge is how an eye is drawn. `eye` is the lens and `up`
 * the world's up, both in head space. Undefined when no brow faces the lens (seen from behind).
 */
const browBand = (eye: V, up: V, r: number, weight: number, arch: number, ky: number): number | undefined => {
  const d = norm(eye);
  const u = sub(up, scale(d, dot(up, d)));
  if (len(u) < 1e-3) return undefined;
  const n = norm(u);
  const target = Math.sin(BROW_ELEVATION);
  let best: number | undefined;
  let bestErr = Infinity;
  for (let y0 = 0.09; y0 <= 0.8001; y0 += 0.01) {
    let sw = 0;
    let sh = 0;
    for (const s of [1, -1] as const) {
      const { pts, rad } = browLine(s, y0, r, weight, arch);
      const keep = pts.map((p, k) => browKept(p, rad[k], r, eye, ky));
      const whole = browWhole(keep);
      pts.forEach((p, k) => {
        sw += keep[k] * whole;
        sh += keep[k] * whole * (dot(p, n) / r);
      });
    }
    if (sw < 1) continue;
    const err = Math.abs(sh / sw - target);
    if (err < bestErr) {
      bestErr = err;
      best = y0;
    }
  }
  return best;
};

const BrowPair: React.FC<{ b: Brows; r: number; weight: number; arch: number; split: boolean; mat: Mat; pitch: number; base?: number; eye?: V; ky?: number }> = ({ b, r, weight, arch, split, mat, pitch, base, eye, ky = 1 }) => {
  const out: React.ReactNode[] = [];
  for (const s of [1, -1] as const) {
    const lift = (b.lift ?? 0) * 0.13;
    // `base`: the height on the head at which the lens sees the upper third of the face (browBand).
    // Without a lens to go by, an eye-level camera is assumed and only a bowed head is allowed for.
    const y0 = (base ?? 0.58 + Math.min(0.5, Math.max(0, pitch)) * 0.45) + lift + (b.asym ?? 0) * 0.1 * s;
    const { pts, rad: full } = browLine(s, y0, r, weight, arch, b);
    const keep = pts.map((p, k) => browKept(p, full[k], r, eye, ky));
    const whole = browWhole(keep);
    if (whole <= 0) continue;
    const rad = full.map((rho, k) => rho * keep[k] * whole);
    // Facing the lens, a segment is as thick as the mean of its ends (the brow as it has always been
    // drawn). Fading, it takes the thinner end, so a fading end never carries a fat round cap.
    const segR = (k: number) => (keep[k] >= 1 && keep[k + 1] >= 1 ? (rad[k] + rad[k + 1]) / 2 : Math.min(rad[k], rad[k + 1]));
    // How long the brow looks in the picture: what is left of a brow on the far side of a turned head can
    // be a stub pointing at the lens, and a stub that short is a dot, not a line. Under about a fifth of
    // the head's radius it thins away as a whole.
    const sweep = browSweep(pts, segR, r, eye);
    const shown = smooth01((sweep / r - 0.12) / 0.12);
    if (shown <= 0) continue;
    for (let k = 0; k < BROW_N - 1; k++) {
      // The split in the left brow: one segment left out a little outside its middle. Never mirrored.
      if (split && s === 1 && k === 3) continue;
      const rr = segR(k) * shown;
      if (rr < r * 0.004) continue;
      out.push(<Tube key={`${s}${k}`} a={pts[k]} b={pts[k + 1]} r={rr} mat={mat} shadow={false} />);
    }
  }
  return <>{out}</>;
};

// ------------------------------------------------------------------ the mouth
/**
 * One mouth, low on the face: a line when it is shut, one dark shape when it opens. Never a dot and
 * never a pair, so with the brows above it the face reads as a face and nothing on it as an eye. It
 * sits on the front of the face and turns with the head, MOUTH_DROP below the middle of the face as
 * the lens sees it, so from any height of camera it stays in the lower part of the face (as the brows
 * stay in the upper third). Like the brows it fades before the outline: a dark nub on the edge of a
 * head in profile is how an eye is drawn.
 */
const MOUTH_N = 11;
const MOUTH_DROP = 0.46;
/** A point on the face (the head is an ellipsoid, ky taller than wide), `lift` proud of it, x and y in head radii. */
const onFace = (x: number, y: number, r: number, ky: number, lift: number): V => {
  const z = Math.sqrt(Math.max(0.02, 1 - x * x - (y / ky) * (y / ky)));
  return [x * r * lift, y * r * lift, z * r * lift];
};
/** The mouth's height on the head (head radii): MOUTH_DROP below the middle of the face disc along the screen's up. */
const mouthBand = (eye: V, up: V, ky: number): number | undefined => {
  const d = norm(eye);
  const u = sub(up, scale(d, dot(up, d)));
  if (len(u) < 1e-3) return undefined;
  const n = norm(u);
  const target = -Math.sin(MOUTH_DROP);
  let best: number | undefined;
  let bestErr = Infinity;
  for (let y = -0.97 * ky; y <= 0.45 * ky; y += 0.01) {
    const err = Math.abs(dot(onFace(0, y, 1, ky, 1), n) - target);
    if (err < bestErr) {
      bestErr = err;
      best = y;
    }
  }
  return best;
};
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

const MouthShape: React.FC<{ m: Mouth; r: number; weight: number; y0: number; ky: number; eye?: V; ink: Mat; fill: Mat }> = ({ m, r, weight, y0, ky, eye, ink, fill }) => {
  // The open mouth's fill: three rows (upper lip, middle, lower lip) of MOUTH_N points, one geometry
  // per figure, rewritten on every render from the frame's mouth.
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOUTH_N * 3 * 3), 3));
    const idx: number[] = [];
    for (let row = 0; row < 2; row++)
      for (let k = 0; k < MOUTH_N - 1; k++) {
        const a = row * MOUTH_N + k;
        idx.push(a, a + MOUTH_N, a + 1, a + 1, a + MOUTH_N, a + MOUTH_N + 1);
      }
    g.setIndex(idx);
    return g;
  }, []);
  const open = clamp(m.open ?? 0, 0, 1);
  const smile = clamp(m.smile ?? 0, -1, 1);
  const wide = clamp(m.wide ?? 0, 0, 1);
  const round = clamp(m.round ?? 0, 0, 1);
  const tight = clamp(m.tight ?? 0, 0, 1);
  const asym = clamp(m.asym ?? 0, -1, 1);
  const hw = clamp(0.22 + 0.08 * wide + 0.05 * Math.max(0, smile) - 0.06 * round - 0.06 * tight, 0.1, 0.36);
  const us = Array.from({ length: MOUTH_N }, (_, k) => (2 * k) / (MOUTH_N - 1) - 1);
  // The line of the lips: corners up for a smile, down for a frown, one side up for a half-smile.
  const mid = us.map((u) => y0 + smile * 0.13 * (u * u - 0.3) + asym * 0.06 * u);
  const centre = us.map((u, k) => onFace(u * hw, mid[k], r, ky, 1.012));
  const keep0 = centre.map((p) => browKept(p, r * 0.02, r, eye, ky));
  const whole = browWhole(keep0);
  if (whole <= 0) return null;
  const sweep = browSweep(centre, () => r * 0.02, r, eye);
  const shown = smooth01((sweep / r - 0.1) / 0.1);
  if (shown <= 0) return null;
  const vis = keep0.map((k) => k * whole * shown);
  // Open: the jaw drops, so the lower lip moves most; the corners stay shut. An "o" is narrower and
  // rounder, never a circle (always wider than tall).
  const gap = us.map((u, k) => open * (0.22 + 0.06 * round) * Math.pow(Math.max(0, 1 - u * u), 0.6 - 0.15 * round) * vis[k]);
  const upper = us.map((u, k) => onFace(u * hw, mid[k] + 0.28 * gap[k], r, ky, 1.012));
  const lower = us.map((u, k) => onFace(u * hw, mid[k] - gap[k], r, ky, 1.012));
  const lineR = (k: number) => r * weight * (0.028 - 0.012 * us[k] * us[k]) * (1 - 0.3 * tight) * (1 - 0.35 * Math.min(1, open * 3)) * vis[k];
  const out: React.ReactNode[] = [];
  const lips = open > 0.03 ? [upper, lower] : [upper];
  lips.forEach((pts, li) => {
    for (let k = 0; k < MOUTH_N - 1; k++) {
      const rr = Math.min(lineR(k), lineR(k + 1));
      if (rr < r * 0.004) continue;
      out.push(<Tube key={`${li}${k}`} a={pts[k]} b={pts[k + 1]} r={rr} mat={ink} shadow={false} />);
    }
  });
  if (open > 0.03) {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    us.forEach((u, k) => {
      const rows = [mid[k] + 0.28 * gap[k], mid[k] - 0.36 * gap[k], mid[k] - gap[k]];
      rows.forEach((y, row) => {
        const p = onFace(u * hw, y, r, ky, 1.006);
        pos.setXYZ(row * MOUTH_N + k, p[0], p[1], p[2]);
      });
    });
    pos.needsUpdate = true;
    geo.computeBoundingSphere();
    out.push(<mesh key="fill" geometry={geo} material={fill} />);
  }
  return <>{out}</>;
};

// ------------------------------------------------------------------ hair, in head space (units of r)
/** Severa's ruff: a high, stiff millstone collar of pleats, alternately lit and in shadow. */
const Ruff: React.FC<{ at: V; q: THREE.Quaternion; hr: number; light: Mat; shade: Mat; shadows: boolean }> = ({ at, q, hr, light, shade, shadows }) => {
  const N = 24;
  return (
    <group position={at} quaternion={q}>
      {Array.from({ length: N }, (_, i) => {
        const a = (i / N) * Math.PI * 2;
        const rr = hr * 0.6;
        return <mesh key={i} geometry={BALL} material={i % 2 ? light : shade} position={[Math.sin(a) * rr, 0, Math.cos(a) * rr]} rotation={[0, a, 0]} scale={[hr * 0.15, hr * 0.27, hr * 0.44]} castShadow={shadows} />;
      })}
    </group>
  );
};

const Hair: React.FC<{ kind: HairKind; r: number; mats: Mats; frame: number }> = ({ kind, r, mats, frame }) => {
  const s = (p: V, k = 1.04): V => scale(norm(p), r * k); // a point on (just above) the skull
  const m = mats.hair;
  switch (kind) {
    case 'fringe-flick': // short straight fringe ending in one flick to the right (the figure's right is -X)
      // Set high on the forehead so a clear band of brow-free skin separates it from the brows.
      // Its far end grows out of the scalp, so it never stands out past the outline as a stub.
      return <Strand pts={[s([0.64, 0.7, 0.32], 0.95), s([0.32, 0.82, 0.5]), s([-0.04, 0.83, 0.56]), s([-0.42, 0.77, 0.5]), s([-0.7, 0.64, 0.34], 1.06), s([-0.92, 0.88, 0.24], 1.22)]} r={r * 0.075} mat={m} />;
    case 'flat-crown': // shaved close: a thin cap over the crown, receding at the front
      // A shell just outside the skull, tilted back so the forehead stays bare. (v1 was a flat disc the
      // crown poked through: from above it showed skin in a dark ring, which read as an eye.)
      return (
        <mesh rotation={[-0.22, 0, 0]} material={mats.hair} castShadow>
          <sphereGeometry args={[r * 1.04, 32, 10, 0, Math.PI * 2, 0, Math.PI * 0.26]} />
        </mesh>
      );
    case 'spikes3': {
      const spikes: [V, number, number][] = [
        [[-0.32, 0.92, 0.05], 0.45, 0.32],
        [[0.02, 1.02, -0.02], 0.02, 0.1],
        [[0.36, 0.9, -0.06], -0.5, 0.28],
      ];
      return (
        <>
          {spikes.map(([p, rz, rx], i) => (
            <mesh key={i} position={scale(p, r)} rotation={[rx * 0.4, 0, rz]} castShadow>
              <coneGeometry args={[r * 0.16, r * 0.62, 6]} />
              <primitive object={m} attach="material" />
            </mesh>
          ))}
        </>
      );
    }
    case 'loop': // one high, elegant sweeping loop
      return (
        <mesh position={[0, r * 1.12, -r * 0.3]} rotation={[0.35, Math.PI / 2, 0]} castShadow>
          <torusGeometry args={[r * 0.42, r * 0.075, 8, 28]} />
          <primitive object={m} attach="material" />
        </mesh>
      );
    case 'tail': // long straight hank tied back in a short tail
      return <Strand pts={[s([0.5, 0.75, -0.45]), s([0, 0.55, -0.9], 1.06), s([0, 0.1, -1.0], 1.12), [0, -r * 0.45, -r * 1.12]]} r={r * 0.11} mat={m} />;
    case 'braids2': // two short braids, drawn as two small lines
      return (
        <>
          <Tube a={s([0.74, 0.2, -0.52], 1.0)} b={[r * 0.82, -r * 0.72, -r * 0.34]} r={r * 0.07} mat={m} />
          <Tube a={s([-0.74, 0.2, -0.52], 1.0)} b={[-r * 0.82, -r * 0.72, -r * 0.34]} r={r * 0.07} mat={m} />
        </>
      );
    case 'cowlick': // cropped short with one cowlick
      return <Strand pts={[s([0.05, 0.98, 0.15]), [r * 0.1, r * 1.26, r * 0.18], [r * 0.3, r * 1.34, r * 0.06], [r * 0.36, r * 1.2, -r * 0.04]]} r={r * 0.08} mat={m} />;
    case 'bun': // a tight bun, a dot at the back of the head
      return <mesh geometry={BALL} material={m} position={[0, r * 0.32, -r * 1.02]} scale={r * 0.3} castShadow />;
    case 'swept': // a single swept tuft
      return <Strand pts={[s([0.62, 0.72, 0.45]), s([0.12, 0.98, 0.3], 1.06), s([-0.46, 0.92, 0.02], 1.1), [-r * 0.9, r * 0.62, -r * 0.42]]} r={r * 0.1} mat={m} />;
    case 'topknot': // a perfect round topknot
      return (
        <>
          <mesh geometry={BALL} material={m} position={[0, r * 1.36, -r * 0.08]} scale={r * 0.36} castShadow />
          <Tube a={[0, r * 0.92, -r * 0.05]} b={[0, r * 1.12, -r * 0.07]} r={r * 0.14} mat={m} />
        </>
      );
    case 'bowl': // bowl cut: a cap over the crown, cut straight just above the brows and low at the back
      // (tipped back, not forward: tipped forward its front edge fell below the middle of the face, over
      // the brows, and left a blank face under a helmet)
      return (
        <mesh rotation={[-0.5, 0, 0]} scale={[1, 1.06, 1]} material={mats.hair} castShadow>
          <sphereGeometry args={[r * 1.1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.4]} />
        </mesh>
      );
    case 'pigtails': // two short pigtails, two dots, high on the sides and sticking out
      return (
        <>
          <Tube a={s([0.7, 0.62, -0.2], 0.98)} b={[r * 1.28, r * 0.98, -r * 0.2]} r={r * 0.09} mat={m} />
          <Tube a={s([-0.7, 0.62, -0.2], 0.98)} b={[-r * 1.28, r * 0.98, -r * 0.2]} r={r * 0.09} mat={m} />
          <mesh geometry={BALL} material={m} position={[r * 1.34, r * 1.04, -r * 0.2]} scale={r * 0.2} castShadow />
          <mesh geometry={BALL} material={m} position={[-r * 1.34, r * 1.04, -r * 0.2]} scale={r * 0.2} castShadow />
        </>
      );
    case 'crest': // a tall upward crest in Capitol fashion: a centre blade and two shorter ones splayed out.
      // Cones flattened front to back: a fan of points from the front, thin swept blades from the side.
      return (
        <>
          <mesh position={[0, r * 1.62, -r * 0.16]} rotation={[-0.3, 0, 0]} scale={[1, 1, 0.4]} material={m} castShadow>
            <coneGeometry args={[r * 0.4, r * 1.7, 12]} />
          </mesh>
          <mesh position={[r * 0.42, r * 1.32, -r * 0.1]} rotation={[-0.22, 0, -0.52]} scale={[1, 1, 0.4]} material={m} castShadow>
            <coneGeometry args={[r * 0.3, r * 1.2, 12]} />
          </mesh>
          <mesh position={[-r * 0.42, r * 1.32, -r * 0.1]} rotation={[-0.22, 0, 0.52]} scale={[1, 1, 0.4]} material={m} castShadow>
            <coneGeometry args={[r * 0.3, r * 1.2, 12]} />
          </mesh>
        </>
      );
    case 'curls':
      return (
        <>
          {Array.from({ length: 9 }, (_, i) => {
            const a = (i / 9) * Math.PI * 2;
            return <mesh key={i} geometry={BALL} material={m} position={s([Math.cos(a) * 0.55, 0.85, Math.sin(a) * 0.5], 1.02)} scale={r * 0.22} castShadow />;
          })}
        </>
      );
    case 'tucked': // Ilse: one long straight lock from a parting, over the crown, tucked behind the right ear
      // It runs back along the side of the head, well behind the brows, and ends at the nape.
      // (The skull is 6% taller than wide, so points near the crown sit at 1.08-1.1 r to clear it.)
      return <Strand pts={[s([0.32, 0.95, 0.0], 1.09), s([-0.12, 0.97, 0.16], 1.1), s([-0.58, 0.8, 0.06], 1.09), s([-0.9, 0.35, -0.14], 1.08), s([-0.8, -0.1, -0.56], 1.07), [-r * 0.58, -r * 0.64, -r * 0.72]]} r={r * 0.1} mat={m} />;
    case 'straw': {
      // Emmer: a wild, straw-like tuft from the crown, every stalk a different length and lean.
      const stalks: V[][] = [
        [[-0.1, 0.99, 0.05], [-0.2, 1.3, 0.12], [-0.4, 1.5, 0.1]],
        [[0.05, 1.0, -0.05], [0.08, 1.36, -0.02], [0.0, 1.64, 0.06]],
        [[0.18, 0.97, 0.02], [0.36, 1.25, 0.06], [0.58, 1.38, 0.0]],
        [[-0.02, 0.98, 0.18], [-0.04, 1.22, 0.38], [0.08, 1.34, 0.56]],
        [[0.0, 0.97, -0.22], [-0.1, 1.2, -0.42], [-0.24, 1.3, -0.6]],
        [[-0.22, 0.95, -0.05], [-0.46, 1.15, -0.1], [-0.64, 1.2, -0.22]],
      ];
      return (
        <>
          {stalks.map((p, i) => (
            <Strand key={i} pts={p.map((q) => scale(q, r))} r={r * (0.05 + (i % 3) * 0.008)} mat={m} seg={10} />
          ))}
        </>
      );
    }
    case 'crop': // Aemilia: a tight, flat crop, a smooth cap set back from the forehead
      return (
        // A shell over the skull (which is 6% taller than wide), tilted back so the forehead stays bare.
        <mesh rotation={[-0.28, 0, 0]} scale={[1, 1.06, 1]} material={m} castShadow>
          <sphereGeometry args={[r * 1.05, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.29]} />
        </mesh>
      );
    case 'cap': // the full cap (hair v3): a shell over the skull, its edge high on the forehead
    case 'cap-short': {
      const geo = kind === 'cap' ? CAP : CAP_SHORT;
      const tip = kind === 'cap' ? CAP_TIP : CAP_SHORT_TIP;
      return (
        // Tipped first, then scaled 6% tall with the skull (three.js scales before it rotates, so the
        // scale sits on an outer group).
        <group scale={[r, r * 1.06, r]}>
          <group rotation={[-tip, 0, 0]}>
            <mesh geometry={geo} material={mats.hairShell} castShadow />
            <mesh geometry={geo} material={mats.hairInner} />
          </group>
        </group>
      );
    }
    case 'bob':
    case 'shoulder':
    case 'long': {
      const geo = kind === 'bob' ? BOB : kind === 'shoulder' ? SHOULDER : LONG;
      return (
        <group scale={[r, r * 1.06, r]}>
          <mesh geometry={geo} material={mats.hairShell} castShadow />
          <mesh geometry={geo} material={mats.hairInner} />
        </group>
      );
    }
    case 'ponytail': {
      // Tied at the back of the head and hanging to the neck; it swings a little as she breathes and moves.
      const t = frame / 30;
      return (
        <group position={[0, r * 0.3, -r * 1.02]} rotation={[0.05 * Math.sin(t * 1.7 + 0.4), 0, 0.1 * Math.sin(t * 2.6 + 1.3)]}>
          <mesh geometry={BALL} material={m} scale={[r * 0.2, r * 0.17, r * 0.15]} castShadow />
          <Chain pts={[[0, 0, -r * 0.05], [0, -r * 0.12, -r * 0.32], [0, -r * 0.55, -r * 0.45], [0, -r * 1.05, -r * 0.4], [0, -r * 1.5, -r * 0.28]]} r0={r * 0.19} r1={r * 0.07} n={16} mat={m} />
        </group>
      );
    }
    case 'braids': // two plaits from behind the ears, forward over the shoulders to the chest
      return (
        <>
          {([1, -1] as const).map((sd) => (
            <group key={sd}>
              <Chain pts={([[0.84, -0.12, -0.42], [0.98, -0.6, -0.16], [1.06, -1.15, 0.22], [1.06, -1.75, 0.44], [1.0, -2.35, 0.44]] as V[]).map((p) => scale([p[0] * sd, p[1], p[2]], r))} r0={r * 0.17} r1={r * 0.11} n={18} mat={m} plait={0.28} />
              <mesh material={m} position={[sd * r * 1.0, -r * 2.55, r * 0.44]} rotation={[Math.PI, 0, 0]} castShadow>
                <coneGeometry args={[r * 0.1, r * 0.26, 8]} />
              </mesh>
            </group>
          ))}
        </>
      );
    case 'bunches': {
      // Two short bunches tied high on the sides of the head, each swinging on its own.
      const t = frame / 30;
      return (
        <>
          {([1, -1] as const).map((sd) => (
            <group key={sd} position={[sd * r * 0.9, r * 0.52, -r * 0.36]} rotation={[0, 0, sd * 0.08 * Math.sin(t * 3.1 + (sd > 0 ? 0 : 1.9))]}>
              <mesh geometry={BALL} material={m} scale={[r * 0.15, r * 0.17, r * 0.15]} castShadow />
              <Chain pts={([[0.06, 0, 0], [0.34, -0.1, -0.04], [0.56, -0.42, 0], [0.62, -0.8, 0.04]] as V[]).map((p) => scale([p[0] * sd, p[1], p[2]], r))} r0={r * 0.2} r1={r * 0.07} n={10} mat={m} />
            </group>
          ))}
        </>
      );
    }
    case 'bun-high': // a bun on the crown, set high enough to show above the head from the front
      return <mesh geometry={BALL} material={m} position={[0, r * 0.98, -r * 0.62]} scale={[r * 0.4, r * 0.34, r * 0.38]} castShadow />;
    case 'strands': // a loose lock at each temple, lying down the side of the face to the jaw
      return (
        <>
          {([1, -1] as const).map((sd) => (
            <Strand key={sd} pts={([[0.8, 0.52, 0.48], [0.95, 0.12, 0.4], [0.96, -0.3, 0.32], [0.9, -0.62, 0.28]] as V[]).map((p) => scale([p[0] * sd, p[1], p[2]], r))} r={r * 0.05} mat={m} seg={16} />
          ))}
        </>
      );
    case 'bald-ring': // Aurelian: a bald crown, a thin line of silver round the back of the head
      return <Strand pts={[s([0.86, 0.06, -0.5], 1.03), s([0.5, 0.0, -0.87], 1.04), s([0, -0.03, -1], 1.04), s([-0.5, 0.0, -0.87], 1.04), s([-0.86, 0.06, -0.5], 1.03)]} r={r * 0.05} mat={m} seg={20} />;
    default:
      return null;
  }
};

// ------------------------------------------------------------------ props in hand
/** The brass pump key: a bow (ring), a shank and a bit. Glints in the district colour. */
export const KeyMesh: React.FC<{ s: number; mat: Mat }> = ({ s, mat }) => (
  // Built along +y with the bow up, in units of s (the key's length): an open bow with a small ring
  // held in it by a cross-bar, a collar, a round shank, and a bit with three wards.
  <group>
    <mesh material={mat} position={[0, s * 0.3, 0]}>
      <torusGeometry args={[s * 0.155, s * 0.042, 10, 32]} />
    </mesh>
    <mesh material={mat} position={[0, s * 0.3, 0]}>
      <torusGeometry args={[s * 0.06, s * 0.02, 8, 20]} />
    </mesh>
    <mesh geometry={BOX} material={mat} position={[0, s * 0.3, 0]} scale={[s * 0.3, s * 0.026, s * 0.026]} />
    <mesh material={mat} position={[0, s * 0.125, 0]}>
      <cylinderGeometry args={[s * 0.05, s * 0.056, s * 0.05, 16]} />
    </mesh>
    <mesh material={mat} position={[0, -s * 0.12, 0]}>
      <cylinderGeometry args={[s * 0.03, s * 0.03, s * 0.46, 14]} />
    </mesh>
    <mesh geometry={BALL} material={mat} position={[0, -s * 0.35, 0]} scale={s * 0.03} />
    {/* The bit: three wards of different reach, the shape of the lock it turns. */}
    {[
      [-0.325, 0.15],
      [-0.285, 0.105],
      [-0.245, 0.14],
    ].map(([y, w], i) => (
      <mesh key={i} geometry={BOX} material={mat} position={[s * (0.02 + w / 2), s * y, 0]} scale={[s * w, s * 0.032, s * 0.03]} />
    ))}
  </group>
);

const HeldProp: React.FC<{ what: Held; at: V; H: number; r: number; mats: Mats; frame: number; side: 1 | -1; yaw?: number; brass?: boolean }> = ({ what, at, H, r, mats, frame, side, yaw, brass }) => {
  const swing = Math.sin(frame / 30 * 2 * Math.PI * 0.7) * 0.06;
  switch (what) {
    case 'key': {
      // Hanging from the fingers on its cord, swinging a little.
      const drop = H * 0.075;
      const end: V = [at[0] + Math.sin(swing) * drop, at[1] - Math.cos(swing) * drop, at[2]];
      return (
        <>
          <Tube a={at} b={end} r={r * 0.18} mat={mats.dark} ends={false} shadow={false} />
          <group position={[end[0], end[1] - H * 0.026, end[2]]} rotation={[0, yaw ?? 0.6 * side, swing]}>
            <KeyMesh s={H * 0.046} mat={brass ? mats.brass : mats.glint} />
          </group>
        </>
      );
    }
    case 'slip': // a folded paper slip
      return (
        <mesh geometry={BOX} material={mats.paper} position={[at[0], at[1] + H * 0.006, at[2] + H * 0.006]} rotation={[0.3, 0.4 * side, 0.2]} scale={[H * 0.03, H * 0.002, H * 0.02]} />
      );
    case 'card': // a speech card, held up to read
      return (
        <mesh geometry={BOX} material={mats.paper} position={[at[0], at[1] + H * 0.03, at[2] + H * 0.01]} rotation={[-0.5, 0, 0]} scale={[H * 0.075, H * 0.05, H * 0.002]} />
      );
    case 'thread': // a short length of thread, knotted, hanging from the fingers
      return (
        <Strand pts={[at, [at[0] + H * 0.006, at[1] - H * 0.03, at[2] + H * 0.004], [at[0] - H * 0.004, at[1] - H * 0.06, at[2]]]} r={r * 0.14} mat={mats.accent} seg={10} shadow={false} />
      );
    case 'blade': {
      // A yard blade, held by the grip, laid back along the forearm and out across the knees.
      const tip: V = [at[0] + H * 0.28 * side, at[1] - H * 0.02, at[2] + H * 0.05];
      return (
        <>
          <Tube a={[at[0] - H * 0.03 * side, at[1], at[2]]} b={at} r={r * 0.7} mat={mats.dark} />
          <mesh geometry={BOX} material={mats.metal} position={[(at[0] + tip[0]) / 2, (at[1] + tip[1]) / 2, (at[2] + tip[2]) / 2]} quaternion={quatTo(sub(tip, at)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)))} scale={[H * 0.016, len(sub(tip, at)), H * 0.003]} castShadow />
        </>
      );
    }
    case 'whet': // a whetstone, palm-sized
      return <mesh geometry={BOX} material={mats.dark} position={[at[0], at[1] - r * 0.4, at[2] + r * 0.6]} scale={[H * 0.04, H * 0.012, H * 0.018]} castShadow />;
    case 'stylus': {
      const tip: V = [at[0] + H * 0.01 * side, at[1] + H * 0.06, at[2] + H * 0.024];
      return (
        <>
          <Tube a={at} b={tip} r={r * 0.32} mat={mats.metal} shadow={false} />
          <mesh geometry={BALL} material={mats.paper} position={tip} scale={r * 0.42} />
        </>
      );
    }
    case 'reel': {
      // A stonecutter's chalk-line reel: a small brass drum in the palm, a hand's length of chalked cord
      // (the figure's accent: Tor's red chalk) hanging from it and swinging a little.
      const drum: V = [at[0], at[1] - r * 0.3, at[2] + r * 0.6];
      const end: V = [drum[0] + Math.sin(swing) * H * 0.02, drum[1] - H * 0.055, drum[2] + H * 0.004];
      return (
        <>
          <mesh geometry={CYL} material={mats.brass} position={drum} rotation={[0, 0, Math.PI / 2]} scale={[H * 0.021, H * 0.013, H * 0.021]} castShadow />
          <Strand pts={[[drum[0], drum[1] - H * 0.014, drum[2]], [drum[0] + H * 0.003, drum[1] - H * 0.032, drum[2] + H * 0.002], end]} r={r * 0.16} mat={mats.accent} seg={8} shadow={false} />
        </>
      );
    }
    default:
      return null;
  }
};

// ------------------------------------------------------------------ the figure
export type FigureProps = {
  /** Figure-book key, e.g. 'tally-brenn' or 'nim-brenn@8'. */
  who: string;
  at?: V;
  /** Yaw in radians; 0 faces +Z. */
  facing?: number;
  /** Acting on top of the resting posture. Angles add to the posture. */
  pose?: Pose;
  /** Self-light of the paper, so figures read in the dark. */
  glow?: number;
  /** Breathing depth, 0..2 (1 is normal; more when afraid or winded). */
  breath?: number;
  /** For the Archivist: the cord's colour (district key) and number of knots, per sighting. */
  cord?: { district: string; knots: number };
  shadows?: boolean;
  /** Kit left off for this shot (Tally before she takes the key). */
  without?: string[];
  /** Kit worn for this shot that the figure book does not give them (the knot Ivo ties on Tally). */
  plus?: string[];
  /** Something in a hand for this shot. */
  hold?: { R?: Held; L?: Held };
  /** Turn of a held key around its cord, in the figure's frame (to show its face to the camera). */
  holdYaw?: number;
  /** Draw a held key as real brass (close-ups, thumbnails) instead of the glowing district glint. */
  brass?: boolean;
  /** Line weight of the body tubes (1 = as built). Close-ups draw thinner, as a 2D animator would. */
  line?: number;
  /** Parts of the resting posture to drop, so the pose sets them outright (Margit unfolds an arm). */
  free?: ('armL' | 'armR' | 'legL' | 'legR' | 'head' | 'lean')[];
};

const Y_AXIS = new THREE.Vector3(0, 1, 0);
/** How far above the middle of the face disc, as the lens sees it, the brows sit (radians). */
const BROW_ELEVATION = 0.5;
/**
 * Hair on the forehead gives way to the brows. With the lens above the head (or the head bowed) the
 * brows ride up to stay in the upper third of the face the camera sees; a fringe or cap fixed to the
 * skull would then sit on them, the brows would vanish under it but for a few dark nubs, and the hair
 * would be left as a dark band across the middle of the face: a blindfold, or shut eyes. So these
 * styles tip back over the crown by as far as the brows rise past the height (radians, the brows'
 * elevation on the head) at which they still clear them. Hair on the crown or behind it never meets them.
 */
const HAIR_CLEARS: Partial<Record<HairKind, number>> = { 'fringe-flick': 0.6, swept: 0.6, crop: 0.66, 'flat-crown': 0.7, bowl: 0.66, cap: 0.63, 'cap-short': 0.63 };
/** Hair that stands up from the crown, and so trails the head and swings past on a stop. */
const TUFTS = new Set<string>(['cowlick', 'straw', 'spikes3', 'crest', 'topknot', 'loop']);

/** Props a hand can hold. */
export type Held = 'key' | 'slip' | 'card' | 'thread' | 'stylus' | 'blade' | 'whet' | 'reel';

export const Figure: React.FC<FigureProps> = ({ who, at = [0, 0, 0], facing = 0, pose, glow = 0.14, breath = 1, cord, shadows = true, without, plus, hold, holdYaw, brass, free, line = 1 }) => {
  const frame = useCurrentFrame();
  const book = getLook(who);
  const parts = hairParts(book.hair);
  const flat = parts.includes('flat-crown');
  const base = plus?.length ? { ...book, kit: [...book.kit, ...(plus.filter((k) => !book.kit.includes(k as Kit)) as Kit[])] } : book;
  const lk = without?.length ? { ...base, kit: base.kit.filter((k) => !without.includes(k)) } : base;
  const accentHex = who === 'archivist' && cord ? districtHex(cord.district) : lk.district === 'Capitol' ? C.parchment : districtHex(lk.district);
  const mats = useMats(lk, glow, accentHex);
  const seed = hash(lk.heightCm, lk.id.length, lk.id.charCodeAt(0));

  // Life (rig.life): breathing, slow weight shifts, a head that wanders and now and then glances aside,
  // a hand that will not keep still, all calmed by the pose's `quiet`. While they speak, a stressed word
  // lifts the brows and dips the head a little. Hands sent to points in the world (pose.reach) land there.
  const t = frame / 30;
  const bpm = (lk.breath ?? 14) * (0.85 + 0.3 * seed);
  const ph = Math.sin(2 * Math.PI * (t * bpm) / 60 + seed * 6.28);
  const speech = useContext(Speech);
  const ownLife = life(frame, lk, breath, free ?? [], pose?.quiet);
  const accent = voiceAccent(speech, who);
  const talkPose: Pose | undefined = accent
    ? { head: { pitch: (0.02 * accent.env + 0.045 * accent.onset) * accent.talk }, brows: { lift: (0.05 * accent.env + 0.2 * accent.onset) * accent.talk, inner: 0.05 * accent.onset * accent.talk } }
    : undefined;
  const rest = free?.length ? Object.fromEntries(Object.entries(lk.posture).filter(([k]) => !free.includes(k as never))) : lk.posture;
  const bld = { height: lk.heightCm / 100, ...lk.build };
  const p = reachArms(bld, layerLife(rest as Pose, ownLife, layer(pose, talkPose)), pose?.reach, at, facing);
  const sk = useMemo(() => solve(bld, p), [JSON.stringify(p), lk]);
  // Follow-through: what hangs off the figure trails its own life and the acting (pose.lag, from
  // scenes/acting.ts), and swings past on a stop.
  const H0 = lk.heightCm / 100;
  const ownLag = trail((s) => {
    const o = life(s * 30, lk, breath, free ?? [], pose?.quiet);
    return [(o.sway ?? 0) * H0, o.head?.yaw ?? 0, o.head?.pitch ?? 0, o.lean ?? 0];
  }, t, { win: 0.8 });
  const lg = pose?.lag ?? {};
  const lag = { x: ownLag[0] + (lg.x ?? 0), z: lg.z ?? 0, turn: lg.turn ?? 0, yaw: ownLag[1] + (lg.yaw ?? 0), pitch: ownLag[2] + (lg.pitch ?? 0), lean: ownLag[3] + (lg.lean ?? 0) };
  const hangRot: [number, number, number] = [clamp(-4 * lag.z + lag.pitch + 0.8 * lag.lean, -0.07, 0.07), clamp(0.8 * lag.yaw + 0.3 * lag.turn, -0.1, 0.1), clamp(4 * lag.x, -0.07, 0.07)];
  const tuftRot: [number, number, number] = [clamp(4 * lag.z + 1.6 * lag.pitch + 1.2 * lag.lean, -0.2, 0.2), 0, clamp(-4 * lag.x - 0.8 * lag.yaw, -0.2, 0.2)];
  const trailOff: V = [clamp(1.5 * lag.x, -0.07, 0.07), 0, clamp(1.5 * lag.z + 0.3 * lag.lean, -0.07, 0.07)];
  const trailing = (pts: V[]): V[] => pts.map((q, i) => add(q, scale(trailOff, Math.pow(i / Math.max(1, pts.length - 1), 1.4))));
  const coatSwing: [number, number, number] = [clamp(1.6 * lag.x, -0.07, 0.07), clamp(1.6 * lag.z + 0.25 * lag.lean, -0.07, 0.07), clamp(0.5 * lag.turn, -0.25, 0.25)];

  const hr = sk.head.r;
  const H = sk.height;
  const headQ = new THREE.Quaternion(...sk.head.q);
  // The face is a blank disc, so brows are placed where the lens sees its upper third: they keep the
  // head's direction (a turned head turns them) but never ride up over the crown or down to where
  // eyes would be when the head tips or the camera is high or low.
  const camPos = useContext(CameraPos);
  let browBase: number | undefined;
  let lensInHead: V | undefined;
  let hairTip = 0;
  // Without a lens to go by, an eye-level camera is assumed and only a bowed head is allowed for.
  let mouthY: number | undefined = -Math.sin(MOUTH_DROP) * (flat ? 1.0 : 1.06) + Math.min(0.5, Math.max(0, p.head?.pitch ?? 0)) * 0.4;
  if (camPos) {
    const v = new THREE.Vector3(camPos[0] - at[0], camPos[1] - at[1], camPos[2] - at[2])
      .applyAxisAngle(Y_AXIS, -facing)
      .sub(new THREE.Vector3(...sk.head.c))
      .applyQuaternion(headQ.clone().invert());
    lensInHead = [v.x, v.y, v.z];
    const up = Y_AXIS.clone().applyQuaternion(headQ.clone().invert());
    const browW = lk.brow * (lum(lk.palette.skin) < 0.12 ? 1.25 : 1);
    const band = browBand(lensInHead, [up.x, up.y, up.z], hr, browW, lk.arch ?? 1, flat ? 1.0 : 1.06);
    if (band !== undefined) browBase = band;
    else {
      // Seen from behind: the rule by the lens's elevation alone (the brows hardly show).
      const ev = Math.asin(THREE.MathUtils.clamp(v.y / Math.max(1e-6, v.length()), -1, 1));
      browBase = Math.sin(THREE.MathUtils.clamp(BROW_ELEVATION + ev, 0.09, 0.87));
    }
    mouthY = mouthBand(lensInHead, [up.x, up.y, up.z], flat ? 1.0 : 1.06);
    const clears = Math.min(...parts.filter((k) => !HANGING.has(k)).map((k) => HAIR_CLEARS[k] ?? Infinity));
    hairTip = Math.max(0, Math.asin(Math.min(1, browBase)) - clears);
  }
  const headKy = flat ? 1.0 : 1.06;

  // The mouth: how the look sets its lips at rest and the acting (both in the pose), what the brows
  // say (worried brows turn the corners down, a furrow presses the lips thin, brows flown up drop the
  // jaw), a lip pressed now and then, and the breath (hard breathing parts the lips). While one of
  // their own lines is spoken, the voice moves it and the expression shows through a little.
  const bw = p.brows ?? {};
  const pant = Math.min(0.24, Math.max(0, (breath - 1.1) * 0.22));
  const pressT = 6 + seed * 5;
  const pz = (((t + seed * 13) % pressT) - pressT / 2) / 0.2;
  const press = Math.exp(-pz * pz);
  const expr: Mouth =
    layer(
      { mouth: p.mouth },
      { mouth: { smile: -0.5 * (bw.inner ?? 0) - 0.2 * (bw.furrow ?? 0), tight: 0.6 * (bw.furrow ?? 0) + 0.3 * Math.max(0, -(bw.inner ?? 0)) + 0.3 * press, open: 0.25 * Math.max(0, (bw.lift ?? 0) - 0.35) + pant * (0.65 + 0.35 * ph) } },
    ).mouth ?? {};
  const said = voiceMouth(speech, who);
  const mouth: Mouth = said
    ? {
        open: (expr.open ?? 0) * (1 - said.talk) + (said.mouth.open ?? 0) * said.talk,
        wide: (expr.wide ?? 0) * (1 - said.talk) + (said.mouth.wide ?? 0) * 0.9 * said.talk,
        round: (expr.round ?? 0) * (1 - said.talk) + (said.mouth.round ?? 0) * said.talk,
        smile: (expr.smile ?? 0) * (1 - 0.5 * said.talk),
        tight: (expr.tight ?? 0) * (1 - said.talk),
        asym: (expr.asym ?? 0) * (1 - 0.4 * said.talk),
      }
    : expr;
  const mouthW = (0.85 + 0.15 * Math.min(1.5, Math.max(0.5, lk.brow))) * (lum(lk.palette.skin) < 0.12 ? 1.15 : 1);
  // Hair that hangs keeps most of its fall when the head tips: undo 70% of the head's tilt from upright
  // (not its turn), about the middle of the head.
  const hang = (() => {
    const upH = new THREE.Vector3(0, 1, 0).applyQuaternion(headQ);
    const toUp = new THREE.Quaternion().setFromUnitVectors(upH, new THREE.Vector3(0, 1, 0));
    const corr = headQ.clone().invert().multiply(toUp).multiply(headQ);
    return new THREE.Quaternion().slerp(corr, 0.7);
  })();
  const tipParts = parts.filter((k) => !HANGING.has(k));
  const hangParts = parts.filter((k) => HANGING.has(k));
  const chestQ = new THREE.Quaternion(...sk.chestQ);
  const inChest = (v: V): V => add(sk.j.chest, qRot(sk.chestQ, v));
  const r = sk.limbR * line;
  const isLimb = (part: string) => part.startsWith('arm') || part.startsWith('leg');
  const coat = lk.kit.includes('coat');

  // The staging probe: where this figure falls on screen, as capsules in fractions of the frame
  // (x of its width, y and radius of its height), with each one's distance from the lens.
  const root = useRef<THREE.Group>(null);
  const probe = useMemo(probing, []);
  const track = useMemo(tracking, []) && !who.includes('archivist');
  useFrame(({ camera }) => {
    if ((!probe && !track) || !root.current) return;
    const cam = camera as THREE.PerspectiveCamera;
    root.current.updateWorldMatrix(true, false);
    cam.updateMatrixWorld();
    const m = root.current.matrixWorld;
    const k = m.getMaxScaleOnAxis() / (2 * Math.tan((cam.fov * Math.PI) / 360));
    const fwd = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    const P = (p: V, rad: number) => {
      const w = new THREE.Vector3(...p).applyMatrix4(m);
      const depth = w.clone().sub(cam.position).dot(fwd);
      const n = w.clone().project(cam);
      return [(n.x + 1) / 2, (1 - n.y) / 2, depth > 0.02 ? (rad * k) / depth : 0, depth];
    };
    const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
    if (track) {
      const [x, y, r, d] = P(sk.head.c, hr * 1.04).map(r4);
      console.log(`UGHEAD ${JSON.stringify({ f: frame, who, x, y, r, d })}`);
    }
    if (!probe) return;
    const segs = sk.segments.map((sg) => {
      const a = P(sg.a, sg.r * line);
      const b = P(sg.b, sg.r * line);
      return [a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2, Math.min(a[3], b[3])].map(r4);
    });
    const head = P(sk.head.c, hr * 1.04).map(r4);
    console.log(`UGFIG ${JSON.stringify({ f: frame, who, head, segs })}`);
  });

  return (
    <group ref={root} position={at} rotation={[0, facing, 0]}>
      {sk.segments.map((sg, i) => (
        <Tube key={i} a={sg.a} b={sg.b} r={sg.r * line} mat={mats[sg.cloth]} shadow={shadows} />
      ))}
      {/* hands */}
      <mesh geometry={BALL} material={lk.kit.includes('glove-right') ? mats.accent : mats.skin} position={sk.j.handR} scale={r * (lk.kit.includes('glove-right') ? 2.1 : 1.55)} castShadow={shadows} receiveShadow />
      <mesh geometry={BALL} material={mats.skin} position={sk.j.handL} scale={r * 1.55} castShadow={shadows} receiveShadow />
      {hold?.R ? <HeldProp what={hold.R} at={sk.j.handR} H={H} r={r} mats={mats} frame={frame} side={-1} yaw={holdYaw} brass={brass} /> : null}
      {hold?.L ? <HeldProp what={hold.L} at={sk.j.handL} H={H} r={r} mats={mats} frame={frame} side={1} yaw={holdYaw} brass={brass} /> : null}

      {/* head, brows and hair, in head space */}
      <group position={sk.head.c} quaternion={headQ}>
        <mesh geometry={HEAD} material={mats.skin} scale={[hr, hr * headKy, hr]} castShadow={shadows} receiveShadow />
        <BrowPair b={p.brows ?? {}} r={hr} weight={lk.brow * (lum(lk.palette.skin) < 0.12 ? 1.25 : 1)} arch={lk.arch ?? 1} split={!!lk.split} mat={mats.ink} pitch={p.head?.pitch ?? 0} base={browBase} eye={lensInHead} ky={headKy} />
        {/* Under a hood the face stays in shadow: nothing of the person shows. */}
        {lk.kit.includes('hood') || mouthY === undefined ? null : <MouthShape m={mouth} r={hr} weight={mouthW} y0={mouthY} ky={headKy} eye={lensInHead} ink={mats.ink} fill={mats.mouth} />}
        {lk.kit.includes('hood') ? null : (
          <>
            <group rotation={[-hairTip, 0, 0]}>
              {tipParts.map((k) =>
                TUFTS.has(k) ? (
                  // A tuft on the crown trails the head and swings past when it stops.
                  <group key={k} position={[0, hr, 0]} rotation={tuftRot}>
                    <group position={[0, -hr, 0]}>
                      <Hair kind={k} r={hr} mats={mats} frame={frame} />
                    </group>
                  </group>
                ) : (
                  <Hair key={k} kind={k} r={hr} mats={mats} frame={frame} />
                ),
              )}
            </group>
            <group quaternion={hang}>
              {/* Hanging hair swings a little about the crown. */}
              <group position={[0, hr, 0]} rotation={hangRot}>
                <group position={[0, -hr, 0]}>
                  {hangParts.map((k) => (
                    <Hair key={k} kind={k} r={hr} mats={mats} frame={frame} />
                  ))}
                </group>
              </group>
            </group>
          </>
        )}
        {lk.kit.includes('coal-cheeks') ? (
          // Coal dust: two flat smears low on one cheek only, lying on the skin. Never round dots and
          // never a matched pair: under the brows, two dark spots would read as eyes.
          <>
            {(
              [
                [0.52, -0.5, 0.69, 0.13, -0.3],
                [0.6, -0.6, 0.53, 0.085, -0.45],
              ] as const
            ).map(([x, y, z, len, roll], i) => {
              const n = new THREE.Vector3(x, y, z).normalize();
              const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
              return <mesh key={i} geometry={BALL} material={mats.dark} position={scale([n.x, n.y, n.z], hr * 0.992)} quaternion={q} scale={[hr * len, hr * 0.022, hr * 0.012]} />;
            })}
          </>
        ) : null}
        {lk.kit.includes('hood') ? (
          // The hood, always up: open at the face, peaked a little at the back.
          <mesh material={mats.cloth} position={[0, hr * 0.06, -hr * 0.1]} scale={[1, 1.12, 1.08]} castShadow={shadows}>
            <sphereGeometry args={[hr * 1.24, 28, 18, Math.PI / 2 + 0.78, Math.PI * 2 - 1.56, 0, Math.PI * 0.78]} />
          </mesh>
        ) : null}
        {lk.kit.includes('headscarf') ? (
          // Over the crown and down the back of the head, tied at the nape: the brow and face stay open,
          // so it never reads as a helmet. Two short tails hang from the knot.
          <>
            <mesh material={mats.scarf} position={[0, hr * 0.02, -hr * 0.04]} rotation={[-0.9, 0, 0]} castShadow={shadows}>
              <sphereGeometry args={[hr * 1.1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
            </mesh>
            <mesh geometry={BALL} material={mats.scarf} position={[0, -hr * 0.5, -hr * 0.92]} scale={[hr * 0.2, hr * 0.16, hr * 0.16]} castShadow={shadows} />
            <Strand pts={trailing([[hr * 0.05, -hr * 0.56, -hr * 0.96], [hr * 0.14, -hr * 0.86, -hr * 1.0], [hr * 0.2, -hr * 1.14, -hr * 0.93]])} r={hr * 0.065} mat={mats.scarf} seg={8} shadow={shadows} />
            <Strand pts={trailing([[-hr * 0.05, -hr * 0.56, -hr * 0.96], [-hr * 0.1, -hr * 0.9, -hr * 1.02], [-hr * 0.12, -hr * 1.24, -hr * 0.95]])} r={hr * 0.065} mat={mats.scarf} seg={8} shadow={shadows} />
          </>
        ) : null}
      </group>

      {/* ---------- kit ---------- */}
      {lk.kit.includes('key') ? (
        <>
          <Strand pts={[inChest([hr * 0.5, H * 0.03, hr * 0.15]), inChest([hr * 0.28, -H * 0.04, hr * 0.42]), inChest([0, -H * 0.085, hr * 0.5])]} r={r * 0.22} mat={mats.dark} seg={10} shadow={false} />
          <Strand pts={[inChest([-hr * 0.5, H * 0.03, hr * 0.15]), inChest([-hr * 0.28, -H * 0.04, hr * 0.42]), inChest([0, -H * 0.085, hr * 0.5])]} r={r * 0.22} mat={mats.dark} seg={10} shadow={false} />
          <group position={inChest([0, -H * 0.1, hr * 0.52])} quaternion={chestQ}>
            <mesh material={mats.glint} position={[0, H * 0.012, 0]} rotation={[0, 0, 0]}>
              <torusGeometry args={[H * 0.007, H * 0.0022, 6, 14]} />
            </mesh>
            <mesh geometry={BOX} material={mats.glint} position={[0, -H * 0.012, 0]} scale={[H * 0.0045, H * 0.03, H * 0.004]} />
            <mesh geometry={BOX} material={mats.glint} position={[H * 0.004, -H * 0.024, 0]} scale={[H * 0.008, H * 0.004, H * 0.004]} />
          </group>
        </>
      ) : null}

      {lk.kit.includes('rag-knot') ? (
        <>
          <mesh material={mats.accent} position={add(sk.j.neck, qRot(sk.chestQ, [0, hr * 0.12, 0]))} quaternion={chestQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)))} castShadow={shadows}>
            <torusGeometry args={[hr * 0.5, hr * 0.17, 8, 18]} />
          </mesh>
          <mesh geometry={BALL} material={mats.accent} position={inChest([hr * 0.1, hr * 0.1, hr * 0.55])} scale={hr * 0.2} castShadow={shadows} />
          <Tube a={inChest([hr * 0.1, hr * 0.05, hr * 0.58])} b={inChest([hr * 0.22, -hr * 0.55, hr * 0.52])} r={hr * 0.08} mat={mats.accent} shadow={shadows} />
          <Tube a={inChest([hr * 0.08, hr * 0.05, hr * 0.58])} b={inChest([-hr * 0.08, -hr * 0.5, hr * 0.55])} r={hr * 0.08} mat={mats.accent} shadow={shadows} />
        </>
      ) : null}

      {lk.kit.includes('chalk-cuffs')
        ? (['L', 'R'] as const).map((k) => {
            const e = sk.j[`elbow${k}`];
            const h = sk.j[`hand${k}`];
            const c = add(e, scale(sub(h, e), 0.82));
            return <mesh key={k} geometry={CYL} material={mats.accent} position={c} quaternion={quatTo(sub(h, e))} scale={[r * 1.45, len(sub(h, e)) * 0.14, r * 1.45]} />;
          })
        : null}

      {lk.kit.includes('scarf-trail') ? (
        <>
          <mesh material={mats.accent} position={add(sk.j.neck, qRot(sk.chestQ, [0, hr * 0.12, 0]))} quaternion={chestQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)))} castShadow={shadows}>
            <torusGeometry args={[hr * 0.48, hr * 0.12, 8, 18]} />
          </mesh>
          <Strand
            pts={(() => {
              const w = (k: number) => Math.sin(t * 2.2 + k * 1.3 + seed * 5) * hr * 0.25 * k;
              return [inChest([-hr * 0.2, hr * 0.1, -hr * 0.45]), inChest([-hr * 0.3 + w(0.4), -hr * 0.9, -hr * 1.4]), inChest([w(0.8), -hr * 2.2, -hr * 2.5]), inChest([hr * 0.3 + w(1.2), -hr * 3.5, -hr * 3.3]), inChest([w(1.6), -hr * 4.6, -hr * 4.0])];
            })()}
            r={hr * 0.09}
            mat={mats.accent}
            shadow={shadows}
          />
          <Strand pts={trailing([inChest([hr * 0.3, hr * 0.05, hr * 0.48]), inChest([hr * 0.36, -hr * 1.0, hr * 0.62]), inChest([hr * 0.3, -hr * 2.0, hr * 0.6])])} r={hr * 0.09} mat={mats.accent} shadow={shadows} />
        </>
      ) : null}

      {lk.kit.includes('thread-wrist') ? (
        <mesh material={mats.accent} position={add(sk.j.elbowL, scale(sub(sk.j.handL, sk.j.elbowL), 0.88))} quaternion={quatTo(sub(sk.j.handL, sk.j.elbowL)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)))}>
          <torusGeometry args={[r * 1.5, r * 0.6, 6, 14]} />
        </mesh>
      ) : null}

      {lk.kit.includes('brooch') ? <mesh geometry={BALL} material={mats.glint} position={inChest([H * 0.045, H * 0.012, H * 0.03])} scale={[H * 0.011, H * 0.013, H * 0.006]} /> : null}

      {lk.kit.includes('axe') ? (
        <>
          <Tube a={inChest([-H * 0.11, H * 0.12, -H * 0.075])} b={inChest([H * 0.13, -H * 0.33, -H * 0.075])} r={r * 0.75} mat={mats.dark} shadow={shadows} />
          <mesh geometry={AXE} material={mats.metal} position={inChest([-H * 0.112, H * 0.125, -H * 0.075])} quaternion={chestQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.46)))} scale={H} castShadow={shadows} />
          <Tube a={inChest([H * 0.03, -H * 0.12, -H * 0.075])} b={inChest([H * 0.06, -H * 0.18, -H * 0.075])} r={r * 1.05} mat={mats.accent} ends={false} shadow={false} />
        </>
      ) : null}

      {lk.kit.includes('bandana') ? (
        <>
          <mesh material={mats.accent} position={add(sk.j.neck, qRot(sk.chestQ, [0, hr * 0.1, 0]))} quaternion={chestQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)))} castShadow={shadows}>
            <torusGeometry args={[hr * 0.46, hr * 0.1, 8, 18]} />
          </mesh>
          <mesh material={mats.accent} position={inChest([0, -hr * 0.22, hr * 0.5])} quaternion={chestQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)))} castShadow={shadows}>
            <coneGeometry args={[hr * 0.42, hr * 0.7, 3]} />
          </mesh>
        </>
      ) : null}

      {lk.kit.includes('cowbell') ? (
        <mesh material={mats.metal} position={add(sk.j.hipR, qRot(sk.pelvisQ, [-H * 0.01, -H * 0.05, H * 0.02]))} castShadow={shadows}>
          <cylinderGeometry args={[H * 0.012, H * 0.022, H * 0.04, 8]} />
        </mesh>
      ) : null}

      {lk.kit.includes('scarf-wool') ? (
        <>
          <mesh material={mats.wool} position={add(sk.j.neck, qRot(sk.chestQ, [0, hr * 0.1, 0]))} quaternion={chestQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)))} castShadow={shadows}>
            <torusGeometry args={[hr * 0.6, hr * 0.3, 8, 16]} />
          </mesh>
          <Strand pts={trailing([inChest([hr * 0.35, -hr * 0.05, hr * 0.55]), inChest([hr * 0.5, -hr * 1.2, hr * 0.75]), inChest([hr * 0.42, -hr * 2.6, hr * 0.7])])} r={hr * 0.2} mat={mats.wool} shadow={shadows} />
        </>
      ) : null}

      {lk.kit.includes('wick-tin') ? (
        <group position={add(sk.j.handR, [0, -r * 0.5, r * 0.8])}>
          <mesh material={mats.dark}>
            <cylinderGeometry args={[H * 0.016, H * 0.016, H * 0.012, 10]} />
          </mesh>
          <mesh geometry={BALL} material={mats.glint} position={[0, H * 0.012, 0]} scale={H * 0.008} />
        </group>
      ) : null}

      {lk.kit.includes('apron') ? (
        // Tied at the waist, falling to the knee and flaring a little over the thighs: a slice of a
        // cone round the hips, not a slab.
        <group position={add(sk.j.pelvis, qRot(sk.pelvisQ, [0, -H * 0.1, -H * 0.085]))} quaternion={new THREE.Quaternion(...sk.pelvisQ)}>
          <mesh material={mats.apron} castShadow={shadows} receiveShadow>
            <cylinderGeometry args={[H * 0.125, H * 0.17, H * 0.3, 10, 1, true, -0.42, 0.84]} />
          </mesh>
        </group>
      ) : null}

      {lk.kit.includes('bow') ? (
        <group position={inChest([0, hr * 0.02, hr * 0.5])} quaternion={chestQ}>
          <mesh material={mats.paper} position={[hr * 0.66, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow={shadows}>
            <coneGeometry args={[hr * 0.62, hr * 1.25, 4]} />
          </mesh>
          <mesh material={mats.paper} position={[-hr * 0.66, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow={shadows}>
            <coneGeometry args={[hr * 0.62, hr * 1.25, 4]} />
          </mesh>
          <mesh geometry={BALL} material={mats.paper} scale={hr * 0.2} />
        </group>
      ) : null}

      {lk.kit.includes('ruff') ? <Ruff at={add(sk.j.neck, scale(sub(sk.j.neckTop, sk.j.neck), 0.55))} q={chestQ} hr={hr} light={mats.paper} shade={mats.hair} shadows={shadows} /> : null}

      {lk.kit.includes('card-case') ? <mesh geometry={BOX} material={mats.dark} position={add(sk.j.handL, [0, 0, r * 1.2])} quaternion={chestQ} scale={[H * 0.04, H * 0.055, H * 0.008]} castShadow={shadows} /> : null}

      {lk.kit.includes('collar-high') ? (
        // Aemilia's collar: stiff, standing up to the jaw, open a little at the throat.
        <group position={add(sk.j.neck, scale(sub(sk.j.neckTop, sk.j.neck), 0.3))} quaternion={quatTo(sub(sk.j.neckTop, sk.j.neck))}>
          <mesh material={mats.scarf} castShadow={shadows} receiveShadow>
            <cylinderGeometry args={[hr * 0.62, hr * 0.5, hr * 0.95, 16, 1, true, 0.32, Math.PI * 2 - 0.64]} />
          </mesh>
        </group>
      ) : null}

      {lk.kit.includes('scarf-long') ? (
        // Aurelian's scarf: wound twice, high round the throat, one long end down the front.
        <>
          {[0, 1].map((i) => (
            <mesh key={i} material={mats.dark} position={add(sk.j.neck, qRot(sk.chestQ, [0, hr * (0.1 + i * 0.24), 0]))} quaternion={chestQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)))} castShadow={shadows}>
              <torusGeometry args={[hr * (0.54 - i * 0.05), hr * 0.17, 8, 18]} />
            </mesh>
          ))}
          <Strand pts={trailing([inChest([hr * 0.24, hr * 0.06, hr * 0.5]), inChest([hr * 0.32, -hr * 1.2, hr * 0.66]), inChest([hr * 0.28, -hr * 2.5, hr * 0.68]), inChest([hr * 0.24, -hr * 3.5, hr * 0.6])])} r={hr * 0.12} mat={mats.dark} shadow={shadows} />
        </>
      ) : null}

      {lk.kit.includes('shears') ? (
        // Silver shears on a fine chain, hanging at the breastbone: the Capitol's tailor of the Games.
        <>
          <Strand pts={[inChest([-hr * 0.4, hr * 0.12, hr * 0.32]), inChest([-hr * 0.34, -hr * 0.9, hr * 0.62]), inChest([-hr * 0.16, -hr * 1.7, hr * 0.68])]} r={r * 0.14} mat={mats.silver} seg={10} shadow={false} />
          <group position={inChest([-hr * 0.16, -hr * 1.8, hr * 0.7])} quaternion={chestQ}>
            {[-1, 1].map((k) => (
              <React.Fragment key={k}>
                <mesh material={mats.silver} position={[k * hr * 0.035, -hr * 0.4, 0]} rotation={[0, 0, Math.PI + k * 0.07]} scale={[1, 1, 0.3]} castShadow={shadows}>
                  <coneGeometry args={[hr * 0.055, hr * 0.66, 4]} />
                </mesh>
                <mesh material={mats.silver} position={[k * hr * 0.09, hr * 0.02, 0]}>
                  <torusGeometry args={[hr * 0.085, hr * 0.022, 6, 14]} />
                </mesh>
              </React.Fragment>
            ))}
          </group>
        </>
      ) : null}

      {lk.kit.includes('knot-left') ? (
        // One violet thread from Ivo's hank, knotted round her left wrist: two loose ends.
        <group position={add(sk.j.elbowL, scale(sub(sk.j.handL, sk.j.elbowL), 0.86))} quaternion={quatTo(sub(sk.j.handL, sk.j.elbowL))}>
          <mesh material={mats.violet} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r * 1.45, r * 0.2, 6, 20]} />
          </mesh>
          <mesh geometry={BALL} material={mats.violet} position={[r * 1.5, 0, 0]} scale={r * 0.38} />
          <Tube a={[r * 1.6, 0, 0]} b={[r * 2.4, -r * 1.2, r * 0.35]} r={r * 0.13} mat={mats.violet} shadow={false} />
          <Tube a={[r * 1.6, 0, 0]} b={[r * 2.5, -r * 0.7, -r * 0.45]} r={r * 0.13} mat={mats.violet} shadow={false} />
        </group>
      ) : null}

      {coat ? (
        <Coat sk={sk} tone={mats.cloth} to={lk.coat?.to ?? 0.6} rolled={lk.id === 'davin-strake'} shadows={shadows} swing={coatSwing} />
      ) : null}

      {lk.kit.includes('cord-left') ? (
        <group position={add(sk.j.elbowL, scale(sub(sk.j.handL, sk.j.elbowL), 0.86))} quaternion={quatTo(sub(sk.j.handL, sk.j.elbowL))}>
          <mesh material={mats.glint} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r * 2.6, r * 0.5, 6, 16]} />
          </mesh>
          {Array.from({ length: cord?.knots ?? 1 }, (_, i) => (
            <mesh key={i} geometry={BALL} material={mats.glint} position={[r * 2.7, -r * 1.2 * i, 0]} scale={r * 0.85} />
          ))}
        </group>
      ) : null}

      {lk.kit.includes('satchel') ? (
        <>
          <mesh geometry={BOX} material={mats.dark} position={add(sk.j.hipR, qRot(sk.pelvisQ, [-H * 0.06, H * 0.02, 0]))} quaternion={new THREE.Quaternion(...sk.pelvisQ)} scale={[H * 0.06, H * 0.1, H * 0.085]} castShadow={shadows} />
          <Tube a={inChest([H * 0.09, H * 0.0, H * 0.02])} b={add(sk.j.hipR, qRot(sk.pelvisQ, [-H * 0.06, H * 0.07, 0]))} r={r * 0.45} mat={mats.dark} shadow={shadows} />
        </>
      ) : null}

      {lk.kit.includes('pig-ties') ? (
        // Ties round the roots of her bunches, in worn district cloth: never lit, so the two of them at
        // head height can never read as a pair of eyes in the dark.
        <group position={sk.head.c} quaternion={headQ}>
          <group quaternion={hang}>
            {([1, -1] as const).map((sd) => (
              <mesh key={sd} material={mats.scarf} position={[sd * hr * 1.02, hr * 0.5, -hr * 0.37]} rotation={[0, 0, sd * 1.2]}>
                <torusGeometry args={[hr * 0.13, hr * 0.045, 6, 14]} />
              </mesh>
            ))}
          </group>
        </group>
      ) : null}
    </group>
  );
};

/** A long coat hung from the shoulders: a low-poly lathe shell plus sleeves over the arm tubes. */
const Coat: React.FC<{ sk: Skeleton; tone: Mat; to: number; rolled: boolean; shadows: boolean; swing?: [number, number, number] }> = ({ sk, tone, to, rolled, shadows, swing = [0, 0, 0] }) => {
  const H = sk.height;
  const sw = len(sub(sk.j.shoulderL, sk.j.shoulderR)) / 2;
  const top = sk.j.neck;
  const drop = H * to;
  const geo = useMemo(() => {
    const prof = [
      new THREE.Vector2(sk.head.r * 0.62, H * 0.03),
      new THREE.Vector2(sk.head.r * 0.56, 0),
      new THREE.Vector2(sw * 1.02, -H * 0.03),
      new THREE.Vector2(sw * 0.92, -H * 0.2),
      new THREE.Vector2(sw * 0.86, -H * 0.3),
      new THREE.Vector2(sw * 1.05, -drop * 0.75),
      new THREE.Vector2(sw * 1.22, -drop),
    ];
    const g = new THREE.LatheGeometry(prof, 9);
    g.scale(1, 1, 0.62); // flatter front to back
    // Below the waist the skirts trail the body (swing: x, z in metres at the hem, and a turn) and swing past it on a stop.
    if (swing[0] || swing[1] || swing[2]) {
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y >= -H * 0.3) continue;
        const w = Math.pow(Math.min(1, (-y - H * 0.3) / Math.max(1e-3, drop - H * 0.3)), 1.5);
        const a = swing[2] * w;
        const x = pos.getX(i);
        const z = pos.getZ(i);
        pos.setXYZ(i, x * Math.cos(a) + z * Math.sin(a) + swing[0] * w, y, -x * Math.sin(a) + z * Math.cos(a) + swing[1] * w);
      }
      g.computeVertexNormals();
    }
    return g;
  }, [H, sw, drop, sk.head.r, swing.map((v) => v.toFixed(3)).join()]);
  // The coat hangs: it follows the chest's lean but stays upright below the waist.
  const q = new THREE.Quaternion(...sk.chestQ).slerp(new THREE.Quaternion(), 0.45);
  const sleeves: React.ReactNode[] = [];
  for (const k of ['L', 'R'] as const) {
    const s = sk.j[`shoulder${k}`];
    const e = sk.j[`elbow${k}`];
    const h = sk.j[`hand${k}`];
    const end = rolled ? add(e, scale(sub(h, e), 0.42)) : add(e, scale(sub(h, e), 0.9));
    sleeves.push(<Tube key={`${k}u`} a={s} b={e} r={sk.limbR * 2.5} mat={tone} shadow={shadows} />, <Tube key={`${k}f`} a={e} b={end} r={sk.limbR * 2.3} mat={tone} shadow={shadows} />);
    if (rolled) sleeves.push(<Tube key={`${k}r`} a={add(e, scale(sub(h, e), 0.3))} b={end} r={sk.limbR * 3.1} mat={tone} ends={false} shadow={shadows} />);
  }
  return (
    <>
      <mesh geometry={geo} material={tone} position={top} quaternion={q} castShadow={shadows} receiveShadow />
      {sleeves}
    </>
  );
};
