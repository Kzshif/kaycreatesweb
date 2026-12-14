// The broadcast camera's own life, drawn over the plates: a focus lock that finds whoever is
// speaking, a REC light, and the jolt that goes through the whole feed when a cannon fires.
// All of it is a pure function of the frame and the timeline.
import React from "react";
import { Easing } from "remotion";
import type { TimedShot, Timeline } from "../files/timing";
import { LIT_PAPER } from "../kit/captions";
import { C, SAFE, TYPE, districtHex, rgba } from "../kit/tokens";
import { BOOK } from "../three/figure/looks";

/** Where each figure's head is on screen, per shot and frame: [x, y] as fractions of the frame, its
 * radius as a fraction of the frame's height, and its distance from the lens (tools/plates.mjs). */
export type HeadsT = Record<
  string,
  Record<string, Record<string, [number, number, number, number]>>
>;

const W = 1080;
const H = 1920;
const snap = Easing.out(Easing.back(1.7));
/** Monospace advance at the label's size, for keeping the label inside the safe area. */
const CHAR = 26 * 0.6 + 26 * 0.12;

const who2look = (key: string) => BOOK[key] ?? BOOK[key.split("@")[0]];

/**
 * The focus lock. When a character speaks and is in frame, four brackets in their district's colour
 * close in round their head from wide (hunting for a few frames, then snapping on with a little
 * overshoot), breathe while they talk, and let go after the line. Their name and district type in
 * beside it. The narrator, the Archivist (never tracked: Figure.tsx) and anyone off screen get none.
 */
export const Lock: React.FC<{
  tl: Timeline;
  ts: TimedShot;
  frame: number;
  heads?: HeadsT;
  freeze?: boolean;
  label?: boolean;
  /** Absolute seconds before which the lock may not start (it acquires afresh after a name tag). */
  since?: number;
}> = ({ tl, ts, frame, heads, freeze, label: withLabel = true, since = -Infinity }) => {
  const shotHeads = heads?.[ts.id];
  if (!shotHeads) return null;
  const t = frame / tl.fps;
  const line = tl.lines
    .filter(
      (l) =>
        l.shot === ts.id &&
        l.who !== "narrator" &&
        t >= l.start - 0.12 &&
        t <= l.end + 0.3,
    )
    .sort((a, b) => b.start - a.start)[0];
  if (!line) return null;
  const at = shotHeads[String(freeze ? ts.from : frame)];
  const key = at
    ? Object.keys(at).find((k) => k.split("@")[0] === line.who)
    : undefined;
  if (!at || !key) return null;
  const [x, y, r, d] = at[key];
  if (!(d > 0) || x < -0.02 || x > 1.02 || y < -0.02 || y > 1.02) return null;

  const lt = t - Math.max(line.start - 0.12, since);
  const p = Math.min(1, Math.max(0, lt / 0.32));
  const hunt = (1 - p) * 8;
  const cx = x * W + Math.sin(frame * 2.7) * hunt;
  const cy = y * H + Math.cos(frame * 3.1) * hunt;
  const settled = Math.max(48, Math.min(250, r * H * 1.6));
  const half =
    settled * (1 + 0.85 * (1 - snap(p))) * (1 + 0.02 * Math.sin(t * 5.2));
  // The brackets live inside the safe area, clear of the top bar and the buttons: the box is clamped to
  // it (inset by its glow), and where clamping would cut away much of the settled box (a face at the
  // frame's edge) the lock fades out rather than drawing brackets across the face.
  const M = 16;
  const clampX = (v: number) => Math.min(SAFE.right - M, Math.max(SAFE.left + M, v));
  const clampY = (v: number) => Math.min(SAFE.bottom - M, Math.max(SAFE.top + M, v));
  const x0 = clampX(cx - half), x1 = clampX(cx + half);
  const y0 = clampY(cy - half), y1 = clampY(cy + half);
  const keep =
    ((clampX(cx + settled) - clampX(cx - settled)) * (clampY(cy + settled) - clampY(cy - settled))) /
    (4 * settled * settled);
  const u = Math.min(1, Math.max(0, (keep - 0.78) / 0.14));
  const alpha =
    Math.min(1, lt / 0.1) *
    Math.min(1, Math.max(0, (line.end + 0.3 - t) / 0.25)) *
    u * u * (3 - 2 * u);
  const bw = x1 - x0, bh = y1 - y0;
  if (alpha <= 0 || bw < 40 || bh < 40) return null;
  const arm = Math.max(14, Math.min(half * 0.36, bw / 2 - 2, bh / 2 - 2));
  const lk = who2look(key);
  const district = lk?.district;
  const col =
    district && district !== "Capitol" ? districtHex(district) : LIT_PAPER;
  const name = (lk?.name ?? line.who).toUpperCase();
  const dist =
    district === "Capitol" ? "CAPITOL" : district ? `D${district}` : "";
  const label = `${name}${dist ? `  ${dist}` : ""}`;

  // The label sits above the brackets, or under them when that would leave the top of the safe area,
  // and never runs into the buttons down the right or along the bottom.
  const lw = 34 + label.length * CHAR;
  const above = y0 - 50;
  const top =
    above >= SAFE.top + 70 ? above : Math.min(y1 + 16, SAFE.bottom - 44);
  const left = Math.max(SAFE.left, Math.min(SAFE.right - lw, x0));
  const typed = Math.min(label.length, Math.floor(Math.max(0, lt - 0.12) * 60));
  const edge = (pos: React.CSSProperties): React.CSSProperties => ({
    position: "absolute",
    width: arm,
    height: arm,
    borderColor: col,
    borderStyle: "solid",
    borderWidth: 0,
    ...pos,
  });
  const B = 5;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: alpha,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: x0,
          top: y0,
          width: bw,
          height: bh,
          filter: `drop-shadow(0 0 5px ${rgba(C.black, 0.85)}) drop-shadow(0 0 12px ${rgba(col, 0.35)})`,
        }}
      >
        <div
          style={edge({
            left: 0,
            top: 0,
            borderTopWidth: B,
            borderLeftWidth: B,
          })}
        />
        <div
          style={edge({
            right: 0,
            top: 0,
            borderTopWidth: B,
            borderRightWidth: B,
          })}
        />
        <div
          style={edge({
            left: 0,
            bottom: 0,
            borderBottomWidth: B,
            borderLeftWidth: B,
          })}
        />
        <div
          style={edge({
            right: 0,
            bottom: 0,
            borderBottomWidth: B,
            borderRightWidth: B,
          })}
        />
      </div>
      {withLabel ? (
        <div
          style={{
            position: "absolute",
            left,
            top,
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontFamily: TYPE.record,
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: "0.12em",
            color: C.parchment,
            whiteSpace: "pre",
            textShadow: "0 1px 6px rgba(0,0,0,0.95)",
          }}
        >
          <div
            style={{
              width: 13,
              height: 13,
              background: col,
              boxShadow: `0 0 10px ${rgba(col, 0.7)}`,
              opacity: Math.floor(t * 2.5) % 2 === 0 || p < 1 ? 1 : 0.45,
            }}
          />
          <div>
            {[...label].map((ch, i) => (
              <span
                key={i}
                style={{
                  opacity: i < typed ? 1 : 0,
                  color: i >= name.length ? col : undefined,
                }}
              >
                {ch}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};

/** The tape's REC light: on for 0.7 s, off for 0.5 s, as long as the feed runs. */
export const Rec: React.FC<{ t: number }> = ({ t }) => {
  const on = t % 1.2 < 0.7;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        marginRight: 22,
      }}
    >
      <span
        style={{
          width: 14,
          height: 14,
          borderRadius: 7,
          background: C.parchment,
          opacity: on ? 0.9 : 0.15,
          boxShadow: on ? `0 0 10px ${rgba(C.parchment, 0.8)}` : "none",
        }}
      />
      <span>REC</span>
    </span>
  );
};

/**
 * The jolt through the feed when a cannon fires: the picture lurches (a hard first kick, then a
 * decaying shudder over about 0.7 s) and pushes in a touch so its edges never show. Returns a CSS
 * transform, or undefined when nothing is shaking.
 */
export const shakeAt = (tl: Timeline, frame: number): string | undefined => {
  const t = frame / tl.fps;
  let dx = 0;
  let dy = 0;
  let rot = 0;
  let amp = 0;
  for (const c of tl.cues) {
    if (c.sound !== "cannon") continue;
    const dt = t - c.t;
    if (dt < 0 || dt > 0.75) continue;
    const a = Math.exp(-dt * 5.5) * (1 - dt / 0.75);
    const k = c.t * 7.13;
    dx += a * 22 * Math.sin(dt * 58 + k);
    dy += a * 16 * Math.cos(dt * 45 + k * 1.3) + a * 10;
    rot += a * 0.55 * Math.sin(dt * 37 + k);
    amp = Math.max(amp, a);
  }
  if (amp < 0.002) return undefined;
  return `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${(1 + amp * 0.05).toFixed(4)})`;
};
