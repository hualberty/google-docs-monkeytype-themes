/** The parts of a Monkeytype theme we use. The themes are in themes.generated.ts. */
export interface Theme {
  bg: string;
  caret: string;
  main: string;
  sub: string;
  subAlt: string;
  text: string;
  error: string;
  /** Monkeytype adds custom CSS (images, effects) that we don't reproduce. */
  hasCss?: boolean;
}
