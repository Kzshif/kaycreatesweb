// Many stick figures at once (a reaping crowd, a row of Peacekeepers, the other tributes in the yard),
// drawn as a handful of instanced meshes so a hundred people cost about as much as one. Everyone in it
// is still a person: their own height, clothes, skin and hair, their own way of standing, and their
// own life (breath, weight going from leg to leg, glances, a word to a neighbour, a change of hands),
// all seeded by who they are and driven by the frame.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { C, districtHex } from '../../kit/tokens';
import { ease, hash, jit, vnoise } from '../../kit/noise';
import { ARMS_FOLDED, HANDS_CLASPED, HANDS_ON_HIPS } from './looks';
import { add, blend, layer, norm, qRot, solve, sub, type Pose, type Segment, type V } from './rig';

export type HairStyle = 'crop' | 'long' | 'bun' | 'bare';
/** What one person wears. Anything left out is chosen from the crowd's dress, seeded by who they are. */
export type Wear = { top?: string; bottom?: string; skin?: string; hair?: string; style?: HairStyle; sleeves?: 'long' | 'short' };

export type Extra = {
  at: V;
  facing?: number;
  heightCm: number;
  pose?: Pose;
  /** 0 = their own colours, 1 = deep ash: a crowd recedes into tone. */
  shade?: number;
  child?: boolean;
  /** Who this is: their look, stance and life are seeded from it (defaults to their place in the list). */
  id?: number;
  wear?: Wear;
};

/** What a crowd wears: muted, so the leads' district colours stay the only saturated ones in frame. */
export type Dress = { tops: string[]; bottoms: string[]; skins?: string[]; hairs?: string[]; styles?: [HairStyle, number][]; short?: number };

/** The cast's skin tones (bible/characters/cast.json), light to deep. */
export const SKINS = ['#F2D7C2', '#E8BF9F', '#D9A982', '#C49A6C', '#B27E55', '#8E5C3B', '#6A4230', '#4B2F22'];
const HAIRS = ['#17130F', '#17130F', '#2A1D14', '#3A281C', '#3A281C', '#5E3F2A', '#74391F', '#9F7F4A', '#D2B06A'];
const GREYING = [...HAIRS, '#6E6A64', '#9C9A94', '#BFC2C8'];
const STYLES: [HairStyle, number][] = [
  ['crop', 0.42],
  ['long', 0.36],
  ['bun', 0.16],
  ['bare', 0.06],
];

/** A colour pulled toward ash: a district's colour on an extra still reads, but never competes with a lead's. */
export const muted = (hex: string, k = 0.5) => '#' + new THREE.Color(hex).lerp(new THREE.Color('#4E4E54'), k).getHexString();
/** Tops in the muted colours of these districts: the other tributes, told apart at a glance. */
export const districtTops = (ds: (string | number)[], k = 0.45) => ds.map((d) => muted(districtHex(d), k));

export const DRESS = {
  /** Reaping day: the best clothes there are, washed pale. */
  reaping: {
    tops: ['#C9C2B2', '#A7B0B8', '#A9B29C', '#B5A898', '#8E9EAE', '#B39E98', '#D6CDBA', '#9A958C', '#7F8C96'],
    bottoms: ['#2F3036', '#3B3A3F', '#44403A', '#2B2E36', '#4A4A52', '#35302B'],
    short: 0.25,
  },
  /** Workday clothes: the families came straight from their shifts. */
  families: {
    tops: ['#6F6A62', '#5D6670', '#7A7166', '#55595E', '#837A6C', '#4E5560', '#6B6F66', '#8A8478'],
    bottoms: ['#2A2A2E', '#3A352F', '#2F3238', '#403B35'],
    hairs: GREYING,
    short: 0.15,
  },
  /** Winter coats in a square of snow. */
  coats: {
    tops: ['#3A3733', '#2F3338', '#3D3530', '#33352F', '#2B2B30', '#463E36'],
    bottoms: ['#1F1F23', '#282522', '#2A2C30'],
    hairs: GREYING,
    short: 0,
  },
} satisfies Record<string, Dress>;

// ------------------------------------------------------------------ what they do with their hands
const HANDS_BEHIND: Pose = { armL: { fwd: -0.38, out: 0.12, bend: 1.15, twist: -1.3 }, armR: { fwd: -0.38, out: 0.12, bend: 1.15, twist: -1.3 } };
const HAND_TO_MOUTH: Pose = { armR: { fwd: 0.62, out: -0.12, bend: 2.35, twist: 0.35 } };
/** null is however they hang their arms when they are doing nothing with them. */
const GESTURES: (Pose | null)[] = [null, null, ARMS_FOLDED, HANDS_CLASPED, HANDS_BEHIND, HAND_TO_MOUTH, HANDS_ON_HIPS];

/**
 * How someone moves this frame, on top of how they stand: they breathe, their weight goes from one leg
 * to the other, their eyes wander (the head follows), and now and then they turn to say something to
 * the person beside them. `life` scales it: 0 is a statue, 1 a person, more a fidgety one.
 */
const lifeOf = (seed: number, id: number, t: number, life: number): Pose => {
  const h = (ch: number) => hash(seed, id, ch);
  const n = (ch: number, rate: number) => vnoise(t * rate + h(ch) * 50, id * 1.37 + ch * 9.1, seed) * 2 - 1;
  const ph = Math.sin(2 * Math.PI * t * (0.22 + 0.08 * h(30)) + h(29) * 6.28);
  const shift = Math.sin((2 * Math.PI * t) / (6 + 5 * h(31)) + h(32) * 6.28);
  // A word aside: in some windows of a few seconds they turn to a neighbour, then back.
  const W = 4.5 + 4 * h(40);
  const u0 = t + h(41) * W;
  const k = Math.floor(u0 / W);
  const u = u0 - k * W;
  const talks = hash(seed, id, 1000 + k) < 0.26 * Math.min(1, life);
  const s0 = hash(seed, id, 2000 + k) * Math.max(0.1, W - 2.6);
  const d = 1.3 + hash(seed, id, 3000 + k);
  const side = hash(seed, id, 4000 + k) < 0.5 ? 1 : -1;
  const aside = talks ? ease((u - s0) / 0.4) * (1 - ease((u - s0 - d) / 0.5)) : 0;
  return {
    lean: 0.008 * ph * life + 0.035 * aside,
    side: side * 0.035 * aside,
    sway: 0.012 * shift * life,
    head: { yaw: 0.3 * n(33, 0.13) * life + side * 0.62 * aside, pitch: 0.07 * n(34, 0.19) * life - 0.05 * aside, roll: 0.04 * n(35, 0.11) * life },
    shoulders: { raise: 0.004 * ph * life },
  };
};

/** Every few seconds some of them change what their hands are doing: fold their arms, clasp them, let go. */
const handsOf = (seed: number, id: number, t: number, hang: Pose): Pose => {
  const h = (ch: number) => hash(seed, id, ch);
  const W = 6 + 7 * h(60);
  const v0 = t + h(61) * W;
  const j = Math.floor(v0 / W);
  const v = v0 - j * W;
  // Each person favours two things to do with their hands.
  const g = (jj: number): Pose => GESTURES[Math.floor((hash(seed, id, 5000 + jj) < 0.6 ? h(62) : h(63)) * GESTURES.length)] ?? hang;
  const a = g(j - 1);
  const b = g(j);
  const m = blend({ armL: a.armL ?? hang.armL, armR: a.armR ?? hang.armR }, { armL: b.armL ?? hang.armL, armR: b.armR ?? hang.armR }, ease(v / 0.9));
  return { armL: m.armL, armR: m.armR };
};

// ------------------------------------------------------------------ geometry and materials
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false);
const BALL = new THREE.SphereGeometry(1, 10, 8);
const HEAD = new THREE.SphereGeometry(1, 20, 14);
/** The crown of the head: a dome tilted back so its front edge is the hairline. */
const CAP = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const LUMP = new THREE.SphereGeometry(1, 10, 7);
const UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

const INK = new THREE.MeshStandardMaterial({ color: '#17171A', roughness: 0.95 });

/** A material whose glow takes each instance's own colour (a paper-white glow would grey their clothes out). */
const ownGlow = (glow: number, roughness: number) => {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness, emissive: new THREE.Color('#ffffff'), emissiveIntensity: glow });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#if defined( USE_INSTANCING_COLOR ) || defined( USE_COLOR )\n\ttotalEmissiveRadiance *= vColor.rgb;\n#endif',
    );
  };
  m.customProgramCacheKey = () => 'crowd-own-glow';
  return m;
};

/** A point on the face of a unit head sphere, x across, y up. */
const onFace = (x: number, y: number): V => [x, y, Math.sqrt(Math.max(0.04, 1.03 * 1.03 - x * x - y * y))];
const pick = <T,>(list: T[], u: number): T => list[Math.min(list.length - 1, Math.floor(u * list.length))];
const pickW = (list: [HairStyle, number][], u: number): HairStyle => {
  let s = list.reduce((a, [, w]) => a + w, 0) * u;
  for (const [v, w] of list) if ((s -= w) <= 0) return v;
  return list[list.length - 1][0];
};

type Tones = { top: THREE.Color; bottom: THREE.Color; skin: THREE.Color; shoe: THREE.Color; hair: THREE.Color; style: HairStyle; short: boolean };

/**
 * `dress` clothes the crowd (left out, they are paper-white, as the Peacekeepers are). `life` is how much
 * they move (1 = like people; the Peacekeepers stand at attention at about 0.25). `faces` gives the people
 * near the camera brows (thin worried strokes, inner ends raised) and a mouth (one short line low on the
 * face, corners a little down), fading out with distance and as a head turns away, so the far crowd stays
 * blank and a face in profile never shows a stroke on its outline that reads as an eye.
 */
export const Crowd: React.FC<{ people: Extra[]; glow?: number; seed?: number; shadows?: boolean; faces?: { from: V; range: number }; dress?: Dress; life?: number }> = ({
  people,
  glow = 0.1,
  seed = 11,
  shadows = true,
  faces,
  dress,
  life = 1,
}) => {
  const frame = useCurrentFrame();
  const tubes = useRef<THREE.InstancedMesh>(null);
  const balls = useRef<THREE.InstancedMesh>(null);
  const heads = useRef<THREE.InstancedMesh>(null);
  const caps = useRef<THREE.InstancedMesh>(null);
  const falls = useRef<THREE.InstancedMesh>(null);
  const buns = useRef<THREE.InstancedMesh>(null);
  const brows = useRef<THREE.InstancedMesh>(null);
  const mouths = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => ownGlow(glow, 0.85), [glow]);
  const hairMat = useMemo(() => ownGlow(glow * 0.4, 0.95), [glow]);
  const counts = useMemo(() => {
    const sk = solve({ height: 1.7 }, {});
    return { tubes: sk.segments.length * people.length, balls: (sk.segments.length * 2 + 2) * people.length, heads: people.length };
  }, [people.length]);
  // Each person's colours, settled once: their own if they have them, else seeded from the dress.
  const tones = useMemo<Tones[]>(() => {
    const ash = new THREE.Color(C.ash600);
    return people.map((pp, i) => {
      const id = pp.id ?? i;
      const w = pp.wear ?? {};
      const h = (ch: number) => hash(seed, id, ch);
      const shade = (hex: string) => new THREE.Color(hex).lerp(ash, pp.shade ?? 0);
      const clothed = !!dress || !!pp.wear;
      if (!clothed) {
        const p = shade(C.parchment);
        return { top: p, bottom: p, skin: p, shoe: p, hair: p, style: 'bare' as HairStyle, short: false };
      }
      const d: Dress = dress ?? DRESS.families;
      return {
        top: shade(w.top ?? pick(d.tops, h(70))),
        bottom: shade(w.bottom ?? pick(d.bottoms, h(71))),
        skin: shade(w.skin ?? pick(d.skins ?? SKINS, h(72))),
        shoe: shade('#1B1A1A'),
        hair: shade(w.hair ?? pick(d.hairs ?? HAIRS, h(73))),
        style: w.style ?? pickW(d.styles ?? STYLES, h(74)),
        short: (w.sleeves ?? (h(75) < (d.short ?? 0.2) ? 'short' : 'long')) === 'short',
      };
    });
  }, [people, dress, seed]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const rx = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const yaw = new THREE.Quaternion();
    const t = frame / 30;
    let ti = 0;
    let bi = 0;
    let wi = 0;
    let mi = 0;
    people.forEach((pp, i) => {
      // A person's look comes from their own id, so they stay themselves when others are left out.
      const id = pp.id ?? i;
      const tn = tones[i];
      // Everyone stands a little differently: weight on one leg, a lean, a turn of the head.
      const own: Pose = {
        lean: jit(seed, id * 7 + 1, 0.06) + 0.02,
        sway: jit(seed, id * 7 + 2, 0.012),
        head: { pitch: jit(seed, id * 7 + 3, 0.14) + 0.06, yaw: jit(seed, id * 7 + 4, 0.25) },
        armL: { fwd: jit(seed, id * 7 + 5, 0.12), bend: 0.15 + hash(seed, id, 9) * 0.3 },
        armR: { fwd: jit(seed, id * 7 + 6, 0.12), bend: 0.15 + hash(seed, id, 10) * 0.3 },
        legL: { bend: hash(seed, id, 11) > 0.6 ? 0.15 : 0 },
      };
      const L = life * (pp.child ? 1.3 : 1);
      // Hands are theirs to move unless the shot has put them somewhere.
      const hands = L >= 0.5 && !pp.pose?.armL && !pp.pose?.armR ? handsOf(seed, id, t, own) : {};
      const sk = solve(
        { height: pp.heightCm / 100, head: pp.child ? 0.085 : 0.068, shoulder: pp.child ? 0.1 : 0.098 + jit(seed, id, 0.008) },
        layer({ ...own, ...hands }, pp.pose, L > 0 ? lifeOf(seed, id, t, L) : undefined),
      );
      yaw.setFromAxisAngle(UP, pp.facing ?? 0);
      const toWorld = (v: V) => p.set(v[0], v[1], v[2]).applyQuaternion(yaw).add(new THREE.Vector3(...pp.at));
      const colOf = (c: Segment['cloth']) => (c === 'skin' ? tn.skin : c === 'top' ? tn.top : c === 'sleeve' ? (tn.short ? tn.skin : tn.top) : c === 'bottom' ? tn.bottom : tn.shoe);
      for (const sg of sk.segments) {
        const col = colOf(sg.cloth);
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
        balls.current!.setColorAt(bi, tn.skin);
        bi++;
      }
      const hr = sk.head.r;
      const hq = new THREE.Quaternion(...sk.head.q).premultiply(yaw);
      const hc = toWorld(sk.head.c).clone();
      m.compose(hc, hq, s.set(hr, hr * 1.06, hr));
      heads.current!.setMatrixAt(i, m);
      heads.current!.setColorAt(i, tn.skin);

      // The face, as the lens sees it: how far, and how square on.
      let fade = 0;
      let by = 0.5;
      let ev = 0;
      const worry = 0.05 + hash(seed, id, 21) * 0.13;
      if (faces) {
        const from = new THREE.Vector3(...faces.from);
        const vh = from.clone().sub(hc).applyQuaternion(hq.clone().invert());
        const vl = Math.max(1e-6, vh.length());
        ev = Math.asin(THREE.MathUtils.clamp(vh.y / vl, -1, 1));
        // Placed where the lens sees the upper third of the face (see Figure's brows).
        by = Math.sin(THREE.MathUtils.clamp(0.52 + ev, 0.09, 0.87));
        const near = THREE.MathUtils.clamp((faces.range - hc.distanceTo(from)) / 2.5, 0, 1);
        const square = THREE.MathUtils.clamp((vh.z / vl - 0.35) / 0.25, 0, 1);
        fade = near * square;
      }

      // Hair, in the head's own frame: a cap over the crown with its front edge above the brows, and for
      // some a fall of long hair down the back, or a bun.
      const tilt = faces && fade > 0 ? THREE.MathUtils.clamp(Math.asin(Math.min(0.97, by + 0.06 + worry + 0.1)), 0.72, 1.25) : 0.82;
      const local = (x: number, y: number, z: number) => hc.clone().add(new THREE.Vector3(x * hr, y * hr, z * hr).applyQuaternion(hq));
      if (tn.style === 'bare') {
        caps.current!.setMatrixAt(i, ZERO);
      } else {
        m.compose(hc, hq, s.set(hr * 1.05, hr * 1.1, hr * 1.05)).multiply(rx.makeRotationX(-tilt));
        caps.current!.setMatrixAt(i, m);
      }
      caps.current!.setColorAt(i, tn.hair);
      if (tn.style === 'long') falls.current!.setMatrixAt(i, m.compose(local(0, -0.5, -0.52), hq, s.set(hr * 0.97, hr * 1.2, hr * 0.55)));
      else falls.current!.setMatrixAt(i, ZERO);
      falls.current!.setColorAt(i, tn.hair);
      if (tn.style === 'bun') buns.current!.setMatrixAt(i, m.compose(local(0, 0.5, -0.92), hq, s.set(hr * 0.38, hr * 0.38, hr * 0.38)));
      else buns.current!.setMatrixAt(i, ZERO);
      buns.current!.setColorAt(i, tn.hair);

      if (faces && brows.current) {
        const face = (x: number, y: number) => toWorld(add(sk.head.c, qRot(sk.head.q, onFace(x, y).map((c) => c * hr) as V))).clone();
        for (const sd of [1, -1]) {
          const a = face(sd * 0.14, by + 0.06 + worry);
          const b = face(sd * 0.52, by);
          const d = b.clone().sub(a);
          q.setFromUnitVectors(UP, d.clone().normalize());
          s.set(hr * 0.045 * fade, d.length() * (fade > 0 ? 1 : 0), hr * 0.045 * fade);
          m.compose(a.clone().add(d.multiplyScalar(0.5)), q, s);
          brows.current.setMatrixAt(wi++, m);
        }
        if (mouths.current) {
          // The mouth: MOUTH_DROP (Figure) below the middle of the face as the lens sees it, two strokes
          // meeting a little above the corners, so the line bows down at its ends (a held, worried mouth).
          const my = Math.sin(THREE.MathUtils.clamp(ev - 0.46, -0.95, 0.3));
          const droop = 0.015 + worry * 0.15;
          const c0 = face(0, my + droop * 0.4);
          for (const sd of [1, -1]) {
            const e = face(sd * 0.17, my - droop);
            const d = e.clone().sub(c0);
            q.setFromUnitVectors(UP, d.clone().normalize());
            s.set(hr * 0.032 * fade, d.length() * (fade > 0 ? 1 : 0), hr * 0.032 * fade);
            m.compose(c0.clone().add(d.multiplyScalar(0.5)), q, s);
            mouths.current.setMatrixAt(mi++, m);
          }
        }
      }
    });
    for (const im of [tubes.current!, balls.current!, heads.current!, caps.current!, falls.current!, buns.current!, ...(faces && brows.current ? [brows.current] : []), ...(faces && mouths.current ? [mouths.current] : [])]) {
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
      <instancedMesh ref={caps} args={[CAP, hairMat, counts.heads]} castShadow={shadows} receiveShadow frustumCulled={false} />
      <instancedMesh ref={falls} args={[LUMP, hairMat, counts.heads]} castShadow={shadows} receiveShadow frustumCulled={false} />
      <instancedMesh ref={buns} args={[LUMP, hairMat, counts.heads]} castShadow={shadows} receiveShadow frustumCulled={false} />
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
