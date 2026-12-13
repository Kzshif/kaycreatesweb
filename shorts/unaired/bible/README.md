# The Unaired Games: series bible

Fan-made stories of the Hunger Games nobody saw, told as Capitol archive footage cut from the
official broadcast. This folder is the source of truth for every script, shot and caption. If a
script disagrees with the bible, the script is wrong.

> Fan-made. Not affiliated with Suzanne Collins, Scholastic or Lionsgate. Every tribute, family,
> mentor and Gamemaker here is original. Canon characters may be named in narration or records, but
> are never drawn, voiced or given dialogue.

## Files

| File | What it holds |
|---|---|
| [canon.md](canon.md) | The published canon we must never contradict: which Games are covered, every named victor and their Game, how the Games work, and the rules that follow. |
| [canon-names.txt](canon-names.txt) | 211 canon names. No original character may use any of them, first name or surname. |
| [timeline.csv](timeline.csv) | All 75 Games: year, era, canon status, our arena idea for each unknown Game, our status, the victor of record, and which of our files tell it. |
| [characters/](characters/README.md) | Thirty original characters across twelve Games, plus the figure called the Archivist. Sheets are generated from `characters/cast.json`. |
| [seasons.md](seasons.md) | Season 1, *The Stair*: Game 23 in ten files and five fragments from other Games, beat by beat, with hooks, turns and end cards. |
| [season1.csv](season1.csv) | The same plan as a table, read by the tools. |
| [roster23.csv](roster23.csv) | All 24 tributes of the 23rd: district, age at the reaping, trade, height, look, Capitol odds, fate, and the files where each is seen and where their face is shown. Checked against the cast, the timeline and the beats. |
| [threads.md](threads.md) | Every link between Shorts: objects passed between Games, families, victors who become mentors, records that lie, habits that echo, and viewer theories. |
| `secrets.md` | The answer to the mystery, for planning only. **Not in git** (the repository is public). The owner holds it; an encrypted copy, `secrets.md.enc`, is committed. |

## Our calendar

The archive dates every Game by Treaty Year: the nth Games are held in TY n. The 74th is held in
TY74. "TY" is our label, not a canon term.

## Our three stamps

| Stamp | Meaning on screen |
|---|---|
| **UNAIRED** | Parts of the Game were cut from the broadcast. The record is true as far as it goes. |
| **FALSE RECORD** | The record states something the cut footage shows is untrue. |
| **ERASED** | The Game was pulled from the archive: no recap reel, the arena never named or opened as a museum, the victor of record struck from the Hall of Victors and listed as dying of illness the following year. |

## Tools

From `shorts/`:

```bash
node unaired/tools/bible.mjs cast
```

```bash
node unaired/tools/bible.mjs check
```

`cast` rebuilds the character sheets from `cast.json`. `check` tests the timeline, the cast and the
season plan against canon and against each other: era rules, victor arithmetic, canon names, ages,
district colours, the release chain and the end-card questions. It also scans every public file for
words that could give the mystery away. Run it after every change; it must print no problems.

To restore `secrets.md` in a fresh checkout (the passphrase is held by the channel owner):

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in unaired/bible/secrets.md.enc -out unaired/bible/secrets.md
```

### The learning loop

When a file goes up, add a line `#NNN,<its link>` to `unaired/published.csv` (under the `file,url`
header). Once the files have views, export them from YouTube Studio (Analytics, Advanced mode,
Content, with the metrics Views, Average percentage viewed, Stayed to watch or Swiped away, and
Comments added) and run:

```bash
npm run review -- path/to/export.csv
```

To read the theories as well, add `--comments comments.txt`: one comment per line, with `#NNN` first to
tie it to a file (a CSV with a `text` column works too). The report says which hooks, people and
threads hold viewers, what commenters talk about and build theories on, and how to steer Season 2:
who gets more files, which hooks to reuse, which threads to pay off. It is written to
`unaired/output/review/`, which is kept out of git because it quotes viewers.

## Status

Phase 1 is done. On 2026-12-08 the owner said to go ahead and adjust the finished Shorts, so the
phases run on without stopping: Phase 2, the look (a ten-still style board), then the pipeline and the
pilots, Files #001-#003. The owner reviews the finished work.
