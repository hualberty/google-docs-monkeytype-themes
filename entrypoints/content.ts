import { FILTER_CSS, filterSvg } from '../src/filter';
import { THEME_EVENT } from '../src/messages';
import * as settings from '../src/settings';
import { THEMES } from '../src/theme';

// Reads the settings and passes the theme to the page.
export default defineContentScript({
  matches: ['*://docs.google.com/document/*'],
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

      let css = '';
      if (method !== 'off') {
        // The typing cursor is HTML, and Docs' black one would vanish.
        css += `.kix-cursor-caret { border-color: ${theme.caret} !important; }\n`;
      }
      if (method === 'filter') {
        css += FILTER_CSS;
        const parsed = new DOMParser().parseFromString(
          `<svg xmlns="http://www.w3.org/2000/svg">${filterSvg(theme)}</svg>`,
          'image/svg+xml',
        );
        svg.replaceChildren(document.importNode(parsed.documentElement.firstElementChild!, true));
      }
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
