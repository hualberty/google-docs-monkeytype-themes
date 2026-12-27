import type { Theme } from './theme';

/** The class of the canvases (and SVG layers) Docs draws its pages on. */
export const TILE_CLASS = 'kix-canvas-tile-content';

/**
 * In pageless mode the page is this element's background, behind see-through
 * canvases. Docs sets it inline, so we leave that alone and override it with a
 * CSS rule that reads this variable, set by the hook.
 */
export const PAGELESS = '.docs-body-pageless .kix-appview-editor';
export const PAPER_VAR = '--mt-themes-paper';

/** Sent from the extension's content script to the hook in the page. */
export const THEME_EVENT = 'mt-themes:theme';
/** What THEME_EVENT carries, as JSON. */
export interface HookState {
  /** Null restores Docs' own colors. */
  theme: Theme | null;
  whiteImages: boolean;
}

/** The popup opens a port with this name to a tab, to show a theme without saving it. */
export const PREVIEW_PORT = 'preview';
export interface PreviewMessage {
  /** The theme to show, or null to go back to the saved one. */
  id: string | null;
}
