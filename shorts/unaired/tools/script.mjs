#!/usr/bin/env node
// Scripts: check them against the bible, and print them as shot lists.
//
//   node unaired/tools/script.mjs lint [001 ...]   every rule the bible and canon set, per file
//   node unaired/tools/script.mjs md [001 ...]     write unaired/scripts/NNN.md, the readable shot list
//
// The scripts are TypeScript (unaired/remotion/files/fNNN.ts) so Remotion draws from the very same
// data; this tool bundles them with esbuild to read them here.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const UNAIRED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIBLE = path.join(UNAIRED, 'bible');

/** Bundle a TS module and import it. */
export async function loadTs(entry) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ug-ts-'));
  const out = path.join(tmp, 'm.mjs');
  await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error', loader: { '.woff2': 'empty' } });
  const m = await import(out);
  fs.rmSync(tmp, { recursive: true, force: true });
  return m;
}

export const loadScripts = async () => (await loadTs(path.join(UNAIRED, 'remotion/files/index.ts'))).FILES;

const csv = (file) => {
  const [head, ...rows] = fs.readFileSync(file, 'utf8').trim().split('\n').map(splitCsv);
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
};
function splitCsv(line) {
  const out = [];
  let cur = '';
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

// Catchphrases and slogans from the books and films. Never in a line, a record or a card.
const QUOTES = [
  'odds be ever', 'ever in your favo', 'happy hunger games', 'ladies first', 'i volunteer', 'girl on fire', 'real or not real',
  'real enemy', 'stay alive', 'if we burn', 'burn with us', 'things we love most', 'stronger than fear', 'mockingjay', 'mocking jay',
  'tracker jacker', 'nightlock', 'jabberjay', 'hanging tree', 'deep in the meadow', 'three-finger', 'three finger salute',
];
// Words that would put an injury on screen or in the ear. Deaths are a cannon and a face in the sky.
const GORE = ['blood', 'bleed', 'bloody', 'gore', 'corpse', 'stab', 'stabbed', 'slit', 'gut', 'guts', 'wound', 'wounded', 'severed', 'decapitat', 'mutilat'];

function words(s) {
  return s.toLowerCase().replace(/[’']/g, "'").match(/[a-z0-9'-]+/g) ?? [];
}

/** Every rule we can check without the timeline. Returns { errors, warnings }. */
export async function lint(sc, ctx) {
  const E = [];
  const W = [];
  const where = (s) => `#${sc.file} ${s}`;
  const plan = ctx.season.find((r) => r.file === `#${sc.file}`);
  if (!plan) E.push(where('is not in season1.csv'));
  else {
    for (const [k, v] of [['game', String(sc.game)], ['label', sc.label], ['title', sc.title], ['stamp', sc.stamp], ['hook', sc.hook], ['turn', sc.turn], ['question', sc.question], ['next_file', `#${sc.next.file}`], ['next_label', sc.next.label]])
      if (plan[k] !== v) E.push(where(`${k} is "${v}", season1.csv says "${plan[k]}"`));
    // The end card's second line follows the rule in seasons.md.
    const next = ctx.season.find((r) => r.file === `#${sc.next.file}`);
    const fileNo = (label) => Number(/File (\d+)/.exec(label)?.[1]);
    let want;
    if (/Fragment/.test(sc.label)) {
      const g23 = ctx.season.slice(ctx.season.indexOf(plan) + 1).find((r) => /File \d+/.test(r.label));
      want = g23 ? `This fragment continues in ${g23.label.replace(' · ', ', ')}.` : 'Season 2 opens on Game 31.';
    } else {
      want = `Game ${sc.game}, File ${fileNo(sc.label)} continues in File ${fileNo(sc.label) + 1}.`;
      if (next && /Fragment/.test(next.label)) want += ` Before that: Game ${next.game}.`;
    }
    if (sc.file === '014') want = 'Game 23 ends here. Its last fragment: Game 31.';
    if (sc.file === '015') want = 'Season 2 opens on Game 31.';
    if (sc.continues !== want) E.push(where(`end card says "${sc.continues}", the rule gives "${want}"`));
  }

  // Shots and lines.
  const shotIds = new Set();
  const lineIds = [];
  let turns = 0;
  for (const sh of sc.shots) {
    if (shotIds.has(sh.id)) E.push(where(`shot ${sh.id} appears twice`));
    shotIds.add(sh.id);
    if (sh.turn) turns++;
    const flat = ['card', 'end', 'record', 'index', 'static'].includes(sh.scene);
    if (!flat && !ctx.scenes.has(sh.scene)) E.push(where(`${sh.id}: no 3D scene called "${sh.scene}"`));
    if (!flat && !sh.cam && !sh.set?.view) E.push(where(`${sh.id}: a 3D shot needs a camera (cam, or one of its scene's set views)`));
    const ids = new Set((sh.lines ?? []).map((l) => l.id));
    for (const l of sh.lines ?? []) {
      lineIds.push(l.id);
      if (!ctx.roles.has(l.who)) E.push(where(`${l.id}: "${l.who}" has no voice in casting.json`));
      const n = words(l.text).length;
      if (n > 12) E.push(where(`${l.id}: ${n} words; lines stay short (12 at most)`));
      else if (n > 9 && l.who !== 'narrator') W.push(where(`${l.id}: ${n} words; could be shorter`));
    }
    const refs = [...(sh.cues ?? []).map((c) => c.at), ...Object.values(sh.act ?? {}).flat().map((k) => k.at), ...(sh.overlays ?? []).flatMap((o) => [o.at, o.until]), ...(sh.glitch ?? []).map((g) => g.at)];
    for (const r of refs) {
      if (typeof r !== 'string') continue;
      const m = /^(l\d+|end)(?:\.(start|end))?([+-]\d+(?:\.\d+)?)?$/.exec(r);
      if (!m) E.push(where(`${sh.id}: cannot read the time "${r}"`));
      else if (m[1] !== 'end' && !ids.has(m[1])) E.push(where(`${sh.id}: "${r}" names a line that is not in this shot`));
    }
    for (const c of sh.cues ?? []) if (!ctx.sounds.has(c.sound)) E.push(where(`${sh.id}: no sound called "${c.sound}" in the library`));
    for (const o of sh.overlays ?? []) if (o.kind === 'slate' && o.text.length > 34) W.push(where(`${sh.id}: overlay "${o.text}" is long for a slate`));
    for (const o of sh.overlays ?? []) {
      if (o.kind !== 'tag') continue;
      if (o.text.length > 20) E.push(where(`${sh.id}: name tag "${o.text}" is too long to read at a glance (20 letters at most)`));
      if ((o.sub ?? '').length > 34) E.push(where(`${sh.id}: name tag line "${o.sub}" is too long (34 at most)`));
      if (o.who && !sc.cast.some((k) => k.split('@')[0] === o.who)) E.push(where(`${sh.id}: name tag for ${o.who}, who is not in the cast`));
    }
    for (const o of sh.overlays ?? []) {
      if (o.kind !== 'fallen') continue;
      if (!ctx.faces?.has(o.who)) E.push(where(`${sh.id}: elimination card for "${o.who}", who has no face in kit/faces.ts`));
      if ((o.text ?? '').length > 34) E.push(where(`${sh.id}: elimination card line "${o.text}" is too long (34 at most)`));
      if (o.sub && !['ERASED', 'UNAIRED', 'FALSE RECORD'].includes(o.sub)) E.push(where(`${sh.id}: elimination card stamp "${o.sub}" is not a stamp`));
    }
    if (sh.enter && !['flash', 'zoom', 'whip', 'redact', 'glitch'].includes(sh.enter.kind)) E.push(where(`${sh.id}: no transition called "${sh.enter.kind}"`));
    if (sh.enter && sh === sc.shots[0]) W.push(where(`${sh.id}: the first shot has nothing to transition from`));
    for (const slot of Object.keys(sh.act ?? {})) if (!flat && ctx.slots[sh.scene] && !ctx.slots[sh.scene].includes(slot)) E.push(where(`${sh.id}: scene "${sh.scene}" has no one called "${slot}"`));
  }
  const dupes = lineIds.filter((id, i) => lineIds.indexOf(id) !== i);
  if (dupes.length) E.push(where(`line ids used twice: ${[...new Set(dupes)].join(', ')}`));
  if (turns !== 1) E.push(where(`${turns} shots are marked as the turn; a Short has exactly one`));
  if (sc.shots[sc.shots.length - 1]?.scene !== 'end') E.push(where('the last shot must be the end card'));
  const first = sc.shots[0];
  const hookOk = ['card', 'record', 'index'].includes(first.scene) || (first.lines?.length && (first.lead ?? 0.3) <= 1.5) || (first.cues ?? []).some((c) => c.sound === 'cannon' && Number(c.at) <= 1.5);
  if (!hookOk) E.push(where('no hook in the first two seconds: open on a record, a line, a cannon or a face in the sky'));

  // People: drawn only if original and in the figure book; voiced only if cast; the Archivist never speaks.
  for (const key of sc.cast) {
    if (!ctx.book[key]) E.push(where(`cast "${key}" is not in the figure book`));
    const id = key.split('@')[0];
    const sheet = ctx.cast.find((c) => c.id === id);
    const tribute = ctx.roster.find((r) => r.name.toLowerCase().replace(/\s+/g, '-') === id);
    if (!sheet && !tribute && id !== 'archivist') E.push(where(`"${key}" is neither a character sheet nor on the roster`));
    const asName = id.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join(' ');
    if (ctx.canonFull.some((n) => n.toLowerCase() === asName.toLowerCase())) E.push(where(`"${key}" is a canon character: canon characters are never drawn`));
    const age = Number(key.split('@')[1]);
    if (sheet && age && sheet.born_ty !== undefined && sc.year - sheet.born_ty !== age) E.push(where(`"${key}": born TY${sheet.born_ty}, so ${sc.year - sheet.born_ty} in TY${sc.year}, not ${age}`));
  }
  for (const sh of sc.shots) for (const l of sh.lines ?? []) if (l.who !== 'narrator' && !sc.cast.some((k) => k.split('@')[0] === l.who)) E.push(where(`${l.id}: ${l.who} speaks but is not in the cast`));

  // Words: no quotes from the books or films, no gore, canon names only in narration and records.
  const texts = [
    ...sc.shots.flatMap((sh) => (sh.lines ?? []).map((l) => ({ where: l.id, text: l.text, who: l.who }))),
    ...sc.shots.flatMap((sh) => (sh.overlays ?? []).map((o) => ({ where: `${sh.id} overlay`, text: o.text, who: 'record' }))),
    ...sc.card.map((f) => ({ where: 'card', text: `${f.k} ${f.v}`, who: 'record' })),
    { where: 'question', text: sc.question, who: 'record' },
    { where: 'title', text: sc.title, who: 'record' },
  ];
  for (const t of texts) {
    const low = t.text.toLowerCase().replace(/[’]/g, "'");
    for (const q of QUOTES) if (low.includes(q)) E.push(where(`${t.where}: "${t.text}" uses "${q}", which belongs to the books or films`));
    for (const w of words(t.text)) if (GORE.some((g) => w.startsWith(g))) E.push(where(`${t.where}: "${w}" puts an injury on screen; deaths are a cannon and a face in the sky`));
    if (t.who !== 'narrator' && t.who !== 'record')
      for (const name of ctx.canonFull) if (low.includes(name.toLowerCase())) W.push(where(`${t.where}: a character says the canon name "${name}"; canon names belong in narration or records`));
  }

  // Continuity: kit that comes and goes names real shots.
  for (const c of sc.continuity ?? []) if (c.from !== 'never' && !shotIds.has(c.from)) E.push(where(`continuity for ${c.who} names shot ${c.from}, which does not exist`));
  return { errors: E, warnings: W };
}

export async function context() {
  const season = csv(path.join(BIBLE, 'season1.csv'));
  const casting = JSON.parse(fs.readFileSync(path.join(UNAIRED, 'voices/casting.json'), 'utf8'));
  const cast = JSON.parse(fs.readFileSync(path.join(BIBLE, 'characters/cast.json'), 'utf8')).cast;
  const roster = csv(path.join(BIBLE, 'roster23.csv'));
  const canon = fs.readFileSync(path.join(BIBLE, 'canon-names.txt'), 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
  const { BOOK } = await loadTs(path.join(UNAIRED, 'remotion/three/figure/looks.ts'));
  let scenes = new Set();
  let slots = {};
  const sceneIndex = path.join(UNAIRED, 'remotion/scenes/slots.ts');
  if (fs.existsSync(sceneIndex)) {
    const m = await loadTs(sceneIndex);
    slots = m.SLOTS;
    scenes = new Set(Object.keys(m.SLOTS));
  }
  // The faces an elimination card can show (kit/faces.ts).
  let faces = new Set();
  const facesTs = path.join(UNAIRED, 'remotion/kit/faces.ts');
  if (fs.existsSync(facesTs)) faces = new Set(Object.keys((await loadTs(facesTs)).FACES));
  const soundDir = path.join(UNAIRED, 'sound');
  const sounds = new Set(fs.existsSync(path.join(soundDir, 'library.json')) ? Object.keys(JSON.parse(fs.readFileSync(path.join(soundDir, 'library.json'), 'utf8')).sounds) : []);
  return {
    season,
    roles: new Set(casting.roles.map((r) => r.id)),
    cast,
    roster,
    canonFull: canon.filter((n) => n.includes(' ')),
    book: BOOK,
    scenes,
    slots,
    sounds,
    faces,
  };
}

// ------------------------------------------------------------------ the shot list

const fmtAt = (a) => (typeof a === 'number' ? `${a.toFixed(1)}s` : a);

export function shotList(sc, timeline) {
  const T = timeline ? Object.fromEntries(timeline.shots.map((s) => [s.id, s])) : {};
  const L = timeline ? Object.fromEntries(timeline.lines.map((l) => [l.id, l])) : {};
  const out = [];
  out.push(`# #${sc.file} · ${sc.label} · ${sc.title} · ${sc.stamp}`, '');
  out.push('> Fan-made. An original story set in the world of the Hunger Games; not affiliated with the books, the films or their makers.', '');
  out.push(`- **Hook:** ${sc.hook}`, `- **The turn:** ${sc.turn}`, `- **End card:** "${sc.question}" · "${sc.continues}"`, `- **Next:** #${sc.next.file} (${sc.next.label})`);
  if (timeline) out.push(`- **Length:** ${timeline.seconds.toFixed(1)}s`);
  out.push(`- **Drawn:** ${sc.cast.join(', ')}`, '');
  out.push('| # | Time | Picture | Camera | Words | Sound |', '|---|---|---|---|---|---|');
  for (const sh of sc.shots) {
    const t = T[sh.id];
    const time = t ? `${t.start.toFixed(1)}–${t.end.toFixed(1)}` : '';
    const lines = (sh.lines ?? [])
      .map((l) => `**${l.who === 'narrator' ? 'NARRATOR' : l.who.split('-')[0].toUpperCase()}:** "${l.text}"${l.note ? ` _(${l.note})_` : ''}${L[l.id] ? ` \`${L[l.id].start.toFixed(1)}s\`` : ''}`)
      .join('<br>');
    const sound = [sh.sound ?? '', ...(sh.cues ?? []).map((c) => `\`${c.sound}@${fmtAt(c.at)}\``)].filter(Boolean).join(' ');
    out.push(`| ${sh.id}${sh.turn ? ' **TURN**' : ''} | ${time} | ${sh.what} | ${sh.camera} | ${lines} | ${sound} |`);
  }
  out.push('');
  return out.join('\n');
}

async function main() {
  const [cmd, ...only] = process.argv.slice(2);
  const files = await loadScripts();
  const pick = only.length ? only : Object.keys(files);
  if (cmd === 'lint') {
    const ctx = await context();
    let bad = 0;
    for (const f of pick) {
      const sc = files[f];
      if (!sc) {
        console.log(`#${f}: no script`);
        bad++;
        continue;
      }
      const { errors, warnings } = await lint(sc, ctx);
      console.log(`#${f} ${sc.title}: ${errors.length} errors, ${warnings.length} warnings`);
      for (const e of errors) console.log(`  ERROR ${e}`);
      for (const w of warnings) console.log(`  warn  ${w}`);
      bad += errors.length;
    }
    process.exit(bad ? 1 : 0);
  } else if (cmd === 'md') {
    fs.mkdirSync(path.join(UNAIRED, 'scripts'), { recursive: true });
    for (const f of pick) {
      const tl = path.join(UNAIRED, 'output', f, 'timeline.json');
      const md = shotList(files[f], fs.existsSync(tl) ? JSON.parse(fs.readFileSync(tl, 'utf8')) : null);
      fs.writeFileSync(path.join(UNAIRED, 'scripts', `${f}.md`), md);
      console.log(`unaired/scripts/${f}.md`);
    }
  } else {
    console.log('usage: script.mjs lint|md [file ...]');
    process.exit(2);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
