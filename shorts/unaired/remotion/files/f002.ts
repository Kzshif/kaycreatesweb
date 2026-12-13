// #002 · Game 23 · File 2 · Chalk · UNAIRED
// The tribute quarters under the Capitol, TY23. Training is a stone yard and an hour a day. Tally is
// told to find the one who knows what she does not; she looks at Tor, the Capitol's favourite, who
// knocks on stone to hear if it lies. At night Ivo Sett, whose sister won the 17th and then "got
// sick", ties his mother's knot round Tally's wrist. In a corridor, Tor's mentor says something the
// tape never kept.
//
// v2: told by the narrator; three people to follow (Tally, Tor, Ivo), each named once on screen. The
// other tributes are faces in the yard, not names. It ends on the whisper, so the question is fresh.
//
// Camera language for this file: tracking shots down the corridor and along the yard; reflections in
// polished stone and glass; one top-down, on the terrace model (seasons.md).
import type { Script } from './types';

export const F002: Script = {
  file: '002',
  game: 23,
  label: 'Game 23 · File 2',
  title: 'Chalk',
  stamp: 'UNAIRED',
  district: '5',
  year: 23,
  hook: 'redacted record',
  turn: "Ivo ties a knot round Tally's wrist: an alliance",
  question: "What did Tor's mentor tell him?",
  continues: 'Game 23, File 2 continues in File 3. Before that: Game 17.',
  prev: { file: '001', label: 'Game 23 · File 1' },
  next: { file: '003', label: 'Game 17 · Fragment', title: 'The Empty Year' },
  card: [
    { k: 'Event', v: 'TRAINING' },
    { k: 'Place', v: 'TRIBUTE QUARTERS' },
    { k: 'Contact', v: 'IVO SETT · D8', redact: 'burn' },
  ],
  publish: {
    titles: ["The Hunger Games Training Footage Nobody Aired (Fan-Made)", "Hunger Games Part 2: The Capitol's Favourite (Fan-Made)", "He Tied a Knot Round Her Wrist | Hunger Games (Fan-Made)"],
    blurb:
      'Training for the 23rd Hunger Games: a stone yard and an hour a day. Tally Brenn is told to find the one who knows what she does not. At night, Ivo Sett of District 8, whose sister won the 17th, ties his mother’s knot round her wrist.',
    hashtags: ['#HungerGames', '#FanMade', '#TheUnairedGames'],
    pinned: "Tor Ashlar, District 2, is the Capitol's favourite to win. Do you trust him, yes or no? And what did his mentor whisper in the corridor, and who walked past behind them? Pause on that shot.",
  },
  cast: ['tally-brenn', 'tor-ashlar', 'ivo-sett', 'hollis-vale', 'cameo-vane', 'aemilia-quoin', 'aurelian-vosk', 'severa-lusk', 'archivist'],
  continuity: [{ who: 'tally-brenn', kit: 'knot-left', from: 's10', note: 'Ivo knots one violet thread round her left wrist in s10 (on from the moment he pulls it tight); she wears it from then on, in every later file.' }],
  // v4: no padding. The narration carries the file; the one held silence is the turn (s10), the knot.
  shots: [
    {
      id: 's01',
      scene: 'card',
      what: 'The file card lands: THE 23RD HUNGER GAMES, File 2 of 10. The bar over the contact burns away: IVO SETT · D8. UNAIRED is stamped.',
      camera: 'Flat, on the archive desk.',
      sound: 'Typewriter keys, the ember crackle of the bar, the stamp, the archive motif; the yard’s echo creeping in.',
      lead: 0.1,
      hold: 0.3,
      lines: [
        { id: 'l01', who: 'narrator', text: 'The twenty-third Hunger Games. Training.' },
        { id: 'l02', who: 'narrator', text: 'The Capitol never aired a minute of it.', after: 0.25 },
      ],
      cues: [
        { at: 0, sound: 'motif', gain: -5 },
        { at: 0.02, sound: 'typewriter', gain: -12 },
        { at: 0.13, sound: 'burn', gain: -9 },
        { at: 'l01.end+0.12', sound: 'stamp', gain: -8 },
      ],
      set: { burnAt: 4, burnLen: 24, stampAt: 'l01.end+0.12', room: 'yard' },
    },
    {
      id: 's02',
      scene: 'yard',
      enter: { kind: 'redact' },
      what: 'The yard from high on the wall: a pit of cut stone under a grating, light falling in bars. Twenty-four tributes keep to themselves in corners and along the walls.',
      camera: 'High and wide, a slow track along the top of the wall.',
      sound: 'The yard’s echo, scattered footsteps, nobody talking.',
      lead: 0.12,
      hold: 0.2,
      lines: [
        { id: 'l03', who: 'narrator', text: 'Twenty-four kids. One hour a day in a pit of stone.' },
        { id: 'l30', who: 'narrator', text: 'Only one would come home.', after: 0.25, note: 'The whole of the Games in five words, for anyone who has never seen one.' },
      ],
      cues: [{ at: 0.4, sound: 'step-stone', gain: -22, pan: -0.4 }, { at: 1.6, sound: 'step-stone', gain: -24, pan: 0.3 }],
      set: { view: 'high' },
    },
    {
      id: 's03',
      scene: 'yard',
      what: 'Tally at the edge of the yard, Hollis just behind her shoulder, not looking at her. He asks; his advice always comes as a question. Her eyes go across the yard, to Tor at his block.',
      camera: 'Two faces stacked: Tally sharp in front, Hollis soft behind her; Tor small across the yard.',
      sound: 'The yard’s echo. His thumb on his fingertips.',
      lead: 0.15,
      hold: 0.3,
      lines: [
        { id: 'l31', who: 'narrator', text: 'Her mentor only ever gave advice as a question.', note: 'Dry, a little fond.' },
        { id: 'l04', who: 'hollis-vale', text: "Who here knows what you don't?", after: 0.25, note: 'Dry and quiet. A question, the way he gives all his advice.' },
      ],
      set: { view: 'hollis' },
      overlays: [{ at: 0.1, kind: 'tag', who: 'hollis-vale', text: 'HOLLIS VALE', sub: "TALLY'S MENTOR", until: 'end' }],
    },
    {
      id: 's04',
      scene: 'yard',
      what: 'Close and low along a cut block. Tor kneels, knocks once with a knuckle, and listens.',
      camera: 'Low, along the top of the block, a slow creep toward his hand.',
      sound: 'The yard: a high, hollow echo, water dripping somewhere. One knock on stone.',
      lead: 0.12,
      hold: 0.3,
      lines: [{ id: 'l05', who: 'narrator', text: 'Tor Ashlar. The Capitol’s favourite to win.' }],
      cues: [{ at: 'l05.end+0.1', sound: 'knock1', gain: -6 }],
      set: { view: 'block', who: ['tor', 'tally'], lift: 1.15, fill: 0.3 },
      overlays: [{ at: 'l05', kind: 'tag', who: 'tor-ashlar', text: 'TOR ASHLAR', sub: '18 · DISTRICT 2 · QUARRIES', until: 'end' }],
    },
    {
      id: 's05',
      scene: 'yard',
      what: 'Tally, crouched across the block from him, watching his hand. She asks.',
      camera: 'The reverse, from her front-right, the block’s edge low in the frame; a slight creep in.',
      sound: 'The yard’s echo.',
      lead: 0.15,
      hold: 0.2,
      lines: [{ id: 'l06', who: 'tally-brenn', text: 'You tap the stone. Why?', note: 'Low and level. Curious, not friendly yet.' }],
      // She speaks here, so the lens finds her face: the view's own aim sat at the block and left her
      // head half out of the top corner. Her head about the middle, a third down; a slow creep in.
      cam: {
        from: { pos: [-0.66, 1.18, -0.62], look: [-1.4, 1.06, 0.95], fov: 34 },
        to: { pos: [-0.71, 1.17, -0.51], look: [-1.4, 1.06, 0.95], fov: 33 },
      },
      set: { view: 'across' },
    },
    {
      id: 's06',
      scene: 'yard',
      what: 'Back on Tor, closer. He does not look up from the stone.',
      camera: 'Tighter on him than before, still creeping in.',
      sound: 'The yard’s echo. A second knock after his line.',
      lead: 0.15,
      hold: 0.5,
      lines: [{ id: 'l07', who: 'tor-ashlar', text: "To hear if it's lying.", note: 'Flat, certain, not looking up.' }],
      cues: [{ at: 'l07.end+0.2', sound: 'knock1', gain: -8 }],
      cam: {
        from: { pos: [-3.05, 1.02, 1.27], look: [-1.72, 0.97, -0.05], fov: 26 },
        to: { pos: [-2.95, 1.01, 1.17], look: [-1.72, 0.97, -0.05], fov: 25 },
      },
      set: { view: 'block', who: ['tor', 'tally'], lift: 1.15, fill: 0.3 },
    },
    {
      id: 's07',
      scene: 'yard',
      enter: { kind: 'whip' },
      what: 'A tribute from District 1 straightens her collar in the face of a polished pillar. We see her twice: herself, soft, and her reflection, sharp.',
      camera: 'Locked off on the pillar; focus on the reflection.',
      sound: 'Cloth, a small breath.',
      lead: 0.12,
      hold: 0.2,
      lines: [{ id: 'l08', who: 'narrator', text: 'Some trained for the arena. Some trained for the cameras.' }],
      overlays: [{ at: 0.15, kind: 'slate', text: 'D1 · YARD · CAM 3' }],
      set: { view: 'pillar', lift: 1.3, fill: 0.4 },
    },
    {
      id: 's08',
      scene: 'yard',
      what: 'Ivo Sett on the steps, a violet hank of thread round his wrist. His fingers tie a knot and pull it loose, tie it again. He is looking at Tally, not his hands.',
      camera: 'Close on the hands, then a rack up to his face.',
      sound: 'Thread through fingers.',
      lead: 0.12,
      hold: 0.3,
      lines: [{ id: 'l09', who: 'narrator', text: 'And one boy never stopped watching her.' }],
      cues: [{ at: 0.2, sound: 'thread', gain: -14 }],
      // Rests close on his hands at the middle of the frame (his head out above it) while he ties, tips up
      // on 'never stopped watching', and rests on his face below the name tag, which comes in only once
      // the face has settled (on the way up the face passes the tag's height). The view's own move was a
      // mid shot with the knot at the right edge, under the buttons, and his face under the tag.
      cam: { from: { pos: [-4.05, 1.16, 3.75], look: [-5.3, 1.07, 3.16], fov: 21 }, to: { pos: [-4.15, 1.3, 3.7], look: [-5.6, 1.39, 3.15], fov: 27 }, span: [0.25, 0.52] },
      set: { view: 'steps' },
      overlays: [{ at: 'end-2', kind: 'tag', who: 'ivo-sett', text: 'IVO SETT', sub: '15 · DISTRICT 8 · TEXTILES', until: 'end' }],
    },
    {
      id: 's09',
      scene: 'yard',
      enter: { kind: 'glitch' },
      what: 'Night in the yard: moonlight through the grating in bars. Tally sits alone on a block. Ivo sits down beside her, a little apart.',
      camera: 'A three-quarter two-shot from his end of the block, the two of them side by side with the dark between them; a slow push in across his lines.',
      sound: 'Night: the drip, far traffic above the grating.',
      lead: 0.3,
      hold: 0.25,
      lines: [
        { id: 'l32', who: 'narrator', text: 'That night, he found her alone.', note: 'Low. The yard is empty now.' },
        { id: 'l10', who: 'ivo-sett', text: 'My sister won the seventeenth.', after: 0.3, note: 'Quick, a little too bright. Testing.' },
        { id: 'l11', who: 'ivo-sett', text: "Then she got sick. That's what the letter said.", after: 0.5, note: 'The brightness gone. "Letter" is the word that hurts.' },
      ],
      // Further back and centred on the pair: she holds the left quarter, he about seven-tenths across
      // as the push comes in, the dark between them kept, and nobody under the buttons on the right.
      cam: {
        from: { pos: [4.25, 1.15, 6.3], look: [1.98, 0.92, 2.95], fov: 40 },
        to: { pos: [4.18, 1.14, 6.2], look: [1.98, 0.92, 2.95], fov: 38.5 },
      },
      // Night in the yard: moonlit, not black. Lift and a cool fill keep both faces readable on a phone.
      set: { view: 'night', time: 'night', amb: 'amb-yard-night', lift: 1.4, fill: 0.5 },
    },
    {
      id: 's10',
      // The knot pulled tight: the file’s turn.
      scene: 'yard',
      what: 'Close on their hands. He pulls one violet thread from the hank on his wrist and knots it round her left wrist.',
      camera: 'Close and still on the hands; the knot pulled tight in the middle of the frame.',
      sound: 'Thread drawn through fingers, pulled tight.',
      lead: 1.3,
      hold: 0.4,
      turn: true,
      lines: [{ id: 'l12', who: 'ivo-sett', text: "My mother's knot. Means you're with us.", note: 'Warm. He is giving her something and he knows it.' }],
      cues: [
        { at: 0.3, sound: 'thread', gain: -12 },
        { at: 1.2, sound: 'thread', gain: -10 },
      ],
      set: { view: 'knot', time: 'night', amb: 'amb-yard-night', lift: 1.4, fill: 0.5, tiedAt: 1.3, touch: 'an insert of hands: his hands tie the thread on her wrist' },
    },
    {
      id: 's11',
      scene: 'yard',
      what: 'Straight on: the two of them turned toward each other across the gap. She looks at the thread, then at him.',
      camera: 'Square to the block, her on the left and him on the right; a slow push in.',
      sound: 'Night.',
      lead: 0.25,
      hold: 0.6,
      lines: [
        { id: 'l13', who: 'tally-brenn', text: "Who's us?", note: 'Quiet. The first question she has asked anyone.' },
        { id: 'l14', who: 'ivo-sett', text: 'You, now.', after: 0.5, note: 'Simple. A small smile in it.' },
      ],
      set: { view: 'night2', time: 'night', amb: 'amb-yard-night', lift: 1.4, fill: 0.5 },
    },
    {
      id: 's12',
      scene: 'glassroom',
      enter: { kind: 'whip', dir: -1 },
      what: 'Behind glass, a Gamemaker clicks a silver stylus three times over a model of stepped terraces. A cloth covers half of it.',
      camera: 'Top-down on the model; her hand and stylus enter the frame.',
      sound: 'Three dry clicks. The room’s cold hum.',
      lead: 0.12,
      hold: 0.6,
      lines: [{ id: 'l15', who: 'narrator', text: 'Upstairs, the Gamemakers were finishing the arena.' }],
      cues: [
        { at: 'l15.end-0.2', sound: 'stylus', gain: -10 },
        { at: 'l15.end+0.15', sound: 'stylus', gain: -10 },
        { at: 'l15.end+0.5', sound: 'stylus', gain: -10 },
      ],
      set: { view: 'top' },
    },
    {
      id: 's13',
      scene: 'corridor',
      what: 'A corridor of the quarters, polished black floor and strip lights. Tor on a bench against the wall. His mentor stands at his side, looking down at him. On "leaned in" she bends to his ear, one hand on his shoulder. We do not hear it. She straightens; he does not move.',
      camera: 'From across the corridor, square to the bench: Tor seated on the right, facing us; his mentor standing at his side, on the left. Two clear shapes, the heads close, the bodies apart. Still.',
      sound: 'Capitol hum. Her whisper is not on the tape.',
      lead: 0.12,
      // The whisper lands, then the shot holds on him (with the file's pace): nobody hears it, and his face is all we get.
      hold: 0.7,
      lines: [{ id: 'l16', who: 'narrator', text: 'In the corridor, Tor’s mentor leaned in and whispered.' }],
      // Square to the bench from the far wall, wide enough for both: she stands a long step off him, so
      // her lean brings her head beside his ear while her body stays clear of his (posecalc-checked).
      // v2: 5 cm further off and his head turns less, so the heads keep a clear gap at the deepest lean
      // (at -1.42 and yaw -0.25 they came within the stage check's touch distance).
      cam: { from: { pos: [1.25, 1.25, -1.88], look: [-1.0, 1.15, -1.88], fov: 55 } },
      set: { walkers: 'off' },
      act: {
        aemilia: [
          // At his side, upright, looking down at him; hands at rest.
          { at: 0, mark: [-0.86, 0, -1.37], facing: Math.PI, pose: { lean: 0.06, crouch: 0, head: { pitch: 0.34, yaw: 0 }, armL: { fwd: 0.12, out: 0.06, bend: 0.3, twist: 0 }, armR: { fwd: 0.12, out: 0.06, bend: 0.3, twist: 0 } } },
          // On "leaned in": she bends from the hips and knees, her head comes beside his, her far hand on his shoulder.
          { at: 1.5, over: 0.8, pose: { lean: 0.38, crouch: 0.25, head: { pitch: 0.32 }, armL: { fwd: 0.1, out: 0.4, bend: 2.4, twist: 0 }, armR: { fwd: 0.3, out: 0, bend: 0.2 } } },
          // Said. She straightens and lets go; he is left with it.
          { at: 'l16.end+0.35', over: 0.9, pose: { lean: 0.06, crouch: 0, head: { pitch: 0.3 }, armL: { fwd: 0.12, out: 0.06, bend: 0.3 }, armR: { fwd: 0.12, out: 0.06, bend: 0.3 } } },
        ],
        tor: [
          { at: 1.0, over: 0.5, pose: { head: { pitch: 0.12, yaw: -0.15 } } },
          { at: 'l16.end', over: 0.4, pose: { brows: { lift: -0.55, furrow: 0.5, inner: -0.2 } } },
          // When she lets go he looks ahead again, and down a little.
          { at: 'l16.end+0.6', over: 0.9, pose: { head: { pitch: 0.2, yaw: 0 } } },
        ],
      },
    },
    {
      id: 's14',
      scene: 'corridor',
      what: 'The corridor from its far end. Tor alone on the bench now, brows down, then his head goes down. Behind him, down the corridor, a figure in an ash coat walks away beside a bald man with silver shears on a chain. For a frame, a violet glint at the figure’s wrist.',
      camera: 'Down the corridor, a slow track in; the focus pulls off Tor onto the two walking figures, who recede on the right of the frame, off centre, in it from the first frame to the last.',
      sound: 'Capitol hum, steps on polished stone, going away.',
      lead: 0.2,
      hold: 1.0,
      lines: [{ id: 'l17', who: 'narrator', text: 'The tape didn’t keep a word.' }],
      cues: [
        { at: 0.3, sound: 'step-stone', gain: -19, pan: 0.3 },
        { at: 0.98, sound: 'step-stone', gain: -20, pan: 0.3 },
        { at: 1.65, sound: 'step-stone', gain: -21, pan: 0.3 },
        { at: 2.33, sound: 'step-stone', gain: -22, pan: 0.3 },
        { at: 'end-0.4', sound: 'static', gain: -10 },
      ],
      cam: {
        // From the bench side of the hall's far end, panning a touch left as it pushes in: Tor holds the
        // left quarter, Aurelian about two-thirds across, the ash coat about three-quarters, never in the
        // middle and never under the buttons on the right edge.
        from: { pos: [-0.7, 1.5, 4.6], look: [-0.1, 1.2, -4.0], fov: 40 },
        to: { pos: [-0.7, 1.48, 3.9], look: [-0.4, 1.2, -4.0], fov: 38 },
      },
      // The focus leaves Tor as his head goes down and finds the pair just before the glint.
      set: { glint: 1.9, aemilia: 'off', rack: [0.8, 1.7] },
      act: {
        tor: [
          { at: 0, pose: { head: { pitch: 0.12, yaw: -0.18 }, brows: { lift: -0.55, furrow: 0.5, inner: -0.2 } } },
          { at: 1.0, over: 0.9, pose: { head: { pitch: 0.42, yaw: 0.05 } } },
        ],
      },
      glitch: [{ at: 'end-0.4', len: 0.4, amount: 0.8 }],
    },
    {
      id: 's15',
      scene: 'end',
      enter: { kind: 'redact' },
      what: 'The end card: the file card again, stamped, small and high. The question, typed. Where the file continues.',
      camera: 'Flat, on the archive desk.',
      sound: 'Typewriter. The archive motif, low.',
      lead: 0.35,
      hold: 1.6,
      lines: [{ id: 'l18', who: 'narrator', text: "What did Tor's mentor tell him?", note: 'Quiet. A clerk who has noticed something.' }],
      cues: [
        { at: 0.1, sound: 'typewriter', gain: -12 },
        { at: 0.2, sound: 'motif-low', gain: -8 },
      ],
    },
  ],
};
