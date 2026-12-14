// Tor's room in the tribute quarters, the night of the interviews: bare grey walls, a low bed, a tall
// window full of the Capitol's lights. He stands at the wall, knocks on it with one knuckle, and
// listens.
//
// Slots: tor. Seen from the doorway; shot.set.knocks: the shot seconds his knuckle lands.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Stage, type Cam, type Lens, type V3 } from '../three/Stage';
import { Motes } from '../three/fx';
import { Figure } from '../three/figure/Figure';
import { hash } from '../kit/noise';
import { actAs, camAt, kitFor, lensAt, pulses, setting, type ShotCtx } from './acting';

const W = 4.0;
const D = 3.8;
const H = 3.0;
const WIN = { x: 0.55, w: 1.3, h: 2.3, sill: 0.45 };
const TOR: V3 = [-W / 2 + 0.38, 0, -0.35];

const VIEW: { cam: Cam; lens: Lens } = {
  cam: { pos: [0.75, 1.55, D / 2 + 0.55], look: [-1.25, 1.25, -0.55], fov: 42 },
  lens: { focus: [TOR[0], 1.6, TOR[2]], range: 1.5, bokeh: 2.5, bloom: 1.0, bloomThreshold: 0.7, vignette: 0.8 },
};

/** The city at night through the window: a dark band of towers with lit windows, made once. */
const cityTexture = (() => {
  let tex: THREE.DataTexture | null = null;
  return () => {
    if (tex) return tex;
    const w = 512;
    const h = 384;
    const data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const sky = 10 + (y / h) * 26;
        // Towers: columns of varying height; inside them, a grid of windows, some lit.
        const col = Math.floor(x / 22);
        const top = h * (0.25 + 0.55 * hash(col, 3));
        let r = sky * 0.7;
        let g = sky * 0.75;
        let b = sky;
        if (y < top) {
          r = 14;
          g = 14;
          b = 17;
          const wx = x % 22;
          const wy = y % 9;
          if (wx > 3 && wx < 19 && wy > 2 && wy < 7 && (x % 6) < 4) {
            const lit = hash(Math.floor(x / 6), Math.floor(y / 9), 7);
            if (lit > 0.62) {
              const warm = hash(Math.floor(x / 6), Math.floor(y / 9), 9) > 0.4;
              const v = 120 + lit * 120;
              r = warm ? v : v * 0.8;
              g = warm ? v * 0.86 : v * 0.88;
              b = warm ? v * 0.62 : v;
            }
          }
        }
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = 255;
      }
    tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
})();

/** Cool city light in through the window, throwing the frame's shadow across the floor. */
const WindowLight: React.FC = () => {
  const ref = useRef<THREE.SpotLight>(null);
  useLayoutEffect(() => {
    // Aimed at Tor through the window opening (the ray crosses the glass at x ~0.3, y ~1.55), so the
    // city's light lies across him at the wall and the room stays dark around him.
    ref.current!.target.position.set(TOR[0] + 0.12, 0.9, TOR[2] + 0.15);
    ref.current!.target.updateMatrixWorld();
  });
  return <spotLight ref={ref} position={[WIN.x + 2.05, 2.4, -D / 2 - 2.2]} angle={0.5} penumbra={0.6} intensity={60} distance={12} decay={2} color="#9FB0C6" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />;
};

export const TorRoomScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const cam = camAt(shot.cam, t / dur, VIEW.cam);
  const lens = lensAt(shot.lens, t / dur, VIEW.lens);
  const knockCue = (shot.cues ?? []).find((c) => c.sound === 'knock');
  const k0 = typeof knockCue?.at === 'number' ? knockCue.at : 1.0;
  const knocks = setting<number[]>(shot, 'knocks', [k0 + 0.01, k0 + 0.43]);
  const knock = pulses(t, knocks, 0.05);
  const mats = useMemo(
    () => ({
      wall: new THREE.MeshStandardMaterial({ color: '#3A3C41', roughness: 0.85 }),
      floor: new THREE.MeshStandardMaterial({ color: '#0E0E10', roughness: 0.3, metalness: 0.1 }),
      trim: new THREE.MeshStandardMaterial({ color: '#17171A', roughness: 0.6 }),
      bed: new THREE.MeshStandardMaterial({ color: '#6A6862', roughness: 1 }),
      city: new THREE.MeshBasicMaterial({ map: cityTexture(), toneMapped: false }),
      glass: new THREE.MeshStandardMaterial({ color: '#AAB4BE', roughness: 0.05, transparent: true, opacity: 0.07, depthWrite: false }),
    }),
    [],
  );
  const tor = actAs(
    'tor-ashlar',
    {
      mark: TOR,
      facing: -Math.PI / 2 + 0.25,
      breath: 0.7,
      free: ['armR', 'head'],
      pose: {
        lean: 0.06,
        // His ear turned to the wall, his eyes (if he had them) on nothing.
        head: { pitch: 0.18, yaw: 0.55, roll: -0.22 },
        armR: { fwd: 1.25 + knock * 0.08, out: 0.32, bend: 1.1 - knock * 0.2, twist: 0.4 },
        brows: { lift: -0.45, furrow: 0.4 },
      },
      hold: {},
    },
    (shot.act ?? {}).tor,
    ctx,
  );
  const wl = WIN.x - WIN.w / 2;
  const wr = WIN.x + WIN.w / 2;
  const top = WIN.sill + WIN.h;
  const bz = -D / 2;
  const box = (key: string, pos: V3, size: V3, mat: THREE.Material, cast = true) => (
    <mesh key={key} position={pos} material={mat} castShadow={cast} receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  );
  return (
    <Stage width={width} height={height} background="#060608" fog={{ color: '#0F1115', density: 0.02 }} exposure={1.1} cam={cam} lens={lens} air={{ kind: 'dust', density: 1, seed: 42 }}>
      <hemisphereLight args={['#2A303A', '#070708', 0.25]} />
      <WindowLight />
      {/* Floor, ceiling, and three walls; the back one with its window. */}
      {box('floor', [0, -0.03, 0], [W, 0.06, D], mats.floor, false)}
      {box('ceil', [0, H + 0.05, 0], [W, 0.1, D], mats.wall, false)}
      {box('l', [-W / 2 - 0.06, H / 2, 0], [0.12, H, D], mats.wall)}
      {box('r', [W / 2 + 0.06, H / 2, 0], [0.12, H, D], mats.wall)}
      {box('bl', [(-W / 2 + wl) / 2, H / 2, bz - 0.06], [wl + W / 2, H, 0.12], mats.wall)}
      {box('br', [(wr + W / 2) / 2, H / 2, bz - 0.06], [W / 2 - wr, H, 0.12], mats.wall)}
      {box('bs', [WIN.x, WIN.sill / 2, bz - 0.06], [WIN.w, WIN.sill, 0.12], mats.wall)}
      {box('bt', [WIN.x, (top + H) / 2, bz - 0.06], [WIN.w, H - top, 0.12], mats.wall)}
      {box('mv', [WIN.x, WIN.sill + WIN.h / 2, bz - 0.06], [0.04, WIN.h, 0.08], mats.trim)}
      {box('mh', [WIN.x, WIN.sill + WIN.h * 0.62, bz - 0.06], [WIN.w, 0.04, 0.08], mats.trim)}
      <mesh position={[WIN.x, WIN.sill + WIN.h / 2, bz - 0.06]} material={mats.glass}>
        <planeGeometry args={[WIN.w, WIN.h]} />
      </mesh>
      {/* The city, a long way off beyond the glass. */}
      <mesh position={[WIN.x, 1.2, bz - 6]} material={mats.city}>
        <planeGeometry args={[9, 6.75]} />
      </mesh>
      {/* The bed, low, made and not slept in. */}
      {box('bed', [W / 2 - 0.55, 0.22, -0.35], [0.95, 0.44, 2.0], mats.bed)}
      {box('bedframe', [W / 2 - 0.55, 0.08, -0.35], [1.0, 0.16, 2.05], mats.trim)}
      <Figure who="tor-ashlar" at={tor.mark} facing={tor.facing} pose={tor.pose} breath={tor.breath} free={tor.free} hold={tor.hold} {...kitFor(ctx, 'tor-ashlar')} glow={0.15} />
      <Motes box={[-1.8, 0.3, -1.6, 1.8, 2.8, 1.6]} count={70} frame={f} seed={71} size={0.006} opacity={0.35} fall={0.0002} color="#C9D2DE" />
    </Stage>
  );
};
