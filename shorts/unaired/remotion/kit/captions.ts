// Word-level captions: Whisper's words grouped into the 2-4 word chunks the screen shows, and who
// is speaking them. Pure functions, so the pipeline's checks can run the same grouping in Node.
import castFile from '../../bible/characters/cast.json';
import { districtHex } from './tokens';

/** One spoken word, timed in seconds from the start of the Short. `who` is a cast id; none is the narrator. */
export type Word = { text: string; start: number; end: number; who?: string };
/** What the screen shows at once: 1-3 words from one speaker, held a little after the last one ends. */
export type Chunk = { words: Word[]; start: number; end: number; who?: string };

type Member = { id: string; name: string; district: string };
const cast = (castFile as unknown as { cast: Member[] }).cast;

/** The district a speaker comes from: '1'..'12', 'Capitol', or undefined for the narrator. */
export const speakerDistrict = (who?: string): string | undefined => cast.find((c) => c.id === who)?.district;

/** Lit paper: the colour of a current word spoken by the narrator or a Capitol voice, which have no district. */
export const LIT_PAPER = '#FFF2D2';

/** The colour a speaker's current word lights in. */
export const speakerColour = (who?: string): string => {
  const d = speakerDistrict(who);
  return !d || d === 'Capitol' ? LIT_PAPER : districtHex(d);
};

/** The tag over a line of dialogue: the speaker's first name in capitals. The narrator has none. */
export const speakerTag = (who?: string): string | undefined => {
  const c = cast.find((x) => x.id === who);
  return c ? c.name.split(' ')[0].toUpperCase() : undefined;
};

const ENDS = /[.?!…]["'’”)\]]*$/; // a sentence ends on this word
const SOFT = /[,;:—–]["'’”)\]]*$/; // a clause ends on this word

export type ChunkOptions = {
  /** Most words on screen at once. */
  max?: number;
  /** Most characters on screen at once, spaces included. */
  maxChars?: number;
  /** A pause longer than this (seconds) always starts a new chunk. */
  gap?: number;
  /** How long a chunk stays up after its last word ends, unless the next one starts first. */
  hold?: number;
};

const text = (ws: Word[]) => ws.map((w) => w.text).join(' ');

/**
 * Group words into chunks. A chunk breaks at a sentence end, a speaker change, a pause, after a
 * clause once it has two words, or when it is full. A lone word then joins a neighbour if nothing
 * but the limit kept them apart, so one-word flashes happen only for one-word sentences.
 */
export function chunkWords(input: Word[], o: ChunkOptions = {}): Chunk[] {
  // v4: three words and 17 letters at most, so a chunk set big in capitals stays on one or two lines.
  const max = o.max ?? 3;
  const maxChars = o.maxChars ?? 17;
  const gap = o.gap ?? 0.35;
  const hold = o.hold ?? 0.35;
  const words = input.map((w) => ({ ...w, text: w.text.trim() })).filter((w) => w.text.length > 0);

  const groups: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    const prev = cur[cur.length - 1];
    if (prev) {
      const full = cur.length >= max || text(cur).length + 1 + w.text.length > maxChars;
      const apart = w.start - prev.end > gap || w.who !== prev.who;
      const stop = ENDS.test(prev.text) || (SOFT.test(prev.text) && cur.length >= 2);
      if (full || apart || stop) {
        groups.push(cur);
        cur = [];
      }
    }
    cur.push(w);
  }
  if (cur.length) groups.push(cur);

  // Fold lone words into a neighbour when they belong together.
  const joins = (a: Word[], b: Word[]) => {
    const last = a[a.length - 1];
    return (
      !ENDS.test(last.text) &&
      last.who === b[0].who &&
      b[0].start - last.end <= gap &&
      a.length + b.length <= max &&
      text([...a, ...b]).length <= maxChars
    );
  };
  for (let i = 0; i < groups.length; i++) {
    if (groups[i].length !== 1) continue;
    if (i + 1 < groups.length && joins(groups[i], groups[i + 1])) {
      groups[i + 1] = [...groups[i], ...groups[i + 1]];
      groups.splice(i, 1);
      i--;
    } else if (i > 0 && joins(groups[i - 1], groups[i])) {
      groups[i - 1] = [...groups[i - 1], ...groups[i]];
      groups.splice(i, 1);
      i--;
    }
  }

  const chunks: Chunk[] = groups.map((g) => ({ words: g, start: g[0].start, end: g[g.length - 1].end, who: g[0].who }));
  for (let i = 0; i < chunks.length; i++) {
    const next = chunks[i + 1];
    chunks[i].end = Math.min(chunks[i].end + hold, next ? next.start : Infinity);
  }
  return chunks;
}

/** The chunk on screen at time t (seconds), if any. */
export const chunkAt = (chunks: Chunk[], t: number): Chunk | undefined => chunks.find((c) => t >= c.start && t < c.end);
