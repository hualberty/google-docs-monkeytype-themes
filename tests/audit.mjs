// Opens a real Google Doc, then its menus and dialogs, and lists every visible
// color that doesn't come from the theme. Saves a screenshot of each step.
//
// Usage: DOC_URL=<public doc> node tests/audit.mjs <folder> <theme> [step ...]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from './chromium.mjs';

const [dir = 'test-results', theme = 'serika_dark', ...only] = process.argv.slice(2);
if (!process.env.DOC_URL) throw new Error('Set DOC_URL to a public Google Doc.');
mkdirSync(dir, { recursive: true });

const { ctx, openPopup } = await launch();
const popup = await openPopup();
await popup.click(`[data-theme="${theme}"]`);
const page = await ctx.newPage();
await page.goto(process.env.DOC_URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('canvas.kix-canvas-tile-content');
await page.waitForTimeout(6000);

const seen = new Set();
const audit = async (step) => {
  await page.screenshot({ path: join(dir, `${theme}-${step}.png`) });
  const found = await page.evaluate(() => {
    const css = document.getElementById('mt-themes-style').textContent;
    const ours = new Set(
      [...css.matchAll(/#[0-9a-f]{6}/g)].map(([h]) => {
        const n = parseInt(h.slice(1), 16);
        return `${n >> 16}, ${(n >> 8) & 255}, ${n & 255}`;
      }),
    );
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const s = getComputedStyle(el);
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
      const props = ['background-color'];
      if (hasText) props.push('color');
      if (el instanceof SVGElement && el.tagName === 'path') props.push('fill');
      for (const side of ['top', 'bottom', 'left'])
        if (parseFloat(s.getPropertyValue(`border-${side}-width`))) props.push(`border-${side}-color`);
      for (const p of props) {
        const m = /^rgba?\((\d+, \d+, \d+)(?:, ([\d.]+))?\)$/.exec(s.getPropertyValue(p));
        if (!m || m[2] === '0' || ours.has(m[1])) continue;
        const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 4).join('.') : '';
        out.push(`${p} ${m[0]}  ${el.tagName.toLowerCase()}${el.id && '#' + el.id}.${cls}`);
      }
    }
    return out;
  });
  const fresh = [...new Set(found)].filter((f) => !seen.has(f));
  fresh.forEach((f) => seen.add(f));
  console.log(`-- ${step}: ${fresh.length}`);
  fresh.forEach((f) => console.log('  ', f));
};

const step = async (name, open) => {
  if (only.length && !only.includes(name)) return;
  try {
    await open();
    await page.waitForTimeout(900);
    await audit(name);
  } catch (e) {
    console.log(`-- ${name}: could not open (${e.message.split('\n')[0]})`);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
};

await audit('page');
await step('file-menu', () => page.click('#docs-file-menu', { timeout: 3000 }));
await step('format-menu', () => page.click('#docs-format-menu', { timeout: 3000 }));
await step('text-color', () => page.click('#textColorButton', { timeout: 3000 }));
await step('font', () => page.click('#docs-font-family', { timeout: 3000 }));
await step('link', () => page.click('#insertLinkButton', { timeout: 3000 }));
await step('find', async () => {
  await page.click('#docs-edit-menu', { timeout: 3000 });
  await page.locator('.goog-menuitem:visible', { hasText: 'Find and replace' }).click({ timeout: 3000 });
});
await step('word-count', () => page.keyboard.press('Control+Shift+c'));
await step('selection', () => page.mouse.dblclick(470, 392));
await step('tooltip', () => page.hover('#undoButton'));
await step('context-menu', () => page.mouse.click(700, 392, { button: 'right' }));
await step('comments', () => page.click('#docs-docos-commentsbutton', { timeout: 3000 }));
await ctx.close();
