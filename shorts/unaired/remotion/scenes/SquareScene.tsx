// The reaping square, District 5, at dawn: every square shot of a file. The set, the crowd and the
// light are the style board's; who stands where, the camera and the acting come from the shot.
//
// Slots: tally (front row of the sixteens, aisle end), davin (front row of the boys' thirteens, aisle
// end), margit and nim (at the families' rope), tertius (on the stage: at the microphone, at the girls'
// ball with set.tertius = 'ball', at the boys' with 'ballB'), hollis (seated on the stage, as victors
// are), archivist (back row, at the edge of the families).
// Settings: tap (Tally's fingers tap on every line start), nimTap (Nim taps a steady count).
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Stage, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { Birds, FogBank, Motes } from '../three/fx';
import { mountains } from '../three/terrain';
import { TurbineRidge } from '../three/sets/District5';
import { BALL, MIC, ReapingSquare, ROPE_Z, SQUARE, penZ, squareCrowd } from '../three/sets/Square';
import { SquareDress } from '../three/sets/SquareDress';
import { Crowd, DRESS, crowdReactions, type CrowdSet } from '../three/figure/Crowd';
import { Figure } from '../three/figure/Figure';
import { actAs, camAt, kitOff, lensAt, pulses, setting, shotDepth, type Actor, type ShotCtx } from './acting';
import { Sun, shadowReach } from './Sun';

// The far layer is painted, not fogged: flat tones a step darker than the sky, so the ridge and its
// turbines stay readable through fog that swallows everything else past the square.
const far = {
  ridge: mountains({ inner: 170, outer: 560, peak: 80, seed: 52, cell: 18 }),
  ridgeMat: new THREE.MeshBasicMaterial({ color: '#8E949C', fog: false }),
  turbine: new THREE.MeshBasicMaterial({ color: '#868C94', fog: false }),
  beacon: new THREE.MeshBasicMaterial({ color: '#F4D03F', fog: false, toneMapped: false }),
};

/** Where everyone stands. The crowd leaves them room. */
export const MARK = {
  tally: [-2.45, 0, penZ(16) + 0.6] as V3,
  // District 5's boy: the girls' side mirrored, two pens further back.
  davin: [2.45, 0, penZ(13) + 0.6] as V3,
  margit: [-1.2, 0, ROPE_Z + 0.4] as V3,
  // Far enough from her mother that Nim reaches up and across to hold her hand, as an eight-year-old does.
  nim: [-0.45, 0, ROPE_Z + 0.36] as V3,
  archivist: [-7.6, 0, SQUARE.onlookers + 4.1] as V3,
  // On the stage (its floor is 1.5 m up): beside the girls' ball, behind the microphone, in a chair.
  ball: [-BALL.x + BALL.r + 0.21, SQUARE.stage.h, BALL.z + 0.08] as V3,
  ballB: [BALL.x - BALL.r - 0.21, SQUARE.stage.h, BALL.z + 0.08] as V3,
  mic: [MIC.x, SQUARE.stage.h, MIC.z - 0.42] as V3,
  chair: [1.5, SQUARE.stage.h, SQUARE.stage.z - 2.1 + 0.12] as V3,
};
const near = (p: { at: V3 }, m: V3, r: number) => Math.hypot(p.at[0] - m[0], p.at[2] - m[2]) < r;
const PEOPLE = squareCrowd({ skip: (p) => near(p, MARK.tally, 0.6) || near(p, MARK.davin, 0.6) || near(p, MARK.margit, 0.6) || near(p, MARK.nim, 0.5) || near(p, MARK.archivist, 0.9) });

/** Distance in plan from a point to the camera's path through a shot. */
const toPath = (q: V3, a: V3, b: V3) => {
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const L = dx * dx + dz * dz;
  const u = L > 1e-9 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[2] - a[2]) * dz) / L)) : 0;
  return Math.hypot(q[0] - (a[0] + u * dx), q[2] - (a[2] + u * dz));
};
/**
 * Nobody stands within `r` of where the camera travels in this shot (the crew is standing there).
 * With `sight` (a point the shot must see, from set.sight), the few people standing on the line from
 * the lens to it step out of it too: the gap opens in front of what we look at, and everyone either
 * side of it stays, framing it. In the families, it reads as a space nobody chose to stand in.
 */
const clearOfCamera = (shot: ShotCtx['shot'], sight?: V3, r = 0.9, body = 0.3) => {
  const a = shot.cam?.from.pos;
  if (!a) return <T extends { at: V3 }>(list: T[]) => list;
  const b = shot.cam?.to?.pos ?? a;
  return <T extends { at: V3 }>(list: T[]) =>
    list.filter((p) => toPath(p.at, a, b) > r && (!sight || (toPath(p.at, a, sight) > body && toPath(p.at, b, sight) > body)));
};

const SEATED = { legL: { fwd: 1.5, bend: 1.5 }, legR: { fwd: 1.45, bend: 1.4 }, lean: -0.04 };

export const SquareScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { shot, t, dur, frame: f } = ctx;
  const home = { pos: [-2.2, 3.4, -15.5] as V3, look: [-4, 1.2, 10] as V3, fov: 40 };
  const cam = camAt(shot.cam, t / dur, home);
  // Only the district lights should bloom; paper catching the dawn should not.
  const lens = lensAt(shot.lens, t / dur, { focus: [-2.4, 1.5, -7], range: 22, bokeh: 1.6, bloom: 0.45, bloomThreshold: 0.94, vignette: 0.55 });
  const depth = shotDepth(cam, lens);
  const around = lens.focus ?? cam.look;
  const reach = setting<number>(shot, 'shadow', shadowReach(depth, cam.fov));
  const keys = shot.act ?? {};
  const people = useMemo(() => {
    const keep = clearOfCamera(shot, setting<V3 | undefined>(shot, 'sight', undefined));
    return { kids: keep(PEOPLE.kids), families: keep(PEOPLE.families), keepers: keep(PEOPLE.keepers) };
  }, [shot.id]);

  // Tally counts: two fingers tap her thigh on every number she says.
  const tapAt = setting(shot, 'tap', false) ? ctx.lines.filter((l) => l.who === 'tally-brenn').map((l) => l.start + 0.04) : [];
  const tap = pulses(t, tapAt, 0.09);
  const tally = actAs('tally-brenn', { mark: MARK.tally, facing: Math.PI, breath: 1.4, pose: { head: { pitch: 0.1 }, armR: { fwd: 0.05 + tap * 0.1, out: 0.02, bend: 0.12 + tap * 0.42 } }, hold: {} }, keys.tally, ctx);

  // Nim keeps her own count: a tap every second, the way her sister taught her.
  const nimTap = setting(shot, 'nimTap', false) ? pulses((t % 1 + 1) % 1, [0.15], 0.08) : 0;
  // Nim's left hand is up in her mother's right: the two hands are solved to meet at the rope.
  const nim = actAs(
    'nim-brenn@8',
    { mark: MARK.nim, facing: Math.PI + 0.08, breath: 1.2, free: ['armL', 'armR'], pose: { head: { pitch: -0.12, yaw: 0.05 }, armL: { fwd: 0, out: 1.05, bend: 0.43, twist: 0 }, armR: { fwd: 0.05, out: 0.07, bend: 0.16 + nimTap * 0.28 } }, hold: {} },
    keys.nim,
    ctx,
  );
  // Margit holds Nim's hand at the rope; she hums the turbines' note when she is upset.
  const margit = actAs(
    'margit-brenn',
    { mark: MARK.margit, facing: Math.PI - 0.04, breath: 1, free: ['armR', 'armL'], pose: { head: { pitch: 0.08 }, armR: { fwd: -0.11, out: 0.15, bend: 0.55, twist: 0 }, armL: { fwd: 0.06, out: 0.06, bend: 0.2 } }, hold: {} },
    keys.margit,
    ctx,
  );

  // Davin keeps still and breathes fast: a small boy in a big coat.
  const davin = actAs('davin-strake', { mark: MARK.davin, facing: Math.PI, breath: 1.8, pose: { head: { pitch: 0.14 } }, hold: {} }, keys.davin, ctx);

  // The escort: at the microphone by default, at the girls' ball or the boys' for the draws.
  const where = setting<string>(shot, 'tertius', 'mic');
  const tertius = actAs(
    'tertius-bloom',
    where === 'ball'
      ? { mark: MARK.ball, facing: -Math.PI / 2, breath: 1, pose: { head: { pitch: -0.1 } }, hold: {} }
      : where === 'ballB'
        ? { mark: MARK.ballB, facing: Math.PI / 2, breath: 1, pose: { head: { pitch: -0.1 } }, hold: {} }
        : { mark: MARK.mic, facing: 0, breath: 1, pose: { head: { pitch: 0.12 } }, hold: {} },
    keys.tertius,
    ctx,
  );
  const hollis = actAs('hollis-vale', { mark: MARK.chair, facing: 0, breath: 0.8, pose: { ...SEATED, head: { pitch: 0.16 } }, hold: {} }, keys.hollis, ctx);
  const archivist = actAs(
    'archivist',
    {
      mark: MARK.archivist,
      facing: Math.PI - 0.25,
      breath: 0.6,
      pose: { head: { pitch: 0.05, yaw: 0.25 }, armL: { fwd: 0.55, out: 0.05, bend: 1.55, twist: 1.2 }, armR: { fwd: 0.5, out: 0.05, bend: 1.6, twist: 1.25 } },
      hold: { L: 'thread' },
    },
    keys.archivist,
    ctx,
  );
  // The crowd's reactions this shot (set.crowd): heads turning to a name, relief, eyes on their feet.
  const cs = (shot.set?.crowd ?? {}) as CrowdSet;
  const react = { t, list: crowdReactions(cs, ctx, { mic: [MIC.x, 2.9, MIC.z], ball: [-BALL.x, 2.6, BALL.z], ballB: [BALL.x, 2.6, BALL.z], tally: MARK.tally, davin: MARK.davin }) };
  const off = (who: string) => kitOff(ctx.sc, who, ctx.index);
  const fig = (who: string, a: Actor, extra: Partial<React.ComponentProps<typeof Figure>> = {}) => (
    <Figure who={who} at={a.mark} facing={a.facing} pose={a.pose} breath={a.breath} hold={a.hold} free={a.free} without={off(who.split('@')[0])} {...extra} />
  );

  return (
    <Stage width={width} height={height} background="#8D939B" fog={{ color: '#9A9FA6', density: 0.021 }} exposure={1.0} cam={cam} lens={lens} air={{ kind: 'dust', density: 0.9, opacity: 0.45, seed: 41, wind: [0.06, 0, 0.03] }}>
      {/* Dawn birds wheeling over the square. */}
      <Birds anchor={camAt(shot.cam, 0, home)} frame={f} count={5} distance={42} radius={9} size={1.4} seed={51} />
      <Sky horizon="#A3A8AF" zenith="#4E5560" ground="#2B2C2F" glow="#DCC9A4" glowDir={[0.5, 0.07, -1]} glowSize={0.5} env={0.65} />
      {/* Dawn behind the Justice Building: low, warm, throwing the square's shadows toward the families. */}
      <Sun dir={[55, 20, -105]} around={[around[0], 0, around[2]]} r={reach} intensity={1.9} color="#E8D7B6" />
      <group>
        <mesh geometry={far.ridge} material={far.ridgeMat} />
        <TurbineRidge from={[-150, 0, -235]} to={[170, 0, -250]} count={10} h={50} frame={f} mat={far.turbine} light={far.beacon} seed={9} />
        <TurbineRidge from={[-140, 0, 245]} to={[120, 0, 232]} count={9} h={50} frame={f} mat={far.turbine} light={far.beacon} seed={4} />
      </group>
      <ReapingSquare />
      <SquareDress />
      <Crowd people={people.kids} glow={0.1} seed={21} faces={{ from: cam.pos, range: 11 }} dress={DRESS.reaping} life={1.2 * (cs.life ?? 1)} frame={f} react={react} murmur={cs.murmur} />
      <Crowd people={people.families} glow={0.08} seed={22} faces={{ from: cam.pos, range: 11 }} dress={DRESS.families} life={cs.life} frame={f} react={react} murmur={cs.murmur} />
      <Crowd people={people.keepers} glow={0.16} seed={23} life={0.25} frame={f} react={react} stance="attention" />
      {fig('tally-brenn', tally, { glow: 0.2 })}
      {ctx.sc.cast.includes('davin-strake') ? fig('davin-strake', davin, { glow: 0.16 }) : null}
      {fig('margit-brenn', margit, { glow: 0.14 })}
      {fig('nim-brenn@8', nim, { glow: 0.16 })}
      {fig('tertius-bloom', tertius, { glow: 0.16 })}
      {fig('hollis-vale', hollis, { glow: 0.12 })}
      {fig('archivist', archivist, { cord: { district: '8', knots: 1 }, glow: 0.06 })}
      {/* Fog lying in the square in sheets, thicker toward the stage. */}
      <FogBank at={[-6, 2.2, 6]} size={[44, 5]} opacity={0.16} seed={3} frame={f} color="#9198A0" />
      <FogBank at={[0, 3.2, -6]} size={[60, 8]} opacity={0.22} seed={5} frame={f} color="#959BA3" />
      <FogBank at={[-12, 1.8, 18]} size={[16, 4]} opacity={0.2} seed={8} frame={f} color="#8F959D" />
      <Motes box={[-18, 0.5, 12, 4, 6, 24]} count={260} frame={f} size={0.03} opacity={0.35} fall={0.002} />
    </Stage>
  );
};
