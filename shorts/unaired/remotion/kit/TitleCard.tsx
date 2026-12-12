// The title card, v2: how every Short opens. One read on a phone, in the first second: which Hunger
// Games this is, which file, whose story, and the stamp. The headline is the Games in words (THE 23RD /
// HUNGER GAMES), set full width in the engraved serif; nothing on the card is under 26 px, and every
// word stays left of the button zone (x 918) and above it (y 1536).
//
// It is on screen and readable from frame 0: it lands from a hair larger, never from nothing. The bar
// over the tribute's name burns away, then the stamp comes down.
import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { C, TYPE, mix, rgba } from './tokens';
import { RedactBar, StampMark, type FileField, type Stamp } from './FileCard';
import { fitSize } from './measure';
import { hash, vnoise } from './noise';

/** 23 -> '23RD', 17 -> '17TH', 11 -> '11TH'. */
export const ordinal = (n: number): string => {
  const t = n % 100;
  const s = t >= 11 && t <= 13 ? 'TH' : n % 10 === 1 ? 'ST' : n % 10 === 2 ? 'ND' : n % 10 === 3 ? 'RD' : 'TH';
  return `${n}${s}`;
};

/** 'Game 23 · File 3' -> 'FILE 3 OF 10'; 'Game 17 · Fragment' -> 'FRAGMENT'. */
export const partOf = (label: string, of = 10): string => {
  const m = /File\s+(\d+)/i.exec(label);
  return m ? `FILE ${m[1]} OF ${of}` : /fragment/i.test(label) ? 'FRAGMENT' : label.toUpperCase();
};

export type TitleCardProps = {
  game: number;
  label: string;
  title: string;
  /** Up to three rows: TRIBUTE, DISTRICT, and one the file needs (FEED, EVENT, DAY...). */
  fields: FileField[];
  stamp: Stamp;
  glow: string;
  /** Catalogue code in the footer: '23/004'. */
  code: string;
  burnAt?: number;
  burnLen?: number;
  stampAt?: number;
  /** Moves the stamp left (negative) or right: clear of a print pinned on the card, which lies over it. */
  stampDX?: number;
  /** Already burnt and stamped (the end card's copy). */
  settled?: boolean;
  seed?: number;
  /** Words only, light on black, no paper, rules or bars: what the button-zone check reads. */
  bare?: boolean;
};

// Card geometry on the 1080x1920 frame.
const X = 54;
const Y = 150;
const W = 972;
const H = 1140;
const PAD = 58;
// The right edge of every word, 30 px inside the button zone (x 918): the card lands 3.5% large, leans
// 0.7 degrees and the shot pushes in 4%, which together carry the lower right words out ~26 px.
const TEXT_W = 918 - X - PAD - 30;

const Paper: React.FC<{ seed: number }> = ({ seed }) => (
  <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }} aria-hidden>
    <defs>
      <filter id={`tpaper${seed}`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.011 0.028" numOctaves={4} seed={seed} result="mottle" />
        <feColorMatrix in="mottle" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.36  0 0 0 0 0.26  0 0 0 0.8 -0.3" result="stain" />
        <feTurbulence type="fractalNoise" baseFrequency="0.9 0.35" numOctaves={2} seed={seed + 1} result="fibre" />
        <feColorMatrix in="fibre" type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.27  0 0 0 0 0.22  0 0 0 0.5 -0.25" result="fibres" />
        <feMerge>
          <feMergeNode in="stain" />
          <feMergeNode in="fibres" />
        </feMerge>
      </filter>
      <radialGradient id={`tedge${seed}`} cx="50%" cy="46%" r="78%">
        <stop offset="64%" stopColor="#3a2e1a" stopOpacity="0" />
        <stop offset="100%" stopColor="#3a2e1a" stopOpacity="0.3" />
      </radialGradient>
    </defs>
    <rect width={W} height={H} fill={C.parchment} />
    <rect width={W} height={H} filter={`url(#tpaper${seed})`} />
    <rect width={W} height={H} fill={`url(#tedge${seed})`} />
  </svg>
);

/** A burnt corner: the card was pulled out of a fire, once. */
const Scorch: React.FC<{ seed: number }> = ({ seed }) => {
  const pts: string[] = [];
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    const rr = 150 + 46 * (vnoise(i * 0.7, 1.3, seed) - 0.5) + 18 * (hash(i, seed) - 0.5);
    pts.push(`${(W - Math.cos(a) * rr).toFixed(1)},${(H - Math.sin(a) * rr).toFixed(1)}`);
  }
  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }} aria-hidden>
      <defs>
        <radialGradient id={`sc${seed}`} cx={W} cy={H} r={230} gradientUnits="userSpaceOnUse">
          <stop offset="0.55" stopColor="#0A0A0C" stopOpacity="1" />
          <stop offset="0.72" stopColor="#2a1a0c" stopOpacity="0.85" />
          <stop offset="1" stopColor="#5a3a18" stopOpacity="0" />
        </radialGradient>
      </defs>
      <polygon points={`${W},${H} ${pts.join(' ')}`} fill={`url(#sc${seed})`} />
    </svg>
  );
};

export const TitleCard: React.FC<TitleCardProps> = ({ game, label, title, fields, stamp, glow, code, burnAt = 4, burnLen = 24, stampAt = 30, stampDX = 0, settled, seed = 23, bare }) => {
  const f = useCurrentFrame();
  // Lands from a hair larger: readable from the first frame.
  const land = settled ? 1 : interpolate(f, [0, 7], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ease = 1 - Math.pow(1 - land, 3);
  const scale = 1.035 - 0.035 * ease;
  const p = settled ? 2 : interpolate(f, [burnAt, burnAt + burnLen], [0, 1.12], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const st = settled ? 99 : f - stampAt;
  // The stamp comes down from 1.15x in 4 frames, growing about a point 70% along it, so even at its
  // largest it stays inside the frame and its right end stays left of YouTube's buttons (x < 918 px).
  const stampScale = st < 0 ? 0 : st < 4 ? 1.15 - (st / 4) * 0.15 : 1;
  // The card jolts when the stamp hits it (st 4), not while it falls.
  const hit = st - 4;
  const thud = hit >= 0 && hit < 7 ? Math.cos(hit * 2.3) * (1 - hit / 7) * 7 : 0;

  const head1 = `THE ${ordinal(game)}`;
  const head2 = 'HUNGER GAMES';
  const serif = { family: TYPE.title, weight: 900 };
  const s1 = fitSize([head1], serif, TEXT_W, 212, -0.01);
  const s2 = fitSize([head2], serif, TEXT_W, 160, -0.005);
  const part = partOf(label);
  const rows = fields.slice(0, 3);
  const keyW = 236;
  const valSize = fitSize(rows.map((r) => r.v), { family: TYPE.record, weight: 700 }, TEXT_W - keyW, 50, 0.02);
  const ink = bare ? C.parchment : C.ink;
  const inkSoft = bare ? C.parchment : mix(C.ink, C.parchment, 0.38);
  const rule = bare ? 0 : 1;

  return (
    <div style={{ position: 'absolute', left: X, top: Y + thud, width: W, height: H, transform: `rotate(-0.7deg) scale(${scale})`, transformOrigin: '50% 40%', boxShadow: bare ? 'none' : '0 44px 90px rgba(0,0,0,0.6), 0 6px 16px rgba(0,0,0,0.45)' }}>
      {bare ? null : <Paper seed={seed} />}
      {bare ? null : <Scorch seed={seed + 2} />}
      <div style={{ position: 'absolute', left: PAD, top: 40, width: TEXT_W, color: ink }}>
        <div style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: 28, letterSpacing: '0.2em', color: inkSoft }}>CAPITOL BROADCAST ARCHIVE</div>
        <div style={{ height: 5, borderTop: `3px solid ${C.ink}`, borderBottom: `1.5px solid ${C.ink}`, marginTop: 14, opacity: 0.8 * rule }} />
        <div style={{ fontFamily: TYPE.title, fontWeight: 900, fontSize: s1, lineHeight: 0.9, letterSpacing: '-0.01em', marginTop: 34, whiteSpace: 'nowrap' }}>{head1}</div>
        <div style={{ fontFamily: TYPE.title, fontWeight: 900, fontSize: s2, lineHeight: 0.92, letterSpacing: '-0.005em', marginTop: 6, whiteSpace: 'nowrap' }}>{head2}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 22, marginTop: 30, whiteSpace: 'nowrap' }}>
          <span style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: 46, letterSpacing: '0.06em' }}>{part}</span>
          <span style={{ fontFamily: TYPE.title, fontStyle: 'italic', fontWeight: 600, fontSize: 46, color: bare ? ink : mix(C.ink, C.parchment, 0.18) }}>{title}</span>
        </div>
        <div style={{ height: 2, background: C.ink, opacity: 0.55 * rule, marginTop: 26, marginBottom: 10 }} />
        {rows.map((fl, i) => {
          const barW = Math.min(TEXT_W - keyW + 10, Math.round(fl.v.length * valSize * 0.64 + 30));
          return (
            <div key={fl.k} style={{ display: 'flex', alignItems: 'center', height: 84, borderBottom: `1.5px dashed ${rgba(C.ink, 0.24 * rule)}` }}>
              <div style={{ width: keyW, flex: 'none', fontFamily: TYPE.record, fontWeight: 700, fontSize: 27, letterSpacing: '0.14em', color: inkSoft, textTransform: 'uppercase' }}>{fl.k}</div>
              <div style={{ position: 'relative', fontFamily: TYPE.record, fontWeight: 700, fontSize: valSize, letterSpacing: '0.02em', whiteSpace: 'nowrap' }}>
                <span style={{ opacity: fl.redact === 'keep' ? 0 : 1 }}>{fl.v}</span>
                {fl.redact && !bare ? (
                  <div style={{ position: 'absolute', left: -10, top: (valSize * 1.2 - 54) / 2, width: barW, height: 54 }}>
                    <RedactBar w={barW} h={54} p={fl.redact === 'burn' ? p : -1} glow={glow} seed={seed + i * 13} cell={6} />
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: PAD, bottom: 36, width: TEXT_W - 170, display: 'flex', justifyContent: 'space-between', fontFamily: TYPE.record, fontWeight: 700, fontSize: 24, letterSpacing: '0.16em', color: bare ? ink : mix(C.ink, C.parchment, 0.45) }}>
        <span>CUT FROM BROADCAST</span>
        <span>CAT. {code}</span>
      </div>
      {stampScale > 0 ? (
        <div style={{ position: 'absolute', left: PAD + 40 + stampDX, top: 860, transform: `rotate(-7deg) scale(${stampScale})`, transformOrigin: '70% 50%', opacity: Math.min(1, (st + 1) / 2) }}>
          <StampMark text={stamp} size={stamp.length > 8 ? 112 : 118} seed={seed + 7} ink={bare ? C.parchment : undefined} />
        </div>
      ) : null}
    </div>
  );
};

/** Captions under the title card sit below it. */
export const TITLE_CARD_BOTTOM = Y + H;
