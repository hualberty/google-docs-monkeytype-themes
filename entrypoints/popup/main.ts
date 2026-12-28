import { hasPageLines, hasTitleEffect } from '../../src/effects';
import { interfaceColors } from '../../src/interface';
import { PREVIEW_PORT, type PreviewMessage } from '../../src/messages';
import * as settings from '../../src/settings';
import type { CursorSpeed } from '../../src/smoothCursor';
import type { Theme } from '../../src/theme';
import { THEMES } from '../../src/themes.generated';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const enabled = $<HTMLInputElement>('enabled');
const search = $<HTMLInputElement>('search');
const list = $<HTMLDivElement>('themes');
const specialRow = $<HTMLLabelElement>('special-row');
const specialCursor = $<HTMLInputElement>('special-cursor');
const smoothCursor = $<HTMLSelectElement>('smooth-cursor');
const titleRow = $<HTMLLabelElement>('title-row');
const titleEffect = $<HTMLInputElement>('title-effect');
const linesRow = $<HTMLLabelElement>('lines-row');
const pageLines = $<HTMLInputElement>('page-lines');
const whiteImages = $<HTMLInputElement>('white-images');
const homePreviews = $<HTMLInputElement>('home-previews');
const cssNote = $<HTMLParagraphElement>('css-note');

// Read the settings before building the list. Otherwise it could scroll to the
// saved theme just as someone clicks a row.
const [on, savedId, special, smooth, title, lines, previews, white] = await Promise.all([
  settings.enabled.getValue(),
  settings.themeId.getValue(),
  settings.specialCursor.getValue(),
  settings.smoothCursor.getValue(),
  settings.titleEffect.getValue(),
  settings.pageLines.getValue(),
  settings.homePreviews.getValue(),
  settings.whiteImages.getValue(),
]);

const label = (id: string) => id.replaceAll('_', ' ');
const ids = Object.keys(THEMES).sort((a, b) => a.localeCompare(b));
let selected = '';
search.placeholder = `Search ${ids.length} themes`;

/** Paint the popup in the selected theme, using the same readable colors as in Docs. */
function paintPopup(t: Theme) {
  const { panel, dim, accent } = interfaceColors(t);
  const root = document.documentElement.style;
  root.setProperty('--page', t.bg);
  root.setProperty('--panel', panel);
  root.setProperty('--text', t.text);
  root.setProperty('--dim', dim);
  root.setProperty('--accent', accent);
  root.setProperty('--border', t.sub);
}

// One row per theme, drawn in that theme's colors, with Monkeytype-style dots.
const rows = new Map<string, HTMLButtonElement>();
for (const id of ids) {
  const t = THEMES[id]!;
  const row = document.createElement('button');
  row.className = 'theme';
  row.type = 'button';
  row.role = 'option';
  row.ariaSelected = 'false';
  row.dataset.theme = id;
  row.style.background = t.bg;
  row.style.color = t.text;
  const name = document.createElement('span');
  name.textContent = label(id);
  const dots = document.createElement('span');
  dots.className = 'dots';
  dots.setAttribute('aria-hidden', 'true');
  for (const c of [t.main, t.sub, t.text]) {
    const dot = document.createElement('span');
    dot.style.background = c;
    dots.append(dot);
  }
  row.append(name, dots);
  row.addEventListener('click', () => select(id));
  rows.set(id, row);
}
list.append(...rows.values());
const empty = document.createElement('p');
empty.className = 'empty';
empty.textContent = 'No matching themes';
empty.hidden = true;
list.append(empty);

/** Updates everything in the popup that depends on the selected theme. */
function showDetails(id: string) {
  const t = THEMES[id]!;
  cssNote.hidden = !t.hasCss;
  // Only a few themes have these.
  specialRow.hidden = !t.caretAnimation && !t.caretSquiggle;
  titleRow.hidden = !hasTitleEffect(id, t);
  linesRow.hidden = !hasPageLines(id);
  paintPopup(t);
}

function select(id: string) {
  rows.get(selected)?.setAttribute('aria-selected', 'false');
  selected = id;
  rows.get(id)?.setAttribute('aria-selected', 'true');
  showDetails(id);
  void settings.themeId.setValue(id);
  clearTimeout(hoverTimer);
  previewing = id; // the page will show it anyway once the setting saves
}

// Hover preview: show a theme on the current Google Docs tab without saving it.
// The tab is looked up on first use, so it's the one you're looking at.
let port: Browser.runtime.Port | null | undefined;
let previewing: string | null = null;
async function preview(id: string | null) {
  if (id === previewing) return;
  previewing = id;
  if (port === undefined) {
    port = null;
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (tab?.id !== undefined) {
      try {
        port = browser.tabs.connect(tab.id, { name: PREVIEW_PORT });
        // Not a Google Docs tab: nothing is listening, so the port just closes.
        port.onDisconnect.addListener(() => (port = null));
      } catch {
        port = null;
      }
    }
  }
  port?.postMessage({ id: previewing } satisfies PreviewMessage);
}
// Wait until the mouse rests on a row, so sweeping across the list doesn't
// flash every theme it passes. Leaving the list restores the saved theme at once.
const PREVIEW_DELAY_MS = 500;
let hoverTimer: ReturnType<typeof setTimeout> | undefined;
list.addEventListener('mouseover', (e) => {
  const row = (e.target as HTMLElement).closest<HTMLElement>('.theme');
  if (!row) return;
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => void preview(row.dataset.theme!), PREVIEW_DELAY_MS);
});
list.addEventListener('mouseleave', () => {
  clearTimeout(hoverTimer);
  void preview(null);
});

const visibleRows = () => [...rows.values()].filter((r) => !r.hidden);

// Search filters by name; spaces and underscores are interchangeable.
search.addEventListener('input', () => {
  const q = search.value.trim().toLowerCase().replaceAll('_', ' ');
  for (const [id, row] of rows) row.hidden = !label(id).includes(q);
  empty.hidden = visibleRows().length > 0;
});

// Keyboard: Enter in the search picks the first match; arrows move through rows.
search.addEventListener('keydown', (e) => {
  const first = visibleRows()[0];
  if (e.key === 'Enter' && first) select(first.dataset.theme!);
  if (e.key === 'ArrowDown' && first) {
    e.preventDefault();
    first.focus();
  }
});
list.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault();
  const visible = visibleRows();
  const i = visible.indexOf(document.activeElement as HTMLButtonElement);
  const next = visible[i + (e.key === 'ArrowDown' ? 1 : -1)];
  if (next) next.focus();
  else if (e.key === 'ArrowUp') search.focus();
});

enabled.checked = on;
selected = THEMES[savedId] ? savedId : settings.themeId.fallback;
rows.get(selected)!.setAttribute('aria-selected', 'true');
showDetails(selected);
specialCursor.checked = special;
smoothCursor.value = smooth;
titleEffect.checked = title;
pageLines.checked = lines;
homePreviews.checked = previews;
whiteImages.checked = white;
rows.get(selected)!.scrollIntoView({ block: 'center' });

specialCursor.addEventListener('change', () =>
  settings.specialCursor.setValue(specialCursor.checked),
);
smoothCursor.addEventListener('change', () =>
  settings.smoothCursor.setValue(smoothCursor.value as CursorSpeed),
);
titleEffect.addEventListener('change', () => settings.titleEffect.setValue(titleEffect.checked));
pageLines.addEventListener('change', () => settings.pageLines.setValue(pageLines.checked));
homePreviews.addEventListener('change', () =>
  settings.homePreviews.setValue(homePreviews.checked),
);
whiteImages.addEventListener('change', () => settings.whiteImages.setValue(whiteImages.checked));
enabled.addEventListener('change', () => settings.enabled.setValue(enabled.checked));
