// The Stair at night (File 005, "Faces in the Fog"). At nightfall the arena casts the day's dead onto
// the fog over the bowl, one face at a time in district order, each in its district's colour, and
// that light is all the light there is. Night one: Tally and Ivo on the near rim. Night two: the four
// of them in the T3 tunnel mouth on the far wall, seen from inside.
//
// Slots: tally, ivo, tor, wynn. Views (shot.set.view): 'rim', 'sky', 'tally', 'ivo' (night one), and
// 'mouth' (night two). The faces come from shot.set.faces (keys in kit/faces.ts), one per 'face' cue,
// in order; shot.set.held is a face already up as the shot opens; shot.set.facesOff puts the last out. Tally's two fingers tap on each 'tap' cue.
import React from 'react';
import { Stage, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { FogBank, Motes } from '../three/fx';
import { Figure, type FigureProps } from '../three/figure/Figure';
import { layer, type Pose } from '../three/figure/rig';
import { lipZ } from '../three/sets/Quarry';
import { FaceLight, FogFace } from '../three/sets/FogFace';
import { QuarryOpen, Tunnel, inTunnel } from '../three/sets/Tunnel';
import { facesAt } from '../kit/faces';
import { actAs, kitFor, pulses, setting, type Actor, type ShotCtx } from './acting';
import { ALL, SIT, facingTo, lerp, smooth } from './gait';
import { camOf, cueTimes, lensOf, momentOf, viewOf, type View } from './shotkit';
import { FOG_CEILING, onStone } from './stair23';

// ------------------------------------------------------------------ where
/** Night one: on the near rim, back from the T1 lip, looking out over the bowl. */
const TALLY_1 = onStone(23.5, lipZ(1, 23.5) + 1.15);
const IVO_1 = onStone(24.62, lipZ(1, 24.62) + 1.25);
/** Where night one's faces hang in the fog, and how big (head radius, metres). */
const FACE_1: V3 = [23, 17, -2];
const R_1 = 6.5;
/** Night two: lower over the bowl, turned to the far wall and the mouth. */
const FACE_2: V3 = [15, 8, 6];
const R_2 = 5.2;
/** Night two, in the mouth: Tally and Ivo sit on the sill, Tor stands at its edge, Wynn sits deeper in. */
const TALLY_2 = inTunnel(0.42, -0.32);
// Ivo sits a little further from the wall than Tor's knees reach (at lateral 0.42 his head sat in
// front of Tor's legs and read as part of him).
const IVO_2 = inTunnel(0.62, 0.15);
const TOR_2 = inTunnel(0.18, 0.78);
const WYNN_2 = inTunnel(2.1, -0.3);

type NightView = View & { night: 1 | 2 };

const VIEWS: Record<string, NightView> = {
  // From behind them, low: two small figures on the rim, and the face high on the fog over the bowl.
  rim: {
    night: 1,
    cam: { pos: [24.1, 1.5, 54.6], look: [23.4, 7.0, 22], fov: 48 },
    to: { pos: [24.08, 1.47, 54.15], look: [23.4, 7.1, 22], fov: 47 },
    lens: { focus: [24.0, 0.8, 48.8], range: 30, bokeh: 0.8, bloom: 0.9, bloomThreshold: 0.74, vignette: 0.72 },
    fog: 0.0055,
  },
  // Low behind Tally, looking up past her: the face fills the fog; her head dark and soft at lower left.
  sky: {
    night: 1,
    cam: { pos: [23.74, 0.6, 50.55], look: [23.1, 10.0, 15], fov: 38 },
    to: { pos: [23.74, 0.58, 50.42], look: [23.1, 10.2, 15], fov: 37 },
    lens: { focus: FACE_1, range: 60, bokeh: 1.1, bloom: 1.0, bloomThreshold: 0.6, vignette: 0.74 },
    fog: 0.0055,
  },
  // Her face, from out over the drop: lit by the face she is looking at. Ivo soft at the right.
  tally: {
    night: 1,
    cam: { pos: [23.28, 0.5, 46.95], look: [23.52, 0.74, 48.75], fov: 30 },
    to: { pos: [23.3, 0.52, 47.15], look: [23.52, 0.74, 48.75], fov: 29 },
    lens: { focus: [23.5, 0.74, 48.65], range: 0.7, bokeh: 2.6, bloom: 0.8, bloomThreshold: 0.65, vignette: 0.74 },
    fog: 0.0055,
  },
  // Ivo's face, the same way: the colours change on him; Tally soft at the left.
  ivo: {
    night: 1,
    cam: { pos: [24.8, 0.48, 46.95], look: [24.6, 0.8, 48.85], fov: 32 },
    to: { pos: [24.78, 0.5, 47.1], look: [24.6, 0.8, 48.85], fov: 31 },
    lens: { focus: [24.6, 0.8, 48.75], range: 0.7, bokeh: 2.6, bloom: 0.8, bloomThreshold: 0.65, vignette: 0.74 },
    fog: 0.0055,
  },
  // Night two, from inside the tunnel: the four in the mouth, the faces on the fog beyond them.
  mouth: {
    night: 2,
    cam: { pos: inTunnel(4.6, 0.2, 0.75), look: [19.8, -4.2, -10], fov: 50 },
    to: { pos: inTunnel(4.42, 0.2, 0.75), look: [19.8, -4.0, -10], fov: 49 },
    lens: { focus: TALLY_2, range: 3.5, bokeh: 1.4, bloom: 0.95, bloomThreshold: 0.6, vignette: 0.76 },
    fog: 0.006,
  },
};

// ------------------------------------------------------------------ the scene
export const NightScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { t, frame: f } = ctx;
  const { key: viewKey, view } = viewOf(ctx, VIEWS, 'rim');
  const cam = camOf(ctx, view);
  const lens = lensOf(ctx, view);
  const keys = ctx.shot.act ?? {};
  const night = view.night;

  // The faces: one per 'face' cue, in the order shot.set.faces gives.
  // A face already up when the shot opens (set.held) stays until the first cue strikes the next.
  const held = setting<string | null>(ctx.shot, 'held', null);
  const faceKeys = [...(held ? [held] : []), ...setting<string[]>(ctx.shot, 'faces', [])];
  const faceTimes = [...(held ? [-10] : []), ...cueTimes(ctx, 'face')];
  const on = facesAt(faceTimes, faceKeys, t, momentOf(ctx, 'facesOff', Infinity));
  const lit = on.reduce((m, x) => Math.max(m, x.alpha), 0);
  const at = night === 1 ? FACE_1 : FACE_2;
  const radius = night === 1 ? R_1 : R_2;
  const audience: V3 = night === 1 ? [24, 1.2, 48.7] : [22, -9.6, -38.8];

  const figs: React.ReactNode[] = [];
  const fig = (slot: string, who: string, a: Actor, extra: Partial<FigureProps> = {}) => {
    figs.push(<Figure key={slot} who={who} at={a.mark} facing={a.facing} pose={a.pose} breath={a.breath} hold={a.hold} free={a.free} {...kitFor(ctx, who)} glow={0.08} {...extra} />);
  };
  /** A sitting figure, turned to the faces, head tipped back to look up at them. */
  const sitter = (who: string, mark: V3, look: number, more: Pose = {}): Actor => ({
    mark,
    facing: facingTo(mark, at),
    breath: 1.1,
    free: ALL,
    pose: layer(SIT, { head: { pitch: -look, yaw: 0 } }, more) as Pose,
    hold: {},
  });

  if (night === 1) {
    // Tally counts the faces: her two fingers tap her knee on each 'tap' cue. On the third face (Davin)
    // the tapping stops and her head comes down a little.
    const taps = pulses(t, cueTimes(ctx, 'tap'), 0.06);
    // No stillAt (s02, s05): she never stops. (smooth() of an edge at Infinity was NaN, and the NaN
    // head pitch took her head and neck out of the frame.)
    const still = momentOf(ctx, 'stillAt', Infinity);
    const sink = Number.isFinite(still) ? smooth(still, still + 1.2, t) : 0;
    fig('tally', 'tally-brenn', actAs('tally-brenn', sitter('tally-brenn', TALLY_1, lerp(0.42, 0.22, sink), { armR: { bend: taps * 0.25, twist: taps * 0.2 }, brows: { inner: 0.45 + 0.35 * sink, lift: 0.1 } }), keys.tally, ctx));
    // Ivo looks up at them too, until he looks at her (keys from the script turn his head).
    fig('ivo', 'ivo-sett', actAs('ivo-sett', sitter('ivo-sett', IVO_1, 0.4, { brows: { inner: 0.4, lift: 0.15 } }), keys.ivo, ctx));
  } else {
    // Night two: Tally and Ivo sit on the sill, Tor stands at the edge of the mouth, Wynn sits deeper in
    // with her back to the opening and her lamp at her feet. She does not look at the sky.
    const taps = pulses(t, cueTimes(ctx, 'tap'), 0.06);
    fig('tally', 'tally-brenn', actAs('tally-brenn', sitter('tally-brenn', TALLY_2, 0.38, { armR: { bend: taps * 0.25, twist: taps * 0.2 }, brows: { inner: 0.5 } }), keys.tally, ctx));
    fig('ivo', 'ivo-sett', actAs('ivo-sett', sitter('ivo-sett', IVO_2, 0.36), keys.ivo, ctx));
    fig('tor', 'tor-ashlar', actAs('tor-ashlar', { mark: TOR_2, facing: facingTo(TOR_2, at) - 0.25, breath: 0.9, free: ['head'], pose: { head: { pitch: -0.3, yaw: 0 }, brows: { inner: -0.1, lift: -0.1 } }, hold: {} }, keys.tor, ctx));
    fig('wynn', 'wynn-davey', actAs('wynn-davey', { mark: WYNN_2, facing: Math.PI + 0.25, breath: 1.3, free: ALL, pose: layer(SIT, { head: { pitch: 0.55 }, brows: { inner: 0.3, furrow: 0.3 } }) as Pose, hold: {} }, keys.wynn, ctx));
  }

  // ---------------------------------------------------------------- the world
  const faceLights = on.map((x) => (
    <FaceLight key={`l${x.index}`} face={x.key} from={at} target={night === 1 ? [24, 0.6, 48.6] : TALLY_2} intensity={1.35 * x.alpha} span={night === 1 ? 5 : 7} shadows={x.alpha > 0.2} />
  ));
  const faces = on.map((x) => <FogFace key={`f${x.index}`} face={x.key} at={at} radius={radius} toward={audience} alpha={x.alpha} frame={f} gain={1.05} />);
  const wick = night === 2 ? inTunnel(1.95, -0.32, 0.16) : null;
  const flicker = 0.82 + 0.18 * Math.sin(f * 0.9) * Math.sin(f * 0.37 + 1);

  return (
    <Stage width={width} height={height} background="#08090C" fog={{ color: '#121419', density: view.fog }} exposure={1.12} cam={cam} lens={lens} air={{ kind: 'mist', density: 1.1, seed: 37, wind: [0.08, 0, 0] }}>
      <Sky horizon="#1B1E25" zenith="#050608" ground="#040405" glow="#3C3F48" glowDir={[-0.3, 0.5, -0.8]} glowSize={0.4} env={0.25} />
      <hemisphereLight args={['#2C3240', '#0A0B0E', night === 1 ? 0.34 : 0.12]} />
      {/* The fog's own faint glow when a face is up: a wide, soft wash from over the bowl. */}
      <directionalLight position={[at[0], at[1] + 30, at[2]]} intensity={0.12 + 0.18 * lit} color="#9AA3B4" />
      {faceLights}
      {night === 1 ? <QuarryOpen waterBelow={2} frame={f} /> : <QuarryOpen waterBelow={4} frame={f} shadows={false} />}
      {night === 2 ? <Tunnel /> : null}
      {wick ? <pointLight position={wick} intensity={3.2 * flicker} distance={7} decay={2} color="#F07A2A" castShadow={false} /> : null}
      {/* The fog: the ceiling over the bowl, and a bank lying low on the water. */}
      <FogBank at={[14, FOG_CEILING - 0.6, 10]} size={[140, 110]} rotation={[Math.PI / 2, 0, 0]} opacity={0.32} seed={3} frame={f} color="#262931" />
      <FogBank at={[8, (night === 1 ? -4.4 : -12) + 2.2, -6]} size={[100, 7]} opacity={0.14} seed={9} frame={f} color="#30333C" />
      {faces}
      <Motes box={[cam.pos[0] - 5, cam.pos[1] - 2, cam.pos[2] - 7, cam.pos[0] + 5, cam.pos[1] + 3, cam.pos[2] + 1]} count={90} frame={f} size={0.03} opacity={0.22} fall={0.0015} />
      {figs}
    </Stage>
  );
};
