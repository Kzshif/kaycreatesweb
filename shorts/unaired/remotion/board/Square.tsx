// Still 2: District 5 at dawn, the reaping, from the broadcast camera on the stage: the pens of
// children looking up at us, oldest at the front, the families behind them, and the turbines on the
// ridge beyond, fading into the fog. At the right of the back row, half in the fog, a hooded figure
// knots a thread without looking at it. Never centred (bible: the Archivist).
import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { Stage, type Cam, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { FogBank, Motes } from '../three/fx';
import { mountains } from '../three/terrain';
import { TurbineRidge } from '../three/sets/District5';
import { ReapingSquare, SQUARE, penZ, squareCrowd } from '../three/sets/Square';
import { Crowd } from '../three/figure/Crowd';
import { Figure } from '../three/figure/Figure';
import { Finish } from '../kit/finish';

// The far layer is painted, not fogged: flat tones a step darker than the sky, so the ridge and its
// turbines stay readable through fog that swallows everything else past the square.
const far = {
  ridge: mountains({ inner: 170, outer: 560, peak: 80, seed: 52, cell: 18 }),
  ridgeMat: new THREE.MeshBasicMaterial({ color: '#8E949C', fog: false }),
  turbine: new THREE.MeshBasicMaterial({ color: '#868C94', fog: false }),
  beacon: new THREE.MeshBasicMaterial({ color: '#F4D03F', fog: false, toneMapped: false }),
};

/** Hero marks: who stands where, so the crowd can leave them room. */
const MARK = {
  tally: [-2.45, 0, penZ(16) + 0.6] as V3,
  margit: [-1.2, 0, SQUARE.onlookers - 0.2] as V3,
  nim: [-0.62, 0, SQUARE.onlookers - 0.25] as V3,
  archivist: [-7.6, 0, SQUARE.onlookers + 4.1] as V3,
};
const near = (p: { at: V3 }, m: V3, r: number) => Math.hypot(p.at[0] - m[0], p.at[2] - m[2]) < r;
// The families leave a gap in front of the hooded figure without seeming to notice they do.
const lane = (p: { at: V3 }) => p.at[2] > SQUARE.onlookers && Math.abs(p.at[0] - MARK.archivist[0]) < 0.85;
const PEOPLE = squareCrowd({ skip: (p) => near(p, MARK.tally, 0.6) || near(p, MARK.margit, 0.6) || near(p, MARK.nim, 0.5) || near(p, MARK.archivist, 0.9) || lane(p) });

export const SquareStill: React.FC<{ cam?: Cam }> = ({ cam }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const drift = f / 300;
  return (
    <Finish grain={0.085} vignette={0.5}>
      <Stage
        width={width}
        height={height}
        background="#8D939B"
        fog={{ color: '#9A9FA6', density: 0.021 }}
        exposure={1.0}
        cam={cam ?? { pos: [-2.2 - drift, 3.4, -15.5], look: [-4 - drift, 1.2, 10], fov: 40 }}
        lens={{ focus: [-2.4, 1.5, -7], range: 22, bokeh: 1.6, bloom: 0.55, bloomThreshold: 0.86, vignette: 0.55 }}
      >
        <Sky horizon="#A3A8AF" zenith="#4E5560" ground="#2B2C2F" glow="#DCC9A4" glowDir={[0.5, 0.07, -1]} glowSize={0.5} env={0.65} />
        {/* Dawn behind the Justice Building: low, warm, throwing the square's shadows toward us. */}
        <directionalLight
          position={[55, 20, -105]}
          intensity={1.9}
          color="#E8D7B6"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-45}
          shadow-camera-right={45}
          shadow-camera-top={45}
          shadow-camera-bottom={-45}
          shadow-camera-far={300}
          shadow-bias={-0.0005}
          shadow-normalBias={0.05}
        />
        <group>
          <mesh geometry={far.ridge} material={far.ridgeMat} />
          <TurbineRidge from={[-150, 0, -235]} to={[170, 0, -250]} count={10} h={50} frame={f} mat={far.turbine} light={far.beacon} seed={9} />
          <TurbineRidge from={[-140, 0, 245]} to={[120, 0, 232]} count={9} h={50} frame={f} mat={far.turbine} light={far.beacon} seed={4} />
        </group>
        <ReapingSquare />
        <Crowd people={PEOPLE.kids} glow={0.1} seed={21} />
        <Crowd people={PEOPLE.families} glow={0.08} seed={22} />
        <Crowd people={PEOPLE.keepers} glow={0.16} seed={23} />
        {/* Tally in the sixteens, at the aisle end of the front row, counting: two fingers tap her thigh. */}
        <Figure
          who="tally-brenn"
          at={MARK.tally}
          facing={Math.PI}
          breath={1.4}
          pose={{ head: { pitch: 0.1 }, armR: { fwd: 0.05, out: 0.02, bend: 0.12 + 0.08 * Math.max(0, Math.sin(f * 0.9)) } }}
          glow={0.2}
        />
        {/* Nim, too young for the pens, holds her mother's hand at the rope. */}
        <Figure who="margit-brenn" at={MARK.margit} facing={Math.PI} free={['armL']} pose={{ armL: { fwd: 0.05, out: 0.12, bend: 0.1 } }} glow={0.14} />
        <Figure who="nim-brenn@8" at={MARK.nim} facing={Math.PI + 0.1} pose={{ armR: { fwd: 0.1, out: 0.35, bend: 0.1 }, head: { pitch: -0.12 } }} glow={0.16} />
        {/* The back row: knotting a thread, eyes (had it any) on the stage. */}
        <Figure
          who="archivist"
          at={MARK.archivist}
          facing={Math.PI - 0.25}
          cord={{ district: '8', knots: 1 }}
          hold={{ L: 'thread' }}
          pose={{ head: { pitch: 0.05, yaw: 0.25 }, armL: { fwd: 0.55, out: 0.05, bend: 1.55, twist: 1.2 }, armR: { fwd: 0.5, out: 0.05, bend: 1.6, twist: 1.25 } }}
          glow={0.06}
        />
        {/* Fog lying in the square in sheets, thicker toward the stage. */}
        <FogBank at={[-6, 2.2, 6]} size={[44, 5]} opacity={0.16} seed={3} frame={f} color="#9198A0" />
        <FogBank at={[0, 3.2, -6]} size={[60, 8]} opacity={0.22} seed={5} frame={f} color="#959BA3" />
        <FogBank at={[-12, 1.8, 18]} size={[16, 4]} opacity={0.2} seed={8} frame={f} color="#8F959D" />
        <Motes box={[-18, 0.5, 12, 4, 6, 24]} count={260} frame={f} size={0.03} opacity={0.35} fall={0.002} />
      </Stage>
    </Finish>
  );
};
