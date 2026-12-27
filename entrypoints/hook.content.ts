import { installHook } from '../src/hook';
import { THEME_EVENT, type HookState } from '../src/messages';

// Runs in the page's own world, before Docs, because only there can we wrap
// the canvas methods Docs uses. It has no access to extension APIs.
export default defineContentScript({
  matches: ['https://docs.google.com/document/*'],
  runAt: 'document_start',
  world: 'MAIN',
  main() {
    const hook = installHook();
    document.addEventListener(THEME_EVENT, (e) => {
      // Text, not an object: Firefox doesn't share objects between worlds.
      hook.update(JSON.parse((e as CustomEvent<string>).detail) as HookState);
    });
  },
});
