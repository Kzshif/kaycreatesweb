#!/usr/bin/env node
// The 3D plates of a Short: every 3D shot rendered at full size on every frame, anti-aliased, and cached
// per shot. (v1-v3 drew every second frame at two thirds size and blended the odd frames: thin lines
// doubled up and shimmered, and the 1.5x enlargement softened them. Measured, not guessed.) A shot is drawn again only when something it depends on changes: its script entry (with the cues it draws from), the
// timing of its lines, where it falls in the Short, the plate size or the 3D code. An interrupted run
// picks up at the first missing frame.
//
//   node unaired/tools/plates.mjs 001                  every 3D shot of #001
//   node unaired/tools/plates.mjs 001 s03 s04          only these shots
//   node unaired/tools/plates.mjs 001 --scale 0.6667   plates at two thirds of 1080x1920 (drafts)
//
// Output: output/NNN/plates/<shot>/<frame>.jpg (every frame) and a key.txt per shot.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderFrames, selectComposition } from '@remotion/renderer';
import { build } from 'esbuild';
import { common } from '../../pipeline/lib/render.mjs';
import { OUT, UNAIRED, closeBrowser, cores, getBrowser, getBundle } from './render.mjs';
import { loadScripts, loadTs } from './script.mjs';

const SRC = path.join(UNAIRED, 'remotion');

/** The default plate scale: full size, so the line work is drawn at the pixels it is shown at. */
export const PLATE_SCALE = 1;

/** Tabs at once for plates: SwiftShader spreads each over several cores, and three beat four (1.31 s
 * against 1.45 s a full-size frame, measured on four cores). UNAIRED_CONCURRENCY overrides it. */
export const plateConcurrency = () => Number(process.env.UNAIRED_CONCURRENCY) || Math.min(3, cores());

const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');

/**
 * A hash of every source file a scene's plates are drawn from: the scene's own imports (followed by
 * esbuild, packages excepted), the frame locator and the Plates component. Adding a set for another
 * scene leaves it unchanged.
 */
const sceneHashes = new Map();

/**
 * The cue sounds a scene draws from, read from its source: cueTimes(ctx, 'face'), cueAt('cough'),
 * sound === 'knock'. A plate that moves on a cue must be redrawn when the cue moves; until these were
 * keyed, moving only a face cue left the old plates in place (nothing else in the key had changed).
 */
export const drawnSounds = (src) => new Set([...src.matchAll(/(?:cueTimes\(ctx,\s*|cueAt\(|\bsound === )'([a-z0-9-]+)'/g)].map((m) => m[1]));

async function sceneHash(scene) {
  if (sceneHashes.has(scene)) return sceneHashes.get(scene);
  const { PLATED } = await loadTs(path.join(SRC, 'scenes/plated.ts'));
  const r = await build({
    entryPoints: [path.join(SRC, 'scenes', `${PLATED[scene]}.tsx`), path.join(SRC, 'short/locate.ts')],
    absWorkingDir: SRC,
    bundle: true,
    write: false,
    metafile: true,
    packages: 'external',
    format: 'esm',
    outdir: path.join(os.tmpdir(), 'ug-deps'),
    logLevel: 'error',
    loader: { '.woff2': 'empty', '.woff': 'empty' },
  });
  // The figure book is hashed by the looks a file actually draws (see lookHash), not as a file, so a
  // new character for another file never invalidates these plates.
  const files = [...new Set([...Object.keys(r.metafile.inputs), 'short/Plates.tsx'])].filter((f) => f !== 'three/figure/looks.ts').sort();
  const h = crypto.createHash('sha1');
  for (const f of files) h.update(`${f}\n`).update(fs.readFileSync(path.resolve(SRC, f)));
  const src = fs.readFileSync(path.join(SRC, 'scenes', `${PLATED[scene]}.tsx`), 'utf8');
  const out = { hash: h.digest('hex'), files: files.length, src };
  sceneHashes.set(scene, out);
  return out;
}

/**
 * The resolved looks (height, build, hair, kit, posture...) of every figure-book entry a text names in
 * quotes, hashed. Fed the scene's source and the shot's script entry, it covers every figure a plate
 * can draw, since look() refuses any name the book lacks.
 */
let book = null;
async function lookHash(text) {
  book ??= await loadTs(path.join(SRC, 'three/figure/looks.ts'));
  const known = Object.keys(book.BOOK).filter((k) => text.includes(`'${k}'`) || text.includes(`"${k}"`)).sort();
  return { hash: sha1(JSON.stringify(known.map((k) => [k, book.look(k)]))), known };
}

export const plateSize = (scale = PLATE_SCALE) => [Math.round((1080 * scale) / 2) * 2, Math.round((1920 * scale) / 2) * 2];

export const platesDir = (file) => path.join(OUT, file, 'plates');

/**
 * Every 3D shot of a timeline, with the frames a plate exists for: all of them, or for a frozen shot
 * (set.freeze, a held frame of the feed) its first frame only. Pass the script to see freezes.
 */
export async function platedShots(tl, sc = null) {
  const { PLATED } = await loadTs(path.join(SRC, 'scenes/plated.ts'));
  return tl.shots
    .filter((s) => s.scene in PLATED)
    .map((s) => ({ ...s, plateFrames: sc?.shots[s.index]?.set?.freeze ? [s.from] : Array.from({ length: s.frames }, (_, i) => s.from + i) }));
}

/** Render whatever plates are missing or stale. Returns { rendered, cached, seconds }. */
export async function plates(sc, tl, { scale = PLATE_SCALE, only = null, concurrency = plateConcurrency(), log = console.log } = {}) {
  const size = plateSize(scale);
  // Only what a scene reads: descriptions, captions and sound-only cues never change a plate. The cues a
  // scene draws from (a face striking, a cough, a knock) do, and are keyed with the shot.
  const meta = { file: sc.file, district: sc.district, cast: sc.cast, continuity: sc.continuity, shots: sc.shots.map((s) => s.id) };
  const jobs = [];
  for (const ts of await platedShots(tl, sc)) {
    if (only && !only.includes(ts.id)) continue;
    const t0 = ts.from / tl.fps;
    // Who speaks and how their mouth moves are drawn into the plate too.
    const lines = tl.lines.filter((l) => l.shot === ts.id).map((l) => ({ id: l.id, start: +(l.start - t0).toFixed(4), end: +(l.end - t0).toFixed(4), who: l.who, mouth: l.mouth ? sha1(JSON.stringify(l.mouth)) : null }));
    const { scene, cam, lens, act, set, cues } = sc.shots[ts.index];
    const code = await sceneHash(scene);
    const looks = (await lookHash(code.src + JSON.stringify({ cast: sc.cast, set, act }))).hash;
    // The drawn cues by position (a scene may read them by index), sound-only ones as null; left out when
    // there are none, so a shot that draws from no cue keeps the key it had before cues were keyed.
    const reads = drawnSounds(code.src);
    const drawn = (cues ?? []).map((c) => (reads.has(c.sound) ? [c.sound, c.at] : null));
    const shot = { scene, cam, lens, act, set, ...(drawn.some(Boolean) ? { cues: drawn } : {}) };
    const key = sha1(JSON.stringify({ code: code.hash, looks, size, meta, shot, index: ts.index, from: ts.from, frames: ts.frames, lines }));
    const dir = path.join(platesDir(sc.file), ts.id);
    const keyFile = path.join(dir, 'key.txt');
    if (!fs.existsSync(keyFile) || fs.readFileSync(keyFile, 'utf8') !== key) {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(keyFile, key);
    }
    const missing = ts.plateFrames.filter((f) => !fs.existsSync(path.join(dir, `${f}.jpg`)));
    jobs.push({ id: ts.id, dir, missing, total: ts.plateFrames.length });
  }
  // Shots that no longer exist leave their folders behind: remove them.
  const keep = new Set((await platedShots(tl)).map((s) => s.id));
  if (fs.existsSync(platesDir(sc.file)) && !only)
    for (const d of fs.readdirSync(platesDir(sc.file))) if (!keep.has(d)) fs.rmSync(path.join(platesDir(sc.file), d), { recursive: true, force: true });

  const frames = jobs.flatMap((j) => j.missing).sort((a, b) => a - b);
  const cached = jobs.reduce((n, j) => n + j.total - j.missing.length, 0);
  for (const j of jobs) log(`  ${j.id.padEnd(4)} ${j.missing.length ? `${j.missing.length} of ${j.total} to render` : `${j.total} cached`}`);
  if (!frames.length) return { rendered: 0, cached, seconds: 0 };

  const owner = new Map();
  for (const j of jobs) for (const f of j.missing) owner.set(f, j);
  const serveUrl = await getBundle({ log });
  const puppeteerInstance = await getBrowser();
  // track: every figure logs where its head is on screen (Figure.tsx), kept per shot in heads.json for
  // the compositor's focus brackets.
  const inputProps = { file: sc.file, timeline: tl, size, track: true };
  const composition = await selectComposition({ serveUrl, id: 'Plates', inputProps, puppeteerInstance, ...common() });
  const t0 = Date.now();
  let done = 0;
  const heads = new Map(); // frame -> { who: [x, y, r, depth] }
  await renderFrames({
    composition,
    serveUrl,
    inputProps,
    frames,
    outputDir: null,
    imageFormat: 'jpeg',
    jpegQuality: 93,
    concurrency,
    puppeteerInstance,
    timeoutInMilliseconds: 300000,
    onStart: () => log(`  rendering ${frames.length} plates at ${size[0]}x${size[1]}, ${concurrency} at a time`),
    onFrameUpdate: () => {
      done++;
      if (done % 20 === 0 || done === frames.length) {
        const s = (Date.now() - t0) / 1000;
        log(`  ${done}/${frames.length} plates, ${(s / done).toFixed(2)}s each, ${Math.round(((frames.length - done) * s) / done)}s left`);
      }
    },
    onFrameBuffer: (buf, frame) => {
      const j = owner.get(frame);
      if (!j) return;
      const tmp = path.join(j.dir, `${frame}.part`);
      fs.writeFileSync(tmp, buf);
      fs.renameSync(tmp, path.join(j.dir, `${frame}.jpg`));
    },
    onBrowserLog: (l) => {
      if (l.text.startsWith('UGHEAD ')) {
        try {
          const h = JSON.parse(l.text.slice(7));
          if (!heads.has(h.f)) heads.set(h.f, {});
          heads.get(h.f)[h.who] = [h.x, h.y, h.r, h.d];
        } catch {
          // a truncated line: that frame simply has no brackets
        }
        return;
      }
      if (l.type === 'error' && !/SwiftShader|deprecated|PCFSoftShadowMap/.test(l.text)) log(`  browser error: ${l.text.slice(0, 200)}`);
    },
    ...common(),
  });
  for (const j of jobs) {
    if (!j.missing.length) continue;
    const file = path.join(j.dir, 'heads.json');
    const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    for (const f of j.missing) if (heads.has(f)) all[f] = heads.get(f);
    fs.writeFileSync(`${file}.part`, JSON.stringify(all));
    fs.renameSync(`${file}.part`, file);
  }
  return { rendered: frames.length, cached, seconds: (Date.now() - t0) / 1000 };
}

async function main() {
  const args = process.argv.slice(2);
  const file = args.shift();
  const si = args.indexOf('--scale');
  const scale = si >= 0 ? Number(args.splice(si, 2)[1]) : PLATE_SCALE;
  const ci = args.indexOf('--concurrency');
  const concurrency = ci >= 0 ? Number(args.splice(ci, 2)[1]) : plateConcurrency();
  const sc = (await loadScripts())[file];
  if (!sc) throw new Error(`no script for #${file}`);
  const tl = JSON.parse(fs.readFileSync(path.join(OUT, file, 'timeline.json'), 'utf8'));
  const r = await plates(sc, tl, { scale, only: args.length ? args : null, concurrency });
  console.log(`#${file} plates: ${r.rendered} rendered${r.rendered ? ` in ${r.seconds.toFixed(0)}s` : ''}, ${r.cached} cached`);
  await closeBrowser();
  process.exit(0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
