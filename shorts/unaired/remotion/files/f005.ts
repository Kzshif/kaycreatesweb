// #005 · Game 23 · File 4 · Faces in the Fog · UNAIRED
// Night one of the 23rd Games: the arena casts the day's eight dead onto the fog over the quarry, one
// face at a time in district order, and Tally counts them from the rim with Ivo beside her. The third
// is Davin, thirteen, her own district. Day two: the water falls to the fourth terrace; on the far wall
// Petra chases Ansel up the crane, the fog closes over them, a cannon, and Ansel comes down alone.
// Cameo's five work the ledges for crates and for people. Running from them, Tally and Ivo hear two soft
// notes from a mouth in the wall: Wynn, with her lamp, lets them in. Tor is already inside. When the five
// reach the mouth he stands in it, and they go round. At dusk a craft comes for the dead, and in its lit
// window someone looks down. Night two: four faces.
//
// Canon: the dead are shown at nightfall in district order (the books); a hovercraft takes the bodies
// away. Deaths are never shown: a cannon, a face on the fog. Camera language for this file: low angles
// up at the fog; a long lens across the quarry; a wick-lit tunnel close-up. Different from File 004
// (crane, hand-held, under water) and File 002 (slow, composed).
// v2: told by the narrator ("Eight died on day one. One was from Tally's district."); Petra's cannon gets
// its card; three tags (Tally, Ivo, Wynn), everyone else is a district, a record line or a card; the
// night-one count ends on Ivo's face as the fog goes dark; the feed is cut as they go into the tunnel.
// Pacing: 90 s at most, so Ivo's "You count everything?" is held back for a later file, and the
// pack's line is cut to the stakes ("They were hunting.").
// v5: her lines were mostly numbers; now the count means something. She counts the first face aloud
// and the second on her fingers; on Davin's face she does not say the number, she says his name; to
// Ivo's "You knew him?" she gives what she told Davin on the train ("Four rolls. You've got time."):
// "I told him he had time." The rest go by over Ivo in silence but for the face tone and her fingers.
// On night two Tor sees her count and says so; she answers "Somebody should." (The beat held back from
// Ivo above is Tor's now.)
import type { At, Script } from './types';

const steps = (times: At[], gain: number, sound = 'step-stone', pan = 0) => times.map((at, i) => ({ at, sound, gain: gain - (i % 2) * 1.5, pan: pan + (i % 2 ? 0.08 : -0.08) }));
/** A face struck onto the fog just before Tally says its number, and her two fingers tapping on it. */
const counted = (line: string, gain = -10, tap = true) => [
  { at: `${line}-0.55`, sound: 'face', gain },
  ...(tap ? [{ at: `${line}+0.04`, sound: 'tap', gain: -27 }] : []),
];

export const F005: Script = {
  file: '005',
  game: 23,
  label: 'Game 23 · File 4',
  title: 'Faces in the Fog',
  stamp: 'UNAIRED',
  district: '5',
  year: 23,
  hook: 'face in the sky',
  turn: 'Wynn opens her tunnel to them: an alliance of four',
  question: 'Who was watching from the hovercraft?',
  continues: 'Game 23, File 4 continues in File 5. Before that: Game 43.',
  prev: { file: '004', label: 'Game 23 · File 3' },
  next: { file: '006', label: 'Game 43 · Fragment', title: 'The Reaping Watch' },
  card: [
    { k: 'Night 1', v: '11 JULY · 21:40' },
    { k: 'Feed', v: 'CUT AT 13:10', redact: 'burn' },
    { k: 'Also cut', v: 'CRAFT 9 · WINDOW', redact: 'keep' },
  ],
  publish: {
    titles: ['8 Dead on Day One | Hunger Games (Fan-Made)', 'Hunger Games Part 4: Who Was in the Hovercraft? (Fan-Made)', 'The Hunger Games Night Nobody Aired (Fan-Made)'],
    blurb:
      'Night one of the 23rd Hunger Games: eight faces on the fog over a flooded quarry, and Tally Brenn counting every one. Day two: a girl from District 2 climbs into the fog and does not come down, and a girl from District 12 opens a door in the rock. At dusk, someone looks down from a hovercraft window.',
    hashtags: ['#HungerGames', '#FanMade', '#TheUnairedGames'],
    pinned: 'Eight faces on night one, four on night two. Which district are you backing now? And the figure in the window of Craft 9: have you seen them before? Look again at File 1.',
  },
  cast: ['tally-brenn', 'ivo-sett', 'tor-ashlar', 'wynn-davey', 'ansel-kerf', 'petra-holm', 'cameo-vane', 'orrin-lune', 'skerry-dunn', 'ada-rook', 'lina-spur', 'archivist'],
  continuity: [
    { who: 'tally-brenn', kit: 'knot-left', from: 's01', note: 'The violet thread Ivo knotted round her left wrist in File 002. Worn all file.' },
    { who: 'ansel-kerf', kit: 'axe', from: 'never', note: 'The Scouted Years: no Cornucopia and no weapons laid out. His axe stayed in District 7.' },
    { who: 'archivist', kit: 'cord-left', from: 'never', note: 'seasons.md, sightings: in #005 the cord is not seen. Only the figure in the window, looking down.' },
  ],
  // v4: no padding. The narration carries the file; the one held silence is the turn (s11), the hiding place.
  shots: [
    {
      id: 's01',
      scene: 'card',
      what: 'Black. A face strikes onto fog, flickering: a boy of thirteen in District 5 yellow, his record typed under him: DAVIN STRAKE · DISTRICT 5 · 13. The face shrinks into a print on the file card: THE 23RD HUNGER GAMES, File 4. The bar over the feed burns away: CUT AT 13:10. The bar over the second cut stays. Then the stamp: UNAIRED.',
      camera: 'Flat. The face fills the frame, then becomes a print on the card on the archive desk.',
      sound: 'The face tone, alone. Then typewriter keys, the archive motif, the bar burning, the stamp.',
      dur: 3.4,
      lead: 0.2,
      hold: 0.3,
      lines: [{ id: 'l01', who: 'narrator', text: 'The twenty-third Hunger Games. Night one.', note: 'Archival calm. Reading the log, not telling a story.' }],
      cues: [
        { at: 0.05, sound: 'face', gain: -5 },
        { at: 0.9, sound: 'motif', gain: -6 },
        { at: 1.5, sound: 'typewriter', gain: -12 },
        { at: 2.4, sound: 'burn', gain: -9 },
        { at: 'l01.end+0.15', sound: 'stamp', gain: -8 },
      ],
      set: { photo: 'davin', photoOut: 42, burnAt: 72, burnLen: 24, stampAt: 'l01.end+0.15' },
    },
    {
      id: 's02',
      scene: 'night',
      enter: { kind: 'redact' },
      what: 'Night on the rim. Tally and Ivo sit side by side at the edge, small, from behind. The moment we arrive, the fog over the black bowl lights up with a face: a boy, District 3 blue, and Tally counts it. Then a girl, District 4 green. Her two fingers tap her knee on each.',
      camera: 'Low behind them, wide, looking up at the fog; a slow push in toward them.',
      sound: 'A breath of wind. Water lapping far below. The face tone as each face strikes. Her count: the first aloud, quiet; the second on her fingers.',
      // Tell, then show: the narrator says what the sky does, and the first face strikes as the line ends.
      lead: 0.25,
      lines: [
        { id: 'l30', who: 'narrator', text: 'Every night, the Capitol shows the faces of the dead.', note: 'Even and plain: the rule, for anyone new.' },
        { id: 'l02', who: 'tally-brenn', text: 'One.', gain: -5, after: 0.6, delivery: 'soft', note: 'Quiet and exact, on the first face. A number, not a feeling.' },
        { id: 'l03', who: 'narrator', text: 'Eight died on day one. One was from Tally’s district.', after: 0.6, note: 'Even, under the first face. The second sentence lands on her name.' },
      ],
      // The second face she counts on her fingers alone.
      hold: 1.45,
      cues: [...counted('l02'), { at: 'l03.end+0.1', sound: 'face', gain: -11 }, { at: 'l03.end+0.69', sound: 'tap', gain: -27 }],
      // The view's creep, made a push you can feel: about a metre closer and a touch tighter. Tipped
      // down 4-5 degrees from the view so the two of them sit above the bottom fifth (the player's
      // title and buttons), with the faces still high in the fog.
      cam: { from: { pos: [24.1, 1.5, 54.6], look: [23.4, 4.35, 22], fov: 48 }, to: { pos: [24.04, 1.4, 53.55], look: [23.4, 4.44, 22], fov: 46 } },
      // The faces light the sky from the first second; a little lift keeps the two of them readable under it.
      set: { view: 'rim', faces: ['fenn', 'maren'], lift: 1.2, fill: 0.4 },
    },
    {
      id: 's03',
      scene: 'night',
      what: 'Over Tally’s shoulder, up at the fog. The third face fills it, District 5 yellow: Davin, thirteen. Her own district. She does not say the number; she says his name, and her fingers do not tap. Her head comes down a little.',
      camera: 'Over her right shoulder, low, looking up; very slow.',
      sound: 'The face tone. Her voice, smaller. Wind.',
      dur: 3.0,
      lead: 0.8,
      hold: 0.6,
      lines: [{ id: 'l05', who: 'tally-brenn', text: 'Davin.', gain: -7, speed: 0.94, delivery: 'soft', note: 'Not the number: his name. The count catches on him. She keeps it level.' }],
      cues: counted('l05', -8, false),
      set: { view: 'sky', faces: ['davin'], stillAt: 'l05.end+0.1', recordY: 300 },
    },
    {
      id: 's04',
      scene: 'night',
      what: 'Her face, lit yellow by the face she is looking at. Ivo turns to her. She does not look away from the fog to answer.',
      camera: 'From out over the drop, close on her, locked off; Ivo soft beside her.',
      sound: 'Wind. Their voices, low.',
      lead: 0.5,
      hold: 0.5,
      lines: [
        { id: 'l06', who: 'ivo-sett', text: 'You knew him?', gain: -3, delivery: 'soft', note: 'Gently. He has just understood.' },
        { id: 'l07', who: 'tally-brenn', text: 'I told him he had time.', gain: -4, after: 0.5, delivery: 'breaking', note: 'Rolling his father’s sleeves on the train she told him "Four rolls. You’ve got time." She does not look away from the fog.' },
      ],
      act: {
        ivo: [{ at: 'l06-0.45', over: 0.5, pose: { head: { pitch: -0.05, yaw: 0.85 } } }],
      },
      overlays: [{ at: 0.2, kind: 'tag', who: 'tally-brenn', text: 'TALLY BRENN', sub: '16 · DISTRICT 5', until: 'end' }],
      set: { view: 'tally', held: 'davin', stillAt: -2 },
    },
    {
      id: 's05',
      scene: 'night',
      what: 'Ivo’s face as the rest go by: District 6 blue, District 7 green, District 9 amber, District 11 lime, District 12 orange, each colour washing over him in turn. Off, Tally counts them all on her fingers, without a word. The last face goes out and the fog is dark, and he is still looking at it.',
      camera: 'Close on Ivo from out over the drop; a slow push in.',
      sound: 'The face tone, five times, and her fingers counting each, off; no words. The fog going out, a soft drop in the air.',
      // No words: the five go by in the face tone and her fingers, off, counting them.
      dur: 5.0,
      cues: [{ at: 0.5, sound: 'face', gain: -12 }, { at: 1.09, sound: 'tap', gain: -27 }, { at: 1.2, sound: 'face', gain: -12 }, { at: 1.79, sound: 'tap', gain: -27 }, { at: 1.9, sound: 'face', gain: -12 }, { at: 2.49, sound: 'tap', gain: -27 }, { at: 2.6, sound: 'face', gain: -12 }, { at: 3.19, sound: 'tap', gain: -27 }, { at: 3.3, sound: 'face', gain: -11 }, { at: 3.89, sound: 'tap', gain: -27 }],
      overlays: [{ at: 0.2, kind: 'tag', who: 'ivo-sett', text: 'IVO SETT', sub: '15 · DISTRICT 8', until: 4.2 }],
      // In front of his face, about on the line he looks along (up at the faces), not under his chin: from
      // the view's low lens his tipped-back head showed a bare dome and his short cap only as a rim.
      cam: {
        from: { pos: [24.8, 1.45, 46.95], look: [24.6, 0.82, 48.85], fov: 32 },
        to: { pos: [24.78, 1.45, 47.1], look: [24.6, 0.82, 48.85], fov: 31 },
      },
      set: { view: 'ivo', faces: ['rollo', 'briony', 'hob', 'lettie', 'cole'], recordY: 540, facesOff: 4.35 },
    },
    {
      id: 's06',
      scene: 'daytwo',
      enter: { kind: 'glitch' },
      what: 'Day two, grey light. The water has fallen to the fourth terrace. Across the quarry on the far wall, the old crane: Ansel high on its ladder, and below him, climbing after him, Petra.',
      camera: 'A long lens across the bowl, flattened and still; a slow drift up the tower.',
      sound: 'Wind over the bowl. Far off, boots on iron rungs.',
      dur: 4.4,
      lead: 0.25,
      lines: [{ id: 'l15', who: 'narrator', text: 'Day two. A girl from District Two chased a boy from Seven.', note: 'Flat, logging it. The crane is on screen.' }],
      cues: [
        { at: 0.6, sound: 'clank', gain: -22, pan: -0.25 },
        { at: 1.5, sound: 'clank', gain: -24, pan: -0.25 },
        { at: 2.5, sound: 'clank', gain: -22, pan: -0.2 },
        { at: 3.4, sound: 'clank', gain: -24, pan: -0.2 },
      ],
      overlays: [{ at: 0.2, kind: 'slate', text: 'DAY 2 · 10:00 · WATER AT T4' }],
      set: { view: 'crane' },
    },
    {
      id: 's07',
      scene: 'daytwo',
      what: 'The fog comes down over the top of the crane like a lid. The two climbers go up into it and are gone. The tower stands in the grey. A cannon, and the file stops on her: her face in a circle, District 2, her name, her age.',
      camera: 'Low on the far ledge, looking up the tower into the fog; locked off. Cut away to the card on the cannon.',
      sound: 'Wind thinning out. One clank, muffled, up in the fog. Silence. The cannon, on the card.',
      dur: 4.4,
      lead: 0.2,
      lines: [{ id: 'l31', who: 'narrator', text: 'Up the old crane. Into the fog.', note: 'Low, watching them go. The cannon comes after it.' }],
      cues: [
        { at: 0.5, sound: 'clank', gain: -26, pan: -0.1 },
        { at: 'l31.end+0.25', sound: 'cannon', gain: -6 },
      ],
      overlays: [{ at: 'l31.end+0.25', until: 'l31.end+1.85', kind: 'fallen', who: 'petra', text: '23RD HUNGER GAMES · DAY 2', remain: 15 }],
      set: { view: 'fog', lift: 1.2 },
    },
    {
      id: 's08',
      scene: 'daytwo',
      what: 'From the gangway at the foot of the tower, looking up the ladder into the fog: one figure comes down out of it. Ansel. Alone.',
      camera: 'Low at the ladder’s foot, looking straight up; still.',
      sound: 'His boots on the rungs, one by one, coming closer.',
      dur: 2.8,
      lead: 0.5,
      lines: [{ id: 'l16', who: 'narrator', text: 'Only one came down.', note: 'Quiet. Let the boots fill the gap after it.' }],
      cues: [
        { at: 0.5, sound: 'clank', gain: -16 },
        { at: 1.2, sound: 'clank', gain: -14 },
        { at: 1.9, sound: 'clank', gain: -13 },
        { at: 2.6, sound: 'clank', gain: -12 },
      ],
      overlays: [{ at: 0.3, kind: 'slate', text: 'D7 · ANSEL KERF · 18 · ODDS 5-1' }],
      set: { view: 'down' },
    },
    {
      id: 's09',
      scene: 'daytwo',
      what: 'Along the fourth terrace: Cameo’s five in a loose line, unhurried, turning over what the water left. Cameo, the girl who took Tor’s crate, at the front; then Orrin, Skerry, Ada, Lina.',
      camera: 'A long lens down the length of the ledge; they walk toward us out of the haze.',
      sound: 'Their steps on wet stone. A crate lid knocked aside.',
      dur: 4.6,
      lead: 0.2,
      lines: [
        { id: 'l17', who: 'narrator', text: 'The girl who took Tor’s crate had four friends now.', note: 'Dry, the callback to File 3.' },
        { id: 'l18', who: 'narrator', text: 'They were hunting.', after: 0.3, note: 'Even. The last word lands. (Kokoro says "people." as "peoples" at every speed: kept out.)' },
      ],
      cues: [...steps([0.3, 0.8, 1.35, 1.9, 2.45, 3.0, 3.55, 4.1, 4.65, 5.2, 5.75], -18), { at: 2.2, sound: 'crate', gain: -20, pan: 0.2 }],
      set: { view: 'group' },
    },
    {
      id: 's10',
      scene: 'daytwo',
      enter: { kind: 'whip' },
      what: 'Tally and Ivo running along the foot of the far wall, low, looking back over their shoulders.',
      camera: 'Hand-held, running backwards ahead of them.',
      sound: 'Their feet, quick, and their breath. His voice, low.',
      dur: 2.3,
      lead: 0.6,
      hold: 0.4,
      lines: [{ id: 'l19', who: 'ivo-sett', text: "They've seen us.", gain: -2, delivery: 'tight', note: 'Out of breath, flat with fear.' }],
      cues: steps([0.1, 0.38, 0.66, 0.94, 1.22, 1.5, 1.78, 2.06], -13),
      set: { view: 'flee', shake: 2.2 },
    },
    {
      id: 's11',
      scene: 'daytwo',
      turn: true,
      what: 'The turn. Two soft notes from a black mouth in the wall. A small face in the dark, lit from below by a lamp in a tin: Wynn. She has a hiding place, and the five are coming. She looks past them at the five, then at them, and says it. Tally looks back once, then ducks in. Ivo goes after her. The feed is cut there.',
      camera: 'Low along the wall at the mouth, a long lens; she is small in the dark at the edge of frame, then they cross in front of us into it.',
      sound: 'Two soft whistled notes. Her voice, a whisper. Their feet, then nothing.',
      dur: 4.5,
      lead: 0.7,
      hold: 1.2,
      lines: [{ id: 'l20', who: 'wynn-davey', text: "In. Quiet. Don't touch the walls.", gain: -4, delivery: 'whisper', note: 'A whisper, quick and practical. She has decided; it costs her.' }],
      cues: [{ at: 0.15, sound: 'whistle2', gain: -12, pan: -0.15 }, ...steps(['l20.end+0.35', 'l20.end+0.6', 'l20.end+0.9', 'l20.end+1.15'], -15)],
      overlays: [
        { at: 0.5, kind: 'tag', who: 'wynn-davey', text: 'WYNN DAVEY', sub: '14 · DISTRICT 12', until: 'l20.end+0.3' },
        { at: 'l20.end+0.75', kind: 'slate', text: 'DAY 2 · BROADCAST CUT · 13:10' },
      ],
      glitch: [{ at: 'l20.end+0.75', len: 0.3, amount: 0.6 }],
      set: { view: 'mouth', inAt: 'l20.end+0.35', touch: 'Wynn backs into the black of the mouth and Tally ducks in after her: inside the arch neither is seen' },
    },
    {
      id: 's12',
      scene: 'tunnel',
      what: 'Inside: a low cut tunnel, old rails, timber props, lit only by the lamp in Wynn’s tin. She leads them in, crouched. Deeper in, a big shape straightens up out of the dark: Tor Ashlar. Tally stops dead.',
      camera: 'High in the mouth, looking down the bore past them; wick-lit, a slow push in. Tor rises in the lamplight beyond.',
      sound: 'Dead air. Drips. Their breathing. Boots scuffing as he stands.',
      dur: 3.3,
      lead: 0.4,
      lines: [
        { id: 'l32', who: 'narrator', text: 'They weren’t alone.', note: 'Low. Something moves in the dark.' },
        { id: 'l21', who: 'narrator', text: 'Tor Ashlar was already inside.', after: 0.35, note: 'Level. A fact with a weight on it.' },
      ],
      cues: [...steps([0.25, 0.65, 1.05], -19), { at: 1.75, sound: 'step-stone', gain: -14 }],
      // The tunnel shots share one lift so the dark reads as a place, not as a dropped signal.
      set: { view: 'in', torAt: 1.55, lift: 1.6, fill: 0.6 },
    },
    {
      id: 's13',
      scene: 'tunnel',
      what: 'From deep inside, looking out to the bright mouth. Outside, the five arrive and stoop to look in. Tor walks forward and stands in the mouth, filling it. He cracks his knuckles. They go round.',
      camera: 'From deep in the tunnel, still; Tor a black shape against the daylight.',
      sound: 'Steps outside, stopping. His knuckles. Steps going.',
      dur: 3.7,
      lead: 0.3,
      lines: [
        { id: 'l33', who: 'narrator', text: 'The five came looking.', note: 'Low, tense.' },
        { id: 'l34', who: 'narrator', text: 'Nobody wanted to go in first.', after: 0.55, note: 'Dry, almost a smile in it: Tor fills the doorway.' },
      ],
      cues: [...steps([0.2, 0.5, 0.8], -21, 'step-stone', 0.2), { at: 1.85, sound: 'knuckle', gain: -9 }, ...steps([2.65, 2.95, 3.25], -23, 'step-stone', -0.3)],
      set: { view: 'out', torAt: 0.5, goAt: 2.35, lift: 1.3, fill: 0.4 },
    },
    {
      id: 's14',
      scene: 'tunnel',
      what: 'The four of them close together in the lamplight. Wynn says it like a count. Tor answers without looking at anyone.',
      camera: 'From above the lamp, looking down the tunnel toward the mouth, locked off: the three in the wick light, Tor apart nearer the mouth, faint in the dark.',
      sound: 'The lamp’s flutter. Drips. Their voices, very low.',
      lead: 0.3,
      hold: 0.6,
      lines: [
        { id: 'l22', who: 'wynn-davey', text: 'Four of us now.', gain: -4, delivery: 'soft', note: 'Small, almost glad, testing it.' },
        { id: 'l23', who: 'tor-ashlar', text: 'For now.', gain: -2, after: 0.5, delivery: 'flat', note: 'Flat. Not a threat: arithmetic.' },
      ],
      set: { view: 'four', lift: 1.4, fill: 0.5 },
    },
    {
      id: 's15',
      scene: 'daytwo',
      enter: { kind: 'redact' },
      what: 'Dusk over the quarry, seen from the mouth. A hovercraft crosses high over the bowl to collect the dead. In its lit window, small at the edge of frame: a figure in an ash-grey coat, hood up, looking down.',
      camera: 'From the shadow of the mouth, up and out across the bowl; a long lens, panning slowly with the craft.',
      sound: 'The craft: turbines rising, passing over, falling away.',
      dur: 4.5,
      lead: 0.4,
      lines: [
        { id: 'l24', who: 'narrator', text: 'At dusk, a craft came for the dead.', note: 'Quiet, under the turbines.' },
        { id: 'l35', who: 'narrator', text: 'Look closely at the window.', after: 0.45, note: 'Barely above a whisper. Do not explain it.' },
      ],
      cues: [{ at: 0.0, sound: 'craft', gain: -5 }],
      overlays: [{ at: 0.35, kind: 'slate', text: 'CRAFT 9 · 20:14' }],
      set: { view: 'craft' },
    },
    {
      id: 's16',
      scene: 'night',
      what: 'Night two, from inside the tunnel. The four sit in the mouth; beyond them the faces come onto the fog. District 2 red: Petra; Tor looks away. District 8 violet: Odile; Ivo’s head goes down. District 10, District 11. Tally counts them on her fingers. Tor, not looking at her, says what he sees; she answers. Wynn, deeper in, does not look up.',
      camera: 'From inside the tunnel, low, past the four to the fog; a slow push in to the three on the sill, Wynn sliding to the edge.',
      sound: 'The face tone and her fingers, four times. Two quiet voices. Drips behind them.',
      lead: 0.2,
      hold: 0.5,
      lines: [
        { id: 'l36', who: 'narrator', text: 'Night two. Four more faces.', note: 'Even. Logging it.' },
        { id: 'l25', who: 'tor-ashlar', text: 'You count every one.', gain: -3, after: 2.0, delivery: 'flat', note: 'Not looking at her. Not a question: he has watched her do it two nights running.' },
        { id: 'l26', who: 'tally-brenn', text: 'Somebody should.', gain: -4, after: 0.5, delivery: 'soft', note: 'Simply. Her whole reason, in two words.' },
      ],
      // The first face strikes on the cut and the rest as the narrator logs them: after his line the mouth
      // was dark for 2.5 s, and even from his first words for 1.0 s (the check's near-black stretch, which
      // fails at a second). Four on her fingers, then his line and hers.
      cues: [0.1, 0.8, 1.5, 2.2].flatMap((d, i) => [{ at: d, sound: 'face', gain: i < 2 ? -11 : -12 }, { at: +(d + 0.59).toFixed(2), sound: 'tap', gain: -27 }]),
      act: {
        tor: [{ at: 0, over: 0.7, pose: { head: { pitch: 0.35, yaw: -0.9 } } }],
        ivo: [{ at: 0.65, over: 0.8, pose: { head: { pitch: 0.55, yaw: 0 } } }],
      },
      // The view's own start, then a push of over half a metre to the three on the sill for the exchange,
      // easing round toward Tor: Tor left, Ivo centre, Tally right, the last face still whole on the fog
      // (squared up to the mouth, it slid off the right edge); Wynn, deeper in, slides to the edge.
      cam: {
        from: { pos: [22.205, -10.31, -43.391], look: [19.8, -4.2, -10], fov: 50 },
        to: { pos: [22.21, -10.28, -42.79], look: [20.9, -4.6, -10], fov: 47 },
      },
      // Captions at 1200, between the face's record line and the heads: at 1330 they sat on the speaker's bracket.
      set: { view: 'mouth', faces: ['petra', 'odile', 'abe', 'rufus'], recordY: 1010, captionY: 1200 },
    },
    {
      id: 's17',
      scene: 'end',
      what: 'The file card again, stamped. The question, then where the file continues.',
      camera: 'Flat, on the archive desk.',
      sound: 'The archive motif. A typewriter types the question.',
      lead: 0.35,
      hold: 1.6,
      lines: [{ id: 'l29', who: 'narrator', text: 'Who was watching from the hovercraft?', note: 'Quiet. A clerk who has noticed something.' }],
      cues: [
        { at: 0, sound: 'motif', gain: -6 },
        { at: 0.35, sound: 'typewriter', gain: -12 },
      ],
    },
  ],
};
