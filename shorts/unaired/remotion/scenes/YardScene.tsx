// The training yard, TY23. By day, light falls through the grating in bars and the tributes keep to
// themselves: each to a wall, a corner, a block. By night, moonlight through the same slats, and two
// of them on the long block in the middle.
//
// Slots: tally, tor, ivo, cameo, ansel, merle, davin, wynn, hollis. Views (shot.set.view): 'block',
// 'across', 'high', 'pillar', 'bench', 'merle', 'davin', 'corner', 'steps', 'hollis' (day); 'night', 'knot',
// 'night2' (night). shot.set.time: 'day' (default) or 'night'. Other settings: settleAt (Davin stops
// shaking), chalkAt (Tor's red chalk line snapped across his block; below 0, already there), keyInHand
// (Tally's father's key off its cord and in her right hand).
import React from 'react';
import { Stage, type Cam, type Lens, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { Motes } from '../three/fx';
import { Figure, type FigureProps } from '../three/figure/Figure';
import { Crowd, districtTops, type Extra, type Wear } from '../three/figure/Crowd';
import { ARMS_FOLDED, BOOK } from '../three/figure/looks';
import type { Pose } from '../three/figure/rig';
import { BENCH, BLOCKS, PILLAR, mirrorX, stepAt, Yard, YARD } from '../three/sets/Yard';
import { actAs, camAt, kitFor, lensAt, pulses, setting, type Actor, type ShotCtx } from './acting';
import { atIn } from '../files/timing';

const b1 = BLOCKS.b1.at;
const b2 = BLOCKS.b2.at;

// Where everyone is by day. Tor kneels at his block; Tally crouches across it from him.
const TOR: V3 = [b1[0] - 0.12, 0, b1[2] - 0.78];
const TALLY_BLOCK: V3 = [b1[0] + 0.28, 0, b1[2] + 0.74];
const CAMEO: V3 = [mirrorX - 0.36, 0, PILLAR.z + 0.04];
const ANSEL: V3 = [BENCH.x + 0.1, 0, BENCH.z + 0.36];
const DAVIN: V3 = [1.0, 0, -4.18];
const MERLE: V3 = [1.56, 0, -3.92];
const WYNN: V3 = [6.3, 0, -4.32];
const IVO_STEPS: V3 = (() => {
  const s = stepAt(2);
  return [s[0] + 0.1, 0.3, s[2]];
})();
const TALLY_EDGE: V3 = [-4.22, 0, 1.52];
// Sat on the floor against the back wall at Davin's left, shoulder to shoulder with him.
const TALLY_WALL: V3 = [DAVIN[0] + 0.46, 0, DAVIN[2] + 0.03];
// Beside her and half a step back, both looking out over the yard (v1 had him over her shoulder, and
// on a phone his face was a blur behind hers).
const HOLLIS: V3 = [TALLY_EDGE[0] - 0.3, 0, TALLY_EDGE[2] + 0.34];
// By night, on the long block: Tally at its left end, Ivo a little apart from her.
const SEAT_T: V3 = [b2[0] - 0.42, 0, b2[2] + 0.46];
const SEAT_I: V3 = [b2[0] + 0.36, 0, b2[2] + 0.48];
// Where the knot sits on Tally's offered wrist in the knot close-up (rig.solve of her offer pose below).
const KNOT: V3 = [2.01, 0.667, 3.302];

const yawTo = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2]);

/** Light down through the slats: steep, a little from the front and the right. */
const SUN: V3 = [0.3, 1, 0.42];
const MOON: V3 = [-0.36, 1, -0.3];

type View = { cam: Cam; to?: Cam; lens: Lens; who: string[]; extras?: boolean };

const VIEWS: Record<string, View> = {
  // A 9:16 frame is narrow: at fov 30 it sees only ~0.3 m across per metre of distance. Every view
  // stands back far enough to hold its subject whole, and nobody stands between the lens and them.
  // Three-quarter front on Tor from his right, over the near corner of his block, creeping in.
  block: {
    cam: { pos: [b1[0] - 1.78, 1.05, b1[2] + 1.09], look: [TOR[0], 0.95, TOR[2] + 0.23], fov: 30 },
    to: { pos: [b1[0] - 1.58, 1.03, b1[2] + 0.89], look: [TOR[0], 0.95, TOR[2] + 0.25], fov: 28 },
    lens: { focus: [TOR[0] + 0.02, 1.08, TOR[2] + 0.18], range: 0.8, bokeh: 3.5, bloom: 0.7, vignette: 0.7 },
    who: ['tor', 'tally', 'cameo', 'ansel'],
    extras: true,
  },
  // The reverse: Tally crouched across the block from him, from her front-right, the block's top edge
  // low in the frame. Tor is well out of it, some seventy degrees off the lens's axis.
  across: {
    cam: { pos: [TALLY_BLOCK[0] + 0.54, 1.02, TALLY_BLOCK[2] - 1.49], look: [TALLY_BLOCK[0] - 0.02, 0.98, TALLY_BLOCK[2] - 0.1], fov: 30 },
    to: { pos: [TALLY_BLOCK[0] + 0.5, 1.01, TALLY_BLOCK[2] - 1.36], look: [TALLY_BLOCK[0] - 0.02, 0.98, TALLY_BLOCK[2] - 0.1], fov: 29 },
    lens: { focus: [TALLY_BLOCK[0], 1.0, TALLY_BLOCK[2] - 0.1], range: 0.6, bokeh: 3.5, bloom: 0.7, vignette: 0.7 },
    who: ['tally'],
    extras: true,
  },
  // High on the wall in the front corner, tracking slowly along it: the whole pit.
  high: {
    cam: { pos: [6.2, 5.35, 4.45], look: [-0.9, 0.2, -1.0], fov: 60 },
    to: { pos: [4.0, 5.35, 4.6], look: [-1.6, 0.2, -1.0], fov: 60 },
    lens: { bloom: 0.6, vignette: 0.75 },
    who: ['tor', 'tally', 'cameo', 'ansel', 'merle', 'davin', 'wynn', 'ivo'],
    extras: true,
  },
  // From behind Cameo's shoulder onto the mirror face, framed on her reflection: sharp in the stone in the
  // middle of the frame, and herself only a soft edge of hair and shoulder at the left. (Framed between
  // the two, her long hair seen from behind filled the frame as a pale slab.)
  pillar: {
    cam: { pos: [CAMEO[0] - 2.09, 1.5, CAMEO[2] + 1.73], look: [2 * mirrorX - CAMEO[0], 1.34, CAMEO[2]], fov: 30 },
    lens: { focus: [2 * mirrorX - CAMEO[0], 1.55, CAMEO[2]], range: 0.7, bokeh: 3, bloom: 0.8, vignette: 0.75 },
    who: ['cameo'],
  },
  // Three-quarter front from his left: the blade and stone in his lap, his face above them; a slow push.
  bench: {
    // He leans over the blade, so his head is ~0.3 m forward of his seat: aim between head and hands.
    cam: { pos: [ANSEL[0] + 1.49, 1.1, ANSEL[2] + 2.47], look: [ANSEL[0], 0.95, ANSEL[2] + 0.34], fov: 30 },
    to: { pos: [ANSEL[0] + 1.26, 1.07, ANSEL[2] + 2.14], look: [ANSEL[0], 0.95, ANSEL[2] + 0.34], fov: 28 },
    lens: { focus: [ANSEL[0] + 0.05, 0.8, ANSEL[2] + 0.26], range: 0.8, bokeh: 3.5, bloom: 0.7, vignette: 0.7 },
    who: ['ansel'],
  },
  // At their height, still, far enough back to hold the two of them: Merle kneeling, Davin hugging his knees.
  merle: {
    cam: { pos: [DAVIN[0] + 0.4, 0.85, DAVIN[2] + 2.73], look: [DAVIN[0] + 0.3, 0.6, DAVIN[2] + 0.13], fov: 36 },
    lens: { focus: [DAVIN[0] + 0.28, 0.6, DAVIN[2] + 0.13], range: 1.0, bokeh: 3, bloom: 0.7, vignette: 0.7 },
    who: ['merle', 'davin'],
  },
  // At their height and square to the wall: the two District 5 kids side by side, both faces to us.
  davin: {
    cam: { pos: [DAVIN[0] + 0.23, 0.98, DAVIN[2] + 2.6], look: [DAVIN[0] + 0.23, 0.8, DAVIN[2] + 0.1], fov: 36 },
    to: { pos: [DAVIN[0] + 0.23, 0.96, DAVIN[2] + 2.36], look: [DAVIN[0] + 0.23, 0.8, DAVIN[2] + 0.1], fov: 35 },
    lens: { focus: [DAVIN[0] + 0.23, 0.85, DAVIN[2] + 0.12], range: 1.0, bokeh: 3, bloom: 0.7, vignette: 0.7 },
    who: ['tally', 'davin'],
  },
  // Low, from across the corner: she is small in it, the two walls rising over her.
  corner: {
    cam: { pos: [WYNN[0] - 2.25, 0.5, WYNN[2] + 2.05], look: [WYNN[0] + 0.12, 1.15, WYNN[2] - 0.12], fov: 44 },
    lens: { focus: [WYNN[0], 0.6, WYNN[2]], range: 1.2, bokeh: 2.5, bloom: 0.6, vignette: 0.75 },
    who: ['wynn'],
  },
  // Front-left of him, out in the yard: his hands at work on the thread, then a drift up to his face.
  steps: {
    cam: { pos: [IVO_STEPS[0] + 1.81, 1.15, IVO_STEPS[2] + 0.7], look: [IVO_STEPS[0] + 0.06, 1.15, IVO_STEPS[2]], fov: 30 },
    to: { pos: [IVO_STEPS[0] + 1.61, 1.18, IVO_STEPS[2] + 0.62], look: [IVO_STEPS[0] + 0.05, 1.25, IVO_STEPS[2]], fov: 28 },
    lens: { focus: [IVO_STEPS[0] + 0.06, 1.1, IVO_STEPS[2]], range: 0.8, bokeh: 3.5, bloom: 0.7, vignette: 0.7 },
    who: ['ivo'],
  },
  // From the yard, three-quarter front on the two of them side by side: Hollis speaking, Tally beside
  // him, both faces whole and apart. The lens sits square to the line between them.
  hollis: {
    cam: { pos: [-2.12, 1.45, 3.67], look: [-4.37, 1.32, 1.69], fov: 36 },
    to: { pos: [-2.3, 1.45, 3.5], look: [-4.37, 1.33, 1.69], fov: 35 },
    lens: { focus: [-4.37, 1.4, 1.69], range: 1.0, bokeh: 3, bloom: 0.7, vignette: 0.7 },
    who: ['hollis', 'tally', 'tor'],
  },
  // Night: three-quarter front from Ivo's end of the block, some 33 degrees off their front, so the two
  // of them sit side by side in the frame with the dark between them (v1 was 60 degrees off, and he hid
  // half of her).
  night: {
    cam: { pos: [b2[0] + 1.77, 1.1, b2[2] + 3.24], look: [b2[0] - 0.19, 0.9, b2[2] + 0.47], fov: 40 },
    to: { pos: [b2[0] + 1.74, 1.095, b2[2] + 3.19], look: [b2[0] - 0.19, 0.9, b2[2] + 0.47], fov: 38.5 },
    lens: { focus: [b2[0] + 0.2, 0.95, b2[2] + 0.5], range: 1.0, bokeh: 3, bloom: 0.9, bloomThreshold: 0.7, vignette: 0.8 },
    who: ['tally', 'ivo'],
  },
  // Close on the hands: her offered wrist, his two hands at it, the knot pulled tight in the frame's middle.
  knot: {
    // Close and from above the knee line, so the frame holds hands, wrists and thread and no head is cut.
    cam: { pos: [KNOT[0] - 0.16, KNOT[1] + 0.52, KNOT[2] + 0.55], look: [KNOT[0], KNOT[1] + 0.02, KNOT[2]], fov: 32 },
    lens: { focus: KNOT, range: 0.25, bokeh: 5, bloom: 1.0, bloomThreshold: 0.7, vignette: 0.8 },
    who: ['tally', 'ivo'],
  },
  // After the knot: straight on, the two of them turned toward each other across the gap, her on the
  // left and him on the right, both faces in three-quarter. Nobody in front of anybody.
  night2: {
    cam: { pos: [b2[0] - 0.03, 1.1, b2[2] + 4.37], look: [b2[0] - 0.03, 0.86, b2[2] + 0.47], fov: 38 },
    to: { pos: [b2[0] - 0.03, 1.08, b2[2] + 4.0], look: [b2[0] - 0.03, 0.86, b2[2] + 0.47], fov: 37 },
    lens: { focus: [b2[0] - 0.03, 1.0, b2[2] + 0.5], range: 1.2, bokeh: 3, bloom: 0.9, bloomThreshold: 0.7, vignette: 0.8 },
    who: ['tally', 'ivo'],
  },
};

// Sitting on a seat about knee height: thighs forward, shins down.
const SIT: Pose = { legL: { fwd: 1.42, out: 0.08, bend: 1.45 }, legR: { fwd: 1.42, out: 0.08, bend: 1.45 } };

/**
 * The other sixteen tributes, keeping to the walls: the roster's sixteen who are not drawn as leads in
 * this file (bible/roster23.csv), at their own heights, in their district's colour (muted, so the leads
 * stay the only saturated ones), with the hair the roster gives them. The five drawn in full in File 005
 * keep that file's skin and hair. Seeded, so each stands in the same place in every shot.
 */
const TRIBUTES: (Wear & { heightCm: number; d: string })[] = [
  { d: '1', heightCm: 174, style: 'crop', skin: BOOK['orrin-lune'].palette.skin, hair: BOOK['orrin-lune'].palette.hair }, // Orrin Lune
  { d: '2', heightCm: 170, style: 'bun', skin: BOOK['petra-holm'].palette.skin, hair: BOOK['petra-holm'].palette.hair, sleeves: 'short' }, // Petra Holm
  { d: '3', heightCm: 160, style: 'bun', skin: BOOK['ada-rook'].palette.skin, hair: BOOK['ada-rook'].palette.hair }, // Ada Rook
  { d: '3', heightCm: 152, style: 'crop', skin: '#E8BF9F', hair: '#5E3F2A' }, // Fenn Ohlin
  { d: '4', heightCm: 165, style: 'long', skin: '#C49A6C', hair: '#3A281C' }, // Maren Holt
  { d: '4', heightCm: 180, style: 'crop', skin: BOOK['skerry-dunn'].palette.skin, hair: BOOK['skerry-dunn'].palette.hair }, // Skerry Dunn
  { d: '6', heightCm: 159, style: 'long', skin: BOOK['lina-spur'].palette.skin, hair: BOOK['lina-spur'].palette.hair }, // Lina Spur
  { d: '6', heightCm: 160, style: 'bare', skin: '#6A4230', hair: '#17130F' }, // Rollo Brask
  { d: '7', heightCm: 155, style: 'bun', skin: '#D9A982', hair: '#74391F' }, // Briony Fell
  { d: '8', heightCm: 163, style: 'crop', skin: '#8E5C3B', hair: '#4A3F52' }, // Odile Mire (her headscarf)
  { d: '9', heightCm: 166, style: 'long', skin: '#E8BF9F', hair: '#D2B06A', sleeves: 'short' }, // Sorrel Gant
  { d: '9', heightCm: 145, style: 'crop', skin: '#B27E55', hair: '#2A1D14' }, // Hob Tiller
  { d: '10', heightCm: 170, style: 'crop', skin: '#C49A6C', hair: '#3A281C' }, // Abe Crowe
  { d: '11', heightCm: 152, style: 'long', skin: '#4B2F22', hair: '#17130F' }, // Lettie Marsh
  { d: '11', heightCm: 182, style: 'crop', skin: '#D9A982', hair: '#5E3F2A' }, // Rufus Hale
  { d: '12', heightCm: 168, style: 'crop', skin: '#F2D7C2', hair: '#17130F' }, // Cole Pritchard
];
const EXTRAS: Extra[] = (() => {
  const spots: [number, number, number, boolean][] = [
    // x, z, facing, sitting against the wall
    [-5.7, -1.1, Math.PI / 2, false],
    [-6.0, -0.4, Math.PI / 2 + 0.4, false],
    [-2.5, -4.25, 0, true],
    [-1.7, -4.3, 0.2, false],
    [2.9, -4.25, -0.3, false],
    [3.5, -4.3, 0.1, true],
    [6.2, 0.6, -Math.PI / 2, false],
    [6.3, 1.5, -Math.PI / 2 - 0.3, false],
    [6.15, 3.5, -Math.PI / 2 + 0.5, true],
    [4.7, 4.25, Math.PI, false],
    [-3.1, 4.3, Math.PI + 0.2, false],
    [-2.3, 4.35, Math.PI - 0.3, true],
    [2.9, 0.3, -Math.PI / 2 + 0.2, false],
    [-0.4, -1.3, 0.8, false],
    [-6.2, 4.5, Math.PI * 0.75, true],
    [0.6, 4.3, Math.PI, false],
  ];
  return spots.map(([x, z, facing, sits], i) => {
    const { d, heightCm, ...wear } = TRIBUTES[i];
    return {
      at: [x, 0, z] as V3,
      facing,
      heightCm,
      shade: 0.12 + ((i * 7) % 5) * 0.04,
      wear: { ...wear, top: districtTops([d])[0] },
      pose: sits
        ? { lean: -0.12, legL: { fwd: 1.45, out: 0.15, bend: 1.35 }, legR: { fwd: 1.45, out: 0.12, bend: 1.3 }, armL: { fwd: 0.9, bend: 0.9 }, armR: { fwd: 0.9, bend: 0.9 } }
        : i % 3 === 0
          ? ARMS_FOLDED
          : { side: ((i % 4) - 1.5) * 0.03, head: { pitch: 0.12 } },
      id: 300 + i,
    };
  });
})();

/** Red chalk snapped across the top of Tor's block, and the puff of chalk the cord throws up. */
const ChalkLine: React.FC<{ since: number }> = ({ since }) => {
  const b = BLOCKS.b1;
  const puff = Math.max(0, 1 - since / 0.6);
  return (
    <group position={[b.at[0], b.size[1], b.at[2] + 0.12]}>
      <mesh position={[0, 0.0009, 0]}>
        <boxGeometry args={[b.size[0] * 0.985, 0.0016, 0.007]} />
        <meshStandardMaterial color="#B2452F" roughness={0.95} emissive="#5A1A10" emissiveIntensity={0.25} />
      </mesh>
      {puff > 0 ? (
        <mesh position={[0, 0.012 + (1 - puff) * 0.05, 0]}>
          <boxGeometry args={[b.size[0] * 0.95, 0.03 + (1 - puff) * 0.05, 0.02 + (1 - puff) * 0.05]} />
          <meshBasicMaterial color="#C98A72" transparent opacity={0.32 * puff} depthWrite={false} />
        </mesh>
      ) : null}
    </group>
  );
};

export const YardScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const viewKey = setting<string>(shot, 'view', 'high');
  const view = VIEWS[viewKey] ?? VIEWS.high;
  const night = setting<string>(shot, 'time', 'day') === 'night';
  const cam = camAt(shot.cam ?? (view.to ? { from: view.cam, to: view.to } : undefined), t / dur, view.cam);
  const lens = lensAt(shot.lens, t / dur, view.lens);
  const keys = shot.act ?? {};
  // Cue times may be keyed to a line ('l05.end+0.15'): read them the way the mixer does.
  const cues = (shot.cues ?? []).map((c) => atIn(c.at, ctx.lines, dur));
  // Tor's chalk line: when it is snapped across his block (below 0: snapped before the shot).
  const chalkRaw = setting<string | number | null>(shot, 'chalkAt', null);
  const chalkAt = chalkRaw === null ? null : typeof chalkRaw === 'number' && chalkRaw < 0 ? -1 : atIn(chalkRaw, ctx.lines, dur);

  // ---------------------------------------------------------------- the cast, by day and by night
  const actors: Record<string, { who: string; a: Actor; extra?: Partial<FigureProps> }> = {};
  if (!night) {
    // Tor kneels, his ear tipped to the stone. One knuckle knocks, then he listens.
    // His knuckle on the stone, and the same hand plucking the chalk line.
    const knock = pulses(t, [...(cues.length ? [cues[0] + 0.02] : [0.15]), ...(chalkAt !== null && chalkAt >= 0 ? [chalkAt] : [])], 0.06);
    actors.tor = {
      who: 'tor-ashlar',
      a: actAs(
        'tor-ashlar',
        {
          mark: TOR,
          facing: 0,
          breath: 0.6,
          free: ['armR', 'legL', 'legR', 'head', 'lean'],
          pose: {
            lean: 0.3,
            head: { pitch: 0.42, roll: 0.3, yaw: 0.1 },
            legL: { fwd: 1.5, out: 0.1, bend: 1.55 },
            legR: { fwd: -0.05, out: 0.06, bend: 1.62 },
            armR: { fwd: 0.95 + knock * 0.12, out: 0.1, bend: 0.55 - knock * 0.25 },
            armL: { fwd: 0.35, out: 0.12, bend: 0.9 },
            brows: { lift: -0.35, furrow: 0.45 },
          },
          hold: {},
        },
        keys.tor,
        ctx,
      ),
    };
    actors.tally =
      viewKey === 'davin'
        ? {
            // On the floor at Davin's left, knees up, turned a little to him.
            who: 'tally-brenn',
            a: actAs(
              'tally-brenn',
              {
                mark: TALLY_WALL,
                facing: -0.12,
                breath: 1.0,
                free: ['armL', 'armR', 'legL', 'legR', 'lean', 'head'],
                pose: {
                  lean: -0.04,
                  head: { pitch: 0.12, yaw: -0.35 },
                  legL: { fwd: 1.5, out: 0.14, bend: 1.7 },
                  legR: { fwd: 1.5, out: 0.12, bend: 1.75 },
                  armL: { fwd: 0.95, out: 0.12, bend: 1.2, twist: 0.6 },
                  armR: { fwd: 0.95, out: 0.12, bend: 1.25, twist: 0.6 },
                  brows: { inner: 0.3, lift: 0.15 },
                },
                hold: {},
              },
              keys.tally,
              ctx,
            ),
          }
        : viewKey === 'hollis'
        ? {
            who: 'tally-brenn',
            a: actAs(
              'tally-brenn',
              {
                mark: TALLY_EDGE,
                facing: Math.PI / 2 + 0.25,
                breath: 1.1,
                free: ['armR'],
                pose: {
                  head: { pitch: 0.05, yaw: -0.15 },
                  // Two fingers tapping her thigh: counting.
                  armR: { fwd: 0.05, out: 0.12, bend: 0.3 + 0.18 * pulses(t, [0.4, 0.8, 1.2, 1.6, 2.0, 2.4, 2.8], 0.07) },
                  brows: { inner: 0.25, lift: 0.1 },
                },
                hold: {},
              },
              keys.tally,
              ctx,
            ),
          }
        : {
            who: 'tally-brenn',
            a: actAs(
              'tally-brenn',
              {
                mark: TALLY_BLOCK,
                facing: yawTo(TALLY_BLOCK, TOR),
                breath: 1.0,
                free: ['armL', 'armR'],
                pose: {
                  crouch: 0.62,
                  lean: 0.12,
                  head: { pitch: -0.05 },
                  armL: { fwd: 0.75, out: 0.15, bend: 1.0 },
                  armR: { fwd: 0.7, out: 0.12, bend: 1.05 },
                  brows: { lift: 0.25, inner: 0.15 },
                },
                hold: {},
              },
              keys.tally,
              ctx,
            ),
          };
    actors.cameo = {
      who: 'cameo-vane',
      a: actAs(
        'cameo-vane',
        {
          mark: CAMEO,
          facing: Math.PI / 2,
          breath: 0.8,
          free: ['armL', 'armR'],
          pose: {
            // Both hands at her collar, setting it straight; chin up to the stone.
            head: { pitch: -0.12, yaw: 0.05 + 0.06 * Math.sin(t * 1.4) },
            armL: { fwd: 1.05, out: 0.35, bend: 2.35, twist: 0.5 },
            armR: { fwd: 1.0, out: 0.32, bend: 2.3 + 0.08 * Math.sin(t * 3), twist: 0.5 },
            brows: { lift: 0.2, outer: 0.1 },
          },
          hold: {},
        },
        keys.cameo,
        ctx,
      ),
    };
    // Ansel on the bench, the blade across his knees, the whetstone drawn down it.
    const stroke = (() => {
      const s = cues.filter((_, i) => (shot.cues ?? [])[i]?.sound === 'whet');
      const at = s.length ? s : [0.2, 1.25];
      let u = 0;
      for (const a of at) if (t >= a && t < a + 0.75) u = (t - a) / 0.75;
      return Math.sin(Math.PI * u);
    })();
    actors.ansel = {
      who: 'ansel-kerf',
      a: actAs(
        'ansel-kerf',
        {
          mark: ANSEL,
          facing: 0,
          breath: 0.7,
          free: ['armL', 'armR', 'legL', 'legR', 'lean', 'head'],
          pose: {
            ...SIT,
            lean: 0.38,
            head: { pitch: 0.55, roll: -0.05 },
            armL: { fwd: 0.55, out: 0.25, bend: 1.15, twist: 0.5 },
            armR: { fwd: 0.6 + stroke * 0.35, out: -0.05 - stroke * 0.25, bend: 1.4 - stroke * 0.5, twist: 0.5 },
            brows: { lift: -0.1, inner: 0.05 },
          },
          hold: { L: 'blade', R: 'whet' },
        },
        keys.ansel,
        ctx,
      ),
    };
    // Davin against the back wall, shaking until Merle's two clicks; then still.
    const clickTimes = cues.filter((_, i) => (shot.cues ?? [])[i]?.sound === 'click');
    // He stills after Merle's two clicks, or from the shot's settleAt (File 002: Tally's words).
    const settleRaw = setting<string | number | null>(shot, 'settleAt', null);
    const settleFrom = settleRaw !== null ? atIn(settleRaw, ctx.lines, dur) : clickTimes.length ? clickTimes[clickTimes.length - 1] : null;
    const settle = settleFrom !== null ? Math.min(1, Math.max(0, (t - settleFrom) / 0.8)) : 0;
    const withTally = viewKey === 'davin';
    const shake = (1 - settle) * (viewKey === 'merle' || withTally ? 1 : 0.4);
    const tremor = Math.sin(f * 2.7) * 0.5 + Math.sin(f * 4.3 + 1) * 0.5;
    actors.davin = {
      who: 'davin-strake',
      a: actAs(
        'davin-strake',
        {
          mark: DAVIN,
          facing: 0.15,
          breath: 1.6 - settle * 0.8,
          free: ['armL', 'armR', 'legL', 'legR', 'lean', 'head'],
          pose: {
            lean: -0.05,
            head: { pitch: 0.35 - settle * 0.15, roll: tremor * 0.03 * shake, yaw: (withTally ? 0.32 : -0.25) * settle },
            shoulders: { raise: 0.012 * (1 - settle) + tremor * 0.002 * shake, fwd: 0.012 },
            legL: { fwd: 1.6, out: 0.12, bend: 1.9 },
            legR: { fwd: 1.6, out: 0.1, bend: 1.95 },
            armL: { fwd: 1.05, out: 0.1, bend: 1.35, twist: 0.7 },
            armR: { fwd: 1.05, out: 0.1, bend: 1.35, twist: 0.7 },
            brows: { inner: 0.6 - settle * 0.3, lift: 0.15 },
          },
          hold: {},
        },
        keys.davin,
        ctx,
      ),
    };
    const nod = pulses(t, clickTimes.length ? clickTimes : [], 0.1);
    actors.merle = {
      who: 'merle-fold',
      a: actAs(
        'merle-fold',
        {
          mark: MERLE,
          facing: yawTo(MERLE, DAVIN) + 0.2,
          breath: 0.8,
          free: ['armL', 'armR', 'legL', 'legR', 'lean'],
          pose: {
            lean: 0.18,
            head: { pitch: 0.12 + nod * 0.08, roll: 0.1 },
            legL: { fwd: 1.45, out: 0.12, bend: 1.55 },
            legR: { fwd: -0.08, out: 0.08, bend: 1.62 },
            armL: { fwd: 0.95, out: 0.05, bend: 0.5 },
            armR: { fwd: 0.4, out: 0.15, bend: 0.8 },
            brows: { inner: 0.1, lift: 0.1 },
          },
          hold: {},
        },
        keys.merle,
        ctx,
      ),
    };
    // Wynn crouched in the corner, her chin up to the grating: two notes, then listening.
    const whistleAt = cues.find((_, i) => (shot.cues ?? [])[i]?.sound === 'whistle2') ?? 0.4;
    const listening = Math.min(1, Math.max(0, (t - whistleAt - 0.7) / 0.6));
    actors.wynn = {
      who: 'wynn-davey',
      a: actAs(
        'wynn-davey',
        {
          mark: WYNN,
          facing: -Math.PI / 4 + 0.15,
          breath: 1.1,
          free: ['head'],
          pose: {
            crouch: 0.35,
            head: { pitch: -0.5 + listening * 0.2, yaw: listening * 0.35, roll: listening * 0.28 },
            brows: { lift: 0.3 + listening * 0.2, inner: 0.2 },
          },
          hold: {},
        },
        keys.wynn,
        ctx,
      ),
    };
    // Ivo on the steps: his hands tie and loose a knot without his looking; he watches Tally.
    const tie = Math.sin(t * 2 * Math.PI * 0.9);
    actors.ivo = {
      who: 'ivo-sett',
      a: actAs(
        'ivo-sett',
        {
          mark: IVO_STEPS,
          facing: Math.PI / 2,
          breath: 1.0,
          free: ['armL', 'armR', 'legL', 'legR', 'head'],
          pose: {
            ...SIT,
            lean: 0.1,
            head: { pitch: -0.02, yaw: 0.42, roll: -0.06 },
            armL: { fwd: 0.85, out: 0.1 + tie * 0.04, bend: 1.55, twist: 0.9 },
            armR: { fwd: 0.85, out: 0.1 - tie * 0.04, bend: 1.6 + tie * 0.12, twist: 0.95 },
            brows: { lift: 0.1, asym: 0.2 },
          },
          hold: { R: 'thread' },
        },
        keys.ivo,
        ctx,
      ),
    };
    actors.hollis = {
      who: 'hollis-vale',
      a: actAs(
        'hollis-vale',
        {
          mark: HOLLIS,
          facing: Math.PI / 2 - 0.1,
          breath: 0.7,
          free: ['armR'],
          pose: {
            head: { pitch: 0.06, yaw: 0.08 },
            // His thumb across his fingertips, feeling for current.
            armR: { fwd: 0.25, out: 0.18, bend: 0.75 + 0.05 * Math.sin(t * 5) },
            brows: { lift: -0.05 },
          },
          hold: {},
        },
        keys.hollis,
        ctx,
      ),
    };
  } else {
    // Night. Tally on the long block, forearms on her knees; Ivo beside her (s12). In the knot close-up
    // (s13) she offers her left wrist and his two hands work at it: a pull at tiedAt, then he lets go and
    // she looks up at him. After it (s14) they sit turned toward each other. The offer and the reach are
    // solved with rig.solve so his hands land on her wrist (within a centimetre) and on the knot.
    const knotView = viewKey === 'knot';
    const after = viewKey === 'night2';
    const tieAt = setting<number>(shot, 'tiedAt', 1.3);
    const k01 = (x: number) => Math.min(1, Math.max(0, x));
    const ease = (x: number) => {
      const c = k01(x);
      return c * c * (3 - 2 * c);
    };
    const working = knotView ? ease((t - 0.1) / 0.3) * (1 - ease((t - tieAt) / 0.2)) : 0;
    const wrap = Math.sin(t * Math.PI * 2 * 2.2) * working;
    const pull = knotView ? pulses(t, [tieAt - 0.05], 0.12) : 0;
    const letGo = knotView ? ease((t - tieAt - 0.5) / 1.1) : after ? 1 : 0;
    const lookUp = knotView ? ease((t - 2.3) / 0.7) : after ? 1 : 0;
    type L = { fwd: number; out: number; bend: number; twist: number };
    const mixL = (x: L, y: L, u: number): L => ({ fwd: x.fwd + (y.fwd - x.fwd) * u, out: x.out + (y.out - x.out) * u, bend: x.bend + (y.bend - x.bend) * u, twist: x.twist + (y.twist - x.twist) * u });
    const restTL: L = { fwd: 0.9, out: 0.08, bend: 1.0, twist: 0.6 };
    const restTR: L = { fwd: 0.9, out: 0.08, bend: 1.05, twist: 0.6 };
    const restIL: L = { fwd: 0.8, out: 0.1, bend: 1.3, twist: 0.8 };
    const restIR: L = { fwd: 0.8, out: 0.1, bend: 1.35, twist: 0.8 };
    const offer: L = { fwd: 0.95, out: 0.55, bend: 0.5, twist: 0 };
    const reachIL: L = { fwd: 0.6 + wrap * 0.05, out: 0.25 + pull * 0.08, bend: 1.7 - wrap * 0.08, twist: 0 };
    const reachIR: L = { fwd: 0.8 - wrap * 0.05, out: -0.35 - pull * 0.08, bend: 1.35 + wrap * 0.08, twist: 0.6 };
    actors.tally = {
      who: 'tally-brenn',
      a: actAs(
        'tally-brenn',
        {
          mark: SEAT_T,
          facing: 0.05,
          breath: 0.9,
          free: ['armL', 'armR', 'legL', 'legR', 'lean'],
          pose: knotView
            ? {
                ...SIT,
                lean: 0.22,
                head: { pitch: 0.45 - lookUp * 0.3, yaw: 0.25 + lookUp * 0.25 },
                armL: offer,
                armR: restTR,
                brows: { inner: 0.2 + lookUp * 0.15, lift: lookUp * 0.2 },
              }
            : {
                ...SIT,
                lean: after ? 0.24 : 0.3,
                head: after ? { pitch: 0.12, yaw: 0.42 } : { pitch: 0.3 },
                armL: restTL,
                armR: restTR,
                brows: after ? { inner: 0.3, lift: 0.25 } : { inner: 0.2 },
              },
          hold: setting<boolean>(shot, 'keyInHand', false) ? { R: 'key' } : {},
        },
        keys.tally,
        ctx,
      ),
    };
    actors.ivo = {
      who: 'ivo-sett',
      a: actAs(
        'ivo-sett',
        {
          mark: SEAT_I,
          facing: knotView ? -1.0 : after ? -0.6 : -0.12,
          breath: 1.0,
          free: ['armL', 'armR', 'legL', 'legR', 'lean'],
          pose: knotView
            ? {
                ...SIT,
                lean: 0.5 - letGo * 0.22,
                head: { pitch: 0.55 - lookUp * 0.3, yaw: 0 },
                armL: mixL(reachIL, restIL, letGo),
                armR: mixL(reachIR, restIR, letGo),
                brows: { lift: 0.1, inner: 0.1 },
              }
            : {
                ...SIT,
                lean: after ? 0.25 : 0.18,
                head: after ? { pitch: 0.15, yaw: -0.2 } : { pitch: 0.12, yaw: 0.35 },
                armL: restIL,
                armR: restIR,
                brows: { lift: 0.15 },
              },
          hold: {},
        },
        keys.ivo,
        ctx,
      ),
    };

  }

  const kit = (who: string) => {
    const k = kitFor(ctx, who);
    let { without, plus } = k;
    // The knot is tied during the close-up: it is on her wrist from the moment he pulls it tight.
    const tiedAt = setting<number | null>(shot, 'tiedAt', null);
    if (who === 'tally-brenn' && tiedAt !== null && t < tiedAt) {
      without = [...without, 'knot-left'];
      plus = plus.filter((x) => x !== 'knot-left');
    }
    // Her father's key in her fingers, so not on its cord at her chest as well.
    if (who === 'tally-brenn' && setting<boolean>(shot, 'keyInHand', false)) without = [...without, 'key'];
    return { without, plus };
  };
  const fig = (slot: string, extra: Partial<FigureProps> = {}) => {
    const c = actors[slot];
    if (!c) return null;
    const { a } = c;
    return <Figure key={slot} who={c.who} at={a.mark} facing={a.facing} pose={a.pose} breath={a.breath} hold={a.hold} free={a.free} {...kit(c.who)} glow={night ? 0.2 : 0.16} {...c.extra} {...extra} />;
  };

  const L = night ? MOON : SUN;
  const lp = Math.hypot(...L);
  const lightPos: V3 = [(L[0] / lp) * 22, (L[1] / lp) * 22, (L[2] / lp) * 22];
  const shown = (setting<string[] | null>(shot, 'who', null) ?? view.who).filter((s) => actors[s]);

  return (
    <Stage
      width={width}
      height={height}
      background={night ? '#07080B' : '#3A3936'}
      fog={night ? { color: '#0E1116', density: 0.05 } : { color: '#5C5A55', density: 0.035 }}
      exposure={night ? 1.25 : 1.05}
      cam={cam}
      lens={lens}
      air={night ? { kind: 'mist', density: 0.8, seed: 45 } : { kind: 'dust', density: 1, seed: 45 }}
    >
      {night ? (
        <Sky horizon="#141A24" zenith="#05060A" ground="#07080A" glow="#5D6E8A" glowDir={[MOON[0] / lp, MOON[1] / lp, MOON[2] / lp]} glowSize={0.25} env={0.35} />
      ) : (
        <Sky horizon="#8A867C" zenith="#C8C3B6" ground="#26241F" glow="#E8E1CF" glowDir={[SUN[0] / lp, SUN[1] / lp, SUN[2] / lp]} glowSize={0.4} env={0.55} />
      )}
      <hemisphereLight args={night ? ['#26303F', '#060608', 0.22] : ['#9A968B', '#26231F', 0.55]} />
      <directionalLight
        position={lightPos}
        intensity={night ? 1.25 : 2.7}
        color={night ? '#A9BBD6' : '#E8E1D0'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={2}
        shadow-camera-far={50}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {/* A lamp over the door at the top of the steps: the only other light in the pit. */}
      <pointLight position={[-YARD.halfX + 0.7, 3.95, 3.2]} intensity={night ? 1.6 : 0.8} distance={7} decay={2} color="#D9C7A4" />
      {/* A lens further back than the front wall's inner face (4.6 m) flies that wall. */}
      <Yard mirror={shown.includes('cameo') && viewKey === 'pillar' ? fig('cameo') : null} flyFront={cam.pos[2] > YARD.halfZ - 0.45} />
      {shown.map((s) => fig(s))}
      {!night && chalkAt !== null && t >= chalkAt ? <ChalkLine since={chalkAt < 0 ? Infinity : t - chalkAt} /> : null}
      {view.extras && !night ? <Crowd people={EXTRAS} glow={0.1} seed={23} faces={{ from: cam.pos, range: 7 }} /> : null}
      <Motes box={[-6, 0.3, -4.5, 6, 5.5, 4.5]} count={night ? 90 : 220} frame={f} seed={night ? 52 : 51} size={0.012} opacity={night ? 0.35 : 0.5} fall={0.0003} color={night ? '#B9C6DA' : '#EAE3D2'} />
    </Stage>
  );
};
