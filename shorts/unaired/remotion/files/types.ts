// The shape of a Short's script. One module per file (f001.ts, ...) is the single source of truth:
// the linter checks it against the bible, the voice stage reads its lines, the timing stage turns
// it into a timeline, the plates and the compositor draw it, and the mixer places its cues.
import type { FileField, Stamp } from '../kit/FileCard';
import type { Held } from '../three/figure/Figure';
import type { Pose } from '../three/figure/rig';
import type { Cam, Lens, V3 } from '../three/Stage';

/** Voices, by casting.json role id. */
export type Role = 'narrator' | 'tally-brenn' | 'tor-ashlar' | 'ivo-sett' | 'margit-brenn' | 'nim-brenn' | 'tertius-bloom' | 'hollis-vale' | 'ilse-sett' | 'wynn-davey' | 'davin-strake';

/**
 * A moment inside a shot: seconds from the shot's start, or relative to one of its lines or to its
 * end. 'l07' and 'l07.start' are when line l07 starts, 'l07.end' when it ends, 'end' is the cut;
 * any of them may carry an offset: 'l07.end+0.3', 'end-1.2'.
 */
export type At = number | string;

export type Line = {
  id: string;
  who: Role;
  /** Exactly what is said. Captions show this spelling, timed to the voice. */
  text: string;
  /** Delivery and acting, for the shot list. */
  note?: string;
  /** Level in dB against the mix's dialogue level (-8: under her breath). */
  gain?: number;
  /** Silence before this line, seconds. The first line of a shot waits `lead` instead. */
  after?: number;
  /** Speed against the role's own (0.9 = slower). */
  speed?: number;
  /** Leave the line out of the captions (a whisper under another line). */
  silent?: boolean;
  /** How the voice reaches us: through the square's loudspeakers, or a radio. */
  fx?: 'pa' | 'radio';
  /** How the line is acted (tools/voice.py DELIVERY): its pace, level, pauses, breath and colour. */
  delivery?: 'whisper' | 'soft' | 'warm' | 'tight' | 'breaking' | 'shout' | 'urgent' | 'flat' | 'pa';
};

/** A sound effect from the channel's own library (unaired/sound/), placed in a shot. */
export type Cue = { at: At; sound: string; gain?: number; pan?: number };

/** One acting key for one member of a scene's cast. Values blend in over `over` seconds. */
export type Key = {
  at: At;
  over?: number;
  pose?: Pose;
  mark?: V3;
  facing?: number;
  breath?: number;
  /** Props in hand from this moment on (null empties the hand). */
  hold?: { R?: Held | null; L?: Held | null };
  /** Parts of the resting posture to let go of from here, so the pose sets them outright. */
  free?: Part[];
  /** Hold back the figure's own life from this key on: 0..1 for all of it, or part by part (scenes/acting.ts Still). */
  still?: import('../scenes/acting').Still;
  /** Gestures from the acting library (scenes/acting.ts Gesture): reach, take, crouch. */
  do?: import('../scenes/acting').Does;
};

export type Part = 'armL' | 'armR' | 'legL' | 'legR' | 'head' | 'lean';

/** Acting for a shot, by the scene's cast slot ('tally', 'margit', ...). */
export type Acting = Record<string, Key[]>;

export type Ease = 'linear' | 'in' | 'out' | 'inOut';
/**
 * A camera or lens move across the shot. `span` (fractions of the shot, default [0, 1]) is when it runs:
 * it holds on `from` before span[0] and on `to` after span[1], so a shot can rest, move, then rest.
 */
export type CamMove = { from: Cam; to?: Cam; ease?: Ease; span?: [number, number] };
export type LensMove = { from: Lens; to?: Lens; ease?: Ease; span?: [number, number] };

/**
 * Words typed onto the footage: a broadcast slate in the corner, a record line, or a name tag, the
 * broadcast's caption for a person the first time they matter: their name, big, and under it who
 * they are (`sub`), in `who`'s district colour.
 */
export type Overlay = { at: At; until?: At; kind: 'slate' | 'record' | 'tag' | 'fallen'; text: string; sub?: string; who?: string; remain?: number };

/**
 * The elimination card (kind 'fallen'), full frame over the shot from `at` to `until` (default 1.8 s):
 * `who` is the face (a key of kit/faces FACES), `text` the small line over the circle ('23RD HUNGER
 * GAMES · DAY 1'), `remain` the tributes left once they are gone, `sub` a stamp ('ERASED'). The shot's
 * cues carry its sound (a cannon on `at`).
 */
export type Enter = { kind: 'flash' | 'zoom' | 'whip' | 'redact' | 'glitch'; dir?: 1 | -1 };

/** 2D-only shots, drawn by the compositor; every other scene key names a 3D scene. */
export const FLAT_SCENES = ['card', 'end', 'record', 'index', 'static'] as const;
export type FlatScene = (typeof FLAT_SCENES)[number];

export type Shot = {
  id: string;
  scene: string;
  /** The shot in words, for the shot list. */
  what: string;
  /** The camera in words. */
  camera: string;
  /** The sound in words. */
  sound?: string;
  /** At least this long, seconds. */
  dur?: number;
  /** Silence before the first line (default 0.3). */
  lead?: number;
  /** Time held after the last line ends (default 0.45). Negative cuts away while the line runs on. */
  hold?: number;
  /** Extra seconds this moment is let breathe, on top of the file's pace: added after everything else. */
  breathe?: number;
  lines?: Line[];
  cues?: Cue[];
  cam?: CamMove;
  lens?: LensMove;
  act?: Acting;
  /** Scene-specific settings (which room, which light, which records). */
  set?: Record<string, unknown>;
  overlays?: Overlay[];
  /** Bursts of broadcast damage. */
  glitch?: { at: At; len?: number; amount?: number }[];
  /** The Short's one emotional turn happens in this shot. */
  turn?: boolean;
  /** How the cut into this shot is made (short/fx.tsx). A hard cut when absent. */
  enter?: Enter;
};

/** What the publishing pack (metadata.md) is written from. Prev/next, playlist and notices are added by the meta stage. */
export type Publish = {
  /** Three title options, each under 60 characters. */
  titles: [string, string, string];
  /** The story in a sentence or two, for the description. Never the turn's outcome, never the mystery. */
  blurb: string;
  /** Exactly three; YouTube shows them above the title. */
  hashtags: [string, string, string];
  /** The pinned comment: one question about the mystery, to start the theories. */
  pinned: string;
};

export type Script = {
  file: string;
  game: number;
  /** 'Game 23 · File 1', 'Game 17 · Fragment'. */
  label: string;
  title: string;
  stamp: Stamp;
  /** The district whose colour leads the file. */
  district: string;
  /** Year of the events, TY. */
  year: number;
  hook: string;
  turn: string;
  /** The open question on the end card. */
  question: string;
  /** The end card's second line: where it continues. */
  continues: string;
  next: { file: string; label: string; title?: string };
  prev?: { file: string; label: string };
  /** Fields on the opening file card. */
  card: FileField[];
  /** Everyone drawn, by figure-book key ('nim-brenn@8'). */
  cast: string[];
  /**
   * Kit that comes or goes during the file: worn from shot `from` (inclusive), off before it. Kit the
   * figure book does not give them is put on from that shot; `from: 'never'` keeps a kit off all file.
   */
  continuity?: { who: string; kit: string; from: string; note: string }[];
  /**
   * The file's rhythm. `hold`: seconds added to the end of every shot but the first (the hook stays
   * tight) and the last (the end card keeps its own length), so each moment lands before the cut.
   * It only ever lengthens a shot after its lines, so acting keyed to the words stays in step.
   */
  pace?: { hold?: number };
  shots: Shot[];
  publish?: Publish;
};
