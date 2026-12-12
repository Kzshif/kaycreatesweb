// The faces of the dead, as the arena casts them onto the fog each night: a paper head, the hair the
// roster gives them, their brows, and nothing else (brows only: no eyes, ever, and nothing that reads as
// eyes; Rollo's goggles are drawn as one visor band, never two rounds). The light is their district's
// colour; the picture is the broadcast's, so it carries scanlines, a rolling bar and a flicker.
//
// One drawing, on a 2D canvas, so it can go anywhere: onto a plane in the fog (NightScene), or into a
// print clipped to a file card (the opening of File 005).

export type Hair = 'bowl' | 'cowlick' | 'straw' | 'braid' | 'shaved' | 'bun-pencil' | 'curls' | 'braids2' | 'fringe-side' | 'bun' | 'headscarf' | 'hat' | 'crop';

export type FaceSpec = {
  id: string;
  name: string;
  district: string;
  age: number;
  hair: Hair;
  /** Brows: inner and outer ends raised (+) or lowered (-), arch height, weight. */
  brows: { inner: number; outer: number; arch?: number; weight?: number };
  /** A fringe hides one brow ('L' is the viewer's left). */
  hide?: 'L' | 'R';
  /** Skin and hair as the cast sheets give them (cast.json scales): the elimination card draws the
   * person, not the projection, so it uses them; the faces on the fog stay paper in district light. */
  skin?: string;
  hairHex?: string;
};

/** The dead of the 23rd, by night (bible/seasons.md, roster23.csv). In district order within a night. */
export const FACES: Record<string, FaceSpec> = {
  fenn: { id: 'fenn-ohlin', name: 'FENN OHLIN', district: '3', age: 13, hair: 'cowlick', brows: { inner: 0.42, outer: -0.06 }, skin: '#E8BF9F', hairHex: '#17130F' },
  maren: { id: 'maren-holt', name: 'MAREN HOLT', district: '4', age: 16, hair: 'braid', brows: { inner: 0.22, outer: 0.06, arch: 1.1 }, skin: '#B27E55', hairHex: '#9F7F4A' },
  davin: { id: 'davin-strake', name: 'DAVIN STRAKE', district: '5', age: 13, hair: 'bowl', brows: { inner: 0.14, outer: -0.05 }, skin: '#D9A982', hairHex: '#5E3F2A' },
  rollo: { id: 'rollo-brask', name: 'ROLLO BRASK', district: '6', age: 14, hair: 'shaved', brows: { inner: -0.12, outer: 0.12, weight: 1.2 }, skin: '#8E5C3B', hairHex: '#17130F' },
  briony: { id: 'briony-fell', name: 'BRIONY FELL', district: '7', age: 14, hair: 'bun-pencil', brows: { inner: 0.3, outer: 0.1 }, skin: '#F2D7C2', hairHex: '#8E3B1E' },
  hob: { id: 'hob-tiller', name: 'HOB TILLER', district: '9', age: 12, hair: 'curls', brows: { inner: 0.36, outer: 0.26, arch: 1.4 }, skin: '#C49A6C', hairHex: '#3A281C' },
  lettie: { id: 'lettie-marsh', name: 'LETTIE MARSH', district: '11', age: 14, hair: 'braids2', brows: { inner: 0.2, outer: 0.0 }, skin: '#6A4230', hairHex: '#17130F' },
  cole: { id: 'cole-pritchard', name: 'COLE PRITCHARD', district: '12', age: 16, hair: 'fringe-side', brows: { inner: -0.05, outer: 0.14, weight: 1.15 }, hide: 'L', skin: '#C49A6C', hairHex: '#17130F' },
  petra: { id: 'petra-holm', name: 'PETRA HOLM', district: '2', age: 17, hair: 'bun', brows: { inner: -0.16, outer: 0.06, weight: 1.1 }, skin: '#E8BF9F', hairHex: '#9F7F4A' },
  odile: { id: 'odile-mire', name: 'ODILE MIRE', district: '8', age: 16, hair: 'headscarf', brows: { inner: 0.2, outer: -0.04 }, skin: '#8E5C3B', hairHex: '#17130F' },
  abe: { id: 'abe-crowe', name: 'ABE CROWE', district: '10', age: 15, hair: 'hat', brows: { inner: 0.06, outer: 0.04, weight: 1.1 }, skin: '#B27E55', hairHex: '#3A281C' },
  rufus: { id: 'rufus-hale', name: 'RUFUS HALE', district: '11', age: 17, hair: 'crop', brows: { inner: -0.1, outer: 0.02, weight: 1.3 }, skin: '#4B2F22', hairHex: '#17130F' },
  // The 17th (File 003): Ilse's District 9 partner in the grass (sheet 14): brown skin, a wild straw tuft.
  emmer: { id: 'emmer-hask', name: 'EMMER HASK', district: '9', age: 17, hair: 'straw', brows: { inner: 0.18, outer: 0.08, arch: 1.15, weight: 1.35 }, skin: '#8E5C3B', hairHex: '#D2B06A' },
};
export const NIGHT1 = ['fenn', 'maren', 'davin', 'rollo', 'briony', 'hob', 'lettie', 'cole'];
export const NIGHT2 = ['petra', 'odile', 'abe', 'rufus'];

/**
 * Which faces are up at time t, and how brightly. Each strikes on at its time with a projector's
 * flicker (on, a blink out, then up to full) and goes out as the next one strikes, or at `off`.
 * The scene (the picture) and the compositor (the record line) both read this, so they never drift.
 */
export function facesAt(times: number[], keys: string[], t: number, off = Infinity): { key: string; alpha: number; since: number; index: number }[] {
  const out: { key: string; alpha: number; since: number; index: number }[] = [];
  const n = Math.min(times.length, keys.length);
  for (let i = 0; i < n; i++) {
    const s = times[i];
    const e = Math.min(i + 1 < n ? times[i + 1] : Infinity, off);
    const dt = t - s;
    if (dt < 0 || t > e + 0.12) continue;
    let a = dt < 0.05 ? 0.7 : dt < 0.09 ? 0.12 : Math.min(1, 0.55 + (dt - 0.09) * 3);
    if (t > e) a *= 1 - (t - e) / 0.12;
    out.push({ key: keys[i], alpha: Math.max(0, a), since: dt, index: i });
  }
  return out;
}

/** The record line the broadcast puts under a face. */
export const recordLine = (f: FaceSpec) => `${f.name} · DISTRICT ${f.district} · ${f.age}`;

const hash = (a: number, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const hexRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mixRgb = (a: string, b: string, t: number) => {
  const p = hexRgb(a);
  const q = hexRgb(b);
  return p.map((v, i) => Math.round(v + (q[i] - v) * t)) as [number, number, number];
};
const css = (c: [number, number, number], a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

const INK = '#1C1D22';
const PAPER = '#F4ECDA';
const PAPER_DIM = '#CFC5AE';
const PAPER_EDGE = '#A69D88';

export type DrawOpts = {
  /** The district's colour: the light the face is cast in. */
  hex: string;
  /** Frame of the Short: the flicker and the rolling bar run on it. */
  frame: number;
  /** 0..1, the face fading up or down. */
  alpha?: number;
  /** Draw the glow round the head (off for a tight print). */
  glow?: boolean;
  /** Scanlines and the rolling bar (the broadcast's damage). */
  damage?: boolean;
  /** Draw the person in their own skin and hair (the spec's skin/hairHex), lit by a key light and a
   * touch of the district's colour, instead of paper cast in it. */
  person?: boolean;
};

/** The ink the hair is drawn in: INK for the projections, the cast sheet's colour for a person. */
let HAIR_INK = '#1C1D22';
/** A person's hair is solid; a projection's lets the light through (stubble stays thin either way). */
let HAIR_SOLID = false;
const lum = (hex: string) => {
  const [r, g, b] = hexRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/**
 * Draw one face centred at (cx, cy) with head radius r onto a 2D canvas context.
 * Everything is a function of the frame, so a render is the same every time.
 */
export function drawFace(ctx: CanvasRenderingContext2D, f: FaceSpec, cx: number, cy: number, r: number, o: DrawOpts) {
  const a = o.alpha ?? 1;
  if (a <= 0.001) return;
  const person = Boolean(o.person && f.skin);
  // A projection flickers and lets the dark through; a person is solid.
  const flicker = person ? 1 : 0.9 + 0.1 * hash(Math.floor(o.frame / 2), 31);
  ctx.save();
  ctx.globalAlpha = a * flicker;

  // The light on the fog: a wide soft pool in the district's colour.
  if (o.glow !== false) {
    const g = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 2.6);
    const c = hexRgb(o.hex);
    g.addColorStop(0, css(c, 0.42));
    g.addColorStop(0.45, css(c, 0.13));
    g.addColorStop(1, css(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - r * 2.6, cy - r * 2.6, r * 5.2, r * 5.2);
  }

  // Everything that belongs to the picture is blurred a touch: it is projected, not printed.
  ctx.filter = `blur(${Math.max(0.6, r * 0.012)}px)`;

  const hg = ctx.createRadialGradient(cx - r * 0.1, cy - r * 0.3, r * 0.1, cx, cy, r * 1.02);
  if (person) {
    // The head in their own skin: a key light high on the left lifts the brow line (dark brows stay
    // readable on deep skin), the edge falls into shadow, a breath of district light on the rim.
    const skin = f.skin!;
    const lift = lum(skin) < 0.12 ? 0.34 : 0.22;
    hg.addColorStop(0, css(mixRgb(skin, PAPER, lift), 1));
    hg.addColorStop(0.62, css(hexRgb(skin), 1));
    const shade = mixRgb(skin, '#000000', 0.38);
    const rim = hexRgb(o.hex);
    hg.addColorStop(1, css(shade.map((v, i) => Math.round(v + (rim[i] - v) * 0.25)) as [number, number, number], 1));
  } else {
    // The head: paper lit in the district's colour.
    hg.addColorStop(0, css(mixRgb(PAPER, o.hex, 0.16), 0.97));
    hg.addColorStop(0.7, css(mixRgb(PAPER_DIM, o.hex, 0.3), 0.8));
    hg.addColorStop(1, css(mixRgb(PAPER_EDGE, o.hex, 0.42), 0.4));
  }
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  HAIR_INK = person && f.hairHex ? f.hairHex : INK;
  HAIR_SOLID = person;
  drawHair(ctx, f.hair, cx, cy, r);
  HAIR_INK = INK;
  HAIR_SOLID = false;
  drawBrows(ctx, f, cx, cy, r);
  ctx.filter = 'none';

  if (o.damage !== false) {
    // Scanlines and a bright bar rolling down through the picture, over the head and its hair only.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.1, r * 1.45, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalCompositeOperation = 'source-atop';
    const step = Math.max(2, Math.round(r / 38));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    for (let y = cy - r * 1.6; y < cy + r * 1.5; y += step * 2) ctx.fillRect(cx - r * 1.6, y, r * 3.2, step);
    const roll = ((o.frame * 7 * (r / 150)) % (r * 5)) - r * 2.5;
    ctx.fillStyle = 'rgba(255, 248, 230, 0.13)';
    ctx.fillRect(cx - r * 1.6, cy + roll - r * 0.12, r * 3.2, r * 0.24);
    ctx.restore();
  }
  ctx.restore();
}

/** The record line under a face, in the typewriter face, lit in the district's colour. */
export function drawRecord(ctx: CanvasRenderingContext2D, f: FaceSpec, cx: number, y: number, size: number, o: DrawOpts & { font: string; reveal?: number }) {
  const a = o.alpha ?? 1;
  if (a <= 0.001) return;
  const text = recordLine(f);
  const n = Math.round(text.length * Math.min(1, Math.max(0, o.reveal ?? 1)));
  ctx.save();
  ctx.globalAlpha = a * (0.9 + 0.1 * hash(Math.floor(o.frame / 2), 7));
  ctx.font = `700 ${size}px "${o.font}"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Letter-spaced by hand: canvas letterSpacing is not everywhere yet.
  const track = size * 0.14;
  const widths = [...text].map((ch) => ctx.measureText(ch).width + track);
  const total = widths.reduce((s, w) => s + w, 0) - track;
  let x = cx - total / 2;
  ctx.shadowColor = css(hexRgb(o.hex), 0.75);
  ctx.shadowBlur = size * 0.6;
  ctx.fillStyle = css(mixRgb('#E9E1CF', o.hex, 0.12), 0.95);
  [...text].slice(0, n).forEach((ch, i) => {
    ctx.fillText(ch, x, y);
    x += widths[i];
  });
  ctx.restore();
}

// ------------------------------------------------------------------ hair
function cap(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, top: number, sag = 0.06, alpha = 0.92) {
  // The head's top above a gently curved hairline at `top` (in head radii, negative is up).
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.01, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = HAIR_INK;
  ctx.globalAlpha *= HAIR_SOLID && alpha > 0.9 ? 1 : alpha;
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.1, cy + top * r);
  ctx.quadraticCurveTo(cx, cy + (top + sag) * r, cx + r * 1.1, cy + top * r);
  ctx.lineTo(cx + r * 1.1, cy - r * 1.2);
  ctx.lineTo(cx - r * 1.1, cy - r * 1.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
function braidChain(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, n: number) {
  ctx.fillStyle = HAIR_INK;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const x = x0 + (x1 - x0) * u;
    const y = y0 + (y1 - y0) * u;
    const ww = w * (1 - 0.35 * u);
    ctx.beginPath();
    ctx.ellipse(x + (i % 2 ? ww * 0.18 : -ww * 0.18), y, ww * 0.55, ww * 0.42, (i % 2 ? 0.5 : -0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // The tie at the end.
  ctx.fillRect(x1 - w * 0.25, y1 + w * 0.3, w * 0.5, w * 0.16);
}
function drawHair(ctx: CanvasRenderingContext2D, hair: Hair, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.fillStyle = HAIR_INK;
  ctx.strokeStyle = HAIR_INK;
  ctx.lineCap = 'round';
  switch (hair) {
    case 'bowl':
      cap(ctx, cx, cy, r, -0.34, 0);
      break;
    case 'cowlick': {
      cap(ctx, cx, cy, r, -0.48, 0.1);
      // One tuft standing up at the crown, curling over.
      ctx.lineWidth = r * 0.1;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.08, cy - r * 0.92);
      ctx.quadraticCurveTo(cx + r * 0.1, cy - r * 1.3, cx + r * 0.36, cy - r * 1.24);
      ctx.stroke();
      break;
    }
    case 'straw': {
      // Emmer: a wild tuft from the crown, every stalk a different length and lean (as in 3D).
      cap(ctx, cx, cy, r, -0.5, 0.08);
      ctx.lineWidth = r * 0.075;
      const stalks: [number, number][] = [[-52, 0.24], [-30, 0.38], [-9, 0.5], [12, 0.44], [33, 0.34], [55, 0.24]];
      for (const [deg, len] of stalks) {
        const a0 = (deg * Math.PI) / 180;
        const a1 = a0 * 1.35 + 0.12;
        const rx = cx + Math.sin(a0) * r * 0.96;
        const ry = cy - Math.cos(a0) * r * 0.96;
        const tx = rx + Math.sin(a1) * r * len;
        const ty = ry - Math.cos(a1) * r * len;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(rx + Math.sin(a0) * r * len * 0.6, ry - Math.cos(a0) * r * len * 0.6, tx, ty);
        ctx.stroke();
      }
      break;
    }
    case 'braid': {
      cap(ctx, cx, cy, r, -0.42, 0.14);
      // Hanging beside the head from behind the ear, clear of the brow line.
      braidChain(ctx, cx + r * 0.98, cy + r * 0.06, cx + r * 1.1, cy + r * 1.42, r * 0.28, 7);
      break;
    }
    case 'shaved': {
      cap(ctx, cx, cy, r, -0.56, 0.06, 0.32); // stubble
      // Goggles pushed up on the crown: ONE band, a visor with a glint, never two rounds.
      ctx.globalAlpha *= 0.95;
      ctx.lineWidth = r * 0.05;
      ctx.beginPath();
      ctx.ellipse(cx, cy - r * 0.55, r * 1.0, r * 0.3, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      const vw = r * 0.95;
      const vh = r * 0.2;
      const vx = cx - vw / 2;
      const vy = cy - r * 0.98;
      ctx.beginPath();
      ctx.moveTo(vx + vh / 2, vy);
      ctx.lineTo(vx + vw - vh / 2, vy);
      ctx.arc(vx + vw - vh / 2, vy + vh / 2, vh / 2, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(vx + vh / 2, vy + vh);
      ctx.arc(vx + vh / 2, vy + vh / 2, vh / 2, Math.PI / 2, (3 * Math.PI) / 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 250, 235, 0.35)';
      ctx.fillRect(vx + vw * 0.15, vy + vh * 0.25, vw * 0.5, vh * 0.16);
      break;
    }
    case 'bun-pencil': {
      // Hair drawn up into a small bun high at the back, a pencil pushed through it.
      cap(ctx, cx, cy, r, -0.46, 0.12);
      ctx.beginPath();
      ctx.arc(cx + r * 0.42, cy - r * 0.98, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(cx + r * 0.42, cy - r * 0.98);
      ctx.rotate(0.62);
      ctx.fillStyle = '#6E6A62';
      ctx.fillRect(-r * 0.55, -r * 0.04, r * 1.05, r * 0.08);
      ctx.fillStyle = '#2A2A2F';
      ctx.beginPath();
      ctx.moveTo(r * 0.5, -r * 0.04);
      ctx.lineTo(r * 0.64, 0);
      ctx.lineTo(r * 0.5, r * 0.04);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'curls': {
      // A mop: curls standing proud of the crown, and a scalloped edge over the forehead. Every curl
      // stays well above the brows: dark rounds near the brow line would read as eyes.
      cap(ctx, cx, cy, r, -0.52, 0.1);
      for (let i = 0; i < 9; i++) {
        const ang = Math.PI * (1.22 + (0.56 * i) / 8);
        const rr = r * (0.95 + 0.05 * hash(i, 3));
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, r * (0.14 + 0.04 * hash(i, 5)), 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 7; i++) {
        // On the cap's hairline (top -0.52, sag 0.1): y = top + 2u(1-u)·sag, u from x.
        const x = -0.66 + (1.32 * i) / 6;
        const u = (x / 1.1 + 1) / 2;
        const y = -0.52 + 2 * u * (1 - u) * 0.1;
        ctx.beginPath();
        ctx.arc(cx + x * r, cy + (y - 0.012) * r, r * (0.075 + 0.015 * hash(i, 9)), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'braids2': {
      cap(ctx, cx, cy, r, -0.4, 0.16);
      // Beside the head from behind the ears, below the brow line: never a pair of rounds at brow height.
      braidChain(ctx, cx - r * 0.99, cy + r * 0.08, cx - r * 1.07, cy + r * 1.22, r * 0.22, 6);
      braidChain(ctx, cx + r * 0.99, cy + r * 0.08, cx + r * 1.07, cy + r * 1.22, r * 0.22, 6);
      break;
    }
    case 'fringe-side': {
      cap(ctx, cx, cy, r, -0.46, 0.08);
      // A long fringe swept down over the left brow.
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.01, 0, Math.PI * 2);
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(cx - r * 1.05, cy - r * 0.5);
      ctx.quadraticCurveTo(cx - r * 0.2, cy - r * 0.62, cx + r * 0.08, cy - r * 0.5);
      ctx.quadraticCurveTo(cx - r * 0.18, cy - r * 0.24, cx - r * 0.12, cy + r * 0.02);
      ctx.quadraticCurveTo(cx - r * 0.5, cy - r * 0.08, cx - r * 1.05, cy + r * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'bun': {
      cap(ctx, cx, cy, r, -0.52, 0.04);
      ctx.beginPath();
      ctx.arc(cx + r * 0.12, cy - r * 1.0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'headscarf': {
      // Cloth over the head, down the sides, knotted at the right of the jaw.
      ctx.fillStyle = '#34343B';
      ctx.beginPath();
      ctx.moveTo(cx - r * 1.08, cy + r * 0.35);
      ctx.quadraticCurveTo(cx - r * 1.15, cy - r * 1.25, cx, cy - r * 1.12);
      ctx.quadraticCurveTo(cx + r * 1.15, cy - r * 1.25, cx + r * 1.08, cy + r * 0.35);
      ctx.quadraticCurveTo(cx + r * 0.7, cy - r * 0.2, cx, cy - r * 0.4);
      ctx.quadraticCurveTo(cx - r * 0.7, cy - r * 0.2, cx - r * 1.08, cy + r * 0.35);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.95, cy + r * 0.45);
      ctx.lineTo(cx + r * 1.32, cy + r * 0.62);
      ctx.lineTo(cx + r * 1.08, cy + r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.95, cy + r * 0.45);
      ctx.lineTo(cx + r * 1.2, cy + r * 0.98);
      ctx.lineTo(cx + r * 0.92, cy + r * 0.9);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'hat': {
      // A wide drover's hat: the brim across, the crown above.
      cap(ctx, cx, cy, r, -0.4, 0.02);
      ctx.beginPath();
      ctx.ellipse(cx, cy - r * 0.48, r * 1.62, r * 0.2, -0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.72, cy - r * 0.5);
      ctx.quadraticCurveTo(cx - r * 0.75, cy - r * 1.22, cx, cy - r * 1.2);
      ctx.quadraticCurveTo(cx + r * 0.75, cy - r * 1.22, cx + r * 0.72, cy - r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(233, 225, 207, 0.25)';
      ctx.fillRect(cx - r * 0.72, cy - r * 0.68, r * 1.44, r * 0.07);
      break;
    }
    case 'crop':
      cap(ctx, cx, cy, r, -0.55, 0.05, 0.85);
      break;
  }
  ctx.restore();
}

// ------------------------------------------------------------------ brows
function drawBrows(ctx: CanvasRenderingContext2D, f: FaceSpec, cx: number, cy: number, r: number) {
  // Brows, never eyes: each one a filled, tapered arch (thick by the nose, fine at the tail, peak two
  // thirds out), set high on the face. A flat line at mid-face would read as a closed eye.
  const b = f.brows;
  const by = cy - r * 0.15;
  const weight = b.weight ?? 1;
  ctx.save();
  ctx.fillStyle = '#141416';
  ctx.globalAlpha *= 0.88;
  for (const s of [-1, 1] as const) {
    if ((f.hide === 'L' && s === -1) || (f.hide === 'R' && s === 1)) continue;
    const xi = cx + s * r * 0.14;
    const xo = cx + s * r * 0.58;
    const yi = by - b.inner * r * 0.2;
    const yo = by - b.outer * r * 0.2;
    const arch = r * 0.075 * (b.arch ?? 1);
    const top: [number, number][] = [];
    const bot: [number, number][] = [];
    for (let k = 0; k <= 16; k++) {
      const u = k / 16;
      const x = xi + (xo - xi) * u;
      const y = yi + (yo - yi) * u - arch * Math.sin(Math.PI * Math.pow(u, 1.6));
      const w = r * weight * (0.095 * (1 - u) + 0.02 * u + 0.01 * Math.sin(Math.PI * u));
      top.push([x, y - w / 2]);
      bot.push([x, y + w / 2]);
    }
    ctx.beginPath();
    ctx.moveTo(top[0][0], top[0][1]);
    for (const p of top.slice(1)) ctx.lineTo(p[0], p[1]);
    for (const p of bot.reverse()) ctx.lineTo(p[0], p[1]);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
