// Which shot a frame of a Short belongs to, and the shot's own clock at that frame.
import type { Script } from '../files/types';
import type { Timeline } from '../files/timing';
import type { ShotCtx } from '../scenes/acting';

export function shotAt(sc: Script, tl: Timeline, frame: number): ShotCtx {
  const ts = tl.shots.find((s) => frame >= s.from && frame < s.from + s.frames) ?? tl.shots[tl.shots.length - 1];
  const shot = sc.shots[ts.index];
  const t0 = ts.from / tl.fps;
  return {
    sc,
    shot,
    t: (frame - ts.from) / tl.fps,
    dur: ts.frames / tl.fps,
    lines: tl.lines.filter((l) => l.shot === shot.id).map((l) => ({ id: l.id, start: l.start - t0, end: l.end - t0, who: l.who, mouth: l.mouth })),
    index: ts.index,
    frame,
  };
}
