// #001 · Game 23 · File 1 · The Count · UNAIRED
// District 5, reaping day of the 23rd Hunger Games. Tally Brenn's name is in the ball seventeen times
// and she signed for every slip. Her name stops her count. On the stage she rolls the reaped boy's
// sleeves; nobody volunteers for either of them. In the goodbye room her mother holds out the pump key
// Tally swore she would never touch, and she takes it. On the train her mentor asks if she can swim.
// At the back of the square stands someone nobody in District 5 can name.
//
// v6 (the swarm's file): the people carry the story in their own words, not numbers. Each one wants
// something on screen: Tally the truth on the record, Nim a promise, Margit her daughter home, Tertius
// a kindness he can afford, Hollis one tribute back. The archive marks the footage as it plays (the
// slates), and the card's reason for the cut stays redacted. The crowd acts (they part round a name,
// look at their feet); the train is a new set.
//
// Camera language: lateral dollies along the rows, a locked-off goodbye room, the train in close
// singles across the table, one push-in on the back row (seasons.md).
import type { Script } from './types';

export const F001: Script = {
  file: '001',
  game: 23,
  label: 'Game 23 · File 1',
  title: 'The Count',
  stamp: 'UNAIRED',
  district: '5',
  year: 23,
  hook: 'redacted record',
  turn: 'Tally takes the key she swore she would never touch',
  question: 'Who was standing in the back row?',
  continues: 'Game 23, File 1 continues in File 2.',
  next: { file: '002', label: 'Game 23 · File 2', title: 'Chalk' },
  card: [
    { k: 'Tribute', v: 'TALLY BRENN, 16', redact: 'burn' },
    { k: 'District', v: '5 · POWER' },
    { k: 'Event', v: 'THE REAPING' },
    { k: 'Cut for', v: 'CONTACT ON STAGE', redact: 'keep' },
  ],
  publish: {
    titles: ["She Swore She'd Never Touch It | Hunger Games (Fan-Made)", 'Seventeen Slips Had Her Name | Hunger Games (Fan-Made)', 'The 23rd Hunger Games Reaping They Never Aired (Fan-Made)'],
    blurb:
      "District 5, reaping day of the 23rd Hunger Games. Tally Brenn's name is in the ball seventeen times, and she signed for every slip. Then the boys' ball: Davin Strake, thirteen, in his father's coat. In the goodbye room her mother holds out the one thing Tally swore she would never touch.",
    hashtags: ['#HungerGames', '#FanMade', '#TheUnairedGames'],
    pinned: 'District 5 reaped Tally Brenn, 16, and Davin Strake, 13, and nobody volunteered. But who was standing in the back row of the square, and what were their hands doing?',
  },
  cast: ['tally-brenn', 'davin-strake', 'margit-brenn', 'nim-brenn@8', 'tertius-bloom', 'hollis-vale', 'archivist'],
  continuity: [{ who: 'tally-brenn', kit: 'key', from: 's19', note: 'She takes the key in the goodbye room (s15) and holds it; on the train she wears it on its cord, and from then on.' }],
  shots: [
    {
      id: 's01',
      scene: 'card',
      what: 'The file card lands: THE 23RD HUNGER GAMES. The bar over the tribute burns away: TALLY BRENN, 16. UNAIRED is stamped. The bar over what it was cut for does not burn.',
      camera: 'Flat, on the archive desk.',
      sound: 'Typewriter keys, the ember crackle of the bar, the stamp, the archive motif.',
      lead: 0.1,
      hold: 0.25,
      lines: [
        { id: 'l01', who: 'narrator', text: 'The twenty-third Hunger Games.', note: 'Clear and level: a title read out. The hook is the words themselves.' },
        { id: 'l02', who: 'narrator', text: 'The Capitol cut this reaping from the broadcast.', after: 0.25, note: 'A shade lower. A fact someone should not be saying.' },
      ],
      cues: [
        { at: 0, sound: 'motif', gain: -4 },
        { at: 0.02, sound: 'typewriter', gain: -12 },
        { at: 0.13, sound: 'burn', gain: -9 },
        { at: 'l01.end+0.12', sound: 'stamp', gain: -8 },
      ],
      set: { burnAt: 4, burnLen: 24, stampAt: 'l01.end+0.12' },
    },
    {
      id: 's02',
      scene: 'square',
      enter: { kind: 'redact' },
      what: 'District 5 at dawn: turbines on the ridge, fog lying in the square, banners down the Justice Building, the pens of children facing the stage, the broadcast cameras on their tripods.',
      camera: 'High and wide over the stage; a slow lateral drift left.',
      sound: 'Wind, the turbines’ low hum, a murmur held down.',
      dur: 2.6,
      lead: 0.15,
      hold: 0.2,
      lines: [
        { id: 'l03', who: 'narrator', text: 'District Five. Reaping day.' },
        { id: 'l04', who: 'narrator', text: 'Watch the back row.', after: 0.25, note: 'Leaning in. The figure is in this very shot, on the right third: the rewatch starts here.' },
      ],
      // Aimed 2.5 m right of the square's middle, so the back-row figure at the families' edge stays
      // on the right third through the drift (about 72% across to 67%), never in the centre.
      cam: {
        from: { pos: [7.5, 7.2, -21.5], look: [1.0, 1.2, 1], fov: 42 },
        to: { pos: [5.2, 7.0, -21.8], look: [-0.7, 1.2, 1], fov: 42 },
        ease: 'linear',
      },
      lens: { from: { focus: [-2.5, 1.2, -6], range: 30, bokeh: 1.2, bloom: 0.5, bloomThreshold: 0.86, vignette: 0.55 } },
      overlays: [{ at: 0.1, kind: 'slate', text: 'D5 · SQUARE · CAM 1' }],
      set: { crowd: { murmur: 1.2 } },
    },
    {
      id: 's03',
      scene: 'square',
      what: 'Along the front row of the sixteens, face after face, to Tally at the aisle end. The archive types what her record says.',
      camera: 'Lateral dolly at eye height along the row, left to right, settling on Tally.',
      sound: 'Wind. The murmur.',
      lead: 0.1,
      hold: 0.15,
      lines: [
        { id: 'l05', who: 'narrator', text: 'Tally Brenn. Sixteen.' },
        { id: 'l06', who: 'narrator', text: 'Her record says her name went in five times.', after: 0.25, note: 'Reading from a file. Nothing in the voice yet says it is wrong.' },
      ],
      cam: {
        from: { pos: [-5.0, 1.42, -8.3], look: [-4.1, 1.32, -7.3], fov: 36 },
        to: { pos: [-3.2, 1.42, -8.4], look: [-2.45, 1.36, -7.3], fov: 34 },
        ease: 'out',
        span: [0, 0.4],
      },
      lens: { from: { focus: [-4.1, 1.35, -7.3], range: 1.2, bokeh: 2.2 }, to: { focus: [-2.45, 1.35, -7.3], range: 1.0, bokeh: 2.2 }, ease: 'out', span: [0, 0.4] },
      act: { tally: [{ at: 0, pose: { head: { pitch: 0.12 } }, breath: 1.4 }] },
      overlays: [
        { at: 'l05', kind: 'tag', who: 'tally-brenn', text: 'TALLY BRENN', sub: '16 · DISTRICT 5', until: 'l06.start' },
        { at: 'l06', kind: 'slate', text: 'RECORD 23-5 · ENTRIES: 5', until: 'end' },
      ],
    },
    {
      id: 's04',
      scene: 'square',
      what: 'Two fingers tap her thigh. Under her breath she corrects the record. Her face does not move.',
      camera: 'Medium, from in front and to her right, across the pen rope: the tapping hand and her face in one frame. A slow creep in.',
      sound: 'Her whisper, close. Each tap lands.',
      lead: 0.15,
      hold: 0.2,
      lines: [
        { id: 'l07', who: 'tally-brenn', text: 'Seventeen. I signed for every one.', delivery: 'whisper', gain: -5, note: 'To herself, flat and exact. Not self-pity: the record is wrong and she knows the number.' },
        { id: 'l08', who: 'narrator', text: 'Twelve extra slips. Each one bought her family grain.', after: 0.25, note: 'Plain. The price, said once.' },
      ],
      cam: {
        from: { pos: [-1.45, 1.18, -9.05], look: [-2.45, 1.1, -7.3], fov: 34 },
        to: { pos: [-1.6, 1.18, -8.8], look: [-2.45, 1.13, -7.3], fov: 32 },
        ease: 'inOut',
      },
      lens: { from: { focus: [-2.45, 1.1, -7.3], range: 0.6, bokeh: 2.4 } },
      act: { tally: [{ at: 'l07.end', over: 0.6, pose: { head: { pitch: 0.2 }, brows: { inner: 0.5, lift: -0.1, furrow: 0.2 } } }] },
      set: { tap: true },
    },
    {
      id: 's05',
      scene: 'square',
      what: 'At the rope behind the pens: Nim, eight, too young to be reaped, holds her mother’s hand. Her other hand taps two fingers on her thigh, in time with her sister.',
      camera: 'At Nim’s eye height, from the empty strip behind the twelves. A slow creep in.',
      sound: 'Margit humming the turbines’ low note under the wind.',
      lead: 0.1,
      hold: 0.2,
      lines: [
        { id: 'l09', who: 'narrator', text: 'Her sister, Nim, eight. Tally swore she’d be at Nim’s first reaping.', note: 'Warmer on the promise: it is what the file is about.' },
      ],
      cues: [{ at: 0.2, sound: 'hum', gain: -15 }],
      cam: {
        from: { pos: [-0.66, 1.2, 9.7], look: [-0.85, 0.95, 12.3], fov: 48 },
        to: { pos: [-0.68, 1.18, 10.05], look: [-0.85, 0.95, 12.3], fov: 46 },
        ease: 'inOut',
      },
      lens: { from: { focus: [-0.6, 0.85, 12.26], range: 1.6, bokeh: 2.2 } },
      set: { nimTap: true },
      overlays: [{ at: 'l09', kind: 'tag', who: 'nim-brenn', text: 'NIM BRENN', sub: "8 · TALLY'S SISTER", until: 'end' }],
    },
    {
      id: 's06',
      scene: 'square',
      what: 'On the stage the escort, up on his toes, reaches into the girls’ ball and draws one slip.',
      camera: 'From the pens, looking up at the stage. Still.',
      sound: 'Slips rustling in glass. The microphone breathing.',
      dur: 2.6,
      lead: 0.15,
      hold: 0.25,
      lines: [{ id: 'l11', who: 'narrator', text: 'Two names from every district. Twenty-four children. One comes home.', speed: 1.08, note: 'The rule, for anyone who has never seen a reaping. Even, unhurried.' }],
      cues: [
        { at: 0.85, sound: 'rustle', gain: -12 },
        { at: 0.0, sound: 'pa-hum', gain: -18 },
      ],
      cam: { from: { pos: [-2.6, 1.7, -12.6], look: [-3.05, 2.75, -18.9], fov: 24 } },
      lens: { from: { focus: [-2.95, 2.9, -18.85], range: 2.5, bokeh: 1.6 } },
      act: {
        tertius: [
          { at: 0.3, over: 0.7, free: ['armR'], pose: { lean: 0.22, armR: { fwd: 1.14, out: -0.15, bend: 0.46, twist: 0.32 }, head: { pitch: 0.38 } } },
          { at: 'l11.end-1.0', over: 0.8, pose: { lean: 0, armR: { fwd: 0.41, out: -0.09, bend: 2.14, twist: 0.3 }, head: { pitch: 0.25 } }, hold: { R: 'slip' } },
        ],
      },
      overlays: [{ at: 0.4, kind: 'tag', who: 'tertius-bloom', text: 'TERTIUS BLOOM', sub: 'CAPITOL ESCORT', until: 'end-0.3' }],
      set: { tertius: 'ball' },
    },
    {
      id: 's07',
      scene: 'square',
      enter: { kind: 'zoom' },
      what: 'At the microphone he unfolds the slip and reads the name, then says it again, softer, as if to her alone.',
      camera: 'Low, from below the stage edge and to one side, the microphone beside his face. Still.',
      sound: 'His voice through the square’s loudspeakers, a slap of echo off the Justice Building.',
      lead: 0.2,
      hold: 0.3,
      lines: [
        { id: 'l12', who: 'tertius-bloom', text: 'Tally Brenn.', fx: 'pa', delivery: 'pa', note: 'Bright, practised.' },
        { id: 'l13', who: 'tertius-bloom', text: 'Tally Brenn.', fx: 'pa', delivery: 'soft', gain: -4, after: 0.4, note: 'The same name, softer: his habit, and the one kindness the microphone allows.' },
      ],
      cam: { from: { pos: [1.9, 2.0, -14.6], look: [0.1, 3.0, -18.3], fov: 30 } },
      lens: { from: { focus: [0, 3.1, -18.3], range: 2.2, bokeh: 1.5 } },
      act: {
        tertius: [
          { at: 0, free: ['armR', 'armL'], pose: { armR: { fwd: 0.38, out: -0.22, bend: 2.12, twist: 0.3 }, armL: { fwd: 0.3, out: 0.05, bend: 0.9, twist: 0 }, head: { pitch: 0.3 } }, hold: { R: 'slip' } },
          { at: 'l12.end', over: 0.45, pose: { head: { pitch: 0.12, yaw: -0.2 } } },
          { at: 'l13.end', over: 0.5, pose: { head: { pitch: 0.42, roll: 0.06 }, brows: { inner: 0.6, lift: -0.1 } } },
        ],
      },
      set: { tertius: 'mic' },
    },
    {
      id: 's08',
      // Her name. The girls round her step away from it; the count stops.
      scene: 'square',
      what: 'Tally. The girls on either side of her step away and turn to look. Her fingers are still. She looks up at the stage.',
      camera: 'Close, from her left this time, a slow push. Let it sit.',
      sound: 'The murmur drops away. One low swell under everything.',
      dur: 3.2,
      lead: 0.7,
      hold: 0.3,
      lines: [{ id: 'l14', who: 'narrator', text: 'Seventeen slips. It only took one.', note: 'Quiet, almost under the swell. A silence before it.' }],
      cues: [{ at: 0.1, sound: 'swell', gain: -8 }],
      cam: {
        from: { pos: [-3.35, 1.5, -8.5], look: [-2.45, 1.44, -7.3], fov: 32 },
        to: { pos: [-3.27, 1.48, -8.4], look: [-2.45, 1.43, -7.3], fov: 30 },
        ease: 'inOut',
      },
      lens: { from: { focus: [-2.45, 1.4, -7.3], range: 0.6, bokeh: 3.2 } },
      act: {
        tally: [
          { at: 0, pose: { head: { pitch: 0.1 }, brows: { inner: 0.9, lift: 0.4, outer: -0.1 } }, breath: 0.6 },
          { at: 0.7, over: 0.9, pose: { head: { pitch: -0.12 }, brows: { inner: 1.0, lift: 0.35, outer: 0 } }, breath: 1.9 },
        ],
      },
      set: {
        crowd: {
          react: [
            { at: -0.4, kind: 'turn-to', target: 'tally', who: 'girls', near: 7 },
            { at: 0.15, kind: 'part', target: 'tally', who: 'girls', r: 1.3 },
          ],
        },
      },
    },
    {
      id: 's09',
      // The boys' ball: the girls' draw (s06) mirrored, from the boys' side of the aisle.
      scene: 'square',
      what: 'The escort crosses to the boys’ ball, reaches in, draws one slip and reads it where he stands.',
      camera: 'From the boys’ pens, looking up at the stage: the girls’ draw mirrored. A slight push.',
      sound: 'Slips rustling in glass. The microphone breathing. His voice through the loudspeakers.',
      lead: 1.2,
      hold: 0.4,
      lines: [
        { id: 'l16', who: 'tertius-bloom', text: 'Davin Strake.', fx: 'pa', delivery: 'pa' },
      ],
      cues: [
        { at: 0.55, sound: 'rustle', gain: -12 },
        { at: 0.0, sound: 'pa-hum', gain: -18 },
      ],
      cam: {
        from: { pos: [2.6, 1.7, -12.6], look: [3.05, 2.75, -18.9], fov: 24 },
        to: { pos: [2.62, 1.71, -12.95], look: [3.05, 2.77, -18.9], fov: 23.5 },
        ease: 'inOut',
      },
      lens: { from: { focus: [2.95, 2.9, -18.85], range: 2.5, bokeh: 1.6 } },
      act: {
        tertius: [
          { at: 0.1, over: 0.6, free: ['armL'], pose: { lean: 0.22, armL: { fwd: 1.14, out: -0.15, bend: 0.46, twist: -0.32 }, head: { pitch: 0.38 } } },
          { at: 'l16.start-0.95', over: 0.75, pose: { lean: 0, armL: { fwd: 0.41, out: -0.09, bend: 2.14, twist: -0.3 }, head: { pitch: 0.25 } }, hold: { L: 'slip' } },
          { at: 'l16.end', over: 0.5, pose: { head: { pitch: 0.12 } } },
        ],
      },
      set: { tertius: 'ballB', crowd: { react: [{ at: 'l16.end', kind: 'hush', who: 'boys' }] } },
    },
    {
      id: 's10',
      // District 5's boy. One shot of him, then the file goes back to Tally.
      scene: 'square',
      what: 'Davin Strake in the front row of the boys’ thirteens: small, in his father’s coat, the sleeves rolled. The boys beside him step away. He breathes too fast.',
      camera: 'Close, from the empty aisle in front of him, a little below his eyes. A slow push.',
      sound: 'Wind. The murmur, held down.',
      lead: 0.15,
      hold: 0.35,
      lines: [{ id: 'l18', who: 'narrator', text: 'Davin, thirteen. His father’s coat, the sleeves rolled four times.', speed: 1.08 }],
      cam: {
        from: { pos: [1.62, 1.28, 1.48], look: [2.45, 1.3, 2.6], fov: 32 },
        to: { pos: [1.7, 1.28, 1.58], look: [2.45, 1.31, 2.6], fov: 30 },
        ease: 'inOut',
      },
      lens: { from: { focus: [2.45, 1.3, 2.6], range: 0.7, bokeh: 2.6 } },
      act: {
        davin: [
          { at: 0, pose: { head: { pitch: -0.16 }, brows: { inner: 1.1, lift: 0.5, outer: -0.1 } }, breath: 2.3 },
          { at: 'l18.end-0.9', over: 0.9, pose: { head: { pitch: -0.04 }, brows: { inner: 0.95, lift: 0.3, outer: 0 } }, breath: 1.7 },
        ],
      },
      overlays: [{ at: 'l18', kind: 'tag', who: 'davin-strake', text: 'DAVIN STRAKE', sub: '13 · DISTRICT 5', until: 'end' }],
      // From the aisle: nobody between the lens and him.
      set: { sight: [2.45, 1.0, 2.6], crowd: { react: [{ at: -0.3, kind: 'part', target: 'davin', who: 'boys', r: 1.2 }] } },
    },
    {
      id: 's11',
      // On the stage. She turns to the boy and rolls his sleeve back up. The archive marks the cut.
      scene: 'square',
      what: 'From behind them on the stage: Tally turns to Davin and rolls his slipping sleeve back up, twice, then faces the square again. The whole district in front of them looks down. Nobody moves.',
      camera: 'From the back of the stage at standing height, over their heads to the square. A slow push.',
      sound: 'Wind. The murmur drops to nothing. The tape skips where the broadcast cut.',
      lead: 0.3,
      hold: 0.5,
      lines: [
        { id: 'l19', who: 'narrator', text: 'Anyone could have volunteered.', note: 'Level. Every family in the square heard the same silence.' },
        { id: 'l20', who: 'narrator', text: 'Nobody moved. Not for either of them.', after: 0.35, note: 'Flat. The district looked at its feet.' },
      ],
      // Seen from behind, the world's -x is the frame's right: Tally (girls' side) stands right of the
      // microphone, Davin left of it, both clear of the buttons on the right edge.
      cam: {
        from: { pos: [-1.2, 3.45, -22.15], look: [3.0, 1.5, -6], fov: 42 },
        to: { pos: [-1.1, 3.3, -21.6], look: [2.6, 1.6, -6], fov: 40 },
        ease: 'inOut',
      },
      lens: { from: { focus: [0, 2.4, -17.4], range: 3.5, bokeh: 1.4, bloom: 0.5, bloomThreshold: 0.88, vignette: 0.6 } },
      act: {
        // Her hands find his cuff (reach lands them on the point) and turn it back up, twice.
        tally: [
          { at: 0, mark: [-0.43, 1.5, -17.4], facing: 0.04, pose: { head: { pitch: 0.12 } }, breath: 1.2 },
          {
            at: 'l19.start+0.1',
            over: 0.8,
            mark: [-0.12, 1.5, -17.4],
            facing: 0.95,
            pose: { lean: 0.08, head: { pitch: 0.35 } },
            do: [
              { g: 'reach', side: 'L', to: [0.2, 2.27, -17.2] },
              { g: 'reach', side: 'R', to: [0.27, 2.2, -17.14] },
            ],
          },
          { at: 'l19.start+1.0', over: 0.35, do: [{ g: 'reach', side: 'L', to: [0.21, 2.31, -17.16] }, { g: 'reach', side: 'R', to: [0.26, 2.17, -17.18] }] },
          { at: 'l19.start+1.4', over: 0.35, do: [{ g: 'reach', side: 'L', to: [0.2, 2.27, -17.2] }, { g: 'reach', side: 'R', to: [0.27, 2.2, -17.14] }] },
          { at: 'l19.start+1.8', over: 0.35, do: [{ g: 'reach', side: 'L', to: [0.21, 2.31, -17.16] }, { g: 'reach', side: 'R', to: [0.26, 2.17, -17.18] }] },
          { at: 'l20.start-0.2', over: 0.9, mark: [-0.43, 1.5, -17.4], facing: 0.04, pose: { lean: 0, head: { pitch: 0.12 } }, do: [{ g: 'reach', side: 'L' }, { g: 'reach', side: 'R' }] },
        ],
        davin: [
          { at: 0, mark: [0.5, 1.5, -17.4], facing: -0.04, pose: { head: { pitch: 0.16 } }, breath: 2.0 },
          { at: 'l19.start+0.2', over: 0.7, facing: -0.45, pose: { head: { pitch: 0.4, yaw: 0.25 } }, do: { g: 'reach', side: 'R', to: [0.24, 2.2, -17.16] } },
          { at: 'l20.start-0.1', over: 0.9, facing: -0.04, pose: { head: { pitch: 0.16, yaw: 0 } }, do: { g: 'reach', side: 'R' }, breath: 1.6 },
          { at: 'l20.end-0.5', over: 0.8, pose: { head: { pitch: 0.3 } } },
        ],
        tertius: [{ at: 0, mark: [2.4, 1.5, -18.7], facing: 0.25 }],
      },
      overlays: [{ at: 'l19.start+0.9', kind: 'slate', text: 'CUT · CONTACT', until: 'l20.start' }],
      glitch: [{ at: 'l19.start+0.85', len: 0.22, amount: 0.45 }],
      set: { crowd: { react: [{ at: 'l20.start', kind: 'look-down', who: ['kids', 'families'] }] } },
    },
    {
      id: 's12',
      scene: 'goodbye',
      enter: { kind: 'whip' },
      what: 'The goodbye room. Margit holds out a brass pump key on a cord. Tally stands with both hands down. Nim stands back by the wall, watching.',
      camera: 'Locked off, wide, from the open side of the room: three people, three clear shapes.',
      sound: 'Room tone. The crowd outside, muffled.',
      lead: 0.12,
      hold: 0.2,
      lines: [
        { id: 'l21', who: 'narrator', text: 'The goodbye room. Her mother held out her father’s pump key.' },
        { id: 'l22', who: 'narrator', text: 'It came home from the reservoir. He didn’t.', after: 0.35, note: 'Slower on "He didn’t." Let it land, no weight added.' },
      ],
      cam: { from: { pos: [-0.55, 1.35, 2.75], look: [0.75, 1.0, -0.5], fov: 58 }, to: { pos: [-0.45, 1.33, 2.45], look: [0.75, 1.0, -0.5], fov: 56 }, ease: 'inOut' },
      lens: { from: { focus: [0.25, 1.2, -0.5], range: 2.5, bokeh: 1.4, bloom: 0.8, bloomThreshold: 0.8, vignette: 0.7 } },
      overlays: [{ at: 0.1, kind: 'slate', text: 'ROOM 2 · PRIVATE' }],
    },
    {
      id: 's13',
      scene: 'goodbye',
      what: 'Side on: Tally on the left, her mother on the right, the key hanging between them in the window light.',
      camera: 'Side on, chest height, a slow push toward the key.',
      sound: 'Room tone. The key’s cord creaks once.',
      lead: 0.15,
      hold: 0.3,
      lines: [{ id: 'l23', who: 'tally-brenn', text: 'I swore I’d never touch it.', delivery: 'flat', note: 'A rule she made at twelve, said like one.' }],
      cam: {
        from: { pos: [-2.26, 1.42, 1.42], look: [0.3, 1.28, -0.5], fov: 50 },
        to: { pos: [-2.0, 1.4, 1.22], look: [0.3, 1.28, -0.5], fov: 48 },
        ease: 'inOut',
      },
      lens: { from: { focus: [0.3, 1.3, -0.5], range: 1.4, bokeh: 2.2, bloom: 0.8, bloomThreshold: 0.8, vignette: 0.7 } },
      // Side on, the window is out of frame: lift it so the two of them never sit in a black screen.
      set: { nim: 'off', lift: 1.5, fill: 0.6 },
    },
    {
      id: 's14',
      scene: 'goodbye',
      what: 'Margit, close. Brows level. She does not lower her hand.',
      camera: 'Locked off, close, over Tally’s shoulder.',
      lead: 0.12,
      hold: 0.3,
      lines: [
        { id: 'l24', who: 'margit-brenn', text: 'I know.', delivery: 'soft', note: 'She has always known. No argument in it.' },
        { id: 'l25', who: 'margit-brenn', text: 'Take it anyway. Bring it home.', delivery: 'tight', after: 0.4, note: 'Plain. "Bring it home" means bring yourself home, and both of them hear it.' },
      ],
      cam: { from: { pos: [-0.95, 1.4, -1.1], look: [0.75, 1.18, -0.05], fov: 42 } },
      lens: { from: { focus: [0.6, 1.5, -0.1], range: 0.8, bokeh: 3 } },
      act: { margit: [{ at: 'l25', over: 0.6, pose: { head: { pitch: 0.12 }, brows: { inner: 0.45, lift: 0 } } }] },
      // Her lines are about the key: the caption sits below it, not over it.
      set: { captionY: 1460 },
    },
    {
      id: 's15',
      // The file's turn, held in silence: she takes the key. The archive logs it as her token.
      scene: 'goodbye',
      what: 'Tally, close, the key hanging in front of her. A long beat. Then she reaches out and closes her hand round it, and holds it to her chest.',
      camera: 'Locked off, close on Tally, the key sharp in the foreground.',
      sound: 'Nothing but breath. A small brass note as her fingers close. The typewriter, once.',
      dur: 4.2,
      turn: true,
      cues: [
        { at: 2.2, sound: 'chime', gain: -6 },
        { at: 2.7, sound: 'typewriter', gain: -18 },
      ],
      cam: { from: { pos: [-0.2, 1.38, 0.9], look: [0.08, 1.25, -0.8], fov: 28 } },
      lens: { from: { focus: [0.03, 1.36, -0.74], range: 0.5, bokeh: 4.5, bloom: 0.8, bloomThreshold: 0.8, vignette: 0.7 } },
      act: {
        tally: [
          { at: 0, pose: { head: { pitch: 0.16, yaw: 0.2, roll: 0.1 }, brows: { inner: 1.15, outer: -0.35, lift: 0.2, furrow: 0.15 } }, breath: 1.7 },
          { at: 1.3, over: 0.9, pose: { armR: { fwd: 0.95, out: 0.12, bend: 0.75 }, head: { pitch: 0.24 } } },
          { at: 2.2, over: 0.2, hold: { R: 'key' } },
          { at: 2.4, over: 1.0, pose: { armR: { fwd: 0.55, out: 0.08, bend: 1.4 }, brows: { inner: 0.7, outer: -0.15, lift: 0, furrow: 0.3 } }, breath: 1.2 },
        ],
        margit: [{ at: 2.2, over: 0.2, hold: { L: null } }, { at: 2.4, over: 1.0, pose: { armL: { fwd: 0.2, out: 0.05, bend: 0.2 } } }],
      },
      overlays: [{ at: 2.7, kind: 'slate', text: 'TOKEN: KEY, BRASS', until: 'end' }],
      set: { nim: 'off' },
    },
    {
      id: 's16',
      scene: 'goodbye',
      what: 'Nim grips Tally’s sleeve and holds her to the promise. Tally crouches to her height, the key in her fist, and gives her something else instead.',
      camera: 'Locked off, side on, low. A slow creep in.',
      lead: 0.2,
      hold: 0.25,
      lines: [
        { id: 'l26', who: 'nim-brenn', text: 'You promised. Four years.', delivery: 'tight', note: 'Holding her to it. Eight years old and not crying yet.' },
        { id: 'l27', who: 'tally-brenn', text: 'When it gets loud, count to sixty.', delivery: 'warm', after: 0.35, note: 'Gentle. The only time her voice warms. She does not answer the promise.' },
        { id: 'l28', who: 'tally-brenn', text: 'Then breathe.', delivery: 'soft', after: 0.3 },
      ],
      cam: {
        from: { pos: [-0.52, 0.9, 1.25], look: [-0.54, 0.85, -0.92], fov: 42 },
        to: { pos: [-0.52, 0.9, 1.1], look: [-0.54, 0.86, -0.92], fov: 40 },
        ease: 'inOut',
      },
      lens: { from: { focus: [-0.5, 1.0, -0.9], range: 0.9, bokeh: 2.6 } },
      act: {
        tally: [
          { at: 0, mark: [0, 0, -0.9], facing: -1.35, free: ['armL'], pose: { crouch: 0.9, head: { pitch: 0.05 }, armL: { fwd: 0.74, out: -0.35, bend: 1.46, twist: 0 }, brows: { inner: 0.6, lift: 0.1 } }, hold: { R: 'key' } },
          { at: 'l26.end', over: 0.6, pose: { head: { pitch: 0.18 }, brows: { inner: 0.9, lift: 0.2 } } },
          { at: 'l27', over: 0.6, pose: { head: { pitch: 0.02 }, brows: { inner: 0.5, lift: 0.15 } } },
        ],
        nim: [
          { at: 0, mark: [-0.75, 0, -0.95], facing: 1.5, free: ['armR'], pose: { armR: { fwd: -0.01, out: -0.26, bend: 1.64, twist: -0.5 }, head: { pitch: -0.1 }, brows: { inner: 1.0, lift: 0.3 } } },
          { at: 'l26.end', over: 0.5, pose: { head: { pitch: -0.18 }, brows: { inner: 1.2, lift: 0.4 } } },
        ],
      },
      set: { margit: 'back' },
    },
    {
      id: 's17',
      scene: 'goodbye',
      what: 'Nim, close and alone in the frame. She heard what her sister did not say.',
      camera: 'Locked off, at Nim’s height, a pace away to her front right: only Nim, head and shoulders to the knee.',
      lead: 0.35,
      hold: 0.6,
      lines: [{ id: 'l29', who: 'nim-brenn', text: 'That’s not a yes.', delivery: 'breaking', note: 'Small. The first crack in her. Nobody answers.' }],
      cam: { from: { pos: [0.22, 1.0, 0.2], look: [-0.75, 0.9, -0.95], fov: 40 } },
      lens: { from: { focus: [-0.75, 1.0, -0.95], range: 0.7, bokeh: 2.6 } },
      act: {
        nim: [
          { at: 0, mark: [-0.75, 0, -0.95], facing: 1.5, pose: { head: { pitch: -0.1, yaw: 0.2 }, brows: { inner: 1.1, lift: 0.35 } } },
          { at: 'l29.end', over: 0.7, pose: { head: { pitch: 0.12, yaw: 0.1 }, brows: { inner: 1.3, lift: 0.45 } }, breath: 2.0 },
        ],
      },
      // Tally is just out of frame to the right, where Nim is looking.
      set: { margit: 'back', tally: 'off' },
    },
    {
      id: 's18',
      scene: 'goodbye',
      what: 'By the door the escort crouches and gives Nim the folded slip with her sister’s name on it. The archive notes it was destroyed.',
      camera: 'Locked off, toward the door.',
      lead: 0.15,
      hold: 1.1,
      lines: [
        { id: 'l30', who: 'tertius-bloom', text: 'Your sister’s slip, darling. Only paper.', delivery: 'soft', speed: 1.15, note: 'Capitol-bright on top, and under it he means it kindly.' },
      ],
      cues: [{ at: 'l30.end-0.3', sound: 'rustle', gain: -20 }],
      cam: { from: { pos: [0.4, 1.05, 1.6], look: [-2.0, 0.85, 0.25], fov: 46 }, to: { pos: [0.3, 1.04, 1.35], look: [-2.0, 0.85, 0.25], fov: 44 }, ease: 'inOut' },
      lens: { from: { focus: [-2.05, 0.9, 0.25], range: 1.4, bokeh: 2 } },
      act: {
        tertius: [
          { at: 0, mark: [-2.45, 0, 0.55], facing: 2.1, free: ['armR'], pose: { crouch: 0.9, head: { pitch: 0.15 }, armR: { fwd: 0.86, out: -0.45, bend: 0.68, twist: -0.01 } }, hold: { R: 'slip' } },
          { at: 'l30.end-0.3', over: 0.3, hold: { R: null } },
        ],
        nim: [
          { at: 0, mark: [-1.75, 0, 0.0], facing: -1.0, pose: { head: { pitch: 0.05 }, brows: { inner: 0.8, lift: 0.2 } } },
          { at: 'l30.end-0.8', over: 0.5, free: ['armR'], pose: { armR: { fwd: 0.5, out: -0.6, bend: 0.96, twist: -0.16 } } },
          { at: 'l30.end-0.3', over: 0.3, hold: { R: 'slip' } },
        ],
      },
      overlays: [{ at: 'l30.end', kind: 'slate', text: 'SLIP 23-5F · DESTROYED', until: 'end' }],
      // The door scene sits in the same dim room: the same lift so the cut does not drop to black.
      set: { margit: 'off', tally: 'off', door: 1, lift: 1.5, fill: 0.6 },
    },
    {
      id: 's19',
      // The train, that evening: a new place, the theme in full. Low, from the children's seats: the
      // mentor standing over them, the car's lamps behind him.
      scene: 'train',
      enter: { kind: 'whip', dir: -1 },
      what: 'The Capitol’s dining car at dusk. Hollis Vale stands in the aisle over the two of them, gloved hand on a seat back, the lamps of the car swaying behind him.',
      camera: 'Low, from the children’s side of the table, looking up at him. A slow push.',
      sound: 'The train at speed: rail joints, the china answering them, a whistle far ahead.',
      lead: 0.35,
      hold: 0.3,
      lines: [
        { id: 'l32', who: 'hollis-vale', text: 'Twelve tributes in six years. None came home.', delivery: 'flat', speed: 1.1, note: 'Dry, a fact he has said before. He watches what it does to them.' },
        { id: 'l33', who: 'hollis-vale', text: 'Any questions?', delivery: 'flat', after: 0.35 },
      ],
      cues: [{ at: 0.05, sound: 'whistle', gain: -22 }],
      cam: {
        from: { pos: [-0.36, 0.98, -0.64], look: [0.66, 1.7, 0.02], fov: 38 },
        to: { pos: [-0.28, 1.0, -0.56], look: [0.66, 1.72, 0.02], fov: 35 },
        ease: 'inOut',
      },
      lens: { from: { focus: [0.64, 1.66, 0.04], range: 1.0, bokeh: 2.4, bloom: 0.95, bloomThreshold: 0.72, vignette: 0.78 } },
      act: { hollis: [{ at: 'l33', over: 0.6, pose: { head: { pitch: 0.3, yaw: 0.1 }, brows: { lift: 0.1, asym: 0.4 } } }] },
      overlays: [
        { at: 0.1, kind: 'slate', text: 'D5 · TRIBUTE TRAIN · CAR 3' },
        { at: 'l32', kind: 'tag', who: 'hollis-vale', text: 'HOLLIS VALE', sub: 'MENTOR · WON THE 16TH GAMES', until: 'end-0.2' },
      ],
    },
    {
      id: 's20',
      scene: 'train',
      what: 'Tally across the table, the untouched feast between them. She looks straight up at him.',
      camera: 'Across the table at her eye height, from Davin’s side. Still.',
      sound: 'Rail joints.',
      lead: 0.3,
      hold: 0.45,
      lines: [{ id: 'l34', who: 'tally-brenn', text: 'Then you’re due one.', note: 'Level, looking straight at him. Not a joke and not a hope: a claim.' }],
      cam: { from: { pos: [0.5, 1.12, -0.6], look: [-0.72, 1.17, -0.93], fov: 34 } },
      lens: { from: { focus: [-0.72, 1.15, -0.93], range: 0.7, bokeh: 3.2 } },
      act: { tally: [{ at: 0, pose: { head: { pitch: -0.26, yaw: -0.6 }, brows: { inner: 0.2, lift: -0.15, furrow: 0.25 } } }] },
    },
    {
      id: 's21',
      scene: 'train',
      what: 'Davin across the table, from Tally’s side. He looks down at the sleeves she rolled for him.',
      camera: 'From Tally’s side of the table, close on Davin. Still, then a creep in.',
      sound: 'Rail joints. A cup rattles in its saucer.',
      lead: 0.2,
      hold: 0.35,
      lines: [
        { id: 'l35', who: 'hollis-vale', text: 'Whose coat?', delivery: 'soft' },
        { id: 'l36', who: 'davin-strake', text: 'My dad’s. He said I’d grow into it.', delivery: 'soft', after: 0.3, note: 'Proud of it, and only just holding.' },
        { id: 'l37', who: 'tally-brenn', text: 'Four rolls. You’ve got time.', delivery: 'warm', after: 0.35, note: 'Kind, certain. She is telling him he will live long enough to grow.' },
      ],
      cam: {
        from: { pos: [-0.42, 1.14, -0.44], look: [0.72, 1.12, -0.93], fov: 36 },
        to: { pos: [-0.34, 1.14, -0.47], look: [0.72, 1.12, -0.93], fov: 35 },
        ease: 'inOut',
        span: [0.3, 1],
      },
      lens: { from: { focus: [0.72, 1.1, -0.93], range: 0.8, bokeh: 3 } },
      act: {
        davin: [
          { at: 0, pose: { head: { pitch: -0.4, yaw: 0.9 } } },
          { at: 'l36.start-0.2', over: 0.6, free: ['armR'], pose: { head: { pitch: 0.4, yaw: 0 }, armR: { fwd: 0.8, out: 0.1, bend: 1.35, twist: 0.3 } } },
          { at: 'l37', over: 0.7, pose: { head: { pitch: 0.05 }, armR: { fwd: 0.55, out: 0.05, bend: 1.0, twist: 0.2 }, brows: { inner: 0.45, lift: 0.3 } }, breath: 1.2 },
        ],
      },
    },
    {
      id: 's22',
      scene: 'train',
      what: 'Hollis has taken the seat beside Davin, across from Tally. Forearms on the cloth. He looks at her the way you look at someone you owe.',
      camera: 'Close on Hollis from Tally’s side of the table. A slow push.',
      sound: 'Rail joints. The lamp’s chain ticking against its shade.',
      lead: 0.25,
      hold: 0.4,
      lines: [
        { id: 'l38', who: 'hollis-vale', text: 'Your mother nursed me after my Games.', delivery: 'soft', note: 'Not sentimental: a debt stated.' },
        { id: 'l39', who: 'hollis-vale', text: 'So. Can you swim?', after: 0.45, note: 'A mentor’s question, practical. He already suspects the answer.' },
      ],
      cam: {
        from: { pos: [-0.56, 1.18, -0.18], look: [0.71, 1.25, -0.53], fov: 38 },
        to: { pos: [-0.44, 1.19, -0.22], look: [0.71, 1.25, -0.53], fov: 36 },
        ease: 'inOut',
      },
      lens: { from: { focus: [0.71, 1.25, -0.5], range: 0.8, bokeh: 3 } },
      act: { hollis: [{ at: 'l39', over: 0.6, pose: { lean: 0.22, head: { pitch: 0.02 }, brows: { lift: 0.05, asym: 0.4 } } }] },
      set: { hollis: 'seat' },
    },
    {
      id: 's23',
      scene: 'train',
      what: 'Tally, close, the dark water of the reservoir going past behind her. She answers, then turns to the window and watches it.',
      camera: 'Close on Tally from the aisle, the window behind her. Still.',
      sound: 'Rail joints. A floodlight passes; its hum swells and goes.',
      lead: 0.45,
      hold: 1.0,
      lines: [{ id: 'l40', who: 'tally-brenn', text: 'My father could.', delivery: 'tight', note: 'Barely more than breath, and steady. Then nothing.' }],
      cam: { from: { pos: [0.3, 1.18, 0.06], look: [-0.74, 1.13, -0.98], fov: 32 } },
      lens: { from: { focus: [-0.72, 1.15, -0.93], range: 0.7, bokeh: 3.4 } },
      act: {
        tally: [
          { at: 0, pose: { head: { pitch: 0.05, yaw: -0.3 }, brows: { inner: 0.9, lift: 0.2 } }, breath: 1.4 },
          { at: 'l40.end+0.25', over: 1.2, pose: { head: { pitch: 0.08, yaw: 0.85 }, brows: { inner: 1.1, lift: 0.3, outer: -0.2 } }, breath: 1.8 },
        ],
      },
      set: { hollis: 'seat' },
    },
    {
      id: 's24',
      scene: 'square',
      enter: { kind: 'glitch' },
      what: 'Back to the square, the morning of the reaping. The back row, through the fog. A figure in a long ash coat, hood up, knots a thread without looking at it. Then it turns away.',
      camera: 'One slow push in. The figure stays off centre.',
      sound: 'Wind. One low note of the archive motif. Two steps on gravel as it turns. The tape tears.',
      dur: 3.9,
      cues: [
        { at: 0.3, sound: 'motif-low', gain: -10 },
        { at: 2.15, sound: 'step-gravel', gain: -22, pan: 0.3 },
        { at: 2.6, sound: 'step-gravel', gain: -24, pan: 0.3 },
        { at: 'end-0.45', sound: 'static', gain: -9 },
      ],
      cam: {
        from: { pos: [-6.4, 1.72, 10.6], look: [-7.2, 1.3, 16.6], fov: 30 },
        // Aimed so the push ends with the figure right of centre (about 62% across), never central, and
        // what it holds clear of the player's buttons down the right edge.
        to: { pos: [-6.6, 1.7, 12.4], look: [-7.48, 1.3, 16.6], fov: 26 },
        ease: 'inOut',
      },
      lens: { from: { focus: [-7.6, 1.5, 16.6], range: 2.0, bokeh: 2.2 } },
      act: { archivist: [{ at: 1.85, over: 1.1, facing: Math.PI + 1.9, pose: { head: { pitch: 0.1 } } }] },
      overlays: [{ at: 0.2, kind: 'slate', text: 'D5 · SQUARE · CAM 1 · 09:58' }],
      set: { sight: [-7.6, 1.6, 16.6], captionY: 1440 },
      glitch: [{ at: 'end-0.45', len: 0.5, amount: 0.9 }],
    },
    {
      id: 's25',
      scene: 'end',
      enter: { kind: 'redact' },
      what: 'The file card again, stamped. The question, then where the file continues.',
      camera: 'Flat, on the archive desk.',
      sound: 'The archive motif resolves. A typewriter types the question.',
      lead: 0.35,
      hold: 1.6,
      lines: [{ id: 'l41', who: 'narrator', text: 'Who was standing in the back row?', note: 'Quiet. Not a cliffhanger voice: a clerk who has noticed something.' }],
      cues: [
        { at: 0, sound: 'motif', gain: -6 },
        { at: 0.35, sound: 'typewriter', gain: -12 },
      ],
    },
  ],
};
