// Real text measurement, so type is fitted to its box instead of guessed from a character count.
// It measures with the loaded faces: everything inside <Type> renders only after they are in, so
// the numbers are the same on every render. Kerning is included (the canvas applies it); CSS
// letter-spacing is added after every character, as Chrome lays it out.

type Face = { family: string; weight?: number | string; style?: 'normal' | 'italic' };

let ctx: CanvasRenderingContext2D | null = null;
const cache = new Map<string, number>();

/** Width in px of `text` set at `size` px, with `spacing` px of letter-spacing. */
export const textWidth = (text: string, face: Face, size: number, spacing = 0): number => {
  const key = `${face.style ?? 'normal'}|${face.weight ?? 400}|${face.family}|${text}`;
  let at100 = cache.get(key);
  if (at100 === undefined) {
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) throw new Error('measure: no 2D canvas');
    ctx.font = `${face.style ?? 'normal'} ${face.weight ?? 400} 100px "${face.family}"`;
    if (!document.fonts.check(ctx.font, text)) throw new Error(`measure: face not loaded for ${ctx.font}`);
    at100 = ctx.measureText(text).width;
    cache.set(key, at100);
  }
  return (at100 * size) / 100 + spacing * [...text].length;
};

/**
 * The largest size (whole px, at most `max`) at which every line fits `width`.
 * `spacingEm` is letter-spacing as a fraction of the size, as the type is set.
 */
export const fitSize = (lines: string[], face: Face, width: number, max: number, spacingEm = 0): number => {
  const widest = Math.max(...lines.map((l) => textWidth(l, face, 100, 100 * spacingEm)));
  return Math.max(1, Math.min(max, Math.floor((width * 100) / widest)));
};
