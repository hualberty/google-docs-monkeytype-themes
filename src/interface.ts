/**
 * Colors for everything around the document: menus, toolbar, sidebar, comments
 * and dialogs. Docs' CSS reads its colors from --gm3-sys-color-* variables,
 * Google's design system, and mostly leaves them unset, so we set them.
 */
import { colorDistance, contrast, ensureContrast, mixHex, parseHex } from './color';
import { READABLE, readableFill, VISIBLE, wantedContrast } from './recolor';
import type { Theme } from './theme';

/**
 * How far (OKLab distance) panels must stay from the page color to be visible
 * next to it. Themes that start closer keep their own value.
 */
const PANEL_MIN_SEPARATION = 0.03;

/**
 * Minimum for accent colors (links, buttons, the current heading). WCAG's bar
 * for large text and controls: more would turn a yellow accent on a light theme
 * into a murky brown. (Same as Lichess Themes.)
 */
export const ACCENT_CONTRAST = 3;

/**
 * The color around the page: the theme's `subAlt`, unless text is readable on
 * the page but not on subAlt. Then it moves toward the page color until text is
 * readable, stopping before the two blend. (Same rule as Lichess Themes.)
 */
export function panelColor(t: Theme): string {
  if (contrast(t.text, t.bg) < READABLE) return t.subAlt;
  const floor = Math.min(PANEL_MIN_SEPARATION, colorDistance(t.subAlt, t.bg));
  let panel = t.subAlt;
  for (let i = 0; i <= 20; i++) {
    const c = mixHex(t.subAlt, t.bg, i / 20);
    if (colorDistance(c, t.bg) < floor) break;
    panel = c;
    if (contrast(t.text, c) >= READABLE) break;
  }
  return panel;
}

export function interfaceColors(t: Theme) {
  const panel = panelColor(t);
  const raised = (amount: number) => mixHex(panel, t.text, amount);
  const surfaces = [t.bg, panel, raised(0.06)];
  // Minimums apply to how we use a color, and never go past the theme's text.
  const onSurfaces = (c: string, min: number) => ensureContrast(c, surfaces, t.text, min);
  /** The theme's text or page color, whichever reads better on `c`. */
  const on = (c: string) => (contrast(t.bg, c) >= contrast(t.text, c) ? t.bg : t.text);
  /**
   * A soft fill of `c`, for selected items. The theme's text goes on it. If the
   * two colors are too alike to see, the panel is made darker or lighter instead.
   */
  const soft = (c: string) => {
    const fill = readableFill(mixHex(panel, c, 0.28), panel, t);
    if (colorDistance(fill, panel) >= VISIBLE) return fill;
    const wanted = Math.min(wantedContrast(t), contrast(t.text, panel));
    const shades = [0.04, 0.08, 0.12, 0.16, 0.2, 0.3]
      .flatMap((amount) => [t.text, '#000000', '#ffffff'].map((to) => mixHex(panel, to, amount)))
      .filter((s) => colorDistance(s, panel) >= VISIBLE);
    return shades.find((s) => contrast(t.text, s) >= wanted) ?? shades[0] ?? fill;
  };

  const dim = onSurfaces(mixHex(t.text, t.sub, 0.5), wantedContrast(t));
  const accent = onSurfaces(t.main, Math.min(ACCENT_CONTRAST, wantedContrast(t)));
  const error = onSurfaces(t.error, Math.min(ACCENT_CONTRAST, wantedContrast(t)));
  return { panel, raised, dim, accent, error, on, soft };
}

/** Google's color roles, without their --gm3-sys-color- prefix. */
export function toRoles(t: Theme): Record<string, string> {
  const { panel, raised, dim, accent, error, on, soft } = interfaceColors(t);
  const accentRoles = (name: string, color: string) => ({
    [name]: color,
    [`on-${name}`]: on(color),
    [`${name}-container`]: soft(color),
    [`on-${name}-container`]: t.text,
  });
  const fixedRoles = (name: string, color: string) => ({
    [`${name}-fixed`]: soft(color),
    [`${name}-fixed-dim`]: soft(color),
    [`on-${name}-fixed`]: t.text,
    [`on-${name}-fixed-variant`]: t.text,
  });
  return {
    background: t.bg,
    'on-background': t.text,
    surface: t.bg,
    'surface-bright': t.bg,
    'surface-container-lowest': t.bg,
    'surface-container-low': panel,
    'surface-container': raised(0.06),
    'surface-container-high': raised(0.1),
    'surface-container-highest': raised(0.15),
    'surface-dim': raised(0.08),
    'surface-variant': raised(0.12),
    'surface-tint': accent,
    'on-surface': t.text,
    'on-surface-variant': dim,
    outline: ensureContrast(t.sub, [t.bg, panel], t.text, 2),
    'outline-variant': raised(0.2),
    ...accentRoles('primary', accent),
    ...accentRoles('secondary', accent),
    ...accentRoles('tertiary', accent),
    ...accentRoles('error', error),
    ...fixedRoles('primary', accent),
    ...fixedRoles('secondary', accent),
    ...fixedRoles('tertiary', accent),
    'inverse-surface': t.text,
    'inverse-on-surface': t.bg,
    'inverse-primary': ensureContrast(t.main, t.text, t.bg, wantedContrast(t)),
  };
}

const ICON_FILTER = 'mt-themes-icon';

/**
 * Icons are grey pictures, so CSS colors can't reach them. This filter keeps an
 * icon's shape and paints it in one color.
 */
export function iconFilters(t: Theme): string {
  const filter = (id: string, color: string) =>
    `<filter id="${id}" color-interpolation-filters="sRGB"><feFlood flood-color="${color}"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
  return filter(ICON_FILTER, interfaceColors(t).dim) + filter(`${ICON_FILTER}-on`, t.text);
}

export function interfaceCss(t: Theme): string {
  const roles = toRoles(t);
  const vars = Object.entries(roles).flatMap(([role, hex]) => [
    `--gm3-sys-color-${role}: ${hex} !important;`,
    // Docs also reads each color as "r,g,b", to make see-through versions.
    `--gm3-sys-color-${role}-rgb: ${parseHex(hex).join(',')} !important;`,
  ]);
  return `
:root { scrollbar-color: ${roles.outline} transparent; }
:root, body { ${vars.join(' ')} }
.docs-icon-img:not(.docs-icon-masked-image) { filter: url(#${ICON_FILTER}) !important; }
.goog-toolbar-button-checked .docs-icon-img:not(.docs-icon-masked-image) {
  filter: url(#${ICON_FILTER}-on) !important;
}
/* Menus share the page's color, so give them an edge. */
.goog-menu { outline: 1px solid ${roles['outline-variant']}; }
/* Only your own cursor: other people's keep their colors. */
#kix-current-user-cursor-caret { border-color: ${t.caret} !important; }
/* Their name tags are filled with those colors, chosen for white text. */
.kix-cursor-name { color: #ffffff !important; }
`;
}
