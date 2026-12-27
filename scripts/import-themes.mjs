// Imports themes from Monkeytype's frontend/src/ts/constants/themes.ts into
// src/themes.generated.ts.
//
// Usage: node scripts/import-themes.mjs [--from <path or URL>] [name ...]
// By default it downloads the file from the Monkeytype commit pinned below.
// With no names, imports every theme.
//
// To update to newer Monkeytype themes, change MONKEYTYPE_COMMIT, rerun, and
// check the diff of src/themes.generated.ts.
//
// Colors are normalized to #rrggbb: short forms are expanded, and colors with
// transparency are blended over the theme's background. Special cursors (color
// cycling, or a squiggle) come from the themes' own CSS files.
import { readFileSync, writeFileSync } from 'node:fs';

const MONKEYTYPE_COMMIT = 'c42c0311532b84fa892cc46b72fab4a700f3dc13';
const DEFAULT_SOURCE = `https://raw.githubusercontent.com/monkeytypegame/monkeytype/${MONKEYTYPE_COMMIT}/frontend/src/ts/constants/themes.ts`;

const CSS_SOURCE = `https://raw.githubusercontent.com/monkeytypegame/monkeytype/${MONKEYTYPE_COMMIT}/frontend/static/themes`;

const args = process.argv.slice(2);
let src = DEFAULT_SOURCE;
const fromAt = args.indexOf('--from');
if (fromAt !== -1) {
  src = args[fromAt + 1];
  args.splice(fromAt, 2);
}
const only = args;

const KEYS = ['bg', 'caret', 'main', 'sub', 'subAlt', 'text', 'error'];

let text;
if (/^https?:/.test(src)) {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`);
  text = await res.text();
} else {
  text = readFileSync(src, 'utf8');
}
const body = text.slice(text.indexOf('export const themes'));
const themes = {};
for (const m of body.matchAll(/^  "?([\w-]+)"?: \{\n([\s\S]*?)^  \},?$/gm)) {
  const fields = Object.fromEntries(
    [...m[2].matchAll(/^\s+(\w+): ("[^"]*"|true|false),?$/gm)].map(([, k, v]) => [k, JSON.parse(v)]),
  );
  themes[m[1]] = fields;
}

const expand = (hex) => {
  const h = hex.slice(1);
  return h.length <= 4 ? [...h].map((c) => c + c).join('') : h;
};
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
function normalize(hex, bgHex) {
  const h = expand(hex);
  if (h.length === 6) return '#' + h.toLowerCase();
  const a = parseInt(h.slice(6, 8), 16) / 255;
  const fg = rgb(h);
  const bg = rgb(bgHex.slice(1));
  return '#' + fg.map((c, i) => Math.round(c * a + bg[i] * (1 - a)).toString(16).padStart(2, '0')).join('');
}

/**
 * Some themes cycle the cursor through colors, in their own CSS file. Returns
 * that as { seconds, steps }, or undefined. Anything else in the file is skipped.
 */
function caretAnimation(css) {
  const rule = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(
    ([, selector, body]) => /\[data-ui-element="caret"\]\s*(,|$)/.test(selector) && /animation:/.test(body),
  );
  const [, name, seconds] = rule?.[2].match(/animation:\s*([\w-]+)\s+([\d.]+)s/) ?? [];
  if (!name) return undefined;
  const frames = css.match(new RegExp(`@keyframes ${name}\\s*\\{((?:[^{}]*\\{[^{}]*\\})*)`))[1];
  const steps = [...frames.matchAll(/([\d.]+)%\s*\{\s*background:\s*([^;]+);/g)].map(([, at, color]) => [
    Number(at),
    cssToHex(color),
  ]);
  if (!steps.length) throw new Error(`no colors found in @keyframes ${name}`);
  return { seconds: Number(seconds), steps };
}
/** Whether the theme's cursor is a picture. The only one so far is a squiggle. */
function caretSquiggle(css) {
  const picture = css.match(/\[data-ui-element="caret"\]\s*\{[^{}]*url\("([^"]+)"\)/)?.[1];
  if (picture && !picture.includes('/chaos_theory/')) throw new Error(`new cursor picture: ${picture}`);
  return Boolean(picture);
}
function cssToHex(color) {
  if (/^#[0-9a-f]{6}$/i.test(color)) return color.toLowerCase();
  const [h, s, l] = color.match(/^hsl\((\d+), (\d+)%, (\d+)%\)$/)?.slice(1).map(Number) ?? [];
  if (h === undefined) throw new Error(`can't read color ${color}`);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return '#' + [f(0), f(8), f(4)].map((c) => c.toString(16).padStart(2, '0')).join('');
}

const names = only.length ? only : Object.keys(themes);
const out = {};
for (const name of names) {
  const t = themes[name];
  if (!t) {
    console.error(`theme not found: ${name}`);
    process.exit(1);
  }
  for (const k of KEYS) if (!t[k]) throw new Error(`${name}: missing ${k}`);
  // bg itself may have alpha; blend it over black (the page underneath).
  const bg = normalize(t.bg, '#000000');
  const theme = { bg };
  for (const k of KEYS.slice(1)) theme[k] = normalize(t[k], bg);
  if (t.hasCss) theme.hasCss = true;
  out[name] = theme;
}
if (src === DEFAULT_SOURCE) {
  await Promise.all(
    Object.entries(out).map(async ([name, theme]) => {
      if (!theme.hasCss) return;
      const res = await fetch(`${CSS_SOURCE}/${name}.css`);
      if (!res.ok) throw new Error(`${name}.css: HTTP ${res.status}`);
      const css = (await res.text()).replace(/\/\*[\s\S]*?\*\//g, '');
      const animation = caretAnimation(css);
      if (animation) theme.caretAnimation = animation;
      if (caretSquiggle(css)) theme.caretSquiggle = true;
    }),
  );
}

const sourceNote = src === DEFAULT_SOURCE ? `commit ${MONKEYTYPE_COMMIT}` : 'a local file';
const file = `// Generated by scripts/import-themes.mjs. Do not edit by hand.
// Colors from Monkeytype (GPL-3.0), https://github.com/monkeytypegame/monkeytype
// Imported from ${sourceNote}.
import type { Theme } from './theme';

export const THEMES: Record<string, Theme> = ${JSON.stringify(out, null, 2)};
`;
writeFileSync(new URL('../src/themes.generated.ts', import.meta.url), file);
if (names.length < 100 && !only.length) throw new Error(`only ${names.length} themes parsed; did the file format change?`);
console.log(`wrote ${names.length} themes`);
