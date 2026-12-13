// The learning loop: which hooks, characters and threads the audience responds to, from YouTube's own
// numbers, to steer Season 2.
//
//   node unaired/tools/review.mjs <stats.csv> [--comments <file>] [--out <dir>]
//   npm run review -- <stats.csv> [--comments <file>]
//
// <stats.csv> is YouTube Studio's export: Analytics > Advanced mode > Content, exported as CSV, with the
// metrics Views, Average percentage viewed (%), Stayed to watch (%) or Swiped away (%) (the Shorts feed's
// "viewed vs swiped away") and Comments added. Likes, Shares, Subscribers, Average view duration and
// Video publish time are used when present. Column names are matched loosely, so a hand-made CSV works:
//   file,views,avg_pct,stayed_pct,comments        (or swiped_pct in place of stayed_pct)
//
// Each row is matched to one of our files by its video id (unaired/published.csv: file,url), else by its
// title (a title option in publish/NNN.md, or "#NNN" in the title). Rows that match nothing are named in
// the report and left out, and so is the "Total" row.
//
// --comments <file>: viewer comments, for the theories people are building. Either a CSV with a text
// column (text, comment, comment text, body) and optionally one naming the video (video id, video title,
// title, file), or plain text with one comment per line, each optionally starting "#NNN" or "NNN:" to tie
// it to a file.
//
// The report goes to output/review/stats-<date>.md, with its numbers in stats-<date>.json. It stays out of
// git (output/ is ignored): it quotes viewers, and the repository is public.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const UNAIRED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => fs.readFileSync(path.join(UNAIRED, ...p), 'utf8');
const exists = (...p) => fs.existsSync(path.join(UNAIRED, ...p));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ------------------------------------------------------------------ reading

/** CSV with quoted fields (doubled quotes, commas and newlines inside quotes) and a byte-order mark. */
export function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let f = '';
  let q = false;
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
  const [head = [], ...body] = rows.filter((r) => r.length > 1 || r[0].trim() !== '');
  const keys = head.map((h) => h.trim());
  return { keys, rows: body.map((r) => Object.fromEntries(keys.map((h, i) => [h, (r[i] ?? '').trim()]))) };
}

/** A number as Studio writes it: "1,234", "61.3%", "0:00:43" (seconds). Blank or a dash is null. */
export function num(v) {
  if (v == null) return null;
  const s = String(v).trim();
  if (s === '' || /^[-–—]$/.test(s)) return null;
  if (/^\d+:\d{1,2}(:\d{1,2})?$/.test(s)) return s.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
  const n = Number(s.replace(/[,%\s]/g, ''));
  return Number.isFinite(n) ? n : null;
}

// Each metric's possible column names, most specific first. The order of the keys matters: a column is
// given to the first metric that claims it ("Average percentage viewed" before any "viewed").
const COLUMNS = {
  file: [/^#?file$/i, /^file ?(no|number)$/i],
  id: [/^content$/i, /^video id$/i, /^video$/i],
  title: [/^video title$/i, /^title$/i],
  published: [/publish(ed)? (time|date)/i, /^published$/i],
  views: [/^views$/i],
  avgPct: [/average percentage viewed/i, /^avg_?pct$/i],
  stayed: [/stayed to watch/i, /^stayed_?pct$/i, /^viewed \(%\)$/i, /viewed vs\.? swiped/i],
  swiped: [/swiped away/i, /^swiped?_?pct$/i],
  comments: [/^comments( added)?$/i],
  likes: [/^likes$/i],
  shares: [/^shares$/i],
  subs: [/^subscribers( gained)?$/i],
  avgDur: [/average view duration/i, /^avg_?dur/i],
};

/** Which column holds each metric. */
export function columnsOf(keys) {
  const used = new Set();
  const out = {};
  for (const [metric, res] of Object.entries(COLUMNS)) {
    const hit = keys.find((h) => !used.has(h) && res.some((re) => re.test(h)));
    if (hit) { out[metric] = hit; used.add(hit); }
  }
  return out;
}

/** The video id in a YouTube link (shorts/, youtu.be/, watch?v=), or the text itself if it is an id. */
export function videoId(s) {
  const t = String(s ?? '').trim();
  const m = t.match(/(?:shorts\/|youtu\.be\/|[?&]v=)([\w-]{6,})/);
  if (m) return m[1];
  return /^[\w-]{6,}$/.test(t) ? t : '';
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9#]+/g, ' ').trim();

// ------------------------------------------------------------------ what we made

/** Every scripted file: its label, hook, turn and who is drawn, from scripts/NNN.md's header. */
export function ourFiles() {
  const files = {};
  for (const f of fs.readdirSync(path.join(UNAIRED, 'scripts')).filter((x) => /^\d{3}\.md$/.test(x)).sort()) {
    const n = f.slice(0, 3);
    const md = read('scripts', f);
    const field = (name) => (md.match(new RegExp(`^- \\*\\*${esc(name)}:\\*\\*\\s*(.+)$`, 'm')) ?? [])[1]?.trim() ?? '';
    // "# #005 · Game 23 · File 4 · Faces in the Fog · UNAIRED"
    const parts = md.split('\n')[0].replace(/^#\s*#\d{3}\s*·\s*/, '').split('·').map((s) => s.trim());
    const label = parts.slice(0, -2).join(' · ');
    const titles = exists('publish', `${n}.md`)
      ? [...read('publish', `${n}.md`).matchAll(/^\d+\.\s+(.+?)\s+\(\d+\)\s*$/gm)].map((m) => m[1])
      : [];
    files[n] = {
      file: n,
      label,
      title: parts.at(-2) ?? '',
      stamp: parts.at(-1) ?? '',
      fragment: /fragment/i.test(label),
      hook: field('Hook') || 'unknown',
      turn: field('The turn'),
      drawn: field('Drawn').split(',').map((s) => s.trim().replace(/@.*$/, '')).filter(Boolean),
      titles,
      md,
    };
  }
  return files;
}

/** Everyone with a name: the cast, the 23rd's roster, and the Archivist. */
export function people() {
  const byId = {};
  for (const c of JSON.parse(read('bible', 'characters', 'cast.json')).cast ?? []) byId[c.id] = { id: c.id, name: c.name };
  if (exists('bible', 'roster23.csv')) {
    for (const r of parseCsv(read('bible', 'roster23.csv')).rows) {
      const id = r.sheet || r.name.toLowerCase().replace(/[^a-z]+/g, '-');
      byId[id] ??= { id, name: r.name };
    }
  }
  byId.archivist ??= { id: 'archivist', name: 'The Archivist' };
  return byId;
}

const firstName = (p) => p.name.replace(/^The /, '').split(' ')[0];

/**
 * How much of a file each person in it carries: 1 for being drawn, 2 for each line they speak, 0.5 for
 * each time the picture or the narration names them. A file's numbers count towards its people in
 * proportion.
 */
export function weightsOf(file, byId) {
  const body = file.md.split('\n').filter((l) => l.startsWith('|')).join('\n');
  const w = {};
  for (const id of file.drawn) {
    const p = byId[id];
    if (!p) { w[id] = 1; continue; }
    const first = firstName(p);
    const spoken = (body.match(new RegExp(`\\*\\*${esc(first.toUpperCase())}:\\*\\*`, 'g')) ?? []).length;
    const named = (body.match(new RegExp(`\\b${esc(first)}\\b`, 'g')) ?? []).length;
    w[id] = 1 + 2 * spoken + 0.5 * named;
  }
  return w;
}

/** The threads in bible/threads.md that name files: objects, mentors, records that lie, crossings. */
export function threadsOf() {
  if (!exists('bible', 'threads.md')) return [];
  const out = [];
  let section = '';
  for (const line of read('bible', 'threads.md').split('\n')) {
    const h = line.match(/^##\s+\d+\.\s+(.+)$/);
    if (h) { section = h[1].trim(); continue; }
    const files = [...new Set([...line.matchAll(/#(\d{3})\b/g)].map((m) => m[1]))];
    if (!files.length) continue;
    let name = '';
    if (line.startsWith('|')) name = line.split('|')[1] ?? '';
    else if (/^\s*-\s+\*\*/.test(line)) name = (line.match(/\*\*(.+?)\*\*/) ?? [])[1] ?? '';
    name = name.replace(/\*\*|`/g, '').trim();
    if (!name) continue;
    if (name.length > 56) name = `${name.slice(0, 55).replace(/\s+\S*$/, '')}…`;
    out.push({ name, section, files });
  }
  return out;
}

/** published.csv: file number by video id. */
export function publishedIds() {
  if (!exists('published.csv')) return {};
  const out = {};
  for (const line of read('published.csv').split('\n')) {
    const m = line.match(/^\s*#?(\d{3})\s*,\s*(\S+)/);
    if (m && videoId(m[2])) out[videoId(m[2])] = m[1];
  }
  return out;
}

// ------------------------------------------------------------------ the numbers

/** Which of our files a Studio row is: by id, then by title, then "#NNN" in the title. */
export function matcher(files, ids) {
  const byTitle = {};
  for (const f of Object.values(files)) for (const t of f.titles) byTitle[norm(t)] = f.file;
  return (id, title, fileCell) => {
    const n = String(fileCell ?? '').match(/^#?0*(\d{1,3})$/);
    if (n) return n[1].padStart(3, '0');
    const v = videoId(id);
    if (v && ids[v]) return ids[v];
    const t = norm(title);
    if (t && byTitle[t]) return byTitle[t];
    // Studio cuts long titles with an ellipsis: match on the start.
    const cut = t.replace(/\s*\.\.\.$|…$/, '');
    if (cut.length >= 20) for (const [k, f] of Object.entries(byTitle)) if (k.startsWith(cut)) return f;
    const hash = String(title ?? '').match(/#(\d{3})\b/);
    return hash && files[hash[1]] ? hash[1] : null;
  };
}

const mean = (xs) => {
  const v = xs.filter((x) => x != null && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const wmean = (pairs) => {
  let s = 0;
  let w = 0;
  for (const [x, k] of pairs) if (x != null && Number.isFinite(x) && k > 0) { s += x * k; w += k; }
  return w ? s / w : null;
};
const sdev = (xs) => {
  const v = xs.filter((x) => x != null && Number.isFinite(x));
  if (v.length < 2) return 0;
  const m = mean(v);
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1));
};

// What a file's score is made of. Stayed-to-watch is the Shorts feed's own first test, so it leads.
const SIGNALS = [
  ['stayed', 0.4, 'stayed to watch (viewed vs swiped away)'],
  ['avgPct', 0.3, 'average percentage viewed'],
  ['commentsPer1k', 0.2, 'comments per 1,000 views'],
  ['logViews', 0.1, 'views'],
];

/** The analysis: per file, per hook, per person, per thread, and what the comments talk about. */
export function analyse({ statsText, commentsText = null, files = ourFiles(), byId = people(), threads = threadsOf(), ids = publishedIds(), now = new Date() }) {
  const { keys, rows } = parseCsv(statsText);
  const col = columnsOf(keys);
  if (!col.views) throw new Error(`no Views column among: ${keys.join(', ')}`);
  const match = matcher(files, ids);
  const got = {};
  const unmatched = [];
  for (const r of rows) {
    const id = col.id ? r[col.id] : '';
    const title = col.title ? r[col.title] : '';
    if (/^total$/i.test(id) || /^total$/i.test(title) || (!id && !title && !(col.file && r[col.file]))) continue;
    const f = match(id, title, col.file ? r[col.file] : null);
    if (!f || !files[f]) { unmatched.push({ id, title }); continue; }
    const views = num(r[col.views]);
    const stayed = col.stayed ? num(r[col.stayed]) : col.swiped && num(r[col.swiped]) != null ? 100 - num(r[col.swiped]) : null;
    const comments = col.comments ? num(r[col.comments]) : null;
    const pub = col.published ? Date.parse(r[col.published]) : NaN;
    const prev = got[f];
    // The same video twice (two exports pasted together): keep the row with more views.
    if (prev && (prev.views ?? 0) >= (views ?? 0)) continue;
    got[f] = {
      file: f,
      views,
      stayed,
      avgPct: col.avgPct ? num(r[col.avgPct]) : null,
      comments,
      likes: col.likes ? num(r[col.likes]) : null,
      shares: col.shares ? num(r[col.shares]) : null,
      subs: col.subs ? num(r[col.subs]) : null,
      avgDur: col.avgDur ? num(r[col.avgDur]) : null,
      days: Number.isFinite(pub) ? Math.max(0, Math.round((now - pub) / 864e5)) : null,
      commentsPer1k: comments != null && views ? (comments / views) * 1000 : null,
      logViews: views ? Math.log10(views + 1) : null,
    };
  }
  const list = Object.values(got).sort((a, b) => a.file.localeCompare(b.file));

  // A file's score: how far above (+) or below (−) the channel's own average it sits on each signal, in
  // standard deviations, weighted. Signals with fewer than two values are left out.
  const used = SIGNALS.filter(([k]) => list.filter((r) => r[k] != null).length >= 2 && sdev(list.map((r) => r[k])) > 0);
  const total = used.reduce((a, [, w]) => a + w, 0);
  for (const r of list) {
    let s = 0;
    let w = 0;
    for (const [k, wt] of used) {
      if (r[k] == null) continue;
      const xs = list.map((x) => x[k]);
      s += (wt / total) * ((r[k] - mean(xs)) / sdev(xs));
      w += wt / total;
    }
    r.score = w ? s / w : null;
  }

  const groupStats = (members) => {
    // members: [[row, weight]]
    const views = members.reduce((a, [r]) => a + (r.views ?? 0), 0);
    const comments = members.reduce((a, [r]) => a + (r.comments ?? 0), 0);
    return {
      n: members.length,
      weight: members.reduce((a, [, w]) => a + w, 0),
      views,
      stayed: wmean(members.map(([r, w]) => [r.stayed, w])),
      avgPct: wmean(members.map(([r, w]) => [r.avgPct, w])),
      commentsPer1k: views ? (comments / views) * 1000 : null,
      score: wmean(members.map(([r, w]) => [r.score, w])),
      files: members.map(([r]) => r.file),
    };
  };
  const ranked = (obj) => Object.values(obj).sort((a, b) => (b.score ?? -9) - (a.score ?? -9) || b.views - a.views);

  const hooks = {};
  for (const r of list) (hooks[files[r.file].hook] ??= []).push([r, 1]);
  const kinds = {};
  for (const r of list) (kinds[files[r.file].fragment ? 'Fragments (other Games)' : 'The main Game'] ??= []).push([r, 1]);
  const chars = {};
  for (const r of list) for (const [id, w] of Object.entries(weightsOf(files[r.file], byId))) (chars[id] ??= []).push([r, w]);
  const threadGroups = {};
  for (const t of threads) {
    const members = list.filter((r) => t.files.includes(r.file)).map((r) => [r, 1]);
    if (members.length) threadGroups[t.name] = { ...groupStats(members), name: t.name, section: t.section };
  }

  const out = {
    date: now.toISOString().slice(0, 10),
    columns: col,
    signals: used.map(([k, w, label]) => ({ key: k, weight: w / total, label })),
    rows: rows.length,
    files: list.map((r) => ({ ...r, title: files[r.file].title, label: files[r.file].label, hook: files[r.file].hook })),
    unmatched,
    hooks: ranked(Object.fromEntries(Object.entries(hooks).map(([k, m]) => [k, { ...groupStats(m), name: k }]))),
    kinds: ranked(Object.fromEntries(Object.entries(kinds).map(([k, m]) => [k, { ...groupStats(m), name: k }]))),
    characters: ranked(Object.fromEntries(Object.entries(chars).map(([id, m]) => [id, { ...groupStats(m), id, name: byId[id]?.name ?? id }]))),
    threads: ranked(threadGroups),
    comments: commentsText == null ? null : readComments(commentsText, { files, byId, threads, ids, match }),
  };
  // Comment mentions on the people and threads tables.
  if (out.comments) {
    for (const c of out.characters) c.mentions = out.comments.mentions[`character:${c.id}`]?.all ?? 0;
    for (const t of out.threads) t.mentions = out.comments.mentions[`thread:${t.name}`]?.all ?? 0;
  }
  return out;
}

// ------------------------------------------------------------------ the comments

// Words that mark a comment as a theory, a guess or a question about what happens.
const THEORY = /\?|\b(i think|theory|theories|maybe|what if|i bet|must be|has to be|could be|is actually|probably|calling it|predict|i reckon|plot twist|secretly|i knew)\b/i;
// The mystery's public surface: what the files show on screen and the end cards ask about. The Archivist
// is a person in the tables, found by these words as well as by name.
const ARCHIVIST = /\barchivist\b|\bgr[ae]y (coat|hood|figure)\b|\bash[- ]grey\b|\bthe figure\b|\bback row\b/i;
const MYSTERY = [
  ['the hovercraft window', /\bhovercraft\b|\bwindow\b/i],
  ['erased Games', /\berased\b|\bmissing (games?|victors?)\b|\bunaired\b/i],
  ['knots and cords', /\bknot(s|ted)?\b|\bcords?\b|\bthreads?\b/i],
];
// First names that are also everyday words: these only count with a capital letter.
const COMMON = new Set(['cameo', 'garner', 'pascal', 'tansy', 'hob', 'cole', 'merle']);

function entitiesOf(byId, threads) {
  const out = [];
  for (const p of Object.values(byId)) {
    if (p.id === 'archivist') {
      out.push({ key: `character:${p.id}`, name: p.name, kind: 'person', test: (s) => ARCHIVIST.test(s) });
      continue;
    }
    const first = firstName(p);
    const res = [new RegExp(`\\b${esc(p.name.replace(/^The /, ''))}\\b`, 'i')];
    if (first.length >= 3 && first !== p.name.replace(/^The /, '')) res.push(new RegExp(`\\b${esc(first)}\\b`, COMMON.has(first.toLowerCase()) ? '' : 'i'));
    out.push({ key: `character:${p.id}`, name: p.name, kind: 'person', test: (s) => res.some((re) => re.test(s)) });
  }
  for (const t of threads.filter((x) => /^Objects/i.test(x.section))) {
    // "The brass pump key" -> "pump key"; "Ivo's violet thread" -> "violet thread".
    const words = t.name.replace(/^The /i, '').replace(/^\w+['’]s /, '').toLowerCase().split(/\s+/);
    const tail = words.slice(-2).join(' ');
    const re = new RegExp(`\\b${esc(tail)}\\b`, 'i');
    out.push({ key: `thread:${t.name}`, name: t.name, kind: 'thread', test: (s) => re.test(s) });
  }
  for (const [name, re] of MYSTERY) out.push({ key: `mystery:${name}`, name, kind: 'mystery', test: (s) => re.test(s) });
  return out;
}

function readComments(text, { files, byId, threads, ids, match }) {
  const list = [];
  const csv = parseCsv(text);
  const textCol = csv.keys.find((h) => /^(text|comment|comment text|body)$/i.test(h));
  if (textCol) {
    const vidCol = csv.keys.find((h) => h !== textCol && /^(video id|video|content|video title|title|file)$/i.test(h));
    for (const r of csv.rows) {
      if (!r[textCol]) continue;
      const v = vidCol ? r[vidCol] : '';
      list.push({ text: r[textCol], file: v ? match(v, v, /^#?\d{1,3}$/.test(v) ? v : null) : null });
    }
  } else {
    for (const raw of text.replace(/^﻿/, '').split('\n')) {
      const l = raw.trim();
      if (!l) continue;
      const m = l.match(/^#(\d{3})\b[\s:–-]*(.*)$/) ?? l.match(/^(\d{3}):\s*(.*)$/);
      list.push(m ? { text: m[2], file: files[m[1]] ? m[1] : null } : { text: l, file: null });
    }
  }
  const ents = entitiesOf(byId, threads);
  const mentions = {};
  const pairs = {};
  let theories = 0;
  for (const c of list) {
    c.theory = THEORY.test(c.text);
    if (c.theory) theories++;
    c.about = ents.filter((e) => e.test(c.text));
    for (const e of c.about) {
      const m = (mentions[e.key] ??= { name: e.name, kind: e.kind, all: 0, theory: 0, quotes: [] });
      m.all++;
      if (c.theory) {
        m.theory++;
        if (m.quotes.length < 3) m.quotes.push(c.text.length > 160 ? `${c.text.slice(0, 157).replace(/\s+\S*$/, '')}…` : c.text);
      }
    }
    if (c.theory) {
      const names = c.about.map((e) => e.name).sort();
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) pairs[`${names[i]} + ${names[j]}`] = (pairs[`${names[i]} + ${names[j]}`] ?? 0) + 1;
    }
  }
  return {
    count: list.length,
    tied: list.filter((c) => c.file).length,
    theories,
    mentions,
    pairs: Object.entries(pairs).sort((a, b) => b[1] - a[1]).slice(0, 8),
    perFile: Object.fromEntries(Object.keys(files).map((f) => [f, list.filter((c) => c.file === f).length]).filter(([, n]) => n)),
  };
}

// ------------------------------------------------------------------ the report

const pct = (x) => (x == null ? '–' : `${x.toFixed(1)}%`);
const sc = (x) => (x == null ? '–' : `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(2)}`);
const int = (x) => (x == null ? '–' : Math.round(x).toLocaleString('en-GB'));
const per1k = (x) => (x == null ? '–' : x.toFixed(1));
const howSure = (n) => (n <= 1 ? 'one file: an anecdote' : n <= 3 ? `${n} files: thin` : `${n} files`);
const cell = (s) => String(s).replace(/\|/g, '/');

export function report(a, { source = 'stats.csv' } = {}) {
  const L = [];
  const c = a.comments;
  L.push('# The Unaired Games: what the audience responds to', '');
  L.push(`${a.date} · from \`${source}\`: ${a.rows} rows, ${a.files.length} matched to our files${c ? ` · ${c.count} comments` : ''}.`, '');
  if (!a.files.length) {
    L.push('No row matched a file. Add each video to `unaired/published.csv` (`#NNN,<url>`), or export with the Video title column.', '');
  }
  L.push(`**How to read it.** A file's score is how far above (+) or below (−) this channel's own average it sits, in standard deviations, from: ${a.signals.map((s) => `${s.label} ${Math.round(s.weight * 100)}%`).join(', ') || 'no signal with two or more values yet'}. A group's score is its files' scores averaged. The steer ranks groups by that score pulled towards zero when it rests on few files, and names only people who speak or are named. Fewer than four files in a group is a hint, not a finding; and a file up for two days is not comparable with one up for a month.`, '');

  // The steer first: what to do with it. It ranks groups by their score pulled towards zero when they
  // rest on few files (score x n/(n+1)), and counts only people who speak or are named somewhere (a
  // carried weight of 3 or more), so one strong file does not crown everyone who stood in it.
  L.push('## Season 2 steer', '');
  const shrunk = (x) => (x.score == null ? null : (x.score * x.n) / (x.n + 1));
  const byShrunk = (xs) => xs.filter((x) => x.score != null).sort((p, q) => shrunk(q) - shrunk(p));
  const people = byShrunk(a.characters.filter((x) => x.weight >= 3));
  const strong = people.filter((x) => shrunk(x) > 0).slice(0, 3);
  const talked = c ? Object.values(c.mentions).filter((m) => m.kind === 'person').sort((x, y) => y.all - x.all).slice(0, 3) : [];
  if (strong.length) L.push(`- **Give more files to:** ${strong.map((x) => `${x.name} (${sc(x.score)}, ${howSure(x.n)})`).join('; ')}.`);
  if (talked.length) L.push(`- **Most talked about in the comments:** ${talked.map((m) => `${m.name} (${m.all}${m.theory ? `, ${m.theory} in theories` : ''})`).join('; ')}.`);
  const weak = people.filter((x) => shrunk(x) < 0).slice(-2).reverse();
  if (weak.length) L.push(`- **Rethink how we use:** ${weak.map((x) => `${x.name} (${sc(x.score)}, ${howSure(x.n)})`).join('; ')}.`);
  const hooks = byShrunk(a.hooks);
  if (hooks.length > 1) L.push(`- **Hooks:** strongest ${hooks[0].name} (${sc(hooks[0].score)}, ${howSure(hooks[0].n)}); weakest ${hooks.at(-1).name} (${sc(hooks.at(-1).score)}, ${howSure(hooks.at(-1).n)}).`);
  else if (hooks.length) L.push(`- **Hooks:** only one kind measured so far (${hooks[0].name}).`);
  const threads = byShrunk(a.threads).filter((x) => shrunk(x) > 0).slice(0, 3);
  if (threads.length) L.push(`- **Threads to pay off sooner:** ${threads.map((x) => `${x.name} (${sc(x.score)}, ${howSure(x.n)})`).join('; ')}.`);
  if (c) {
    const theories = Object.values(c.mentions).filter((m) => m.theory).sort((x, y) => y.theory - x.theory).slice(0, 3);
    if (theories.length) L.push(`- **Theories to follow:** ${theories.map((m) => `${m.name} (${m.theory})`).join('; ')}. Plant the next clue where they are already looking; never confirm or deny in a reply.`);
  }
  if (a.kinds.length > 1) L.push(`- **Fragments against the main Game:** ${a.kinds.map((k) => `${k.name} ${sc(k.score)} (${howSure(k.n)})`).join('; ')}.`);
  L.push('');

  L.push('## Files', '');
  L.push('| # | Title | Days up | Views | Stayed | Avg viewed | Comments /1k | Score | Hook |', '|---|---|---|---|---|---|---|---|---|');
  for (const r of a.files) L.push(`| #${r.file} | ${cell(r.title)} | ${r.days ?? '–'} | ${int(r.views)} | ${pct(r.stayed)} | ${pct(r.avgPct)} | ${per1k(r.commentsPer1k)} | ${sc(r.score)} | ${cell(r.hook)} |`);
  L.push('');

  const table = (title, rows, first, extra = null) => {
    if (!rows.length) return;
    L.push(`## ${title}`, '');
    L.push(`| ${first} | Files | Views | Stayed | Avg viewed | Comments /1k | Score${extra ? ` | ${extra[0]}` : ''} |`, `|---|---|---|---|---|---|---${extra ? '|---' : ''}|`);
    for (const x of rows) L.push(`| ${cell(x.name)} | ${x.files.map((f) => `#${f}`).join(' ')} | ${int(x.views)} | ${pct(x.stayed)} | ${pct(x.avgPct)} | ${per1k(x.commentsPer1k)} | ${sc(x.score)}${extra ? ` | ${extra[1](x)}` : ''} |`);
    L.push('');
  };
  table('Hooks', a.hooks, 'Hook');
  table('The main Game and the fragments', a.kinds, 'Kind');
  L.push('People are weighted by how much of each file they carry: drawn 1, each line they speak 2, each time they are named 0.5.', '');
  table('People', a.characters, 'Person', c ? ['Comment mentions', (x) => x.mentions ?? 0] : null);
  table('Threads', a.threads, 'Thread', c ? ['Comment mentions', (x) => x.mentions ?? 0] : null);

  if (c) {
    L.push('## Comments', '');
    L.push(`${c.count} comments read; ${c.tied} tied to a file; ${c.theories} read as theories, guesses or questions.`, '');
    const top = Object.values(c.mentions).sort((x, y) => y.all - x.all).slice(0, 12);
    if (top.length) {
      L.push('| Talked about | Kind | Mentions | In theories |', '|---|---|---|---|');
      for (const m of top) L.push(`| ${cell(m.name)} | ${m.kind} | ${m.all} | ${m.theory} |`);
      L.push('');
    }
    const quoted = Object.values(c.mentions).filter((m) => m.quotes.length).sort((x, y) => y.theory - x.theory).slice(0, 5);
    if (quoted.length) {
      L.push('### Theories, by who or what they are about', '');
      for (const m of quoted) L.push(`- **${m.name}** (${m.theory}): ${m.quotes.map((q) => `"${q}"`).join(' · ')}`);
      L.push('');
    }
    if (c.pairs.length) {
      L.push('### Named together in theories', '');
      for (const [p, n] of c.pairs) L.push(`- ${p} (${n})`);
      L.push('');
    }
  }
  if (a.unmatched.length) {
    L.push('## Not matched', '');
    for (const u of a.unmatched) L.push(`- "${u.title || '(no title)'}"${u.id ? ` (${u.id})` : ''}: if it is ours, add it to \`unaired/published.csv\` as \`#NNN,<url>\`.`);
    L.push('');
  }
  L.push('## Columns read', '');
  L.push(Object.entries(a.columns).map(([k, v]) => `${k}: "${v}"`).join(' · '), '');
  return L.join('\n');
}

// ------------------------------------------------------------------ command

function main() {
  const args = process.argv.slice(2);
  const opt = (name) => {
    const i = args.indexOf(name);
    if (i < 0) return null;
    const v = args[i + 1];
    args.splice(i, 2);
    return v;
  };
  const commentsPath = opt('--comments');
  const outDir = opt('--out') ?? path.join(UNAIRED, 'output', 'review');
  const statsPath = args[0];
  if (!statsPath) {
    console.error('usage: node unaired/tools/review.mjs <stats.csv> [--comments <file>] [--out <dir>]');
    process.exit(2);
  }
  const a = analyse({
    statsText: fs.readFileSync(statsPath, 'utf8'),
    commentsText: commentsPath ? fs.readFileSync(commentsPath, 'utf8') : null,
  });
  const md = report(a, { source: path.basename(statsPath) });
  fs.mkdirSync(outDir, { recursive: true });
  const base = path.join(outDir, `stats-${a.date}`);
  fs.writeFileSync(`${base}.md`, md);
  fs.writeFileSync(`${base}.json`, JSON.stringify(a, null, 2));
  console.log(md);
  console.log(`\nwritten: ${path.relative(process.cwd(), `${base}.md`)} and .json`);
  if (!a.files.length) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
