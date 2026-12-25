/**
 * The fallback: an SVG duotone filter over the finished canvas. Simple, but it
 * can't tell text from images, so images and colored text lose their colors.
 */
import { parseHex } from './color';
import { TILE_CLASS } from './hook';
import type { Theme } from './theme';

const FILTER_ID = 'mt-themes-duotone';

export function filterSvg(theme: Theme): string {
  const text = parseHex(theme.text);
  const bg = parseHex(theme.bg);
  const row = '0.2126 0.7152 0.0722 0 0';
  const channel = (name: string, i: 0 | 1 | 2) =>
    `<feFunc${name} type="table" tableValues="${text[i] / 255} ${bg[i] / 255}"/>`;
  return `<filter id="${FILTER_ID}" color-interpolation-filters="sRGB">
<feColorMatrix values="${row} ${row} ${row} 0 0 0 1 0"/>
<feComponentTransfer>${channel('R', 0)}${channel('G', 1)}${channel('B', 2)}</feComponentTransfer>
</filter>`;
}

export const FILTER_CSS = `canvas.${TILE_CLASS} { filter: url(#${FILTER_ID}); }`;
