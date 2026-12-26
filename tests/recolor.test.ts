import { describe, expect, it } from 'vitest';
import { colorDistance, contrast, fromOklab, mixHex, oklab } from '../src/color';
import { formatPaint, mapBackground, mapInk, mapOverlay, onRamp, parsePaint, wantedContrast } from '../src/recolor';
import { THEMES } from '../src/themes.generated';

const dark = THEMES.serika_dark!;
const WHITE = '#ffffff';
const COLORS = ['#000000', '#ff0000', '#ff9900', '#38761d', '#0000ff', '#9900ff', '#666666', '#cccccc', '#1155cc', '#ffff00', WHITE];
const FILLS = [WHITE, '#d9d9d9', '#ffff00', '#00ff00', '#00ffff', '#000000', '#fff2cc', '#1c4587', '#777777', '#ff0000'];

describe('oklab', () => {
  it('round-trips', () => {
    for (const c of COLORS) expect(fromOklab(oklab(c))).toBe(c);
  });
});

describe('parsePaint', () => {
  it('reads what a canvas reports', () => {
    expect(parsePaint('#ff0000')).toEqual({ hex: '#ff0000', alpha: 1 });
    expect(parsePaint('rgba(78, 143, 248, 0.5)')).toEqual({ hex: '#4e8ff8', alpha: 0.5 });
    expect(parsePaint('color(display-p3 1 0 0)')).toBeNull();
  });
  it('writes it back', () => {
    expect(formatPaint({ hex: '#4e8ff8', alpha: 0.5 })).toBe('rgba(78, 143, 248, 0.5)');
  });
});

describe.each(Object.entries(THEMES))('%s', (_id, theme) => {
  it('gives the page and plain text exactly the theme colors', () => {
    expect(mapBackground(WHITE, theme)).toBe(theme.bg);
    expect(mapInk('#000000', WHITE, theme.bg, theme)).toBe(theme.text);
    expect(onRamp(WHITE, theme)).toBe(theme.bg);
  });

  it('keeps white-on-white text hidden', () => {
    expect(mapInk(WHITE, WHITE, theme.bg, theme)).toBe(theme.bg);
  });

  it('selects text in the accent color, still readable', () => {
    const { hex, alpha } = mapOverlay({ hex: '#4e8ff8', alpha: 0.5 }, theme);
    expect(hex).toBe(theme.main);
    const under = mixHex(theme.bg, hex, alpha);
    const ink = mapInk('#000000', '#a6c7fb', under, theme);
    expect(contrast(ink, under)).toBeGreaterThanOrEqual(Math.min(3, contrast(theme.text, theme.bg)) * 0.75);
  });

  it('never makes text unreadable on any background', () => {
    for (const fill of FILLS) {
      const to = mapBackground(fill, theme);
      const best = Math.max(contrast(theme.text, to), contrast(theme.bg, to));
      for (const ink of COLORS) {
        const wanted = Math.min(wantedContrast(theme), contrast(ink, fill), best);
        const got = contrast(mapInk(ink, fill, to, theme), to);
        expect(got, `${ink} on ${fill}`).toBeGreaterThanOrEqual(wanted - 0.01);
      }
    }
  });
});

it('keeps low-contrast themes colorful and shaded cells visible', () => {
  const pink = THEMES.strawberry!;
  expect(mapInk('#0000ff', WHITE, pink.bg, pink)).toBe('#0000ff');
  // Colors that must change get darker instead of fading to white or pink.
  const hue = (hex: string) => {
    const [, a, b] = oklab(hex);
    return Math.atan2(b, a);
  };
  for (const c of ['#ff0000', '#ff9900', '#38761d', '#9900ff']) {
    expect(Math.abs(hue(mapInk(c, WHITE, pink.bg, pink)) - hue(c)), c).toBeLessThan(0.15);
  }
  for (const c of ['#ffff00', '#00ff00', '#00ffff']) {
    expect(Math.abs(hue(mapBackground(c, pink)) - hue(c)), c).toBeLessThan(0.3);
  }
  expect(colorDistance(mapBackground('#d9d9d9', pink), pink.bg)).toBeGreaterThan(0.03);
});

it('keeps highlights visible on a black page', () => {
  const { matrix } = THEMES;
  for (const c of ['#ffff00', '#00ff00', '#00ffff', '#ff9900']) {
    expect(contrast(mapBackground(c, matrix!), matrix!.bg), c).toBeGreaterThanOrEqual(1.25);
  }
});

describe('on a dark theme', () => {
  it('keeps colors that already work', () => {
    expect(mapInk('#ff9900', WHITE, dark.bg, dark)).toBe('#ff9900');
    expect(mapBackground('#1c4587', dark)).toBe('#1c4587');
  });
  it('shows white text on a dark cell in the theme text color', () => {
    expect(mapInk(WHITE, '#1c4587', '#1c4587', dark)).toBe(dark.text);
  });
  it('lightens blue text but keeps it blue', () => {
    const [, a, b] = oklab(mapInk('#0000ff', WHITE, dark.bg, dark));
    expect(b).toBeLessThan(-0.05);
    expect(Math.abs(a)).toBeLessThan(0.05);
  });
  it("keeps a comment highlight's color", () => {
    const comment = { hex: '#fcbc03', alpha: 0.2 };
    expect(mapOverlay(comment, dark)).toEqual(comment);
  });
});
