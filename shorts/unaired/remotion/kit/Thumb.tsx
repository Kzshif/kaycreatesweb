// The thumbnail template. One shared layout for every cover, so the channel grid reads as a set; the
// image under it (one face or one object, rendered from that Short's own 3D scene) is what makes each
// one unique. Tall covers (1080x1920) keep every word inside SAFE, clear of YouTube's buttons; the wide
// version (1280x720, for compilations) puts the hero on the left and the words on the right.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, TYPE, districtHex, rgba } from './tokens';
import { StampMark, type Stamp } from './FileCard';
import { fitSize } from './measure';

export type ThumbSpec = {
  game: number;
  /** The file within its Game ("GAME 23 · FILE 1"), or a label for fragments ("FRAGMENT"). */
  file: number | string;
  /** At most three words. Words of one or two letters are set small, in italic, between the others. */
  words: string;
  stamp: Stamp;
  /** Whose colour the tag and rule take: the one saturated note on the cover. */
  district: string;
};

export type ThumbLayout = 'tall' | 'wide';

const small = (w: string) => w.length <= 2;

/** The size at which the longest big word fills `width` exactly, measured with the real face. */
const bigSize = (words: string[], width: number, max: number) =>
  fitSize(words.filter((w) => !small(w)).map((w) => w.toUpperCase()), { family: TYPE.title, weight: 900 }, width, max, 0.01);

/** The words, one per line: big engraved capitals, the little words in italic between them. */
const Title: React.FC<{ words: string[]; big: number; align: 'left' | 'right' }> = ({ words, big, align }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: align === 'left' ? 'flex-start' : 'flex-end' }}>
    {words.map((w, i) =>
      small(w) ? (
        <div key={i} style={{ fontFamily: TYPE.title, fontStyle: 'italic', fontWeight: 500, fontSize: big * 0.5, lineHeight: 0.95, color: C.parchmentDim, margin: `${-big * 0.06}px 0 ${-big * 0.02}px ${align === 'left' ? big * 0.06 : 0}px` }}>
          {w.toLowerCase()}
        </div>
      ) : (
        <div key={i} style={{ fontFamily: TYPE.title, fontWeight: 900, fontSize: big, lineHeight: 0.9, letterSpacing: big * 0.01, color: C.parchment, textShadow: `0 ${big * 0.012}px 0 ${rgba(C.black, 0.7)}, 0 0 ${big * 0.3}px ${rgba(C.black, 0.75)}` }}>
          {w.toUpperCase()}
        </div>
      ),
    )}
  </div>
);

/** "GAME 23 · FILE 1" with a square of the district's colour before it. */
const Tag: React.FC<{ text: string; hex: string; size: number }> = ({ text, hex, size }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.55 }}>
    <div style={{ width: size * 0.62, height: size * 0.62, background: hex, boxShadow: `0 0 ${size * 0.5}px ${rgba(hex, 0.55)}` }} />
    <div style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: size, letterSpacing: size * 0.14, color: C.parchment, textShadow: `0 0 ${size * 0.4}px ${rgba(C.black, 0.9)}` }}>{text}</div>
  </div>
);

/** Checks a cover's words against the template's rules; throws so a bad cover never renders. */
export const checkThumb = (t: ThumbSpec) => {
  const n = t.words.trim().split(/\s+/);
  if (n.length > 3) throw new Error(`Thumbnail words "${t.words}" are ${n.length} words: three at most`);
  return n;
};

export const ThumbText: React.FC<ThumbSpec & { layout: ThumbLayout }> = (t) => {
  const words = checkThumb(t);
  const hex = districtHex(t.district);
  const tag = typeof t.file === 'number' ? `GAME ${t.game} · FILE ${t.file}` : `GAME ${t.game} · ${t.file}`;
  if (t.layout === 'tall') {
    // Big words sized so the longest fills the safe width, measured, with 12 px to spare.
    const big = bigSize(words, SAFE.right - SAFE.left - 12, 230);
    return (
      <AbsoluteFill>
        {/* A scrim under the words: the hero above stays untouched, the words get full contrast. */}
        <AbsoluteFill style={{ background: `linear-gradient(180deg, ${rgba(C.black, 0.6)} 0%, transparent 17%, transparent 46%, ${rgba(C.black, 0.72)} 64%, ${rgba(C.black, 0.9)} 100%)` }} />
        <div style={{ position: 'absolute', left: SAFE.left, top: SAFE.top + 14 }}>
          <Tag text={tag} hex={hex} size={40} />
        </div>
        <div style={{ position: 'absolute', left: SAFE.left, bottom: 1920 - SAFE.bottom + 44 }}>
          <div style={{ width: 132, height: 7, background: hex, marginBottom: 34, boxShadow: `0 0 18px ${rgba(hex, 0.5)}` }} />
          <Title words={words} big={big} align="left" />
        </div>
        <div style={{ position: 'absolute', right: 1080 - SAFE.right + 6, bottom: 1920 - SAFE.bottom + 44 + big * 0.9 + 6, transform: 'rotate(-8deg)' }}>
          <StampMark text={t.stamp} size={44} seed={31} ink={rgba(C.parchment, 0.92)} />
        </div>
      </AbsoluteFill>
    );
  }
  const big = bigSize(words, 500, 132);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: `linear-gradient(90deg, transparent 0%, transparent 42%, ${rgba(C.black, 0.7)} 60%, ${rgba(C.black, 0.88)} 100%)` }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${rgba(C.black, 0.55)} 0%, transparent 22%)` }} />
      <div style={{ position: 'absolute', left: 44, top: 38 }}>
        <Tag text={tag} hex={hex} size={26} />
      </div>
      <div style={{ position: 'absolute', right: 56, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
        <div style={{ width: 96, height: 5, background: hex, marginBottom: 22, boxShadow: `0 0 14px ${rgba(hex, 0.5)}` }} />
        <Title words={words} big={big} align="right" />
        <div style={{ marginTop: 26, transform: 'rotate(-6deg)' }}>
          <StampMark text={t.stamp} size={28} seed={31} ink={rgba(C.parchment, 0.92)} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
