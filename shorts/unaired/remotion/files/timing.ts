// Time for a Short: the voice decides it. Each line lasts as long as its recording; a shot lasts
// for its lines plus its lead and hold, or its `dur`, whichever is longer. Shared by the Node tools
// (which write timeline.json) and by Remotion (which reads it), so the maths exists once.
import type { At, Ease, Script } from './types';

export const FPS = 30;
/** Shots start and end on whole frames (every frame has its own plate since v4). */
const snap = (s: number) => Math.round(s * FPS);

/**
 * A spoken line's mouth, measured from its recording (tools/mouth.py): one value per frame from the
 * line's start. open from the loudness, wide and round from how bright the sound is.
 */
export type MouthTrack = { open: number[]; wide: number[]; round: number[] };

export type TimedLine = {
  id: string;
  shot: string;
  who: string;
  text: string;
  start: number;
  end: number;
  gain: number;
  fx?: string;
  silent?: boolean;
  /** Added after timing, from the recording; only for lines a figure on screen may speak. */
  mouth?: MouthTrack;
};
export type TimedShot = { id: string; scene: string; index: number; start: number; end: number; from: number; frames: number };
export type TimedCue = { sound: string; t: number; gain: number; pan: number; shot: string };
export type Word = { text: string; start: number; end: number; who?: string; line?: string };
export type Timeline = {
  file: string;
  fps: number;
  seconds: number;
  frames: number;
  shots: TimedShot[];
  lines: TimedLine[];
  cues: TimedCue[];
  /** Word timings from Whisper, locked to the script's spelling (added by the align stage). */
  words?: Word[];
};

/** Seconds from the shot's start for an `At`, given the shot's lines (in shot time) and length. */
export const atIn = (at: At, lines: { id: string; start: number; end: number }[], dur: number): number => {
  if (typeof at === 'number') return at;
  const m = /^(l\d+|end)(?:\.(start|end))?([+-]\d+(?:\.\d+)?)?$/.exec(at);
  if (!m) throw new Error(`cannot read the time "${at}"`);
  const off = m[3] ? Number(m[3]) : 0;
  if (m[1] === 'end') return dur + off;
  const l = lines.find((x) => x.id === m[1]);
  if (!l) throw new Error(`no line ${m[1]} in this shot`);
  return (m[2] === 'end' ? l.end : l.start) + off;
};

export function resolve(sc: Script, seconds: Record<string, number>): Timeline {
  const shots: TimedShot[] = [];
  const lines: TimedLine[] = [];
  const cues: TimedCue[] = [];
  let t = 0;
  let lastEnd = 0;
  sc.shots.forEach((sh, index) => {
    const start = t;
    let cursor = start + (sh.lead ?? 0.3);
    const mine: TimedLine[] = [];
    (sh.lines ?? []).forEach((ln, i) => {
      const len = seconds[ln.id];
      if (len === undefined) throw new Error(`no recording for ${ln.id}`);
      const s = Math.max(cursor + (i === 0 ? 0 : ln.after ?? 0.3), lastEnd + 0.15);
      const tl: TimedLine = { id: ln.id, shot: sh.id, who: ln.who, text: ln.text, start: s, end: s + len, gain: ln.gain ?? 0, fx: ln.fx, silent: ln.silent };
      mine.push(tl);
      cursor = tl.end;
      lastEnd = tl.end;
    });
    // The file's pace and the shot's own breath come after everything the shot already needed, so a
    // shot only ever grows at its end and nothing keyed to its lines or its start moves.
    const inner = index > 0 && index < sc.shots.length - 1;
    const extra = (inner ? sc.pace?.hold ?? 0 : 0) + (sh.breathe ?? 0);
    const natural = mine.length ? cursor + (sh.hold ?? 0.45) : start + (sh.dur ?? 2.5);
    const endF = Math.max(snap(natural), snap(start + (sh.dur ?? 0)), snap(start) + 2) + snap(extra);
    const end = endF / FPS;
    shots.push({ id: sh.id, scene: sh.scene, index, start, end, from: snap(start), frames: endF - snap(start) });
    lines.push(...mine);
    const local = mine.map((l) => ({ id: l.id, start: l.start - start, end: l.end - start }));
    for (const c of sh.cues ?? []) cues.push({ sound: c.sound, t: start + atIn(c.at, local, end - start), gain: c.gain ?? 0, pan: c.pan ?? 0, shot: sh.id });
    // A named transition brings its own sound, timed to the cut (a flash rides the cue that caused it).
    if (sh.enter && index > 0) {
      const k = sh.enter.kind;
      const dir = sh.enter.dir ?? 1;
      if (k === 'whip') cues.push({ sound: 'whoosh', t: Math.max(0, start - 0.2), gain: -11, pan: 0.35 * dir, shot: sh.id });
      if (k === 'redact') cues.push({ sound: 'whoosh', t: Math.max(0, start - 0.24), gain: -18, pan: 0.2, shot: sh.id });
      if (k === 'zoom') cues.push({ sound: 'punch', t: Math.max(0, start - 0.03), gain: -10, pan: 0, shot: sh.id });
      if (k === 'glitch') cues.push({ sound: 'static', t: Math.max(0, start - 0.12), gain: -19, pan: 0, shot: sh.id });
    }
    t = end;
  });
  return { file: sc.file, fps: FPS, seconds: t, frames: Math.round(t * FPS), shots, lines, cues };
}

// ------------------------------------------------------------------ easing, shared by camera and acting

export const easeFn = (e: Ease = 'inOut') => (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  if (e === 'linear') return t;
  if (e === 'in') return t * t * t;
  if (e === 'out') return 1 - Math.pow(1 - t, 3);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
