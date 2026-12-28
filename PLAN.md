# Plan

Monkeytype's color themes on Google Docs, for Chrome and Firefox.

## How Docs is built

Checked on public Google Docs in December 2026.

| Part | Built with | Themed by |
|---|---|---|
| Menus, toolbar, sidebar, comments, page surroundings | HTML | Google's `--gm3-sys-color-*` CSS variables, plus fixes |
| Typing cursor | HTML (`.kix-cursor-caret`) | CSS |
| Page, text, highlights, tables, images, selection | Canvas (`.kix-canvas-tile-content`) | The draw hook |

The interface reads about 60 color variables, each with a fallback because
Docs doesn't set them. Setting them ourselves recolors most of it.

The Share dialog is a separate page in a frame (`/drivesharing/`), so the
content script runs there too. It only loads when signed in.

Icons are grey pictures, so an SVG filter keeps their shape and paints them in
one theme color. Swatches in the color picker, avatars, and other people's
cursors keep their own colors, because those colors mean something.

## The canvas: draw hook

Docs paints a page by calling canvas methods: fill the page white, fill the
highlights and cells, then paint the text. We wrap those methods and swap the
color during the call.

- **Why not a filter?** A filter only sees finished pixels, so it turns images
  and colored text into two tones. The hook sees each item separately. Both
  were built and compared; the hook won and was no slower.
- **Switching themes:** we send the canvases `contextrestored`, the browser's
  standard signal that a drawing was lost. Docs answers by repainting. So we
  never store document text.
- **Readability needs memory:** white text on a dark cell and white text on the
  page are the same call. The hook remembers which backgrounds it drew, and
  checks text against the one underneath.
- **Three ways to draw the page:** usually as a rectangle on the canvas. In
  Firefox it is sometimes an SVG shape behind a see-through canvas; check
  Firefox several times, since the mode varies between loads. In pageless mode
  it is the CSS background of the editor. The hook recolors all three.
- **Printing** uses other canvases, without the page class, so the hook leaves
  them alone and printed pages keep the document's own colors.
- **White behind images** (a switch, off by default): paints white just before
  an image is drawn, for transparent images with dark lines. Images under 32
  pixels are icons and are skipped.
- **Smooth cursor** (off by default, `src/smoothCursor.ts`) sets the cursor's
  `transform` in small whole-pixel steps, the way Docs moves it. A CSS transition
  and a separate `translate` both made sidebar text flash at 150% scaling.
- **Title effects** (`src/effects.ts`): what a theme does to Monkeytype's logo,
  done to the document's title. Google's own logo is left alone: it's a trademark.
- **Notebook lines** (dark note, on by default) are a CSS layer over the page
  that only lightens, so light text covers the lines. They can't line up with
  text, since Docs' line heights vary.
- **Homepage previews** (a switch, on by default) are pictures made by Google. A
  color filter maps white to the page color and black to the text color. Photos
  inside them look like negatives on dark themes.
- **Privacy:** the hook runs where document text passes through. It must never
  read, store or send it.

### Color rules (`src/recolor.ts`)

- Black, white and greys follow the theme: black becomes its text color, white
  its background.
- Other colors are kept if they are still readable. Otherwise they get lighter
  or darker, whichever keeps more of the color.
- Highlights keep a minimum distance from the page color, so they don't vanish
  on black themes, as long as text on them stays readable.
- Text that was faint or hidden in the original stays that way.
- Readable means 4.5:1, or the theme's own text contrast if that is lower.
  Themes that are low-contrast by design (e.g. strawberry) stay that way.
  Accents need 3:1.
- Images are never recolored.
- Theme choice is the user's: no themes are hidden or switched automatically.

## Milestones

1. **Canvas proof** (done): hook against filter, three themes, a test popup.
2. **Interface colors** (done): toolbar, menus, sidebar, comments, dialogs, and
   the selection in the theme's accent.
3. **All themes and the popup** (done): importer, search and hover preview from
   Lichess Themes. The filter is gone.
4. **Effects and edge cases** (done): special cursors (color cycling on six
   themes, a squiggle on chaos theory), the "white behind images" switch, printing, zoom, pageless mode.
5. **Publish** (1.0.0 prepared): Firefox first, then Chrome. Steps and text are in
   `docs/store-listing.md`.

## Risks

- **Google changes how Docs draws.** The class name, the draw calls and the
  repaint signal are all undocumented. If the hook fails, Docs draws normally.
  `tests/live.mjs` shows whether it still works, and
  `tests/audit.mjs` lists interface colors that aren't the theme's.
- **Google ships its own dark mode.** Docs' CSS already has a `docsDarkMode`
  class.
- **Naming:** Chrome allows "for Google Docs™" but not Google's trademarks as
  the name itself. "Monkeytype" in the name needs a clear "unofficial".
