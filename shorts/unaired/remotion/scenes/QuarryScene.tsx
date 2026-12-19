// The Stair, day one of the 23rd Games (File 004, "The Drop"). Rope ladders out of the morning fog onto
// the rim; the drain opening and the water falling a terrace; the scramble for the crates; the lip that
// gives under Tally; one beat under the water; Tor's hand; Cameo walking off with his crate; and Ivo
// coming through the fog. All of it on the near side of the bowl (+z), round x = 22.
//
// Slots: tally, tor, ivo, cameo, ansel. Views (shot.set.view): 'crane', 'ladder', 'edge', 'drain',
// 'crates', 'run', 'slip', 'under', 'tor', 'grab', 'cameo', 'ledge', 'over', 't1', 'ivo'.
// shot.set.water: [from, to], the water's height over the shot (the view sets a default).
// The acting follows the shot's sound cues by name, so picture and sound cannot drift apart:
// 'tap' (her two fingers on her thigh), 'crate' (a flinch), 'crack' (the stone giving), 'grab' (his
// hand closing), 'cough', 'cannon' (she flinches and counts), 'knock1' (his knuckle on the wall).
import React from 'react';
import * as THREE from 'three';
import { Stage, type Cam, type Lens, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { Birds, FogBank, LightShaft, Motes } from '../three/fx';
import { Figure, type FigureProps } from '../three/figure/Figure';
import { Crowd, districtTops, type Dress, type Extra } from '../three/figure/Crowd';
import { look } from '../three/figure/looks';
import { layer, solve, type Pose, type Skeleton } from '../three/figure/rig';
import { hash } from '../kit/noise';
import type { Ease, Part } from '../files/types';
import { Quarry, STAIR, faceZ, groundAt, lipZ, terraceY } from '../three/sets/Quarry';
import { Bubbles, CRATE, Crate, CraneWay, Crumble, IronLadder, RopeLadder, Silt, Splash, SurfaceFromBelow, craneLadderX, handheld } from '../three/sets/StairKit';
import { actAs, camAt, kitFor, lensAt, pulses, setting, type Actor, type ShotCtx } from './acting';
import { atIn } from '../files/timing';

// ------------------------------------------------------------------ the ground
/** Where the turn happens: the T2 lip at this x is 43.15, the stone 0.8 m above the water. */
const GX = 22.3;
const LIP2 = lipZ(2, GX);
const LIP1 = lipZ(1, GX);
const RIM = 0.03;
const on = (x: number, z: number, up = 0): V3 => [x, groundAt(x, z) + up, z];
/** The water's height: full to the brim at nine; just under T2 while the drain runs; where it settles. */
const WATER = { full: -0.6, act: -4.05, low: -4.4 };
/** The low sun behind the fog, from the left of the near side (as in the style board). */
const SUN: V3 = (() => {
  const v: V3 = [-58, 52, 34];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();
const smooth = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, w: number) => a + (b - a) * w;
const lerpV = (a: V3, b: V3, w: number): V3 => [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)];
const rotY = (v: V3, a: number): V3 => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
const addV = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// The hovercraft's rope ladders (at nine only), the iron ladder up the T1 wall, the crane.
const LADDERS: V3[] = [
  [20.0, RIM, 49.6],
  [27.7, RIM, 49.35],
  [13.6, RIM, 49.8],
  [34.2, RIM, 49.0],
];
const FOG_CEILING = 15;
const IRON_X = 26.4;
const IRON = {
  bottom: [groundAt(IRON_X, 47.0), faceZ(IRON_X, -3.3) - 0.2] as [number, number],
  top: [RIM, lipZ(1, IRON_X) - 0.14] as [number, number],
  wall: faceZ(IRON_X, -1.8),
};
const TOWER: V3 = [-6, terraceY(4), -(STAIR.halfZ - 3 * STAIR.ledge - STAIR.ledge * 0.55)];
const DECK = -3.7;

// Supply crates on T2, surfacing as the water leaves (c1 is the one Tor gets).
const CRATES: { id: string; x: number; z: number; yaw: number }[] = [
  { id: 'c1', x: 24.9, z: 44.75, yaw: 0.3 },
  { id: 'c2', x: 20.6, z: 45.7, yaw: -0.5 },
  { id: 'c3', x: 28.3, z: 44.3, yaw: 1.2 },
  { id: 'c4', x: 18.2, z: 44.6, yaw: 0.1 },
  { id: 'c5', x: 31.2, z: 45.4, yaw: -0.9 },
  { id: 'c6', x: 15.6, z: 45.9, yaw: 0.7 },
];
const crateAt = (c: { x: number; z: number }): V3 => on(c.x, c.z, CRATE[1] / 2);

// ------------------------------------------------------------------ the people
// Tor at the lip: knees 0.3 m from the edge, so his reach is past it and she hangs clear of the rock.
const TOR_KNEEL: V3 = on(GX + 0.05, LIP2 + 0.32);
// Tally on hands and knees after, facing the wall (rig.solve: hands flat on the stone).
const TALLY_LEDGE: V3 = on(GX - 0.05, LIP2 + 0.75);
/** Tor, standing at the lip behind her, turned to look down at her head. */
const TOR_AT_HER = Math.atan2(GX - 0.05 - (GX + 0.35), LIP2 + 1.3 - (LIP2 + 0.3));
const KNEEL: Pose = { legL: { fwd: 0.05, out: 0.08, bend: 1.62 }, legR: { fwd: 0.0, out: 0.08, bend: 1.62 } };
const ALL: Part[] = ['armL', 'armR', 'legL', 'legR', 'head', 'lean'];

/** A walk: legs swing, the forward-swinging knee bends, the arms counter-swing. Phase in radians. */
const walk = (phase: number, arms = 1, stride = 0.36): Pose => {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  return {
    legL: { fwd: stride * s, bend: 0.1 + Math.max(0, c) * 0.65 },
    legR: { fwd: -stride * s, bend: 0.1 + Math.max(0, -c) * 0.65 },
    armL: { fwd: -0.22 * s * arms, bend: 0.25 },
    armR: { fwd: 0.22 * s * arms, bend: 0.25 },
    lean: 0.04,
  };
};
/** A run on wet stone: longer swing, high knees, arms pumping, leaning in. */
const run = (phase: number): Pose => {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  return {
    legL: { fwd: 0.62 * s + 0.1, bend: 0.25 + Math.max(0, c) * 1.25 },
    legR: { fwd: -0.62 * s + 0.1, bend: 0.25 + Math.max(0, -c) * 1.25 },
    armL: { fwd: -0.6 * s + 0.15, out: 0.12, bend: 1.25 },
    armR: { fwd: 0.6 * s + 0.15, out: 0.12, bend: 1.25 },
    lean: 0.24,
    head: { pitch: -0.05 },
  };
};
/** Climbing a ladder: hands reach rung over rung, the feet step down (or up) between them. */
const climb = (phase: number): Pose => {
  const s = Math.sin(phase);
  return {
    lean: 0.06,
    armL: { fwd: 2.45 + 0.25 * s, out: 0.18, bend: 0.55 - 0.3 * s },
    armR: { fwd: 2.45 - 0.25 * s, out: 0.18, bend: 0.55 + 0.3 * s },
    legL: { fwd: 0.35 + 0.35 * s, out: 0.1, bend: 0.5 + 0.5 * s },
    legR: { fwd: 0.35 - 0.35 * s, out: 0.1, bend: 0.5 - 0.5 * s },
    head: { pitch: 0.25 },
  };
};

/** The breathing and drift Figure adds on top of a pose (Figure.tsx), so a hand can be found exactly. */
const lifeOf = (who: string, frame: number, breath: number): Pose => {
  const lk = look(who);
  const seed = hash(lk.heightCm, lk.id.length, lk.id.charCodeAt(0));
  const t = frame / 30;
  const bpm = (lk.breath ?? 14) * (0.85 + 0.3 * seed);
  const ph = Math.sin((2 * Math.PI * (t * bpm)) / 60 + seed * 6.28);
  const sway = Math.sin((2 * Math.PI * t) / (6.5 + seed * 3) + seed * 4) * 0.004;
  const drift = Math.sin((2 * Math.PI * t) / (4.1 + seed * 2) + seed * 9);
  return { shoulders: { raise: ph * 0.0032 * breath }, lean: -ph * 0.006 * breath, sway, head: { pitch: drift * 0.012, yaw: Math.sin((2 * Math.PI * t) / 7.3 + seed) * 0.015 } };
};
/** The skeleton Figure will draw for this actor at this frame. */
const skeletonOf = (who: string, a: Actor, frame: number): Skeleton => {
  const lk = look(who);
  const rest = a.free?.length ? Object.fromEntries(Object.entries(lk.posture).filter(([k]) => !a.free!.includes(k as Part))) : lk.posture;
  return solve({ height: lk.heightCm / 100, ...lk.build }, layer(rest as Pose, lifeOf(who, frame, a.breath), a.pose));
};
const jointOf = (sk: Skeleton, a: Actor, joint: keyof Skeleton['j']): V3 => addV(a.mark, rotY(sk.j[joint] as V3, a.facing));

// The other tributes, by height from the roster, each in their district's colour (muted, so the leads
// stay the only saturated ones) and the dark arena trousers everyone was issued.
const ARENA: Dress = { tops: districtTops(['1', '3', '3', '4', '4', '6', '6', '7', '8', '9', '9', '10', '11', '11', '12']), bottoms: ['#2B2C31', '#33312D', '#2E3036'], short: 0.3 };
const HEIGHTS = [151, 166, 179, 143, 170, 183, 160, 175, 148, 168, 181, 156, 172, 163];
/** At nine: on the rim near the ladders, a few still coming down them. */
const RIM_PEOPLE: Extra[] = [
  { at: [17.2, RIM, 48.6], facing: Math.PI + 0.2, heightCm: 166 },
  { at: [18.4, RIM, 49.1], facing: Math.PI - 0.3, heightCm: 151 },
  { at: [23.6, RIM, 48.4], facing: Math.PI + 0.1, heightCm: 179 },
  { at: [25.1, RIM, 48.9], facing: Math.PI - 0.4, heightCm: 143, child: true },
  { at: [29.3, RIM, 48.3], facing: Math.PI + 0.25, heightCm: 170 },
  { at: [31.0, RIM, 48.8], facing: Math.PI, heightCm: 183 },
  { at: [11.6, RIM, 48.5], facing: Math.PI + 0.3, heightCm: 160 },
  { at: [36.1, RIM, 48.2], facing: Math.PI - 0.2, heightCm: 175 },
  { at: [8.9, RIM, 48.7], facing: Math.PI, heightCm: 148 },
  { at: [39.5, RIM, 48.0], facing: Math.PI + 0.1, heightCm: 168 },
].map((e, i) => ({ ...e, id: i, at: [e.at[0], groundAt(e.at[0], e.at[2]), e.at[2]] as V3 }));
/** Down already, near Tally's ladder, looking at the water: the crane shot's foreground. */
const NEAR_L0: Extra[] = [
  { at: [21.5, RIM, 48.3], facing: Math.PI + 0.1, heightCm: 175 },
  { at: [18.9, RIM, 48.55], facing: Math.PI - 0.2, heightCm: 160 },
  { at: [22.6, RIM, 49.2], facing: Math.PI + 0.4, heightCm: 152 },
].map((e, i) => ({ ...e, id: 60 + i, at: [e.at[0], groundAt(e.at[0], e.at[2]), e.at[2]] as V3 }));
/** Coming down the ladders at nine: on the rungs at different heights. */
const onLadders = (f: number): Extra[] =>
  [1, 2, 3].map((k, i) => {
    const L = LADDERS[k];
    const y = 1.2 + ((i * 2.7 + f / 30 * 0.55) % 6.5);
    return { at: [L[0], L[1] + y, L[2] - 0.28] as V3, facing: 0, heightCm: HEIGHTS[k + 3], pose: climb((f / 30) * 5 + i * 2), id: 20 + i };
  });

// ------------------------------------------------------------------ views
type View = {
  cam: Cam;
  to?: Cam;
  lens: Lens;
  fog: number;
  water: [number, number];
  /** Where the sun's shadow box is centred, and its half-size. */
  shade: { at: V3; span: number };
  /** Hand-held amount (1 walking, 2.5 running). */
  shake?: number;
  under?: boolean;
  /** How the camera gets from cam to to ('linear' keeps a tracking shot level with a runner). */
  ease?: Ease;
  /** A soft lamp out over the water, for a wall face the sun leaves black (a void on a phone). */
  fill?: { at: V3; intensity: number; distance: number };
};

const VIEWS: Record<string, View> = {
  // From above the rim, down out of the fog toward the water: the bowl full to the brim.
  crane: {
    cam: { pos: [21.2, 14.0, 60.0], look: [20.2, 0.5, 48.5], fov: 46 },
    to: { pos: [21.6, 4.6, 58.0], look: [18.0, -2.0, 40.0], fov: 46 },
    lens: { bloom: 0.5, bloomThreshold: 0.86, vignette: 0.62 },
    fog: 0.0125,
    water: [WATER.full, WATER.full],
    shade: { at: [20, 0, 40], span: 40 },
  },
  // Low on the rim, looking up the rope ladder as Tally comes down out of the fog.
  ladder: {
    cam: { pos: [21.3, 0.42, 48.05], look: [20.08, 1.85, 49.45], fov: 46 },
    to: { pos: [21.25, 0.55, 48.0], look: [20.15, 0.95, 49.3], fov: 44 },
    lens: { focus: [20.1, 1.1, 49.35], range: 1.6, bokeh: 3, bloom: 0.55, vignette: 0.66 },
    fog: 0.022,
    water: [WATER.full, WATER.full],
    shade: { at: [20, 0, 49], span: 6 },
  },
  // Over her right shoulder at the edge, along the rim: the line of tributes she is counting, the water
  // below them on the right. She is soft in the foreground; they are sharp. A slow creep in.
  edge: {
    cam: { pos: [22.9, 1.75, 48.55], look: [11.0, 0.3, 47.75], fov: 44 },
    to: { pos: [22.75, 1.73, 48.5], look: [11.0, 0.3, 47.75], fov: 43 },
    lens: { focus: [17.2, 1.2, 48.6], range: 4, bokeh: 1.6, bloom: 0.5, vignette: 0.68 },
    fog: 0.017,
    water: [WATER.full, WATER.full],
    shade: { at: [20, 0, 47], span: 8 },
  },
  // Out over the water, facing the near wall, all but locked off: the watchers on the rim against the
  // fog at the top; the water falls a terrace down the wall, and T2 comes up out of it with a crate.
  drain: {
    cam: { pos: [23.2, 0.15, 36.2], look: [25.4, -1.8, 47.6], fov: 50 },
    to: { pos: [23.3, 0.13, 36.5], look: [25.4, -1.82, 47.6], fov: 49 },
    lens: { bloom: 0.5, bloomThreshold: 0.86, vignette: 0.62 },
    fog: 0.0135,
    water: [WATER.full, WATER.act],
    shade: { at: [25, -2, 46], span: 10 },
    // The wall the water leaves is in the sun's shadow: lit from the water so it reads as wet rock.
    fill: { at: [24.6, -0.6, 40.2], intensity: 26, distance: 16 },
  },
  // Along T2 from its east end: everyone going for the crates.
  crates: {
    cam: { pos: [31.6, -2.1, 45.6], look: [21.5, -3.4, 44.8], fov: 38 },
    to: { pos: [31.2, -2.15, 45.55], look: [21.2, -3.45, 44.75], fov: 37 },
    lens: { focus: [24.5, -3.0, 44.6], range: 6, bokeh: 1.6, bloom: 0.5, vignette: 0.64 },
    fog: 0.016,
    water: [WATER.act, WATER.act],
    shade: { at: [25, -3.6, 45], span: 10 },
    shake: 0.8,
  },
  // Hand-held on T2, tracking level with Tally as she runs along the lip (the camera moves at her
  // speed, so she holds the right third); across the bowl, in the space she runs into, Ansel on the crane.
  run: {
    cam: { pos: [25.5, -2.55, 46.6], look: [23.66, -3.1, 39.23], fov: 50 },
    to: { pos: [19.52, -2.6, 46.6], look: [17.68, -3.15, 39.23], fov: 50 },
    ease: 'linear',
    lens: { focus: [24.6, -2.9, 43.9], range: 3.0, bokeh: 1.8, bloom: 0.55, vignette: 0.64 },
    fog: 0.0095,
    water: [WATER.act, WATER.act],
    shade: { at: [23, -3.6, 44], span: 8 },
    shake: 2.4,
  },
  // Out over the water, level with the lip: it gives under her.
  slip: {
    cam: { pos: [22.75, -3.6, 38.0], look: [22.7, -2.5, 43.2], fov: 48 },
    to: { pos: [22.7, -3.62, 38.05], look: [22.45, -2.6, 43.2], fov: 48 },
    lens: { focus: [22.6, -3.0, 43.3], range: 2.2, bokeh: 2.2, bloom: 0.55, vignette: 0.66 },
    fog: 0.016,
    water: [WATER.act, WATER.act],
    shade: { at: [22.5, -3.8, 43], span: 5 },
    shake: 1.8,
  },
  // Under the water: green-black, the surface a bright ceiling, the knot on her wrist.
  under: {
    cam: { pos: [23.05, -5.45, 41.45], look: [22.4, -4.85, 42.8], fov: 46 },
    to: { pos: [23.0, -5.55, 41.55], look: [22.4, -5.05, 42.8], fov: 46 },
    lens: { focus: [22.4, -5.0, 42.75], range: 1.4, bokeh: 2.5, bloom: 1.1, bloomThreshold: 0.6, vignette: 0.85 },
    fog: 0.33,
    water: [WATER.act, WATER.act],
    shade: { at: [22.4, -5, 42.8], span: 5 },
    under: true,
  },
  // Tor on T2 with a crate under his arm, coming toward us down a long lens; he hears it.
  tor: {
    cam: { pos: [18.2, -2.72, 44.55], look: [24.0, -2.55, 44.35], fov: 24 },
    to: { pos: [18.4, -2.72, 44.55], look: [23.9, -2.55, 44.3], fov: 23 },
    lens: { focus: [24.1, -2.4, 44.3], range: 1.2, bokeh: 3, bloom: 0.55, vignette: 0.68 },
    fog: 0.018,
    water: [WATER.act, WATER.act],
    shade: { at: [24, -3.6, 44.3], span: 4 },
  },
  // v2: side-on along T2 from +x, low and medium-wide, so the turn reads whole: the stone and Tor on the
  // left, the water and Tally on the right, his hand on her wrist between them; the crate lands behind him.
  // (v1 looked up from the water and stacked her in front of him.)
  grab: {
    cam: { pos: [GX + 3.7, -2.72, LIP2 - 0.1], look: [GX + 0.1, -3.62, LIP2 + 0.05], fov: 50 },
    to: { pos: [GX + 3.45, -2.74, LIP2 - 0.1], look: [GX + 0.1, -3.6, LIP2 + 0.05], fov: 48 },
    lens: { focus: [GX + 0.1, -3.4, LIP2 + 0.05], range: 1.8, bokeh: 2.2, bloom: 0.55, vignette: 0.68 },
    fog: 0.017,
    water: [WATER.act, WATER.act],
    shade: { at: [22.6, -3.6, 43.4], span: 4 },
    shake: 0.6,
  },
  // v2: from out over the water, low, back at the wall: Tor hauling her out, his face to us, on the right;
  // behind him on the left, clear of them both, a girl from District 1 walks off with his crate.
  cameo: {
    // Panned 5 degrees toward the haul so Tor and Tally are whole on the right of the frame and Cameo
    // takes the crate left of centre; a lamp over the water lifts the wall out of black.
    cam: { pos: [26.3, -3.3, 39.6], look: [22.6, -3.05, 43.45], fov: 52 },
    to: { pos: [26.25, -3.3, 39.7], look: [22.6, -3.05, 43.45], fov: 51 },
    lens: { focus: [22.7, -3.0, 43.6], range: 3.2, bokeh: 1.4, bloom: 0.55, vignette: 0.66 },
    fog: 0.017,
    water: [WATER.act, WATER.act],
    shade: { at: [23, -3.6, 44], span: 5 },
    // From far behind the camera, so it falls evenly on the wall, the haul and Cameo alike.
    fill: { at: [27.5, 0.5, 35.5], intensity: 100, distance: 0 },
  },
  // v2: three-quarter from the wall side, east of them, low: Tally on hands and knees on the left, her face
  // to us; Tor standing at the lip on the right, clear of her; the water beyond. (v1 stood him behind her.)
  ledge: {
    // Wide and looking down a little, so she is whole in the frame above the caption (v2 had her
    // off the bottom edge) and his head stays in at the top.
    cam: { pos: [24.2, -2.62, 45.9], look: [22.28, -2.85, 43.8], fov: 58 },
    to: { pos: [24.12, -2.62, 45.8], look: [22.28, -2.85, 43.8], fov: 57 },
    lens: { focus: [22.3, -3.1, 44.1], range: 1.6, bokeh: 2.6, bloom: 0.55, vignette: 0.68 },
    fog: 0.018,
    water: [WATER.act, WATER.low],
    shade: { at: [22.4, -3.6, 44], span: 4 },
  },
  // The reverse, from her eyes: up at him against the fog. He says his line into the lens, turns, goes.
  over: {
    cam: { pos: [22.2, -2.98, 44.85], look: [22.6, -2.3, 43.5], fov: 46 },
    to: { pos: [22.21, -2.98, 44.8], look: [22.62, -2.27, 43.5], fov: 45 },
    lens: { focus: [22.62, -1.95, 43.52], range: 1.0, bokeh: 2.6, bloom: 0.55, vignette: 0.7 },
    fog: 0.018,
    water: [WATER.low, WATER.low],
    shade: { at: [22.5, -3.6, 43.7], span: 4 },
  },
  // From the lip of T1, down along T2: Tor walking away under the wall, knocking; Tally at the right.
  t1: {
    cam: { pos: [19.6, 2.0, 47.35], look: [25.9, -0.96, 48.0], fov: 44 },
    to: { pos: [19.65, 2.0, 47.38], look: [26.3, -1.1, 48.0], fov: 43 },
    lens: { focus: [24.5, -1.5, 47.6], range: 4, bokeh: 1.4, bloom: 0.5, vignette: 0.66 },
    fog: 0.02,
    water: [WATER.low, WATER.low],
    shade: { at: [25, -3.6, 47], span: 6 },
  },
  // v2: on the rim, side-on from +x: Ivo out of the fog from the left, Tally on the right, both turned a
  // little to us. (v1 looked past her back at him, so she stood in front of him.)
  ivo: {
    cam: { pos: [27.1, 1.5, 49.2], look: [23.6, 1.05, 49.05], fov: 44 },
    to: { pos: [26.95, 1.5, 49.2], look: [23.6, 1.06, 49.05], fov: 43 },
    lens: { focus: [23.62, 1.1, 49.05], range: 1.8, bokeh: 1.6, bloom: 0.55, vignette: 0.68 },
    fog: 0.06,
    water: [WATER.low, WATER.low],
    shade: { at: [24.4, 0, 49.5], span: 5 },
  },
};

/** The sun, with its shadow box on what the shot is about. */
const SunLight: React.FC<{ at: V3; span: number; intensity: number; color?: string }> = ({ at, span, intensity, color = '#E3DED2' }) => {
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
  const p: V3 = [at[0] + SUN[0] * 90, at[1] + SUN[1] * 90, at[2] + SUN[2] * 90];
  return <directionalLight ref={ref} position={p} intensity={intensity} color={color} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-near={20} shadow-camera-far={200} shadow-bias={-0.0005} shadow-normalBias={span > 12 ? 0.08 : 0.03} />;
};

// ------------------------------------------------------------------ the scene
export const QuarryScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const viewKey = setting<string>(shot, 'view', 'drain');
  const view = VIEWS[viewKey] ?? VIEWS.drain;
  const u = t / dur;
  const path = shot.cam ?? (view.to ? { from: view.cam, to: view.to, ease: view.ease } : undefined);
  let cam = camAt(path, u, view.cam);
  const amount = setting<number>(shot, 'shake', view.shake ?? 0);
  if (amount > 0) {
    const h = handheld(f, amount, 3);
    cam = { ...cam, pos: addV(cam.pos, h.pos), look: addV(cam.look, h.look), roll: (cam.roll ?? 0) + h.roll };
  }
  const lens = lensAt(shot.lens, u, view.lens);
  const keys = shot.act ?? {};
  // Cue times by sound, resolved ('l05+0.2', 'end-1') and in order: the views act on them.
  const cueAt = (sound: string) =>
    (shot.cues ?? [])
      .filter((c) => c.sound === sound)
      .map((c) => atIn(c.at, ctx.lines, dur))
      .sort((a, b) => a - b);
  /** A moment from the shot's settings ('l06.end+0.2', or seconds), else a default. */
  const momentOf = (key: string, dflt: number) => {
    const v = shot.set?.[key];
    return typeof v === 'number' || typeof v === 'string' ? atIn(v, ctx.lines, dur) : dflt;
  };
  const [w0, w1] = setting<[number, number]>(shot, 'water', view.water);
  // The drain: the water starts down a moment after the roar and slows as it nears the level.
  const waterY = viewKey === 'drain' ? lerp(w0, w1, smooth(0.12, 0.96, u)) : lerp(w0, w1, smooth(0, 1, u));

  const figs: React.ReactNode[] = [];
  const props: React.ReactNode[] = [];
  const fig = (slot: string, who: string, a: Actor, extra: Partial<FigureProps> = {}) => {
    figs.push(<Figure key={slot} who={who} at={a.mark} facing={a.facing} pose={a.pose} breath={a.breath} hold={a.hold} free={a.free} {...kitFor(ctx, who)} glow={0.2} {...extra} />);
  };
  const crates = (ids: string[]) => {
    for (const c of CRATES) if (ids.includes(c.id)) props.push(<Crate key={c.id} at={crateAt(c)} yaw={c.yaw} />);
  };
  let people: Extra[] = [];

  // ---------------------------------------------------------------- per view
  if (viewKey === 'crane') {
    people = [...RIM_PEOPLE, ...NEAR_L0, ...onLadders(f)];
    for (const L of LADDERS) props.push(<RopeLadder key={L.join()} at={L} top={FOG_CEILING} yaw={(hash(L[0]) - 0.5) * 0.4} />);
    // Tally on her ladder, small, on her way down.
    const y = 2.6 - u * 1.1;
    fig('tally', 'tally-brenn', actAs('tally-brenn', { mark: [LADDERS[0][0], RIM + y, LADDERS[0][2] - 0.26], facing: 0, breath: 1.2, free: ALL, pose: climb(t * 5), hold: {} }, keys.tally, ctx));
  }

  if (viewKey === 'ladder') {
    for (const L of LADDERS) props.push(<RopeLadder key={L.join()} at={L} top={FOG_CEILING} yaw={L === LADDERS[0] ? 0 : (hash(L[0]) - 0.5) * 0.4} />);
    // Down the last rungs (feet on the ground at 1.9 s), a step back off the ladder, and she turns to the bowl.
    const L = LADDERS[0];
    const down = smooth(0, 1.9, t);
    const y = lerp(1.55, 0, down);
    const turn = smooth(2.15, 2.85, t);
    const step = smooth(1.95, 2.35, t);
    const climbing = 1 - smooth(1.7, 2.0, t);
    const base: Pose = {
      ...climb(t * 6.2),
      head: { pitch: lerp(0.25, -0.05, turn), yaw: 0 },
    };
    const stand: Pose = { lean: 0.08, head: { pitch: 0.12, yaw: -0.15 }, armL: { fwd: 0.08, out: 0.06, bend: 0.3 }, armR: { fwd: 0.1, out: 0.06, bend: 0.35 }, brows: { inner: 0.55, lift: 0.2 } };
    const pose = climbing > 0.001 ? (layer(scalePose(base, climbing), scalePose(stand, 1 - climbing)) as Pose) : stand;
    const mark: V3 = [L[0] + 0.02, groundAt(L[0], L[2] - 0.3) + y, L[2] - 0.26 - step * 0.32];
    fig('tally', 'tally-brenn', actAs('tally-brenn', { mark, facing: lerp(0, Math.PI - 0.25, turn), breath: 1.4, free: ALL, pose, hold: {} }, keys.tally, ctx));
    people = RIM_PEOPLE.slice(0, 4);
  }

  if (viewKey === 'edge') {
    // At the edge, looking along the rim at the others; two fingers tap her thigh on each count.
    const tapAt = cueAt('tap');
    const taps = pulses(t, tapAt.length ? tapAt : [0.5, 0.75, 1.5, 1.75], 0.05);
    fig(
      'tally',
      'tally-brenn',
      actAs(
        'tally-brenn',
        {
          mark: [20.3, RIM, LIP1 + 0.38],
          facing: Math.PI + 0.6,
          breath: 1.5,
          free: ['armR', 'head'],
          pose: { head: { pitch: 0.12, yaw: 0.75, roll: 0.03 }, shoulders: { raise: 0.01, fwd: 0.01 }, armR: { fwd: 0.04 + taps * 0.07, out: 0.05, bend: 0.22 + taps * 0.12, twist: 0.3 }, brows: { inner: 0.6, lift: 0.15 } },
          hold: {},
        },
        keys.tally,
        ctx,
      ),
    );
    people = RIM_PEOPLE;
  }

  if (viewKey === 'drain') {
    // Everyone on the rim watching the water go; the crates come up with T2.
    const watchers: Extra[] = [
      { at: on(27.0, 48.1), facing: Math.PI + 0.15, heightCm: 172, id: 70 },
      { at: on(26.0, 48.7), facing: Math.PI - 0.1, heightCm: 158, id: 71 },
    ];
    people = [...RIM_PEOPLE, ...watchers].map((e, i) => ({ ...e, pose: { head: { pitch: 0.35 + 0.1 * Math.sin(i), yaw: 0 }, lean: 0.08 } }));
    crates(['c1', 'c2', 'c3', 'c4', 'c5', 'c6']);
    props.push(<IronLadder key="iron" x={IRON_X} bottom={IRON.bottom} top={IRON.top} wall={IRON.wall} />);
  }

  if (viewKey === 'crates') {
    crates(['c2', 'c3', 'c4', 'c5', 'c6']);
    props.push(<IronLadder key="iron" x={IRON_X} bottom={IRON.bottom} top={IRON.top} wall={IRON.wall} />);
    // Tributes running along T2 toward the crates; one coming down the iron ladder; one already on a crate.
    const flinch = pulses(t, cueAt('crate').slice(0, 1), 0.18);
    const runner = (i: number, x0: number, z: number, speed: number, ph: number): Extra => {
      const x = x0 - speed * t;
      return { at: on(x, z), facing: -Math.PI / 2, heightCm: HEIGHTS[i], pose: { ...run(t * 9.5 + ph), lean: 0.24 + flinch * 0.3, head: { pitch: flinch * 0.4 } }, id: 30 + i };
    };
    people = [
      runner(0, 29.5, 44.4, 3.2, 0),
      runner(1, 27.4, 44.0, 3.6, 1.7),
      runner(2, 33.5, 46.6, 3.0, 3.1),
      runner(5, 24.0, 46.9, 3.4, 0.6),
      { at: [IRON_X, IRON.bottom[0] + 1.6 - Math.min(1.6, t * 0.9), IRON.bottom[1] - 0.28], facing: 0, heightCm: 172, pose: climb(t * 7), id: 40 },
      { at: on(20.6 + 0.35, 45.7), facing: -Math.PI / 2 - 0.3, heightCm: 160, pose: { lean: 0.9, crouch: 0.5, armL: { fwd: 1.3, bend: 0.4 }, armR: { fwd: 1.3, bend: 0.4 }, head: { pitch: 0.3 } }, id: 41 },
    ];
    // Tally in the middle of it on the wall side, nearer us; beyond her, Tor lifting the crate that is his.
    const tx = 29.6 - 2.0 * t;
    fig('tally', 'tally-brenn', actAs('tally-brenn', { mark: on(tx, 45.55), facing: -Math.PI / 2 + 0.05, breath: 2, free: ALL, pose: { ...run(t * 7.4 + 2.2), lean: 0.26 + flinch * 0.35, head: { pitch: flinch * 0.5 } }, hold: {} }, keys.tally, ctx));
    const lift = smooth(0.4, 1.4, t);
    const c1 = crateAt(CRATES[0]);
    const torA = actAs('tor-ashlar', { mark: on(c1[0] - 0.55, c1[2] + 0.1), facing: Math.PI / 2 + 0.2, breath: 1.5, free: ALL, pose: { lean: lerp(0.95, 0.15, lift), crouch: lerp(0.5, 0, lift), armL: { fwd: lerp(1.35, 0.4, lift), out: lerp(0.15, 0.5, lift), bend: lerp(0.3, 1.0, lift) }, armR: { fwd: lerp(1.35, 0.3, lift), bend: 0.4 }, head: { pitch: lerp(-0.75, 0.2, lift) } }, hold: {} }, keys.tor, ctx);
    fig('tor', 'tor-ashlar', torA);
    props.push(<Crate key="c1-tor" at={lerpV(c1, crateUnderArm('tor-ashlar', torA, f), lift)} yaw={lerp(CRATES[0].yaw, torA.facing, lift)} />);
  }

  if (viewKey === 'run') {
    crates(['c4', 'c6']);
    const flinch = pulses(t, cueAt('crate').slice(0, 1), 0.2);
    const tx = 25.2 - 2.3 * t;
    fig('tally', 'tally-brenn', actAs('tally-brenn', { mark: on(tx, LIP2 + 0.75), facing: -Math.PI / 2, breath: 2.2, free: ALL, pose: { ...run(t * 10.2), lean: 0.28 + flinch * 0.4, shoulders: { raise: flinch * 0.02 }, head: { pitch: flinch * 0.6, yaw: 0.2 }, brows: { inner: 0.7, lift: 0.3 } }, hold: {} }, keys.tally, ctx));
    // Ansel, across the bowl, climbing the crane alone.
    const ay = DECK + 2.2 + t * 0.45;
    fig('ansel', 'ansel-kerf', actAs('ansel-kerf', { mark: [craneLadderX(TOWER, ay) + 0.3, ay, TOWER[2]], facing: -Math.PI / 2, breath: 1, free: ALL, pose: climb(t * 4.5 + 1), hold: {} }, keys.ansel, ctx), { glow: 0.45, shadows: false });
    props.push(<CraneWay key="way" tower={TOWER} deck={DECK} wallZ={-(STAIR.halfZ - 2 * STAIR.ledge) - 0.4} />);
  }

  if (viewKey === 'slip') {
    // Running along the lip; at t0 the stone under her goes, and she goes with it.
    const t0 = momentOf('give', cueAt('crack')[0] ?? 0.55);
    const x = 23.55 - 2.2 * Math.min(t, t0) - 0.6 * Math.max(0, t - t0);
    const fall = Math.max(0, t - t0);
    const drop = 0.5 * 9.81 * fall * fall;
    const fallen = smooth(0, 0.42, fall);
    const z = lerp(LIP2 + 0.22, LIP2 - 0.4, fallen);
    const mark: V3 = [x, groundAt(Math.max(x, 22.4), LIP2 + 0.22) - Math.min(drop, 2.4), z];
    const pose: Pose = fall > 0 ? { lean: lerp(0.28, -0.5, fallen), armL: { fwd: lerp(0.4, 2.7, fallen), out: 0.5, bend: 0.3 }, armR: { fwd: lerp(0.4, 2.3, fallen), out: 0.7, bend: 0.4 }, legL: { fwd: lerp(0.3, 0.9, fallen), bend: 0.6 }, legR: { fwd: lerp(-0.2, 0.3, fallen), bend: 0.9 }, head: { pitch: lerp(0, -0.5, fallen) }, brows: { inner: 0.9, lift: 0.5 } } : { ...run(t * 10.2 + 1), lean: 0.26 };
    if (mark[1] > WATER.act - 1.6) fig('tally', 'tally-brenn', actAs('tally-brenn', { mark, facing: -Math.PI / 2 + fallen * 0.9, breath: 2.2, free: ALL, pose, hold: {} }, keys.tally, ctx));
    props.push(<Crumble key="give" at={[22.3, groundAt(22.3, LIP2 + 0.1), LIP2 + 0.05]} t0={t0} t={t} water={waterY} />);
    props.push(<Splash key="splash" at={[22.37, waterY, LIP2 - 0.38]} t0={t0 + 0.36} t={t} size={1.1} />);
    props.push(<Splash key="splash-s" at={[22.2, waterY, LIP2 - 0.5]} t0={t0 + 0.22} t={t} size={0.35} seed={11} />);
  }

  if (viewKey === 'under') {
    // Sinking slowly, arms up toward the light, legs kicking at nothing. The knot on her wrist.
    const kick = Math.sin(t * 5.2);
    fig(
      'tally',
      'tally-brenn',
      actAs(
        'tally-brenn',
        {
          mark: [22.38, -5.85 - t * 0.18, LIP2 - 0.42],
          facing: 0.35,
          breath: 0,
          free: ALL,
          pose: {
            lean: -0.15,
            head: { pitch: -0.55, roll: 0.1 },
            armL: { fwd: 2.55 + 0.2 * Math.sin(t * 3.1), out: 0.35, bend: 0.25 },
            armR: { fwd: 1.6 + 0.4 * Math.sin(t * 2.6 + 1), out: 0.9, bend: 0.6 },
            legL: { fwd: 0.35 + 0.3 * kick, bend: 0.7 + 0.3 * kick },
            legR: { fwd: 0.2 - 0.3 * kick, bend: 0.6 - 0.2 * kick },
            brows: { inner: 0.95, lift: 0.4 },
          },
          hold: {},
        },
        keys.tally,
        ctx,
      ),
      { glow: 0.3 },
    );
  }

  if (viewKey === 'tor') {
    // Walking toward us with the crate under his left arm; he stops, and his head turns to the water.
    const stop = smooth(0.55, 1.05, t);
    const x = 24.75 - 0.75 * stop;
    const ph = t * 6.6;
    const walkW = 1 - stop;
    const turn = smooth(1.15, 1.6, t);
    const torA = actAs(
      'tor-ashlar',
      {
        mark: on(x, 44.3),
        facing: -Math.PI / 2 - turn * 0.35,
        breath: 1.2,
        free: ALL,
        pose: layer(scalePose(walk(ph, 0.4), walkW), {
          lean: 0.05,
          armL: { fwd: 0.35, out: 0.5, bend: 1.0, twist: 0.4 },
          armR: { fwd: 0.05 * walkW, out: 0.08, bend: 0.3 },
          head: { yaw: -0.85 * turn, pitch: 0.18 - 0.1 * turn },
          brows: { lift: 0.35 * turn, inner: 0.3 * turn, furrow: 0.1 },
        }) as Pose,
        hold: {},
      },
      keys.tor,
      ctx,
    );
    fig('tor', 'tor-ashlar', torA);
    props.push(<Crate key="c1-tor" at={crateUnderArm('tor-ashlar', torA, f)} yaw={torA.facing} />);
  }

  if (viewKey === 'grab' || viewKey === 'cameo') {
    // The turn. The crate goes; he drops to his knees at the lip and reaches; her hand comes up out of
    // the water and he has her wrist; he leans back and hauls. In 'cameo' the haul carries on behind.
    const tg = momentOf('grabAt', cueAt('grab')[0] ?? 0.62);
    const start = viewKey === 'cameo' ? 1 : 0;
    const haul = viewKey === 'cameo' ? smooth(-0.6, 2.4, t) : smooth(tg + 0.35, dur + 0.6, t);
    const lunge = start || smooth(0.1, tg, t);
    const standPose: Pose = { lean: 0.15, head: { pitch: 0.55 }, armL: { fwd: 0.35, out: 0.5, bend: 1.0, twist: 0.4 }, armR: { fwd: 0.35, out: 0.1, bend: 0.4 }, brows: { lift: 0.35, inner: 0.35 } };
    const reachPose: Pose = { ...KNEEL, lean: 1.4, head: { pitch: 0.5 }, armR: { fwd: 1.4, out: 0, bend: 0 }, armL: { fwd: 1.25, out: 0.3, bend: 0.35 }, brows: { lift: -0.2, furrow: 0.75, inner: 0.25 } };
    const haulPose: Pose = { ...KNEEL, lean: 0.85, head: { pitch: 0.55 }, armR: { fwd: 1.05, out: 0, bend: 0.9 }, armL: { fwd: 1.0, out: 0.35, bend: 0.5 }, brows: { lift: -0.4, furrow: 0.9 } };
    const torPose = haul > 0 ? blendPose(reachPose, haulPose, haul) : blendPose(standPose, reachPose, lunge);
    const standAt: V3 = on(GX + 0.42, LIP2 + 0.85);
    const torA = actAs('tor-ashlar', { mark: lerpV(standAt, TOR_KNEEL, lunge), facing: lerp(-2.45, -Math.PI, lunge), breath: 1.8, free: ALL, pose: torPose, hold: {} }, keys.tor, ctx);
    fig('tor', 'tor-ashlar', torA);
    // Tally hangs from his hand once he has her; before that she comes up to meet it.
    const tallyPose: Pose = { lean: -0.08, head: { pitch: -0.55, yaw: 0.1 }, armL: { fwd: 2.7, out: 0.12, bend: 0.12 }, armR: { fwd: 0.55, out: 1.15, bend: 0.5 }, legL: { fwd: 0.25, bend: 0.45 }, legR: { fwd: -0.1, bend: 0.3 }, brows: { inner: 0.95, lift: 0.45 } };
    const tA0: Actor = { mark: [0, 0, 0], facing: 0.05, breath: 2.5, free: ALL, pose: tallyPose, hold: {} };
    const handAt = (a: Actor) => jointOf(skeletonOf('tor-ashlar', a, f), a, 'handR');
    const hangFrom = (h: V3, a: Actor): V3 => {
      const sk = skeletonOf('tally-brenn', a, f);
      return [h[0] - rotY(sk.j.handL as V3, a.facing)[0], h[1] - rotY(sk.j.handL as V3, a.facing)[1], h[2] - rotY(sk.j.handL as V3, a.facing)[2]];
    };
    let tMark: V3;
    let tPose = tallyPose;
    if (t >= tg || start) tMark = hangFrom(handAt(torA), tA0);
    else {
      // Her hand breaking the surface, flailing, rising to his.
      const atGrab = hangFrom(handAt({ ...torA, mark: TOR_KNEEL, facing: -Math.PI, pose: reachPose }), tA0);
      const rise = smooth(tg - 0.42, tg, t);
      const bob = Math.sin(t * 9) * 0.04 * (1 - rise);
      tMark = [atGrab[0] + (1 - rise) * 0.04, atGrab[1] - 0.34 * (1 - rise) + bob, atGrab[2]];
      tPose = { ...tallyPose, armL: { fwd: 2.7 - 0.35 * (1 - rise) * (0.5 + 0.5 * Math.sin(t * 11)), out: 0.12 + 0.25 * (1 - rise), bend: 0.12 + 0.3 * (1 - rise) }, head: { pitch: -0.55 - 0.2 * (1 - rise) } };
    }
    fig('tally', 'tally-brenn', actAs('tally-brenn', { ...tA0, mark: tMark, pose: tPose }, keys.tally, ctx));
    // Water round her where she breaks the surface.
    props.push(<Splash key="churn" at={[tMark[0], waterY, tMark[2] + 0.05]} t0={viewKey === 'grab' ? -0.6 : -3} t={t} size={0.45} seed={17} />);
    // The crate: from under his arm to the stone (grab), or lying where it fell (cameo, until she takes it).
    const dropAt: V3 = [GX + 0.78, groundAt(GX + 0.78, LIP2 + 1.0) + CRATE[1] / 2, LIP2 + 1.0];
    if (viewKey === 'grab') {
      const standA = actAs('tor-ashlar', { mark: standAt, facing: -2.45, breath: 1.8, free: ALL, pose: standPose, hold: {} }, undefined, ctx);
      const held = crateUnderArm('tor-ashlar', standA, f);
      const fall = Math.max(0, t - 0.08);
      const y = Math.max(dropAt[1], held[1] - 0.5 * 9.81 * fall * fall);
      const w = Math.min(1, fall / 0.3);
      const bounce = y <= dropAt[1] + 1e-6 ? Math.abs(Math.sin((fall - 0.3) * 18)) * 0.04 * Math.exp(-(fall - 0.3) * 8) : 0;
      props.push(<Crate key="c1-drop" at={[lerp(held[0], dropAt[0], w), y + bounce, lerp(held[2], dropAt[2], w)]} yaw={lerp(-2.45, -2.2, w)} tilt={[0, 0, w * 0.06]} />);
    }
    if (viewKey === 'cameo') {
      // Cameo comes along T2, stops at the crate, lifts it, and walks off past them with it.
      const reach = smooth(0.95, 1.35, t);
      const lift = smooth(1.45, 1.95, t);
      const away = smooth(2.0, dur, t);
      // v2: in from the east and back the same way with it, so she never crosses behind them.
      const p0: V3 = on(25.3, 45.05);
      const p1: V3 = on(dropAt[0] + 0.45, dropAt[2] + 0.25);
      const p2: V3 = on(26.2, 45.6);
      const arrive = smooth(0, 0.95, t);
      const mark = away > 0 ? lerpV(p1, p2, away) : lerpV(p0, p1, arrive);
      const facing = away > 0 ? lerp(-2.05, -2.05 - 2.85, smooth(0, 0.3, away)) : lerp(-1.75, -2.05, arrive);
      const gait = away > 0 ? walk(t * 6.4, 0.2) : walk(t * 6.4, 1);
      const moving = Math.max(1 - arrive, away > 0.02 ? 1 : 0);
      const carry: Pose = { armL: { fwd: 0.62, out: 0.32, bend: 0.75, twist: 0.5 }, armR: { fwd: 0.62, out: 0.32, bend: 0.75, twist: 0.5 }, head: { pitch: -0.08, yaw: 0.25 * (1 - away) }, lean: -0.04 };
      const bend: Pose = { lean: 0.95, crouch: 0.55, armL: { fwd: 1.25, out: 0.36, bend: 0.25 }, armR: { fwd: 1.25, out: 0.36, bend: 0.25 }, head: { pitch: 0.25 } };
      const still: Pose = { head: { pitch: 0.2, yaw: 0.35 }, brows: { lift: 0.1 } };
      let pose: Pose = lift > 0 ? blendPose(bend, carry, lift) : blendPose(still, bend, reach);
      pose = layer(pose, scalePose(gait, moving * (lift > 0 || reach < 0.01 ? 1 : 0))) as Pose;
      const cameoA = actAs('cameo-vane', { mark, facing, breath: 1, free: ALL, pose, hold: {} }, keys.cameo, ctx);
      fig('cameo', 'cameo-vane', cameoA);
      const inHands = carried('cameo-vane', cameoA, f);
      props.push(<Crate key="c1-cameo" at={lift > 0 ? inHands : dropAt} yaw={lift > 0 ? cameoA.facing : -2.2} />);
    }
  }

  if (viewKey === 'ledge' || viewKey === 'over') {
    // On hands and knees, coughing up the quarry. Then the cannons, now the scramble is over: she
    // flinches at each one and counts. Tor stands over her by the lip; after his line he goes along T2.
    // 'over' is the reverse: low, from her, up at him.
    // set.coughs 'none': past the coughing (the close shot of her count), so no fits without a sound.
    const coughAt = cueAt('cough');
    const fits = setting<string>(shot, 'coughs', 'auto') === 'none' ? [] : viewKey === 'ledge' ? [0.3, 0.75, 1.15] : [];
    const c = pulses(t, coughAt.length ? coughAt.slice(0, 3) : fits, 0.09);
    const booms = cueAt('cannon');
    const hit = pulses(t, booms, 0.14);
    const counting = viewKey === 'over' ? 1 : booms.length ? smooth(booms[0] - 0.05, booms[0] + 0.35, t) : smooth(1.6, 2.0, t);
    if (viewKey === 'ledge') fig(
      'tally',
      'tally-brenn',
      actAs(
        'tally-brenn',
        {
          mark: TALLY_LEDGE,
          facing: 0,
          breath: 2.6,
          free: ALL,
          pose: {
            lean: 1.15 + c * 0.12,
            head: { pitch: 0.3 + c * 0.35 - counting * 0.3 + hit * 0.15 },
            shoulders: { raise: c * 0.025 + hit * 0.03 },
            armL: { fwd: 1.15, out: 0.12, bend: 0 },
            armR: { fwd: 1.15, out: 0.12, bend: 0 },
            legL: { fwd: 0, out: 0.1, bend: 1.62 },
            legR: { fwd: 0, out: 0.1, bend: 1.62 },
            brows: { inner: 0.8, lift: 0.2 + hit * 0.25, furrow: 0.2 },
          },
          hold: {},
        },
        keys.tally,
        ctx,
      ),
    );
    // He stands by the lip behind her, then walks off along T2 (to our right in both views).
    const go = momentOf('torGoes', viewKey === 'over' ? dur - 1.0 : dur + 100);
    const leave = smooth(go, go + 1.2, t);
    const turned = smooth(go - 0.2, go + 0.3, t);
    const torMark: V3 = lerpV(on(GX + 0.35, LIP2 + 0.3), on(GX + 2.2, LIP2 + 0.85), leave);
    fig(
      'tor',
      'tor-ashlar',
      actAs(
        'tor-ashlar',
        { mark: torMark, facing: lerp(TOR_AT_HER, Math.PI / 2, turned), breath: 1.6, free: leave > 0 ? ALL : ['head', 'lean'], pose: layer({ lean: lerp(0.08, 0.04, turned), head: { pitch: lerp(0.65, 0.1, turned) }, brows: { lift: -0.2, furrow: 0.5 } }, scalePose(walk(t * 6.5), smooth(go, go + 0.3, t))) as Pose, hold: {} },
        keys.tor,
        ctx,
      ),
    );
  }

  if (viewKey === 't1') {
    // Tally at the lip of T1, wet through, watching him go. He knocks on the wall as he walks, and her
    // two fingers tap her thigh a beat after each knock: she is counting them.
    const knockAt = cueAt('knock1');
    const knocks = knockAt.length ? knockAt : [0.7, 1.7, 2.7];
    const k = pulses(t, knocks, 0.07);
    const tap = pulses(t, knocks.map((x) => x + 0.22), 0.05);
    fig(
      'tally',
      'tally-brenn',
      actAs('tally-brenn', { mark: [22.2, RIM, 47.95], facing: Math.PI / 2 + 0.35, breath: 1.8, free: ['head', 'armL', 'armR'], pose: { head: { pitch: 0.55, yaw: -0.1 }, shoulders: { raise: 0.012, fwd: 0.012 }, armL: { fwd: 0.1, out: 0.04, bend: 0.2 }, armR: { fwd: 0.1 + tap * 0.07, out: 0.04, bend: 0.2 + tap * 0.12, twist: 0.3 }, brows: { inner: 0.65, lift: 0.1 } }, hold: {} }, keys.tally, ctx),
    );
    const x = 24.4 + 1.05 * t;
    const zWall = faceZ(x + 0.2, -2.6);
    fig(
      'tor',
      'tor-ashlar',
      actAs(
        'tor-ashlar',
        {
          mark: on(x, zWall - 0.62),
          facing: Math.PI / 2,
          breath: 1.2,
          free: ALL,
          pose: layer(walk(t * 6.2, 0.5), { armR: { fwd: 0.55 + k * 0.12, out: 0.85 - k * 0.1, bend: 0.6 + k * 0.35 }, head: { yaw: -0.25 - k * 0.15, pitch: 0.1 } }) as Pose,
          hold: {},
        },
        keys.tor,
        ctx,
      ),
    );
    props.push(<IronLadder key="iron" x={IRON_X} bottom={IRON.bottom} top={IRON.top} wall={IRON.wall} />);
  }

  if (viewKey === 'ivo') {
    // Ivo out of the fog, his scarf trailing: hands on his knees to get his breath, then straight.
    const arrive = smooth(0, 1.5, t);
    const mark = lerpV(on(23.75, 54.6), on(23.7, 49.5), arrive);
    // Facing her as he walks, then turned a little to us once he stops (v2).
    const settle = smooth(1.3, 2.2, t);
    const blown = smooth(1.35, 1.6, t) * (1 - smooth(2.15, 2.55, t));
    const gait = scalePose(walk(t * 7.4, 1, 0.42), 1 - smooth(1.2, 1.5, t));
    fig(
      'ivo',
      'ivo-sett',
      actAs(
        'ivo-sett',
        {
          mark,
          facing: lerp(Math.PI + 0.06, Math.PI - 0.5, settle),
          breath: 2.4,
          free: ALL,
          pose: layer(gait, { lean: 0.1 + blown * 0.55, head: { pitch: 0.1 - blown * 0.2, yaw: 0.1 }, armL: { fwd: 0.2 + blown * 0.75, out: 0.1, bend: 0.3 + blown * 0.2 }, armR: { fwd: 0.2 + blown * 0.75, out: 0.1, bend: 0.3 + blown * 0.2 }, legL: { bend: blown * 0.25 }, legR: { bend: blown * 0.25 }, brows: { lift: 0.25, inner: 0.35 } }) as Pose,
          hold: {},
        },
        keys.ivo,
        ctx,
      ),
    );
    fig('tally', 'tally-brenn', actAs('tally-brenn', { mark: on(23.55, 48.6), facing: 0.6, breath: 1.6, free: ['head'], pose: { head: { pitch: 0.15, yaw: -0.2 }, shoulders: { raise: 0.014 }, brows: { inner: 0.5 } }, hold: {} }, keys.tally, ctx));
  }

  // ---------------------------------------------------------------- the world
  const fogColor = view.under ? '#0A1C17' : '#4A4C50';
  const shade = view.shade;
  const day = (
    <>
      <Sky horizon="#76787C" zenith="#2A2B2F" ground="#1C1D20" glow="#8C877B" glowDir={SUN} glowSize={0.45} env={0.9} />
      <hemisphereLight args={['#9EA0A3', '#25262A', 0.62]} />
      <SunLight at={shade.at} span={shade.span} intensity={1.55} />
      {view.fill ? <pointLight position={view.fill.at} intensity={view.fill.intensity} distance={view.fill.distance} decay={2} color="#C8CBD1" /> : null}
      <Quarry waterBelow={2} frame={f} waterAt={waterY} />
      {/* Morning fog: a ceiling over the bowl, and banks lying on the water. */}
      {/* The ceiling is two sheets, one facing down for the views under it, one up for the crane above it. */}
      <FogBank at={[18, FOG_CEILING - 0.6, 30]} size={[130, 100]} rotation={[Math.PI / 2, 0, 0]} opacity={0.5} seed={3} frame={f} color="#A8AAAE" />
      <FogBank at={[18, FOG_CEILING + 0.4, 30]} size={[130, 100]} opacity={0.62} seed={4} frame={f} color="#B4B6BA" />
      <FogBank at={[4, waterY + 1.6, 6]} size={[90, 6]} rotation={[0, 0, 0]} opacity={0.16} seed={9} frame={f} color="#A9ABAF" />
      <FogBank at={[-4, waterY + 2.6, -24]} size={[90, 9]} rotation={[0, 0, 0]} opacity={0.2} seed={7} frame={f} color="#A9ABAF" />
      <LightShaft from={[SUN[0] * 70 + 10, SUN[1] * 70, SUN[2] * 70 + 20]} to={[14, waterY, 22]} radius={8} opacity={0.06} />
      <LightShaft from={[SUN[0] * 70 + 30, SUN[1] * 70, SUN[2] * 70]} to={[30, waterY, 2]} radius={6} opacity={0.045} />
      <Motes box={[cam.pos[0] - 6, cam.pos[1] - 3, cam.pos[2] - 8, cam.pos[0] + 6, cam.pos[1] + 3, cam.pos[2] + 2]} count={110} frame={f} size={0.035} opacity={0.3} />
      {people.length ? <Crowd people={people} glow={0.12} seed={23} faces={{ from: cam.pos, range: 9 }} dress={ARENA} /> : null}
    </>
  );
  const under = (
    <>
      <hemisphereLight args={['#5E8F7B', '#03100C', 0.7]} />
      <SunLight at={shade.at} span={shade.span} intensity={0.9} color="#A9D2BE" />
      <Quarry waterBelow={2} frame={f} waterAt={waterY} />
      <SurfaceFromBelow y={waterY} at={[22.6, 0, 42.4]} frame={f} />
      <LightShaft from={[23.4, waterY, 41.6]} to={[22.2, waterY - 4, 42.9]} radius={0.9} opacity={0.16} color="#B9DCCB" />
      <LightShaft from={[21.6, waterY, 42.0]} to={[21.9, waterY - 4.5, 43.0]} radius={0.6} opacity={0.1} color="#B9DCCB" />
      <Bubbles from={[22.4, -5.1, LIP2 - 0.4]} top={waterY} t={t} count={70} drift={[0.32, -0.12]} />
      <Silt box={[20.5, -7.2, 40.5, 24.5, waterY - 0.1, 43.1]} t={t} />
    </>
  );

  return (
    <Stage width={width} height={height} background={view.under ? '#06120F' : '#45474B'} fog={{ color: fogColor, density: view.fog }} exposure={view.under ? 1.15 : 1.02} cam={cam} lens={lens} air={view.under ? { kind: 'mist', density: 0.7, opacity: 0.12, color: '#B9DCCB', seed: 40 } : { kind: 'grit', density: 1, seed: 40, wind: [0.3, 0, 0.12] }}>
      {view.under ? under : day}
      {/* Three birds circling high over the arena. */}
      {view.under ? null : <Birds anchor={camAt(path, 0, view.cam)} frame={f} count={3} distance={50} radius={10} size={1.5} color="#26272B" seed={71} />}
      {props}
      {figs}
    </Stage>
  );
};

// ------------------------------------------------------------------ helpers
/** A pose with every number scaled (a gait faded in or out). */
function scalePose(p: Pose, k: number): Pose {
  const s = (v: unknown): unknown => (typeof v === 'number' ? v * k : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v as object).map(([a, b]) => [a, s(b)])) : v);
  return s(p) as Pose;
}
/** Two poses mixed, number by number (missing numbers count as 0). */
function blendPose(a: Pose, b: Pose, w: number): Pose {
  return layer(scalePose(a, 1 - w), scalePose(b, w)) as Pose;
}
/** Where a crate rides under someone's left arm: against the hip, under the hand. */
function crateUnderArm(who: string, a: Actor, frame: number): V3 {
  const sk = skeletonOf(who, a, frame);
  const hip = jointOf(sk, a, 'hipL');
  const hand = jointOf(sk, a, 'handL');
  const out = rotY([0.2, 0, 0.05], a.facing);
  return [lerp(hip[0], hand[0], 0.5) + out[0], hand[1] - CRATE[1] / 2 + 0.06, lerp(hip[2], hand[2], 0.5) + out[2]];
}
/** Where a crate is when carried in front in both hands: between them, a little below. */
function carried(who: string, a: Actor, frame: number): V3 {
  const sk = skeletonOf(who, a, frame);
  const l = jointOf(sk, a, 'handL');
  const r = jointOf(sk, a, 'handR');
  return [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2 - 0.06, (l[2] + r[2]) / 2];
}
