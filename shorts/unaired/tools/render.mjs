// Bundling and rendering for The Unaired Games. Its own bundle, separate from the finance channel's,
// so three.js never enters that one and a change here never re-bundles it.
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
const BUNDLE_DIR = path.join(CACHE, 'unaired-bundle');
const HASH_FILE = path.join(CACHE, 'unaired-bundle.hash');
// The bundle reads these besides its own source.
const EXTRA = [path.join(UNAIRED, 'bible', 'characters', 'cast.json'), path.join(ROOT, 'package-lock.json')];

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
  const fresh = fs.existsSync(HASH_FILE) && fs.readFileSync(HASH_FILE, 'utf8') === hash && fs.existsSync(path.join(BUNDLE_DIR, 'index.html'));
  if (!fresh) {
    log('bundling');
    fs.rmSync(BUNDLE_DIR, { recursive: true, force: true });
    fs.mkdirSync(CACHE, { recursive: true });
    const publicDir = path.join(CACHE, 'unaired-public');
    fs.mkdirSync(publicDir, { recursive: true });
    await bundle({ entryPoint: path.join(SRC, 'index.ts'), outDir: BUNDLE_DIR, publicDir, enableCaching: true });
    fs.writeFileSync(HASH_FILE, hash);
  }
  bundled = BUNDLE_DIR;
  return bundled;
}

export const cores = () => Math.max(1, Math.min(os.cpus().length, 8));

let browser = null;
const getBrowser = async () => {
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

/** Render a composition (or a frame range of it) to MP4 without audio. */
export async function video({ id, props, output, frameRange, onProgress, concurrency = cores() }) {
  const serveUrl = await getBundle();
  const composition = await selectComposition({ serveUrl, id, inputProps: props, ...common() });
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
    ...common(),
  });
  fs.renameSync(tmp, output);
  return output;
}
