import { describe, expect, it } from 'vitest';
import { colorDistance, contrast } from '../src/color';
import { ACCENT_CONTRAST, interfaceCss, toRoles } from '../src/interface';
import { VISIBLE, wantedContrast } from '../src/recolor';
import { THEMES } from '../src/themes.generated';

describe.each(Object.entries(THEMES))('%s', (_id, theme) => {
  const roles = toRoles(theme) as Record<string, string>;
  const wanted = wantedContrast(theme);

  it('keeps the page and text in the theme colors', () => {
    expect(roles.surface).toBe(theme.bg);
    expect(roles['on-surface']).toBe(theme.text);
  });

  it('has readable labels and accents', () => {
    for (const on of ['surface', 'surface-container-low']) {
      // The theme's own text is the most we can offer on a panel.
      const best = contrast(theme.text, roles[on]!);
      const at = (role: string) => contrast(roles[role]!, roles[on]!);
      expect(at('on-surface-variant')).toBeGreaterThanOrEqual(Math.min(wanted, best) - 0.01);
      expect(at('primary')).toBeGreaterThanOrEqual(Math.min(ACCENT_CONTRAST, wanted, best) - 0.01);
    }
    expect(contrast(roles['on-primary']!, roles.primary!)).toBeGreaterThanOrEqual(
      Math.min(ACCENT_CONTRAST, wanted) - 0.01,
    );
  });

  it('shows what is selected', () => {
    expect(
      colorDistance(roles['primary-container']!, roles['surface-container-low']!),
    ).toBeGreaterThanOrEqual(VISIBLE);
    const wanted = Math.min(wantedContrast(theme), contrast(theme.text, roles['surface-container-low']!));
    expect(contrast(theme.text, roles['primary-container']!)).toBeGreaterThanOrEqual(wanted * 0.8);
  });
});

it('sets every color in both forms Docs reads', () => {
  const css = interfaceCss(THEMES.serika_dark!, { specialCursor: true, whiteImages: false });
  expect(css).toContain('--gm3-sys-color-surface: #323437 !important;');
  expect(css).toContain('--gm3-sys-color-surface-rgb: 50,52,55 !important;');
  expect(css).not.toContain('undefined');
});

it('animates the cursor only on themes that do, and only when asked', () => {
  const css = (id: string, specialCursor: boolean) =>
    interfaceCss(THEMES[id]!, { specialCursor, whiteImages: false });
  expect(Object.keys(THEMES).filter((id) => THEMES[id]!.caretAnimation).sort()).toEqual([
    'aurora', 'fire', 'grape', 'phantom', 'rgb', 'trance',
  ]);
  expect(css('fire', true)).toContain('0% { border-color: #b31313; }');
  expect(css('rgb', true)).toContain('animation: mt-themes-caret 5s');
  expect(Object.keys(THEMES).filter((id) => THEMES[id]!.caretSquiggle)).toEqual(['chaos_theory']);
  expect(css('chaos_theory', true)).toContain('data:image/svg');
  expect(css('chaos_theory', false)).not.toContain('data:image/svg');
  expect(css('fire', false)).not.toContain('@keyframes');
  expect(css('serika_dark', true)).not.toContain('@keyframes');
});
