#!/usr/bin/env node
// The staging check: finds figures that overlap on screen, before a frame is rendered for real.
// Each 3D shot is drawn at a few moments with the figures' probe on (see Figure.tsx): every named
// figure logs where its limbs and head land in the frame. Their silhouettes are rasterised onto a
// coarse grid and compared in pairs. Two figures of about the same size on screen whose bodies cross
// read as one tangle of sticks on a phone, so that fails the stage; a big shoulder in the foreground
// of an over-the-shoulder shot does not (the sizes differ), and nor does a shot whose script says
// the contact is meant (set.touch, with the reason).
//
//   node unaired/tools/stagecheck.mjs 001               every 3D shot of #001
//   node unaired/tools/stagecheck.mjs 001 s09 s12       only these shots
//
// Writes output/NNN/stage/<shot>-<frame>.png (small frames to look at) and output/NNN/stage.json.
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import { CACHE } from '../../pipeline/lib/paths.mjs';
import { common } from '../../pipeline/lib/render.mjs';
import { OUT, UNAIRED, ensureGrain } from './render.mjs';
import { loadScripts, loadTs } from './script.mjs';

process.env.SHORTS_GL ??= 'swangle';

// The grid the silhouettes are drawn on: one cell per 10 px of a 1080x1920 frame.
const GW = 108;
const GH = 192;
const ASPECT = 1080 / 1920;
/** Overlap of the space two figures take up, as a share of the smaller, at which they read as tangled. */
export const SEVERE = 0.3;
/** Overlap worth a look. */
export const MILD = 0.12;
/** Two figures stand in about the same plane above this ratio of their distances from the lens. */
export const SAME_SIZE = 0.62;

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** Convex hull of points (monotone chain). */
const hull = (pts) => {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const lo = [];
  const up = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (const q of p.reverse()) {
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  return lo.slice(0, -1).concat(up.slice(0, -1));
};
const inside = (poly, x, y) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

/**
 * The space one figure takes up on screen: the convex hull of its limbs and head, filled onto the
 * grid (only the part inside the frame), and its height on screen. A stick figure owns the space its
 * limbs enclose: another figure's limb inside it reads as a tangle, even where no two sticks touch.
 */
export function rasterise(fig) {
  const pts = [];
  let top = Infinity;
  let bottom = -Infinity;
  const ring = (x, y, r, n) => {
    for (let k = 0; k < n; k++) {
      const a = (k * 2 * Math.PI) / n;
      pts.push([x * ASPECT + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
    top = Math.min(top, y - r);
    bottom = Math.max(bottom, y + r);
  };
  for (const sg of fig.segs) {
    if (!(sg[5] > 0.05)) continue;
    ring(sg[0], sg[1], Math.max(sg[4], 0.002), 8);
    ring(sg[2], sg[3], Math.max(sg[4], 0.002), 8);
  }
  if (fig.head[3] > 0.05) ring(fig.head[0], fig.head[1], fig.head[2], 16);
  const cells = new Set();
  if (pts.length >= 3) {
    const poly = hull(pts);
    const xs = poly.map((q) => q[0]);
    const ys = poly.map((q) => q[1]);
    const x0 = Math.max(0, Math.floor((Math.min(...xs) / ASPECT) * GW));
    const x1 = Math.min(GW - 1, Math.ceil((Math.max(...xs) / ASPECT) * GW));
    const y0 = Math.max(0, Math.floor(Math.min(...ys) * GH));
    const y1 = Math.min(GH - 1, Math.ceil(Math.max(...ys) * GH));
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) if (inside(poly, ((gx + 0.5) / GW) * ASPECT, (gy + 0.5) / GH)) cells.add(gy * GW + gx);
  }
  return { cells, height: Number.isFinite(top) ? bottom - top : 0 };
}

/** Every pair of figures in one frame, with how much they overlap. */
// Of two copies of one figure, the real one. A floor reflection hangs upside down (its head is its lowest
// point on screen); a wall reflection stands upright but always further from the lens than the figure
// itself, since the camera is on the figure's side of the glass.
export function real(a, b) {
  if (!a) return b;
  const upright = (f) => f.head[1] < Math.max(...f.segs.flatMap((s) => [s[1], s[3]]));
  if (upright(a) !== upright(b)) return upright(a) ? a : b;
  return a.head[3] <= b.head[3] ? a : b;
}

export function pairs(figs) {
  const out = [];
  const rs = figs.map((f) => ({ who: f.who, head: f.head, ...rasterise(f) }));
  for (let i = 0; i < rs.length; i++)
    for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i];
      const b = rs[j];
      if (!a.cells.size || !b.cells.size) continue;
      let inter = 0;
      const [small, big] = a.cells.size < b.cells.size ? [a, b] : [b, a];
      for (const c of small.cells) if (big.cells.has(c)) inter++;
      const ov = inter / small.cells.size;
      // How far apart in depth: a figure 1.6 times farther than another reads as behind it (an over-the-
      // shoulder shape, a crowd in depth); two figures in about the same plane read as one knot.
      const size = Math.min(a.head[3], b.head[3]) / Math.max(a.head[3], b.head[3], 1e-6);
      // Heads that touch read as a kiss or one creature, whatever the bodies do.
      const hd = Math.hypot((a.head[0] - b.head[0]) * ASPECT, a.head[1] - b.head[1]);
      const heads = a.head[3] > 0.05 && b.head[3] > 0.05 && hd < (a.head[2] + b.head[2]) * 1.15;
      let level = 'ok';
      if (size >= SAME_SIZE && (ov >= SEVERE || (heads && size >= 0.5))) level = 'SEVERE';
      else if (size >= SAME_SIZE && ov >= MILD) level = 'mild';
      out.push({ a: a.who, b: b.who, overlap: +ov.toFixed(3), size: +size.toFixed(2), heads, level });
    }
  return out;
}

async function main() {
  const [file, ...only] = process.argv.slice(2);
  if (!file) {
    console.log('usage: stagecheck.mjs NNN [shot ...]');
    process.exit(2);
  }
  const sc = (await loadScripts())[file];
  const tl = JSON.parse(fs.readFileSync(path.join(OUT, file, 'timeline.json'), 'utf8'));
  const cast = new Set(sc.cast);
  const { PLATED } = await loadTs(path.join(UNAIRED, 'remotion/scenes/plated.ts'));
  const plated = (scene) => scene in PLATED;
  const shots = tl.shots.filter((s) => plated(s.scene) && (!only.length || only.includes(s.id)));
  const dir = path.join(OUT, file, 'stage');
  fs.mkdirSync(dir, { recursive: true });

  const t0 = Date.now();
  ensureGrain();
  // Its own bundle folder, so a render running from the pipeline's bundle is never touched.
  // STAGE_BUNDLE gives the check a bundle folder of its own, so it can run while a render's stage step does.
  const serveUrl = await bundle({ entryPoint: path.join(UNAIRED, 'remotion/index.ts'), outDir: path.join(CACHE, process.env.STAGE_BUNDLE || 'unaired-bundle-probe'), publicDir: path.join(CACHE, 'unaired-public'), enableCaching: true });
  console.log(`bundled in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  const chromiumOptions = { ...common().chromiumOptions, gl: process.env.SHORTS_GL };
  const browser = await openBrowser('chrome', { browserExecutable: common().browserExecutable, chromiumOptions, logLevel: 'error' });
  const inputProps = { file, timeline: tl, probe: true };
  const composition = await selectComposition({ serveUrl, id: 'Plates', inputProps, puppeteerInstance: browser, ...common(), chromiumOptions });

  const jobs = [];
  for (const s of shots) {
    const n = s.frames > 120 ? 5 : 3;
    const at = n === 5 ? [0.08, 0.3, 0.5, 0.7, 0.92] : [0.12, 0.5, 0.88];
    for (const k of at) jobs.push({ shot: s, frame: s.from + Math.min(s.frames - 1, Math.round(k * (s.frames - 1))) });
  }
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      const figs = new Map();
      await renderStill({
        composition,
        serveUrl,
        output: path.join(dir, `${job.shot.id}-${job.frame}.png`),
        frame: job.frame,
        inputProps,
        imageFormat: 'png',
        scale: 0.375,
        puppeteerInstance: browser,
        timeoutInMilliseconds: 300000,
        ...common(),
        chromiumOptions,
        onBrowserLog: (l) => {
          if (!l.text.startsWith('UGFIG ')) return;
          const fig = JSON.parse(l.text.slice(6));
          // A mirror draws a figure twice (the corridor's polished floor, the yard's mirror face), so a
          // name can log more than once a frame: keep the one people actually see (see real()).
          if (fig.f === job.frame && cast.has(fig.who)) figs.set(fig.who, real(figs.get(fig.who), fig));
        },
      });
      results.push({ shot: job.shot.id, frame: job.frame, figures: [...figs.keys()], raw: [...figs.values()], pairs: pairs([...figs.values()]) });
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close({ silent: true });

  results.sort((a, b) => a.frame - b.frame);
  fs.writeFileSync(path.join(OUT, file, 'stage.json'), `${JSON.stringify(results, null, 1)}\n`);
  const bad = [];
  for (const s of shots) {
    const touch = sc.shots[s.index].set?.touch;
    const rs = results.filter((r) => r.shot === s.id);
    const worst = rs.flatMap((r) => r.pairs.map((p) => ({ ...p, frame: r.frame }))).sort((a, b) => b.overlap - a.overlap);
    const flagged = worst.filter((p) => p.level !== 'ok');
    const seen = new Set();
    const lines = flagged.filter((p) => !seen.has(`${p.a}|${p.b}`) && seen.add(`${p.a}|${p.b}`)).map((p) => `${p.a} × ${p.b} ${Math.round(p.overlap * 100)}%${p.heads ? ' heads touch' : ''} (size ${p.size}) ${p.level} @${p.frame}`);
    const who = [...new Set(rs.flatMap((r) => r.figures))].join(', ') || 'nobody';
    console.log(`${s.id.padEnd(4)} ${s.scene.padEnd(9)} ${lines.length ? lines.join('; ') : 'clear'}  [${who}]${touch ? `  touch allowed: ${touch}` : ''}`);
    if (!touch && flagged.some((p) => p.level === 'SEVERE')) bad.push(s.id);
  }
  console.log(`${jobs.length} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s; frames in ${path.relative(process.cwd(), dir)}`);
  if (bad.length) {
    console.log(`TANGLED: ${bad.join(', ')}`);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) main();
