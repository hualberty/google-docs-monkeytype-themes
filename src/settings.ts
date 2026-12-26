import { storage } from '#imports';

export const enabled = storage.defineItem<boolean>('local:enabled', { fallback: true });
export const themeId = storage.defineItem<string>('local:themeId', { fallback: 'serika_dark' });
