import { expect, it } from 'vitest';
import { contrast } from '../src/color';
import { hasPageLines, hasTitleEffect, pageLinesCss, titleCss } from '../src/effects';
import { panelColor } from '../src/interface';
import { THEMES } from '../src/themes.generated';

const ids = Object.keys(THEMES);
const withTitle = ids.filter((id) => hasTitleEffect(id, THEMES[id]!));

it('has effects on the expected themes only', () => {
  expect(withTitle.sort()).toEqual([
    'cheesecake', 'incognito', 'phantom', 'rainbow_trail', 'rgb', 'sewing_tin_light', 'shadow', 'suisei',
  ]);
  expect(ids.filter(hasPageLines)).toEqual(['dark_note']);
  expect(titleCss('serika_dark', THEMES.serika_dark!)).toBe('');
  expect(pageLinesCss('serika_dark')).toBe('');
});

// Phantom only adds a glow, and shadow darkens a few letters at a time on purpose.
it.each(withTitle.filter((id) => id !== 'phantom' && id !== 'shadow'))('%s: every title color is readable', (id) => {
  const t = THEMES[id]!;
  const colors = titleCss(id, t).match(/#[0-9a-f]{6}/g)!;
  expect(colors.length).toBeGreaterThan(1);
  for (const c of colors) {
    expect(contrast(c, t.bg)).toBeGreaterThanOrEqual(2.99);
    expect(contrast(c, panelColor(t))).toBeGreaterThanOrEqual(2.99);
  }
});
