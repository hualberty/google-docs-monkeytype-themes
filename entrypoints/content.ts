import { pageLinesCss, titleCss } from '../src/effects';
import { homePreviewsCss, interfaceCss, svgFilters } from '../src/interface';
import { PREVIEW_PORT, THEME_EVENT, type HookState, type PreviewMessage } from '../src/messages';
import * as settings from '../src/settings';
import { createSmoothCursor } from '../src/smoothCursor';
import { THEMES } from '../src/themes.generated';

// Reads the settings and passes the theme to the page.
export default defineContentScript({
  // The Share dialog is a page of its own, shown in a frame inside Docs.
  matches: ['https://docs.google.com/document/*', 'https://docs.google.com/*drivesharing/*'],
  allFrames: true,
  runAt: 'document_start',
  async main() {
    const style = document.createElement('style');
    style.id = 'mt-themes-style';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('style', 'position:absolute;width:0;height:0');

    const cursor = createSmoothCursor();

    /** The theme the popup is previewing (the mouse rests on it). Never saved. */
    let previewId: string | null = null;

    const load = async () => {
      const [on, id, specialCursor, smoothCursor, titleEffect, pageLines, homePreviews, whiteImages] = await Promise.all([
        settings.enabled.getValue(),
        settings.themeId.getValue(),
        settings.specialCursor.getValue(),
        settings.smoothCursor.getValue(),
        settings.titleEffect.getValue(),
        settings.pageLines.getValue(),
        settings.homePreviews.getValue(),
        settings.whiteImages.getValue(),
      ]);
      const wanted = previewId ?? id;
      const shownId = THEMES[wanted] ? wanted : settings.themeId.fallback;
      const theme = on ? THEMES[shownId]! : null;

      const parsed = new DOMParser().parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${theme ? svgFilters(theme) : ''}</svg>`,
        'image/svg+xml',
      );
      svg.replaceChildren(
        ...[...parsed.documentElement.children].map((el) => document.importNode(el, true)),
      );
      style.textContent = theme
        ? [
            interfaceCss(theme, { specialCursor, whiteImages }),
            titleEffect ? titleCss(shownId, theme) : '',
            pageLines ? pageLinesCss(shownId) : '',
            homePreviews ? homePreviewsCss : '',
          ].join('\n')
        : '';
      if (!style.isConnected) document.documentElement.append(style, svg);

      cursor.setSpeed(on ? smoothCursor : 'off');

      const state: HookState = { theme, whiteImages };
      document.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: JSON.stringify(state) }));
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
    settings.specialCursor.watch(load);
    settings.smoothCursor.watch(load);
    settings.titleEffect.watch(load);
    settings.pageLines.watch(load);
    settings.homePreviews.watch(load);
    settings.whiteImages.watch(load);
  },
});
