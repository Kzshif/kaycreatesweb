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
| Skin | ${L.palette.skin} \`${L.palette.skin_hex}\` |
| Hair colour | ${L.palette.hair_colour} \`${L.palette.hair_hex}\` |
| Clothes | ${L.palette.top} top \`${L.palette.top_hex}\`, ${L.palette.sleeves} sleeves; trousers \`${L.palette.bottom_hex}\`; shoes \`${L.palette.shoes_hex}\` |
| Brows | ${L.brows} |
| Marks | ${L.marks} |
| Read at a glance by | ${L.silhouette} |

Faces are brows only: no eyes, ever. Emotion comes from the brows, head tilt and posture. Head, neck and
hands are drawn in the skin tone; the body tubes wear the clothes. Unnamed extras stay paper-white, so the
named cast is always the colour in the frame.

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
  const needLook = ['height', 'height_cm', 'posture', 'hair', 'scarf', 'limp', 'colour', 'brows', 'marks', 'silhouette', 'palette'];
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

  // The 23rd's roster: all 24 tributes with their key details, tied to cast.json, the timeline and the
  // beats in seasons.md (the roster table, who dies when, and the faces and cannons the beats count).
  if (existsSync(join(BIBLE, 'roster23.csv'))) {
    const ro = parseCsv(read('roster23.csv'));
    const md = read('seasons.md');
    const sections = {};
    for (const m of md.matchAll(/^### (#\d{3}) ·[^\n]*\n([\s\S]*?)(?=^##)/gm)) sections[m[1]] = m[2];
    if (ro.length !== 24) bad(`roster23.csv has ${ro.length} tributes, expected 24`);
    for (let d = 1; d <= 12; d++) for (const sex of ['F', 'M']) {
      if (ro.filter((r) => r.district === String(d) && r.sex === sex).length !== 1) bad(`roster23.csv: District ${d} needs exactly one ${sex === 'F' ? 'girl' : 'boy'}`);
    }
    const castFirst = new Map(cast.map((c) => [c.name.split(' ')[0], c.name]));
    const firsts = new Set();
    for (const r of ro) {
      const age = Number(r.age);
      const first = r.name.split(' ')[0];
      if (!(age >= 12 && age <= 18)) bad(`roster23.csv ${r.name}: age ${r.age} (tributes are 12-18)`);
      if (Number(r.born_ty) !== 23 - age) bad(`roster23.csv ${r.name}: born TY${r.born_ty} but ${age} in TY23`);
      for (const part of r.name.split(/\s+/)) if (canonTokens.has(part.toLowerCase())) bad(`roster23.csv ${r.name}: "${part}" is a canon name`);
      if (firsts.has(first)) bad(`roster23.csv: first name ${first} used twice`);
      firsts.add(first);
      if (castFirst.has(first) && castFirst.get(first) !== r.name) bad(`roster23.csv ${r.name}: the first name already belongs to ${castFirst.get(first)}`);
      if (!/^\d+-1$/.test(r.odds)) bad(`roster23.csv ${r.name}: odds "${r.odds}"`);
      if (!['victor', 'day 1', 'day 2', 'night 3', 'day 4', 'day 5'].includes(r.fate)) bad(`roster23.csv ${r.name}: fate "${r.fate}"`);
      const h = Number(r.height_cm);
      if (!(h >= 135 && h <= 200)) bad(`roster23.csv ${r.name}: height ${r.height_cm} cm`);
      if (!r.trade || !r.look) bad(`roster23.csv ${r.name}: missing trade or look`);
      if (r.face_in_sky && !sections[r.face_in_sky]) bad(`roster23.csv ${r.name}: face_in_sky ${r.face_in_sky} is not a file`);
      if (r.sheet) {
        const c = cast.find((x) => x.id === r.sheet);
        if (!c) { bad(`roster23.csv ${r.name}: no sheet ${r.sheet}`); continue; }
        if (c.name !== r.name || c.district !== r.district || c.sex !== r.sex || c.game !== 23) bad(`roster23.csv ${r.name}: differs from cast.json`);
        if (c.game - c.born_ty !== age) bad(`roster23.csv ${r.name}: age ${age}, cast.json says ${c.game - c.born_ty}`);
        if (String(c.look.height_cm) !== r.height_cm) bad(`roster23.csv ${r.name}: ${r.height_cm} cm, cast.json says ${c.look.height_cm}`);
        if (r.seen_in !== c.appears.join(' ')) bad(`roster23.csv ${r.name}: seen_in differs from cast.json appears`);
      } else {
        const rx = new RegExp(`\\b(?:${first}|${first.toUpperCase()})\\b(?!'s)|\\b${first}'s group\\b`);
        const named = Object.entries(sections).filter(([, t]) => rx.test(t)).map(([f]) => f).join(' ');
        if (named !== r.seen_in) bad(`roster23.csv ${r.name}: seen_in "${r.seen_in}", but the beats name them in "${named}"`);
      }
    }
    for (const c of cast) {
      const tribute23 = c.game === 23 && c.district !== 'Capitol' && !/mother/i.test(c.role);
      if (tribute23 && !ro.find((r) => r.sheet === c.id)) bad(`${c.name} is a tribute of the 23rd but missing from roster23.csv`);
    }
    const victors = ro.filter((r) => r.fate === 'victor');
    if (victors.length !== 1) bad(`roster23.csv has ${victors.length} victors`);
    else if (!byGame[23].victor_on_record.includes(victors[0].name)) bad(`roster23.csv's victor ${victors[0].name} is not the timeline's (${byGame[23].victor_on_record})`);
    const fav = cast.find((c) => c.game === 23 && /favourite/i.test(c.role));
    const odds = (r) => Number(r.odds.split('-')[0]);
    const shortest = [...ro].sort((a, b) => odds(a) - odds(b))[0];
    if (fav && shortest.name !== fav.name) bad(`roster23.csv: ${fav.name} is the Capitol's favourite on his sheet, but ${shortest.name} has the shortest odds`);
    // the roster table in seasons.md
    const table = md.split('## The 24 tributes of the 23rd')[1]?.split('**Who dies when**')[0] ?? '';
    let cells = 0;
    for (const m of table.matchAll(/^\| (\d+) \|([^|]+)\|([^|]+)\|$/gm)) {
      for (const [cell, sex] of [[m[2], 'F'], [m[3], 'M']]) {
        cells++;
        const mm = cell.match(/^\s*(?:\*\*)?([^*,]+?)(?:\*\*)?, (\d+)/);
        const r = ro.find((x) => x.district === m[1] && x.sex === sex);
        if (!mm || !r || mm[1] !== r.name || mm[2] !== r.age) bad(`seasons.md roster: District ${m[1]} "${cell.trim()}" does not match roster23.csv`);
      }
    }
    if (cells !== 24) bad(`seasons.md roster table has ${cells} tributes, expected 24`);
    // who dies when
    const fates = { 'Day 1': 'day 1', 'Day 2': 'day 2', 'Night 3': 'night 3', 'Day 4': 'day 4', 'Day 5': 'day 5' };
    const deaths = md.split('**Who dies when**')[1]?.split('\n---')[0] ?? '';
    for (const m of deaths.matchAll(/^\| (Day \d|Night \d) \| ([^|]+) \|/gm)) {
      const listed = m[2].split(',').map((s) => s.replace(/\(.*?\)/g, '').trim()).sort().join(', ');
      const want = ro.filter((r) => r.fate === fates[m[1]]).map((r) => r.name.split(' ')[0]).sort().join(', ');
      if (listed !== want) bad(`seasons.md who dies when, ${m[1]}: ${listed}; roster23.csv says ${want}`);
    }
    // faces and cannons the beats count
    const WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
    const counted = [['#005', /Night 1\. (\w+) faces/, 'day 1'], ['#005', /Night 2\. (\w+) faces/, 'day 2'],
      ['#010', /(\w+) faces in the fog/, 'night 3'], ['#011', /(\w+) cannons\./, 'day 4']];
    for (const [f, re, fate] of counted) {
      const m = (sections[f] || '').match(re);
      const n = m ? WORD[m[1].toLowerCase()] ?? Number(m[1]) : null;
      const want = ro.filter((r) => r.fate === fate).length;
      if (n !== want) bad(`${f}: the beats count ${n} deaths for ${fate}, roster23.csv has ${want}`);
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
  const rosterN = existsSync(join(BIBLE, "roster23.csv")) ? parseCsv(read("roster23.csv")).length : 0;
  console.log(`bible OK: 75 Games, ${cast.length} characters across ${games.size} Games, ${s.length} Season 1 files, ${rosterN} tributes of the 23rd, victor budget 5/5`);
}

const cmd = process.argv[2];
if (cmd === 'cast') buildCast();
else if (cmd === 'check') check();
else { console.error('usage: bible.mjs cast|check'); process.exit(2); }
