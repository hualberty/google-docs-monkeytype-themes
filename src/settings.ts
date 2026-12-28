import { storage } from '#imports';
import type { CursorSpeed } from './smoothCursor';

export const enabled = storage.defineItem<boolean>('local:enabled', { fallback: true });
export const themeId = storage.defineItem<string>('local:themeId', { fallback: 'serika_dark' });
/** The theme's own cursor, on the few themes that have one. */
export const specialCursor = storage.defineItem<boolean>('local:specialCursor', { fallback: true });
/** How fast the cursor glides to its next place, or off to jump as usual. */
export const smoothCursor = storage.defineItem<CursorSpeed>('local:smoothCursor', { fallback: 'off' });
/** Color the document's title, on themes that do so to Monkeytype's logo. */
export const titleEffect = storage.defineItem<boolean>('local:titleEffect', { fallback: true });
/** Notebook lines on the page, on the theme that has them. */
export const pageLines = storage.defineItem<boolean>('local:pageLines', { fallback: true });
/** Recolor the document previews on the Docs homepage. */
export const homePreviews = storage.defineItem<boolean>('local:homePreviews', { fallback: true });
/** Paint white behind images, for transparent ones with dark lines. */
export const whiteImages = storage.defineItem<boolean>('local:whiteImages', { fallback: false });
