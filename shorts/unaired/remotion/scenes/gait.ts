// How the figures move, shared by the scenes of the Stair from File 005 on: walking, running, climbing,
// crouching, and the arithmetic of poses. (QuarryScene, File 004, keeps its own copies so its cached
// plates stay valid; move it onto these the next time File 004 is re-rendered.)
import { look } from '../three/figure/looks';
import { layer, solve, type Pose, type Skeleton } from '../three/figure/rig';
import type { V3 } from '../three/Stage';
import { hash } from '../kit/noise';
import type { Actor } from './acting';

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, x: number) => {
  // An edge at Infinity (a moment that never comes) or a == b makes the ratio NaN, and a NaN angle
  // drops whatever it turns (a head, a limb) from the frame: treat those as a step at a.
  const r = (x - a) / (b - a);
  const u = Number.isNaN(r) ? (x < a ? 0 : 1) : clamp01(r);
  return u * u * (3 - 2 * u);
};
export const lerp = (a: number, b: number, w: number) => a + (b - a) * w;
export const lerpV = (a: V3, b: V3, w: number): V3 => [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)];
export const addV = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const subV = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const rotY = (v: V3, a: number): V3 => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
/** The facing (yaw, 0 = +z) that turns a figure at `from` toward `to`. */
export const facingTo = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2]);
export const ALL: ('armL' | 'armR' | 'legL' | 'legR' | 'head' | 'lean')[] = ['armL', 'armR', 'legL', 'legR', 'head', 'lean'];

/** A walk: legs swing, the forward-swinging knee bends, the arms counter-swing. Phase in radians. */
export const walk = (phase: number, arms = 1, stride = 0.36): Pose => {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  return {
    legL: { fwd: stride * s, bend: 0.1 + Math.max(0, c) * 0.65 },
    legR: { fwd: -stride * s, bend: 0.1 + Math.max(0, -c) * 0.65 },
    armL: { fwd: -0.22 * s * arms, bend: 0.25 },
    armR: { fwd: 0.22 * s * arms, bend: 0.25 },
    lean: 0.04,
  };
};
/** A run on stone: long swing, high knees, arms pumping, leaning in. */
export const run = (phase: number): Pose => {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  return {
    legL: { fwd: 0.62 * s + 0.1, bend: 0.25 + Math.max(0, c) * 1.25 },
    legR: { fwd: -0.62 * s + 0.1, bend: 0.25 + Math.max(0, -c) * 1.25 },
    armL: { fwd: -0.6 * s + 0.15, out: 0.12, bend: 1.25 },
    armR: { fwd: 0.6 * s + 0.15, out: 0.12, bend: 1.25 },
    lean: 0.24,
    head: { pitch: -0.05 },
  };
};
/** Climbing a ladder: hands reach rung over rung, the feet step up (or down) between them. */
export const climb = (phase: number): Pose => {
  const s = Math.sin(phase);
  return {
    lean: 0.06,
    armL: { fwd: 2.45 + 0.25 * s, out: 0.18, bend: 0.55 - 0.3 * s },
    armR: { fwd: 2.45 - 0.25 * s, out: 0.18, bend: 0.55 + 0.3 * s },
    legL: { fwd: 0.35 + 0.35 * s, out: 0.1, bend: 0.5 + 0.5 * s },
    legR: { fwd: 0.35 - 0.35 * s, out: 0.1, bend: 0.5 - 0.5 * s },
    head: { pitch: 0.25 },
  };
};
/**
 * Bent double in a low tunnel: short steps, knees deep, one hand out ahead in the dark (not touching:
 * Wynn told them not to touch the walls), the head down and turned up to see.
 */
export const stoop = (phase: number, depth = 1): Pose => {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  return {
    crouch: 0.28 * depth,
    lean: 0.42 * depth,
    legL: { fwd: 0.2 * s + 0.15 * depth, bend: 0.55 * depth + Math.max(0, c) * 0.45 },
    legR: { fwd: -0.2 * s + 0.15 * depth, bend: 0.55 * depth + Math.max(0, -c) * 0.45 },
    armL: { fwd: 0.9 + 0.08 * s, out: 0.18, bend: 0.5 },
    armR: { fwd: 0.35 - 0.1 * s, out: 0.12, bend: 0.6 },
    head: { pitch: -0.45 * depth },
  };
};
/**
 * Sitting on the stone, knees up, forearms over them and the hands together in front of the shins.
 * Measured on the rig (rig.solve): the hips rest 8 cm off the ground, the knees 32 cm up, the feet
 * flat 0.6 m out in front. Free every part of the resting posture when using it.
 */
export const SIT: Pose = {
  legL: { fwd: 2.2, out: 0.1, bend: 1.45 },
  legR: { fwd: 2.15, out: 0.14, bend: 1.4 },
  armL: { fwd: 0.75, out: 0.1, bend: 1.3, twist: 0.9 },
  armR: { fwd: 0.75, out: 0.1, bend: 1.3, twist: 0.9 },
  lean: 0.25,
};

/** A pose with every number scaled (a gait faded in or out). */
export function scalePose(p: Pose, k: number): Pose {
  const s = (v: unknown): unknown => (typeof v === 'number' ? v * k : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v as object).map(([a, b]) => [a, s(b)])) : v);
  return s(p) as Pose;
}
/** Two poses mixed, number by number (missing numbers count as 0). */
export function blendPose(a: Pose, b: Pose, w: number): Pose {
  return layer(scalePose(a, 1 - w), scalePose(b, w)) as Pose;
}

/** Footfalls of a walk or run at phase rate w (radians a second, plus an offset), between two times. */
export const strikes = (w: number, offset: number, from: number, to: number): number[] => {
  const out: number[] = [];
  for (let k = 0; k < 60; k++)
    for (const p of [Math.PI / 2, (3 * Math.PI) / 2]) {
      const t = (p + 2 * Math.PI * k - offset) / w;
      if (t >= from && t <= to) out.push(Math.round(t * 100) / 100);
    }
  return out.sort((a, b) => a - b);
};

/** The breathing and drift Figure adds on top of a pose (Figure.tsx), so a hand can be found exactly. */
export const lifeOf = (who: string, frame: number, breath: number): Pose => {
  const lk = look(who);
  const seed = hash(lk.heightCm, lk.id.length, lk.id.charCodeAt(0));
  const t = frame / 30;
  const bpm = (lk.breath ?? 14) * (0.85 + 0.3 * seed);
  const ph = Math.sin((2 * Math.PI * (t * bpm)) / 60 + seed * 6.28);
  const sway = Math.sin((2 * Math.PI * t) / (6.5 + seed * 3) + seed * 4) * 0.004;
  const drift = Math.sin((2 * Math.PI * t) / (4.1 + seed * 2) + seed * 9);
  return { shoulders: { raise: ph * 0.0032 * breath }, lean: -ph * 0.006 * breath, sway, head: { pitch: drift * 0.012, yaw: Math.sin((2 * Math.PI * t) / 7.3 + seed) * 0.015 } };
};
/** The skeleton Figure will draw for this actor at this frame. */
export const skeletonOf = (who: string, a: Actor, frame: number): Skeleton => {
  const lk = look(who);
  const rest = a.free?.length ? Object.fromEntries(Object.entries(lk.posture).filter(([k]) => !a.free!.includes(k as never))) : lk.posture;
  return solve({ height: lk.heightCm / 100, ...lk.build }, layer(rest as Pose, lifeOf(who, frame, a.breath), a.pose));
};
export const jointOf = (sk: Skeleton, a: Actor, joint: keyof Skeleton['j']): V3 => addV(a.mark, rotY(sk.j[joint] as V3, a.facing));
