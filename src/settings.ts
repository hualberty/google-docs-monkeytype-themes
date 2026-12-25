import { storage } from '#imports';

/** 'hook' and 'filter' are compared in milestone 1; only one will stay. */
export type Method = 'hook' | 'filter' | 'off';

export const themeId = storage.defineItem<string>('local:themeId', { fallback: 'serika_dark' });
export const method = storage.defineItem<Method>('local:method', { fallback: 'hook' });
