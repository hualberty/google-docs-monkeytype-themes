import { describe, expect, it } from 'vitest';
import { contrast, fromOklab, oklab } from '../src/color';
import { formatPaint, mapBackground, mapInk, mapOverlay, onRamp, parsePaint, READABLE } from '../src/recolor';
import { THEMES } from '../src/theme';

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

  it('never makes text unreadable on any background', () => {
    for (const fill of FILLS) {
      const to = mapBackground(fill, theme);
      const best = Math.max(contrast(theme.text, to), contrast(theme.bg, to));
      for (const ink of COLORS) {
        const wanted = Math.min(READABLE, contrast(ink, fill), best);
        const got = contrast(mapInk(ink, fill, to, theme), to);
        expect(got, `${ink} on ${fill}`).toBeGreaterThanOrEqual(wanted - 0.01);
      }
    }
  });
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
  it('keeps the color of see-through overlays', () => {
    expect(mapOverlay('#4e8ff8', dark)).toBe('#4e8ff8');
  });
});
