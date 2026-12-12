// The elimination card. When a cannon goes, the file stops on the one who died: their face in a circle,
// their district, their name and age, for a breath; then their district's light goes out of it. It is
// drawn full frame over the shot (the shot's picture runs on underneath, so the acting never breaks)
// and lasts as long as the overlay (about 1.4 s). Nothing graphic, ever: a face, a name, a cannon.
//
// The face is the person (their skin and hair from the cast sheets), drawn by the same hand as the
// faces on the fog, brows only: no eyes. Every word stays inside SAFE, centred on its middle.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { CanvasDraw } from './CanvasDraw';
import { FACES, drawFace } from './faces';
import { StampMark, type Stamp } from './FileCard';
import { fitSize } from './measure';
import { C, SAFE, TYPE, districtHex, rgba } from './tokens';

const CX = Math.round((SAFE.left + SAFE.right) / 2);
const CY = 800;
const R = 236;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

export type FallenProps = {
  /** A key of FACES ('davin', 'emmer'). */
  face: string;
  /** The small line over the circle: '23RD HUNGER GAMES · DAY 1'. */
  label?: string;
  /** Tributes left once this one is gone: the number turns over from n + 1 to n. */
  remain?: number;
  /** A stamp that comes down at the end ('ERASED' for a Game the Capitol struck out). */
  stamp?: Stamp;
  /** Seconds since the card cut in, and its length. */
  t: number;
  dur: number;
  /** Words only, on black (the button-zone check). */
  bare?: boolean;
};

/** How the card stands at time t: the parts' progress, for the picture and for the check. */
const phases = (t: number, dur: number) => ({
  ring: easeOut((t - 0.02) / 0.32),
  strike: t - 0.06,
  district: Math.max(0, Math.floor((t - 0.14) * 34)),
  name: smooth((t - 0.2) / 0.16),
  age: smooth((t - 0.36) / 0.16),
  turn: smooth((t - 0.5) / 0.18),
  drain: smooth((t - (dur - 0.62)) / 0.4),
  stamp: clamp01((t - (dur - 0.7)) / 0.1),
  out: 1 - smooth((t - (dur - 0.12)) / 0.12),
  flash: 1 - easeOut(t / 0.18),
});

export const Fallen: React.FC<FallenProps> = ({ face, label, remain, stamp, t, dur, bare }) => {
  const spec = FACES[face];
  if (!spec || t < 0 || t > dur) return null;
  const hex = districtHex(spec.district);
  const p = phases(t, dur);
  const district = `DISTRICT ${spec.district}`;
  const nameSize = fitSize([spec.name], { family: TYPE.title, weight: 600 }, SAFE.right - SAFE.left - 60, 104, 0.02);
  const glow = 1 - p.drain;
  // The face flickers up the way the faces on the fog do: on, a blink out, then up to full.
  const flick = p.strike < 0 ? 0 : p.strike < 0.05 ? 0.7 : p.strike < 0.09 ? 0.12 : Math.min(1, 0.55 + (p.strike - 0.09) * 3);
  const shown = remain !== undefined ? (p.turn < 0.5 ? remain + 1 : remain) : undefined;
  const words = (
    <>
      {label ? (
        <div style={{ position: 'absolute', left: SAFE.left, width: SAFE.right - SAFE.left, top: CY - R - 118, textAlign: 'center', fontFamily: TYPE.record, fontWeight: 700, fontSize: 28, letterSpacing: '0.2em', color: rgba(C.parchment, 0.72 * p.ring) }}>{label}</div>
      ) : null}
      <div style={{ position: 'absolute', left: SAFE.left, width: SAFE.right - SAFE.left, top: CY + R + 58, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        <div style={{ fontFamily: TYPE.record, fontWeight: 700, fontSize: 46, letterSpacing: '0.22em', color: bare ? C.parchment : mixHex(hex, C.ash400, p.drain), textShadow: bare ? undefined : `0 0 ${18 * glow}px ${rgba(hex, 0.55 * glow)}` }}>
          {[...district].map((ch, k) => (
            <span key={k} style={{ opacity: k < p.district ? 1 : 0 }}>
              {ch}
            </span>
          ))}
        </div>
        <div style={{ fontFamily: TYPE.title, fontWeight: 600, fontSize: nameSize, lineHeight: 1.05, color: C.parchment, opacity: p.name, transform: `scale(${1.05 - 0.05 * p.name})`, textShadow: '0 3px 16px rgba(0,0,0,0.8)', whiteSpace: 'nowrap' }}>{spec.name}</div>
        <div style={{ marginTop: 8, fontFamily: TYPE.record, fontWeight: 700, fontSize: 30, letterSpacing: '0.16em', color: rgba(C.parchment, 0.66), opacity: p.age, whiteSpace: 'nowrap' }}>
          AGE {spec.age}
          {shown !== undefined ? (
            <>
              {'  ·  '}
              <span style={{ display: 'inline-block', minWidth: '2.2ch', textAlign: 'right', color: p.turn > 0.5 && !bare ? C.parchment : undefined, transform: `translateY(${(p.turn > 0 && p.turn < 1 ? Math.sin(p.turn * Math.PI) * -6 : 0).toFixed(1)}px)` }}>{shown}</span> REMAIN
            </>
          ) : null}
        </div>
      </div>
    </>
  );
  if (bare) return <AbsoluteFill>{words}</AbsoluteFill>;
  return (
    <AbsoluteFill style={{ opacity: p.out }}>
      {/* Opaque all through: the shot must not show through round the ring. */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 62% 40% at ${(CX / 1080) * 100}% ${(CY / 1920) * 100}%, ${mixHex('#0E0E11', hex, 0.16 * glow)} 0%, #0E0E11 46%, #08080A 100%)` }} />
      <AbsoluteFill style={{ filter: `grayscale(${p.drain.toFixed(3)}) brightness(${(1 - 0.22 * p.drain).toFixed(3)})` }}>
        <CanvasDraw
          width={1080}
          height={1920}
          draw={(ctx, frame) => {
            // Inside the circle: the dark of the archive, a pool of the district's light behind the head.
            ctx.save();
            ctx.beginPath();
            ctx.arc(CX, CY, R - 6, 0, Math.PI * 2);
            ctx.clip();
            const bg = ctx.createRadialGradient(CX, CY - R * 0.15, R * 0.1, CX, CY, R);
            bg.addColorStop(0, rgba(hex, 0.34 * glow + 0.06));
            bg.addColorStop(0.65, rgba(hex, 0.08 * glow + 0.02));
            bg.addColorStop(1, 'rgba(8,8,10,1)');
            ctx.fillStyle = '#0B0B0E';
            ctx.fillRect(CX - R, CY - R, R * 2, R * 2);
            ctx.fillStyle = bg;
            ctx.fillRect(CX - R, CY - R, R * 2, R * 2);
            // Neck and shoulders: the neck in their skin, shadowed under the chin; a dark coat whose
            // whole top edge catches the district's light, the same on both sides.
            ctx.globalAlpha = flick;
            const sy = CY + R * 0.52;
            const skin = spec.skin ?? '#CFC5AE';
            const neck = ctx.createLinearGradient(CX, CY + R * 0.22, CX, sy);
            neck.addColorStop(0, mixHex(skin, '#000000', 0.45));
            neck.addColorStop(0.55, mixHex(skin, '#000000', 0.12));
            neck.addColorStop(1, skin);
            ctx.fillStyle = neck;
            ctx.fillRect(CX - R * 0.15, CY + R * 0.2, R * 0.3, R * 0.42);
            const shoulders = () => {
              ctx.beginPath();
              ctx.moveTo(CX - R * 1.02, CY + R * 1.05);
              ctx.quadraticCurveTo(CX - R * 0.94, sy - R * 0.02, CX - R * 0.32, sy - R * 0.06);
              ctx.quadraticCurveTo(CX, sy + R * 0.12, CX + R * 0.32, sy - R * 0.06);
              ctx.quadraticCurveTo(CX + R * 0.94, sy - R * 0.02, CX + R * 1.02, CY + R * 1.05);
            };
            const coat = ctx.createLinearGradient(CX, sy - R * 0.1, CX, CY + R);
            coat.addColorStop(0, '#2E2E35');
            coat.addColorStop(1, '#151519');
            ctx.fillStyle = coat;
            shoulders();
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = rgba(hex, 0.5 * glow + 0.12);
            ctx.lineWidth = 3;
            shoulders();
            ctx.stroke();
            ctx.globalAlpha = 1;
            drawFace(ctx, spec, CX, CY - R * 0.12, R * 0.5, { hex, frame, alpha: flick, glow: false, damage: false, person: true });
            ctx.restore();
            // The ring: drawn round from the top on the cannon, in the district's colour; it goes grey.
            const ring = mixHex(hex, C.ash500, p.drain);
            ctx.save();
            ctx.lineCap = 'round';
            ctx.shadowColor = rgba(hex, 0.8 * glow);
            ctx.shadowBlur = 26 * glow;
            ctx.strokeStyle = ring;
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.arc(CX, CY, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.ring);
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = rgba(C.parchment, 0.22);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(CX, CY, R + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.ring);
            ctx.stroke();
            ctx.restore();
          }}
        />
        {words}
      </AbsoluteFill>
      {stamp && p.stamp > 0 ? (
        <div style={{ position: 'absolute', left: CX, top: CY + R * 0.28, transform: `translate(-50%, -50%) rotate(-8deg) scale(${1.5 - 0.5 * p.stamp})`, opacity: p.stamp }}>
          <StampMark text={stamp} size={104} seed={41} ink={C.parchment} />
        </div>
      ) : null}
      {/* The cannon's flash. */}
      <AbsoluteFill style={{ background: '#F3EBDD', opacity: 0.85 * p.flash }} />
    </AbsoluteFill>
  );
};

/** Two colours mixed, w toward b. */
function mixHex(a: string, b: string, w: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (n: number, s: number) => (n >> s) & 255;
  const m = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * clamp01(w));
  return `#${[16, 8, 0].map((s) => m(s).toString(16).padStart(2, '0')).join('')}`;
}
