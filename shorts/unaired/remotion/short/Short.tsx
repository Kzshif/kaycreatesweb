// A Short at full size: every frame of a file. 3D shots come from their cached plates (served over
// HTTP by the pipeline), one full-size plate per frame; without plates (Studio, quick checks) the scene
// is drawn live. Flat shots, the file
// card and the end card, are drawn here. On the footage: the archive finish, its glitch, the tape's
// timecode and the slates. Over everything, crisp: the captions.
import React, { useMemo } from 'react';
import { AbsoluteFill, Easing, Img, Sequence, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { FILES } from '../files';
import { atIn, type TimedShot, type Timeline } from '../files/timing';
import type { Script, Shot } from '../files/types';
import { CaptionLine } from '../kit/Caption';
import { chunkAt, chunkWords, speakerColour, type Chunk } from '../kit/captions';
import { facesAt } from '../kit/faces';
import { Finish, glitchAt } from '../kit/finish';
import { Type } from '../kit/fonts';
import { NameTag } from '../kit/NameTag';
import { RecordText, recordSize } from '../kit/RecordText';
import { C, SAFE, TYPE, districtHex, rgba } from '../kit/tokens';
import { SCENES } from '../scenes';
import { ShotLight, shotLight } from '../three/Stage';
import { isPlated } from '../scenes/plated';
import { CardShot, EndShot, RecordShot, StaticShot } from './flat';
import { FxLayer, fxAt } from './fx';
import { Fallen } from '../kit/Fallen';
import type { Stamp } from '../kit/FileCard';
import { shotAt } from './locate';
import { Lock, Rec, shakeAt, type HeadsT } from './hud';

export type ShortProps = {
  file: string;
  timeline: Timeline | null;
  /** Base URL of the plates (…/<shot>/<frame>.jpg). Null draws the 3D scenes live. */
  plates: string | null;
  /** 'words': only what is written on screen (cards, marks, captions) on black, with no picture and
   * no finish, for the check that keeps every word out of YouTube's button zones. */
  layer?: 'all' | 'words';
  /** Where each figure's head is on screen, per shot and frame (plates' heads.json), for the focus lock. */
  heads?: HeadsT;
};

type Burst = { at: number; len: number; amount: number };

/**
 * Every burst of tape damage in the Short, in frames: the script's own, the elimination cards', a
 * 'glitch' cut, and a catch going into or out of the archive's own cards. v4: no catch between two
 * places or on the other transitions. Damage every few seconds read as a bad video, not a damaged
 * tape; kept to the beats that mean something, it still marks the footage as the archive's.
 */
export const bursts = (sc: Script, tl: Timeline): Burst[] => {
  const out: Burst[] = [];
  tl.shots.forEach((ts, i) => {
    const shot = sc.shots[ts.index];
    const t0 = ts.from / tl.fps;
    const local = tl.lines.filter((l) => l.shot === ts.id).map((l) => ({ id: l.id, start: l.start - t0, end: l.end - t0 }));
    for (const g of shot.glitch ?? []) out.push({ at: ts.from + Math.round(atIn(g.at, local, ts.frames / tl.fps) * tl.fps), len: Math.max(2, Math.round((g.len ?? 0.3) * tl.fps)), amount: g.amount ?? 0.8 });
    // The elimination cards: a catch as each cuts in, a short tear as it goes.
    for (const o of shot.overlays ?? []) {
      if (o.kind !== 'fallen') continue;
      const s = atIn(o.at, local, ts.frames / tl.fps);
      const e = o.until !== undefined ? atIn(o.until, local, ts.frames / tl.fps) : s + 1.8;
      out.push({ at: ts.from + Math.round(s * tl.fps), len: 3, amount: 0.4 });
      out.push({ at: ts.from + Math.round(e * tl.fps) - 3, len: 4, amount: 0.5 });
    }
    const prev = tl.shots[i - 1];
    if (prev && shot.enter?.kind === 'glitch') out.push({ at: ts.from - 4, len: 10, amount: 0.9 });
    else if (prev && !shot.enter && prev.scene !== ts.scene && (!isPlated(prev.scene) || !isPlated(ts.scene))) out.push({ at: ts.from, len: 5, amount: 0.45 });
  });
  return out;
};

/** Where captions sit in a shot: below the card on the opening card, else at the usual height. */
const captionY = (shot: Shot) => (typeof shot.set?.captionY === 'number' ? (shot.set.captionY as number) : shot.scene === 'card' ? 1412 : 1330);

/** The words the captions show: every spoken word except the end card's (it types its own) and silent lines'. */
export const captionChunks = (sc: Script, tl: Timeline): Chunk[] => {
  const hidden = new Set(tl.lines.filter((l) => l.silent || sc.shots[tl.shots.find((s) => s.id === l.shot)!.index].scene === 'end').map((l) => l.id));
  const words = (tl.words ?? []).filter((w) => !hidden.has(w.line ?? '')).map((w) => ({ text: w.text, start: w.start, end: w.end, who: w.who === 'narrator' ? undefined : w.who }));
  return chunkWords(words);
};

const PlateLayer: React.FC<{ base: string; ts: TimedShot; frame: number; freeze?: boolean }> = ({ base, ts, frame, freeze }) => {
  const src = (f: number) => `${base}/${ts.id}/${f}.jpg`;
  const style: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' };
  if (freeze) {
    // A held frame of the feed: its one plate, pushed in slowly while the tape slips.
    const push = 1 + 0.05 * Easing.inOut(Easing.quad)((frame - ts.from) / Math.max(1, ts.frames - 1));
    return (
      <AbsoluteFill style={{ background: C.black }}>
        <Img src={src(ts.from)} style={{ ...style, transform: `scale(${push})` }} />
      </AbsoluteFill>
    );
  }
  // One plate per frame, drawn at the size it was rendered: nothing blended, nothing scaled.
  return (
    <AbsoluteFill style={{ background: C.black }}>
      <Img src={src(frame)} style={style} />
    </AbsoluteFill>
  );
};

const tc = (frame: number, fps: number) => {
  const s = Math.floor(frame / fps);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}:${p(frame % fps)}`;
};

/** The tape's own marks in the top-left corner: reel and timecode, and a slate typed under them. */
const TapeMarks: React.FC<{ sc: Script; shot: Shot; ts: TimedShot; tl: Timeline; frame: number }> = ({ sc, shot, ts, tl, frame }) => {
  const t = (frame - ts.from) / tl.fps;
  const dur = ts.frames / tl.fps;
  const t0 = ts.from / tl.fps;
  const local = tl.lines.filter((l) => l.shot === ts.id).map((l) => ({ id: l.id, start: l.start - t0, end: l.end - t0 }));
  const hex = districtHex(sc.district);
  const slates = (shot.overlays ?? []).filter((o) => o.kind === 'slate').map((o) => {
    const s = atIn(o.at, local, dur);
    const e = o.until !== undefined ? atIn(o.until, local, dur) : Math.min(dur, s + 2.4);
    return { text: o.text, s, e };
  });
  return (
    <div style={{ position: 'absolute', left: SAFE.left, top: SAFE.top + 4, fontFamily: TYPE.record, color: C.parchment, textShadow: '0 1px 6px rgba(0,0,0,0.9)' }}>
      <div style={{ fontSize: 22, letterSpacing: '0.16em', opacity: 0.55, display: 'flex', alignItems: 'center' }}>
        <Rec t={frame / tl.fps} />
        G{sc.game}·{sc.file}&nbsp;&nbsp;{tc(frame, tl.fps)}
      </div>
      {slates.map((sl, i) => {
        if (t < sl.s || t > sl.e) return null;
        const n = Math.min(sl.text.length, Math.floor((t - sl.s) * 26) + 1);
        const fade = interpolate(t, [sl.e - 0.3, sl.e], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        return (
          <div key={i} style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 14, opacity: fade }}>
            <div style={{ width: 14, height: 14, background: hex, boxShadow: `0 0 10px ${rgba(hex, 0.6)}` }} />
            <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: '0.14em' }}>
              {[...sl.text].map((ch, k) => (
                <span key={k} style={{ opacity: k < n ? 1 : 0 }}>
                  {ch}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * The shot's name tags as windows of absolute seconds (with 0.3 s either side). While one is up the
 * focus lock stays down, since the tag already names the speaker; after it, the lock acquires afresh.
 */
const tagWindows = (shot: Shot, ts: TimedShot, tl: Timeline): [number, number][] => {
  const tags = (shot.overlays ?? []).filter((o) => o.kind === 'tag');
  if (!tags.length) return [];
  const dur = ts.frames / tl.fps;
  const t0 = ts.from / tl.fps;
  const local = tl.lines.filter((l) => l.shot === ts.id).map((l) => ({ id: l.id, start: l.start - t0, end: l.end - t0 }));
  return tags.map((o) => {
    const s = atIn(o.at, local, dur);
    const e = o.until !== undefined ? atIn(o.until, local, dur) : Math.min(dur, s + 2.8);
    return [t0 + s - 0.3, t0 + e + 0.3];
  });
};

/** The focus lock for a plated shot: none while a tag is up, and it re-acquires once the tag has gone. */
const ShotLock: React.FC<{ shot: Shot; ts: TimedShot; tl: Timeline; frame: number; heads?: HeadsT }> = ({ shot, ts, tl, frame, heads }) => {
  if (!isPlated(shot.scene)) return null;
  const t = frame / tl.fps;
  const wins = tagWindows(shot, ts, tl);
  if (wins.some(([a, b]) => t >= a && t <= b)) return null;
  const since = Math.max(-Infinity, ...wins.filter(([, b]) => b < t).map(([, b]) => b));
  return <Lock tl={tl} ts={ts} frame={frame} heads={heads} freeze={Boolean(shot.set?.freeze)} since={since} />;
};

/** Name tags in a shot: each up from its `at` for 2.8 s (or to its `until`). */
const Tags: React.FC<{ shot: Shot; ts: TimedShot; tl: Timeline; frame: number }> = ({ shot, ts, tl, frame }) => {
  const tags = (shot.overlays ?? []).filter((o) => o.kind === 'tag');
  if (!tags.length) return null;
  const t = (frame - ts.from) / tl.fps;
  const dur = ts.frames / tl.fps;
  const t0 = ts.from / tl.fps;
  const local = tl.lines.filter((l) => l.shot === ts.id).map((l) => ({ id: l.id, start: l.start - t0, end: l.end - t0 }));
  return (
    <>
      {tags.map((o, i) => {
        const s = atIn(o.at, local, dur);
        const e = o.until !== undefined ? atIn(o.until, local, dur) : Math.min(dur, s + 2.8);
        return <NameTag key={i} name={o.text} sub={o.sub} colour={speakerColour(o.who)} t={t - s} until={e - s} />;
      })}
    </>
  );
};

/**
 * Night shots: the record line typed under the newest face on the fog. The faces are the shot's
 * set.faces, one per 'face' cue (the same times the scene strikes them); set.facesOff puts the last out;
 * set.recordY places the line. A face already up as the shot opens (set.held) is not typed again.
 */
const FaceRecords: React.FC<{ shot: Shot; ts: TimedShot; tl: Timeline; frame: number }> = ({ shot, ts, tl, frame }) => {
  const keys = Array.isArray(shot.set?.faces) ? (shot.set!.faces as string[]) : [];
  if (!keys.length) return null;
  const t = (frame - ts.from) / tl.fps;
  const dur = ts.frames / tl.fps;
  const t0 = ts.from / tl.fps;
  const local = tl.lines.filter((l) => l.shot === ts.id).map((l) => ({ id: l.id, start: l.start - t0, end: l.end - t0 }));
  const times = (shot.cues ?? []).filter((c) => c.sound === 'face').map((c) => atIn(c.at, local, dur)).sort((a, b) => a - b);
  const offAt = shot.set?.facesOff;
  const off = typeof offAt === 'number' || typeof offAt === 'string' ? atIn(offAt, local, dur) : Infinity;
  const on = facesAt(times, keys, t, off);
  const last = on[on.length - 1];
  if (!last) return null;
  const y = typeof shot.set?.recordY === 'number' ? (shot.set.recordY as number) : 1160;
  return <RecordText face={last.key} since={last.since} y={y} size={recordSize(keys)} alpha={last.alpha * 1.15} />;
};

/** The elimination cards in a shot: each full frame from its `at` to its `until` (default 1.8 s). */
const Cards: React.FC<{ shot: Shot; ts: TimedShot; tl: Timeline; frame: number; bare?: boolean }> = ({ shot, ts, tl, frame, bare }) => {
  const cards = (shot.overlays ?? []).filter((o) => o.kind === 'fallen');
  if (!cards.length) return null;
  const t = (frame - ts.from) / tl.fps;
  const dur = ts.frames / tl.fps;
  const t0 = ts.from / tl.fps;
  const local = tl.lines.filter((l) => l.shot === ts.id).map((l) => ({ id: l.id, start: l.start - t0, end: l.end - t0 }));
  return (
    <>
      {cards.map((o, i) => {
        const s = atIn(o.at, local, dur);
        const e = o.until !== undefined ? atIn(o.until, local, dur) : s + 1.8;
        if (t < s || t > e) return null;
        const stamp = o.sub === 'ERASED' || o.sub === 'UNAIRED' || o.sub === 'FALSE RECORD' ? (o.sub as Stamp) : undefined;
        return <Fallen key={i} face={o.who ?? ''} label={o.text || undefined} remain={o.remain} stamp={stamp} t={t - s} dur={e - s} bare={bare} />;
      })}
    </>
  );
};

const ShotView: React.FC<{ sc: Script; tl: Timeline; ts: TimedShot; next?: Shot; plates: string | null; damage: Burst[]; words: boolean; heads?: HeadsT }> = ({ sc, tl, ts, next, plates, damage, words, heads }) => {
  const local = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const frame = ts.from + local;
  const shot = sc.shots[ts.index];
  const g = glitchAt(frame, damage);
  if (words)
    return (
      <AbsoluteFill>
        {shot.scene === 'card' ? <CardShot sc={sc} shot={shot} frames={ts.frames} tl={tl} from={ts.from} bare /> : shot.scene === 'end' ? <EndShot sc={sc} shot={shot} tl={tl} from={ts.from} bare /> : shot.scene === 'record' ? <RecordShot sc={sc} shot={shot} tl={tl} from={ts.from} frames={ts.frames} bare /> : null}
        {isPlated(shot.scene) ? <TapeMarks sc={sc} shot={shot} ts={ts} tl={tl} frame={frame} /> : null}
        {isPlated(shot.scene) ? <FaceRecords shot={shot} ts={ts} tl={tl} frame={frame} /> : null}
        {isPlated(shot.scene) ? <Tags shot={shot} ts={ts} tl={tl} frame={frame} /> : null}
        <ShotLock shot={shot} ts={ts} tl={tl} frame={frame} heads={heads} />
        <Cards shot={shot} ts={ts} tl={tl} frame={frame} bare />
      </AbsoluteFill>
    );
  let picture: React.ReactNode = null;
  if (isPlated(shot.scene)) {
    const freeze = Boolean(shot.set?.freeze);
    if (plates) picture = <PlateLayer base={plates} ts={ts} frame={frame} freeze={freeze} />;
    else {
      const Scene = SCENES[shot.scene];
      picture = (
        <ShotLight.Provider value={shotLight(shot.set)}>
          <Scene ctx={shotAt(sc, tl, freeze ? ts.from : frame)} width={width} height={height} />
        </ShotLight.Provider>
      );
    }
  } else if (shot.scene === 'card') picture = <CardShot sc={sc} shot={shot} frames={ts.frames} tl={tl} from={ts.from} />;
  else if (shot.scene === 'end') picture = <EndShot sc={sc} shot={shot} tl={tl} from={ts.from} />;
  else if (shot.scene === 'record') picture = <RecordShot sc={sc} shot={shot} tl={tl} from={ts.from} frames={ts.frames} />;
  else if (shot.scene === 'static') picture = <StaticShot />;
  const fx = fxAt(local, ts.frames, shot.enter, next?.enter);
  // A cannon jolts the whole feed (the captions, drawn outside it, hold still and stay readable).
  const shake = shakeAt(tl, frame);
  return (
    <Finish glitch={g}>
      <AbsoluteFill style={shake ? { transform: shake } : undefined}>
        <FxLayer fx={fx} hex={districtHex(sc.district)} id={ts.id} width={width}>
          {picture}
          {isPlated(shot.scene) ? <TapeMarks sc={sc} shot={shot} ts={ts} tl={tl} frame={frame} /> : null}
          {isPlated(shot.scene) ? <FaceRecords shot={shot} ts={ts} tl={tl} frame={frame} /> : null}
          {isPlated(shot.scene) ? <Tags shot={shot} ts={ts} tl={tl} frame={frame} /> : null}
          <ShotLock shot={shot} ts={ts} tl={tl} frame={frame} heads={heads} />
        </FxLayer>
      </AbsoluteFill>
      <Cards shot={shot} ts={ts} tl={tl} frame={frame} />
    </Finish>
  );
};

const Words: React.FC<{ sc: Script; tl: Timeline; chunks: Chunk[] }> = ({ sc, tl, chunks }) => {
  const f = useCurrentFrame();
  const t = f / tl.fps;
  const chunk = chunkAt(chunks, t);
  if (!chunk) return null;
  const ts = tl.shots.find((s) => f >= s.from && f < s.from + s.frames) ?? tl.shots[tl.shots.length - 1];
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <CaptionLine chunk={chunk} t={t} y={captionY(sc.shots[ts.index])} narrator={districtHex(sc.district)} />
    </AbsoluteFill>
  );
};

export const Short: React.FC<ShortProps> = ({ file, timeline, plates, layer = 'all', heads }) => {
  const sc = FILES[file];
  if (!sc || !timeline) throw new Error(`A Short needs a script and a timeline (file ${file})`);
  const tl = timeline;
  const damage = useMemo(() => bursts(sc, tl), [sc, tl]);
  const chunks = useMemo(() => captionChunks(sc, tl), [sc, tl]);
  return (
    <AbsoluteFill style={{ background: C.black }}>
      <Type>
        {tl.shots.map((ts, i) => (
          <Sequence key={ts.id} from={ts.from} durationInFrames={ts.frames} layout="none">
            <ShotView sc={sc} tl={tl} ts={ts} next={tl.shots[i + 1] ? sc.shots[tl.shots[i + 1].index] : undefined} plates={plates} damage={damage} words={layer === 'words'} heads={heads} />
          </Sequence>
        ))}
        <Words sc={sc} tl={tl} chunks={chunks} />
      </Type>
    </AbsoluteFill>
  );
};
