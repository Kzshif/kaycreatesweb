#!/usr/bin/env node
// The Unaired Games: series bible tools.
//   node unaired/tools/bible.mjs cast    rebuild characters/*.md and characters/README.md from cast.json
//   node unaired/tools/bible.mjs check   check the bible against canon rules (exit 1 on any problem)
// Run from shorts/ (paths are resolved from this file, so any working directory works).
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BIBLE = join(ROOT, 'bible');
const CHAR = join(BIBLE, 'characters');

const read = (p) => readFileSync(join(BIBLE, p), 'utf8');
const castFile = () => JSON.parse(read('characters/cast.json'));

// Minimal CSV parser: quoted fields with doubled quotes, commas, newlines inside quotes.
export function parseCsv(text) {
  const rows = []; let row = []; let f = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { f += '"'; i++; }
      else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1 || r[0] !== '');
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const timeline = () => parseCsv(read('timeline.csv'));
const season = () => parseCsv(read('season1.csv'));

const districtLabel = (d) => (d === 'Capitol' ? 'The Capitol' : `District ${d}`);
const slug = (c) => c.id;

function sheet(c, colours, files) {
  const col = colours[c.look.colour];
  const age = c.game - c.born_ty;
  const appears = c.appears.length
    ? c.appears.map((f) => `- ${f}: ${files[f] ? `${files[f].label}, "${files[f].title}"` : 'unlisted'}`).join('\n')
    : '- Not in Season 1. Written for a future season.';
  const L = c.look;
  return `# ${c.name}

**${districtLabel(c.district)} · Game ${c.game} · born TY${c.born_ty} (${age} in TY${c.game})**

${c.role}
On record: ${c.on_record}

| | |
|---|---|
| Want | ${c.want} |
| Fear | ${c.fear} |
| Secret | ${c.secret} |
| Wound from before | ${c.wound} |
| The object they carry | ${c.object} |
| Habit | ${c.habit} |
| How they speak | ${c.speech} |
| Who they love or owe | ${c.loves_or_owes} |
| Trade: how it shapes their thinking and fighting | ${c.trade} |
| A person, not a victim | ${c.person} |

## As a stick figure

| | |
|---|---|
| Height | ${L.height.toFixed(2)} (${L.height_cm} cm) |
| Posture | ${L.posture} |
| Hair tuft | ${L.hair} |
| Scarf | ${L.scarf} |
| Limp | ${L.limp} |
| Colour | ${col.name} \`${col.hex}\` (${c.look.colour === 'Capitol' ? 'the Capitol' : `District ${c.look.colour}`}) |
| Brows | ${L.brows} |
| Marks | ${L.marks} |
| Read at a glance by | ${L.silhouette} |

Faces are brows only: no eyes, ever. Emotion comes from the brows, head tilt and posture.

## Voice

${c.voice}

## Appears in

${appears}

## Continuity

${c.continuity.map((x) => `- ${x}`).join('\n')}

<!-- Generated from cast.json by tools/bible.mjs. Edit cast.json, then run: node unaired/tools/bible.mjs cast -->
`;
}

function buildCast() {
  const { cast, colours, scale } = castFile();
  const files = Object.fromEntries(season().map((r) => [r.file, r]));
  for (const f of readdirSync(CHAR)) if (/^\d\d-.*\.md$/.test(f) && !f.startsWith('00-')) unlinkSync(join(CHAR, f));
  cast.forEach((c, i) => writeFileSync(join(CHAR, `${String(i + 1).padStart(2, '0')}-${slug(c)}.md`), sheet(c, colours, files)));
  const rows = cast.map((c, i) => `| ${i + 1} | [${c.name}](${String(i + 1).padStart(2, '0')}-${slug(c)}.md) | ${districtLabel(c.district)} | ${c.game} | ${c.role.split('.')[0]} | \`${colours[c.look.colour].hex}\` | ${c.appears.join(' ') || 'future'} |`);
  const key = Object.entries(colours).map(([d, v]) => `| ${d === 'Capitol' ? 'Capitol' : d} | ${v.trade} | ${v.name} | \`${v.hex}\` |`);
  writeFileSync(join(CHAR, 'README.md'), `# Characters

Thirty original characters across twelve Games, plus [the Archivist](00-the-archivist.md), a figure
seen at the edges of many Games. Every sheet is generated from \`cast.json\`; edit that file, then run
\`node unaired/tools/bible.mjs cast\` from \`shorts/\`. \`check\` tests them against canon.

No character here is a canon character, and no name reuses a canon first name or surname
(\`../canon-names.txt\`). Canon characters may be named in narration or records, never drawn or voiced.

| # | Name | From | Game | Role | Colour | Appears in |
|---|---|---|---|---|---|---|
${rows.join('\n')}

## District colours (proposed; fixed in Phase 2)

The only saturated colours in the series. Everything else is near-black, ash grey and parchment.

| District | Trade | Colour | Hex |
|---|---|---|---|
${key.join('\n')}

## Stick-figure scale

${scale} Every figure is paper-white with one district colour: a scarf, rim light, armband or object.
Faces are brows only.

## The narrator

Not an on-screen character: a calm archival voice that reads file cards and the occasional line of
record. Never named on screen.
`);
  console.log(`wrote ${cast.length} sheets and README.md`);
}

// ---------------------------------------------------------------- checks
function check() {
  const problems = [];
  const bad = (m) => problems.push(m);
  const { cast, colours } = castFile();
  const tl = timeline();
  const byGame = Object.fromEntries(tl.map((r) => [Number(r.game), r]));
  const canonNames = read('canon-names.txt').split('\n').map((s) => s.trim()).filter(Boolean);
  const canonTokens = new Set(canonNames.flatMap((n) => n.split(/[\s'-]+/)).filter((t) => t.length > 2).map((t) => t.toLowerCase()));

  // timeline
  if (tl.length !== 75) bad(`timeline has ${tl.length} rows, expected 75`);
  tl.forEach((r, i) => {
    const g = Number(r.game);
    if (g !== i + 1) bad(`timeline row ${i + 1} is game ${r.game}`);
    if (Number(r.ty) !== g) bad(`game ${g}: ty ${r.ty}`);
    if (Number(r.years_before_74th) !== 74 - g) bad(`game ${g}: years_before_74th ${r.years_before_74th}`);
    if (!['covered', 'mentioned', 'unknown'].includes(r.canon_status)) bad(`game ${g}: canon_status "${r.canon_status}"`);
    if (r.canon_status === 'unknown') {
      if (!['unaired', 'erased', 'false record'].includes(r.our_status)) bad(`game ${g}: unknown Game needs unaired/erased/false record, got "${r.our_status}"`);
      if (!r.arena) bad(`game ${g}: unknown Game needs an arena idea`);
    } else if (r.our_status !== 'canon') bad(`game ${g}: canon Game must have our_status "canon"`);
    if (g < 25 && /cornucopia|chariot|plate|parachute|force field/i.test(r.arena)) bad(`game ${g}: pre-25th arena mentions a later invention`);
  });
  for (const g of [10, 50, 74, 75]) if (byGame[g]?.canon_status !== 'covered') bad(`game ${g} must be covered`);
  const canonVictorGames = [11, 25, 34, 38, 45, 46, 49, 62, 63, 64, 65, 67, 70, 71, 73];
  for (const g of canonVictorGames) if (byGame[g]?.canon_status === 'unknown') bad(`game ${g} has a canon victor; it cannot be unknown`);
  const erased = tl.filter((r) => r.our_status === 'erased');
  if (erased.length !== 5) bad(`expected 5 erased Games (victor budget), found ${erased.length}`);
  for (const r of erased) {
    if (!new RegExp(`died of illness TY${Number(r.game) + 1}`).test(r.victor_on_record)) bad(`erased game ${r.game}: victor of record must die of illness the next year`);
    if (!/never named/i.test(r.arena)) bad(`erased game ${r.game}: arena must be marked never named`);
  }
  for (const g of [38, 39, 40, 41, 42]) if (/\(4\)/.test(byGame[g].victor_on_record) && byGame[g].canon_status === 'unknown') bad(`game ${g}: no District 4 victor of ours near the 40th`);

  // cast
  if (cast.length !== 30) bad(`cast has ${cast.length} characters, expected 30`);
  const need = ['id', 'name', 'game', 'district', 'born_ty', 'role', 'on_record', 'appears', 'trade', 'want', 'fear', 'secret', 'wound', 'object', 'habit', 'speech', 'voice', 'loves_or_owes', 'person', 'look', 'continuity'];
  const needLook = ['height', 'height_cm', 'posture', 'hair', 'scarf', 'limp', 'colour', 'brows', 'marks', 'silhouette'];
  const seen = new Set();
  const games = new Set();
  let diedBefore75 = 0;
  for (const c of cast) {
    for (const k of need) if (c[k] === undefined || c[k] === '') bad(`${c.name || c.id}: missing ${k}`);
    for (const k of needLook) if (c.look?.[k] === undefined || c.look?.[k] === '') bad(`${c.name}: look missing ${k}`);
    if (!colours[c.look.colour]) bad(`${c.name}: unknown colour ${c.look.colour}`);
    if (c.look.colour !== c.district) bad(`${c.name}: colour ${c.look.colour} is not their district ${c.district}`);
    for (const part of c.name.split(/\s+/)) if (canonTokens.has(part.toLowerCase())) bad(`${c.name}: "${part}" is a canon name`);
    const first = c.name.split(' ')[0];
    if (seen.has(first)) bad(`${c.name}: first name used twice`); seen.add(first);
    const row = byGame[c.game];
    if (!row) bad(`${c.name}: no Game ${c.game}`);
    else if (row.canon_status !== 'unknown') bad(`${c.name}: Game ${c.game} is canon (${row.canon_status}); our characters live in unknown Games`);
    games.add(c.game);
    // Everyone from a district was a tribute in their Game, except the parents and the Peacekeeper.
    const age = c.game - c.born_ty;
    const tribute = c.district !== 'Capitol' && !/mother|Peacekeeper sergeant/i.test(c.role);
    if (tribute && (age < 12 || age > 18)) bad(`${c.name}: a tribute aged ${age} in Game ${c.game} (must be 12-18)`);
    const isVictor = /^Victor of the \d+/.test(c.on_record);
    if (isVictor && c.district === '12') bad(`${c.name}: District 12 never wins`);
    if (isVictor && c.district === '4') bad(`${c.name}: no District 4 victors of ours`);
    if (isVictor && c.district === '7' && c.sex === 'F') bad(`${c.name}: no female District 7 victor alive at the 75th`);
    const d = c.on_record.match(/Died of illness, TY(\d+)/);
    if (isVictor && d && Number(d[1]) < 75) diedBefore75++;
    for (const f of c.appears) if (!/^#\d{3}$/.test(f)) bad(`${c.name}: bad file id ${f}`);
  }
  if (diedBefore75 !== 5) bad(`victor budget: ${diedBefore75} of our victors die before the 75th, expected exactly 5`);
  if (games.size < 10) bad(`characters span only ${games.size} Games`);

  // season plan
  const s = season();
  if (s.length !== 15) bad(`season1.csv has ${s.length} files, expected 15 (10 story + 5 fragments)`);
  const story = s.filter((r) => r.game === '23');
  if (story.length !== 10) bad(`Season 1 tells Game 23 in ${story.length} files, expected 10`);
  if (s.filter((r) => /Fragment/.test(r.label)).length !== 5) bad('expected 5 fragments');
  s.forEach((r, i) => {
    const row = byGame[Number(r.game)];
    if (!row || row.canon_status !== 'unknown') bad(`${r.file}: Game ${r.game} is not ours to tell`);
    if (row && r.stamp.toLowerCase() !== row.our_status) bad(`${r.file}: stamp ${r.stamp} but timeline says ${row.our_status}`);
    const next = s[i + 1];
    if (next && r.next_file !== next.file) bad(`${r.file}: next_file ${r.next_file}, expected ${next.file}`);
    if (!r.question) bad(`${r.file}: no closing question`);
    if (!r.turn) bad(`${r.file}: no emotional turn`);
    if (!/redacted record|line of dialogue|cannon|face in the sky/.test(r.hook)) bad(`${r.file}: hook "${r.hook}" is not one of the four hook types`);
  });
  const castFiles = new Set(cast.flatMap((c) => c.appears));
  for (const f of castFiles) if (!s.find((r) => r.file === f)) bad(`a character appears in ${f}, which is not in season1.csv`);

  // seasons.md: one "### #NNN" section per file, and the cast's appearances match the beats both ways.
  // A character "appears" in a file when the beats name them; a bare possessive ("Tor's brows") does not count.
  if (existsSync(join(BIBLE, 'seasons.md'))) {
    const md = read('seasons.md');
    const sections = {};
    for (const m of md.matchAll(/^### (#\d{3}) ·[^\n]*\n([\s\S]*?)(?=^##)/gm)) sections[m[1]] = m[2];
    for (const r of s) if (!sections[r.file]) bad(`seasons.md has no section for ${r.file}`);
    for (const c of cast) {
      const first = c.name.split(' ')[0];
      const n = `(?:${first}|${first.toUpperCase()})`; // dialogue labels are in capitals: TALLY: "..."
      const named = new RegExp(`\\b${n}\\b`);
      const present = new RegExp(`\\b${n}\\b(?!'s)|\\b${first}'s group\\b`);
      for (const f of c.appears) if (sections[f] && !named.test(sections[f])) bad(`${c.name} is listed in ${f} but the beats in seasons.md never name them`);
      for (const [f, text] of Object.entries(sections)) {
        if (present.test(text) && !c.appears.includes(f)) bad(`seasons.md ${f} names ${c.name}, but cast.json does not list ${f} for them`);
      }
    }
  }

  // public files must not carry the mystery's answer (the repository is public): every file in bible/
  // except the private secrets.
  const walk = (dir) => readdirSync(join(BIBLE, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = dir ? `${dir}/${e.name}` : e.name;
    return e.isDirectory() ? walk(rel) : [rel];
  });
  const publicText = walk('').filter((p) => /\.(md|csv|json|txt)$/.test(p) && !/^secrets\./.test(p)).map((p) => [p, read(p)]);
  const tells = /\b(refus\w*|same face|surger\w*|holder\b|the office\b|successor)/i;
  for (const [p, t] of publicText) {
    const m = t.match(tells);
    if (m) bad(`${p}: contains "${m[0]}", which could give the mystery away in a public file`);
  }

  // A safety net, not a full list: well-known lines and coinages from the books and films must never
  // appear in anything we write for the screen. (canon.md and canon-names.txt describe canon, so they are
  // exempt.)
  const canonLines = /odds be ever|may the odds|volunteer as tribute|stay with me|real or not real|happy hunger games|the real enemy|girl on fire|fire is catching|if we burn|the things we love most|stronger than fear|hanging tree|deep in the meadow|mockingjay|nightlock|tracker jacker/i;
  for (const [p, t] of publicText) {
    if (/^canon(\.md|-names\.txt)$/.test(p)) continue;
    const m = t.match(canonLines);
    if (m) bad(`${p}: contains "${m[0]}", a canon line or coinage we never use`);
  }
  if (!existsSync(join(BIBLE, 'secrets.md'))) console.warn('note: secrets.md is not in this checkout (it is kept out of git)');

  if (problems.length) {
    console.error(problems.map((p) => `  - ${p}`).join('\n'));
    console.error(`${problems.length} problem(s)`);
    process.exit(1);
  }
  console.log(`bible OK: 75 Games, ${cast.length} characters across ${games.size} Games, ${s.length} Season 1 files, victor budget 5/5`);
}

const cmd = process.argv[2];
if (cmd === 'cast') buildCast();
else if (cmd === 'check') check();
else { console.error('usage: bible.mjs cast|check'); process.exit(2); }
