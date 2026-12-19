// Who is speaking, and how their mouth moves, at this moment of the shot. The plates provide it
// (short/Plates.tsx); a figure drawn anywhere else (a sheet, a test) simply never speaks.
import React from 'react';
import type { MouthTrack } from '../../files/timing';
import type { Mouth } from './rig';

export type SpeechLine = { id: string; who: string; start: number; end: number; mouth?: MouthTrack };
export type SpeechNow = { t: number; lines: SpeechLine[] };
export const Speech = React.createContext<SpeechNow | null>(null);

const FPS = 30;
/** Read a track at a fractional frame, linearly between frames. */
const at = (xs: number[], f: number) => {
  if (!xs.length) return 0;
  const i = Math.max(0, Math.min(xs.length - 1, Math.floor(f)));
  const j = Math.min(xs.length - 1, i + 1);
  const w = Math.max(0, Math.min(1, f - Math.floor(f)));
  return xs[i] * (1 - w) + xs[j] * w;
};
/** A track read at a frame and eased with its neighbours, so the lips never flick from one frame to the next. */
const soft = (xs: number[], f: number) => 0.22 * at(xs, f - 1) + 0.56 * at(xs, f) + 0.22 * at(xs, f + 1);

/** Their line being spoken now (with a little lead-in and tail), the frame into it, and how far into the talk (0..1). */
const speaking = (now: SpeechNow | null, who: string) => {
  if (!now) return undefined;
  const id = who.split('@')[0];
  const ln = now.lines.find((l) => l.who === id && l.mouth && now.t >= l.start - 0.1 && now.t <= l.end + 0.15);
  if (!ln?.mouth) return undefined;
  const edge = Math.min(1, Math.max(0, (now.t - (ln.start - 0.1)) / 0.1), Math.max(0, (ln.end + 0.15 - now.t) / 0.15));
  return { m: ln.mouth, f: (now.t - ln.start) * FPS, talk: edge };
};

/**
 * The mouth that a figure's own voice gives it now, with how much of its expression talking leaves
 * (`talk`, 0..1, eased in and out at the line's edges so the mouth never snaps). Undefined when none
 * of its lines is being spoken. `who` is a figure-book key; 'nim-brenn@8' speaks the lines of 'nim-brenn'.
 */
export function voiceMouth(now: SpeechNow | null, who: string): { mouth: Mouth; talk: number } | undefined {
  const s = speaking(now, who);
  if (!s) return undefined;
  return { mouth: { open: Math.min(1, soft(s.m.open, s.f) * 1.1), wide: soft(s.m.wide, s.f), round: Math.min(1, soft(s.m.round, s.f) * 1.08) }, talk: s.talk };
}

/**
 * How the voice leans on its words now: `env`, how open the mouth has been over the last few frames;
 * `onset` (0..1), a word or syllable hit harder than what came before it; `talk` as in voiceMouth.
 * Figure lifts the brows and dips the head a little on the stress.
 */
export function voiceAccent(now: SpeechNow | null, who: string): { env: number; onset: number; talk: number } | undefined {
  const s = speaking(now, who);
  if (!s) return undefined;
  const mean = (a: number, b: number) => {
    let sum = 0;
    for (let i = a; i <= b; i++) sum += at(s.m.open, s.f + i);
    return sum / (b - a + 1);
  };
  const env = mean(-3, 1);
  return { env, onset: Math.min(1, Math.max(0, (env - mean(-12, -5) - 0.08) * 2.5)), talk: s.talk };
}
