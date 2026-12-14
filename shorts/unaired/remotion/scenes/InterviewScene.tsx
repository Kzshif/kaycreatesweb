// Interview night, TY23: a black stage, one chair, one hard light, and the house in the dark in front
// of it. The host is off to the side, out of the light, and never seen or heard. Tor sits through it
// and says nothing about himself; once, he looks up at his mentor's box over the stage.
//
// Slots: tor, aemilia. shot.set.look: the shot second Tor looks up at the box.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Stage, type Cam, type Lens, type V3 } from '../three/Stage';
import { LightShaft, Motes } from '../three/fx';
import { Figure } from '../three/figure/Figure';
import { Crowd, type Extra } from '../three/figure/Crowd';
import type { Pose } from '../three/figure/rig';
import { actAs, camAt, kitFor, lensAt, setting, type ShotCtx } from './acting';

const STAGE_Y = 0.32;
const CHAIR: V3 = [0.2, STAGE_Y, 0];
const BOX: V3 = [-0.75, 3.55, -2.6];

const VIEW: { cam: Cam; to: Cam; lens: Lens } = {
  cam: { pos: [0.15, 1.55, 9.2], look: [0.05, 2.05, -0.5], fov: 27 },
  to: { pos: [0.15, 1.5, 7.9], look: [0.05, 2.0, -0.5], fov: 26 },
  lens: { focus: [CHAIR[0], 1.2, CHAIR[2]], range: 2.2, bokeh: 3, bloom: 1.1, bloomThreshold: 0.72, vignette: 0.85 },
};

const SIT: Pose = { legL: { fwd: 1.45, out: 0.12, bend: 1.5 }, legR: { fwd: 1.45, out: 0.12, bend: 1.5 } };

/** The house: rows of heads and shoulders in the dark, between us and the stage. */
const HOUSE: Extra[] = (() => {
  const out: Extra[] = [];
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 9; i++) {
      const k = r * 9 + i;
      out.push({ at: [(i - 4) * 0.62 + (r % 2) * 0.3 + Math.sin(k * 2.3) * 0.08, 0, 4.0 + r * 0.95], facing: Math.PI, heightCm: 158 + ((k * 29) % 30), shade: 0.88, pose: { ...SIT, lean: -0.05 }, id: 500 + k });
    }
  return out;
})();

/** One hard light from the rig over the stage, aimed at the chair. */
const KeyLight: React.FC = () => {
  const ref = useRef<THREE.SpotLight>(null);
  useLayoutEffect(() => {
    ref.current!.target.position.set(CHAIR[0], STAGE_Y + 0.5, CHAIR[2]);
    ref.current!.target.updateMatrixWorld();
  });
  return <spotLight ref={ref} position={[0.6, 7.5, 2.2]} angle={0.16} penumbra={0.35} intensity={160} distance={14} decay={2} color="#F2ECDF" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />;
};

export const InterviewScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const cam = camAt(shot.cam ?? { from: VIEW.cam, to: VIEW.to }, t / dur, VIEW.cam);
  const lens = lensAt(shot.lens, t / dur, VIEW.lens);
  const lookAt = setting<number>(shot, 'look', 2.4);
  const mats = useMemo(
    () => ({
      stage: new THREE.MeshStandardMaterial({ color: '#0E0E10', roughness: 0.25, metalness: 0.2 }),
      chair: new THREE.MeshStandardMaterial({ color: '#2B2A2E', roughness: 0.6 }),
      wall: new THREE.MeshStandardMaterial({ color: '#0B0B0D', roughness: 1 }),
      box: new THREE.MeshStandardMaterial({ color: '#1C1B1E', roughness: 0.7 }),
      rail: new THREE.MeshStandardMaterial({ color: '#6C6658', roughness: 0.4, metalness: 0.6 }),
    }),
    [],
  );
  const tor = actAs(
    'tor-ashlar',
    {
      mark: [CHAIR[0], STAGE_Y, CHAIR[2] + 0.16],
      facing: 0,
      breath: 0.6,
      free: ['legL', 'legR', 'armL', 'armR'],
      pose: { ...SIT, lean: -0.02, head: { pitch: 0.06 }, armL: { fwd: 0.7, out: 0.12, bend: 0.75, twist: 0.4 }, armR: { fwd: 0.7, out: 0.12, bend: 0.75, twist: 0.4 }, brows: { lift: -0.25 } },
      hold: {},
    },
    (shot.act ?? {}).tor ?? [
      { at: lookAt, over: 0.5, pose: { head: { pitch: -0.42, yaw: 0.22 }, brows: { lift: -0.1, inner: 0.25 } } },
      { at: lookAt + 1.1, over: 0.6, pose: { head: { pitch: 0.1, yaw: 0 }, brows: { lift: -0.3, inner: 0 } } },
    ],
    ctx,
  );
  const aemilia = actAs('aemilia-quoin', { mark: [BOX[0], BOX[1], BOX[2]], facing: 0.15, breath: 0.5, pose: { head: { pitch: 0.25 } }, hold: {} }, (shot.act ?? {}).aemilia, ctx);
  return (
    <Stage width={width} height={height} background="#050506" fog={{ color: '#121214', density: 0.03 }} exposure={1.05} cam={cam} lens={lens} air={{ kind: 'dust', density: 0.9, seed: 36, beams: [{ from: [0.6, 7.5, 2.2], to: [CHAIR[0], STAGE_Y, CHAIR[2]], radius: 1.05 }] }}>
      <hemisphereLight args={['#22232A', '#050506', 0.12]} />
      <KeyLight />
      <LightShaft from={[0.6, 7.5, 2.2]} to={[CHAIR[0], STAGE_Y, CHAIR[2]]} radius={1.05} opacity={0.08} />
      {/* A dim warm practical in the mentors' box over the stage. */}
      <pointLight position={[BOX[0] + 0.5, BOX[1] + 1.4, BOX[2] + 0.5]} intensity={2.2} distance={3} decay={2} color="#D8C19A" />
      {/* The stage: a black disc, a black wall behind it. */}
      <mesh position={[0, STAGE_Y / 2, 0]} material={mats.stage} receiveShadow>
        <cylinderGeometry args={[3.4, 3.5, STAGE_Y, 48]} />
      </mesh>
      <mesh position={[0, 4, -3.4]} material={mats.wall} receiveShadow>
        <boxGeometry args={[14, 8, 0.2]} />
      </mesh>
      <mesh position={[0, -0.02, 4]} rotation={[-Math.PI / 2, 0, 0]} material={mats.wall} receiveShadow>
        <planeGeometry args={[16, 14]} />
      </mesh>
      {/* The chair: a plain high-backed chair, alone in the light. */}
      <group position={CHAIR}>
        <mesh position={[0, 0.44, 0]} material={mats.chair} castShadow receiveShadow>
          <boxGeometry args={[0.48, 0.06, 0.46]} />
        </mesh>
        <mesh position={[0, 0.9, -0.21]} material={mats.chair} castShadow>
          <boxGeometry args={[0.48, 0.92, 0.05]} />
        </mesh>
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`${sx}${sz}`} position={[sx * 0.2, 0.21, sz * 0.19]} material={mats.chair} castShadow>
              <boxGeometry args={[0.04, 0.42, 0.04]} />
            </mesh>
          )),
        )}
      </group>
      {/* The mentors' box: a ledge and a brass rail high on the back wall. */}
      <group position={[BOX[0], BOX[1], BOX[2]]}>
        <mesh position={[0, -0.06, 0]} material={mats.box} receiveShadow>
          <boxGeometry args={[1.6, 0.12, 1.2]} />
        </mesh>
        <mesh position={[0, 0.42, 0.58]} material={mats.box} castShadow receiveShadow>
          <boxGeometry args={[1.6, 0.85, 0.06]} />
        </mesh>
        <mesh position={[0, 0.88, 0.6]} rotation={[0, 0, Math.PI / 2]} material={mats.rail}>
          <cylinderGeometry args={[0.025, 0.025, 1.6, 10]} />
        </mesh>
      </group>
      <Figure who="tor-ashlar" at={tor.mark} facing={tor.facing} pose={tor.pose} breath={tor.breath} free={tor.free} hold={tor.hold} {...kitFor(ctx, 'tor-ashlar')} glow={0.16} />
      <Figure who="aemilia-quoin" at={aemilia.mark} facing={aemilia.facing} pose={aemilia.pose} breath={aemilia.breath} hold={aemilia.hold} {...kitFor(ctx, 'aemilia-quoin')} glow={0.12} />
      <Crowd people={HOUSE} glow={0.02} seed={31} shadows={false} />
      <Motes box={[-1.2, 0.4, -1.2, 1.6, 6.5, 2.2]} count={160} frame={f} seed={61} size={0.01} opacity={0.5} fall={0.0002} color="#EFE8DA" />
    </Stage>
  );
};
