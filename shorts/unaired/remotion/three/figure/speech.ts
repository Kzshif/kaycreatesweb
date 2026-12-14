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

/**
 * The mouth that a figure's own voice gives it now, with how much of its expression talking leaves
 * (`talk`, 0..1, eased in and out at the line's edges so the mouth never snaps). Undefined when none
 * of its lines is being spoken. `who` is a figure-book key; 'nim-brenn@8' speaks the lines of 'nim-brenn'.
 */
export function voiceMouth(now: SpeechNow | null, who: string): { mouth: Mouth; talk: number } | undefined {
  if (!now) return undefined;
  const id = who.split('@')[0];
  const ln = now.lines.find((l) => l.who === id && l.mouth && now.t >= l.start - 0.1 && now.t <= l.end + 0.15);
  if (!ln?.mouth) return undefined;
  const f = (now.t - ln.start) * FPS;
  const edge = Math.min(1, Math.max(0, (now.t - (ln.start - 0.1)) / 0.1), Math.max(0, (ln.end + 0.15 - now.t) / 0.15));
  const m = ln.mouth;
  return { mouth: { open: at(m.open, f), wide: at(m.wide, f), round: at(m.round, f) }, talk: edge };
}
