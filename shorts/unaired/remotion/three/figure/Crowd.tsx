// Many stick figures at once (a reaping crowd, a row of Peacekeepers, a stand of spectators), drawn
// as three instanced meshes so a hundred people cost about as much as three. Each person still has
// their own height, posture and breath, all seeded and driven by the frame.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { C } from '../../kit/tokens';
import { hash, jit } from '../../kit/noise';
import { add, layer, norm, qRot, solve, sub, type Pose, type V } from './rig';

export type Extra = {
  at: V;
  facing?: number;
  heightCm: number;
  pose?: Pose;
  /** 0 = paper-white, 1 = deep ash: a crowd recedes into tone. */
  shade?: number;
  child?: boolean;
  /** Who this is: their pose and breath are seeded from it (defaults to their place in the list). */
  id?: number;
};

const CYL = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false);
const BALL = new THREE.SphereGeometry(1, 10, 8);
const HEAD = new THREE.SphereGeometry(1, 20, 14);
const UP = new THREE.Vector3(0, 1, 0);

const INK = new THREE.MeshStandardMaterial({ color: '#17171A', roughness: 0.95 });

/** A point on the face of a unit head sphere, x across, y up. */
const onFace = (x: number, y: number): V => [x, y, Math.sqrt(Math.max(0.04, 1.03 * 1.03 - x * x - y * y))];

/**
 * `faces` gives the people near the camera brows (thin worried strokes, inner ends raised) and a mouth
 * (one short line low on the face, its corners a little down), both fading out with distance, so the
 * far crowd stays blank paper and never shows a pair of dots that read as eyes. Leave it out for a
 * faceless crowd (the Peacekeepers).
 */
export const Crowd: React.FC<{ people: Extra[]; glow?: number; seed?: number; shadows?: boolean; faces?: { from: V; range: number } }> = ({ people, glow = 0.1, seed = 11, shadows = true, faces }) => {
  const frame = useCurrentFrame();
  const tubes = useRef<THREE.InstancedMesh>(null);
  const balls = useRef<THREE.InstancedMesh>(null);
  const heads = useRef<THREE.InstancedMesh>(null);
  const brows = useRef<THREE.InstancedMesh>(null);
  const mouths = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, emissive: new THREE.Color(C.parchment), emissiveIntensity: glow }), [glow]);
  const counts = useMemo(() => {
    const sk = solve({ height: 1.7 }, {});
    return { tubes: sk.segments.length * people.length, balls: (sk.segments.length * 2 + 2) * people.length, heads: people.length };
  }, [people.length]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const col = new THREE.Color();
    const yaw = new THREE.Quaternion();
    let ti = 0;
    let bi = 0;
    let wi = 0;
    let mi = 0;
    people.forEach((pp, i) => {
      // A person's look comes from their own id, so they stay themselves when others are left out.
      const id = pp.id ?? i;
      const k = hash(seed, id);
      const t = frame / 30;
      const ph = Math.sin(2 * Math.PI * t * (0.22 + 0.08 * k) + k * 6.28);
      // Everyone stands a little differently: weight on one leg, a lean, a turn of the head.
      const own: Pose = {
        lean: jit(seed, id * 7 + 1, 0.06) + 0.02,
        sway: jit(seed, id * 7 + 2, 0.012),
        head: { pitch: jit(seed, id * 7 + 3, 0.14) + 0.06, yaw: jit(seed, id * 7 + 4, 0.25) },
        armL: { fwd: jit(seed, id * 7 + 5, 0.12), bend: 0.15 + hash(seed, id, 9) * 0.3 },
        armR: { fwd: jit(seed, id * 7 + 6, 0.12), bend: 0.15 + hash(seed, id, 10) * 0.3 },
        legL: { bend: hash(seed, id, 11) > 0.6 ? 0.15 : 0 },
        shoulders: { raise: ph * 0.003 },
      };
      const sk = solve({ height: pp.heightCm / 100, head: pp.child ? 0.085 : 0.068, shoulder: pp.child ? 0.1 : 0.098 + jit(seed, id, 0.008) }, layer(own, pp.pose));
      yaw.setFromAxisAngle(UP, pp.facing ?? 0);
      const shade = pp.shade ?? 0;
      col.set(C.parchment).lerp(new THREE.Color(C.ash600), shade);
      const toWorld = (v: V) => p.set(v[0], v[1], v[2]).applyQuaternion(yaw).add(new THREE.Vector3(...pp.at));
      for (const sg of sk.segments) {
        const a = toWorld(sg.a).clone();
        const b = toWorld(sg.b).clone();
        const d = b.clone().sub(a);
        q.setFromUnitVectors(UP, d.clone().normalize());
        s.set(sg.r, d.length(), sg.r);
        m.compose(a.clone().add(d.multiplyScalar(0.5)), q, s);
        tubes.current!.setMatrixAt(ti, m);
        tubes.current!.setColorAt(ti, col);
        ti++;
        for (const e of [sg.a, sg.b]) {
          m.compose(toWorld(e).clone(), q.identity(), s.set(sg.r, sg.r, sg.r));
          balls.current!.setMatrixAt(bi, m);
          balls.current!.setColorAt(bi, col);
          bi++;
        }
      }
      for (const h of [sk.j.handL, sk.j.handR]) {
        m.compose(toWorld(h).clone(), q.identity(), s.set(sk.limbR * 1.5, sk.limbR * 1.5, sk.limbR * 1.5));
        balls.current!.setMatrixAt(bi, m);
        balls.current!.setColorAt(bi, col);
        bi++;
      }
      const hq = new THREE.Quaternion(...sk.head.q).premultiply(yaw);
      m.compose(toWorld(sk.head.c).clone(), hq, s.set(sk.head.r, sk.head.r * 1.06, sk.head.r));
      heads.current!.setMatrixAt(i, m);
      heads.current!.setColorAt(i, col);
      if (faces && brows.current) {
        const hc = toWorld(sk.head.c).clone();
        const fade = Math.min(1, Math.max(0, (faces.range - hc.distanceTo(new THREE.Vector3(...faces.from))) / 2.5));
        const worry = 0.05 + hash(seed, id, 21) * 0.13;
        // Placed where the lens sees the upper third of the face (see Figure's brows).
        const vh = new THREE.Vector3(...faces.from).sub(hc).applyQuaternion(hq.clone().invert());
        const ev = Math.asin(THREE.MathUtils.clamp(vh.y / Math.max(1e-6, vh.length()), -1, 1));
        const by = Math.sin(THREE.MathUtils.clamp(0.52 + ev, 0.09, 0.87));
        for (const sd of [1, -1]) {
          const hr = sk.head.r;
          const local = (x: number, y: number) => toWorld(add(sk.head.c, qRot(sk.head.q, onFace(x, y).map((c) => c * hr) as V))).clone();
          const a = local(sd * 0.14, by + 0.06 + worry);
          const b = local(sd * 0.52, by);
          const d = b.clone().sub(a);
          q.setFromUnitVectors(UP, d.clone().normalize());
          s.set(hr * 0.045 * fade, d.length() * (fade > 0 ? 1 : 0), hr * 0.045 * fade);
          m.compose(a.clone().add(d.multiplyScalar(0.5)), q, s);
          brows.current.setMatrixAt(wi++, m);
        }
        if (mouths.current) {
          // The mouth: MOUTH_DROP (Figure) below the middle of the face as the lens sees it, two strokes
          // meeting a little above the corners, so the line bows down at its ends (a held, worried mouth).
          const hr = sk.head.r;
          const my = Math.sin(THREE.MathUtils.clamp(ev - 0.46, -0.95, 0.3));
          const local = (x: number, y: number) => toWorld(add(sk.head.c, qRot(sk.head.q, onFace(x, y).map((c) => c * hr) as V))).clone();
          const droop = 0.015 + worry * 0.15;
          const c0 = local(0, my + droop * 0.4);
          for (const sd of [1, -1]) {
            const e = local(sd * 0.17, my - droop);
            const d = e.clone().sub(c0);
            q.setFromUnitVectors(UP, d.clone().normalize());
            s.set(hr * 0.032 * fade, d.length() * (fade > 0 ? 1 : 0), hr * 0.032 * fade);
            m.compose(c0.clone().add(d.multiplyScalar(0.5)), q, s);
            mouths.current.setMatrixAt(mi++, m);
          }
        }
      }
    });
    for (const im of [tubes.current!, balls.current!, heads.current!, ...(faces && brows.current ? [brows.current] : []), ...(faces && mouths.current ? [mouths.current] : [])]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
    }
  });

  return (
    <>
      <instancedMesh ref={tubes} args={[CYL, mat, counts.tubes]} castShadow={shadows} receiveShadow frustumCulled={false} />
      <instancedMesh ref={balls} args={[BALL, mat, counts.balls]} castShadow={shadows} receiveShadow frustumCulled={false} />
      <instancedMesh ref={heads} args={[HEAD, mat, counts.heads]} castShadow={shadows} receiveShadow frustumCulled={false} />
      {faces ? <instancedMesh ref={brows} args={[CYL, INK, people.length * 2]} frustumCulled={false} /> : null}
      {faces ? <instancedMesh ref={mouths} args={[CYL, INK, people.length * 2]} frustumCulled={false} /> : null}
    </>
  );
};

/** People standing in rows: n rows of m, spaced, centred on `at`, facing `facing`. */
export const rows = (o: { at: V; rows: number; per: number; dx: number; dz: number; facing?: number; heightCm: [number, number]; seed?: number; shadeBack?: number; jitter?: number; child?: boolean }): Extra[] => {
  const out: Extra[] = [];
  const seed = o.seed ?? 5;
  for (let r = 0; r < o.rows; r++)
    for (let c = 0; c < o.per; c++) {
      const i = r * o.per + c;
      const x = o.at[0] + (c - (o.per - 1) / 2) * o.dx + jit(seed, i * 3, o.jitter ?? 0.08);
      const z = o.at[2] + r * o.dz + jit(seed, i * 3 + 1, o.jitter ?? 0.08);
      const h = o.heightCm[0] + hash(seed, i, 5) * (o.heightCm[1] - o.heightCm[0]);
      out.push({ at: [x, o.at[1], z], facing: (o.facing ?? 0) + jit(seed, i * 3 + 2, 0.12), heightCm: h, shade: o.shadeBack ? (r / Math.max(1, o.rows - 1)) * o.shadeBack : 0, child: o.child });
    }
  return out;
};

export { norm, sub };
