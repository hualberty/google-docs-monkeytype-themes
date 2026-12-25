/** Small color helpers, from Lichess Themes. Colors are #rrggbb strings. */

type Triple = [number, number, number];

export function parseHex(hex: string): Triple {
  const n = parseInt(hex.slice(1, 7), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

export function toHex([r, g, b]: Triple): string {
  return '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
}

/** Mix `a` with `t` (0–1) of `b`, in sRGB. */
export function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  return toHex([r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t]);
}

const toLinear = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (c: number) =>
  255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * `fg` if it reaches `min` contrast against `bg` (or every one of them);
 * otherwise `fg` mixed toward `toward` just far enough to reach it (or `toward`
 * itself if nothing does).
 */
export function ensureContrast(
  fg: string,
  bg: string | string[],
  toward: string,
  min: number,
): string {
  const bgs = [bg].flat();
  for (let i = 0; i < 20; i++) {
    const c = mixHex(fg, toward, i / 20);
    if (bgs.every((b) => contrast(c, b) >= min)) return c;
  }
  return toward;
}

/** OKLab coordinates (Björn Ottosson's formulas). */
export function oklab(hex: string): Triple {
  const [r, g, b] = parseHex(hex).map(toLinear) as Triple;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Inverse of `oklab`. Colors a screen can't show lose colorfulness, not hue. */
export function fromOklab([L, a, b]: Triple): string {
  const linear = (k: number): Triple => {
    const l = (L + 0.3963377774 * a * k + 0.2158037573 * b * k) ** 3;
    const m = (L - 0.1055613458 * a * k - 0.0638541728 * b * k) ** 3;
    const s = (L - 0.0894841775 * a * k - 1.291485548 * b * k) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
  };
  const fits = (k: number) => linear(k).every((c) => c >= -1e-4 && c <= 1.0001);
  let k = 1;
  if (!fits(1)) {
    let lo = 0;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + k) / 2;
      if (fits(mid)) lo = mid;
      else k = mid;
    }
    k = lo;
  }
  return toHex(linear(k).map((c) => fromLinear(Math.min(1, Math.max(0, c)))) as Triple);
}

/** Perceptual difference between two colors (distance in OKLab; 0 = same). */
export function colorDistance(a: string, b: string): number {
  const [l1, a1, b1] = oklab(a);
  const [l2, a2, b2] = oklab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}
