// The stick-figure skeleton as pure maths: a pose in, joint positions out. No three.js here, so the
// rig can be tested in Node. Units are metres; the figure stands at the origin facing +Z, with its
// left hand on +X. Angles are radians.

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
};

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
    const fdir = qRot(pelvisQ, [0, -toes * 0.55, 1]);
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
  const leg = (x?: Limb, y?: Limb): Limb => ({ fwd: num(x?.fwd, y?.fwd), out: num(x?.out ?? 0.03, y?.out ?? 0.03), bend: num(x?.bend, y?.bend), twist: num(x?.twist, y?.twist) });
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
    !x && !y ? undefined : { fwd: addN(x?.fwd, y?.fwd), out: addN(x?.out, y?.out), bend: addN(x?.bend, y?.bend), twist: addN(x?.twist, y?.twist) };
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
  }
  return out;
}
