// The flat shots of a Short, drawn at full size by the compositor: the opening file card on the
// archive desk, and the end card (the same card, stamped, with the open question typed in time with
// the narrator and where the file continues). Inside a <Sequence>, so frame 0 is the cut.
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Script, Shot } from '../files/types';
import { atIn, type Timeline, type Word } from '../files/timing';
import { FileCard } from '../kit/FileCard';
import { C, SAFE, TYPE, districtHex, rgba } from '../kit/tokens';
import { fitSize } from '../kit/measure';

/** The archive desk under its lamp, out of focus: the ground every card lies on. */
export const Desk: React.FC = () => (
  <AbsoluteFill>
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse 70% 45% at 50% 38%, #3B3934 0%, #24231F 38%, #121214 72%, #0A0A0C 100%)' }} />
    <AbsoluteFill style={{ background: 'repeating-linear-gradient(90deg, rgba(0,0,0,0.0) 0px, rgba(0,0,0,0.0) 120px, rgba(0,0,0,0.25) 140px, rgba(0,0,0,0.0) 170px)', filter: 'blur(14px)', opacity: 0.6 }} />
  </AbsoluteFill>
);

const num = (v: unknown, d: number) => (typeof v === 'number' ? v : d);

/** The opening card: it lands, the bar over the name burns away, the stamp comes down. */
/** `bare` leaves the desk out: the words-only render the button-zone check reads. */
export const CardShot: React.FC<{ sc: Script; shot: Shot; frames: number; bare?: boolean }> = ({ sc, shot, frames, bare }) => {
  const f = useCurrentFrame();
  const push = interpolate(f, [0, frames], [1, 1.045]);
  return (
    <AbsoluteFill>
      {bare ? null : <Desk />}
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '50% 44%' }}>
        <FileCard
          file={sc.file}
          game={sc.game}
          label={`${sc.label} · ${sc.title}`}
          fields={sc.card}
          stamp={sc.stamp}
          glow={districtHex(sc.district)}
          enterAt={num(shot.set?.enterAt, 0)}
          burnAt={num(shot.set?.burnAt, 12)}
          burnLen={num(shot.set?.burnLen, 34)}
          stampAt={num(shot.set?.stampAt, 52)}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Seconds per letter while typing a word: done in about half the time it takes to say it. */
const perLetter = (w: { start: number; end: number; text: string }) => Math.min(1 / 22, Math.max(1 / 90, ((w.end - w.start) * 0.5) / Math.max(1, w.text.length)));

/**
 * The question, typed as the narrator says it: each word of the script's text starts when its spoken
 * word starts. Without word timings the letters spread evenly over the line.
 */
const typedQuestion = (text: string, t: number, words: Word[], span: { start: number; end: number } | undefined) => {
  const parts = text.split(' ');
  if (words.length === parts.length) {
    return parts.map((p, i) => {
      const w = { ...words[i], text: p };
      return t < w.start ? 0 : Math.min(p.length, 1 + Math.floor((t - w.start) / perLetter(w)));
    });
  }
  const s = span ?? { start: 0, end: 1 };
  const n = Math.round(interpolate(t, [s.start, s.start + (s.end - s.start) * 0.8], [0, text.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  let left = n;
  return parts.map((p, i) => {
    const k = Math.max(0, Math.min(p.length, left));
    left -= p.length + (i < parts.length - 1 ? 1 : 0);
    return k;
  });
};

const Caret: React.FC<{ hex: string; on: boolean }> = ({ hex, on }) => (
  <span style={{ display: 'inline-block', width: 0, position: 'relative' }}>
    <span style={{ position: 'absolute', left: '0.05em', top: '0.08em', width: '0.08em', height: '0.9em', background: hex, opacity: on ? 0.9 : 0, boxShadow: `0 0 10px ${rgba(hex, 0.6)}` }} />
  </span>
);

/**
 * The end card: the file card again, stamped, smaller and high; the question in the record face,
 * typed with the narrator; then where the file continues in the caption face; the channel and the
 * fan-made notice last. Every word inside SAFE.
 */
export const EndShot: React.FC<{ sc: Script; shot: Shot; tl: Timeline; from: number; bare?: boolean }> = ({ sc, shot, tl, from, bare }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = (from + f) / fps; // seconds into the Short
  const hex = districtHex(sc.district);
  const line = tl.lines.find((l) => l.shot === shot.id);
  const words = (tl.words ?? []).filter((w) => line && w.line === line.id);
  const counts = typedQuestion(sc.question, t, words, line);
  const parts = sc.question.split(' ');
  const typedAll = counts.every((k, i) => k >= parts[i].length);
  const doneAt = words.length ? words[words.length - 1].end : line?.end ?? t;
  const cur = counts.findIndex((k, i) => k < parts[i].length);
  const caretWord = cur === -1 ? parts.length - 1 : Math.max(0, cur - (counts[cur] === 0 ? 1 : 0));
  const blink = Math.floor((t - doneAt) * 2.2) % 2 === 0;
  const next = interpolate(t, [doneAt + 0.3, doneAt + 0.75], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const tail = interpolate(t, [doneAt + 0.7, doneAt + 1.1], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const scale = 0.58;
  return (
    <AbsoluteFill>
      {bare ? null : <Desk />}
      {/* The card, already stamped: it slides in, small and high. */}
      <AbsoluteFill style={{ transform: `translateY(-112px) scale(${scale})`, transformOrigin: '482px 330px' }}>
        <FileCard file={sc.file} game={sc.game} label={`${sc.label} · ${sc.title}`} fields={sc.card} stamp={sc.stamp} glow={hex} enterAt={0} burnAt={-100} burnLen={1} stampAt={-100} seed={29} />
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: SAFE.left + 20, width: SAFE.right - SAFE.left - 40, top: 880, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34 }}>
        <div style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: 60, lineHeight: 1.18, color: C.parchment, textAlign: 'center', textWrap: 'balance', textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}>
          {parts.map((p, i) => (
            <React.Fragment key={i}>
              {i > 0 ? ' ' : ''}
              <span style={{ whiteSpace: 'nowrap' }}>
                {[...p].map((ch, k) => (
                  <span key={k} style={{ opacity: k < counts[i] ? 1 : 0 }}>
                    {ch}
                  </span>
                ))}
                {i === caretWord ? <Caret hex={hex} on={!typedAll || blink} /> : null}
              </span>
            </React.Fragment>
          ))}
        </div>
        <div style={{ height: 3, width: 120 * next, background: hex, boxShadow: `0 0 14px ${rgba(hex, 0.5)}` }} />
        <div style={{ fontFamily: TYPE.caption, fontWeight: 700, fontSize: 42, lineHeight: 1.25, color: C.parchmentDim, textAlign: 'center', textWrap: 'balance', opacity: next, transform: `translateY(${(1 - next) * 10}px)` }}>{sc.continues}</div>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left, width: SAFE.right - SAFE.left, top: SAFE.bottom - 92, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, opacity: tail }}>
        <div style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: 28, letterSpacing: '0.08em', color: rgba(C.parchment, 0.85) }}>@TheUnairedgamescanon</div>
        <div style={{ fontFamily: TYPE.record, fontSize: 19, letterSpacing: '0.18em', color: rgba(C.parchment, 0.55) }}>FAN-MADE · NOT AFFILIATED WITH THE BOOKS OR FILMS</div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * A record slip on the archive desk, its lines typed as we watch (the shot's 'record' overlays, 26
 * letters a second from each one's moment). Parchment, typewriter mono, dark ink; above the captions.
 */
export const RecordShot: React.FC<{ sc: Script; shot: Shot; tl: Timeline; from: number; frames: number; bare?: boolean }> = ({ sc, shot, tl, from, frames, bare }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const dur = frames / fps;
  const t0 = from / fps;
  const local = tl.lines.filter((l) => l.shot === shot.id).map((l) => ({ id: l.id, start: l.start - t0, end: l.end - t0 }));
  const recs = (shot.overlays ?? []).filter((o) => o.kind === 'record').map((o) => ({ text: o.text, at: atIn(o.at, local, dur) }));
  const typed = recs.map((r) => (t < r.at ? 0 : Math.min(r.text.length, Math.floor((t - r.at) * 26) + 1)));
  const live = typed.findIndex((n, i) => n < recs[i].text.length && t >= recs[i].at);
  const last = typed.reduce((k, n, i) => (n > 0 ? i : k), -1);
  const caretAt = live >= 0 ? live : last;
  const blink = Math.floor(t * 2.2) % 2 === 0;
  const enter = interpolate(f, [0, 9], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const push = interpolate(f, [0, frames], [1, 1.035]);
  const hex = districtHex(sc.district);
  // The slip's right edge stays clear of the button zone (x 918) even at the end of the push; every
  // line on it is set at one size, the largest at which its longest line fits without wrapping.
  const W = 836;
  const PAD = 52;
  const size = fitSize(recs.map((r) => r.text), { family: TYPE.record, weight: 700 }, W - 2 * PAD - 8, 40, 0.02);
  return (
    <AbsoluteFill>
      {bare ? null : <Desk />}
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '50% 40%' }}>
        <div
          style={{
            position: 'absolute',
            left: 64,
            top: 470,
            width: W,
            padding: `44px ${PAD}px 54px`,
            boxSizing: 'border-box',
            background: bare ? C.parchment : `linear-gradient(176deg, ${C.parchment} 0%, ${C.parchmentAged} 100%)`,
            boxShadow: bare ? 'none' : '0 30px 60px rgba(0,0,0,0.55), 0 2px 0 rgba(0,0,0,0.3)',
            transform: `translateY(${(1 - enter) * 40}px) rotate(-0.6deg)`,
            opacity: enter,
            color: C.ink,
            fontFamily: TYPE.record,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22, letterSpacing: '0.16em', opacity: 0.7 }}>
            <span>CAPITOL ARCHIVE · RECORD</span>
            <span>FILE {sc.file}</span>
          </div>
          <div style={{ height: 2, background: C.ink, opacity: 0.55, margin: '16px 0 30px' }} />
          {recs.map((r, i) => (
            <div key={i} style={{ fontSize: size, fontWeight: 700, lineHeight: 1.32, letterSpacing: '0.02em', marginTop: i ? 18 : 0, minHeight: Math.ceil(size * 1.32), whiteSpace: 'nowrap' }}>
              {[...r.text].map((ch, k) => (
                <span key={k} style={{ opacity: k < typed[i] ? 1 : 0 }}>
                  {ch}
                </span>
              ))}
              {i === caretAt ? <Caret hex={hex} on={live >= 0 || blink} /> : null}
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * The feed breaking up: grey tape noise with tearing bands. Its brightness stays level from frame to
 * frame (no flashing), so it is safe for viewers sensitive to flicker.
 */
export const StaticShot: React.FC<{ bare?: boolean }> = ({ bare }) => {
  const f = useCurrentFrame();
  if (bare) return null;
  const id = `snow${f}`;
  const bands = [0, 1, 2].map((k) => {
    const y = (Math.sin(f * 1.7 + k * 2.1) * 0.5 + 0.5) * 1920;
    const h = 30 + ((f * 37 + k * 53) % 90);
    return { y, h, dx: ((f * 29 + k * 71) % 60) - 30 };
  });
  return (
    <AbsoluteFill style={{ background: '#3C3C40' }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <defs>
          <filter id={id} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9 0.45" numOctaves={1} seed={(f * 7919) % 997} stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncR type="linear" slope={1.5} intercept={-0.2} />
              <feFuncG type="linear" slope={1.5} intercept={-0.2} />
              <feFuncB type="linear" slope={1.5} intercept={-0.2} />
            </feComponentTransfer>
          </filter>
        </defs>
        <rect width={1080} height={1920} filter={`url(#${id})`} />
        {bands.map((b, i) => (
          <rect key={i} x={b.dx} y={b.y} width={1080} height={b.h} fill="#8A8A90" opacity={0.22} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};
