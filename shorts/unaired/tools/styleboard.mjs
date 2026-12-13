#!/usr/bin/env node
// The style board: renders the ten stills that fix the look, checks the figure book against the
// bible, and lays everything out as one contact sheet plus a button-zone sheet.
//
//   node unaired/tools/styleboard.mjs            render all ten, then the sheets
//   node unaired/tools/styleboard.mjs night arena   render only these, then the sheets
//   node unaired/tools/styleboard.mjs --check    only check the figure book
//
// Output (never committed): unaired/output/style-board/NN-name.png, board.png, zones.png.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from 'esbuild';
import { OUT, UNAIRED, still, closeBrowser } from './render.mjs';

/** The ten stills, in board order: [name, board route, frame, composition, what it fixes]. */
export const STILLS = [
  ['card', 'card', 22, 'Still', 'The file card: number, Game, district, stamp, bars burning away'],
  ['arena', 'arena', 40, 'Still', 'A 3D arena: the Stair, morning of day 2'],
  ['square', 'square', 40, 'Still', 'District 5 square at dawn; the Archivist in the back row'],
  ['goodbye', 'goodbye', 60, 'Still', 'Character close-up: Tally and the key'],
  ['caption', 'caption', 34, 'Still', 'Captions: 2-4 words, typewriter, the word lit in the speaker colour'],
  ['night', 'night', 30, 'Still', 'A face in the sky'],
  ['archive', 'archive', 30, 'Still', 'The archive: one slot empty'],
  ['capitol', 'capitol', 30, 'Still', 'The Capitol: a Gamemaker over the model'],
  ['thumb', 'thumb', 40, 'Still', 'Thumbnail, 1080x1920'],
  ['thumb-wide', 'thumb-wide', 40, 'Wide', 'Thumbnail, 1280x720 for compilations'],
];
/** Stills with words on them: these get the button-zone check. */
const WORDS = new Set(['card', 'caption', 'night', 'thumb']);

const DIR = path.join(OUT, 'style-board');
const FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf';

/** Hair that covers the head down to the nape. */
const COVERS_NAPE = new Set(['cap', 'cap-short', 'bowl']);
/** Adults whose bare head is the design, not a gap. */
const BARE_BY_DESIGN = { 'tertius-bloom': "the escort's Capitol topknot", 'aurelian-vosk': 'bald, with a line of silver at the back' };

/** Bundle looks.ts and read the figure book, then check it against cast.json, roster23.csv and Figure.tsx. */
async function checkBook() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ug-book-'));
  const out = path.join(tmp, 'looks.mjs');
  const facesOut = path.join(tmp, 'faces.mjs');
  await build({ entryPoints: [path.join(UNAIRED, 'remotion/three/figure/looks.ts')], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
  await build({ entryPoints: [path.join(UNAIRED, 'remotion/kit/faces.ts')], bundle: true, platform: 'node', format: 'esm', outfile: facesOut, logLevel: 'error' });
  const { BOOK } = await import(out);
  const { FACES } = await import(facesOut);
  fs.rmSync(tmp, { recursive: true, force: true });
  const cast = JSON.parse(fs.readFileSync(path.join(UNAIRED, 'bible/characters/cast.json'), 'utf8')).cast;
  const [head, ...rows] = fs.readFileSync(path.join(UNAIRED, 'bible/roster23.csv'), 'utf8').trim().split('\n').map((l) => l.split(','));
  const roster = rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
  const figure = fs.readFileSync(path.join(UNAIRED, 'remotion/three/figure/Figure.tsx'), 'utf8');
  const problems = [];
  for (const [key, lk] of Object.entries(BOOK)) {
    const sheet = cast.find((c) => c.id === lk.id);
    const tribute = roster.find((r) => r.name === lk.name);
    if (sheet && !key.includes('@')) {
      if (sheet.look.height_cm !== lk.heightCm) problems.push(`${key}: height ${lk.heightCm} cm, sheet says ${sheet.look.height_cm}`);
      if (sheet.look.colour !== lk.district) problems.push(`${key}: colour ${lk.district}, sheet says ${sheet.look.colour}`);
    } else if (tribute) {
      if (Number(tribute.height_cm) !== lk.heightCm) problems.push(`${key}: height ${lk.heightCm} cm, roster says ${tribute.height_cm}`);
      if (tribute.district !== lk.district) problems.push(`${key}: district ${lk.district}, roster says ${tribute.district}`);
    } else if (key !== 'archivist' && !key.includes('@')) problems.push(`${key}: on neither a sheet nor the roster`);
    for (const h of [lk.hair].flat()) if (h !== 'none' && !figure.includes(`case '${h}'`)) problems.push(`${key}: hair '${h}' is not drawn by Figure.tsx`);
    for (const k of lk.kit) if (!figure.includes(`kit.includes('${k}')`)) problems.push(`${key}: kit '${k}' is not drawn by Figure.tsx`);
    // Hair reads from every side (viral notes, rule 11). Tor's crown-only shell and Skerry's crop passed this
    // book while both read bald from behind, so: every head is covered to the nape, unless a hood or a
    // headscarf covers it or it is bare by design (named below); and every girl has a style over her cap.
    const parts = [lk.hair].flat();
    const sex = sheet?.sex ?? tribute?.sex;
    const covered = parts.some((h) => COVERS_NAPE.has(h)) || lk.kit.includes('hood') || lk.kit.includes('headscarf') || key in BARE_BY_DESIGN;
    if (!covered) problems.push(`${key}: hair ${JSON.stringify(lk.hair)} leaves the back of the head bare; add 'cap' or 'cap-short'`);
    if (sex === 'F' && !parts.some((h) => !COVERS_NAPE.has(h) && h !== 'none'))
      problems.push(`${key}: a girl with only a cap; give her a style over it (bob, shoulder, long, braids, bunches, bun-high...)`);
  }
  // An elimination card is the viewer's last look at a tribute, so it must be the same person: the roster's
  // name, district and age, and the figure's own skin and hair. Davin's card in File 004 was paler and
  // fairer than the boy in File 002, and Petra's card did not match her figure in File 005.
  const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
  for (const [key, f] of Object.entries(FACES)) {
    // One of the thirty is checked against their sheet (age = their Game minus the year they were born);
    // any other tribute against the roster of the 23rd.
    const sheet = cast.find((c) => c.id === f.id);
    const tribute = roster.find((r) => same(r.name, f.name));
    const rec = sheet ? { src: 'sheet', name: sheet.name, district: sheet.district, age: Number(sheet.game) - Number(sheet.born_ty) }
      : tribute ? { src: 'roster', name: tribute.name, district: tribute.district, age: Number(tribute.age) } : null;
    if (!rec) problems.push(`card ${key}: ${f.name} is on neither a sheet nor the roster`);
    else {
      if (!same(rec.name, f.name)) problems.push(`card ${key}: name ${f.name}, ${rec.src} says ${rec.name}`);
      if (rec.district !== f.district) problems.push(`card ${key}: district ${f.district}, ${rec.src} says ${rec.district}`);
      if (rec.age !== f.age) problems.push(`card ${key}: age ${f.age}, ${rec.src} says ${rec.age}`);
    }
    const lk = BOOK[f.id];
    if (lk && !same(lk.palette.skin, f.skin)) problems.push(`card ${key}: skin ${f.skin}, the figure ${f.id} has ${lk.palette.skin}`);
    if (lk && !same(lk.palette.hair, f.hairHex)) problems.push(`card ${key}: hair ${f.hairHex}, the figure ${f.id} has ${lk.palette.hair}`);
  }
  return { count: Object.keys(BOOK).length, cards: Object.keys(FACES).length, problems };
}

const magick = (args) => execFileSync('convert', args, { stdio: 'inherit' });

async function main() {
  const args = process.argv.slice(2);
  const book = await checkBook();
  console.log(`figure book: ${book.count} entries and ${book.cards} cards, ${book.problems.length} problems`);
  for (const p of book.problems) console.log(`  ! ${p}`);
  if (args.includes('--check')) process.exit(book.problems.length ? 1 : 0);

  const only = args.filter((a) => !a.startsWith('--'));
  fs.mkdirSync(DIR, { recursive: true });
  const files = [];
  try {
    for (const [i, [name, route, frame, id, what]] of STILLS.entries()) {
      const file = path.join(DIR, `${String(i + 1).padStart(2, '0')}-${name}.png`);
      files.push([file, name, what]);
      if (only.length && !only.includes(name)) continue;
      const ms = await still({ id, props: { still: route }, frame, output: file });
      const size = execFileSync('identify', ['-format', '%wx%h', file]).toString();
      const want = id === 'Wide' ? '1280x720' : '1080x1920';
      console.log(`${name.padEnd(11)} ${size} ${size === want ? 'ok' : `WRONG SIZE (want ${want})`}  ${(ms / 1000).toFixed(1)}s`);
    }
  } finally {
    await closeBrowser();
  }

  // The board: ten tiles, labelled.
  const board = path.join(DIR, 'board.png');
  execFileSync('montage', [
    ...files.flatMap(([f, name]) => ['-label', name, f]),
    '-tile', '5x2', '-geometry', '432x768+14+14', '-background', '#0C0C0E', '-fill', '#E9E1CF', '-font', FONT, '-pointsize', '20',
    '-title', 'THE UNAIRED GAMES  ·  ARCHIVE NOIR  ·  STYLE BOARD', board,
  ]);
  // The button-zone sheet: every still with words, the zones YouTube covers shaded red.
  const zones = [];
  for (const [f, name] of files.filter(([, n]) => WORDS.has(n))) {
    const z = f.replace(/\.png$/, '-zones.png');
    magick([f, '-fill', 'rgba(229,72,77,0.28)', '-draw', 'rectangle 0,1536 1080,1920', '-draw', 'rectangle 918,0 1080,1536', '-fill', 'rgba(229,72,77,0.12)', '-draw', 'rectangle 0,0 918,190', z]);
    zones.push(['-label', `${name}: red = covered`, z]);
  }
  const zoneSheet = path.join(DIR, 'zones.png');
  execFileSync('montage', [...zones.flat(), '-tile', `${zones.length}x1`, '-geometry', '432x768+14+14', '-background', '#0C0C0E', '-fill', '#E9E1CF', '-font', FONT, '-pointsize', '18', zoneSheet]);
  console.log(`\nboard: ${board}\nzones: ${zoneSheet}`);
  if (book.problems.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
