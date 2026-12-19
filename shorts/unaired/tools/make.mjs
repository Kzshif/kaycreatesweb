#!/usr/bin/env node
// Makes a Short of The Unaired Games, stage by stage. Every stage records itself in
// unaired/status.csv, so work resumes where it stopped after a break.
//
//   node unaired/tools/make.mjs 001                 every stage, in order
//   node unaired/tools/make.mjs 001 voice time      only these stages
//
// Stages: lint, voice, time, align, md, plates, mix, video, covers, check, meta.
// Output goes to unaired/output/NNN/ (never stored in git).
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { context, lint, loadScripts, loadTs, shotList } from './script.mjs';

const UNAIRED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHORTS = path.dirname(UNAIRED);
const PY = path.join(SHORTS, '.venv/bin/python');
export const STAGES = ['lint', 'voice', 'time', 'align', 'md', 'stage', 'plates', 'mix', 'video', 'covers', 'check', 'meta'];

// ------------------------------------------------------------------ status.csv

const STATUS = path.join(UNAIRED, 'status.csv');
const HEAD = 'file,title,stage,updated,seconds,problems';
const cellsOf = (line) => {
  const cells = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted && ch === '"' && line[i + 1] === '"') {
      cur += '"';
      i++;
    } else if (ch === '"') quoted = !quoted;
    else if (ch === ',' && !quoted) {
      cells.push(cur);
      cur = '';
    } else cur += ch;
  }
  cells.push(cur);
  return cells;
};
const readStatus = () => {
  if (!fs.existsSync(STATUS)) return [];
  return fs.readFileSync(STATUS, 'utf8').trim().split('\n').slice(1).filter(Boolean).map((l) => {
    const c = cellsOf(l);
    return { file: c[0], title: c[1], stage: c[2], updated: c[3], seconds: c[4], problems: c[5] ?? '' };
  });
};
const q = (s) => (/[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
export function setStatus(file, patch) {
  const rows = readStatus();
  let row = rows.find((r) => r.file === file);
  if (!row) rows.push((row = { file, title: '', stage: '', updated: '', seconds: '', problems: '' }));
  Object.assign(row, patch, { updated: new Date().toISOString().replace(/\.\d+Z$/, 'Z') });
  rows.sort((a, b) => a.file.localeCompare(b.file));
  fs.writeFileSync(STATUS, [HEAD, ...rows.map((r) => [r.file, r.title, r.stage, r.updated, r.seconds, r.problems].map(q).join(','))].join('\n') + '\n');
}

// ------------------------------------------------------------------ helpers

const out = (file, ...p) => path.join(UNAIRED, 'output', file, ...p);
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
/** Plates draw mouths from the words and the picture captions them, so neither may run on a timeline
 * whose word timings the time stage dropped (it drops them whenever a line moves): align must run first. */
const needWords = (tl) => {
  if (tl.lines.some((l) => l.text || l.who) && !(tl.words ?? []).length) throw new Error('timeline has no word timings (a line moved since align ran): run the align stage first');
  return tl;
};
const writeJson = (p, v) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
};
const py = (args, opts = {}) => execFileSync(PY, args, { cwd: SHORTS, stdio: 'inherit', ...opts });
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** The finished Short, ready to upload. */
export const finalName = (sc) => `unaired-${sc.file}-${slug(sc.title)}.mp4`;
const csvRows = (p) => {
  if (!fs.existsSync(p)) return [];
  const [head, ...rows] = fs.readFileSync(p, 'utf8').trim().split('\n');
  const keys = cellsOf(head);
  return rows.filter(Boolean).map((l) => Object.fromEntries(cellsOf(l).map((v, i) => [keys[i], v])));
};
const tc = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const srtTime = (s) => {
  const ms = Math.round(s * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
const castNames = () => Object.fromEntries(readJson(path.join(UNAIRED, 'bible/characters/cast.json')).cast.map((c) => [c.id, c.name]));

/**
 * The eight stills a finished Short is inspected on: the hook at two seconds, six moments spread over
 * the Short (always the turn; a caption on screen wherever the shot has words), and the end card.
 */
export function stillFrames(sc, tl) {
  const at = (s) => Math.round(s * tl.fps);
  const picks = [{ frame: Math.min(tl.shots[0].from + tl.shots[0].frames - 1, at(2)), why: 'hook at 2s', shot: tl.shots[0].id }];
  const mids = tl.shots.slice(1, -1);
  const turn = mids.find((s) => sc.shots[s.index].turn);
  const rest = mids.filter((s) => s !== turn);
  const chosen = new Set(turn ? [turn] : []);
  const n = 6 - chosen.size;
  for (let i = 0; i < n && rest.length; i++) chosen.add(rest[Math.round((i * (rest.length - 1)) / Math.max(1, n - 1))]);
  for (const s of [...chosen].sort((a, b) => a.from - b.from)) {
    const t0 = s.from / tl.fps;
    const t1 = (s.from + s.frames) / tl.fps;
    const mid = (t0 + t1) / 2;
    const ws = (tl.words ?? []).filter((w) => w.start >= t0 && w.end <= t1).sort((a, b) => Math.abs((a.start + a.end) / 2 - mid) - Math.abs((b.start + b.end) / 2 - mid));
    const w = ws[0];
    picks.push({ frame: w ? at((w.start + w.end) / 2) : at(mid), why: s === turn ? 'the turn' : w ? 'caption' : 'mid-shot', shot: s.id });
  }
  const end = tl.shots[tl.shots.length - 1];
  picks.push({ frame: end.from + end.frames - 8, why: 'end card', shot: end.id });
  return picks;
}

/**
 * A picture reads as a black screen on a phone when it is dim overall AND no lit subject is big enough to hold
 * the eye: a noir frame with two lit faces is fine, an empty night with two specks in it is not. Measured on
 * the plates (the lit 3D picture, before captions and cards, which are dark paper by design), twice a second,
 * luma in limited range (16 is black).
 */
export const DARK_FLOOR = 26; // mean luma below which the picture is dim
export const LIT_LUMA = 90; // a pixel this bright reads as lit
export const LIT_MIN = 0.02; // a dim picture still reads when lit pixels fill this share of it

/** One luma average per image, in order, after the optional filter `vf` (ending in a comma). */
function lumaOf(images, list, vf = '') {
  if (!images.length) return [];
  fs.writeFileSync(list, images.map((f) => `file '${f}'`).join('\n'));
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-f', 'concat', '-safe', '0', '-i', list, '-an', '-vf', `scale=180:320,format=yuv420p,${vf}signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-`, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  fs.rmSync(list, { force: true });
  const ys = [...r.stdout.matchAll(/YAVG=([\d.]+)/g)].map((m) => Number(m[1]));
  if (ys.length !== images.length) throw new Error(`darkness: measured ${ys.length} of ${images.length} plates`);
  return ys;
}

/**
 * Pacing, measured on the timeline. The hook: the first line has ended by HOOK_BY seconds. The story (up to
 * the end card) carries speech or a designed sound for at least COVER_MIN of its length: a cue counts for
 * 0.8 s (a cannon for 2 s), and a cue quieter than -24 dB not at all. No stretch of dead air (no speech, no
 * such sound) lasts over DEAD_MAX, bar one that overlaps the turn, where the held beat is the point.
 */
export const HOOK_BY = 3;
export const COVER_MIN = 0.8;
export const DEAD_MAX = 2.2;

export function pacing(sc, tl) {
  const union = (iv) => {
    const outv = [];
    for (const [a, b] of [...iv].sort((x, y) => x[0] - y[0])) {
      if (b <= a) continue;
      if (outv.length && a <= outv[outv.length - 1][1]) outv[outv.length - 1][1] = Math.max(outv[outv.length - 1][1], b);
      else outv.push([a, b]);
    }
    return outv;
  };
  const len = (iv) => iv.reduce((n, [a, b]) => n + b - a, 0);
  const endShot = tl.shots.find((s) => s.scene === 'end');
  const T = endShot ? endShot.start : tl.seconds;
  const clip = ([a, b]) => [Math.max(0, a), Math.min(T, b)];
  const speech = union(tl.lines.map((l) => clip([l.start, l.end])));
  const sound = tl.cues.filter((c) => c.gain > -24).map((c) => clip([c.t, c.t + (c.sound === 'cannon' ? 2 : 0.8)]));
  const covered = union([...speech, ...sound]);
  const dead = [];
  let prev = 0;
  for (const [a, b] of [...covered, [T, T]]) {
    if (a - prev > 0.01) dead.push({ from: prev, to: a, secs: a - prev });
    prev = Math.max(prev, b);
  }
  const turns = tl.shots.filter((s) => sc.shots[s.index]?.turn).map((s) => [s.start, s.end]);
  const atTurn = dead.filter((d) => turns.some(([a, b]) => d.to > a && d.from < b)).sort((x, y) => y.secs - x.secs)[0];
  const long = dead.filter((d) => d !== atTurn && d.secs > DEAD_MAX);
  const firstEnd = tl.lines.length ? Math.min(...tl.lines.map((l) => l.end)) : Infinity;
  const problems = [];
  if (firstEnd > HOOK_BY) problems.push(`the first line ends at ${firstEnd.toFixed(2)}s: the hook must land by ${HOOK_BY}s`);
  const cover = len(covered) / T;
  if (cover < COVER_MIN) problems.push(`speech or sound covers ${(cover * 100).toFixed(0)}% of the story (needs ${COVER_MIN * 100}%)`);
  for (const d of long) problems.push(`dead air for ${d.secs.toFixed(1)}s at ${tc(d.from)}-${tc(d.to)}`);
  const longest = [...dead].sort((x, y) => y.secs - x.secs).slice(0, 3);
  return { story: T, firstEnd, speech: len(speech) / T, cover, longest, atTurn, problems };
}

export function darkness(file, tl) {
  const samples = [];
  for (const s of tl.shots) {
    const dir = out(file, 'plates', s.id);
    if (['card', 'end'].includes(s.scene) || !fs.existsSync(dir)) continue; // flat shots are drawn, not lit
    const frames = fs.readdirSync(dir).filter((n) => /^\d+\.jpg$/.test(n)).map((n) => Number(n.slice(0, -4))).sort((x, y) => x - y);
    let next = s.from;
    for (const f of frames) if (f >= next) samples.push({ t: f / tl.fps, shot: s.id, img: path.join(dir, `${f}.jpg`) }), (next = f + tl.fps / 2);
  }
  const list = out(file, 'darkness-list.txt');
  const mean = lumaOf(samples.map((s) => s.img), list);
  const lit = lumaOf(samples.map((s) => s.img), list, `lutyuv=y='if(gt(val,${LIT_LUMA}),235,16)',`);
  samples.forEach((s, i) => Object.assign(s, { y: mean[i], lit: (lit[i] - 16) / 219, dark: mean[i] < DARK_FLOOR && (lit[i] - 16) / 219 < LIT_MIN }));
  const runs = [];
  let cur = [];
  const close = () => {
    if (cur.length >= 2) runs.push({ from: cur[0].t, to: cur[cur.length - 1].t + 0.5, secs: cur.length / 2, mean: cur.reduce((a, s) => a + s.y, 0) / cur.length, lit: cur.reduce((a, s) => a + s.lit, 0) / cur.length, shots: [...new Set(cur.map((s) => s.shot))] });
    cur = [];
  };
  for (const s of samples) {
    if (!s.dark || (cur.length && s.t - cur[cur.length - 1].t > 0.75)) close();
    if (s.dark) cur.push(s);
  }
  close();
  const ys = samples.map((s) => s.y).sort((x, y) => x - y);
  const darkest = samples.reduce((x, s) => (s.y < x.y ? s : x), { t: 0, y: Infinity });
  return { samples: samples.length, median: ys[Math.floor(ys.length / 2)] ?? 0, min: darkest.y, minAt: darkest.t, runs };
}


/** Every captioned line's words on screen against its words in the script. */
function captionCheck(sc, tl) {
  const endShots = new Set(sc.shots.filter((s) => s.scene === 'end').map((s) => s.id));
  const problems = [];
  let checked = 0;
  for (const l of tl.lines) {
    if (l.silent || endShots.has(l.shot)) continue;
    const line = sc.shots.flatMap((s) => s.lines ?? []).find((x) => x.id === l.id);
    const shown = (tl.words ?? []).filter((w) => w.line === l.id).map((w) => w.text).join(' ');
    checked++;
    if (!sameWords(line.text, shown)) problems.push(`${l.id} shows "${shown}" for "${line.text}"`);
  }
  return { checked, problems };
}

// ------------------------------------------------------------------ stages

export const stages = {
  async lint(sc) {
    const { errors, warnings } = await lint(sc, await context());
    for (const w of warnings) console.log(`  warn  ${w}`);
    if (errors.length) {
      for (const e of errors) console.log(`  ERROR ${e}`);
      throw new Error(`${errors.length} continuity errors`);
    }
    return warnings.length ? `${warnings.length} warnings` : '';
  },

  async voice(sc) {
    writeJson(out(sc.file, 'script.json'), sc);
    py([path.join(UNAIRED, 'tools/voice.py'), 'lines', out(sc.file, 'script.json'), out(sc.file)]);
  },

  async time(sc) {
    const { resolve, atIn } = await loadTs(path.join(UNAIRED, 'remotion/files/timing.ts'));
    const lines = readJson(out(sc.file, 'lines.json'));
    const tl = resolve(sc, Object.fromEntries(Object.entries(lines).map(([id, v]) => [id, v.seconds])));
    const old = fs.existsSync(out(sc.file, 'timeline.json')) ? readJson(out(sc.file, 'timeline.json')) : null;
    // Keep the word timings only if no line moved (mouth tracks are measured again below).
    const bare = (ls) => ls.map(({ mouth, ...l }) => l);
    if (old?.words && JSON.stringify(bare(old.lines)) === JSON.stringify(tl.lines)) tl.words = old.words;
    else if (old?.words) console.log('  note  lines moved: word timings dropped, run align before plates and video');
    writeJson(out(sc.file, 'timeline.json'), tl);
    // How each spoken line moves its speaker's mouth, from its recording.
    py([path.join(UNAIRED, 'tools/mouth.py'), out(sc.file, 'timeline.json'), out(sc.file)]);
    console.log(`  ${tl.seconds.toFixed(2)}s, ${tl.shots.length} shots, ${tl.lines.length} lines, ${tl.cues.length} cues`);
    const problems = [];
    if (tl.seconds < 45 || tl.seconds > 90) problems.push(`length ${tl.seconds.toFixed(1)}s is outside 45-90s`);
    const firstLine = tl.lines[0];
    const first = sc.shots[0];
    if (!['card', 'record', 'index'].includes(first.scene) && !(firstLine && firstLine.start <= 2) && !tl.cues.some((c) => c.sound === 'cannon' && c.t <= 2))
      problems.push('nothing hooks in the first 2 seconds');
    // A long shot is fine if the camera moves, it is the turn, or elimination cards cut it into short stretches.
    for (const s of tl.shots) {
      const shot = sc.shots[s.index];
      if (shot.turn || shot.cam?.to) continue;
      const local = tl.lines.filter((l) => l.shot === s.id).map((l) => ({ id: l.id, start: l.start - s.start, end: l.end - s.start }));
      const dur = s.end - s.start;
      const cuts = (shot.overlays ?? []).filter((o) => o.kind === 'fallen').flatMap((o) => {
        const a = atIn(o.at, local, dur);
        return [a, o.until !== undefined ? atIn(o.until, local, dur) : a + 1.8];
      });
      const marks = [0, ...cuts, dur].sort((x, y) => x - y);
      let longest = 0;
      for (let k = 0; k + 1 < marks.length; k += 2) longest = Math.max(longest, marks[k + 1] - marks[k]);
      if (longest > 6.5) problems.push(`${s.id} holds ${longest.toFixed(1)}s: cut or move the camera`);
    }
    for (const p of problems) console.log(`  warn  ${p}`);
    return { seconds: tl.seconds.toFixed(1), problems: problems.join('; ') };
  },

  /** No two people tangled on screen: tools/stagecheck.mjs, in its own process and bundle. */
  async stage(sc) {
    const r = spawnSync(process.execPath, [path.join(UNAIRED, 'tools/stagecheck.mjs'), sc.file], { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
    process.stdout.write(r.stdout ?? '');
    const bad = /TANGLED: (.*)/.exec(r.stdout ?? '');
    if (r.status !== 0) throw new Error(bad ? `figures tangle in ${bad[1]}` : `stagecheck failed (${r.status})`);
    const mild = (r.stdout ?? '').split('\n').filter((l) => / mild @/.test(l)).map((l) => l.split(' ')[0]);
    return mild.length ? `figures close in ${mild.join(', ')}` : '';
  },

  async align(sc) {
    const tlPath = out(sc.file, 'timeline.json');
    py([path.join(UNAIRED, 'tools/voice.py'), 'track', tlPath, out(sc.file)]);
    py([path.join(SHORTS, 'pipeline/transcribe.py'), out(sc.file, 'voice-dry.wav'), out(sc.file, 'script-words.json'), out(sc.file, 'words.json'), '--prompt', names(sc)]);
    const heard = readJson(out(sc.file, 'words.json'));
    const tl = readJson(tlPath);
    // Each word belongs to its line and is kept inside that line's span: we placed every line ourselves,
    // so its start and end are exact even where Whisper's word edges smear. Whisper hands back one word
    // per script word (script-words.json is every line's text split on spaces, in timeline order), so a
    // word's line is known from its place. Guessing it from the time fails on a word Whisper starts early,
    // inside the pause before its line: it would land on the line before.
    const textOf = Object.fromEntries(sc.shots.flatMap((s) => s.lines ?? []).map((l) => [l.id, l.text]));
    const owners = tl.lines.flatMap((l) => (textOf[l.id] ?? '').split(/\s+/).filter(Boolean).map(() => l));
    const byPlace = owners.length === heard.words.length;
    if (!byPlace) console.log(`  warn  ${heard.words.length} words heard for ${owners.length} in the script: lines guessed from timing`);
    const words = heard.words.map((w, k) => {
      const mid = (w.start + w.end) / 2;
      const ln = byPlace
        ? owners[k]
        : tl.lines.find((l) => mid >= l.start - 0.05 && mid <= l.end + 0.05) ?? tl.lines.reduce((a, b) => (Math.abs((a.start + a.end) / 2 - mid) < Math.abs((b.start + b.end) / 2 - mid) ? a : b));
      const start = Math.min(Math.max(w.start, ln.start), ln.end - 0.06);
      const end = Math.max(Math.min(w.end, ln.end), start + 0.06);
      return { text: w.w, start: +start.toFixed(3), end: +end.toFixed(3), who: ln.who, line: ln.id, matched: w.matched };
    });
    // Words in order never overlap.
    for (let i = 1; i < words.length; i++) if (words[i].start < words[i - 1].end && words[i].line === words[i - 1].line) words[i - 1].end = words[i].start;
    tl.words = words;
    writeJson(tlPath, tl);
    // The mouths again, now from the words as they were heard.
    py([path.join(UNAIRED, 'tools/mouth.py'), tlPath, out(sc.file)]);
    // A figure heard as digits ("38") for a number written as words ("Thirty-eight") is the same word.
    const miss = (heard.mismatches ?? []).filter((m) => sameWords(m.script, m.heard ?? '') === false).map((m) => `said "${m.heard ?? ''}" for "${m.script}"`);
    const same = (heard.mismatches ?? []).length - miss.length;
    console.log(`  ${words.length} words timed; ${miss.length ? miss.join('; ') : 'every word heard as written'}${same ? ` (${same} numbers heard as figures)` : ''}`);
    return { problems: miss.length ? `voice differs from script: ${miss.join('; ')}` : '' };
  },

  async md(sc) {
    const tl = fs.existsSync(out(sc.file, 'timeline.json')) ? readJson(out(sc.file, 'timeline.json')) : null;
    fs.mkdirSync(path.join(UNAIRED, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(UNAIRED, 'scripts', `${sc.file}.md`), shotList(sc, tl));
  },

  async plates(sc) {
    const { plates } = await import('./plates.mjs');
    const { closeBrowser } = await import('./render.mjs');
    const r = await plates(sc, needWords(readJson(out(sc.file, 'timeline.json'))));
    await closeBrowser();
    console.log(`  ${r.rendered} plates rendered${r.rendered ? ` in ${r.seconds.toFixed(0)}s` : ''}, ${r.cached} cached`);
  },

  async mix(sc) {
    // mix.py reads the shots from script.json: write it fresh so a shot added since the voice stage counts.
    writeJson(out(sc.file, 'script.json'), sc);
    py([path.join(UNAIRED, 'tools/mix.py'), out(sc.file)]);
    return (readJson(out(sc.file, 'mix-report.json')).problems ?? []).join('; ');
  },

  async video(sc) {
    const tl = needWords(readJson(out(sc.file, 'timeline.json')));
    const { plates } = await import('./plates.mjs');
    const { picture } = await import('./video.mjs');
    const { closeBrowser } = await import('./render.mjs');
    // The plates first: nothing when every one is cached and current, so a stale plate never reaches the picture.
    const r = await plates(sc, tl, { log: () => {} });
    if (r.rendered) console.log(`  ${r.rendered} plates were missing or out of date: rendered them`);
    await picture(sc, tl);
    await closeBrowser();
    return stages.mux(sc);
  },

  /** The picture as rendered, with the mix as it is now: after a re-mix, no new render is needed. */
  async mux(sc) {
    const final = out(sc.file, finalName(sc));
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', out(sc.file, 'picture.mp4'), '-i', out(sc.file, 'mix.wav'), '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', final]);
    console.log(`  ${path.relative(SHORTS, final)}`);
  },

  async covers(sc) {
    const { still, closeBrowser } = await import('./render.mjs');
    const problems = [];
    for (const [layout, id, w, h] of [['tall', 'Still', 1080, 1920], ['wide', 'Wide', 1280, 720]]) {
      const png = out(sc.file, `cover-${layout}.png`);
      await still({ id, props: { still: 'cover', file: sc.file, layout }, output: png });
      // A JPEG to upload: YouTube takes thumbnails under 2 MB.
      const jpg = png.replace(/\.png$/, '.jpg');
      for (const q of [2, 3, 4, 6, 8]) {
        execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', png, '-q:v', String(q), jpg]);
        if (fs.statSync(jpg).size < 1.9e6) break;
      }
      const [pw, ph] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', jpg], { encoding: 'utf8' }).trim().split(',').map(Number);
      const mb = fs.statSync(jpg).size / 1e6;
      if (pw !== w || ph !== h) problems.push(`${layout} cover is ${pw}x${ph}, not ${w}x${h}`);
      if (mb >= 2) problems.push(`${layout} cover is ${mb.toFixed(2)} MB, over YouTube's 2 MB`);
      console.log(`  ${path.relative(SHORTS, jpg)}  ${pw}x${ph}  ${mb.toFixed(2)} MB`);
    }
    await closeBrowser();
    return problems.join('; ');
  },

  async check(sc) {
    const tl = readJson(out(sc.file, 'timeline.json'));
    const final = out(sc.file, finalName(sc));
    const dir = out(sc.file, 'check');
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const problems = [];
    const lines = [`# Checks: #${sc.file} ${sc.title}`, '', `${path.basename(final)}, checked ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, ''];

    // 1. The file: size, rate, length, both streams the same length as the timeline.
    const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', final], { encoding: 'utf8' }));
    const v = probe.streams.find((x) => x.codec_type === 'video');
    const a = probe.streams.find((x) => x.codec_type === 'audio');
    const [rn, rd] = v.r_frame_rate.split('/').map(Number);
    const vdur = Number(v.duration);
    const adur = Number(a?.duration ?? 0);
    const want = tl.frames / tl.fps;
    if (v.width !== 1080 || v.height !== 1920) problems.push(`picture is ${v.width}x${v.height}`);
    if (rn / rd !== 30) problems.push(`frame rate is ${rn}/${rd}`);
    if (vdur < 45 || vdur > 90) problems.push(`length ${vdur.toFixed(1)}s is outside 45-90s`);
    if (Math.abs(vdur - want) > 1.5 / tl.fps) problems.push(`picture runs ${vdur.toFixed(3)}s, the timeline ${want.toFixed(3)}s`);
    if (!a) problems.push('no sound');
    else if (Math.abs(adur - vdur) > 0.06) problems.push(`sound runs ${adur.toFixed(3)}s against the picture's ${vdur.toFixed(3)}s`);
    lines.push('## File', '', `- ${v.width}x${v.height}, ${rn / rd} fps, ${v.codec_name} ${v.pix_fmt}, ${v.nb_frames} frames, ${vdur.toFixed(3)} s (timeline ${want.toFixed(3)} s)`);
    lines.push(`- sound: ${a ? `${a.codec_name} ${a.sample_rate} Hz ${a.channels} ch ${Math.round(Number(a.bit_rate) / 1000)} kb/s, ${adur.toFixed(3)} s` : 'none'}`);
    lines.push(`- ${(Number(probe.format.size) / 1e6).toFixed(1)} MB`, '');

    // 2. Loudness of exactly what will be uploaded (after AAC).
    const ebu = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', final, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const sum = ebu.slice(ebu.lastIndexOf('Summary:'));
    const I = Number(/I:\s+(-?[\d.]+) LUFS/.exec(sum)?.[1]);
    const LRA = Number(/LRA:\s+(-?[\d.]+) LU/.exec(sum)?.[1]);
    const TP = Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(sum)?.[1]);
    if (!(Math.abs(I + 14) <= 0.5)) problems.push(`loudness ${I} LUFS, target -14`);
    if (!(TP <= -1)) problems.push(`true peak ${TP} dBTP after encoding, ceiling -1`);
    lines.push('## Loudness (EBU R128, of the encoded file)', '', `- integrated ${I} LUFS (target -14 ±0.5), range ${LRA} LU, true peak ${TP} dBTP (ceiling -1)`, '');

    // 3. Every word on screen out of YouTube's button zones: the words alone, every third frame.
    const { wordFrames } = await import('./video.mjs');
    const { closeBrowser } = await import('./render.mjs');
    const step = 3;
    await wordFrames(sc, tl, Array.from({ length: Math.ceil(tl.frames / step) }, (_, i) => i * step), { dir: path.join(dir, 'words') });
    await closeBrowser();
    py([path.join(UNAIRED, 'tools/check.py'), 'zones', path.join(dir, 'words'), path.join(dir, 'zones.json')]);
    fs.rmSync(path.join(dir, 'words'), { recursive: true, force: true });
    const z = readJson(path.join(dir, 'zones.json'));
    if (z.hits.length) problems.push(`words in a button zone on ${z.hits.length} of ${z.frames} frames checked (first at frame ${z.hits[0].frame})`);
    lines.push('## Button zones (bottom 20%, right 15%)', '', `- ${z.frames} frames checked (every ${step}rd), words only`, `- everything written on screen lies within x ${z.ink_box[0]}-${z.ink_box[2]}, y ${z.ink_box[1]}-${z.ink_box[3]} (zones start at x ${z.zone.right_from_x}, y ${z.zone.bottom_from_y})`, `- ${z.hits.length ? `${z.hits.length} frames reach into a zone: ${z.hits.slice(0, 6).map((h) => h.frame).join(', ')}` : 'nothing written reaches either zone'}`, '');

    // 4. Captions against the script.
    const cap = captionCheck(sc, tl);
    problems.push(...cap.problems);
    lines.push('## Captions against the script', '', `- ${cap.checked} captioned lines; ${cap.problems.length ? cap.problems.join('; ') : 'every word shown as the script spells it'}`, '');

    // 5. Eight stills from the uploaded file, to inspect by eye: legibility, the zones, continuity.
    const picks = stillFrames(sc, tl);
    const sel = picks.map((p) => `eq(n\\,${p.frame})`).join('+');
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', final, '-vf', `select=${sel}`, '-vsync', '0', path.join(dir, 'tmp-%02d.png')]);
    const items = picks.map((p, i) => {
      const name = path.join(dir, `still-${i + 1}-f${String(p.frame).padStart(4, '0')}.png`);
      fs.renameSync(path.join(dir, `tmp-${String(i + 1).padStart(2, '0')}.png`), name);
      return { ...p, name };
    });
    py([path.join(UNAIRED, 'tools/check.py'), 'sheet', path.join(dir, 'sheet.png'), ...items.map((p) => `${tc(p.frame / tl.fps)} ${p.shot} ${p.why}=${p.name}`)]);
    lines.push('## Stills to inspect', '', ...items.map((p) => `- ${path.basename(p.name)}: ${tc(p.frame / tl.fps)}, ${p.shot}, ${p.why}`), '', 'Inspect each for legibility, the button zones (tinted on sheet.png) and continuity: colours, objects, marks.', '');

    // 6. Darkness: a dim picture with no lit subject big enough to hold the eye reads as a black screen on a phone.
    // Flag any stretch of a second or more like that in the 3D picture (the plates, twice a second).
    const dark = darkness(sc.file, tl);
    for (const d of dark.runs) problems.push(`picture near black for ${d.secs.toFixed(1)}s at ${tc(d.from)}-${tc(d.to)} (${d.shots.join(', ')}; mean luma ${d.mean.toFixed(1)}, ${(d.lit * 100).toFixed(1)}% lit, black is 16)`);
    lines.push('## Darkness (the 3D picture twice a second; luma, black is 16)', '', `- ${dark.samples} samples; median ${dark.median.toFixed(1)}, darkest ${dark.min.toFixed(1)} at ${tc(dark.minAt)}`, `- fails when the mean is under ${DARK_FLOOR} and under ${LIT_MIN * 100}% of the picture is lit (luma ${LIT_LUMA}+) for a second or more`, `- ${dark.runs.length ? `${dark.runs.length} stretches fail: ${dark.runs.map((d) => `${tc(d.from)}-${tc(d.to)}`).join(', ')}` : 'no stretch fails'}`, '');

    // 7. Pacing: the hook lands, the story never stalls (the timeline: speech and designed sound).
    const pace = pacing(sc, tl);
    problems.push(...pace.problems);
    lines.push('## Pacing (the timeline, up to the end card)', '', `- first line ends at ${pace.firstEnd.toFixed(2)} s (hook by ${HOOK_BY} s)`, `- speech fills ${(pace.speech * 100).toFixed(0)}% of the ${pace.story.toFixed(1)} s story; speech or designed sound ${(pace.cover * 100).toFixed(0)}% (needs ${COVER_MIN * 100}%)`, `- longest quiet: ${pace.longest.map((d) => `${d.secs.toFixed(1)} s at ${tc(d.from)}`).join(', ') || 'none'}${pace.atTurn ? ` (the ${pace.atTurn.secs.toFixed(1)} s at ${tc(pace.atTurn.from)} is the held beat at the turn)` : ''}; fails over ${DEAD_MAX} s`, '');

    // 8. Smoothness: each 3D frame its own plate, and no repeated or blended frames in plates or upload.
    const moving = tl.shots.filter((s) => !['card', 'end'].includes(s.scene) && fs.existsSync(out(sc.file, 'plates', s.id)) && !sc.shots[s.index]?.set?.freeze);
    const spec = path.join(dir, 'motion-spec.json');
    writeJson(spec, { video: final, shots: moving.map((s) => ({ id: s.id, from: s.from, frames: s.frames, dir: out(sc.file, 'plates', s.id) })) });
    py([path.join(UNAIRED, 'tools/check.py'), 'motion', spec, path.join(dir, 'motion.json')]);
    fs.rmSync(spec, { force: true });
    const mo = readJson(path.join(dir, 'motion.json'));
    problems.push(...mo.problems);
    const judged = mo.shots.filter((r) => r.video && !r.video.still);
    const worst = judged.reduce((m, r) => Math.min(m, r.video.ratio, r.plates?.ratio ?? 1), 1);
    lines.push('## Smoothness (3D shots, every frame)', '', `- ${mo.shots.length} shots; ${judged.length} move enough to judge; lowest odd/even step ratio ${worst.toFixed(2)} (a stutter is under ${0.35})`, `- ${mo.problems.length ? mo.problems.join('; ') : 'every frame has its own plate; none repeats or blends'}`, '');

    lines.push('## Problems', '', ...(problems.length ? problems.map((p) => `- ${p}`) : ['- none found by the automatic checks']), '');
    fs.writeFileSync(path.join(dir, 'report.md'), lines.join('\n'));
    console.log(lines.slice(4).filter((l) => l.startsWith('- ')).map((l) => `  ${l}`).join('\n'));
    return problems.join('; ');
  },

  async meta(sc) {
    const p = sc.publish;
    if (!p) throw new Error(`#${sc.file} has no publish block in its script`);
    const problems = [];
    const tl = readJson(out(sc.file, 'timeline.json'));
    if (p.titles.length !== 3) problems.push(`${p.titles.length} titles, not 3`);
    for (const t of p.titles) if ([...t].length >= 60) problems.push(`title is ${[...t].length} characters: ${t}`);
    if (p.hashtags.length !== 3 || p.hashtags.some((h) => !/^#[A-Za-z0-9]+$/.test(h))) problems.push('needs exactly 3 one-word hashtags');
    if (!p.pinned.includes('?')) problems.push('the pinned comment asks no question');
    const season = csvRows(path.join(UNAIRED, 'bible/season1.csv'));
    const i = season.findIndex((r) => r.file === `#${sc.file}`);
    if (i < 0) throw new Error(`#${sc.file} is not in season1.csv`);
    // Video links, once the files are up: unaired/published.csv (file,url).
    const urls = Object.fromEntries(csvRows(path.join(UNAIRED, 'published.csv')).map((r) => [r.file.replace('#', ''), r.url]));
    const ref = (r) => {
      const n = r.file.replace('#', '');
      return `#${n} · ${r.label} · ${r.title}: ${urls[n] || '(link to come)'}`;
    };
    const prev = season[i - 1];
    const next = season[i + 1];
    const playlist = 'The Unaired Games · Season 1: The Stair';
    const desc = [
      `${sc.label} · ${sc.title} · ${sc.stamp}`,
      '',
      p.blurb,
      '',
      `◀ Previous file: ${prev ? ref(prev) : 'none. Season 1 begins here.'}`,
      `▶ Next file: ${next ? ref(next) : 'Season 2.'}`,
      `▶ ${playlist}, every file in order: ${urls.playlist || '(link to come)'}`,
      '',
      'A fan-made story. The Unaired Games is set in the world of The Hunger Games by Suzanne Collins and is not affiliated with or endorsed by the author, her publishers or the makers of the films. Every tribute, family, mentor and Gamemaker in it is an original character.',
      '',
      'Voices are synthetic text-to-speech voices; no real person’s voice is copied. Sound and music are original to this channel.',
      '',
      p.hashtags.join(' '),
    ].join('\n');
    if (desc.length > 5000) problems.push(`description is ${desc.length} characters (YouTube's limit is 5000)`);
    if (/[<>]/.test(desc + p.titles.join(''))) problems.push('YouTube refuses < and > in titles and descriptions');

    // Captions to upload as well as the burned-in ones: one cue per line, speakers named.
    const names = castNames();
    const allLines = sc.shots.flatMap((s) => s.lines ?? []);
    const cues = tl.lines.filter((l) => !l.silent).map((l, k) => {
      const text = allLines.find((x) => x.id === l.id).text;
      const who = l.who === 'narrator' ? '' : `${(names[l.who] ?? l.who).split(' ')[0].toUpperCase()}: `;
      return `${k + 1}\n${srtTime(l.start)} --> ${srtTime(l.end)}\n${who}${text}\n`;
    });
    fs.writeFileSync(out(sc.file, 'captions.srt'), cues.join('\n'));

    const md = [
      `# Publishing pack · #${sc.file} · ${sc.label} · ${sc.title}`,
      '',
      `Upload \`${finalName(sc)}\` (1080x1920, 30 fps, ${tl.seconds.toFixed(1)} s) as a Short. Thumbnail: \`cover-tall.jpg\` (9:16); \`cover-wide.jpg\` (1280x720) is for compilations. Captions file: \`captions.srt\` (English).`,
      '',
      '## Title options (under 60 characters)',
      '',
      ...p.titles.map((t, k) => `${k + 1}. ${t} (${[...t].length})`),
      '',
      '## Description',
      '',
      '```text',
      desc,
      '```',
      '',
      '## Hashtags',
      '',
      p.hashtags.join(' '),
      '',
      '## Playlist',
      '',
      `${playlist} (file ${i + 1} of ${season.length}, in release order).`,
      '',
      '## Pinned comment',
      '',
      p.pinned,
      '',
      '## Settings',
      '',
      "- Audience: **No, it's not made for kids.**",
      '- Altered or synthetic content: **No.** YouTube asks for this label on realistic content and does not require it for content that is clearly unrealistic or animated. This Short is animated (paper-white stick figures in a stylised 3D world) and shows no real person. The voices are synthetic, and the description says so. YouTube can still add its own label. Source: https://support.google.com/youtube/answer/14328491',
      '- Category: Film & Animation. Language: English. Comments on; pin the comment above.',
      `- Links: when a file goes up, add \`#NNN,<url>\` (and \`playlist,<url>\`) to \`unaired/published.csv\` and run \`node unaired/tools/make.mjs ${sc.file} meta\` to fill in the links.`,
      '',
    ].join('\n');
    fs.mkdirSync(path.join(UNAIRED, 'publish'), { recursive: true });
    fs.writeFileSync(path.join(UNAIRED, 'publish', `${sc.file}.md`), md);
    fs.writeFileSync(out(sc.file, 'metadata.md'), md);
    console.log(`  unaired/publish/${sc.file}.md, output/${sc.file}/metadata.md, captions.srt (${cues.length} cues)`);
    return problems.join('; ');
  },
};

// ------------------------------------------------------------------ numbers as words or figures
const UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
/** "Thirty-eight." -> "38", "sixty" -> "60", "23," -> "23"; any other word, lower-cased, without punctuation. */
const token = (w) => {
  const t = w.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9'-]/g, '');
  if (/^\d+$/.test(t)) return t;
  let n = 0;
  for (const p of t.split('-')) {
    if (p in TENS) n += TENS[p];
    else if (UNITS.includes(p)) n += UNITS.indexOf(p);
    else return t;
  }
  return String(n);
};
/** True when two phrases say the same words, counting a number and its figure as the same. */
export const sameWords = (a, b) => {
  const ta = a.split(/\s+/).map(token).filter(Boolean);
  const tb = b.split(/\s+/).map(token).filter(Boolean);
  return ta.length === tb.length && ta.every((x, i) => x === tb[i]);
};

/** Invented names Whisper has never heard, as a prompt so it spells them as we do. */
const names = (sc) => [...new Set(sc.cast.map((k) => k.split('@')[0]).filter((k) => k !== 'archivist').flatMap((k) => k.split('-').map((p) => p[0].toUpperCase() + p.slice(1))))].join(', ');

async function main() {
  const [file, ...only] = process.argv.slice(2);
  if (!file) {
    console.log('usage: make.mjs NNN [stage ...]');
    process.exit(2);
  }
  const sc = (await loadScripts())[file];
  if (!sc) throw new Error(`no script for #${file}`);
  const todo = only.length ? only : STAGES;
  for (const name of todo) {
    if (!stages[name]) throw new Error(`no stage "${name}" (stages: ${STAGES.join(', ')}, mux)`);
    const t0 = Date.now();
    console.log(`#${file} ${name}`);
    try {
      const r = (await stages[name](sc)) ?? {};
      const patch = typeof r === 'string' ? { problems: r } : r;
      setStatus(file, { title: sc.title, stage: name, problems: patch.problems ?? '', ...(patch.seconds ? { seconds: patch.seconds } : {}) });
      console.log(`  done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    } catch (e) {
      setStatus(file, { title: sc.title, stage: `${name} FAILED`, problems: String(e.message ?? e).slice(0, 300) });
      throw e;
    }
  }
  process.exit(0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
