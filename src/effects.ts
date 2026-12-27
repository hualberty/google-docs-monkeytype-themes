/**
 * Extras that a few Monkeytype themes add in their own CSS files (GPL-3.0), and
 * that have a matching place in Docs. Copied by hand, since each one is different.
 */
import { ensureContrast } from './color';
import { ACCENT_CONTRAST, panelColor } from './interface';
import { wantedContrast } from './recolor';
import type { Theme } from './theme';

type Steps = [percent: number, color: string][];

/** What a theme does to Monkeytype's logo. We do it to the document's title. */
type TitleEffect =
  | { kind: 'cycle'; seconds: number; steps: Steps }
  | { kind: 'gradient'; angle: number; steps: Steps; slideSeconds?: number }
  | { kind: 'shadow'; seconds: number; color: string }
  | { kind: 'glow'; seconds: number; from: string; to: string };

const even = (colors: string[]): Steps =>
  colors.map((c, i) => [Math.round((i / (colors.length - 1)) * 1000) / 10, c]);

function titleEffect(id: string, t: Theme): TitleEffect | null {
  switch (id) {
    case 'rgb':
      return t.caretAnimation ? { kind: 'cycle', ...t.caretAnimation } : null;
    case 'cheesecake':
      return {
        kind: 'cycle',
        seconds: 10,
        steps: [
          [0, '#ff0090'], [10, '#c11384'], [20, '#832678'], [30, '#44396c'], [40, '#064c60'],
          [50, '#064c60'], [65, '#44396c'], [75, '#832678'], [85, '#c11384'], [100, '#ff0090'],
        ],
      };
    case 'rainbow_trail':
      return {
        kind: 'gradient',
        angle: 90,
        slideSeconds: 30,
        steps: even([
          '#60b6ce', '#7ce3e1', '#b2e259', '#f6ee75', '#f5b83d', '#f49a98', '#ed7abd', '#dea2fa', '#a966f5',
        ]),
      };
    case 'suisei':
      return { kind: 'gradient', angle: 120, steps: [[0, t.main], [100, t.sub]] };
    case 'incognito':
      return { kind: 'gradient', angle: 90, steps: [[64, t.text], [64, t.main]] };
    case 'sewing_tin_light':
      return {
        kind: 'gradient',
        angle: 180,
        steps: [
          [25, '#2d2076'], [25, '#2e3395'], [50, '#2e3395'], [50, '#3049ba'], [75, '#3049ba'], [75, '#385eca'],
        ],
      };
    case 'shadow':
      // Monkeytype fades letters to black instead. This is our own take on it.
      return { kind: 'shadow', seconds: 6, color: '#333333' };
    case 'phantom':
      return {
        kind: 'glow',
        seconds: 3,
        from: '0 0 5px #7aa2f7, 0 0 10px #bb9af7',
        to: '0 0 8px #7dcfff, 0 0 15px #bb9af7',
      };
    default:
      return null;
  }
}

export const hasTitleEffect = (id: string, t: Theme) => titleEffect(id, t) !== null;
export const hasPageLines = (id: string) => id === 'dark_note';

/**
 * The title as shown. While it is being renamed, Docs shows a plain input box
 * instead, which keeps the normal text color.
 */
const TITLE = '.docs-title-input-label-inner';

export function titleCss(id: string, t: Theme): string {
  const effect = titleEffect(id, t);
  if (!effect) return '';
  // Same minimum as other accents: rainbow trail's pastels vanish on its light page.
  const min = Math.min(ACCENT_CONTRAST, wantedContrast(t));
  const readable = (c: string) => ensureContrast(c, [t.bg, panelColor(t)], t.text, min);
  const animate = (name: string, timing: string, frames: string) => `
@media (prefers-reduced-motion: no-preference) { ${TITLE} { animation: ${name} ${timing} infinite; } }
@keyframes ${name} { ${frames} }`;

  if (effect.kind === 'cycle') {
    const frames = effect.steps.map(([at, c]) => `${at}% { color: ${readable(c)}; }`).join(' ');
    return animate('mt-themes-title', `${effect.seconds}s linear`, frames);
  }
  if (effect.kind === 'glow') {
    return `${TITLE} { text-shadow: ${effect.from}; }${animate(
      'mt-themes-title',
      `${effect.seconds}s alternate`,
      `0%, 100% { text-shadow: ${effect.from}; } 50% { text-shadow: ${effect.to}; }`,
    )}`;
  }
  if (effect.kind === 'shadow') {
    // One dark band in a strip three times as wide as the title. It starts and
    // ends out of sight, so the loop has no jump. It may go below the readable
    // minimum: it only covers a few letters at a time, and keeps moving.
    return `${TITLE} {
  background: linear-gradient(100deg, ${t.text} 40%, ${effect.color} 48% 52%, ${t.text} 60%) 100% 50% / 300% 100%;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}${animate('mt-themes-title', `${effect.seconds}s linear`, '0% { background-position: 100% 50%; } 100% { background-position: 0% 50%; }')}`;
  }
  const stops = effect.steps.map(([at, c]) => `${readable(c)} ${at}%`).join(', ');
  const slide = effect.slideSeconds;
  return `${TITLE} {
  background: linear-gradient(${effect.angle}deg, ${stops}) 0 50% / ${slide ? '500%' : '100%'} 100%;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}${slide ? animate('mt-themes-title', `${slide}s ease-in-out`, '50% { background-position: 100% 50%; }') : ''}`;
}

/**
 * Dark note's notebook: faint lines and a margin line. `lighten` keeps whichever
 * is lighter, the line or the page, so light text covers the lines. The second
 * selector is for pageless mode.
 */
export function pageLinesCss(id: string): string {
  if (!hasPageLines(id)) return '';
  return `@media screen { .kix-page-paginated::after, .docs-body-pageless .kix-rotatingtilemanager::after {
  content: ''; position: absolute; inset: 0; z-index: 4; pointer-events: none;
  mix-blend-mode: lighten; opacity: 0.3;
  background:
    linear-gradient(#bf8200, #bf8200) 48px 0 / 1px 100% no-repeat,
    linear-gradient(0deg, #434653 1px, transparent 1px) 0 0 / 100% 32px;
} }`;
}
