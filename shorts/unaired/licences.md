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

## Still to come

- **Fonts:** chosen in Phase 2, from `@fontsource` packages under the SIL Open Font License.
- **Sound effects, drones, the cannon and the archive motif:** synthesised in code in Phase 3, as
  original work, and listed here file by file when they exist.
