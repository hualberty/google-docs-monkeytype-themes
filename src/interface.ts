/**
 * Colors for everything around the document: menus, toolbar, sidebar, comments
 * and dialogs. Docs' CSS reads its colors from --gm3-sys-color-* variables,
 * Google's design system, and mostly leaves them unset, so we set them.
 */
import { colorDistance, contrast, ensureContrast, mixHex, parseHex } from './color';
import { PAGELESS, PAPER_VAR, TILE_CLASS } from './messages';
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
function iconFilters(t: Theme): string {
  const filter = (id: string, color: string) =>
    `<filter id="${id}" color-interpolation-filters="sRGB"><feFlood flood-color="${color}"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
  return filter(ICON_FILTER, interfaceColors(t).dim) + filter(`${ICON_FILTER}-on`, t.text);
}

const WHITE_FILTER = 'mt-themes-white';

const PREVIEW_FILTER = 'mt-themes-preview';
/** How much of a preview's color to keep, beyond light and dark. */
const PREVIEW_CHROMA = 0.75;

/**
 * Document previews on the Docs homepage are finished pictures, so the hook
 * can't recolor them. This filter turns their white into the page color and
 * their black into the text color. It can't tell photos from text: on dark
 * themes, photos in previews look like negatives.
 */
function previewFilter(t: Theme): string {
  const luma = [0.2126, 0.7152, 0.0722];
  const bg = parseHex(t.bg);
  const rows = parseHex(t.text).map((ink, c) => {
    const text = ink / 255;
    const range = bg[c]! / 255 - text - PREVIEW_CHROMA;
    const row = luma.map((l, i) => l * range + (i === c ? PREVIEW_CHROMA : 0));
    return [...row, 0, text].map((n) => Number(n.toFixed(4))).join(' ');
  });
  return `<filter id="${PREVIEW_FILTER}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix values="${rows.join(' ')} 0 0 0 1 0"/></filter>`;
}

/** Recent documents, and the "new document" tile and templates. */
export const homePreviewsCss = `.docs-homescreen-grid-item-thumbnail,
.docs-homescreen-templates-templateview-preview img { filter: url(#${PREVIEW_FILTER}); }`;

/** The SVG filters that the CSS refers to. */
export function svgFilters(t: Theme): string {
  // White behind an image that Docs draws as SVG (see PAPER_RECT in hook.ts).
  const white = `<filter id="${WHITE_FILTER}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feFlood flood-color="#ffffff"/><feComposite in="SourceGraphic" operator="over"/></filter>`;
  return iconFilters(t) + previewFilter(t) + white;
}

/** Your own cursor only: other people's keep their colors. */
const CARET = '#kix-current-user-cursor-caret';

export type CursorSpeed = 'off' | 'slow' | 'medium' | 'fast';
/** Milliseconds per move: Monkeytype's "smooth caret" speeds. */
const CURSOR_MS = { slow: 150, medium: 100, fast: 85 };

/**
 * Lets the cursor glide instead of jump. Docs moves it by changing `transform`
 * on the element around it. Scrolling moves a container, so it doesn't trail then.
 */
export function smoothCursorCss(speed: CursorSpeed): string {
  if (speed === 'off') return '';
  return `@media (prefers-reduced-motion: no-preference) {
  .kix-cursor:has(> ${CARET}) { transition: transform ${CURSOR_MS[speed]}ms ease-out !important; }
}`;
}

function caretCss(t: Theme, special: boolean): string {
  const still = `${CARET} { border-color: ${t.caret} !important; }`;
  if (special && t.caretSquiggle) {
    // Monkeytype uses a detailed picture, which is a faint smudge at the size of
    // normal document text. This keeps its color and zigzag, with thicker lines.
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 6 17" preserveAspectRatio="none"><path d="M3 0V5H1V8H5V11H3V17" fill="none" stroke="${t.main}" stroke-width="2"/></svg>`;
    return `${CARET} { border-color: transparent !important; }
${CARET}::after {
  content: ''; position: absolute; top: 0; bottom: 0; left: -4px; width: 6px;
  background: url("data:image/svg+xml,${encodeURIComponent(svg)}") center / 100% 100% no-repeat;
}`;
  }
  if (!special || !t.caretAnimation) return still;
  const steps = t.caretAnimation.steps.map(([at, hex]) => `${at}% { border-color: ${hex}; }`);
  // `!important` beats animations, so the still color can't apply alongside.
  // Docs' own blinking runs on the parent element, so it goes on as usual.
  return `
@media (prefers-reduced-motion: reduce) { ${still} }
@media (prefers-reduced-motion: no-preference) {
  ${CARET} { animation: mt-themes-caret ${t.caretAnimation.seconds}s linear infinite; }
}
@keyframes mt-themes-caret { ${steps.join(' ')} }`;
}

export interface InterfaceOptions {
  specialCursor: boolean;
  whiteImages: boolean;
}

export function interfaceCss(t: Theme, options: InterfaceOptions): string {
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
${PAGELESS} { background-color: var(${PAPER_VAR}, ${t.bg}) !important; }
/* Menus share the page's color, so give them an edge. */
.goog-menu { outline: 1px solid ${roles['outline-variant']}; }
${caretCss(t, options.specialCursor)}
/* The selected tab's comment count sits on a bubble in the on-primary color. */
.chapter-item-label-and-buttons-container-selected .chapterDocoIndicatorViewText {
  color: ${roles.primary} !important;
}
/* Other people's name tags are filled with their colors, chosen for white text. */
.kix-cursor-name { color: #ffffff !important; }
${options.whiteImages ? `.kix-page-paginated .${TILE_CLASS} svg image { filter: url(#${WHITE_FILTER}); }\n` : ''}`;
}
