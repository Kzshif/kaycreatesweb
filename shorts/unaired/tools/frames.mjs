#!/usr/bin/env node
// Preview frames of a Short's 3D shots, for framing cameras and checking acting before plates.
//
//   node unaired/tools/frames.mjs 001 s03@0.5 s04@end-0.2 s11@2.4     full-size PNGs
//   node unaired/tools/frames.mjs 001 --half s02 s03                  every shot at its middle, plate size
//   node unaired/tools/frames.mjs 001 --sheet s02@0 s02@end ...       also a contact sheet of them all
//
// A time is seconds into the shot, 'mid' (default), 'end' or 'end-0.3'. Output: output/NNN/preview/.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { OUT, closeBrowser, still } from './render.mjs';

const args = process.argv.slice(2);
const file = args.shift();
const half = args.includes('--half');
const sheet = args.includes('--sheet');
const picks = args.filter((a) => !a.startsWith('--'));
const tl = JSON.parse(fs.readFileSync(path.join(OUT, file, 'timeline.json'), 'utf8'));
const dir = path.join(OUT, file, 'preview');
fs.mkdirSync(dir, { recursive: true });

const frameOf = (pick) => {
  const [id, at = 'mid'] = pick.split('@');
  const s = tl.shots.find((x) => x.id === id);
  if (!s) throw new Error(`no shot ${id}`);
  const dur = s.frames / tl.fps;
  const m = /^end([+-][\d.]+)?$/.exec(at);
  const t = at === 'mid' ? dur / 2 : m ? dur + Number(m[1] ?? -1 / tl.fps) : Number(at);
  return { id, t, frame: Math.min(s.from + s.frames - 1, Math.max(s.from, s.from + Math.round(t * tl.fps))) };
};

const made = [];
for (const pick of picks) {
  const { id, t, frame } = frameOf(pick);
  const out = path.join(dir, `${id}-${t.toFixed(2)}${half ? '-half' : ''}.png`);
  const ms = await still({ id: half ? 'Plates' : 'Frame', props: { file, timeline: tl }, frame, output: out, log: (m) => console.log(`  ${m}`) });
  console.log(`${pick.padEnd(14)} frame ${String(frame).padStart(4)}  ${(ms / 1000).toFixed(1)}s  ${path.relative(process.cwd(), out)}`);
  made.push(out);
}
await closeBrowser();

if (sheet && made.length) {
  // A contact sheet, four across, each frame at a quarter of full size.
  const out = path.join(dir, 'sheet.jpg');
  const cols = Math.min(4, made.length);
  const inputs = made.flatMap((m) => ['-i', m]);
  const scaled = made.map((_, i) => `[${i}:v]scale=270:480,pad=278:488:4:4:color=0x0C0C0E[v${i}]`).join(';');
  const rows = Math.ceil(made.length / cols);
  const layout = made.map((_, i) => `${(i % cols) * 278}_${Math.floor(i / cols) * 488}`).join('|');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${scaled};${made.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${made.length}:layout=${layout}:fill=0x0C0C0E`, '-frames:v', '1', '-q:v', '3', out]);
  console.log(`sheet: ${path.relative(process.cwd(), out)} (${cols}x${rows})`);
}
process.exit(0);
