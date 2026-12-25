/** The parts of a Monkeytype theme the canvas needs. */
export interface Theme {
  bg: string;
  text: string;
  caret: string;
}

/**
 * Three themes to prove the canvas approach: dark, light, and high contrast.
 * Milestone 3 replaces these with the full imported list.
 * Colors from Monkeytype (GPL-3.0), https://github.com/monkeytypegame/monkeytype
 */
export const THEMES: Record<string, Theme> = {
  serika_dark: { bg: '#323437', text: '#d1d0c5', caret: '#e2b714' },
  serika: { bg: '#e1e1e3', text: '#323437', caret: '#e2b714' },
  dracula: { bg: '#282a36', text: '#f8f8f2', caret: '#bd93f9' },
};
