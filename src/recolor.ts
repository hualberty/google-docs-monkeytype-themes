/**
 * Decides which color replaces each color Docs draws with.
 *
 * Docs always draws for a white page with black text. We put every color on a
 * ramp between the theme's two colors, by lightness: black becomes the theme's
 * text, white its background, greys land in between, and colors keep their hue.
 */
import {
  colorDistance,
  contrast,
  ensureContrast,
  fromOklab,
  luminance,
  mixHex,
  oklab,
  parseHex,
  toHex,
} from './color';
import type { Theme } from './theme';

/** WCAG's contrast minimum for body text. */
export const READABLE = 4.5;

export interface Paint {
  /** #rrggbb */
  hex: string;
  alpha: number;
}

/** Parses what a canvas reports for fillStyle: #rrggbb or rgba(r, g, b, a). */
export function parsePaint(style: string): Paint | null {
  if (/^#[0-9a-f]{6}$/i.test(style)) return { hex: style.toLowerCase(), alpha: 1 };
  const m = /^rgba?\((\d+), ?(\d+), ?(\d+)(?:, ?([\d.]+))?\)$/.exec(style);
  if (!m) return null;
  return {
    hex: toHex([Number(m[1]), Number(m[2]), Number(m[3])]),
    alpha: m[4] === undefined ? 1 : Number(m[4]),
  };
}

export function formatPaint({ hex, alpha }: Paint): string {
  return alpha === 1 ? hex : `rgba(${parseHex(hex).join(', ')}, ${alpha})`;
}

const isGrey = (hex: string) => {
  const [r, g, b] = parseHex(hex);
  return r === g && g === b;
};

/** Places a color on the theme's text-to-background ramp, keeping its hue. */
export function onRamp(hex: string, theme: Theme): string {
  const [L, a, b] = oklab(hex);
  const ramp = mixHex(theme.text, theme.bg, Math.min(1, Math.max(0, L)));
  if (isGrey(hex)) return ramp;
  const [rampL, rampA, rampB] = oklab(ramp);
  // The more colorful the original, the less of the theme's own tint it gets.
  const tint = 1 - Math.min(1, Math.hypot(a, b) / 0.1);
  return fromOklab([rampL, a + rampA * tint, b + rampB * tint]);
}

/** Whichever of the theme's two colors reads better on `bg`. */
function readableEnd(bg: string, theme: Theme): string {
  return contrast(theme.text, bg) >= contrast(theme.bg, bg) ? theme.text : theme.bg;
}

/**
 * The contrast we ask for: READABLE, or the theme's own if that is lower. A
 * theme that is low-contrast by design (e.g. strawberry) stays that way; asking
 * for more would only wash out every other color.
 */
export function wantedContrast(theme: Theme): number {
  return Math.min(READABLE, contrast(theme.text, theme.bg));
}

/** How far (OKLab distance) a fill must be from what's around it to be seen. */
export const VISIBLE = 0.03;

/**
 * `fill`, moved toward `base` until the theme's text is readable on it. If that
 * makes it vanish into `base`, it is shaded the other way, away from the text.
 */
export function readableFill(fill: string, base: string, theme: Theme): string {
  const wanted = Math.min(wantedContrast(theme), contrast(theme.text, base));
  const c = ensureContrast(fill, theme.text, base, wanted);
  if (colorDistance(c, base) >= VISIBLE || colorDistance(fill, base) < VISIBLE) return c;
  const away = luminance(theme.text) > luminance(base) ? '#000000' : '#ffffff';
  return mixHex(base, away, 0.12);
}

/**
 * `hex`, moved toward black or white, whichever contrasts more with `other`,
 * until the two have enough contrast. Null if that isn't possible. This keeps
 * the color, where moving toward the theme's text or page would fade it.
 */
function shadeAway(hex: string, other: string, min: number): string | null {
  const end = contrast('#000000', other) >= contrast('#ffffff', other) ? '#000000' : '#ffffff';
  const c = ensureContrast(hex, other, end, min);
  return contrast(c, other) >= min ? c : null;
}

/** Whichever keeps more of the original color, whatever its brightness. */
function truest(original: string, a: string, b: string | null): string {
  const [, oa, ob] = oklab(original);
  const drift = (hex: string) => {
    const [, ca, cb] = oklab(hex);
    return Math.hypot(ca - oa, cb - ob);
  };
  return b !== null && drift(b) < drift(a) ? b : a;
}

/**
 * Whether a highlight stands out from the page: as far from it (OKLab distance)
 * as the original was from white, up to a limit, and brighter or darker, or
 * clearly another hue. Distance alone isn't enough: near black it overstates
 * what the eye sees.
 */
export function standsOut(fill: string, hex: string, page: string): boolean {
  const original = colorDistance(hex, '#ffffff');
  if (colorDistance(fill, page) < Math.min(0.1, original)) return false;
  const [, a, b] = oklab(fill);
  const [, pageA, pageB] = oklab(page);
  return (
    contrast(fill, page) >= (original < 0.1 ? 1.15 : 1.25) ||
    Math.hypot(a - pageA, b - pageB) >= 0.1
  );
}

/**
 * Bright highlights map close to the page's color, and on a black page that
 * hides them. Brings back some of the original color until the highlight
 * shows, as long as the theme's text stays readable on it.
 */
function keepVisible(mapped: string, hex: string, theme: Theme): string {
  let best = mapped;
  for (let i = 0; i <= 20; i++) {
    const c = mixHex(mapped, hex, i / 20);
    if (contrast(c, theme.text) < wantedContrast(theme)) break;
    best = c;
    if (standsOut(c, hex, theme.bg)) break;
  }
  return best;
}

/**
 * A color text sits on: the page, a highlight, a shaded cell. A color that
 * already suits the theme's text is kept. Otherwise it goes on the ramp, and
 * is moved, if needed, until one of the theme's colors can be read on it.
 */
export function mapBackground(hex: string, theme: Theme): string {
  const wanted = wantedContrast(theme);
  if (!isGrey(hex) && contrast(hex, theme.text) >= wanted) return hex;
  const mapped = onRamp(hex, theme);
  if (readableEnd(mapped, theme) === theme.bg) {
    return ensureContrast(mapped, theme.bg, theme.text, wanted);
  }
  const fill = readableFill(mapped, theme.bg, theme);
  if (isGrey(hex)) return fill;
  if (contrast(mapped, theme.text) >= wanted) return keepVisible(fill, hex, theme);
  return truest(hex, fill, shadeAway(hex, theme.text, wanted));
}

/**
 * Text and lines. `from` is what Docs drew underneath, `to` what we drew there
 * instead. Text is readable if it reaches `wantedContrast`, or the original's
 * own contrast if that was lower, so text that was faint or hidden (white on
 * white) stays that way. A color that is still readable is kept, greys always
 * follow the theme, and a grey that has to be adjusted gets its original
 * contrast back if possible.
 */
export function mapInk(hex: string, from: string, to: string, theme: Theme): string {
  const wanted = wantedContrast(theme);
  const original = contrast(hex, from);
  const readable = (c: string) => contrast(c, to) >= Math.min(wanted, original);
  if (!isGrey(hex) && readable(hex)) return hex;
  const mapped = onRamp(hex, theme);
  if (readable(mapped)) return mapped;
  const end = readableEnd(to, theme);
  if (isGrey(hex)) return ensureContrast(mapped, to, end, original);
  return truest(hex, ensureContrast(mapped, to, end, wanted), shadeAway(hex, to, wanted));
}

/** The blue Docs paints selected text on, at half strength. */
const SELECTION = '#4e8ff8';
const SELECTION_MIN_ALPHA = 0.25;

/**
 * A see-through overlay, such as the selection or a comment's highlight. The
 * selection takes the theme's accent, lighter if text would be hard to read on
 * it. Other colors already show on any page, so only greys are mapped.
 */
export function mapOverlay(paint: Paint, theme: Theme): Paint {
  if (paint.hex === SELECTION) {
    const readable = (alpha: number) =>
      contrast(theme.text, mixHex(theme.bg, theme.main, alpha)) >= READABLE;
    let alpha = paint.alpha;
    while (alpha > SELECTION_MIN_ALPHA && !readable(alpha)) alpha -= 0.05;
    return { hex: theme.main, alpha: Number(alpha.toFixed(2)) };
  }
  return { hex: isGrey(paint.hex) ? onRamp(paint.hex, theme) : paint.hex, alpha: paint.alpha };
}
