// A finished batch, ready to send: each file's upload copy, covers, captions and publishing pack,
// with its check report and contact sheet, and one README that leads with what to do at upload.
// Written to unaired/output/batches/<name>.zip, stored rather than deflated (the MP4s and JPEGs are
// already compressed). unaired/output is gitignored: videos never go into git.
//
//   node unaired/tools/batch.mjs <name> 001 002 003 ...
//
// A file goes in only once make.mjs has taken it through its last stage (meta) with nothing failed;
// otherwise the batch is refused and the reason named, so a half-made file is never sent.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const UNAIRED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(UNAIRED, 'output');

/** status.csv rows by file number (the same cells make.mjs writes; titles may hold commas in quotes). */
const status = () => {
  const rows = {};
  const lines = fs.readFileSync(path.join(UNAIRED, 'status.csv'), 'utf8').trim().split('\n');
  const head = lines.shift().split(',');
  for (const line of lines) {
    const cells = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted && ch === '"' && line[i + 1] === '"') (cur += '"'), i++;
      else if (ch === '"') quoted = !quoted;
      else if (ch === ',' && !quoted) cells.push(cur), (cur = '');
      else cur += ch;
    }
    cells.push(cur);
    const row = Object.fromEntries(head.map((h, i) => [h, cells[i] ?? '']));
    rows[row.file] = row;
  }
  return rows;
};

/** The lines of one "## Heading" section of a markdown report, without the heading. */
const section = (md, heading) => {
  const at = md.split('\n');
  const i = at.findIndex((l) => l.startsWith(`## ${heading}`));
  if (i < 0) return [];
  const rest = at.slice(i + 1);
  const j = rest.findIndex((l) => l.startsWith('## '));
  return (j < 0 ? rest : rest.slice(0, j)).map((l) => l.trim()).filter(Boolean);
};

function gather(file) {
  const dir = path.join(OUT, file);
  if (!fs.existsSync(dir)) throw new Error(`${file}: no output folder`);
  const master = fs.readdirSync(dir).find((f) => /^unaired-\d{3}-.+\.mp4$/.test(f) && !f.endsWith('-watch.mp4'));
  const need = {
    video: master && path.join(dir, master),
    coverTall: path.join(dir, 'cover-tall.jpg'),
    coverWide: path.join(dir, 'cover-wide.jpg'),
    captions: path.join(dir, 'captions.srt'),
    metadata: path.join(dir, 'metadata.md'),
    report: path.join(dir, 'check', 'report.md'),
    sheet: path.join(dir, 'check', 'sheet.png'),
  };
  const missing = Object.entries(need).filter(([, p]) => !p || !fs.existsSync(p)).map(([k]) => k);
  if (missing.length) throw new Error(`${file}: missing ${missing.join(', ')}`);
  // Everything the pack is made from must be newer than the picture it describes.
  const made = fs.statSync(need.video).mtimeMs;
  const stale = ['report', 'sheet', 'coverTall', 'metadata'].filter((k) => fs.statSync(need[k]).mtimeMs < made - 1000);
  if (stale.length) throw new Error(`${file}: ${stale.join(', ')} older than ${master}; run make.mjs ${file} covers check meta`);
  const report = fs.readFileSync(need.report, 'utf8');
  const fileLine = section(report, 'File')[0] || '';
  const loud = section(report, 'Loudness')[0] || '';
  const problems = section(report, 'Problems').filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
  const none = problems.length === 1 && /^none\b/i.test(problems[0]);
  const meta = fs.readFileSync(need.metadata, 'utf8');
  const title = section(meta, 'Title options').find((l) => /^1\. /.test(l))?.replace(/^1\. /, '') ?? '';
  return {
    file,
    dir,
    need,
    seconds: Number(fileLine.match(/([\d.]+) s \(timeline/)?.[1] ?? NaN),
    lufs: loud.match(/integrated (-?[\d.]+) LUFS/)?.[1] ?? '?',
    peak: loud.match(/true peak (-?[\d.]+) dBTP/)?.[1] ?? '?',
    problems: none ? [] : problems,
    title,
  };
}

function main() {
  const [name, ...files] = process.argv.slice(2);
  if (!name || !files.length || !files.every((f) => /^\d{3}$/.test(f))) {
    console.error('usage: node unaired/tools/batch.mjs <name> 001 002 ...');
    process.exit(2);
  }
  const st = status();
  const notDone = files.filter((f) => st[f]?.stage !== 'meta').map((f) => `${f} (${st[f]?.stage || 'not started'})`);
  if (notDone.length) throw new Error(`not finished: ${notDone.join(', ')}. Run make.mjs to the meta stage first.`);
  const items = files.map(gather);

  const lines = [`# The Unaired Games · batch "${name}": files ${files.join(', ')}`, ''];
  lines.push(`Made ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC. Each folder holds the upload copy (the MP4), both covers, captions.srt, metadata.md (titles, description, hashtags, playlist, pinned comment, settings), the check report and its contact sheet.`, '');
  lines.push('| File | Working title | Length | Loudness | True peak | Problems from the checks |', '|---|---|---|---|---|---|');
  for (const it of items) {
    lines.push(`| #${it.file} | ${it.title.replace(/\|/g, '/')} | ${it.seconds.toFixed(1)} s | ${it.lufs} LUFS | ${it.peak} dBTP | ${it.problems.length ? it.problems.join('; ').replace(/\|/g, '/') : 'none'} |`);
  }
  lines.push('', '## At upload, every file', '');
  lines.push('- Upload the `unaired-NNN-….mp4` in the file\'s folder as a Short (1080x1920, 30 fps).');
  lines.push('- Audience: not made for kids. The altered or synthetic content answer, with its reason, is under Settings in metadata.md.');
  lines.push('- Thumbnail frame: `cover-tall.jpg`. Subtitles: upload `captions.srt` as English.');
  lines.push('- Title, description, hashtags and playlist from metadata.md; pin its comment once the Short is live.');
  lines.push('- Release in file order: each description names the file before and after it. After each upload, add its link to `unaired/published.csv` and run `node unaired/tools/make.mjs NNN meta` to fill in the links.');
  const readme = lines.join('\n') + '\n';

  const batches = path.join(OUT, 'batches');
  const stage = path.join(batches, name);
  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });
  fs.writeFileSync(path.join(stage, 'README.md'), readme);
  for (const it of items) {
    const d = path.join(stage, it.file);
    fs.mkdirSync(d);
    // Hard links: the batch folder costs no disk, and the zip reads the files themselves.
    for (const src of Object.values(it.need)) fs.linkSync(src, path.join(d, path.basename(src)));
  }
  const zip = path.join(batches, `${name}.zip`);
  fs.rmSync(zip, { force: true });
  execFileSync('zip', ['-q', '-0', '-r', zip, name], { cwd: batches });
  fs.rmSync(stage, { recursive: true, force: true });
  const mb = (fs.statSync(zip).size / 1048576).toFixed(1);
  console.log(readme);
  console.log(`zip  ${path.relative(path.dirname(UNAIRED), zip)} (${mb} MB, ${items.length} files)`);
}

try {
  main();
} catch (e) {
  console.error(`batch: ${e.message}`);
  process.exit(1);
}
