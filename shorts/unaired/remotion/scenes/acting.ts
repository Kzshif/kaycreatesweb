// Acting and camera over time. A shot's keys are targets: each one moves the values it names from
// wherever they were to where it says, over `over` seconds, eased. Everything else holds. Pure
// functions of the shot time, so every frame of a shot can be drawn on its own, in any order.
import type { Script, Shot, Key, CamMove, LensMove, Part } from '../files/types';
import type { MouthTrack } from '../files/timing';
import { atIn, easeFn } from '../files/timing';
import type { Held } from '../three/figure/Figure';
import { look } from '../three/figure/looks';
import type { Pose } from '../three/figure/rig';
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

/**
 * The actor at the shot time: the scene's base, with every key that has started applied in order.
 * `posture` is the figure's resting posture: a key that frees a part folds that part of the posture
 * into the pose first, so the limb starts its move from exactly where it was.
 */
export function act(base: Actor, keys: Key[] | undefined, ctx: Pick<ShotCtx, 't' | 'lines' | 'dur'>, posture: Pose = {}): Actor {
  if (!keys?.length) return base;
  const out: Actor = { ...base, pose: base.pose, hold: { ...base.hold }, free: [...(base.free ?? [])] };
  const timed = keys.map((k) => ({ k, s: keyAt(k, ctx) })).sort((a, b) => a.s - b.s);
  for (const { k, s } of timed) {
    if (ctx.t < s) break;
    for (const part of k.free ?? []) {
      if (out.free!.includes(part)) continue;
      out.free!.push(part);
      const rest = (posture as Record<string, unknown>)[part];
      if (rest !== undefined) out.pose = { ...out.pose, [part]: add(rest, (out.pose as Record<string, unknown>)[part]) } as Pose;
    }
    const over = k.over ?? 0;
    const w = over <= 0 ? 1 : easeFn('inOut')((ctx.t - s) / over);
    if (k.pose) out.pose = toward(out.pose, k.pose, w) as Pose;
    if (k.mark) out.mark = [lerp(out.mark[0], k.mark[0], w), lerp(out.mark[1], k.mark[1], w), lerp(out.mark[2], k.mark[2], w)];
    if (k.facing !== undefined) out.facing = lerp(out.facing, k.facing, w);
    if (k.breath !== undefined) out.breath = lerp(out.breath, k.breath, w);
    // A prop changes hands halfway through the key, so it is never in two hands or in none.
    if (k.hold && ctx.t >= s + over / 2) {
      for (const side of ['R', 'L'] as const) {
        if (side in k.hold) {
          const v = k.hold[side];
          if (v) out.hold[side] = v;
          else delete out.hold[side];
        }
      }
    }
  }
  return out;
}

/** act() for a cast member: a key that frees a limb starts it from where their resting posture held it. */
export const actAs = (who: string, base: Actor, keys: Key[] | undefined, ctx: Pick<ShotCtx, 't' | 'lines' | 'dur'>) => act(base, keys, ctx, look(who).posture);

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
