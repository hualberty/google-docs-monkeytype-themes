// Loads the built extension in Chromium on a stand-in served at
// docs.google.com (nothing reaches Google). The stand-in draws the way Docs
// was seen to draw in December 2026: same calls, same order, a repaint when
// the canvas reports 'contextrestored', and partial repaints while typing.
import { launch } from './chromium.mjs';

const pageHtml = `<!DOCTYPE html><body style="margin:0">
<div class="kix-cursor"><div class="kix-cursor-caret" id="kix-current-user-cursor-caret" style="border-left:2px solid #000;height:20px"></div></div>
<div class="kix-cursor"><div class="kix-cursor-caret" id="theirs" style="border-left:2px solid #b80672;height:20px"></div></div>
<p id="menu" style="color:var(--gm3-sys-color-on-surface,#1f1f1f);background:rgba(var(--gm3-sys-color-surface-rgb,255,255,255),.5)">Menu</p>
<div class="docs-homescreen-grid-item-thumbnail" id="thumb" style="width:30px;height:20px;background:linear-gradient(90deg,#fff 50%,#000 50%)"></div>
<span class="docs-title-input-label-inner" id="title">Title</span>
<div class="docs-icon" style="width:10px;height:10px;overflow:hidden"><div class="docs-icon-img" style="width:9996px;height:10px;background:#444746"></div></div>
<canvas class="kix-canvas-tile-content" width="400" height="300"></canvas><iframe id="share" src="/drivesharing/driveshare?id=x"></iframe><canvas id="other" width="10" height="10"></canvas>
<div class="kix-page-paginated"><div class="kix-canvas-tile-content"><svg width="50" height="50"><rect id="paper" width="50" height="50" fill="rgba(255,255,255,1)"></rect></svg></div>
<div class="kix-canvas-tile-content" style="position:absolute"><svg width="40" height="40"><image id="svgimg" width="40" height="40" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'/%3E"></image></svg></div>
<div><canvas class="kix-canvas-tile-content" id="clear" width="50" height="50"></canvas></div></div>
<div class="kix-appview-editor" style="background-color: rgb(255, 255, 255)"><canvas class="kix-canvas-tile-content" id="pageless" width="50" height="50"></canvas></div>
<script>
// Pageless mode: the page is the background of an element behind the canvas.
const pageless = document.getElementById('pageless');
window.paintPageless = () => {
  const k = pageless.getContext('2d');
  k.clearRect(0, 0, 50, 50);
  k.font = '20px monospace'; k.fillStyle = '#000000'; k.fillText('\\u2588\\u2588', 0, 30);
};
pageless.addEventListener('contextrestored', window.paintPageless);
// The other way Docs draws a page: its color is an SVG shape behind the canvas.
const clear = document.getElementById('clear');
function paintClear() {
  const k = clear.getContext('2d');
  k.clearRect(0, 0, 50, 50);
  k.font = '20px monospace'; k.fillStyle = '#000000'; k.fillText('\\u2588\\u2588', 0, 30);
}
clear.addEventListener('contextrestored', paintClear);
paintClear();
const tile = document.querySelector('.kix-canvas-tile-content');
const c = tile.getContext('2d');
const img = document.createElement('canvas'); img.width = img.height = 20;
{ const i = img.getContext('2d'); i.fillStyle = '#00ff00'; i.fillRect(0, 0, 20, 20); }
const see = document.createElement('canvas'); see.width = see.height = 40; // see-through image
window.paints = 0; window.drawn = [];
const fill = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); if (c.fillStyle !== color) window.leak = c.fillStyle; };
// A full block is a letter whose pixels are easy to read.
const text = (color, x, y) => { c.fillStyle = color; c.font = '20px monospace'; c.fillText('\\u2588\\u2588\\u2588', x, y); };
function paint(typed) {
  window.paints++;
  c.save();
  if (typed) { c.clearRect(0, 100, 400, 40); c.beginPath(); c.rect(0, 100, 400, 40); c.clip(); }
  else c.clearRect(-1e8, -1e8, 2e8, 2e8);
  c.translate(-5, -5);
  fill('#ffffff', 5, 5, 400, 300);
  fill('#1c4587', 5, 105, 200, 40);
  if (!typed) { text('#000000', 15, 35); text('#ff9900', 115, 35); text('#ffffff', 215, 35); }
  text('#ffffff', 15, 130);
  c.strokeStyle = '#000000'; c.lineWidth = 4; c.beginPath(); c.moveTo(5, 205); c.lineTo(405, 205); c.stroke();
  if (!typed) { c.drawImage(see, 305, 245, 40, 40); c.drawImage(see, 355, 245, 20, 20); c.drawImage(img, 105, 245); fill('rgba(78, 143, 248, 0.5)', 205, 245, 50, 20); }
  c.restore();
}
tile.addEventListener('contextrestored', () => paint(false));
window.paint = paint;
paint(false);
const o = document.getElementById('other').getContext('2d'); o.fillStyle = '#ffffff'; o.fillRect(0, 0, 10, 10);
</script></body>`;

// The Share dialog, a page of its own in a frame.
const shareHtml = `<!DOCTYPE html><body style="background:var(--gm3-sys-color-surface,#fff)">Share</body>`;

const { ctx, openPopup } = await launch();
await ctx.route('**/*', (r) =>
  r.request().url().startsWith('https://docs.google.com/')
    ? r.fulfill({
        contentType: 'text/html',
        body: r.request().url().includes('/drivesharing/') ? shareHtml : pageHtml,
      })
    : r.continue(),
);

let ok = true;
const check = (name, got, want) => {
  const pass = got === want;
  ok &&= pass;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: ${got}${pass ? '' : ` (wanted ${want})`}`);
};

const page = await ctx.newPage();
await page.goto('https://docs.google.com/document/d/stand-in/edit');
const pixel = (x, y, sel = '.kix-canvas-tile-content') =>
  page.$eval(
    sel,
    (el, [x, y]) => '#' + [...el.getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3)].map((v) => v.toString(16).padStart(2, '0')).join(''),
    [x, y],
  );
const pageBecomes = async (want) => {
  for (let i = 0; i < 50 && (await pixel(390, 290)) !== want; i++) await page.waitForTimeout(50);
  return pixel(390, 290);
};

console.log('-- default theme (serika dark)');
check('page', await pageBecomes('#323437'), '#323437');
check('black text', await pixel(20, 25), '#d1d0c5');
check('orange text kept', await pixel(120, 25), '#ff9900');
check('white on white stays hidden', await pixel(220, 25), '#323437');
check('dark cell kept', await pixel(190, 110), '#1c4587');
check('white text on dark cell', await pixel(20, 120), '#d1d0c5');
check('line', await pixel(300, 200), '#d1d0c5');
check('image untouched', await pixel(110, 250), '#00ff00');
check('selection over the theme', await pixel(220, 250), '#5e552e');
check('other canvases untouched', await pixel(5, 5, '#other'), '#ffffff');
check("Docs' own color state untouched", await page.evaluate(() => window.leak ?? 'none'), 'none');
const caret = () => page.$eval('#kix-current-user-cursor-caret', (e) => getComputedStyle(e).borderLeftColor);
check('cursor', await caret(), 'rgb(226, 183, 20)');
check("someone else's cursor", await page.$eval('#theirs', (e) => getComputedStyle(e).borderLeftColor), 'rgb(184, 6, 114)');
const menu = () => page.$eval('#menu', (e) => `${getComputedStyle(e).color} on ${getComputedStyle(e).backgroundColor}`);
check('menu', await menu(), 'rgb(209, 208, 197) on rgba(50, 52, 55, 0.5)');
const iconFilter = () => page.$eval('.docs-icon', (e) => getComputedStyle(e).filter);
check('icon', await iconFilter(), 'url("#mt-themes-icon")');

const share = () =>
  page.frames().find((f) => f.url().includes('/drivesharing/')).$eval('body', (e) => getComputedStyle(e).backgroundColor);
check('share dialog', await share(), 'rgb(50, 52, 55)');

console.log('-- page color drawn as SVG');
const paper = () => page.$eval('#paper', (e) => getComputedStyle(e).fill);
check('white page', await paper(), 'rgb(50, 52, 55)');
check('black text', await pixel(5, 22, '#clear'), '#d1d0c5');
await page.evaluate(() => {
  document.getElementById('paper').setAttribute('fill', 'rgba(28,69,135,1)');
  window.paintClear();
});
check('custom page color kept', await paper(), 'rgb(28, 69, 135)');

console.log('-- pageless mode');
const editor = () => page.$eval('.kix-appview-editor', (e) => getComputedStyle(e).backgroundColor);
await page.evaluate(() => { document.body.classList.add('docs-body-pageless'); window.paintPageless(); });
check('page', await editor(), 'rgb(50, 52, 55)');
check('black text', await pixel(5, 22, '#pageless'), '#d1d0c5');
await page.evaluate(() => {
  document.querySelector('.kix-appview-editor').style.backgroundColor = '#1c4587';
  window.paintPageless();
});
check('custom page color kept', await editor(), 'rgb(28, 69, 135)');
await page.evaluate(() => { document.querySelector('.kix-appview-editor').style.backgroundColor = '#ffffff'; window.paintPageless(); });

console.log('-- partial repaints, as while typing');
await page.evaluate(() => { for (let i = 0; i < 3000; i++) window.paint(true); });
check('white text on dark cell', await pixel(20, 120), '#d1d0c5');
check('rest of the page intact', await pixel(20, 25), '#d1d0c5');

console.log('-- switching in the popup');
const popup = await openPopup();
await popup.click('[data-theme="serika"]');
check('light theme page', await pageBecomes('#e1e1e3'), '#e1e1e3');
check('light theme, pageless', await editor(), 'rgb(225, 225, 227)');
check('light theme text', await pixel(20, 25), '#323437');
await popup.uncheck('#enabled');
check('off: page', await pageBecomes('#ffffff'), '#ffffff');
check('off: text', await pixel(20, 25), '#000000');
check('off: page as SVG', await paper(), 'rgb(28, 69, 135)');
check('off: SVG page not styled', await page.$eval('#paper', (e) => e.style.fill), '');
check('off: pageless', await editor(), 'rgb(255, 255, 255)');
check('off: share dialog', await share(), 'rgb(255, 255, 255)');
check('off: menu', await menu(), 'rgb(31, 31, 31) on rgba(255, 255, 255, 0.5)');
check('off: icon', await iconFilter(), 'none');
check('off: cursor', await caret(), 'rgb(0, 0, 0)');
await popup.check('#enabled');
await pageBecomes('#e1e1e3');

console.log('-- search in the popup');
await popup.fill('#search', 'serika_d');
const shown = await popup.$$eval('.theme', (rs) => rs.filter((r) => r.checkVisibility()).map((r) => r.dataset.theme));
check('matches', shown.join(), 'serika_dark');
await popup.press('#search', 'Enter');
check('Enter picks the first match', await pageBecomes('#323437'), '#323437');
await popup.fill('#search', '');
await popup.click('[data-theme="serika"]');
await pageBecomes('#e1e1e3');

console.log('-- hover preview');
const hoverPopup = await openPopup();
await page.bringToFront(); // the popup previews the tab you're looking at
const row = hoverPopup.locator('[data-theme="dracula"]');
await row.scrollIntoViewIfNeeded();
await row.dispatchEvent('mouseover');
await page.waitForTimeout(200);
check('nothing before the delay', await pixel(390, 290), '#e1e1e3');
check('page', await pageBecomes('#282a36'), '#282a36');
check('menu', await menu(), 'rgb(248, 248, 242) on rgba(40, 42, 54, 0.5)');
check('share dialog', await share(), 'rgb(40, 42, 54)');
check('not saved', await popup.evaluate(async () => (await chrome.storage.local.get('themeId')).themeId), 'serika');
await hoverPopup.dispatchEvent('#themes', 'mouseleave');
check('leaving the list restores', await pageBecomes('#e1e1e3'), '#e1e1e3');
await row.dispatchEvent('mouseover');
await pageBecomes('#282a36');
await hoverPopup.close();
check('closing the popup restores', await pageBecomes('#e1e1e3'), '#e1e1e3');

console.log('-- white behind images');
const svgImage = async () => {
  const png = await page.locator('#svgimg').screenshot();
  return page.evaluate(async (b64) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const k = new OffscreenCanvas(40, 40).getContext('2d');
    k.drawImage(bmp, 0, 0);
    return [...k.getImageData(20, 20, 1, 1).data.slice(0, 3)].join();
  }, png.toString('base64'));
};
check('off: see-through image', await pixel(310, 250), '#e1e1e3');
check('off: SVG image', (await svgImage()) === '255,255,255', false);
await popup.check('#white-images');
await page.waitForFunction(() => document.querySelector('.kix-canvas-tile-content').getContext('2d').getImageData(310, 250, 1, 1).data[0] === 255);
check('image', await pixel(310, 250), '#ffffff');
check('icons left alone', await pixel(360, 250), '#e1e1e3');
check('page around it', await pixel(348, 250), '#e1e1e3');
check('SVG image', await svgImage(), '255,255,255');
await popup.uncheck('#white-images');

console.log('-- special cursors');
const caretAnimation = () => page.$eval('#kix-current-user-cursor-caret', (e) => getComputedStyle(e).animationName);
check('serika has none', await popup.isVisible('#special-row'), false);
await popup.click('[data-theme="fire"]');
await page.waitForFunction(() => document.getElementById('mt-themes-style').textContent.includes('@keyframes'));
check('fire', await caretAnimation(), 'mt-themes-caret');
const first = await caret();
await page.waitForTimeout(700);
check('color moves', (await caret()) !== first && first !== 'rgb(0, 0, 0)', true);
await page.emulateMedia({ reducedMotion: 'reduce' });
check('reduced motion: still', await caretAnimation(), 'none');
await page.emulateMedia({ reducedMotion: null });
await popup.click('[data-theme="chaos_theory"]');
await page.waitForFunction(() => document.getElementById('mt-themes-style').textContent.includes('data:image'));
check('chaos theory: switch shown', await popup.isVisible('#special-row'), true);
check('chaos theory: squiggle', await page.$eval('#kix-current-user-cursor-caret', (e) => getComputedStyle(e, '::after').backgroundImage.startsWith('url("data:image/svg')), true);
check('chaos theory: plain line hidden', await caret(), 'rgba(0, 0, 0, 0)');
await popup.click('[data-theme="fire"]');
await page.waitForFunction(() => document.getElementById('mt-themes-style').textContent.includes('@keyframes'));
await popup.uncheck('#special-cursor');
await page.waitForFunction(() => !document.getElementById('mt-themes-style').textContent.includes('@keyframes'));
check('switched off', await caret(), await popup.evaluate(() => getComputedStyle(document.querySelector('[data-theme="fire"] .dots span')).backgroundColor));
await popup.click('[data-theme="serika"]');
await pageBecomes('#e1e1e3');

console.log('-- smooth cursor');
/** Moves the cursor by 100px as Docs does. Returns the places it was seen at. */
const glide = (id = '#kix-current-user-cursor-caret') =>
  page.$eval(id, async (caret) => {
    const el = caret.parentElement;
    const x = () => Math.round(caret.getBoundingClientRect().x);
    const frame = () => new Promise(requestAnimationFrame);
    el.style.transform = 'translate(0px, 0px)';
    await new Promise((r) => setTimeout(r, 250));
    const from = x();
    el.style.transform = 'translate(100px, 0px)';
    const seen = [];
    for (const t0 = performance.now(); performance.now() - t0 < 250; ) {
      await frame();
      seen.push(x() - from);
    }
    return { between: seen.some((p) => p > 0 && p < 100), end: seen.at(-1), animations: el.getAnimations().length };
  }, undefined).then((r) => JSON.stringify(r));
const jumps = '{"between":false,"end":100,"animations":0}';
const glides = '{"between":true,"end":100,"animations":0}';
check('off by default', await glide(), jumps);
await popup.selectOption('#smooth-cursor', 'medium');
await page.waitForTimeout(300);
check('medium: glides, without a browser animation', await glide(), glides);
check("other people's: jump", await glide('#theirs'), jumps);
await page.emulateMedia({ reducedMotion: 'reduce' });
check('reduced motion: jumps', await glide(), jumps);
await page.emulateMedia({ reducedMotion: null });
await popup.selectOption('#smooth-cursor', 'off');
await page.waitForTimeout(300);
check('switched off: jumps', await glide(), jumps);

console.log('-- homepage previews');
/** The colors the preview really shows, white part then black part. */
const preview = async () => {
  const png = (await page.locator('#thumb').screenshot()).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const k = Object.assign(document.createElement('canvas'), { width: 30, height: 20 }).getContext('2d');
    k.drawImage(image, 0, 0);
    return [5, 25].map((x) => [...k.getImageData(x, 10, 1, 1).data.slice(0, 3)].join()).join(' | ');
  }, png);
};
await popup.click('[data-theme="serika_dark"]');
await pageBecomes('#323437');
check('white becomes page, black becomes text', await preview(), '50,52,55 | 209,208,197');
await popup.uncheck('#home-previews');
await page.waitForFunction(() => !document.getElementById('mt-themes-style').textContent.includes('homescreen'));
check('switched off', await preview(), '255,255,255 | 0,0,0');
await popup.check('#home-previews');
await popup.click('[data-theme="serika"]');
await pageBecomes('#e1e1e3');
check('light theme', await preview(), '225,225,227 | 50,52,55');

console.log('-- title effect and notebook lines');
const styled = (text) => page.waitForFunction((x) => document.getElementById('mt-themes-style').textContent.includes(x), text);
const titleStyle = (prop) => page.$eval('#title', (e, p) => getComputedStyle(e)[p], prop);
const lines = () => page.$eval('.kix-page-paginated', (e) => getComputedStyle(e, '::after').mixBlendMode);
check('serika: no switches', (await popup.isVisible('#title-row')) || (await popup.isVisible('#lines-row')), false);
await popup.click('[data-theme="rgb"]');
await styled('mt-themes-title');
check('rgb: title animates', await titleStyle('animationName'), 'mt-themes-title');
await popup.uncheck('#title-effect');
await page.waitForFunction(() => !document.getElementById('mt-themes-style').textContent.includes('mt-themes-title'));
check('title switched off', await titleStyle('animationName'), 'none');
await popup.check('#title-effect');
await popup.click('[data-theme="suisei"]');
await styled('background-clip: text');
check('suisei: gradient', (await titleStyle('backgroundImage')).startsWith('linear-gradient(120deg'), true);
await popup.click('[data-theme="shadow"]');
await styled('300% 100%');
check('shadow: moves', await titleStyle('animationName'), 'mt-themes-title');
await popup.click('[data-theme="dark_note"]');
await pageBecomes('#1f1f1f');
check('dark note: lines on by default', await lines(), 'lighten');
await popup.uncheck('#page-lines');
await page.waitForFunction(() => !document.getElementById('mt-themes-style').textContent.includes('mix-blend-mode'));
check('dark note: lines switched off', await lines(), 'normal');
await popup.check('#page-lines');
await styled('mix-blend-mode');
await popup.click('[data-theme="serika"]');
await pageBecomes('#e1e1e3');
check('other themes: no lines', await lines(), 'normal');

console.log('-- reload keeps the theme');
await page.reload();
check('page', await pageBecomes('#e1e1e3'), '#e1e1e3');

await ctx.close();
process.exit(ok ? 0 : 1);
