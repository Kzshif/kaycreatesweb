// A corridor of the tribute quarters. Tor on the bench; his mentor, Aemilia Quoin, straightens the
// rag at his throat and bends to his ear. We never hear what she says. Behind them, two figures walk
// away down the corridor: Aurelian Vosk, with his silver shears, and a figure in an ash coat. For a
// moment something violet catches the light at that figure's wrist.
//
// Slots: tor, aemilia, aurelian, archivist. shot.set.glint: the shot second the wrist catches the
// light (one plate, two frames). shot.set.aemilia / shot.set.walkers: 'off' leaves them out.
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

const DownLight: React.FC<{ at: V3; target: V3 }> = ({ at, target }) => {
  const ref = React.useRef<THREE.SpotLight>(null);
  React.useLayoutEffect(() => {
    ref.current!.target.position.set(...target);
    ref.current!.target.updateMatrixWorld();
  });
  return <spotLight ref={ref} position={at} angle={0.6} penumbra={0.9} intensity={9} distance={6} decay={2} color="#E9ECEE" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} />;
};

export const CorridorScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const cam = camAt(shot.cam ?? { from: VIEW.cam, to: VIEW.to }, t / dur, VIEW.cam);
  const lens = lensAt(shot.lens, t / dur, VIEW.lens);
  const keys = shot.act ?? {};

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
  // The two walking away: in the corridor from the first frame to the last, never arriving or leaving.
  const speed = 1.02;
  const z0 = -4.6;
  const zNow = z0 - speed * t;
  const phase = 2 * Math.PI * 0.74 * (f / 30);
  const tick = pulses(t, [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0], 0.06);
  const aurelianPose: Pose = { ...walk(phase, 0), armL: { fwd: 0.72, out: 0.06, bend: 1.85 + tick * 0.12, twist: 1.25 }, armR: { fwd: 0.72, out: 0.06, bend: 1.85, twist: 1.25 } };
  const archPose: Pose = walk(phase + 0.6, 0.7);
  const glintAt = setting<number>(shot, 'glint', 2.6);
  const glint = Math.abs(t - glintAt) < 1 / 30 + 1e-6;

  const fig = (who: string, mark: V3, facing: number, pose: Pose, extra: Partial<FigureProps> = {}) => (
    <Figure key={who + mark.join()} who={who} at={mark} facing={facing} pose={pose} {...kitFor(ctx, who)} glow={0.16} {...extra} />
  );
  const people = (
    <>
      {fig('tor-ashlar', tor.mark, tor.facing, tor.pose, { breath: tor.breath, free: tor.free })}
      {setting<string>(shot, 'aemilia', 'on') !== 'off' ? fig('aemilia-quoin', aemilia.mark, aemilia.facing, aemilia.pose, { breath: aemilia.breath, free: aemilia.free }) : null}
      {setting<string>(shot, 'walkers', 'on') !== 'off' ? (
        <>
          {fig('aurelian-vosk', [0.42, 0, zNow], Math.PI, aurelianPose, { free: ['armL', 'armR', 'legL', 'legR', 'lean'] })}
          {fig('archivist', [0.98, 0, zNow - 0.25], Math.PI, archPose, { free: ['armL', 'armR', 'legL', 'legR'], cord: { district: '8', knots: 1 }, without: glint ? [] : ['cord-left'] })}
        </>
      ) : null}
    </>
  );

  return (
    <Stage width={width} height={height} background="#0B0B0D" fog={{ color: '#16171A', density: 0.045 }} exposure={1.1} cam={cam} lens={lens}>
      <Sky horizon="#2A2B30" zenith="#121316" ground="#0A0A0C" env={0.45} />
      <hemisphereLight args={['#5A5D66', '#0C0C0E', 0.3]} />
      {[4, -2, -8, -14, -20, -26].map((z) => (
        <pointLight key={z} position={[0, 2.75, z]} intensity={4.5} distance={7.5} decay={2} color="#E4EAEE" />
      ))}
      {/* A down-light over the bench: the one shadow-casting light, so the two of them sit on the floor. */}
      <DownLight at={[-0.6, 2.9, -1.6]} target={[TOR[0] + 0.3, 0, TOR[2]]} />
      {/* A low fill from across the corridor, so the two faces read on a phone and not only the tops of heads. */}
      <pointLight position={[0.5, 1.6, -2.3]} intensity={1.4} distance={3.6} decay={2} color="#E6DCCB" />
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
