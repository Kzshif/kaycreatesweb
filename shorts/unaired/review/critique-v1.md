# Self-critique: Files 001–004 (v1)

Method: every finished Short pulled at 1 frame per second into contact sheets, read against the scripts.
Verdict first, then what is wrong, then what changes.

## Would these get a million views?

No, not as they are. The worlds and the sound are strong, but a stranger scrolling past would not
know what they are watching, could not follow who is who, and would lose the key moments in a
tangle of white limbs. Shorts are judged in the first 1–2 seconds and by how many people watch to the
end. v1 is built for someone who has already read our bible. It should be built for someone who has
never heard of us.

## What is wrong

### 1. The first 2 seconds never say "Hunger Games"
- Every file opens on a small parchment card. It shows `23 · FILE 001 · DISTRICT 5 · POWER · REAPING · 4 JULY · TY23`.
  Only the "23" can be read on a phone, because the rows are 21–40 px.
- The narrator says "Game twenty-three". The words "Hunger Games" never appear or get said.
  The one thing that would stop a fan's thumb is missing.
- Two numbering systems clash. The card says `FILE 004`, but the end card says "Game 23, File 3 continues in File 4".
- The card holds still for 5 seconds before anything moves.

### 2. The story is told to people who already know it
- **001:** The counting, the key and the back-row figure are never explained.
  "I said I'd never touch it" does not tell us what the key is: her father's pump key.
- **002:** Nine named people appear in 60 seconds: Cameo, Ansel, Merle, Davin, Wynn, Hollis, Aemilia, Aurelian and Severa,
  plus Tally, Tor and Ivo. Most get a 3-second vignette with no line. Nobody can hold that.
  The end question asks about a whisper we never heard.
- **003:** It never says Ilse is Ivo's sister, the link that makes 002 and 003 one story.
- **004:** The hook is a log line ("the broadcast cut away at six past ten"). The real hook is
  "the arena is a flooded quarry, and Tally can't swim", and it is never said. "The Capitol's favourite"
  in the end question is only explained by a 10-px slate.

### 3. Figures overlap and the key moments can't be read
Every figure is the same white tube. When two stand within a metre of each other in a close shot,
their limbs cross and you can't tell whose arm is whose.
- **001:** the goodbye room 0:27–0:42 (Tally, Margit and Nim stacked) and the train step 0:46–0:49 (Hollis's arm through Tally).
- **002:**
  - Cameo and her reflection at 0:10.
  - Merle and Davin at 0:14.
  - Aemilia bent over Tor at 0:25.
  - The knot close-up at 0:40, which reads as a knot of limbs.
- **003:** "back to back" in the grass reads as two heads kissing (0:13).
- **004:**
  - The scramble on the ledge at 0:22.
  - The rescue at 0:35–0:37, the turn of the whole file: an extreme close-up of crossing sticks.
  - Tally coughing in front of Tor's legs at 0:41–0:46.
  - Ivo against Tally's cropped back at 0:54.

### 4. Who is who is too subtle
- Characters are told apart by a hair tuft or a thin scarf. Tally's colour is a key glint a few pixels wide.
- Names live in a 10-px typewriter slate in the top-left corner, which nobody can read.

### 5. Dead air
- 001 has a near-black frame at 0:54.
- 004 has an empty grey frame at 0:49.
- The end card is a small card on black. The "continues in" line is 20-px grey.

### What works (keep it)
- The 3D worlds: the quarry, the square in fog, the reel archive.
- The sound and the mix.
- The record slips in 003, which are the clearest frames in the series.
- The back-row figure in 001 (dark coat among white figures).
- The idea itself.

## What changes (v2)

1. **Title card v2, 3 seconds.**
   - Full width. The headline names the Games in words: **THE 23RD HUNGER GAMES**.
   - Then **FILE 3 OF 10 · THE DROP**, and the tribute with age and district, e.g. TALLY BRENN · 16 · DISTRICT 5.
   - A big stamp. Nothing smaller than 34 px. One numbering system: "File N of 10" (the archive number stays as a small catalogue code).
   - The narrator opens with the words "The twenty-third Hunger Games."
2. **A plain hook line in the first 4 seconds.**
   - 004: "The arena was a flooded quarry. Tally Brenn couldn't swim."
   - 001: the reaping.
   - 003: "every record of these Games was erased."
3. **Name tags.** When a named character first appears, a large tag in their district colour: NAME, then age · district.
4. **Fewer people.** At most three named characters carry a file. 002 becomes Tally, Ivo and Tor.
   The rest of the field gets one fast roll-call with tags, so later files can use them.
5. **Staging rule and an automatic check.**
   - Figures report their on-screen boxes. A new pipeline stage flags two similar-sized figures whose boxes overlap.
   - Every flagged shot is re-staged with air between bodies, or re-framed so one figure clearly owns the frame.
   - The turns (the rescue, the knot) are shot medium-wide, side-on, so the action reads as a silhouette.
6. **Lines that explain the object.**
   - 001: "That's Dad's key. I said I'd never touch it."
   - 003: says Ilse is Ivo's sister.
   - 004: the end question refers to something we saw (Tor gave up his crate to save her).
7. **End card v2.** The question in large type, **NEXT: FILE 4 OF 10** in large type, no black frames.

## What v2 still can't promise
A million views also depends on things no edit controls: posting rhythm, the first hour's audience, and the algorithm.
v2 aims to win the first two seconds and to keep viewers to the end. Those are the two things these files can control.
