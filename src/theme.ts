/** The parts of a Monkeytype theme we use. */
export interface Theme {
  bg: string;
  caret: string;
  main: string;
  sub: string;
  subAlt: string;
  text: string;
  error: string;
}

/**
 * Themes to tune the colors on: a dark one, a light one, a high-contrast one,
 * one with a bright saturated page, and one whose accent is its text color.
 * Milestone 3 replaces these with the full imported list.
 * Colors from Monkeytype (GPL-3.0), https://github.com/monkeytypegame/monkeytype
 */
export const THEMES: Record<string, Theme> = {
  serika_dark: {
    bg: '#323437', caret: '#e2b714', main: '#e2b714', sub: '#646669',
    subAlt: '#2c2e31', text: '#d1d0c5', error: '#ca4754',
  },
  serika: {
    bg: '#e1e1e3', caret: '#e2b714', main: '#e2b714', sub: '#aaaeb3',
    subAlt: '#d1d3d8', text: '#323437', error: '#da3333',
  },
  dracula: {
    bg: '#282a36', caret: '#bd93f9', main: '#bd93f9', sub: '#6272a4',
    subAlt: '#20222c', text: '#f8f8f2', error: '#ff5555',
  },
  strawberry: {
    bg: '#f37f83', caret: '#fcfcf8', main: '#fcfcf8', sub: '#e53c58',
    subAlt: '#ef6e77', text: '#fcfcf8', error: '#fcd23f',
  },
  milkshake: {
    bg: '#ffffff', caret: '#212b43', main: '#212b43', sub: '#62cfe6',
    subAlt: '#ddeff3', text: '#212b43', error: '#f19dac',
  },
};
