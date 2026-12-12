// The far side of the Stair on day two of the 23rd Games (File 005): the water down at T4, the crane
// standing on the T4 ledge, and the tunnel mouth at T3 that Wynn found. Shared by the night, day-two
// and tunnel scenes, so the mouth, the ledge, the crane and the light are one place in every shot.
//
// The far side is z < 0. Its T4 ledge runs along the foot of T3's face (z = FAR_WALL) out to the lip
// (z = FAR_LIP), 3.8 m above the water. Hewing moves faces and lips by up to 0.6 m, so feet go on the
// stone with groundAt, and the lip is searched for, not assumed.
import { STAIR, T4_MOUTH_X, groundAt, terraceY } from '../three/sets/Quarry';
import type { V3 } from '../three/Stage';

/** The top of T4, nominal (hewing raises or sinks it by up to 0.3 m). */
export const T4 = terraceY(4);
/** The water on day two, where the drain leaves it: just under T4 (Quarry, waterBelow 4). */
export const WATER2 = terraceY(4) - 0.6;
/** The water on the first night: just under T2 (Quarry, waterBelow 2). */
export const WATER1 = terraceY(2) - 0.6;
/** The far face of T4's ledge (the foot of T3's wall) and its lip, nominal. */
export const FAR_WALL = -(STAIR.halfZ - 3 * STAIR.ledge);
export const FAR_LIP = -(STAIR.halfZ - 4 * STAIR.ledge);

/**
 * The tunnel mouth Wynn whistles from: the T3 mouth at x = 22 (Quarry.tsx draws it as a black arch,
 * 2.2 m wide, 2.6 m to the spring of a semicircular head: 3.7 m in all, standing on T4).
 * Inside, the tunnel's own floor is a sill `SILL` above the ledge, clear of the hewn stone below it.
 */
export const MOUTH = { x: T4_MOUTH_X, z: FAR_WALL, w: 2.2, h: 2.6, r: 1.1 } as const;
export const SILL = 0.34;
/** The tunnel floor (inside the mouth), and how far the tunnel runs back into the rock. */
export const TUNNEL_FLOOR = T4 + SILL;
export const TUNNEL_DEPTH = 16;

/** The crane as Quarry.tsx stands it (on T4 since the water fell), its gangway deck and ladder. */
export const TOWER: V3 = [-6, terraceY(4), -(STAIR.halfZ - 3 * STAIR.ledge - STAIR.ledge * 0.55)];
export const DECK = -3.7;
/** The x of the tower ladder's rungs at height y (the face tapers as it rises). */
export const ladderX = (y: number) => TOWER[0] + 1.2 * (1 - ((y - TOWER[1]) / 36) * 0.3) + 0.12;
/** The fog ceiling over the bowl. */
export const FOG_CEILING = 15;

/** A point on the stone at (x, z), feet on the hewn surface. */
export const onStone = (x: number, z: number, up = 0): V3 => [x, groundAt(x, z) + up, z];

const farLipCache = new Map<string, number>();
/** Where the far side's terrace n drops away to the terrace below, at x (bisection on the hewn stone). */
export const farLipZ = (n: number, x: number): number => {
  const key = `${n}:${x.toFixed(3)}`;
  const known = farLipCache.get(key);
  if (known !== undefined) return known;
  const top = terraceY(n);
  const nominal = -(STAIR.halfZ - n * STAIR.ledge);
  let a = nominal + 1.6; // past the lip, over the terrace below
  let b = nominal - 1.6; // on the terrace
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2;
    if (groundAt(x, m) > top - STAIR.step / 2) b = m;
    else a = m;
  }
  farLipCache.set(key, b);
  return b;
};

const farWallCache = new Map<string, number>();
/** Where the far face of terrace n's ledge is at x (the foot of the wall above it), by bisection. */
export const farWallZ = (n: number, x: number): number => {
  const key = `${n}:${x.toFixed(3)}`;
  const known = farWallCache.get(key);
  if (known !== undefined) return known;
  const top = terraceY(n);
  const nominal = -(STAIR.halfZ - (n - 1) * STAIR.ledge);
  let a = nominal + 1.6; // on the ledge
  let b = nominal - 1.6; // into the wall: the stone there stands a terrace higher
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2;
    if (groundAt(x, m) > top + STAIR.step / 2) b = m;
    else a = m;
  }
  farWallCache.set(key, a);
  return a;
};

/** Day two's light: a pale sun high in a grey sky, from the near side's right, so the far wall is lit. */
export const SUN2: V3 = (() => {
  const v: V3 = [34, 58, 46];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();
/** Dusk on day two: the last light low in the west (-x), under the fog. */
export const DUSK: V3 = (() => {
  const v: V3 = [-70, 14, 20];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();
