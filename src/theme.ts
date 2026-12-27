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
  /** Color cycling that the theme's own CSS sets for the cursor. */
  caretAnimation?: {
    seconds: number;
    /** [percent of the cycle, color] */
    steps: [number, string][];
  };
  /** The theme's cursor is a picture of a squiggle. We draw a simpler one. */
  caretSquiggle?: boolean;
}
