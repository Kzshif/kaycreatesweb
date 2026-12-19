# The Unaired Games: licences

Everything heard or seen in the series is original, made in code, or used under a licence listed
here. If it is not on this page, it is not in a video. Never used: film or book music, film logos,
film title fonts, the mockingjay, or any voice copied from a real person or a film actor.

## Voices

| What | Where from | Licence | Checked |
|---|---|---|---|
| Kokoro-82M v1.0, the speech model and its stock voices | hexgrad/Kokoro-82M on Hugging Face; the ONNX conversion (`kokoro-v1.0.onnx`, `voices-v1.0.bin`) runs locally from `.models/kokoro/` | Apache-2.0 | `license: apache-2.0` in the model card, read 2026-12-08 |
| kokoro-onnx 0.6.1, the runtime that drives the model | PyPI | MIT | the `LICENSE` file shipped in the package |

- Only Kokoro's own stock voices are used (names starting `af_`, `am_`, `bf_`, `bm_`). None is
  cloned from a recording, and none is meant to imitate a real person or a film actor.
- A character's voice may be a stock voice with its pitch moved (ffmpeg's `rubberband` filter). The
  child's voice is a stock voice raised a few semitones with its formants moved too. The exact
  recipe for every role is in [voices/casting.json](voices/casting.json).
- Apache-2.0 allows commercial use. No attribution is required in the videos themselves; this file
  is the record.

## Tools that make nothing heard or seen

These are used to measure or time things. They ship no audio, images or text that appears in a video.

| What | Used for | Licence |
|---|---|---|
| faster-whisper 1.2.1 and the Whisper `small.en` model | word timing for captions; checking that each line is heard as written | MIT |
| ffmpeg 6.1 | levels, pitch, encoding | LGPL/GPL (a tool, not shipped) |

## Type

Three faces, all from `@fontsource` packages under the SIL Open Font License 1.1, loaded from the
package files at render time (`remotion/kit/fonts.tsx`). OFL-1.1 allows use in videos and images,
commercial included; the fonts are never sold on their own.

| Role | Face | Package | Licence | Checked |
|---|---|---|---|---|
| Titles (engraved serif) | Bodoni Moda 500, 700, 900, 500 italic | `@fontsource/bodoni-moda` 5.3.1 | OFL-1.1 | `license` in package.json and the `LICENSE` file, read 2026-12-09 |
| Records and file cards (typewriter) | Courier Prime 400, 700 | `@fontsource/courier-prime` 5.3.1 | OFL-1.1 | same |
| Captions (clean sans) | Atkinson Hyperlegible 400, 700 | `@fontsource/atkinson-hyperlegible` 5.3.1 | OFL-1.1 | same |

None of the three is Inter, Roboto, Arial, Montserrat or Poppins, and none resembles the films'
title lettering (a wide, squared, geometric sans): all three are a high-contrast serif, a typewriter
and a humanist sans.

## Picture: the code that draws it

Every image is drawn in code: no stock footage, photos, textures or 3D models are downloaded. The
stick figures, sets, skies, fog and effects are original, built in `remotion/`.

| What | Version | Licence | Note |
|---|---|---|---|
| Remotion (`remotion`, `@remotion/renderer`, `@remotion/bundler`) | 4.0.543 | Remotion License | The free licence covers an individual, or a company of up to 3 people, making videos commercially. A company licence is needed beyond that (see `node_modules/remotion/LICENSE.md`). |
| `@remotion/three`, `@remotion/fonts` | 4.0.543 | MIT | |
| three.js (`three`) | 0.187.0 | MIT | |
| React Three Fiber (`@react-three/fiber`) | 9.8.2 | MIT | |
| postprocessing (depth of field, bloom, tone mapping) | 6.39.6 | Zlib | |

## Sound

Every sound is original: synthesised in code from seeded noise and oscillators by
[tools/sound.py](tools/sound.py), with no samples, loops or recordings from anywhere else. The same
seed always makes the same sound, so any file can be rebuilt with
`.venv/bin/python unaired/tools/sound.py`. The `.wav` files are build output and are not stored in
git.

| Sound | What it is |
|---|---|
| `typewriter` | A record typed: key strikes on a low thunk. |
| `burn` | A redaction bar burning away: hiss and embers. |
| `stamp` | A rubber stamp on card on a wooden desk. |
| `motif` | The archive motif: four notes (D F E A) on a worn bell, with tape wow. |
| `motif-low` | The motif's first two notes, an octave down. |
| `hum` | A woman humming one low note. |
| `rustle` | Paper slips stirred in a glass ball. |
| `pa-hum` | Loudspeakers switched on: mains hum and hiss. |
| `swell` | A low swell under everything. |
| `chime` | A small brass note. |
| `steam` | A train letting off steam. |
| `whistle` | A train whistle a long way off. |
| `static` | The tape tearing: hiss, crackle, a sweep. |
| `cannon` | The cannon: a deep boom and its echo. The channel's signature. |
| `step-stone` | A footstep on stone. |
| `step-gravel` | A footstep on gravel. |
| `knock` | Two knocks on a wall. |
| `applause` | An audience in a hall, applauding. |
| `amb-square` | Ambience: wind, the turbines' hum, a held-down crowd. Loops. |
| `amb-room` | Ambience: a closed room, a crowd outside. Loops. |
| `amb-platform` | Ambience: a train idling at a platform. Loops. |
| `amb-archive` | Ambience: the archive's hum. Loops. |
| `amb-prairie` | Ambience: wind through tall grass. Loops. |
| `amb-tour` | Ambience: a winter square, cold wind, a crowd held quiet. Loops. |
| `amb-hall` | Ambience: a large hall, an audience settling. Loops. |
| `amb-capitol` | Ambience: a sealed glass room high over a city. Loops. |
| `knock1` | One knuckle on a cut block of stone. |
| `whet` | A whetstone drawn once down a blade. |
| `click` | A soft click of the tongue. |
| `whistle2` | Two soft whistled notes, falling, and their echo. |
| `stylus` | A silver stylus clicked once. |
| `thread` | A thread drawn through fingers, pulled tight. |
| `chalk-snap` | A chalk line snapped on cut stone: the cord let go, a puff of dust. |
| `crowd-cough` | One dry cough at the back of a cold square, stifled in a glove. |
| `card-down` | A card laid face down on a lectern, heard through the microphone and the square's loudspeakers. |
| `hum-m` | A young man humming low over his work. |
| `amb-yard` | Ambience: a stone pit by day, air through a grating, water dripping. Loops. |
| `amb-yard-night` | Ambience: the stone pit at night, a drip, traffic far above. Loops. |
| `amb-quarters` | Ambience: a sealed room at night, the city far below. Loops. |
| `drain` | A sluice gate clanks open and the drain roars, then eases as the water falls. |
| `splash` | A body into deep water: the slap, the plunge's bubbles, drops falling back. |
| `cough` | A girl coughing up water: three wet coughs and a ragged breath. |
| `crate` | A wooden supply crate set down hard on wet stone. |
| `creak` | A rope ladder taking weight. |
| `grab` | A wet hand closing round a wrist. |
| `crack` | Wet stone giving way at a ledge's lip: a crack, the break, chips falling into water. |
| `tap` | Two fingers tapping a thigh through wet cloth. |
| `amb-quarry` | Ambience: a flooded stone quarry at morning, wind, water lapping, a machine hum. Loops. |
| `amb-under` | Ambience: under the water, a low rumble, bubbles, a heartbeat. Loops. |
| `face` | A face struck onto the fog: a projector's shutter, then a low hollow bloom of two open notes. Also the elimination card's strike. |
| `craft` | A hovercraft crossing high overhead: turbines and a whine, the pitch falling as it passes. |
| `clank` | A boot on an iron ladder rung: a dull tonk and a short metal ring. |
| `knuckle` | Knuckles cracked slowly, one hand: three small dry pops. |
| `amb-tunnel` | Ambience: inside a stone tunnel, dead air, drips near and far, a wick fluttering. Loops. |
| `amb-night` | Ambience: the quarry at night, a breath of wind, water far below, the fog's faint hum. Loops. |
| `whoosh` | A whip pan: air torn past the lens, a band of noise swept up and back down. Rides every whip cut. |
| `punch` | A zoom cut's hit: a short low thump and a breath of air. Rides every zoom cut. |

- **The drone bed** under each file is synthesised at mix time by [tools/mix.py](tools/mix.py) (held
  chords from `sound.drone`, turning when the story turns). Also original, also no samples.
- **The score** under each file is synthesised at mix time by [tools/score.py](tools/score.py): a bass
  ostinato, a ticking clock, a heartbeat kick, risers and a low hit, all from oscillators and seeded
  noise, on each file's own tempo and groove, timed to the story from the timeline. Original, no
  samples, no loops from any library.
- **The archive motif** (`motif`, `motif-low`) and **the cannon** are the channel's signatures. Both
  are original compositions made here; neither quotes or imitates the films' music or sound design.
- **The mix:** voices, ambience, drone, score and effects summed and measured to -14 LUFS integrated with a
  true peak at or under -1 dBTP (ffmpeg `ebur128`), by tools/mix.py.
