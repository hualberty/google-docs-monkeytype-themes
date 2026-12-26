/** Sent from the extension's content script to the hook in the page. */
export const THEME_EVENT = 'mt-themes:theme';

/** The popup opens a port with this name to a tab, to show a theme without saving it. */
export const PREVIEW_PORT = 'preview';
export interface PreviewMessage {
  /** The theme to show, or null to go back to the saved one. */
  id: string | null;
}
