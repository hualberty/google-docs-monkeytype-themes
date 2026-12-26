import { FILTER_CSS, filterSvg } from '../src/filter';
import { iconFilters, interfaceCss } from '../src/interface';
import { THEME_EVENT } from '../src/messages';
import * as settings from '../src/settings';
import { THEMES } from '../src/theme';

// Reads the settings and passes the theme to the page.
export default defineContentScript({
  // The Share dialog is a page of its own, shown in a frame inside Docs.
  matches: ['*://docs.google.com/document/*', '*://docs.google.com/*drivesharing/*'],
  allFrames: true,
  runAt: 'document_start',
  async main() {
    const style = document.createElement('style');
    style.id = 'mt-themes-style';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('style', 'position:absolute;width:0;height:0');

    const load = async () => {
      const [id, method] = await Promise.all([
        settings.themeId.getValue(),
        settings.method.getValue(),
      ]);
      const theme = THEMES[id] ?? THEMES[settings.themeId.fallback]!;

      const filters = method === 'off' ? '' : iconFilters(theme);
      let css = method === 'off' ? '' : interfaceCss(theme);
      if (method === 'filter') css += FILTER_CSS;
      const parsed = new DOMParser().parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${filters}${method === 'filter' ? filterSvg(theme) : ''}</svg>`,
        'image/svg+xml',
      );
      svg.replaceChildren(
        ...[...parsed.documentElement.children].map((el) => document.importNode(el, true)),
      );
      style.textContent = css;
      if (!style.isConnected) document.documentElement.append(style, svg);

      document.dispatchEvent(
        new CustomEvent(THEME_EVENT, {
          detail: JSON.stringify(method === 'hook' ? theme : null),
        }),
      );
    };

    await load();
    settings.themeId.watch(load);
    settings.method.watch(load);
  },
});
