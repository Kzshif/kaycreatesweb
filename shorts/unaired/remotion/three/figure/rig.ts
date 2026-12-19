// The stick-figure skeleton as pure maths: a pose in, joint positions out. No three.js here, so the
// rig can be tested in Node. Units are metres; the figure stands at the origin facing +Z, with its
// left hand on +X. Angles are radians.

import { hash, vnoise } from '../../kit/noise';

export type V = [number, number, number];
export type Q = [number, number, number, number]; // x, y, z, w

export type Limb = {
  /** Swing forward (+) or back (-) from hanging straight down. */
  fwd?: number;
  /** Lift out to the side, away from the body. */
  out?: number;
  /** Elbow or knee bend. Elbows fold forward, knees fold back. */
  bend?: number;
  /** Turns the plane the elbow or knee folds in, around the upper bone. + turns it toward the body's midline. */
  twist?: number;
  /** Legs only: the pitch of the foot. + lifts the heel onto the toes (a push-off), - lifts the toes (a heel strike). */
  foot?: number;
};

export type Brows = {
  /** Inner ends up (+, worried or sad) or down (-, angry). */
  inner?: number;
  /** Outer ends up (+) or down (-, tired). */
  outer?: number;
  /** Both brows up (+, surprise) or down (-, guarded). */
  lift?: number;
  /** 0..1: inner ends drawn together and down (a frown of effort). */
  furrow?: number;
  /** + raises the left brow, lowers the right. */
  asym?: number;
};

/**
 * The mouth: one line low on the face, or one dark shape when it opens. Never a dot and never a pair,
 * so it can never be taken for an eye. Talking drives open, wide and round from the voice; the rest is
 * acting (and the brows lend it a default: worried brows turn the corners down, a furrow presses the
 * lips thin).
 */
export type Mouth = {
  /** 0..1: the jaw drops (talking, a gasp, out of breath). */
  open?: number;
  /** Corners up (+, a smile) or down (-, a frown). */
  smile?: number;
  /** 0..1: wider (a bright vowel, a grin). */
  wide?: number;
  /** 0..1: rounder and narrower (oo, oh, a whistle). */
  round?: number;
  /** 0..1: lips pressed thin (resolve, anger, holding something back). */
  tight?: number;
  /** + raises the left corner and lowers the right (a half-smile, a smirk). */
  asym?: number;
};

export type Pose = {
  lean?: number; // spine pitch, + forward
  side?: number; // spine roll, + toward the figure's left
  twist?: number; // spine yaw, + toward the figure's left
  sway?: number; // pelvis shift, fraction of height, + to the left
  crouch?: number; // 0..1, both knees
  toes?: number; // 0..1, up on the toes (heels lifted)
  head?: { pitch?: number; yaw?: number; roll?: number }; // pitch + looks down
  shoulders?: { raise?: number; fwd?: number }; // fraction of height; slump = raise < 0, fwd > 0
  armL?: Limb;
  armR?: Limb;
  legL?: Limb;
  legR?: Limb;
  brows?: Brows;
  mouth?: Mouth;
  /** How much of the figure's own life (rig.life; breathing aside) to hold back, 0..1: the body's weight shifts, the head's wander, a hand's fidget. Gestures set it while a hand is placed. */
  quiet?: { body?: number; head?: number; armL?: number; armR?: number };
  /** Follow-through for what hangs off the figure (hair, scarf, coat tails): scenes/acting.ts fills it, Figure draws it. */
  lag?: Lag;
  /** Hands sent to points in the world (reachArms): scenes/acting.ts fills it from its reach and take gestures. */
  reach?: { L?: Reach; R?: Reach };
};

/**
 * Where a spring hung on the body is, less where the body is (rig.trail): figure-local metres (x to its
 * left, z ahead) and radians (turn, the head's yaw and pitch, the lean). Moving off, it is behind; on a
 * stop it swings past.
 */
export type Lag = { x?: number; z?: number; turn?: number; yaw?: number; pitch?: number; lean?: number };

export type Build = {
  height: number; // metres, standing
  shoulder?: number; // half-width, fraction of height
  hip?: number; // half-width, fraction of height
  limb?: number; // tube radius, fraction of height
  head?: number; // head radius, fraction of height (children's heads are bigger)
  arms?: number; // arm length multiplier
  /** How far the shoulders drop below the base of the neck, fraction of height. Square shoulders drop less. */
  slope?: number;
  legs?: number; // leg length multiplier
};

/** `cloth` says what covers the segment: the figure colours it with the skin or that part of the clothes. */
export type Segment = { a: V; b: V; r: number; part: string; cloth: 'skin' | 'top' | 'sleeve' | 'bottom' | 'shoe' };

export type Skeleton = {
  j: Record<string, V>;
  segments: Segment[];
  head: { c: V; q: Q; r: number };
  chestQ: Q;
  pelvisQ: Q;
  limbR: number;
  height: number;
  /** World y of the soles: the figure is grounded so the lower foot touches y = 0. */
  ground: number;
};

// ------------------------------------------------------------------ vectors and quaternions
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V): V => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export const qAxis = (axis: V, angle: number): Q => {
  const n = norm(axis);
  const s = Math.sin(angle / 2);
  return [n[0] * s, n[1] * s, n[2] * s, Math.cos(angle / 2)];
};
export const qMul = (a: Q, b: Q): Q => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const qRot = (q: Q, v: V): V => {
  // v' = q v q*
  const [x, y, z, w] = q;
  const ix = w * v[0] + y * v[2] - z * v[1];
  const iy = w * v[1] + z * v[0] - x * v[2];
  const iz = w * v[2] + x * v[1] - y * v[0];
  const iw = -x * v[0] - y * v[1] - z * v[2];
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
};
const I: Q = [0, 0, 0, 1];
/** + tips "up" toward +Z (forward). */
export const pitchQ = (a: number): Q => qAxis([1, 0, 0], a);
/** + tips "up" toward +X (the figure's left). */
export const rollQ = (a: number): Q => qAxis([0, 0, 1], -a);
/** + turns "forward" toward +X (the figure's left). */
export const yawQ = (a: number): Q => qAxis([0, 1, 0], a);

/** Rotate v about a unit axis by angle (Rodrigues). */
const turn = (v: V, axis: V, angle: number): V => qRot(qAxis(axis, angle), v);

/** Direction of a limb hanging from its root, before bending: swing forward, then out to the side. */
const limbDir = (fwd: number, out: number, side: number): V => [
  side * Math.sin(out),
  -Math.cos(out) * Math.cos(fwd),
  Math.cos(out) * Math.sin(fwd),
];

/**
 * The lower bone's direction. Elbows fold toward `hint` (forward, rising to up as the arm lifts);
 * knees fold toward its opposite. `twist` turns the fold plane around the upper bone.
 */
const foldDir = (upper: V, hint: V, bend: number, twist: number, side: number): V => {
  let axis = cross(upper, hint);
  if (len(axis) < 1e-6) axis = [-1, 0, 0];
  axis = norm(axis);
  if (twist) axis = turn(axis, upper, side * twist);
  return turn(upper, axis, bend);
};

// ------------------------------------------------------------------ the solver
export function solve(build: Build, pose: Pose = {}): Skeleton {
  const Hm = build.height;
  const hr = (build.head ?? 0.068) * Hm;
  const limbR = (build.limb ?? 0.0105) * Hm * 1.2;
  const sw = (build.shoulder ?? 0.1) * Hm;
  const hw = (build.hip ?? 0.052) * Hm;
  const arms = build.arms ?? 1;
  const legs = build.legs ?? 1;
  // Proportions of a figure about seven heads tall. A bigger head (a child) shortens the body.
  const body = Hm - 1.92 * hr - limbR; // from the soles to the base of the head
  const legLen = body * 0.585 * legs;
  const thigh = legLen * 0.51;
  const shin = legLen * 0.49;
  const spineLen = body * 0.36;
  const neckLen = body * 0.055;
  const upperArm = body * 0.215 * arms;
  const foreArm = body * 0.2 * arms;
  const foot = 0.085 * Hm;

  const crouch = pose.crouch ?? 0;
  const lean = (pose.lean ?? 0) + crouch * 0.38;
  const pelvisQ = qMul(yawQ((pose.twist ?? 0) * 0.3), I);
  const chestQ = qMul(pelvisQ, qMul(yawQ((pose.twist ?? 0) * 0.7), qMul(pitchQ(lean), rollQ(pose.side ?? 0))));

  const j: Record<string, V> = {};
  j.pelvis = [(pose.sway ?? 0) * Hm, legLen, 0];
  j.chest = add(j.pelvis, qRot(chestQ, [0, spineLen, 0]));
  const sh = pose.shoulders ?? {};
  const sRaise = (sh.raise ?? 0) * Hm;
  const sFwd = (sh.fwd ?? 0) * Hm;
  const drop = (build.slope ?? 0.024) * Hm;
  j.shoulderL = add(j.chest, qRot(chestQ, [sw, sRaise - drop, sFwd]));
  j.shoulderR = add(j.chest, qRot(chestQ, [-sw, sRaise - drop, sFwd]));
  j.hipL = add(j.pelvis, qRot(pelvisQ, [hw, 0, 0]));
  j.hipR = add(j.pelvis, qRot(pelvisQ, [-hw, 0, 0]));

  // Neck and head. The neck takes part of the head's nod so the head never snaps on a hinge.
  const hp = pose.head ?? {};
  const neckQ = qMul(chestQ, pitchQ((hp.pitch ?? 0) * 0.45));
  j.neck = add(j.chest, qRot(chestQ, [0, sRaise * 0.5, sFwd * 0.6]));
  j.neckTop = add(j.neck, qRot(neckQ, [0, neckLen, 0]));
  const headQ = qMul(chestQ, qMul(yawQ(hp.yaw ?? 0), qMul(pitchQ(hp.pitch ?? 0), rollQ(hp.roll ?? 0))));
  const headC = add(j.neckTop, qRot(headQ, [0, hr * 0.92, 0]));

  // Arms: the shoulder joint, then the fold at the elbow.
  for (const [s, key] of [
    [1, 'L'],
    [-1, 'R'],
  ] as const) {
    const a = (key === 'L' ? pose.armL : pose.armR) ?? {};
    const fwd = a.fwd ?? 0.04;
    const out = a.out ?? 0.07;
    const upperLocal = limbDir(fwd, out, s);
    const hint: V = [0, Math.sin(fwd), Math.cos(fwd)];
    const lowerLocal = foldDir(upperLocal, hint, a.bend ?? 0.14, a.twist ?? 0, s);
    const shoulder = j[`shoulder${key}`];
    j[`elbow${key}`] = add(shoulder, scale(qRot(chestQ, upperLocal), upperArm));
    j[`hand${key}`] = add(j[`elbow${key}`], scale(qRot(chestQ, lowerLocal), foreArm));
  }

  // Legs: the hip joint, then the knee folding back.
  const toes = pose.toes ?? 0;
  for (const [s, key] of [
    [1, 'L'],
    [-1, 'R'],
  ] as const) {
    const l = (key === 'L' ? pose.legL : pose.legR) ?? {};
    const fwd = (l.fwd ?? 0) + crouch * 0.95;
    const out = l.out ?? 0.03;
    const upperLocal = limbDir(fwd, out, s);
    const hint: V = [0, -Math.sin(fwd), -Math.cos(fwd)];
    const lowerLocal = foldDir(upperLocal, hint, (l.bend ?? 0) + crouch * 1.75, l.twist ?? 0, s);
    const hip = j[`hip${key}`];
    j[`knee${key}`] = add(hip, scale(qRot(pelvisQ, upperLocal), thigh));
    j[`ankle${key}`] = add(j[`knee${key}`], scale(qRot(pelvisQ, lowerLocal), shin));
    // The foot points forward, level with the ground, lifted at the heel when up on the toes.
    const fdir = qRot(pelvisQ, [0, -(toes + (l.foot ?? 0)) * 0.55, 1]);
    j[`toe${key}`] = add(j[`ankle${key}`], scale(norm(fdir), foot));
  }

  // Ground the figure: the lowest foot point rests on y = 0 (with a tube radius of clearance).
  const lowest = Math.min(j.ankleL[1], j.ankleR[1], j.toeL[1], j.toeR[1]);
  const lift = limbR - lowest;
  for (const k of Object.keys(j)) j[k] = add(j[k], [0, lift, 0]);
  const head = { c: add(headC, [0, lift, 0]), q: headQ, r: hr };

  const r = limbR;
  const segments: Segment[] = [
    { a: j.pelvis, b: j.chest, r: r * 1.15, part: 'spine', cloth: 'top' },
    { a: j.neck, b: j.neckTop, r: r * 0.95, part: 'neck', cloth: 'skin' },
    { a: j.neck, b: j.shoulderL, r, part: 'shoulders', cloth: 'top' },
    { a: j.neck, b: j.shoulderR, r, part: 'shoulders', cloth: 'top' },
    { a: j.hipL, b: j.hipR, r, part: 'hips', cloth: 'bottom' },
    { a: j.shoulderL, b: j.elbowL, r, part: 'armL', cloth: 'top' },
    { a: j.elbowL, b: j.handL, r: r * 0.92, part: 'armL', cloth: 'sleeve' },
    { a: j.shoulderR, b: j.elbowR, r, part: 'armR', cloth: 'top' },
    { a: j.elbowR, b: j.handR, r: r * 0.92, part: 'armR', cloth: 'sleeve' },
    { a: j.hipL, b: j.kneeL, r: r * 1.05, part: 'legL', cloth: 'bottom' },
    { a: j.kneeL, b: j.ankleL, r, part: 'legL', cloth: 'bottom' },
    { a: j.ankleL, b: j.toeL, r: r * 0.95, part: 'legL', cloth: 'shoe' },
    { a: j.hipR, b: j.kneeR, r: r * 1.05, part: 'legR', cloth: 'bottom' },
    { a: j.kneeR, b: j.ankleR, r, part: 'legR', cloth: 'bottom' },
    { a: j.ankleR, b: j.toeR, r: r * 0.95, part: 'legR', cloth: 'shoe' },
  ];
  return { j, segments, head, chestQ, pelvisQ, limbR, height: Hm, ground: 0 };
}

/** Blend two poses (t = 0 gives a, 1 gives b). Missing values count as 0. */
export function blend(a: Pose, b: Pose, t: number): Pose {
  const num = (x?: number, y?: number) => (x ?? 0) * (1 - t) + (y ?? 0) * t;
  const limb = (x?: Limb, y?: Limb): Limb => ({ fwd: num(x?.fwd ?? 0.04, y?.fwd ?? 0.04), out: num(x?.out ?? 0.07, y?.out ?? 0.07), bend: num(x?.bend ?? 0.14, y?.bend ?? 0.14), twist: num(x?.twist, y?.twist) });
  const leg = (x?: Limb, y?: Limb): Limb => ({ fwd: num(x?.fwd, y?.fwd), out: num(x?.out ?? 0.03, y?.out ?? 0.03), bend: num(x?.bend, y?.bend), twist: num(x?.twist, y?.twist), foot: num(x?.foot, y?.foot) });
  return {
    lean: num(a.lean, b.lean),
    side: num(a.side, b.side),
    twist: num(a.twist, b.twist),
    sway: num(a.sway, b.sway),
    crouch: num(a.crouch, b.crouch),
    toes: num(a.toes, b.toes),
    head: { pitch: num(a.head?.pitch, b.head?.pitch), yaw: num(a.head?.yaw, b.head?.yaw), roll: num(a.head?.roll, b.head?.roll) },
    shoulders: { raise: num(a.shoulders?.raise, b.shoulders?.raise), fwd: num(a.shoulders?.fwd, b.shoulders?.fwd) },
    armL: limb(a.armL, b.armL),
    armR: limb(a.armR, b.armR),
    legL: leg(a.legL, b.legL),
    legR: leg(a.legR, b.legR),
    brows: {
      inner: num(a.brows?.inner, b.brows?.inner),
      outer: num(a.brows?.outer, b.brows?.outer),
      lift: num(a.brows?.lift, b.brows?.lift),
      furrow: num(a.brows?.furrow, b.brows?.furrow),
      asym: num(a.brows?.asym, b.brows?.asym),
    },
    mouth: {
      open: num(a.mouth?.open, b.mouth?.open),
      smile: num(a.mouth?.smile, b.mouth?.smile),
      wide: num(a.mouth?.wide, b.mouth?.wide),
      round: num(a.mouth?.round, b.mouth?.round),
      tight: num(a.mouth?.tight, b.mouth?.tight),
      asym: num(a.mouth?.asym, b.mouth?.asym),
    },
  };
}

/** Deep-merge pose layers: later layers add to earlier ones (angles add, they do not replace). */
export function layer(...poses: (Pose | undefined)[]): Pose {
  const out: Pose = {};
  const addN = (x?: number, y?: number) => (x === undefined && y === undefined ? undefined : (x ?? 0) + (y ?? 0));
  const addLimb = (x?: Limb, y?: Limb): Limb | undefined =>
    !x && !y ? undefined : { fwd: addN(x?.fwd, y?.fwd), out: addN(x?.out, y?.out), bend: addN(x?.bend, y?.bend), twist: addN(x?.twist, y?.twist), foot: addN(x?.foot, y?.foot) };
  for (const p of poses) {
    if (!p) continue;
    out.lean = addN(out.lean, p.lean);
    out.side = addN(out.side, p.side);
    out.twist = addN(out.twist, p.twist);
    out.sway = addN(out.sway, p.sway);
    out.crouch = addN(out.crouch, p.crouch);
    out.toes = addN(out.toes, p.toes);
    if (p.head) out.head = { pitch: addN(out.head?.pitch, p.head.pitch), yaw: addN(out.head?.yaw, p.head.yaw), roll: addN(out.head?.roll, p.head.roll) };
    if (p.shoulders) out.shoulders = { raise: addN(out.shoulders?.raise, p.shoulders.raise), fwd: addN(out.shoulders?.fwd, p.shoulders.fwd) };
    out.armL = addLimb(out.armL, p.armL);
    out.armR = addLimb(out.armR, p.armR);
    out.legL = addLimb(out.legL, p.legL);
    out.legR = addLimb(out.legR, p.legR);
    if (p.brows)
      out.brows = {
        inner: addN(out.brows?.inner, p.brows.inner),
        outer: addN(out.brows?.outer, p.brows.outer),
        lift: addN(out.brows?.lift, p.brows.lift),
        furrow: addN(out.brows?.furrow, p.brows.furrow),
        asym: addN(out.brows?.asym, p.brows.asym),
      };
    if (p.mouth)
      out.mouth = {
        open: addN(out.mouth?.open, p.mouth.open),
        smile: addN(out.mouth?.smile, p.mouth.smile),
        wide: addN(out.mouth?.wide, p.mouth.wide),
        round: addN(out.mouth?.round, p.mouth.round),
        tight: addN(out.mouth?.tight, p.mouth.tight),
        asym: addN(out.mouth?.asym, p.mouth.asym),
      };
    if (p.quiet) out.quiet = { body: addN(out.quiet?.body, p.quiet.body), head: addN(out.quiet?.head, p.quiet.head), armL: addN(out.quiet?.armL, p.quiet.armL), armR: addN(out.quiet?.armR, p.quiet.armR) };
    if (p.lag) out.lag = { x: addN(out.lag?.x, p.lag.x), z: addN(out.lag?.z, p.lag.z), turn: addN(out.lag?.turn, p.lag.turn), yaw: addN(out.lag?.yaw, p.lag.yaw), pitch: addN(out.lag?.pitch, p.lag.pitch), lean: addN(out.lag?.lean, p.lag.lean) };
  }
  return out;
}

// ------------------------------------------------------------------ motion maths, shared by the acting and the figure
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0 before a, 1 after b, smooth between. */
export const ss = (a: number, b: number, x: number) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const smoother = (x: number) => {
  const u = clamp01(x);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
/** A soft hump between a and b (sin², 1 in the middle): it starts and ends at rest. */
export const hump = (a: number, b: number, x: number) => (x <= a || x >= b ? 0 : Math.sin((Math.PI * (x - a)) / (b - a)) ** 2);
/** A key of a curve: [time, value, how the span into it eases: 's' smooth (default), 'i' speeding into an impact, 'o' slowing out]. */
export type CurveKey = [number, number, ('s' | 'i' | 'o')?];
/** A curve through keys; it holds the first value before them and the last after. */
export const curve = (x: number, keys: CurveKey[]): number => {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e = 's'] = keys[i];
    if (x < t1) {
      const [t0, v0] = keys[i - 1];
      const u = (x - t0) / (t1 - t0);
      return v0 + (v1 - v0) * (e === 'i' ? u * u * u : e === 'o' ? 1 - (1 - u) ** 3 : u * u * (3 - 2 * u));
    }
  }
  return keys[keys.length - 1][1];
};

/**
 * Follow-through: a damped spring chasing every channel of x(t), let go at rest `win` seconds before t
 * (never before `from`, the cut). Returns where the spring is less where x is, by channel: what hangs off
 * a body trails it when it moves and swings past when it stops. A pure function of t, so every frame
 * can be drawn on its own; the step count is fixed, so it is smooth in t.
 */
export function trail(x: (t: number) => number[], t: number, o: { hz?: number; damp?: number; win?: number; from?: number } = {}): number[] {
  const now = x(t);
  const t0 = Math.max(o.from ?? -Infinity, t - (o.win ?? 0.9));
  if (!(t > t0)) return now.map(() => 0);
  const w = 2 * Math.PI * (o.hz ?? 1.5);
  const z = o.damp ?? 0.32;
  const N = 40;
  const dt = (t - t0) / N;
  const y = x(t0).slice();
  const v = y.map(() => 0);
  for (let i = 1; i <= N; i++) {
    const xi = i === N ? now : x(t0 + i * dt);
    for (let c = 0; c < y.length; c++) {
      v[c] += (w * w * (xi[c] - y[c]) - 2 * z * w * v[c]) * dt;
      y[c] += v[c] * dt;
    }
  }
  return y.map((yc, c) => yc - now[c]);
}

// ------------------------------------------------------------------ bones and reaching
/** The lengths solve() gives a build, in metres. */
export const bones = (build: Build) => {
  const Hm = build.height;
  const hr = (build.head ?? 0.068) * Hm;
  const limbR = (build.limb ?? 0.0105) * Hm * 1.2;
  const body = Hm - 1.92 * hr - limbR;
  const legLen = body * 0.585 * (build.legs ?? 1);
  return { hr, limbR, legLen, thigh: legLen * 0.51, shin: legLen * 0.49, upperArm: body * 0.215 * (build.arms ?? 1), foreArm: body * 0.2 * (build.arms ?? 1), hw: (build.hip ?? 0.052) * Hm, sw: (build.shoulder ?? 0.1) * Hm };
};
/** How solve() hangs an arm, and a leg, when nothing in the pose names it. */
export const ARM_REST = { fwd: 0.04, out: 0.07, bend: 0.14, twist: 0, foot: 0 };
export const LEG_REST = { fwd: 0, out: 0.03, bend: 0, twist: 0, foot: 0 };

/**
 * The arm that puts the hand at `target` (chest space: from the chest joint, in the chest's own axes,
 * +X the figure's left, +Z ahead), its elbow swung toward `pole` (mirrored for the right arm). Exact for
 * the solver: solve() with this limb lands the hand on the target (or as near as the arm reaches).
 */
export function armTo(build: Build, pose: Pose, side: 'L' | 'R', target: V, pole: V = [0.55, -1, -0.45]): Limb {
  const { upperArm: a, foreArm: b, sw } = bones(build);
  const s = side === 'L' ? 1 : -1;
  const sh = pose.shoulders ?? {};
  const S: V = [s * sw, ((sh.raise ?? 0) - (build.slope ?? 0.024)) * build.height, (sh.fwd ?? 0) * build.height];
  const n = norm(sub(target, S));
  const d = Math.min(Math.max(len(sub(target, S)), Math.abs(a - b) + 1e-3), (a + b) * 0.999);
  const P = scale(n, d);
  const bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b))));
  const c = (a * a - b * b + d * d) / (2 * d);
  const rho = Math.sqrt(Math.max(0, a * a - c * c));
  const q: V = [s * pole[0], pole[1], pole[2]];
  let qp = sub(q, scale(n, dot(q, n)));
  qp = len(qp) < 1e-6 ? [0, -1, 0] : norm(qp);
  const E = add(scale(n, c), scale(qp, rho));
  const u = norm(E);
  const out = Math.asin(Math.max(-1, Math.min(1, s * u[0])));
  const fwd = Math.atan2(u[2], -u[1]);
  const l = norm(sub(P, E));
  const hint: V = [0, Math.sin(fwd), Math.cos(fwd)];
  let ax0 = cross(u, hint);
  ax0 = len(ax0) < 1e-6 ? [-1, 0, 0] : norm(ax0);
  const c1 = cross(u, l);
  let twist = 0;
  if (len(c1) > 1e-6) {
    const ax1 = norm(c1);
    twist = s * Math.atan2(dot(cross(ax0, ax1), u), dot(ax0, ax1));
  }
  return { fwd, out, bend, twist };
}

/** The leg (swing and knee) that puts the ankle `ahead` metres in front of the hip and `down` below it. */
export function legTo(build: Build, ahead: number, down: number): { fwd: number; bend: number } {
  const { thigh, shin } = bones(build);
  const d = Math.min(Math.max(Math.hypot(ahead, down), Math.abs(thigh - shin) + 1e-3), (thigh + shin) * 0.9995);
  const knee = Math.acos(Math.max(-1, Math.min(1, (thigh * thigh + shin * shin - d * d) / (2 * thigh * shin))));
  const alpha = Math.acos(Math.max(-1, Math.min(1, (thigh * thigh + d * d - shin * shin) / (2 * thigh * d))));
  return { fwd: Math.atan2(ahead, down) + alpha, bend: Math.PI - knee };
}

// ------------------------------------------------------------------ a figure's own life
/** Who a figure is, as far as its own life goes (a figure-book look will do). */
export type Liver = { id: string; heightCm: number; breath?: number };
/**
 * How restless each character is at rest (1 is anyone), from the habits on their sheets: `fidget` the
 * hand that will not keep still (`hand`, else chosen by who they are), `shift` the weight going from leg
 * to leg, `glance` the head's wander and glances, `bounce` a spring in the knees.
 */
export const TEMPER: Record<string, { fidget?: number; shift?: number; glance?: number; bounce?: number; hand?: 'L' | 'R' }> = {
  'tally-brenn': { fidget: 0.8, glance: 0.6, hand: 'R' }, // her right hand's fingers keep the count
  'ivo-sett': { fidget: 1.8, shift: 1.3, glance: 1.2 }, // his hands are always busy
  'tertius-bloom': { fidget: 0.7, glance: 1.1, bounce: 1, hand: 'L' }, // springy, up on his toes
  'margit-brenn': { fidget: 0.3, shift: 0.6, glance: 0.4 },
  'ilse-sett': { fidget: 0.4, shift: 0.5, glance: 0.5 },
  'aemilia-quoin': { fidget: 0.2, shift: 0.4, glance: 0.4 }, // parade rest
  'cameo-vane': { fidget: 0.4, shift: 0.7, glance: 0.8 }, // always posed
  archivist: { fidget: 0.15, shift: 0.35, glance: 0 },
  'hollis-vale': { fidget: 0.6, shift: 0.8, glance: 0.5 },
  'nim-brenn': { fidget: 1.4, shift: 1.2, glance: 1.4 },
  'davin-strake': { fidget: 1.2, shift: 0.9, glance: 1.2 },
  'wynn-davey': { fidget: 1.2, shift: 1.1, glance: 1.3 },
  'tor-ashlar': { fidget: 0.5, shift: 0.7, glance: 0.5 },
  'severa-lusk': { fidget: 0.5, shift: 0.6, glance: 0.7 },
  'aurelian-vosk': { fidget: 0.4, shift: 0.5, glance: 0.5 },
};

/**
 * A figure's own life at a frame, layered on its posture and acting (Figure.tsx draws it; scenes/gait.ts
 * finds hands with it). Never still, never quick: breathing that fills the chest and lifts the shoulders;
 * the weight settling on one leg for some seconds, shifting to the other and settling past it, the feet
 * planted (the legs angle under the hips) and the shoulders kept nearly over the feet; the head wandering
 * and now and then glancing aside; a hand that will not keep still. The first layer is the life every
 * figure has always had, kept exactly. Parts the pose frees (`free`) are left alone: a freed arm is
 * holding something, freed legs mean the scene moves them (a run, a climb, a seat), and those figures get
 * no weight shifts or fidgets, so a hand a scene placed stays where it put it.
 */
export function life(frame: number, who: Liver, breath = 1, free: readonly string[] = [], quiet: Pose['quiet'] = {}): Pose {
  const seed = hash(who.heightCm, who.id.length, who.id.charCodeAt(0));
  const t = frame / 30;
  const bpm = (who.breath ?? 14) * (0.85 + 0.3 * seed);
  const ph = Math.sin((2 * Math.PI * (t * bpm)) / 60 + seed * 6.28);
  const base: Pose = {
    shoulders: { raise: ph * 0.0032 * breath },
    lean: -ph * 0.006 * breath,
    sway: Math.sin((2 * Math.PI * t) / (6.5 + seed * 3) + seed * 4) * 0.004,
    head: { pitch: Math.sin((2 * Math.PI * t) / (4.1 + seed * 2) + seed * 9) * 0.012, yaw: Math.sin((2 * Math.PI * t) / 7.3 + seed) * 0.015 },
  };
  const T = TEMPER[who.id] ?? {};
  const qb = clamp01(quiet?.body ?? 0);
  const qh = clamp01(quiet?.head ?? 0);
  const n = (ch: number, rate: number) => vnoise(t * rate + ch * 13.7, seed * 57 + ch * 3.1, 77) * 2 - 1;
  const b = Math.min(2.6, breath);
  const rich: Pose = { shoulders: { raise: ph * 0.0034 * b, fwd: -ph * 0.0012 * b }, lean: -ph * 0.007 * b };
  // Weight from leg to leg: settle, shift (1.4 s), settle past and back.
  let shift = 0;
  if (!free.includes('legL') && !free.includes('legR')) {
    const P = 7 + 5 * seed;
    const u = t / P + seed * 3;
    const k = Math.floor(u);
    const into = (u - k) * P;
    const side = (i: number) => (hash(seed * 71, i, 5) < 0.5 ? -1 : 1) * (0.55 + 0.45 * hash(seed * 33, i, 6));
    const a = side(k - 1);
    const c = side(k);
    shift = (a + (c - a) * smoother(into / 1.4) + 0.16 * (c - a) * hump(0.9, 2.3, into)) * 0.0105 * (T.shift ?? 1) * (1 - qb);
    const relaxL = clamp01(-shift / 0.0105);
    const relaxR = clamp01(shift / 0.0105);
    rich.sway = shift;
    rich.side = -2.2 * shift;
    rich.legL = { out: -2 * shift, bend: 0.12 * relaxL, fwd: 0.025 * relaxL };
    rich.legR = { out: 2 * shift, bend: 0.12 * relaxR, fwd: 0.025 * relaxR };
    if (T.bounce) rich.crouch = T.bounce * 0.014 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.85 * t + seed * 9)) * (1 - qb);
  }
  // The head wanders, and in some windows glances aside, holds, and comes back.
  const wq = (1 - qh) * (0.5 + 0.5 * Math.min(1.5, T.glance ?? 1));
  const W = 5 + 3 * seed;
  const k2 = Math.floor(t / W + seed * 2);
  const x2 = (t / W + seed * 2 - k2) * W;
  let glance = 0;
  if (hash(seed * 13, k2, 11) < 0.55) {
    const d = 1 + 1.2 * hash(seed * 13, k2, 12);
    const g0 = 0.4 + hash(seed * 13, k2, 13) * (W - d - 1.2);
    const amp = (0.08 + 0.07 * hash(seed * 13, k2, 14)) * (hash(seed * 13, k2, 15) < 0.5 ? -1 : 1);
    glance = amp * ss(g0, g0 + 0.4, x2) * (1 - ss(g0 + d, g0 + d + 0.65, x2)) * (T.glance ?? 1) * (1 - qh);
  }
  rich.head = { pitch: ph * 0.008 * b + 0.03 * n(2, 0.21) * wq, yaw: 0.05 * n(1, 0.16) * wq + glance, roll: 1.1 * shift + 0.022 * n(3, 0.13) * wq + 0.25 * glance };
  rich.brows = { lift: 0.05 * n(4, 0.23) * wq + 0.6 * Math.abs(glance), inner: 0.04 * n(5, 0.17) * wq };
  // A hand that will not keep still: a slow worry of the fingers, and now and then a rub.
  const hand = T.hand ?? (seed < 0.5 ? 'R' : 'L');
  for (const sd of ['L', 'R'] as const) {
    const arm = sd === 'L' ? 'armL' : 'armR';
    if (free.includes(arm)) continue;
    const f = (T.fidget ?? 1) * (1 - clamp01(quiet?.[arm] ?? 0)) * (sd === hand ? 1 : 0.35);
    if (f <= 0) continue;
    const ch = sd === 'L' ? 20 : 30;
    const W3 = 6 + 4 * seed;
    const k3 = Math.floor(t / W3 + seed * 5 + ch);
    const x3 = (t / W3 + seed * 5 + ch - k3) * W3;
    let rub = 0;
    if (hash(seed * 29, k3, ch) < 0.6) {
      const b0 = 0.4 + hash(seed * 29, k3, ch + 1) * (W3 - 2.4);
      rub = hump(b0, b0 + 1.7, x3) * Math.sin(2 * Math.PI * 1.3 * (x3 - b0));
    }
    rich[arm] = { bend: (0.07 * n(ch, 0.33) + 0.05 * rub) * f, fwd: 0.035 * n(ch + 1, 0.27) * f, twist: 0.12 * n(ch + 2, 0.2) * f };
  }
  return layer(base, rich);
}

/**
 * layer(rest, life, pose), except that a number the life moves which neither the rest nor the pose names
 * starts from solve()'s own default (an arm hangs at fwd 0.04, not 0), so life never changes a stance.
 */
export function layerLife(rest: Pose, own: Pose, pose?: Pose): Pose {
  const out = layer(rest, own, pose);
  for (const part of ['armL', 'armR', 'legL', 'legR'] as const) {
    const l = own[part];
    if (!l) continue;
    const d = part.startsWith('arm') ? ARM_REST : LEG_REST;
    const lim: Limb = { ...(out[part] ?? {}) };
    for (const f of ['fwd', 'out', 'bend'] as const) if (l[f] !== undefined && rest[part]?.[f] === undefined && pose?.[part]?.[f] === undefined) lim[f] = d[f] + (l[f] ?? 0);
    out[part] = lim;
  }
  return out;
}

// ------------------------------------------------------------------ hands sent to points in the world
/** A hand on its way to a point in the world: `to` in world metres, `w` how far it has gone (0..1). */
export type Reach = { to: V; w: number };

/**
 * The pose with each reaching hand (Pose.reach) put on its point: the arm the solver needs to land the
 * hand there (armTo), blended in by the reach's weight, the elbow gathering a little on the way so the
 * hand travels in an arc and not through the body. `at` and `facing` place the figure, as Figure draws it.
 */
export function reachArms(build: Build, pose: Pose, reach: Pose['reach'], at: V, facing: number): Pose {
  if (!reach || !((reach.L?.w ?? 0) > 1e-4 || (reach.R?.w ?? 0) > 1e-4)) return pose;
  const sk = solve(build, pose);
  const inv: Q = [-sk.chestQ[0], -sk.chestQ[1], -sk.chestQ[2], sk.chestQ[3]];
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const out: Pose = { ...pose };
  for (const side of ['L', 'R'] as const) {
    const r = reach[side];
    const w = clamp01(r?.w ?? 0);
    if (!r?.to || w <= 1e-4) continue;
    const d = sub(r.to, at);
    const local: V = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c];
    const ik = armTo(build, pose, side, qRot(inv, sub(local, sk.j.chest)));
    const part = side === 'L' ? 'armL' : 'armR';
    const l = pose[part] ?? {};
    const cur = { fwd: l.fwd ?? ARM_REST.fwd, out: l.out ?? ARM_REST.out, bend: l.bend ?? ARM_REST.bend, twist: l.twist ?? 0 };
    const arc = Math.sin(Math.PI * w);
    out[part] = {
      ...l,
      fwd: cur.fwd + (ik.fwd! - cur.fwd) * w,
      out: cur.out + (ik.out! - cur.out) * w + 0.1 * arc,
      bend: cur.bend + (ik.bend! - cur.bend) * w + 0.35 * arc,
      twist: cur.twist + (ik.twist! - cur.twist) * w,
    };
  }
  return out;
}
