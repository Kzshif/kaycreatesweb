// #003 · Game 17 · Fragment · The Empty Year · ERASED
// The archive's index has no reel for the 17th. One clip survived, filed under the wrong year: two
// tributes sitting back to back in a prairie at dusk. The victor of record, Ilse Sett of District 8,
// began her Victory Tour a year later in District 12. She put down her card and said a name she had
// been told not to say. The feed broke. The record says she fell ill.
//
// v2: told by the narrator, and it says plainly what File 2 only hinted: Ilse is Ivo's sister, and
// "she got sick" is the letter's story. The two in the grass sit back to back with their heads apart.
//
// v5: the long wait made visible. Three jump cuts down the same feed as dusk goes to full dark, the
// feed's clock in the slate, and the two of them not moved an inch. Ilse's lines acted (soft, warm,
// soft); the card goes down into a held silence, one cough in the crowd before it. No new facts: every
// beat stages a line the file already had.
//
// Camera language for this file: static, surveillance-style frames; one slow push into the gap on
// the shelf (seasons.md). No handheld drift anywhere: this is footage nobody was meant to keep.
import type { Script } from './types';

export const F003: Script = {
  file: '003',
  game: 17,
  label: 'Game 17 · Fragment',
  title: 'The Empty Year',
  stamp: 'ERASED',
  district: '8',
  year: 18,
  hook: 'redacted record',
  turn: 'Ilse says a name she was told not to say',
  question: 'Who was Emmer Hask to her?',
  continues: 'This fragment continues in Game 23, File 3.',
  next: { file: '004', label: 'Game 23 · File 3' },
  prev: { file: '002', label: 'Game 23 · File 2' },
  card: [
    { k: 'Reel 16', v: 'ON FILE' },
    { k: 'Reel 17', v: 'ERASED', redact: 'burn' },
    { k: 'Reel 18', v: 'ON FILE' },
    { k: 'Arena', v: 'NOT NAMED', redact: 'keep' },
  ],
  publish: {
    titles: ["17th Hunger Games: Erased. One Clip Survived (Fan-Made)", "She Said His Name on Live TV | Hunger Games (Fan-Made)", "The Hunger Games That Was Erased From the Record (Fan-Made)"],
    blurb:
      'The archive keeps a reel for every Game except the 17th. One clip survived, filed under the wrong year. A year later its victor, Ilse Sett of District 8, stood up on her Victory Tour and put down the card she was given.',
    hashtags: ['#HungerGames', '#FanMade', '#TheUnairedGames'],
    pinned: "On her Victory Tour, Ilse Sett put down the card the Capitol gave her and said a name. Would you have read the card? And what was she about to say after “He—”? Theories below.",
  },
  cast: ['ilse-sett', 'emmer-hask'],
  // v4: no padding. The narration carries the fragment; the one held silence is the turn (s09), the card laid down.
  shots: [
    {
      id: 's01',
      scene: 'card',
      what: "The file card: THE 17TH HUNGER GAMES, Fragment. The reel index: 16 on file, 17 under a bar that burns away to ERASED, 18 on file. The stamp: ERASED.",
      camera: 'Flat, on the archive desk.',
      sound: 'Typewriter keys, the ember crackle of the bar, the stamp, the archive motif.',
      lead: 0.1,
      hold: 0.3,
      lines: [
        { id: 'l01', who: 'narrator', text: 'The seventeenth Hunger Games.', note: 'Archival calm. A clerk reading the index.' },
        { id: 'l02', who: 'narrator', text: 'The Capitol erased all of it.', after: 0.25, note: 'Flat. No drama: the absence is the drama.' },
      ],
      cues: [
        { at: 0, sound: 'motif', gain: -5 },
        { at: 0.02, sound: 'typewriter', gain: -12 },
        { at: 0.13, sound: 'burn', gain: -9 },
        { at: 'l01.end+0.12', sound: 'stamp', gain: -8 },
      ],
      set: { burnAt: 4, burnLen: 24, stampAt: 'l01.end+0.12' },
    },
    {
      id: 's02',
      scene: 'archive',
      enter: { kind: 'redact' },
      what: 'An aisle of reel cans in the dark under hanging lamps. At eye level on the right, one slot is empty: a clean ring in the dust.',
      camera: 'One slow push down the aisle into the gap. The only camera move in the file.',
      sound: 'The archive hum. One low note of the motif.',
      lead: 0.12,
      hold: 0.25,
      lines: [{ id: 'l03', who: 'narrator', text: 'Almost. One clip survived, filed under the wrong year.', note: 'Lower. As if the archive might hear.' }],
      cues: [{ at: 0.3, sound: 'motif-low', gain: -12 }],
      set: { view: 'push' },
    },
    {
      id: 's03',
      scene: 'prairie',
      enter: { kind: 'glitch' },
      what: 'The surviving clip: tall grass to the horizon at dusk, a rusted grain elevator against the last light. Two small figures sit back to back in the grass. They do not move. The grass does.',
      camera: 'Locked off, high and long: a feed camera on a mast. Nothing moves but the grass and the light.',
      sound: 'Wind through the grass. Nothing else.',
      lead: 0.2,
      hold: 0.2,
      lines: [{ id: 'l04', who: 'narrator', text: 'In the Hunger Games, you never turn your back on anyone.', note: 'Plain, a rule everyone knows.' }],
      // The two of them are small and low in the frame: the caption goes under them, not against their feet.
      set: { view: 'feed', captionY: 1480 },
      overlays: [{ at: 0.2, kind: 'slate', text: 'TY17 · FEED 3 · NOT FOR AIR' }],
    },
    {
      id: 's04',
      scene: 'prairie',
      what: 'The feed zooms in hard on them: a girl with her knees drawn up and her head bowed to them, a big boy with one leg out and his face to the last of the light, back to back in a patch of grass they have flattened. Still. Only the grass moves.',
      camera: 'The same mast camera on its longest lens: flat, deep focus, locked off. A jolt of the zoom at the cut.',
      sound: 'The wind, closer.',
      lead: 0.25,
      hold: 0.45,
      lines: [{ id: 'l05', who: 'narrator', text: 'These two did.', note: 'Quiet. Let the picture do it.' }],
      set: { view: 'feed-close' },
      overlays: [{ at: 0.15, kind: 'slate', text: 'FEED 3 · 19:42' }],
      glitch: [{ at: 0, len: 0.12, amount: 0.3 }],
    },
    {
      id: 's05',
      scene: 'prairie',
      // A jump in the tape (the glitch cut brings its own burst of noise in the mix).
      enter: { kind: 'glitch' },
      what: 'A jump in the tape. The same frame, the light gone blue. Neither of them has moved.',
      camera: 'The same: locked off on the longest lens.',
      sound: 'The tape jumps. The wind, lower.',
      lead: 0.3,
      hold: 0.5,
      lines: [{ id: 'l30', who: 'narrator', text: 'Back to back, for hours.', note: 'Plain. The grass is the only thing moving.' }],
      set: { view: 'feed-close', late: 0.55 },
      overlays: [{ at: 0.1, kind: 'slate', text: 'FEED 3 · 22:17 · NO MOVEMENT' }],
    },
    {
      id: 's06',
      scene: 'prairie',
      enter: { kind: 'glitch' },
      what: 'Another jump. Full dark, a cold moon on the grass. The two of them exactly where they were.',
      camera: 'The same: locked off on the longest lens.',
      sound: 'The tape jumps. Wind, almost nothing.',
      dur: 1.8,
      set: { view: 'feed-close', late: 1 },
      overlays: [{ at: 0.1, until: 1.8, kind: 'slate', text: 'FEED 3 · 01:06 · NO MOVEMENT' }],
    },
    {
      id: 's07',
      scene: 'record',
      enter: { kind: 'flash' },
      what: 'A record slip, typed as we watch: 17TH GAMES. VICTOR: ILSE SETT, DISTRICT 8. ARENA: NEVER NAMED.',
      camera: 'Flat, on the archive desk.',
      sound: 'Typewriter. The archive hum.',
      lead: 0.25,
      hold: 0.4,
      lines: [{ id: 'l06', who: 'narrator', text: 'Ilse Sett. Ivo’s big sister. The record says she won.', note: 'Reading. A small weight on "record".' }],
      cues: [{ at: 0.1, sound: 'typewriter', gain: -12 }],
      overlays: [
        { at: 0.15, kind: 'record', text: '17TH GAMES' },
        { at: 0.75, kind: 'record', text: 'VICTOR: ILSE SETT, DISTRICT 8' },
        { at: 1.7, kind: 'record', text: 'ARENA: NEVER NAMED' },
      ],
    },
    {
      id: 's08',
      scene: 'tour',
      enter: { kind: 'whip' },
      what: "District 12 in winter, a year later. A plank stage in front of the Justice Building, snow on the steps. A small crowd in coats. Ilse alone at the lectern, a speech card in her hands, head down.",
      camera: 'High and wide from the back of the square: the tour camera. Locked off.',
      sound: 'Cold wind, a crowd held quiet, the loudspeakers’ hum.',
      lead: 0.12,
      hold: 0.3,
      lines: [{ id: 'l07', who: 'narrator', text: 'A year later, on her Victory Tour, they handed her a speech.', note: 'Plain. Setting the scene.' }],
      cues: [
        { at: 0, sound: 'pa-hum', gain: -18 },
        { at: 0.2, sound: 'applause', gain: -24 },
      ],
      set: { view: 'wide' },
      overlays: [{ at: 0.2, kind: 'slate', text: 'VICTORY TOUR · TY18 · DISTRICT 12' }],
      // Reading the card: right hand up holding it, left hand on the lectern (scenes/TourScene READING).
      act: { ilse: [{ at: 0, pose: { head: { pitch: 0.32 }, armR: { fwd: 0.55, out: 0.1, bend: 1.6, twist: 0.5 } }, hold: { R: 'card' } }] },
    },
    {
      id: 's09',
      // The card laid face down: the fragment’s turn.
      scene: 'tour',
      what: 'Closer. She reads nothing. She lays the card face down on the lectern and lifts her head to the crowd. The split in her left brow. She says his name.',
      camera: 'Medium, from below the stage and to her left, locked off: the tour feed’s second camera.',
      sound: 'A cough in the crowd, then the card laid down, heard through the microphone. Her voice through the loudspeakers; the square silent. At "He—" the feed tears.',
      lead: 1.5,
      hold: -0.05,
      turn: true,
      lines: [
        { id: 'l08', who: 'ilse-sett', text: 'There was a boy from District Nine.', fx: 'pa', delivery: 'soft', note: 'Quiet, careful, deliberate. She has decided.' },
        { id: 'l09', who: 'ilse-sett', text: 'His name was Emmer Hask.', fx: 'pa', delivery: 'warm', after: 0.5, note: 'Steady. The name is the turn: give it room.' },
        { id: 'l10', who: 'ilse-sett', text: 'He—', fx: 'pa', delivery: 'soft', after: 0.4, note: 'A breath in, the start of the next sentence. Cut off.' },
      ],
      cues: [
        { at: 0, sound: 'pa-hum', gain: -16 },
        // Someone in the crowd, then nothing: the card laid down, heard through the microphone.
        { at: 0.12, sound: 'crowd-cough', gain: -22 },
        { at: 1.02, sound: 'card-down', gain: -15 },
        { at: 'l10.end-0.05', sound: 'static', gain: -6 },
      ],
      set: { view: 'lectern' },
      overlays: [{ at: 0.2, kind: 'tag', who: 'ilse-sett', text: 'ILSE SETT', sub: 'VICTOR · 17TH GAMES · DISTRICT 8', until: 'l08.end' }],
      act: {
        ilse: [
          { at: 0, pose: { head: { pitch: 0.3 }, brows: { inner: 0.2 }, armR: { fwd: 0.55, out: 0.1, bend: 1.6, twist: 0.5 } }, hold: { R: 'card' } },
          // She lays the card face down: the hand comes down to rest on the lectern (ON_LECTERN).
          { at: 0.45, over: 0.6, pose: { head: { pitch: 0.36 }, armR: { fwd: 0.45, out: 0.16, bend: 1.1, twist: 0.3 } } },
          { at: 1.05, hold: { R: null } },
          { at: 0.95, over: 0.6, pose: { head: { pitch: 0.0 }, brows: { inner: 0.45, lift: 0.1 } } },
          { at: 'l09', over: 0.5, pose: { head: { pitch: 0.04, roll: -0.04 }, brows: { inner: 0.8, lift: 0.25 } }, breath: 1.6 },
          { at: 'l10', over: 0.2, pose: { head: { pitch: -0.04 } }, breath: 2.0 },
        ],
      },
      glitch: [{ at: 'l10.end-0.05', len: 0.3, amount: 1 }],
    },
    {
      id: 's10',
      scene: 'static',
      what: 'The feed breaks into static. Out of it, the elimination card of the boy she named: EMMER HASK, DISTRICT 9, 17, in a circle; his light goes out and ERASED comes down on it.',
      camera: 'None: the feed is gone.',
      sound: 'Static, cut dead. The face strikes on; the stamp.',
      dur: 2.4,
      cues: [
        { at: 0, sound: 'static', gain: -8 },
        { at: 0.45, sound: 'face', gain: -6 },
        { at: 1.5, sound: 'stamp', gain: -7 },
      ],
      overlays: [{ at: 0.45, until: 2.45, kind: 'fallen', who: 'emmer', text: '17TH HUNGER GAMES', sub: 'ERASED' }],
    },
    {
      id: 's11',
      scene: 'record',
      what: 'The record, typed: VICTORY TOUR SUSPENDED. ILSE SETT, DECEASED, TY18. CAUSE OF DEATH: ILLNESS. STRUCK FROM THE HALL OF VICTORS.',
      camera: 'Flat, on the archive desk.',
      sound: 'Typewriter, slower. The archive hum.',
      lead: 0.5,
      hold: 0.6,
      lines: [
        { id: 'l11', who: 'narrator', text: 'Her family got a letter. It said she got sick.', note: 'Quiet. The same words her brother uses in File 2.' },
        { id: 'l31', who: 'narrator', text: 'Then they struck her from the Hall of Victors.', after: 0.3, note: 'Flat, reading the last line of the record as it types.' },
      ],
      cues: [{ at: 0.1, sound: 'typewriter', gain: -12 }],
      overlays: [
        { at: 0.15, kind: 'record', text: 'VICTORY TOUR SUSPENDED' },
        { at: 0.9, kind: 'record', text: 'ILSE SETT · DECEASED · TY18' },
        { at: 1.55, kind: 'record', text: 'CAUSE OF DEATH: ILLNESS' },
        { at: 'l31', kind: 'record', text: 'STRUCK FROM THE HALL OF VICTORS' },
      ],
    },
    {
      id: 's12',
      scene: 'tour',
      what: 'The last frame of the feed, held: her left hand on the edge of the lectern. At the wrist, a cord of violet thread, knotted once.',
      camera: 'Close and still: a freeze-frame of the tour feed, the tape slipping.',
      sound: 'One low note of the motif. The tape tears.',
      lead: 0.4,
      hold: 1.0,
      lines: [
        { id: 'l12', who: 'narrator', text: 'On her wrist: her mother’s knot.', note: 'Almost to herself.' },
        { id: 'l32', who: 'narrator', text: 'The same knot her brother tied on Tally.', after: 0.4, note: 'Quiet. The thread between the two files.' },
      ],
      cues: [
        { at: 0.3, sound: 'motif-low', gain: -10 },
        { at: 'end-0.5', sound: 'static', gain: -10 },
      ],
      set: { view: 'cord', freeze: true },
      glitch: [{ at: 'end-0.5', len: 0.45, amount: 0.8 }],
    },
    {
      id: 's13',
      scene: 'end',
      enter: { kind: 'redact' },
      what: 'The file card again, stamped. The question, then where the fragment continues.',
      camera: 'Flat, on the archive desk.',
      sound: 'The archive motif resolves. A typewriter types the question.',
      lead: 0.35,
      hold: 1.6,
      lines: [{ id: 'l13', who: 'narrator', text: 'Who was Emmer Hask to her?', note: 'Quiet. A clerk who has noticed something.' }],
      cues: [
        { at: 0, sound: 'motif', gain: -6 },
        { at: 0.35, sound: 'typewriter', gain: -12 },
      ],
    },
  ],
};
