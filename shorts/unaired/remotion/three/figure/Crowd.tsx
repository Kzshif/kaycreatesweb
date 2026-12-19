// Many stick figures at once (a reaping crowd, a row of Peacekeepers, the other tributes in the yard),
// drawn as a handful of instanced meshes so a hundred people cost about as much as one. Everyone in it
// is still a person: their own height, build, clothes and kit, their own way of standing, and their own
// life (breath, weight held on one leg then moved to the other, glances, a word to a neighbour, a change
// of hands, the youngest fidgeting), all seeded by who they are and driven by the frame, so no two are
// ever in step and every frame can be drawn on its own.
//
// A shot can make them react together (set.crowd, read by crowdReactions): turn to the stage in a
// ripple when a name is read, go quiet, flinch, let their shoulders drop with relief, look at their
// feet, or part to let someone through. Reactions are keyed in the acting keys' time grammar.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { atIn } from '../../files/timing';
import type { At } from '../../files/types';
import { C, districtHex } from '../../kit/tokens';
import { ease, hash, jit, vnoise } from '../../kit/noise';
import { ARMS_FOLDED, HANDS_CLASPED, HANDS_ON_HIPS } from './looks';
import { add, blend, layer, norm, qRot, solve, sub, type Build, type Limb, type Pose, type Segment, type V } from './rig';

export type HairStyle = 'crop' | 'long' | 'bun' | 'bare';
/** Kit that changes a silhouette: a work cap, a knitted cap, a headscarf, a scarf, a long work coat, a helmet. */
export type CrowdKit = 'cap' | 'knit' | 'headscarf' | 'scarf' | 'coat' | 'helmet';
/** What one person wears. Anything left out is chosen from the crowd's dress, seeded by who they are. */
export type Wear = { top?: string; bottom?: string; skin?: string; hair?: string; style?: HairStyle; sleeves?: 'long' | 'short'; kit?: CrowdKit[]; kitTone?: string; coat?: string };

export type Extra = {
  at: V;
  facing?: number;
  heightCm: number;
  pose?: Pose;
  /** 0 = their own colours, 1 = deep ash: a crowd recedes into tone. */
  shade?: number;
  child?: boolean;
  /** Who this is: their look, stance and life are seeded from it (defaults to their place in the list). */
  id?: number;
  wear?: Wear;
  /** What they are, for a reaction to pick them out: 'girls', 'boys', 'kids', 'families', 'little', 'keepers'. */
  tags?: string[];
  /** The id of the one they hold or are held by (a child at the rope): they keep still so the hands stay together. */
  with?: number;
};

/** What a crowd wears: muted, so the leads' district colours stay the only saturated ones in frame. */
export type Dress = {
  tops: string[];
  bottoms: string[];
  skins?: string[];
  hairs?: string[];
  styles?: [HairStyle, number][];
  short?: number;
  /** The chance of each piece of kit; one thing on the head at most (cap, knit, headscarf or helmet). */
  kit?: Partial<Record<CrowdKit, number>>;
  /** Caps, headscarves and scarves. */
  kitTones?: string[];
  /** Work coats. */
  coats?: string[];
};

/** The cast's skin tones (bible/characters/cast.json), light to deep. */
export const SKINS = ['#F2D7C2', '#E8BF9F', '#D9A982', '#C49A6C', '#B27E55', '#8E5C3B', '#6A4230', '#4B2F22'];
const HAIRS = ['#17130F', '#17130F', '#2A1D14', '#3A281C', '#3A281C', '#5E3F2A', '#74391F', '#9F7F4A', '#D2B06A'];
const GREYS = ['#6E6A64', '#9C9A94', '#BFC2C8'];
const GREYING = [...HAIRS, ...GREYS];
const STYLES: [HairStyle, number][] = [
  ['crop', 0.42],
  ['long', 0.36],
  ['bun', 0.16],
  ['bare', 0.06],
];

/** A colour pulled toward ash: a district's colour on an extra still reads, but never competes with a lead's. */
export const muted = (hex: string, k = 0.5) => '#' + new THREE.Color(hex).lerp(new THREE.Color('#4E4E54'), k).getHexString();
/** Tops in the muted colours of these districts: the other tributes, told apart at a glance. */
export const districtTops = (ds: (string | number)[], k = 0.45) => ds.map((d) => muted(districtHex(d), k));

/** District 5 works power and water: caps and scarves in drab wool, one in a few in faded district yellow. */
const KIT_TONES = ['#4A4640', '#3E434A', '#5A5248', '#6B6455', '#5B4A3E', '#47504F', '#6A6F72', muted(districtHex('5'), 0.62)];
/** Work coats: charcoal, oil-dark navy, brown duck, olive. */
const COATS = ['#3B3A35', '#33373B', '#4A4236', '#3D4038', '#2E3036', '#4F4A40', '#56503F'];

export const DRESS = {
  /** Reaping day: the best clothes there are, washed pale; a few scarves, a few coats handed down. */
  reaping: {
    tops: ['#C9C2B2', '#A7B0B8', '#A9B29C', '#B5A898', '#8E9EAE', '#B39E98', '#D6CDBA', '#9A958C', '#7F8C96'],
    bottoms: ['#2F3036', '#3B3A3F', '#44403A', '#2B2E36', '#4A4A52', '#35302B'],
    short: 0.25,
    kit: { scarf: 0.1, cap: 0.04, knit: 0.05, coat: 0.06 },
    kitTones: KIT_TONES,
    coats: COATS,
  },
  /** Workday clothes: the families came straight from their shifts, in caps, scarves and work coats. */
  families: {
    tops: ['#6F6A62', '#5D6670', '#7A7166', '#55595E', '#837A6C', '#4E5560', '#6B6F66', '#8A8478'],
    bottoms: ['#2A2A2E', '#3A352F', '#2F3238', '#403B35'],
    hairs: GREYING,
    short: 0.15,
    kit: { cap: 0.2, knit: 0.1, headscarf: 0.16, scarf: 0.26, coat: 0.34 },
    kitTones: KIT_TONES,
    coats: COATS,
  },
  /** Winter coats in a square of snow. */
  coats: {
    tops: ['#3A3733', '#2F3338', '#3D3530', '#33352F', '#2B2B30', '#463E36'],
    bottoms: ['#1F1F23', '#282522', '#2A2C30'],
    hairs: GREYING,
    short: 0,
  },
} satisfies Record<string, Dress>;

// ------------------------------------------------------------------ how they stand
const HANDS_BEHIND: Pose = { armL: { fwd: -0.38, out: 0.12, bend: 1.15, twist: -1.3 }, armR: { fwd: -0.38, out: 0.12, bend: 1.15, twist: -1.3 } };
const HAND_TO_MOUTH: Pose = { armR: { fwd: 0.62, out: -0.12, bend: 2.35, twist: 0.35 } };
/** null is however they hang their arms when they are doing nothing with them. */
const GESTURES: (Pose | null)[] = [null, null, ARMS_FOLDED, HANDS_CLASPED, HANDS_BEHIND, HAND_TO_MOUTH, HANDS_ON_HIPS];
/** Ways of standing: easy, slumped, straight-backed, hip out. */
const STANCES: [Pose, number][] = [
  [{}, 0.34],
  [{ lean: 0.07, head: { pitch: 0.16 }, shoulders: { fwd: 0.012, raise: -0.004 } }, 0.22],
  [{ lean: -0.03, head: { pitch: -0.03 }, shoulders: { raise: 0.003, fwd: -0.006 } }, 0.16],
  [{ sway: 0.014, side: -0.03, legR: { bend: 0.2 }, head: { roll: 0.05 } }, 0.16],
  [{ sway: -0.014, side: 0.03, legL: { bend: 0.2 }, head: { roll: -0.05 } }, 0.12],
];
/** The old: bent at the back, the head lifted to see. */
const STOOP: Pose = { lean: 0.15, head: { pitch: -0.12 }, shoulders: { fwd: 0.016, raise: -0.003 }, legL: { bend: 0.1 }, legR: { bend: 0.1 } };
/** Peacekeepers at parade rest: straight, feet apart, hands behind the back. */
const ATTENTION: Pose = { lean: -0.01, armL: HANDS_BEHIND.armL, armR: HANDS_BEHIND.armR, legL: { out: 0.07 }, legR: { out: 0.07 } };
const HEAD_KIT = ['helmet', 'headscarf', 'cap', 'knit'] as const;

// ------------------------------------------------------------------ reactions (set.crowd)
export type CrowdKind = 'hush' | 'turn-to' | 'flinch' | 'relief' | 'look-down' | 'part';
/** One reaction of a shot's crowd: an entry of set.crowd.react. */
export type CrowdReact = {
  /** When it starts: seconds, 'l12', 'l12.end+0.3', 'end-1' (the acting keys' grammar; negative: already under way). */
  at: At;
  kind: CrowdKind;
  /** What they turn to, or open a gap round: a point, or a name the scene knows ('stage', 'mic', 'tally'...). */
  target?: V | string;
  /** Where the ripple starts, nearest first (default: the target; the stage when there is none). */
  from?: V | string;
  /** Seconds the ripple takes to cross the crowd (default per kind; 0: everyone at once). */
  spread?: number;
  /** Seconds each person takes to settle into it (default per kind; 0: already there). */
  over?: number;
  /** When they let it go again (default: held to the cut). */
  until?: At;
  /** Who reacts, by tag ('girls', 'boys', 'kids', 'families', 'little', 'keepers', 'all'). Default: all but the keepers. */
  who?: string | string[];
  /** Only those within this many metres (in plan) of the target... */
  near?: number;
  /** ...or only those at least this far from it (relief: everyone but the ones beside the name). */
  beyond?: number;
  /** The fraction of them who react (default per kind); the rest carry on as they were. */
  share?: number;
  /** Strength, 0..1 and a little past (default 1). */
  amount?: number;
  /** Metres the ripple crosses in `spread` (default 34: the square, stage to back row). */
  reach?: number;
  /** part: the radius of the gap, metres (default 1.4). */
  r?: number;
};
/** A shot's crowd settings (set.crowd): reactions, and how alive and how talkative they are this shot. */
export type CrowdSet = { react?: CrowdReact[]; life?: number; murmur?: number };
/** A reaction placed in shot time with its places looked up, ready for the Crowd. */
export type Reaction = { kind: CrowdKind; s: number; e?: number; target: V; from: V; spread: number; reach: number; over: number; who?: string[]; near?: number; beyond?: number; share: number; amount: number; r: number };

const KINDS: Record<CrowdKind, { over: number; spread: number; share: number }> = {
  'turn-to': { over: 0.55, spread: 1.2, share: 0.96 },
  hush: { over: 1.1, spread: 1.0, share: 0.92 },
  flinch: { over: 0.14, spread: 0.45, share: 0.7 },
  relief: { over: 1.4, spread: 0.7, share: 0.85 },
  'look-down': { over: 1.5, spread: 2.4, share: 0.95 },
  part: { over: 0.9, spread: 0.4, share: 1 },
};

/**
 * A shot's set.crowd, placed in the shot's own time: each `at` and `until` is read like an acting key's,
 * each named target is looked up in `places` (the scene's marks); `stage` is where a ripple starts when
 * nothing else says, so the front of the crowd goes first.
 */
export const crowdReactions = (set: unknown, time: { lines: { id: string; start: number; end: number }[]; dur: number }, places: Record<string, V> = {}, stage: V = [0, 2.8, -18]): Reaction[] => {
  const cs = set as CrowdSet | undefined;
  if (!cs?.react?.length) return [];
  const place = (p: V | string | undefined): V | undefined => {
    if (typeof p !== 'string') return p;
    const v = places[p] ?? (p === 'stage' ? stage : undefined);
    if (!v) throw new Error(`set.crowd: no place "${p}" in this scene (${['stage', ...Object.keys(places)].join(', ')})`);
    return v;
  };
  return cs.react.map((r) => {
    const d = KINDS[r.kind];
    if (!d) throw new Error(`set.crowd: no reaction "${r.kind}" (${Object.keys(KINDS).join(', ')})`);
    const target = place(r.target) ?? stage;
    return {
      kind: r.kind,
      s: atIn(r.at, time.lines, time.dur),
      e: r.until === undefined ? undefined : atIn(r.until, time.lines, time.dur),
      target,
      from: place(r.from) ?? target,
      spread: r.spread ?? d.spread,
      reach: r.reach ?? 34,
      over: r.over ?? d.over,
      who: r.who === undefined ? undefined : Array.isArray(r.who) ? r.who : [r.who],
      near: r.near,
      beyond: r.beyond,
      share: r.share ?? d.share,
      amount: r.amount ?? 1,
      r: r.r ?? 1.4,
    };
  });
};

/** Where the reactions have someone this frame: head angles (held over their idle glances by `hold`), body attitude, hands, a step aside. */
type Rx = { yaw: number; pitch: number; hold: number; twist: number; lean: number; raise: number; fwd: number; crouch: number; calm: number; armW: number; arms?: Pose; dx: number; dz: number };
const lerp = (a: number, b: number, w: number) => a + (b - a) * w;

/** Head and spine yaw, and head pitch, that look from someone at `at` (facing `facing`, eyes at `eyeY`) to `p`. */
const aim = (at: V, facing: number, eyeY: number, p: V) => {
  const dx = p[0] - at[0];
  const dz = p[2] - at[2];
  const lx = dx * Math.cos(facing) - dz * Math.sin(facing);
  const lz = dx * Math.sin(facing) + dz * Math.cos(facing);
  const yaw = Math.atan2(lx, lz);
  // Past about 55 degrees the shoulders come round too; a head turns only so far.
  const twist = Math.sign(yaw) * Math.min(0.9, Math.max(0, Math.abs(yaw) - 0.95) * 0.7);
  return { yaw: Math.max(-1.3, Math.min(1.3, yaw - twist)), twist, pitch: Math.max(-0.45, Math.min(0.55, Math.atan2(eyeY - p[1], Math.hypot(lx, lz)))) };
};

// ------------------------------------------------------------------ their own life
/**
 * How someone moves this frame, on top of how they stand: they breathe, their weight sits on one leg
 * for a few seconds and then goes over to the other, their eyes wander and now and then they glance
 * somewhere (the head follows), they turn to say something to the person beside them, and the restless
 * fidget. `life` scales it (0 a statue, 1 a person); `calm` (from the reactions) quiets all but breath.
 */
const lifeOf = (seed: number, id: number, t: number, life: number, restless: number, calm: number, murmur: number): Pose => {
  const h = (ch: number) => hash(seed, id, ch);
  const n = (ch: number, rate: number) => vnoise(t * rate + h(ch) * 50, id * 1.37 + ch * 9.1, seed) * 2 - 1;
  const L = life * restless;
  const q = Math.min(1, L) * calm;
  const ph = Math.sin(2 * Math.PI * t * (0.22 + 0.08 * h(30)) + h(29) * 6.28);
  // Weight on one leg, then the other: held for 4-10 s, moved over in about a second.
  const Ws = 4 + 6 * h(31);
  const w0 = t + h(32) * Ws;
  const k = Math.floor(w0 / Ws);
  const leg = (j: number) => (hash(seed, id, 7000 + j) < 0.5 ? -1 : 1);
  const sw = leg(k - 1) + (leg(k) - leg(k - 1)) * ease((w0 - k * Ws) / (0.9 + 0.8 * h(33)));
  const amp = (0.4 + 0.6 * h(34)) * Math.min(1.2, L);
  // A glance: in some windows they look somewhere for a moment, then back.
  const Wg = 2.6 + 3.4 * h(35);
  const g0 = t + h(36) * Wg;
  const gk = Math.floor(g0 / Wg);
  const gu = g0 - gk * Wg;
  const gs = hash(seed, id, 8100 + gk) * Math.max(0.1, Wg - 1.8);
  const gd = 0.7 + hash(seed, id, 8200 + gk) * 1.1;
  const glance = hash(seed, id, 8000 + gk) < 0.42 * q ? ease((gu - gs) / 0.3) * (1 - ease((gu - gs - gd) / 0.45)) : 0;
  // A word aside: in some windows of a few seconds they turn to a neighbour, then back.
  const W = 4.5 + 4 * h(40);
  const u0 = t + h(41) * W;
  const ka = Math.floor(u0 / W);
  const u = u0 - ka * W;
  const talks = hash(seed, id, 1000 + ka) < 0.26 * q * murmur;
  const s0 = hash(seed, id, 2000 + ka) * Math.max(0.1, W - 2.6);
  const d = 1.3 + hash(seed, id, 3000 + ka);
  const side = hash(seed, id, 4000 + ka) < 0.5 ? 1 : -1;
  const aside = talks ? ease((u - s0) / 0.4) * (1 - ease((u - s0 - d) / 0.5)) : 0;
  // The restless (the youngest) fidget: a slow twist from side to side, rocking up on their toes.
  const fid = Math.max(0, restless - 1) * calm * life;
  return {
    lean: 0.008 * ph * life + 0.035 * aside,
    side: -0.028 * sw * amp + side * 0.035 * aside,
    sway: 0.016 * sw * amp,
    twist: fid * 0.16 * Math.sin((2 * Math.PI * t) / (2.2 + 1.6 * h(37)) + h(38) * 6.28),
    toes: fid * 0.4 * Math.pow(Math.max(0, Math.sin((2 * Math.PI * t) / (1.6 + h(39)) + h(42) * 6.28)), 3),
    legL: { bend: 0.2 * amp * Math.max(0, -sw) },
    legR: { bend: 0.2 * amp * Math.max(0, sw) },
    head: {
      yaw: (0.22 * n(33, 0.13) * L + (hash(seed, id, 8300 + gk) * 2 - 1) * 0.8 * glance) * calm + side * 0.62 * aside,
      pitch: (0.06 * n(34, 0.19) * L + (hash(seed, id, 8400 + gk) * 2 - 1) * 0.2 * glance) * calm - 0.05 * aside,
      roll: 0.04 * n(35, 0.11) * L + 0.035 * sw * amp,
    },
    shoulders: { raise: 0.004 * ph * life },
  };
};

/** At attention: they breathe (the chest rises and falls) and nothing else moves. */
const attentionOf = (seed: number, id: number, t: number): Pose => {
  const ph = Math.sin(2 * Math.PI * t * (0.19 + 0.05 * hash(seed, id, 30)) + hash(seed, id, 29) * 6.28);
  return { lean: 0.004 * ph, shoulders: { raise: 0.006 * ph }, head: { pitch: 0.012 * (vnoise(t * 0.08, id, seed) * 2 - 1) } };
};

/** Every so often some of them change what their hands are doing: fold their arms, clasp them, let go. */
const handsOf = (seed: number, id: number, t: number, hang: Pose): Pose => {
  const h = (ch: number) => hash(seed, id, ch);
  const W = 8 + 12 * h(60);
  const v0 = t + h(61) * W;
  const j = Math.floor(v0 / W);
  const v = v0 - j * W;
  // Each person favours two things to do with their hands.
  const g = (jj: number): Pose => GESTURES[Math.floor((hash(seed, id, 5000 + jj) < 0.6 ? h(62) : h(63)) * GESTURES.length)] ?? hang;
  const a = g(j - 1);
  const b = g(j);
  const m = blend({ armL: a.armL ?? hang.armL, armR: a.armR ?? hang.armR }, { armL: b.armL ?? hang.armL, armR: b.armR ?? hang.armR }, ease(v / 0.9));
  return { armL: m.armL, armR: m.armR };
};

// ------------------------------------------------------------------ geometry and materials
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false);
/** Limbs: open tubes, since a joint ball covers every end. */
const TUBE = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
/** Joints: one ball per joint, as round as an 8-sided tube needs. */
const BALL = new THREE.SphereGeometry(1, 8, 6);
const HEAD = new THREE.SphereGeometry(1, 20, 14);
/** The crown of the head: a dome tilted back so its front edge is the hairline. */
const CAP = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const LUMP = new THREE.SphereGeometry(1, 10, 7);
const RING = new THREE.TorusGeometry(1, 0.4, 5, 10);
/** A work coat hung from the shoulders (Figure's Coat, low-poly): for 1 m of height, 0.1 shoulder, to 0.6 down. */
const COAT = (() => {
  const hr = 0.068;
  const sw = 0.1;
  const prof = [
    [hr * 0.62, 0.03],
    [hr * 0.56, 0],
    [sw * 1.02, -0.03],
    [sw * 0.92, -0.2],
    [sw * 0.88, -0.3],
    [sw * 1.04, -0.45],
    [sw * 1.2, -0.6],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(prof, 9);
  g.scale(1, 1, 0.62);
  return g;
})();
const UP = new THREE.Vector3(0, 1, 0);
const XAX = new THREE.Vector3(1, 0, 0);
const IDQ = new THREE.Quaternion();
const QX90 = new THREE.Quaternion().setFromAxisAngle(XAX, Math.PI / 2);

const INK = new THREE.MeshStandardMaterial({ color: '#17171A', roughness: 0.95 });

/** A material whose glow takes each instance's own colour (a paper-white glow would grey their clothes out). */
const ownGlow = (glow: number, roughness: number) => {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness, emissive: new THREE.Color('#ffffff'), emissiveIntensity: glow });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#if defined( USE_INSTANCING_COLOR ) || defined( USE_COLOR )\n\ttotalEmissiveRadiance *= vColor.rgb;\n#endif',
    );
  };
  m.customProgramCacheKey = () => 'crowd-own-glow';
  return m;
};

/** A point on the face of a unit head sphere, x across, y up. */
const onFace = (x: number, y: number): V => [x, y, Math.sqrt(Math.max(0.04, 1.03 * 1.03 - x * x - y * y))];
const pick = <T,>(list: T[], u: number): T => list[Math.min(list.length - 1, Math.floor(u * list.length))];
const pickW = <T,>(list: [T, number][], u: number): T => {
  let s = list.reduce((a, [, w]) => a + w, 0) * u;
  for (const [v, w] of list) if ((s -= w) <= 0) return v;
  return list[list.length - 1][0];
};

/** The joints that get a ball: [joint, radius in limb radii, radius in a coat, what covers it]. */
const JOINTS: [string, number, number, 'top' | 'coat' | 'skin' | 'bottom' | 'shoe'][] = [
  ['pelvis', 1.15, 1.15, 'top'],
  ['neck', 1.15, 1.7, 'coat'],
  ['shoulderL', 1, 2.3, 'coat'],
  ['shoulderR', 1, 2.3, 'coat'],
  ['elbowL', 1, 2.3, 'coat'],
  ['elbowR', 1, 2.3, 'coat'],
  ['handL', 1.5, 1.5, 'skin'],
  ['handR', 1.5, 1.5, 'skin'],
  ['hipL', 1.05, 1.05, 'bottom'],
  ['hipR', 1.05, 1.05, 'bottom'],
  ['kneeL', 1.05, 1.05, 'bottom'],
  ['kneeR', 1.05, 1.05, 'bottom'],
  ['ankleL', 1, 1, 'bottom'],
  ['ankleR', 1, 1, 'bottom'],
  ['toeL', 0.95, 0.95, 'shoe'],
  ['toeR', 0.95, 0.95, 'shoe'],
];

type Tones = { top: THREE.Color; bottom: THREE.Color; skin: THREE.Color; shoe: THREE.Color; hair: THREE.Color; style: HairStyle; short: boolean };
/** Everything about a person that does not change from frame to frame. */
type Look = {
  tn: Tones;
  build: { height: number; shoulder: number; limb: number };
  own: Pose;
  restless: number;
  head?: (typeof HEAD_KIT)[number];
  scarf: boolean;
  coat: boolean;
  coatLen: number;
  kitTone: THREE.Color;
  coatTone: THREE.Color;
  holding: boolean;
};

export type CrowdProps = {
  people: Extra[];
  glow?: number;
  seed?: number;
  shadows?: boolean;
  faces?: { from: V; range: number };
  dress?: Dress;
  life?: number;
  /** The Short's frame (ctx.frame): their life runs on it, so it never jumps at a cut. Default: the current frame. */
  frame?: number;
  /** This shot's reactions (crowdReactions) and the shot time they are measured in. */
  react?: { t: number; list: Reaction[] };
  /** 'attention': Peacekeepers at parade rest, breathing and nothing else; they react only when a reaction names them. */
  stance?: 'crowd' | 'attention';
  /** Kit everyone here wears (['helmet'] for Peacekeepers). */
  kit?: CrowdKit[];
  /** How many of them talk to a neighbour now and then: 1 a murmuring crowd, 0 a silent one. */
  murmur?: number;
};

/**
 * `dress` clothes the crowd (left out, they are paper-white, as the Peacekeepers are) and gives them
 * their kit. `life` is how much they move (1 = like people). `faces` gives the people near the camera
 * brows (thin worried strokes, inner ends raised) and a mouth (one short line low on the face, corners a
 * little down), fading out with distance and as a head turns away, so the far crowd stays blank and a
 * face in profile never shows a stroke on its outline that reads as an eye.
 */
export const Crowd: React.FC<CrowdProps> = ({ people, glow = 0.1, seed = 11, shadows = true, faces, dress, life = 1, frame: frameProp, react, stance = 'crowd', kit, murmur = 1 }) => {
  const current = useCurrentFrame();
  const frame = frameProp ?? current;
  const attention = stance === 'attention';
  const tubes = useRef<THREE.InstancedMesh>(null);
  const balls = useRef<THREE.InstancedMesh>(null);
  const heads = useRef<THREE.InstancedMesh>(null);
  const caps = useRef<THREE.InstancedMesh>(null);
  const falls = useRef<THREE.InstancedMesh>(null);
  const buns = useRef<THREE.InstancedMesh>(null);
  const hats = useRef<THREE.InstancedMesh>(null);
  const brims = useRef<THREE.InstancedMesh>(null);
  const scarves = useRef<THREE.InstancedMesh>(null);
  const coats = useRef<THREE.InstancedMesh>(null);
  const brows = useRef<THREE.InstancedMesh>(null);
  const mouths = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => ownGlow(glow, 0.85), [glow]);
  const hairMat = useMemo(() => ownGlow(glow * 0.4, 0.95), [glow]);
  const coatMat = useMemo(() => {
    const m = ownGlow(glow * 0.6, 0.95);
    m.flatShading = true;
    m.side = THREE.DoubleSide;
    return m;
  }, [glow]);
  const N = Math.max(1, people.length);

  // Each person, settled once: colours (their own, or seeded from the dress), build, stance and kit.
  const looks = useMemo<Look[]>(() => {
    const ash = new THREE.Color(C.ash600);
    return people.map((pp, i) => {
      const id = pp.id ?? i;
      const w = pp.wear ?? {};
      const h = (ch: number) => hash(seed, id, ch);
      const shade = (hex: string) => new THREE.Color(hex).lerp(ash, pp.shade ?? 0);
      const holding = pp.with !== undefined;
      const clothed = !!dress || !!pp.wear;
      const d: Dress = dress ?? DRESS.families;
      const elder = !!dress?.hairs && !pp.child && !holding && !attention && h(93) < 0.12;
      let tn: Tones;
      if (!clothed) {
        const p = shade(C.parchment);
        tn = { top: p, bottom: p, skin: p, shoe: p, hair: p, style: 'bare', short: false };
      } else
        tn = {
          top: shade(w.top ?? pick(d.tops, h(70))),
          bottom: shade(w.bottom ?? pick(d.bottoms, h(71))),
          skin: shade(w.skin ?? pick(d.skins ?? SKINS, h(72))),
          shoe: shade('#1B1A1A'),
          hair: shade(w.hair ?? (elder ? pick(GREYS, h(73)) : pick(d.hairs ?? HAIRS, h(73)))),
          style: w.style ?? pickW(d.styles ?? STYLES, h(74)),
          short: (w.sleeves ?? (h(75) < (d.short ?? 0.2) ? 'short' : 'long')) === 'short',
        };
      // Kit: the crowd's, their own, or by chance from the dress; one thing on the head at most.
      const on = new Set<CrowdKit>([...(kit ?? []), ...(w.kit ?? [])]);
      if (dress?.kit && !w.kit) {
        let u = h(90);
        for (const k of HEAD_KIT) {
          const c = dress.kit[k] ?? 0;
          if (u < c) {
            on.add(k);
            break;
          }
          u -= c;
        }
        if (h(91) < (dress.kit.scarf ?? 0)) on.add('scarf');
        if (!pp.child && h(92) < (dress.kit.coat ?? 0)) on.add('coat');
      }
      let head = HEAD_KIT.find((k) => on.has(k));
      // A headscarf goes over hair worn long or up; over a crop it is a knitted cap.
      if (head === 'headscarf' && (tn.style === 'crop' || tn.style === 'bare')) head = 'knit';
      const own: Pose = attention
        ? { ...ATTENTION, head: { pitch: -0.03 + jit(seed, id * 7 + 3, 0.02) } }
        : holding
          ? { head: { pitch: 0.1 } }
          : layer(
              {
                lean: jit(seed, id * 7 + 1, 0.04) + 0.02,
                head: { pitch: jit(seed, id * 7 + 3, 0.14) + 0.06, yaw: jit(seed, id * 7 + 4, 0.25) },
                armL: { fwd: jit(seed, id * 7 + 5, 0.12), bend: 0.15 + h(9) * 0.3 },
                armR: { fwd: jit(seed, id * 7 + 6, 0.12), bend: 0.15 + h(10) * 0.3 },
                legL: { bend: h(11) > 0.75 ? 0.12 : 0 },
              },
              pickW(STANCES, h(96)),
              elder ? STOOP : undefined,
            );
      return {
        tn,
        // Builds differ: slight or sturdy, narrow or square in the shoulder. Holders keep the build their hold was solved for.
        build: {
          height: (pp.heightCm / 100) * (elder ? 0.965 : 1),
          shoulder: pp.child ? 0.1 : holding ? 0.098 : 0.092 + 0.016 * h(82),
          limb: holding || pp.child ? 0.0105 : 0.0105 * (0.88 + 0.3 * h(81)),
        },
        own,
        restless: attention ? 0 : pp.child ? 1.5 + 0.4 * h(97) : elder ? 0.55 : 0.6 + 0.7 * h(97),
        head,
        scarf: on.has('scarf'),
        coat: on.has('coat'),
        coatLen: 0.56 + 0.1 * h(98),
        kitTone: shade(w.kitTone ?? pick(d.kitTones ?? KIT_TONES, h(94))),
        coatTone: shade(w.coat ?? pick(d.coats ?? COATS, h(95))),
        holding,
      };
    });
  }, [people, dress, seed, kit, attention]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const rx = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const qb = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const yaw = new THREE.Quaternion();
    const base = new THREE.Vector3();
    const A = new THREE.Vector3();
    const B = new THREE.Vector3();
    const D = new THREE.Vector3();
    const P = new THREE.Vector3();
    const t = frame / 30;
    const rt = react?.t ?? 0;
    const list = react?.list ?? [];
    const c = { tube: 0, ball: 0, cap: 0, fall: 0, bun: 0, hat: 0, brim: 0, scarf: 0, coat: 0, brow: 0, mouth: 0 };
    const tube = (a: THREE.Vector3, b: THREE.Vector3, r: number, col: THREE.Color) => {
      D.subVectors(b, a);
      const l = Math.max(D.length(), 1e-5);
      q.setFromUnitVectors(UP, D.multiplyScalar(1 / l));
      m.compose(P.addVectors(a, b).multiplyScalar(0.5), q, s.set(r, l, r));
      tubes.current!.setMatrixAt(c.tube, m);
      tubes.current!.setColorAt(c.tube++, col);
    };
    people.forEach((pp, i) => {
      // A person's look comes from their own id, so they stay themselves when others are left out.
      const id = pp.id ?? i;
      const lk = looks[i];
      const tn = lk.tn;
      const H = lk.build.height;

      // The reactions first, in order: each moves what it names from wherever the last one left it.
      const r: Rx = { yaw: 0, pitch: 0, hold: 0, twist: 0, lean: 0, raise: 0, fwd: 0, crouch: 0, calm: 1, armW: 0, dx: 0, dz: 0 };
      const tags = pp.tags ?? [];
      list.forEach((re, ri) => {
        if (re.who ? !re.who.includes('all') && !re.who.some((x) => tags.includes(x)) : attention || tags.includes('keepers')) return;
        const dT = Math.hypot(pp.at[0] - re.target[0], pp.at[2] - re.target[2]);
        if ((re.near !== undefined && dT > re.near) || (re.beyond !== undefined && dT < re.beyond)) return;
        if (re.kind !== 'part' && hash(seed, id, 9000 + ri * 13) >= re.share) return;
        // The ripple: the nearest go first, and nobody goes exactly on the beat.
        const dist = Math.hypot(pp.at[0] - re.from[0], pp.at[2] - re.from[2]);
        const delay = Math.max(0, re.spread * Math.min(1, dist / re.reach) + (hash(seed, id, 9500 + ri) - 0.5) * 0.35 * re.spread);
        const s0 = re.s + delay;
        if (rt < s0) return;
        const over = re.over * (0.75 + 0.5 * hash(seed, id, 9100 + ri));
        const rel = re.e === undefined ? 0 : ease((rt - re.e - delay) / Math.max(0.3, re.over * 1.3));
        const w = (over > 0 ? ease((rt - s0) / over) : 1) * re.amount * (1 - rel);
        const v = (k: number) => 0.8 + 0.4 * hash(seed, id, 9300 + ri * 11 + k);
        const adult = !pp.child && !tags.includes('kids');
        if (re.kind === 'turn-to') {
          const a = aim(pp.at, pp.facing ?? 0, H * 0.93, re.target);
          r.yaw = lerp(r.yaw, a.yaw, w);
          r.twist = lerp(r.twist, a.twist, w);
          r.pitch = lerp(r.pitch, a.pitch, w);
          r.hold = lerp(r.hold, 1, w);
          r.calm = lerp(r.calm, 0.45, w);
        } else if (re.kind === 'hush') {
          r.yaw = lerp(r.yaw, jit(seed, id * 3 + ri, 0.08), w);
          r.twist = lerp(r.twist, 0, w);
          r.pitch = lerp(r.pitch, 0.02 + jit(seed, id * 5 + ri, 0.05), w);
          r.hold = lerp(r.hold, 0.85, w);
          r.calm = lerp(r.calm, 0.12, w);
          r.raise = lerp(r.raise, 0.004 * v(1), w);
          r.lean = lerp(r.lean, -0.012, w);
        } else if (re.kind === 'flinch') {
          // A startle: up and back in a tenth of a second, then most of it goes; some keep a hand at the mouth.
          const u = rt - s0;
          const p = (u < 0.13 ? ease(u / 0.13) : 0.32 + 0.68 * Math.exp(-(u - 0.13) / 0.4)) * re.amount * (1 - rel);
          r.raise += 0.016 * p * v(1);
          r.pitch += -0.12 * p * v(2);
          r.lean += -0.05 * p;
          r.crouch += 0.05 * p;
          r.calm = lerp(r.calm, 0.3, Math.min(1, p));
          if (adult && hash(seed, id, 9700 + ri) < 0.4) {
            r.armW = lerp(r.armW, 1, ease(u / 0.35) * (1 - rel));
            r.arms = HAND_TO_MOUTH;
          }
        } else if (re.kind === 'relief') {
          // The breath they were holding goes out: shoulders drop and round, the head dips.
          r.raise = lerp(r.raise, -0.017 * v(1), w);
          r.fwd = lerp(r.fwd, 0.012 * v(2), w);
          r.lean = lerp(r.lean, 0.045 * v(3), w);
          r.pitch += 0.16 * v(4) * w;
          r.calm = lerp(r.calm, 0.7, w);
          r.armW = lerp(r.armW, 0, w);
        } else if (re.kind === 'look-down') {
          r.pitch = lerp(r.pitch, 0.55 + 0.22 * hash(seed, id, 9800 + ri), w);
          r.yaw = lerp(r.yaw, jit(seed, id * 11 + ri, 0.2), w);
          r.twist = lerp(r.twist, 0, w);
          r.hold = lerp(r.hold, 1, w);
          r.calm = lerp(r.calm, 0.08, w);
          r.raise = lerp(r.raise, -0.006, w);
          r.fwd = lerp(r.fwd, 0.014 * v(2), w);
          r.lean = lerp(r.lean, 0.05 * v(3), w);
          if (adult && hash(seed, id, 9900 + ri) < 0.4) {
            r.armW = lerp(r.armW, 1, w);
            r.arms = HANDS_CLASPED;
          }
        } else if (re.kind === 'part') {
          // Out of the gap (the nearest furthest), then a look at what comes through it.
          const push = Math.max(0, re.r + 0.2 - dT) * (0.9 + 0.2 * hash(seed, id, 9600 + ri));
          if (push <= 0) return;
          const k = dT > 1e-4 ? push / dT : 0;
          r.dx += (pp.at[0] - re.target[0]) * k * w;
          r.dz += (pp.at[2] - re.target[2]) * k * w;
          const a = aim(pp.at, pp.facing ?? 0, H * 0.93, re.target);
          r.yaw = lerp(r.yaw, a.yaw, w * 0.8);
          r.pitch = lerp(r.pitch, a.pitch, w * 0.8);
          r.hold = lerp(r.hold, 0.8, w);
        }
      });

      const L = attention ? 0 : life * (pp.child ? 1.3 : 1) * (lk.holding ? 0.45 : 1);
      const idle = attention ? attentionOf(seed, id, t) : L > 0 ? lifeOf(seed, id, t, L, lk.restless, r.calm, murmur) : undefined;
      if (idle?.head && r.hold > 0) idle.head = { yaw: (idle.head.yaw ?? 0) * (1 - 0.8 * r.hold), pitch: (idle.head.pitch ?? 0) * (1 - 0.8 * r.hold), roll: idle.head.roll };
      // Hands are theirs to move unless the shot has put them somewhere; a reaction can take them over.
      const posed = !!pp.pose?.armL || !!pp.pose?.armR;
      let hands: Pose = !attention && L >= 0.5 && !posed ? handsOf(seed, id, t, lk.own) : {};
      if (r.armW > 0 && r.arms && !posed && !attention) {
        const from = { armL: hands.armL ?? lk.own.armL, armR: hands.armR ?? lk.own.armR };
        const b = blend(from, { armL: r.arms.armL ?? from.armL, armR: r.arms.armR ?? from.armR }, Math.min(1, r.armW));
        hands = { armL: b.armL, armR: b.armR };
      }
      const sk = solve(
        { height: H, head: pp.child ? 0.085 : 0.068, shoulder: lk.build.shoulder, limb: lk.build.limb },
        layer({ ...lk.own, ...hands }, pp.pose, idle, { lean: r.lean, twist: r.twist, crouch: r.crouch, head: { yaw: r.yaw, pitch: r.pitch }, shoulders: { raise: r.raise, fwd: r.fwd } }),
      );
      yaw.setFromAxisAngle(UP, pp.facing ?? 0);
      base.set(pp.at[0] + r.dx, pp.at[1], pp.at[2] + r.dz);
      const W = (out: THREE.Vector3, v: V) => out.set(v[0], v[1], v[2]).applyQuaternion(yaw).add(base);
      const inChest = (out: THREE.Vector3, o: V) => W(out, add(sk.j.neck, qRot(sk.chestQ, o)));
      const colOf = (cl: Segment['cloth']) => (cl === 'skin' ? tn.skin : cl === 'top' ? tn.top : cl === 'sleeve' ? (tn.short ? tn.skin : tn.top) : cl === 'bottom' ? tn.bottom : tn.shoe);
      for (const sg of sk.segments) {
        const arm = sg.part === 'armL' || sg.part === 'armR';
        const coated = lk.coat && (arm || sg.part === 'shoulders' || sg.part === 'spine');
        tube(W(A, sg.a), W(B, sg.b), coated ? sg.r * (arm ? (sg.cloth === 'top' ? 2.3 : 2.1) : 1.7) : sg.r, coated ? lk.coatTone : colOf(sg.cloth));
      }
      for (const [jn, k, kc, cl] of JOINTS) {
        const coated = lk.coat && cl === 'coat';
        const rr = sk.limbR * (coated ? kc : k);
        m.compose(W(A, sk.j[jn]), IDQ, s.set(rr, rr, rr));
        balls.current!.setMatrixAt(c.ball, m);
        balls.current!.setColorAt(c.ball++, coated ? lk.coatTone : cl === 'coat' || cl === 'top' ? tn.top : cl === 'skin' ? tn.skin : cl === 'bottom' ? tn.bottom : tn.shoe);
      }
      const hr = sk.head.r;
      const hq = new THREE.Quaternion(...sk.head.q).premultiply(yaw);
      const hc = W(new THREE.Vector3(), sk.head.c);
      m.compose(hc, hq, s.set(hr, hr * 1.06, hr));
      heads.current!.setMatrixAt(i, m);
      heads.current!.setColorAt(i, tn.skin);

      // The face, as the lens sees it: how far, and how square on.
      let fade = 0;
      let by = 0.5;
      let ev = 0;
      const worry = 0.05 + hash(seed, id, 21) * 0.13;
      if (faces) {
        const from = new THREE.Vector3(...faces.from);
        const vh = from.clone().sub(hc).applyQuaternion(hq.clone().invert());
        const vl = Math.max(1e-6, vh.length());
        ev = Math.asin(THREE.MathUtils.clamp(vh.y / vl, -1, 1));
        // Placed where the lens sees the upper third of the face (see Figure's brows).
        by = Math.sin(THREE.MathUtils.clamp(0.52 + ev, 0.09, 0.87));
        const near = THREE.MathUtils.clamp((faces.range - hc.distanceTo(from)) / 2.5, 0, 1);
        const square = THREE.MathUtils.clamp((vh.z / vl - 0.35) / 0.25, 0, 1);
        fade = near * square;
      }

      // Hair, in the head's own frame: a cap over the crown with its front edge above the brows, and for
      // some a fall of long hair down the back, or a bun. A headscarf takes the cap's place, knotted at the
      // nape; a cap, a knitted cap or a helmet sits over the hair. Nothing on a head ever comes down past
      // the hairline, so the brows stay open and nothing makes a band across the face.
      const tilt = faces && fade > 0 ? THREE.MathUtils.clamp(Math.asin(Math.min(0.97, by + 0.06 + worry + 0.1)), 0.72, 1.25) : 0.82;
      const local = (x: number, y: number, z: number) => P.set(x * hr, y * hr, z * hr).applyQuaternion(hq).add(hc);
      const scarfed = lk.head === 'headscarf';
      if (tn.style !== 'bare' || scarfed) {
        const k = scarfed ? 1.1 : 1.05;
        m.compose(hc, hq, s.set(hr * k, hr * (scarfed ? 1.12 : 1.1), hr * k)).multiply(rx.makeRotationX(-tilt));
        caps.current!.setMatrixAt(c.cap, m);
        caps.current!.setColorAt(c.cap++, scarfed ? lk.kitTone : tn.hair);
      }
      if (tn.style === 'long' && !scarfed && lk.head !== 'helmet') {
        falls.current!.setMatrixAt(c.fall, m.compose(local(0, -0.5, -0.52), hq, s.set(hr * 0.97, hr * 1.2, hr * 0.55)));
        falls.current!.setColorAt(c.fall++, tn.hair);
      }
      if ((tn.style === 'bun' && !lk.head) || scarfed) {
        if (scarfed) m.compose(local(0, -0.5, -0.92), hq, s.set(hr * 0.22, hr * 0.17, hr * 0.17));
        else m.compose(local(0, 0.5, -0.92), hq, s.set(hr * 0.38, hr * 0.38, hr * 0.38));
        buns.current!.setMatrixAt(c.bun, m);
        buns.current!.setColorAt(c.bun++, scarfed ? lk.kitTone : tn.hair);
      }
      if (lk.head === 'cap' || lk.head === 'knit' || lk.head === 'helmet') {
        const [sx, sy, sz, tl] = lk.head === 'knit' ? [1.1, 1.32, 1.1, tilt] : lk.head === 'cap' ? [1.12, 0.98, 1.15, tilt] : [1.2, 1.1, 1.24, 0.85];
        const col = lk.head === 'helmet' ? tn.top : lk.kitTone;
        m.compose(hc, hq, s.set(hr * sx, hr * sy, hr * sz)).multiply(rx.makeRotationX(-tl));
        hats.current!.setMatrixAt(c.hat, m);
        hats.current!.setColorAt(c.hat++, col);
        if (lk.head === 'cap') {
          // A short peak at the front edge, angled down a little.
          q.copy(hq).multiply(qb.setFromAxisAngle(XAX, 0.28));
          m.compose(local(0, sz * Math.sin(tl) - 0.03, sz * Math.cos(tl) + 0.2), q, s.set(hr * 0.6, hr * 0.065, hr * 0.42));
          brims.current!.setMatrixAt(c.brim, m);
          brims.current!.setColorAt(c.brim++, col);
        } else if (lk.head === 'helmet') {
          // The helmet's rim, all the way round, high on the head.
          m.compose(hc, hq, s.set(hr * 1.3, hr * 0.05, hr * 1.34)).multiply(rx.makeRotationX(-tl));
          brims.current!.setMatrixAt(c.brim, m);
          brims.current!.setColorAt(c.brim++, col);
        }
      }
      if (lk.scarf) {
        // Wound once round the neck, one end down the front (outside the coat, if they wear one).
        q.set(sk.chestQ[0], sk.chestQ[1], sk.chestQ[2], sk.chestQ[3]).premultiply(yaw).multiply(QX90);
        m.compose(inChest(A, [0, hr * 0.12, 0]), q, s.set(hr * 0.62, hr * 0.62, hr * 0.62));
        scarves.current!.setMatrixAt(c.scarf, m);
        scarves.current!.setColorAt(c.scarf++, lk.kitTone);
        const zf = lk.coat ? 1.0 : 0.55;
        tube(inChest(A, [hr * 0.3, -hr * 0.05, hr * zf]), inChest(B, [hr * 0.4, -hr * 2.2, hr * (zf + 0.1)]), hr * 0.16, lk.kitTone);
      }
      if (lk.coat) {
        // Hung from the shoulders: it follows the chest's lean but stays upright below the waist.
        q.set(sk.chestQ[0], sk.chestQ[1], sk.chestQ[2], sk.chestQ[3]).slerp(IDQ, 0.45).premultiply(yaw);
        const k = lk.build.shoulder / 0.1;
        m.compose(W(A, sk.j.neck), q, s.set(H * k, (H * lk.coatLen) / 0.6, H * k));
        coats.current!.setMatrixAt(c.coat, m);
        coats.current!.setColorAt(c.coat++, lk.coatTone);
      }

      if (faces && brows.current && fade > 0.001) {
        const face = (x: number, y: number) => W(new THREE.Vector3(), add(sk.head.c, qRot(sk.head.q, onFace(x, y).map((v) => v * hr) as V)));
        for (const sd of [1, -1]) {
          const a = face(sd * 0.14, by + 0.06 + worry);
          const b = face(sd * 0.52, by);
          D.subVectors(b, a);
          q.setFromUnitVectors(UP, D.clone().normalize());
          m.compose(a.clone().add(D.multiplyScalar(0.5)), q, s.set(hr * 0.045 * fade, a.distanceTo(b), hr * 0.045 * fade));
          brows.current.setMatrixAt(c.brow++, m);
        }
        if (mouths.current) {
          // The mouth: MOUTH_DROP (Figure) below the middle of the face as the lens sees it, two strokes
          // meeting a little above the corners, so the line bows down at its ends (a held, worried mouth).
          const my = Math.sin(THREE.MathUtils.clamp(ev - 0.46, -0.95, 0.3));
          const droop = 0.015 + worry * 0.15;
          const c0 = face(0, my + droop * 0.4);
          for (const sd of [1, -1]) {
            const e = face(sd * 0.17, my - droop);
            D.subVectors(e, c0);
            q.setFromUnitVectors(UP, D.clone().normalize());
            m.compose(c0.clone().add(D.multiplyScalar(0.5)), q, s.set(hr * 0.032 * fade, c0.distanceTo(e), hr * 0.032 * fade));
            mouths.current.setMatrixAt(c.mouth++, m);
          }
        }
      }
    });
    const done = (im: THREE.InstancedMesh | null, k: number) => {
      if (!im) return;
      im.count = k;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    };
    done(tubes.current, c.tube);
    done(balls.current, c.ball);
    done(heads.current, people.length);
    done(caps.current, c.cap);
    done(falls.current, c.fall);
    done(buns.current, c.bun);
    done(hats.current, c.hat);
    done(brims.current, c.brim);
    done(scarves.current, c.scarf);
    done(coats.current, c.coat);
    done(brows.current, c.brow);
    done(mouths.current, c.mouth);
  });

  // Joint balls, peaks and scarves cast no shadow: the limbs, heads, hats and coats already make the shape.
  return (
    <>
      <instancedMesh ref={tubes} args={[TUBE, mat, N * 16]} castShadow={shadows} receiveShadow frustumCulled={false} />
      <instancedMesh ref={balls} args={[BALL, mat, N * JOINTS.length]} receiveShadow frustumCulled={false} />
      <instancedMesh ref={heads} args={[HEAD, mat, N]} castShadow={shadows} receiveShadow frustumCulled={false} />
      <instancedMesh ref={caps} args={[CAP, hairMat, N]} castShadow={shadows} receiveShadow frustumCulled={false} />
      <instancedMesh ref={falls} args={[LUMP, hairMat, N]} castShadow={shadows} receiveShadow frustumCulled={false} />
      <instancedMesh ref={buns} args={[LUMP, hairMat, N]} receiveShadow frustumCulled={false} />
      <instancedMesh ref={hats} args={[CAP, hairMat, N]} castShadow={shadows} receiveShadow frustumCulled={false} />
      <instancedMesh ref={brims} args={[LUMP, hairMat, N]} receiveShadow frustumCulled={false} />
      <instancedMesh ref={scarves} args={[RING, hairMat, N]} receiveShadow frustumCulled={false} />
      <instancedMesh ref={coats} args={[COAT, coatMat, N]} castShadow={shadows} receiveShadow frustumCulled={false} />
      {faces ? <instancedMesh ref={brows} args={[CYL, INK, N * 2]} frustumCulled={false} /> : null}
      {faces ? <instancedMesh ref={mouths} args={[CYL, INK, N * 2]} frustumCulled={false} /> : null}
    </>
  );
};

/** People standing in rows: n rows of m, spaced, centred on `at`, facing `facing`. */
export const rows = (o: { at: V; rows: number; per: number; dx: number; dz: number; facing?: number; heightCm: [number, number]; seed?: number; shadeBack?: number; jitter?: number; child?: boolean }): Extra[] => {
  const out: Extra[] = [];
  const seed = o.seed ?? 5;
  for (let r = 0; r < o.rows; r++)
    for (let c = 0; c < o.per; c++) {
      const i = r * o.per + c;
      const x = o.at[0] + (c - (o.per - 1) / 2) * o.dx + jit(seed, i * 3, o.jitter ?? 0.08);
      const z = o.at[2] + r * o.dz + jit(seed, i * 3 + 1, o.jitter ?? 0.08);
      const h = o.heightCm[0] + hash(seed, i, 5) * (o.heightCm[1] - o.heightCm[0]);
      out.push({ at: [x, o.at[1], z], facing: (o.facing ?? 0) + jit(seed, i * 3 + 2, 0.12), heightCm: h, shade: o.shadeBack ? (r / Math.max(1, o.rows - 1)) * o.shadeBack : 0, child: o.child });
    }
  return out;
};

/** The same people with tags added, for reactions to pick them out ('girls', 'families'...). */
export const tagged = (list: Extra[], tags: (p: Extra) => string[]): Extra[] => list.map((p) => ({ ...p, tags: [...(p.tags ?? []), ...tags(p)] }));

/** Leaves out anyone whose partner (`with`) is not in the list, so no hand is left holding air. */
export const keepPairs = <T extends Extra>(list: T[]): T[] => {
  const ids = new Set(list.map((p) => p.id));
  return list.filter((p) => p.with === undefined || ids.has(p.with));
};

/** Arm angles that put the hand at `target` (in the figure's own frame, standing as `base`): a coarse search, then finer. */
const reachFor = (build: Build, key: 'armL' | 'armR', target: V, base: Pose = {}): Limb => {
  let best: Limb = { fwd: 0.3, out: 0.1, bend: 0.5, twist: 0 };
  let bestD = Infinity;
  const tryL = (l: Limb) => {
    const p = solve(build, { ...base, [key]: l }).j[key === 'armL' ? 'handL' : 'handR'];
    const d = Math.hypot(p[0] - target[0], p[1] - target[1], p[2] - target[2]);
    if (d < bestD) {
      bestD = d;
      best = l;
    }
  };
  for (let fwd = -0.2; fwd <= 1.61; fwd += 0.2) for (let out = -0.4; out <= 1.01; out += 0.175) for (let bend = 0; bend <= 2.41; bend += 0.3) tryL({ fwd, out, bend, twist: 0 });
  let st = [0.2, 0.175, 0.3];
  for (let it = 0; it < 4; it++) {
    st = st.map((x) => x / 2.5);
    const b0 = best;
    for (const a of [-1, 0, 1]) for (const o of [-1, 0, 1]) for (const e of [-1, 0, 1]) tryL({ fwd: (b0.fwd ?? 0) + a * st[0], out: (b0.out ?? 0) + o * st[1], bend: Math.max(0, (b0.bend ?? 0) + e * st[2]), twist: 0 });
  }
  return best;
};

/**
 * Families holding their children. In front of some of the front-row adults (nearer the stage than
 * `frontZ`, crowd facing -z) stands a child of four to ten, held: an arm round them, both hands on their
 * shoulders, or a hand held at their side. The adults' arms (and a held hand's child's arm) are solved
 * to meet. The children are new people (ids from `firstId`, tagged 'little'); each pair shares `with`,
 * so keepPairs can drop both if either is left out of a shot.
 */
export const holdChildren = (adults: Extra[], o: { frontZ: number; seed?: number; share?: number; firstId?: number; skip?: (x: number, z: number) => boolean }): Extra[] => {
  const seed = o.seed ?? 7;
  let next = o.firstId ?? 1000;
  let lastX = -Infinity;
  const posed = new Map<number, Extra>();
  const kids: Extra[] = [];
  const front = adults.filter((p) => p.id !== undefined && p.at[2] < o.frontZ && !p.child && !o.skip?.(p.at[0], p.at[2])).sort((a, b) => a.at[0] - b.at[0]);
  for (const p of front) {
    const id = p.id!;
    if (p.at[0] - lastX < 1.5 || hash(seed, id, 1) > (o.share ?? 0.45)) continue;
    lastX = p.at[0];
    const style = hash(seed, id, 2);
    const side = hash(seed, id, 3) < 0.5 ? 1 : -1;
    const hc = 98 + hash(seed, id, 4) * 36;
    const f = p.facing ?? 0;
    const off: V = style < 0.45 ? [side * 0.2, 0, 0.4] : style < 0.75 ? [0, 0, 0.36] : [side * 0.46, 0, 0.06];
    const at: V = [p.at[0] + off[0] * Math.cos(f) + off[2] * Math.sin(f), p.at[1], p.at[2] - off[0] * Math.sin(f) + off[2] * Math.cos(f)];
    const adultB: Build = { height: p.heightCm / 100, shoulder: 0.098 };
    const childB: Build = { height: hc / 100, head: 0.085, shoulder: 0.1 };
    const cj = solve(childB, {}).j;
    const inAdult = (v: V, dy = 0): V => [v[0] + off[0], v[1] + dy, v[2] + off[2]];
    const child: Extra = { at, facing: f, heightCm: hc, child: true, id: next++, tags: [...(p.tags ?? []), 'little'], with: id, shade: p.shade };
    let pose: Pose;
    if (style < 0.45) {
      // An arm round them: the hand comes to rest on their far shoulder.
      const key = side > 0 ? 'armL' : 'armR';
      pose = { [key]: reachFor(adultB, key, inAdult(side > 0 ? cj.shoulderL : cj.shoulderR, 0.05)) };
    } else if (style < 0.75) {
      // Both hands on their shoulders.
      pose = { armL: reachFor(adultB, 'armL', inAdult(cj.shoulderL, 0.05)), armR: reachFor(adultB, 'armR', inAdult(cj.shoulderR, 0.05)) };
    } else {
      // A hand held at their side, the child reaching up a little.
      const meet: V = [side * 0.25, cj.shoulderL[1] - 0.24, 0.1];
      const key = side > 0 ? 'armL' : 'armR';
      const ckey = side > 0 ? 'armR' : 'armL';
      pose = { [key]: reachFor(adultB, key, meet) };
      child.pose = { [ckey]: reachFor(childB, ckey, [meet[0] - off[0], meet[1], meet[2] - off[2]]) };
    }
    posed.set(id, { ...p, pose: { ...(p.pose ?? {}), ...pose }, with: child.id });
    kids.push(child);
  }
  return [...adults.map((p) => (p.id !== undefined ? posed.get(p.id) ?? p : p)), ...kids];
};

export { norm, sub };
