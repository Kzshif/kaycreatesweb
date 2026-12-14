// The Gamemakers' glass room during training: the model of the arena on its table, no pins in it
// yet, and half of it under a cloth. Severa Lusk's hand comes into the light with her stylus and
// clicks it three times over the terraces. Seen from straight above.
//
// Slots: severa. Views: 'top' (the default).
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Stage, type Cam, type Lens } from '../three/Stage';
import { Sky } from '../three/env';
import { Motes } from '../three/fx';
import { Figure } from '../three/figure/Figure';
import { CapitolRoom, modelTop, ROOM } from '../three/sets/Capitol';
import { atIn } from '../files/timing';
import { MODEL_MARGIN, STAIR } from '../three/sets/Quarry';
import { hash } from '../kit/noise';
import { actAs, camAt, kitFor, lensAt, pulses, setting, type ShotCtx } from './acting';

// Before the Games the water stands where it will on the first morning.
const WATER = 4;
const HX = (STAIR.halfX + MODEL_MARGIN) * ROOM.scale + 0.004;
const HZ = (STAIR.halfZ + MODEL_MARGIN) * ROOM.scale + 0.004;

const VIEWS: Record<string, { cam: Cam; to?: Cam; lens: Lens }> = {
  top: {
    cam: { pos: [0.03, 2.5, 0.16], look: [0.0, modelTop() - 0.05, -0.02], fov: 46, roll: 0 },
    to: { pos: [0.03, 2.42, 0.15], look: [0.0, modelTop() - 0.05, -0.02], fov: 46, roll: 0.05 },
    lens: { focus: [0.08, modelTop() + 0.05, 0.12], range: 0.5, bokeh: 3, bloom: 0.8, vignette: 0.75 },
  },
};

/** A linen cloth thrown over the +x half of the model: it sags into the bowl and hangs over the sides. */
const Cloth: React.FC = () => {
  const geo = useMemo(() => {
    const x0 = -0.015;
    const x1 = HX + 0.13;
    const z0 = -HZ - 0.13;
    const z1 = HZ + 0.13;
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 48, 64);
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    const top = modelTop();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const over = Math.max(0, x - HX, Math.abs(z) - HZ); // beyond the rim: hangs down the plinth
      const u = Math.min(1, Math.max(0, x / HX));
      const v = Math.min(1, Math.max(0, (z + HZ) / (2 * HZ)));
      const sag = 0.045 * Math.sin(Math.PI * Math.pow(u, 0.8)) * Math.sin(Math.PI * v);
      const folds = 0.004 * Math.sin(x * 41 + z * 13) + 0.003 * Math.sin(z * 57 - x * 9) + 0.002 * (hash(Math.round(x * 300), Math.round(z * 300)) - 0.5);
      // The cut edge in the middle of the model lies a little ruffled, lifted off the rim.
      const edge = x < 0.02 ? 0.006 * Math.sin(z * 90) : 0;
      p.setY(i, top + 0.008 - sag + folds + edge - over * 2.4);
      if (over > 0) {
        // Push the hanging part out a touch so it drapes clear of the plinth walls.
        const dx = x > HX ? 0.012 : 0;
        const dz = Math.abs(z) > HZ ? Math.sign(z) * 0.012 : 0;
        p.setX(i, x + dx);
        p.setZ(i, z + dz);
      }
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#BDB6A5', roughness: 1, side: THREE.DoubleSide }), []);
  return <mesh geometry={geo} material={mat} castShadow receiveShadow />;
};

export const GlassScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const view = VIEWS[setting<string>(shot, 'view', 'top')] ?? VIEWS.top;
  const cam = camAt(shot.cam ?? (view.to ? { from: view.cam, to: view.to } : undefined), t / dur, view.cam);
  const lens = lensAt(shot.lens, t / dur, view.lens);
  const clicks = (shot.cues ?? []).filter((c) => c.sound === 'stylus').map((c) => atIn(c.at, ctx.lines, dur));
  const click = pulses(t, clicks, 0.05);
  // She reaches in over the table from the near side, the stylus raised over the bare terraces.
  const reach = Math.min(1, Math.max(0, (t - 0.1) / 0.45));
  const severa = actAs(
    'severa-lusk',
    {
      // Her right hand lands ~0.18 m to her right (+x): from here the stylus is over the bare terraces,
      // just left of the cloth, and inside the narrow top-down frame.
      mark: [-0.25, 0, ROOM.table.d / 2 + 0.28],
      facing: Math.PI,
      breath: 0.6,
      free: ['armR'],
      pose: {
        lean: 0.3,
        head: { pitch: 0.45, roll: 0.12 },
        armR: { fwd: 0.9 + reach * 0.45 - click * 0.1, out: 0.16, bend: 0.75 - reach * 0.35 + click * 0.12, twist: 0.3 },
      },
      hold: { R: 'stylus' },
    },
    (shot.act ?? {}).severa,
    ctx,
  );
  return (
    <Stage width={width} height={height} background="#09090B" fog={{ color: '#2C2A26', density: 0.002 }} exposure={1.0} cam={cam} lens={lens} air={{ kind: 'dust', density: 0.5, opacity: 0.3, seed: 34 }}>
      <Sky horizon="#2C2A26" zenith="#060608" ground="#0A0A0C" glow="#4A463B" glowDir={[0, -0.02, -1]} glowSize={0.5} env={0.5} />
      <hemisphereLight args={['#2A2A30', '#08080A', 0.14]} />
      <directionalLight position={[0.5, 2.5, -10]} intensity={0.8} color="#9EA5AD" />
      <CapitolRoom frame={f} waterBelow={WATER} pins={[]} lamp={15} />
      <Cloth />
      <Figure who="severa-lusk" at={severa.mark} facing={severa.facing} pose={severa.pose} breath={severa.breath} hold={severa.hold} free={severa.free} {...kitFor(ctx, 'severa-lusk')} glow={0.2} />
      <Motes box={[-0.8, 1.1, -0.7, 0.8, 2.2, 0.7]} count={90} frame={f} size={0.003} opacity={0.45} fall={0.0004} color="#E9E1CF" />
    </Stage>
  );
};
