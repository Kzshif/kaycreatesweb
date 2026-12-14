// #001 · Game 23 · File 1 · The Count · UNAIRED
// District 5, reaping day of the 23rd Hunger Games. Tally Brenn counts to keep the fear down; her
// name stops the count. In the goodbye room her mother holds out the pump key Tally swore she would
// never touch. She takes it, and leaves her little sister the count. At the back of the square stands
// someone nobody in District 5 can name.
//
// v2: told by the narrator, so a viewer who has never seen a Hunger Games film can follow it from the
// first second. The people speak only the lines that matter. Name tags the first time someone matters.
// The goodbye room and the train step are restaged so no two people tangle on screen (stagecheck).
//
// v5: two tributes are reaped, as in every district: after Tally the escort draws the boys' ball, and
// Davin Strake, 13, joins her on the stage. The file stays Tally's. The narration says more: how many
// times her name was in the ball and why, the promise she made Nim, and the mentor's record.
//
// Camera language for this file: lateral dollies along the rows, a locked-off goodbye room, one
// push-in on the back row (seasons.md).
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
  ],
  publish: {
    titles: ["The 23rd Hunger Games Reaping They Never Aired (Fan-Made)", "The Hunger Games Reaping Nobody Saw | Part 1 (Fan-Made)", "She Swore She'd Never Touch It | Hunger Games (Fan-Made)"],
    blurb:
      'District 5, reaping day of the 23rd Hunger Games. Tally Brenn counts under her breath to keep the fear down, until a name stops the count. Then the boys\' ball: Davin Strake, thirteen. In the goodbye room her mother holds out the one thing Tally swore she would never touch.',
    hashtags: ['#HungerGames', '#FanMade', '#TheUnairedGames'],
    pinned: "District 5 reaped Tally Brenn, 16, and Davin Strake, 13. Would you have volunteered for either of them? And who was standing in the back row of the square? Watch their hands in the last shot.",
  },
  cast: ['tally-brenn', 'davin-strake', 'margit-brenn', 'nim-brenn@8', 'tertius-bloom', 'hollis-vale', 'archivist'],
  continuity: [{ who: 'tally-brenn', kit: 'key', from: 's19', note: 'She takes the key in the goodbye room (s12) and holds it; on the platform she wears it on its cord, and from then on.' }],
  // v4: no padding. The narration carries the file from the first frame to the last; the one held
  // silence is the turn (s12), where she takes the key. (v2 held every shot 0.7 s past its lines and
  // the file sat silent for 36 of its 79 seconds: it read as paused.)
  shots: [
    {
      id: 's01',
      scene: 'card',
      what: 'The file card lands: THE 23RD HUNGER GAMES, File 1 of 10. The bar over the tribute burns away: TALLY BRENN, 16. UNAIRED is stamped between the two lines.',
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
      what: 'District 5 at dawn: turbines on the ridge, fog lying in the square, the pens of children facing the stage.',
      camera: 'High and wide over the stage; a slow lateral drift left.',
      sound: 'Wind, the turbines’ low hum, a murmur held down.',
      dur: 2.6,
      lead: 0.15,
      hold: 0.2,
      lines: [
        { id: 'l03', who: 'narrator', text: 'District Five. Reaping day.' },
        { id: 'l30', who: 'narrator', text: 'Watch the back row.', after: 0.25, note: 'Leaning in. The figure is in this very shot, on the right third: the rewatch starts here.' },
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
    },
    {
      id: 's03',
      scene: 'square',
      what: 'Along the front row of the sixteens, face after face, to Tally at the aisle end.',
      camera: 'Lateral dolly at eye height along the row, left to right, settling on Tally.',
      sound: 'Wind. The murmur.',
      lead: 0.1,
      hold: 0.15,
      lines: [
        { id: 'l04', who: 'narrator', text: 'Tally Brenn was sixteen.' },
        { id: 'l32', who: 'narrator', text: 'Her name was in the ball seventeen times.', after: 0.2, note: 'Plain arithmetic. Five for her age, twelve more for three rations a year since her father died.' },
        { id: 'l39', who: 'narrator', text: 'Extra slips, traded for grain.', after: 0.15 },
        { id: 'l05', who: 'narrator', text: 'When she was scared, she counted.', after: 0.25 },
      ],
      // The dolly passes the row in the first third of the shot and finds Tally on 'sixteen'; it holds on
      // her for the rest, and her name tag goes up once she is there. (Over the whole shot she only came
      // into the frame at its very end, and her tag sat over a stranger's face.)
      cam: {
        from: { pos: [-5.0, 1.42, -8.3], look: [-4.1, 1.32, -7.3], fov: 36 },
        to: { pos: [-3.2, 1.42, -8.4], look: [-2.45, 1.36, -7.3], fov: 34 },
        ease: 'out',
        span: [0, 0.3],
      },
      lens: { from: { focus: [-4.1, 1.35, -7.3], range: 1.2, bokeh: 2.2 }, to: { focus: [-2.45, 1.35, -7.3], range: 1.0, bokeh: 2.2 }, ease: 'out', span: [0, 0.3] },
      act: { tally: [{ at: 0, pose: { head: { pitch: 0.12 } }, breath: 1.4 }] },
      overlays: [{ at: 'l32', kind: 'tag', who: 'tally-brenn', text: 'TALLY BRENN', sub: '16 · DISTRICT 5', until: 'end' }],
    },
    {
      id: 's04',
      scene: 'square',
      what: 'Two fingers tap her thigh on every number, her face tipped forward as if listening for a machine.',
      camera: 'Medium, from in front and to her right, across the pen rope: the tapping hand and her face in one frame. A slow creep in.',
      sound: 'Her count. Each tap lands on a number.',
      lead: 0.1,
      hold: 0.15,
      lines: [
        { id: 'l06', who: 'tally-brenn', text: 'Forty-one.', gain: -8, note: 'Under her breath. Even, like a metronome. The only sign of fear is that she has not stopped.' },
        { id: 'l07', who: 'tally-brenn', text: 'Forty-two.', gain: -8, after: 0.38 },
      ],
      cam: {
        from: { pos: [-1.45, 1.18, -9.05], look: [-2.45, 1.1, -7.3], fov: 34 },
        to: { pos: [-1.55, 1.18, -8.85], look: [-2.45, 1.12, -7.3], fov: 33 },
        ease: 'inOut',
      },
      lens: { from: { focus: [-2.45, 1.1, -7.3], range: 0.6, bokeh: 2.4 } },
      set: { tap: true },
    },
    {
      id: 's05',
      scene: 'square',
      what: 'At the rope behind the pens: Nim, eight, too young to be reaped, holds her mother’s hand. Her other hand taps two fingers on her thigh. She is counting too.',
      camera: 'At Nim’s eye height, from the empty strip behind the twelves. A slow creep in.',
      sound: 'Margit humming the turbines’ low note under the wind.',
      lead: 0.1,
      hold: 0.2,
      lines: [
        { id: 'l09', who: 'narrator', text: 'Her sister Nim, eight, counted with her.' },
        { id: 'l33', who: 'narrator', text: 'Nim’s first reaping was four years away.', after: 0.25, note: 'Warmer. This is what she stands to lose.' },
        { id: 'l40', who: 'narrator', text: 'Tally had promised to be there.', after: 0.15 },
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
      hold: 0.2,
      lines: [{ id: 'l11', who: 'narrator', text: 'On the stage, the escort reached into the girls’ ball.' }],
      cues: [
        { at: 0.85, sound: 'rustle', gain: -12 },
        { at: 0.0, sound: 'pa-hum', gain: -18 },
      ],
      cam: { from: { pos: [-2.6, 1.7, -12.6], look: [-3.05, 2.75, -18.9], fov: 24 } },
      lens: { from: { focus: [-2.95, 2.9, -18.85], range: 2.5, bokeh: 1.6 } },
      act: {
        tertius: [
          { at: 0.3, over: 0.7, free: ['armR'], pose: { lean: 0.22, armR: { fwd: 1.14, out: -0.15, bend: 0.46, twist: 0.32 }, head: { pitch: 0.38 } } },
          { at: 1.6, over: 0.8, pose: { lean: 0, armR: { fwd: 0.41, out: -0.09, bend: 2.14, twist: 0.3 }, head: { pitch: 0.25 } }, hold: { R: 'slip' } },
        ],
      },
      set: { tertius: 'ball' },
    },
    {
      id: 's07',
      scene: 'square',
      enter: { kind: 'zoom' },
      what: 'At the microphone he unfolds the slip and reads the name.',
      camera: 'Low, from below the stage edge and to one side, the microphone beside his face. Still.',
      sound: 'His voice through the square’s loudspeakers, a slap of echo off the Justice Building.',
      lead: 0.2,
      hold: 0.3,
      lines: [{ id: 'l12', who: 'tertius-bloom', text: 'Tally Brenn.', fx: 'pa', note: 'Bright, practised. A catch at the end of it.' }],
      cam: { from: { pos: [1.9, 2.0, -14.6], look: [0.1, 3.0, -18.3], fov: 30 } },
      lens: { from: { focus: [0, 3.1, -18.3], range: 2.2, bokeh: 1.5 } },
      act: {
        tertius: [
          { at: 0, free: ['armR', 'armL'], pose: { armR: { fwd: 0.38, out: -0.22, bend: 2.12, twist: 0.3 }, armL: { fwd: 0.3, out: 0.05, bend: 0.9, twist: 0 }, head: { pitch: 0.3 } }, hold: { R: 'slip' } },
          { at: 'l12.end', over: 0.5, pose: { head: { pitch: 0.42, roll: 0.06 }, brows: { inner: 0.6, lift: -0.1 } } },
        ],
      },
      set: { tertius: 'mic' },
    },
    {
      id: 's08',
      // Her name. The count stops; a beat of it, then the narrator.
      scene: 'square',
      what: 'Tally. The count has stopped. Her fingers are still. She looks up at the stage.',
      camera: 'Close, from her left this time, a slow push. Let it sit.',
      sound: 'The murmur drops away. One low swell under everything.',
      dur: 3.0,
      lead: 0.6,
      hold: 0.2,
      lines: [{ id: 'l13', who: 'narrator', text: 'The count stopped.', note: 'Almost under the swell. A short silence before it.' }],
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
          { at: 0.6, over: 0.9, pose: { head: { pitch: -0.12 }, brows: { inner: 1.0, lift: 0.35, outer: 0 } }, breath: 1.9 },
        ],
      },
    },
    {
      id: 's09',
      // The boys' ball: the girls' draw (s06) mirrored, from the boys' side of the aisle.
      scene: 'square',
      what: 'The escort crosses to the boys’ ball, reaches in, draws one slip and reads it where he stands.',
      camera: 'From the boys’ pens, looking up at the stage: the girls’ draw mirrored. A slight push.',
      sound: 'Slips rustling in glass. The microphone breathing. His voice through the loudspeakers.',
      lead: 0.15,
      hold: 0.35,
      lines: [
        { id: 'l34', who: 'narrator', text: 'Then the boys’ ball.' },
        { id: 'l35', who: 'tertius-bloom', text: 'Davin Strake.', fx: 'pa', after: 0.7, note: 'The same bright voice. No catch this time.' },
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
          { at: 'l35.start-0.95', over: 0.75, pose: { lean: 0, armL: { fwd: 0.41, out: -0.09, bend: 2.14, twist: -0.3 }, head: { pitch: 0.25 } }, hold: { L: 'slip' } },
          { at: 'l35.end', over: 0.5, pose: { head: { pitch: 0.12 } } },
        ],
      },
      set: { tertius: 'ballB' },
    },
    {
      id: 's10',
      // District 5's boy. One shot of him, then the file goes back to Tally.
      scene: 'square',
      what: 'Davin Strake in the front row of the boys’ thirteens: small, in his father’s coat, the sleeves rolled. He looks up at the stage and breathes too fast.',
      camera: 'Close, from the empty aisle in front of him, a little below his eyes. A slow push.',
      sound: 'Wind. The murmur, held down.',
      lead: 0.15,
      hold: 0.3,
      lines: [
        { id: 'l36', who: 'narrator', text: 'Davin was thirteen, in his father’s coat.' },
        { id: 'l41', who: 'narrator', text: 'He’d rolled the sleeves four times.', after: 0.2 },
      ],
      cam: {
        from: { pos: [1.62, 1.28, 1.48], look: [2.45, 1.3, 2.6], fov: 32 },
        to: { pos: [1.7, 1.28, 1.58], look: [2.45, 1.31, 2.6], fov: 30 },
        ease: 'inOut',
      },
      lens: { from: { focus: [2.45, 1.3, 2.6], range: 0.7, bokeh: 2.6 } },
      act: {
        davin: [
          { at: 0, pose: { head: { pitch: -0.16 }, brows: { inner: 1.1, lift: 0.5, outer: -0.1 } }, breath: 2.3 },
          { at: 'l41.end-0.9', over: 0.9, pose: { head: { pitch: -0.04 }, brows: { inner: 0.95, lift: 0.3, outer: 0 } }, breath: 1.7 },
        ],
      },
      overlays: [{ at: 'l36', kind: 'tag', who: 'davin-strake', text: 'DAVIN STRAKE', sub: '13 · DISTRICT 5', until: 'end' }],
      // From the aisle: nobody between the lens and him.
      set: { sight: [2.45, 1.0, 2.6] },
    },
    {
      id: 's11',
      // The two of them on the stage, from behind: the whole district in front of them, and nobody moves.
      scene: 'square',
      what: 'From behind them on the stage: Tally and Davin side by side at the front edge, the microphone between them, the whole square of children and families facing them in the fog. Nobody moves.',
      camera: 'From the back of the stage at standing height, over their heads to the square. A slow push.',
      sound: 'Wind. The murmur drops to nothing.',
      lead: 0.3,
      hold: 0.45,
      lines: [{ id: 'l31', who: 'narrator', text: 'Nobody volunteered. Not for either of them.', note: 'Flat. The district looked at its feet.' }],
      // Seen from behind, the world's -x is the frame's right: Tally (girls' side) stands right of the
      // microphone, Davin left of it, both clear of the buttons on the right edge. The lens sits a little
      // to the girls' side so neither of them lines up with a Peacekeeper in the line below the stage.
      // The escort has stepped back out of the frame and Hollis's chair is behind the lens.
      cam: {
        from: { pos: [-1.2, 3.45, -22.15], look: [3.0, 1.5, -6], fov: 42 },
        to: { pos: [-1.18, 3.42, -21.85], look: [3.0, 1.5, -6], fov: 41 },
        ease: 'inOut',
      },
      lens: { from: { focus: [0, 2.4, -17.4], range: 3.5, bokeh: 1.4, bloom: 0.5, bloomThreshold: 0.88, vignette: 0.6 } },
      act: {
        tally: [{ at: 0, mark: [-0.43, 1.5, -17.4], facing: 0.04, pose: { head: { pitch: 0.12 } }, breath: 1.2 }],
        davin: [
          { at: 0, mark: [0.5, 1.5, -17.4], facing: -0.04, pose: { head: { pitch: 0.16 } }, breath: 2.0 },
          { at: 'l31.end-0.5', over: 0.8, pose: { head: { pitch: 0.3 } } },
        ],
        tertius: [{ at: 0, mark: [2.4, 1.5, -18.7], facing: 0.25 }],
      },
    },
    {
      id: 's12',
      scene: 'goodbye',
      enter: { kind: 'whip' },
      what: 'The goodbye room. Margit holds out a brass pump key on a cord. Tally stands with both hands down. Nim stands back by the wall, watching.',
      camera: 'Locked off, wide, from the open side of the room: three people, three clear shapes.',
      sound: 'Room tone. The crowd outside, muffled.',
      lead: 0.12,
      hold: 0.15,
      lines: [{ id: 'l14', who: 'narrator', text: 'In the goodbye room, her mother held out her father’s pump key.' }],
      // A step further back on the open side and turned a touch right: Tally at the left, Margit in the
      // middle, Nim by the wall at about three-quarters across, clear of the buttons on the right edge.
      cam: { from: { pos: [-0.55, 1.35, 2.75], look: [0.75, 1.0, -0.5], fov: 58 } },
      lens: { from: { focus: [0.25, 1.2, -0.5], range: 2.5, bokeh: 1.4, bloom: 0.8, bloomThreshold: 0.8, vignette: 0.7 } },
      overlays: [{ at: 0.1, kind: 'slate', text: 'JUSTICE BUILDING · ROOM 2' }],
    },
    {
      id: 's13',
      scene: 'goodbye',
      what: 'Side on: Tally on the left, her mother on the right, the key hanging between them in the window light.',
      camera: 'Side on, chest height, a slow push toward the key.',
      sound: 'Room tone. The key’s cord creaks once.',
      lead: 0.1,
      hold: 0.25,
      lines: [
        { id: 'l15', who: 'narrator', text: 'He drowned at the reservoir when Tally was twelve.' },
        { id: 'l16', who: 'tally-brenn', text: 'I said I’d never touch it.', after: 0.35, note: 'Flat. A rule she made at twelve.' },
      ],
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
      hold: 0.25,
      lines: [
        { id: 'l17', who: 'margit-brenn', text: 'Then don’t use it.', note: 'Plain. No pleading.' },
        { id: 'l18', who: 'margit-brenn', text: 'Carry it.', after: 0.4 },
      ],
      // From behind Tally's right shoulder: Margit's face in the middle, the key hanging below it, and
      // Tally's head a soft edge on the left. Straight from behind, the key sat beside Tally's head under
      // the buttons and the window bars striped the back of her head.
      cam: { from: { pos: [-0.95, 1.4, -1.1], look: [0.75, 1.18, -0.05], fov: 42 } },
      lens: { from: { focus: [0.6, 1.5, -0.1], range: 0.8, bokeh: 3 } },
      act: { margit: [{ at: 'l18', over: 0.6, pose: { head: { pitch: 0.12 }, brows: { inner: 0.35, lift: 0 } } }] },
      // Her lines are about the key: the caption sits below it, not over it.
      set: { captionY: 1460 },
    },
    {
      id: 's15',
      // The file's one held silence: the beat before she takes the key.
      scene: 'goodbye',
      what: 'Tally, close, the key hanging in front of her. A long beat. Then she reaches out and closes her hand round it.',
      camera: 'Locked off, close on Tally, the key sharp in the foreground.',
      sound: 'Nothing but breath. A small brass note as her fingers close.',
      dur: 4.0,
      lead: 2.6,
      hold: 0.3,
      turn: true,
      lines: [{ id: 'l19', who: 'narrator', text: 'She took it.', note: 'Quiet. After the brass note, not on it.' }],
      cues: [{ at: 2.3, sound: 'chime', gain: -6 }],
      cam: { from: { pos: [-0.2, 1.38, 0.9], look: [0.08, 1.25, -0.8], fov: 28 } },
      lens: { from: { focus: [0.03, 1.36, -0.74], range: 0.5, bokeh: 4.5, bloom: 0.8, bloomThreshold: 0.8, vignette: 0.7 } },
      act: {
        tally: [
          { at: 0, pose: { head: { pitch: 0.16, yaw: 0.2, roll: 0.1 }, brows: { inner: 1.15, outer: -0.35, lift: 0.2, furrow: 0.15 } }, breath: 1.7 },
          { at: 1.4, over: 0.9, pose: { armR: { fwd: 0.95, out: 0.12, bend: 0.75 }, head: { pitch: 0.24 } } },
          { at: 2.3, over: 0.2, hold: { R: 'key' } },
          { at: 2.5, over: 1.0, pose: { armR: { fwd: 0.55, out: 0.08, bend: 1.4 }, brows: { inner: 0.7, outer: -0.15, lift: 0, furrow: 0.3 } }, breath: 1.2 },
        ],
        margit: [{ at: 2.3, over: 0.2, hold: { L: null } }, { at: 2.5, over: 1.0, pose: { armL: { fwd: 0.2, out: 0.05, bend: 0.2 } } }],
      },
      set: { nim: 'off' },
    },
    {
      id: 's16',
      scene: 'goodbye',
      what: 'Nim grips Tally’s sleeve. Tally crouches to her height.',
      camera: 'Locked off, side on, low.',
      lead: 0.25,
      hold: 0.2,
      lines: [{ id: 'l20', who: 'tally-brenn', text: 'Count to sixty. Then breathe.', note: 'Gentle. The only time her voice warms.' }],
      cam: { from: { pos: [-0.52, 0.9, 1.25], look: [-0.54, 0.85, -0.92], fov: 42 } },
      lens: { from: { focus: [-0.5, 1.0, -0.9], range: 0.9, bokeh: 2.6 } },
      act: {
        tally: [{ at: 0, mark: [0, 0, -0.9], facing: -1.35, free: ['armL'], pose: { crouch: 0.9, head: { pitch: 0.05 }, armL: { fwd: 0.74, out: -0.35, bend: 1.46, twist: 0 }, brows: { inner: 0.6, lift: 0.1 } }, hold: { R: 'key' } }],
        nim: [{ at: 0, mark: [-0.75, 0, -0.95], facing: 1.5, free: ['armR'], pose: { armR: { fwd: -0.01, out: -0.26, bend: 1.64, twist: -0.5 }, head: { pitch: -0.1 }, brows: { inner: 1.0, lift: 0.3 } } }],
      },
      set: { margit: 'back' },
    },
    {
      id: 's17',
      // Nim takes up the count.
      scene: 'goodbye',
      what: 'Nim, close and alone in the frame, starts counting.',
      camera: 'Locked off, at Nim’s height, a pace away to her front right: only Nim, head and shoulders to the knee.',
      lead: 0.2,
      hold: -0.25,
      lines: [
        { id: 'l21', who: 'nim-brenn', text: 'One.', note: 'Small and clear. Doing it right.' },
        { id: 'l22', who: 'nim-brenn', text: 'Two.', after: 0.45 },
        { id: 'l23', who: 'nim-brenn', text: 'Three.', after: 0.45 },
      ],
      cam: { from: { pos: [0.22, 1.0, 0.2], look: [-0.75, 0.9, -0.95], fov: 40 } },
      lens: { from: { focus: [-0.75, 1.0, -0.95], range: 0.7, bokeh: 2.6 } },
      act: {
        nim: [{ at: 0, mark: [-0.75, 0, -0.95], facing: 1.5, pose: { head: { pitch: -0.1, yaw: 0.2 }, brows: { inner: 0.5, lift: 0.1 } } }],
      },
      // Tally is just out of frame to the right, where Nim is looking.
      set: { margit: 'back', tally: 'off' },
    },
    {
      id: 's18',
      scene: 'goodbye',
      what: 'By the door the escort crouches and gives Nim the folded slip with her sister’s name on it.',
      camera: 'Locked off, toward the door.',
      lead: 0.12,
      hold: 0.2,
      lines: [{ id: 'l24', who: 'narrator', text: 'The escort left Nim the slip with her sister’s name on it.' }],
      cam: { from: { pos: [0.4, 1.05, 1.6], look: [-2.0, 0.85, 0.25], fov: 46 } },
      lens: { from: { focus: [-2.05, 0.9, 0.25], range: 1.4, bokeh: 2 } },
      act: {
        tertius: [
          { at: 0, mark: [-2.45, 0, 0.55], facing: 2.1, free: ['armR'], pose: { crouch: 0.9, head: { pitch: 0.15 }, armR: { fwd: 0.86, out: -0.45, bend: 0.68, twist: -0.01 } }, hold: { R: 'slip' } },
          { at: 'l24.end-0.6', over: 0.3, hold: { R: null } },
        ],
        nim: [
          { at: 0, mark: [-1.75, 0, 0.0], facing: -1.0, pose: { head: { pitch: 0.05 }, brows: { inner: 0.8, lift: 0.2 } } },
          { at: 'l24.end-1.1', over: 0.5, free: ['armR'], pose: { armR: { fwd: 0.5, out: -0.6, bend: 0.96, twist: -0.16 } } },
          { at: 'l24.end-0.6', over: 0.3, hold: { R: 'slip' } },
        ],
      },
      // The door scene sits in the same dim room as s10: same lift so the cut does not drop to black.
      set: { margit: 'off', tally: 'off', door: 1, lift: 1.5, fill: 0.6 },
    },
    {
      id: 's19',
      // The train step.
      scene: 'platform',
      enter: { kind: 'whip', dir: -1 },
      what: 'The train step, side on. Hollis Vale in the doorway, one gloved hand on the rail, holds the other out to her. Tally looks back once, then takes it.',
      camera: 'From the platform, in front of the door and to its left: Hollis lit in the doorway on the left of frame, Tally on the right, apart, so only their hands meet. A slow drift in.',
      sound: 'Steam, the engine idling, a whistle far down the line. Her two steps on the stone.',
      lead: 0.15,
      hold: 0.5,
      lines: [
        { id: 'l26', who: 'narrator', text: 'Her mentor, Hollis Vale, had trained twelve tributes in six years.' },
        { id: 'l38', who: 'narrator', text: 'None of them came home.', after: 0.3, note: 'Level. Then she takes his hand anyway.' },
      ],
      cues: [
        { at: 0, sound: 'steam', gain: -11 },
        { at: 'l38.end+0.1', sound: 'whistle', gain: -16 },
        { at: 'l38.end-0.4', sound: 'step-stone', gain: -17, pan: -0.15 },
        { at: 'l38.end+0.05', sound: 'step-stone', gain: -15, pan: -0.1 },
      ],
      cam: {
        from: { pos: [-0.35, 1.38, 3.1], look: [0.35, 1.44, -0.1], fov: 50 },
        to: { pos: [-0.3, 1.38, 2.9], look: [0.35, 1.44, -0.1], fov: 49 },
        ease: 'linear',
      },
      lens: { from: { focus: [0.4, 1.4, 0.1], range: 2.4, bokeh: 1.5 } },
      act: {
        tally: [
          { at: 0, mark: [1.08, 0, 0.86], facing: -2.46, pose: { head: { yaw: -1.1, pitch: 0.05 }, brows: { inner: 0.8, lift: 0.1 } } },
          { at: 'l26.start+1.2', over: 0.8, pose: { head: { yaw: 0, pitch: -0.1 } } },
          { at: 'l38.end-0.5', over: 0.9, mark: [0.8, 0, 0.42], pose: { lean: 0.05, head: { pitch: -0.15 } } },
          { at: 'l38.end-0.3', over: 0.8, free: ['armR'], pose: { armR: { fwd: 1.56, out: 0, bend: 1.06, twist: -0.09 } } },
        ],
        hollis: [{ at: 0, mark: [0.05, 0.32, -0.26] }],
      },
      overlays: [
        { at: 0.1, kind: 'slate', text: 'D5 · RAIL PLATFORM · CAM 4' },
        { at: 'l26', kind: 'tag', who: 'hollis-vale', text: 'HOLLIS VALE', sub: 'MENTOR · WON THE 16TH GAMES', until: 'end-0.2' },
      ],
    },
    {
      id: 's20',
      scene: 'square',
      enter: { kind: 'glitch' },
      what: 'The back row of the square, through the fog. A figure in a long ash coat, hood up, knots a thread without looking at it. Then it turns away.',
      camera: 'One slow push in. The figure stays off centre.',
      sound: 'Wind. One low note of the archive motif. Two steps on gravel as it turns. The tape tears.',
      lead: 0.3,
      hold: 1.1,
      lines: [{ id: 'l27', who: 'narrator', text: 'And in the back row stood someone nobody could name.', note: 'Slower. Let "nobody could name" sit.' }],
      cues: [
        { at: 0.3, sound: 'motif-low', gain: -10 },
        { at: 'l27.end+0.35', sound: 'step-gravel', gain: -22, pan: 0.3 },
        { at: 'l27.end+0.8', sound: 'step-gravel', gain: -24, pan: 0.3 },
        { at: 'end-0.45', sound: 'static', gain: -9 },
      ],
      cam: {
        from: { pos: [-6.4, 1.72, 10.6], look: [-7.2, 1.3, 16.6], fov: 30 },
        // Aimed so the push ends with the figure right of centre (about 62% across), never central, and
        // what it holds clear of the player's buttons down the right edge (it sat at 87% across, under them).
        to: { pos: [-6.6, 1.7, 12.4], look: [-7.48, 1.3, 16.6], fov: 26 },
        ease: 'inOut',
      },
      lens: { from: { focus: [-7.6, 1.5, 16.6], range: 2.0, bokeh: 2.2 } },
      act: { archivist: [{ at: 'l27.end', over: 1.1, facing: Math.PI + 1.9, pose: { head: { pitch: 0.1 } } }] },
      set: { sight: [-7.6, 1.6, 16.6], captionY: 1440 },
      glitch: [{ at: 'end-0.45', len: 0.5, amount: 0.9 }],
    },
    {
      id: 's21',
      scene: 'end',
      enter: { kind: 'redact' },
      what: 'The file card again, stamped. The question, then where the file continues.',
      camera: 'Flat, on the archive desk.',
      sound: 'The archive motif resolves. A typewriter types the question.',
      lead: 0.35,
      hold: 1.6,
      lines: [{ id: 'l28', who: 'narrator', text: 'Who was standing in the back row?', note: 'Quiet. Not a cliffhanger voice: a clerk who has noticed something.' }],
      cues: [
        { at: 0, sound: 'motif', gain: -6 },
        { at: 0.35, sound: 'typewriter', gain: -12 },
      ],
    },
  ],
};
