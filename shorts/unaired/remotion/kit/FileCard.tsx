// The Capitol file card: how every Short opens and closes. Parchment, typewritten fields, an engraved
// Game number, a dark-ink stamp, and redaction bars that burn away from left to right with an ember
// edge in the district's colour. Everything is a function of the frame.
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { C, TYPE, mix, rgba } from './tokens';
import { hash, vnoise } from './noise';

export type Stamp = 'UNAIRED' | 'ERASED' | 'FALSE RECORD';
export type FileField = {
  k: string;
  v: string;
  /** 'keep': stays under the bar. 'burn': the bar burns away. Absent: never redacted. */
  redact?: 'keep' | 'burn';
};

/** A redaction bar burning away. `p` runs 0 (whole) to 1 (gone); the ember edge is `glow`. */
export const RedactBar: React.FC<{ w: number; h: number; p: number; glow: string; seed?: number; cell?: number }> = ({ w, h, p, glow, seed = 1, cell = 5 }) => {
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const ink: React.ReactNode[] = [];
  const ember: React.ReactNode[] = [];
  const edge = 0.11;
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const x = i * cell;
      const y = j * cell;
      const tb = 0.06 + 0.8 * (x / w) + 0.24 * (vnoise(i * 0.22, j * 0.3, seed) - 0.5) + 0.05 * (hash(i, j, seed) - 0.5);
      if (p < tb - edge) {
        const k = 0.9 + hash(i, j, seed + 1) * 0.1;
        ink.push(<rect key={`${i}.${j}`} x={x} y={y} width={cell + 0.6} height={cell + 0.6} fill={mix('#000000', C.ink, k)} />);
      } else if (p < tb) {
        const e = (p - (tb - edge)) / edge; // 0 = just catching, 1 = about to go
        const col = e < 0.55 ? mix('#1a1206', glow, e / 0.55) : mix(glow, '#FFF6DC', (e - 0.55) / 0.45);
        ember.push(<rect key={`${i}.${j}`} x={x} y={y} width={cell + 0.6} height={cell + 0.6} fill={col} />);
      } else if (p < tb + 0.035) {
        const a = 1 - (p - tb) / 0.035;
        ember.push(<rect key={`${i}.${j}`} x={x} y={y} width={cell} height={cell} fill={glow} opacity={a * 0.7} />);
      }
    }
  // Sparks lifting off the front.
  const sparks: React.ReactNode[] = [];
  for (let s = 0; s < 26; s++) {
    const born = 0.05 + hash(s, seed + 3) * 0.85;
    const life = 0.1 + hash(s, seed + 4) * 0.08;
    const t = (p - born) / life;
    if (t < 0 || t > 1) continue;
    const sx = (0.06 + 0.8 * born) * w + (hash(s, seed + 5) - 0.5) * 18;
    const sy = h * hash(s, seed + 6) - t * (30 + hash(s, seed + 7) * 50);
    sparks.push(<circle key={s} cx={sx + Math.sin(t * 6 + s) * 4} cy={sy} r={1.2 + (1 - t) * 1.6} fill={mix(glow, '#FFF6DC', 0.4)} opacity={(1 - t) * 0.9} />);
  }
  const id = `emb${seed}`;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} aria-hidden>
      <defs>
        <filter id={id} x="-50%" y="-200%" width="200%" height="500%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g>{ink}</g>
      <g filter={`url(#${id})`}>
        {ember}
        {sparks}
      </g>
    </svg>
  );
};

/** Paper: parchment with fibres, a darkened edge and an old fold. */
const Paper: React.FC<{ w: number; h: number; seed: number }> = ({ w, h, seed }) => (
  <svg width={w} height={h} style={{ position: 'absolute', inset: 0 }} aria-hidden>
    <defs>
      <filter id={`paper${seed}`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves={4} seed={seed} result="mottle" />
        <feColorMatrix in="mottle" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.36  0 0 0 0 0.26  0 0 0 0.9 -0.32" result="stain" />
        <feTurbulence type="fractalNoise" baseFrequency="0.9 0.35" numOctaves={2} seed={seed + 1} result="fibre" />
        <feColorMatrix in="fibre" type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.27  0 0 0 0 0.22  0 0 0 0.55 -0.25" result="fibres" />
        <feMerge>
          <feMergeNode in="stain" />
          <feMergeNode in="fibres" />
        </feMerge>
      </filter>
      <radialGradient id={`edge${seed}`} cx="50%" cy="48%" r="75%">
        <stop offset="62%" stopColor="#3a2e1a" stopOpacity="0" />
        <stop offset="100%" stopColor="#3a2e1a" stopOpacity="0.32" />
      </radialGradient>
      <linearGradient id={`fold${seed}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.47" stopColor="#000" stopOpacity="0" />
        <stop offset="0.5" stopColor="#000" stopOpacity="0.09" />
        <stop offset="0.503" stopColor="#fff" stopOpacity="0.12" />
        <stop offset="0.53" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </defs>
    <rect width={w} height={h} fill={C.parchment} />
    <rect width={w} height={h} filter={`url(#paper${seed})`} />
    <rect width={w} height={h} fill={`url(#fold${seed})`} />
    <rect width={w} height={h} fill={`url(#edge${seed})`} />
  </svg>
);

/** A rubber stamp in dark ink: double border, worn where the ink did not take. */
export const StampMark: React.FC<{ text: Stamp; size?: number; seed?: number; ink?: string }> = ({ text, size = 86, seed = 4, ink = C.ink }) => {
  const id = `wear${seed}`;
  const long = text.length > 8;
  const fs = long ? size * 0.72 : size;
  return (
    <div style={{ position: 'relative', display: 'inline-block', padding: `${fs * 0.16}px ${fs * 0.34}px`, border: `${fs * 0.075}px solid ${ink}`, outline: `${fs * 0.03}px solid ${ink}`, outlineOffset: `${fs * 0.06}px`, color: ink, fontFamily: TYPE.record, fontWeight: 700, fontSize: fs, letterSpacing: fs * 0.12, lineHeight: 1, filter: `url(#${id})`, opacity: 0.88 }}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id={id}>
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves={3} seed={seed} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 2.25" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" />
        </filter>
      </svg>
      {text}
    </div>
  );
};

export type FileCardProps = {
  file: string;
  game: number;
  /** 'GAME 23 · FILE 1', 'GAME 17 · FRAGMENT'. */
  label: string;
  district?: string | number;
  fields: FileField[];
  stamp: Stamp;
  /** The district colour that burns at the bars' edges. */
  glow: string;
  /** Frames: card in, burn start and length, stamp down. */
  enterAt?: number;
  burnAt?: number;
  burnLen?: number;
  stampAt?: number;
  tilt?: number;
  seed?: number;
};

export const FileCard: React.FC<FileCardProps> = ({ file, game, label, fields, stamp, glow, enterAt = 0, burnAt = 12, burnLen = 34, stampAt = 52, tilt = -1.1, seed = 23 }) => {
  const f = useCurrentFrame();
  const w = 780;
  const h = 1060;
  const enter = interpolate(f - enterAt, [0, 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ease = 1 - Math.pow(1 - enter, 3);
  const p = interpolate(f, [burnAt, burnAt + burnLen], [0, 1.12], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const st = f - stampAt;
  const stampScale = st < 0 ? 0 : st < 4 ? 1.35 - (st / 4) * 0.35 : 1;
  const thud = st >= 0 && st < 6 ? Math.sin(st * 2.2) * (1 - st / 6) * 3 : 0;
  const keyStyle: React.CSSProperties = { fontFamily: TYPE.record, fontSize: 23, letterSpacing: 4, color: mix(C.ink, C.parchment, 0.42), textTransform: 'uppercase', width: 210, flex: 'none', paddingTop: 10 };
  const valStyle: React.CSSProperties = { fontFamily: TYPE.record, fontWeight: 700, fontSize: 40, color: C.ink, letterSpacing: 1, position: 'relative', display: 'inline-block' };
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          position: 'absolute',
          left: 92,
          top: 330 + (1 - ease) * 80 + thud,
          width: w,
          height: h,
          transform: `rotate(${tilt}deg)`,
          opacity: ease,
          boxShadow: '0 40px 80px rgba(0,0,0,0.55), 0 6px 14px rgba(0,0,0,0.4)',
        }}
      >
        <Paper w={w} h={h} seed={seed} />
        <div style={{ position: 'absolute', inset: 0, padding: '46px 54px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: TYPE.record, fontSize: 21, letterSpacing: 5, color: mix(C.ink, C.parchment, 0.3) }}>
            <span>CAPITOL BROADCAST ARCHIVE</span>
            <span>
              {String(game).padStart(2, '0')}/{file}
            </span>
          </div>
          <div style={{ height: 3, borderTop: `2px solid ${C.ink}`, borderBottom: `1px solid ${C.ink}`, marginTop: 14, opacity: 0.75 }} />
          <div style={{ display: 'flex', alignItems: 'flex-end', marginTop: 30, gap: 30 }}>
            <div>
              <div style={{ fontFamily: TYPE.record, fontSize: 26, letterSpacing: 10, color: mix(C.ink, C.parchment, 0.25) }}>GAME</div>
              <div style={{ fontFamily: TYPE.title, fontWeight: 900, fontSize: 230, lineHeight: 0.82, color: C.ink, letterSpacing: -6 }}>{game}</div>
            </div>
            <div style={{ paddingBottom: 14 }}>
              <div style={{ fontFamily: TYPE.record, fontSize: 26, letterSpacing: 10, color: mix(C.ink, C.parchment, 0.25) }}>FILE</div>
              <div style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: 78, lineHeight: 1, color: C.ink, letterSpacing: 4 }}>{file}</div>
            </div>
          </div>
          <div style={{ fontFamily: TYPE.title, fontStyle: 'italic', fontWeight: 500, fontSize: 30, color: mix(C.ink, C.parchment, 0.2), marginTop: 18 }}>{label}</div>
          <div style={{ height: 1, background: C.ink, opacity: 0.5, marginTop: 26, marginBottom: 18 }} />
          {fields.map((fl, i) => {
            const barW = Math.max(150, fl.v.length * 24 + 26);
            return (
              <div key={fl.k} style={{ display: 'flex', alignItems: 'flex-start', minHeight: 66, borderBottom: `1px dashed ${rgba(C.ink, 0.22)}`, paddingTop: 8 }}>
                <div style={keyStyle}>{fl.k}</div>
                <div style={valStyle}>
                  <span style={{ opacity: fl.redact === 'keep' ? 0 : 1 }}>{fl.v}</span>
                  {fl.redact ? (
                    <div style={{ position: 'absolute', left: -8, top: 2, width: barW, height: 46 }}>
                      <RedactBar w={barW} h={46} p={fl.redact === 'burn' ? p : -1} glow={glow} seed={seed + i * 13} />
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
          <div style={{ flex: 1 }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: TYPE.record, fontSize: 18, letterSpacing: 4, color: mix(C.ink, C.parchment, 0.45) }}>
            <span>CUT FROM BROADCAST</span>
            <span>NOT FOR TRANSMISSION</span>
          </div>
        </div>
        {stampScale > 0 ? (
          <div style={{ position: 'absolute', right: 58, bottom: 118, transform: `rotate(-9deg) scale(${stampScale})`, transformOrigin: 'center', opacity: Math.min(1, st / 2 + 0.3) }}>
            <StampMark text={stamp} seed={seed + 7} />
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
