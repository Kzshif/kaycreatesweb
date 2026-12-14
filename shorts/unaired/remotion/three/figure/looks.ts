// The figure book: how each character is drawn as a stick figure, taken from the "look" block of
// their sheet in bible/characters/. Heights and districts come from cast.json; tributes without a
// sheet come from bible/roster23.csv (tools/styleboard.mjs checks this book against both).
import castFile from '../../../bible/characters/cast.json';
import type { Build, Pose } from './rig';

export type Hair =
  | 'fringe-flick'
  | 'flat-crown'
  | 'spikes3'
  | 'loop'
  | 'tail'
  | 'braids2'
  | 'cowlick'
  | 'bun'
  | 'swept'
  | 'topknot'
  | 'crest'
  | 'bowl'
  | 'pigtails'
  | 'curls'
  | 'tucked' // Ilse: a long straight lock tucked behind the right ear
  | 'straw' // Emmer: a wild, straw-like tuft sticking up
  | 'crop' // Aemilia: a tight flat crop
  | 'bald-ring' // Aurelian: a bald crown, a thin line of silver at the back
  // Hair v3: hair a viewer can see. Most heads wear a cap of hair under their own tuft, and every girl
  // has a shape that says so at a glance: hair down, a ponytail, plaits, a bun or bunches.
  | 'cap' // a full cap: high on the forehead, over the tops of the ears, down to the nape
  | 'cap-short' // a short cap: the crown and the sides, clear of the ears (the boys)
  | 'bob' // hair to the jaw, open round the face
  | 'shoulder' // hair to the shoulders
  | 'long' // hair past the shoulders
  | 'ponytail' // tied at the back of the head, hanging to the neck
  | 'braids' // two plaits from behind the ears, forward over the shoulders
  | 'bunches' // two short bunches tied high on the sides
  | 'bun-high' // a bun on the crown, showing above the head from the front
  | 'strands' // a loose lock at each temple, down to the jaw
  | 'none';

/** Hair parts that hang: drawn with gravity, so they keep falling when the head tips. */
export const HANGING: ReadonlySet<Hair> = new Set<Hair>(['bob', 'shoulder', 'long', 'ponytail', 'braids', 'bunches', 'strands']);
/** A look's hair as a list of parts, drawn in order. */
export const hairParts = (h: Hair | Hair[]): Hair[] => (Array.isArray(h) ? h : [h]).filter((k) => k !== 'none');

export type Kit =
  | 'key' // Tally: father's brass pump key on a cord (district 5 glint)
  | 'rag-knot' // Tor: dust rag knotted at the throat
  | 'chalk-cuffs' // Tor: red chalk on both cuffs
  | 'scarf-trail' // Ivo: long thin scarf trailing behind
  | 'thread-wrist' // Ivo: hank of violet thread round the wrist
  | 'brooch' // Cameo: brooch on the left collar
  | 'axe' // Ansel: axe slung across the back
  | 'bandana' // Merle: bandana at the throat
  | 'cowbell' // Merle: silent cowbell at the belt
  | 'scarf-wool' // Wynn: father's grey wool scarf, far too big
  | 'wick-tin' // Wynn: lamp-wick tin, her colour light
  | 'coal-cheeks' // Wynn: coal dust on her cheeks
  | 'headscarf' // Margit
  | 'apron' // Margit
  | 'glove-right' // Hollis: one lineman's glove, right hand
  | 'bow' // Tertius: an enormous bow at the neck
  | 'card-case' // Tertius: lacquered card case in the left hand
  | 'ruff' // Severa: a high, stiff ruff collar
  | 'coat' // a long coat (Archivist to the ankles; Davin his father's, to the knee)
  | 'hood' // the Archivist's hood, always up
  | 'cord-left' // the Archivist's braided cord at the left wrist
  | 'satchel' // the Archivist's satchel of reel cans, right hip
  | 'pig-ties' // Nim: ties on her pigtails
  | 'collar-high' // Aemilia: a high, stiff collar
  | 'scarf-long' // Aurelian: a long dark scarf wound high
  | 'shears' // Aurelian: silver shears on a chain
  | 'knot-left'; // Tally, from File 2: one violet thread from Ivo's hank, knotted round her left wrist

/** How a character is coloured: skin on the head, neck and hands; the clothes on the body tubes. */
export type Palette = { skin: string; hair: string; top: string; bottom: string; shoes: string; sleeves: 'long' | 'short' };

export type Look = {
  id: string;
  name: string;
  district: string; // colour key: '1'..'12' or 'Capitol'
  heightCm: number;
  build: Omit<Build, 'height'>;
  /** One part, or several drawn together (a cap, then what grows from it). */
  hair: Hair | Hair[];
  /** Skin, hair colour and clothes (cast.json look.palette for the thirty; inline for the roster). */
  palette: Palette;
  kit: Kit[];
  /** Resting posture from the sheet, before acting and breathing; `mouth` is how they set their lips. */
  posture: Pose;
  /** Brow tube weight: 1 is normal, heavier brows read from further away. */
  brow: number;
  /** How sharply the brows peak (default: 1 for thin brows, 0.45 for heavy ones). */
  arch?: number;
  /** A small split in the LEFT brow (never mirrored). */
  split?: boolean;
  /** Coat colour and length (fraction of height from the shoulders down). */
  coat?: { tone: string; to: number };
  /** Breaths per minute at rest. */
  breath?: number;
};

type SheetPalette = { skin_hex: string; hair_hex: string; top_hex: string; bottom_hex: string; shoes_hex: string; sleeves: 'long' | 'short' };
type Sheet = { id: string; name: string; district: string; look: { height_cm: number; colour: string; palette: SheetPalette } };
const sheets: Sheet[] = (castFile as { cast: Sheet[] }).cast;
const sheet = (id: string) => {
  const s = sheets.find((c) => c.id === id);
  if (!s) throw new Error(`No sheet for ${id}`);
  return s;
};
/** A sheet's palette as the figure draws it. */
export const paletteOf = (id: string): Palette => {
  const p = sheet(id).look.palette;
  return { skin: p.skin_hex, hair: p.hair_hex, top: p.top_hex, bottom: p.bottom_hex, shoes: p.shoes_hex, sleeves: p.sleeves };
};
const fromSheet = (id: string, rest: Omit<Look, 'id' | 'name' | 'district' | 'heightCm' | 'palette'>): Look => {
  const s = sheet(id);
  return { id, name: s.name, district: s.look.colour, heightCm: s.look.height_cm, palette: paletteOf(id), ...rest };
};

// Poses that recur.
export const HANDS_ON_HIPS: Pose = {
  armL: { out: 0.75, fwd: -0.2, bend: 1.4, twist: 1.55 },
  armR: { out: 0.75, fwd: -0.2, bend: 1.4, twist: 1.55 },
};
export const ARMS_FOLDED: Pose = {
  armL: { out: 0.12, fwd: 0.35, bend: 1.9, twist: 1.45 },
  armR: { out: 0.1, fwd: 0.32, bend: 1.95, twist: 1.45 },
};
export const HANDS_CLASPED: Pose = {
  armL: { out: 0.05, fwd: 0.22, bend: 1.05, twist: 1.35 },
  armR: { out: 0.05, fwd: 0.22, bend: 1.05, twist: 1.35 },
};

export const BOOK: Record<string, Look> = {
  'tally-brenn': fromSheet('tally-brenn', {
    // Slightly hunched, head tilted forward as if listening for a machine.
    build: { shoulder: 0.094, limb: 0.0105 },
    hair: ['cap', 'fringe-flick', 'shoulder'], // her fringe and flick; the rest straight to her shoulders
    kit: ['key'],
    posture: { mouth: { tight: 0.2, smile: -0.05 }, lean: 0.1, head: { pitch: 0.2, roll: 0.06 }, shoulders: { fwd: 0.012, raise: -0.004 }, armR: { fwd: 0.06, bend: 0.25 } },
    brow: 1.05,
    breath: 16,
  }),
  'tor-ashlar': fromSheet('tor-ashlar', {
    // Upright but with the head bowed, weight back on his heels. Broad square shoulders.
    build: { shoulder: 0.126, hip: 0.058, limb: 0.0125, slope: 0.01 },
    hair: ['cap-short'], // shaved close: dark stubble over the whole scalp to the nape (the crown-only shell read bald from behind)
    kit: ['rag-knot', 'chalk-cuffs'],
    posture: { mouth: { tight: 0.4, smile: -0.12 }, lean: -0.05, head: { pitch: 0.26 }, armL: { out: 0.1, bend: 0.2 }, armR: { out: 0.1, bend: 0.2 } },
    brow: 1.5,
    breath: 11,
  }),
  'ivo-sett': fromSheet('ivo-sett', {
    // Loose and restless; his hands are always busy.
    build: { shoulder: 0.095, limb: 0.0098 },
    hair: ['cap-short', 'spikes3'],
    kit: ['scarf-trail', 'thread-wrist'],
    posture: { mouth: { smile: 0.25, asym: 0.25 }, side: 0.05, sway: 0.012, head: { roll: -0.08, pitch: -0.04 }, armL: { fwd: 0.55, out: 0.1, bend: 1.5, twist: 0.9 }, armR: { fwd: 0.45, out: 0.12, bend: 1.7, twist: 1.0 }, legR: { bend: 0.18, fwd: 0.06 } },
    brow: 0.95,
    breath: 18,
  }),
  'cameo-vane': fromSheet('cameo-vane', {
    // Very upright, chin high, shoulders back: always posed.
    build: { shoulder: 0.098, limb: 0.0098 },
    // Pulled back into a glossy ponytail, two strands left loose at the temples for the cameras. Her long
    // hair worn down made a pale hood round her face from the front and a grey veil from behind, and the
    // hooded outline belongs to the Archivist alone.
    hair: ['cap', 'strands', 'ponytail'],
    kit: ['brooch'],
    posture: { mouth: { smile: 0.35 }, lean: -0.06, head: { pitch: -0.14, yaw: 0.1 }, shoulders: { fwd: -0.012, raise: 0.004 }, armL: { out: 0.16, bend: 0.3 }, armR: { fwd: 0.1, out: 0.12, bend: 0.5 }, legL: { fwd: 0.08, out: 0.06, bend: 0.12 } },
    brow: 0.7,
    breath: 13,
  }),
  'ansel-kerf': fromSheet('ansel-kerf', {
    // Lanky, long arms, a slight stoop from ducking branches.
    build: { shoulder: 0.104, limb: 0.0106, arms: 1.12 },
    hair: ['cap-short', 'tail'],
    kit: ['axe'],
    posture: { mouth: { smile: 0.05 }, lean: 0.12, head: { pitch: 0.12 }, shoulders: { fwd: 0.012 }, armL: { out: 0.05, bend: 0.1 }, armR: { out: 0.05, bend: 0.1 } },
    brow: 1.05,
    breath: 12,
  }),
  'merle-fold': fromSheet('merle-fold', {
    // Wide stance, hands on hips. Slight right-leg limp.
    build: { shoulder: 0.104, hip: 0.058, limb: 0.0112 },
    hair: ['cap', 'braids'], // two plaits forward over the shoulders
    kit: ['bandana', 'cowbell'],
    posture: { mouth: { smile: 0.1, asym: -0.2 }, ...HANDS_ON_HIPS, sway: 0.01, legL: { out: 0.16 }, legR: { out: 0.14, bend: 0.06 }, head: { pitch: -0.05 } },
    brow: 1.0,
    breath: 13,
  }),
  'wynn-davey': fromSheet('wynn-davey', {
    // Crouched, low and quick. Coal dust on her cheeks. Her father's scarf, far too big.
    build: { shoulder: 0.09, limb: 0.0105, head: 0.074 },
    hair: ['cap', 'bob', 'cowlick'], // a rough bob cut at home, one cowlick
    kit: ['scarf-wool', 'wick-tin', 'coal-cheeks'],
    posture: { mouth: { smile: -0.1, tight: 0.15 }, crouch: 0.32, lean: 0.1, head: { pitch: -0.1 }, armL: { fwd: 0.35, bend: 0.9 }, armR: { fwd: 0.5, out: 0.1, bend: 1.2, twist: 0.4 } },
    brow: 1.35,
    breath: 20,
  }),
  'margit-brenn': fromSheet('margit-brenn', {
    // Straight back, arms folded. A headscarf; a tight bun under it.
    build: { shoulder: 0.098, limb: 0.0105 },
    hair: 'bun',
    kit: ['headscarf', 'apron'],
    posture: { mouth: { tight: 0.45, smile: -0.15 }, ...ARMS_FOLDED, lean: -0.01, head: { pitch: 0.05 } },
    brow: 1.0,
    breath: 12,
  }),
  'hollis-vale': fromSheet('hollis-vale', {
    // Leans on walls and doorframes. Slight left-leg limp. One glove, right hand.
    build: { shoulder: 0.104, limb: 0.0105 },
    hair: ['cap-short', 'swept'],
    kit: ['glove-right'],
    posture: { mouth: { smile: 0.05, asym: -0.15 }, side: -0.07, sway: -0.02, lean: 0.02, head: { roll: 0.08 }, legL: { bend: 0.22, fwd: 0.1 }, armR: { fwd: 0.2, out: 0.2, bend: 0.4 } },
    brow: 1.0,
    breath: 11,
  }),
  'tertius-bloom': fromSheet('tertius-bloom', {
    // Springy, up on his toes. A perfect round topknot. An enormous bow at the neck.
    build: { shoulder: 0.098, limb: 0.0098 },
    hair: 'topknot',
    kit: ['bow', 'card-case'],
    posture: { mouth: { smile: 0.5, wide: 0.2 }, toes: 0.5, lean: -0.03, head: { pitch: -0.06 }, armL: { fwd: 0.5, out: 0.08, bend: 1.3, twist: 0.6 }, armR: { out: 0.25, bend: 0.5 } },
    brow: 0.75,
    breath: 15,
  }),
  'severa-lusk': fromSheet('severa-lusk', {
    // Very straight, head tilted with curiosity. A tall upward crest; a high, stiff ruff. Painted,
    // thin, angular brows. A silver stylus she clicks three times before an order.
    build: { shoulder: 0.094, limb: 0.0098 },
    hair: ['cap', 'crest'], // dyed steel-blue, the crest rising from it
    kit: ['ruff'],
    coat: { tone: '#55545A', to: 0.6 },
    posture: { mouth: { smile: 0.12, tight: 0.3, asym: 0.2 }, lean: -0.02, head: { roll: 0.12, pitch: -0.04 }, armL: { fwd: 0.12, out: 0.05, bend: 0.3 }, armR: { fwd: 0.45, out: 0.12, bend: 1.5, twist: 0.5 } },
    brow: 0.55,
    arch: 3,
    breath: 13,
  }),
  'ilse-sett': fromSheet('ilse-sett', {
    // Very still, hands clasped, head slightly down. The split in the LEFT brow; her mother's violet
    // cord at the left wrist (the scene sets its knots).
    build: { shoulder: 0.093, limb: 0.0102 },
    hair: ['cap', 'shoulder', 'tucked'],
    kit: ['cord-left'],
    posture: { mouth: { tight: 0.25 }, ...HANDS_CLASPED, lean: 0.02, head: { pitch: 0.16 } },
    brow: 1.0,
    arch: 0.35,
    split: true,
    breath: 10,
  }),
  'emmer-hask': fromSheet('emmer-hask', {
    // Relaxed, big hands hanging easy. Strong from the threshing floor.
    build: { shoulder: 0.112, hip: 0.056, limb: 0.0118 },
    hair: ['cap-short', 'straw'],
    kit: [],
    posture: { mouth: { smile: 0.15 }, lean: 0.03, head: { pitch: 0.06 }, armL: { out: 0.08, bend: 0.25 }, armR: { out: 0.08, bend: 0.25 } },
    brow: 1.35,
    arch: 0.45,
    breath: 12,
  }),
  'aemilia-quoin': fromSheet('aemilia-quoin', {
    // Parade rest: hands clasped behind her back. A high collar. Level, composed brows.
    build: { shoulder: 0.1, limb: 0.0104 },
    hair: ['cap', 'bun-high'], // black hair scraped back into a tight, high bun
    kit: ['collar-high'],
    posture: { mouth: { tight: 0.2 }, lean: -0.03, head: { pitch: -0.02 }, armL: { fwd: -0.38, out: 0.12, bend: 1.15, twist: -1.3 }, armR: { fwd: -0.38, out: 0.12, bend: 1.15, twist: -1.3 } },
    brow: 1.05,
    arch: 0.3,
    breath: 10,
  }),
  'aurelian-vosk': fromSheet('aurelian-vosk', {
    // A slight forward lean, fingertips steepled. Bald, a line of silver at the back; a long dark
    // scarf wound high; silver shears on a chain.
    build: { shoulder: 0.1, limb: 0.0102 },
    hair: 'bald-ring',
    kit: ['scarf-long', 'shears'],
    posture: { mouth: { smile: 0.1, tight: 0.35 }, lean: 0.08, head: { pitch: 0.04 }, armL: { fwd: 0.72, out: 0.06, bend: 1.85, twist: 1.25 }, armR: { fwd: 0.72, out: 0.06, bend: 1.85, twist: 1.25 } },
    brow: 0.6,
    arch: 0.2,
    breath: 11,
  }),
  // Nim at eight (TY23): 0.62 on the cast scale, half Tally's height, a child's head.
  'nim-brenn@8': {
    id: 'nim-brenn',
    palette: paletteOf('nim-brenn'),
    name: 'Nim Brenn',
    district: '5',
    heightCm: 127, // eight years old
    build: { shoulder: 0.1, limb: 0.0125, head: 0.092 },
    hair: ['cap', 'bunches'],
    kit: ['pig-ties'],
    posture: { mouth: { smile: 0.15 }, toes: 0.15, head: { pitch: -0.18 }, armL: { fwd: 0.25, bend: 0.6 }, armR: { fwd: 0.6, out: 0.3, bend: 0.4 } },
    brow: 1.1,
    breath: 22,
  },
  // Davin Strake, 13, District 5: roster23.csv ("Bowl cut; his father's coat, sleeves rolled four times").
  'davin-strake': {
    id: 'davin-strake',
    palette: { skin: '#B27E55', hair: '#3A281C', top: '#5B5A52', bottom: '#3A3830', shoes: '#1B1A18', sleeves: 'long' },
    name: 'Davin Strake',
    district: '5',
    heightCm: 150,
    build: { shoulder: 0.092, limb: 0.0108, head: 0.077 },
    hair: 'bowl',
    kit: ['coat'],
    coat: { tone: '#4A4A50', to: 0.56 },
    posture: { mouth: { tight: 0.1 }, lean: 0.03, head: { pitch: 0.05 }, armL: { bend: 0.3 }, armR: { bend: 0.3 } },
    brow: 1.05,
    breath: 18,
  },
  // The rest of the 23rd who are drawn in File 005, from roster23.csv (look, height, district).
  // Petra Holm, 17, District 2: "Tight bun; stone dust on her sleeves". A quarrier: square and planted.
  'petra-holm': {
    id: 'petra-holm',
    palette: { skin: '#F2D7C2', hair: '#8E3B1E', top: '#8C8680', bottom: '#34312E', shoes: '#1B1A1A', sleeves: 'short' },
    name: 'Petra Holm',
    district: '2',
    heightCm: 170,
    build: { shoulder: 0.1, hip: 0.056, limb: 0.0108 },
    hair: ['cap', 'bun-high'],
    kit: [],
    posture: { mouth: { smile: 0.05 }, lean: 0.04, head: { pitch: 0.04 }, armL: { out: 0.1, bend: 0.25 }, armR: { out: 0.1, bend: 0.25 }, legL: { out: 0.06 }, legR: { out: 0.06 } },
    brow: 1.15,
    breath: 13,
  },
  // Orrin Lune, 16, District 1: "Slicked side parting; a ring on a chain round his neck". Easy, hands loose.
  'orrin-lune': {
    id: 'orrin-lune',
    palette: { skin: '#8E5C3B', hair: '#17130F', top: '#CFC3A8', bottom: '#2E2A33', shoes: '#16141A', sleeves: 'long' },
    name: 'Orrin Lune',
    district: '1',
    heightCm: 174,
    build: { shoulder: 0.1, limb: 0.0098 },
    hair: ['cap-short', 'swept'],
    kit: [],
    posture: { mouth: { smile: 0.1, asym: 0.15 }, lean: -0.03, sway: 0.012, head: { pitch: -0.08, yaw: -0.08 }, armL: { out: 0.08, bend: 0.2 }, armR: { fwd: 0.06, out: 0.1, bend: 0.4 } },
    brow: 0.85,
    breath: 13,
  },
  // Skerry Dunn, 17, District 4: "Salt-stiff crop; a knitted cap". Tall, rolling, a fisher's stance.
  'skerry-dunn': {
    id: 'skerry-dunn',
    palette: { skin: '#B27E55', hair: '#3A281C', top: '#2F6F6A', bottom: '#2C3034', shoes: '#16181A', sleeves: 'long' },
    name: 'Skerry Dunn',
    district: '4',
    heightCm: 180,
    build: { shoulder: 0.106, limb: 0.0112 },
    hair: ['cap-short'], // a salt-stiff crop, cut close all round
    kit: [],
    posture: { mouth: { tight: 0.3, smile: -0.1 }, lean: 0.06, legL: { out: 0.12 }, legR: { out: 0.12, bend: 0.05 }, armL: { out: 0.12, bend: 0.35 }, armR: { out: 0.12, bend: 0.35 } },
    brow: 1.1,
    breath: 12,
  },
  // Ada Rook, 15, District 3: "Two short bunches; a copper-wire bracelet". Quick, watchful.
  'ada-rook': {
    id: 'ada-rook',
    palette: { skin: '#D9A982', hair: '#17130F', top: '#3E7F8F', bottom: '#2C3036', shoes: '#16171B', sleeves: 'long' },
    name: 'Ada Rook',
    district: '3',
    heightCm: 160,
    build: { shoulder: 0.092, limb: 0.0102 },
    hair: ['cap', 'bunches'],
    kit: [],
    posture: { mouth: { tight: 0.1 }, lean: 0.05, head: { pitch: -0.04, yaw: 0.12 }, armL: { fwd: 0.2, bend: 0.7 }, armR: { fwd: 0.25, bend: 0.8 } },
    brow: 1.2,
    breath: 16,
  },
  // Lina Spur, 15, District 6: "Short bob; a signal whistle on a string". Light on her feet.
  'lina-spur': {
    id: 'lina-spur',
    palette: { skin: '#6A4230', hair: '#17130F', top: '#4D63A0', bottom: '#2C2E36', shoes: '#17171C', sleeves: 'long' },
    name: 'Lina Spur',
    district: '6',
    heightCm: 159,
    build: { shoulder: 0.09, limb: 0.0098 },
    hair: ['cap', 'bob'],
    kit: [],
    posture: { mouth: { smile: 0.05 }, toes: 0.08, lean: 0.02, head: { pitch: -0.06 }, armL: { out: 0.1, bend: 0.4 }, armR: { out: 0.1, bend: 0.4 } },
    brow: 1.05,
    breath: 16,
  },
  // The Archivist: not one of the thirty. Height is set per sighting (seasons.md); 0.97 in TY23.
  archivist: {
    id: 'archivist',
    // The face stays in the hood's shadow and the hands are gloved: nothing of the person shows.
    palette: { skin: '#2B2A2E', hair: '#17130F', top: '#4C4C53', bottom: '#3A3A40', shoes: '#141416', sleeves: 'long' },
    name: 'The Archivist',
    district: 'Capitol',
    heightCm: Math.round(0.97 * 170),
    build: { shoulder: 0.098, limb: 0.0102 },
    hair: 'none',
    kit: ['coat', 'hood', 'cord-left', 'satchel'],
    coat: { tone: '#4C4C53', to: 0.93 }, // ash grey: darker than the paper figures, lighter than the night
    posture: { head: { pitch: 0.08 }, armL: { fwd: 0.12, out: 0.06, bend: 0.35 }, armR: { out: 0.08, bend: 0.2 } },
    brow: 1.0,
    split: true,
    breath: 7,
  },
};

export const look = (key: string): Look => {
  const l = BOOK[key];
  if (!l) throw new Error(`No figure-book entry for ${key}`);
  return l;
};
