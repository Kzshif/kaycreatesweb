// #004 · Game 23 · File 3 · The Drop · UNAIRED
// Day one of the 23rd Games. The tributes come down rope ladders out of the fog onto the rim of a
// flooded quarry. At ten the Gamemakers open the drain and the water falls a terrace; the supply crates
// come up with the ledge and everyone runs. The wet stone gives under Tally and she goes in. She cannot
// swim. Tor Ashlar, the Capitol's favourite, drops the crate he has and pulls her out by the wrist.
// Cameo walks off with his crate. The broadcast cut away at 10:06; this is what it cut.
//
// Canon: the opening scramble's cannons fire once the fighting is over (as in the books), so they come
// on the ledge, after the drop, and Tally counts them. Deaths are never shown: only cannons.
// Camera language for this file: a crane down into the bowl; hand-held on the drop; one underwater
// beat, green-black; then stillness on the ledge. Different from File 002 (slow, composed) and from
// File 003 (static surveillance).
import type { Script } from './types';

// Footfalls, from the gaits in QuarryScene: a walk or run at phase rate w (radians a second, plus an
// offset) puts a foot down whenever a leg is fully forward, twice a cycle.
const strikes = (w: number, offset: number, from: number, to: number): number[] => {
  const out: number[] = [];
  for (let k = 0; k < 40; k++) {
    for (const p of [Math.PI / 2, (3 * Math.PI) / 2]) {
      const t = (p + 2 * Math.PI * k - offset) / w;
      if (t >= from && t <= to) out.push(Math.round(t * 100) / 100);
    }
  }
  return out.sort((a, b) => a - b);
};
const steps = (times: number[], gain: number, sound = 'step-stone', pan = 0) => times.map((at, i) => ({ at, sound, gain: gain - (i % 2) * 1.5, pan: pan + (i % 2 ? 0.08 : -0.08) }));

export const F004: Script = {
  file: '004',
  game: 23,
  label: 'Game 23 · File 3',
  title: 'The Drop',
  stamp: 'UNAIRED',
  district: '5',
  year: 23,
  hook: 'cannon',
  turn: 'Tor pulls Tally out of the water and loses his crate',
  question: "Why did the Capitol's favourite save her?",
  continues: 'Game 23, File 3 continues in File 4.',
  prev: { file: '003', label: 'Game 17 · Fragment' },
  next: { file: '005', label: 'Game 23 · File 4' },
  card: [
    { k: 'District', v: '5 · POWER' },
    { k: 'Day 1', v: '11 JULY · 09:00' },
    { k: 'Arena', v: '23RD ARENA' },
    { k: 'Feed', v: 'CUT AT 10:06', redact: 'burn' },
    { k: 'Reason', v: 'NOT GIVEN', redact: 'keep' },
  ],
  publish: {
    titles: ['He Dropped Everything to Save Her | Game 23, File 3', 'The Hunger Games Day One Nobody Aired (Fan-Made)', 'The Drop: An Unaired Hunger Games Story (Fan-Made)'],
    blurb:
      'Day one of the 23rd Games: no Cornucopia, only a flooded quarry with the supply crates sunk under the water. At ten the Gamemakers opened the drain. At six minutes past, the broadcast cut away. This is what it cut.',
    hashtags: ['#HungerGames', '#FanMade', '#TheUnairedGames'],
    pinned: 'The card says the feed was cut at 10:06, and the reason is still blacked out. Who ordered the cut, and why? Theories below.',
  },
  cast: ['tally-brenn', 'tor-ashlar', 'cameo-vane', 'ivo-sett', 'ansel-kerf'],
  continuity: [
    { who: 'tally-brenn', kit: 'knot-left', from: 's01', note: 'The violet thread Ivo knotted round her left wrist in File 002. She wears it all file: it shows in the water (s09) and at the grab (s11).' },
    { who: 'ansel-kerf', kit: 'axe', from: 'never', note: 'The Scouted Years: no Cornucopia and no weapons laid out. His axe stayed in District 7; on day one he has nothing but his hands.' },
  ],
  shots: [
    {
      id: 's01',
      scene: 'card',
      what: 'A cannon over black. The file card lands: District 5, day one, nine o’clock. The bar over the feed burns away: CUT AT 10:06. The bar over the reason stays. Then the stamp: UNAIRED.',
      camera: 'Flat, on the archive desk.',
      sound: 'The cannon first, alone. Then typewriter keys, the bar burning, the archive motif, the stamp.',
      dur: 4.4,
      lead: 1.25,
      lines: [{ id: 'l01', who: 'narrator', text: 'Day one. The broadcast cut away at six past ten.', note: 'Archival calm. Reading the log, not telling a story.' }],
      cues: [
        { at: 0.05, sound: 'cannon', gain: -3 },
        { at: 0.5, sound: 'typewriter', gain: -11 },
        { at: 0.64, sound: 'burn', gain: -8 },
        { at: 1.1, sound: 'motif', gain: -6 },
        { at: 2.5, sound: 'stamp', gain: -7 },
      ],
      set: { burnAt: 19, burnLen: 30, stampAt: 75 },
    },
    {
      id: 's02',
      scene: 'quarry',
      what: 'Down out of the fog into the bowl: a granite quarry cut in terraces, flooded to the brim with black water. Rope ladders hang out of the fog onto the rim. Tributes coming down them, small; Tally on the nearest.',
      camera: 'Crane down from above the fog ceiling to just over the rim, slow and smooth.',
      sound: 'Wind over the stone bowl, water lapping. Rope ladders creaking.',
      dur: 4.4,
      lead: 0.6,
      hold: 0.7,
      lines: [{ id: 'l02', who: 'narrator', text: "Nine o'clock. The arena is a flooded quarry.", note: 'Flat. The size of it does the work.' }],
      cues: [
        { at: 0.9, sound: 'creak', gain: -20, pan: -0.3 },
        { at: 2.6, sound: 'creak', gain: -22, pan: 0.35 },
      ],
      set: { view: 'crane' },
    },
    {
      id: 's03',
      scene: 'quarry',
      what: 'Low on the rim: Tally comes down the last rungs of a rope ladder out of the fog, steps off onto the stone, and turns to the bowl.',
      camera: 'Low, looking up the ladder; a slight drift down with her.',
      sound: 'The ladder creaking under her. Her feet on stone.',
      dur: 3.4,
      lead: 0.35,
      hold: 0.5,
      lines: [{ id: 'l03', who: 'narrator', text: 'No Cornucopia. Every crate is under the water.', note: 'The rules, read out.' }],
      cues: [
        { at: 0.15, sound: 'creak', gain: -13 },
        { at: 1.0, sound: 'creak', gain: -16 },
        ...steps([1.9, 2.3], -13),
      ],
      overlays: [{ at: 0.2, kind: 'slate', text: 'D5 · TALLY BRENN · 16 · 22-1' }],
      set: { view: 'ladder' },
    },
    {
      id: 's04',
      scene: 'quarry',
      what: 'Over her shoulder at the edge of the rim, down into the black water. She counts the tributes along the rim under her breath, two fingers tapping her thigh on each number.',
      camera: 'Over her right shoulder, locked off, a slow creep in.',
      sound: 'Wind. Water lapping far below. Her count, barely voiced; the soft tap of her fingers.',
      dur: 3.2,
      lead: 0.45,
      hold: 0.7,
      lines: [{ id: 'l04', who: 'tally-brenn', text: 'Twenty-two. Twenty-three. Twenty-four.', gain: -5, speed: 0.92, note: 'Under her breath, precise. Counting is how she keeps still.' }],
      cues: [
        // On the first syllable of each number (word times from the aligned voice: 0.45, 1.13, 1.91).
        { at: 'l04+0.05', sound: 'tap', gain: -24 },
        { at: 'l04+0.73', sound: 'tap', gain: -24 },
        { at: 'l04+1.51', sound: 'tap', gain: -24 },
      ],
      set: { view: 'edge' },
    },
    {
      id: 's05',
      scene: 'quarry',
      what: 'Locked off from the rim: a sluice clanks somewhere below and the drain roars. The water falls a whole terrace. The second ledge comes up out of it, crates and all.',
      camera: 'Wide and locked off, as if the camera is bolted to the rim.',
      sound: 'The sluice gate, then the drain roaring and easing as the water falls.',
      dur: 4.8,
      lead: 1.1,
      hold: 0.6,
      lines: [{ id: 'l05', who: 'narrator', text: "Ten o'clock. The Gamemakers open the drain.", note: 'Under the roar, unhurried.' }],
      cues: [{ at: 0.1, sound: 'drain', gain: -3 }],
      overlays: [{ at: 0.25, kind: 'slate', text: 'DAY 1 · 10:00 · DRAIN OPEN' }],
      glitch: [{ at: 0.04, len: 0.22, amount: 0.5 }],
      set: { view: 'drain' },
    },
    {
      id: 's06',
      scene: 'quarry',
      what: 'Along the second ledge: everyone running for the crates. One tribute already on a crate. One coming down the iron ladder. Tally in the middle of it; beyond her, Tor lifts a crate onto his hip.',
      camera: 'Hand-held at ledge height, looking along it.',
      sound: 'Feet on wet stone, many. A crate slammed down; she flinches. The drain, still going.',
      dur: 3.0,
      cues: [
        ...steps(strikes(7.4, 2.2, 0.2, 2.95), -15),
        ...steps([0.12, 0.47, 0.83, 1.62, 2.05, 2.48], -21, 'step-stone', 0.35),
        { at: 1.3, sound: 'crate', gain: -9, pan: -0.2 },
      ],
      set: { view: 'crates' },
    },
    {
      id: 's07',
      scene: 'quarry',
      what: 'Running with Tally along the lip of the ledge. A crate crashes down behind her and she flinches. Across the bowl, small at the edge of frame, Ansel Kerf climbs the crane’s ladder alone.',
      camera: 'Hand-held, running, a little behind her.',
      sound: 'Her feet, quick. A crate crashing down behind her.',
      dur: 2.6,
      cues: [...steps(strikes(10.2, 0, 0.1, 2.55), -12), { at: 1.0, sound: 'crate', gain: -8, pan: 0.4 }],
      set: { view: 'run' },
    },
    {
      id: 's08',
      scene: 'quarry',
      what: 'Out over the water, level with the lip. She runs along it and the wet stone gives under her. She goes in. The broadcast cuts away here.',
      camera: 'From out over the water, hand-held, at the height of the lip.',
      sound: 'Her feet; the crack of the stone giving; the splash.',
      dur: 2.4,
      cues: [...steps(strikes(10.2, 1, 0, 0.5), -12), { at: 0.62, sound: 'crack', gain: -5 }, { at: 0.98, sound: 'splash', gain: -4 }],
      overlays: [{ at: 0.64, kind: 'slate', text: 'BROADCAST CUT · 10:06' }],
      glitch: [{ at: 0.64, len: 0.3, amount: 0.7 }],
      set: { view: 'slip', give: 0.62 },
    },
    {
      id: 's09',
      scene: 'quarry',
      what: 'Under the water: green-black, the surface a bright ceiling above her. She sinks, reaching up at the light, kicking at nothing. The violet knot on her wrist. The drain pulls at her.',
      camera: 'Under her, looking up; drifting with the pull.',
      sound: 'Under the water: pressure, a low rumble, her heartbeat.',
      dur: 2.6,
      set: { view: 'under', amb: 'amb-under' },
    },
    {
      id: 's10',
      scene: 'quarry',
      what: 'Tor Ashlar on the second ledge with a crate under his arm, walking. He stops. His head turns to the water.',
      camera: 'Long lens, low, as he comes toward us; it holds as he stops.',
      sound: 'His steps. Thrashing in the water, off.',
      dur: 2.6,
      cues: [...steps(strikes(6.6, 0, 0.1, 0.95), -13), { at: 1.05, sound: 'splash', gain: -20, pan: -0.5 }],
      overlays: [{ at: 0.15, kind: 'slate', text: 'D2 · TOR ASHLAR · 18 · 3-1 FAV' }],
      set: { view: 'tor' },
    },
    {
      id: 's11',
      scene: 'quarry',
      turn: true,
      what: 'The turn. Just above the water, looking up at the lip: he lets the crate fall, drops to his knees and reaches. Her hand comes up out of the water and he has her wrist. He leans back and hauls.',
      camera: 'Low over the water, hand-held, looking up at the lip.',
      sound: 'The crate hitting stone. Water churning. The wet slap of his hand round her wrist.',
      dur: 3.4,
      cues: [
        { at: 0.38, sound: 'crate', gain: -8 },
        { at: 0.62, sound: 'grab', gain: -5 },
      ],
      set: { view: 'grab' },
    },
    {
      id: 's12',
      scene: 'quarry',
      what: 'Low by the dropped crate. Cameo Vane walks up, glances at Tor hauling Tally out of the water, picks up his crate and walks off with it.',
      camera: 'Low and still at crate height; she crosses the frame.',
      sound: 'Her steps. Water streaming off Tally behind.',
      dur: 3.2,
      cues: [...steps([...strikes(6.4, 0, 0, 0.95), ...strikes(6.4, 0, 2.05, 3.2)], -14), { at: 0.2, sound: 'splash', gain: -22, pan: -0.3 }],
      overlays: [{ at: 0.2, kind: 'slate', text: 'D1 · CAMEO VANE · 17 · 6-1' }],
      set: { view: 'cameo' },
    },
    {
      id: 's13',
      scene: 'quarry',
      what: 'On the ledge, on hands and knees, she coughs up the quarry. Then the cannons start, now the scramble is over. She flinches at each one, and counts them.',
      camera: 'Low from the wall side, a very slow push in; Tor behind her, the water beyond.',
      sound: 'Coughing, a ragged breath. Water running off stone. The cannons, one by one.',
      lead: 2.35,
      hold: 0.5,
      lines: [
        { id: 'l06', who: 'tally-brenn', text: 'One.', gain: -3, note: 'Hoarse and wet, but precise. A number, not a feeling.' },
        { id: 'l07', who: 'tally-brenn', text: 'Two.', gain: -3, after: 0.6 },
        { id: 'l08', who: 'tally-brenn', text: 'Three.', gain: -3, after: 0.6 },
      ],
      cues: [
        { at: 0.2, sound: 'cough', gain: -6 },
        { at: 'l06-0.4', sound: 'cannon', gain: -7 },
        { at: 'l07-0.4', sound: 'cannon', gain: -8 },
        { at: 'l08-0.4', sound: 'cannon', gain: -8 },
      ],
      set: { view: 'ledge' },
    },
    {
      id: 's14',
      scene: 'quarry',
      what: 'The reverse, from her eyes: up at Tor against the fog. He does not help her up. He says it down to her, turns, and goes along the ledge. Another cannon.',
      camera: 'Her point of view, low, up at him; still.',
      sound: 'His voice, low. A fourth cannon, further off. His steps going.',
      lead: 0.3,
      hold: 1.2,
      lines: [{ id: 'l09', who: 'tor-ashlar', text: 'Count later. Climb.', note: 'Flat and certain, already turning away. Not unkind.' }],
      cues: [{ at: 'l09.end+0.25', sound: 'cannon', gain: -11 }, ...steps([2.18, 2.66], -15)],
      set: { view: 'over', torGoes: 'l09.end+0.1' },
    },
    {
      id: 's15',
      scene: 'quarry',
      what: 'Up on the rim ledge, wet through, Tally watches him go along the ledge below. He knocks on the wall with one knuckle as he walks, and listens. Her two fingers tap her thigh after each knock: she is counting them.',
      camera: 'Behind her at the lip, looking down along the ledge after him; a slow drift.',
      sound: 'His knocks on the stone, small and far. Wind. Her fingers.',
      dur: 3.6,
      cues: [
        { at: 0.7, sound: 'knock1', gain: -9, pan: 0.3 },
        { at: 1.7, sound: 'knock1', gain: -10, pan: 0.35 },
        { at: 2.7, sound: 'knock1', gain: -11, pan: 0.4 },
        { at: 0.92, sound: 'tap', gain: -27 },
        { at: 1.92, sound: 'tap', gain: -27 },
        { at: 2.92, sound: 'tap', gain: -27 },
      ],
      set: { view: 't1' },
    },
    {
      id: 's16',
      scene: 'quarry',
      what: 'On the rim, looking away from the bowl. A violet scarf comes toward her through the fog: Ivo Sett, out of breath. Hands on his knees. He straightens up and grins.',
      camera: 'Long lens into the fog; he walks into focus.',
      sound: 'His feet on stone, quick. Breathing hard.',
      dur: 4.6,
      lead: 1.6,
      hold: 0.7,
      lines: [{ id: 'l10', who: 'ivo-sett', text: "District Five? You're soaked. Come on.", note: 'Out of breath, quick and warm, as if they were already friends.' }],
      cues: steps(strikes(7.4, 0, 0, 1.4), -14),
      overlays: [{ at: 0.2, kind: 'slate', text: 'D8 · IVO SETT · 15 · 28-1' }],
      set: { view: 'ivo' },
    },
    {
      id: 's17',
      scene: 'end',
      what: 'The file card again, stamped. The question, then where the file continues.',
      camera: 'Flat, on the archive desk.',
      sound: 'The archive motif. A typewriter types the question.',
      lead: 0.9,
      hold: 2.0,
      lines: [{ id: 'l11', who: 'narrator', text: "Why did the Capitol's favourite save her?", note: 'Quiet. A clerk who has noticed something.' }],
      cues: [
        { at: 0, sound: 'motif', gain: -6 },
        { at: 0.35, sound: 'typewriter', gain: -12 },
      ],
    },
  ],
};
