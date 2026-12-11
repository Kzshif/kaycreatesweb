// What every scene of the Stair from File 005 on needs from a shot: its view, its camera (with a
// hand-held wander if the view asks for one), its lens, the times of its cues by sound, and moments
// named in its settings. (QuarryScene, File 004, keeps its own copies so its cached plates stay valid.)
import type { Ease } from '../files/types';
import { atIn } from '../files/timing';
import { handheld } from '../three/sets/StairKit';
import type { Cam, Lens, V3 } from '../three/Stage';
import { camAt, lensAt, setting, type ShotCtx } from './acting';
import { addV } from './gait';

export type View = {
  cam: Cam;
  to?: Cam;
  lens: Lens;
  fog: number;
  /** Hand-held amount (1 walking, 2.5 running). */
  shake?: number;
  ease?: Ease;
  /** Anything else a scene wants to keep with its view. */
  [k: string]: unknown;
};

/** The view a shot names (shot.set.view), or the fallback. */
export const viewOf = <V extends View>(ctx: ShotCtx, views: Record<string, V>, fallback: string): { key: string; view: V } => {
  const key = setting<string>(ctx.shot, 'view', fallback);
  return { key, view: views[key] ?? views[fallback] };
};

/** The camera at this moment: the shot's own move or the view's, eased, with its hand-held wander. */
export const camOf = (ctx: ShotCtx, view: View): Cam => {
  const u = ctx.t / ctx.dur;
  let cam = camAt(ctx.shot.cam ?? (view.to ? { from: view.cam, to: view.to, ease: view.ease } : undefined), u, view.cam);
  const amount = setting<number>(ctx.shot, 'shake', view.shake ?? 0);
  if (amount > 0) {
    const h = handheld(ctx.frame, amount, 5);
    cam = { ...cam, pos: addV(cam.pos, h.pos), look: addV(cam.look, h.look), roll: (cam.roll ?? 0) + h.roll };
  }
  return cam;
};

export const lensOf = (ctx: ShotCtx, view: View): Lens => lensAt(ctx.shot.lens, ctx.t / ctx.dur, view.lens);

/** When each cue of this sound plays, in shot seconds, in order. */
export const cueTimes = (ctx: ShotCtx, sound: string): number[] =>
  (ctx.shot.cues ?? [])
    .filter((c) => c.sound === sound)
    .map((c) => atIn(c.at, ctx.lines, ctx.dur))
    .sort((a, b) => a - b);

/** A moment named in the shot's settings ('l06.end+0.2', or seconds), else the default. */
export const momentOf = (ctx: ShotCtx, key: string, dflt: number): number => {
  const v = ctx.shot.set?.[key];
  return typeof v === 'number' || typeof v === 'string' ? atIn(v, ctx.lines, ctx.dur) : dflt;
};

/** When a line starts and ends in the shot (or the defaults, if the shot has no such line). */
export const lineSpan = (ctx: ShotCtx, id: string, dflt: [number, number] = [0, 0]): [number, number] => {
  const l = ctx.lines.find((x) => x.id === id);
  return l ? [l.start, l.end] : dflt;
};

/** A point `d` metres from `a` toward `b`. */
export const toward = (a: V3, b: V3, d: number): V3 => {
  const v: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(...v) || 1;
  return [a[0] + (v[0] / l) * d, a[1] + (v[1] / l) * d, a[2] + (v[2] / l) * d];
};
