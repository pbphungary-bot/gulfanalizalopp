import type { TeeColor } from './courses';

/** Display colours for tee boxes. Pure, so the contrast rule can be checked. */
export const TEE_HEX: Record<TeeColor, string> = {
  black: '#111111', gold: '#D4A017', white: '#F4F4F4', yellow: '#F2D21B', blue: '#2F6FE0',
  green: '#2E9E50', red: '#E04848', orange: '#F08A24', other: '#8A96A0',
};

const lum = (hex: string) => {
  const ch = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/**
 * Pill colours for a tee. Text is black or white, whichever reads better. When the tee colour
 * would blend into the surface behind it (black on a dark card, white on a light one), an outline
 * of the opposite tone is added so the colour still shows.
 */
export function teeStyle(color: TeeColor, surface: string): { bg: string; fg: string; outline: string | null } {
  const bg = TEE_HEX[color] ?? TEE_HEX.other;
  const fg = contrast(bg, '#000000') >= contrast(bg, '#FFFFFF') ? '#000000' : '#FFFFFF';
  const outline = contrast(bg, surface) < 2 ? (lum(surface) < 0.4 ? '#C9D3DB' : '#1A242C') : null;
  return { bg, fg, outline };
}
