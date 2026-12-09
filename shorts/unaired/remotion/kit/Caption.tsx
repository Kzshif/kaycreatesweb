// Captions, typed onto the frame as the words are spoken: 2-4 words at a time, the word being said
// lit in the speaker's district colour, the words already said in parchment. The line is laid out at
// its full width before a letter shows, so nothing slides while it types, like paper in a typewriter.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { chunkAt, speakerColour, speakerTag, type Chunk, type Word } from './captions';
import { C, SAFE, TYPE, mix, rgba } from './tokens';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Seconds per letter: a word finishes typing in about half the time it takes to say, within limits. */
const perLetter = (w: Word) => Math.min(1 / 22, Math.max(1 / 90, ((w.end - w.start) * 0.5) / Math.max(1, w.text.length)));

/** How many of a word's letters show at time t. */
const typed = (w: Word, t: number) => (t < w.start ? 0 : Math.min(w.text.length, 1 + Math.floor((t - w.start) / perLetter(w))));

const Caret: React.FC<{ colour: string; on: boolean }> = ({ colour, on }) => (
  <span style={{ display: 'inline-block', width: 0, height: '0.82em', verticalAlign: '-0.1em', position: 'relative' }}>
    <span
      style={{
        position: 'absolute',
        left: '0.06em',
        top: 0,
        bottom: 0,
        width: '0.09em',
        background: colour,
        opacity: on ? 0.9 : 0,
        boxShadow: `0 0 12px ${rgba(colour, 0.6)}`,
      }}
    />
  </span>
);

export type CaptionLineProps = {
  chunk: Chunk;
  /** Seconds since the start of the Short. */
  t: number;
  /** Vertical centre of the caption block, in px on the 1080x1920 frame. */
  y?: number;
  size?: number;
  /** Show the speaker's name over dialogue. */
  tag?: boolean;
};

export const CaptionLine: React.FC<CaptionLineProps> = ({ chunk, t, y = 1330, size = 66, tag = true }) => {
  const colour = speakerColour(chunk.who);
  const name = tag ? speakerTag(chunk.who) : undefined;
  const ws = chunk.words;
  // The word being said: the last one that has started. It hands the light on as the next begins.
  let cur = -1;
  ws.forEach((w, i) => {
    if (t >= w.start) cur = i;
  });
  const lastEnd = ws[ws.length - 1].end;
  const done = t > lastEnd;
  const enter = clamp01((t - chunk.start) / 0.1);
  const leave = clamp01((chunk.end - t) / 0.12);
  const blink = Math.floor((t - lastEnd) * 2.4) % 2 === 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.left,
        width: SAFE.right - SAFE.left,
        top: y,
        transform: `translateY(calc(-50% + ${(1 - enter) * 8}px))`,
        opacity: Math.min(enter, leave),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
      }}
    >
      {name ? (
        <div style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: Math.round(size * 0.36), letterSpacing: '0.24em', color: rgba(colour, 0.92), textShadow: '0 1px 6px rgba(0,0,0,0.8)' }}>
          <span style={{ display: 'inline-block', width: '0.55em', height: '0.55em', background: colour, marginRight: '0.6em', transform: 'translateY(-0.05em)' }} />
          {name}
        </div>
      ) : null}
      <div
        style={{
          maxWidth: '100%',
          padding: `${Math.round(size * 0.16)}px ${Math.round(size * 0.38)}px ${Math.round(size * 0.2)}px`,
          background: rgba(C.black, 0.6),
          borderRadius: 4,
          boxShadow: `0 0 ${Math.round(size * 0.55)}px ${Math.round(size * 0.22)}px ${rgba(C.black, 0.42)}`,
          fontFamily: TYPE.caption,
          fontWeight: 700,
          fontSize: size,
          lineHeight: 1.12,
          letterSpacing: '0.004em',
          textAlign: 'center',
          color: C.parchment,
          textShadow: '0 2px 10px rgba(0,0,0,0.7)',
          whiteSpace: 'pre-wrap',
        }}
      >
        {ws.map((w, i) => {
          const n = typed(w, t);
          // Lit while it is said; fades back to paper over a few frames once the next word starts.
          const next = ws[i + 1];
          const lit = i === cur ? 1 : i < cur && next ? clamp01(1 - (t - next.start) / 0.12) : 0;
          const ink = mix(C.parchment, colour, lit);
          const caretHere = (i === cur && !done && n > 0) || (done && i === ws.length - 1);
          return (
            <React.Fragment key={i}>
              {i > 0 ? ' ' : ''}
              <span style={{ color: ink, textShadow: lit > 0.05 ? `0 0 ${Math.round(size * 0.34)}px ${rgba(colour, 0.5 * lit)}, 0 2px 10px rgba(0,0,0,0.7)` : undefined }}>
                {[...w.text].map((ch, k) => (
                  <span key={k} style={{ opacity: k < n ? 1 : 0 }}>
                    {ch}
                    {caretHere && k === n - 1 ? <Caret colour={colour} on={!done || blink} /> : null}
                  </span>
                ))}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

/** All of a Short's captions: shows whichever chunk is up at the current frame. */
export const Captions: React.FC<{ chunks: Chunk[]; y?: number; size?: number; tag?: boolean; offset?: number }> = ({ chunks, y, size, tag, offset = 0 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps - offset;
  const chunk = chunkAt(chunks, t);
  return <AbsoluteFill style={{ pointerEvents: 'none' }}>{chunk ? <CaptionLine chunk={chunk} t={t} y={y} size={size} tag={tag} /> : null}</AbsoluteFill>;
};
