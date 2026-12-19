// Acting and camera over time. A shot's keys are targets: each one moves the values it names from
// wherever they were to where it says, over `over` seconds, eased. Everything else holds. Pure
// functions of the shot time, so every frame of a shot can be drawn on its own, in any order.
import type { Script, Shot, Key, CamMove, LensMove, Part } from '../files/types';
import type { MouthTrack } from '../files/timing';
import { atIn, easeFn } from '../files/timing';
import type { Held } from '../three/figure/Figure';
import { look } from '../three/figure/looks';
import { ARM_REST, LEG_REST, bones, legTo, ss, trail, type Build, type Limb, type Pose } from '../three/figure/rig';
import type { Cam, Lens, V3 } from '../three/Stage';

/** A line placed in shot time (seconds from the cut). */
export type LocalLine = { id: string; start: number; end: number; who: string; mouth?: MouthTrack };

/** Everything a scene needs to draw one frame of one shot. */
export type ShotCtx = {
  sc: Script;
  shot: Shot;
  /** Seconds since the cut. */
  t: number;
  /** The shot's length in seconds. */
  dur: number;
  lines: LocalLine[];
  /** The shot's place in the file, for continuity. */
  index: number;
  /** The frame of the whole Short: noise, breath and drift run on it, so they never jump at a cut. */
  frame: number;
};

export type Actor = {
  mark: V3;
  facing: number;
  pose: Pose;
  breath: number;
  hold: { R?: Held; L?: Held };
  /** Parts of the resting posture let go of (the pose sets them outright). */
  free?: Part[];
};

const lerp = (a: number, b: number, w: number) => a + (b - a) * w;

/** Add two pose fragments, number by number (a missing number counts as 0). */
const add = (a: unknown, b: unknown): unknown => {
  if (typeof a === 'number' || typeof b === 'number') return (typeof a === 'number' ? a : 0) + (typeof b === 'number' ? b : 0);
  if ((a && typeof a === 'object') || (b && typeof b === 'object')) {
    const out: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys((a as object) ?? {}), ...Object.keys((b as object) ?? {})])) out[k] = add((a as Record<string, unknown>)?.[k], (b as Record<string, unknown>)?.[k]);
    return out;
  }
  return undefined;
};

/** Move every number that `to` names from its value in `from` (0 if absent) toward `to`, by w. */
const toward = (from: unknown, to: unknown, w: number): unknown => {
  if (typeof to === 'number') return lerp(typeof from === 'number' ? from : 0, to, w);
  if (to && typeof to === 'object' && !Array.isArray(to)) {
    const base = from && typeof from === 'object' ? { ...(from as Record<string, unknown>) } : {};
    for (const [k, v] of Object.entries(to as Record<string, unknown>)) base[k] = toward(base[k], v, w);
    return base;
  }
  return to ?? from;
};

/** When a key starts, in shot seconds. */
export const keyAt = (k: Key, ctx: Pick<ShotCtx, 'lines' | 'dur'>) => atIn(k.at, ctx.lines, ctx.dur);

/** How much of a figure's own life to hold back from a key on (Key.still): 0..1 for all of it, or part by part. */
export type Still = number | { body?: number; head?: number; armL?: number; armR?: number };

/**
 * A gesture from the acting library, played from its key's moment (Key.do). The key's `over` is how long
 * the move in takes; `len`, how long it is held once there (reach and crouch: until a later gesture lets
 * go); `back`, how long the return takes.
 * - reach: a hand (`side`, default R) to a point in the world (`to`, metres). The head turns to it first
 *   and lingers on it; the elbow gathers on the way, so the hand travels in an arc. Without `to`: let go.
 * - take: reach for `to`; on contact the prop (`what`, default 'key') is in the hand, which carries it back.
 * - crouch: down to a head height (`to`, metres off the floor: a child's) or by `amount` (0..1, default
 *   0.7), feet planted, knees out, arms forward; `amount: 0` stands back up.
 */
export type Gesture =
  | { g: 'reach'; side?: 'L' | 'R'; to?: V3; len?: number; back?: number }
  | { g: 'take'; side?: 'L' | 'R'; to: V3; what?: Held; len?: number; back?: number }
  | { g: 'crouch'; to?: number; amount?: number; len?: number; back?: number };
export type Does = Gesture | Gesture[];
type KeyX = Key & { still?: Still; do?: Does };
type Bones = ReturnType<typeof bones> & { build: Build };
type Hand = { to?: V3; w: number };
type Limbs = 'armL' | 'armR' | 'legL' | 'legR';

const ease = easeFn('inOut');
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const rotY = (v: V3, a: number): V3 => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
const bonesOf = (who?: string): Bones => {
  const lk = who ? look(who) : undefined;
  const build: Build = { height: (lk?.heightCm ?? 170) / 100, ...(lk?.build ?? {}) };
  return { ...bones(build), build };
};

/** How far into a gesture t is: `inn`, 0..1 on the way in; `out`, 0..1 on the way back. */
const phase = (t: number, s: number, over: number, len: number, back: number) => ({
  inn: over > 0 ? ease(clamp01((t - s) / over)) : t >= s ? 1 : 0,
  out: Number.isFinite(len) ? ease(clamp01((t - s - over - len) / Math.max(back, 1e-3))) : 0,
});

/** Add `d` to a limb; a number neither the pose nor the posture names starts from the rig's default. */
const bump = (pose: Pose, posture: Pose, part: Limbs, d: { fwd?: number; out?: number; bend?: number }): Limb => {
  const rest = part.startsWith('arm') ? ARM_REST : LEG_REST;
  const l: Limb = { ...(pose[part] ?? {}) };
  for (const f of ['fwd', 'out', 'bend'] as const) if (d[f] !== undefined) l[f] = (l[f] ?? (posture[part]?.[f] === undefined ? rest[f] : 0)) + d[f]!;
  return l;
};

/** The crouch (0..1) that brings the head down to `to` metres off the floor. */
const crouchFor = (b: Bones, to: number) => clamp01((b.build.height - b.hr - to) / (0.62 * b.legLen + 0.03 * b.build.height));

function play(gs: Gesture[], s: number, over: number | undefined, t: number, out: Actor, hands: Record<'L' | 'R', Hand>, crouch: { c: number }, b: Bones) {
  for (const g of gs) {
    if (g.g === 'crouch') {
      const target = g.to !== undefined ? crouchFor(b, g.to) : clamp01(g.amount ?? 0.7);
      const p = phase(t, s, over ?? 0.9, g.len ?? Infinity, g.back ?? 0.9);
      crouch.c = (crouch.c + (target - crouch.c) * p.inn) * (1 - p.out);
      continue;
    }
    const side = g.side ?? 'R';
    const h = hands[side];
    const take = g.g === 'take';
    const inT = over ?? (take ? 0.7 : 0.8);
    const p = phase(t, s, inT, g.len ?? (take ? 0.15 : Infinity), g.back ?? (take ? 0.9 : 0.8));
    if (g.to) {
      h.to = h.to && h.w > 0 ? lerpV(h.to, g.to, p.inn) : g.to;
      h.w = (h.w + (1 - h.w) * p.inn) * (1 - p.out);
    } else h.w *= 1 - p.inn;
    if (take && t >= s + inT) out.hold[side] = g.what ?? 'key';
  }
}

/** The gestures' share of the pose: the crouch, and each reaching hand with the head looking where it goes. */
function gestures(a: Actor, hands: Record<'L' | 'R', Hand>, c: number, posture: Pose, b: Bones): Actor {
  const reaching = (['L', 'R'] as const).filter((sd) => hands[sd].w > 1e-4 && hands[sd].to);
  if (c <= 1e-4 && !reaching.length) return a;
  const free = a.free ?? [];
  const pst = (part: Limbs): Pose => (free.includes(part) ? {} : posture);
  const quiet = { ...a.pose.quiet };
  let pose: Pose = { ...a.pose, quiet };
  if (c > 1e-4) {
    // Knees and hips fold with the feet kept under the hips; the body leans in to balance, and the arms
    // come forward over the knees and the head comes up later (squared: they arrive last).
    const L = b.legLen;
    const k = legTo(b.build, 0, L * (1 - 0.62 * c));
    const k0 = legTo(b.build, 0, L);
    const dl = { fwd: k.fwd - k0.fwd, out: 0.1 * c, bend: k.bend - k0.bend };
    const da = { fwd: 0.5 * c * c, out: 0.1 * c, bend: 0.55 * c * c };
    pose = { ...pose, lean: (pose.lean ?? 0) + 0.3 * c, head: { ...pose.head, pitch: (pose.head?.pitch ?? 0) - 0.28 * c * c } };
    for (const part of ['legL', 'legR'] as const) pose[part] = bump(pose, pst(part), part, dl);
    for (const part of ['armL', 'armR'] as const) pose[part] = bump(pose, pst(part), part, da);
    quiet.body = Math.max(quiet.body ?? 0, c);
  }
  const reach: NonNullable<Pose['reach']> = {};
  for (const sd of reaching) {
    const h = hands[sd];
    reach[sd] = { to: h.to!, w: h.w };
    const d = rotY([h.to![0] - a.mark[0], h.to![1] - a.mark[1], h.to![2] - a.mark[2]], -a.facing);
    const yaw = Math.max(-1, Math.min(1, Math.atan2(d[0], d[2])));
    const pitch = Math.max(-0.45, Math.min(0.8, Math.atan2(b.build.height * 0.9 - d[1], Math.max(0.2, Math.hypot(d[0], d[2])))));
    const hw = ss(0, 0.55, h.w);
    pose.head = { ...pose.head, yaw: lerp(pose.head?.yaw ?? 0, yaw, 0.6 * hw), pitch: lerp(pose.head?.pitch ?? 0, pitch, 0.5 * hw) };
    const arm = sd === 'L' ? 'armL' : 'armR';
    quiet[arm] = Math.max(quiet[arm] ?? 0, h.w);
    quiet.head = Math.max(quiet.head ?? 0, hw);
  }
  if (reaching.length) pose.reach = reach;
  return { ...a, pose };
}

/** The keys at shot time t, gestures and all (act() adds the follow-through). */
function core(base: Actor, timed: { k: KeyX; s: number }[], t: number, posture: Pose, b: Bones): Actor {
  const out: Actor = { ...base, pose: base.pose, hold: { ...base.hold }, free: [...(base.free ?? [])] };
  const hands: Record<'L' | 'R', Hand> = { L: { w: 0 }, R: { w: 0 } };
  const crouch = { c: 0 };
  for (const { k, s } of timed) {
    if (t < s) break;
    for (const part of k.free ?? []) {
      if (out.free!.includes(part)) continue;
      out.free!.push(part);
      const rest = (posture as Record<string, unknown>)[part];
      if (rest !== undefined) out.pose = { ...out.pose, [part]: add(rest, (out.pose as Record<string, unknown>)[part]) } as Pose;
    }
    const over = k.over ?? 0;
    const w = over <= 0 ? 1 : easeFn('inOut')((t - s) / over);
    if (k.pose) out.pose = toward(out.pose, k.pose, w) as Pose;
    if (k.mark) out.mark = [lerp(out.mark[0], k.mark[0], w), lerp(out.mark[1], k.mark[1], w), lerp(out.mark[2], k.mark[2], w)];
    if (k.facing !== undefined) out.facing = lerp(out.facing, k.facing, w);
    if (k.breath !== undefined) out.breath = lerp(out.breath, k.breath, w);
    // A prop changes hands halfway through the key, so it is never in two hands or in none.
    if (k.hold && t >= s + over / 2) {
      for (const side of ['R', 'L'] as const) {
        if (side in k.hold) {
          const v = k.hold[side];
          if (v) out.hold[side] = v;
          else delete out.hold[side];
        }
      }
    }
    if (k.still !== undefined) {
      const q = typeof k.still === 'number' ? { body: k.still, head: k.still, armL: k.still, armR: k.still } : k.still;
      out.pose = toward(out.pose, { quiet: q }, w) as Pose;
    }
    if (k.do) play(([] as Gesture[]).concat(k.do), s, k.over, t, out, hands, crouch, b);
  }
  return gestures(out, hands, crouch.c, posture, b);
}

/**
 * The actor at the shot time: the scene's base, with every key that has started applied in order.
 * `posture` is the figure's resting posture: a key that frees a part folds that part of the posture
 * into the pose first, so the limb starts its move from exactly where it was. Gestures (Key.do) and
 * calm (Key.still) play on top, and pose.lag carries the follow-through: how far a spring hung on the
 * figure trails the moves the keys make (hair, scarf and coat tails swing with it in Figure).
 */
export function act(base: Actor, keys: Key[] | undefined, ctx: Pick<ShotCtx, 't' | 'lines' | 'dur'>, posture: Pose = {}, who?: string): Actor {
  if (!keys?.length) return base;
  const timed = (keys as KeyX[]).map((k) => ({ k, s: keyAt(k, ctx) })).sort((x, y) => x.s - y.s);
  const b = bonesOf(who);
  const out = core(base, timed, ctx.t, posture, b);
  const f0 = out.facing;
  const lag = trail((tau) => {
    const a = core(base, timed, tau, posture, b);
    const m = rotY(a.mark, -f0);
    return [m[0], m[2], a.facing, a.pose.head?.yaw ?? 0, a.pose.head?.pitch ?? 0, a.pose.lean ?? 0];
  }, ctx.t, { from: 0 });
  if (lag.some((v) => Math.abs(v) > 1e-4)) out.pose = { ...out.pose, lag: { x: lag[0], z: lag[1], turn: lag[2], yaw: lag[3], pitch: lag[4], lean: lag[5] } };
  return out;
}

/** act() for a cast member: a key that frees a limb starts it from where their resting posture held it. */
export const actAs = (who: string, base: Actor, keys: Key[] | undefined, ctx: Pick<ShotCtx, 't' | 'lines' | 'dur'>) => act(base, keys, ctx, look(who).posture, who);

/** A short, sharp movement that peaks at each given time: a tap of two fingers, a flinch. */
export const pulses = (t: number, at: number[], width = 0.12) => at.reduce((m, a) => Math.max(m, Math.exp(-(((t - a) / width) ** 2))), 0);

const lerpV = (a: V3, b: V3, w: number): V3 => [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)];

/** How far along a move is at a fraction u of the shot, held before and after its span. */
const moveW = (move: { ease?: CamMove['ease']; span?: [number, number] }, u: number) => {
  const [a, b] = move.span ?? [0, 1];
  const v = b > a ? (u - a) / (b - a) : u >= a ? 1 : 0;
  return easeFn(move.ease ?? 'inOut')(Math.min(1, Math.max(0, v)));
};

/** The camera at a fraction u (0..1) of the shot. */
export function camAt(move: CamMove | undefined, u: number, fallback: Cam): Cam {
  if (!move) return fallback;
  if (!move.to) return move.from;
  const w = moveW(move, u);
  return {
    pos: lerpV(move.from.pos, move.to.pos, w),
    look: lerpV(move.from.look, move.to.look, w),
    fov: lerp(move.from.fov, move.to.fov, w),
    roll: lerp(move.from.roll ?? 0, move.to.roll ?? 0, w),
  };
}

/** The lens at a fraction u of the shot: focus pulls and bloom changes ease like the camera. */
export function lensAt(move: LensMove | undefined, u: number, fallback: Lens): Lens {
  if (!move) return fallback;
  const a = { ...fallback, ...move.from };
  if (!move.to) return a;
  const b = { ...a, ...move.to };
  const w = moveW(move, u);
  const n = (x?: number, y?: number) => (x === undefined || y === undefined ? y ?? x : lerp(x, y, w));
  return {
    focus: a.focus && b.focus ? lerpV(a.focus, b.focus, w) : b.focus ?? a.focus,
    range: n(a.range, b.range),
    bokeh: n(a.bokeh, b.bokeh),
    bloom: n(a.bloom, b.bloom),
    bloomThreshold: n(a.bloomThreshold, b.bloomThreshold),
    vignette: n(a.vignette, b.vignette),
  };
}

/** Where a continuity entry's kit comes on: its shot's place in the file ('never': not in this file). */
const onFrom = (sc: Script, from: string) => (from === 'never' ? Infinity : sc.shots.findIndex((s) => s.id === from));

/** Kit the file takes off a figure for this shot: worn only from its continuity shot on. */
export const kitOff = (sc: Script, who: string, index: number): string[] =>
  (sc.continuity ?? []).filter((c) => c.who === who && index < onFrom(sc, c.from)).map((c) => c.kit);

/** Kit the file puts on a figure for this shot (from its continuity shot on), the book's or not. */
export const kitOn = (sc: Script, who: string, index: number): string[] =>
  (sc.continuity ?? []).filter((c) => c.who === who && index >= onFrom(sc, c.from)).map((c) => c.kit);

/** Both, as Figure props. */
export const kitFor = (ctx: Pick<ShotCtx, 'sc' | 'index'>, who: string) => ({ without: kitOff(ctx.sc, who, ctx.index), plus: kitOn(ctx.sc, who, ctx.index) });

/** A scene setting from the shot's `set`, with a default. */
export const setting = <T>(shot: Shot, key: string, dflt: T): T => (shot.set && key in shot.set ? (shot.set[key] as T) : dflt);

/** Distance from the camera to what it looks at (or the focus), for sizing shadows to the shot. */
export const shotDepth = (cam: Cam, lens: Lens) => {
  const p = lens.focus ?? cam.look;
  return Math.hypot(p[0] - cam.pos[0], p[1] - cam.pos[1], p[2] - cam.pos[2]);
};
