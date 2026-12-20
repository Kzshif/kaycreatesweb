// #004 · Game 23 · File 3 · The Drop · UNAIRED
// Day one of the 23rd Games. The tributes come down rope ladders out of the fog onto the rim of a
// flooded quarry. At ten the Gamemakers open the drain and the water falls a terrace; the supply crates
// come up with the ledge and everyone runs. The wet stone gives under Tally and she goes in. She cannot
// swim. Tor Ashlar, the Capitol's favourite, drops the crate he has and pulls her out by the wrist.
// Cameo walks off with his crate. The broadcast cut away at 10:06; this is what it cut.
//
// Canon: the opening scramble's cannons fire once the fighting is over (as in the books), so they come
// on the ledge, after the drop, and Tally counts them. Deaths are never shown: only cannons.
// v2: told by the narrator ("The arena was a flooded quarry. And Tally Brenn couldn't swim."); the rescue
// is seen side-on and whole; nobody stands in front of anybody; Ivo greets her as someone he knows (he
// tied the knot on her wrist in File 2).
//
// v5: the cannons land on people. The first is Davin, her district partner, thirteen; back on her she
// says what she told him on the train about his father's coat ("Four rolls."). Then, closer, the
// narrator gives her own words from File 1 back ("When it gets loud, count to sixty") and she counts
// under her breath: not the cannons, her breathing; Tor's "Count later. Climb." cuts across it. Tor
// stops on the ledge because he heard the stone go ("Cracked.", his word from File 2); his hand closes
// on the wrist with Ivo's knot; and Ivo, finding her, says "Still with us, then?".
//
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
  question: "Why did the Capitol's favourite give up his crate for her?",
  continues: 'Game 23, File 3 continues in File 4.',
  prev: { file: '003', label: 'Game 17 · Fragment' },
  next: { file: '005', label: 'Game 23 · File 4', title: 'Faces in the Fog' },
  card: [
    { k: 'Day 1', v: '11 JULY · 09:00' },
    { k: 'Feed', v: 'CUT AT 10:06', redact: 'burn' },
    { k: 'Reason', v: 'NOT GIVEN', redact: 'keep' },
  ],
  publish: {
    titles: ["Flooded Arena, and She Can't Swim | Hunger Games (Fan-Made)", "Hunger Games Part 3: He Gave Up His Crate (Fan-Made)", "The Hunger Games Day One Nobody Aired (Fan-Made)"],
    blurb:
      'Day one of the 23rd Hunger Games. The arena was a flooded quarry, and Tally Brenn could not swim. At ten the Gamemakers opened the drain. At six minutes past, the broadcast cut away. This is what it cut.',
    hashtags: ['#HungerGames', '#FanMade', '#TheUnairedGames'],
    pinned: "Three cannons before Tally could stand. Which district are you backing to win the 23rd? And why did the Capitol's favourite drop his crate for her? The feed was cut at 10:06.",
  },
  cast: ['tally-brenn', 'tor-ashlar', 'cameo-vane', 'ivo-sett', 'ansel-kerf'],
  continuity: [
    { who: 'tally-brenn', kit: 'knot-left', from: 's01', note: 'The violet thread Ivo knotted round her left wrist in File 002. She wears it all file: it shows in the water (s09) and at the grab (s11).' },
    { who: 'ansel-kerf', kit: 'axe', from: 'never', note: 'The Scouted Years: no Cornucopia and no weapons laid out. His axe stayed in District 7; on day one he has nothing but his hands.' },
  ],
  // v4: no padding. The narration carries the file; the one held silence is the turn (s11), the crate let go.
  shots: [
    {
      id: 's01',
      scene: 'card',
      what: 'A cannon over black. The file card lands: THE 23RD HUNGER GAMES, File 3 of 10. The bar over the feed burns away: CUT AT 10:06. The bar over the reason stays. Then the stamp: UNAIRED.',
      camera: 'Flat, on the archive desk.',
      sound: 'The cannon first, alone. Then typewriter keys, the bar burning, the archive motif, the stamp.',
      // 0.55 in, 0.45 after (was 0.7 and 0.3): the first line ends by 3 s, the card holds as long.
      lead: 0.55,
      hold: 0.45,
      lines: [{ id: 'l01', who: 'narrator', text: 'The twenty-third Hunger Games. Day one.', note: 'Archival calm. Reading the log, not telling a story.' }],
      cues: [
        { at: 0.05, sound: 'cannon', gain: -3 },
        { at: 0.5, sound: 'typewriter', gain: -11 },
        { at: 0.6, sound: 'burn', gain: -9 },
        { at: 0.9, sound: 'motif', gain: -6 },
        { at: 'l01.end+0.12', sound: 'stamp', gain: -8 },
      ],
      set: { burnAt: 16, burnLen: 24, stampAt: 'l01.end+0.12' },
    },
    {
      id: 's02',
      scene: 'quarry',
      enter: { kind: 'redact' },
      what: 'Down out of the fog into the bowl: a granite quarry cut in terraces, flooded to the brim with black water. Rope ladders hang out of the fog onto the rim. Tributes coming down them, small; Tally on the nearest.',
      camera: 'Crane down from above the fog ceiling to just over the rim, slow and smooth.',
      sound: 'Wind over the stone bowl, water lapping. Rope ladders creaking.',
      lead: 0.15,
      hold: 0.4,
      lines: [
        { id: 'l02', who: 'narrator', text: 'The arena was a flooded quarry.', note: 'Flat. The size of it does the work.' },
        { id: 'l30', who: 'narrator', text: 'Twenty-four kids climbed down into it.', after: 0.3, note: 'Plain. The ladders are on screen.' },
      ],
      cues: [
        { at: 0.9, sound: 'creak', gain: -20, pan: -0.3 },
        { at: 2.4, sound: 'creak', gain: -22, pan: 0.35 },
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
      lead: 0.3,
      lines: [{ id: 'l03', who: 'narrator', text: 'And Tally Brenn couldn’t swim.', note: 'Plain. Let it land.' }],
      cues: [
        { at: 0.15, sound: 'creak', gain: -13 },
        { at: 1.0, sound: 'creak', gain: -16 },
        ...steps([1.9, 2.3], -13),
      ],
      overlays: [{ at: 0.3, kind: 'tag', who: 'tally-brenn', text: 'TALLY BRENN', sub: '16 · DISTRICT 5', until: 'end' }],
      // The ladder view's start, but the drift ends further back and higher: when she steps off toward
      // the lens and turns, her head stays whole in the frame and she ends a little right of centre,
      // her key clear of the buttons on the right edge (the view's own end cut her head off at 91%).
      cam: {
        from: { pos: [21.3, 0.42, 48.05], look: [20.08, 1.85, 49.45], fov: 46 },
        to: { pos: [21.5, 0.6, 47.6], look: [20.0, 1.25, 49.1], fov: 46 },
      },
      set: { view: 'ladder' },
    },
    {
      id: 's04',
      scene: 'quarry',
      what: 'Over her shoulder at the edge of the rim, down into the black water, the line of tributes along the rim. Two fingers tap her thigh: she is counting them.',
      camera: 'Over her right shoulder, locked off, a slow creep in.',
      sound: 'Wind. Water lapping far below. The soft tap of her fingers.',
      lead: 0.12,
      hold: 0.3,
      lines: [{ id: 'l04', who: 'narrator', text: 'No Cornucopia. Every supply crate was under the water.', note: 'The rules, read out.' }],
      cues: [
        { at: 'l04+0.3', sound: 'tap', gain: -26 },
        { at: 'l04+1.2', sound: 'tap', gain: -26 },
        { at: 'l04+2.1', sound: 'tap', gain: -26 },
      ],
      // Over her right shoulder, from a step further along her line: her head about 69% across and all of
      // her inside 77%, so her tapping hand is never under the buttons on the right edge. (The view's own
      // camera put her head at 88% with her hand off the frame.) It stays in front of the watcher at x 23.6.
      cam: {
        from: { pos: [23.15, 1.8, 48.25], look: [11.0, 0.3, 47.85], fov: 44 },
        to: { pos: [23.0, 1.78, 48.2], look: [11.0, 0.3, 47.85], fov: 43 },
      },
      set: { view: 'edge' },
    },
    {
      id: 's05',
      scene: 'quarry',
      enter: { kind: 'flash' },
      what: 'Locked off from the rim: a sluice clanks somewhere below and the drain roars. The water falls a whole terrace. The second ledge comes up out of it, crates and all.',
      camera: 'Wide, out over the water, creeping in as the water falls.',
      sound: 'The sluice gate, then the drain roaring and easing as the water falls.',
      lead: 0.6,
      hold: 0.3,
      lines: [
        { id: 'l05', who: 'narrator', text: 'At ten, the Gamemakers opened the drain.', note: 'Under the roar, unhurried.' },
        { id: 'l06', who: 'narrator', text: 'The water fell a whole ledge, and the crates came up.', after: 0.25 },
      ],
      cues: [{ at: 0.1, sound: 'drain', gain: -3 }],
      overlays: [{ at: 0.25, kind: 'slate', text: 'DAY 1 · 10:00 · DRAIN OPEN' }],
      glitch: [{ at: 0.04, len: 0.22, amount: 0.5 }],
      cam: { from: { pos: [23.2, 0.15, 36.2], look: [25.4, -1.8, 47.6], fov: 50 }, to: { pos: [23.45, 0.02, 37.5], look: [25.4, -1.95, 47.6], fov: 47 } },
      set: { view: 'drain' },
    },
    {
      id: 's06',
      scene: 'quarry',
      enter: { kind: 'whip' },
      what: 'Along the second ledge: everyone running for the crates. One tribute already on a crate. One coming down the iron ladder. Tally in the middle of it; beyond her, Tor lifts a crate onto his hip.',
      camera: 'Hand-held at ledge height, looking along it.',
      sound: 'Feet on wet stone, many. A crate slammed down; she flinches. The drain, still going.',
      dur: 2.6,
      lead: 0.15,
      lines: [{ id: 'l07', who: 'narrator', text: 'Everyone ran for the crates.' }],
      cues: [
        ...steps(strikes(7.4, 2.2, 0.2, 2.55), -15),
        ...steps([0.12, 0.47, 0.83, 1.62, 2.05], -21, 'step-stone', 0.35),
        { at: 'l07.end+0.1', sound: 'crate', gain: -9, pan: -0.2 },
      ],
      set: { view: 'crates' },
    },
    {
      id: 's07',
      scene: 'quarry',
      what: 'Running with Tally along the lip of the ledge. A crate crashes down behind her and she flinches.',
      camera: 'Hand-held, running, a little behind her.',
      sound: 'Her feet, quick. A crate crashing down behind her.',
      dur: 2.3,
      lead: 0.15,
      lines: [{ id: 'l31', who: 'narrator', text: 'Tally ran along the wet edge.', note: 'Quick, a little tense. "Wet" is the warning.' }],
      cues: [...steps(strikes(10.2, 0, 0.1, 2.25), -12), { at: 'l31.end+0.15', sound: 'crate', gain: -8, pan: 0.4 }],
      set: { view: 'run' },
    },
    {
      id: 's08',
      scene: 'quarry',
      what: 'Out over the water, level with the lip. She runs along it and the wet stone gives under her. She goes in. The broadcast cuts away here.',
      camera: 'From out over the water, hand-held, at the height of the lip.',
      sound: 'Her feet; the crack of the stone giving; the splash.',
      lead: 1.1,
      hold: 0.3,
      lines: [{ id: 'l08', who: 'narrator', text: 'This is where the broadcast cut away.', note: 'Quiet, over the splash.' }],
      cues: [...steps(strikes(10.2, 1, 0, 0.5), -12), { at: 0.62, sound: 'crack', gain: -5 }, { at: 0.98, sound: 'splash', gain: -4 }],
      overlays: [{ at: 0.64, kind: 'slate', text: 'BROADCAST CUT · 10:06' }],
      glitch: [{ at: 0.64, len: 0.3, amount: 0.7 }],
      set: { view: 'slip', give: 0.62 },
    },
    {
      id: 's09',
      scene: 'quarry',
      enter: { kind: 'zoom' },
      what: 'Under the water: green-black, the surface a bright ceiling above her. She sinks, reaching up at the light, kicking at nothing. The violet knot on her wrist. The drain pulls at her.',
      camera: 'Under her, looking up; drifting with the pull.',
      sound: 'Under the water: pressure, a low rumble, her heartbeat.',
      dur: 2.6,
      lead: 0.5,
      lines: [{ id: 'l32', who: 'narrator', text: 'And the drain pulled her down.', note: 'Low and slow, under the water sound.' }],
      set: { view: 'under', amb: 'amb-under' },
    },
    {
      id: 's10',
      scene: 'quarry',
      what: 'Tor Ashlar on the second ledge with a crate under his arm, walking. He stops. His head turns to the water. He heard the stone go.',
      camera: 'Long lens, low, as he comes toward us; it holds as he stops.',
      sound: 'His steps. Thrashing in the water, off.',
      lead: 0.12,
      hold: 0.3,
      lines: [
        { id: 'l09', who: 'narrator', text: 'Tor Ashlar, the Capitol’s favourite, had his crate.', note: 'Plain, a fact with a weight on it.' },
        { id: 'l34', who: 'tor-ashlar', text: 'Cracked.', after: 0.3, delivery: 'flat', note: 'To himself, turned to the water: he heard the stone go. His word from File 2.' },
      ],
      cues: [...steps(strikes(6.6, 0, 0.1, 0.95), -13), { at: 1.05, sound: 'splash', gain: -20, pan: -0.5 }],
      overlays: [{ at: 0.15, kind: 'tag', who: 'tor-ashlar', text: 'TOR ASHLAR', sub: '18 · DISTRICT 2', until: 'end' }],
      // The view's lens tipped up a touch: his head comes down to a third of the way, under his name tag
      // (level, the tag sat across his brows).
      cam: { from: { pos: [18.2, -2.72, 44.55], look: [24.0, -2.27, 44.35], fov: 24 }, to: { pos: [18.4, -2.72, 44.55], look: [23.9, -2.27, 44.3], fov: 23 } },
      set: { view: 'tor' },
    },
    {
      id: 's11',
      // He lets the crate go: the file’s turn.
      scene: 'quarry',
      turn: true,
      what: 'The turn, side-on and whole: Tor at the lip with the crate; he lets it fall, drops to his knees and reaches over the edge. Her hand comes up out of the water and he has her wrist. He leans back and hauls.',
      camera: 'Side-on along the ledge, low, medium-wide: the lip, the water below it, both of them in the frame.',
      sound: 'The crate hitting stone. Water churning. The wet slap of his hand round her wrist.',
      lead: 0.3,
      hold: 1.2,
      lines: [{ id: 'l10', who: 'narrator', text: 'He dropped it.', note: 'Short. On the crate hitting the stone.' }],
      cues: [
        { at: 0.38, sound: 'crate', gain: -8 },
        { at: 0.82, sound: 'grab', gain: -5 },
      ],
      // Side-on along the ledge, from further back and a touch wider than the grab view: standing, his head
      // is in the frame (the view cut it at the top), and during the haul her face stays inside 75% across,
      // clear of the buttons on the right edge (the view put it at 90%).
      cam: {
        from: { pos: [26.9, -2.8, 42.95], look: [22.4, -3.35, 43.04], fov: 52 },
        to: { pos: [26.65, -2.82, 42.95], look: [22.4, -3.33, 43.04], fov: 50 },
      },
      set: { view: 'grab', grabAt: 0.82 },
    },
    {
      id: 's12',
      scene: 'quarry',
      what: 'Low by the dropped crate. A tribute from District 1 walks up, glances at Tor hauling Tally out of the water, picks up his crate and walks off with it.',
      camera: 'Low and still at crate height, out over the water: she comes in from the left, takes it left of centre and goes back out the way she came.',
      sound: 'Her steps. Water streaming off Tally behind.',
      dur: 3.2,
      lead: 0.3,
      lines: [{ id: 'l11', who: 'narrator', text: 'A girl from District One walked off with it.', note: 'Dry.' }],
      cues: [...steps([...strikes(6.4, 0, 0, 0.95), ...strikes(6.4, 0, 2.05, 3.2)], -14), { at: 0.2, sound: 'splash', gain: -22, pan: -0.3 }],
      // From low over the water, south of the crate: she walks in from the left, takes it left of centre
      // and goes back the way she came, while Tor hauls Tally out on the right. (From the view's angle
      // she took it at the left edge, out of the frame.)
      cam: { from: { pos: [25.0, -3.1, 37.5], look: [23.0, -3.15, 43.0], fov: 48 }, to: { pos: [24.95, -3.1, 37.6], look: [23.0, -3.15, 43.0], fov: 47 } },
      set: { view: 'cameo' },
    },
    {
      id: 's13',
      scene: 'quarry',
      what: 'On the ledge, on hands and knees, she coughs up the quarry. Tor stands at the lip beside her. Then the cannons, now the scramble is over. The first is Davin, her district partner, thirteen: his face in a circle. Back on her, she says what she told him on the train. Two more cannons, two more faces.',
      camera: 'Three-quarter, low, from along the ledge: Tally in front of us on the left, Tor at the lip on the right, the water beyond. A very slow push in. Cut away to each card on its cannon.',
      sound: 'Coughing, a ragged breath. Water running off stone. The cannons, one by one, each on a card.',
      lead: 2.4,
      // Room after her line for two more cannons, then a beat back on her.
      hold: 3.9,
      lines: [
        { id: 'l12', who: 'tally-brenn', text: 'Four rolls.', delivery: 'breaking', gain: -3, note: "Barely voiced. What she told Davin about his father's coat on the train: that he had time to grow into it." },
      ],
      cues: [
        { at: 0.2, sound: 'cough', gain: -6 },
        { at: 'l12-1.95', sound: 'cannon', gain: -6 },
        { at: 'l12.end+0.55', sound: 'cannon', gain: -7 },
        { at: 'l12.end+2.15', sound: 'cannon', gain: -7 },
      ],
      overlays: [
        // In cannon order. Davin, her district partner, goes first.
        { at: 'l12-1.95', until: 'l12-0.35', kind: 'fallen', who: 'davin', text: '23RD HUNGER GAMES · DAY 1', remain: 23 },
        { at: 'l12.end+0.55', until: 'l12.end+1.95', kind: 'fallen', who: 'fenn', text: '23RD HUNGER GAMES · DAY 1', remain: 22 },
        { at: 'l12.end+2.15', until: 'l12.end+3.55', kind: 'fallen', who: 'hob', text: '23RD HUNGER GAMES · DAY 1', remain: 21 },
      ],
      // 1468, not 1480: a two-word caption is set large, and at 1480 its foot reached 1540, into the buttons.
      set: { view: 'ledge', captionY: 1468 },
    },
    {
      id: 's14',
      // Closer: the count she gave her sister, given back to her.
      scene: 'quarry',
      what: 'Close and low on her, head down over the wet stone, Tor at the lip behind her. She starts to count under her breath, the way she told her sister to.',
      camera: 'Close and low in front of her, a slow push in.',
      sound: 'Water running off stone. Her breathing. Her count, under her breath.',
      lead: 0.3,
      hold: 0.35,
      lines: [
        { id: 'l13', who: 'narrator', text: 'When it gets loud, count to sixty. She’d told her sister that.', note: 'Quiet. Her own words from File 1, given back to her.' },
        { id: 'l14', who: 'tally-brenn', text: 'One. Two. Three. Four.', after: 0.35, delivery: 'whisper', note: 'Under her breath, steadying. Not the cannons: her breathing.' },
      ],
      cam: {
        from: { pos: [22.62, -3.1, 45.9], look: [22.27, -3.18, 44.5], fov: 46 },
        to: { pos: [22.6, -3.11, 45.78], look: [22.27, -3.18, 44.5], fov: 44 },
      },
      lens: { from: { focus: [22.27, -3.15, 44.55], range: 0.8, bokeh: 2.6, bloom: 0.55, vignette: 0.72 } },
      set: { view: 'ledge', coughs: 'none' },
      // Her head comes up off the stone as she starts to count (a face bowed to the ground from this low
      // camera shows only its brows, and they read as shut eyes); a small dip on each number.
      act: {
        tally: [
          // Brows set outright, the sad way up (inner ends high, outer low): tipped toward the camera a
          // worried brow otherwise slants into a scowl.
          { at: 0, pose: { head: { pitch: -0.7 }, brows: { inner: 1.0, outer: -0.25, lift: 0.15, furrow: 0 } } },
          { at: 'l13+1.2', over: 1.0, pose: { head: { pitch: -0.85 } } },
          { at: 'l14', over: 0.25, pose: { head: { pitch: -0.76 } } },
          { at: 'l14+0.9', over: 0.25, pose: { head: { pitch: -0.82 } } },
          { at: 'l14+1.9', over: 0.25, pose: { head: { pitch: -0.74 } } },
          { at: 'l14+2.9', over: 0.3, pose: { head: { pitch: -0.8 } } },
        ],
      },
    },
    {
      id: 's15',
      // He turns away; she stays down.
      scene: 'quarry',
      what: 'The reverse, from her eyes: up at Tor against the fog. He does not help her up. He says it down to her, turns, and goes along the ledge. Another cannon.',
      camera: 'Her point of view, low, up at him; still.',
      sound: 'His voice, low. A fourth cannon, further off. His steps going.',
      lead: 0.15,
      hold: 1.1,
      lines: [{ id: 'l15', who: 'tor-ashlar', text: 'Count later. Climb.', delivery: 'flat', note: 'Flat and certain, already turning away. Not unkind.' }],
      cues: [{ at: 'l15.end+0.25', sound: 'cannon', gain: -11 }, ...steps([2.03, 2.5], -15)],
      set: { view: 'over', torGoes: 'l15.end+0.1' },
    },
    {
      id: 's16',
      scene: 'quarry',
      enter: { kind: 'whip', dir: -1 },
      what: 'On the rim, the fog behind. A violet scarf comes toward her through it: Ivo Sett, out of breath. Hands on his knees. He straightens up and grins at her.',
      camera: 'Side-on to the two of them, both turned a little to us: him coming in from the left, her on the right.',
      sound: 'His feet on stone, quick. Breathing hard.',
      lead: 0.2,
      hold: 0.5,
      lines: [
        { id: 'l33', who: 'narrator', text: 'Her ally Ivo had been searching for her.', note: 'Warm, a little relieved: for anyone who missed File 2.' },
        { id: 'l16', who: 'ivo-sett', text: 'There you are.', after: 0.3, delivery: 'urgent', note: 'Out of breath, relieved: he has been looking for her.' },
        { id: 'l35', who: 'ivo-sett', text: 'Still with us, then?', after: 0.35, delivery: 'warm', note: 'A grin. The knot on her wrist is still there; so is she. His words from File 2 ("Means you\'re with us").' },
      ],
      cues: steps(strikes(7.4, 0, 0, 1.4), -14),
      set: { view: 'ivo' },
    },
    {
      id: 's17',
      scene: 'end',
      enter: { kind: 'redact' },
      what: 'The file card again, stamped. The question, then where the file continues.',
      camera: 'Flat, on the archive desk.',
      sound: 'The archive motif. A typewriter types the question.',
      lead: 0.35,
      hold: 1.6,
      lines: [{ id: 'l17', who: 'narrator', text: "Why did the Capitol's favourite give up his crate for her?", note: 'Quiet. A clerk who has noticed something.' }],
      cues: [
        { at: 0, sound: 'motif', gain: -6 },
        { at: 0.35, sound: 'typewriter', gain: -12 },
      ],
    },
  ],
};
