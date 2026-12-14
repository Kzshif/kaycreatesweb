#!/usr/bin/env node
// The picture of a Short at full size, from its cached plates: the 'Short' composition rendered with
// the plates served over HTTP on this machine only. The make pipeline's video stage uses it; from the
// command line it also renders single frames to check the compositor.
//
//   node unaired/tools/video.mjs 001                       output/001/picture.mp4 (no sound)
//   node unaired/tools/video.mjs 001 --frames 460-625      only these frames (a test clip)
//   node unaired/tools/video.mjs 001 --still 40 501 1700   full-size PNGs in output/001/check/
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderFrames, selectComposition } from '@remotion/renderer';
import { common } from '../../pipeline/lib/render.mjs';
import { OUT, closeBrowser, cores, getBrowser, getBundle, still, video } from './render.mjs';
import { platesDir } from './plates.mjs';
import { loadScripts } from './script.mjs';

/** Serve a folder of plates on 127.0.0.1 (a free port). JPEGs only; nothing outside the folder. */
export function servePlates(dir) {
  const root = path.resolve(dir);
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent((req.url ?? '/').split('?')[0]);
    const full = path.resolve(root, `.${rel}`);
    if (!full.startsWith(root + path.sep) || !full.endsWith('.jpg') || !fs.existsSync(full)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=3600', 'Access-Control-Allow-Origin': '*' });
    fs.createReadStream(full).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ url: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(() => r())) });
    });
  });
}

/** Where every figure's head is on screen, per shot and frame (plates.mjs keeps it in heads.json): the focus lock. */
export const loadHeads = (file) => {
  const dir = platesDir(file);
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const d of fs.readdirSync(dir)) {
    const f = path.join(dir, d, 'heads.json');
    if (fs.existsSync(f)) out[d] = JSON.parse(fs.readFileSync(f, 'utf8'));
  }
  return out;
};

/** Render the Short's picture (or a frame range of it) to MP4 without sound. */
export async function picture(sc, tl, { frameRange, output, log = console.log } = {}) {
  const server = await servePlates(platesDir(sc.file));
  try {
    const out = output ?? path.join(OUT, sc.file, 'picture.mp4');
    const t0 = Date.now();
    let last = -1;
    await video({
      id: 'Short',
      props: { file: sc.file, timeline: tl, plates: server.url, heads: loadHeads(sc.file) },
      output: out,
      frameRange,
      // Every 3D picture here comes from a plate, so the compositor draws only 2D layers and needs no
      // WebGL. Under SwiftShader ('swangle') every tab composites through the one GPU process, in turn;
      // under ANGLE each tab rasterises its own frame, in parallel. Same pictures: on 001's cards,
      // transitions, glitch and captions, a mean difference of 1 level in 255 (99th percentile 8 or less).
      // UNAIRED_VIDEO_GL overrides it.
      gl: process.env.UNAIRED_VIDEO_GL || 'angle',
      onProgress: (p) => {
        const pc = Math.floor(p * 10);
        if (pc !== last) {
          last = pc;
          log(`  picture ${pc * 10}%  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
        }
      },
    });
    return out;
  } finally {
    await server.close();
  }
}

/** Full-size stills of the finished picture at the given frames. */
export async function pictureStills(sc, tl, frames, { dir, log = () => {} } = {}) {
  const server = await servePlates(platesDir(sc.file));
  const made = [];
  try {
    const outDir = dir ?? path.join(OUT, sc.file, 'check');
    for (const frame of frames) {
      const output = path.join(outDir, `f${String(frame).padStart(5, '0')}.png`);
      await still({ id: 'Short', props: { file: sc.file, timeline: tl, plates: server.url, heads: loadHeads(sc.file) }, frame, output, log });
      made.push(output);
    }
  } finally {
    await server.close();
  }
  return made;
}

/**
 * Only the words of the Short (cards, tape marks, slates, captions, end card) on black, as PNGs named
 * by frame: what the button-zone check reads. No picture, so it is quick.
 */
export async function wordFrames(sc, tl, frames, { dir, log = () => {} } = {}) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const serveUrl = await getBundle({ log });
  const puppeteerInstance = await getBrowser();
  const inputProps = { file: sc.file, timeline: tl, plates: null, layer: 'words', heads: loadHeads(sc.file) };
  const composition = await selectComposition({ serveUrl, id: 'Short', inputProps, puppeteerInstance, ...common() });
  await renderFrames({
    composition,
    serveUrl,
    inputProps,
    frames,
    outputDir: null,
    imageFormat: 'png',
    concurrency: cores(),
    puppeteerInstance,
    timeoutInMilliseconds: 120000,
    onStart: () => {},
    onFrameUpdate: () => {},
    onFrameBuffer: (buf, frame) => fs.writeFileSync(path.join(dir, `${frame}.png`), buf),
    ...common(),
  });
  return dir;
}

async function main() {
  const args = process.argv.slice(2);
  const file = args.shift();
  const sc = (await loadScripts())[file];
  if (!sc) throw new Error(`no script for #${file}`);
  const tl = JSON.parse(fs.readFileSync(path.join(OUT, file, 'timeline.json'), 'utf8'));
  const si = args.indexOf('--still');
  if (si >= 0) {
    const frames = args.slice(si + 1).map(Number);
    for (const p of await pictureStills(sc, tl, frames, { log: (m) => /bundling|error/.test(m) && console.log(`  ${m}`) })) console.log(path.relative(process.cwd(), p));
  } else {
    const fi = args.indexOf('--frames');
    const frameRange = fi >= 0 ? args[fi + 1].split('-').map(Number) : undefined;
    const out = await picture(sc, tl, { frameRange, output: frameRange ? path.join(OUT, file, `picture-${frameRange.join('-')}.mp4`) : undefined });
    console.log(path.relative(process.cwd(), out));
  }
  await closeBrowser();
  process.exit(0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
