// Inside the T3 tunnel (File 005): the old haul tunnel Wynn found, lit by nothing but the lamp in her
// tin and the grey daylight at the mouth. Wynn leads Tally and Ivo in; Tor is already there, deeper
// in. Cameo's five come to the mouth and look in, and Tor goes and stands in it until they leave.
// Then the four of them, close round the lamp.
//
// Slots: tally, ivo, tor, wynn, cameo, orrin, skerry, ada, lina. Views (shot.set.view): 'in', 'out',
// 'four'. shot.set.torAt: when Tor moves (stands up in 'in', walks to the mouth in 'out');
// shot.set.goAt: when the five give up and go on along the ledge ('out').
import React from 'react';
import * as THREE from 'three';
import { Stage, type V3 } from '../three/Stage';
import { Sky } from '../three/env';
import { FogBank, Motes } from '../three/fx';
import { Figure, type FigureProps } from '../three/figure/Figure';
import { layer, type Pose } from '../three/figure/rig';
import { groundAt } from '../three/sets/Quarry';
import { MOUTH_Z, QuarryOpen, Tunnel, inTunnel } from '../three/sets/Tunnel';
import { TinLamp } from '../three/sets/Lamp';
import { actAs, kitFor, pulses, type Actor, type ShotCtx } from './acting';
import { ALL, SIT, blendPose, clamp01, jointOf, lerp, skeletonOf, smooth, stoop, walk } from './gait';
import { camOf, cueTimes, lensOf, momentOf, viewOf, type View } from './shotkit';
import { FOG_CEILING, SUN2 } from './stair23';

type TunnelView = View & { outside?: boolean };

const VIEWS: Record<string, TunnelView> = {
  // High in the mouth, looking down the bore past them: Tally and Ivo from behind at the bottom of the
  // frame, Wynn's lamp ahead, and deeper in, lit by it, a big shape getting up. Height separates them on a
  // portrait frame (from low down, Ivo filled the top of it as a pair of cut-off legs).
  in: {
    cam: { pos: inTunnel(-0.4, 0.05, 1.85), look: inTunnel(6.5, 0.15, 0.75), fov: 52 },
    to: { pos: inTunnel(0.0, 0.05, 1.8), look: inTunnel(6.5, 0.15, 0.85), fov: 50 },
    lens: { focus: inTunnel(4.2, 0.1, 1.0), range: 3.6, bokeh: 1.2, bloom: 0.9, bloomThreshold: 0.62, vignette: 0.78 },
    fog: 0.02,
  },
  // From deep in, still: the mouth a bright arch, the five stooping outside it, Tor walking out to
  // stand in it; Tally, Ivo and Wynn dark against the walls.
  out: {
    cam: { pos: inTunnel(9.6, -0.22, 1.02), look: inTunnel(0, 0.06, 1.5), fov: 36 },
    lens: { focus: inTunnel(0.4, 0, 1.4), range: 5, bokeh: 1.0, bloom: 1.1, bloomThreshold: 0.6, vignette: 0.8 },
    fog: 0.012,
    outside: true,
  },
  // From above the lamp, looking down the bore to the mouth: the three in the wick light at the bottom
  // of the frame, Tor apart further up, dark against the daylight. Height separates them on a portrait
  // frame (from low down every head sat on one line and their limbs crossed).
  four: {
    cam: { pos: inTunnel(8.6, 0.0, 1.7), look: inTunnel(4.2, 0.0, 0.5), fov: 50 },
    lens: { focus: inTunnel(4.7, 0.15, 0.7), range: 2.6, bokeh: 1.8, bloom: 0.85, bloomThreshold: 0.6, vignette: 0.8 },
    fog: 0.02,
  },
};

/** Day two's sun, for the ledge outside the mouth (only the 'out' view sees it). */
const OutsideSun: React.FC<{ at: V3; span: number; intensity: number }> = ({ at, span, intensity }) => {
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
  return <directionalLight ref={ref} position={[at[0] + SUN2[0] * 90, at[1] + SUN2[1] * 90, at[2] + SUN2[2] * 90]} intensity={intensity} color="#E2DFD6" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-near={20} shadow-camera-far={200} shadow-bias={-0.0005} shadow-normalBias={0.03} />;
};

/** A crouch against the wall: knees up, back to the stone, arms round the shins. */
const HUDDLE: Pose = { ...SIT, legL: { fwd: 2.0, out: 0.08, bend: 1.9 }, legR: { fwd: 1.95, out: 0.1, bend: 1.85 }, armL: { fwd: 0.95, out: 0.05, bend: 1.55, twist: 0.9 }, armR: { fwd: 0.95, out: 0.05, bend: 1.55, twist: 0.9 }, lean: 0.38 };

export const TunnelScene: React.FC<{ ctx: ShotCtx; width: number; height: number }> = ({ ctx, width, height }) => {
  const { t, frame: f } = ctx;
  const { key: viewKey, view } = viewOf(ctx, VIEWS, 'in');
  const cam = camOf(ctx, view);
  const lens = lensOf(ctx, view);
  const keys = ctx.shot.act ?? {};

  const figs: React.ReactNode[] = [];
  const props: React.ReactNode[] = [];
  const fig = (slot: string, who: string, a: Actor, extra: Partial<FigureProps> = {}) => {
    figs.push(<Figure key={slot} who={who} at={a.mark} facing={a.facing} pose={a.pose} breath={a.breath} hold={a.hold} free={a.free} {...kitFor(ctx, who)} glow={0.06} {...extra} />);
  };
  /** Where Wynn's tin hangs from her right hand. */
  const lampAt = (a: Actor): V3 => {
    const h = jointOf(skeletonOf('wynn-davey', a, f), a, 'handR');
    return [h[0], h[1] - 0.16, h[2]];
  };
  let lamp: { at: V3; light: number; shadows: boolean; swing: number } | null = null;

  if (viewKey === 'in') {
    // Wynn leads, bent low, the tin out in front; Tally and Ivo after her the same way. At torAt the
    // dark ahead stands up. Tally stops dead; Ivo stops behind her. Wynn does not: she knows him.
    const torAt = momentOf(ctx, 'torAt', 1.55);
    const stepRate = Math.PI / 0.4;
    const halt = smooth(torAt + 0.05, torAt + 0.3, t);
    const wD = 2.5 + 0.45 * t;
    const wynn = actAs('wynn-davey', { mark: inTunnel(wD, -0.12), facing: Math.PI + 0.05, breath: 1.4, free: ALL, pose: layer(stoop(stepRate * t + 0.6, 1.1), { armR: { fwd: 0.95, bend: 0.25 }, head: { pitch: -0.3 } }) as Pose, hold: {} }, keys.wynn, ctx);
    fig('wynn', 'wynn-davey', wynn, { glow: 0.05 });
    lamp = { at: lampAt(wynn), light: 3.0, shadows: true, swing: 0.1 * Math.sin(t * stepRate) };
    // Tally: walks until she sees him, then stops dead and comes up a little out of the stoop.
    const tD = 1.75 + 0.5 * Math.min(t, torAt) + 0.5 * Math.max(0, Math.min(t, torAt + 0.3) - torAt) * (1 - halt);
    const tPose = blendPose(stoop(stepRate * Math.min(t, torAt + 0.15) + 2.2, 1.0), { crouch: 0.1, lean: 0.12, armL: { fwd: 0.4, bend: 0.5 }, armR: { fwd: 0.3, bend: 0.6 }, head: { pitch: -0.1 } }, halt);
    fig('tally', 'tally-brenn', actAs('tally-brenn', { mark: inTunnel(tD, -0.38), facing: Math.PI - 0.04, breath: 1.6 + 1.2 * halt, free: ALL, pose: layer(tPose, { brows: { inner: 0.45 + 0.3 * halt, lift: 0.1 + 0.35 * halt } }) as Pose, hold: {} }, keys.tally, ctx), { glow: 0.06 });
    // Ivo, half a step behind, stops a beat after her.
    const halt2 = smooth(torAt + 0.2, torAt + 0.5, t);
    const iD = 1.25 + 0.5 * Math.min(t, torAt + 0.15) + 0.4 * Math.max(0, Math.min(t, torAt + 0.45) - torAt - 0.15) * (1 - halt2);
    const iPose = blendPose(stoop(stepRate * Math.min(t, torAt + 0.3) + 0.4, 0.95), { crouch: 0.12, lean: 0.15, head: { pitch: -0.05 } }, halt2);
    fig('ivo', 'ivo-sett', actAs('ivo-sett', { mark: inTunnel(iD, 0.42), facing: Math.PI + 0.05, breath: 1.7 + halt2, free: ALL, pose: layer(iPose, { brows: { inner: 0.5, lift: 0.2 + 0.2 * halt2 } }) as Pose, hold: {} }, keys.ivo, ctx), { glow: 0.06 });
    // Tor: sitting against the wall, deeper in; he gets up, all of him, slowly.
    const up = smooth(torAt, torAt + 0.9, t);
    const torPose = blendPose(layer(SIT, { head: { pitch: 0.4 } }) as Pose, { head: { pitch: 0.1 }, armL: { out: 0.12, bend: 0.25 }, armR: { out: 0.12, bend: 0.25 } }, up);
    fig('tor', 'tor-ashlar', actAs('tor-ashlar', { mark: inTunnel(6.3, 0.5), facing: 0.15, breath: 0.9, free: ALL, pose: layer(torPose, { brows: { inner: -0.1, furrow: 0.2 } }) as Pose, hold: {} }, keys.tor, ctx), { glow: 0.05 });
  } else if (viewKey === 'out') {
    // Outside: the five come along the ledge from the left of the mouth (screen right), stop at it
    // and stoop to look in. At goAt they straighten and go on, past it. Inside: Tor walks out to the
    // mouth and stands in it; his knuckles crack; Tally, Ivo and Wynn keep to the walls.
    const torAt = momentOf(ctx, 'torAt', 0.5);
    const goAt = momentOf(ctx, 'goAt', 2.35);
    const crack = cueTimes(ctx, 'knuckle')[0] ?? 1.85;
    // They stop either side of where Tor will stand (Cameo to the east of him, Orrin to the west; the
    // other three at the jambs), and go off the way their side faces (dir): nobody passes behind him,
    // where a figure reads as a tangle between his legs.
    // They walk on in file, the one going furthest first (arrive), and the outer ones (behind the jambs)
    // go first (go: seconds after goAt), so the nearer ones, who cross the frame faster, never catch up
    // with the one ahead of them.
    const FIVE = [
      { slot: 'cameo', who: 'cameo-vane', x: 22.85, z: -37.2, arrive: 1.3, dir: 1, go: 0.05 },
      { slot: 'orrin', who: 'orrin-lune', x: 21.1, z: -36.7, arrive: 1.0, dir: -1, go: -0.05 },
      { slot: 'skerry', who: 'skerry-dunn', x: 23.6, z: -36.55, arrive: 1.1, dir: 1, go: -0.15 },
      { slot: 'ada', who: 'ada-rook', x: 20.4, z: -36.15, arrive: 1.2, dir: -1, go: -0.25 },
      { slot: 'lina', who: 'lina-spur', x: 24.25, z: -35.95, arrive: 0.9, dir: 1, go: -0.3 },
    ];
    for (const [i, p] of FIVE.entries()) {
      // In from the west at a walk, braking to their places; then stooping in; then on east.
      const inX = p.x - 3.4 * (1 - clamp01(t / p.arrive)) ** 2;
      const leave = goAt + p.go;
      const gone = Math.max(0, t - leave);
      const x = inX + p.dir * (0.85 * gone * gone * 0.8 + 0.9 * Math.max(0, gone - 0.5));
      const moving = t < p.arrive ? 1 - smooth(p.arrive - 0.3, p.arrive, t) : smooth(leave, leave + 0.4, t);
      const peer = smooth(p.arrive - 0.1, p.arrive + 0.4, t) * (1 - smooth(leave - 0.1, leave + 0.3, t));
      const toMouth = Math.atan2(22 - x, MOUTH_Z - p.z);
      const away = p.dir > 0 ? Math.PI / 2 : (3 * Math.PI) / 2; // east, or west the short way round from facing in
      const facing = t < leave ? lerp(Math.PI / 2, toMouth, smooth(p.arrive - 0.35, p.arrive, t)) : lerp(toMouth, away, smooth(leave, leave + 0.35, t));
      const pose = blendPose(blendPose({}, walk(4.6 * t + i * 1.3, 0.9, 0.34), moving), { lean: 0.45, crouch: 0.08, head: { pitch: 0.25 }, armL: { fwd: 0.3, bend: 0.4 }, armR: { fwd: 0.35, bend: 0.5 } }, peer);
      fig(p.slot, p.who, actAs(p.who, { mark: [x, groundAt(x, p.z), p.z], facing, breath: 1.3, free: ALL, pose, hold: {} }, keys[p.slot], ctx), { glow: 0.12 });
    }
    // Tor: out of the dark to the mouth, a big slow walk; he stands in it with his shoulders square.
    const go = smooth(torAt, torAt + 1.25, t);
    const tD = lerp(2.8, 0.42, go);
    const walking = smooth(torAt, torAt + 0.2, t) * (1 - smooth(torAt + 1.05, torAt + 1.3, t));
    const k = pulses(t, [crack], 0.12);
    const knuckles: Pose = { armL: { fwd: 0.55 + 0.1 * k, out: -0.05, bend: 1.35, twist: 0.8 }, armR: { fwd: 0.55 + 0.1 * k, out: -0.05, bend: 1.35, twist: 0.8 }, shoulders: { raise: 0.02 * k } };
    const hands = smooth(crack - 0.45, crack - 0.2, t) * (1 - smooth(crack + 0.35, crack + 0.6, t));
    const torPose = blendPose(layer(walk(5.2 * t, 0.8, 0.42), { head: { pitch: 0.05 } }) as Pose, { head: { pitch: -0.08 }, legL: { out: 0.1 }, legR: { out: 0.1 }, armL: { out: 0.22, bend: 0.2 }, armR: { out: 0.22, bend: 0.2 } }, 1 - walking);
    fig('tor', 'tor-ashlar', actAs('tor-ashlar', { mark: inTunnel(tD, 0.05), facing: 0, breath: 0.9, free: ALL, pose: blendPose(torPose, knuckles, hands), hold: {} }, keys.tor, ctx), { glow: 0.03 });
    // The others, still against the walls. (set.alone leaves them and the lamp out: File 005's cover is
    // Tor in the mouth and nothing else.)
    if (ctx.shot.set?.alone !== true) {
      fig('tally', 'tally-brenn', actAs('tally-brenn', { mark: inTunnel(4.3, -0.78), facing: Math.PI / 2 - 0.5, breath: 1.8, free: ALL, pose: layer(HUDDLE, { head: { pitch: 0.1, yaw: -0.6 } }) as Pose, hold: {} }, keys.tally, ctx), { glow: 0.04 });
      // Ivo sits nearer the lens than Tally, just out of frame on the right (on the same wall at about her
      // distance his head and hers made one blot; at the frame's edge he was half a head in the corner).
      fig('ivo', 'ivo-sett', actAs('ivo-sett', { mark: inTunnel(7.6, -1.0), facing: Math.PI / 2 - 0.35, breath: 1.9, free: ALL, pose: layer(HUDDLE, { head: { pitch: 0.2, yaw: -0.7 } }) as Pose, hold: {} }, keys.ivo, ctx), { glow: 0.04 });
      const wynn = actAs('wynn-davey', { mark: inTunnel(4.7, 0.82), facing: -Math.PI / 2 + 0.45, breath: 1.6, free: ALL, pose: layer(HUDDLE, { head: { pitch: 0.15, yaw: 0.5 }, armR: { fwd: 0.6, bend: 0.6 } }) as Pose, hold: {} }, keys.wynn, ctx);
      fig('wynn', 'wynn-davey', wynn, { glow: 0.04 });
      // Her lamp is on the floor by her, her hand cupped round it: a glow, not a light.
      lamp = { at: inTunnel(4.35, 0.62), light: 0.5, shadows: false, swing: 0 };
    }
  } else {
    // 'four': round the lamp on the floor. Wynn counts them (her head turns
    // from one to the next on her line); Tor answers to the dark, not to them.
    const l18 = ctx.lines.find((l) => l.id === 'l18');
    const l19 = ctx.lines.find((l) => l.id === 'l19');
    const count = l18 ? smooth(l18.start - 0.2, l18.end, t) : 0;
    // Wynn beyond the lamp, facing us and lit, one hand at her scarf (both on her knees, the lamp lit them
    // as two bright dots side by side); Tally to its right; Ivo nearest the lens on the left, his back
    // half to us; Tor apart, three metres nearer the mouth, faintly lit so his body reads in the dark (his
    // red cuffs alone floated side by side).
    const LAMP = inTunnel(5.6, 0.0);
    const W = inTunnel(5.0, 0.05);
    const T = inTunnel(5.3, -0.42);
    const I = inTunnel(6.6, 0.52);
    const R = inTunnel(2.7, 0.7);
    const faceTo = (a: V3, b: V3) => Math.atan2(b[0] - a[0], b[2] - a[2]);
    const yawW = lerp(-0.55, 0.55, count) + 0.1 * Math.sin(t * 1.3);
    fig('wynn', 'wynn-davey', actAs('wynn-davey', { mark: W, facing: faceTo(W, LAMP) - 0.2, breath: 1.4, free: ALL, pose: layer(SIT, { head: { pitch: 0.15, yaw: yawW }, brows: { inner: 0.25, lift: 0.2 + 0.15 * count }, armR: { fwd: 0.45, out: -0.05, bend: 2.0, twist: 1.1 } }) as Pose, hold: {} }, keys.wynn, ctx), { glow: 0.05 });
    fig('tally', 'tally-brenn', actAs('tally-brenn', { mark: T, facing: faceTo(T, LAMP) + 0.25, breath: 1.3, free: ALL, pose: layer(HUDDLE, { head: { pitch: 0.25, yaw: 0.35 }, brows: { inner: 0.4, lift: 0.1 } }) as Pose, hold: {} }, keys.tally, ctx), { glow: 0.05 });
    fig('ivo', 'ivo-sett', actAs('ivo-sett', { mark: I, facing: faceTo(I, LAMP) - 0.2, breath: 1.4, free: ALL, pose: layer(HUDDLE, { head: { pitch: 0.3, yaw: -0.25 }, brows: { inner: 0.35, lift: 0.1 } }) as Pose, hold: {} }, keys.ivo, ctx), { glow: 0.05 });
    // Tor sits apart, nearer the mouth, turned from them to the dark further in (toward us); on
    // "For now." his head does not turn.
    const said = l19 ? smooth(l19.start - 0.3, l19.start + 0.2, t) : 0;
    fig('tor', 'tor-ashlar', actAs('tor-ashlar', { mark: R, facing: Math.PI - 0.25, breath: 0.85, free: ALL, pose: layer(SIT, { head: { pitch: 0.3 - 0.12 * said, yaw: -0.15 }, brows: { inner: -0.1, furrow: 0.3 } }) as Pose, hold: {} }, keys.tor, ctx), { glow: 0.14 });
    lamp = { at: LAMP, light: 3.4, shadows: true, swing: 0 };
  }

  if (lamp) props.push(<TinLamp key="lamp" at={lamp.at} frame={f} light={lamp.light} reach={lamp.light > 1 ? 7 : 2.5} shadows={lamp.shadows} swing={lamp.swing} />);

  // ---------------------------------------------------------------- the world
  // The daylight at the mouth: a cool bounce that dies off a few metres in. Only the 'out' view sees
  // the quarry itself, lit by day two's sun.
  const mouthGlow = <pointLight position={inTunnel(0.25, 0, 1.6)} intensity={view.outside ? 4.5 : 2.2} distance={view.outside ? 9 : 6} decay={2} color="#AEB6C2" castShadow={false} />;
  return (
    <Stage width={width} height={height} background={view.outside ? '#5A5C60' : '#0A0B0D'} fog={{ color: view.outside ? '#6A6C70' : '#0B0C0F', density: view.fog }} exposure={view.outside ? 1.18 : 1.1} cam={cam} lens={lens} air={view.outside ? { kind: 'mist', density: 0.8, seed: 44 } : { kind: 'dust', density: 0.9, opacity: 0.45, seed: 44 }}>
      {view.outside ? (
        <>
          <Sky horizon="#8C8E92" zenith="#3A3B40" ground="#1C1D20" glow="#A09A8C" glowDir={SUN2} glowSize={0.45} env={0.12} />
          <hemisphereLight args={['#9EA0A3', '#25262A', 0.2]} />
          <OutsideSun at={[22, -11, -36]} span={8} intensity={2.2} />
          <QuarryOpen waterBelow={4} frame={f} />
          <FogBank at={[18, FOG_CEILING - 0.6, 10]} size={[150, 120]} rotation={[Math.PI / 2, 0, 0]} opacity={0.5} seed={3} frame={f} color="#B4B6BA" />
          <FogBank at={[8, -12 + 1.8, 0]} size={[100, 8]} opacity={0.22} seed={9} frame={f} color="#B9BBBF" />
        </>
      ) : (
        <hemisphereLight args={['#2A2E36', '#08090B', 0.08]} />
      )}
      {mouthGlow}
      <Tunnel />
      {props}
      <Motes box={[cam.pos[0] - 1.6, cam.pos[1] - 0.6, cam.pos[2] - 6, cam.pos[0] + 1.6, cam.pos[1] + 2.4, cam.pos[2] + 0.5]} count={70} frame={f} size={0.018} opacity={0.2} fall={0.0012} />
      {figs}
    </Stage>
  );
};
