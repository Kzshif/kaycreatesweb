// Captions, on screen as the words are spoken: up to three words at a time, big, in capitals, each word
// popping in whole the moment it is said, the word being said lit in the speaker's colour. The line is
// laid out at its full width before a word shows, so nothing slides as it fills.
//
// v4 (for a wide audience on a phone): bigger and bolder, an outline instead of a box, whole words instead
// of letters typed one by one (the typing and the blinking caret read as flicker), and the narrator's
// current word lit in the file's own district colour, so the highlight is always visible.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { chunkAt, speakerColour, speakerTag, type Chunk } from './captions';
import { C, SAFE, TYPE, rgba } from './tokens';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** A small overshoot, so a word lands rather than fades. */
const backOut = (x: number) => {
  const c = 1.9;
  const u = clamp01(x) - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};

/** Seconds a word takes to pop in. */
const POP = 0.11;
/** The paper white of a word already said. */
const INK = '#F6F0E2';

export type CaptionLineProps = {
  chunk: Chunk;
  /** Seconds since the start of the Short. */
  t: number;
  /** Vertical centre of the caption block, in px on the 1080x1920 frame. */
  y?: number;
  size?: number;
  /** Show the speaker's name over dialogue. */
  tag?: boolean;
  /** The colour the narrator's current word lights in (the file's district colour). */
  narrator?: string;
};

export const CaptionLine: React.FC<CaptionLineProps> = ({ chunk, t, y = 1330, size = 84, tag = true, narrator }) => {
  const colour = chunk.who ? speakerColour(chunk.who) : narrator ?? speakerColour(undefined);
  const name = tag ? speakerTag(chunk.who) : undefined;
  const ws = chunk.words;
  // The word being said: the last one that has started. It hands the light on as the next begins.
  let cur = -1;
  ws.forEach((w, i) => {
    if (t >= w.start) cur = i;
  });
  const enter = clamp01((t - chunk.start) / 0.06);
  const leave = clamp01((chunk.end - t) / 0.08);
  const stroke = Math.round(size * 0.13);

  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.left,
        width: SAFE.right - SAFE.left,
        top: y,
        transform: 'translateY(-50%)',
        opacity: Math.min(enter, leave),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
      }}
    >
      {name ? (
        <div style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: Math.round(size * 0.36), letterSpacing: '0.24em', color: colour, textShadow: '0 1px 3px rgba(0,0,0,0.95), 0 0 14px rgba(0,0,0,0.8)' }}>
          <span style={{ display: 'inline-block', width: '0.55em', height: '0.55em', background: colour, marginRight: '0.6em', transform: 'translateY(-0.05em)', boxShadow: '0 0 6px rgba(0,0,0,0.9)' }} />
          {name}
        </div>
      ) : null}
      <div
        style={{
          maxWidth: '100%',
          fontFamily: TYPE.caption,
          fontWeight: 700,
          fontSize: size,
          lineHeight: 1.08,
          letterSpacing: '0.01em',
          textAlign: 'center',
          textTransform: 'uppercase',
          whiteSpace: 'pre-wrap',
          // The outline is drawn under the fill (paint-order), so it never thins the letters.
          WebkitTextStroke: `${stroke}px ${C.black}`,
          paintOrder: 'stroke fill',
          textShadow: `0 ${Math.round(size * 0.06)}px ${Math.round(size * 0.22)}px rgba(0,0,0,0.65)`,
        }}
      >
        {ws.map((w, i) => {
          const shown = t >= w.start;
          const p = clamp01((t - w.start) / POP);
          const s = shown ? 0.78 + 0.22 * backOut(p) : 1;
          // Lit while it is said; back to paper over a few frames once the next word starts.
          const next = ws[i + 1];
          const lit = i === cur ? 1 : i < cur && next ? clamp01(1 - (t - next.start) / 0.1) : 0;
          return (
            <React.Fragment key={i}>
              {i > 0 ? ' ' : ''}
              <span
                style={{
                  display: 'inline-block',
                  opacity: shown ? clamp01(p * 2.2) : 0,
                  transform: `scale(${s.toFixed(4)})`,
                  transformOrigin: '50% 60%',
                  color: lit > 0.5 ? colour : INK,
                  filter: lit > 0.5 ? `drop-shadow(0 0 ${Math.round(size * 0.18)}px ${rgba(colour, 0.45)})` : undefined,
                }}
              >
                {w.text}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

/** All of a Short's captions: shows whichever chunk is up at the current frame. */
export const Captions: React.FC<{ chunks: Chunk[]; y?: number; size?: number; tag?: boolean; offset?: number; narrator?: string }> = ({ chunks, y, size, tag, offset = 0, narrator }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps - offset;
  const chunk = chunkAt(chunks, t);
  return <AbsoluteFill style={{ pointerEvents: 'none' }}>{chunk ? <CaptionLine chunk={chunk} t={t} y={y} size={size} tag={tag} narrator={narrator} /> : null}</AbsoluteFill>;
};
