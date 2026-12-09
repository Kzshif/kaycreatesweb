// Archive Noir: the look of The Unaired Games, as numbers.
// Near-black, ash grey and parchment. District colours are the only saturated light.
import castFile from '../../bible/characters/cast.json';

export const FPS = 30;
export const W = 1080;
export const H = 1920;

/** The neutral ground. Nothing on screen is saturated except a district colour. */
export const C = {
  black: '#0C0C0E', // near-black: the dark world
  ash900: '#121215',
  ash800: '#1A1A1E',
  ash700: '#24242A',
  ash600: '#36363D',
  ash500: '#55555D',
  ash400: '#7A7A82',
  ash300: '#A3A2A6',
  parchment: '#E9E1CF', // paper: the figures, the file cards, the record type
  parchmentDim: '#CFC5AE',
  parchmentAged: '#D8CCB0',
  ink: '#18181C', // stamp ink and redaction bars: dark, never red (red belongs to District 2)
  fog: '#17181B',
};

type Colour = { trade: string; name: string; hex: string };
const colours = (castFile as { colours: Record<string, Colour> }).colours;

/** A district's colour ('1'..'12' or 'Capitol'). The Capitol has none: it reads as parchment. */
export const districtHex = (d: string | number): string => {
  const c = colours[String(d)];
  if (!c) throw new Error(`No colour for district ${d}`);
  return c.hex;
};
export const districtName = (d: string | number): string => colours[String(d)].name;
/** A district's trade, as the records give it: 'power', 'textiles'... */
export const districtTrade = (d: string | number): string => colours[String(d)].trade.split(',')[0].trim();

/** Type roles. Every face is OFL-1.1 from @fontsource. Nothing resembles the films' title lettering. */
export const TYPE = {
  title: 'UG Bodoni', // Bodoni Moda: the engraved serif for titles
  record: 'UG Courier', // Courier Prime: the typewriter for records and file cards
  caption: 'UG Atkinson', // Atkinson Hyperlegible: the clean sans for captions
};

/**
 * Where text may sit. YouTube's buttons cover the bottom 20% and the right 15% of a Short; its own
 * title and search icons cover the top strip. Text stays inside this box on every 9:16 frame.
 */
export const SAFE = { left: 64, top: 190, right: Math.round(W * 0.85), bottom: Math.round(H * 0.8) };

export const rgba = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

/** Mix two hex colours: t = 0 gives a, 1 gives b. */
export const mix = (a: string, b: string, t: number): string => {
  const p = parseInt(a.slice(1), 16);
  const q = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
};
