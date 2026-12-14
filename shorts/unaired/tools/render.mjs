// Bundling and rendering for The Unaired Games. Its own bundle, separate from the finance channel's,
// so three.js never enters that one and a change here never re-bundles it.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { CACHE, ROOT } from '../../pipeline/lib/paths.mjs';
import { common } from '../../pipeline/lib/render.mjs';

// No GPU in this container: WebGL runs on SwiftShader unless SHORTS_GL says otherwise.
process.env.SHORTS_GL ??= 'swangle';

export const UNAIRED = path.join(ROOT, 'unaired');
export const OUT = path.join(UNAIRED, 'output');
const SRC = path.join(UNAIRED, 'remotion');
// UNAIRED_BUNDLE gives a run a bundle folder (and hash file) of its own, so it never rebuilds the
// bundle that a render running beside it is serving from.
const BUNDLE_NAME = process.env.UNAIRED_BUNDLE || 'unaired-bundle';
const BUNDLE_DIR = path.join(CACHE, BUNDLE_NAME);
const HASH_FILE = path.join(CACHE, `${BUNDLE_NAME}.hash`);
// The bundle reads these besides its own source (grain.py makes the grain tiles in its public folder).
const EXTRA = [path.join(UNAIRED, 'bible', 'characters', 'cast.json'), path.join(ROOT, 'package-lock.json'), path.join(UNAIRED, 'tools', 'grain.py')];
const PUBLIC_DIR = path.join(CACHE, 'unaired-public');

/** The film-grain tiles the Finish layer lays over every frame. True if any had to be made. */
export function ensureGrain() {
  const dir = path.join(PUBLIC_DIR, 'grain');
  const missing = [0, 1, 2, 3, 4, 5].some((i) => !fs.existsSync(path.join(dir, `g${i}.png`)));
  if (missing) execFileSync(path.join(ROOT, '.venv/bin/python'), [path.join(UNAIRED, 'tools', 'grain.py'), dir], { stdio: 'inherit' });
  return missing;
}

function sourceHash() {
  const h = crypto.createHash('sha1');
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else h.update(`${path.relative(SRC, full)}\n`).update(fs.readFileSync(full));
    }
  };
  walk(SRC);
  for (const f of EXTRA) h.update(fs.readFileSync(f));
  return h.digest('hex');
}

let bundled = null;
/** Bundle unaired/remotion. Cached until a source file changes. */
export async function getBundle({ log = () => {} } = {}) {
  if (bundled) return bundled;
  const hash = sourceHash();
  // The public folder is copied into the bundle, so the grain must be there before it is made.
  const madeGrain = ensureGrain();
  const fresh = !madeGrain && fs.existsSync(HASH_FILE) && fs.readFileSync(HASH_FILE, 'utf8') === hash && fs.existsSync(path.join(BUNDLE_DIR, 'index.html')) && fs.existsSync(path.join(BUNDLE_DIR, 'public', 'grain', 'g0.png'));
  if (!fresh) {
    log('bundling');
    fs.rmSync(BUNDLE_DIR, { recursive: true, force: true });
    fs.mkdirSync(CACHE, { recursive: true });
    await bundle({ entryPoint: path.join(SRC, 'index.ts'), outDir: BUNDLE_DIR, publicDir: PUBLIC_DIR, enableCaching: true });
    fs.writeFileSync(HASH_FILE, hash);
  }
  bundled = BUNDLE_DIR;
  return bundled;
}

// How many frames render at once. UNAIRED_CONCURRENCY overrides it (SwiftShader already spreads one tab over
// several cores, so fewer tabs than cores can be faster).
export const cores = () => Number(process.env.UNAIRED_CONCURRENCY) || Math.max(1, Math.min(os.cpus().length, 8));

let browser = null;
export const getBrowser = async () => {
  if (!browser) browser = await openBrowser('chrome', { browserExecutable: common().browserExecutable, chromiumOptions: common().chromiumOptions, logLevel: 'error' });
  return browser;
};
export const closeBrowser = async () => {
  if (browser) await browser.close({ silent: true });
  browser = null;
};

/** Render one frame of a composition to PNG. Returns the time it took in ms. */
export async function still({ id = 'Still', props, frame = 0, output, scale = 1, log = () => {} }) {
  const serveUrl = await getBundle({ log });
  const puppeteerInstance = await getBrowser();
  const composition = await selectComposition({ serveUrl, id, inputProps: props, puppeteerInstance, ...common() });
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const t0 = Date.now();
  await renderStill({
    composition,
    serveUrl,
    output,
    frame,
    inputProps: props,
    imageFormat: 'png',
    scale,
    puppeteerInstance,
    timeoutInMilliseconds: 240000,
    onBrowserLog: (l) => {
      if (l.type === 'error' || /WebGL|THREE/.test(l.text)) log(`browser ${l.type}: ${l.text.slice(0, 300)}`);
    },
    ...common(),
  });
  return Date.now() - t0;
}

/**
 * Render a composition (or a frame range of it) to MP4 without audio. gl sets Chrome's GL mode for this
 * render alone; without it the render uses SHORTS_GL like every other.
 */
export async function video({ id, props, output, frameRange, onProgress, concurrency = cores(), gl }) {
  const serveUrl = await getBundle();
  const opts = gl ? { ...common(), chromiumOptions: { ...common().chromiumOptions, gl } } : common();
  const composition = await selectComposition({ serveUrl, id, inputProps: props, ...opts });
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const tmp = `${output}.rendering.mp4`;
  await renderMedia({
    composition,
    serveUrl,
    inputProps: props,
    codec: 'h264',
    outputLocation: tmp,
    crf: 16,
    pixelFormat: 'yuv420p',
    colorSpace: 'bt709',
    imageFormat: 'jpeg',
    jpegQuality: 95,
    muted: true,
    frameRange,
    concurrency,
    overwrite: true,
    timeoutInMilliseconds: 240000,
    onProgress: ({ progress }) => onProgress?.(progress),
    ...opts,
  });
  fs.renameSync(tmp, output);
  return output;
}
