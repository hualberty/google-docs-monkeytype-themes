// Shared by the browser checks: starts Chromium with the built extension.
import { createHash } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ext = resolve('.output/chrome-mv3');
// Chromium derives an unpacked extension's ID from its path.
const extId = [...createHash('sha256').update(ext).digest('hex').slice(0, 32)]
  .map((c) => String.fromCharCode(97 + parseInt(c, 16)))
  .join('');

export async function launch() {
  const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'mt-')), {
    channel: 'chromium',
    viewport: { width: 1400, height: 1150 },
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  const openPopup = async () => {
    const popup = await ctx.newPage();
    await popup.goto(`chrome-extension://${extId}/popup.html`);
    return popup;
  };
  return { ctx, openPopup };
}
