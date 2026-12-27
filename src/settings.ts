import { storage } from '#imports';

export const enabled = storage.defineItem<boolean>('local:enabled', { fallback: true });
export const themeId = storage.defineItem<string>('local:themeId', { fallback: 'serika_dark' });
/** Cycle the cursor's colors, on themes that do so on Monkeytype. */
export const specialCursor = storage.defineItem<boolean>('local:specialCursor', { fallback: true });
/** Paint white behind images, for transparent ones with dark lines. */
export const whiteImages = storage.defineItem<boolean>('local:whiteImages', { fallback: false });
