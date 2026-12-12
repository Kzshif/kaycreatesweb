// The flat shots of a Short, drawn at full size by the compositor: the opening file card on the
// archive desk, and the end card (the same card, stamped, with the open question typed in time with
// the narrator and where the file continues). Inside a <Sequence>, so frame 0 is the cut.
import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Script, Shot } from '../files/types';
import { atIn, type Timeline, type Word } from '../files/timing';
import { FileCard } from '../kit/FileCard';
import { TitleCard, ordinal, partOf } from '../kit/TitleCard';
import { FILES } from '../files';
import { C, SAFE, TYPE, districtHex, rgba } from '../kit/tokens';
import { fitSize } from '../kit/measure';
import { CanvasDraw } from '../kit/CanvasDraw';
import { FACES, drawFace } from '../kit/faces';
import { RecordText } from '../kit/RecordText';

/** The archive desk under its lamp, out of focus: the ground every card lies on. */
export const Desk: React.FC = () => (
  <AbsoluteFill>
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse 70% 45% at 50% 38%, #3B3934 0%, #24231F 38%, #121214 72%, #0A0A0C 100%)' }} />
    <AbsoluteFill style={{ background: 'repeating-linear-gradient(90deg, rgba(0,0,0,0.0) 0px, rgba(0,0,0,0.0) 120px, rgba(0,0,0,0.25) 140px, rgba(0,0,0,0.0) 170px)', filter: 'blur(14px)', opacity: 0.6 }} />
  </AbsoluteFill>
);

const num = (v: unknown, d: number) => (typeof v === 'number' ? v : d);

// The print a face shrinks into, clipped over the card's free top-right corner (screen px), and the
// face as it first strikes, full frame.
// Pinned low on the right of the v2 card, under the redaction rows and clear of the title. The print
// lies over the card, stamp and all, so on a card with a print the stamp comes down 40 px further left
// (STAMP_DX) and the two never touch: every letter of the status stays clear.
const PRINT = { x: 736, y: 896, w: 186, h: 230, rot: 3.6, pad: 12, foot: 40 };
const STAMP_DX = -40;
const BIG = { cx: 540, cy: 790, r: 250 };
const lerp = (a: number, b: number, w: number) => a + (b - a) * w;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * The hook a file can open on (shot.set.photo, a face key): the face as the arena cast it onto the
 * fog, full frame, flickering in, its record typed under it. From shot.set.photoOut (frames) it shrinks
 * into a print, which forms round it as it lands on the card. `bare` keeps only the record line.
 */
const PhotoHook: React.FC<{ face: string; out: number; bare?: boolean }> = ({ face, out, bare }) => {
  const f = useCurrentFrame();
  const spec = FACES[face];
  if (!spec) return null;
  const hex = districtHex(spec.district);
  const u = Easing.inOut(Easing.cubic)(clamp01((f - out) / 22));
  const strike = (f - 2) / 30;
  const flick = strike < 0 ? 0 : strike < 0.05 ? 0.7 : strike < 0.09 ? 0.12 : Math.min(1, 0.55 + (strike - 0.09) * 3);
  const recordAlpha = flick * interpolate(f, [out - 2, out + 8], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const surname = spec.name.split(' ').slice(-1)[0];
  return (
    <>
      {bare ? null : (
        <CanvasDraw
          width={1080}
          height={1920}
          draw={(ctx, frame) => {
            const k = clamp01((u - 0.5) / 0.5);
            const pcx = PRINT.x + PRINT.w / 2;
            const pcy = PRINT.y + PRINT.h / 2;
            const inner = { x: PRINT.x + PRINT.pad, y: PRINT.y + PRINT.pad, w: PRINT.w - PRINT.pad * 2, h: PRINT.h - PRINT.pad - PRINT.foot };
            ctx.save();
            ctx.translate(pcx, pcy);
            ctx.rotate((PRINT.rot * u * Math.PI) / 180);
            ctx.translate(-pcx, -pcy);
            if (k > 0) {
              // The print: card-stock border with a shadow, the dark photo inside, a caption at the foot.
              ctx.save();
              ctx.globalAlpha = k;
              ctx.shadowColor = 'rgba(0,0,0,0.6)';
              ctx.shadowBlur = 22;
              ctx.shadowOffsetY = 10;
              ctx.fillStyle = '#E6DECA';
              ctx.fillRect(PRINT.x, PRINT.y, PRINT.w, PRINT.h);
              ctx.shadowColor = 'transparent';
              ctx.fillStyle = '#0A0A0D';
              ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
              ctx.fillStyle = 'rgba(28,27,26,0.82)';
              ctx.font = `700 15px "${TYPE.record}"`;
              ctx.textAlign = 'center';
              ctx.fillText(`${surname}, ${spec.name[0]}. · D${spec.district}`, pcx, PRINT.y + PRINT.h - 15);
              ctx.restore();
            }
            // The face, clipped down to the photo as the print forms round it.
            ctx.save();
            ctx.beginPath();
            ctx.rect(lerp(-200, inner.x, k), lerp(-200, inner.y, k), lerp(1480, inner.w, k), lerp(2320, inner.h, k));
            ctx.clip();
            drawFace(ctx, spec, lerp(BIG.cx, pcx, u), lerp(BIG.cy, inner.y + inner.h * 0.5, u), lerp(BIG.r, 62, u), { hex, frame, alpha: flick, glow: true, damage: true });
            ctx.restore();
            if (k > 0.6) {
              // A paperclip over the top edge.
              ctx.save();
              ctx.globalAlpha = (k - 0.6) / 0.4;
              ctx.strokeStyle = '#9A9BA1';
              ctx.lineWidth = 3.5;
              ctx.lineCap = 'round';
              const x0 = PRINT.x + 34;
              ctx.beginPath();
              ctx.moveTo(x0, PRINT.y + 54);
              ctx.lineTo(x0, PRINT.y - 22);
              ctx.arc(x0 + 11, PRINT.y - 22, 11, Math.PI, 0);
              ctx.lineTo(x0 + 22, PRINT.y + 40);
              ctx.arc(x0 + 14, PRINT.y + 40, 8, 0, Math.PI);
              ctx.lineTo(x0 + 6, PRINT.y - 12);
              ctx.stroke();
              ctx.restore();
            }
            ctx.restore();
          }}
        />
      )}
      <RecordText face={face} since={(f - 6) / 30} y={1150} size={38} alpha={recordAlpha} />
    </>
  );
};

/** The opening card: it lands, the bar over the name burns away, the stamp comes down. */
/** `bare` leaves the desk out: the words-only render the button-zone check reads. */
/** A card setting in frames: a number of frames, or a time ('l01.end+0.1') resolved against the shot's lines. */
const framesOf = (v: unknown, d: number, shot: Shot, tl?: Timeline, from?: number, frames?: number): number => {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string' || !tl || from === undefined) return d;
  const t0 = from / tl.fps;
  const local = tl.lines.filter((l) => l.shot === shot.id).map((l) => ({ id: l.id, start: l.start - t0, end: l.end - t0 }));
  return Math.round(atIn(v, local, (frames ?? 0) / tl.fps) * tl.fps);
};

export const CardShot: React.FC<{ sc: Script; shot: Shot; frames: number; bare?: boolean; tl?: Timeline; from?: number }> = ({ sc, shot, frames, bare, tl, from }) => {
  const f = useCurrentFrame();
  const push = interpolate(f, [0, frames], [1, 1.04]);
  return (
    <AbsoluteFill>
      {bare ? null : <Desk />}
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '50% 40%' }}>
        <TitleCard
          game={sc.game}
          label={sc.label}
          title={sc.title}
          fields={sc.card}
          stamp={sc.stamp}
          glow={districtHex(sc.district)}
          code={`${sc.game}/${sc.file}`}
          burnAt={framesOf(shot.set?.burnAt, 4, shot, tl, from, frames)}
          burnLen={num(shot.set?.burnLen, 24)}
          stampAt={framesOf(shot.set?.stampAt, 30, shot, tl, from, frames)}
          stampDX={typeof shot.set?.photo === 'string' ? STAMP_DX : 0}
          bare={bare}
        />
        {typeof shot.set?.photo === 'string' ? <PhotoHook face={shot.set.photo} out={num(shot.set?.photoOut, 40)} bare={bare} /> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Unused since the title card v2: the v1 card, kept for covers and the style board. */
export const CardShotV1: React.FC<{ sc: Script; shot: Shot; frames: number }> = ({ sc, shot, frames }) => {
  const f = useCurrentFrame();
  const push = interpolate(f, [0, frames], [1, 1.045]);
  return (
    <AbsoluteFill>
      <Desk />
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '50% 44%' }}>
        <FileCard file={sc.file} game={sc.game} label={`${sc.label} · ${sc.title}`} fields={sc.card} stamp={sc.stamp} glow={districtHex(sc.district)} enterAt={num(shot.set?.enterAt, 0)} burnAt={num(shot.set?.burnAt, 12)} burnLen={num(shot.set?.burnLen, 34)} stampAt={num(shot.set?.stampAt, 52)} />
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
 * The end card, v2: the title card again, settled and stamped, small and high; the question large, typed
 * with the narrator; then NEXT: the next file's part and title in the file's colour; the channel and the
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
  const next = interpolate(t, [doneAt + 0.15, doneAt + 0.5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const tail = interpolate(t, [doneAt + 0.5, doneAt + 0.9], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const nextSc = FILES[sc.next.file];
  const nextPart = partOf(sc.next.label);
  const nextGame = /Game\s+(\d+)/i.exec(sc.next.label)?.[1];
  const nextTitle = sc.next.title ?? nextSc?.title ?? '';
  const qSize = fitSize([sc.question], { family: TYPE.record, weight: 700 }, (SAFE.right - SAFE.left - 40) * 2.6, 70, 0);
  return (
    <AbsoluteFill>
      {bare ? null : <Desk />}
      {/* The card, settled: small and high. */}
      <AbsoluteFill style={{ transform: 'translateY(56px) scale(0.46)', transformOrigin: '540px 150px', opacity: bare ? 0 : 1 }}>
        <TitleCard game={sc.game} label={sc.label} title={sc.title} fields={sc.card} stamp={sc.stamp} glow={hex} code={`${sc.game}/${sc.file}`} settled seed={29} />
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: SAFE.left + 10, width: SAFE.right - SAFE.left - 20, top: 800, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30 }}>
        <div style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: qSize, lineHeight: 1.16, color: C.parchment, textAlign: 'center', textWrap: 'balance', textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}>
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
        <div style={{ height: 4, width: 160 * next, background: hex, boxShadow: `0 0 14px ${rgba(hex, 0.5)}` }} />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, opacity: next, transform: `translateY(${(1 - next) * 12}px)` }}>
          <div style={{ fontFamily: TYPE.caption, fontWeight: 700, fontSize: 52, letterSpacing: '0.04em', color: hex, textShadow: `0 0 18px ${rgba(hex, 0.35)}` }}>
            NEXT: {nextGame && Number(nextGame) !== sc.game ? `THE ${ordinal(Number(nextGame))} GAMES · ` : ''}
            {nextPart}
          </div>
          {nextTitle ? <div style={{ fontFamily: TYPE.title, fontStyle: 'italic', fontWeight: 600, fontSize: 50, color: C.parchment }}>{nextTitle}</div> : null}
        </div>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left, width: SAFE.right - SAFE.left, top: SAFE.bottom - 96, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, opacity: tail }}>
        <div style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: 32, letterSpacing: '0.06em', color: rgba(C.parchment, 0.9) }}>@TheUnairedgamescanon</div>
        <div style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: 21, letterSpacing: '0.14em', color: rgba(C.parchment, 0.6) }}>FAN-MADE · NOT AFFILIATED WITH THE BOOKS OR FILMS</div>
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
/** Snow resolution: one grain is 3 px on the 1080x1920 frame, about the grain of an old tube. */
const SNOW_W = 360;
const SNOW_H = 640;

/**
 * The feed lost: television snow. Grains smear sideways the way a tube draws its lines, a bright band
 * rolls down where the vertical hold has slipped, and now and then a whole line flicks. Drawn into a
 * small canvas from a per-frame seed, so every render of a frame is the same frame.
 */
export const StaticShot: React.FC<{ bare?: boolean }> = ({ bare }) => {
  const f = useCurrentFrame();
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useLayoutEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    const img = g.createImageData(SNOW_W, SNOW_H);
    let s = (Math.imul(f + 1, 2654435761) ^ 0x9e3779b9) >>> 0;
    const rnd = () => {
      s ^= s << 13;
      s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5;
      s >>>= 0;
      return s / 4294967296;
    };
    const roll = ((f * 31) % (SNOW_H + 200)) - 100;
    for (let y = 0; y < SNOW_H; y++) {
      const band = Math.exp(-(((y - roll) / 34) ** 2)) * 0.3;
      const flick = rnd() < 0.035 ? (rnd() - 0.5) * 0.7 : 0;
      let prev = rnd();
      for (let x = 0; x < SNOW_W; x++) {
        const v = prev * 0.45 + rnd() * 0.55;
        prev = v;
        const l = Math.max(0, Math.min(1, (v - 0.5) * 2.6 + 0.5 + band + flick));
        const n = Math.round(24 + l * 206);
        const k = (y * SNOW_W + x) * 4;
        img.data[k] = n;
        img.data[k + 1] = n;
        img.data[k + 2] = Math.min(255, n + 5);
        img.data[k + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }, [f]);
  if (bare) return null;
  return (
    <AbsoluteFill style={{ background: '#141416' }}>
      <canvas ref={ref} width={SNOW_W} height={SNOW_H} style={{ width: 1080, height: 1920 }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 75% 60% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)' }} />
    </AbsoluteFill>
  );
};
