// Day two on the Stair (File 005, "Faces in the Fog"). Grey light, the water down at T4. Ansel and
// Petra on the crane ladder and the fog coming down on them; Ansel coming back down alone; Cameo's
// five working the far ledge; Tally and Ivo running from them; Wynn's whistle from the T3 mouth; and
// at dusk the hovercraft that comes for the dead, with someone at its window looking down.
//
// Slots: tally, ivo, tor, wynn, ansel, petra, cameo, orrin, skerry, ada, lina, archivist.
// Views (shot.set.view): 'crane', 'fog', 'down', 'group', 'flee', 'mouth', 'craft'.
// shot.set.inAt (mouth): when Tally ducks into the tunnel (Ivo follows 0.35 s later).
import React from 'react';
import * as THREE from 'three';
import { Stage, type Cam, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { FogBank, LightShaft, Motes } from '../three/fx';
import { Figure, type FigureProps } from '../three/figure/Figure';
import { layer, type Pose } from '../three/figure/rig';
import { Quarry, groundAt } from '../three/sets/Quarry';
import { Crate, CraneWay } from '../three/sets/StairKit';
import { FLOOR, MOUTH_Z, QuarryOpen, Tunnel, inTunnel } from '../three/sets/Tunnel';
import { CABIN, Hovercraft } from '../three/sets/Hovercraft';
import { TinLamp } from '../three/sets/Lamp';
import { actAs, kitFor, pulses, type Actor, type ShotCtx } from './acting';
import { ALL, blendPose, clamp01, climb, facingTo, jointOf, lerp, run, skeletonOf, smooth, stoop, walk } from './gait';
import { camOf, cueTimes, lensOf, momentOf, viewOf, type View } from './shotkit';
import { DECK, DUSK, FOG_CEILING, SUN2, TOWER, ladderX, onStone } from './stair23';

// ------------------------------------------------------------------ where
/** The gangway runs from the far wall's T2 lip out to the tower (as File 004 built it). */
const WALL_Z = -43.6;
/** Ansel's ladder now runs on up to the cab, through the fog. */
const LADDER_TOP = 22;
/** A climber on the tower ladder: feet on a rung at height y, facing the tower. */
const onLadder = (y: number): V3 => [ladderX(y) + 0.3, y, TOWER[2]];
/** Day two's stone under a foot at (x, z). */
const foot = (x: number, z: number): V3 => onStone(x, z);
/** The fog lid as it comes down the tower in s08 (its underside, y), by shot time. */
const lidFell = (t: number) => lerp(16, 7.4, smooth(0.15, 1.95, t)) - 1.2 * smooth(1.95, 3.4, t);

type DayView = View & { shade?: { at: V3; span: number }; open?: boolean; dusk?: boolean; sun?: number };

const VIEWS: Record<string, DayView> = {
  // From the near rim on a long lens, across the whole bowl: the tower flat against the far wall, two
  // small figures on its ladder, the fog ceiling over them. A slow drift up the tower.
  crane: {
    cam: { pos: [26, 3, 46], look: [-5.2, 6.0, -36.4], fov: 15 },
    to: { pos: [26, 3.05, 46], look: [-5.2, 6.8, -36.4], fov: 14.5 },
    lens: { focus: [-4.6, 8, -36.4], range: 50, bokeh: 0.3, bloom: 0.45, bloomThreshold: 0.88, vignette: 0.64 },
    fog: 0.006,
    shade: { at: [-5, 3, -37], span: 20 },
  },
  // Low on the far ledge east of the tower, looking up its ladder into the fog as it comes down.
  fog: {
    cam: { pos: [11.4, -10.5, -35.3], look: [-3.9, 9.5, -36.0], fov: 25 },
    lens: { focus: [-4.6, 9.5, -36.4], range: 30, bokeh: 0.4, bloom: 0.45, bloomThreshold: 0.88, vignette: 0.66 },
    fog: 0.0065,
    shade: { at: [-5, 4, -36.4], span: 16 },
  },
  // On the gangway, low, looking up the ladder: Ansel comes down out of the fog.
  down: {
    cam: { pos: [-4.25, -3.05, -41.6], look: [-4.7, 1.8, -36.4], fov: 42 },
    lens: { focus: [-4.6, 1.2, -36.4], range: 6, bokeh: 1.1, bloom: 0.5, bloomThreshold: 0.86, vignette: 0.68 },
    fog: 0.008,
    shade: { at: [-4.5, -1, -38.5], span: 9 },
  },
  // Down the length of the far T4 ledge on a long lens: the five walk toward us out of the haze, the
  // tower behind them.
  group: {
    cam: { pos: [40.5, -10.1, -36.4], look: [8, -10.35, -36.9], fov: 13.2 },
    to: { pos: [39.6, -10.1, -36.4], look: [8, -10.35, -36.9], fov: 13.0 },
    lens: { focus: [7.5, -10.5, -36.5], range: 10, bokeh: 0.9, bloom: 0.45, bloomThreshold: 0.88, vignette: 0.64 },
    fog: 0.016,
    shade: { at: [7, -11.4, -36.6], span: 9 },
  },
  // Hand-held, running backwards ahead of Tally and Ivo along the foot of the wall (the camera is
  // worked out from where they are; see fleeCam).
  flee: {
    cam: { pos: [14, -10, -36.3], look: [9, -10.4, -37.3], fov: 40 },
    lens: { focus: [9.4, -10.6, -37.6], range: 3, bokeh: 1.3, bloom: 0.45, bloomThreshold: 0.88, vignette: 0.66 },
    fog: 0.01,
    shake: 2.2,
    shade: { at: [12, -11.4, -37.2], span: 9 },
  },
  // Out over the water, low, across the ledge to the T3 mouth: the dark arch right of centre with Wynn
  // crouched at its lip, Tally and Ivo coming in from the left; a slow push in as they go in. From out
  // here the mouth is the black arch Quarry.tsx paints (the hewn wall is solid where the bore is cut, so
  // with the arch taken away the mouth would read as plain rock).
  mouth: {
    cam: { pos: [16.6, -10.0, -26.4], look: [20.4, -10.3, -37.6], fov: 36 },
    to: { pos: [16.8, -10.03, -26.85], look: [20.6, -10.33, -37.7], fov: 34 },
    lens: { focus: [20.9, -10.6, -37.9], range: 4, bokeh: 1.0, bloom: 0.75, bloomThreshold: 0.72, vignette: 0.7 },
    fog: 0.01,
    shade: { at: [20.3, -11, -37.6], span: 7 },
    sun: 0.95,
  },
  // Dusk, from the shadow just inside the mouth: up and out over the bowl, panning with the craft
  // (worked out from where the craft is; see craftCam).
  craft: {
    cam: { pos: inTunnel(1.0, -0.05, 0.62), look: [30, 7, -9], fov: 36 },
    lens: { focus: [20, 8, -9], range: 40, bokeh: 0.5, bloom: 0.95, bloomThreshold: 0.7, vignette: 0.76 },
    fog: 0.008,
    open: true,
    dusk: true,
  },
};

// ------------------------------------------------------------------ the sun
/** A directional light from `dir`, with its shadow box `span` metres either side of `at`. */
const SunLight: React.FC<{ dir: V3; at: V3; span: number; intensity: number; color?: string; shadows?: boolean }> = ({ dir, at, span, intensity, color = '#DCD9D0', shadows = true }) => {
  const ref = React.useRef<THREE.DirectionalLight>(null);
  React.useLayoutEffect(() => {
    const l = ref.current!;
    l.target.position.set(...at);
    l.target.updateMatrixWorld();
    const c = l.shadow.camera;
    c.left = -span;
    c.right = span;
    c.top = span;
    c.bottom = -span;
    c.updateProjectionMatrix();
  });
  const p: V3 = [at[0] + dir[0] * 90, at[1] + dir[1] * 90, at[2] + dir[2] * 90];
  return (
    <directionalLight
      ref={ref}
      position={p}
      intensity={intensity}
      color={color}
      castShadow={shadows}
      shadow-mapSize={[2048, 2048]}
      shadow-camera-near={20}
      shadow-camera-far={200}
      shadow-bias={-0.0005}
      shadow-normalBias={span > 12 ? 0.08 : 0.03}
    />
  );
};

/** The fog lid seen from below: soft sheets stacked from `base` up, so what goes up into it fades out. */
const FogLid: React.FC<{ base: number; frame: number; at: [number, number]; size?: number; count?: number; gap?: number; opacity?: number; color?: string }> = ({
  base,
  frame,
  at,
  size = 70,
  count = 8,
  gap = 0.45,
  opacity = 0.3,
  color = '#A9ABAF',
}) => (
  <group>
    {Array.from({ length: count }, (_, i) => (
      <FogBank key={i} at={[at[0] + (i % 3) * 1.7, base + i * gap, at[1] - (i % 2) * 2.3]} size={[size, size]} rotation={[Math.PI / 2, 0, i * 0.9]} opacity={opacity} seed={31 + i} frame={frame} color={color} />
    ))}
  </group>
);

// ------------------------------------------------------------------ the five
// Each walks a lane of their own, 0.65 m apart across the ledge: down the long lens of s09 their depth
// hardly separates them, so lanes any closer put one inside another on screen (the stage check).
const FIVE = [
  { slot: 'cameo', who: 'cameo-vane', x0: 6.4, z: -36.6, ph: 0.0 },
  { slot: 'orrin', who: 'orrin-lune', x0: 5.1, z: -37.9, ph: 1.3 },
  { slot: 'skerry', who: 'skerry-dunn', x0: 4.0, z: -35.3, ph: 2.6 },
  { slot: 'ada', who: 'ada-rook', x0: 2.7, z: -37.25, ph: 0.7 },
  { slot: 'lina', who: 'lina-spur', x0: 1.4, z: -35.95, ph: 2.0 },
];
/** In the flee (s10) the five are this far back along the ledge: hunters in the haze behind the two, not among them. */
const FLEE_BACK = 6.5;
/** The crate Orrin kicks in s09 (on his right, off his lane), and where the others lie as the water left them. */
const KICKED: V3 = [7.45, 0, -37.5];
const LEFT_BY_WATER: { at: [number, number]; yaw: number; tilt?: V3 }[] = [
  { at: [4.4, -38.25], yaw: 0.35 },
  { at: [10.2, -35.2], yaw: -0.6, tilt: [0, 0, 0.18] },
  { at: [13.4, -38.35], yaw: 1.2 },
  { at: [-1.2, -38.2], yaw: 0.1 },
];

// ------------------------------------------------------------------ the scene
export const DayTwoScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { t, frame: f, dur } = ctx;
  const { key: viewKey, view } = viewOf(ctx, VIEWS, 'crane');
  const keys = ctx.shot.act ?? {};
  let cam: Cam = camOf(ctx, view);
  let lens = lensOf(ctx, view);
  let fogDensity = view.fog;
  let shadeHere = view.shade;

  const figs: React.ReactNode[] = [];
  const props: React.ReactNode[] = [];
  const fig = (slot: string, who: string, a: Actor, extra: Partial<FigureProps> = {}) => {
    figs.push(<Figure key={slot} who={who} at={a.mark} facing={a.facing} pose={a.pose} breath={a.breath} hold={a.hold} free={a.free} {...kitFor(ctx, who)} glow={0.12} {...extra} />);
  };
  const climber = (who: string, y: number, phase: number, more: Pose = {}): Actor => ({ mark: onLadder(y), facing: -Math.PI / 2, breath: 1.5, free: ALL, pose: layer(climb(phase), more) as Pose, hold: {} });

  let lid: number | null = null; // the fog lid's underside, when it is down on the tower

  if (viewKey === 'crane') {
    // Rung by rung: one clank a rung (the script's cues), Petra gaining a little.
    fig('ansel', 'ansel-kerf', actAs('ansel-kerf', climber('ansel-kerf', 10.4 + 0.34 * t, 3.38 * t + 0.5), keys.ansel, ctx), { glow: 0.32, shadows: false });
    fig('petra', 'petra-holm', actAs('petra-holm', climber('petra-holm', 6.0 + 0.34 * t, 3.38 * t + 2.1), keys.petra, ctx), { glow: 0.32, shadows: false });
  } else if (viewKey === 'fog') {
    // The fog comes down over the tower like a lid; they climb on up into it and are gone.
    lid = lidFell(t);
    fogDensity = lerp(0.0065, 0.0115, smooth(0.3, 2.6, t));
    fig('ansel', 'ansel-kerf', actAs('ansel-kerf', climber('ansel-kerf', 11.9 + 0.34 * t, 3.38 * t + 2.0), keys.ansel, ctx), { glow: 0.22, shadows: false });
    fig('petra', 'petra-holm', actAs('petra-holm', climber('petra-holm', 7.5 + 0.38 * t, 3.6 * t + 3.4, { head: { pitch: -0.3 } }), keys.petra, ctx), { glow: 0.22, shadows: false });
  } else if (viewKey === 'down') {
    // Ansel comes down out of the fog: a boot on each clank, head down to find the rungs.
    lid = lerp(2.65, 2.3, t / dur);
    const y = 3.0 - 0.9 * t;
    const phase = Math.PI / 2 + (Math.PI / 0.7) * (0.5 - t);
    fig('ansel', 'ansel-kerf', actAs('ansel-kerf', climber('ansel-kerf', y, phase, { head: { pitch: 0.35 } }), keys.ansel, ctx), { glow: 0.16 });
  } else if (viewKey === 'group' || viewKey === 'flee') {
    // Cameo's five along the ledge. In s09 they come toward us turning over what the water left; in
    // s10 they are well back behind Tally and Ivo (FLEE_BACK), Cameo pointing after them.
    const kickAt = viewKey === 'group' ? (cueTimes(ctx, 'crate')[0] ?? 2.2) : -10;
    for (const p of FIVE) {
      const tt = viewKey === 'group' ? t : t + 4.6;
      let x = p.x0 + 0.8 * tt;
      let facing = Math.PI / 2 + 0.06 * Math.sin(tt * 0.7 + p.ph);
      let pose: Pose = walk(4.2 * tt + p.ph, 0.9, 0.34);
      let head: Pose = { head: { yaw: 0.35 * Math.sin(tt * 0.8 + p.ph * 2), pitch: 0.12 } };
      if (p.slot === 'ada') {
        // Ada stops at a crate, bends to it, and comes on again behind the others.
        const stop = smooth(1.2, 1.5, tt) * (1 - smooth(2.5, 2.8, tt));
        const lag = Math.max(0, Math.min(tt, 2.65) - 1.35) * 0.8;
        x = p.x0 + 0.8 * tt - lag;
        facing = lerp(facing, Math.PI / 2 + 1.0, stop);
        pose = blendPose(pose, { lean: 0.55, crouch: 0.12, armL: { fwd: 0.7, bend: 0.4 }, armR: { fwd: 0.9, bend: 0.3 }, legL: { bend: 0.35 }, legR: { bend: 0.3, fwd: -0.15 } }, stop);
        head = { head: { pitch: 0.12 + 0.4 * stop, yaw: 0 } };
      }
      if (p.slot === 'orrin' && kickAt > 0) {
        // A kick at the crate as he passes it: the right leg swings through, the arms out for balance.
        const k = Math.exp(-(((tt - kickAt) / 0.14) ** 2));
        pose = layer(pose, { legR: { fwd: 0.95 * k, bend: -0.2 * k }, armL: { out: 0.35 * k }, lean: -0.08 * k }) as Pose;
        head = { head: { pitch: 0.3 * k + 0.12, yaw: 0 } };
      }
      if (viewKey === 'flee' && p.slot === 'cameo') {
        // Cameo has stopped; her arm out after them.
        const aim = smooth(0.1, 0.5, t);
        x = p.x0 + 0.8 * 4.6;
        facing = Math.PI / 2 - 0.08;
        pose = blendPose(walk(0, 1, 0.3), { armR: { fwd: 1.45, out: 0.1, bend: 0.05 }, lean: 0.06 }, aim);
        head = { head: { pitch: 0.05, yaw: 0 } };
      }
      if (viewKey === 'flee') x -= FLEE_BACK;
      fig(p.slot, p.who, actAs(p.who, { mark: foot(x, p.z), facing, breath: 1.2, free: ALL, pose: layer(pose, head) as Pose, hold: {} }, keys[p.slot], ctx), { glow: 0.14 });
    }
    // The crates the water left on the ledge; Orrin's slides off his boot toward the wall.
    for (const [i, c] of LEFT_BY_WATER.entries()) props.push(<Crate key={`c${i}`} at={[c.at[0], groundAt(c.at[0], c.at[1]) + 0.21, c.at[1]]} yaw={c.yaw} tilt={c.tilt} />);
    const slid = kickAt > 0 ? smooth(kickAt, kickAt + 0.45, t) : viewKey === 'flee' ? 1 : 0;
    // Off his boot ahead and away from the wall, clear of his lane.
    const kx = KICKED[0] + 0.6 * slid;
    const kz = KICKED[2] + 0.2 * slid;
    props.push(<Crate key="kicked" at={[kx, groundAt(kx, kz) + 0.21, kz]} yaw={0.2 + 0.55 * slid} />);

    if (viewKey === 'flee') {
      // Tally and Ivo, running along the foot of the wall, looking back over their shoulders.
      const xT = 9.4 + 3.1 * t;
      const xI = 8.3 + 3.1 * t;
      const backT = smooth(0.3, 0.5, t) * (1 - smooth(0.9, 1.1, t)) + 0.8 * smooth(1.9, 2.1, t) * (1 - smooth(2.4, 2.6, t));
      const backI = smooth(0.25, 0.42, t) * (1 - smooth(0.62, 0.8, t));
      fig('tally', 'tally-brenn', actAs('tally-brenn', { mark: foot(xT, -37.75), facing: Math.PI / 2, breath: 2.4, free: ALL, pose: layer(run(11.2 * t + 0.45), { head: { yaw: -1.15 * backT, pitch: -0.05 }, brows: { inner: 0.6, lift: 0.25 } }) as Pose, hold: {} }, keys.tally, ctx), { glow: 0.14 });
      fig('ivo', 'ivo-sett', actAs('ivo-sett', { mark: foot(xI, -36.9), facing: Math.PI / 2, breath: 2.4, free: ALL, pose: layer(run(11.2 * t + 0.45 + Math.PI), { head: { yaw: -1.1 * backI + 0.35 * smooth(0.7, 0.9, t), pitch: -0.05 }, brows: { inner: 0.55, lift: 0.3 } }) as Pose, hold: {} }, keys.ivo, ctx), { glow: 0.14 });
      // The camera runs backwards ahead of them (a straight line, so the move is linear), aimed a touch
      // toward Tally's lane so her swinging arm stays clear of the player's buttons at the right.
      const at0 = 9.4;
      const at1 = 9.4 + 3.1 * dur;
      cam = camOf(ctx, { ...view, cam: { pos: [at0 + 4.4, -10.0, -36.3], look: [at0 - 0.6, -10.42, -37.5], fov: 40 }, to: { pos: [at1 + 4.4, -10.0, -36.3], look: [at1 - 0.6, -10.42, -37.5], fov: 40 }, ease: 'linear' });
      lens = { ...lens, focus: [xT, -10.6, -37.6] };
      shadeHere = { at: [xT, -11.4, -37.2], span: 9 };
    }
  } else if (viewKey === 'mouth') {
    // The turn. Wynn crouched at the lip of the mouth with her lamp, the dark behind her; two notes;
    // Tally and Ivo pull up beside the mouth and turn to her. She looks past them at the five, then at them, and says it.
    // Tally looks back once, then ducks in; Ivo goes after her; Wynn backs away in ahead of them.
    const inAt = momentOf(ctx, 'inAt', 3.47);
    const whistle = cueTimes(ctx, 'whistle2')[0] ?? 0.25;
    // They pull up short of the mouth, to its left as the lens sees it, so Wynn at the lip stays clear
    // to the right of Tally. She crouches on the ledge just in front of the arch (its face stands 0.44 m
    // proud of the wall); going in, each of them passes into the black.
    const STOP_T: V3 = foot(19.9, -37.45);
    const STOP_I: V3 = foot(19.0, -36.85);
    const wynnAt: V3 = foot(21.55, -38.0);
    // Running in from the left: they brake to a stop by 1.1 s.
    const arrive = (x0: number, x1: number, t1: number) => x1 - (x1 - x0) * (1 - clamp01(t / t1)) ** 2;
    const duck = (S: V3, M: [number, number], E: V3, t0: number, len: number, faceTo: number) => {
      const u = smooth(t0, t0 + len, t);
      const a = 1 - u;
      const x = a * a * S[0] + 2 * a * u * M[0] + u * u * E[0];
      const z = a * a * S[2] + 2 * a * u * M[1] + u * u * E[2];
      const dx = 2 * a * (M[0] - S[0]) + 2 * u * (E[0] - M[0]);
      const dz = 2 * a * (M[1] - S[2]) + 2 * u * (E[2] - M[1]);
      const inside = smooth(MOUTH_Z + 0.35, MOUTH_Z - 0.1, z);
      const y = lerp(groundAt(x, Math.min(z, MOUTH_Z + 0.3)), FLOOR, inside);
      const going = t > t0;
      const facing = going ? lerp(faceTo, Math.atan2(dx, dz), smooth(t0, t0 + 0.2, t)) : faceTo;
      const bent = smooth(t0, t0 + 0.4, t);
      return { mark: [x, y, z] as V3, facing, bent, going };
    };
    // Tally.
    const xT = arrive(17.3, STOP_T[0], 1.1);
    const zT = lerp(-37.25, STOP_T[2], smooth(0.5, 1.1, t));
    const faceT = facingTo(STOP_T, wynnAt);
    const runT = 1 - smooth(0.7, 1.15, t);
    const T = duck([xT, STOP_T[1], zT], [21.6, -38.95], inTunnel(1.2, -0.28), inAt, 1.2, lerp(faceT, Math.PI / 2, runT));
    const lookBack = smooth(3.05, 3.25, t) * (1 - smooth(3.55, 3.75, t));
    const tallyStand = blendPose({ head: { yaw: 1.15 * lookBack, pitch: 0.05 }, shoulders: { raise: 0.02 } }, run(11.2 * t + 0.45), runT);
    const tallyPose = blendPose(tallyStand, layer(stoop(18 * Math.max(0, t - inAt), 1.05), { head: { pitch: -0.2 } }) as Pose, T.bent);
    fig('tally', 'tally-brenn', actAs('tally-brenn', { mark: T.mark, facing: T.facing, breath: 2.3 - 0.6 * smooth(1.2, 3, t), free: ALL, pose: layer(tallyPose, { brows: { inner: 0.55, lift: 0.2 } }) as Pose, hold: {} }, keys.tally, ctx), { glow: 0.13 });
    // Ivo, a step behind her all the way.
    const xI = arrive(16.3, STOP_I[0], 1.2);
    const zI = lerp(-36.65, STOP_I[2], smooth(0.5, 1.2, t));
    const faceI = facingTo(STOP_I, wynnAt);
    const runI = 1 - smooth(0.8, 1.25, t);
    const I = duck([xI, STOP_I[1], zI], [21.8, -38.7], inTunnel(0.6, 0.32), inAt + 0.35, 1.15, lerp(faceI, Math.PI / 2, runI));
    const ivoStand = blendPose({ head: { yaw: 0.25, pitch: 0.08 } }, run(11.2 * t + 0.45 + Math.PI), runI);
    const ivoPose = blendPose(ivoStand, layer(stoop(18 * Math.max(0, t - inAt - 0.35) + 1.5, 1.0), { head: { pitch: -0.2 } }) as Pose, I.bent);
    fig('ivo', 'ivo-sett', actAs('ivo-sett', { mark: I.mark, facing: I.facing, breath: 2.3 - 0.6 * smooth(1.3, 3, t), free: ALL, pose: layer(ivoPose, { brows: { inner: 0.5, lift: 0.25 } }) as Pose, hold: {} }, keys.ivo, ctx), { glow: 0.13 });
    // Wynn: crouched, lamp held low in front. The whistle lifts her head; she looks past them (to the
    // five, off to the left), then at them; then she turns and goes in ahead of them.
    const toThem = facingTo(wynnAt, STOP_T);
    const past = smooth(0.7, 1.0, t) * (1 - smooth(1.15, 1.4, t));
    const goIn = smooth(inAt - 0.2, inAt + 0.3, t);
    const backIn = smooth(inAt - 0.1, inAt + 1.2, t);
    const deep = inTunnel(2.2, -0.15);
    const wx = lerp(wynnAt[0], deep[0], backIn);
    const wz = lerp(wynnAt[2], deep[2], backIn);
    const wMark: V3 = [wx, lerp(groundAt(wx, Math.min(wz, MOUTH_Z + 0.3)), FLOOR, smooth(MOUTH_Z + 0.35, MOUTH_Z - 0.1, wz)), wz];
    const lift = pulses(t, [whistle + 0.1], 0.25);
    const crouch: Pose = { crouch: 0.42, lean: 0.32, legL: { fwd: 1.0, bend: 1.7, out: 0.12 }, legR: { fwd: 0.75, bend: 1.55, out: 0.1 }, armR: { fwd: 0.75, out: 0.05, bend: 0.35 }, armL: { fwd: 0.55, bend: 1.25, out: 0.1 } };
    const wynnPose = blendPose(layer(crouch, { head: { pitch: 0.05 - 0.25 * lift, yaw: -0.65 * past } }) as Pose, layer(stoop(16 * (t - inAt), 1.15), { armR: { fwd: 0.55, bend: 0.4 } }) as Pose, goIn);
    const wynn = actAs('wynn-davey', { mark: wMark, facing: lerp(toThem, Math.PI, goIn), breath: 1.6, free: ALL, pose: layer(wynnPose, { brows: { inner: 0.45, furrow: 0.35, lift: 0.1 } }) as Pose, hold: {} }, keys.wynn, ctx);
    fig('wynn', 'wynn-davey', wynn, { glow: 0.05 });
    const hand = jointOf(skeletonOf('wynn-davey', wynn, f), wynn, 'handR');
    props.push(<TinLamp key="lamp" at={[hand[0], hand[1] - 0.16, hand[2]]} frame={f} light={2.6} reach={5} swing={0.08 * Math.sin(t * 7) * goIn} />);
  } else if (viewKey === 'craft') {
    // Dusk. The craft comes over the bowl from the left, slowing and sinking a little, and the camera
    // pans with it so the lit window stays in the right third. At the window, looking down: the
    // figure in the ash-grey coat. Never centred, never more than this. It flies low enough, and the
    // lens creeps in far enough, for the figure to read: from 20 m below at 36 degrees the window was a
    // sliver and the head stood against the cabin's dark ceiling.
    const cx = 31.5 - 3.6 * t;
    const cy = 5.0 - 0.5 * smooth(0, dur, t);
    const craftAt: V3 = [cx, cy + 0.08 * Math.sin(t * 1.3), -8];
    const who: V3 = [CABIN.floor[0] + 0.3, CABIN.floor[1], CABIN.floor[2] + 0.5];
    // Where that figure is in the world (the craft is turned -90 degrees: local +z is world -x).
    const fw: V3 = [cx - who[2], cy + who[1] + 1.45, -8 + who[0]];
    // The long lens: wide enough at first to show what is coming, then in on the window. The aim's
    // offsets scale with it, so the figure holds in the right third (about 70% across) as it tightens.
    const fov = lerp(30, 15, smooth(0.15 * dur, dur, t));
    const off = 0.083 * fov;
    const P = view.cam.pos;
    cam = { pos: P, look: [fw[0] + off, fw[1] - 0.028 * fov, fw[2]], fov };
    lens = { ...lens, focus: fw };
    props.push(
      <Hovercraft key="craft" at={craftAt} yaw={-Math.PI / 2} frame={f} cabinLight={1}>
        <Figure who="archivist" at={who} facing={-Math.PI / 2} pose={{ head: { pitch: 0.5 } }} breath={0.6} glow={0.04} shadows={false} {...kitFor(ctx, 'archivist')} />
      </Hovercraft>,
    );
  }

  // ---------------------------------------------------------------- the world
  const shade = shadeHere ?? { at: [0, -8, -36] as V3, span: 20 };
  const sun = view.sun ?? 1.45;
  const lidBase = lid ?? FOG_CEILING - 0.6;
  const day = (
    <>
      <Sky horizon="#76787C" zenith="#2A2B2F" ground="#1C1D20" glow="#8C877B" glowDir={SUN2} glowSize={0.45} env={view.open ? 0.55 : 0.9} />
      <hemisphereLight args={['#9EA0A3', '#25262A', view.open ? 0.42 : 0.6]} />
      <SunLight dir={SUN2} at={shade.at} span={shade.span} intensity={lid !== null ? lerp(sun, sun * 0.6, clamp01((16 - lidBase) / 9)) : sun} />
      {/* The fog: the ceiling over the bowl (down on the tower in s08 and s09), and banks on the water. */}
      {lid !== null ? (
        <FogLid base={lid} frame={f} at={[TOWER[0], TOWER[2]]} />
      ) : (
        <>
          <FogBank at={[18, FOG_CEILING - 0.6, 10]} size={[150, 120]} rotation={[Math.PI / 2, 0, 0]} opacity={0.5} seed={3} frame={f} color="#A8AAAE" />
          <FogBank at={[18, FOG_CEILING + 0.4, 10]} size={[150, 120]} opacity={0.62} seed={4} frame={f} color="#B4B6BA" />
        </>
      )}
      <FogBank at={[4, -12 + 1.4, 6]} size={[100, 6]} opacity={0.15} seed={9} frame={f} color="#A9ABAF" />
      <FogBank at={[-6, -12 + 2.4, -22]} size={[100, 8]} opacity={0.18} seed={7} frame={f} color="#A9ABAF" />
      <LightShaft from={[SUN2[0] * 70 + 10, SUN2[1] * 70, SUN2[2] * 70 - 10]} to={[6, -12, -20]} radius={8} opacity={0.05} />
    </>
  );
  const dusk = (
    <>
      <Sky horizon="#5B4E47" zenith="#111318" ground="#0D0D0F" glow="#B9805A" glowDir={DUSK} glowSize={0.55} env={0.3} />
      <hemisphereLight args={['#4C4F5C', '#121214', 0.32]} />
      <SunLight dir={DUSK} at={[10, 0, -10]} span={30} intensity={0.75} color="#D49C76" shadows={false} />
      <FogBank at={[14, FOG_CEILING - 0.6, 10]} size={[150, 120]} rotation={[Math.PI / 2, 0, 0]} opacity={0.55} seed={3} frame={f} color="#3E3C40" />
      <FogBank at={[4, -12 + 1.6, 10]} size={[100, 7]} opacity={0.2} seed={9} frame={f} color="#403C3E" />
    </>
  );

  return (
    <Stage width={width} height={height} background={view.dusk ? '#1B1C21' : '#45474B'} fog={{ color: view.dusk ? '#2C2B2F' : '#4A4C50', density: fogDensity }} exposure={view.dusk ? 1.12 : 1.02} cam={cam} lens={lens} air={{ kind: 'mist', density: 1.2, seed: 33, wind: [0.12, 0, 0.04] }}>
      {view.dusk ? dusk : day}
      {view.open ? <QuarryOpen waterBelow={4} frame={f} /> : <Quarry waterBelow={4} frame={f} />}
      {view.open ? <Tunnel /> : null}
      {['crane', 'fog', 'down', 'group'].includes(viewKey) ? <CraneWay tower={TOWER} deck={DECK} wallZ={WALL_Z} top={LADDER_TOP} /> : null}
      {props}
      <Motes box={[cam.pos[0] - 6, cam.pos[1] - 3, cam.pos[2] - 8, cam.pos[0] + 6, cam.pos[1] + 3, cam.pos[2] + 2]} count={100} frame={f} size={0.035} opacity={view.dusk ? 0.18 : 0.28} />
      {figs}
    </Stage>
  );
};
