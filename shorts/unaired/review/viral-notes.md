# Viral notes v3: who watches, and what makes them stay

Written after the v1 critique ([critique-v1.md](critique-v1.md)), the v2 rebuild and the v3 self-critique
(below). These notes are the playbook every file is checked against before it renders. Each rule says
whether the files already follow it.

## The moment

The film of *Sunrise on the Reaping* opened on 20 November 2026. People coming out of it want more Games:
the ones the books and films skipped. That is our whole premise. Ship 001–004 now, keep a steady cadence
through the holidays, and let the first numbers steer batch 1.

## Who we make these for

- **Who:** fans of the books and films who know how the Games work. Reapings, districts, tributes aged
  12 to 18, cannons, faces in the sky, mentors and Gamemakers. Mostly teens to thirties, watching on phones
  with the sound on half the time.
- **What they reward:**
  - a Hunger Games beat they recognise in the first second;
  - one person to root for;
  - a mystery to argue about;
  - a reason to watch the next part.
- **What they punish:**
  - confusion in the first two seconds;
  - a crowd of names;
  - slow openings;
  - anything that breaks canon. They know it better than we do: canon.md is law.

## The rules, file by file

| # | Rule | Why it works | 001–004 |
|---|---|---|---|
| 1 | **Second 0–1: the Games in words, over a sound that stops the thumb.** THE 23RD HUNGER GAMES runs full width on the card and the narrator says it. A cannon only opens a file where somebody dies; otherwise the archive motif and the typewriter open it. | The scroll stops on a phrase fans already search for. A cannon means a death, so it is never used as decoration. | Done: 004 opens on a cannon, 001–003 on the motif |
| 2 | **Seconds 1–4: the stakes in one plain line.** "The arena was a flooded quarry. And Tally Brenn couldn't swim." | Stakes plus a person in four seconds. | Done |
| 3 | **Something moves every 2–4 seconds, but nothing is rushed.** Use transitions on energy (a whip on a run, a zoom on a reveal, a flash on the drain, a redaction wipe where the feed is cut). Use hard cuts and held shots on emotion. Every shot holds about 0.7 s after its last word, and each file's turn holds 1.5–2 s, so the moment lands before the cut. | Energy keeps thumbs still. A beat after the words lets the viewer feel it instead of chasing it. Stillness makes the turn land. | Done: `pace` in every file, `breathe` on the turns |
| 4 | **Every death gets a card.** On each cannon, 1.8 to 2 s: the face in a ring, DISTRICT N, NAME, AGE, then "n REMAIN" turning over (an erased Game gets ERASED instead of a count). Nothing graphic, ever. | It is the faces in the sky made into a broadcast graphic. It resets attention mid-file, and the REMAIN count turns the season into a countdown people track. | 004: Davin, Fenn, Hob. 003: Emmer, ERASED |
| 5 | **One narrator, few voices.** The narrator tells it. Characters speak only the lines that matter, in five words or fewer where possible. | Clear on mute with captions; one voice is one tone. | Done |
| 6 | **At most three people to follow per file.** Each gets a tag in their district colour, with age and district, the first time we see them. The fallen get a card, not a tag. | People follow faces, not rosters. | Done: 001 Tally, Nim, Hollis; 002 Hollis, Tor, Ivo; 003 Ilse; 004 Tally, Tor |
| 7 | **End on a question with a name in it, then name the next file on screen.** "Who was Emmer Hask to her?" beats "What happens next?" | A name is something to search, guess and argue about. | Done |
| 8 | **Loop.** Every file opens on its file card and ends on the same card, settled and stamped, above the question. The last frame leads back into the first. | Rewatches count as watch time. | Done (near loop: the end card shows the card smaller). A seamless loop is worth testing. |
| 9 | **Real ages, real rules.** Tributes are 12–18, two per district, and the cannon fires for every death. | Fans check, and getting it right earns trust. | Done (roster23.csv) |
| 10 | **The story sets the length: 55–90 s.** The hook stays tight; the middle breathes. Cut a beat only when the retention graph shows people leaving on it, not to hit a number. | Shorts can run well past a minute. A story that makes sense holds people better than a fast one they can't follow. | Done: 001 79 s, 002 66 s, 003 55 s, 004 78 s, 005 88 s |

### Added in v3

| # | Rule | Why it works | 001–005 |
|---|---|---|---|
| 11 | **Everyone reads at a glance, from any side.** Every girl has real hair (bob, shoulder-length, long, plaits, bunches, a high bun) and every boy a short cap that runs down to the nape. Hair has a rim light so dark hair never vanishes into a dark set. | At phone size a bald stick figure reads as a boy, so half the cast looked alike. Hair is the fastest cue for "who is that?", and it has to work from behind too, because we often shoot over shoulders. | Done: hair v3 in every file. Tor and Skerry slipped through the first pass: a crown-only shell caught the rim light and read bald from behind. Both now wear the short cap, and the figure-book check (`styleboard.mjs --check`) fails any head left bare at the back and any girl with only a cap. Cameo's platinum hair, worn down, read as a hood from the front, and the hooded outline belongs to the Archivist alone, so she now wears a ponytail with two loose strands. Elimination cards are checked against the figures too: Davin's and Petra's had the wrong skin and hair. |
| 12 | **No black screens. A dark shot needs a lit subject.** The check stage fails any second of the 3D picture that is dim (mean luma under 26) *and* less than 2% lit. Noir with two lit faces passes; an empty night with two specks fails. Each shot can raise its own exposure (`lift`) and add a soft fill (`fill`). | On a phone a black frame looks like a broken video: it is the fastest swipe there is. Measuring "is there something lit to look at" catches that without flattening the noir look. | Done: 001, 002 and 005 lifted where needed; the gate runs after every render |
| 13 | **Show, then tell.** Open each beat on the image and let the narrator explain under it. Never let the narrator talk over an empty frame. | The image is the hook; the words are the payoff. In 005 the night sat empty for four seconds while the narrator spoke. Now the first face strikes the moment the shot opens, Tally whispers "One.", and the narrator explains under the face. | Done in 005; check every new script for it |
| 14 | **Frame for portrait.** Separate figures by height (a camera high, looking down a line of people) rather than side by side. Never let a near figure fill the top of the frame as a pair of cut-off legs. Keep people big in wide shots. | A 9:16 frame is narrow: side-by-side figures fall off its edges, and low cameras crop near bodies into shapes nobody can read. | Done: 005 tunnel re-framed; the stage check flags overlaps |

## The honest verdict after v3

Would these get a million views? They are closer. The three things that most clearly held them back (girls
who read as boys, black stretches, an empty frame under the hook) are fixed and now checked by the pipeline.
What still decides it:

- **The first frame of every file.** The title card is clear, but the scroll is won by an image. Test a
  cold open (a face striking in the fog, a cannon over a still) against the card-first opening.
- **Volume and rhythm.** One file a day for the whole season matters more than any single file.
- **The narrator.** The synthetic voice is clear and consistent, but it is not a performance. A human
  narrator is the biggest untested upgrade.
- **The audience's verdict.** Retention graphs will show what no frame check can. Run `review <csv>` after
  seven days and follow it.

The ranked plan for reaching a million views, with who does what, is in [million.md](million.md).

## Packaging

- **Titles:**
  - Put "Hunger Games" in the first 40 characters, because phones cut the rest.
  - Name one concrete thing: a reaping, a flooded quarry, a crate, a name said on live TV.
  - Mark every option fan-made.
  - Give three kinds of option per file: a search title, a story title, and a "Part N" title. Shorts viewers search for "part 2".
- **Covers:**
  - One face or one object, three words at most, the file number in the corner.
  - For files with deaths, the elimination card is a strong second cover. Test it against the 3D cover once we have numbers.
- **Pinned comment:** ask two things. Give an easy one anyone can answer (a district, a yes or no, a name), then a theory question for the lore crowd. Easy answers raise the comment count; theories start reply threads.
- **Hashtags:** stay honest: #HungerGames #FanMade #TheUnairedGames. Never tag the new film for reach. Misleading tags break YouTube's spam rules and turn off the fans we want.

## Release plan

- Post one file a day at the same hour. In week one, try two time slots and keep whichever wins.
- In the first hour, answer the top comments and pin a reply that links the next file.
- Keep two playlists: Season 1 in order, and the fragments.
- After seven days, run `review <csv>` (the learning loop) and act on what it says. Give popular
  characters more files, and follow the theories commenters are building.

## What we watch

These are targets we set for ourselves, not industry figures.

| Signal | Target | If it misses |
|---|---|---|
| Viewed vs swiped away | 70% or more stay | The first second is failing. Try a cold open with one line of dialogue over the card. |
| Average percentage viewed | 80% or more | Find the drop on the retention graph and cut or speed up that beat. Compare the 75–80 s files with the 55–65 s ones before changing the pace for everything. |
| Comments per 1,000 views | 5 or more | Make the pinned ask easier (a district, a yes or no). |
| Next-file click-through (end screen and pinned reply) | Rising file to file | Make the end question sharper and name the next file sooner. |

## Applied in v2

- Slower pace on request: every shot between the hook and the end card holds 0.7 s longer after its lines, and the turns hold longer still (the name called, the key, the knot, the whisper, the crate let go, the card laid face down). Files now run 55–79 s.
- Elimination cards held 1.8–2 s (was 1.4–1.75 s), with the counting spaced to match.
- 002's whisper restaged as a clean two-shot: his mentor at his side, her head at his ear and her hand on his shoulder, the two bodies apart. 002's close on Tally now finds her face (she speaks in it), and the night two-shot keeps Ivo off the button side.
- 001: Nim stands clear of the buttons in the goodbye room, and the square's wide shot keeps the back-row figure on the right third.
- The stage checker now ignores mirror reflections. The corridor's polished floor had been hiding a real overlap.
- Elimination cards on every cannon: Davin, Fenn and Hob in 004, Emmer (ERASED) in 003.
- Transitions on the energy beats in all four files, each with its own sound (whoosh, punch). They are listed in licences.md.
- Readability fixes found on review:
  - Tor's haircut, which read as an eye from above, is now a short cap.
  - The quarry walls the sun left black are lit.
  - 004's ledge and crate shots are reframed so nobody is cut by the frame edge.
- The title card's words now stay clear of the button zone on every frame, including the push-in.
- Titles and pinned comments are rewritten to the packaging rules above.

## Next to test in batch 1

- **005 hook:** done in v3. The first face of the day-one dead strikes the moment the night opens. Watch its retention at 4–8 s against the other files.
- **A tribute tracker every few files:** all 24 faces, with the dead greyed out. People screenshot it and argue over "who's left?".
- **District polls** in pinned comments: "Which district are you backing?"
- **One cold open:** a line of dialogue before the card, A/B tested against the card-first opening.
