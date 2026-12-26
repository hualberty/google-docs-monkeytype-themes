import { iconFilters, interfaceCss } from '../src/interface';
import { PREVIEW_PORT, THEME_EVENT, type PreviewMessage } from '../src/messages';
import * as settings from '../src/settings';
import { THEMES } from '../src/themes.generated';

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

    /** The theme the popup is previewing (the mouse rests on it). Never saved. */
    let previewId: string | null = null;

    const load = async () => {
      const [on, id] = await Promise.all([
        settings.enabled.getValue(),
        settings.themeId.getValue(),
      ]);
      const chosen = THEMES[previewId ?? id] ?? THEMES[settings.themeId.fallback]!;
      const theme = on ? chosen : null;

      const parsed = new DOMParser().parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${theme ? iconFilters(theme) : ''}</svg>`,
        'image/svg+xml',
      );
      svg.replaceChildren(
        ...[...parsed.documentElement.children].map((el) => document.importNode(el, true)),
      );
      style.textContent = theme ? interfaceCss(theme) : '';
      if (!style.isConnected) document.documentElement.append(style, svg);

      document.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: JSON.stringify(theme) }));
    };

    // Closing the popup closes the port, so the saved theme always comes back.
    browser.runtime.onConnect.addListener((port) => {
      if (port.name !== PREVIEW_PORT) return;
      port.onMessage.addListener((msg: PreviewMessage) => {
        previewId = msg.id;
        void load();
      });
      port.onDisconnect.addListener(() => {
        if (previewId === null) return; // already showing the saved theme
        previewId = null;
        void load();
      });
    });

    await load();
    settings.themeId.watch(load);
    settings.enabled.watch(load);
  },
});
