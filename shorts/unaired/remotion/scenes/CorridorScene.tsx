// A corridor of the tribute quarters. Tor on the bench; his mentor, Aemilia Quoin, straightens the
// rag at his throat and bends to his ear. We never hear what she says. Behind them, two figures walk
// away down the corridor: Aurelian Vosk, with his silver shears, and a figure in an ash coat. For a
// moment something violet catches the light at that figure's wrist.
//
// Slots: tor, aemilia, aurelian, archivist. shot.set.glint: the shot second the wrist catches the
// light (one plate, two frames). shot.set.aemilia / shot.set.walkers: 'off' leaves them out.
// shot.set.rack: [from, to] in shot seconds: the focus pulls off Tor onto the two walkers, and stays
// on them as they go.
import React from 'react';
import * as THREE from 'three';
import { Stage, type Cam, type Lens, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { Figure, type FigureProps } from '../three/figure/Figure';
import type { Pose } from '../three/figure/rig';
import { HALL, HallBody, HallFloor } from '../three/sets/Corridor';
import { actAs, camAt, kitFor, lensAt, pulses, setting, type ShotCtx } from './acting';

const B = HALL.bench;
const TOR: V3 = [B.x + 0.08, 0, B.z];
// Beside him on his right, a little in front: from the hall's far end she is never between him and the
// lens, and from across the hall (the whisper) the two of them sit side by side.
const AEMILIA: V3 = [B.x + 0.36, 0, B.z + 0.42];

const VIEW: { cam: Cam; to: Cam; lens: Lens } = {
  cam: { pos: [0.62, 1.42, 2.7], look: [-0.62, 1.02, -2.3], fov: 36 },
  to: { pos: [0.3, 1.4, 2.0], look: [-0.7, 1.02, -2.45], fov: 34 },
  lens: { focus: [TOR[0] + 0.2, 1.2, TOR[2]], range: 1.2, bokeh: 4, bloom: 1.1, bloomThreshold: 0.75, vignette: 0.72 },
};

const SIT: Pose = { legL: { fwd: 1.42, out: 0.1, bend: 1.45 }, legR: { fwd: 1.42, out: 0.1, bend: 1.45 } };

/** A walk: legs swing, the forward-swinging knee bends, the arms counter-swing. Phase in radians. */
const walk = (phase: number, arms = 1): Pose => {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  return {
    legL: { fwd: 0.36 * s, bend: 0.1 + Math.max(0, c) * 0.65 },
    legR: { fwd: -0.36 * s, bend: 0.1 + Math.max(0, -c) * 0.65 },
    armL: { fwd: -0.22 * s * arms, bend: 0.25 },
    armR: { fwd: 0.22 * s * arms, bend: 0.25 },
    lean: 0.04,
  };
};

const smooth01 = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
const mixV = (a: V3, b: V3, w: number): V3 => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];

const DownLight: React.FC<{ at: V3; target: V3 }> = ({ at, target }) => {
  const ref = React.useRef<THREE.SpotLight>(null);
  React.useLayoutEffect(() => {
    ref.current!.target.position.set(...target);
    ref.current!.target.updateMatrixWorld();
  });
  return <spotLight ref={ref} position={at} angle={0.6} penumbra={0.9} intensity={9} distance={6} decay={2} color="#E9ECEE" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} />;
};

const BackLight: React.FC<{ at: V3; target: V3 }> = ({ at, target }) => {
  const ref = React.useRef<THREE.SpotLight>(null);
  React.useLayoutEffect(() => {
    ref.current!.target.position.set(...target);
    ref.current!.target.updateMatrixWorld();
  });
  return <spotLight ref={ref} position={at} angle={0.2} penumbra={1} intensity={60} distance={16} decay={2} color="#E6E2DA" />;
};

export const CorridorScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const cam = camAt(shot.cam ?? { from: VIEW.cam, to: VIEW.to }, t / dur, VIEW.cam);
  const keys = shot.act ?? {};

  // The two walking away: in the corridor from the first frame to the last, never arriving or leaving.
  const walkers = setting<string>(shot, 'walkers', 'on') !== 'off';
  const speed = 1.02;
  const z0 = -4.6;
  const zNow = z0 - speed * t;
  const AUR: V3 = [0.42, 0, zNow];
  const ARCH: V3 = [0.98, 0, zNow - 0.25];

  // The focus pull: off Tor, onto the pair, then it rides with them down the hall.
  const rack = setting<[number, number] | null>(shot, 'rack', null);
  const base = lensAt(shot.lens, t / dur, VIEW.lens);
  const pull = rack && walkers ? smooth01((t - rack[0]) / Math.max(0.01, rack[1] - rack[0])) : 0;
  const pair: V3 = [(AUR[0] + ARCH[0]) / 2, 1.2, (AUR[2] + ARCH[2]) / 2];
  const lens: Lens = pull > 0 ? { ...base, focus: mixV(base.focus ?? VIEW.lens.focus!, pair, pull), range: (base.range ?? 1.2) + (2.0 - (base.range ?? 1.2)) * pull } : base;

  // Tor on the bench, facing across the corridor. His brows come down when she has spoken, and stay.
  const tor = actAs(
    'tor-ashlar',
    {
      mark: TOR,
      facing: Math.PI / 2,
      breath: 0.7,
      free: ['legL', 'legR', 'armL', 'armR'],
      pose: { ...SIT, lean: 0.12, head: { pitch: 0.22 }, armL: { fwd: 0.75, out: 0.1, bend: 0.85, twist: 0.5 }, armR: { fwd: 0.75, out: 0.1, bend: 0.85, twist: 0.5 } },
      hold: {},
    },
    keys.tor ?? [
      { at: 1.5, over: 0.6, pose: { head: { pitch: 0.12, yaw: -0.18 } } },
      { at: 2.9, over: 0.45, pose: { brows: { lift: -0.55, furrow: 0.5, inner: -0.2 } } },
      { at: 3.6, over: 0.9, pose: { head: { pitch: 0.42, yaw: 0.05 } } },
    ],
    ctx,
  );
  // Aemilia: straightens his collar with both hands, then bends to his ear, then stands back.
  const aemilia = actAs(
    'aemilia-quoin',
    {
      mark: AEMILIA,
      facing: Math.atan2(TOR[0] - AEMILIA[0], TOR[2] - AEMILIA[2]),
      breath: 0.6,
      free: ['armL', 'armR'],
      pose: { lean: 0.32, head: { pitch: 0.3 }, armL: { fwd: 1.15, out: 0.1, bend: 1.35, twist: 0.7 }, armR: { fwd: 1.15, out: 0.08, bend: 1.4, twist: 0.7 }, brows: { lift: 0.0 } },
      hold: {},
    },
    keys.aemilia ?? [
      { at: 1.0, over: 0.6, mark: [AEMILIA[0] - 0.12, 0, AEMILIA[2] - 0.06], pose: { lean: 0.62, head: { pitch: 0.12, yaw: 0.35 }, armL: { fwd: 0.3, bend: 0.5 }, armR: { fwd: 0.55, bend: 0.9 } } },
      { at: 3.0, over: 0.8, mark: AEMILIA, pose: { lean: -0.03, head: { pitch: -0.02, yaw: 0 }, armL: { fwd: -0.38, out: 0.12, bend: 1.15, twist: -1.3 }, armR: { fwd: -0.38, out: 0.12, bend: 1.15, twist: -1.3 } } },
    ],
    ctx,
  );
  const phase = 2 * Math.PI * 0.74 * (f / 30);
  const tick = pulses(t, [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0], 0.06);
  const aurelianPose: Pose = { ...walk(phase, 0), armL: { fwd: 0.72, out: 0.06, bend: 1.85 + tick * 0.12, twist: 1.25 }, armR: { fwd: 0.72, out: 0.06, bend: 1.85, twist: 1.25 } };
  const archPose: Pose = walk(phase + 0.6, 0.7);
  const glintAt = setting<number>(shot, 'glint', 2.6);
  const glint = walkers && Math.abs(t - glintAt) < 1 / 30 + 1e-6;

  const fig = (who: string, mark: V3, facing: number, pose: Pose, extra: Partial<FigureProps> = {}) => (
    <Figure key={who + mark.join()} who={who} at={mark} facing={facing} pose={pose} {...kitFor(ctx, who)} glow={0.16} {...extra} />
  );
  const people = (
    <>
      {fig('tor-ashlar', tor.mark, tor.facing, tor.pose, { breath: tor.breath, free: tor.free })}
      {setting<string>(shot, 'aemilia', 'on') !== 'off' ? fig('aemilia-quoin', aemilia.mark, aemilia.facing, aemilia.pose, { breath: aemilia.breath, free: aemilia.free }) : null}
      {walkers ? (
        <>
          {fig('aurelian-vosk', AUR, Math.PI, aurelianPose, { free: ['armL', 'armR', 'legL', 'legR', 'lean'] })}
          {fig('archivist', ARCH, Math.PI, archPose, { free: ['armL', 'armR', 'legL', 'legR'], cord: { district: '8', knots: 1 }, without: glint ? [] : ['cord-left'] })}
        </>
      ) : null}
    </>
  );

  return (
    <Stage width={width} height={height} background="#0B0B0D" fog={{ color: '#16171A', density: 0.045 }} exposure={1.1} cam={cam} lens={lens} air={{ kind: 'dust', density: 0.8, opacity: 0.4, seed: 32 }}>
      <Sky horizon="#2A2B30" zenith="#121316" ground="#0A0A0C" env={0.45} />
      <hemisphereLight args={['#5A5D66', '#0C0C0E', 0.3]} />
      {/* The hall's fixtures, every 6 m. Down the hall they burn brighter: the walls there are lit, so
          anyone walking away reads as a dark figure against them. */}
      {[4, -2, -8, -14, -20, -26].map((z) => (
        <pointLight key={z} position={[0, 2.75, z]} intensity={z <= -8 ? 11 : 4.5} distance={z <= -8 ? 9 : 7.5} decay={2} color="#E4EAEE" />
      ))}
      {/* A down-light over the bench: the one shadow-casting light, so the two of them sit on the floor. */}
      <DownLight at={[-0.6, 2.9, -1.6]} target={[TOR[0] + 0.3, 0, TOR[2]]} />
      {/* A low fill from across the corridor, so the two faces read on a phone and not only the tops of heads. */}
      <pointLight position={[0.5, 1.6, -2.3]} intensity={1.4} distance={3.6} decay={2} color="#E6DCCB" />
      {/* From the bench end of the hall, high on the right and out of frame: a narrow light down the hall
          on the two walking away, so their backs and legs read against the floor and not only their heads. */}
      {walkers ? <BackLight at={[0.85, 2.4, 1.0]} target={[0.7, 0.8, -6.4]} /> : null}
      <HallBody />
      {people}
      <HallFloor
        mirror={
          <>
            <HallBody />
            {people}
          </>
        }
      />
    </Stage>
  );
};
