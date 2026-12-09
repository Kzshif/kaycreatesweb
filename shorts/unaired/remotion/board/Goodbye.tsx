// Still 3: the goodbye room. Margit holds out the brass pump key on its cord; Tally has sworn she
// would never touch it. Close on Tally: brows up and drawn together, head bowed toward the key,
// both hands kept down. Margit stays off frame but for her arm.
import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage, type Cam, type Lens } from '../three/Stage';
import type { Limb } from '../three/figure/rig';
import { Figure } from '../three/figure/Figure';
import { LightShaft, Motes } from '../three/fx';
import { Sky } from '../three/env';
import { GoodbyeRoom } from '../three/sets/Room';
import { TurbineRidge } from '../three/sets/District5';
import { mountains } from '../three/terrain';
import * as THREE from 'three';

const ridgeGeo = mountains({ inner: 120, outer: 420, peak: 46, seed: 51, cell: 14 });
const ridgeMat = new THREE.MeshStandardMaterial({ color: '#3C3D42', roughness: 1, flatShading: true });
const turbineMat = new THREE.MeshStandardMaterial({ color: '#8E9096', roughness: 0.6 });
const beacon = new THREE.MeshBasicMaterial({ color: '#F4D03F', toneMapped: false });

/** `offer` sets Margit's offering arm: higher for the close-up, lower in a wide shot so it never crosses Tally's throat. */
export const Goodbye: React.FC<{ cam?: Cam; lens?: Lens; offer?: Limb; brows?: Record<string, number>; at?: [number, number, number]; facing?: number; brass?: boolean; children?: React.ReactNode }> = ({ cam, lens, offer, brows, at, facing, brass, children }) => {
  const { width, height } = useVideoConfig();
  const f = useCurrentFrame();
  const settle = Math.min(1, f / 60);
  return (
    <Stage
      width={width}
      height={height}
      background="#2B2D31"
      fog={{ color: '#7E8187', density: 0.0035 }}
      exposure={1.05}
      // Slightly above her eye line, so she reads small; the key hangs against the dark wall under the sill.
      cam={cam ?? { pos: [-0.2, 1.39 - settle * 0.01, 0.96 - settle * 0.06], look: [0.08, 1.25, -0.8], fov: 28 }}
      lens={lens ?? { focus: [0.03, 1.36, -0.74], range: 0.5, bokeh: 4.5, bloom: 0.8, bloomThreshold: 0.8, vignette: 0.7 }}
    >
      <Sky horizon="#A7ABB2" zenith="#454A54" ground="#1A1A1D" glow="#D8CDB6" glowDir={[0.3, 0.12, -1]} glowSize={0.45} env={0.45} />
      {/* Dawn through the window behind her: a cool key from outside, cutting the window onto the floor. */}
      <directionalLight
        position={[1.2, 4.2, -7.5]}
        intensity={3.2}
        color="#DDE1E8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-camera-far={20}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {/* A low warm lamp on the couch side: just enough to model a face. */}
      <pointLight position={[1.6, 1.7, 0.9]} intensity={2.2} distance={6} decay={2} color="#E3D4B6" />
      <GoodbyeRoom
        win={{ x: 0.25, w: 1.4, h: 2.3, sill: 0.85 }}
        outside={
          <group>
            <mesh geometry={ridgeGeo} material={ridgeMat} />
            <TurbineRidge from={[-70, 14, -150]} to={[80, 18, -165]} count={7} h={34} frame={f} mat={turbineMat} light={beacon} />
          </group>
        }
      />
      <Figure
        who="tally-brenn"
        at={[0, 0, -0.9]}
        facing={0.22}
        without={['key']}
        breath={1.7}
        pose={{
          head: { pitch: 0.16, yaw: 0.2, roll: 0.1 },
          shoulders: { raise: 0.01, fwd: 0.006 },
          brows: brows ?? { inner: 1.15, outer: -0.35, lift: 0.2, furrow: 0.15, asym: 0.06 },
          // Both hands stay down: she said she would never touch it.
          armL: { fwd: 0.1, out: 0.05, bend: 0.3 },
          armR: { fwd: 0.04, bend: 0.2 },
        }}
        glow={0.2}
        line={0.6}
      />
      <Figure
        who="margit-brenn"
        at={at ?? [0.6, 0, -0.1]}
        facing={facing ?? -2.5}
        line={0.6}
        free={['armL']}
        hold={{ L: 'key' }}
        holdYaw={2.27}
        brass={brass}
        pose={{ armL: offer ?? { fwd: 1.25, out: 0.05, bend: 0.55 }, head: { pitch: 0.2 }, brows: { inner: 0.2, outer: -0.45, lift: -0.1 } }}
        glow={0.12}
      />
      <LightShaft from={[1.2, 4.2, -7.5]} to={[-0.1, 0, 0.4]} radius={1.05} opacity={0.09} />
      <Motes box={[-0.6, 0.4, -2.2, 1.4, 2.8, 0.4]} count={220} frame={f} size={0.012} opacity={0.5} fall={0.0015} />
      {children}
    </Stage>
  );
};
