// Opens a real Google Doc with the built extension and saves screenshots.
// Look at them: this checks what a stand-in page can't, Docs itself.
//
// Usage: DOC_URL=<public doc> node tests/live.mjs <folder> <theme> <method>
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from './chromium.mjs';

const [dir = 'test-results', theme = 'serika_dark', method = 'hook'] = process.argv.slice(2);
if (!process.env.DOC_URL) throw new Error('Set DOC_URL to a public Google Doc.');
mkdirSync(dir, { recursive: true });

const { ctx, openPopup } = await launch();
const popup = await openPopup();
await popup.selectOption('#theme', theme);
await popup.selectOption('#method', method);
const page = await ctx.newPage();
await page.goto(process.env.DOC_URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('canvas.kix-canvas-tile-content');
await page.waitForTimeout(6000);
await page.mouse.move(700, 600);
for (const [i, by] of [0, 900, 700].entries()) {
  await page.mouse.wheel(0, by);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(dir, `${theme}-${method}-${i + 1}.png`) });
}
await ctx.close();
